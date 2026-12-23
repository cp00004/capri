"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const APP_JS = path.resolve(__dirname, "../../public/app.js");
const SOURCE = fs.readFileSync(APP_JS, "utf8");

function liftFunction(name) {
  const found = new RegExp(`(async\\s+)?function\\s+${name}\\s*\\(([^)]*)\\)`).exec(SOURCE);
  assert.ok(found, `${name} should exist in public/app.js`);
  const start = SOURCE.indexOf("{", found.index + found[0].length - 1);
  let depth = 0;
  for (let i = start; i < SOURCE.length; i += 1) {
    if (SOURCE[i] === "{") depth += 1;
    else if (SOURCE[i] === "}") {
      depth -= 1;
      if (depth === 0) return SOURCE.slice(found.index, i + 1);
    }
  }
  throw new Error(`${name} braces did not balance`);
}

const encoder = new TextEncoder();
const frame = (event) => `data: ${JSON.stringify(event)}\n\n`;
const abortError = () => Object.assign(new Error("aborted"), { name: "AbortError" });
const flush = async () => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
};

function scriptedReader(chunks, { pending = false } = {}) {
  let index = 0;
  let wake;
  const stats = { reads: 0, cancels: 0, releases: 0 };
  return {
    stats,
    read() {
      stats.reads += 1;
      if (index < chunks.length) {
        return Promise.resolve({ value: encoder.encode(chunks[index++]), done: false });
      }
      if (pending) return new Promise((resolve) => { wake = resolve; });
      return Promise.resolve({ value: undefined, done: true });
    },
    cancel() {
      stats.cancels += 1;
      wake?.({ value: undefined, done: true });
      return Promise.resolve();
    },
    releaseLock() { stats.releases += 1; },
  };
}

