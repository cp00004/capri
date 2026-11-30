"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const backend = require(path.join(__dirname, "..", "..", "lib", "capri-cut.cjs"));
const { paths } = require(path.join(__dirname, "..", "..", "lib", "clipping", "media-analytics.cjs"));

const mode = process.argv[2] || "all";
const work = fs.mkdtempSync(path.join(os.tmpdir(), "capri-cut-preset-test-"));
const landscape = path.join(work, "landscape.mp4");
const portrait = path.join(work, "portrait.mp4");
const failures = [];
let passed = 0;

function run(args, binary = false, timeout = 120000, executable = paths.ffmpegPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd: work, windowsHide: true });
    const chunks = [];
    let stderr = "";
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => { stderr = (stderr + chunk.toString()).slice(-12000); });
    child.on("error", reject);
    const timer = setTimeout(() => {
      try { spawn("taskkill.exe", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }); } catch { /* gone */ }
      reject(new Error("FFmpeg timed out"));
    }, timeout);
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) reject(new Error(stderr || `FFmpeg exited ${code}`));
      else resolve(binary ? Buffer.concat(chunks) : Buffer.concat(chunks).toString("utf8"));
    });
  });
}

function clip(file, id, duration = 0.8) {
  return {
    id, assetId: id, path: file, name: id, kind: "video", sourceStart: 0, duration, speed: 1,
    volume: 0.25, fit: "contain", effect: "none", effectAmount: 1,
    effectSettings: { scale: 1, x: 0, y: 0, rotation: 0, opacity: 1, motion: 0, speed: 1, start: 0, duration },
    brightness: 0, contrast: 1, saturation: 1, fadeIn: 0, fadeOut: 0, muted: false,
    reverse: false, audioEffect: "none", start: 0,
    transition: { style: "cut", duration: 0.45, start: -0.45 }, width: 320, height: 180, hasAudio: true,
  };
}

function project(clips, extra = {}) {
  return {
    version: 1, id: "render-test", name: "Render test", width: 320, height: 180, ratio: "16:9",
    clips, texts: [], background: { mode: "blur", color: "#05070a", blur: 18, dim: 0.22, zoom: 1.08, drift: 0.06, speed: 0.7 },
    ...extra,
  };
}

async function encodedInfo(file) {
  const output = await run(["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", file], false, 30000, paths.ffprobePath);
  const info = JSON.parse(output);
  const duration = Number(info.format?.duration);
  const video = info.streams?.find((stream) => stream.codec_type === "video");
  if (!Number.isFinite(duration) || duration <= 0) throw new Error(`Encoded duration is invalid: ${output.trim()}`);
  return { duration, width: Number(video?.width) || 0, height: Number(video?.height) || 0 };
}

async function render(label, value, options = {}, expectedDuration = null, keep = false) {
  let rendered = null;
  try {
    rendered = await backend.renderProject(value, options);
    if (!fs.existsSync(rendered.path) || rendered.size < 500) throw new Error("Output is missing or empty");
    if (expectedDuration !== null) {
      rendered.encoded = await encodedInfo(rendered.path);
      if (Math.abs(rendered.encoded.duration - expectedDuration) > 0.1 || Math.abs(rendered.duration - expectedDuration) > 0.06) {
        throw new Error(`Encoded duration ${rendered.encoded.duration.toFixed(3)}s (metadata ${rendered.duration.toFixed(3)}s), expected ${expectedDuration.toFixed(3)}s`);
      }
    }
    passed += 1;
    console.log(`PASS  ${label}`);
    return rendered;
  } catch (err) {
    failures.push(`${label}: ${String(err?.message || err).replace(/\s+/g, " ").slice(0, 1800)}`);
    console.log(`FAIL  ${label}`);
    return rendered;
  } finally {
    if (rendered?.dir && !keep) fs.rmSync(rendered.dir, { recursive: true, force: true });
  }
}

function frameDifference(a, b, time, rightTime = time) {
  return Promise.all([a, b].map((file, index) => run([
    "-v", "error", "-ss", String(index === 0 ? time : rightTime), "-i", file, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
  ], true))).then(([left, right]) => {
    if (left.length !== right.length || !left.length) throw new Error(`Frame extraction failed (${left.length} vs ${right.length} bytes)`);
    let total = 0;
    for (let i = 0; i < left.length; i += 1) total += Math.abs(left[i] - right[i]);
    return total / left.length;
  });
}

