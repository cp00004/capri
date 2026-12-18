"use strict";

process.chdir(require("path").join(__dirname, "..", ".."));
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const appRoot = path.resolve(process.argv[2] || ".");
const publicRoot = path.join(appRoot, "public");
const rendererPath = path.join(appRoot, "lib", "capri-cut.cjs");
let failures = 0;
const ok = (label, condition, detail = "") => {
  console.log(`${condition ? "PASS" : "FAIL"}  ${label}${detail ? "  " + detail : ""}`);
  if (!condition) failures += 1;
};
const read = (file) => fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
const hasAll = (text, needles) => needles.every((needle) => text.includes(needle));

for (const file of ["index.html", "cut.js", "cut.css"]) {
  const full = path.join(publicRoot, file);
  ok(`Capri Cut public/${file} exists`, fs.existsSync(full));
  if (fs.existsSync(full)) ok(`Capri Cut public/${file} has no BOM`, read(full).charCodeAt(0) !== 0xfeff);
}
ok("Capri Cut renderer exists", fs.existsSync(rendererPath));
if (failures) process.exit(1);

const html = read(path.join(publicRoot, "index.html"));
const js = read(path.join(publicRoot, "cut.js"));
const css = read(path.join(publicRoot, "cut.css"));
const renderer = read(rendererPath);

try {
  new vm.Script(js, { filename: "public/cut.js" });
  new vm.Script(renderer, { filename: "lib/capri-cut.cjs" });
  ok("editor and renderer parse", true);
} catch (err) {
  ok("editor and renderer parse", false, err.message);
}
if (failures) process.exit(1);

ok("editor has one unified playback toggle",
  (html.match(/id="cutPlayToggle2"/g) || []).length === 1
  && !/id="cut(Play|Pause)"/.test(html)
  && html.includes('data-playback="toggle"')
  && html.includes('<polygon points="6 4 20 12 6 20 6 4"'));
ok("playback glyph follows actual playback", js.includes('playing ? "Pause video" : "Play video"'));
ok("active look bar sits over the preview", hasAll(html, [
  'class="cut-preview-stack"', 'id="cutActiveLook"', 'id="cutActiveLookName"',
  'id="cutLookAmount"', 'id="cutLookRemove"', 'id="cutPreview"',
]));
ok("preview stack constrains every aspect ratio", /\.cut-preview-stack\s*\{[^}]*height:\s*100%;[^}]*overflow:\s*hidden/s.test(css)
  && /\.cut-preview\s*\{[^}]*object-fit:\s*contain/s.test(css) && js.includes("layoutPreviewStage()"));
ok("resize popover present", hasAll(html, ['id="cutResizeToggle"', 'id="cutResizePop"', 'data-resize-ratio="4:3"', 'data-resize-matchsize']));
ok("timeline includes look lane and transition join", hasAll(html, [
  'id="cutLookTrack"', 'class="cut-track look-track"', 'id="cutVideoTrack"', 'id="cutPlayhead"',
]));
ok("project menu includes all navigation actions", hasAll(html, [
  'id="cutProjectMenu"', 'id="cutNewProject"', 'id="cutProjectList"',
  'id="cutMenuReturn"', 'id="cutMenuCapri"', 'id="cutProjectName"',
]));
ok("timeline actions use distinctive icons",
  /id="cutUndo"[^>]*><svg/.test(html)
  && /id="cutRedo"[^>]*><svg/.test(html)
  && /id="cutDelete"[^>]*><svg/.test(html));
ok("projects have isolated persistent identities", hasAll(js, [
  'const PROJECT_INDEX_KEY = "capri-cut-projects-v1"',
  "function projectStorageKey", "function normalizeProject", "function restore",
  "normalizeProject(readStored(STORAGE_KEY))", "function createProject", "function openProject",
]));
const openBody = js.match(/function open\(\) \{([\s\S]*?)\n  \}/)?.[1] || "";
ok("Capri Cut launches at the project menu", openBody.includes("restore();")
  && openBody.includes("openProjectMenu();") && !openBody.includes("closeProjectMenu();"));
