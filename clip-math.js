/* CAPRI // clip boundaries + word-accurate subtitles
   Pure functions: no DOM, no Electron, so the rules can be tested and the
   renderer only has to call them. Loaded as a classic script into
   window.CapriClipMath.

   Everything here works in *source-video* seconds. Converting to clip-relative
   time happens in one place, at the end, so a boundary bug cannot hide in a
   second coordinate system. */
(function (root) {
  "use strict";

  const sortedWords = (words) =>
    (Array.isArray(words) ? words : [])
      .filter((w) => Number.isFinite(Number(w?.start)) && Number.isFinite(Number(w?.end)))
      .map((w) => ({ word: String(w.word ?? w.text ?? "").trim(), start: Number(w.start), end: Number(w.end) }))
      .filter((w) => w.word && w.end > w.start)
      .sort((a, b) => a.start - b.start);

  /**
   * Move a start back to just before the word it would otherwise cut into.
   *
   * A cut inside a word is the most audible defect a short can have: the first
   * syllable arrives clipped. Snapping back by `pad` keeps a little air before
   * the word but never drags in the previous sentence.
   */
  function snapStart(t, words, pad = 0.12) {
    const at = Number(t) || 0;
    const list = sortedWords(words);
    if (!list.length) return +at.toFixed(2);

    // Only a boundary that lands on a word needs moving. If it already sits in
    // the gap between two words, the model's choice is fine.
    const hit = list.findIndex((w) => at >= w.start - 0.04 && at <= w.end);
    if (hit < 0) return +at.toFixed(2);

    const target = list[hit];
    const lead = Math.min(pad, 0.3);
    let candidate = Math.max(at - 0.5, target.start - lead);
    // Padding back must not land inside the previous word, or the short opens
    // on the tail of the sentence before it.
    const prev = hit > 0 ? list[hit - 1] : null;
    if (prev && candidate < prev.end) candidate = Math.min(prev.end, target.start);
    return +Math.max(0, candidate).toFixed(2);
  }

  /**
   * Move an end forward until the word being spoken has finished.
   *
   * Cutting mid-word truncates a punchline, which is worse than a slightly
   * longer clip. The extension is capped so a trailing reaction cannot double
   * the length of the short.
   */
  function snapEnd(t, words, pad = 0.25) {
    const at = Number(t) || 0;
    const list = sortedWords(words);
    if (!list.length) return +at.toFixed(2);

    // The word being spoken at this instant. If the cut already sits in a gap
    // between words, nothing is being truncated and the model's choice stands.
    const hit = list.findIndex((w) => at >= w.start - 0.04 && at <= w.end);
    if (hit < 0) return +at.toFixed(2);

    const speaking = list[hit];
    const prev = list[hit - 1];
    // Landing a few hundredths into a word that starts a new utterance is a
    // mistimed cut: the clip should end on the pause before it, not swallow the
    // first word of the next sentence. Only do this when a real gap exists, so a
    // word mid-sentence is still finished rather than dropped.
    if (prev && speaking.start - prev.end > 0.35 && at - speaking.start < 0.25) {
      return +prev.end.toFixed(2);
    }

    const next = list[hit + 1];
    // The padding must not run into the next word: ending 0.25s after "unplugged"
    // lands inside "it," and clips its first syllable. Stop at the next onset.
    const room = next ? Math.max(speaking.end, next.start - 0.02) : Infinity;
    return +Math.min(at + 1.4, speaking.end + pad, room).toFixed(2);
  }

  const SENTENCE_END = /[.!?]["')\]]?$/;

  /**
   * Move a start past a fragment that only finishes the sentence before it.
   *
   * Word snapping cannot know where a thought begins. On the fixture a cut at
   * 22.6s landed on "me." - the last word of the previous line - so the short
   * opened on a pronoun with no antecedent before starting the real story. When
   * the first word inside a clip closes a sentence and a real pause follows it,
   * the clip should open on the next word instead.
   */
  function trimLeadingTail(t, words, pad = 0.12) {
    const at = Number(t) || 0;
    const list = sortedWords(words);
    if (!list.length) return +at.toFixed(2);

    const first = list.find((w) => w.end > at);
    if (!first || !SENTENCE_END.test(first.word)) return +at.toFixed(2);

    const next = list[list.indexOf(first) + 1];
    if (!next) return +at.toFixed(2);
    // Only a genuine utterance boundary qualifies. A full stop mid-flow with no
    // pause is just how the transcript punctuates; moving the cut there would drop
    // words the speaker actually said.
    if (next.start - first.end < 0.3) return +at.toFixed(2);

    return +Math.max(0, next.start - pad).toFixed(2);
  }

  /**
   * Extend an end boundary to the close of the sentence it stops inside.
   *
   * Neither a pause nor a word boundary knows where a thought ends. A speaker
   * draws breath after "it printed" and the rest - "the same page again out of
   * pure spite" - carries the joke. Stopping there cuts the punchline off the
   * clip, which is worse than any amount of extra length.
   *
   * `limit` is the latest instant the clip may end. When finishing the sentence
   * would break that limit the boundary is left alone, because a limit the user
   * set is honest while a truncated joke is not.
   */
  function finishSentence(t, words, limit = Infinity) {
    const at = Number(t) || 0;
    const list = sortedWords(words);
    if (!list.length) return +at.toFixed(2);

    // The last word spoken at or before this instant.
    let hit = -1;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].start > at + 0.04) break;
      hit = i;
    }
    if (hit < 0) return +at.toFixed(2);

    const last = list[hit];
    // Already a finished thought, or the speaker stopped for long enough that
    // nothing is pending: the boundary is fine as it stands.
    if (SENTENCE_END.test(last.word)) return +at.toFixed(2);
    if (at > last.end + 1.2) return +at.toFixed(2);

    const cap = Number.isFinite(limit) ? limit : Infinity;
    let end = Math.max(at, last.end);
    for (let i = hit + 1; i < list.length; i += 1) {
      const w = list[i];
      const prev = list[i - 1];
      // A pause long enough to be a breath ends the thought without punctuation.
      if (w.start - prev.end > 1.2) return +end.toFixed(2);
      if (w.end > cap) return +at.toFixed(2);
      // Guard against a runaway monologue: a sentence this long is not one
      // thought the clip is missing.
      if (w.end - last.end > 15) return +at.toFixed(2);
      end = w.end;
      if (SENTENCE_END.test(w.word)) return +end.toFixed(2);
    }
    // Speech ran out before punctuation did: the last word is the end of it.
    return +end.toFixed(2);
  }

  /**
   * Nearest pause, optionally only in one direction.
   *
   * Opening on silence and closing on silence is what makes a cut feel edited
   * rather than chopped, so pauses win over word snapping when one is close.
   */
  function snapToSilence(t, pauses, tolerance = 0.5, direction = "nearest") {
    const at = Number(t) || 0;
    let best = null;
    for (const raw of Array.isArray(pauses) ? pauses : []) {
      const p = Number(raw);
      if (!Number.isFinite(p)) continue;
      const delta = p - at;
      if (Math.abs(delta) > tolerance) continue;
      if (direction === "before" && delta > 0.08) continue;
      if (direction === "after" && delta < -0.08) continue;
      if (best === null || Math.abs(delta) < Math.abs(best - at)) best = p;
    }
    return best === null ? null : +best.toFixed(2);
  }

  /**
   * Pause midpoints from a loudness contour (one value per `hopMs`).
   *
   * Same rule the chopper uses: silence sits clearly under the speech level,
   * computed from percentiles so a stream with a loud noise floor still has a
   * reachable threshold.
   */
  function pausesFromContour(values, opts = {}) {
    const list = Array.isArray(values) ? values : Array.from(values || []);
    if (list.length < 4) return [];
    const hopMs = Math.max(5, Number(opts.hopMs) || 20);
    const minPause = Math.max(0.15, Number(opts.minPause) || 0.3);
    const sorted = [...list].sort((a, b) => a - b);
    const p10 = sorted[Math.floor(sorted.length * 0.1)] ?? -60;
    const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? -25;
    const floor = Math.min(p50 - 8, Math.max(p10 + 12, p50 - 18));

    const out = [];
    let runStart = -1;
    const framesPerSecond = 1000 / hopMs;
    for (let i = 0; i <= list.length; i += 1) {
      const quiet = i < list.length && list[i] < floor;
      if (quiet) {
        if (runStart < 0) runStart = i;
        continue;
      }
      if (runStart >= 0) {
        if ((i - runStart) / framesPerSecond >= minPause) {
          let quietest = runStart;
          for (let j = runStart; j < i; j += 1) if (list[j] < list[quietest]) quietest = j;
          out.push(+((quietest * hopMs) / 1000).toFixed(2));
        }
        runStart = -1;
      }
    }
    return out;
  }

  /**
   * Extend an end forward through the words that follow it.
   *
   * The model names the line that lands, which is often six seconds of speech.
   * A short is not that: the setup arrives as words, the reaction arrives as
   * words, and the piece only holds together when the clip runs on to the end
   * of the exchange. So walk the transcript forward until the target length is
   * reached, preferring to stop on a finished sentence.
   *
   * `limit` is the furthest the clip may grow. A long silence ends the walk too:
   * speech resuming four seconds later is a different part of the stream, not
   * the rest of this moment.
   */
  function growEnd(from, words, target, limit) {
    const list = sortedWords(words);
    let end = Number(from) || 0;
    if (!Number.isFinite(limit)) limit = Infinity;
    for (const w of list) {
      if (w.end <= end + 0.02) continue;
      if (w.start - end > 2.5) break;
      if (w.end > limit) break;
      end = w.end;
      if (end < target) continue;
      // At target. Close on punctuation when it is right there, otherwise allow
      // a few more seconds to finish the sentence before stopping mid-flow.
      if (SENTENCE_END.test(w.word)) return +end.toFixed(2);
      if (end >= target + 6) return +end.toFixed(2);
    }
    return +end.toFixed(2);
  }

  /**
   * Extend a start backwards when there is not enough speech ahead.
   *
   * A moment near the end of the video cannot grow forward, and opening on the
   * line alone would ship a cold open with no setup. Walking back to the start
   * of the lead-in is the honest way to reach the length.
   */
  function growStart(from, words, need) {
    const list = sortedWords(words);
    let start = Math.max(0, Number(from) || 0);
    const floor = Math.max(0, start - Math.max(0, Number(need) || 0));
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const w = list[i];
      if (w.start >= start - 0.02) continue;
      if (start - w.end > 2.5) break;
      start = w.start;
      if (start <= floor) return +Math.max(0, start).toFixed(2);
    }
    return +Math.max(0, start).toFixed(2);
  }

  /**
   * Final boundaries for a reviewed clip.
   *
   * Each edge prefers a nearby pause, then a word boundary, then the model's
   * own choice. The clip is then grown towards a postable length before the
   * hard limits are applied; the limits themselves are never silently ignored.
   */
  function refine({
    start, end, words = [], pauses = [], duration = 0,
    minClip = 40, idealMin = 50, idealMax = 60, maxClip = 75,
    growFrom = 0, growTo = 0,
  }) {
    const total = Math.max(0, Number(duration) || 0);
    let a = Math.max(0, Number(start) || 0);
    let b = Math.max(a, Number(end) || 0);

    const pauseA = snapToSilence(a, pauses, 0.5, "before");
    a = pauseA !== null ? pauseA : snapStart(a, words);
    // A clip that opens on the tail of the previous sentence starts mid-thought.
    a = Math.max(a, trimLeadingTail(a, words));

    // The end has to close a thought, not just a word. Snapping to the nearest
    // pause looks right and is wrong: speakers breathe mid-sentence, so on real
    // footage the clip ended on "it printed" and dropped "...the same page again
    // out of pure spite", which was the punchline. So take the pause as a
    // starting point and then run to the end of the sentence.
    const pauseB = snapToSilence(b, pauses, 0.7, "after");
    b = pauseB !== null ? Math.max(b, pauseB) : snapEnd(b, words);

    // Length policy. A single punchline is a moment, not a short: the pieces
    // that get posted run about 50-60 seconds, up to a minute. Grow forward
    // first, because the setup is usually already before the line and the
    // reaction comes after it, then backward when the video runs out ahead.
    const floorLen = Math.max(1, Number(minClip) || 1);
    // The band has to stay inside the caller's ceiling: a 40s cap with a 50s
    // ideal is not a licence to cut 50s.
    const ceiling = Math.max(floorLen, Number(maxClip) || floorLen);
    const bandMin = Math.min(ceiling, Math.max(floorLen, Number(idealMin) || floorLen));
    const bandMax = Math.min(ceiling, Math.max(bandMin, Number(idealMax) || bandMin));
    // Aim at the top of the ideal band. Landing on the floor would ship a short
    // that is legal and still a fragment.
    const target = bandMax;
    // Another clip may already own the footage on either side. Growing into it
    // does not make a longer short - the plan then has two overlapping windows
    // and one of them has to be dropped, which loses a moment for the sake of
    // the length rule. So growth stops at the neighbour's edge.
    const roomFrom = Number.isFinite(Number(growFrom)) && Number(growFrom) > 0 ? Number(growFrom) : 0;
    const roomTo = Number.isFinite(Number(growTo)) && Number(growTo) > 0 ? Number(growTo) : Infinity;
    if (b - a < bandMin) {
      const front = total ? Math.min(total, roomTo) : roomTo;
      const room = Math.max(b, Math.min(front, a + bandMax));
      b = growEnd(b, words, a + target, room);
      // Growing can stop mid-sentence; the extra length is only worth having if
      // it reads as a whole thought, so close it inside the ceiling.
      b = finishSentence(b, words, total ? Math.min(total, a + maxClip, front) : Math.min(a + maxClip, front));
    }
    if (b - a < bandMin) {
      a = growStart(a, words, target - (b - a));
      a = Math.max(a, trimLeadingTail(a, words));
      // Never open into footage the neighbour on the left already covers.
      if (a < roomFrom) a = Math.min(Math.max(0, roomFrom), b - 1);
    }
    // With no word timing there is nothing to grow along, but the length policy
    // still applies: extend to the floor rather than shipping a fragment because
    // the transcript happened to be approximate.
    if (b - a < bandMin && !sortedWords(words).length) {
      const want = a + Math.min(bandMax, target);
      b = total ? Math.min(total, want) : want;
      if (b - a < bandMin) a = Math.max(0, b - bandMin);
    }

    // Word snapping can invert a very short clip; grow it, then clamp. The
    // growth must still respect what a neighbour owns: a clip forced to its
    // floor would overlap the next pick, and the plan drops one of two
    // overlapping clips - so the length rule would delete a real moment.
    if (b - a < floorLen) {
      const canGrowTo = Number.isFinite(roomTo) ? Math.min(b + (floorLen - (b - a)), roomTo) : b + (floorLen - (b - a));
      if (canGrowTo - a >= floorLen) b = canGrowTo;
      else if (Number.isFinite(roomTo) && roomTo > b) b = roomTo;
      else {
        const canGrowFrom = Math.max(roomFrom, b - floorLen);
        if (b - canGrowFrom >= floorLen) a = canGrowFrom;
        else if (roomFrom < a) a = roomFrom;
      }
    }
    if (total && b > total) { b = total; if (b - a < floorLen) a = Math.max(0, b - floorLen); }
    if (b - a > maxClip) b = a + maxClip;
    if (Number.isFinite(roomTo) && b > roomTo) b = Math.max(a + 1, roomTo);
    if (roomFrom > 0 && a < roomFrom) a = Math.min(roomFrom, Math.max(0, b - 1));
    a = Math.max(0, Math.min(a, Math.max(0, b - 0.5)));
    return { start: +a.toFixed(2), end: +b.toFixed(2) };
  }

  /**
   * Subtitles from real word timing.
   *
   * Groups words into readable cues, breaking on a real pause, on sentence
   * punctuation, and on length. Every cue time comes from a word boundary, so
   * text cannot drift away from the voice.
   */
  function cuesFromWords(words, from, to, opts = {}) {
    const maxChars = Math.max(12, Number(opts.maxChars) || 42);
    const maxDur = Math.max(1, Number(opts.maxDur) || 4.5);
    const gapBreak = Math.max(0.1, Number(opts.gapBreak) || 0.55);
    const list = sortedWords(words).filter((w) => w.end > from && w.start < to);

    const cues = [];
    let cur = null;
    for (const w of list) {
      const endsSentence = cur ? /[.!?]["')\]]?$/.test(cur.text) : false;
      const breakHere = !cur
        || endsSentence
        || w.start - cur.end > gapBreak
        || cur.text.length + w.word.length + 1 > maxChars
        || w.end - cur.start > maxDur;
      if (breakHere) {
        if (cur) cues.push(cur);
        cur = { start: w.start, end: w.end, text: w.word };
      } else {
        cur.text += cur.text ? ` ${w.word}` : w.word;
        cur.end = w.end;
      }
    }
    if (cur) cues.push(cur);

    // A cue of one short word looks broken on screen ("spite." alone on its own
    // card). Pull it back into the previous cue when it reads as the tail of the
    // same sentence: adjacent in time, and the join does not make the card
    // absurdly long. Sentence-final words are preferred, since a stray fragment
    // is exactly what looks like a mistake, while a deliberate one-word line
    // ("Yes!" after a silence) is left alone by the gap check.
    for (let i = cues.length - 1; i > 0; i -= 1) {
      const cue = cues[i];
      const prev = cues[i - 1];
      if (cue.text.split(" ").length > 1) continue;
      if (cue.start - prev.end > 0.45) continue;
      const joined = `${prev.text} ${cue.text}`;
      const finishesSentence = /[.!?]["')\]]?$/.test(cue.text);
      if (joined.length > maxChars + 14) continue;
      if (!finishesSentence && joined.length > maxChars) continue;
      prev.text = joined;
      prev.end = cue.end;
      cues.splice(i, 1);
    }

    return cues
      .map((c) => ({
        start: +(Math.max(from, c.start) - from).toFixed(2),
        end: +(Math.min(to, c.end) - from).toFixed(2),
        text: c.text.replace(/\s+([,.!?;:])/g, "$1").replace(/\s+/g, " ").trim(),
      }))
      .filter((c) => c.text && c.end > c.start);
  }

  /**
   * Fallback cues from coarse segment timing, split on punctuation and
   * apportioned by character count inside the segment's real span. This is
   * approximate by nature, so the caller reports it as such.
   */
  function cuesFromSegments(segments, from, to) {
    const cues = [];
    for (const seg of Array.isArray(segments) ? segments : []) {
      const a = Math.max(Number(seg?.start) || 0, from);
      const b = Math.min(Number(seg?.end) || 0, to);
      if (b - a < 0.25) continue;
      const sentences = String(seg.text || "").split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
      if (!sentences.length) continue;
      const total = sentences.reduce((n, s) => n + s.length, 0) || 1;
      let at = a;
      for (const sentence of sentences) {
        const span = ((b - a) * sentence.length) / total;
        cues.push({
          start: +(at - from).toFixed(2),
          end: +(Math.min(b, at + span) - from).toFixed(2),
          text: sentence,
        });
        at += span;
      }
    }
    return cues.filter((c) => c.text && c.end > c.start);
  }

  /**
   * Choose the best cue source and say which one was used, so the UI can tell
   * the truth about caption accuracy instead of implying word sync it does not
   * have.
   */
  function buildCues({ words = [], segments = [], from = 0, to = 0 }) {
    if (Array.isArray(words) && words.length) {
      const cues = cuesFromWords(words, from, to);
      if (cues.length) return { cues, source: "word" };
    }
    const cues = cuesFromSegments(segments, from, to);
    return { cues, source: cues.length ? "segment" : "none" };
  }

  /** Split a caption into display rows that fit a 1080-wide burn-in. */
  function wrapCue(text, maxChars = 26, maxRows = 3) {
    const words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    const rows = [];
    let row = "";
    for (const word of words) {
      if (row && `${row} ${word}`.length > maxChars) { rows.push(row); row = word; }
      else row = row ? `${row} ${word}` : word;
    }
    if (row) rows.push(row);
    return rows.slice(0, maxRows);
  }

  /**
   * Retime cues so a one-word cue stays readable and no cue overruns the next.
   */
  function settleCues(cues, opts = {}) {
    const minDur = Math.max(0.1, Number(opts.minDur) || 0.55);
    const minGap = Number.isFinite(Number(opts.minGap)) ? Number(opts.minGap) : 0.02;
    const out = [];
    for (let i = 0; i < cues.length; i += 1) {
      const cue = { ...cues[i] };
      const next = cues[i + 1];
      const limit = next ? Math.max(cue.start + 0.1, next.start - minGap) : Infinity;
      if (cue.end - cue.start < minDur) cue.end = Math.min(cue.start + minDur, limit);
      if (next && cue.end > limit) cue.end = limit;
      out.push(cue);
    }
    return out.filter((c) => c.end > c.start && String(c.text || "").trim());
  }

  /**
   * Which acoustic events fall inside the clip, in clip-relative seconds.
   * Used by the info file and the Developer Mode evidence panel.
   */
  function eventsWithin(events, start, end) {
    const a = Number(start) || 0;
    const b = Number(end) || 0;
    return (Array.isArray(events) ? events : [])
      .filter((e) => Number(e?.end) > a && Number(e?.start) < b)
      .map((e) => ({
        type: String(e.type || "event"),
        start: +(Math.max(Number(e.start), a) - a).toFixed(2),
        end: +(Math.min(Number(e.end), b) - a).toFixed(2),
        confidence: Number(e.confidence) || 0,
      }))
      .filter((e) => e.end > e.start);
  }

  const api = {
    snapStart, snapEnd, snapToSilence, refine, finishSentence, trimLeadingTail, growEnd, growStart,
    pausesFromContour, cuesFromWords, cuesFromSegments, buildCues,
    wrapCue, settleCues, eventsWithin,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CapriClipMath = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
