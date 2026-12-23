"use strict";
/**
 * Regression test: effects/filters/transitions are MULTI-INSTANCE stacks.
 * Adding an instance must never replace or modify another instance, two
 * copies of the same preset must coexist (unique uid per instance, never
 * the preset id), and every instance must survive sanitize (save/load)
 * and reach the rendered ffmpeg graph.
 *
 * Run from capri-desktop/:  node test/clipping/capri-cut-instances.test.cjs
 */
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  sanitizeClip,
  effectInstances,
  transitionInstances,
  addEffectInstance,
  addTransitionInstance,
  removeEffectInstance,
  effectChain,
  pushLook,
  renderProject,
  generateMedia,
  EFFECT_CHAINS,
  TRANSITIONS,
} = require("../../lib/capri-cut.cjs");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}
const count = (haystack, needle) => haystack.split(needle).length - 1;

async function main() {
  // sanitizeClip requires a real media file path; a dummy .mp4 is enough
  // for the data-model tests (existence + extension only).
  const dummy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "capri-inst-")), "clip.mp4");
  fs.writeFileSync(dummy, "");

  for (const id of ["vhs", "chromatic", "glow", "sepia", "grayscale", "invert"]) {
    assert.ok(EFFECT_CHAINS[id], `preset ${id} exists`);
  }
  assert.ok(TRANSITIONS.dissolve && TRANSITIONS.wipeleft && TRANSITIONS.blurdissolve, "transition ids exist");

  // ---- 1. Building a stack: every add appends, nothing is replaced ----
  const clip = {
    id: "c1", kind: "video", path: dummy, duration: 10, sourceStart: 0, speed: 1,
    brightness: 0, contrast: 1, saturation: 1, volume: 1,
    effect: "none", effectAmount: 1, effectSettings: {}, effects: [], transitions: [],
    transition: { style: "cut", duration: 0.45 },
  };

  const vhs1 = addEffectInstance(clip, "vhs", { amount: 0.8, kind: "effect", parameters: { preset: "home" } });
  check("first instance added", () => assert.ok(vhs1 && vhs1.uid));

  const snapshotBefore = JSON.stringify(clip.effects[0]);
  const chromatic = addEffectInstance(clip, "chromatic", { amount: 0.5, start: 2, duration: 3 });
  const glow = addEffectInstance(clip, "glow", { amount: 1 });
  const vhs2 = addEffectInstance(clip, "vhs", { amount: 0.4, start: 5, duration: 2, parameters: { tag: "second-copy" } });
  const sepia = addEffectInstance(clip, "sepia", { amount: 0.9, kind: "filter" });
  const gray = addEffectInstance(clip, "grayscale", { amount: 1, kind: "filter" });
  const extra = addEffectInstance(clip, "invert", { amount: 0.7 });

  check("adding instances never modifies a previous instance", () => {
    assert.strictEqual(JSON.stringify(clip.effects[0]), snapshotBefore);
    assert.strictEqual(clip.effects.length, 7);
  });

  check("duplicate presets coexist with distinct uids (uid is never the preset id)", () => {
    const vhsList = clip.effects.filter((e) => e.id === "vhs");
    assert.strictEqual(vhsList.length, 2);
    assert.notStrictEqual(vhs1.uid, vhs2.uid);
    assert.notStrictEqual(vhs1.uid, "vhs");
    assert.notStrictEqual(vhs2.uid, "vhs");
    assert.strictEqual(vhsList[0].uid, vhs1.uid);
    assert.strictEqual(vhsList[1].uid, vhs2.uid);
    assert.notStrictEqual(vhsList[0].amount, vhsList[1].amount);
    assert.deepStrictEqual(vhsList[1].parameters, { tag: "second-copy" });
  });

  check("all instances present in order with their own timing/amount/kind", () => {
    assert.deepStrictEqual(clip.effects.map((e) => e.id),
      ["vhs", "chromatic", "glow", "vhs", "sepia", "grayscale", "invert"]);
    assert.strictEqual(chromatic.start, 2);
    assert.strictEqual(chromatic.duration, 3);
    assert.strictEqual(vhs2.start, 5);
    assert.strictEqual(vhs2.duration, 2);
    assert.strictEqual(sepia.kind, "filter");
    assert.strictEqual(gray.kind, "filter");
    assert.strictEqual(extra.kind, "effect");
    assert.strictEqual(new Set(clip.effects.map((e) => e.uid)).size, 7, "uids unique");
  });

  // ---- 2. Removing one instance touches only that instance ----
  removeEffectInstance(clip, chromatic.uid);
  check("removeEffectInstance removes only the targeted instance", () => {
    assert.deepStrictEqual(clip.effects.map((e) => e.id),
      ["vhs", "glow", "vhs", "sepia", "grayscale", "invert"]);
    assert.ok(!clip.effects.some((e) => e.uid === chromatic.uid));
    assert.strictEqual(vhs1.amount, 0.8);
    assert.strictEqual(vhs2.amount, 0.4);
    assert.strictEqual(vhs2.start, 5);
  });

  // ---- 3. Save/load round-trip through sanitizeClip preserves the stack ----
  const revived = sanitizeClip(JSON.parse(JSON.stringify(clip)));
  check("sanitizeClip round-trip preserves every remaining instance exactly", () => {
    assert.strictEqual(revived.effects.length, 6);
    assert.deepStrictEqual(revived.effects.map((e) => e.id),
      ["vhs", "glow", "vhs", "sepia", "grayscale", "invert"]);
    assert.deepStrictEqual(revived.effects.map((e) => e.uid), clip.effects.map((e) => e.uid));
    assert.deepStrictEqual(revived.effects.map((e) => e.amount), clip.effects.map((e) => e.amount));
    assert.deepStrictEqual(revived.effects.map((e) => e.order), clip.effects.map((e) => e.order));
    assert.deepStrictEqual(revived.effects.map((e) => [e.start, e.duration]),
      clip.effects.map((e) => [e.start, e.duration]));
    assert.deepStrictEqual(revived.effects.map((e) => e.kind), clip.effects.map((e) => e.kind));
    assert.deepStrictEqual(revived.effects[0].parameters, { preset: "home" });
    assert.deepStrictEqual(revived.effects[2].parameters, { tag: "second-copy" });
    // legacy mirror points at the primary (last enabled) instance
    assert.strictEqual(revived.effect, "invert");
  });

  check("a second sanitize pass is a fixed point (no loss, no duplication)", () => {
    const again = sanitizeClip(JSON.parse(JSON.stringify(revived)));
    assert.deepStrictEqual(again.effects.map((e) => e.uid), revived.effects.map((e) => e.uid));
    assert.deepStrictEqual(again.effects.map((e) => e.id), revived.effects.map((e) => e.id));
  });

  check("legacy single-effect clip migrates to exactly one instance", () => {
    const legacy = sanitizeClip({
      ...clip, effects: [], effect: "glow", effectAmount: 0.6,
      effectSettings: { start: 1, duration: 4 },
    });
    assert.strictEqual(legacy.effects.length, 1);
    assert.strictEqual(legacy.effects[0].id, "glow");
    assert.strictEqual(legacy.effects[0].amount, 0.6);
    assert.strictEqual(legacy.effects[0].start, 1);
    assert.strictEqual(legacy.effects[0].duration, 4);
  });

  // ---- 4. The renderer graph contains every instance, duplicates included ----
  check("effectChain lists every instance in stack order", () => {
    const chain = effectChain(revived);
    assert.strictEqual(count(chain, "noise=alls=14"), 2, "both vhs copies render");
    assert.ok(chain.includes("gblur=sigma=2.0"), "glow chain present");
    assert.ok(chain.includes("hue=s=0"), "grayscale filter present");
  });

  check("pushLook graph contains each preset chain, duplicates included", () => {
    const filters = [];
    pushLook(filters, "[0:v]", revived, "[v]", 640, 360, null);
    const graph = filters.join(";");
    assert.strictEqual(count(graph, "noise=alls=14"), 2, "vhs rendered twice");
    assert.strictEqual(count(graph, "rgbashift=rh=5"), 2, "vhs rgbashift rendered twice");
    assert.ok(graph.includes("gblur=sigma=2.0"), "glow present");
    assert.ok(graph.includes("hue=s=0"), "grayscale present");
    assert.ok(graph.includes("colorchannelmixer=rr=1.05"), "sepia present");
    assert.ok(!graph.includes("rgbashift=rh=7"), "removed chromatic instance absent");
  });

  // ---- 5. Transitions: multiple instances per join, other joins untouched ----
  const joinA = { id: "j1", kind: "video", path: dummy, duration: 4, effects: [], transitions: [], transition: { style: "cut", duration: 0.45 } };
  const joinB = { id: "j2", kind: "video", path: dummy, duration: 4, effects: [], transitions: [], transition: { style: "cut", duration: 0.45 } };
  const t1 = addTransitionInstance(joinA, "dissolve");
  const t2 = addTransitionInstance(joinA, "wipeleft");
  const t3 = addTransitionInstance(joinA, "dissolve", { duration: 0.8 });
  const tOther = addTransitionInstance(joinB, "blurdissolve");

  check("multiple transitions stack on one join; duplicates allowed", () => {
    assert.strictEqual(joinA.transitions.length, 3);
    assert.deepStrictEqual(joinA.transitions.map((t) => t.id), ["dissolve", "wipeleft", "dissolve"]);
    assert.strictEqual(new Set(joinA.transitions.map((t) => t.uid)).size, 3);
    assert.notStrictEqual(t1.uid, t3.uid);
    assert.strictEqual(t3.duration, 0.8);
    assert.strictEqual(joinB.transitions.length, 1);
    assert.strictEqual(joinB.transitions[0].uid, tOther.uid, "other join untouched");
    assert.deepStrictEqual(joinA.transition.styles, ["dissolve", "wipeleft", "dissolve"]);
  });

  const tOff = addTransitionInstance(joinA, "blurdissolve", { enabled: false });
  check("disabled transition instances stay out of the mirror styles", () => {
    assert.strictEqual(joinA.transitions.length, 4);
    assert.deepStrictEqual(joinA.transition.styles, ["dissolve", "wipeleft", "dissolve"]);
    assert.ok(tOff && tOff.enabled === false);
  });

  const revivedJoin = sanitizeClip(JSON.parse(JSON.stringify(joinA)));
  check("transition instances survive sanitize with uids and order", () => {
    assert.strictEqual(revivedJoin.transitions.length, 4);
    assert.deepStrictEqual(revivedJoin.transitions.map((t) => t.uid), joinA.transitions.map((t) => t.uid));
    assert.deepStrictEqual(revivedJoin.transitions.map((t) => t.id), joinA.transitions.map((t) => t.id));
    assert.deepStrictEqual(revivedJoin.transition.styles, ["dissolve", "wipeleft", "dissolve"]);
    assert.strictEqual(transitionInstances(revivedJoin).length, 4);
    assert.strictEqual(revivedJoin.transitions[2].duration, 0.8);
  });

  // ---- 6. End-to-end smoke render: 3 clips, stacked FX + transitions ----
  const gen = await generateMedia("gen_test", 2, 640, 360);
  assert.ok(gen.ok && fs.existsSync(gen.path), "generated source media");
  const mkClip = (id) => ({
    id, kind: "video", path: gen.path, duration: 2, sourceStart: 0, speed: 1,
    brightness: 0, contrast: 1, saturation: 1, volume: 0,
    effect: "none", effectAmount: 1, effectSettings: {}, effects: [], transitions: [],
    transition: { style: "cut", duration: 0.45 },
  });
  const c1 = mkClip("s1");
  addEffectInstance(c1, "vhs", { amount: 0.8 });
  addEffectInstance(c1, "chromatic", { amount: 0.5, start: 0.5, duration: 1 });
  addEffectInstance(c1, "glow", { amount: 1 });
  addEffectInstance(c1, "vhs", { amount: 0.4, start: 1, duration: 0.8 });
  addTransitionInstance(c1, "dissolve");
  addTransitionInstance(c1, "wipeleft");
  const c2 = mkClip("s2");
  addEffectInstance(c2, "sepia", { amount: 1, kind: "filter" });
  addEffectInstance(c2, "grayscale", { amount: 0.6, kind: "filter" });
  const c3 = mkClip("s3");
  addTransitionInstance(c2, "blurdissolve");

  const rendered = await renderProject(
    { width: 640, height: 360, clips: [c1, c2, c3], texts: [] },
    { preview: true },
  );
  check("smoke render with stacked effects + transitions produces a playable file", () => {
    assert.ok(rendered.path && fs.existsSync(rendered.path), "output file exists");
    assert.ok(rendered.size > 1000, `output has real content (${rendered.size} bytes)`);
    assert.ok(rendered.duration > 3, `duration sane (${rendered.duration}s)`);
  });

  console.log(`\nAll ${passed} checks passed. Multi-instance effect/filter/transition stacking works end to end.`);
}

main().catch((err) => {
  console.error(`\nFAIL: ${err.stack || err}`);
  process.exit(1);
});