ok("menu launch does not save an empty draft", hasAll(js, [
  "projectPersisted: false", "const persisted = Boolean(project);",
  "if (!state.project || !state.projectId || !state.projectPersisted) return;",
  "state.projectPersisted && project.id === state.projectId",
]));
ok("legacy clips receive normalized look strength", js.includes("clip.effectAmount = clamp(clip.effectAmount, 0, 1, 1)"));
ok("playhead uses an animation-frame ticker", hasAll(js, [
  "let playheadFrame = 0", "const syncPlayheadTicker", "playheadFrame = requestAnimationFrame(tick)",
  'addEventListener("play", syncPlayheadTicker)',
]));
ok("preview plays natively with no background render", hasAll(js, [
  "function syncLivePreview()", "function startLivePlayback()", "function engineTick(ts)",
  "function transitionStyleAt(", "function drawLiveFxOverlay()", "function updateTextLayer()",
]) && !js.includes("window.capriCut.preview(") && !/await window\.capriCut\.preview/.test(js));
ok("scrubbing suppresses selection and captures the pointer", hasAll(js, [
  'document.body.classList.add("cut-scrubbing")',
  'setPointerCapture(event.pointerId)', "releasePointerCapture(pointerId)",
  'addEventListener("pointercancel"', 'addEventListener("lostpointercapture"',
  'addEventListener("pointerup"', "event.preventDefault()",
]));
ok("scrubbing styles prevent text selection", hasAll(css, [
  "body.cut-scrubbing", "user-select: none", ".cut-timeline-inner.scrubbing",
  ".cut-playhead::before", "touch-action: none",
]));
ok("full playhead line accepts pointer dragging",
  /\.cut-playhead\s*\{[^}]*pointer-events:\s*auto;[^}]*cursor:\s*grab/s.test(css));
ok("card drags let timeline drops pass through the playhead", hasAll(css, [
  "body.cut-look-dragging .cut-playhead", "body.cut-look-dragging .cut-playhead::before", "pointer-events: none",
]) && hasAll(js, [
  'document.body.classList.add("cut-look-dragging")',
  'document.body.classList.remove("cut-look-dragging")',
]));
ok("looks and transitions carry dedicated drag payloads", hasAll(js, [
  'const EFFECT_DRAG_TYPE = "application/x-capri-effect"',
  'const TRANSITION_DRAG_TYPE = "application/x-capri-transition"',
  "setData(TRANSITION_DRAG_TYPE", "setData(EFFECT_DRAG_TYPE",
  'addEventListener("drop"', "dropEffectOnPreview", "dropTransitionOnPreview",
]));
ok("timeline renders look segments and transition markers", hasAll(js, [
  'class="cut-look-segment', 'class="cut-transition-marker',
  'data-transition-clip-id', 'data-transition-style',
]));
ok("active look size updates the project and undo snapshot", hasAll(js, [
  "state.editBefore = snapshot()", "clip.effectAmount = clamp(",
  '$("cutLookAmount").addEventListener("change"', "commitInspectorEdit(true)",
]));
ok("editor shortcuts do not reach the app microphone handler", js.includes('event.stopPropagation(); togglePlay()')
  && js.includes('event.stopPropagation(); deleteSelected()'));
ok("renderer composites timed and transformed looks", hasAll(renderer, [
  "function pushLook", "function effectRange", "clean.effectAmount = clamp(clean.effectAmount, 0, 1, 1)",
  "split=2${base}${src}", "format=yuva420p", "colorchannelmixer=aa=", "overlay=x=", "overlay=0:0:eval=frame", "enable='between(t,",
  "scale=${width}:${height}", "pushLook(filters,",
]) && !renderer.includes("blend=all_expr="));
ok("manual adjustments remain independent of preset strength", hasAll(renderer, [
  "function adjustmentChain", "[txbase${id}][txdone${id}]overlay=x='", "${adjustments ? `,${adjustments}` : \"\"}${output}",
]));
ok("effect settings normalize geometry, motion, and range", hasAll(js, [
  "const EFFECT_SETTING_DEFAULTS", "function normalizeEffectSettings", "clip.effectSettings = normalizeEffectSettings(clip)",
  'prop === "effectStart"', 'prop === "effectDuration"', "EFFECT_SETTING_PROPS.has(prop)",
]));
ok("background controls expose mode, colour, blur, dim, zoom, drift, and speed", hasAll(js, [
  "const BACKGROUND_PROPS", "const backgroundControls", 'data-prop="${prop}"', "backgroundMode", "backgroundColor",
  "backgroundBlur", "backgroundDim", "backgroundZoom", "backgroundDrift", "backgroundSpeed",
]) && hasAll(renderer, ["function backgroundConfig", 'background.mode === "solid"', 'background.mode === "mirror"', "boxblur="]));
ok("background cover scaling uses canvas dimensions", renderer.includes("force_original_aspect_ratio=increase:force_divisible_by=2")
  && renderer.includes("ceil(${width}*${zoom}/2)*2"));
