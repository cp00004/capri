"use strict";

const fs = require("fs");
const crypto = require("crypto");
const CDP = process.env.CAPRI_CDP || "http://127.0.0.1:9222";
const ROOT = require("path").join(__dirname, "..", "..");
const EXPECTED_VERSION = require(require("path").join(ROOT, "package.json")).version;
const EXPECTED_ORIGIN = process.env.CAPRI_EXPECTED_ORIGIN || "";
const EXPECTED_CUT_SHA = crypto.createHash("sha256").update(fs.readFileSync(require("path").join(ROOT, "public", "cut.js"))).digest("hex");
const EXPECTED_CSS_SHA = crypto.createHash("sha256").update(fs.readFileSync(require("path").join(ROOT, "public", "cut.css"))).digest("hex");
const PROJECT_ID = `project-ui-${Date.now().toString(36)}`;
let failures = 0;

function check(label, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  ${extra}` : ""}`);
  if (!ok) failures += 1;
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
  });
  const ready = new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    id += 1;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  return { ready, send, close: () => ws.close() };
}

(async () => {
  const targets = await (await fetch(`${CDP}/json/list`)).json();
  const target = targets.find((item) => {
    if (item.type !== "page" || !/CAPRI/.test(item.title || "")) return false;
    try {
      const url = new URL(item.url);
      return url.protocol === "http:" && url.pathname === "/" && (!EXPECTED_ORIGIN || url.origin === EXPECTED_ORIGIN);
    } catch { return false; }
  });
  if (!target) throw new Error("No packaged Capri renderer found");
  const c = connect(target.webSocketDebuggerUrl);
  await c.ready;
  await c.send("Runtime.enable");
  await c.send("Page.enable");
  await c.send("Page.bringToFront");
  await c.send("Emulation.setFocusEmulationEnabled", { enabled: true });

  const evaluate = async (expression) => {
    const result = await c.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const waitFor = async (expression, label, timeout = 15000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      try { if (await evaluate(expression)) return; } catch { /* reload can replace the execution context */ }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out: ${label}`);
  };
  const identity = await evaluate(`(async () => {
    const response = await fetch('/cut.js?verify=' + Date.now());
    const bytes = await response.arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
    const cssResponse = await fetch('/cut.css?verify=' + Date.now());
    const cssBytes = await cssResponse.arrayBuffer();
    const cssHash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', cssBytes))].map(b => b.toString(16).padStart(2, '0')).join('');
    const script = document.querySelector('script[src^="cut.js"]');
    return { native: !!window.capriNative?.isElectron, version: await window.capriNative?.version(), status: response.status,
      hash, cssHash, scriptVersion: script ? new URL(script.src).searchParams.get('v') : null };
  })()`);
  check(`packaged renderer identity matches local ${EXPECTED_VERSION} sources`, identity.native && identity.version === EXPECTED_VERSION
    && identity.status === 200 && identity.hash === EXPECTED_CUT_SHA && identity.cssHash === EXPECTED_CSS_SHA && identity.scriptVersion === EXPECTED_VERSION,
    `native=${identity.native} version=${identity.version} script=${identity.scriptVersion} sha=${identity.hash.slice(0, 12)} css=${identity.cssHash.slice(0, 12)}`);

  const rect = async (selector) => {
    await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (el) el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    })()`);
    await evaluate("new Promise(requestAnimationFrame)");
    return evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height,
        min: el.min, max: el.max, hit: !!hit && (hit === el || el.contains(hit)), visible: r.width > 0 && r.height > 0 };
    })()`);
  };
  const click = async (selector, label = selector) => {
    const r = await rect(selector);
    if (!r?.visible || !r.hit) throw new Error(`${label} is not clickable: ${JSON.stringify(r)}`);
    await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y });
    await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", clickCount: 1 });
    await evaluate("new Promise(requestAnimationFrame)");
    await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x, y: r.y, button: "left", clickCount: 1 });
  };
  const drag = async (selector, dx, dy, label = selector) => {
    const r = await rect(selector);
    if (!r?.visible || !r.hit) throw new Error(`${label} is not draggable: ${JSON.stringify(r)}`);
    await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", clickCount: 1 });
    await evaluate("new Promise(requestAnimationFrame)");
    await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x + dx / 2, y: r.y + dy / 2, button: "left", buttons: 1 });
    await evaluate("new Promise(requestAnimationFrame)");
    await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x + dx, y: r.y + dy, button: "left", buttons: 1 });
    await evaluate("new Promise(requestAnimationFrame)");
    await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x + dx, y: r.y + dy, button: "left", clickCount: 1 });
  };
  const key = async (key, code, keyCode) => {
    await c.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: keyCode });
    await c.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
  };
  const project = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(`capri-cut-project-v1:${PROJECT_ID}`)}))`);
  const firstClip = async () => (await project()).clips[0];

  const media = [
    require("path").join(ROOT, "public", "assets", "icon-192.png").replace(/\\/g, "/"),
    require("path").join(ROOT, "public", "assets", "logo.png").replace(/\\/g, "/"),
  ];
  const now = new Date().toISOString();
  const fixture = {
    version: 1, id: PROJECT_ID, name: "Capri Cut UI verification", width: 1280, height: 720, ratio: "16:9",
    texts: [], background: { mode: "blur", color: "#05070a", blur: 18, dim: 0.22, zoom: 1.08, drift: 0.06, speed: 0.7 },
    createdAt: now, updatedAt: now,
    clips: media.map((path, index) => ({
      id: `clip-ui-${index}`, assetId: `asset-ui-${index}`, path, name: index ? "logo" : "icon", kind: "image",
      sourceStart: 0, duration: 5, speed: 1, volume: 1, fit: "contain", effect: index ? "none" : "cine", effectAmount: 1,
      effectSettings: { scale: 1, x: 0, y: 0, rotation: 0, opacity: 1, motion: 0, speed: 1, start: 0, duration: 5 },
      brightness: 0, contrast: 1, saturation: 1, fadeIn: 0, fadeOut: 0, muted: false, reverse: false,
      audioEffect: "none", start: 0, transition: { style: index ? "cut" : "glcube", duration: 0.45, start: -0.45 },
      width: 192, height: 192, hasAudio: false,
    })),
  };
  await evaluate(`(() => {
    localStorage.setItem('capri-cut-projects-v1', ${JSON.stringify(JSON.stringify({ activeId: PROJECT_ID, projects: [{ id: PROJECT_ID, name: fixture.name, ratio: "16:9", duration: 9.55, clips: 2, updatedAt: now }] }))});
    localStorage.setItem('capri-cut-project-v1:${PROJECT_ID}', ${JSON.stringify(JSON.stringify(fixture))});
    location.reload();
    return true;
  })()`);
  await waitFor("!!window.CapriCut && !!document.querySelector('#cutScreen')", "editor boot");
  await evaluate("window.CapriCut.open()");
  await waitFor("!document.querySelector('#cutProjectMenu').classList.contains('hidden')", "menu-first launch");
  check("packaged editor opens at the project menu", true);
  await click(`[data-project-id="${PROJECT_ID}"]`, "saved test project");
  await waitFor("document.querySelectorAll('.cut-clip[data-clip-id]').length === 2", "two timeline clips");

  const ratioCases = [
    ["16:9", 1280, 720, 480, 270], ["9:16", 720, 1280, 480, 854], ["1:1", 960, 960, 480, 480],
    ["4:5", 864, 1080, 480, 600], ["3:4", 810, 1080, 480, 640], ["21:9", 1680, 720, 480, 206],
  ];
  for (const [ratio, width, height, previewWidth, previewHeight] of ratioCases) {
    await click(`[data-ratio="${ratio}"]`, `${ratio} ratio`);
    await waitFor(`document.querySelector('#cutRenderState').classList.contains('hidden')
      && document.querySelector('#cutPreview').videoWidth === ${previewWidth}
      && document.querySelector('#cutPreview').videoHeight === ${previewHeight}`, `${ratio} preview`, 60000);
    const geometry = await evaluate(`(() => {
      const video = document.querySelector('#cutPreview');
      const shell = document.querySelector('.cut-preview-shell');
      const stack = video.parentElement;
      const v = video.getBoundingClientRect();
      const s = shell.getBoundingClientRect();
      return { width: v.width, height: v.height, fits: v.left >= s.left - 0.5 && v.right <= s.right + 0.5 && v.top >= s.top - 0.5 && v.bottom <= s.bottom + 0.5,
        ratioError: Math.abs(v.width / v.height - ${width} / ${height}), overflow: getComputedStyle(stack).overflow };
    })()`);
    const saved = await project();
    check(`${ratio} preview shows the whole frame`, saved.ratio === ratio && saved.width === width && saved.height === height
      && geometry.fits && geometry.ratioError < 0.01 && geometry.overflow === "hidden", JSON.stringify(geometry));
  }
  await click('[data-ratio="16:9"]', "restore landscape ratio");
  await waitFor("document.querySelector('#cutRenderState').classList.contains('hidden') && document.querySelector('#cutPreview').videoWidth === 480 && document.querySelector('#cutPreview').videoHeight === 270", "restored landscape preview", 60000);

  const catalog = await evaluate(`(() => ({
    effects: [...document.querySelectorAll('[data-effect]')].map(el => el.dataset.effect),
    filters: [...document.querySelectorAll('[data-filter]')].map(el => el.dataset.filter),
    transitions: [...document.querySelectorAll('[data-transition]')].map(el => el.dataset.transition),
  }))()`);
  check("catalogue counts are complete", catalog.effects.length === 57 && catalog.filters.length === 47 && catalog.transitions.length === 66,
    `${catalog.effects.length} effects, ${catalog.filters.length} filters, ${catalog.transitions.length} transitions`);

  const sweep = async (attribute, field) => {
    const result = await evaluate(`(async () => {
      const ids = [...document.querySelectorAll('[data-${attribute}]')].map(el => el.dataset.${attribute});
      const bad = [];
      for (const id of ids) {
        const button = document.querySelector('[data-${attribute}="' + CSS.escape(id) + '"]');
        if (!button) { bad.push(id + ':missing'); continue; }
        button.click();
        const saved = JSON.parse(localStorage.getItem('capri-cut-project-v1:${PROJECT_ID}'));
        const actual = saved.clips[0].${field};
        if (actual !== id) bad.push(id + ':' + actual);
        await new Promise(requestAnimationFrame);
      }
      return bad;
    })()`);
    check(`every ${attribute} preset updates the project`, result.length === 0, result.join(", "));
  };
  await click('.cut-clip[data-clip-id="clip-ui-0"]', "clip for preset sweep");
  await sweep("effect", "effect");
  await sweep("filter", "effect");
  await sweep("transition", "transition.style");

  await click('[data-cut-tool="text"]', "Text tool");
  await click('[data-text-preset="title"]', "Title text preset");
  await waitFor("!!document.querySelector('#cutInspectorBody textarea[data-prop=\"text\"]')", "text inspector");
  const previewBeforeText = await evaluate("document.querySelector('#cutPreview').src");
  await evaluate(`(() => {
    const input = document.querySelector('#cutInspectorBody textarea[data-prop="text"]');
    input.focus(); input.select(); return true;
  })()`);
  await c.send("Input.insertText", { text: "HELLO, CAPRI" });
  await evaluate(`document.querySelector('#cutInspectorBody textarea[data-prop="text"]').blur()`);
  await waitFor(`(() => {
    const saved = JSON.parse(localStorage.getItem('capri-cut-project-v1:${PROJECT_ID}'));
    const preview = document.querySelector('#cutPreview');
    return saved.texts?.length === 1 && saved.texts[0].text === 'HELLO, CAPRI'
      && preview.src.startsWith('data:video') && preview.src !== ${JSON.stringify(previewBeforeText)}
      && document.querySelector('#cutRenderState').classList.contains('hidden');
  })()`, "entered text preview", 60000);
  const enteredText = await project();
  const timelineText = await evaluate("document.querySelector('.cut-clip[data-text-id] .cut-clip-name')?.textContent || ''");
  check("typed wording persists, appears on the timeline, and renders a packaged preview",
    enteredText.texts?.[0]?.text === "HELLO, CAPRI" && timelineText === "HELLO, CAPRI");

  await click('.cut-clip[data-clip-id="clip-ui-0"]', "clip for online presets");
  await click('[data-cut-tool="effects"]', "Effects tool");
  await click('[data-effect="cine"]', "Cine LUT");
  await click('[data-cut-tool="transitions"]', "Transitions tool");
  await click('[data-transition="glcube"]', "3D Cube transition");
  let clip = await firstClip();
  check("licensed online presets apply", clip.effect === "cine" && clip.transition.style === "glcube");
  await click('[data-cut-tool="effects"]', "Effects tool");
  await click('[data-effect="amberhaze"]', "Amber Haze LUT");
  await click('[data-cut-tool="transitions"]', "Transitions tool");
  await click('[data-transition="signalglitch"]', "Signal Glitch transition");
  clip = await firstClip();
  check("new online LUT and shader transition apply", clip.effect === "amberhaze" && clip.transition.style === "signalglitch");

  const lookBefore = clip.effectSettings.duration;
  await drag('[data-look-clip-id="clip-ui-0"] [data-look-handle="end"]', -52, 0, "look end handle");
  clip = await firstClip();
  check("look range resizes with a real pointer drag", Math.abs(clip.effectSettings.duration - (lookBefore - 2)) < 0.08,
    `${lookBefore.toFixed(2)}s -> ${clip.effectSettings.duration.toFixed(2)}s`);

  const transitionBefore = clip.transition.duration;
  await drag('[data-transition-clip-id="clip-ui-0"] [data-transition-handle="end"]', 26, 0, "transition end handle");
  clip = await firstClip();
  check("transition range resizes with a real pointer drag", clip.transition.duration > transitionBefore + 0.7,
    `${transitionBefore.toFixed(2)}s -> ${clip.transition.duration.toFixed(2)}s`);

  await rect('[data-transition-clip-id="clip-ui-0"] [data-transition-handle="end"]');
  await evaluate("document.querySelector('[data-transition-clip-id=\"clip-ui-0\"] [data-transition-handle=\"end\"]').focus()");
  const beforeKey = (await firstClip()).transition.duration;
  await key("ArrowLeft", "ArrowLeft", 37);
  const afterKey = (await firstClip()).transition.duration;
  check("transition handle supports keyboard resizing", Math.abs(afterKey - (beforeKey - 0.1)) < 0.03,
    `${beforeKey.toFixed(2)}s -> ${afterKey.toFixed(2)}s`);
  await click("#cutUndo", "Undo");
  check("undo restores the range edit", Math.abs((await firstClip()).transition.duration - beforeKey) < 0.03);
  await click('.cut-clip[data-clip-id="clip-ui-0"]', "clip for background controls");

  const activeLook = await evaluate(`(() => {
    const bar = document.querySelector('#cutActiveLook');
    const preview = document.querySelector('#cutPreview');
    const a = bar.getBoundingClientRect();
    const p = preview.getBoundingClientRect();
    return { visible: !bar.classList.contains('hidden'), name: document.querySelector('#cutActiveLookName').textContent,
      overPreview: a.top >= p.top && a.bottom <= p.bottom && a.left >= p.left && a.right <= p.right };
  })()`);
  check("active look is named and positioned over the preview", activeLook.visible && /AMBER HAZE/i.test(activeLook.name) && activeLook.overPreview,
    JSON.stringify(activeLook));

  const backgroundBefore = (await project()).background;
  await evaluate(`(() => {
    document.querySelector('.cut-background-details').open = true;
    const mode = document.querySelector('[data-prop="backgroundMode"]');
    const color = document.querySelector('[data-prop="backgroundColor"]');
    mode.focus(); mode.value = 'mirror'; mode.dispatchEvent(new Event('input', { bubbles: true }));
    color.focus(); color.value = '#123456'; color.dispatchEvent(new Event('input', { bubbles: true })); color.blur();
    return true;
  })()`);
  const backgroundAfterMode = (await project()).background;
  check("background mode and colour controls update the project", backgroundAfterMode.mode === "mirror" && backgroundAfterMode.color === "#123456");

  let speedBeforeUndo = backgroundAfterMode.speed;
  for (const [id, keyName] of [["backgroundBlur", "blur"], ["backgroundDim", "dim"], ["backgroundZoom", "zoom"], ["backgroundDrift", "drift"], ["backgroundSpeed", "speed"]]) {
    const before = (await project()).background[keyName];
    await evaluate("document.querySelector('.cut-background-details').open = true");
    await rect(`[data-prop="${id}"]`);
    await evaluate(`document.querySelector('[data-prop="${id}"]').focus()`);
    await key("ArrowRight", "ArrowRight", 39);
    const after = (await project()).background[keyName];
    if (keyName === "speed") speedBeforeUndo = before;
    check(`${keyName} background control responds to native keyboard input`, Math.abs(after - before) > 0.001,
      `${before} -> ${after}`);
  }
  await evaluate("document.querySelector('#cutUndo').click()");
  check("undo restores a background control", Math.abs((await project()).background.speed - speedBeforeUndo) < 0.001,
    `${speedBeforeUndo} -> ${(await project()).background.speed}`);

  await evaluate("document.querySelector('.cut-timeline-scroll').scrollLeft = 0");
  await rect("#cutPlayhead");
  await evaluate("document.querySelector('#cutPlayhead').focus()");
  await key("Home", "Home", 36);
  const playhead = await evaluate(`(() => {
    const line = document.querySelector('#cutPlayhead');
    const r = line.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + 20;
    return { x, y, before: Number(line.getAttribute('aria-valuenow')),
      hit: !!document.elementFromPoint(x, y)?.closest('.cut-playhead') };
  })()`);
  if (!playhead.hit) throw new Error("playhead handle is covered");
  await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: playhead.x, y: playhead.y });
  await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x: playhead.x, y: playhead.y, button: "left", clickCount: 1 });
  await evaluate("new Promise(requestAnimationFrame)");
  await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: playhead.x + 65, y: playhead.y, button: "left", buttons: 1 });
  await evaluate("new Promise(requestAnimationFrame)");
  const duringDrag = await evaluate(`(() => ({ time: Number(document.querySelector('#cutPlayhead').getAttribute('aria-valuenow')),
    dragging: document.querySelector('#cutPlayhead').classList.contains('dragging'), scrubbing: document.body.classList.contains('cut-scrubbing') }))()`);
  await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: playhead.x + 65, y: playhead.y, button: "left", clickCount: 1 });
  const afterDrag = await evaluate(`(() => ({ time: Number(document.querySelector('#cutPlayhead').getAttribute('aria-valuenow')),
    dragging: document.querySelector('#cutPlayhead').classList.contains('dragging'), scrubbing: document.body.classList.contains('cut-scrubbing') }))()`);
  check("playhead drag seeks by the exact pointer distance", duringDrag.dragging && duringDrag.scrubbing
    && Math.abs(duringDrag.time - (playhead.before + 2.5)) < 0.06 && !afterDrag.dragging && !afterDrag.scrubbing
    && Math.abs(afterDrag.time - duringDrag.time) < 0.03, `${playhead.before.toFixed(2)}s -> ${afterDrag.time.toFixed(2)}s`);

  await c.send("Emulation.setDeviceMetricsOverride", { width: 376, height: 365, deviceScaleFactor: 1, mobile: false });
  await click('[data-cut-tool="media"]', "Media tool in compact viewport");
  const compactImport = await rect("#cutImport");
  check("Import Media remains clickable at 376x365", compactImport?.visible && compactImport.hit, JSON.stringify(compactImport));
  await c.send("Emulation.clearDeviceMetricsOverride");

  const splitFixture = JSON.parse(JSON.stringify(fixture));
  splitFixture.clips[0].fadeIn = 0.4;
  splitFixture.clips[0].fadeOut = 0.6;
  await evaluate(`(() => {
    localStorage.setItem('capri-cut-project-v1:${PROJECT_ID}', ${JSON.stringify(JSON.stringify(splitFixture))});
    location.reload();
    return true;
  })()`);
  await waitFor("!!window.CapriCut && !!document.querySelector('#cutScreen')", "split fixture boot");
  await evaluate("window.CapriCut.open()");
  await waitFor("!document.querySelector('#cutProjectMenu').classList.contains('hidden')", "split project menu");
  await click(`[data-project-id="${PROJECT_ID}"]`, "split test project");
  await click('.cut-clip[data-clip-id="clip-ui-0"]', "clip to split");
  await rect("#cutPlayhead");
  await evaluate("document.querySelector('#cutPlayhead').focus()");
  await key("Home", "Home", 36);
  await key("ArrowRight", "ArrowRight", 39);
  await key("ArrowRight", "ArrowRight", 39);
  await click("#cutSplit", "Split clip");
  const splitClips = (await project()).clips;
  check("split keeps outer fades and removes the artificial inner fades", splitClips.length === 3
    && splitClips[0].fadeIn === 0.4 && splitClips[0].fadeOut === 0 && splitClips[1].fadeIn === 0 && splitClips[1].fadeOut === 0.6,
    `left=${splitClips[0]?.fadeIn}/${splitClips[0]?.fadeOut} right=${splitClips[1]?.fadeIn}/${splitClips[1]?.fadeOut}`);

  const malformedId = `project-ui-malformed-${Date.now().toString(36)}`;
  const malformedFixture = { ...splitFixture, id: malformedId, name: "Malformed project recovery", clips: [null, splitFixture.clips[0]], texts: [null] };
  await evaluate(`(() => {
    localStorage.setItem('capri-cut-projects-v1', ${JSON.stringify(JSON.stringify({ activeId: malformedId, projects: [{ id: malformedId, name: malformedFixture.name, ratio: "16:9", duration: 2, clips: 1, updatedAt: now }] }))});
    localStorage.setItem('capri-cut-project-v1:${malformedId}', ${JSON.stringify(JSON.stringify(malformedFixture))});
    location.reload();
    return true;
  })()`);
  await waitFor("!!window.CapriCut && !!document.querySelector('#cutScreen')", "malformed project boot");
  await evaluate("window.CapriCut.open()");
  await waitFor("!document.querySelector('#cutProjectMenu').classList.contains('hidden')", "malformed project menu");
  await click(`[data-project-id="${malformedId}"]`, "malformed test project");
  await waitFor("document.querySelectorAll('.cut-clip[data-clip-id]').length === 1", "malformed entries removed");
  check("malformed saved entries cannot make a project unopenable", true);

  const lookProjectId = `project-ui-look-${Date.now().toString(36)}`;
  const lookFixture = { ...JSON.parse(JSON.stringify(fixture)), id: lookProjectId, name: "Detached look verification" };
  await evaluate(`(() => {
    localStorage.setItem('capri-cut-projects-v1', ${JSON.stringify(JSON.stringify({ activeId: lookProjectId, projects: [{ id: lookProjectId, name: lookFixture.name, ratio: "16:9", duration: 9.55, clips: 2, updatedAt: now }] }))});
    localStorage.setItem('capri-cut-project-v1:${lookProjectId}', ${JSON.stringify(JSON.stringify(lookFixture))});
    location.reload();
    return true;
  })()`);
  await waitFor("!!window.CapriCut && !!document.querySelector('#cutScreen')", "look fixture boot");
  await evaluate("window.CapriCut.open()");
  await waitFor("!document.querySelector('#cutProjectMenu').classList.contains('hidden')", "look project menu");
  await click(`[data-project-id="${lookProjectId}"]`, "look test project");
  await click('.cut-clip[data-clip-id="clip-ui-0"]', "filtered clip to delete");
  await click("#cutDelete", "Delete filtered media");
  let lookProject = await evaluate(`JSON.parse(localStorage.getItem('capri-cut-project-v1:${lookProjectId}'))`);
  check("deleting media keeps its filter as a detached look", lookProject.clips.length === 1 && lookProject.detachedLooks?.length === 1
    && lookProject.detachedLooks[0].effect === "cine" && Math.abs(lookProject.detachedLooks[0].start) < 0.001
    && Math.abs(lookProject.detachedLooks[0].duration - 5) < 0.001, JSON.stringify(lookProject.detachedLooks?.[0] || null));
  const detachedId = lookProject.detachedLooks[0].id;
  await waitFor(`!!document.querySelector('[data-look-id="${detachedId}"]')`, "detached look segment");
  await evaluate("location.reload()");
  await waitFor("!!window.CapriCut && !!document.querySelector('#cutScreen')", "detached look reload");
  await evaluate("window.CapriCut.open()");
  await waitFor("!document.querySelector('#cutProjectMenu').classList.contains('hidden')", "detached look menu");
  await click(`[data-project-id="${lookProjectId}"]`, "reopened look project");
  await waitFor(`!!document.querySelector('[data-look-id="${detachedId}"]')`, "persisted detached look segment");
  await click(`[data-look-id="${detachedId}"]`, "detached look");
  check("detached look opens its own inspector", await evaluate("document.querySelector('#cutInspectorTitle').textContent === 'DETACHED LOOK'"));
  await click('[data-cut-tool="filters"]', "Filters tool");
  await click('[data-filter="warm"]', "Warm filter");
  lookProject = await evaluate(`JSON.parse(localStorage.getItem('capri-cut-project-v1:${lookProjectId}'))`);
  check("detached look remains editable", lookProject.detachedLooks?.[0]?.effect === "warm");
  await click('[data-action="attach-look"]', "Attach detached look");
  lookProject = await evaluate(`JSON.parse(localStorage.getItem('capri-cut-project-v1:${lookProjectId}'))`);
  check("detached look attaches to replacement media", lookProject.detachedLooks.length === 0 && lookProject.clips.length === 1
    && lookProject.clips[0].effect === "warm");
  await click("#cutUndo", "Undo look attachment");
  lookProject = await evaluate(`JSON.parse(localStorage.getItem('capri-cut-project-v1:${lookProjectId}'))`);
  check("undo restores the detached look", lookProject.detachedLooks?.length === 1 && lookProject.detachedLooks[0].effect === "warm"
    && lookProject.clips[0].effect === "none");

  c.close();
  console.log(failures ? `\n${failures} UI CHECK(S) FAILED` : "\nALL PACKAGED UI CHECKS PASSED");
  process.exit(failures ? 1 : 0);
})().catch((error) => {
  console.error(error.stack || error.message || error);
  process.exit(1);
});