async function testEffects() {
  for (const id of Object.keys(backend.EFFECT_CHAINS)) {
    const item = clip(landscape, `effect-${id}`);
    item.effect = id;
    await render(`effect ${id}`, project([item]), { preview: true }, 0.8);
  }
  const transformed = clip(landscape, "effect-transformed");
  transformed.effect = "pixel";
  transformed.effectAmount = 0.65;
  transformed.brightness = 0.04;
  transformed.contrast = 1.08;
  transformed.saturation = 1.15;
  transformed.effectSettings = { scale: 1.18, x: 0.04, y: -0.03, rotation: 7, opacity: 0.72, motion: 0.35, speed: 1.4, start: 0.2, duration: 0.4 };
  const transformedResult = await render("effect transformed range and motion", project([transformed]), { preview: true }, 0.8, true);
  const clean = clip(landscape, "effect-clean-range");
  clean.brightness = transformed.brightness;
  clean.contrast = transformed.contrast;
  clean.saturation = transformed.saturation;
  const cleanResult = await render("effect range clean baseline", project([clean]), { preview: true }, 0.8, true);
  if (transformedResult && cleanResult) {
    try {
      const outside = await frameDifference(transformedResult.path, cleanResult.path, 0.1);
      const inside = await frameDifference(transformedResult.path, cleanResult.path, 0.4);
      if (outside > 2 || inside < 3) throw new Error(`outside MAD=${outside.toFixed(2)}, inside MAD=${inside.toFixed(2)}`);
      passed += 1;
      console.log(`PASS  effect range changes pixels only inside its segment (outside=${outside.toFixed(2)}, inside=${inside.toFixed(2)})`);
    } catch (err) {
      failures.push(`effect range pixel check: ${err.message}`);
      console.log("FAIL  effect range pixel check");
    } finally {
      for (const rendered of [transformedResult, cleanResult]) {
        if (rendered?.dir) fs.rmSync(rendered.dir, { recursive: true, force: true });
      }
    }
  }
}

async function testTransitions() {
  for (const id of Object.keys(backend.TRANSITIONS)) {
    const left = clip(landscape, `transition-${id}-left`);
    const right = clip(portrait, `transition-${id}-right`);
    left.transition = { style: id, duration: 0.25, start: -0.25 };
    await render(`transition ${id}`, project([left, right]), { preview: true }, id === "cut" ? 1.6 : 1.35);
  }
  const squeezeLeft = clip(landscape, "transition-squeezev-left");
  const squeezeRight = clip(portrait, "transition-squeezev-right");
  squeezeLeft.fit = "cover";
  squeezeRight.fit = "cover";
  squeezeLeft.transition = { style: "squeezev", duration: 0.4, start: -0.4 };
  const squeezeBackground = { mode: "solid", color: "#05070a", blur: 0, dim: 0, zoom: 1, drift: 0, speed: 1 };
  const squeezed = await render("transition squeezev custom fallback", project([squeezeLeft, squeezeRight], { background: squeezeBackground }), { preview: true }, 1.2, true);
  const squeezeLeftOnly = await render("transition squeezev outgoing baseline", project([squeezeLeft], { background: squeezeBackground }), { preview: true }, 0.8, true);
  const squeezeRightOnly = await render("transition squeezev incoming baseline", project([squeezeRight], { background: squeezeBackground }), { preview: true }, 0.8, true);
  if (squeezed && squeezeLeftOnly && squeezeRightOnly) {
    try {
      const start = await frameDifference(squeezed.path, squeezeLeftOnly.path, 0.1);
      const middle = await frameDifference(squeezed.path, squeezeLeftOnly.path, 0.6);
      const end = await frameDifference(squeezed.path, squeezeRightOnly.path, 1.133, 0.7);
      if (start > 3 || middle < 3 || end > 2) throw new Error(`Squeeze frames are incorrect (start=${start.toFixed(2)}, middle=${middle.toFixed(2)}, end=${end.toFixed(2)})`);
      passed += 1;
      console.log(`PASS  transition squeezev changes pixels across the blend (start=${start.toFixed(2)}, middle=${middle.toFixed(2)}, end=${end.toFixed(2)})`);
    } catch (err) {
      failures.push(`transition squeezev pixels: ${err.message}`);
      console.log("FAIL  transition squeezev pixels");
    } finally {
      for (const rendered of [squeezed, squeezeLeftOnly, squeezeRightOnly]) {
        if (rendered?.dir) fs.rmSync(rendered.dir, { recursive: true, force: true });
      }
    }
  }

  const left = clip(landscape, "transition-offset-left");
  const right = clip(portrait, "transition-offset-right");
  left.fit = "cover";
  right.fit = "cover";
  left.transition = { style: "crossfade", duration: 0.25, start: -0.1 };
  const shifted = await render("transition shifted overlap", project([left, right]), { preview: true }, 1.5, true);
  const incoming = await render("transition shifted incoming baseline", project([right]), { preview: true }, 0.8, true);
  if (shifted && incoming) {
    try {
      const early = await frameDifference(shifted.path, incoming.path, 0.73, 0.03);
      const late = await frameDifference(shifted.path, incoming.path, 0.98, 0.28);
      if (early < 5 || late > 2) throw new Error(`Shifted blend did not progress into the incoming clip (early MAD=${early.toFixed(2)}, late MAD=${late.toFixed(2)})`);
      passed += 1;
      console.log(`PASS  transition shifted blend completes after outgoing frame ends (early=${early.toFixed(2)}, late=${late.toFixed(2)})`);
    } catch (err) {
      failures.push(`transition shifted blend: ${err.message}`);
      console.log("FAIL  transition shifted blend");
    } finally {
      for (const rendered of [shifted, incoming]) {
        if (rendered?.dir) fs.rmSync(rendered.dir, { recursive: true, force: true });
      }
    }
  }
  const shortLeft = clip(landscape, "transition-short-left", 0.2);
  const shortRight = clip(portrait, "transition-short-right", 0.2);
  shortLeft.transition = { style: "crossfade", duration: 0.45, start: -0.45 };
  await render("transition short clips use bounded duration", project([shortLeft, shortRight]), { preview: true }, 0.31);
}