ok("effect ranges have pointer and keyboard resize handles", hasAll(js, [
  'data-look-handle="start"', 'data-look-handle="end"', "const resizeRangeAt", "const finishRangeDrag",
  'document.body.classList.add("cut-range-dragging")', 'addEventListener("pointercancel"', 'addEventListener("keydown"',
]) && hasAll(css, ["body.cut-range-dragging", ".cut-look-handle.start", ".cut-look-handle.end"]));
ok("transition ranges use shared contextual bounds in editor and renderer", hasAll(js, [
  "function transitionBounds", "function clipTransitionBounds", "clip.transition?.start", "const resizeRangeAt", 'data-${type}-handle="${edge}"',
  "transitionBounds(prev, clipDuration(prev), clipDuration(clip)).start", "end - bounds.maxDuration", "start + bounds.maxDuration",
]) && hasAll(renderer, [
  "function transitionBounds", "transitionBounds(prev, clipDuration(prev), clipDuration(next))",
  "tpad=stop_mode=clone:stop_duration=", "transition=custom:expr=", "visualJoin(timeline,", "fadeOut: -bounds.start",
]));
ok("transition marker width follows duration", js.includes("Math.max(14, duration * PX_PER_SECOND)")
  && !/\.cut-transition-marker\s*\{[^}]*margin-left:\s*-/s.test(css));
ok("split preserves every intersecting look range", hasAll(js, [
  "const instEnd = inst.start + inst.duration", "if (inst.start < relative)", "if (instEnd > relative)",
  "rightInstances.push({", "item.effects = leftInstances;", "right.effects = rightInstances;",
]));
const splitBody = js.match(/function splitSelected\(\) \{([\s\S]*?)\n  \}/)?.[1] || "";
ok("split removes fades from the new hard boundary", (splitBody.match(/item\.fadeOut = 0;/g) || []).length === 2
  && (splitBody.match(/right\.fadeIn = 0;/g) || []).length === 2);
ok("project loading drops malformed clip and text entries", hasAll(js, [
  "project.clips = project.clips.filter", "project.texts = project.texts.filter",
  'typeof clip === "object" && !Array.isArray(clip)', 'typeof text === "object" && !Array.isArray(text)',
]));
ok("deleted media leaves an editable detached look", hasAll(js, [
  "function normalizeDetachedLook", "project.detachedLooks =", "state.project.detachedLooks.splice(state.project.detachedLooks.indexOf(item) + 1, 0, copy)",
  'data-look-id=', 'data-action="attach-look"', "function attachLook", "state.project.detachedLooks.filter",
]));
ok("renderer timing uses sanitized clips", hasAll(renderer, [
  "const timeline = { ...project, clips }", "projectDuration(timeline)", "timelineVisualDuration(timeline)",
  "visualJoin(timeline,", "visualStart(timeline,", "apad=whole_dur=",
]));
ok("saved canvas dimensions are normalized", hasAll(js, [
  'project.width = clamp(project.width || 1280, 320, 3840, 1280)', 'project.height = clamp(project.height || 720, 180, 2160, 720)',
]) && hasAll(renderer, ["const projectWidth = clamp(project.width || 1280, 320, 3840, 1280)", "const ratio = projectWidth / projectHeight"]));
ok("saved ratio labels follow authoritative canvas dimensions", js.includes('project.ratio = Object.entries(RATIOS).find'));
const exportBody = js.match(/async function runExport\(\) \{([\s\S]*?)\n  \}/)?.[1] || "";
ok("export uses a clone and never changes the project ratio", hasAll(exportBody, [
  "const project = clone(state.project)", "project.ratio = ratio", "project.width, project.height] = RATIOS[ratio]",
]) && !exportBody.includes("setRatio(") && !exportBody.includes("state.project.ratio ="));
ok("custom canvases remain selected for export", html.includes('<option value="CUSTOM">')
  && js.includes('state.project.ratio in RATIOS ? state.project.ratio : "CUSTOM"'));
