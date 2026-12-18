"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const { app, dialog, shell } = require("electron");
const clipping = require("./clipping/media-analytics.cjs");
const CUSTOM_TRANSITIONS = require("./presets/transitions/custom-transitions.cjs");

const ffmpegPath = clipping.paths.ffmpegPath;
const ffprobePath = clipping.paths.ffprobePath;
const MEDIA_EXTS = new Set([".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".png", ".jpg", ".jpeg", ".webp"]);
const TRANSITIONS = {
  cut: "cut",
  "dissolve": "dissolve",
  "blurdissolve": "hblur",
  "checker": "pixelize",
  "noisedissolve": "dissolve",
  "wipeleft": "wipeleft",
  "wiperight": "wiperight",
  "wipeup": "wipeup",
  "wipedown": "wipedown",
  "featherwipe": "smoothleft",
  "circlewipe": "circleopen",
  "diamondwipe": "rectcrop",
  "starwipe": "rectcrop",
  "boxwipe": "rectcrop",
  "blinds": "hlslice",
  "lumawipe": "smoothleft",
  "ripplewipe": "smoothleft",
  "barnopen": "horzopen",
  "barnClose": "horzclose",
  "slideleft": "slideleft",
  "slideright": "slideright",
  "slideup": "slideup",
  "slidedown": "slidedown",
  "pushleft": "coverleft",
  "pushright": "coverright",
  "pushup": "coverup",
  "pushdown": "coverdown",
  "squeeze": "squeezeh",
  "zoomin": "zoomin",
  "zoomout": "zoomin",
  "crosszoom": "zoomin",
  "spin": "radial",
  "pageturn": "glpagecurl",
  "burn": "fadeblack",
  "matrix": "vuslice",
  "clock": "radial",
  "whiteflash": "fadewhite",
  "blackflash": "fadeblack",
  "hexdissolve": "pixelize",
  "blockdissolve": "pixelize",
  "additivedissolve": "dissolve",
  "multiplydissolve": "dissolve",
  "diagonaldown": "diagbr",
  "diagonalup": "diagtr",
  "curtain": "horzopen",
  "pinwheel": "radial",
  "zipperwipe": "vuslice",
  "puzzlewipe": "vuslice",
  "sweepwipe": "diagtr",
  "fliphorizontal": "glcube",
  "flipvertical": "glcube",
  "swing": "gldoorway",
  "whippan": "smoothleft",
  "zoomtwist": "radial",
  "radialbloom": "zoomin",
  "glass": "fade",
  "stripslide": "vuslice",
  "glitchcut": "signalglitch",
  "screendissolve": "dissolve",
  "overlaydissolve": "dissolve",
  "darkendissolve": "dissolve",
  "lightendissolve": "dissolve",
  "colorburndissolve": "dissolve",
  "colordodgedissolve": "dissolve",
  "hardlightdissolve": "dissolve",
  "softlightdissolve": "dissolve",
  "differencedissolve": "dissolve",
  "exclusiondissolve": "dissolve",
  "huedissolve": "dissolve",
  "saturationdissolve": "dissolve",
  "colordissolve": "dissolve",
  "luminositydissolve": "dissolve",
  "ditherdissolve": "pixelize",
  "halftonedissolve": "pixelize",
  "linedissolve": "hlslice",
  "vlinedissolve": "hlslice",
  "diaglinedissolve": "hlslice",
  "crosshatchdissolve": "hlslice",
  "dotdissolve": "pixelize",
  "scanlinedissolve": "hlslice",
  "dominoeffect": "dissolve",
  "gravitydissolve": "dissolve",
  "vacuumdissolve": "dissolve",
  "flyindissolve": "dissolve",
  "flipcells": "glcube",
  "zoomcells": "dissolve",
  "posterizedissolve": "dissolve",
  "kaleidoscope": "dissolve",
  "bokehdissolve": "dissolve",
  "particledissolve": "dissolve",
  "trianglewipe": "rectcrop",
  "pentagonwipe": "rectcrop",
  "hexagonwipe": "rectcrop",
  "heptagonwipe": "rectcrop",
  "octagonwipe": "rectcrop",
  "decagonwipe": "rectcrop",
  "burstwipe": "wipeleft",
  "sunburstwipe": "wipeleft",
  "heartwipe": "rectcrop",
  "arrowwipe": "rectcrop",
  "keyholewipe": "rectcrop",
  "crosswipe": "rectcrop",
  "hourglasswipe": "rectcrop",
  "spiralwipe": "radial",
  "ringwipe": "circleopen",
  "radialblinds": "hlslice",
  "splitwipe": "horzopen",
  "gridwipe": "vuslice",
  "vblinds": "hlslice",
  "waveblinds": "hlslice",
  "cornerwipeNE": "diagtr",
  "cornerwipeSE": "diagbr",
  "cornerwipeSW": "diagbl",
  "revealleft": "revealleft",
  "revealright": "revealright",
  "revealup": "revealup",
  "revealdown": "revealdown",
  "slidediagUL": "diagtl",
  "slidediagUR": "diagtl",
  "slidediagDL": "diagtl",
  "slidediagDR": "diagtl",
  "pushdiagUL": "coverleft",
  "pushdiagUR": "coverright",
  "pushdiagDL": "coverleft",
  "pushdiagDR": "coverright",
  "squeezeV": "squeezev",
  "rollleft": "smoothleft",
  "rollright": "smoothleft",
  "rollup": "smoothleft",
  "rolldown": "smoothleft",
  "barnvertical": "vertopen",
  "curtainV": "vertopen",
  "turnleft": "glcube",
  "turnright": "glcube",
  "turnup": "glcube",
  "turndown": "glcube",
  "foldover": "glpagecurl",
  "zoomblurdissolve": "zoomin",
  "punchzoom": "zoomin",
  "divezoom": "zoomin",
  "zoomrotate": "zoomin",
  "explodezoom": "zoomin",
  "implodezoom": "zoomin",
  "iriszoom": "circleopen",
  "whipzoom": "zoomin",
  "vhscut": "signalglitch",
  "datamosh": "signalglitch",
  "crtpoweron": "fadeblack",
  "liquidwipe": "fade",
  "tunnelwipe": "fade",
  "spotlightwipe": "fade",
  "prismcut": "signalglitch",
  "inkspill": "fade",
  "waterripple": "fade",
  "neoncut": "fade",
  "sketchcut": "fade",
  "fracturecut": "signalglitch",
  "lightleak": "fadewhite",
  "filmstrip": "fade",
  "glitchblinds": "signalglitch",
  "matrixrain": "vuslice",
  "mirrorwipe": "fade",
  "heartbeat": "fade",
  "flashcolor": "fadegrays",
  "flashstrobe": "fadewhite",
  // Native FFmpeg xfade options with no existing direct catalogue entry.
  circlecrop: "circlecrop",
  circleclose: "circleclose",
  distance: "distance",
  smoothright: "smoothright",
  smoothup: "smoothup",
  smoothdown: "smoothdown",
  vertclose: "vertclose",
  hrslice: "hrslice",
  vdslice: "vdslice",
  wipetl: "wipetl",
  wipetr: "wipetr",
  wipebl: "wipebl",
  wipebr: "wipebr",
  // Kadro transitions
  kadro_tr_dissolve: "dissolve", kadro_tr_fadeBlack: "fadeblack", kadro_tr_fadeWhite: "fadewhite",
  kadro_tr_wipeRight: "wiperight", kadro_tr_wipeLeft: "wipeleft", kadro_tr_wipeDown: "wipedown",
  kadro_tr_wipeUp: "wipeup", kadro_tr_wipeDiagonal: "diagtl",
  kadro_tr_slideLeft: "slideleft", kadro_tr_slideRight: "slideright", kadro_tr_slideUp: "slideup", kadro_tr_slideDown: "slidedown",
  kadro_tr_pushLeft: "coverleft", kadro_tr_pushRight: "coverright", kadro_tr_pushUp: "coverup", kadro_tr_pushDown: "coverdown",
  kadro_tr_zoomIn: "zoomin", kadro_tr_zoomOut: "zoomin", kadro_tr_iris: "circleopen",
  kadro_tr_clock: "radial", kadro_tr_blur: "hblur", kadro_tr_spin: "radial",
  "cc_crossfade": "dissolve",
  "cc_zoomfade": "zoomin",
  "cc_spinzoom": "spin",
  "cc_blurfade": "blurdissolve",
  "cc_blursweep": "blurdissolve",
  "cc_circle": "circlewipe",
  "cc_checkerboard": "checker",
  "cc_slideleft": "slideleft",
  "cc_whipblur": "whippan",
  "cc_split": "splitwipe",
  "cc_flip": "fliphorizontal",
  "cc_mix": "dissolve",
  "cc_left": "slideleft",
  "cc_right": "slideright",
  "cc_up": "slideup",
  "cc_down": "slidedown",
  "cc_open": "barnopen",
  "cc_clockwipe": "clock",
  "cc_zoomswipe": "crosszoom",
  "cc_fadeaway": "kadro_tr_fadeBlack",
  "cc_wipeleft": "wipeleft",
  "cc_pagecurl": "pageturn",
  "cc_n3dflip": "flipvertical",
  "cc_zoomtransition": "zoomin",
  "cc_zoommorph": "crosszoom",
  "cc_spinblur": "spin",
  "cc_circledissolve": "circlewipe",
};

let outputRoot = "";

function cutStateFile() {
  return path.join(app.getPath("userData"), "cut-output.json");
}

function resolveOutputRoot() {
  if (outputRoot && fs.existsSync(outputRoot)) return outputRoot;
  let wanted = "";
  try {
    const saved = JSON.parse(fs.readFileSync(cutStateFile(), "utf8"));
    if (saved?.dir) wanted = String(saved.dir);
  } catch { /* first run */ }
  if (!wanted) {
    let base = "";
    try { base = app.getPath("videos"); } catch { base = ""; }
    if (!base) {
      try { base = app.getPath("documents"); } catch { base = app.getPath("home"); }
    }
    wanted = path.join(base || app.getPath("home"), "Capri Cut");
  }
  outputRoot = path.resolve(wanted);
  return outputRoot;
}

function ensureWritableDir(dir) {
  const abs = path.resolve(String(dir || ""));
  fs.mkdirSync(abs, { recursive: true });
  const stat = fs.statSync(abs);
  if (!stat.isDirectory()) throw new Error(`Not a folder: ${abs}`);
  const probe = path.join(abs, `.capri-write-test-${Date.now()}`);
  try {
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
  } catch (err) {
    throw new Error(`The output folder is not writable: ${err?.message || err}`);
  }
  return abs;
}

function outputInfo() {
  try {
    const dir = ensureWritableDir(resolveOutputRoot());
    return { ok: true, dir };
  } catch (err) {
    return { ok: false, dir: resolveOutputRoot(), error: String(err?.message || err) };
  }
}

function setOutputRoot(dir) {
  outputRoot = ensureWritableDir(dir);
  try { fs.writeFileSync(cutStateFile(), JSON.stringify({ dir: outputRoot })); } catch { /* optional */ }
  return { ok: true, dir: outputRoot };
}

async function pickOutputRoot() {
  const result = await dialog.showOpenDialog({
    title: "Choose where Capri Cut exports",
    defaultPath: resolveOutputRoot(),
    properties: ["openDirectory", "createDirectory"],
  });
  if (result.canceled || !result.filePaths?.[0]) return { ok: false, canceled: true };
  return setOutputRoot(result.filePaths[0]);
}

function pickMedia() {
  return dialog.showOpenDialog({
    title: "Add media to Capri Cut",
    defaultPath: resolveOutputRoot(),
    properties: ["openFile", "multiSelections"],
    filters: [
      { name: "Video, audio and images", extensions: [...MEDIA_EXTS].map((x) => x.slice(1)) },
      { name: "Video", extensions: ["mp4", "mov", "mkv", "webm", "avi", "m4v"] },
      { name: "Audio", extensions: ["mp3", "wav", "m4a", "aac", "ogg", "flac"] },
      { name: "Images", extensions: ["png", "jpg", "jpeg", "webp"] },
    ],
  }).then((result) => result.canceled ? [] : result.filePaths || []);
}

function validMediaPath(raw) {
  const abs = path.resolve(String(raw || ""));
  if (!path.isAbsolute(String(raw || ""))) throw new Error("Media paths must be absolute local files.");
  if (!fs.existsSync(abs)) throw new Error(`That media file is missing: ${abs}`);
  const stat = fs.statSync(abs);
  if (!stat.isFile()) throw new Error(`Not a media file: ${abs}`);
  if (!MEDIA_EXTS.has(path.extname(abs).toLowerCase())) throw new Error(`Unsupported media type: ${path.extname(abs) || "unknown"}`);
  return abs;
}

function clamp(n, lo, hi, fallback = lo) {
  const value = Number(n);
  return Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback;
}

function safeName(name) {
  const clean = String(name || "Capri Cut")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return clean || "Capri Cut";
}

function effectRange(clip) {
  const total = Math.max(0.1, clipDuration(clip));
  const settings = clip?.effectSettings || {};
  const start = clamp(settings.start, 0, Math.max(0, total - 0.1), 0);
  const available = Math.max(0.1, total - start);
  return { start, duration: clamp(settings.duration, 0.1, available, available) };
}

function backgroundConfig(value) {
  const mode = ["blur", "solid", "mirror"].includes(value?.mode) ? value.mode : "blur";
  const color = /^#[0-9a-f]{6}$/i.test(String(value?.color || "")) ? String(value.color) : "#05070a";
  return {
    mode,
    color,
    blur: clamp(value?.blur, 0, 40, 18),
    dim: clamp(value?.dim, 0, 0.85, 0.22),
    zoom: clamp(value?.zoom, 1, 2, 1.08),
    drift: clamp(value?.drift, 0, 0.3, 0.06),
    speed: clamp(value?.speed, 0.1, 4, 0.7),
  };
}

let instanceCounter = 0;
function instanceUid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${(++instanceCounter).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// Canonical multi-instance effect list for a clip. Every instance keeps its
// own uid (never derived from the preset id, so duplicates are allowed),
// amount, enabled flag, clip-relative start/duration, order and parameters.
// Legacy clips that only carry clip.effect/clip.effectSettings are migrated
// to a single instance using that legacy timing window.
function effectInstances(clip) {
  const total = Math.max(0.1, clipDuration(clip));
  const legacyRange = effectRange(clip);
  const seen = new Set();
  const list = [];
  const raw = Array.isArray(clip?.effects) ? clip.effects : [];
  for (const entry of raw) {
    const isStr = typeof entry === "string";
    const id = String(isStr ? entry : (entry?.id || entry?.filterId || entry?.effectId || ""));
    if (!id || id === "none" || !EFFECT_CHAINS[id]) continue;
    let uid = isStr ? "" : String(entry?.uid || entry?.instanceId || "");
    if (!uid || seen.has(uid)) uid = instanceUid("fx");
    seen.add(uid);
    const start = clamp(isStr ? undefined : entry?.start, 0, Math.max(0, total - 0.1), legacyRange.start);
    const duration = clamp(isStr ? undefined : entry?.duration, 0.1, Math.max(0.1, total - start), legacyRange.duration);
    list.push({
      uid,
      id,
      kind: !isStr && (entry?.kind === "filter" || entry?.filterId) ? "filter" : "effect",
      amount: clamp(isStr ? 1 : entry?.amount, 0, 1, 1),
      enabled: isStr ? true : entry?.enabled !== false,
      start,
      duration,
      order: list.length,
      parameters: !isStr && entry?.parameters && typeof entry.parameters === "object" && !Array.isArray(entry.parameters) ? { ...entry.parameters } : {},
    });
  }
  if (!list.length && clip?.effect && clip.effect !== "none" && EFFECT_CHAINS[clip.effect]) {
    list.push({
      uid: instanceUid("fx"), id: String(clip.effect), kind: "effect",
      amount: clamp(clip.effectAmount, 0, 1, 1), enabled: true,
      start: legacyRange.start, duration: legacyRange.duration, order: 0, parameters: {},
    });
  }
  return list;
}

// Canonical multi-instance transition list for the join AFTER a clip.
// Instances from clip.transitions win, then legacy clip.transition.styles,
// then the single legacy clip.transition.style. Nothing is collapsed by id.
function transitionInstances(clip) {
  const sharedDuration = clamp(clip?.transition?.duration, 0.05, 1.5, 0.45);
  const sharedStart = clamp(clip?.transition?.start ?? -sharedDuration, -sharedDuration, -0.05, -sharedDuration);
  const seen = new Set();
  const list = [];
  const push = (rawId, entry) => {
    const id = String(rawId || "");
    if (!id || id === "cut" || !TRANSITIONS[id]) return;
    let uid = String(entry?.uid || entry?.instanceId || "");
    if (!uid || seen.has(uid)) uid = instanceUid("tr");
    seen.add(uid);
    const duration = clamp(entry?.duration, 0.05, 1.5, sharedDuration);
    const start = clamp(entry?.start ?? -duration, -duration, -0.05, -duration);
    list.push({
      uid, id, enabled: entry?.enabled !== false, duration, start, order: list.length,
      parameters: entry?.parameters && typeof entry.parameters === "object" && !Array.isArray(entry.parameters) ? { ...entry.parameters } : {},
    });
  };
  if (Array.isArray(clip?.transitions) && clip.transitions.length) {
    clip.transitions.forEach((entry) => push(typeof entry === "string" ? entry : (entry?.id || entry?.style || entry?.transitionId), typeof entry === "object" && entry ? entry : {}));
  }
  if (!list.length && Array.isArray(clip?.transition?.styles)) {
    clip.transition.styles.forEach((style) => push(style, {}));
  }
  if (!list.length) push(clip?.transition?.style, {});
  return list;
}

function syncEffectMirror(clean, instances) {
  const primary = [...instances].reverse().find((e) => e.enabled !== false) || instances[instances.length - 1] || null;
  clean.effect = primary ? primary.id : "none";
  if (primary) clean.effectAmount = primary.amount;
  return primary;
}

function syncTransitionMirror(clean, instances) {
  const enabled = instances.filter((t) => t.enabled !== false);
  const first = enabled[0] || null;
  const fallbackDuration = clamp(clean.transition?.duration, 0.05, 1.5, 0.45);
  clean.transition = {
    style: first ? first.id : "cut",
    styles: enabled.map((t) => t.id),
    duration: first ? first.duration : fallbackDuration,
    start: first ? first.start : -fallbackDuration,
  };
  return first;
}

// Append-only helpers: adding an instance never modifies or replaces any
// existing instance (mirrors the editor UI semantics, used by tests).
function addEffectInstance(clip, effectId, options = {}) {
  const id = String(effectId || "");
  if (!clip || !id || id === "none" || !EFFECT_CHAINS[id]) return null;
  const total = Math.max(0.1, clipDuration(clip));
  const start = clamp(options.start, 0, Math.max(0, total - 0.1), 0);
  const inst = {
    uid: options.uid || instanceUid("fx"), id,
    kind: options.kind === "filter" ? "filter" : "effect",
    amount: clamp(options.amount, 0, 1, 1),
    enabled: options.enabled !== false,
    start,
    duration: clamp(options.duration, 0.1, Math.max(0.1, total - start), Math.max(0.1, total - start)),
    order: Array.isArray(clip.effects) ? clip.effects.length : 0,
    parameters: { ...(options.parameters || {}) },
  };
  clip.effects = [...(Array.isArray(clip.effects) ? clip.effects : []), inst];
  clip.effect = inst.id;
  clip.effectAmount = inst.amount;
  clip.effectSettings = { ...(clip.effectSettings || {}), start: inst.start, duration: inst.duration };
  return inst;
}

function addTransitionInstance(clip, style, options = {}) {
  const id = String(style || "");
  if (!clip || !id || id === "cut" || !TRANSITIONS[id]) return null;
  const duration = clamp(options.duration ?? clip.transition?.duration, 0.05, 1.5, 0.45);
  const inst = {
    uid: options.uid || instanceUid("tr"), id,
    enabled: options.enabled !== false, duration,
    start: clamp(options.start ?? clip.transition?.start ?? -duration, -duration, -0.05, -duration),
    order: Array.isArray(clip.transitions) ? clip.transitions.length : 0,
    parameters: { ...(options.parameters || {}) },
  };
  clip.transitions = [...(Array.isArray(clip.transitions) ? clip.transitions : []), inst];
  syncTransitionMirror(clip, transitionInstances(clip));
  return inst;
}

function removeEffectInstance(clip, uid) {
  if (!clip) return null;
  clip.effects = (Array.isArray(clip.effects) ? clip.effects : []).filter((e) => e?.uid !== uid);
  clip.effects.forEach((e, i) => { e.order = i; });
  return syncEffectMirror(clip, effectInstances(clip));
}

function sanitizeClip(clip) {
  const clean = { ...clip, path: validMediaPath(clip.path) };
  clean.kind = clean.kind === "audio" ? "audio" : /\.(png|jpe?g|webp)$/i.test(clean.path) ? "image" : "video";
  clean.track = clean.kind === "audio" ? 0 : clamp(Math.floor(Number(clean.track) || 0), 0, 7);
  clean.start = clamp(clean.start, 0, 359999, 0);
  clean.duration = clamp(clean.duration, 0.1, 3600, 5);
  clean.sourceStart = clamp(clean.sourceStart, 0, 359999, 0);
  clean.speed = clamp(clean.speed, 0.25, 4, 1);
  clean.volume = clamp(clean.volume, 0, 2, 1);
  clean.brightness = clamp(clean.brightness, -0.5, 0.5, 0);
  clean.contrast = clamp(clean.contrast, 0.5, 2, 1);
  clean.saturation = clamp(clean.saturation, 0, 3, 1);
  clean.reverse = Boolean(clean.reverse);
  clean.effect = EFFECT_CHAINS[clean.effect] ? clean.effect : "none";
  // Every effect/filter instance survives sanitize unchanged in identity and
  // count (duplicates included); legacy single-effect clips migrate to one
  // instance. clip.effect/effectAmount/effectSettings below are only a
  // derived mirror of the primary (last enabled) instance.
  clean.effects = effectInstances(clip);
  clean.effectAmount = clamp(clean.effectAmount, 0, 1, 1);
  const effect = clean.effectSettings || {};
  clean.effectSettings = {
    scale: clamp(effect.scale, 0.25, 3, 1),
    x: clamp(effect.x, -0.5, 0.5, 0),
    y: clamp(effect.y, -0.5, 0.5, 0),
    rotation: clamp(effect.rotation, -180, 180, 0),
    opacity: clamp(effect.opacity, 0, 1, 1),
    motion: clamp(effect.motion, 0, 1, 0),
    speed: clamp(effect.speed, 0.1, 4, 1),
    ...effectRange(clean),
  };
  const primaryEffect = syncEffectMirror(clean, clean.effects);
  if (primaryEffect) {
    clean.effectSettings.start = primaryEffect.start;
    clean.effectSettings.duration = primaryEffect.duration;
  }
  clean.audioEffect = AUDIO_EFFECT_CHAINS[clean.audioEffect] ? clean.audioEffect : "none";
  // clip.transitions is canonical; clip.transition.{style,styles} is a
  // derived mirror (first enabled instance drives the xfade bounds).
  clean.transitions = transitionInstances(clip);
  syncTransitionMirror(clean, clean.transitions);
  return clean;
}

function visualLayout(project) {
  const visuals = (project?.clips || []).filter((c) => c.kind !== "audio" && clipTrackOf(c) === 0);
  const starts = [];
  let duration = 0;
  for (let i = 0; i < visuals.length; i += 1) {
    const clip = visuals[i];
    if (i > 0) {
      const prev = visuals[i - 1];
      const style = String(prev.transition?.style || "cut").toLowerCase();
      const join = style === "cut" || !TRANSITIONS[style]
        ? 0
        : -transitionBounds(prev, clipDuration(prev), clipDuration(clip)).start;
      duration -= join;
    }
    starts.push(duration);
    duration += clipDuration(clip);
  }
  return { visuals, starts, duration };
}

function timelineVisualDuration(project) {
  return visualLayout(project).duration;
}

function visualStart(project, target) {
  const layout = visualLayout(project);
  const index = layout.visuals.findIndex((clip) => clip === target || (target?.id && clip.id === target.id));
  return index < 0 ? 0 : layout.starts[index];
}

function visualJoin(project, index) {
  const layout = visualLayout(project);
  if (index < 0 || index >= layout.visuals.length - 1) return { fadeIn: 0, fadeOut: 0 };
  const clip = layout.visuals[index];
  const bounds = transitionBounds(clip, clipDuration(clip), clipDuration(layout.visuals[index + 1]));
  return { fadeIn: bounds.duration, fadeOut: -bounds.start };
}

function projectDuration(project) {
  const explicit = Number(project?.duration);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const audio = (project?.clips || []).filter((c) => c.kind === "audio")
    .reduce((end, c) => Math.max(end, clamp(c.start, 0, 359999, 0) + clipDuration(c)), 0);
  const overlays = (project?.clips || []).filter((c) => clipTrackOf(c) > 0)
    .reduce((end, c) => Math.max(end, clamp(c.start, 0, 359999, 0) + clipDuration(c)), 0);
  return Math.max(0.1, timelineVisualDuration(project), audio, overlays);
}

function clipTrackOf(clip) { const t = Math.floor(Number(clip?.track) || 0); return Number.isFinite(t) && t > 0 && t <= 7 ? t : 0; }
function clipDuration(clip) {
  const source = Math.max(0.1, Number(clip.duration) || 0);
  return source / Math.max(0.25, Math.min(4, Number(clip.speed) || 1));
}

function transitionDuration(clip) {
  if (clip?.transition?.style === "cut" || !clip?.transition?.style) return 0;
  return clamp(clip.transition.duration, 0.05, 1.5, 0.45);
}

function transitionBounds(clip, outgoingDuration, incomingDuration) {
  const requested = transitionDuration(clip);
  if (!requested) return { duration: 0, start: 0, maxDuration: 0 };
  const maxDuration = Math.max(0.05, Math.min(1.5, outgoingDuration * 0.45, incomingDuration * 0.45));
  const duration = clamp(requested, 0.05, maxDuration, 0.05);
  const start = clamp(clip.transition?.start ?? -duration, -duration, -0.05, -duration);
  return { duration, start, maxDuration };
}

function tempoChain(speed) {
  if (speed === 1) return "";
  const parts = [];
  let value = speed;
  while (value > 2) { parts.push("atempo=2"); value /= 2; }
  while (value < 0.5) { parts.push("atempo=0.5"); value /= 0.5; }
  parts.push(`atempo=${value}`);
  return parts.join(",");
}

const EFFECT_CHAINS = {
  none: [],
  calido: [], frio: [], cine: ["vignette=PI/6"], dcinelike: [], normalbase: [], normalskin: [], amberhaze: [], caramelplum: [], polarmint: [],
  "brightness": ["eq=brightness=0.12"],
  "contrast": ["eq=contrast=1.3"],
  "saturation": ["eq=saturation=1.45"],
  "grayscale": ["hue=s=0"],
  "sepia": ["colorchannelmixer=rr=1.05:rg=0.65:rb=0.25:gr=0.8:gg=0.6:gb=0.2:br=0.5:bg=0.35:bb=0.15"],
  "hue": ["hue=h=45"],
  "invert": ["negate"],
  "blur": ["gblur=sigma=3.0"],
  "sharpen": ["unsharp=5:5:1.1:5:5:0.4"],
  "emboss": ["convolution='-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2'"],
  "edge": ["edgedetect=low=0.08:high=0.22:mode=colormix"],
  "threshold": ["hue=s=0","lutrgb=r='if(gt(val,128),255,0)':g='if(gt(val,128),255,0)':b='if(gt(val,128),255,0)'"],
  "posterize": ["lutrgb=r='floor(val/64)*64':g='floor(val/64)*64':b='floor(val/64)*64'"],
  "colorkey": ["eq=contrast=1.05"],
  "chromakey": ["eq=contrast=1.05"],
  "vignette": ["vignette=PI/4"],
  "letterbox": ["drawbox=x=0:y=0:w=iw:h=ih*0.11:color=black@1:t=fill","drawbox=x=0:y=ih*0.89:w=iw:h=ih*0.11:color=black@1:t=fill"],
  "glow": ["gblur=sigma=2.0","eq=brightness=0.06:contrast=1.12:saturation=1.15"],
  "noise": ["noise=alls=14:allf=t+u"],
  "mosaic": ["scale=w=iw/12:h=ih/12:flags=area","scale=w=iw*12:h=ih*12:flags=neighbor"],
  "mirror": ["hflip"],
  "colortemp": ["colorbalance=rs=0.08:bs=-0.08"],
  "fade": ["eq=brightness=-0.04:contrast=0.95"],
  "levels": ["curves=all='0.04/0 0.5/0.5 0.96/1'"],
  "vibrance": ["eq=saturation=1.38:contrast=1.06"],
  "duotone": ["hue=s=0","colorbalance=rs=-0.08:gs=0.06:bs=0.12:rh=0.12:gh=0.04:bh=-0.06"],
  "solarize": ["lutrgb=r='if(gt(val,128),255-val,val)*2':g='if(gt(val,128),255-val,val)*2':b='if(gt(val,128),255-val,val)*2'"],
  "oilpaint": ["gblur=sigma=0.8","eq=saturation=1.25:contrast=1.12"],
  "pencil": ["edgedetect=low=0.06:high=0.2:mode=colormix","hue=s=0","negate"],
  "crosshatch": ["drawgrid=w=6:h=6:t=1:c=black@0.22","eq=contrast=1.15"],
  "halftone": ["drawgrid=w=6:h=6:t=1:c=black@0.28","eq=contrast=1.22"],
  "dither": ["noise=alls=10:allf=t","lutrgb=r='floor(val/64)*64':g='floor(val/64)*64':b='floor(val/64)*64'"],
  "wave": ["lenscorrection=k1=0.18:k2=-0.08"],
  "swirl": ["lenscorrection=k1=0.28:k2=0.1"],
  "fisheye": ["lenscorrection=k1=0.38:k2=0.14"],
  "ripple": ["lenscorrection=k1=0.14:k2=0.05"],
  "chromatic": ["rgbashift=rh=7:bh=-7:rv=2:bv=-2"],
  "scanlines": ["drawgrid=w=0:h=4:t=1:c=black@0.3"],
  "vhs": ["noise=alls=14:allf=t","rgbashift=rh=5:bh=-5","eq=contrast=0.92:saturation=0.8","vignette=PI/6"],
  "oldfilm": ["hue=s=0.35","noise=alls=12:allf=t","vignette=PI/5"],
  "lightleak": ["colorbalance=rs=0.12:gs=0.04:bs=-0.06","eq=brightness=0.05"],
  "glitch": ["rgbashift=rh=8:bh=-8","noise=alls=14:allf=t","eq=contrast=1.2:saturation=1.3"],
  "zoomblur": ["gblur=sigma=2.5","eq=contrast=1.08"],
  "motionblur": ["tmix=frames=3:weights='1 2 4'"],
  "kaleidoscope": ["hflip","eq=saturation=1.2"],
  "extrude": ["convolution='-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2'"],
  "border": ["drawbox=x=0:y=0:w=iw:h=ih:color=white@0.9:t=10"],
  "shadow": ["vignette=PI/5","eq=contrast=1.08"],
  "background": ["gblur=sigma=4.0"],
  "grade": ["eq=contrast=1.12:saturation=1.08","colorbalance=rs=0.04:bs=-0.03"],
  "whitebalance": ["colorbalance=rs=0.04:bs=-0.04"],
  "autolevels": ["curves=all='0.03/0 0.5/0.52 0.97/1'"],
  "bleach": ["eq=saturation=0.4:contrast=1.3:brightness=0.02"],
  "splittone": ["colorbalance=rs=0.08:bs=-0.06:rh=-0.04:bh=0.1"],
  "clarity": ["unsharp=7:7:1.3:5:5:0.4","eq=contrast=1.08"],
  "softfocus": ["gblur=sigma=1.4","eq=brightness=0.03:contrast=0.94"],
  "noisereduce": ["hqdn3d=3:2:4:3"],
  "neon": ["edgedetect=low=0.08:high=0.22:mode=colormix","eq=saturation=1.6:contrast=1.3"],
  "comic": ["lutrgb=r='floor(val/48)*48':g='floor(val/48)*48':b='floor(val/48)*48'","unsharp=5:5:1.2"],
  "thermal": ["hue=s=0","lutrgb=r='if(gt(val,170),255,val*1.7)':g='if(lt(val,90),val*0.5,255-(val-90)*1.6)':b='if(lt(val,140),255-val*1.8,0)'"],
  "xray": ["hue=s=0","negate","eq=contrast=1.3"],
  "stainedglass": ["scale=w=iw/10:h=ih/10:flags=area","scale=w=iw*10:h=ih*10:flags=neighbor","eq=saturation=1.3"],
  "skew": ["eq=contrast=1.05"],
  "tile": ["drawgrid=w=iw/3:h=ih/3:t=2:c=white@0.2"],
  "stretch": ["eq=contrast=1.04"],
  "pip": ["drawbox=x=0:y=0:w=iw:h=ih:color=white@0.5:t=4"],
  "lensflare": ["colorbalance=rs=0.08:gs=0.05","eq=brightness=0.05"],
  "timecode": ["eq=contrast=1.02"],
  "bokeh": ["gblur=sigma=2.2","eq=brightness=0.04:saturation=1.1"],
  "exposure": ["eq=brightness=0.1:gamma=1.1"],
  "gamma": ["eq=gamma=1.18"],
  "curves": ["curves=all='0/0 0.25/0.20 0.5/0.53 0.75/0.83 1/1'"],
  "channelmixer": ["colorchannelmixer=rr=1.1:gg=0.95:bb=1.05"],
  "colorbalance": ["colorbalance=rs=0.06:gs=0.02:bs=-0.04"],
  "colorize": ["hue=s=0","colorbalance=rs=0.1:gs=0.04:bs=-0.04"],
  "gradientmap": ["hue=s=0","colorbalance=rs=-0.08:bs=0.12:rh=0.12:bh=-0.06"],
  "selectivecolor": ["eq=saturation=1.25:contrast=1.08"],
  "infrared": ["colorchannelmixer=rr=0.2:rg=1.1:rb=0.1:gr=0.05:gg=0.3:gb=0.05:br=0.05:bg=0.1:bb=0.05","eq=contrast=1.25"],
  "boxblur": ["boxblur=4:2"],
  "unsharp": ["unsharp=luma_msize_x=7:luma_msize_y=7:luma_amount=1.4"],
  "highpass": ["convolution='0 -1 0 -1 5 -1 0 -1 0'"],
  "directionalblur": ["gblur=sigma=2.2:sigmaV=0.2"],
  "radialblur": ["gblur=sigma=2.6"],
  "cartoon": ["lutrgb=r='floor(val/48)*48':g='floor(val/48)*48':b='floor(val/48)*48'","eq=saturation=1.25"],
  "watercolor": ["gblur=sigma=1.0","eq=saturation=1.22:contrast=0.96"],
  "newsprint": ["hue=s=0","drawgrid=w=4:h=4:t=1:c=black@0.25","eq=contrast=1.2"],
  "blueprint": ["hue=s=0","negate","colorbalance=bs=0.2:rs=-0.1"],
  "nightvision": ["hue=s=0","lutrgb=r='val*0.18':g='val':b='val*0.18'","noise=alls=8:allf=t","vignette=PI/3"],
  "dotmatrix": ["drawgrid=w=5:h=5:t=1:c=black@0.35"],
  "palette": ["lutrgb=r='floor(val/85)*85':g='floor(val/85)*85':b='floor(val/85)*85'"],
  "crt": ["drawgrid=w=0:h=4:t=1:c=black@0.32","rgbashift=rh=3:bh=-3","vignette=PI/4"],
  "halation": ["colorbalance=rs=0.08:rm=0.04","gblur=sigma=1.0"],
  "barrel": ["lenscorrection=k1=-0.22:k2=-0.06"],
  "sphere": ["lenscorrection=k1=0.32:k2=0.1"],
  "perspective": ["eq=contrast=1.04"],
  "vortex": ["lenscorrection=k1=0.25:k2=0.08"],
  "polar": ["lenscorrection=k1=0.3:k2=-0.1"],
  "noisedisplace": ["noise=alls=16:allf=t"],
  "fracture": ["rgbashift=rh=6:bh=-6","eq=contrast=1.18"],
  "matte": ["eq=contrast=0.9:brightness=0.03"],
  "gradient": ["colorbalance=rs=0.05:bs=0.08"],
  "grid": ["drawgrid=w=iw/3:h=ih/3:t=2:c=white@0.3"],
  "safearea": ["drawbox=x=iw*0.08:y=ih*0.08:w=iw*0.84:h=ih*0.84:color=white@0.5:t=2"],
  "lightrays": ["eq=brightness=0.06:contrast=1.1","gblur=sigma=0.8"],
  "starflare": ["eq=brightness=0.05:saturation=1.1"],
  "rain": ["noise=alls=10:allf=t","colorbalance=bs=0.08:rs=-0.04"],
  "snow": ["noise=alls=12:allf=t","eq=brightness=0.04"],
  "dustmotes": ["noise=alls=6:allf=t","colorbalance=rs=0.04"],
  "fire": ["colorbalance=rs=0.16:gs=0.04:bs=-0.12","eq=saturation=1.3"],
  "clouds": ["gblur=sigma=1.2","eq=brightness=0.05:contrast=0.94"],
  "smoke": ["gblur=sigma=1.5","eq=saturation=0.75:brightness=0.04"],
  "sparkle": ["eq=brightness=0.04:contrast=1.12"],
  "lumakey": ["eq=contrast=1.15"],
  "spill": ["hue=s=0.9"],
  // Practical cleanup and finishing filters backed by FFmpeg's built-in filters.
  adaptive_sharpen: ["cas=0.6"],
  deband: ["deband=1thr=0.02:2thr=0.02:3thr=0.02:4thr=0.02:range=16:blur=1"],
  deflicker: ["deflicker=mode=am:size=10"],
  nlmeans: ["nlmeans=s=1.0:p=5:r=7"],
  // Kadro filters & effects
  kadro_vivid: ["eq=saturation=1.45:contrast=1.15"],
  kadro_warm: ["colorbalance=rs=0.09:gs=0.03:bs=-0.09", "eq=saturation=1.08"],
  kadro_cool: ["colorbalance=bs=0.1:rs=-0.07", "eq=saturation=0.92"],
  kadro_bw: ["hue=s=0", "eq=contrast=1.1"],
  kadro_noir: ["hue=s=0", "eq=contrast=1.45:brightness=-0.05", "vignette=PI/4"],
  kadro_sepia: ["colorchannelmixer=rr=1.0:rg=0.65:rb=0.25:gr=0.78:gg=0.6:gb=0.22:br=0.5:bg=0.35:bb=0.18"],
  kadro_vintage: ["eq=contrast=0.88:saturation=0.72", "colorbalance=rs=0.08:bs=-0.05", "vignette=PI/5"],
  kadro_cinematic: ["eq=contrast=1.22:saturation=0.86", "colorbalance=bs=0.05:rs=-0.03", "vignette=PI/6"],
  kadro_faded: ["eq=contrast=0.75:brightness=0.06:saturation=0.82"],
  kadro_dramatic: ["eq=contrast=1.48:saturation=0.78:brightness=-0.04", "vignette=PI/5"],
  kadro_sunset: ["colorbalance=rs=0.14:gs=0.04:bs=-0.1", "eq=saturation=1.25"],
  kadro_neon: ["colorbalance=rs=0.1:bs=0.12:gs=-0.05", "eq=saturation=1.4:contrast=1.2"],
  kadro_forest: ["colorbalance=gs=0.1:rs=-0.05:bs=-0.03", "eq=saturation=1.12"],
  kadro_dream: ["eq=brightness=0.05:contrast=0.86:saturation=1.08", "gblur=sigma=1.1"],
  kadro_duotone: ["hue=s=0", "colorbalance=bs=0.14:gs=0.05:rs=-0.08"],
  kadro_fx_fade: ["eq=brightness=-0.04:contrast=0.96"],
  kadro_fx_slideLeft: ["eq=contrast=1.04"],
  kadro_fx_slideRight: ["eq=contrast=1.04"],
  kadro_fx_slideUp: ["eq=contrast=1.04"],
  kadro_fx_slideDown: ["eq=contrast=1.04"],
  kadro_fx_zoomIn: ["eq=contrast=1.06"],
  kadro_fx_zoomOut: ["eq=contrast=1.06"],
  kadro_fx_pop: ["eq=contrast=1.12:saturation=1.1"],
  kadro_fx_spin: ["eq=contrast=1.06"],
  kadro_fx_blur: ["gblur=sigma=2.6"],
  kadro_fx_drop: ["eq=contrast=1.08"],
  kadro_fx_whipLeft: ["gblur=sigma=2.0:sigmaV=0.2"],
  kadro_fx_whipRight: ["gblur=sigma=2.0:sigmaV=0.2"],
  kadro_fx_zoomBlur: ["gblur=sigma=2.4", "eq=contrast=1.08"],
  kadro_fx_shake: ["rgbashift=rh=4:bh=-4"],
  kadro_fx_flicker: ["eq=brightness=0.06:contrast=1.14"],
  kadro_fx_swing: ["eq=contrast=1.05"],
  "cc_amber": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_amberglow": ["eq=brightness=0.080:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86","gblur=sigma=0.7"],
  "cc_amberwarmth": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_autumn": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_autumnglow": ["eq=brightness=0.080:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86","gblur=sigma=0.7"],
  "cc_babypink": ["eq=brightness=0.070:contrast=0.99:saturation=1.14","hue=h=-5"],
  "cc_babyblue": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_barbie": ["eq=brightness=0.070:contrast=0.99:saturation=1.14","hue=h=-5"],
  "cc_berlin": ["eq=brightness=-0.010:contrast=1.12:saturation=1.04","hue=h=6","vignette=PI/5"],
  "cc_beverly": ["eq=brightness=-0.010:contrast=1.12:saturation=1.04","hue=h=6","vignette=PI/5"],
  "cc_blackgold": ["eq=brightness=0.000:contrast=1.22:saturation=1.00","hue=s=0"],
  "cc_bluehour": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_bluesky": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_brightlight": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_bronze": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_budapest": ["eq=brightness=-0.010:contrast=1.12:saturation=1.04","hue=h=6","vignette=PI/5"],
  "cc_burgundy": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_agfa400": ["eq=brightness=0.020:contrast=0.96:saturation=0.82","colorchannelmixer=.0.94:.0.21:.0.11:.0.92:.0.16:.0.71","noise=alls=8:allf=t","vignette=PI/5"],
  "cc_n80shongkong": ["eq=brightness=0.020:contrast=0.96:saturation=0.82","colorchannelmixer=.0.94:.0.21:.0.11:.0.92:.0.16:.0.71","noise=alls=8:allf=t","vignette=PI/5"],
  "cc_n1998": ["eq=brightness=0.020:contrast=0.96:saturation=0.82","colorchannelmixer=.0.94:.0.21:.0.11:.0.92:.0.16:.0.71","noise=alls=8:allf=t","vignette=PI/5"],
  "cc_n90sglow": ["eq=brightness=0.060:contrast=0.96:saturation=0.82","colorchannelmixer=.0.94:.0.21:.0.11:.0.92:.0.16:.0.71","gblur=sigma=0.7","noise=alls=8:allf=t","vignette=PI/5"],
  "cc_n90spop": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_airylight": ["eq=brightness=0.090:contrast=0.93:saturation=0.86"],
  "cc_airypink": ["eq=brightness=0.070:contrast=0.99:saturation=1.14","hue=h=-5"],
  "cc_alpinesun": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_amalfivibe": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_aquamarine": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_ashpink": ["eq=brightness=0.070:contrast=0.99:saturation=1.14","hue=h=-5"],
  "cc_azuredream": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_beigedusk": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_beigeretro": ["eq=brightness=0.020:contrast=0.96:saturation=0.82","colorchannelmixer=.0.94:.0.21:.0.11:.0.92:.0.16:.0.71","noise=alls=8:allf=t","vignette=PI/5"],
  "cc_bluefaded": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_bluegrey": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_blur2": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_boldbright": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_boldcontrast": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_boldsaturation": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_brightpastel": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_brightenup": ["eq=brightness=0.040:contrast=1.16:saturation=1.30"],
  "cc_brownwarmth": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_bubblegumterror": ["eq=brightness=0.070:contrast=0.99:saturation=1.14","hue=h=-5"],
  "cc_buttercheese": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_burntcoffeebeans": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_autumnleaves": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_bareskin": ["eq=brightness=0.020:contrast=1.05:saturation=1.07"],
  "cc_bluemist": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_blueportrait": ["eq=brightness=0.020:contrast=1.07:saturation=1.04","hue=h=12"],
  "cc_bronzetan": ["eq=brightness=0.040:contrast=1.06:saturation=1.10","hue=h=-10","colorchannelmixer=.0.97:.0.10:.0.05:.0.96:.0.08:.0.86"],
  "cc_camerashake": ["rgbashift=rh=4:bh=-4"],
  "cc_blurryshake": ["rgbashift=rh=4:bh=-4","gblur=sigma=1.2"],
  "cc_blueglitch": ["rgbashift=rh=8:bh=-8","noise=alls=14:allf=t","hue=h=-14"],
  "cc_ghostglitch": ["rgbashift=rh=6:bh=-6","noise=alls=10:allf=t","eq=brightness=-0.03:contrast=1.15"],
  "cc_rgbshake": ["rgbashift=rh=7:bh=-7","eq=contrast=1.12:saturation=1.3"],
  "cc_rgbdistort": ["rgbashift=rh=9:bh=-9","eq=contrast=1.18:saturation=1.35"],
  "cc_chromaticshift": ["rgbashift=rh=6:bh=-6","eq=saturation=1.4"],
  "cc_chromaticecho": ["rgbashift=rh=5:bh=-5","eq=saturation=1.3:contrast=1.08"],
  "cc_vhsglitch": ["noise=alls=16:allf=t","rgbashift=rh=6:bh=-6","eq=contrast=0.94:saturation=0.82"],
  "cc_vhsnoise": ["noise=alls=14:allf=t","rgbashift=rh=5:bh=-5","eq=contrast=0.92:saturation=0.8","vignette=PI/6"],
  "cc_filmgrain": ["noise=alls=12:allf=t","eq=saturation=0.85"],
  "cc_filmburner": ["colorchannelmixer=.93:.28:.12:.07:.89:.21:.03:.06:.42","eq=contrast=1.12:brightness=0.04","vignette=PI/5"],
  "cc_filmdamage": ["hue=s=0.4","noise=alls=12:allf=t","vignette=PI/5"],
  "cc_haloblur": ["gblur=sigma=2.4","eq=brightness=0.04"],
  "cc_haloaura": ["gblur=sigma=1.8","eq=brightness=0.06:saturation=1.15"],
  "cc_neon": ["eq=contrast=1.35:saturation=1.5"],
  "cc_neonflash": ["eq=brightness=0.12:contrast=1.3:saturation=1.45"],
  "cc_disco": ["eq=brightness=0.08:contrast=1.18:saturation=1.4"],
  "cc_lensflare": ["eq=brightness=0.08:contrast=1.08:saturation=1.1"],
  "cc_lensflash": ["eq=brightness=0.14:contrast=1.2"],
  "cc_dynamicvignette": ["eq=contrast=1.12","vignette=PI/6"],
  "cc_coldvignette": ["hue=h=10","vignette=PI/5"],
  "cc_maxvignette": ["eq=contrast=1.18","vignette=PI/7"],
  "cc_n3huestrobe": ["eq=brightness=0.13:saturation=1.45","hue=h=24"],
  "cc_colorstrobe": ["eq=brightness=0.1:saturation=1.4:contrast=1.15"],
  "cc_underwaterhaze": ["gblur=sigma=1.4","hue=h=18","eq=brightness=0.03"],
  "cc_focusfog": ["gblur=sigma=2.2","eq=brightness=0.05:saturation=0.9"],
  "cc_bokehboom": ["gblur=sigma=2.6","eq=brightness=0.05:saturation=1.15"],
  "cc_dreamylight": ["gblur=sigma=1.6","eq=brightness=0.07:saturation=1.12"],
  "cc_swirlblur": ["gblur=sigma=2","eq=saturation=1.2","hue=h=8"],
  "cc_bleachheat": ["hue=h=150","eq=saturation=1.6:contrast=1.22"],
  "cc_bloomwarp": ["gblur=sigma=1.1","eq=brightness=0.06:saturation=1.3"],
};

const EFFECT_LUTS = {
  calido: "calido.cube",
  frio: "frio.cube",
  cine: "cine.cube",
  dcinelike: "dcinelike.cube",
  normalbase: "normal-base.cube",
  normalskin: "normal-skin.cube",
  amberhaze: "amber-haze.cube",
  caramelplum: "caramel-plum.cube",
  polarmint: "polaroid-mint.cube",
};

const AUDIO_EFFECT_CHAINS = {
  none: "",
  "volume": "volume=1.2",
  "audiofade": "afade=t=in:st=0:d=0.6",
  "audiogain": "volume=1.5",
  "audiopulse": "tremolo=f=5:d=0.6",
  "audiopan": "stereotools=mlev=1:slev=1.3",
  "audioramp": "afade=t=in:st=0:d=1.2",
  "audioswell": "afade=t=in:st=0:d=1.0",
  "audiogate": "agate=threshold=0.02:ratio=4",
  "audioduck": "acompressor=threshold=0.08:ratio=4",
  "audioenvelope": "dynaudnorm=f=150:g=15",
  "audiopingpong": "stereotools=mlev=0.85:slev=1.45",
  "audiomono": "pan=mono|c0=0.5*c0+0.5*c1",
  "audiotrim": "highpass=f=80,lowpass=f=14000",
};

function adjustmentChain(clip) {
  const brightness = clamp(clip.brightness, -0.5, 0.5, 0);
  const contrast = clamp(clip.contrast, 0.5, 2, 1);
  const saturation = clamp(clip.saturation, 0, 3, 1);
  if (!brightness && contrast === 1 && saturation === 1) return "";
  return `eq=brightness=${brightness}:contrast=${contrast}:saturation=${saturation}`;
}

function effectChain(clip, lutFile = "") {
  const parts = [];
  for (const inst of effectInstances(clip).filter((e) => e.enabled !== false)) {
    if (EFFECT_CHAINS[inst.id]?.length) parts.push(...EFFECT_CHAINS[inst.id]);
  }
  if (lutFile) parts.push(`lut3d=file=${lutFile}:interp=tetrahedral`);
  return parts.join(",");
}

function pushLook(filters, input, clip, output, width, height, lutFilesForClip = null) {
  const adjustments = adjustmentChain(clip);
  const rawSettings = clip.effectSettings || {};
  const settings = {
    scale: clamp(rawSettings.scale, 0.25, 3, 1),
    x: clamp(rawSettings.x, -0.5, 0.5, 0),
    y: clamp(rawSettings.y, -0.5, 0.5, 0),
    rotation: clamp(rawSettings.rotation, -180, 180, 0),
    opacity: clamp(rawSettings.opacity, 0, 1, 1),
    motion: clamp(rawSettings.motion, 0, 1, 0),
    speed: clamp(rawSettings.speed, 0.1, 4, 1),
  };
  const total = Math.max(0.1, clipDuration(clip));
  const instances = effectInstances(clip).filter((e) => e.enabled !== false);
  const centered = Math.abs(settings.x) < 0.001 && Math.abs(settings.y) < 0.001;
  const upright = Math.abs(settings.rotation) < 0.001 && settings.motion <= 0.001;
  const unscaled = Math.abs(settings.scale - 1) < 0.001;
  const transformNeeded = !centered || !upright || !unscaled || settings.opacity < 0.999;
  const id = output.slice(2, -1) || "v";
  const lutFor = (inst) => {
    if (lutFilesForClip instanceof Map) return lutFilesForClip.get(inst.id) || "";
    return inst.id === clip.effect ? String(lutFilesForClip || "") : "";
  };

  // Stage 1: apply every enabled effect/filter instance in stack order.
  // Full-length, full-strength instances are chained directly. Partial-time
  // or partial-amount instances are blended in their own time window so
  // overlapping instances contribute independently and duplicates of the
  // same preset both render.
  let current = input;
  let step = 0;
  for (const inst of instances) {
    const parts = [...(EFFECT_CHAINS[inst.id] || [])];
    const lut = lutFor(inst);
    if (lut) parts.push(`lut3d=file=${lut}:interp=tetrahedral`);
    if (!parts.length) continue;
    const fullLength = inst.start <= 0.001 && inst.start + inst.duration >= total - 0.001;
    if (fullLength && inst.amount >= 0.999) {
      const outLabel = `[${id}fx${step}]`;
      filters.push(`${current}${parts.join(",")}${outLabel}`);
      current = outLabel;
    } else {
      const end = (inst.start + inst.duration).toFixed(3);
      const base = `[${id}fxb${step}]`;
      const src = `[${id}fxs${step}]`;
      const done = `[${id}fxd${step}]`;
      const merged = `[${id}fxm${step}]`;
      filters.push(`${current}split=2${base}${src}`);
      filters.push(`${src}${parts.join(",")},format=yuva420p,colorchannelmixer=aa=${inst.amount.toFixed(3)}${done}`);
      filters.push(`${base}${done}overlay=0:0:eval=frame:enable='between(t,${inst.start.toFixed(3)},${end})'${merged}`);
      current = merged;
    }
    step += 1;
  }

  // Stage 2: the clip transform (move/scale/rotate/opacity from the preview
  // box) is applied once, after the effect stack, exactly as it was applied
  // for transform-only clips. With an identity transform the effected
  // stream goes straight out with the manual adjustments.
  if (!transformNeeded) {
    filters.push(`${current}${adjustments ? `${adjustments},` : ""}scale=${width}:${height},setsar=1${output}`);
    return;
  }
  const scale = settings.scale.toFixed(3);
  const tx = [
    `scale=${width}:${height}`,
    "setsar=1",
    `scale=w='max(2,trunc(iw*${scale}/2)*2)':h='max(2,trunc(ih*${scale}/2)*2)':flags=lanczos`,
    "setsar=1",
    "format=yuva420p",
  ];
  if (!upright) {
    const rotation = (settings.rotation * Math.PI / 180).toFixed(5);
    const motion = (settings.motion * Math.PI / 6).toFixed(5);
    tx.push(`rotate=angle='${rotation}+${motion}*sin(2*PI*${settings.speed.toFixed(3)}*t)':ow=rotw(iw):oh=roth(ih):c=0x00000000`);
  }
  if (settings.opacity < 0.999) tx.push(`colorchannelmixer=aa=${settings.opacity.toFixed(3)}`);
  filters.push(`${current}split=2[txbg${id}][txfg${id}]`);
  filters.push(`[txbg${id}]drawbox=x=0:y=0:w=iw:h=ih:color=black@1:t=fill[txbase${id}]`);
  filters.push(`[txfg${id}]${tx.join(",")}[txdone${id}]`);
  const driftX = settings.motion * width * 0.04;
  const driftY = settings.motion * height * 0.04;
  const x = `(W-w)/2+${(settings.x * width).toFixed(2)}+${driftX.toFixed(2)}*sin(2*PI*${settings.speed.toFixed(3)}*t)`;
  const y = `(H-h)/2+${(settings.y * height).toFixed(2)}+${driftY.toFixed(2)}*cos(2*PI*${settings.speed.toFixed(3)}*t)`;
  filters.push(`[txbase${id}][txdone${id}]overlay=x='${x}':y='${y}'${adjustments ? `,${adjustments}` : ""}${output}`);
}

function audioEffectChain(clip) {
  return AUDIO_EFFECT_CHAINS[String(clip.audioEffect || "none")] || "";
}

function assColor(hex) {
  const value = String(hex || "#ffffff").replace("#", "");
  const full = value.length === 3 ? value.split("").map((x) => x + x).join("") : value.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `&H00${b.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${r.toString(16).padStart(2, "0")}`;
}

function assTime(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const cs = Math.floor((total % 1) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function assEscape(text) {
  return String(text || "").replace(/\r?\n/g, "\\N").replace(/[{}]/g, (m) => `\\${m}`);
}

function writeAss(project, dir, width, height) {
  const texts = (project.texts || []).filter((t) => String(t.text || "").trim());
  if (!texts.length) return "";
  const lines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
  ];
  const styles = new Map();
  const events = [];
  texts.forEach((text, index) => {
    const key = `S${index}`;
    const fontSize = clamp(text.size, 10, 180, 44) * height / 720;
    const outline = clamp(text.outline, 0, 12, 2) * height / 720;
    const shadow = clamp(text.shadow, 0, 12, 1) * height / 720;
    const font = String(text.font || "Arial").replace(/[,]/g, " ").slice(0, 80);
    const align = text.position === "top" ? 8 : text.position === "middle" ? 5 : 2;
    const marginV = clamp(text.y ?? (align === 8 ? 0.18 : align === 5 ? 0.5 : 0.82), 0.02, 0.96, 0.5) * height;
    const x = clamp(text.x ?? 0.5, 0, 1, 0.5) * width;
    const alpha = Math.round((1 - clamp(text.opacity, 0, 1, 1)) * 255);
    const primary = assColor(text.color).slice(0, 2) + alpha.toString(16).padStart(2, "0").toUpperCase() + assColor(text.color).slice(2);
    const backAlpha = Math.round(255 * (1 - clamp(text.backgroundAlpha, 0, 1, 0)));
    const back = `&H${backAlpha.toString(16).padStart(2, "0").toUpperCase()}000000`;
    styles.set(key, `Style: ${key},${font},${fontSize.toFixed(1)},${primary},${assColor(text.color)},${assColor(text.outlineColor || "#000000")},${back},${text.bold ? -1 : 0},${text.italic ? -1 : 0},0,0,100,100,0,0,${text.backgroundAlpha > 0 ? 3 : 1},${outline.toFixed(1)},${shadow.toFixed(1)},${align},40,40,${marginV.toFixed(1)},1`);
    let tags = `{\\pos(${x.toFixed(1)},${marginV.toFixed(1)})`;
    if (text.animation === "fade") tags += `\\fad(${Math.round(clamp(text.fade, 0, 2, 0.35) * 500)},${Math.round(clamp(text.fade, 0, 2, 0.35) * 500)})`;
    else if (text.animation === "rise") tags += `\\fad(180,180)\\move(${x.toFixed(1)},${(marginV + 45).toFixed(1)},${x.toFixed(1)},${marginV.toFixed(1)},0,450)`;
    else if (text.animation === "pop") tags += `\\fad(100,100)\\t(0,300,\\fscx112\\fscy112)\\t(300,650,\\fscx100\\fscy100)`;
    else if (text.animation === "slide") tags += `\\move(${Math.max(0, x - width * 0.35).toFixed(1)},${marginV.toFixed(1)},${x.toFixed(1)},${marginV.toFixed(1)},0,500)`;
    else if (text.animation === "typewriter") tags += `\\clip(${Math.max(0, x - width * 0.45).toFixed(1)},0,${Math.max(0, x - width * 0.45).toFixed(1)},${height.toFixed(1)})\\t(0,${Math.max(300, clipDuration(text) * 700).toFixed(0)},\\clip(${Math.max(0, x - width * 0.45).toFixed(1)},0,${Math.min(width, x + width * 0.45).toFixed(1)},${height.toFixed(1)}))`;
    else if (text.animation === "blur") tags += "\\fad(160,160)\\blur2";
    else if (text.animation === "bounce") tags += "\\fad(80,80)\\t(0,220,\\fscx108\\fscy108)\\t(220,420,\\fscx96\\fscy96)\\t(420,620,\\fscx100\\fscy100)";
    else if (text.animation === "spin") tags += "\\fad(100,100)\\t(0,520,\\frz360)";
    else if (text.animation === "pulse") tags += "\\t(0,450,\\fscx110\\fscy110)\\t(450,900,\\fscx100\\fscy100)";
    else if (text.animation === "wipe") tags += `\\fad(80,80)\\clip(${Math.max(0, x - width * 0.45).toFixed(1)},0,${Math.max(0, x - width * 0.45).toFixed(1)},${height.toFixed(1)})\\t(0,520,\\clip(${Math.max(0, x - width * 0.45).toFixed(1)},0,${Math.min(width, x + width * 0.45).toFixed(1)},${height.toFixed(1)}))`;
    else if (text.animation === "shake") tags += `\\move(${x.toFixed(1)},${marginV.toFixed(1)},${(x + 5).toFixed(1)},${marginV.toFixed(1)},0,90)\\move(${(x + 5).toFixed(1)},${marginV.toFixed(1)},${(x - 5).toFixed(1)},${marginV.toFixed(1)},90,180)\\move(${(x - 5).toFixed(1)},${marginV.toFixed(1)},${x.toFixed(1)},${marginV.toFixed(1)},180,300)`;
    else if (text.animation === "zoom") tags += "\\fad(120,120)\\t(0,500,\\fscx72\\fscy72)\\t(500,700,\\fscx100\\fscy100)";
    tags += "}";
    events.push(`Dialogue: 0,${assTime(text.start)},${assTime(Number(text.start) + clipDuration(text))},${key},0,0,0,0,,${tags}${assEscape(text.text)}`);
  });
  lines.push(...styles.values(), "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...events);
  const file = path.join(dir, "captions.ass");
  fs.writeFileSync(file, lines.join("\r\n"), "utf8");
  return file;
}

function runFfmpeg(args, cwd, timeout = 1_200_000) {
  return new Promise((resolve) => {
    let output = "";
    let child;
    try { child = spawn(ffmpegPath, args, { cwd, windowsHide: true }); }
    catch (err) { return resolve({ code: -1, output: String(err?.message || err) }); }
    const timer = setTimeout(() => {
      try { spawn("taskkill.exe", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }); } catch { /* gone */ }
    }, timeout);
    const push = (d) => { output = (output + d.toString()).slice(-80_000); };
    child.stdout.on("data", push);
    child.stderr.on("data", push);
    child.on("error", (err) => { clearTimeout(timer); resolve({ code: -1, output: String(err?.message || err) }); });
    child.on("close", (code, signal) => { clearTimeout(timer); resolve({ code: Number.isInteger(code) ? code : -1, signal, output }); });
  });
}

function friendlyFfmpegError(output) {
  const lines = String(output || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.slice(-30).join(" ").slice(0, 2400) || "The renderer could not process this media.";
}

async function renderProject(project, { preview = false, format = "mp4" } = {}) {
  if (!project || !Array.isArray(project.clips)) throw new Error("This project has no media timeline.");
  const clips = project.clips.filter((clip) => clip && typeof clip === "object" && !Array.isArray(clip)).map(sanitizeClip);
  const timeline = { ...project, clips };
  const visualClips = clips.filter((c) => c.kind !== "audio" && clipTrackOf(c) === 0);
  const overlayClipsAll = clips.filter((c) => c.kind !== "audio" && clipTrackOf(c) > 0)
    .sort((a, b) => clipTrackOf(a) - clipTrackOf(b) || clamp(a.start, 0, 359999, 0) - clamp(b.start, 0, 359999, 0));
  const audioClips = clips.filter((c) => c.kind !== "image");
  if (!visualClips.length && !audioClips.length) throw new Error("Add a video, image or audio file first.");
  if (format === "mp3" && !audioClips.some((c) => c.kind === "audio" || c.muted !== true)) {
    const probe = await clipping.probe(visualClips[0].path).catch(() => null);
    if (!probe?.hasAudio) throw new Error("MP3 export needs a clip with audio.");
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "capri-cut-"));
  const lutFiles = new Map();
  for (const clip of clips) {
    const perClip = new Map();
    for (const inst of effectInstances(clip)) {
      const file = EFFECT_LUTS[inst.id];
      if (!file) continue;
      const target = path.join(dir, file);
      if (!fs.existsSync(target)) fs.copyFileSync(path.join(__dirname, "presets", "luts", file), target);
      perClip.set(inst.id, file);
    }
    lutFiles.set(clip, perClip);
  }
  const customTransition = visualClips.slice(0, -1).some((clip) => transitionInstances(clip).some((t) => t.enabled !== false && TRANSITIONS[t.id] === "custom"));
  const projectWidth = clamp(project.width || 1280, 320, 3840, 1280);
  const projectHeight = clamp(project.height || 720, 180, 2160, 720);
  const previewWidth = customTransition ? 480 : 960;
  const width = preview ? Math.min(previewWidth, Math.max(320, Math.round(projectWidth))) : Math.round(projectWidth / 2) * 2;
  const ratio = projectWidth / projectHeight;
  const height = preview ? Math.max(2, Math.round(width / ratio / 2) * 2) : Math.round(projectHeight / 2) * 2;
  const duration = projectDuration(timeline);
  const fps = preview ? (customTransition ? 12 : 30) : 30;
  const args = ["-hide_banner", "-nostdin", "-loglevel", "error", "-y"];
  const inputIndex = new Map();
  for (const clip of format === "mp3" ? audioClips : clips) {
    inputIndex.set(clip, inputIndex.size);
    const index = inputIndex.get(clip);
    if (clip.kind === "image") {
      args.push("-loop", "1", "-framerate", String(fps), "-t", String(clip.duration), "-i", clip.path);
    } else {
      args.push("-ss", String(clip.sourceStart), "-t", String(clip.duration), "-i", clip.path);
    }
  }

  const filters = [];
  let baseLabel = "";
  if (format !== "mp3") {
    const background = backgroundConfig(project.background);
    const visualLabels = [];
    for (const clip of visualClips) {
      const input = inputIndex.get(clip);
      const speed = clip.speed;
      const timing = clip.reverse && clip.kind === "video" ? `reverse,setpts=PTS-STARTPTS,setpts=(PTS-STARTPTS)/${speed}` : `setpts=(PTS-STARTPTS)/${speed}`;
      const source = `[${input}:v]${timing},fps=${fps},setsar=1,tpad=stop_mode=clone:stop_duration=${clipDuration(clip).toFixed(3)}`;
      const visualIndex = visualLabels.length;
      if (clip.fit === "cover") {
        filters.push(`${source},scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1[base${visualIndex}]`);
      } else if (clip.fit === "stretch") {
        filters.push(`${source},scale=${width}:${height},setsar=1[base${visualIndex}]`);
      } else if (background.mode === "solid") {
        filters.push(`${source},scale=${width}:${height}:force_original_aspect_ratio=decrease,setsar=1[front${input}]`);
        filters.push(`color=c=0x${background.color.slice(1)}:s=${width}x${height}:r=${fps}:d=${clipDuration(clip).toFixed(3)}[blur${input}]`);
        filters.push(`[blur${input}][front${input}]overlay=(W-w)/2:(H-h)/2[base${visualIndex}]`);
      } else {
        filters.push(`${source},split=2[bg${input}][fg${input}]`);
        filters.push(`[fg${input}]scale=${width}:${height}:force_original_aspect_ratio=decrease,setsar=1[front${input}]`);
        const zoom = background.zoom.toFixed(3);
        const blurRadius = Math.min(width, height) >= 8 ? Math.min(background.blur, Math.max(1, Math.floor(Math.min(width, height) / 4))) : 0;
        const driftX = background.drift * width;
        const driftY = background.drift * height;
        const speedText = background.speed.toFixed(3);
        const bgParts = [
          `scale=w='ceil(${width}*${zoom}/2)*2':h='ceil(${height}*${zoom}/2)*2':force_original_aspect_ratio=increase:force_divisible_by=2`,
          `crop=${width}:${height}:x='max(0,min((in_w-out_w)/2+${driftX.toFixed(2)}*sin(2*PI*${speedText}*t),in_w-out_w))':y='max(0,min((in_h-out_h)/2+${driftY.toFixed(2)}*cos(2*PI*${speedText}*t),in_h-out_h))'`,
        ];
        if (background.mode === "mirror") bgParts.push("hflip");
        if (blurRadius > 0) bgParts.push(`boxblur=${blurRadius.toFixed(1)}:2`);
        if (background.dim > 0) bgParts.push(`eq=brightness=${(-background.dim).toFixed(3)}`);
        bgParts.push("setsar=1");
        filters.push(`[bg${input}]${bgParts.join(",")}[blur${input}]`);
        filters.push(`[blur${input}][front${input}]overlay=(W-w)/2:(H-h)/2[base${visualIndex}]`);
      }
      pushLook(filters, `[base${visualIndex}]`, clip, `[v${visualIndex}]`, width, height, lutFiles.get(clip) || new Map());
      visualLabels.push(`[v${visualIndex}]`);
    }

    let visualDuration = 0;
    if (visualClips.length) {
      baseLabel = visualLabels[0];
      visualDuration = clipDuration(visualClips[0]);
      for (let i = 1; i < visualClips.length; i += 1) {
        const prev = visualClips[i - 1];
        const next = visualClips[i];
        const styles = transitionInstances(prev).filter((t) => t.enabled !== false).map((t) => t.id);
        const style = String(styles[0] || "cut").toLowerCase();
        const out = `[join${i}]`;
        if (style === "cut" || !TRANSITIONS[style]) {
          filters.push(`${baseLabel}${visualLabels[i]}concat=n=2:v=1:a=0${out}`);
          visualDuration += clipDuration(next);
        } else {
          const bounds = transitionBounds(prev, clipDuration(prev), clipDuration(next));
          const td = bounds.duration;
          const offset = Math.max(0, visualDuration + bounds.start);
          const extension = Math.max(0, td + bounds.start);
          let transitionInput = baseLabel;
          if (extension > 0.0005) {
            transitionInput = `[extended${i}]`;
            filters.push(`${baseLabel}tpad=stop_mode=clone:stop_duration=${extension.toFixed(3)}${transitionInput}`);
          }
          const transition = TRANSITIONS[style] === "custom"
            ? `transition=custom:expr='${CUSTOM_TRANSITIONS[style]}'`
            : `transition=${TRANSITIONS[style]}`;
          const joinRaw = styles.length > 1 ? `[joinraw${i}]` : out;
          filters.push(`${transitionInput}${visualLabels[i]}xfade=${transition}:duration=${td.toFixed(3)}:offset=${offset.toFixed(3)}${joinRaw}`);
          if (styles.length > 1) {
            const win = `between(t,${offset.toFixed(3)},${(offset + td).toFixed(3)})`;
            const extraFx = styles.slice(1).map((s) => {
              if (/flash|white|light/i.test(s)) return `eq=brightness=0.28:enable='${win}'`;
              if (/black|burn|dark/i.test(s)) return `eq=brightness=-0.22:contrast=1.25:enable='${win}'`;
              if (/blur|zoom|radial|bokeh/i.test(s)) return `gblur=sigma=3.5:enable='${win}'`;
              if (/glitch|rgb|prism|vhs|data/i.test(s)) return `rgbashift=rh=8:bh=-8:enable='${win}'`;
              return `eq=contrast=1.18:saturation=1.18:enable='${win}'`;
            });
            filters.push(`${joinRaw}${extraFx.join(",")}${out}`);
          }
          visualDuration = offset + clipDuration(next);
        }
        baseLabel = out;
      }
    } else {
      filters.push(`color=c=black:s=${width}x${height}:r=${fps}:d=${duration}[black]`);
      baseLabel = "[black]";
      visualDuration = duration;
    }

    if (timelineVisualDuration(timeline) + 0.02 < duration) {
      const pad = duration - timelineVisualDuration(timeline);
      filters.push(`${baseLabel}tpad=stop_mode=clone:stop_duration=${pad.toFixed(3)}[padded]`);
      baseLabel = "[padded]";
    }

    // Multi-track overlay pass: V2.. tracks composite over the padded main
    // picture at their explicit timeline positions (hidden tracks skipped).
    {
      const ovTrackStates = timeline.trackStates && typeof timeline.trackStates === "object" ? timeline.trackStates : {};
      let ovIndex = 0;
      for (const clip of overlayClipsAll) {
        const ts = ovTrackStates[String(clipTrackOf(clip))] || {};
        if (ts.hidden) continue;
        const input = inputIndex.get(clip);
        if (input === undefined) continue;
        const settings = clip.effectSettings || {};
        const scale = clamp(settings.scale, 0.1, 2, 1);
        const ox = clamp(settings.x, -0.5, 0.5, 0) * width;
        const oy = clamp(settings.y, -0.5, 0.5, 0) * height;
        const rotDeg = clamp(settings.rotation, -180, 180, 0);
        const opacity = clamp(settings.opacity, 0, 1, 1);
        const startSec = clamp(clip.start, 0, 359999, 0);
        const durSec = clipDuration(clip);
        const ovSpeed = clamp(clip.speed, 0.25, 4, 1);
        const wpx = Math.max(2, Math.round(width * scale));
        const timing = clip.reverse && clip.kind === "video" ? "reverse,setpts=PTS-STARTPTS,setpts=(PTS-STARTPTS)/" + ovSpeed : "setpts=(PTS-STARTPTS)/" + ovSpeed;
        const parts = ["[" + input + ":v]" + timing + ",fps=" + fps + ",setsar=1,scale=" + wpx + ":-2:flags=lanczos"];
        const chain = effectChain(clip);
        if (chain) parts.push(chain);
        if (opacity < 1) parts.push("colorchannelmixer=aa=" + opacity.toFixed(3));
        if (rotDeg) parts.push("format=rgba,rotate=" + (rotDeg * Math.PI / 180).toFixed(5) + ":ow=rotw(iw):oh=roth(ih):c=black@0.0");
        parts.push("tpad=stop_mode=clone:stop_duration=" + durSec.toFixed(3) + ",trim=duration=" + durSec.toFixed(3) + ",setpts=(PTS-STARTPTS)+" + startSec.toFixed(3) + "/TB");
        filters.push(parts.join(",") + "[ov" + ovIndex + "]");
        const xExpr = "((W-w)/2)+(" + ox.toFixed(1) + ")";
        const yExpr = "((H-h)/2)+(" + oy.toFixed(1) + ")";
        filters.push(baseLabel + "[ov" + ovIndex + "]overlay=x='" + xExpr + "':y='" + yExpr + "':enable='between(t," + startSec.toFixed(3) + "," + (startSec + durSec).toFixed(3) + ")'[ovout" + ovIndex + "]");
        baseLabel = "[ovout" + ovIndex + "]";
        ovIndex += 1;
      }
    }

    const ass = writeAss(project, dir, width, height);
    if (ass) {
      filters.push(`${baseLabel}subtitles=captions.ass[finalv]`);
      baseLabel = "[finalv]";
    }
  }

  const audioLabels = [];
  let audibleCount = 0;
  const trackStates = timeline.trackStates && typeof timeline.trackStates === "object" ? timeline.trackStates : {};
  for (const clip of audioClips) {
    if (clip.muted) continue;
    if (clip.kind === "audio" && (trackStates.audio || {}).muted) continue;
    if (clip.kind !== "audio") {
      const ts = trackStates[String(clipTrackOf(clip))] || {};
      if (ts.hidden || ts.muted) continue;
    }
    const probe = await clipping.probe(clip.path);
    if (!probe.hasAudio) continue;
    const input = inputIndex.get(clip);
    const sourceDur = clamp(clip.duration, 0.1, 3600, 5);
    const speed = clamp(clip.speed, 0.25, 4, 1);
    const localDuration = sourceDur / speed;
    const parts = [`atrim=duration=${sourceDur}`];
    if (clip.reverse) parts.push("areverse", "asetpts=PTS-STARTPTS");
    else parts.push("asetpts=PTS-STARTPTS");
    if (speed !== 1) parts.push(tempoChain(speed));
    parts.push(`apad=whole_dur=${localDuration.toFixed(3)}`);
    const finish = audioEffectChain(clip);
    if (finish) parts.push(finish);
    parts.push(`volume=${clip.volume}`);
    const visualIndex = visualClips.indexOf(clip);
    const incoming = visualIndex > 0 ? visualJoin(timeline, visualIndex - 1) : { fadeIn: 0, fadeOut: 0 };
    const outgoing = visualIndex >= 0 ? visualJoin(timeline, visualIndex) : { fadeIn: 0, fadeOut: 0 };
    const fadeIn = Math.min(localDuration, Math.max(clamp(clip.fadeIn, 0, 5, 0), incoming.fadeIn));
    const fadeOut = Math.min(localDuration, Math.max(clamp(clip.fadeOut, 0, 5, 0), outgoing.fadeOut));
    if (fadeIn) parts.push(`afade=t=in:st=0:d=${fadeIn}`);
    if (fadeOut) parts.push(`afade=t=out:st=${Math.max(0, localDuration - fadeOut)}:d=${fadeOut}`);
    const start = clip.kind === "audio" || clipTrackOf(clip) > 0 ? clamp(clip.start, 0, 359999, 0) : visualStart(timeline, clip);
    if (start > 0) {
      const delay = Math.round(start * 1000);
      parts.push(`adelay=${delay}|${delay}`);
    }
    filters.push(`[${input}:a]${parts.join(",")}[a${audioLabels.length}]`);
    audioLabels.push(`[a${audioLabels.length}]`);
    audibleCount += 1;
  }
  if (format === "mp3" && !audibleCount) throw new Error("MP3 export needs a clip with audible sound.");
  if (audibleCount) {
    filters.push("anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=" + duration.toFixed(3) + "[bed]");
    filters.push(`[bed]${audioLabels.join("")}amix=inputs=${audibleCount + 1}:duration=longest:dropout_transition=0:normalize=0,apad=whole_dur=${duration.toFixed(3)},atrim=duration=${duration.toFixed(3)},alimiter=limit=0.95[finala]`);
  } else {
    filters.push(`anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${duration.toFixed(3)}[finala]`);
  }

  fs.writeFileSync(path.join(dir, "filters.txt"), filters.join(";"), "utf8");
  args.push("-filter_complex_threads", customTransition ? "1" : "2", "-filter_complex_script", "filters.txt");
  const targetDuration = Math.max(0.1, duration);
  if (format === "mp3") {
    const out = path.join(dir, "export.mp3");
    args.push("-map", "[finala]", "-t", String(targetDuration), "-c:a", "libmp3lame", "-q:a", "2", "-ar", "44100", out);
  } else {
    const out = path.join(dir, "export.mp4");
    args.push("-map", baseLabel, "-map", "[finala]", "-t", String(targetDuration), "-r", String(fps), "-c:v", preview ? "libx264" : "libx264", "-preset", preview ? "ultrafast" : "veryfast", "-crf", preview ? "30" : "22", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", preview ? "96k" : "192k", "-movflags", "+faststart", out);
  }

  const result = await runFfmpeg(args, dir, preview ? 300_000 : 1_800_000);
  const out = path.join(dir, format === "mp3" ? "export.mp3" : "export.mp4");
  if (result.code !== 0 || !fs.existsSync(out)) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp cleanup */ }
    throw new Error(friendlyFfmpegError(result.output || (result.signal ? `FFmpeg stopped unexpectedly (${result.signal}).` : "")));
  }
  return { path: out, dir, size: fs.statSync(out).size, duration: targetDuration, width, height };
}

async function thumbnail(file) {
  const abs = validMediaPath(file);
  const result = await clipping.framesAt({ video: abs, times: [0.1], width: 320, quality: 5 });
  return { ok: true, dataUrl: result.frames[0]?.dataUrl || "" };
}

async function preview(project) {
  const rendered = await renderProject(project, { preview: true, format: "mp4" });
  try {
    const data = fs.readFileSync(rendered.path);
    return {
      ok: true,
      dataUrl: `data:video/mp4;base64,${data.toString("base64")}`,
      size: rendered.size,
      duration: rendered.duration,
      width: rendered.width,
      height: rendered.height,
    };
  } finally {
    try { fs.rmSync(rendered.dir, { recursive: true, force: true }); } catch { /* temp cleanup */ }
  }
}

async function exportMedia(project, format = "mp4") {
  const kind = String(format || "mp4").toLowerCase() === "mp3" ? "mp3" : "mp4";
  const rendered = await renderProject(project, { preview: false, format: kind });
  const dir = ensureWritableDir(resolveOutputRoot());
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const base = safeName(project.name);
  let target = path.join(dir, `${base}-${stamp}.${kind}`);
  let n = 2;
  while (fs.existsSync(target)) {
    target = path.join(dir, `${base}-${stamp}-${n}.${kind}`);
    n += 1;
  }
  try {
    fs.copyFileSync(rendered.path, target);
  } catch (err) {
    try { fs.unlinkSync(target); } catch { /* incomplete copy */ }
    throw err;
  } finally {
    try { fs.rmSync(rendered.dir, { recursive: true, force: true }); } catch { /* temp cleanup */ }
  }
  return { ok: true, path: target, size: fs.statSync(target).size, format: kind, duration: rendered.duration };
}

function revealFile(file) {
  const abs = path.resolve(String(file || ""));
  if (!fs.existsSync(abs)) throw new Error("That exported file is missing.");
  shell.showItemInFolder(abs);
  return { ok: true };
}

function openFile(file) {
  const abs = path.resolve(String(file || ""));
  if (!fs.existsSync(abs)) throw new Error("That exported file is missing.");
  return shell.openPath(abs).then((err) => {
    if (err) throw new Error(err);
    return { ok: true };
  });
}

async function generateMedia(kind, duration = 4, width = 1280, height = 720) {
  const dur = clamp(duration, 0.5, 60, 4);
  const w = Math.max(320, Math.round(clamp(width, 320, 1920, 1280) / 2) * 2);
  const h = Math.max(180, Math.round(clamp(height, 180, 1920, 720) / 2) * 2);
  const outDir = path.join(os.tmpdir(), "capri-cut-gen");
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `gen-${kind}-${w}x${h}-${Date.now()}.mp4`);
  const specs = {
    gen_bars: { src: `smptebars=size=${w}x${h}:rate=30:duration=${dur}`, vf: "format=yuv420p", label: "SMPTE Color Bars" },
    gen_test: { src: `testsrc2=size=${w}x${h}:rate=30:duration=${dur}`, vf: "format=yuv420p", label: "Test Pattern" },
    gen_gradient_mint: { src: `color=c=#0f172a:size=${w}x${h}:rate=30:duration=${dur}`, vf: "geq=r='15+20*X/W':g='23+189*Y/H':b='42+149*Y/H',format=yuv420p", label: "Mint Studio Gradient" },
    gen_gradient_sunset: { src: `color=c=#1e1b4b:size=${w}x${h}:rate=30:duration=${dur}`, vf: "geq=r='30+214*Y/H':g='27+68*Y/H':b='75+60*(1-Y/H)',format=yuv420p", label: "Sunset Gradient" },
    gen_noise: { src: `color=c=#18181c:size=${w}x${h}:rate=30:duration=${dur}`, vf: "noise=alls=45:allf=t+u,format=yuv420p", label: "Film Noise Texture" },
    gen_checker: { src: `color=c=#27272a:size=${w}x${h}:rate=30:duration=${dur}`, vf: "drawgrid=w=48:h=48:t=24:c=#111114,format=yuv420p", label: "Checkerboard" },
    gen_solid_black: { src: `color=c=#000000:size=${w}x${h}:rate=30:duration=${dur}`, vf: "format=yuv420p", label: "Solid Black" },
    gen_solid_white: { src: `color=c=#ffffff:size=${w}x${h}:rate=30:duration=${dur}`, vf: "format=yuv420p", label: "Solid White" },
  };
  const chosen = specs[kind] || specs.gen_bars;
  const args = ["-y", "-f", "lavfi", "-i", chosen.src, "-vf", chosen.vf, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", file];
  await runFfmpeg(args, outDir, 60000);
  return { ok: true, path: file, name: chosen.label, kind: "video", duration: dur, width: w, height: h, hasAudio: false };
}

function register(ipcMain) {
  ipcMain.handle("capri-cut-pick-media", () => pickMedia());
  ipcMain.handle("capri-cut-probe", (_event, file) => clipping.probe(validMediaPath(file)));
  ipcMain.handle("capri-cut-thumbnail", (_event, file) => thumbnail(file));
  ipcMain.handle("capri-cut-generate", (_event, kind, dur, w, h) => generateMedia(kind, dur, w, h));
  ipcMain.handle("capri-cut-output-root", () => outputInfo());
  ipcMain.handle("capri-cut-pick-output-root", () => pickOutputRoot());
  ipcMain.handle("capri-cut-preview", (_event, project) => preview(project || {}));
  ipcMain.handle("capri-cut-export", (_event, project, format) => exportMedia(project || {}, format));
  ipcMain.handle("capri-cut-reveal", (_event, file) => revealFile(file));
  ipcMain.handle("capri-cut-open", (_event, file) => openFile(file));
}

module.exports = { register, renderProject, preview, exportMedia, generateMedia, TRANSITIONS, EFFECT_CHAINS, EFFECT_LUTS, CUSTOM_TRANSITIONS, AUDIO_EFFECT_CHAINS, sanitizeClip, effectInstances, transitionInstances, addEffectInstance, addTransitionInstance, removeEffectInstance, effectChain, pushLook };