async function testLicensedPresets() {
  const clean = clip(landscape, "licensed-clean", 0.8);
  const cleanResult = await render("licensed presets clean baseline", project([clean]), { preview: true }, 0.8, true);
  if (!cleanResult) return;
  try {
    for (const [id, file] of Object.entries(backend.EFFECT_LUTS)) {
      const item = clip(landscape, `licensed-lut-${id}`, 0.8);
      item.effect = id;
      const rendered = await render(`licensed LUT ${id}`, project([item]), { preview: true }, 0.8, true);
      if (!rendered) continue;
      try {
        if (!fs.existsSync(path.join(rendered.dir, file))) throw new Error(`LUT ${file} was not staged for rendering`);
        const difference = await frameDifference(rendered.path, cleanResult.path, 0.4);
        if (difference < 0.15) throw new Error(`LUT did not change pixels (MAD=${difference.toFixed(3)})`);
        passed += 1;
        console.log(`PASS  licensed LUT ${id} changes rendered pixels (MAD=${difference.toFixed(2)})`);
      } catch (err) {
        failures.push(`licensed LUT ${id}: ${err.message}`);
        console.log(`FAIL  licensed LUT ${id} regression`);
      } finally {
        fs.rmSync(rendered.dir, { recursive: true, force: true });
      }
    }
  } finally {
    fs.rmSync(cleanResult.dir, { recursive: true, force: true });
  }

  const background = { mode: "solid", color: "#05070a", blur: 0, dim: 0, zoom: 1, drift: 0, speed: 1 };
  const outgoingItem = clip(landscape, "licensed-transition-outgoing", 0.8);
  const incomingItem = clip(portrait, "licensed-transition-incoming", 0.8);
  outgoingItem.fit = "cover";
  incomingItem.fit = "cover";
  const outgoing = await render("licensed transitions outgoing baseline", project([outgoingItem], { background }), { preview: true }, 0.8, true);
  const incoming = await render("licensed transitions incoming baseline", project([incomingItem], { background }), { preview: true }, 0.8, true);
  if (!outgoing || !incoming) return;
  try {
    for (const id of Object.keys(backend.CUSTOM_TRANSITIONS)) {
      const left = clip(landscape, `licensed-transition-${id}-left`, 0.8);
      const right = clip(portrait, `licensed-transition-${id}-right`, 0.8);
      left.fit = "cover";
      right.fit = "cover";
      left.transition = { style: id, duration: 0.4, start: -0.4 };
      const rendered = await render(`licensed transition ${id}`, project([left, right], { background }), { preview: true }, 1.2, true);
      if (!rendered) continue;
      try {
        const fromOutgoing = await frameDifference(rendered.path, outgoing.path, 0.6);
        const fromIncoming = await frameDifference(rendered.path, incoming.path, 0.6, 0.2);
        if (Math.max(fromOutgoing, fromIncoming) < 1) {
          throw new Error(`Transition did not change pixels (outgoing MAD=${fromOutgoing.toFixed(2)}, incoming MAD=${fromIncoming.toFixed(2)})`);
        }
        passed += 1;
        console.log(`PASS  licensed transition ${id} changes the blend (out=${fromOutgoing.toFixed(2)}, in=${fromIncoming.toFixed(2)})`);
      } catch (err) {
        failures.push(`licensed transition ${id}: ${err.message}`);
        console.log(`FAIL  licensed transition ${id} regression`);
      } finally {
        fs.rmSync(rendered.dir, { recursive: true, force: true });
      }
    }
  } finally {
    for (const rendered of [outgoing, incoming]) fs.rmSync(rendered.dir, { recursive: true, force: true });
  }
}

