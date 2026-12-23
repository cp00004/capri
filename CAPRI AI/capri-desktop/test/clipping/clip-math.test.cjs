/**
 * CAPRI // clip boundary and caption tests
 *
 * These pin the defects that make a short feel badly made: a cut inside a word,
 * a caption that drifts off the voice, a clip that runs past its payoff.
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert");
// Loaded through the browser path, not require(): the package is ESM, so a
// direct require would never run the module.exports branch.
const math = require("./load-clip-math.cjs").loadClipMath();

const words = (pairs) => pairs.map(([w, a, b]) => ({ word: w, start: a, end: b }));

// "so I walked in and he was naked" with a real pause before the punchline.
const SPEECH = words([
  ["so", 0.0, 0.25],
  ["I", 0.25, 0.4],
  ["walked", 0.4, 0.8],
  ["in", 0.85, 1.0],
  ["and", 1.05, 1.25],
  ["he", 1.25, 1.4],
  ["was", 1.4, 1.6],
  ["naked", 1.6, 2.0],
  ["I", 3.4, 3.5],
  ["could", 3.5, 3.75],
  ["not", 3.75, 3.9],
  ["believe", 3.9, 4.35],
  ["it", 4.4, 4.55],
]);

test("snapStart does not cut into a word that is already being spoken", () => {
  // 1.7s is inside "naked" (1.6-2.0). The cut must move back to before it.
  const at = math.snapStart(1.7, SPEECH);
  assert.ok(at <= 1.6, `cut stayed at ${at}s, inside the word`);
  assert.ok(at >= 1.3, `cut jumped too far back to ${at}s`);
});

test("snapEnd padding never runs into the word that follows", () => {
  const line = words([
    ["unplugged", 0, 0.5], ["it,", 0.5, 0.94], ["plugged", 0.94, 1.36],
  ]);
  // 0.4 is mid-"unplugged". Padding to 0.5+ would land inside "it,".
  const at = math.snapEnd(0.4, line);
  assert.ok(at <= 0.5, `end ${at}s cuts into "it,"`);
  assert.ok(at >= 0.5 - 0.06, `end ${at}s stopped short of the word's own end`);
});

// A model often ends a window a few hundredths into the first word of the next
// sentence. Keeping that word makes the clip run past the punchline; finishing
// it drags in a whole new thought. The pause before it is the right end.
test("snapEnd backs up to the pause when the cut lands in a new utterance", () => {
  const line = words([["me.", 0, 0.44], ["So", 1.16, 1.34], ["I", 1.34, 1.5]]);
  const at = math.snapEnd(1.18, line);
  assert.ok(at <= 0.44 + 0.02, `end ${at}s kept the next sentence`);
  assert.ok(at >= 0.44 - 0.02, `end ${at}s fell short of the finished sentence`);
});

test("snapEnd still finishes a word that follows a normal mid-sentence gap", () => {
  // The gap is real but short (0.2s), so this is the same sentence: the word
  // must be completed rather than dropped.
  const line = words([["page", 0, 0.4], ["fourteen", 0.6, 1.0]]);
  const at = math.snapEnd(0.62, line);
  assert.ok(at >= 1.0, `end ${at}s truncated the word`);
});

test("a one-word punchline is merged into the sentence it ends", () => {
  // Real fixture timings: "spite." is a lone 0.76s word, and used to get its own
  // card because the merge rule had an arbitrary four-character cap.
  const line = words([
    ["and", 26.40, 26.64], ["it", 26.84, 26.96], ["printed", 26.96, 27.22], ["the", 27.22, 27.46],
    ["same", 27.46, 27.68], ["page", 27.68, 28.02], ["again", 28.02, 28.30], ["out", 28.30, 28.44],
    ["of", 28.44, 28.58], ["pure", 28.58, 28.84], ["spite.", 29.00, 29.76],
  ]);
  const cues = math.cuesFromWords(line, 26, 30);
  const alone = cues.filter((c) => c.text === "spite.");
  assert.equal(alone.length, 0, `the punchline still sits on its own card: ${JSON.stringify(cues.map((c) => c.text))}`);
  assert.ok(cues.some((c) => /spite\.$/.test(c.text)), `no cue ends on the punchline: ${JSON.stringify(cues.map((c) => c.text))}`);
});

test("a deliberate one-word line after a pause keeps its own card", () => {
  // "Yes!" three seconds after the last word is a beat of its own, not a tail.
  const line = words([["finished", 0, 0.6], ["Yes!", 3.6, 4.0]]);
  const cues = math.cuesFromWords(line, 0, 5);
  assert.equal(cues.length, 2, `the pause was ignored: ${JSON.stringify(cues.map((c) => c.text))}`);
  assert.equal(cues[1].text, "Yes!");
});

// --- the clip must close a thought, not a word -----------------------------

// Real fixture line. A speaker breathes after "it printed", which is exactly the
// worst place to stop: the joke is the eleven words that follow.
const PUNCHLINE = words([
  ["me.", 22.12, 22.54],
  ["So", 23.78, 23.96], ["I", 23.96, 24.12], ["unplugged", 24.12, 24.62], ["it,", 24.62, 25.06],
  ["plugged", 25.06, 25.48], ["it", 25.48, 25.64], ["back", 25.64, 25.90], ["in,", 25.90, 26.24],
  ["and", 26.40, 26.64], ["it", 26.84, 26.96], ["printed", 26.96, 27.22],
  ["the", 27.46, 27.68], ["same", 27.68, 28.02], ["page", 28.02, 28.44], ["again", 28.44, 28.72],
  ["out", 28.72, 28.90], ["of", 28.90, 29.04], ["pure", 29.04, 29.40], ["spite.", 29.40, 30.20],
]);
const PUNCH_PAUSES = [22.54, 23.78, 26.24, 27.34, 30.52];

test("refine runs past a breath to the end of the sentence", () => {
  // 27.0 lands between "printed" and "the": a pause sits at 27.34, so the old
  // code accepted it and shipped a clip whose last words were "it printed".
  const out = math.refine({
    start: 23.78, end: 27.0, words: PUNCHLINE, pauses: PUNCH_PAUSES,
    duration: 38.6, minClip: 4, maxClip: 40,
  });
  assert.ok(out.end >= 30.2, `clip ended at ${out.end}s, before the punchline`);
  const said = PUNCHLINE.filter((w) => w.end > out.start && w.start < out.end).map((w) => w.word);
  assert.ok(said.includes("spite."), `punchline missing: "${said.join(" ")}"`);
});

test("refine does not swallow the next thought to finish a sentence", () => {
  // "spite." closes the joke; "I am going to leave that there." is a new one, and
  // a window that already ends on the punchline must stay there. The ideal band
  // is pinned to the floor here so this measures the sentence close, not growth.
  const line = [...PUNCHLINE, ...words([["I", 31.20, 31.34], ["am", 31.34, 31.48],
    ["going", 31.48, 31.76], ["to", 31.76, 31.86], ["leave", 31.86, 32.20],
    ["that", 32.20, 32.40], ["there.", 32.40, 32.90]])];
  const out = math.refine({
    start: 23.78, end: 30.3, words: line, pauses: [...PUNCH_PAUSES, 31.10],
    duration: 38.6, minClip: 4, idealMin: 4, idealMax: 4, maxClip: 40,
  });
  assert.ok(out.end <= 30.6, `clip ran on to ${out.end}s, past the punchline into the outro`);
});

test("refine respects the length cap even when a sentence is unfinished", () => {
  // A limit the user set is honest; a clip that silently triples in length is not.
  const long = words(Array.from({ length: 60 }, (_, i) => [`word${i}`, i * 0.5, i * 0.5 + 0.4]));
  const out = math.refine({ start: 0, end: 2, words: long, pauses: [], duration: 40, minClip: 4, maxClip: 12 });
  assert.ok(out.end - out.start <= 12.01, `clip ${out.end - out.start}s broke the 12s cap`);
});

test("refine leaves a boundary alone when speech has already stopped", () => {
  // 33.5 is three seconds after the last word: nothing is pending, so no
  // extension should be invented.
  const out = math.refine({
    start: 23.78, end: 33.5, words: PUNCHLINE, pauses: [30.52],
    duration: 38.6, minClip: 4, maxClip: 40,
  });
  assert.ok(out.end <= 33.6, `clip was extended to ${out.end}s with no speech there`);
});

test("refine does not open a clip on the tail of the previous sentence", () => {
  // The real defect: the cut landed inside "me.", the last word before the story
  // starts, so the short opened on a pronoun with nothing before it.
  const line = words([
    ["light", 21.6, 22.0], ["at", 22.0, 22.2], ["me.", 22.4, 23.15],
    ["So", 23.78, 23.96], ["I", 23.96, 24.12], ["unplugged", 24.12, 24.62], ["it,", 24.62, 25.06],
  ]);
  const out = math.refine({
    start: 22.6, end: 25.0, words: line, pauses: [],
    duration: 38.6, minClip: 2, idealMin: 2, idealMax: 2, maxClip: 40,
  });
  assert.ok(out.start >= 23.6, `clip opened at ${out.start}s on "...at me." instead of the next sentence`);
});

test("refine keeps a start that lands mid-sentence with no pause", () => {
  // A full stop with no gap is punctuation, not a boundary: the words in between
  // were actually spoken and must not be dropped.
  const line = words([["done.", 1.0, 1.3], ["And", 1.32, 1.5], ["then", 1.5, 1.7], ["more", 1.7, 2.0]]);
  const out = math.refine({
    start: 1.1, end: 2.0, words: line, pauses: [], duration: 10, minClip: 0.5, maxClip: 40,
  });
  assert.ok(out.start <= 1.4, `clip start moved to ${out.start}s and dropped spoken words`);
});

test("snapStart leaves a boundary that already sits between words alone", () => {
  // 1.02s is a 50ms gap between "in" and "and": nothing to fix.
  const at = math.snapStart(1.02, SPEECH);
  assert.ok(Math.abs(at - 1.02) < 0.08, `moved a clean boundary to ${at}s`);
});

test("snapStart refuses to jump to a word far in the past", () => {
  // 9s is long after the speech ends; it must not snap back to "it" at 4.4s.
  assert.equal(math.snapStart(9, SPEECH), 9);
});

test("snapEnd finishes the word being spoken instead of truncating it", () => {
  // 1.75s is mid-"naked"; the end must reach at least its real end.
  const at = math.snapEnd(1.75, SPEECH);
  assert.ok(at >= 2.0, `end ${at}s still truncates the word`);
  assert.ok(at <= 3.2, `end ${at}s dragged in the next sentence`);
});

test("snapEnd does not overshoot past a following pause", () => {
  // Ending just after "naked" should not pull in the 3.4s sentence.
  assert.ok(math.snapEnd(2.0, SPEECH) < 3.0);
});

test("both snapping functions are no-ops without word timing", () => {
  assert.equal(math.snapStart(4.2, []), 4.2);
  assert.equal(math.snapEnd(4.2, []), 4.2);
  assert.equal(math.snapStart(4.2, null), 4.2);
});

test("snapToSilence respects direction so a start cannot move forward", () => {
  const pauses = [2.2, 3.3, 5.0];
  // A start at 3.4s may use the 3.3s pause before it, never the 5.0s one after.
  assert.equal(math.snapToSilence(3.4, pauses, 0.5, "before"), 3.3);
  assert.equal(math.snapToSilence(3.4, pauses, 0.5, "after"), null);
  // An end at 4.8s may use 5.0s, never 3.3s.
  assert.equal(math.snapToSilence(4.8, pauses, 0.5, "after"), 5.0);
});

test("pausesFromContour finds real silence and ignores steady speech", () => {
  // 20ms frames: 4s loud, 1.5s silent, 4s loud, 1.5s silent, 3s loud.
  const contour = [];
  const push = (db, seconds) => {
    for (let i = 0; i < Math.round(seconds / 0.02); i += 1) contour.push(db);
  };
  push(-21, 4);
  push(-100, 1.5);
  push(-21, 4);
  push(-100, 1.5);
  push(-21, 3);

  const pauses = math.pausesFromContour(contour, { hopMs: 20 });
  assert.equal(pauses.length, 2, `expected 2 pauses, got ${JSON.stringify(pauses)}`);
  assert.ok(pauses[0] > 3.9 && pauses[0] < 5.6, `first pause at ${pauses[0]}s`);
  assert.ok(pauses[1] > 9.4 && pauses[1] < 11.1, `second pause at ${pauses[1]}s`);
});

test("pausesFromContour returns nothing for continuous audio", () => {
  const contour = Array.from({ length: 1000 }, () => -22);
  assert.deepEqual(math.pausesFromContour(contour), []);
});

test("refine prefers a pause, keeps the clip legal, and respects the ceiling", () => {
  const out = math.refine({
    start: 1.62, end: 2.05, words: SPEECH, pauses: [2.2],
    duration: 20, minClip: 3, maxClip: 10,
  });
  assert.ok(out.start <= 1.62, `start moved forward to ${out.start}`);
  assert.ok(out.end >= 2.05, `end moved back to ${out.end}`);
  assert.ok(out.end - out.start <= 10, "ceiling ignored");
});

test("refine grows a too-short clip rather than shipping it", () => {
  const out = math.refine({ start: 1.6, end: 1.8, words: SPEECH, pauses: [], duration: 20, minClip: 6, maxClip: 75 });
  assert.ok(out.end - out.start >= 5.99, `clip is only ${(out.end - out.start).toFixed(2)}s`);
});

// The defect the studio shipped: a model named one six-second punchline, the
// boundary math only grew the clip to `minClip`, and every export was a six
// second fragment with no setup and no reaction. A postable short runs 50-60s.
function continuousSpeech(seconds, { start = 0, step = 0.55 } = {}) {
  const out = [];
  let t = start;
  let i = 0;
  while (t < seconds) {
    const endsSentence = i % 9 === 0;
    out.push({ word: `w${i}${endsSentence ? "." : ""}`, start: +t.toFixed(2), end: +(t + 0.4).toFixed(2) });
    t += step;
    i += 1;
  }
  return out;
}
const SHORT = { minClip: 40, idealMin: 50, idealMax: 60, maxClip: 75 };

test("a six-second proposal is grown into a postable short, not cut as a fragment", () => {
  const line = continuousSpeech(180);
  const out = math.refine({ start: 30, end: 36, words: line, pauses: [], duration: 180, ...SHORT });
  const len = out.end - out.start;
  assert.ok(len >= 45, `a 6s proposal became ${len.toFixed(1)}s - still a fragment`);
  assert.ok(len <= 75.01, `growth ${len.toFixed(1)}s broke the ceiling`);
  // Growth must take in the speech around the line, keeping the line inside.
  assert.ok(out.start <= 30.01 && out.end >= 36, `the original line fell outside ${out.start}-${out.end}`);
});

test("growth stays inside the ideal band and does not open on the next topic", () => {
  const line = continuousSpeech(180);
  const out = math.refine({ start: 20, end: 30, words: line, pauses: [], duration: 180, ...SHORT });
  const len = out.end - out.start;
  assert.ok(len >= 50 && len <= 60.5, `expected 50-60s, got ${len.toFixed(1)}s`);
});

test("a moment near the end of the video grows backwards to reach the length", () => {
  const line = continuousSpeech(120);
  const out = math.refine({ start: 110, end: 116, words: line, pauses: [], duration: 120, ...SHORT });
  const len = out.end - out.start;
  assert.ok(len >= 45, `the last-minute clip was only ${len.toFixed(1)}s`);
  assert.ok(out.end <= 120, "growth ran past the video");
  assert.ok(out.start < 110, `start ${out.start} did not move back to find setup`);
});

test("growth never exceeds the caller's ceiling", () => {
  const line = continuousSpeech(180);
  const out = math.refine({ start: 60, end: 66, words: line, pauses: [], duration: 180, minClip: 40, idealMin: 50, idealMax: 60, maxClip: 52 });
  assert.ok(out.end - out.start <= 52.01, `grew to ${(out.end - out.start).toFixed(1)}s past a 52s cap`);
});

test("an approximate transcript still gets the length, without word timing", () => {
  const out = math.refine({ start: 10, end: 14, words: [], pauses: [], duration: 180, ...SHORT });
  assert.ok(out.end - out.start >= 40, `a segment-timed read shipped ${(out.end - out.start).toFixed(1)}s`);
});

test("a clip already inside the band is left alone", () => {
  const line = continuousSpeech(180);
  const out = math.refine({ start: 20, end: 75, words: line, pauses: [], duration: 180, ...SHORT });
  assert.ok(Math.abs((out.end - out.start) - 55) <= 2, `a 55s clip was changed to ${(out.end - out.start).toFixed(1)}s`);
});

test("refine clamps the end to the video length and never inverts", () => {
  const out = math.refine({ start: 18, end: 40, words: [], pauses: [], duration: 20, minClip: 6, maxClip: 75 });
  assert.equal(out.end, 20);
  assert.ok(out.start < out.end, "clip inverted at the end of the video");
});

test("word cues come from real word times, not proportional spreading", () => {
  const cues = math.cuesFromWords(SPEECH, 0, 5);
  const first = cues[0];
  assert.equal(first.start, 0);
  assert.equal(first.end, 2);
  assert.match(first.text, /^so I walked in and he was naked$/);
  // The pause must break the cue, so the punchline gets its own cue.
  assert.equal(cues.length, 2, `expected 2 cues, got ${JSON.stringify(cues)}`);
  assert.equal(cues[1].start, 3.4);
});

test("word cues break on sentence punctuation and length", () => {
  const long = words([
    ["one", 0, 0.3], ["two", 0.3, 0.6], ["three", 0.6, 0.9], ["four", 0.9, 1.2],
    ["five", 1.2, 1.5], ["six", 1.5, 1.8], ["seven", 1.8, 2.1], ["eight", 2.1, 2.4],
  ]);
  const cues = math.cuesFromWords(long, 0, 3, { maxChars: 14 });
  assert.ok(cues.length >= 2, "length limit did not break the cue");
  assert.ok(cues.every((c) => c.text.length <= 20), `a cue is too long: ${JSON.stringify(cues.map((c) => c.text))}`);
});

test("cues are clip-relative, so they start at zero", () => {
  const cues = math.cuesFromWords(SPEECH, 3.4, 5);
  assert.equal(cues[0].start, 0, `first cue starts at ${cues[0].start}, not 0`);
  assert.match(cues[0].text, /^I could not believe it$/);
});

test("a short trailing word joins its sentence instead of sitting alone", () => {
  const tail = words([
    ["started", 0, 0.4], ["flashing", 0.4, 0.8], ["an", 0.8, 1.0], ["angry", 1.0, 1.3],
    ["light", 1.3, 1.6], ["at", 1.6, 1.8], ["me.", 1.8, 2.2],
  ]);
  const cues = math.cuesFromWords(tail, 0, 3);
  assert.equal(cues.length, 1, `orphan cue left in: ${JSON.stringify(cues.map((c) => c.text))}`);
  assert.match(cues[0].text, /light at me\.$/);
});

test("cues never extend past the clip end", () => {
  const cues = math.cuesFromWords(SPEECH, 0, 4.2);
  for (const c of cues) assert.ok(c.end <= 4.21, `cue runs to ${c.end}s past the 4.2s clip`);
});

test("segment fallback is proportional inside the segment and flagged as approximate", () => {
  const segments = [{ start: 10, end: 14, text: "First sentence here. Second one." }];
  const out = math.buildCues({ words: [], segments, from: 10, to: 14 });
  assert.equal(out.source, "segment");
  assert.equal(out.cues.length, 2);
  assert.equal(out.cues[0].start, 0);
  assert.ok(out.cues[0].end < 4, "proportional split ignored the sentence lengths");
  assert.ok(out.cues[1].end <= 4);
});

test("buildCues reports word source when word timing exists", () => {
  const out = math.buildCues({ words: SPEECH, segments: [], from: 0, to: 5 });
  assert.equal(out.source, "word");
  assert.ok(out.cues.length >= 2);
});

test("buildCues reports none rather than inventing cues", () => {
  const out = math.buildCues({ words: [], segments: [], from: 0, to: 5 });
  assert.equal(out.source, "none");
  assert.deepEqual(out.cues, []);
});

test("settleCues gives a one-word cue a readable duration", () => {
  const out = math.settleCues([{ start: 0, end: 0.12, text: "No" }, { start: 2, end: 2.5, text: "way" }]);
  assert.ok(out[0].end - out[0].start >= 0.54, `one-word cue lasted ${(out[0].end - out[0].start).toFixed(2)}s`);
});

test("settleCues never lets a cue overrun the next one", () => {
  const out = math.settleCues([{ start: 0, end: 3, text: "long" }, { start: 1, end: 2, text: "short" }]);
  assert.ok(out[0].end <= out[1].start, `first cue ends at ${out[0].end}, second starts at ${out[1].start}`);
});

test("wrapCue keeps rows inside the burn-in width", () => {
  const rows = math.wrapCue("the quick brown fox jumps over the lazy dog again", 20, 3);
  assert.ok(rows.length <= 3);
  for (const row of rows) assert.ok(row.length <= 24, `row too wide: ${row}`);
});

test("eventsWithin converts to clip time and clips at the edges", () => {
  const events = [
    { type: "laughter", start: 9, end: 12, confidence: 0.8 },
    { type: "scream", start: 30, end: 31, confidence: 0.9 },
  ];
  const inside = math.eventsWithin(events, 10, 20);
  assert.equal(inside.length, 1, "an event outside the clip leaked in");
  assert.equal(inside[0].start, 0, "event start should clamp to the clip start");
  assert.equal(inside[0].end, 2, "event should be expressed in clip seconds");
});

test("eventsWithin returns nothing for a clip with no events", () => {
  assert.deepEqual(math.eventsWithin([{ type: "laughter", start: 100, end: 101 }], 0, 10), []);
  assert.deepEqual(math.eventsWithin(null, 0, 10), []);
});
