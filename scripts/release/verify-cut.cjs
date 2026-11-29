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
  (html.match(/id="cutPlayToggle"/g) || []).length === 1
  && !/id="cut(Play|Pause)"/.test(html)
  && html.includes('data-playback="toggle"')
  && html.includes("▶︎"));
ok("playback glyph follows actual playback", js.includes('playing ? "❚❚" : "▶︎"'));
ok("active look bar sits over the preview", hasAll(html, [
  'class="cut-preview-stack"', 'id="cutActiveLook"', 'id="cutActiveLookName"',
  'id="cutLookAmount"', 'id="cutLookRemove"', 'id="cutPreview"',
]));
ok("timeline includes look lane and transition join", hasAll(html, [
  'id="cutLookTrack"', 'class="cut-track look-track"', 'id="cutVideoTrack"', 'id="cutPlayhead"',
]));
ok("project menu includes all navigation actions", hasAll(html, [
  'id="cutProjectMenu"', 'id="cutNewProject"', 'id="cutProjectList"',
  'id="cutMenuReturn"', 'id="cutMenuCapri"', 'id="cutProjectName"',
]));
ok("timeline actions use distinctive icons", hasAll(html, [
  'id="cutUndo"', "↶", 'id="cutRedo"', "↷", 'id="cutDelete"', "🗑️",
]));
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
ok("renderer blends partial-strength looks", hasAll(renderer, [
  "function pushLook", "clean.effectAmount = clamp(clean.effectAmount, 0, 1, 1)",
  "split=2[lookbase", "blend=all_expr=", "pushLook(filters,",
]));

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
}

console.log(failures === 0 ? "\nALL CAPRI CUT CHECKS PASSED" : `\n${failures} CAPRI CUT CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