async function testBackgroundsAndRatios() {
  for (const backgroundMode of ["blur", "solid", "mirror"]) {
    const item = clip(portrait, `background-${backgroundMode}`);
    const value = project([item]);
    value.background = { mode: backgroundMode, color: "#123456", blur: 24, dim: 0.3, zoom: 1.2, drift: 0.1, speed: 1.7 };
    await render(`background ${backgroundMode}`, value, { preview: true }, 0.8);
  }
  const ratios = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960], "4:5": [864, 1080], "3:4": [810, 1080], "21:9": [1680, 720], "21.33:1": [3840, 180] };
  for (const [ratio, [width, height]] of Object.entries(ratios)) {
    const item = clip(landscape, `ratio-${ratio}`, 0.3);
    const rendered = await render(`preview ratio ${ratio}`, project([item], { width, height, ratio }), { preview: true }, 0.3);
    const expectedWidth = Math.min(960, width);
    const expectedHeight = Math.max(2, Math.round(expectedWidth / (width / height) / 2) * 2);
    if (rendered && (rendered.encoded.width !== expectedWidth || rendered.encoded.height !== expectedHeight || rendered.encoded.width % 2 || rendered.encoded.height % 2)) {
      failures.push(`preview ratio ${ratio}: unexpected encoded dimensions ${rendered.encoded.width}x${rendered.encoded.height}, expected ${expectedWidth}x${expectedHeight}`);
      console.log(`FAIL  preview ratio ${ratio} dimensions`);
    }
  }
  for (const [ratio, [width, height]] of Object.entries(ratios).filter(([name]) => name !== "21.33:1")) {
    const item = clip(landscape, `export-ratio-${ratio}`, 0.3);
    const rendered = await render(`export ratio ${ratio}`, project([item], { width, height, ratio }), { preview: false, format: "mp4" }, 0.3);
    if (rendered && (rendered.encoded.width !== width || rendered.encoded.height !== height)) {
      failures.push(`export ratio ${ratio}: unexpected encoded dimensions ${rendered.encoded.width}x${rendered.encoded.height}, expected ${width}x${height}`);
      console.log(`FAIL  export ratio ${ratio} dimensions`);
    }
  }
  const malformed = clip(landscape, "ratio-malformed", 0.3);
  const rendered = await render("preview malformed canvas uses safe dimensions", project([malformed], { width: "invalid", height: null }), { preview: true }, 0.3);
  if (rendered && (rendered.encoded.width !== 960 || rendered.encoded.height !== 540)) {
    failures.push(`preview malformed canvas: unexpected encoded dimensions ${rendered.encoded.width}x${rendered.encoded.height}`);
    console.log("FAIL  preview malformed canvas dimensions");
  }
}

async function testEdgeCases() {
  const zeroSpeed = clip(landscape, "edge-zero-speed", 1);
  zeroSpeed.speed = 0;
  await render("zero speed uses sanitized timeline duration", project([zeroSpeed]), { preview: true }, 4);

  const malformedDuration = clip(landscape, "edge-malformed-duration", 0.8);
  malformedDuration.duration = "invalid";
  await render("malformed duration uses sanitized timeline duration", project([malformedDuration]), { preview: true }, 5);

  const valid = clip(landscape, "edge-valid-clip", 0.8);
  await render("malformed clip entries are ignored", project([null, valid]), { preview: true }, 0.8);
}