ok("preview dimensions stay even and preserve every ratio", renderer.includes("Math.max(2, Math.round(width / ratio / 2) * 2)"));
ok("custom shader previews use a lighter proxy", hasAll(renderer, [
  "const customTransition = visualClips.slice(0, -1).some", "const previewWidth = customTransition ? 480 : 960;",
  "const fps = preview ? (customTransition ? 12 : 30) : 30;",
]));
ok("catalogue headings and strength labels are current", hasAll(html, [
  "EFFECTS &amp; GRADING", "COLOUR &amp; LUT PRESETS", "TRANSITIONS</p>", "<span>STRENGTH</span>", 'aria-label="Look strength"',
]));
ok("licensed LUT assets and notices are packaged", ["calido.cube", "frio.cube", "cine.cube", "dcinelike.cube", "normal-base.cube", "normal-skin.cube", "amber-haze.cube", "caramel-plum.cube", "polaroid-mint.cube"].every((file) => {
  const asset = path.join(appRoot, "lib", "presets", "luts", file);
  return fs.existsSync(asset) && read(asset).includes("LUT_3D_SIZE");
}) && ["LICENSE-rodaje-filtros.txt", "LICENSE-xfade-easing.txt", "LICENSE-gl-transitions.txt", "LICENSE-ircgraphic-cc0.txt", "LICENSE-striped-purple.txt", "LICENSE-wallmgr.txt", "SOURCES.txt"].every((file) => {
  const asset = path.join(appRoot, "lib", "presets", file);
  return fs.existsSync(asset) && fs.statSync(asset).size > 100;
}));
ok("Windows packaging includes local preset assets", ["luts/cine.cube", "luts/dcinelike.cube", "luts/amber-haze.cube", "transitions/custom-transitions.cjs", "transitions/shaders/pixelate.frag", "transitions/shaders/slide.frag", "transitions/shaders/glitch.frag"].every((file) =>
  fs.existsSync(path.join(appRoot, "lib", "presets", file))));

const catalog = (name) => {
  const match = js.match(new RegExp(`const ${name} = ([\\s\\S]*?);\\n`));
  if (!match) return null;
  return vm.runInNewContext(`(${match[1]})`, { TRANSITION_TONES: {} });
};
const effects = catalog("EFFECTS");
const transitions = catalog("TRANSITIONS");
const audioEffects = catalog("AUDIO_EFFECTS");
let backend = null;
try { backend = require(rendererPath); } catch (err) { ok("Capri Cut renderer loads", false, err.message); }
if (backend) {
  const compare = (label, frontend, back) => {
    if (!Array.isArray(frontend)) { ok(`${label} catalogue parses`, false); return; }
    const ids = frontend.map((item) => item.id);
    const missing = ids.filter((id) => !(id in back));
    const stale = Object.keys(back).filter((id) => !ids.includes(id));
    ok(`${label} catalogue matches renderer`, missing.length === 0 && stale.length === 0,
      `missing=${missing.join(",") || "none"} stale=${stale.join(",") || "none"}`);
  };
  compare("effect", effects, backend.EFFECT_CHAINS);
  compare("transition", transitions, backend.TRANSITIONS);
  compare("audio effect", audioEffects, backend.AUDIO_EFFECT_CHAINS);
  const newFilters = ["adaptive_sharpen", "deband", "deflicker", "nlmeans"];
  ok("new filters have export chains, live-preview proxies, and filter-pane entries", newFilters.every((id) =>
    Array.isArray(backend.EFFECT_CHAINS[id]) && js.includes(`${id}:`) &&
    (id === "deband" || js.includes(`"${id}"`))));
  const newTransitions = ["circlecrop", "circleclose", "distance", "smoothright", "smoothup", "smoothdown", "vertclose", "hrslice", "vdslice", "wipetl", "wipetr", "wipebl", "wipebr"];
  ok("new native xfade transitions are exposed to editor and renderer", newTransitions.every((id) =>
    backend.TRANSITIONS[id] === id && js.includes(`["${id}",`) && read(path.join(appRoot, "server.js")).includes(`"${id}"`)));
  const server = read(path.join(appRoot, "server.js"));
  const allowlist = (name) => {
    const body = server.match(new RegExp(`const ${name} = new Set\\(\\[([^\\]]+)\\]\\)`))?.[1] || "";
    return new Set([...body.matchAll(/"([^"]+)"/g)].map((match) => match[1]));
  };
  const suggestedEffects = allowlist("CUT_EFFECTS");
  const suggestedTransitions = allowlist("CUT_TRANSITIONS");
  const missingSuggestions = [
    ...effects.filter((item) => !suggestedEffects.has(item.id)).map((item) => `effect:${item.id}`),
    ...transitions.filter((item) => !suggestedTransitions.has(item.id)).map((item) => `transition:${item.id}`),
  ];
  ok("AI suggestion allowlists include every preset", missingSuggestions.length === 0, missingSuggestions.join(",") || "none");
}

if (!process.argv[2]) ok("served root editor matches public sources", ["index.html", "cut.js", "cut.css"].every((file) => {
  const publicFile = path.join(appRoot, "public", file);
  const rootFile = path.join(appRoot, file);
  return fs.existsSync(rootFile) && fs.readFileSync(rootFile).equals(fs.readFileSync(publicFile));
}));
console.log(failures === 0 ? "\nALL CAPRI CUT CHECKS PASSED" : `\n${failures} CAPRI CUT CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