function harness(options = {}) {
  let bubbleSerial = 0;
  let timerSerial = 0;
  const timers = new Map();
  const notices = [];
  const ended = [];
  const apiCalls = [];
  const order = [];
  const state = { history: [], streaming: false, phase: "idle", voiceOn: false };
  const typer = {
    text: "",
    held: false,
    reset(text = "") { this.text = text; },
    push(text) { this.text += text; },
    finish() {},
    release() {},
  };
  const speech = {
    busy: false,
    stopped: false,
    enqueue() {},
    stop() { this.busy = false; this.stopped = true; order.push("speech-stop"); },
  };
  const sandbox = {
    console,
    TextDecoder,
    AbortController,
    IS_DESKTOP_APP: Boolean(options.desktop),
    IS_PHONE: false,
    state,
    typer,
    speech,
    wakeWord: { enabled: false },
    rec: { active: false, starting: false, listenQueued: false },
    cmdRec: { active: false },
    activity: { lastOpen: "", lastOpenAt: 0 },
    localStorage: { getItem: () => null },
    document: {
      hidden: false,
      body: { classList: { contains: (name) => Boolean(options.cutOpen && name === "cut-open") } },
    },
    window: null,
    CapriCut: { open: () => order.push("cut-open") },
    handleNoNut: async () => false,
    quickOpenTurn: async () => false,
    haltMicrophone: () => order.push("mic-halt"),
    sayLocally: async () => {},
    chatAppend: () => {},
    chatBegin: () => ({ id: ++bubbleSerial }),
    chatPush: () => { options.onDelta?.(); },
    chatSet: () => {},
    chatEnd: (bubble) => ended.push(bubble),
    setPhase: (phase) => { state.phase = phase; },
    firstSpeechBoundary: () => 0,
    lastSentenceEnd: () => 0,
    openOnDevice: () => {},
    scheduleReminder: () => {},
    showAction: () => {},
    clearAction: () => {},
    burstGlitch: () => {},
    showNotice: (text) => notices.push(text),
    applyProfile: () => {},
    notifyUser: () => {},
    startListening: () => {},
    startWakeWord: () => {},
    setTimeout: (fn, ms) => {
      const id = ++timerSerial;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => timers.delete(id),
    api: async (url, init) => {
      apiCalls.push({ url, init });
      return options.api ? options.api(url, init, apiCalls.length) : {
        ok: true,
        status: 200,
        body: { getReader: () => scriptedReader([frame({ type: "done" })]) },
      };
    },
  };
  sandbox.window = sandbox;
  sandbox.capriNative = {
    addressed: () => {},
    log: () => {},
    eyeReply: () => {},
  };
  vm.createContext(sandbox);
  vm.runInContext(`
    let activeTurn = null;
    let activeAbort = null;
    let turnSerial = 0;
    ${liftFunction("cancelTurnReader")}
    ${liftFunction("releaseTurnReader")}
    ${liftFunction("stopActiveTurn")}
    ${liftFunction("respond")}
    this.respond = respond;
    this.stopActiveTurn = stopActiveTurn;
    this.getActiveTurn = () => activeTurn;
  `, sandbox, { filename: "chat-turn.js" });

  return {
    sandbox,
    state,
    typer,
    notices,
    ended,
    apiCalls,
    order,
    respond: sandbox.respond,
    stop: sandbox.stopActiveTurn,
    activeTurn: () => sandbox.getActiveTurn(),
    runWatchdog() {
      const entry = [...timers.entries()].find(([, timer]) => timer.ms === 100_000);
      assert.ok(entry, "the inactivity watchdog should be armed");
      timers.delete(entry[0]);
      entry[1].fn();
    },
  };
}

const response = (reader) => ({ ok: true, status: 200, body: { getReader: () => reader } });

test("done, empty, and error are terminal and release the reader", async () => {
  for (const type of ["done", "empty", "error"]) {
    const reader = scriptedReader([
      frame({ type }),
      frame({ type: "delta", text: "must not be read" }),
    ]);
    const h = harness({ api: async () => response(reader) });
    await h.respond(`test ${type}`);
    assert.equal(h.state.streaming, false, `${type} must clear the busy state`);
    assert.equal(h.activeTurn(), null, `${type} must release turn ownership`);
    assert.equal(reader.stats.reads, 1, `${type} must stop the reader loop`);
    assert.equal(reader.stats.releases, 1, `${type} must release the reader lock`);
    assert.equal(h.typer.text.includes("must not be read"), false);
    if (type === "error") assert.match(h.notices[0], /relay error/);
  }
});

test("stop during headers clears busy state synchronously and rolls back only its user entry", async () => {
  let rejectFetch;
  const h = harness({
    api: async (_url, init) => new Promise((_resolve, reject) => {
      rejectFetch = reject;
      init.signal.addEventListener("abort", () => reject(abortError()), { once: true });
    }),
  });
  const running = h.respond("first");
  await flush();
  assert.equal(h.state.streaming, true);
  h.stop();
  assert.equal(h.state.streaming, false);
  assert.equal(h.activeTurn(), null);
  rejectFetch?.(abortError());
  await running;
  assert.deepEqual(h.state.history, []);
  assert.equal(h.notices.length, 0, "a user stop is not a relay failure");
});

test("a new submission supersedes the old request without its finally clobbering the new turn", async () => {
  let rejectFirst;
  const firstReader = scriptedReader([], { pending: true });
  const secondReader = scriptedReader([frame({ type: "delta", text: "second answer" }), frame({ type: "done" })]);
  const h = harness({
    api: async (_url, init, call) => {
      if (call === 1) {
        return new Promise((_resolve, reject) => {
          rejectFirst = reject;
          init.signal.addEventListener("abort", () => reject(abortError()), { once: true });
        });
      }
      return response(secondReader);
    },
  });
  const oldTurn = h.respond("first");
  await flush();
  await h.respond("second");
  rejectFirst?.(abortError());
  await oldTurn;
  assert.equal(h.state.streaming, false);
  assert.equal(h.activeTurn(), null);
  assert.equal(h.typer.text, "second answer");
  assert.deepEqual(h.state.history.map((entry) => entry.content), ["second", "second answer"]);
  assert.equal(firstReader.stats.cancels, 0, "the first request never acquired a reader");
});

test("stop after the first token cancels and releases the active reader", async () => {
  let deltaSeen;
  const sawDelta = new Promise((resolve) => { deltaSeen = resolve; });
  const reader = scriptedReader([frame({ type: "delta", text: "partial" })], { pending: true });
  const h = harness({ api: async () => response(reader), onDelta: deltaSeen });
  const running = h.respond("stream");
  await sawDelta;
  h.stop();
  await running;
  assert.equal(reader.stats.cancels, 1);
  assert.equal(reader.stats.releases, 1);
  assert.equal(h.state.streaming, false);
  assert.equal(h.activeTurn(), null);
  assert.deepEqual(h.state.history, []);
});

test("the inactivity watchdog stays armed after a token and recovers a dead stream", async () => {
  let deltaSeen;
  const sawDelta = new Promise((resolve) => { deltaSeen = resolve; });
  const reader = scriptedReader([frame({ type: "delta", text: "partial" })], { pending: true });
  const h = harness({ api: async () => response(reader), onDelta: deltaSeen });
  const running = h.respond("stream");
  await sawDelta;
  h.runWatchdog();
  await running;
  assert.equal(reader.stats.cancels, 1);
  assert.equal(reader.stats.releases, 1);
  assert.equal(h.state.streaming, false);
  assert.match(h.typer.text, /line went quiet/);
  assert.match(h.notices[0], /went quiet mid-thought/);
});

test("an old streaming finally cannot clear a newer active turn", async () => {
  let deltaSeen;
  const sawDelta = new Promise((resolve) => { deltaSeen = resolve; });
  const oldReader = scriptedReader([frame({ type: "delta", text: "old" })], { pending: true });
  const newReader = scriptedReader([frame({ type: "delta", text: "new" }), frame({ type: "done" })]);
  const h = harness({
    api: async (_url, _init, call) => response(call === 1 ? oldReader : newReader),
    onDelta: deltaSeen,
  });
  const oldTurn = h.respond("old question");
  await sawDelta;
  const newTurn = h.respond("new question");
  await flush();
  assert.equal(h.state.streaming, true, "the new turn still owns the busy state");
  assert.equal(h.activeTurn()?.id, 2);
  await newTurn;
  await oldTurn;
  assert.equal(h.state.streaming, false);
  assert.equal(h.activeTurn(), null);
  assert.equal(h.typer.text, "new");
  assert.deepEqual(h.state.history.map((entry) => entry.content), ["new question", "new"]);
});

test("Capri Cut stops chat, speech, and the mic before opening", async () => {
  const h = harness({ desktop: true });
  await h.respond("capri cut");
  assert.deepEqual(h.order, ["speech-stop", "mic-halt", "cut-open"]);
  assert.equal(h.state.streaming, false);
  assert.equal(h.activeTurn(), null);
});

test("editor keyboard and recorder guards ship in the real source", () => {
  assert.match(liftFunction("startListening"), /cut-open/);
  assert.match(liftFunction("startWakeWord"), /cut-open/);
  assert.match(liftFunction("startMicWake"), /cut-open/);
  assert.match(liftFunction("startNativeWake"), /cut-open/);
  assert.match(liftFunction("listenForCommand"), /cut-open/);
  assert.match(liftFunction("haltMicrophone"), /rec\.cancelStart = true/);
  assert.match(liftFunction("haltMicrophone"), /stopCommandRec\(\)/);
  assert.match(liftFunction("haltMicrophone"), /stopMicWake\(\)/);
  assert.match(liftFunction("haltMicrophone"), /CapriVoice\?\.stop/);
  assert.match(liftFunction("teardownRecorder"), /rec\.recorder = null/);
  assert.match(liftFunction("teardownRecorder"), /rec\.finishing = false/);
  assert.match(SOURCE, /document\.addEventListener\("keydown", \(e\) => \{\s*if \(document\.body\.classList\.contains\("cut-open"\)\) return;/);
  assert.match(SOURCE, /document\.addEventListener\("keyup", \(e\) => \{\s*if \(document\.body\.classList\.contains\("cut-open"\)\) return;/);
});