function dialogueText(ass) {
  const line = ass.split(/\r?\n/).find((entry) => entry.startsWith("Dialogue:"));
  if (!line) throw new Error("ASS dialogue is missing");
  let rest = line.slice("Dialogue:".length).trim();
  const fields = [];
  for (let index = 0; index < 9; index += 1) {
    const comma = rest.indexOf(",");
    if (comma < 0) throw new Error("ASS dialogue has fewer than 10 fields");
    fields.push(rest.slice(0, comma));
    rest = rest.slice(comma + 1);
  }
  return { fields, text: rest };
}

async function testText() {
  const wording = "HELLO, CAPRI";
  const item = clip(landscape, "text-caption", 0.8);
  const value = project([item]);
  value.texts = [{
    id: "text-title", text: wording, start: 0, duration: 0.8, font: "Arial", size: 44, color: "#ffffff",
    outlineColor: "#000000", outline: 2, shadow: 1, opacity: 1, backgroundAlpha: 0, bold: true, italic: false,
    x: 0.5, y: 0.5, position: "middle", animation: "none",
  }];
  const captioned = await render("text caption preview", value, { preview: true }, 0.8, true);
  const baseline = await render("text caption clean baseline", project([item]), { preview: true }, 0.8, true);
  await render("text caption export", value, { preview: false, format: "mp4" }, 0.8);
  if (captioned && baseline) {
    try {
      const ass = fs.readFileSync(path.join(captioned.dir, "captions.ass"), "utf8");
      const dialogue = dialogueText(ass);
      if (dialogue.fields[8] !== "" || !dialogue.text.startsWith("{\\pos(") || !dialogue.text.endsWith(`}${wording}`)) {
        throw new Error(`ASS text field is malformed: ${dialogue.text}`);
      }
      const difference = await frameDifference(captioned.path, baseline.path, 0.4);
      if (difference < 1) throw new Error(`Caption did not change the rendered frame (MAD=${difference.toFixed(2)})`);
      passed += 1;
      console.log(`PASS  entered wording renders in the ASS Text field and changes pixels (MAD=${difference.toFixed(2)})`);
    } catch (err) {
      failures.push(`text caption regression: ${err.message}`);
      console.log("FAIL  text caption regression");
    } finally {
      for (const rendered of [captioned, baseline]) {
        if (rendered?.dir) fs.rmSync(rendered.dir, { recursive: true, force: true });
      }
    }
  }
  for (const animation of ["none", "fade", "rise", "pop", "slide", "typewriter", "blur", "bounce", "spin", "pulse", "wipe", "shake", "zoom"]) {
    const animated = JSON.parse(JSON.stringify(value));
    animated.texts[0].animation = animation;
    const rendered = await render(`text animation ${animation}`, animated, { preview: true }, 0.8, true);
    if (!rendered) continue;
    try {
      const ass = fs.readFileSync(path.join(rendered.dir, "captions.ass"), "utf8");
      if (!dialogueText(ass).text.endsWith(`}${wording}`)) throw new Error("Animation tags replaced the entered wording");
      passed += 1;
      console.log(`PASS  text animation ${animation} preserves the entered wording`);
    } catch (err) {
      failures.push(`text animation ${animation}: ${err.message}`);
      console.log(`FAIL  text animation ${animation}`);
    } finally {
      fs.rmSync(rendered.dir, { recursive: true, force: true });
    }
  }
}

async function testAudio() {
  for (const id of Object.keys(backend.AUDIO_EFFECT_CHAINS)) {
    const item = clip(landscape, `audio-${id}`, 0.5);
    item.audioEffect = id;
    await render(`audio finish ${id}`, project([item]), { preview: false, format: "mp3" }, 0.5);
  }
}

(async () => {
  try {
    await run(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=30", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "1.2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", landscape]);
    await run(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=180x320:rate=30", "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000", "-t", "1.2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", portrait]);
    if (mode === "all" || mode === "effects") await testEffects();
    if (mode === "all" || mode === "transitions") await testTransitions();
    if (mode === "all" || mode === "licensed") await testLicensedPresets();
    if (mode === "all" || mode === "backgrounds") await testBackgroundsAndRatios();
    if (mode === "all" || mode === "edge") await testEdgeCases();
    if (mode === "all" || mode === "text") await testText();
    if (mode === "all" || mode === "audio") await testAudio();
  } catch (err) {
    failures.push(`harness: ${err?.stack || err}`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  console.log(`\n${passed} passed, ${failures.length} failed`);
  for (const failure of failures) console.log(`\n${failure}`);
  process.exit(failures.length ? 1 : 0);
})();
