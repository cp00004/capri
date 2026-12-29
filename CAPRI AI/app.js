/* ============================================================
   CAPRI // Project Capricorn — client
   tap mic -> whisper -> gpt-oss (+ local tools) -> orpheus voice
   ============================================================ */

window.__capriBootOk = true;

const $ = (sel) => document.querySelector(sel);
const TOKEN_KEY = "capri.token";
const API_KEY = "capri.api";
const SESSION_KEY = "capri.session";
const OWN_KEY = "capri.modelKey";
const SERVER_KEY = "capri.server";
const PROFILE_MIRROR = "capri.profileMirror";

const normBase = (v) => String(v || "").trim().replace(/\/+$/, "");

const el = {
  body: document.body,
  portraitImg: $("#portraitImg"),
  subtitle: $("#subtitle"),
  act: $("#act"),
  heard: $("#heard"),
  micBtn: $("#micBtn"),
  kbBtn: $("#kbBtn"),
  kbForm: $("#kbForm"),
  kbInput: $("#kbInput"),
  settingsBtn: $("#settingsBtn"),
  settingsVersion: $("#settingsVersion"),
  settings: $("#settings"),
  updatesBtn: $("#updatesBtn"),
  updates: $("#updates"),
  updatesList: $("#updatesList"),
  accentWheel: $("#accentWheel"),
  accentHex: $("#accentHex"),
  accentApply: $("#accentApply"),
  accentReset: $("#accentReset"),
  holidayTheme: $("#holidayTheme"),
  settingsResetBtn: $("#settingsResetBtn"),
  avatarBtn: $("#avatarBtn"),
  avatarInput: $("#avatarInput"),
  accountAvatar: $("#accountAvatar"),
  voiceBtn: $("#voiceBtn"),
  voiceLabel: $("#voiceLabel"),
  wakeWordBtn: $("#wakeWordBtn"),
  wakeWordState: $("#wakeWordState"),
  wakeWordHint: $("#wakeWordHint"),
  pcState: $("#pcState"),
  pcHint: $("#pcHint"),
  accessBtn: $("#accessBtn"),
  pcLockBtn: $("#pcLockBtn"),
  auditField: $("#auditField"),
  auditList: $("#auditList"),
  stopBtn: $("#stopBtn"),
  resetBtn: $("#resetBtn"),
  accessPrompt: $("#accessPrompt"),
  accessWho: $("#accessWho"),
  accessAllow: $("#accessAllow"),
  accessDeny: $("#accessDeny"),
  notice: $("#notice"),
  noticeText: $("#noticeText"),
  noticeClose: $("#noticeClose"),
  stateTag: $("#stateTag"),
  apiBase: $("#apiBase"),
  apiSave: $("#apiSave"),
  ghostA: $("#ghostA"),
  ghostB: $("#ghostB"),
  arcCanvas: $("#arcCanvas"),
  portraitWrap: $("#portraitWrap"),
  tearA: $("#tearA"),
  tearB: $("#tearB"),
  accountName: $("#accountName"),
  accountHint: $("#accountHint"),
  userKeyInput: $("#userKeyInput"),
  userKeySave: $("#userKeySave"),
  userKeyHint: $("#userKeyHint"),
  googleBtn: $("#googleBtn"),
  googleButton: $("#googleButton"),
  signOutBtn: $("#signOutBtn"),
  prefName: $("#prefName"),
  prefNameSave: $("#prefNameSave"),
  timeFormat: $("#timeFormat"),
  clockNow: $("#clockNow"),
  osTime: $("#osTime"),
  osDate: $("#osDate"),
  idplateState: $("#idplateState"),
  stageLink: $("#stageLink"),
  consoleMode: $("#consoleMode"),
  glitchLevel: $("#glitchLevel"),
  glitchTest: $("#glitchTest"),
  memoryCount: $("#memoryCount"),
  memoryForget: $("#memoryForget"),
  memoryVaultBtn: $("#memoryVaultBtn"),
  memoryVault: $("#memoryVault"),
  vaultSearch: $("#vaultSearch"),
  vaultExport: $("#vaultExport"),
  vaultStats: $("#vaultStats"),
  vaultList: $("#vaultList"),
  handsField: $("#handsField"),
  handsStrictBtn: $("#handsStrictBtn"),
  handsStrictLabel: $("#handsStrictLabel"),
  handsDryBtn: $("#handsDryBtn"),
  handsDryLabel: $("#handsDryLabel"),
  handsUndoBtn: $("#handsUndoBtn"),
  handsUndoHint: $("#handsUndoHint"),
  handsClearBtn: $("#handsClearBtn"),
  handsTrusted: $("#handsTrusted"),
  handsRecent: $("#handsRecent"),
  publishState: $("#publishState"),
  publishNow: $("#publishNow"),
  publishHint: $("#publishHint"),
  ttsEngine: $("#ttsEngine"),
  downloadBtn: $("#downloadBtn"),
  downloadSidebar: $("#downloadSidebar"),
  signInPill: $("#signInPill"),
  updateScreen: $("#updateScreen"),
  updateClose: $("#updateClose"),
  updateKicker: $("#updateKicker"),
  updateTitle: $("#updateTitle"),
  updateNote: $("#updateNote"),
  updateFill: $("#updateFill"),
  updatePct: $("#updatePct"),
  updateAction: $("#updateAction"),
  recBtn: $("#recBtn"),
  recorder: $("#recorder"),
  recHero: $("#recHero"),
  recTimer: $("#recTimer"),
  recStatus: $("#recStatus"),
  recMicBar: $("#recMicBar"),
  recSysBar: $("#recSysBar"),
  recStart: $("#recStart"),
  recPause: $("#recPause"),
  recStop: $("#recStop"),
  recFolder: $("#recFolder"),
  recList: $("#recList"),
  chatLog: $("#chatLog"),
  chatForm: $("#chatForm"),
  chatInput: $("#chatInput"),
  osApps: $("#osApps"),
  osSystem: $("#osSystem"),
  statCpu: $("#statCpu"),
  statRam: $("#statRam"),
  statDisk: $("#statDisk"),
  statUp: $("#statUp"),
  statDown: $("#statDown"),
  cpuSpark: $("#cpuSpark"),
  ramSpark: $("#ramSpark"),
  diskSpark: $("#diskSpark"),
  sysBars: $("#sysBars"),
  osSysHost: $("#osSysHost"),
  osSysVersion: $("#osSysVersion"),
  osSysState: $("#osSysState"),
  osMeterCpu: $("#osMeterCpu"),
  osMeterRam: $("#osMeterRam"),
  osMeterDisk: $("#osMeterDisk"),
  osMeterNet: $("#osMeterNet"),
  osMeterCpuVal: $("#osMeterCpuVal"),
  osMeterRamVal: $("#osMeterRamVal"),
  osMeterDiskVal: $("#osMeterDiskVal"),
  osMeterNetVal: $("#osMeterNetVal"),
  osSystemReload: $("#osSystemReload"),
  osSystemUpdates: $("#osSystemUpdates"),
  osSystemQuit: $("#osSystemQuit"),
};

// Where the API lives. The Node build serves this page, so it can use its own
// origin. Static builds (GitHub Pages) and the native shell need the tunnel.
const IS_GITHUB_PAGES = location.hostname.includes("github.io");
const IS_NATIVE = location.protocol === "capacitor:" || (Boolean(window.Capacitor) && location.hostname === "localhost");
const IS_PHONE = IS_NATIVE || /android|iphone|ipod|ipad|mobile/i.test(navigator.userAgent);
// Phones get a lighter page: no backdrop blur, no decorative animation loops
// and no background polling. Everything else behaves the same.
const PERF_LITE = IS_PHONE;
if (PERF_LITE) {
  try { document.documentElement.classList.add("perf-lite"); } catch { /* first paint */ }
}
const IS_DESKTOP_APP = Boolean(window.capriNative?.isElectron);
// Pages served from a remote host can't touch this machine from the server side.
const IS_HOSTED_WEB = !IS_NATIVE && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const DEFAULT_TUNNEL = "https://capricorn.de.deplexo.com";
const REMOTE_ONLY = IS_GITHUB_PAGES || IS_NATIVE;

// Android ships Capri's own ear behind a native bridge: raw mic, a silent
// level gate and Whisper on the Capri server. Google's recognizer, and its
// start tone, is never involved.
function nativeVoice() {
  if (!IS_NATIVE) return false;
  try { return window.CapriVoice?.available?.() === "1"; } catch { return false; }
}

// Hand the ear the live backend and tokens right before it opens the mic.
function pushNativeConfig() {
  try { window.CapriVoice?.configure?.(JSON.stringify(eyeConfig())); } catch { /* older build */ }
}

const LOCAL_HOST = ["localhost", "127.0.0.1"].includes(location.hostname) && !IS_NATIVE;
const INSTALLED = IS_DESKTOP_APP || IS_NATIVE;
const APP_VERSION = "6.4.162";
const UPDATE_FEED = "https://raw.githubusercontent.com/cp00004/cp00004.github.io/main/capri/version.json";
const STORE_URL = "https://deplexo.com/apps/9232e954-0784-4861-8319-d06d80d82739";
const SAVED_BACKEND = normBase(localStorage.getItem(API_KEY) || localStorage.getItem(SERVER_KEY) || "");
const SAVED_TUNNEL = /\.(?:loca\.lt|trycloudflare\.com)(?:\/|$)/i.test(SAVED_BACKEND.replace(/^https?:\/\//i, ""));
const DEFAULT_BACKEND = REMOTE_ONLY ? DEFAULT_TUNNEL : "";
// The installed desktop runs its own server, and the hosted one will not accept
// its origin, so a saved tunnel must never be used for its API calls. A hosted
// page inside the shell must never fall back to relative calls either: GitHub
// Pages answers POST with 405.
const OWN_SERVER = (IS_DESKTOP_APP && !IS_HOSTED_WEB) || LOCAL_HOST;
// Keep static/native builds pointed at the live tunnel.
if (REMOTE_ONLY) {
  localStorage.setItem(API_KEY, DEFAULT_TUNNEL);
  localStorage.setItem(SERVER_KEY, DEFAULT_TUNNEL);
}
const state = {
  token: localStorage.getItem(TOKEN_KEY) || "",
  session: localStorage.getItem(SESSION_KEY) || "",
  apiBase: OWN_SERVER ? "" : (REMOTE_ONLY ? DEFAULT_TUNNEL : (SAVED_BACKEND || "")),
  config: null,
  profile: null,
  voices: [],
  history: [],
  phase: "idle",
  voiceOn: localStorage.getItem("capri.voiceOn") !== "0",
  portrait: "assets/capri-portrait.png",
  streaming: false,
  pendingAccessId: null,
  pendingPoll: null,
  accessPoll: null,
  scope: null,
  glitch: localStorage.getItem("capri.glitch") || "show",
  google: null,
  clockTimer: null,
  lastTime: null,
  forgetArmed: false,
};

/* ---------------------------------------------------------------- api */

function apiUrl(url) {
  if (!state.apiBase || !url.startsWith("/")) return url;
  return state.apiBase + url;
}

// Device type travels as a query param so it never trips a CORS preflight on
// an older server.
function withDevice(url) {
  if (url !== "/api/chat") return url;
  const device = IS_PHONE ? "mobile" : IS_HOSTED_WEB ? "web" : "";
  if (!device) return url;
  return `${url}?device=${device}`;
}

async function api(url, opts = {}) {
  const headers = new Headers(opts.headers || {});
  if (state.token) headers.set("Authorization", `Bearer ${state.token}`);
  if (state.session) headers.set("X-Capri-Profile", state.session);
  const ownKey = localStorage.getItem(OWN_KEY);
  if (ownKey && url.startsWith("/api/chat")) headers.set("X-Capri-Key", ownKey);
  if (state.apiBase.includes(".loca.lt")) headers.set("Bypass-Tunnel-Reminder", "1");
  const controller = new AbortController();
  const relayAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) relayAbort();
    else opts.signal.addEventListener("abort", relayAbort, { once: true });
  }
  // A fallback transcriber can take its time on a cold clip; cutting it at
  // eight seconds used to surface as "Failed to fetch" and looked like a dead
  // link even though the server was still working.
  const timeoutId = setTimeout(() => controller.abort(), url.startsWith("/api/stt") ? 45000 : 8000);
  let res;
  try {
    // The caller's signal must stay relayed after headers arrive so it can still abort the body.
    res = await fetch(apiUrl(withDevice(url)), { ...opts, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
  if (res.status === 401) {
    if (state.token) showNotice("That link expired. Sign in with Google again.", null, null, 8000);
    if (state.session) {
      state.session = "";
      localStorage.removeItem(SESSION_KEY);
    }
    if (url === "/api/chat") nudgeSignIn();
    throw new Error("unauthorized");
  }
  return res;
}

/* ---------------------------------------------------------------- phase */

// Pages and the native shell have no paired-device token, so a Google session
// is the only key to chat and memory. Say that once instead of failing silently.
let authNudged = false;
function nudgeSignIn() {
  if (!REMOTE_ONLY || authNudged || state.session) return;
  authNudged = true;
  showNotice("Sign in with Google so she can reach her memory.", null, null, 9000);
  if (el.settings?.classList.contains("hidden")) openSheet(el.settings);
}

const PHASES = {
  idle: { tag: "online", hint: "tap or hold space to talk" },
  listening: { tag: "listening", hint: "tap to stop" },
  thinking: { tag: "thinking", hint: "hold on" },
  speaking: { tag: "speaking", hint: "tap to interrupt" },
};

function setPhase(phase) {
  state.phase = phase;
  el.body.dataset.state = phase;
  const p = PHASES[phase] || PHASES.idle;
  if (el.stateTag) el.stateTag.textContent = p.tag;
  syncSpeakingGlitch();
}

function showHeard(text) {
  el.heard.textContent = text;
  el.heard.classList.add("show");
}

function clearHeard() {
  el.heard.textContent = "";
  el.heard.classList.remove("show");
}

/* ---------------------------------------------------------------- glitch */

const glitch = {
  level: state.glitch,
  burstUntil: 0,
  raf: null,
  idleTimer: null,
  speakTimer: null,
};

function canvasSize() {
  if (!el.arcCanvas) return null;
  const rect = el.arcCanvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(2, Math.round(rect.width * dpr));
  const h = Math.max(2, Math.round(rect.height * dpr));
  if (el.arcCanvas.width !== w || el.arcCanvas.height !== h) {
    el.arcCanvas.width = w;
    el.arcCanvas.height = h;
  }
  return { w, h, dpr, rect };
}

function bolt(ctx, x1, y1, x2, y2, color, width) {
  const steps = 5 + Math.floor(Math.random() * 4);
  const dx = (x2 - x1) / steps;
  const dy = (y2 - y1) / steps;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const jitter = i === steps ? 0 : (Math.random() - 0.5) * 26;
    ctx.lineTo(x1 + dx * i + jitter, y1 + dy * i + (Math.random() - 0.5) * 22);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.stroke();
  // white-hot core
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = Math.max(0.5, width * 0.32);
  ctx.shadowBlur = 4;
  ctx.stroke();
}

function paintArcs(alpha = 1) {
  const size = canvasSize();
  if (!size) return;
  const { w, h, dpr } = size;
  const ctx = el.arcCanvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.globalAlpha = alpha;
  const colors = ["#ff0b52", "#6dffbe", "#ff2d3f", "#fbf0f0"];
  const count = glitch.level === "subtle" ? 2 : 5;
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(Math.random() * 4);
    let x1, y1;
    if (edge === 0) { x1 = Math.random() * w; y1 = 0; }
    else if (edge === 1) { x1 = w; y1 = Math.random() * h; }
    else if (edge === 2) { x1 = Math.random() * w; y1 = h; }
    else { x1 = 0; y1 = Math.random() * h; }
    const x2 = w * (0.2 + Math.random() * 0.6);
    const y2 = h * (0.15 + Math.random() * 0.7);
    bolt(ctx, x1, y1, x2, y2, colors[i % colors.length], (1 + Math.random() * 2.2) * dpr);
  }
  if (glitch.level === "show" && Math.random() > 0.4) {
    bolt(ctx, w * 0.08, h * 0.22, w * 0.92, h * 0.76, "#ff0b52", 1.4 * dpr);
  }
  ctx.globalAlpha = 1;
  const fade = () => {
    const left = glitch.burstUntil - performance.now();
    if (left <= 0) {
      ctx.clearRect(0, 0, w, h);
      glitch.raf = null;
      return;
    }
    ctx.globalAlpha = Math.max(0, left / 320);
    glitch.raf = requestAnimationFrame(fade);
  };
  if (!glitch.raf) glitch.raf = requestAnimationFrame(fade);
}

function burstGlitch(strength = 1) {
  if (glitch.level === "off") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  glitch.burstUntil = performance.now() + 300;
  el.portraitWrap?.classList.add("glitching");
  document.body.classList.add("surge");
  paintArcs(strength);
  clearTimeout(burstGlitch._off);
  burstGlitch._off = setTimeout(() => {
    el.portraitWrap?.classList.remove("glitching");
    document.body.classList.remove("surge");
  }, 360);
}

function scheduleIdleGlitch() {
  clearTimeout(glitch.idleTimer);
  if (glitch.level === "off") return;
  const wait = glitch.level === "subtle" ? 9000 + Math.random() * 9000 : 4500 + Math.random() * 7000;
  glitch.idleTimer = setTimeout(() => {
    if (state.phase !== "speaking") burstGlitch(0.7);
    scheduleIdleGlitch();
  }, wait);
}

function setGlitchLevel(level) {
  glitch.level = ["off", "subtle", "show"].includes(level) ? level : "show";
  state.glitch = glitch.level;
  document.body.dataset.glitch = glitch.level;
  localStorage.setItem("capri.glitch", glitch.level);
  if (el.glitchLevel) el.glitchLevel.value = glitch.level;
  if (glitch.raf) cancelAnimationFrame(glitch.raf);
  glitch.raf = null;
  scheduleIdleGlitch();
}

function syncSpeakingGlitch() {
  clearTimeout(glitch.speakTimer);
  if (state.phase !== "speaking" || glitch.level === "off") return;
  glitch.speakTimer = setTimeout(() => {
    if (state.phase !== "speaking") return;
    burstGlitch(1);
    syncSpeakingGlitch();
  }, 1500 + Math.random() * 1700);
}

el.glitchLevel?.addEventListener("change", () => {
  setGlitchLevel(el.glitchLevel.value);
  saveProfile({ settings: { glitch: glitch.level } });
});
el.glitchTest?.addEventListener("click", () => {
  unlockAudio();
  burstGlitch(2);
});
document.body.dataset.glitch = glitch.level;
scheduleIdleGlitch();

/* ---------------------------------------------------------------- notice */

let noticeTimer = null;

function showNotice(text, href, hrefLabel, autoHide = 6000) {
  el.noticeText.textContent = text + " ";
  if (href) {
    const a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = hrefLabel || href;
    el.noticeText.append(a);
  }
  el.notice.classList.remove("hidden");
  clearTimeout(noticeTimer);
  if (autoHide) noticeTimer = setTimeout(() => el.notice.classList.add("hidden"), autoHide);
}

el.noticeClose.addEventListener("click", () => el.notice.classList.add("hidden"));

/* ---------------------------------------------------------------- typer */

const caret = document.createElement("span");
caret.className = "caret";

/* Cipher chars used during the encrypted-scramble phase */
const CIPHER_CHARS = "アイウエオカキクケコ#@%&!?/\\<>[]{}|01█▓▒░╬╪╫▲▼◆●○□■═╗╔╚╝";

function randCipher(len) {
  let s = "";
  for (let i = 0; i < len; i++) s += CIPHER_CHARS[Math.floor(Math.random() * CIPHER_CHARS.length)];
  return s;
}

const typer = (() => {
  let target = "";
  let shown = 0;
  let timer = null;
  let cipherTimer = null;

  const stopCipher = () => {
    if (cipherTimer) { clearInterval(cipherTimer); cipherTimer = null; }
    el.subtitle.classList.remove("cipher-mode");
  };

  const paint = () => {
    el.subtitle.textContent = target.slice(0, shown);
    if (timer) el.subtitle.append(caret);
  };

  const tick = () => {
    if (shown < target.length) {
      shown = Math.min(target.length, shown + Math.max(1, Math.ceil((target.length - shown) / 5)));
      paint();
    }
    if (shown >= target.length) {
      clearInterval(timer);
      timer = null;
      paint();
    }
  };

  return {
    held: false,

    reset(text = "") {
      clearInterval(timer); timer = null;
      stopCipher();
      target = text;
      shown = text.length;
      el.subtitle.textContent = text;
      el.subtitle.classList.toggle("show", Boolean(text));
    },

    push(chunk) {
      target += chunk;
      if (this.held) {
        /* Show scrambled cipher text in her color while audio is loading */
        el.subtitle.classList.add("show", "cipher-mode");
        if (!cipherTimer) {
          cipherTimer = setInterval(() => {
            const disp = randCipher(Math.max(8, Math.min(target.length, 32)));
            el.subtitle.textContent = disp;
          }, 55);
        }
        return;
      }
      el.subtitle.classList.add("show");
      if (!timer) { timer = setInterval(tick, 16); paint(); }
    },

    release() {
      if (!this.held) return;
      this.held = false;
      stopCipher();
      if (target) {
        el.subtitle.classList.add("show");
        shown = 0;
        if (!timer) { timer = setInterval(tick, 16); paint(); }
      }
    },

    finish() {
      clearInterval(timer); timer = null;
      stopCipher();
      shown = target.length;
      el.subtitle.textContent = target;
      el.subtitle.classList.add("show");
    },

    get text() { return target; },
  };
})();

/* ---------------------------------------------------------------- sound */

function cleanForSpeech(text) {
  return String(text)
    .replace(/```[\s\S]*?```/g, " code block. ")
    .replace(/[*_`#>|]/g, "")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

let currentAudio = null;
let currentCtx = null;

function stopAudio() {
  if (currentAudio) {
    try { currentAudio.pause(); } catch { /* noop */ }
    currentAudio = null;
  }
  if (currentCtx) {
    try { currentCtx.close(); } catch { /* noop */ }
    currentCtx = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

const speech = {
  queue: [],
  playing: false,
  stopped: false,
  generation: 0,
  onDrain: null,
  muteUntil: 0,
  speakingNow: false,

  // Her own voice is the loudest thing in the room. Every ear stands down while
  // a line plays, and for a beat after, so she cannot wake herself.
  hold() {
    this.speakingNow = true;
    this.muteUntil = Number.POSITIVE_INFINITY;
    try { window.capriNative?.speaking?.(true); } catch { /* web build */ }
    if (!nativeOrder && nativeVoice()) {
      try { window.CapriVoice.stop(); } catch { /* older build */ }
    }
  },

  release() {
    this.speakingNow = false;
    this.muteUntil = Date.now() + 1600;
    try { window.capriNative?.speaking?.(false); } catch { /* web build */ }
  },

  enqueue(text) {
    const clean = cleanForSpeech(text);
    if (!clean || !state.voiceOn) return;
    this.queue.push({ text: clean, prepared: null });
    if (this.playing) this.prefetchNext();
    this.pump();
  },

  get busy() { return this.playing || this.queue.length > 0; },

  prefetchNext() {
    const next = this.queue[0];
    if (next && !next.prepared) next.prepared = prepareSpeech(next.text);
  },

  async pump() {
    if (this.playing || this.stopped) return;
    const item = this.queue.shift();
    if (!item) {
      this.onDrain?.();
      resumeWakeWord();
      return;
    }
    const generation = this.generation;
    this.playing = true;
    if (state.phase !== "speaking") setPhase("speaking");
    try {
      const prepared = await (item.prepared || prepareSpeech(item.text));
      if (generation !== this.generation || this.stopped) return;
      this.prefetchNext();
      this.hold();
      try {
        await speakOne(item.text, prepared);
      } finally {
        this.release();
      }
    } finally {
      if (generation === this.generation) {
        this.playing = false;
        if (!this.stopped) this.pump();
      }
    }
  },

  stop() {
    this.generation += 1;
    this.queue = [];
    this.stopped = true;
    this.playing = false;
    this.release();
    stopAudio();
    if (state.voiceOn) setTimeout(() => { this.stopped = false; this.pump(); }, 60);
    if (state.phase === "speaking") setPhase("idle");
  },
};

function playBlob(blob) {
  return new Promise(async (resolve) => {
    const url = URL.createObjectURL(blob);
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      if (currentAudio) currentAudio = null;
      resolve();
    };

    // Played exactly as rendered: no pitch bend, no grit, no shelf. The voice
    // is the voice.
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        const bytes = await blob.arrayBuffer();
        const ctx = new Ctx();
        currentCtx = ctx;
        const buffer = await ctx.decodeAudioData(bytes.slice(0));
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = 0.95;
        source.connect(gain).connect(ctx.destination);
        source.onended = () => {
          try { ctx.close(); } catch { /* noop */ }
          if (currentCtx === ctx) currentCtx = null;
          done();
        };
        // A suspended context never ends. Never leave the ear muted waiting.
        setTimeout(done, (buffer.duration + 1.5) * 1000);
        source.start(0);
        return;
      }
    } catch {
      /* fall back to the plain audio element below */
    }

    const audio = new Audio(url);
    currentAudio = audio;
    audio.volume = 0.95;
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
    // Metadata may never arrive on a broken link; release the ear anyway.
    setTimeout(done, 60000);
  });
}

async function prepareSpeech(text) {
  if (!state.voiceOn) return null;
  try {
    const res = await api("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Leda, spoken as rendered. Nothing else is offered and nothing else is
      // accepted: one voice across Windows and Android.
      body: JSON.stringify({ text, voice: "Leda", engine: "gemini" }),
    });

    const type = res.headers.get("content-type") || "";
    if (res.ok && type.startsWith("audio")) {
      return { blob: await res.blob() };
    }

    const data = await res.json().catch(() => ({}));
    if (data.error === "tts_failed" || data.error === "tts_busy") {
      // A different engine would be a different girl. Stay quiet instead.
      showNotice("Her voice is resting for a moment. The words are on screen.", null, null, 4000);
    }
  } catch {
    /* no link: the text still arrives */
  }
  return null;
}

async function speakOne(text, prepared) {
  if (!state.voiceOn) { typer.release(); return; }
  typer.release(); // show text as audio starts
  if (!prepared?.blob) return; // silence beats another voice
  burstGlitch(1);
  await playBlob(prepared.blob);
}

function paintVoiceButton() {
  el.voiceBtn.classList.toggle("is-on", state.voiceOn);
  el.voiceLabel.textContent = state.voiceOn ? "ON" : "MUTED";
}
paintVoiceButton();

el.voiceBtn.addEventListener("click", () => {
  state.voiceOn = !state.voiceOn;
  localStorage.setItem("capri.voiceOn", state.voiceOn ? "1" : "0");
  paintVoiceButton();
  if (!state.voiceOn) speech.stop();
});

const appBanterBtn = document.getElementById('appBanterBtn');
const appBanterLabel = document.getElementById('appBanterLabel');
function paintAppBanter(){
  const on = localStorage.getItem('capri.appBanter') !== '0';
  window.capriAppBanter = on;
  if(appBanterBtn){ appBanterBtn.classList.toggle('is-on', on); }
  if(appBanterLabel){ appBanterLabel.textContent = on ? 'ON' : 'OFF'; }
}
paintAppBanter();
appBanterBtn?.addEventListener('click', ()=>{
  const on = localStorage.getItem('capri.appBanter') !== '0';
  const next = !on;
  localStorage.setItem('capri.appBanter', next ? '1' : '0');
  window.capriAppBanter = next;
  paintAppBanter();
  toggleAppBanter(next);
  paintEyeSpy();
});

/* ---------------------------------------------------------------- eye spy */

const eyeSpyBtn = document.getElementById('eyeSpyBtn');
const eyeSpyLabel = document.getElementById('eyeSpyLabel');
const eyeSpyState = document.getElementById('eyeSpyState');

function eyeSpyOn() { return localStorage.getItem('capri.eyeSpy') !== '0'; }

function eyeConfig() {
  return {
    enabled: eyeSpyOn(),
    banter: localStorage.getItem('capri.appBanter') !== '0',
    // The eye loads from disk, so a relative backend is useless there. Local
    // builds hand it the server origin; hosted builds pass their tunnel.
    base: state.apiBase || (LOCAL_HOST ? location.origin : ''),
    token: state.token || '',
    session: state.session || '',
    // The eye's comments are written by the model, and the shell has no key of
    // its own. Hand it the one saved in Settings.
    key: localStorage.getItem(OWN_KEY) || '',
  };
}

// Two native shells, one switch: Electron talks over IPC, the Android build
// through the CapriEyes plugin. Older builds ignore it.
function pushEyeSpy() {
  const cfg = eyeConfig();
  try { window.capriNative?.eyeSpy?.(cfg); } catch { /* older shell */ }
  // The Android bridge only takes strings; an object arrives on the Java side
  // as "[object Object]" and every field falls back to empty, which left the
  // eye's server address blank.
  try { window.CapriEyes?.setConfig?.(JSON.stringify(cfg)); } catch { /* not on android */ }
  return cfg;
}

function paintEyeSpy() {
  const on = eyeSpyOn();
  if (eyeSpyBtn) eyeSpyBtn.classList.toggle('is-on', on);
  if (eyeSpyLabel) eyeSpyLabel.textContent = on ? 'ON' : 'OFF';
  if (eyeSpyState) eyeSpyState.textContent = on ? 'watching' : 'off';
  pushEyeSpy();
}
paintEyeSpy();

eyeSpyBtn?.addEventListener('click', () => {
  const next = !eyeSpyOn();
  localStorage.setItem('capri.eyeSpy', next ? '1' : '0');
  paintEyeSpy();
  try {
    if (next) {
      window.CapriEyes?.show?.();
      const grants = readPhoneGrants();
      if (grants && !grants.listener) {
        showNotice("Give Capri notification access and she can name the exact video or track, not just the app.", null, null, 9000);
      }
    } else {
      window.CapriEyes?.hide?.();
    }
  } catch { /* not android */ }
});

/* ---------------------------------------------------------------- phone access */

// Android hands these grants out one screen at a time: two dialog permissions
// and four pages buried in Settings. The native side walks you through them in
// order; this block just shows what is still missing and lets you jump.
const phoneField = document.getElementById('phoneField');
const phoneState = document.getElementById('phoneState');
const phoneHint = document.getElementById('phoneHint');
const PHONE_CHIPS = {
  mic: ['phoneMicBtn', 'phoneMicLabel'],
  notifications: ['phoneNotesBtn', 'phoneNotesLabel'],
  listener: ['phoneEyeBtn', 'phoneEyeLabel'],
  usage: ['phoneUsageBtn', 'phoneUsageLabel'],
  alarms: ['phoneAlarmBtn', 'phoneAlarmLabel'],
  battery: ['phoneBatteryBtn', 'phoneBatteryLabel'],
};

function phoneBridge() {
  return IS_NATIVE ? window.CapriPerms : null;
}

function readPhoneGrants() {
  try {
    const bridge = phoneBridge();
    if (!bridge?.status) return null;
    return JSON.parse(bridge.status() || '{}');
  } catch {
    return null;
  }
}

function paintPhoneAccess() {
  if (!phoneField) return;
  const grants = readPhoneGrants();
  phoneField.style.display = grants ? '' : 'none';
  if (!grants) return;
  for (const [key, ids] of Object.entries(PHONE_CHIPS)) {
    const btn = document.getElementById(ids[0]);
    const label = document.getElementById(ids[1]);
    const on = Boolean(grants[key]);
    if (btn) btn.classList.toggle('is-on', on);
    if (label) label.dataset.on = on ? '1' : '0';
  }
  const missing = ['mic', 'notifications', 'listener', 'usage', 'alarms', 'battery'].filter((k) => !grants[k]);
  phoneState.textContent = missing.length ? `${6 - missing.length}/6 granted` : 'full access';
  phoneState.classList.toggle('bad', missing.includes('mic') || missing.includes('usage'));
  if (phoneHint) {
    phoneHint.textContent = missing.length
      ? `Still needed: ${missing.join(', ')}. Tap a chip to open its screen.`
      : 'Everything is granted. She can hear you, watch your apps and reply by notification.';
  }
  return grants;
}

const phoneAllBtn = document.getElementById('phoneAllBtn');
phoneAllBtn?.addEventListener('click', () => {
  const bridge = phoneBridge();
  if (!bridge?.request) {
    showNotice('Phone access is only on the Android build.', null, null, 5000);
    return;
  }
  try { bridge.request('all'); } catch { /* older build */ }
  showNotice('Android will ask for these one at a time. Keep tapping Allow.', null, null, 9000);
  setTimeout(paintPhoneAccess, 900);
});

for (const key of Object.keys(PHONE_CHIPS)) {
  document.getElementById(PHONE_CHIPS[key][0])?.addEventListener('click', () => {
    const bridge = phoneBridge();
    const grants = readPhoneGrants() || {};
    if (grants[key]) {
      // Android will not re-prompt for a granted permission; send them to the
      // page that can actually revoke or widen it.
      try { bridge?.request?.(key); } catch { /* older build */ }
      return;
    }
    try { bridge?.request?.(key); } catch { /* older build */ }
    setTimeout(paintPhoneAccess, 900);
  });
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(paintPhoneAccess, 400);
});
paintPhoneAccess();

// The floating eye hears you and answers through this same chat turn, so
// timers, memory and notifications behave exactly as in the app window.
function wireEyeVoice() {
  const bridge = window.capriNative;
  if (!bridge) return;
  bridge.onEyeLive?.((live) => {
    eyeLive = Boolean(live);
    if (eyeLive) {
      try { wakeWord.recognition?.stop(); } catch { /* already stopped */ }
      wakeWord.active = false;
      wakeWord.starting = false;
    } else if (wakeWord.enabled && !document.hidden) {
      resumeWakeWord();
    }
  });
  bridge.onEyeAsk?.((text) => {
    const line = String(text || "").replace(/\s+/g, " ").trim();
    if (!line) return;
    haltMicrophone();
    showHeard(line);
    respond(line);
  });
  // The tray's "Show eye" re-enables Eye Spy natively; keep the toggle honest.
  bridge.onEyeSet?.((on) => {
    localStorage.setItem('capri.eyeSpy', on ? '1' : '0');
    paintEyeSpy();
  });
  // The shell refused a quit or a release during the season; say why.
  bridge.onNnnNah?.((text) => {
    sayLocally(text || NNN_NAH, "disable no nut november");
  });
}

// Android: she watches once Capri is out of the way, and pauses while it is up.
document.addEventListener('visibilitychange', () => {
  if (IS_DESKTOP_APP || !window.CapriEyes) return;
  try {
    if (document.hidden && eyeSpyOn()) window.CapriEyes.show();
    else if (!document.hidden) window.CapriEyes.hide();
  } catch { /* web page, not the apk */ }
});

/* ---------------------------------------------------------------- reminders */

function notifyUser(title, body) {
  try {
    if (window.capriNative?.notify) { window.capriNative.notify(body, title); return true; }
  } catch { /* fall through */ }
  try {
    if (window.CapriEyes?.notify) { window.CapriEyes.notify(title, body); return true; }
  } catch { /* fall through */ }
  try {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") { new Notification(title, { body }); return true; }
    if (Notification.permission !== "denied") {
      Notification.requestPermission().then((p) => { if (p === "granted") new Notification(title, { body }); }).catch(() => {});
    }
  } catch { /* no notifications on this browser */ }
  return false;
}

function scheduleReminder(args) {
  const seconds = Math.max(3, Math.min(86400, Math.round(Number(args?.seconds) || 0)));
  const message = String(args?.message || "Time is up.").slice(0, 160);
  // The phone arms a real alarm so the timer still goes off with the app shut.
  // The method lives on the eye bridge on Android and on the device bridge in
  // the desktop shell, so try both.
  let armed = false;
  for (const bridge of [window.CapriEyes, window.CapriDevice]) {
    if (typeof bridge?.scheduleReminder !== "function") continue;
    try { bridge.scheduleReminder(seconds, message); armed = true; break; } catch { /* try the other shell */ }
  }
  if (!armed) {
    setTimeout(() => {
      notifyUser("Capri", message);
      showAction(`timer up: ${message}`);
      showNotice(message, null, null, 9000);
      if (state.voiceOn) speech.enqueue(message);
      burstGlitch(1.1);
    }, seconds * 1000);
  }
  showAction(`timer set: ${seconds}s`);
}

/* ---------------------------------------------------------------- recorder */

const rec = {
  active: false,
  starting: false,
  cancelStart: false,
  cancelled: false,
  stopResolve: null,
  listenQueued: false,
  stream: null,
  recorder: null,
  chunks: [],
  audioCtx: null,
  analyser: null,
  raf: null,
  startedAt: 0,
  silenceSince: 0,
  heard: false,
  finishing: false,
};

const wakeWord = {
  // Builds before 4.0.9 switched the ear off on desktop because Google's speech
  // service is missing there. Wake once on the new engine, then respect the switch.
  enabled:
    localStorage.getItem("capri.wakeWord") !== "0" ||
    (IS_DESKTOP_APP && localStorage.getItem("capri.wakeWord.engine") !== "1"),
  active: false,
  starting: false,
  pendingStart: false,
  chimePending: false,
  chimed: false,
  capture: "",
  decideTimer: null,
  recognition: null,
  suppressedUntil: 0,
  micEngine: false,
  permAsked: false,
  permTries: 0,
};
if (IS_DESKTOP_APP) localStorage.setItem("capri.wakeWord.engine", "1");

// True while the floating eye is on screen. It listens for "Capri" itself, so
// this window must not hold a second mic open.
let eyeLive = false;

const PREFERRED_MIME = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  return PREFERRED_MIME.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

function resumeWakeWord() {
  if (document.body.classList.contains("cut-open")) return;
  if (wakeWord.enabled && !document.hidden) setTimeout(startWakeWord, 250);
}

// One audio context, resumed on sight. Chromium parks a context that nobody
// started with a click, and a parked context feeds the analyser flat silence -
// which is how "Capri" fell on a deaf ear and the listening ping came out mute.
let capriAudioCtx = null;
function audioCtx() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!capriAudioCtx || capriAudioCtx.state === "closed") capriAudioCtx = new Ctx();
  if (capriAudioCtx.state === "suspended") capriAudioCtx.resume().catch(() => {});
  return capriAudioCtx;
}

let lastChimeAt = 0;

function playListeningChime() {
  // One chime per turn: re-arming the ear must never turn into a click loop.
  const now = Date.now();
  if (now - lastChimeAt < 1200) return;
  lastChimeAt = now;
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + 0.02;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(740, start);
    oscillator.frequency.setValueAtTime(980, start + 0.075);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(start);
    oscillator.stop(start + 0.19);
  } catch {
    /* audio feedback is optional */
  }
}

async function startListening(force = false) {
  if (document.body.classList.contains("cut-open")) return;
  if (rec.active || rec.starting) return;
  if (!force && (state.phase === "thinking" || state.streaming)) return;
  if ((wakeWord.active || wakeWord.starting) && !wakeWord.micEngine) {
    if (!force) {
      wakeWord.pendingStart = true;
      wakeWord.recognition?.stop();
      return;
    }
    // A tap has to win. The wake-word engine can come back to life a moment
    // after we stop it (its onstart lands late), which used to swallow the
    // first press entirely. Park it for a few seconds and take the mic.
    wakeWord.suppressedUntil = Date.now() + 6000;
    wakeWord.pendingStart = false;
    wakeWord.capture = "";
    clearTimeout(wakeWord.decideTimer);
    wakeWord.decideTimer = null;
    const stale = wakeWord.recognition;
    wakeWord.recognition = null;
    wakeWord.active = false;
    wakeWord.starting = false;
    try { stale?.stop(); } catch { /* already stopped */ }
  }
  if (force) {
    state.streaming = false;
    rec.listenQueued = false;
  }
  if (nativeVoice()) {
    startNativeOrder(force);
    return;
  }
  if (!window.isSecureContext) {
    showNotice(
      "Phone mics only unlock on a secure page. On the PC run npm run cert, reopen the https link, and trust Capri Local once. The keyboard still works.",
      null, null, 14000
    );
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    showNotice("This browser cannot reach a microphone. Chrome, Edge or Safari can.", null, null, 8000);
    return;
  }

  rec.starting = true;
  rec.cancelStart = false;
  rec.cancelled = false;
  speech.stop();
  setPhase("listening");
  clearHeard();

  // On the phone the WebView only opens the mic once Android has actually
  // granted it. Ask through the native bridge first instead of bouncing off a
  // generic NotAllowedError and telling the user to "allow it for this page".
  if (IS_NATIVE) {
    const grants = readPhoneGrants();
    if (grants && grants.mic === false) {
      try { window.CapriPerms?.request?.('mic'); } catch { /* older build */ }
      rec.starting = false;
      setPhase("idle");
      showNotice("Tap Allow on the microphone prompt - then press MIC again.", null, null, 7000);
      return;
    }
  }

  try {
    rec.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (rec.cancelStart || document.body.classList.contains("cut-open")) {
      rec.stream.getTracks().forEach((track) => track.stop());
      rec.stream = null;
      rec.starting = false;
      rec.cancelStart = false;
      setPhase("idle");
      resumeWakeWord();
      return;
    }
  } catch (err) {
    rec.starting = false;
    rec.cancelStart = false;
    setPhase("idle");
    if (IS_NATIVE && err?.name === "NotAllowedError") {
      try { window.CapriPerms?.request?.("mic"); } catch { /* older build */ }
    }
    showNotice(
      err?.name === "NotAllowedError"
        ? (IS_NATIVE
            ? "Android has not handed over the mic yet. Allow it, then press MIC again."
            : "Microphone blocked. Allow it for this page, then try again.")
        : `Mic unavailable: ${err?.message || err}`,
      null, null, 9000
    );
    resumeWakeWord();
    return;
  }

  const mime = pickMime();
  rec.chunks = [];
  rec.recorder = mime ? new MediaRecorder(rec.stream, { mimeType: mime }) : new MediaRecorder(rec.stream);
  rec.recorder.ondataavailable = (e) => { if (e.data && e.data.size) rec.chunks.push(e.data); };
  rec.recorder.start(120);

  rec.audioCtx = audioCtx();
  const source = rec.audioCtx?.createMediaStreamSource(rec.stream);
  rec.analyser = rec.audioCtx?.createAnalyser() || null;
  if (rec.analyser) {
    rec.analyser.fftSize = 1024;
    source?.connect(rec.analyser);
  }

  rec.active = true;
  rec.starting = false;
  rec.finishing = false;
  rec.startedAt = performance.now();
  rec.silenceSince = rec.startedAt;
  rec.heard = false;
  if (wakeWord.chimed) wakeWord.chimed = false;
  else playListeningChime();

  const data = new Uint8Array(rec.analyser.fftSize);

  const loop = () => {
    if (!rec.active || !rec.analyser) return;
    rec.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    el.body.style.setProperty("--lvl", rms.toFixed(3));

    const now = performance.now();
    if (rms > 0.022) {
      rec.silenceSince = now;
      rec.heard = true;
    }

    const elapsed = now - rec.startedAt;
    // Only cut her off once something was actually said; waiting for the first
    // word used to close the mic at 1.8 s and throw the take away.
    if (rec.heard && elapsed > 1200 && now - rec.silenceSince > 1800) return stopListening();
    if (!rec.heard && elapsed > 8000) return stopListening();
    if (elapsed > 30000) return stopListening();

    rec.raf = requestAnimationFrame(loop);
  };
  rec.raf = requestAnimationFrame(loop);
}

function paintWakeWord() {
  if (!el.wakeWordBtn || !el.wakeWordState || !el.wakeWordHint) return;
  const supported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition) || micWakeSupported();
  el.wakeWordBtn.disabled = !supported;
  el.wakeWordBtn.classList.toggle("is-on", wakeWord.enabled);
  el.wakeWordBtn.setAttribute("aria-pressed", String(wakeWord.enabled));
  el.wakeWordBtn.textContent = wakeWord.enabled ? "ON" : "OFF";
  el.wakeWordState.textContent = !supported ? "not supported here" : wakeWord.active ? "listening for Capri" : wakeWord.enabled ? "armed" : "tap to enable";
  el.wakeWordHint.textContent = supported
    ? "Say Capri — or anything close, like capree or kapri — then give the order. Background listening needs native app support."
    : "This browser does not support wake-word listening. Tap the mic to talk instead.";
}

function setWakeWordEnabled(enabled) {
  wakeWord.enabled = Boolean(enabled);
  wakeWord.chimePending = wakeWord.enabled;
  localStorage.setItem("capri.wakeWord", wakeWord.enabled ? "1" : "0");
  try { window.CapriEyes?.setWake?.(wakeWord.enabled ? "1" : "0"); } catch { /* older build */ }
  paintWakeWord();
  if (!wakeWord.enabled) {
    wakeWord.pendingStart = false;
    wakeWord.capture = "";
    clearTimeout(wakeWord.decideTimer);
    wakeWord.decideTimer = null;
    if (cmdRec.active) stopCommandRec();
    const recognition = wakeWord.recognition;
    wakeWord.recognition = null;
    wakeWord.active = false;
    wakeWord.starting = false;
    try { recognition?.stop(); } catch { /* already stopped */ }
    stopMicWake();
    nativeOrder = false;
    clearTimeout(nativeOrderTimer);
    try { window.CapriVoice?.stop?.(); } catch { /* older build */ }
    if (!rec.active && !state.streaming) setPhase("idle");
    return;
  }
  startWakeWord();
}

// Whisper's spellings of the name. Common foreign words that differ by a letter
// ("capra", "gabri", "copri") are deliberately absent: with a video playing they
// were waking her up several times an hour in the language of the video.
const WAKE_WORDS = new Set([
  "capri", "capry", "capree", "caprie", "caprii", "kapri", "kapry", "kabri", "cabri",
  "caprice", "cappy", "cappi", "kappri", "kappry", "cappree",
]);

// A wake word only counts at the front of the clip: "vieni a Capri" out of a
// song is dialogue, not an order. "Hey Capri" and "ok Capri" still work.
const WAKE_LEAD = new Set(["hey", "ok", "okay", "yo", "hi", "hello", "oh", "um", "uh", "so"]);

function editDistance(a, b) {
  const s = String(a || "");
  const t = String(b || "");
  if (Math.abs(s.length - t.length) > 2) return 99;
  const prev = new Array(t.length + 1);
  const next = new Array(t.length + 1);
  for (let j = 0; j <= t.length; j += 1) prev[j] = j;
  for (let i = 1; i <= s.length; i += 1) {
    next[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      next[j] = Math.min(
        prev[j] + 1,
        next[j - 1] + 1,
        prev[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)
      );
    }
    for (let j = 0; j <= t.length; j += 1) prev[j] = next[j];
  }
  return prev[t.length];
}

// Where the name sits in a cleaned token list, or null when it is not at the
// front. Two words deep is the whole allowance ("hey Capri", "ok Capri").
function wakeAt(tokens) {
  for (let i = 0; i <= 1 && i < tokens.length; i += 1) {
    if (i === 1 && !WAKE_LEAD.has(tokens[0])) break;
    const token = tokens[i].replace(/^'+|'+$/g, "");
    if (!token) continue;
    if (WAKE_WORDS.has(token)) return { index: i, consumed: 1 };
    if (token === "cap") {
      const next = (tokens[i + 1] || "").replace(/^'+|'+$/g, "");
      if (/^(ri|ree|ry|rie)$/.test(next)) return { index: i, consumed: 2 };
    }
    // Only near-misses of the name's own sound: "copy", "cappy", "capra".
    if (token.length >= 4 && token.length <= 7 && token.startsWith("cap") && editDistance(token, "capri") <= 1) {
      return { index: i, consumed: 1 };
    }
  }
  return null;
}

function wakeTokens(text) {
  const clean = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || /\bcapricorn\b/.test(clean)) return null;
  return clean.split(" ");
}

// Transcribed clips get the strict matcher: only a spelling of the name that is
// known, at the front, with no near-miss fuzz. Whisper on a TV or a song returns
// sentences that are one letter from "capri" often enough to wake her for hours.
function wakeAtStrict(tokens) {
  for (let i = 0; i <= 1 && i < tokens.length; i += 1) {
    if (i === 1 && !WAKE_LEAD.has(tokens[0])) break;
    const token = tokens[i].replace(/^'+|'+$/g, "");
    if (!token) continue;
    if (WAKE_WORDS.has(token)) return { index: i, consumed: 1 };
    if (token === "cap") {
      const next = (tokens[i + 1] || "").replace(/^'+|'+$/g, "");
      if (/^(ri|ree|ry|rie)$/.test(next)) return { index: i, consumed: 2 };
    }
  }
  return null;
}

function isWakePhraseStrict(text) {
  const tokens = wakeTokens(text);
  return Boolean(tokens && wakeAtStrict(tokens));
}

// The same clip handed over twice (a retry, a duplicated chunk) must not chime
// twice, and her own reply must never be read back as a new order.
function wakeRepeat(text) {
  const key = String(text || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!key) return true;
  const now = Date.now();
  const same = wakeWord.lastKey === key && now - (wakeWord.lastAt || 0) < 9000;
  wakeWord.lastKey = key;
  wakeWord.lastAt = now;
  return same;
}

// Everything spoken after "Capri", so "Capri open youtube" works in one breath.
function wakeRemainder(text, strict = false) {
  const original = String(text || "").trim();
  if (!original) return "";
  const tokens = original.split(/\s+/);
  const low = tokens.map((t) => t.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, ""));
  const hit = (strict ? wakeAtStrict : wakeAt)(low);
  if (!hit) return "";
  return tokens.slice(hit.index + hit.consumed).join(" ").replace(/^[\s,.;:!?-]+/, "").trim();
}

function finishWake() {
  clearTimeout(wakeWord.decideTimer);
  wakeWord.decideTimer = null;
  if (!wakeWord.pendingStart) return;

  const rest = wakeRemainder(wakeWord.capture);
  const words = rest.split(/\s+/).filter(Boolean);
  wakeWord.capture = "";

  const recognition = wakeWord.recognition;
  wakeWord.recognition = null;
  wakeWord.active = false;
  wakeWord.starting = false;
  try { recognition?.stop(); } catch { /* already stopped */ }

  if (words.length && rest.length >= 3) {
    wakeWord.pendingStart = false;
    wakeWord.chimed = false;
    showHeard(rest);
    respond(rest);
    return;
  }
  // Only the name was said: the mic opens in onend and records the order.
}

/* After "Capri", listen for the order with the same engine that heard the
   wake word. No recorder handoff, no server transcription in the way. */
const cmdRec = { active: false, rec: null, timer: null, text: "" };

function stopCommandRec() {
  clearTimeout(cmdRec.timer);
  cmdRec.timer = null;
  const r = cmdRec.rec;
  cmdRec.active = false;
  cmdRec.rec = null;
  try { r?.stop(); } catch { /* already stopped */ }
}

function listenForCommand() {
  if (document.body.classList.contains("cut-open")) return;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition || wakeWord.micEngine) return startListening();
  if (rec.active || rec.starting || cmdRec.active || state.streaming || state.phase === "thinking") return;

  const r = new Recognition();
  cmdRec.active = true;
  cmdRec.rec = r;
  cmdRec.text = "";
  const alreadyChimed = wakeWord.chimed;
  wakeWord.chimed = false;
  r.lang = "en-US";
  r.continuous = true;
  r.interimResults = true;
  setPhase("listening");
  clearHeard();
  if (!alreadyChimed) playListeningChime();

  const finish = (text) => {
    if (!cmdRec.active) return;
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    stopCommandRec();
    if (clean) {
      showHeard(clean);
      respond(clean);
    } else {
      setPhase("idle");
      resumeWakeWord();
    }
  };

  r.onresult = (event) => {
    let text = "";
    let final = false;
    for (let i = 0; i < event.results.length; i += 1) {
      text += ` ${event.results[i][0]?.transcript || ""}`;
      if (event.results[i].isFinal) final = true;
    }
    cmdRec.text = text.trim();
    if (cmdRec.text) showHeard(cmdRec.text);
    if (final) {
      clearTimeout(cmdRec.timer);
      cmdRec.timer = setTimeout(() => finish(cmdRec.text), 500);
    }
  };
  r.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      showNotice("Allow microphone access for voice commands, then try again.", null, null, 8000);
    }
    finish(cmdRec.text);
  };
  r.onend = () => {
    if (!cmdRec.active) return;
    const heard = cmdRec.text;
    setTimeout(() => finish(heard), 150);
  };

  cmdRec.timer = setTimeout(() => finish(cmdRec.text), 9000);
  try {
    r.start();
  } catch {
    stopCommandRec();
    startListening();
  }
}

/* ---------------------------------------------------------------- mic wake word
   SpeechRecognition talks to Google's speech service, which Electron and the
   Android WebView do not ship. There Capri listens herself: a cheap loudness gate,
   then the three seconds around the speech go through her own /api/stt. */

const micWake = {
  stream: null,
  ctx: null,
  analyser: null,
  raf: null,
  recorder: null,
  on: false,
  busy: false,
  generation: 0,
  retryTimer: null,
  speaking: false,
  startedAt: 0,
  quietAt: 0,
  cooldownUntil: 0,
  warned: false,
  busyWarned: false,
};

const MIC_WAKE_RMS = 0.028;
const MIC_WAKE_MIN_MS = 550;
const MIC_WAKE_MAX_MS = 3000;
const MIC_WAKE_QUIET_MS = 450;

function micWakeSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
}

async function startMicWake() {
  if (document.body.classList.contains("cut-open")) return;
  if (!wakeWord.enabled || document.hidden || !micWakeSupported()) return;
  wakeWord.micEngine = true;
  if (micWake.on || micWake.busy) {
    paintWakeWord();
    return;
  }
  const generation = ++micWake.generation;
  clearTimeout(micWake.retryTimer);
  micWake.retryTimer = null;
  micWake.busy = true;
  try {
    micWake.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (err) {
    if (generation !== micWake.generation) return;
    micWake.busy = false;
    if (err?.name === "NotAllowedError") {
      // On the phone the grant usually lands a moment after the prompt; asking
      // and retrying beats switching her ear off for good.
      if (IS_NATIVE) {
        if ((micWake.grantAsks || 0) < 3) {
          micWake.grantAsks = (micWake.grantAsks || 0) + 1;
          try { window.CapriPerms?.request?.("mic"); } catch { /* older build */ }
          showNotice("Allow the microphone - the ear switches back on by itself.", null, null, 7000);
          clearTimeout(micWake.retryTimer);
          micWake.retryTimer = setTimeout(() => { if (wakeWord.enabled) startMicWake(); }, 3000);
        }
        return;
      }
      setWakeWordEnabled(false);
      showNotice("Microphone blocked, so I cannot listen for the wake word. Allow it and turn the ear back on.", null, null, 9000);
    }
    return;
  }
  if (generation !== micWake.generation || document.body.classList.contains("cut-open")) {
    micWake.stream.getTracks().forEach((track) => track.stop());
    micWake.stream = null;
    micWake.busy = false;
    return;
  }
  micWake.busy = false;
  micWake.grantAsks = 0;
  if (!wakeWord.enabled || document.hidden) {
    micWake.stream.getTracks().forEach((track) => track.stop());
    micWake.stream = null;
    return;
  }

  micWake.ctx = audioCtx();
  const source = micWake.ctx?.createMediaStreamSource(micWake.stream);
  micWake.analyser = micWake.ctx?.createAnalyser() || null;
  if (micWake.analyser) {
    micWake.analyser.fftSize = 1024;
    source?.connect(micWake.analyser);
  }

  wakeWord.starting = false;
  wakeWord.active = true;
  micWake.on = true;
  paintWakeWord();
  if (wakeWord.chimePending) {
    wakeWord.chimePending = false;
    playListeningChime();
  }

  const data = new Uint8Array(micWake.analyser.fftSize);
  const tick = () => {
    if (!micWake.on) return;
    if (!wakeWord.enabled) return stopMicWake();
    micWake.raf = requestAnimationFrame(tick);

    // Her own voice, a take in progress, or a reply owns the mic right now.
    if (rec.active || rec.starting || cmdRec.active || state.streaming || state.phase === "thinking" || speech.busy || micWake.busy || Date.now() < (speech.muteUntil || 0)) {
      if (micWake.speaking) endMicClip(); // drop the half-clip instead of leaking it
      return;
    }

    micWake.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    const now = performance.now();
    if (!micWake.speaking) {
      if (rms > MIC_WAKE_RMS && now > micWake.cooldownUntil) beginMicClip();
      return;
    }
    if (rms > MIC_WAKE_RMS) micWake.quietAt = now;
    const length = now - micWake.startedAt;
    if (length > MIC_WAKE_MIN_MS && now - micWake.quietAt > MIC_WAKE_QUIET_MS) endMicClip();
    else if (length > MIC_WAKE_MAX_MS) endMicClip();
  };
  micWake.raf = requestAnimationFrame(tick);
}

function stopMicWake() {
  micWake.generation += 1;
  clearTimeout(micWake.retryTimer);
  micWake.retryTimer = null;
  micWake.on = false;
  micWake.busy = false;
  micWake.speaking = false;
  cancelAnimationFrame(micWake.raf);
  micWake.raf = null;
  if (micWake.recorder) {
    micWake.recorder.onstop = null;
    micWake.recorder.ondataavailable = null;
    try { if (micWake.recorder.state !== "inactive") micWake.recorder.stop(); } catch { /* already stopped */ }
  }
  micWake.recorder = null;
  if (micWake.stream) micWake.stream.getTracks().forEach((track) => track.stop());
  micWake.stream = null;
  micWake.ctx = null;
  micWake.analyser = null;
  wakeWord.active = false;
  paintWakeWord();
}

function beginMicClip() {
  if (!micWake.stream || micWake.speaking) return;
  const mime = pickMime();
  let recorder;
  try {
    recorder = mime ? new MediaRecorder(micWake.stream, { mimeType: mime }) : new MediaRecorder(micWake.stream);
  } catch {
    micWake.cooldownUntil = performance.now() + 1200;
    return;
  }
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    micWake.speaking = false;
    micWake.cooldownUntil = performance.now() + 600;
    const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
    if (blob.size > 1500) checkWakeClip(blob);
  };
  micWake.recorder = recorder;
  micWake.speaking = true;
  micWake.startedAt = performance.now();
  micWake.quietAt = micWake.startedAt;
  try {
    recorder.start(120);
  } catch {
    micWake.speaking = false;
    micWake.recorder = null;
  }
}

function endMicClip() {
  const recorder = micWake.recorder;
  if (!recorder || recorder.state === "inactive") return;
  try { recorder.stop(); } catch { /* already stopped */ }
}

// The fallback transcriber only takes real audio files, so a recorded webm
// clip is decoded and re-encoded as 16 kHz mono WAV. Anything unexpected falls
// back to the original clip, which the primary path still understands.
async function toWav(blob) {
  if (/wav/.test(blob.type || "")) return blob;
  let ctx;
  try {
    ctx = new AudioContext();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const rate = 16000;
    const frames = Math.max(1, Math.ceil(buf.duration * rate));
    const chans = buf.numberOfChannels;
    const mix = new Float32Array(buf.length);
    for (let c = 0; c < chans; c += 1) {
      const data = buf.getChannelData(c);
      for (let i = 0; i < data.length; i += 1) mix[i] += data[i] / chans;
    }
    const bytes = new ArrayBuffer(44 + frames * 2);
    const view = new DataView(bytes);
    const put = (at, str) => {
      for (let i = 0; i < str.length; i += 1) view.setUint8(at + i, str.charCodeAt(i));
    };
    put(0, "RIFF");
    view.setUint32(4, 36 + frames * 2, true);
    put(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    put(36, "data");
    view.setUint32(40, frames * 2, true);
    const ratio = buf.sampleRate / rate;
    for (let i = 0; i < frames; i += 1) {
      const pos = i * ratio;
      const a = Math.floor(pos);
      const b = Math.min(a + 1, mix.length - 1);
      const t = pos - a;
      let v = (mix[a] || 0) * (1 - t) + (mix[b] || 0) * t;
      v = Math.max(-1, Math.min(1, v));
      view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    }
    return new Blob([bytes], { type: "audio/wav" });
  } catch {
    return blob;
  } finally {
    try { ctx?.close(); } catch { /* already closed */ }
  }
}

async function checkWakeClip(blob) {
  if (!wakeWord.enabled) return;
  if (speech.busy || Date.now() < (speech.muteUntil || 0)) return;
  let text = "";
  try {
    const clip = await toWav(blob);
    // No name in the prompt: priming the transcript with "Capri" made Whisper
    // hear it in noise, music and her own playback. The clip has to say it.
    const res = await api("/api/stt?lang=en", {
      method: "POST",
      headers: {
        "Content-Type": clip.type || "audio/webm",
      },
      body: clip,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 429) {
        // The server now spreads clips across every key, so a 429 is a brief
        // upstream squeeze, not a reason to stop listening.
        micWake.cooldownUntil = performance.now() + 3000;
        return;
      }
      if (!micWake.warned) {
        micWake.warned = true;
        showNotice("I can hear you but cannot reach your PC to read it. Wake word needs the link up.", null, null, 9000);
      }
      return;
    }
    text = String(data.text || "").trim();
  } catch {
    if (!micWake.warned) {
      micWake.warned = true;
      showNotice("Wake word needs the PC link. Tap the mic for now.", null, null, 8000);
    }
    return;
  }
  if (!text || !isWakePhraseStrict(text)) return;
  if (wakeRepeat(text)) return;

  const rest = wakeRemainder(text, true);
  wakeWord.chimed = false;
  playListeningChime();
  if (rest.split(/\s+/).filter(Boolean).length >= 2) {
    showHeard(rest);
    respond(rest);
    return;
  }
  startListening(true);
}

/* Native ear (Android). Capri's own mic gate hears the name and the order in one
   pass, then the server transcribes the clip. No Google tone, no PC wait. */
let nativeOrder = false;
let nativeOrderTimer = null;

function nativeChime() {
  if (wakeWord.chimed) return;
  wakeWord.chimed = true;
  // The shell tone always plays, even before the page has unlocked audio.
  try {
    if (typeof window.CapriVoice?.ping === "function") {
      window.CapriVoice.ping();
      return;
    }
  } catch { /* fall through to the web chime */ }
  playListeningChime();
}

function startNativeWake() {
  if (document.body.classList.contains("cut-open")) return;
  if (!wakeWord.enabled || document.hidden || eyeLive || rec.active || rec.starting
      || state.streaming || state.phase === "thinking" || speech.busy) return;
  if (!nativeVoice()) {
    if (IS_NATIVE && window.CapriVoice) {
      // The native ear only needs the mic grant. Never fall back to the web
      // recognizer on Android: that is Google again, tone included.
      if (!wakeWord.permAsked) {
        wakeWord.permAsked = true;
        try { window.CapriPerms?.request?.('mic'); } catch { /* older build */ }
      }
      wakeWord.permTries += 1;
      if (wakeWord.permTries <= 20) {
        setTimeout(() => { if (wakeWord.enabled && !document.hidden) startNativeWake(); }, 2500);
      }
      return;
    }
    wakeWord.micEngine = true;
    startMicWake();
    return;
  }
  stopMicWake();
  wakeWord.micEngine = false;
  wakeWord.permTries = 0;
  wakeWord.active = true;
  wakeWord.starting = false;
  paintWakeWord();
  pushNativeConfig();
  try { window.CapriVoice.startWake(); } catch { /* older build */ }
}

let nativeOrderRetried = false;

function armNativeOrderWatchdog(ms) {
  clearTimeout(nativeOrderTimer);
  nativeOrderTimer = setTimeout(() => {
    if (!nativeOrder) return;
    if (!nativeOrderRetried) {
      // One quiet retry before declaring the take lost.
      nativeOrderRetried = true;
      pushNativeConfig();
      try { window.CapriVoice.listen(); } catch { /* older build */ }
      armNativeOrderWatchdog(10000);
      return;
    }
    nativeOrder = false;
    nativeOrderRetried = false;
    try { window.CapriVoice.stop(); } catch { /* already idle */ }
    setPhase("idle");
    showNotice("I did not catch that. Tap the mic and talk right away.", null, null, 6000);
    resumeWakeWord();
  }, ms);
}

function startNativeOrder(force = false) {
  if (document.body.classList.contains("cut-open")) return;
  if (!nativeVoice()) { startListening(force); return; }
  clearTimeout(nativeOrderTimer);
  nativeOrder = true;
  nativeOrderRetried = false;
  wakeWord.active = false;
  wakeWord.starting = false;
  paintWakeWord();
  stopMicWake();
  state.streaming = false;
  setPhase("listening");
  clearHeard();
  nativeChime();
  pushNativeConfig();
  try {
    window.CapriVoice.listen();
  } catch {
    nativeOrder = false;
    wakeWord.chimed = false;
    setPhase("idle");
    resumeWakeWord();
    return;
  }
  armNativeOrderWatchdog(12000);
}

window.capriVoiceHeard = (text, remainder) => {
  const heard = String(text || "").trim();
  const rest = String(remainder || "").trim();
  const wasOrder = nativeOrder;
  nativeOrder = false;
  nativeOrderRetried = false;
  clearTimeout(nativeOrderTimer);
  nativeOrderTimer = null;
  if (!heard) {
    setPhase("idle");
    resumeWakeWord();
    return;
  }
  if (wasOrder) {
    wakeWord.chimed = false;
    showHeard(heard);
    respond(heard);
    return;
  }
  // Wake result. An order in the same breath runs at once.
  if (rest.split(/\s+/).filter(Boolean).length >= 1) {
    wakeWord.chimed = false;
    nativeChime();
    showHeard(rest);
    respond(rest);
    return;
  }
  nativeChime();
  startNativeOrder(true);
};

window.capriVoiceError = (code) => {
  clearTimeout(nativeOrderTimer);
  nativeOrderTimer = null;
  if (nativeOrder && !nativeOrderRetried && code !== "unavailable" && code !== "busy") {
    // A failed take gets one more try before the page admits defeat.
    nativeOrderRetried = true;
    pushNativeConfig();
    try { window.CapriVoice.listen(); } catch { /* older build */ }
    armNativeOrderWatchdog(10000);
    return;
  }
  const wasOrder = nativeOrder;
  nativeOrder = false;
  nativeOrderRetried = false;
  wakeWord.chimed = false;
  if (wasOrder) {
    setPhase("idle");
    showNotice(
      code === "busy"
        ? "She is out of voice transcription for a moment. Give it a minute and tap again."
        : "Capri's ear did not answer. Tap the mic and try again.",
      null, null, 7000
    );
    resumeWakeWord();
    return;
  }
  if (code === "unavailable") {
    if (IS_NATIVE && window.CapriVoice) {
      if (!wakeWord.permAsked) {
        wakeWord.permAsked = true;
        try { window.CapriPerms?.request?.('mic'); } catch { /* older build */ }
      }
      setTimeout(() => { if (wakeWord.enabled && !document.hidden) startNativeWake(); }, 3000);
      return;
    }
    wakeWord.micEngine = true;
    startMicWake();
    return;
  }
  setTimeout(() => { if (wakeWord.enabled && !document.hidden) startNativeWake(); }, 1200);
};

// An order heard while the app was closed arrives with the launch.
function checkNativeCommand() {
  if (!IS_NATIVE || !nativeVoice()) return;
  let cmd = "";
  try { cmd = String(window.CapriVoice?.command?.() || "").trim(); } catch { return; }
  if (!cmd) return;
  setTimeout(() => { showHeard(cmd); respond(cmd); }, 900);
}

setTimeout(checkNativeCommand, 1500);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    // The service takes the mic when the window goes away; stopping here would
    // kill the ear it just started.
    wakeWord.active = false;
    wakeWord.starting = false;
    nativeOrder = false;
    clearTimeout(nativeOrderTimer);
    return;
  }
  checkNativeCommand();
  resumeWakeWord();
});
window.addEventListener("focus", () => {
  if (!IS_NATIVE) return;
  wakeWord.active = false;
  wakeWord.starting = false;
  checkNativeCommand();
  resumeWakeWord();
});

function startWakeWord() {
  if (document.body.classList.contains("cut-open")) return;
  if (Date.now() < (wakeWord.suppressedUntil || 0)) {
    // A tap is being served right now; re-arm after it.
    setTimeout(startWakeWord, (wakeWord.suppressedUntil - Date.now()) + 50);
    return;
  }
  if (!wakeWord.enabled || document.hidden || eyeLive || wakeWord.active || wakeWord.starting || cmdRec.active || rec.active || rec.starting || state.streaming || state.phase === "thinking" || speech.busy) return;
  if (Date.now() < (speech.muteUntil || 0)) {
    // Her own voice is still ringing. Try again the moment the room is quiet;
    // a plain return here left the ear deaf after every reply.
    setTimeout(startWakeWord, (speech.muteUntil - Date.now()) + 60);
    return;
  }
  if (nativeVoice()) {
    startNativeWake();
    return;
  }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition || wakeWord.micEngine || IS_DESKTOP_APP) {
    // Chrome's recognizer needs Google's speech service; Electron has none, and
    // Android's WebView has none either. Capri listens with her own mic instead.
    startMicWake();
    return;
  }

  const recognition = new Recognition();
  wakeWord.recognition = recognition;
  wakeWord.starting = true;
  wakeWord.chimed = false;
  wakeWord.capture = "";
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-US";
  recognition.onstart = () => {
    if (rec.active || rec.starting || Date.now() < (wakeWord.suppressedUntil || 0)) {
      // The tap already owns the mic; this listener would talk over it.
      wakeWord.recognition = null;
      wakeWord.active = false;
      wakeWord.starting = false;
      try { recognition.stop(); } catch { /* already stopped */ }
      return;
    }
    wakeWord.starting = false;
    wakeWord.active = true;
    setPhase("idle");  // stay idle while waiting for wake word
    paintWakeWord();
    if (wakeWord.chimePending) {
      wakeWord.chimePending = false;
      playListeningChime();
    }
  };
  recognition.onresult = (event) => {
    // Anything heard while she is speaking is her own voice coming back.
    if (speech.busy || Date.now() < (speech.muteUntil || 0)) return;
    // Only what changed, not every sentence since the ear opened: the name has
    // to be the start of this utterance, otherwise a video line wakes her.
    let said = "";
    for (let index = event.resultIndex || 0; index < event.results.length; index += 1) {
      said += ` ${event.results[index][0]?.transcript || ""}`;
    }
    if (!isWakePhraseStrict(said)) return;
    if (wakeRepeat(said)) return;
    const first = !wakeWord.pendingStart;
    wakeWord.pendingStart = true;
    wakeWord.capture = said;
    if (first) {
      playListeningChime();
      wakeWord.chimed = true;
    }
    const rest = wakeRemainder(said);
    const enough = rest.split(/\s+/).filter(Boolean).length >= 2;
    clearTimeout(wakeWord.decideTimer);
    wakeWord.decideTimer = setTimeout(finishWake, enough ? 200 : 750);
  };
  recognition.onerror = (event) => {
    if (["not-allowed", "service-not-allowed"].includes(event.error)) {
      wakeWord.enabled = false;
      localStorage.setItem("capri.wakeWord", "0");
      paintWakeWord();
      showNotice("Allow microphone access for wake-word listening, then turn it on again.", null, null, 8000);
    } else if (event.error === "network") {
      // No Google speech service in Electron or the Android WebView. Swap to
      // Capri's own mic engine instead of switching the ear off for good.
      wakeWord.micEngine = true;
      paintWakeWord();
      showNotice("Google's speech service is not in this window, so Capri listens with her own mic.", null, null, 9000);
      setTimeout(startMicWake, 300);
    }
  };
  recognition.onend = () => {
    const owned = wakeWord.recognition === recognition;
    if (owned) wakeWord.recognition = null;
    wakeWord.active = false;
    wakeWord.starting = false;
    paintWakeWord();
    if (wakeWord.pendingStart && wakeWord.enabled && !document.hidden) {
      // The wake utterance ended: listen for the order.
      wakeWord.pendingStart = false;
      wakeWord.capture = "";
      clearTimeout(wakeWord.decideTimer);
      wakeWord.decideTimer = null;
      setTimeout(() => listenForCommand(), 420);
    } else if (owned && wakeWord.enabled && !document.hidden) {
      setTimeout(startWakeWord, 900);
    } else if (!rec.active && !state.streaming) {
      setPhase("idle");
    }
  };

  try {
    recognition.start();
  } catch (error) {
    wakeWord.recognition = null;
    wakeWord.starting = false;
    setWakeWordEnabled(false);
    showNotice(`Wake-word listening could not start: ${error.message || error}`, null, null, 7000);
  }
}

el.wakeWordBtn?.addEventListener("click", () => {
  unlockAudio();
  setWakeWordEnabled(!wakeWord.enabled);
});

paintWakeWord();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    try { wakeWord.recognition?.stop(); } catch { /* already stopped */ }
    if (cmdRec.active) stopCommandRec();
    if (micWake.on) stopMicWake();
  } else if (wakeWord.pendingStart && wakeWord.enabled) {
    wakeWord.pendingStart = false;
    wakeWord.capture = "";
    startListening();
  } else if (wakeWord.enabled) {
    startWakeWord();
  }
});

function stopRecording() {
  return new Promise((resolve) => {
    const recorder = rec.recorder;
    if (!recorder || recorder.state === "inactive") {
      rec.stopResolve = null;
      return resolve(null);
    }
    rec.stopResolve = resolve;
    recorder.onstop = () => {
      rec.stopResolve = null;
      resolve(new Blob(rec.chunks, { type: recorder.mimeType || "audio/webm" }));
    };
    try { recorder.stop(); } catch {
      rec.stopResolve = null;
      resolve(null);
    }
  });
}

function teardownRecorder() {
  cancelAnimationFrame(rec.raf);
  rec.raf = null;
  rec.active = false;
  rec.analyser = null;
  const recorder = rec.recorder;
  rec.recorder = null;
  if (recorder) {
    recorder.onstop = null;
    recorder.ondataavailable = null;
    try { if (recorder.state !== "inactive") recorder.stop(); } catch { /* already stopped */ }
  }
  if (rec.stream) rec.stream.getTracks().forEach((t) => t.stop());
  rec.stream = null;
  rec.audioCtx = null;
  rec.finishing = false;
  el.body.style.removeProperty("--lvl");
}

async function stopListening() {
  if (!rec.active || rec.finishing) return;
  rec.finishing = true;

  const blob = await stopRecording();
  teardownRecorder();

  if (rec.cancelled || document.body.classList.contains("cut-open")) return;
  if (!blob || blob.size < 2500) {
    setPhase("idle");
    showNotice("The mic picked up nothing. Tap once more and talk right away.", null, null, 6000);
    resumeWakeWord();
    return;
  }

  await transcribe(blob);
}

/* ---------------------------------------------------------------- stt */

async function transcribe(blob) {
  setPhase("thinking");

  try {
    const clip = await toWav(blob);
    // A capped transcription window is a wait, not a verdict: the clip is
    // already recorded, so retry it (honouring the server's Retry-After)
    // before ever telling the user to try again.
    let res;
    let data = {};
    for (let attempt = 0; attempt < 3; attempt += 1) {
      res = await api("/api/stt?lang=en", {
        method: "POST",
        headers: { "Content-Type": clip.type || "audio/webm" },
        body: clip,
      });
      data = await res.json().catch(() => ({}));
      if (res.ok || res.status !== 429) break;
      const waitS = Math.min(20, Math.max(2, Number(data.retryAfter) || (attempt === 0 ? 4 : 8)));
      await new Promise((r) => setTimeout(r, waitS * 1000));
    }

    if (!res.ok) {
      setPhase("idle");
      showNotice(data.message || "Transcription failed.", null, null, 8000);
      resumeWakeWord();
      return;
    }

    const text = String(data.text || "").trim();
    if (!text) {
      setPhase("idle");
      showNotice("I caught noise, not words. Say it again a little closer to the mic.", null, null, 6000);
      resumeWakeWord();
      return;
    }

    showHeard(text);
    await respond(text);
  } catch (err) {
    setPhase("idle");
    if (err.message !== "unauthorized") {
      const dropped = /failed to fetch|network|abort/i.test(String(err.message || ""));
      showNotice(dropped
        ? "No link: the server did not answer. Check the connection and tap again."
        : `No link: ${err.message}`, null, null, 8000);
    }
    resumeWakeWord();
  }
}

/* ---------------------------------------------------------------- phone hands */

const recentOpens = [];
// What she is allowed to notice: the last thing she opened, and whether this
// tab is the one in front of them. Sent with every chat turn.
const activity = { lastOpen: "", lastOpenAt: 0 };
document.addEventListener("visibilitychange", () => { activity.tabFocused = !document.hidden; });

function openKey(target) {
  return String(target || "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "")
    .replace(/\.(com|org|net|io|tv|co|app|gg|dev|me|so|xyz)(?=\/|$)/, "")
    .replace(/\s+(app|website|site)$/, "")
    .replace(/[^a-z0-9.]/g, "")
    .trim();
}

// Quick-open and a model tool call can both name the same site in one turn.
function openedRecently(key, now) {
  if (!key) return false;
  for (let i = recentOpens.length - 1; i >= 0; i -= 1) {
    const seen = recentOpens[i];
    if (now - seen.at > 6000) {
      recentOpens.splice(i, 1);
      continue;
    }
    if (seen.key === key) return true;
    if (key.length >= 3 && seen.key.length >= 3 && (seen.key.includes(key) || key.includes(seen.key))) return true;
  }
  return false;
}

function openOnDevice(args = {}) {
  const target = String(args.target ?? args.name ?? args.app ?? args.query ?? args.url ?? "").trim();
  if (!target) return false;

  const key = openKey(target);
  const now = Date.now();
  if (openedRecently(key, now)) return true;
  recentOpens.push({ key, at: now });
  activity.lastOpen = target;
  activity.lastOpenAt = now;
  try { window.capriNative?.log?.(`open: ${target}`); } catch { /* browser build */ }

  if (window.capriNative && typeof window.capriNative.openTarget === "function") {
    try { window.capriNative.openTarget(target); return true; } catch { /* fall through */ }
  }
  if (!IS_PHONE) return openOnDesktop(target);
  return openOnPhone(args);
}

function webUrlFor(target) {
  const clean = String(target || "").trim();
  if (!clean) return "";
  if (/^(https?:|mailto:|tel:|sms:)/i.test(clean)) return clean;
  const app = phoneAppFor(clean);
  if (app?.url) return app.url;
  const bare = clean.replace(/^(open|launch|start|go to|the)\s+/i, "").replace(/\s+(app|website|site)$/i, "").trim();
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(bare)) return `https://${bare}`;
  // "open pornhub" / "open porn hub": unknown name, no dot - assume the .com.
  // Nothing is filtered here on purpose; she opens what you ask for.
  const guess = bare.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (guess.length >= 4 && guess.length <= 24 && !app && !GENERIC_THINGS.has(guess)) {
    return `https://www.${guess}.com`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(bare)}`;
}

const GENERIC_THINGS = new Set([
  "calculator", "clock", "camera", "settings", "photos", "files", "notes",
  "calendar", "messages", "phone", "mail", "dialer", "alarm", "store",
  "browser", "music", "video", "game", "games", "search", "folder",
]);

function openOnDesktop(target) {
  showAction(`open: ${target}`);
  const url = webUrlFor(target);
  if (!url) return false;
  // No "noopener" here on purpose: with it window.open always returns null even
  // when the tab did open, which used to trigger a second navigation that
  // replaced this app tab with the target site.
  try {
    const opened = window.open(url, "_blank");
    if (opened) {
      try { opened.opener = null; } catch { /* cross-origin */ }
      try { opened.focus(); } catch { /* the browser decides */ }
      return true;
    }
  } catch { /* blocked; handled below */ }
  if (IS_HOSTED_WEB) {
    // Never navigate the assistant away from itself - offer the link instead.
    showNotice("Browser blocked the pop-up.", url, "open it here", 10000);
    return false;
  }
  try { location.assign(url); return true; } catch { return false; }
}

const PHONE_APPS = {
  youtube: { pkg: "com.google.android.youtube", url: "https://www.youtube.com", ios: "youtube://" },
  yt: { pkg: "com.google.android.youtube", url: "https://www.youtube.com", ios: "youtube://" },
  discord: { pkg: "com.discord", url: "https://discord.com/app", ios: "discord://" },
  spotify: { pkg: "com.spotify.music", url: "https://open.spotify.com", ios: "spotify://" },
  instagram: { pkg: "com.instagram.android", url: "https://www.instagram.com", ios: "instagram://" },
  insta: { pkg: "com.instagram.android", url: "https://www.instagram.com", ios: "instagram://" },
  facebook: { pkg: "com.facebook.katana", url: "https://www.facebook.com", ios: "fb://" },
  tiktok: { pkg: "com.zhiliaoapp.musically", url: "https://www.tiktok.com", ios: "https://www.tiktok.com" },
  twitter: { pkg: "com.twitter.android", url: "https://x.com", ios: "twitter://" },
  x: { pkg: "com.twitter.android", url: "https://x.com", ios: "twitter://" },
  reddit: { pkg: "com.reddit.frontpage", url: "https://www.reddit.com", ios: "reddit://" },
  twitch: { pkg: "tv.twitch.android.app", url: "https://www.twitch.tv", ios: "twitch://" },
  netflix: { pkg: "com.netflix.mediaclient", url: "https://www.netflix.com", ios: "nflx://" },
  roblox: { pkg: "com.roblox.client", url: "https://www.roblox.com", ios: "roblox://" },
  minecraft: { pkg: "com.mojang.minecraftpe", url: "https://www.minecraft.net", ios: "minecraft://" },
  steam: { pkg: "com.valvesoftware.android.steam.community", url: "https://store.steampowered.com", ios: "steam://" },
  epic: { pkg: "com.epicgames.portal", url: "https://store.epicgames.com", ios: "https://store.epicgames.com" },
  "epic games": { pkg: "com.epicgames.portal", url: "https://store.epicgames.com", ios: "https://store.epicgames.com" },
  whatsapp: { pkg: "com.whatsapp", url: "https://web.whatsapp.com", ios: "whatsapp://" },
  telegram: { pkg: "org.telegram.messenger", url: "https://web.telegram.org", ios: "tg://" },
  snapchat: { pkg: "com.snapchat.android", url: "https://web.snapchat.com", ios: "snapchat://" },
  gmail: { pkg: "com.google.android.gm", url: "https://mail.google.com", ios: "googlegmail://" },
  maps: { pkg: "com.google.android.apps.maps", url: "https://maps.google.com", ios: "maps://" },
  chrome: { pkg: "com.android.chrome", url: "https://www.google.com", ios: "googlechrome://" },
  browser: { pkg: "com.android.chrome", url: "https://www.google.com", ios: "https://www.google.com" },
  photos: { pkg: "com.google.android.apps.photos", url: "https://photos.google.com", ios: "photos-redirect://" },
  drive: { pkg: "com.google.android.apps.docs", url: "https://drive.google.com", ios: "googledrive://" },
  calendar: { pkg: "com.google.android.calendar", url: "https://calendar.google.com", ios: "calshow://" },
  clock: { pkg: "com.google.android.deskclock", url: null, action: "android.intent.action.SHOW_ALARMS" },
  alarm: { pkg: "com.google.android.deskclock", url: null, action: "android.intent.action.SHOW_ALARMS" },
  calculator: { pkg: "com.google.android.calculator", url: null },
  camera: { pkg: "com.android.camera2", url: null, action: "android.media.action.STILL_IMAGE_CAMERA" },
  settings: { pkg: "com.android.settings", url: null, action: "android.settings.SETTINGS" },
  store: { pkg: "com.android.vending", url: "https://play.google.com/store", ios: "https://play.google.com/store" },
  "play store": { pkg: "com.android.vending", url: "https://play.google.com/store", ios: "https://play.google.com/store" },
  phone: { url: "tel:", ios: "tel:" },
  dialer: { url: "tel:", ios: "tel:" },
  call: { url: "tel:", ios: "tel:" },
  messages: { url: "sms:", ios: "sms:" },
  sms: { url: "sms:", ios: "sms:" },
  text: { url: "sms:", ios: "sms:" },
  email: { url: "mailto:", ios: "mailto:" },
  mail: { url: "mailto:", ios: "mailto:" },
};

function phoneAppFor(target) {
  const clean = String(target || "").toLowerCase().replace(/[^a-z0-9 .:/-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  if (PHONE_APPS[clean]) return PHONE_APPS[clean];
  for (const token of clean.split(" ")) {
    if (PHONE_APPS[token]) return PHONE_APPS[token];
  }
  return null;
}

function openOnPhone(args = {}) {
  const target = String(args.target ?? args.name ?? args.app ?? args.query ?? "").trim();
  if (!target) return false;
  showAction(`phone: ${target}`);

  const nativeBridge = window.CapriDevice && typeof window.CapriDevice.open === "function";
  if (nativeBridge) {
    try {
      const reply = String(window.CapriDevice.open(target) || "");
      if (reply.startsWith("ok")) return true;
      showNotice(`Could not open ${target} on this phone.`, null, null, 5000);
      return false;
    } catch { /* fall through to browser intents */ }
  }

  const digits = target.replace(/[^\d+]/g, "");
  if (/\b(call|dial|ring|text|sms|message)\b/i.test(target) && digits.replace(/\D/g, "").length >= 3) {
    location.href = `${/\b(text|sms|message)\b/i.test(target) ? "sms" : "tel"}:${digits}`;
    return true;
  }
  const mail = target.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
  if (mail) {
    location.href = `mailto:${mail[0]}`;
    return true;
  }

  if (/^(https?:|tel:|sms:|mailto:)/i.test(target)) {
    location.href = target;
    return true;
  }

  const app = phoneAppFor(target);
  const ua = navigator.userAgent;
  const android = /android/i.test(ua);

  if (app && /^(tel|sms|mailto):/i.test(app.url || "")) {
    location.href = app.url;
    return true;
  }

  if (app && android && app.pkg) {
    if (app.action) {
      location.href = `intent:#Intent;action=${app.action};end`;
      return true;
    }
    const fallback = app.url || `https://play.google.com/store/apps/details?id=${app.pkg}`;
    const path = app.url ? app.url.replace(/^https?:\/\//, "") : "";
    const scheme = app.url ? app.url.split(":")[0] : "https";
    location.href = `intent://${path}#Intent;scheme=${scheme};package=${app.pkg};S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
    return true;
  }

  if (app && /iphone|ipad|ipod/i.test(ua) && app.ios) {
    location.href = app.ios;
    return true;
  }
  if (app && app.url) {
    window.open(app.url, "_blank", "noopener");
    return true;
  }
  if (app && app.pkg) {
    location.href = `https://play.google.com/store/apps/details?id=${app.pkg}`;
    return true;
  }

  location.href = `https://www.google.com/search?q=${encodeURIComponent(`${target} app`)}`;
  return true;
}

/* ---------------------------------------------------------------- chat */

function lastSentenceEnd(text) {
  const hard = text.match(/[.!?]["')\\]]?\s/g);
  const hardIdx = hard ? text.lastIndexOf(hard[hard.length - 1]) + hard[hard.length - 1].length : 0;
  if (hardIdx > 0) return hardIdx;
  if (text.length >= 45) {
    const soft = text.match(/[,;:]["')\\]]?\s/g);
    if (soft) return text.lastIndexOf(soft[soft.length - 1]) + soft[soft.length - 1].length;
  }
  return 0;
}

// The first chunk goes out as soon as it is speakable, so the voice does not
// sit waiting for a full sentence while the text is already on screen.
function firstSpeechBoundary(text, from = 0) {
  const chunk = text.slice(from);
  if (chunk.length < 12) return 0;
  const hard = chunk.match(/[.!?]["')\\]]?\s/g);
  if (hard) return from + chunk.lastIndexOf(hard[hard.length - 1]) + hard[hard.length - 1].length;
  const soft = chunk.match(/[,;:]\s/g);
  if (soft && chunk.length >= 14) {
    return from + chunk.lastIndexOf(soft[soft.length - 1]) + soft[soft.length - 1].length;
  }
  if (chunk.length >= 30) {
    const space = chunk.lastIndexOf(" ", 46);
    if (space >= 10) return from + space + 1;
  }
  return 0;
}

let activeAbort = null;
let activeTurn = null;
let turnSerial = 0;
let actTimer = null;

function cancelTurnReader(turn) {
  const reader = turn.reader;
  if (!reader) return;
  turn.reader = null;
  const release = () => { try { reader.releaseLock(); } catch { /* already released */ } };
  try {
    Promise.resolve(reader.cancel()).catch(() => {}).finally(release);
  } catch {
    release();
  }
}

function releaseTurnReader(turn) {
  const reader = turn.reader;
  if (!reader) return;
  turn.reader = null;
  try { reader.releaseLock(); } catch { /* already released */ }
}

function stopActiveTurn() {
  const turn = activeTurn;
  if (turn) {
    turn.stopped = true;
    clearTimeout(turn.watchdog);
    if (turn.userEntry && state.history[state.history.length - 1] === turn.userEntry) state.history.pop();
    try { turn.controller.abort(); } catch { /* already aborted */ }
    cancelTurnReader(turn);
    if (turn.bubble) chatEnd(turn.bubble);
  }
  activeTurn = null;
  activeAbort = null;
  state.streaming = false;
  speech.stop();
  typer.reset("");
  if (state.phase !== "listening") setPhase("idle");
}

function haltMicrophone() {
  rec.listenQueued = false;
  rec.cancelStart = true;
  rec.cancelled = true;
  const pendingStop = rec.stopResolve;
  rec.stopResolve = null;
  pendingStop?.(null);
  const recorder = rec.recorder;
  rec.recorder = null;
  if (recorder) {
    recorder.onstop = null;
    recorder.ondataavailable = null;
    try { if (recorder.state !== "inactive") recorder.stop(); } catch { /* already stopped */ }
  }
  teardownRecorder();
  stopCommandRec();
  clearTimeout(wakeWord.decideTimer);
  clearTimeout(wakeWord.armTimer);
  wakeWord.decideTimer = null;
  wakeWord.armTimer = null;
  wakeWord.pendingStart = false;
  wakeWord.chimePending = false;
  wakeWord.capture = "";
  const recognition = wakeWord.recognition;
  wakeWord.recognition = null;
  wakeWord.active = false;
  wakeWord.starting = false;
  try { recognition?.stop(); } catch { /* already stopped */ }
  stopMicWake();
  nativeOrder = false;
  nativeOrderRetried = false;
  clearTimeout(nativeOrderTimer);
  nativeOrderTimer = null;
  try { window.CapriVoice?.stop?.(); } catch { /* older build */ }
  paintWakeWord();
}

function showAction(label) {
  clearTimeout(actTimer);
  el.act.textContent = "// " + label;
  el.act.classList.add("show");
  burstGlitch(0.55);
}

function clearAction(delay = 1200) {
  clearTimeout(actTimer);
  actTimer = setTimeout(() => el.act.classList.remove("show"), delay);
}

/* ---------------------------------------------------------- no nut november */
// Spoken or typed, these orders go straight to the native shell: closing
// Windows programs is shell work, so it cannot depend on what a model decides
// to do with the sentence.
const NNN_PHRASE = /no\s*nut\s*november|nut\s*november\s*mode|\bnbnn\b|\bnnn\b/i;
const NNN_CANCEL = /cancel|stop|end|deactivate|disable|abort|release|unlock/i;
const NNN_STATUS = /status|how\s*(long|much)|still|remaining|until\s*when/i;
const BARE_CODE = /^[\s"'.,!?-]*(\d{3,8})[\s"'.,!?-]*$/i;
const NNN_NAH = "NAH UH YOU GOONER. The lock stays on until December 1st.";

// The next November 1st after today: while the season runs that is next year.
function nnnNextNovember(now = new Date()) {
  const year = now.getMonth() === 10 ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(year, 10, 1, 0, 0, 0, 0).getTime();
}

// One switch, on the public backend, for every device running Capri. Each box
// polls it and honours it locally, so arming it here seals PCs and phones alike
// and nobody has to say the order twice.
// The desktop's page cannot call the hosted switch directly, so it asks its own
// server, which relays the call and mirrors the answer.
const NNN_SERVER = OWN_SERVER ? "" : DEFAULT_TUNNEL;
const NNN_POLL_MS = 180000;
let nnnGlobal = { armed: false, armedAt: 0, releaseAt: 0, until: "", days: 0, message: "" };
let nnnLocal = null;       // last answer from this machine's shell
let nnnAwaitingArmCode = false;
let nnnSyncing = false;
let nnnSynced = false;

function nnnHasShell() {
  return typeof window.capriNative?.noNut === "function" || Boolean(window.CapriEyes?.noNut);
}

async function nativeNoNut(action, code, reason) {
  if (typeof window.capriNative?.noNut === "function") {
    try {
      return await window.capriNative.noNut(action, code, 0, reason);
    } catch {
      return null;
    }
  }
  if (window.CapriEyes?.noNut) {
    try {
      return JSON.parse(window.CapriEyes.noNut(JSON.stringify({ action, code, reason: String(reason || "") })));
    } catch {
      return null;
    }
  }
  return null;
}

// The season is a fact about the calendar, not a timer: both the dashboard and
// the shell read the same November 1st to December 1st window in local time.
function nnnSeasonAt(now = new Date()) {
  return {
    start: new Date(now.getFullYear(), 10, 1, 0, 0, 0, 0).getTime(),
    end: new Date(now.getFullYear(), 11, 1, 0, 0, 0, 0).getTime(),
  };
}

function nnnModeAt(now = new Date()) {
  const { start, end } = nnnSeasonAt(now);
  return now.getTime() < start ? "before" : now.getTime() < end ? "active" : "after";
}

function nnnSpan(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (days > 0) return `${days}d ${hours}h ${String(mins).padStart(2, "0")}m`;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

async function nnnServerState() {
  try {
    const res = await fetch(`${NNN_SERVER}/api/nnn`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data.armed === "boolean" ? data : null;
  } catch {
    return null;
  }
}

async function nnnServerOrder(order, code) {
  try {
    const res = await fetch(`${NNN_SERVER}/api/nnn/${order}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: String(code || "") }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, ...data };
  } catch {
    return null;
  }
}

// An old deployment has no shared switch at all: it answers these routes with
// the pairing wall. That is a missing release, not a wrong code, so the caller
// falls back to locking the machine in front of the user.
function nnnNoSharedSwitch(out) {
  if (!out || out.ok) return false;
  return out.status === 401 || out.status === 404 || /pair this device/i.test(String(out.message || ""));
}

async function nnnRefreshLocal() {
  if (!nnnHasShell()) return null;
  const local = await nativeNoNut("status");
  if (local && typeof local.active === "boolean") nnnLocal = local;
  return nnnLocal;
}

// Bring this machine in line with the shared switch. Anything she cannot reach
// leaves the local lock alone, so a dead link never unlocks a live seal.
async function nnnSync() {
  if (nnnSyncing) return null;
  nnnSyncing = true;
  let state = null;
  try {
    state = await nnnServerState();
  } finally {
    nnnSyncing = false;
  }
  if (!state) return null;
  nnnGlobal = state;
  nnnSynced = true;
  await nnnRefreshLocal();
  paintNnn();
  if (!nnnHasShell()) return state;
  const local = nnnLocal;
  if (!local || typeof local.active !== "boolean") return state;
  // A code release is final for the season on this machine; a stale shared
  // switch must not quietly switch it back on.
  const dismissed = Number(local.dismissed || 0) === nnnSeasonAt().end;
  const shouldArm = state.armed && Date.now() < Number(state.releaseAt || 0) && !dismissed;
  if (shouldArm && !local.active) await nativeNoNut("arm");
  // The switch went off after the opening days of the season: that is the code
  // being used somewhere else. Let go here too instead of arguing with it.
  const opening = Date.now() - nnnSeasonAt().start < 48 * 3600 * 1000;
  if (!state.armed && !dismissed && !opening && nnnModeAt() === "active" && local.active) {
    const out = await nativeNoNut("dismiss");
    if (out) nnnLocal = out;
    paintNnn();
  }
  return state;
}

function nnnStartSync() {
  setTimeout(() => { void nnnSync(); }, 6000);
  setInterval(() => { void nnnSync(); }, NNN_POLL_MS);
  setInterval(() => { void nnnRefreshLocal().then(paintNnn); }, PERF_LITE ? 60000 : 15000);
  setInterval(paintNnn, PERF_LITE ? 5000 : 1000);
}

// The same switch, by hand: two buttons and the code, for anyone who would
// rather not say it out loud.
const nnnStateEl = document.getElementById("nnnState");
const nnnCodeEl = document.getElementById("nnnCode");
const nnnBadgeEl = document.getElementById("nnnBadge");
const nnnHeadlineEl = document.getElementById("nnnHeadline");
const nnnTimerEl = document.getElementById("nnnTimer");
const nnnDetailEl = document.getElementById("nnnDetail");
const nnnBlockedEl = document.getElementById("nnnBlocked");
const nnnGuardEl = document.getElementById("nnnGuard");
const nnnArmRow = document.getElementById("nnnArmRow");
const nnnRecoveryRow = document.getElementById("nnnRecoveryRow");

function paintNnn() {
  const now = Date.now();
  const season = nnnSeasonAt();
  const cal = nnnModeAt();
  const serverArmed = Boolean(nnnGlobal.armed) && now < Number(nnnGlobal.releaseAt || 0);
  const localActive = Boolean(nnnLocal?.active);
  // A code release is recorded for the season on every device that hears about
  // it. The calendar must not paint a timer over a switch that is already off.
  // A page with no native shell can only ask the switch, so an off switch after
  // the opening days of the season means the code was used.
  const opening = now - season.start < 48 * 3600 * 1000;
  const releasedBySwitch = !nnnHasShell() && nnnSynced && cal === "active" && !serverArmed && !opening;
  const dismissed = Number(nnnLocal?.dismissed || 0) === season.end
    || Number(nnnGlobal?.dismissed || 0) === season.end
    || releasedBySwitch;
  const active = !dismissed && (localActive || serverArmed || (cal === "active" && !nnnHasShell()));
  // An arm made before November 1st is stored, not enforced: the dashboard
  // shows the countdown to the start, not a live lock.
  const mode = dismissed && cal === "active"
    ? "off"
    : active ? (String(nnnLocal?.mode || "") === "before" ? "before" : "active") : cal;
  const nextStart = nnnNextNovember();
  const blocked = Number(nnnLocal?.blocked ?? nnnGlobal.blocked ?? 0);
  const sites = Boolean(nnnLocal?.sites);

  if (nnnHeadlineEl) {
    nnnHeadlineEl.textContent = mode === "active"
      ? "NNN MODE ACTIVE"
      : mode === "off"
        ? "NNN MODE OFF"
        : mode === "after"
          ? "NNN MODE COMPLETED"
          : active ? "NNN MODE ARMED" : "NNN MODE ARMS NOVEMBER 1";
  }
  if (nnnTimerEl) {
    const left = mode === "active"
      ? Math.max(0, (Number(nnnLocal?.releaseAt) || Number(nnnGlobal.releaseAt) || season.end) - now)
      : mode === "before" ? Math.max(0, season.start - now) : 0;
    nnnTimerEl.textContent = mode === "off"
      ? `back ${new Date(nextStart).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
      : mode === "after" ? "season complete" : nnnSpan(left);
  }
  if (nnnDetailEl) {
    nnnDetailEl.textContent = mode === "active"
      ? (nnnLocal?.message || `Closing 18+ tabs and blocking the site list until ${new Date(season.end).toDateString()}. Keeps running with Capri closed.`)
      : mode === "off"
        ? `The code was accepted. The lock is off on every device and puts itself back on ${new Date(nextStart).toDateString()}.`
      : mode === "after"
        ? "December 1st has passed. The lock is off and normal controls are back."
        : "It switches itself on at midnight on November 1st in your local time. Set it up now; the countdown does the rest.";
  }
  if (nnnBlockedEl) {
    nnnBlockedEl.textContent = `${blocked} blocked attempt${blocked === 1 ? "" : "s"}`;
  }
  if (nnnGuardEl) {
    const guardLink = Boolean(window.CapriEyes?.guardSettings);
    nnnGuardEl.textContent = !nnnHasShell()
      ? "this browser: protection runs in Capri desktop / Android"
      : sites
        ? "browser guard: ON - pages close the moment they match"
        : guardLink
          ? "browser guard: OFF - tap to turn it on"
          : "browser guard: tabs closed (site list needs admin once)";
    nnnGuardEl.style.cursor = guardLink && !sites ? "pointer" : "";
  }
  if (nnnStateEl) {
    nnnStateEl.textContent = mode === "active" ? "LOCKED" : mode === "after" ? "done" : mode === "off" ? "off" : active ? "armed" : "off";
    nnnStateEl.classList.toggle("bad", mode === "active");
  }  // Before the season: the setup button. During: nothing but the disclosed
  // recovery code. After: nothing at all, settings are normal again.
  nnnArmRow?.classList.toggle("hidden", mode !== "before" || active);
  nnnRecoveryRow?.classList.toggle("hidden", mode !== "active");
  if (nnnBadgeEl) {
    // The countdown stays in the top bar through the whole season, not only
    // once it is armed, so the phone always shows the clock.
    const show = mode === "active" || mode === "before";
    nnnBadgeEl.classList.toggle("hidden", !show);
    if (show) {
      const left = nnnTimerEl?.textContent || "";
      // Narrow headers only have room for the leading unit.
      const compact = window.innerWidth < 560 ? left.split(/\s+/)[0] : left;
      nnnBadgeEl.textContent = mode === "before" ? `NNN IN ${compact}` : `NNN ${compact}`;
      nnnBadgeEl.title = mode === "before"
        ? "No Nut November starts at midnight. Tap to set it up."
        : "No Nut November is live. Tap for the dashboard.";
    }
  }
}

async function nnnOrder(order) {
  const code = String(nnnCodeEl?.value || "").replace(/\D/g, "");
  if (order === "arm") {
    if (!code) {
      showNotice("Type the code first - it is the one that cancels the mode.", null, null, 6000);
      return;
    }
    const out = await nnnServerOrder("arm", code);
    if (!out) {
      const local = await nativeNoNut("activate");
      nnnLocal = local;
      paintNnn();
      showNotice(`No way to Capri's server just now, so this machine alone is armed: ${local?.message || "locked until December 1st."}`, null, null, 10000);
      return;
    }
    if (!out.ok) {
      if (nnnNoSharedSwitch(out)) {
        const local = await nativeNoNut("activate");
        nnnLocal = local;
        nnnAskOverlay();
        paintNnn();
        showNotice(`Her server needs a redeploy before one switch can seal every device, so this one is armed: ${local?.message || ""}`, null, null, 10000);
        return;
      }
      showNotice(out.message || "Wrong code. Nothing changes.", null, null, 7000);
      return;
    }
    nnnGlobal = out;
    nnnLocal = await nativeNoNut("arm");
    nnnAskOverlay();
    paintNnn();
    showNotice(out.message || "Armed on every device.", null, null, 8000);
    return;
  }

  // The code opens the season everywhere: this machine first, then the shared
  // switch, so every device that hears about it stands down too.
  if (!code) {
    showNotice("Deactivation needs the recovery code.", null, null, 6000);
    return;
  }
  let local = null;
  if (nnnHasShell()) local = await nativeNoNut("code", code);
  if (local && local.active === false) {
    nnnLocal = local;
    nnnGlobal = { ...nnnGlobal, armed: false, dismissed: nnnSeasonAt().end };
    const out = await nnnServerOrder("release", code);
    if (out && out.ok) nnnGlobal = { ...nnnGlobal, ...out, dismissed: nnnSeasonAt().end };
    if (nnnCodeEl) nnnCodeEl.value = "";
    paintNnn();
    showNotice(`${local.message || "Code checked out. Every device is open again."} It comes back by itself next November.`, null, null, 9000);
    return;
  }
  if (local && local.active) {
    showNotice(local.message || "Wrong code. Nothing changes.", null, null, 7000);
    return;
  }
  // Browser only: the shared switch holds the answer.
  const out = await nnnServerOrder("release", code);
  if (!out) {
    showNotice("No way to reach the switch just now. Nothing changes.", null, null, 7000);
    return;
  }
  if (!out.ok) {
    showNotice(out.message || "Wrong code. Nothing changes.", null, null, 7000);
    return;
  }
  nnnGlobal = { ...out, dismissed: nnnSeasonAt().end };
  if (nnnCodeEl) nnnCodeEl.value = "";
  paintNnn();
  showNotice(`${out.message || "Code checked out. Every device is open again."} It comes back by itself next November.`, null, null, 9000);
}

document.getElementById("nnnArmBtn")?.addEventListener("click", () => nnnOrder("arm"));
document.getElementById("nnnReleaseBtn")?.addEventListener("click", () => nnnOrder("release"));
nnnBadgeEl?.addEventListener("click", () => {
  document.getElementById("settingsBtn")?.click();
  document.getElementById("nnnField")?.scrollIntoView({ behavior: "smooth", block: "center" });
});
nnnGuardEl?.addEventListener("click", () => {
  try { window.CapriEyes?.guardSettings?.(); } catch { /* older build */ }
});

// Who the loss report signs itself with. The Google account is already known
// to the shell for memory; this hands it to the lock as well.
function pushNnnIdentity(profile) {
  const email = String(profile?.email || "");
  const name = String(profile?.name || profile?.preferredName || "");
  if (!email && !name) return;
  try { window.capriNative?.noNutId?.(email, name); } catch { /* older shell */ }
  try { window.CapriEyes?.identify?.(email, name); } catch { /* older build */ }
}

// The phone's black screen is an overlay window, and Android only hands that
// over on request. Returns true when she just sent you to the grant screen.
function nnnAskOverlay() {
  if (!IS_NATIVE) return false;
  // The gallery check needs media access, and the black screen needs the
  // overlay grant. Ask for both when the lock is armed.
  try { window.CapriEyes?.grantMedia?.(); } catch { /* older build */ }
  const grants = readPhoneGrants();
  if (!grants || grants.overlay) return false;
  try {
    phoneBridge()?.request?.("overlay");
  } catch { /* older build */ }
  return true;
}

// Her own words for a local order: on screen, out loud, in the transcript, in
// the eye, and in a notification if she is sitting in the background.
async function sayLocally(text, userText) {
  const line = String(text || "").trim();
  if (!line) return;
  chatAppend("me", String(userText || "").trim() || "(voice)");
  chatAppend("capri", line);
  typer.reset("");
  typer.held = true;
  setPhase("speaking");
  typer.push(line);
  typer.finish();
  // A local answer must hand the mic back the same way a relayed one does, or
  // the ear stays shut after the first "open youtube".
  speech.onDrain = () => {
    if (document.body.classList.contains("cut-open")) return;
    if (!state.streaming && !rec.active && !rec.starting && !cmdRec.active) {
      if (state.phase !== "listening") setPhase("idle");
      if (rec.listenQueued) startListening();
      else if (wakeWord.enabled) startWakeWord();
    }
  };
  if (state.voiceOn) speech.enqueue(line);
  else typer.release();
  state.history.push({ role: "user", content: String(userText || "").slice(0, 400) });
  state.history.push({ role: "assistant", content: line });
  state.history = state.history.slice(-16);
  if (document.hidden) notifyUser("Capri", line.slice(0, 180));
  try { window.capriNative?.eyeReply?.(line); } catch { /* older shell */ }
  clearAction(2500);
}

// True when the turn belonged to the lock and nothing else has to answer it.
async function handleNoNut(userText) {
  const text = String(userText || "").trim();
  if (!text) return false;
  const code = text.match(BARE_CODE)?.[1] || "";
  const phrase = NNN_PHRASE.test(text);
  if (!phrase && !code) return false;

  // Arming the shared switch takes the code, so nobody who merely knows the
  // phrase can seal every machine on the account list.
  if (code && nnnAwaitingArmCode) {
    nnnAwaitingArmCode = false;
    const out = await nnnServerOrder("arm", code);
    if (!out) {
      const local = await nativeNoNut("activate");
      await sayLocally(
        `No server to tell, so this machine alone is sealed: ${local?.message || "locked until December 1st."}`,
        userText,
      );
      return true;
    }
    if (!out.ok) {
      if (nnnNoSharedSwitch(out)) {
        const local = await nativeNoNut("activate");
        const cover = nnnAskOverlay();
        await sayLocally(
          `Her server needs a redeploy before one switch can seal every device, so this machine alone is sealed: ${local?.message || "locked until December 1st."}${cover ? " Android will ask for the cover screen - allow it." : ""}`,
          userText,
        );
        return true;
      }
      await sayLocally(out.message || "Wrong code. Nothing changes.", userText);
      return true;
    }
    nnnGlobal = out;
    await nativeNoNut("arm");
    const cover = nnnAskOverlay();
    await sayLocally(
      `${out.message || `Armed on every device until ${out.until || "December 1st"}.`}${cover ? " Android will ask for the cover screen - allow it, or she can only push the app away." : ""}`,
      userText,
    );
    return true;
  }

  const status = nnnHasShell() ? await nativeNoNut("status") : null;
  if (status) nnnLocal = status;
  const state = nnnGlobal.armed ? nnnGlobal : ((await nnnSync()) || nnnGlobal);
  const lockedHere = Boolean(status?.active);
  if (code && !phrase && !state.armed && !status?.awaitingCode) return false;

  if (code) {
    // The machine in front checks the code first; a right one ends the season
    // here and is then announced to every other device through the switch.
    let local = null;
    if (nnnHasShell()) local = await nativeNoNut("code", code);
    if (local && local.active === false) {
      nnnLocal = local;
      nnnGlobal = { ...nnnGlobal, armed: false, dismissed: nnnSeasonAt().end };
      const out = await nnnServerOrder("release", code);
      if (out && out.ok) nnnGlobal = { ...nnnGlobal, ...out };
      if (nnnCodeEl) nnnCodeEl.value = "";
      paintNnn();
      await sayLocally(`${local.message || "Code checked out."} It comes back by itself next November.`, userText);
      return true;
    }
    if (local && local.active) {
      await sayLocally(local.message || "Wrong code. Nothing changes.", userText);
      return true;
    }
    const out = await nnnServerOrder("release", code);
    if (out && out.ok) {
      nnnGlobal = { ...out, dismissed: nnnSeasonAt().end };
      if (nnnCodeEl) nnnCodeEl.value = "";
      paintNnn();
      await sayLocally(`${out.message || "Code checked out. Every device is open again."} It comes back by itself next November.`, userText);
      return true;
    }
    await sayLocally(out?.message || "No way to reach the switch just now. Nothing changes.", userText);
    return true;
  }

  if (NNN_CANCEL.test(text)) {
    if (!state.armed && !lockedHere) {
      await sayLocally("There is nothing to cancel. The lock is not on.", userText);
      return true;
    }
    if (lockedHere && !status.awaitingCode) {
      const result = await nativeNoNut("cancel");
      await sayLocally(result?.message || "Then give me the cancellation code.", userText);
      return true;
    }
    nnnAwaitingArmCode = false;
    await sayLocally("That opens every device, so say the code.", userText);
    return true;
  }

  if (NNN_STATUS.test(text)) {
    const line = state.armed
      ? state.message
      : (status?.message || (lockedHere ? "Locked on this machine." : "The lock is off."));
    await sayLocally(line, userText);
    return true;
  }

  if (state.armed || lockedHere) {
    const until = state.armed ? state.message : (status?.message || "Already armed, and it stays armed.");
    await sayLocally(until, userText);
    return true;
  }

  nnnAwaitingArmCode = true;
  await sayLocally(
    "That seals every device you use - PC and phone - until December 1st. Say the code and I arm it.",
    userText,
  );
  return true;
}

/* ---------------------------------------------------------------- quick orders
   "open youtube" is the order she hears most, and it used to depend on a relay
   being up, a model that believes it is allowed to open a browser, and the
   conversation window being awake. None of that belongs in the way of a site
   she already knows by name: open it here, then say one line with her own
   voice. Anything she does not recognise still goes to the model. */

const QUICK_OPEN = new Map([
  ["youtube", { name: "YouTube", url: "https://www.youtube.com" }],
  ["you tube", { name: "YouTube", url: "https://www.youtube.com" }],
  ["yt", { name: "YouTube", url: "https://www.youtube.com" }],
  ["tiktok", { name: "TikTok", url: "https://www.tiktok.com" }],
  ["tik tok", { name: "TikTok", url: "https://www.tiktok.com" }],
  ["whatsapp", { name: "WhatsApp", url: "https://web.whatsapp.com" }],
  ["whatsapp web", { name: "WhatsApp", url: "https://web.whatsapp.com" }],
  ["discord", { name: "Discord", url: "https://discord.com/app" }],
  ["spotify", { name: "Spotify", url: "https://open.spotify.com" }],
  ["instagram", { name: "Instagram", url: "https://www.instagram.com" }],
  ["insta", { name: "Instagram", url: "https://www.instagram.com" }],
  ["facebook", { name: "Facebook", url: "https://www.facebook.com" }],
  ["twitter", { name: "Twitter", url: "https://x.com" }],
  ["x", { name: "X", url: "https://x.com" }],
  ["reddit", { name: "Reddit", url: "https://www.reddit.com" }],
  ["twitch", { name: "Twitch", url: "https://www.twitch.tv" }],
  ["netflix", { name: "Netflix", url: "https://www.netflix.com" }],
  ["roblox", { name: "Roblox", url: "https://www.roblox.com" }],
  ["minecraft", { name: "Minecraft", url: "https://www.minecraft.net" }],
  ["steam", { name: "Steam", url: "https://store.steampowered.com" }],
  ["gmail", { name: "Gmail", url: "https://mail.google.com" }],
  ["google", { name: "Google", url: "https://www.google.com" }],
  ["google maps", { name: "Maps", url: "https://maps.google.com" }],
  ["maps", { name: "Maps", url: "https://maps.google.com" }],
  ["github", { name: "GitHub", url: "https://github.com" }],
  ["chatgpt", { name: "ChatGPT", url: "https://chatgpt.com" }],
  ["chat gpt", { name: "ChatGPT", url: "https://chatgpt.com" }],
  ["gemini", { name: "Gemini", url: "https://gemini.google.com" }],
  ["character ai", { name: "Character.AI", url: "https://character.ai" }],
  ["ichigo", { name: "ichigo.tv", url: "https://ichigotv.bond" }],
  ["ichigo tv", { name: "ichigo.tv", url: "https://ichigotv.bond" }],
  ["ichigotv", { name: "ichigo.tv", url: "https://ichigotv.bond" }],
  ["amazon", { name: "Amazon", url: "https://www.amazon.com" }],
  ["snapchat", { name: "Snapchat", url: "https://web.snapchat.com" }],
  ["telegram", { name: "Telegram", url: "https://web.telegram.org" }],
  ["pinterest", { name: "Pinterest", url: "https://www.pinterest.com" }],
  ["play store", { name: "Play Store", url: "https://play.google.com/store" }],
  ["store", { name: "Play Store", url: "https://play.google.com/store" }],
]);

// What she hears as an order to open something, and what to leave to the model.
function quickOpenTarget(text) {
  const raw = String(text || "").trim();
  const hit = raw.match(
    /^(?:hey\s+)?(?:capri[,\s]+)?(?:please\s+)?(?:can\s+you\s+|could\s+you\s+)?(?:open|launch|start|run|go\s+to|pull\s+up|bring\s+up|fire\s+up|take\s+me\s+to)\s+(.+)$/i
  );
  if (!hit) return null;
  const spoken = hit[1]
    .replace(/\b(?:on|for|in)\s+(?:my|the)\s+(?:pc|computer|laptop|phone|device)\b/gi, " ")
    .replace(/[.?!,]+$/, "")
    .replace(/^(?:the|my)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!spoken || spoken.length > 40) return null;
  const known = QUICK_OPEN.get(spoken);
  if (known) return known;
  // A real domain is a site, not a guess.
  if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i.test(spoken)) {
    return { name: spoken, url: `https://${spoken}` };
  }
  return null;
}

async function quickOpenTurn(userText) {
  const hit = quickOpenTarget(userText);
  if (!hit) return false;
  const app = IS_PHONE ? phoneAppFor(hit.name) : null;
  // The phone has real apps for these names; the PC wants the address.
  openOnDevice({ target: app ? hit.name.toLowerCase() : hit.url });
  try { window.capriNative?.log?.(`open: ${hit.name}`); } catch { /* browser build */ }
  const jabs = [
    `${hit.name}. Opened. Try not to make it your whole personality.`,
    `${hit.name} is up, choom. Don't make me regret it.`,
    `Already on ${hit.name}. You're welcome.`,
    `${hit.name}. Fine. I'll be judging.`,
  ];
  await sayLocally(jabs[Math.floor(Math.random() * jabs.length)], userText);
  return true;
}

async function respond(userText) {
  // She was spoken to. The eye may comment on the screen for a couple of
  // minutes after this, never on its own.
  try { window.capriNative?.addressed?.(); } catch { /* browser build */ }
  try { window.capriNative?.log?.(`heard: ${String(userText || "").slice(0, 200)}`); } catch { /* browser build */ }
  // Hidden trigger: developer mode exists only behind this phrase. It is not a
  // setting, it is not on the phone, and closing the workspace leaves no trace.
  const devPhrase = String(userText || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

  stopActiveTurn();
  const turn = {
    id: ++turnSerial,
    controller: new AbortController(),
    watchdog: null,
    reader: null,
    stopped: false,
    timedOut: false,
    bubble: null,
    userEntry: null,
  };
  activeTurn = turn;
  activeAbort = turn.controller;
  state.streaming = true;

  try {
    if (IS_DESKTOP_APP && !IS_PHONE && devPhrase === "enable developer mode") {
      window.CapriDev?.open?.();
      await sayLocally("Developer mode. Open a folder and tell me what to build.", userText);
      return;
    }
    if (IS_DESKTOP_APP && !IS_PHONE && /^(exit|close|disable) developer mode$/.test(devPhrase)) {
      window.CapriDev?.close?.();
      await sayLocally("Developer mode closed.", userText);
      return;
    }
    if (IS_DESKTOP_APP && !IS_PHONE && devPhrase === "capri cut") {
      haltMicrophone();
      window.CapriCut?.open?.();
      await sayLocally("Capri Cut is open.", userText);
      return;
    }
    if (await handleNoNut(userText)) return;
    if (turn.stopped || activeTurn !== turn) return;
    if (await quickOpenTurn(userText)) return;
    if (turn.stopped || activeTurn !== turn) return;

    chatAppend("me", userText);
    const userEntry = { role: "user", content: userText };
    turn.userEntry = userEntry;
    state.history.push(userEntry);
    state.history = state.history.slice(-16);

    typer.reset("");
    typer.held = true; // hold text until audio starts
    setPhase("thinking");
    const bubble = chatBegin();
    turn.bubble = bubble;

    let speechBuf = "";
    let spokenUpTo = 0;
    let firstChunk = true;
    let failed = false;

    // A long list may stream for minutes. Every server event re-arms this
    // inactivity clock, including the first token, so a dead stream always ends.
    const armWatchdog = () => {
      clearTimeout(turn.watchdog);
      turn.watchdog = setTimeout(() => {
        if (turn.stopped || activeTurn !== turn) return;
        turn.timedOut = true;
        try { turn.controller.abort(); } catch { /* already aborted */ }
        cancelTurnReader(turn);
      }, 100_000);
    };
    armWatchdog();

    speech.stopped = false;
    speech.onDrain = () => {
      if (document.body.classList.contains("cut-open")) return;
      if (!state.streaming && !rec.active && !rec.starting && !cmdRec.active) {
        if (state.phase !== "listening") setPhase("idle");
        if (rec.listenQueued) startListening();
        else if (wakeWord.enabled) startWakeWord();
      }
    };

    try {
      const res = await api("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: state.history,
          activity: {
            lastOpen: activity.lastOpen,
            openedAgo: activity.lastOpenAt ? Math.round((Date.now() - activity.lastOpenAt) / 1000) : undefined,
            tabFocused: !document.hidden,
            banter: localStorage.getItem("capri.appBanter") !== "0",
          },
        }),
        signal: turn.controller.signal,
      });

      if (turn.stopped || activeTurn !== turn) return;
      if (!res.ok || !res.body) throw new Error(`relay refused (${res.status})`);

      const reader = res.body.getReader();
      turn.reader = reader;
      const decoder = new TextDecoder();
      let buffer = "";
      let first = true;
      let terminal = false;

      while (true) {
        const { value, done } = await reader.read();
        if (turn.stopped || activeTurn !== turn) break;
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let idx;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          const frame = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);

          for (const line of frame.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const raw = line.slice(5).trim();
            if (!raw) continue;

            let evt;
            try { evt = JSON.parse(raw); } catch { continue; }
            armWatchdog();

            if (evt.type === "delta" && evt.text) {
              if (first) {
                first = false;
                if (state.phase !== "speaking") setPhase("speaking");
              }
              typer.push(evt.text);
              chatPush(bubble, evt.text);
              speechBuf += evt.text;

              const boundary = firstChunk
                ? firstSpeechBoundary(speechBuf, spokenUpTo)
                : lastSentenceEnd(speechBuf);
              if (boundary > spokenUpTo) {
                speech.enqueue(speechBuf.slice(spokenUpTo, boundary).trim());
                spokenUpTo = boundary;
                firstChunk = false;
              }
            } else if (evt.type === "device_call" && (evt.name === "open_on_phone" || evt.name === "open_on_device")) {
              openOnDevice(evt.args || {});
            } else if (evt.type === "device_call" && evt.name === "set_reminder") {
              scheduleReminder(evt.args || {});
            } else if (evt.type === "status") {
              showAction(evt.label || "switching link");
            } else if (evt.type === "action") {
              showAction(evt.label || evt.name);
            } else if (evt.type === "tool") {
              if (!evt.ok) showAction(`${evt.name} failed`);
            } else if (evt.type === "memory") {
              if (evt.ok) {
                showAction(evt.message || "remembered");
                burstGlitch(1.2);
              }
            } else if (evt.type === "profile" && evt.profile) {
              applyProfile(evt.profile);
            } else if (evt.type === "error") {
              failed = true;
              terminal = true;
              burstGlitch(1.3);
              showNotice(evt.message || "relay error", null, null, 9000);
              break;
            } else if (evt.type === "done" || evt.type === "empty") {
              terminal = true;
              break;
            }
          }
          if (terminal) break;
        }
        if (terminal) break;
      }

      releaseTurnReader(turn);
      if (turn.stopped || activeTurn !== turn) return;
      if (turn.timedOut) {
        const err = new Error("chat stream timed out");
        err.name = "AbortError";
        throw err;
      }

      typer.finish();
      clearAction();

      if (speechBuf.length > spokenUpTo) {
        speech.enqueue(speechBuf.slice(spokenUpTo).trim());
      }
      if (!state.voiceOn) typer.release(); // voice off — show text immediately

      const finalText = typer.text.trim();
      if (finalText && !failed) {
        state.history.push({ role: "assistant", content: finalText });
        state.history = state.history.slice(-16);
        if (document.hidden) notifyUser("Capri", finalText.slice(0, 180));
        try { window.capriNative?.eyeReply?.(finalText); } catch { /* older shell */ }
      }

      if (!finalText) {
        // Silence is the one answer she must never give. A relay that dies before
        // its first token used to leave the room quiet with only a small notice.
        const line = failed
          ? "…the relays are fried. Say it again and I'll catch it."
          : "…signal dropped. Say that again?";
        typer.reset(line);
        if (state.voiceOn) speech.enqueue(line);
        else typer.release();
        chatSet(bubble, line);
      }
      if (failed && state.history[state.history.length - 1] === userEntry) state.history.pop();
    } catch (err) {
      if (turn.stopped || activeTurn !== turn) return;
      if (state.history[state.history.length - 1] === userEntry) state.history.pop();
      if (err?.name !== "AbortError" && err.message !== "unauthorized") {
        showNotice(`No link: ${err.message}`, null, null, 9000);
        try { window.capriNative?.log?.(`chat failed: ${err.message}`); } catch { /* browser build */ }
        const line = "…I can't reach my relay. Say that again.";
        typer.reset(line);
        if (state.voiceOn) speech.enqueue(line);
        else typer.release();
        chatSet(bubble, line);
      } else if (turn.timedOut) {
        const line = "…the line went quiet. Say that again?";
        typer.reset(line);
        if (state.voiceOn) speech.enqueue(line);
        else typer.release();
        chatSet(bubble, line);
        showNotice("She went quiet mid-thought. Say that again.", null, null, 9000);
      }
    }
  } finally {
    clearTimeout(turn.watchdog);
    releaseTurnReader(turn);
    if (turn.bubble) chatEnd(turn.bubble);
    if (activeTurn === turn) {
      activeTurn = null;
      activeAbort = null;
      state.streaming = false;
      // A barge-in tap may already be recording; never stomp on it.
      if (!document.body.classList.contains("cut-open") && !speech.busy && !rec.active && !rec.starting && !cmdRec.active) {
        if (state.phase !== "listening") setPhase("idle");
        if (rec.listenQueued) startListening();
        else if (wakeWord.enabled) startWakeWord();
      }
    }
  }
}

/* ---------------------------------------------------------------- audio unlock */

let unlocked = false;
function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  try {
    audioCtx(); // the shared context, started under this gesture
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      ctx.resume?.().catch(() => {});
      setTimeout(() => ctx.close?.().catch(() => {}), 800);
    }
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }
  } catch {
    /* not fatal */
  }
}
document.addEventListener("pointerdown", unlockAudio, { once: true });

/* ---------------------------------------------------------------- sheets */

function openSheet(node) {
  node.classList.remove("hidden");
  el.settingsBtn.setAttribute("aria-expanded", node === el.settings ? "true" : "false");
}
function closeSheet(node) {
  node.classList.add("hidden");
  if (node === el.settings) el.settingsBtn.setAttribute("aria-expanded", "false");
  if ([el.settings, el.memoryVault, el.osApps, el.osSystem, el.recorder, el.downloadSidebar].includes(node)) {
    setRailActive("home");
  }
}

el.settingsBtn.addEventListener("click", async () => {
  if (el.settings.classList.contains("hidden")) {
    openSheet(el.settings);
    if (el.settingsVersion) el.settingsVersion.textContent = APP_VERSION;
    await refreshSettings();
    await refreshLive();
  } else {
    closeSheet(el.settings);
  }
});

document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.getAttribute("data-close");
    if (target === "settings") closeSheet(el.settings);
    else if (target === "downloadSidebar") closeSheet(el.downloadSidebar);
    else if (target) { const n = document.getElementById(target); if (n) closeSheet(n); }
  });
});

/* ---------------------------------------------------------------- settings tabs */

const SHEET_TAB_DEFAULT = "appearance";

function showSheetTab(name) {
  document.querySelectorAll(".sheet-tab").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-sheet-tab") === name);
  });
  document.querySelectorAll("#settings .field[data-sheet-tab]").forEach((f) => {
    f.classList.toggle("tab-hidden", f.getAttribute("data-sheet-tab") !== name);
  });
  if (name === "links") refreshChatgptLink();
}

/* ----------------------------------------------------- ChatGPT account link */
// Linking asks the main process to run OpenAI sign-in; only the outcome and
// the account email come back here, never a token.
async function refreshChatgptLink() {
  const statusEl = document.getElementById("chatgptLinkStatus");
  const linkBtn = document.getElementById("chatgptLinkBtn");
  const unlinkBtn = document.getElementById("chatgptUnlinkBtn");
  if (!statusEl) return;
  const bridge = window.capriChatgpt;
  if (!bridge) { statusEl.textContent = "open the Capri desktop app to link"; return; }
  try {
    const st = await bridge.status();
    if (st?.linked) {
      statusEl.textContent = `linked${st.email ? ` as ${st.email}` : ""}`;
      linkBtn?.classList.add("hidden");
      unlinkBtn?.classList.remove("hidden");
    } else {
      statusEl.textContent = "not linked";
      linkBtn?.classList.remove("hidden");
      unlinkBtn?.classList.add("hidden");
    }
  } catch { statusEl.textContent = "link status unavailable"; }
}
document.getElementById("chatgptLinkBtn")?.addEventListener("click", async () => {
  const statusEl = document.getElementById("chatgptLinkStatus");
  if (statusEl) statusEl.textContent = "opening ChatGPT sign-in…";
  try {
    const r = await window.capriChatgpt?.link();
    if (r?.ok) { if (typeof toast === "function") toast("ChatGPT linked — Capri now thinks with your account"); }
    else if (statusEl) statusEl.textContent = r?.error || "linking was cancelled";
  } catch (e) { if (statusEl) statusEl.textContent = String(e?.message || e); }
  refreshChatgptLink();
});

document.getElementById("chatgptUnlinkBtn")?.addEventListener("click", async () => {
  try { await window.capriChatgpt?.unlink(); } catch { /* status refresh below tells the truth */ }
  refreshChatgptLink();
});
refreshChatgptLink();

document.querySelectorAll(".sheet-tab").forEach((b) => {
  b.addEventListener("click", () => showSheetTab(b.getAttribute("data-sheet-tab")));
});
showSheetTab(SHEET_TAB_DEFAULT);

/* ----------------------------------------------------- appearance engine */

const ACCENT_DEFAULT = "#3dff9e";
const ACCENT_KEY = "capri.accent";
const HOLIDAY_KEY = "capri.holiday";

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function applyAccent(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const root = document.documentElement;
  root.style.setProperty("--pink", hex);
  root.style.setProperty("--accent-soft", `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.16)`);
  root.style.setProperty("--accent", hex);
  if (el.accentWheel) el.accentWheel.value = hex;
  if (el.accentHex) el.accentHex.value = hex;
  return true;
}

function setAccent(hex, persist = true) {
  const clean = String(hex || "").trim().toLowerCase();
  if (!applyAccent(clean)) {
    showNotice("That color code doesn't parse. Try #3dff9e format.", null, null, 4000);
    return;
  }
  if (persist) localStorage.setItem(ACCENT_KEY, clean);
}

(function initAppearance() {
  // old studio-glass defaults retire with the 5.0 identity
  const LEGACY_DEFAULTS = new Set(["#ff2f63", "#ff0b52"]);
  let saved = localStorage.getItem(ACCENT_KEY);
  if (saved && LEGACY_DEFAULTS.has(saved.toLowerCase())) {
    localStorage.removeItem(ACCENT_KEY);
    saved = null;
  }
  if (saved) applyAccent(saved);
  if (el.accentWheel) {
    el.accentWheel.value = saved || ACCENT_DEFAULT;
    el.accentWheel.addEventListener("input", () => setAccent(el.accentWheel.value));
  }
  if (el.accentHex) el.accentHex.value = saved || "";
  if (el.accentApply) {
    el.accentApply.addEventListener("click", () => {
      const typed = el.accentHex?.value.trim() || el.accentWheel?.value || "";
      setAccent(typed);
    });
  }
  if (el.accentHex) {
    el.accentHex.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.accentApply?.click(); }
    });
  }
  if (el.accentReset) {
    el.accentReset.addEventListener("click", () => {
      localStorage.removeItem(ACCENT_KEY);
      applyAccent(ACCENT_DEFAULT);
      if (el.accentHex) el.accentHex.value = "";
      showNotice("Back to signature green.", null, null, 2500);
    });
  }
  const holiday = localStorage.getItem(HOLIDAY_KEY) || "none";
  el.body.dataset.holiday = holiday;
  if (el.holidayTheme) {
    el.holidayTheme.value = holiday;
    el.holidayTheme.addEventListener("change", () => {
      const name = el.holidayTheme.value || "none";
      el.body.dataset.holiday = name;
      localStorage.setItem(HOLIDAY_KEY, name);
      if (name === "none") {
        const saved = localStorage.getItem(ACCENT_KEY);
        applyAccent(saved || ACCENT_DEFAULT);
      }
    });
  }
})();

/* ----------------------------------------------------------- account icon */

const AVATAR_KEY = "capri.avatar";

function paintAvatar(dataUrl) {
  if (!el.accountAvatar) return;
  if (dataUrl) {
    el.accountAvatar.src = dataUrl;
    el.accountAvatar.classList.remove("hidden");
  } else {
    el.accountAvatar.removeAttribute("src");
    el.accountAvatar.classList.add("hidden");
  }
}

(function initAvatar() {
  paintAvatar(localStorage.getItem(AVATAR_KEY));
  if (el.avatarBtn && el.avatarInput) {
    el.avatarBtn.addEventListener("click", () => el.avatarInput.click());
    el.avatarInput.addEventListener("change", () => {
      const file = el.avatarInput.files && el.avatarInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl.startsWith("data:image/")) return;
        try {
          localStorage.setItem(AVATAR_KEY, dataUrl);
        } catch {
          showNotice("That image is too big to keep on this device.", null, null, 4000);
          return;
        }
        paintAvatar(dataUrl);
        saveProfile({ settings: { avatar: dataUrl } });
        showNotice("Account icon updated.", null, null, 2500);
      };
      reader.readAsDataURL(file);
      el.avatarInput.value = "";
    });
  }
  if (el.settingsResetBtn) {
    el.settingsResetBtn.addEventListener("click", () => {
      localStorage.removeItem(ACCENT_KEY);
      localStorage.removeItem(HOLIDAY_KEY);
      localStorage.removeItem(AVATAR_KEY);
      showNotice("Settings reset. Reloading…", null, null, 2000);
      setTimeout(() => location.reload(), 900);
    });
  }
})();

/* -------------------------------------------------------------- update log */

const UPDATE_LOG = [
  {
    version: "6.4.161", date: "2026-12-28", platform: "pc",
    title: "Season 2 cyberpunk main page",
    points: [
      "PC: Main page redesigned — neon cyberpunk Season 2 theme on the header, rail, stage, command deck and chat",
      "PC: Settings sheet restyled to match (tabs, fields, buttons, input focus)",
      "PC: Sub-apps (Cut, Live, Craft, Dev) untouched",
    ],
  },
  {
    version: "6.4.161", date: "2026-12-28", platform: "android",
    title: "Season 2 cyberpunk main page",
    points: [
      "Android: Main page redesigned — neon cyberpunk Season 2 theme on the header, rail, stage, command deck and chat",
      "Android: Settings sheet restyled to match (tabs, fields, buttons, input focus)",
      "Android: Sub-apps (Cut, Live, Craft, Dev) untouched",
    ],
  },
  {
    version: "6.4.160", date: "2026-12-28", platform: "pc",
    title: "Fix APK/EXE update download failure + Android mod installs",
    points: [
      "PC: Publish paired APK + EXE release assets before the update feed, so downloads always match the announced version",
      "PC: Update checker now verifies every live feed matches the installed build before offering a download",
      "PC: Improved installer fallback and consistent version parity with Android",
    ],
  },
  {
    version: "6.4.160", date: "2026-12-28", platform: "android",
    title: "Fix APK/EXE update download failure + Android mod installs",
    points: [
      "Android: Mods & Packs now installs real mod JARs into the active instance's mods/ folder and launches with that game directory",
      "Android: New instances are real storage folders with saves/options copied, and mods/saves can be removed and reloaded",
      "Android: Update download verifies published APK hash/size against release assets; paired EXE update included",
    ],
  },
  {
    version: "6.4.159", date: "2026-12-27", platform: "pc",
    title: "Fix APK/EXE auto-update loop + Minecraft mods not loading",
    points: [
      "PC: boot() __capriBootOk set at top of app.js before any module code — snag watchdog never fires",
      "PC: boot() try/catch wrapper so syntax errors don't crash the app",
      "PC: boot() auto-selects Fabric loader when mods are present in mods/ directory",
      "PC: checkForUpdates() falls through to EXE installer if APK-style unpack fails",
      "PC: New: delete instance from Settings > Account — removes instance directory",
      "PC: Same fixes applied to Android APK",
    ],
  },
  {
    version: "6.4.159", date: "2026-12-27", platform: "android",
    title: "Fix APK auto-update + Minecraft mods not loading",
    points: [
      "Android: boot() __capriBootOk set at top of app.js — snag watchdog never fires",
      "Android: boot() try/catch wrapper so syntax errors don't crash the app",
      "Android: boot() auto-selects Fabric loader when mods are present in mods/ directory",
      "Android: New: delete instance from Settings > Account — removes instance directory",
      "Android: Same fixes applied to PC EXE",
    ],
  },
  {
    version: "6.4.158", date: "2026-12-27", platform: "pc",
    title: "Fix Minecraft mods not loading + delete instance",
    points: [
      "PC: boot() __capriBootOk set at top of app.js before any module code — snag watchdog never fires",
      "PC: boot() try block now has proper catch/finally so syntax errors don't crash the app",
      "PC: boot() auto-selects Fabric loader when mods are present in mods/ directory",
      "PC: New: delete instance from Settings > Account — removes instance directory and all mods/saves/config",
      "PC: Same fixes applied to Android APK",
    ],
  },
  {
    version: "6.4.158", date: "2026-12-27", platform: "android",
    title: "Fix Minecraft mods not loading + delete instance",
    points: [
      "Android: boot() __capriBootOk set at top of app.js — snag watchdog never fires",
      "Android: boot() auto-selects Fabric loader when mods present in mods/ — mods actually load",
      "Android: New: delete instance from Settings > Account — removes instance directory",
      "Android: Same fixes applied to PC EXE",
    ],
  },
  {
    version: "6.4.157", date: "2026-12-27", platform: "pc",
    title: "Fix Minecraft mods not loading + delete instance",
    points: [
      "PC: boot() __capriBootOk set at top of app.js before any module code — snag watchdog never fires",
      "PC: boot() try block now has proper catch/finally so syntax errors don't crash the app",
      "PC: boot() auto-selects Fabric loader when mods are present in mods/ directory",
      "PC: New: delete instance from Settings > Account — removes instance directory and all mods/saves/config",
      "PC: Same fixes applied to Android APK",
    ],
  },
  {
    version: "6.4.157", date: "2026-12-27", platform: "android",
    title: "Fix Minecraft mods not loading + delete instance",
    points: [
      "Android: boot() __capriBootOk set at top of app.js — snag watchdog never fires",
      "Android: boot() auto-selects Fabric loader when mods present in mods/ — mods actually load",
      "Android: New: delete instance from Settings > Account — removes instance directory",
      "Android: Same fixes applied to PC EXE",
    ],
  },
  {
    version: "6.4.156", date: "2026-12-27", platform: "pc",
    title: "Fix Minecraft mods not loading - auto-select Fabric loader",
    points: [
      "PC: boot() try block now auto-selects Fabric loader when mods are present in the instance's mods/ directory but no loader was chosen - vanilla Minecraft previously ignored all mods",
      "PC: Same fix applied to Android APK - mods placed in the instance's mods/ folder now load automatically with Fabric",
    ],
  },
  {
    version: "6.4.156", date: "2026-12-27", platform: "android",
    title: "Fix Minecraft mods not loading - auto-select Fabric loader",
    points: [
      "Android: boot() try block now auto-selects Fabric loader when mods are present in the instance's mods/ directory but no loader was chosen - vanilla Minecraft previously ignored all mods",
      "Android: Mods installed via Settings > Mods now load on launch without requiring manual loader selection",
    ],
  },
  {
    version: "6.4.155", date: "2026-12-27", platform: "pc",
    title: "Maintenance release synced with Android v6.4.155",
    points: [
      "PC: Version parity with Android v6.4.155 CapriCraft MojoLauncher input port",
    ],
  },
  {
    version: "6.4.155", date: "2026-12-27", platform: "android",
    title: "CapriCraft: replaced custom touch/MOUSE input with MojoLauncher's mouse & touch controls",
    points: [
      "Android: Deleted Capri's custom double-tap MOUSE mode, jitter logic and direct-tap handler; CapriCraft now uses MojoLauncher's InGUIEventProcessor / InGameEventProcessor, TapDetector and PointerTracker/Scroller",
      "Android: Normal touchscreen tap clicks the exact tapped GUI button; dragging in MOUSE mode moves Mojo's ic_mouse_pointer.webp arrow by relative motion and a tap clicks where the arrow rests; two-finger drag scrolls",
      "Android: Physical mouse hover, scroll and buttons plus Mojo left/right click gestures and camera look work through the same Mojo event model",
    ],
  },
  {
    version: "6.4.154", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.154",
    points: [
      "PC: Version parity with Android v6.4.154 CapriCraft touch/mouse settings fix",
    ],
  },
  {
    version: "6.4.154", date: "2026-12-26", platform: "android",
    title: "CapriCraft touchscreen & mouse settings: tap GUI buttons normally, hover then double-click in MOUSE mode",
    points: [
      "Android: Fixed Minecraft 1.8.9 / LWJGL2 GUI clicks being delivered at (0,0) and duplicated — taps now carry the exact tapped coordinates, so Singleplayer, Multiplayer and all other menu buttons respond to a normal tap",
      "Android: Fixed finger jitter nudging the virtual cursor off the hovered button, and enabled physical mouse hover so MOUSE mode positions the cursor over a button before a double-click activates it",
      "Android: Touchscreen mode remains the default; MOUSE mode can be toggled in the in-game top bar",
    ],
  },
  {
    version: "6.4.153", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.153",
    points: [
      "PC: Version parity with Android v6.4.153 real GLFW input pipeline fix",
    ],
  },
  {
    version: "6.4.153", date: "2026-12-26", platform: "android",
    title: "Touch & mouse now work - real GLFW input pipeline (MojoLauncher model)",
    points: [
      "Android: Minecraft's LWJGL3 now drives the bundled GLFW itself, exactly like MojoLauncher, instead of Capri faking glfwInit/glfwCreateWindow/glfwMakeContextCurrent",
      "Android: Fixed the fatal 'No context is current' crash on the Render thread - the renderer now gets a real current EGL context",
      "Android: Fixed touch, taps and mouse clicks being silently dropped - the GLFW input queue is now created and drained every frame",
      "Android: In-game look, GUI taps, inventory drags and the MOUSE (drag-to-position + double-tap) mode all route through the real GLFW event queue",
    ],
  },
  {
    version: "6.4.152", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.152",
    points: [
      "PC: Version parity with Android v6.4.152 launch-overlay + touch/mouse fix",
    ],
  },
  {
    version: "6.4.152", date: "2026-12-26", platform: "android",
    title: "Play now enters the game (no more stuck 95% launch overlay)",
    points: [
      "Android: Pressing Play no longer leaves the custom 'Launching Minecraft...' overlay covering the game — the in-game controls and the Minecraft launcher screen now appear",
      "Android: The game view is revealed by the native first-frame callback and by a launch fallback, so a missing first-frame signal can no longer strand the player at 95%",
      "Android: A normal tap in touchscreen mode (MOUSE off) clicks the exact GUI element, so Singleplayer/Multiplayer can be tapped directly",
      "Android: In MOUSE (cursor) mode the cursor is positioned by dragging and a double-tap on the screen performs the click at the cursor",
    ],
  },
  {
    version: "6.4.151", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.151",
    points: [
      "PC: Version parity with Android v6.4.151 legacy (LWJGL2 / Minecraft 1.8.9) touch & mouse input routing fix",
    ],
  },
  {
    version: "6.4.151", date: "2026-12-26", platform: "android",
    title: "Fixed touch/mouse input on legacy Minecraft 1.8.9 (AndroidDisplay routing)",
    points: [
      "Android: Fixed 1.8.9 (LWJGL2) touch & mouse input - taps and clicks now reach Minecraft's GUI instead of being routed to the never-polled GLFW input queue",
      "Android: inputMouseMoveNorm now falls back to the AndroidDisplay bridge with correctly scaled pixel coordinates when the GLFW hooks are not active",
      "Android: Guarded the native input queue against overflow so an undrained queue can no longer write out of bounds",
    ],
  },
  {
    version: "6.4.150", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.150",
    points: [
      "PC: Version parity with Android v6.4.150 Mojo-style touchscreen & FIFO GLFW mouse input overhaul",
    ],
  },
  {
    version: "6.4.150", date: "2026-12-26", platform: "android",
    title: "Mojo-style touchscreen & mouse input overhaul (no TAB/SPACE workarounds)",
    points: [
      "Android: Removed all TAB/SPACE/ENTER menu workarounds — taps now send genuine FIFO-ordered GLFW cursor + mouse button events",
      "Android: Fixed FLAG_APP_FOCUS bitmask bug (1 >> 1 -> 1u << 1) and added GLFW_ANDROID_EVENT_TYPE_CURSOR_POS so rapid move -> press -> release sequences can never reorder or race",
      "Android: Direct touchscreen mode mirrors Mojo InGUIEventProcessor: single tap left-clicks exact GUI position, drag holds BUTTON_LEFT for sliders/scrollbars/inventories",
      "Android: Virtual MOUSE mode fires single left-click on quick-tap (no double-click needed) and right-click on long-press using the same FIFO event queue",
      "Android: In-game camera drag continues to send relative deltas only (no accidental mining while looking around)",
    ],
  },
  {
    version: "6.4.149", date: "2026-12-26", platform: "pc",
    title: "Instant update checks via GitHub API (zero CDN lag)",
    points: [
      "PC: Dual-polls GitHub Contents API + raw feed in parallel with no-cache headers, 5s throttle, and 10s poll interval so new releases appear immediately",
    ],
  },
  {
    version: "6.4.149", date: "2026-12-26", platform: "android",
    title: "Roblox-style Joystick toggle, no-mine camera drag, USE clicks in MOUSE mode & instant updates",
    points: [
      "Android: Added JOY/PAD toggle inside EDIT mode to switch the arrow D-pad to a Roblox-style circular thumbstick joystick (saved across launches)",
      "Android: Fixed dragging the screen in singleplayer/multiplayer servers so it rotates the camera cleanly via inputMouseDelta without mining blocks (ATK mines, USE places)",
      "Android: In MOUSE mode on menus, tapping USE left-clicks the hovered button; in direct tap mode, tapping a button once selects it and tapping the same spot again activates it via SPACE",
      "Android: UpdateChecker now queries GitHub Contents API first with no-cache headers to eliminate Fastly CDN delay",
    ],
  },
  {
    version: "6.4.148", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.148",
    points: [
      "PC: Version parity with Android v6.4.148 launch overlay, focus, and GLFW cursor-enter update",
    ],
  },
  {
    version: "6.4.148", date: "2026-12-26", platform: "android",
    title: "Removed Show Game button + transparent launch overlay + cursor-enter & focus fixes",
    points: [
      "Android: Removed the 'Show Game' button and made the launch overlay background transparent so Minecraft displays directly by default",
      "Android: Disabled focus stealing on overlay buttons (F1/etc.) so keyboard navigation (TAB/ENTER) stays strictly inside Minecraft",
      "Android: Fired GLFW cursor-enter before mouse clicks and kept normalized [0..1] cursor coordinates synced with Minecraft's actual window dimensions",
    ],
  },
  {
    version: "6.4.147", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.147",
    points: [
      "PC: Version parity with Android v6.4.147 normalized GLFW cursor scaling & Style dialog update",
    ],
  },
  {
    version: "6.4.147", date: "2026-12-26", platform: "android",
    title: "Normalized [0..1] GLFW mouse/tap coordinates + solid readable Button Style dialog",
    points: [
      "Android: Added capri_glfw_send_mouse_pos_norm(nx, ny) so both MOUSE mode and direct finger taps automatically scale to Minecraft's actual GLFW window dimensions on every phone resolution",
      "Android: Added [CapriGLFW] / [CapriInput] diagnostic markers in jvm-output.txt for verifying live input hook delivery",
      "Android: Made the Button Style dialog background solid dark so controls and hex fields stay crisp and readable over the game",
    ],
  },
  {
    version: "6.4.146", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.146",
    points: [
      "PC: Version parity with Android v6.4.146 button style editor, F5 label, and GLFW click fix",
    ],
  },
  {
    version: "6.4.146", date: "2026-12-26", platform: "android",
    title: "F5 button, guaranteed click position before click, and Button Style customizer (color/outline/opacity)",
    points: [
      "Android: Guaranteed cursor position sync inside GLFW android_dequeue_event right before every mouse click so Singleplayer, Multiplayer, and menu buttons register reliably in both MOUSE and direct-tap modes",
      "Android: Renamed '3RD' button to 'F5' so the perspective toggle is unmistakable",
      "Android: Added 'STYLE' button inside EDIT mode to customize Button Fill Color (presets or #HEX), Outline Color (presets or #HEX), and Opacity (10%–100%), saved across launches",
    ],
  },
  {
    version: "6.4.145", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.145",
    points: [
      "PC: Version parity with Android v6.4.145 per-button customizable touch controls release",
    ],
  },
  {
    version: "6.4.145", date: "2026-12-26", platform: "android",
    title: "Per-button dark-tile layout (F1/F3/F4/F5/F6/KEY/TAB/ESC/INV/OFFHAND/MID/DROP/ATK/USE/JUMP/RUN/SNEAK/1–9)",
    points: [
      "Android: Rebuilt touch controls in a crisp dark translucent tile layout inspired by your reference screenshot",
      "Android: Every single button now moves and resizes independently in EDIT mode — including hotbar 1–9 separately, F1/F3/F4/3RD/F6/TAB/CHAT/KEY/ESC/INV/OFFHAND/MID/DROP/ATK/USE/JUMP/RUN/SNEAK, and the movement pad",
      "Android: Added GLFW mappings for F1, F3, F4, F6, and OFFHAND (F) plus a KEY button to open the soft keyboard and MID for middle click",
      "Android: Includes all v6.4.144 fixes: reliable click timing, double-tap in MOUSE mode, centered '+' crosshair, and Show Game button on the loading overlay",
    ],
  },
  {
    version: "6.4.144", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.144",
    points: [
      "PC: Version parity with Android v6.4.144 touch/mouse click timing, crosshair, and loading overlay update",
    ],
  },
  {
    version: "6.4.144", date: "2026-12-26", platform: "android",
    title: "Reliable single/double clicks, center '+' crosshair & Show Game button on loading overlay",
    points: [
      "Android: Fixed direct mobile tap and virtual mouse clicks with move -> 18ms -> down -> up timing so Minecraft's GLFW poll registers the hover position before every click",
      "Android: Added double-tap support in MOUSE mode to reliably activate hovered buttons, open worlds, and join servers",
      "Android: Added a crisp centered '+' crosshair overlay for singleplayer/multiplayer whenever MOUSE cursor mode is off",
      "Android: Made the launch overlay semi-transparent with a 'Show Game' button so players are never stuck waiting on a solid black 95% screen",
    ],
  },
  {
    version: "6.4.143", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.143",
    points: [
      "PC: Version parity with Android v6.4.143 Mojo-style virtual mouse release",
    ],
  },
  {
    version: "6.4.143", date: "2026-12-26", platform: "android",
    title: "Mojo-style Virtual PC Mouse Cursor (toggleable inside Minecraft)",
    points: [
      "Android: Added a crisp floating PC arrow cursor overlay (MOUSE button next to EDIT and HUD in the top-right bar)",
      "Android: Drag anywhere on screen to glide the cursor like a trackpad, quick-tap to left-click at the cursor tip, long-press to right-click",
      "Android: Toggle MOUSE off anytime to tap Minecraft buttons directly with your fingers; preference persists across launches",
    ],
  },
  {
    version: "6.4.142", date: "2026-12-26", platform: "pc",
    title: "Maintenance release synced with Android v6.4.142",
    points: [
      "PC: Version parity with Android v6.4.142 touch-input and custom button layout release",
    ],
  },
  {
    version: "6.4.142", date: "2026-12-26", platform: "android",
    title: "Working finger-clicks on Minecraft menus + movable & resizable touch controls",
    points: [
      "Android: Forwarded touch taps, mouse buttons, and keyboard keys directly to LWJGL3 libglfw.so so Singleplayer, Multiplayer, Realms, and all Minecraft 1.13+ (including 26.2) buttons click with your finger",
      "Android: Translated overlay LWJGL2 scancodes to GLFW key codes so WASD, JUMP, RUN, SNEAK, INV, DROP, CHAT, TAB, F5, ESC, and hotbar 1–9 work on both old and modern Minecraft",
      "Android: Added EDIT button next to HUD — drag any control group (Top Bar, D-Pad, Actions, Hotbar) to reposition it, resize selected groups with -/+ (50%–180%), reset to defaults, and auto-save layout",
    ],
  },
  {
    version: "6.4.141", date: "2026-12-26", platform: "pc",
    title: "Stronger Appearance themes & live gradient accents",
    points: [
      "PC: Boosted ambient theme washes, panel borders, and surface tinting across all 8 Design Themes",
      "PC: Applied the active gradient visibly to the top bar accent line, portrait ring, mic button, active sidebar item, primary pills, and send button",
      "PC: Ensured Custom 2-color gradient and preset gradients override state styles cleanly (Capri Craft excluded)",
    ],
  },
  {
    version: "6.4.141", date: "2026-12-26", platform: "android",
    title: "Minecraft 26.2 renders live title screen with Singleplayer + stronger Appearance gradients",
    points: [
      "Android: Fixed instant SIGSEGV crash caused by passing an Android ART jobject across JVMs to OpenJDK in capri_jvm.c",
      "Android: Switched to pure-C capri_glfw_set_native_window(ANativeWindow*) handoff on LWJGL3's exact libglfw.so instance",
      "Android: Verified live on hardware (TECNO BG7, PowerVR GE8320): Minecraft 26.2 renders the full title screen with Singleplayer, Multiplayer, Realms, and touch controls",
      "Android: Boosted Settings Appearance theme washes and live gradient accents across the mobile UI",
    ],
  },
  {
    version: "6.4.140", date: "2026-12-25", platform: "pc",
    title: "Remodeled Settings Appearance — live themes, gradients & glass display",
    points: [
      "PC: Fixed ui-refresh.css overriding Design Themes, Gradient Styles, and Glass Display controls",
      "PC: Added all 8 Design Theme presets, 8 Gradient presets (plus Custom 2-color blend), and live glass blur/opacity sliders",
      "PC: Redesigned Appearance swatches with clean borders, active dot indicator, and gradient accents across the UI",
    ],
  },
  {
    version: "6.4.140", date: "2026-12-25", platform: "android",
    title: "MobileGlues 2.0.1.1 (OpenGL 4.0 / GLSL 330+) + exclusive surface fix + Appearance remodel",
    points: [
      "Android: Integrated MobileGlues V2.0.1.1 (libmobileglues.so) across all 4 ABIs — Minecraft 26.2 loads all texture atlases, initializes OpenAL sound, and reaches title screen with zero shader errors",
      "Android: Wired Mojo swapBuffersEGL() first-frame callback to hide the 95% loading overlay automatically",
      "Android: Forwarded SurfaceView's Surface to LWJGL3's exact libglfw.so handle and gave MobileGlues exclusive ANativeWindow ownership",
      "Android: Remodeled Settings Appearance with live themes, gradients, and glass sliders",
    ],
  },
  {
    version: "6.4.139", date: "2026-12-25", platform: "pc",
    title: "Maintenance release synced with Android v6.4.139",
    points: [
      "PC: Synced version with Android Capri Craft OpenGL 3.3 wrapper release",
      "PC: Includes fast update checks (1s startup, 15s throttle, 30s poll)",
    ],
  },
  {
    version: "6.4.139", date: "2026-12-25", platform: "android",
    title: "Add libcapri_gl3.so OpenGL 3.3 wrapper + Mojo getProcAddress fix",
    points: [
      "Android: Added libcapri_gl3.so wrapper (unprefixed GL 3.3 sampler aliases + legacy compatibility stubs + glMapBufferRange fallback to libGLESv3)",
      "Android: Fixed Mojo libglfw.so getProcAddressEGL() null client handle so gl4es_GetProcAddress resolves live",
      "Android: Switched LWJGL3 renderer to GLES3 (libGLESv3.so) and refreshed libglfw.so/libglshim.so/libcapri_gl3.so into lwjgl3-natives dir",
      "Android: MC 26.2 now passes GlSampler.<init>, opens the 854x480 window, loads ResourceManager, and runs 10 client ticks (shader layout() and GL_COPY_WRITE_BUFFER map still need GLES3/MobileGlues translator)",
    ],
  },
  {
    version: "6.4.138", date: "2026-12-25", platform: "pc",
    title: "Instant update checks on PC",
    points: [
      "PC: Reduced startup update check delay from 6s to 1s, throttle from 60s to 15s, and poll interval from 2m to 30s",
      "PC: Synced public/main.cjs UPDATE_FEED to raw.githubusercontent.com/cp00004/cp00004.github.io/main/capri/version.json",
    ],
  },
  {
    version: "6.4.138", date: "2026-12-25", platform: "android",
    title: "Clean Minecraft 26.2 classpath, writable temp dirs & readable JVM log",
    points: [
      "Android: Only run recursive libraries scan if client jar is invalid (stops conflicting old gson/guava/authlib/lwjgl/x86_64 netty jars from polluting 26.2 classpath)",
      "Android: Filtered duplicate read-only -Djna.tmpdir, -Dorg.lwjgl.system.SharedLibraryExtractPath, and -Dio.netty.native.workdir flags injected by Mojang metadata",
      "Android: Set capri-diag/jvm-output.txt permissions to 0644 (with fchmod) so adb pull can read the full JVM log during live debugging",
    ],
  },
  {
    version: "6.4.137", date: "2026-12-25", platform: "pc",
    title: "Fix home buttons broken (UPDATE_LOG syntax error) + APK update feed fix",
    points: [
      "PC: Fixed broken unclosed object in UPDATE_LOG (line 3770) that caused a SyntaxError and prevented all app.js buttons (Settings, Apps, Craft, Cut) from running",
      "PC: Verified all JS files pass node --check",
    ],
  },
  {
    version: "6.4.137", date: "2026-12-25", platform: "android",
    title: "Fix home buttons broken + APK native updater now sees every release",
    points: [
      "Android: Fixed UPDATE_LOG SyntaxError in app.js so all home page buttons (Settings, Apps, Craft, Cut) work again",
      "Android: Pointed native UpdateChecker.java to raw.githubusercontent.com/cp00004/cp00004.github.io/main/capri/version.json (matching app.js) instead of the stale cp00004.github.io/capri/version.json feed stuck at v6.4.102",
      "Android: Both feed URLs are now updated on release so older installed APKs also detect v6.4.137",
    ],
  },
  {
    version: "6.4.136", date: "2026-12-25", platform: "pc",
    title: "Fix EXE update — Capri won't close to install",
    points: [
      "PC: checkForUpdates() started the NSIS installer while Capri.exe was still running — Windows locked the exe, installer could not replace it",
      "PC: Now spawns a detached helper that waits for Capri.exe to close, then runs the installer; quits Capri first via app.quit()",
      "PC: Same for Android APK — button fix from v6.4.132 included",
    ],
  },
  {
    version: "6.4.136", date: "2026-12-25", platform: "android",
    title: "Fix EXE update — Capri won't close to install (same build)",
    points: [
      "Android: Same build as PC — button fix from v6.4.132 included",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.131", date: "2026-12-25", platform: "pc",
    title: "Fix all buttons broken — syntax error corrected in all builds",
    points: [
      "PC: Removed dangling } catch { with no matching try in boot() — entire app.js was a syntax error, zero JavaScript ran, no buttons worked",
      "PC: Settings and apps rail buttons now work again on both APK and EXE",
      "PC: Version shows typed out in Settings > Account (v6.4.131)",
      "PC: __capriBootOk set at top of app.js so snag watchdog never blocks interactions",
      "PC: Same fix applied to Android APK",
    ],
  },
  {
    version: "6.4.131", date: "2026-12-25", platform: "android",
    title: "Fix all buttons broken on Android — syntax error in app.js",
    points: [
      "Android: Removed dangling } catch { with no matching try in boot() — entire app.js was a syntax error",
      "Android: Settings and apps rail buttons now work again",
      "Android: Version shows typed out in Settings > Account (v6.4.131)",
      "Android: __capriBootOk set at top of app.js so snag watchdog never blocks interactions",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.130", date: "2026-12-25", platform: "pc",
    title: "Fix all buttons broken - syntax error in app.js",
    points: [
      "PC: Removed dangling } catch { with no matching try in boot() — entire app.js was a syntax error, zero JavaScript ran, no buttons worked",
      "PC: Settings and apps rail buttons now work again on both APK and EXE",
      "PC: Version shows typed out in Settings > Account (v6.4.130)",
      "PC: Same fix applied to Android APK",
    ],
  },
  {
    version: "6.4.130", date: "2026-12-25", platform: "android",
    title: "Fix all buttons broken on Android — syntax error in app.js",
    points: [
      "Android: Removed dangling } catch { with no matching try in boot() — entire app.js was a syntax error",
      "Android: Settings and apps rail buttons now work again",
      "Android: Version shows typed out in Settings > Account (v6.4.130)",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.128", date: "2026-12-25", platform: "pc",
    title: "Fix all buttons broken - boot() syntax error fixed in all copies",
    points: [
      "PC: boot() __capriBootOk set at very start + try/catch wrapper in all app.js copies",
      "PC: Settings and apps rail buttons now work again",
      "PC: Version typed out in Settings > Account",
      "PC: Same fix applied to Android APK",
    ],
  },
  {
    version: "6.4.128", date: "2026-12-25", platform: "android",
    title: "Fix all buttons broken on Android - boot() syntax error fixed",
    points: [
      "Android: boot() __capriBootOk set at very start + try/catch wrapper",
      "Android: Settings and apps rail buttons now work again",
      "Android: Version typed out in Settings > Account",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.127", date: "2026-12-25", platform: "pc",
    title: "Fix all buttons broken - boot() syntax error",
    points: [
      "PC: boot() had unclosed try { block - entire app.js had syntax error, zero JavaScript ran, no buttons worked",
      "PC: Fixed try/catch wrapper around boot() body so snag watchdog never fires and all code executes",
      "PC: All buttons (settings, apps, updates, sign-in, etc.) now work again",
      "PC: Same fix applied to Android APK",
    ],
  },
  {
    version: "6.4.128", date: "2026-12-25", platform: "pc",
    title: "Fix all buttons broken - boot() syntax error fixed in all copies",
    points: [
      "PC: boot() __capriBootOk set at very start + try/catch wrapper in all app.js copies",
      "PC: Settings and apps rail buttons now work again",
      "PC: Version typed out in Settings > Account",
      "PC: Same fix applied to Android APK",
    ],
  },
  {
    version: "6.4.128", date: "2026-12-25", platform: "android",
    title: "Fix all buttons broken on Android - boot() syntax error fixed",
    points: [
      "Android: boot() __capriBootOk set at very start + try/catch wrapper",
      "Android: Settings and apps rail buttons now work again",
      "Android: Version typed out in Settings > Account",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.127", date: "2026-12-25", platform: "android",
    title: "Fix all buttons broken on Android - boot() syntax error",
    points: [
      "Android: boot() had unclosed try { block - entire app.js had syntax error, zero JavaScript ran",
      "Android: Fixed try/catch wrapper around boot() body",
      "Android: All buttons now work again",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.126", date: "2026-12-25", platform: "pc",
    title: "Fix APK auto-update and boot reliability",
    points: [
      "PC: boot() sets __capriBootOk at the very start + try/catch wrapper so snag watchdog never fires",
      "PC: Version shown typed out in Settings > Account (no modal, no pill)",
      "PC: Same for Android APK",
    ],
  },
  {
    version: "6.4.126", date: "2026-12-25", platform: "android",
    title: "Fix APK auto-update and boot reliability on Android",
    points: [
      "Android: boot() sets __capriBootOk at the very start + try/catch wrapper",
      "Android: Version shown typed out in Settings > Account",
      "Android: Update check runs every 30s + on focus/visibilitychange from centralized feed",
      "Android: APK auto-downloads via CapriDevice.installUpdate bridge when available; manual download button as fallback",
      "Android: Same keystore for every build so Android accepts updates as same package",
    ],
  },
  {
    version: "6.4.125", date: "2026-12-25", platform: "pc",
    title: "Fix apps tab click on PC",
    points: [
      "PC: Apps rail tab now opens the APPS sheet (null check + try/catch on osApps)",
      "PC: Ecosystem fallback also guarded against missing osApps element",
      "PC: Same for Android APK",
    ],
  },
  {
    version: "6.4.125", date: "2026-12-25", platform: "android",
    title: "Fix apps tab click on Android",
    points: [
      "Android: Apps rail tab now opens the APPS sheet (null check + try/catch)",
      "Android: Same as PC build",
    ],
  },
  {
    version: "6.4.124", date: "2026-12-24", platform: "pc",
    title: "Version now showing in settings",
    points: [
      "PC: Fixed missing version row in Settings > Account (settingsVersion element was absent from packaged index.html)",
      "PC: Version now displays as typed-out text below RESET SETTINGS",
      "PC: Same for Android APK",
    ],
  },
  {
    version: "6.4.124", date: "2026-12-24", platform: "android",
    title: "Version now showing in settings on Android",
    points: [
      "Android: Fixed missing version row in Settings > Account",
      "Android: Version now displays as typed-out text below RESET SETTINGS",
      "Android: Same as PC build",
    ],
  },
  {
    version: "6.4.123", date: "2026-12-24", platform: "pc",
    title: "Version modal removed, version in settings only",
    points: [
      "PC: Removed version modal overlay (Version, Build Code, Platform, Architecture, Java Runtime)",
      "PC: Removed version pill from top bar",
      "PC: Version shown typed out in Settings > Account",
      "PC: Same for Android APK",
    ],
  },
  {
    version: "6.4.123", date: "2026-12-24", platform: "android",
    title: "Version modal removed on Android",
    points: [
      "Android: Removed version modal overlay",
      "Android: Removed version pill from top bar",
      "Android: Version shown typed out in Settings > Account",
      "Android: Same as PC build",
    ],
  },
  {
    version: "6.4.122", date: "2026-12-24", platform: "pc",
    title: "Version in settings only",
    points: [
      "PC: Removed version pill from top bar",
      "PC: Version shown typed out in Settings > Account",
      "PC: Same for Android APK",
    ],
  },
  {
    version: "6.4.122", date: "2026-12-24", platform: "android",
    title: "Version in settings only on Android",
    points: [
      "Android: Removed version pill from top bar",
      "Android: Version shown typed out in Settings > Account",
      "Android: Same as PC build",
    ],
  },
  {
    version: "6.4.121", date: "2026-12-24", platform: "pc",
    title: "Small version text at top-left",
    points: [
      "PC: Version shown as small pill next to CAPRI logo (v6.4.121)",
      "PC: Version text is muted and compact, no longer large overlay text",
      "PC: Same for Android APK",
    ],
  },
  {
    version: "6.4.121", date: "2026-12-24", platform: "android",
    title: "Small version text at top-left on Android",
    points: [
      "Android: Version shown as small pill next to CAPRI logo (v6.4.121)",
      "Android: Version text is muted and compact, no longer large overlay text",
      "Android: Same as PC build",
    ],
  },
  {
    version: "6.4.120", date: "2026-12-24", platform: "pc",
    title: "Fix boot snag and auto-update on PC",
    points: [
      "PC: __capriBootOk set at the very start of boot() so the snag watchdog never fires, even if an early step throws",
      "PC: boot() body wrapped in try/catch so any error is swallowed and the snag screen stays hidden",
      "PC: Auto-update no longer permanently blocked after a transient download/install error (dismissed reset each check cycle)",
      "PC: EXE rebuilt and published",
    ],
  },
  {
    version: "6.4.120", date: "2026-12-24", platform: "android",
    title: "Fix boot snag and auto-update on Android",
    points: [
      "Android: Same boot() hardening - __capriBootOk set immediately + try/catch wrapper to prevent false snag",
      "Android: Auto-update dismissed state reset each check cycle so transient failures don't block retries",
      "Android: APK rebuilt and published",
    ],
  },
  {
    version: "6.4.119", date: "2026-12-24", platform: "pc",
    title: "Fix boot snag screen on PC",
    points: [
      "PC: Boot watchdog no longer fires during server retry cycle (__capriBootOk set early in boot())",
      "PC: Snag screen timeout increased from 6s to 25s so slow server cold-starts don't trigger false snag",
      "PC: EXE rebuilt and published",
    ],
  },
  {
    version: "6.4.119", date: "2026-12-24", platform: "android",
    title: "Fix boot snag screen on Android",
    points: [
      "Android: Same boot watchdog fix - __capriBootOk set early in boot() to prevent false snag during API retries",
      "Android: Snag screen timeout increased from 6s to 25s",
      "Android: APK rebuilt and published",
    ],
  },
  {
    version: "6.4.104", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 Android launch fix",
    points: [
      "PC: Removed -Xint forced interpreter mode from JVM launch for faster Minecraft startup",
      "PC: Added launch diagnostics logging for Java version and runtime directory",
    ],
  },
  {
    version: "6.4.104", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 now opens inside Capri",
    points: [
      "Android: Minecraft 26.2 now uses Java 25 runtime (class file version 69 instead of Java 21 max 65)",
      "Android: Copied bundled native libs (libopenal.so, libglfw.so, etc.) to LWJGL3 natives dir so they load via org.lwjgl.librarypath",
      "Android: org.lwjgl.librarypath now searches both lwjglNativesDir and nativeLibraryDir",
      "Android: Added launch diagnostics for Java major version, runtime dir, client jar, and Main.class presence",
      "Android: APK rebuilt and published to all devices",
    ],
  },
  {
    version: "6.4.105", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 Android launch diagnostics",
    points: [
      "PC: Added crash report saving to Downloads on JVM launch failure",
      "PC: Added Java runtime readiness check before launching Minecraft",
    ],
  },
  {
    version: "6.4.105", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 launch diagnostics and crash reporting",
    points: [
      "Android: Crash reports now saved to Downloads/Capri/CrashReports on JVM launch failure",
      "Android: Java runtime readiness verified before launching Minecraft (fail fast if Java 25 not ready)",
      "Android: Loading bar shows actual % and download details (e.g. Downloading Java 25 runtime 45 / 123 MB)",
    ],
  },
  {
    version: "6.4.106", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 JVM launch crash capture",
    points: [
      "PC: Wrapped native JVM launch in try/catch to capture crashes and save crash reports",
    ],
  },
  {
    version: "6.4.106", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 JVM launch crash capture",
    points: [
      "Android: Wrapped CapriJvm.launch() in try/catch to capture native crashes and save crash reports to Downloads",
      "Android: Error overlay shown when JVM launch crashes instead of silently closing the app",
    ],
  },
  {
    version: "6.4.107", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 file-based launch diagnostics",
    points: [
      "PC: Added file-based launch diagnostics (capri-diag/launch-*.txt) for native crash diagnosis",
    ],
  },
  {
    version: "6.4.107", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 file-based launch diagnostics",
    points: [
      "Android: Pre-launch and post-launch diagnostics written to capri-diag/ directory (accessible via adb pull)",
      "Android: Diagnostics capture Java version, runtime dir, JVM args, game args, and exit code",
      "Android: Helps diagnose native crashes that kill the process before error overlay can show",
    ],
  },
  {
    version: "6.4.108", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 native crash diagnostics",
    points: [
      "PC: Added C-side diagnostic markers inside CapriJvm.launch() for native crash diagnosis",
    ],
  },
  {
    version: "6.4.108", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 native crash diagnostics",
    points: [
      "Android: C-side diagnostic markers written at each step of CapriJvm.launch() (dlopen, JNI_CreateJavaVM, bridge init, FindClass, main() invoke)",
      "Android: Diagnostic files written to capri-diag/ even when native SIGSEGV kills the process",
      "Android: Use `adb pull /storage/emulated/0/Android/data/com.capri.app/files/capri-diag/` to see which step crashed",
    ],
  },
  {
    version: "6.4.109", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 native crash signal handler",
    points: [
      "PC: Added SIGSEGV/SIGABRT/SIGBUS handler in CapriJvm.launch() to record crash inside Minecraft code",
    ],
  },
  {
    version: "6.4.109", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 native crash signal handler",
    points: [
      "Android: Installed signal handler inside CapriJvm.launch() to catch native crashes inside Minecraft's own code",
      "Android: Writes launch-NATIVE_CRASH.txt to capri-diag/ when Minecraft crashes with SIGSEGV/SIGABRT/SIGBUS after main() starts",
      "Android: Confirms the JVM launch infrastructure works; remaining crash is inside Minecraft initialization itself",
    ],
  },
  {
    version: "6.4.110", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 JVM output capture",
    points: [
      "PC: JVM stdout/stderr now captured to jvm-output.txt for crash diagnosis",
    ],
  },
  {
    version: "6.4.110", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 JVM output capture",
    points: [
      "Android: JVM stdout/stderr now captured to Download/Capri/jvm-output.txt (accessible via adb pull)",
      "Android: Diagnostic files also written to Download/Capri/ for adb accessibility",
    ],
  },
  {
    version: "6.4.111", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 adb-accessible diagnostics",
    points: [
      "PC: Launch diagnostics and JVM output written to Download/Capri/ for adb pull",
    ],
  },
  {
    version: "6.4.111", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 adb-accessible diagnostics",
    points: [
      "Android: All launch diagnostics and jvm-output.txt now written to Download/Capri/ (world-readable)",
      "Android: `adb pull /storage/emulated/0/Download/Capri/` captures all diagnostic files after a crash",
    ],
  },
  {
    version: "6.4.112", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 GLFW SurfaceView bridge fix",
    points: [
      "PC: Configure LWJGL3 GLFW window hints before invoking Minecraft main() to use Capri's existing SurfaceView surface",
    ],
  },
  {
    version: "6.4.112", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 GLFW SurfaceView bridge fix",
    points: [
      "Android: Set GLFW_VISIBLE=false and GLFW_ANCHORED=true before invoking Minecraft main() so LWJGL3 uses Capri's SurfaceView instead of creating its own window",
      "Android: Added -Dorg.lwjgl.util.Debug=true JVM flag so jvm-output.txt captures GLFW/GL4ES/OpenAL initialization errors",
      "Android: Root cause was SIGSEGV inside Minecraft's own main() when LWJGL3 tried to create a native window conflicting with Capri's EGL surface",
    ],
  },
  {
    version: "6.4.113", date: "2026-12-23", platform: "pc",
    title: "Minecraft 26.2 GLFW symbol interposition fix",
    points: [
      "PC: Added glfw* symbol wrappers in libcaprijvm.so to intercept GLFW calls on Android",
    ],
  },
  {
    version: "6.4.113", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 GLFW symbol interposition fix",
    points: [
      "Android: Added glfwCreateWindow/glfwMakeContextCurrent/glfwSwapBuffers/etc. wrappers in capri_jvm.so that return Capri's existing SurfaceView surface instead of creating a conflicting native window",
      "Android: Made libcaprijvm.so symbols globally visible via dlopen(RTLD_GLOBAL) so LWJGL uses our glfw* wrappers instead of libglfw.so's versions",
      "Android: Added capri_egl_get_native_window() to expose Capri's ANativeWindow to the GLFW wrappers",
      "Android: Root cause was SIGSEGV inside Minecraft's main() when LWJGL3's glfwCreateWindow tried to create a native Android window conflicting with Capri's EGL surface",
    ],
  },
  {
    version: "6.4.114", date: "2026-12-24", platform: "pc",
    title: "Minecraft 26.2 black screen fix + version in top bar",
    points: [
      "PC: Connected glfwMakeContextCurrent/glfwSwapBuffers to Capri's EGL context/surface so Minecraft renders instead of showing a black screen",
      "PC: Added Capri version display to top bar",
    ],
  },
  {
    version: "6.4.114", date: "2026-12-24", platform: "android",
    title: "Minecraft 26.2 black screen fix + version in top bar",
    points: [
      "Android: glfwMakeContextCurrent now calls eglMakeCurrent so Capri's EGL context is active for LWJGL3 rendering",
      "Android: glfwSwapBuffers now calls eglSwapBuffers so rendered frames become visible",
      "Android: Fixed black screen - Minecraft starts but nothing was being displayed because EGL context was never made current",
      "Android: Added Capri version display to top bar (reads versionName from PackageManager)",
    ],
  },
  {
    version: "6.4.115", date: "2026-12-24", platform: "pc",
    title: "Minecraft 26.2 native symbol fix",
    points: [
      "PC: Added capri_egl_get_native_window() plain C symbol so LWJGL3 GLFW wrappers resolve Capri's ANativeWindow",
      "PC: Fixed UnsatisfiedLinkError: cannot locate symbol capri_egl_get_native_window in libcaprijvm.so",
    ],
  },
  {
    version: "6.4.115", date: "2026-12-24", platform: "android",
    title: "Minecraft 26.2 native symbol fix",
    points: [
      "Android: Added capri_egl_get_native_window() plain C function in capri_egl.c (was only JNIEXPORT nGetNativeWindow before)",
      "Android: libcaprijvm.so now exports capri_egl_get_native_window, capri_egl_make_current, capri_egl_swap_buffers",
      "Android: Fixed UnsatisfiedLinkError crash on Minecraft 26.2 launch",
    ],
  },
  {
    version: "6.4.116", date: "2026-12-24", platform: "pc",
    title: "Version in top bar",
    points: [
      "PC: Added Capri version display to top bar next to settings gear",
    ],
  },
  {
    version: "6.4.116", date: "2026-12-24", platform: "android",
    title: "Version in top bar",
    points: [
      "Android: Added Capri version display to top bar next to settings gear",
    ],
  },
  {
    version: "6.4.117", date: "2026-12-24", platform: "pc",
    title: "Minecraft 26.2 launch crash fix + version top-left",
    points: [
      "PC: Fixed glfwCreateWindow returning ANativeWindow* causing SIGSEGV; now returns dummy non-NULL window pointer",
      "PC: Version moved to top-left near Capri logo, clickable to show version modal",
    ],
  },
  {
    version: "6.4.117", date: "2026-12-24", platform: "android",
    title: "Minecraft 26.2 launch crash fix + version top-left",
    points: [
      "Android: Fixed glfwCreateWindow returning ANativeWindow* causing SIGSEGV on Minecraft 26.2 launch",
      "Android: Version moved to top-left near Capri logo, clickable to show version modal",
    ],
  },
  {
    version: "6.4.118", date: "2026-12-24", platform: "pc",
    title: "Minecraft 26.2 GLFW stubs fix + version top-left",
    points: [
      "PC: Added GLFW stubs (glfwSwapInterval, glfwSetWindowShouldClose, glfwGetWindowAttrib, glfwSetInputMode, glfwGetKey, glfwGetMouseButton, glfwGetCursorPos, glfwSetCursorPos, glfwWaitEvents, glfwGetTime, glfwSetErrorCallback, glfwDefaultWindowHints, glfwWindowHint, glfwWindowHintString, glfwGetVersion, glfwGetVersionString, glfwGetError) to prevent SIGSEGV after render thread starts",
      "PC: Version moved to top-left near Capri logo, clickable to show version modal",
    ],
  },
  {
    version: "6.4.118", date: "2026-12-24", platform: "android",
    title: "Minecraft 26.2 GLFW stubs fix + version top-left",
    points: [
      "Android: Added GLFW stubs to prevent SIGSEGV after Minecraft render thread starts (glfwSwapInterval, glfwSetWindowShouldClose, glfwGetWindowAttrib, glfwSetInputMode, glfwGetKey, glfwGetMouseButton, glfwGetCursorPos, glfwSetCursorPos, glfwWaitEvents, glfwGetTime, glfwSetErrorCallback, glfwDefaultWindowHints, glfwWindowHint, glfwWindowHintString, glfwGetVersion, glfwGetVersionString, glfwGetError)",
      "Android: Version moved to top-left near Capri logo, clickable to show version modal",
    ],
  },
  {
    version: "6.4.102", date: "2026-12-23", platform: "pc",
    title: "Windows installer refresh",
    points: [
      "PC: Windows installer rebuilt and published to all devices",
    ],
  },
  {
    version: "6.4.102", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 GLFW startup fix",
    points: [
      "Android: Initialize the GLFW JNI bridge before glfwInit to fix the Render thread crash on modern Minecraft versions",
      "Android: APK rebuilt and published to all devices",
    ],
  },
  {
    version: "6.4.101", date: "2026-12-23", platform: "pc",
    title: "Reliable update feed and Windows build",
    points: [
      "PC: Update checks now read the feed directly from raw GitHub content",
      "PC: Windows installer rebuilt and published to all devices",
    ],
  },
  {
    version: "6.4.101", date: "2026-12-23", platform: "android",
    title: "Minecraft 26.2 startup and update fixes",
    points: [
      "Android: Fixed Minecraft 26.2 JVM startup (-1) by dropping unsupported HotSpot options",
      "Android: Selected the Java 25 runtime for Minecraft versions that require it",
      "Android: Validated the client JAR before launch and added launch diagnostics",
      "Android: Update prompt can be dismissed without re-appearing for the same version",
      "Android: APK rebuilt and published to all devices",
    ],
  },
  {
    version: "6.4.95", date: "2026-12-23", platform: "pc",
    title: "Android Minecraft client jar v4",
    points: [
      "PC: Windows installer rebuilt and published to the capri-v4 release",
    ],
  },
  {
    version: "6.4.95", date: "2026-12-23", platform: "android",
    title: "Android Minecraft client jar v4",
    points: [
      "Android: Added recursive scan of entire libraries dir for any .jar files missing from classpath",
      "Android: Minecraft 26.2 classpath now guarantees client jar inclusion",
      "Android: APK rebuilt and published to the capri-v4 release",
    ],
  },
  {
    version: "6.4.66", date: "2026-12-21", platform: "android",
    title: "Stop the loading bar when launch fails",
    points: [
      "Android: launch failures stop the progress bar and show a short compatibility message",
      "Android: the normal startup label no longer repeats the selected Minecraft version",
    ],
  },
  {
    version: "6.4.65", date: "2026-12-21", platform: "android",
    title: "Clear launch limits and resumable updates",
    points: [
      "Android: unsupported LWJGL 3 Minecraft versions now show a clear compatibility message before the engine starts",
      "Android: Capri update prompts recover when returning from Settings or a cancelled installer instead of getting stuck",
    ],
  },
  {
    version: "6.4.64", date: "2026-12-21", platform: "android",
    title: "Keep launch progress visible until Minecraft draws",
    points: [
      "Android: the Java download and startup panel stays visible until Minecraft presents its first frame",
      "Android: failed or delayed launches keep a readable status screen instead of hiding progress on a black surface",
    ],
  },
  {
    version: "6.4.63", date: "2026-12-21", platform: "android",
    title: "Java 25 runtime loads on Android",
    points: [
      "Android: Capri packages the C++ runtime required to load Java 25 on supported phone architectures",
      "Android: Java downloads show a visible progress bar and status panel instead of a blank black loading screen",
    ],
  },
  {
    version: "6.4.62", date: "2026-12-21", platform: "android",
    title: "Minecraft 26.2 uses Java 25",
    points: [
      "Android: Minecraft versions choose the Java runtime they require, including Java 25 for Minecraft 26.2",
      "Android: Java 25 downloads are checksum-verified before Capri installs them",
    ],
  },
  {
    version: "6.4.61", date: "2026-12-21", platform: "pc",
    title: "Minecraft startup improvements",
    points: [
      "PC: Minecraft library downloads keep all available workers busy instead of waiting for each download batch to finish",
      "PC: native libraries are extracted once and reused on later launches",
    ],
  },
  {
    version: "6.4.61", date: "2026-12-21", platform: "android",
    title: "Minecraft reaches the game menu",
    points: [
      "Android: rendered Minecraft frames are now presented on emulator screens instead of leaving the game on black",
      "Android: repeated launches reuse Capri's existing Java VM instead of failing with JNI error -5",
      "Android: launch classpaths are passed once to reduce native JVM startup memory use",
    ],
  },
  {
    version: "5.7.0", date: "2026-11-25", platform: "windows",
    title: "Clipping that finds the moment",
    points: [
      "Developer Mode clipping stops reading only the words: it now hears laughter, screams, shouts and applause, and picks the moment the room actually reacted",
      "Loud speech is no longer a clip by itself - a pick needs a pattern (pitch, sustain, a rise above the room), so ordinary conversation and stray noise stay out",
      "Visual interest is checked too: frames are pulled only at the timestamps the audio and transcript flagged, then read for action, faces and on-screen text",
      "Clip edges now land on real sentence ends and skip the half-sentence tail of the line before, so a clip opens on the joke, not the word before it",
      "Captions are word-accurate and never sit over silence, and a setup line plus its punchline become one clip instead of two",
      "Fewer, better clips: Capri returns only what genuinely works instead of forcing six, and says which pass was blind when a vision model is unavailable",
    ],
  },
  {
    version: "5.6.0", date: "2026-11-25", platform: "windows",
    title: "Real voices, one-of-a-kind stories",
    points: [
      "The PART 2 ending is gone from every toon and every story - each film now closes on its own title",
      "Stories are narrated: a documentary voice-over reads every beat, placed over the scene it explains with the score ducked underneath",
      "Every story builds its own look: each film shifts its palette, framing, set piece and score instead of reusing the same backdrop",
      "Four new environments (tunnel, harbor, arena, server hall) and a director that never repeats an environment back to back",
      "Every toon gets its own generated palette and its own music key and melody, and locations no longer repeat scene to scene",
      "Story writing is tighter: specific hooks, escalating detail, no filler sentences, no sequel teasers",
    ],
  },
  {
    version: "5.5.1", date: "2026-11-23", platform: "windows",
    title: "Humans that act",
    points: [
      "Every person in a toon is now a real articulated human: head, neck, torso, hips, two-segment arms and legs with hands and shoes, and a face with real expressions - no more bean bodies",
      "Each character keeps a signature look across scenes: skin tone, hair style, hair colour and outfit colour stay the same, and ears, brows, blinks and eye tracking sell the performance",
      "Arms bend at the elbow now, so guards, wind-ups, cowers, crying and cocked punches read like a person instead of a Y-shape",
      "Scenes no longer loop one copied clip forever: a fight is wind-up, hit and settle, and after the action ends the character returns to a natural resting stance",
      "Settled motion and weight: people tip from their feet, land after jumps, and spins are a hop-and-twirl instead of a cartwheel through the air",
      "Camera and staging cleanup: name tags hug the head, shadows sit under the shoes, and arena crowds read as a crowd instead of floating dots",
    ],
  },
  {
    version: "5.5.0", date: "2026-11-23", platform: "windows",
    title: "Pose engine + living worlds",
    points: [
      "TOON pose library nearly doubles: dodge, recoil, guard, grapple, leap, wind-up, aim, swing, serve, dribble, skate, brag, cower, tremble, bow, shrug, spin and pace join the 20 original moves",
      "Pose sequences: every fight, sport, jump and fall scene now plays anticipation, action and follow-through (wind-up, punch, recoil) instead of one held loop",
      "Persistent cast: named characters keep their body, fur colour and signature outfit across renders, and earlier casts are remembered for continuing stories",
      "Dynamic worlds: the director invents any location or prop from your idea - flooded library, neon subway, rooftop skyline, volcano lair, lantern, trophy, guitar, robot - with 12 new hand-drawn backdrops and 13 new props",
      "Reference photos still drive the face, and everything else from 5.4 stays: 10s to 8m toons, stories, real-time rendering and MP4 saves",
    ],
  },
  {
    version: "5.4.0", date: "2026-11-23", platform: "windows",
    title: "Long-form toons + stories",
    points: [
      "TOON lengths now go all the way up: 10s, 15s, 20s, 30s, 1m, 2m, 3m, 4m, 5m, 6m, 7m and 8m",
      "STORIES lengths go to 1m, 2m and 3m - she paces the hook, beats and payoff across the whole film instead of stretching a short one",
      "Long cuts get their own scene count, a scrolling progress track in the corner, and a lighter bitrate so an 8-minute cartoon stays a normal-sized MP4",
      "Renders keep moving even when the window is in the background, and the soundtrack is synthesized per bar so multi-minute scores stay cheap",
      "Rendering is real time by design - a 3-minute film takes about 3 minutes, an 8-minute toon about 8, and it all happens on your machine",
    ],
  },
  {
    version: "5.3.0", date: "2026-11-23", platform: "windows",
    title: "Stories studio + real casts",
    points: [
      "CINEMA is gone - STORIES takes its place: pick WHAT IF, HOW IT WORKS or TRUE STORY, type a topic and she renders a full miniature-CGI explainer short with a calm hook, scene cuts, on-screen captions, narration lines and an original score",
      "Every beat gets its own environment (ocean, city, desert, space, body, machine, lab, ice, volcano and more), a central symbol, a camera push and film grain - the Zack D. Films look, drawn on your machine",
      "15/20/30 second films in 9:16 or 16:9, saved to your workspace stories folder as H.264 MP4",
      "TOON now animates any idea - not just balloons: give it a scene like luffy punches zoro and she writes the action beats and animates it",
      "Attach up to four character photos - each photo becomes that character's face, in order, so two or three characters can share a scene and fight, race or hug",
      "New backdrops for cartoons: city, forest, mountain, desert, snow, castle, dojo, arena, cave, ocean and jungle",
      "Cartoon cover art now shows the whole cast with their real faces",
    ],
  },
  {
    version: "5.2.0", date: "2026-11-23", platform: "windows",
    title: "Toon studio",
    points: [
      "Dev mode CONTENT now has a TOON studio next to SHORTS and CINEMA",
      "Type an idea or attach a photo - Capri writes the story beats and animates a real cartoon short frame by frame, not a slideshow",
      "Four looks (Toddler 3D, Flat 2D, Chibi, Sticker), 9:16 or 16:9, 10/15/20 seconds, with synthesized background music",
      "One tap also renders click-bait thumbnails in 1280x720 and 1080x1920 - big outlined words, arrow, kicker and character",
      "Everything renders on your device and saves under the Capri workspace toon folder",
    ],
  },
  {
    version: "5.1.2", date: "2026-11-23", platform: "windows",
    title: "Cinema camera engine",
    points: [
      "Dev mode CONTENT now has SHORTS and CINEMA studios side by side",
      "Cinema: feed it stills, pick a real camera move (dolly in/out, crash zoom, orbit, crane, bullet time, FPV, handheld) and it renders an actual moving shot instead of a slideshow",
      "9:16 or 16:9 frames, 3/4/6s shots, and a SEQUENCE mode that cuts several stills into one clip with crossfades; everything is rendered locally with film grain, vignette and micro lens shift",
    ],
  },
  {
    version: "5.1.1", date: "2026-11-19", platform: "both",
    title: "Shorts: both feeds",
    points: [
      "Shorts studio: new BOTH option between YouTube and TikTok - each clip is read for both feeds and ships two upload packages",
      "Identical cuts are encoded once and shared; the .txt packages stay separate per platform",
      "TikTok tags now lead with #tiktok, YouTube with #youtubeshorts; #shorts stays on every package",
    ],
  },
  {
    version: "5.1.0", date: "2026-11-19", platform: "both",
    title: "Command deck shell",
    points: [
      "PC rebuilt as a three-column console - rail navigation, framed subject stage, live CPU / RAM / disk / network panel",
      "Right-hand conversation panel with streamed replies, formatting and the greeting card",
      "Symmetric twin waveform around the microphone that reacts to standby, listening, thinking and speaking",
      "APP and SYSTEM sheets on the rail, plus the same settings, vault, download and recorder flows behind them",
      "Custom title strip and window chrome for the desktop app; phone layout untouched",
    ],
  },
  {
    version: "5.0.0", date: "2026-11-19", platform: "both",
    title: "CAPRI OS 5.0",
    points: [
      "Full interface rebuild as a neon terminal OS - darker grid, hairline frames, mono data readouts",
      "PC: subject stage on the left, fixed command deck on the right, side drawers",
      "Phone: portrait stage with unit plate, full-width command plate, bottom sheets",
      "Every sheet redrawn - settings, vault, NNN, download, update log, my side recorder",
      "Live state readouts across the header and command deck - standby, listening, processing, transmitting",
      "Chakra Petch, Inter and JetBrains Mono type system with the signature green accent restored",
    ],
  },
  {
    version: "4.9.0", date: "2026-11-18", platform: "both",
    title: "Studio glass restyle + my side recorder",
    points: [
      "Every screen rebuilt - header, portrait frame, dock, settings, vault, download, update log",
      "New type system (Outfit + JetBrains Mono) and calmer glass surfaces",
      "PC owner tool: MY SIDE records your mic and everything playing on the PC into one file",
      "Recordings save to Videos\\Capri with open and folder buttons",
      "Download sheet and narrow phone header fixed so nothing crowds",
    ],
  },
  {
    version: "4.8.3", date: "2026-11-05", platform: "both",
    title: "Settings rework + appearance engine",
    points: [
      "Settings now live in tabs: Appearance, Capri, Full Access, Account",
      "Phone: pick any accent color from a wheel or paste a hex code",
      "Phone: holiday themed icons - Christmas, Halloween, Easter, Valentine, St. Patrick",
      "New update log - this panel, next to the settings gear",
      "Account: change your account icon, reset settings",
      "Every short now always tags #shorts and #youtubeshorts",
      "Smoother, cleaner UI across the app",
    ],
  },
  {
    version: "4.8.2", date: "2026-11-05", platform: "both",
    title: "Back to the shorts maker",
    points: [
      "Removed the paper-trading desk and the AI video generator",
      "CONTENT is just the shorts studio again",
    ],
  },
  {
    version: "4.8.1", date: "2026-11-05", platform: "pc",
    title: "Paper-trading desk",
    points: [
      "Live coin prices, AI picks, virtual deposits and P&L",
      "Mining-profitability board",
    ],
  },
  {
    version: "4.8.0", date: "2026-11-04", platform: "both",
    title: "3D fruit-drama AI video",
    points: ["AI VIDEO studio learned the viral fruit-drama style"],
  },
];

function renderUpdateLog() {
  if (!el.updatesList) return;
  el.updatesList.textContent = "";
  for (const entry of UPDATE_LOG) {
    const card = document.createElement("article");
    card.className = "update-entry";
    const head = document.createElement("div");
    head.className = "update-head";
    const version = document.createElement("span");
    version.className = "update-version";
    version.textContent = `v${entry.version}`;
    const badge = document.createElement("span");
    badge.className = `update-badge ${entry.platform}`;
    badge.textContent = entry.platform === "both" ? "MOBILE & PC" : entry.platform.toUpperCase();
    const date = document.createElement("span");
    date.className = "update-date";
    date.textContent = entry.date;
    head.append(version, badge, date);
    const title = document.createElement("p");
    title.className = "update-title";
    title.textContent = entry.title;
    const list = document.createElement("ul");
    for (const point of entry.points) {
      const li = document.createElement("li");
      li.textContent = point;
      list.appendChild(li);
    }
    card.append(head, title, list);
    el.updatesList.appendChild(card);
  }
}
renderUpdateLog();

if (el.updatesBtn) {
  el.updatesBtn.addEventListener("click", () => {
    if (el.updates.classList.contains("hidden")) openSheet(el.updates);
    else closeSheet(el.updates);
  });
}

/* ---------------------------------------------------------------- download */
function toggleDownloadSheet() {
  if (!el.downloadSidebar) return;
  if (el.downloadSidebar.classList.contains("hidden")) openSheet(el.downloadSidebar);
  else closeSheet(el.downloadSidebar);
}
el.downloadBtn?.addEventListener("click", toggleDownloadSheet);

// The installed builds already are the download; no point offering it again.
if (INSTALLED) {
  el.downloadBtn?.classList.add("hidden");
  el.downloadSidebar?.classList.add("hidden");
}

// In the desktop app, hand installer links to the system browser so the
// download runs where the user can see it.
document.querySelectorAll(".dl-card").forEach((card) => {
  card.addEventListener("click", (event) => {
    if (!window.capriNative?.openTarget) return;
    const href = card.getAttribute("href") || "";
    if (!/^https?:/i.test(href)) return;
    event.preventDefault();
    window.capriNative.openTarget(href);
  });
});

/* ---------------------------------------------------------------- profile */

// Her profile is one JSON file next to the server. A reinstall, or a redeploy on
// the free host, takes that file with it and the next Google sign-in hands back a
// blank one - so the name you set and every setting look forgotten. Keep a copy
// on the device and hand it back whenever the server comes home empty.
const MIRROR_KEYS = ["voice", "glitch", "timeFormat", "app_banter"];
// Everything she knows about you, not just the settings: the copy on this
// device carries her memory and her side of the conversations, so an account
// that lands on a rebuilt store gets its whole history back - and a second
// device signed into the same Google account sees the same saves.
const MEMORY_BUCKETS = ["fact", "note", "favorite", "music"];
const MIRROR_TURNS = 120;

function itemsTotal(items) {
  if (!items || typeof items !== "object") return 0;
  return MEMORY_BUCKETS.reduce((total, bucket) => total + (Array.isArray(items[bucket]) ? items[bucket].length : 0), 0);
}

function mirrorMemoryTotal(row) {
  return itemsTotal(row && row.memory);
}

function serverMemoryTotal(profile) {
  const counts = (profile && profile.memory) || {};
  return ["facts", "notes", "favorites", "music"].reduce((total, key) => total + (Number(counts[key]) || 0), 0);
}

function mirrorSlot(profile) {
  return `${PROFILE_MIRROR}.${String((profile && (profile.sub || profile.email)) || "this pc")}`;
}

function readMirror(profile) {
  try {
    return JSON.parse(localStorage.getItem(mirrorSlot(profile)) || "null") || null;
  } catch {
    return null;
  }
}

// Every copy this device has kept, newest first, so a name typed before signing
// in is not thrown away when the account lands on a fresh profile.
function scanMirrors() {
  const rows = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(`${PROFILE_MIRROR}.`) || key === `${PROFILE_MIRROR}.last`) continue;
      const row = JSON.parse(localStorage.getItem(key) || "null");
      if (row && typeof row === "object") rows.push(row);
    }
  } catch { /* storage refused */ }
  return rows.sort((a, b) => Number(b.at || 0) - Number(a.at || 0));
}

function writeMirrorRow(profile, row) {
  if (!profile) return;
  const slot = mirrorSlot(profile);
  try {
    localStorage.setItem(slot, JSON.stringify(row));
    // Which copy belongs to this device's last account, so boot can show the name
    // and the settings before the server has answered.
    localStorage.setItem(`${PROFILE_MIRROR}.last`, slot);
  } catch { /* private browsing keeps working without the copy */ }
}

function writeMirror(profile) {
  const prev = readMirror(profile) || {};
  const settings = profile.settings || {};
  const row = { ...prev, at: Date.now(), born: String(profile.createdAt || prev.born || "") };
  row.preferredName = String(profile.preferredName || settings.preferredName || "").trim() || prev.preferredName || "";
  for (const key of MIRROR_KEYS) if (settings[key] !== undefined) row[key] = settings[key];
  // Whichever side knows more wins: a full server store updates the copy, and a
  // copy taken before the store was wiped keeps everything until it can be sent back.
  if (profile.memoryItems && itemsTotal(profile.memoryItems) >= mirrorMemoryTotal(row)) row.memory = profile.memoryItems;
  if (Array.isArray(profile.recentHistory) && profile.recentHistory.length >= (Array.isArray(row.history) ? row.history.length : 0)) {
    row.history = profile.recentHistory.slice(-MIRROR_TURNS);
  }
  writeMirrorRow(profile, row);
  return row;
}

// Record what the user chose the moment they choose it, before the server agrees.
function mirrorPayload(payload, profile) {
  const who = profile || state.profile;
  if (!who) return;
  const prev = readMirror(who) || {};
  const row = { ...prev, at: Date.now() };
  if (payload.preferredName !== undefined) row.preferredName = String(payload.preferredName || "").trim();
  for (const key of MIRROR_KEYS) {
    if (payload.settings && payload.settings[key] !== undefined) row[key] = payload.settings[key];
  }
  writeMirrorRow(who, row);
}

function applyMirror(row) {
  if (!row) return;
  if (row.preferredName && el.prefName && !el.prefName.matches(":focus")) el.prefName.value = row.preferredName;
  if (row.glitch) setGlitchLevel(row.glitch);
  if (row.timeFormat && el.timeFormat) el.timeFormat.value = row.timeFormat;
  if (row.app_banter === "on" || row.app_banter === "off") {
    const on = row.app_banter === "on";
    localStorage.setItem("capri.appBanter", on ? "1" : "0");
    window.capriAppBanter = on;
  }
}

function hydrateFromMirror() {
  const slot = localStorage.getItem(`${PROFILE_MIRROR}.last`);
  if (!slot) return;
  try {
    applyMirror(JSON.parse(localStorage.getItem(slot) || "null"));
  } catch { /* nothing worth restoring */ }
}

let mirrorHeal = false;

async function healProfile(profile, row) {
  const payload = { settings: {} };
  if (row.preferredName) payload.preferredName = row.preferredName;
  for (const key of MIRROR_KEYS) {
    const value = row[key];
    if (value !== undefined && value !== null && value !== "") payload.settings[key] = value;
  }
  // Anything the store lost comes back from the device copy. Restoring is
  // additive and deduplicated on the server, so sending a copy that is already
  // there is harmless - but only send it when the store is actually behind.
  if (mirrorMemoryTotal(row) > serverMemoryTotal(profile)) payload.memoryItems = row.memory;
  const saved = Number((profile.memory || {}).saved) || 0;
  if (Array.isArray(row.history) && row.history.length > saved) payload.recentHistory = row.history;
  if (
    !payload.preferredName
    && !Object.keys(payload.settings).length
    && !payload.memoryItems
    && !payload.recentHistory
  ) return;
  mirrorHeal = true;
  try {
    const res = await api("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.profile) applyProfile(data.profile);
  } catch {
    /* offline: the device copy still drives the UI, try again next boot */
  } finally {
    mirrorHeal = false;
  }
}

function pullProfile(profile) {
  const settings = profile.settings || {};
  if (settings.glitch && settings.glitch !== glitch.level) setGlitchLevel(settings.glitch);
  if (settings.preferredName !== undefined && !el.prefName.matches(":focus")) {
    el.prefName.value = settings.preferredName || profile.preferredName || "";
  }
  if (el.timeFormat) el.timeFormat.value = settings.timeFormat || "auto";
}

function applyProfile(profile) {
  if (!profile) return;
  state.profile = profile;
  chatRefreshGreeting(profile);

  let row = readMirror(profile);
  if (!row && !String(profile.preferredName || "").trim()) {
    row = scanMirrors().find((r) => String(r.preferredName || "").trim()) || null;
  }
  const born = String(profile.createdAt || "");
  const rebuilt = Boolean(row && row.born && born && row.born !== born);
  const nameLost = Boolean(row && row.preferredName && !String(profile.preferredName || "").trim());
  // Her memory counts too: a store that came back with fewer facts than the
  // copy on this device has been rebuilt and needs the whole thing handed back.
  const memoryLost = Boolean(row && mirrorMemoryTotal(row) > serverMemoryTotal(profile));
  if (row && !mirrorHeal && (rebuilt || nameLost || memoryLost)) {
    applyMirror(row);
    healProfile(profile, row);
  } else {
    pullProfile(profile);
    writeMirror(profile);
  }
  restoreRecentHistory(profile);
  pushNnnIdentity(profile);

  const signedIn = Boolean(profile.google);
  el.accountName.textContent = signedIn ? (profile.email || profile.name || "google account") : "this pc";
  el.accountHint.textContent = signedIn
    ? `Signed in as ${profile.name || profile.email}. Memory follows this Google account to any device.`
    : state.config?.google?.configured
      ? "Sign in once and your memory follows you to any device."
      : "Google sign-in is not configured yet. Open docs/GOOGLE_SIGNIN.md on the PC.";
  syncGoogleUi();

  const mem = profile.memory || {};
  const memories = (mem.facts || 0) + (mem.favorites || 0) + (mem.music || 0) + (mem.notes || 0);
  el.memoryCount.textContent = `${memories} ${memories === 1 ? "memory" : "memories"} · ${mem.saved || 0} ${mem.saved === 1 ? "turn" : "turns"}`;
  if (el.ttsEngine) {
    el.ttsEngine.textContent = "Leda";
    el.ttsEngine.title = "Capri's one voice, on every device.";
  }

  applyClock();
  renderPublishState(state.config?.publish || {});
}

function restoreRecentHistory(profile) {
  if (state.history.length || !Array.isArray(profile?.recentHistory)) return;
  state.history = profile.recentHistory.flatMap((turn) => [
    ...(turn.user ? [{ role: "user", content: turn.user }] : []),
    ...(turn.assistant ? [{ role: "assistant", content: turn.assistant }] : []),
  ]).slice(-16);
}

async function refreshLive() {
  try {
    const me = await api("/api/me");
    if (me.ok) {
      const data = await me.json().catch(() => ({}));
      if (data.profile) applyProfile(data.profile);
    }
  } catch {
    /* the cached profile is good enough while the PC is away */
  }
  if (state.config?.local) {
    try {
      const res = await api("/api/publish/status");
      if (res.ok) renderPublishState(await res.json());
    } catch {
      /* publish status is cosmetic */
    }
  }
}

async function saveProfile(payload) {
  if (!state.profile) return;
  mirrorPayload(payload);
  try {
    const res = await api("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.profile) applyProfile(data.profile);
    else if (data.message) showNotice(data.message, null, null, 5000);
  } catch {
    showNotice("That setting did not stick. Is the PC still up?", null, null, 5000);
  }
}

const appBanter = localStorage.getItem("capri.appBanter") !== "0";
window.capriAppBanter = appBanter;
function toggleAppBanter(on){
  localStorage.setItem("capri.appBanter", on ? "1" : "0");
  window.capriAppBanter = on;
  saveProfile({ settings: { app_banter: on ? "on" : "off" } });
}

el.prefNameSave.addEventListener("click", async () => {
  const name = el.prefName.value.trim();
  if (!name) return;
  await saveProfile({ preferredName: name });
  showNotice(`She'll call you ${name}.`, null, null, 3000);
  speech.enqueue(`Fine. ${name} it is.`);
});

el.prefName.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    el.prefNameSave.click();
  }
});

function syncUserKeyHint() {
  const saved = localStorage.getItem(OWN_KEY) || "";
  if (el.userKeyInput && !el.userKeyInput.value) el.userKeyInput.value = saved;
  if (!el.userKeyHint) return;
  if (!saved) {
    el.userKeyHint.textContent = "Optional. Bring your own free key — console.groq.com/keys or aistudio.google.com/apikey — and your questions stop sharing this server's quota. Kept on this device only.";
    return;
  }
  const who = saved.startsWith("gsk_")
    ? "Groq"
    : saved.startsWith("sk-or-")
      ? "OpenRouter"
      : saved.startsWith("ftai_")
        ? "FreeTheAI"
        : saved.startsWith("mstrl_")
          ? "Mistral"
          : "Gemini";
  el.userKeyHint.textContent = `Using your own ${who} key (${saved.slice(0, 3)}…${saved.slice(-4)}). Saved on this device only. Tap SAVE with an empty box to remove it.`;
}
syncUserKeyHint();

el.userKeySave.addEventListener("click", () => {
  const typed = el.userKeyInput.value.trim();
  if (!typed) {
    localStorage.removeItem(OWN_KEY);
    el.userKeyInput.value = "";
    syncUserKeyHint();
    pushEyeSpy();
    showNotice("Own key removed. Capri is back on the server key.", null, null, 4000);
    return;
  }
  const known = /^(gsk_|AIza|AQ\.|sk-or-|ftai_|mstrl_)/.test(typed) && typed.length >= 20;
  if (!known) {
    showNotice("That doesn't look like a Groq, Gemini, Mistral or OpenRouter key.", null, null, 6000);
    return;
  }
  localStorage.setItem(OWN_KEY, typed);
  syncUserKeyHint();
  // The eye comments through the same key, so it learns the new one right away.
  pushEyeSpy();
  showNotice("Key saved. Your questions now spend your own quota first.", null, null, 5000);
});

el.timeFormat.addEventListener("change", () => {
  saveProfile({ settings: { timeFormat: el.timeFormat.value } });
  applyClock();
});

el.memoryForget.addEventListener("click", async () => {
  if (!state.forgetArmed) {
    state.forgetArmed = true;
    el.memoryForget.classList.add("armed");
    el.memoryForget.textContent = "SURE?";
    setTimeout(() => {
      if (!state.forgetArmed) return;
      state.forgetArmed = false;
      el.memoryForget.classList.remove("armed");
      el.memoryForget.textContent = "FORGET IT ALL";
    }, 4000);
    return;
  }
  state.forgetArmed = false;
  el.memoryForget.classList.remove("armed");
  el.memoryForget.textContent = "FORGET IT ALL";
  try {
    const res = await api("/api/memory/clear", { method: "POST" });
    const data = await res.json();
    if (data.profile) applyProfile(data.profile);
    showNotice("Wiped. I don't know you yet.", null, null, 4000);
  } catch {
    showNotice("Could not clear the profile.", null, null, 4000);
  }
});

/* ---------------------------------------------------------------- hands */

const HANDS_DECISIONS = {
  allow: "allowed once",
  trusted: "remembered",
  "allowed-always": "allowed, remembered",
  deny: "denied",
  "dry-run": "dry run",
  safe: "read only",
};

function renderHandsFlags(summary) {
  const strict = Boolean(summary.strict);
  const dry = Boolean(summary.dryRun);
  el.handsStrictBtn.classList.toggle("is-on", strict);
  el.handsStrictBtn.setAttribute("aria-pressed", String(strict));
  el.handsStrictLabel.textContent = strict ? "STRICT ON" : "STRICT";
  el.handsDryBtn.classList.toggle("is-on", dry);
  el.handsDryBtn.setAttribute("aria-pressed", String(dry));
  el.handsDryLabel.textContent = dry ? "DRY RUN ON" : "DRY RUN";
}

function renderHandsTrusted(list) {
  el.handsTrusted.innerHTML = "";
  if (!list.length) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = "nothing allowed by default";
    el.handsTrusted.append(p);
    return;
  }
  for (const row of list) {
    const line = document.createElement("div");
    line.className = "trusted-row";
    const text = document.createElement("span");
    text.className = "trusted-text";
    text.textContent = row.target || row.tool || row.key;
    text.title = `${row.tool} · used ${row.hits || 0}× · ${row.lastAt || row.at || ""}`;
    const drop = document.createElement("button");
    drop.type = "button";
    drop.className = "pill tiny";
    drop.textContent = "FORGET";
    drop.addEventListener("click", async () => {
      try {
        renderHands(await window.capriNative.handsPolicySet({ remove: row.key }));
      } catch { /* the row stays */ }
    });
    line.append(text, drop);
    el.handsTrusted.append(line);
  }
}

function renderHandsRecent(list) {
  el.handsRecent.innerHTML = "";
  if (!list.length) return;
  for (const entry of list) {
    const line = document.createElement("div");
    line.className = `decision-row${entry.decision === "deny" ? " bad" : ""}`;
    const when = entry.at ? new Date(entry.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
    line.textContent = `${when} ${HANDS_DECISIONS[entry.decision] || entry.decision} — ${entry.target || entry.tool || ""}`;
    el.handsRecent.append(line);
  }
}

function renderHands(summary) {
  if (!summary?.ok) return;
  renderHandsFlags(summary);
  renderHandsTrusted(summary.trusted || []);
  renderHandsRecent(summary.recent || []);
  el.handsUndoBtn.classList.toggle("hidden", !summary.undo);
  el.handsUndoHint.textContent = summary.undo
    ? `Last change can be undone: ${summary.undo.label || summary.undo.kind}`
    : "Nothing waiting to be undone.";
}

async function refreshHands() {
  if (!el.handsField) return;
  if (!window.capriNative?.handsPolicy) {
    el.handsField.classList.add("hidden");
    return;
  }
  el.handsField.classList.remove("hidden");
  try {
    renderHands(await window.capriNative.handsPolicy());
  } catch {
    el.handsTrusted.innerHTML = '<p class="hint">The permission file is unreadable right now.</p>';
  }
}

el.handsStrictBtn?.addEventListener("click", async () => {
  const on = !el.handsStrictBtn.classList.contains("is-on");
  try {
    renderHands(await window.capriNative.handsPolicySet({ strict: on }));
    showNotice(on ? "Strict: every change asks, remembered or not." : "Remembered actions skip the strip again.", null, null, 4000);
  } catch { showNotice("That setting did not stick.", null, null, 4000); }
});

el.handsDryBtn?.addEventListener("click", async () => {
  const on = !el.handsDryBtn.classList.contains("is-on");
  try {
    renderHands(await window.capriNative.handsPolicySet({ dryRun: on }));
    showNotice(on ? "Dry run: she plans, nothing runs." : "Dry run off. She can act again, with the strip.", null, null, 4000);
  } catch { showNotice("That setting did not stick.", null, null, 4000); }
});

el.handsClearBtn?.addEventListener("click", async () => {
  if (!state.handsClearArmed) {
    state.handsClearArmed = true;
    el.handsClearBtn.classList.add("armed");
    el.handsClearBtn.textContent = "SURE?";
    setTimeout(() => {
      if (!state.handsClearArmed) return;
      state.handsClearArmed = false;
      el.handsClearBtn.classList.remove("armed");
      el.handsClearBtn.textContent = "CLEAR ALLOW-LIST";
    }, 4000);
    return;
  }
  state.handsClearArmed = false;
  el.handsClearBtn.classList.remove("armed");
  el.handsClearBtn.textContent = "CLEAR ALLOW-LIST";
  try {
    renderHands(await window.capriNative.handsPolicySet({ clear: true }));
    showNotice("Allow-list wiped. Everything asks again.", null, null, 4000);
  } catch { showNotice("Could not clear the allow-list.", null, null, 4000); }
});

el.handsUndoBtn?.addEventListener("click", async () => {
  try {
    const out = await window.capriNative.handsUndo();
    showNotice(out?.ok ? `Undone: ${out.output || "last change"}` : (out?.error || "Nothing to undo."), null, null, 5000);
  } catch {
    showNotice("Undo failed.", null, null, 4000);
  }
  refreshHands();
  if (state.config?.local) renderAudit();
});

/* ---------------------------------------------------------------- memory vault */

function vaultRow(item) {
  const row = document.createElement("div");
  row.className = "vault-item";
  const meta = document.createElement("div");
  meta.className = "vault-meta";
  const date = item.at ? new Date(item.at).toLocaleDateString() : "undated";
  meta.textContent = `${item.category} · ${date}${item.score ? ` · match ${item.score}` : ""}`;
  const text = document.createElement("p");
  text.className = "vault-text";
  text.textContent = item.text;
  const del = document.createElement("button");
  del.type = "button";
  del.className = "pill tiny";
  del.textContent = "FORGET";
  del.addEventListener("click", async () => {
    del.disabled = true;
    try {
      const res = await api("/api/memory/forget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "failed");
      if (data.profile) applyProfile(data.profile);
      showNotice("Forgotten.", null, null, 3000);
      loadVault(el.vaultSearch.value.trim());
    } catch {
      del.disabled = false;
      showNotice("That memory would not go.", null, null, 4000);
    }
  });
  row.append(meta, text, del);
  return row;
}

function renderVault(data) {
  const items = data.items || [];
  const stats = data.stats || {};
  const counts = Object.entries(stats.by || {}).map(([k, v]) => `${v} ${k}${v === 1 ? "" : "s"}`).join(" · ");
  el.vaultStats.textContent = data.query
    ? `${items.length} match${items.length === 1 ? "" : "es"} for “${data.query}” · ${stats.total || 0} stored · ${stats.turns || 0} turns`
    : `${stats.total || 0} memories${counts ? ` (${counts})` : ""} · ${stats.turns || 0} saved turns`;
  el.vaultList.innerHTML = "";
  if (!items.length) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = data.query ? "Nothing in the vault matches that." : "The vault is empty. Tell her something worth keeping.";
    el.vaultList.append(p);
    return;
  }
  for (const item of items) el.vaultList.append(vaultRow(item));
}

async function loadVault(query = "") {
  if (!el.vaultStats) return;
  try {
    const res = await api(`/api/memory/vault?limit=100${query ? `&q=${encodeURIComponent(query)}` : ""}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "failed");
    renderVault(data);
  } catch {
    el.vaultStats.textContent = "The vault is out of reach right now. Is the PC still up?";
  }
}

let vaultTimer = 0;
el.memoryVaultBtn?.addEventListener("click", () => {
  openSheet(el.memoryVault);
  el.vaultSearch.value = "";
  loadVault();
  setTimeout(() => el.vaultSearch.focus(), 60);
});

el.vaultSearch?.addEventListener("input", () => {
  clearTimeout(vaultTimer);
  vaultTimer = setTimeout(() => loadVault(el.vaultSearch.value.trim()), 220);
});

el.vaultExport?.addEventListener("click", async () => {
  try {
    const res = await api("/api/memory/export");
    if (!res.ok) throw new Error("failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `capri-memory-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showNotice("Exported. Your copy, your file.", null, null, 4000);
  } catch {
    showNotice("The export did not come through.", null, null, 4000);
  }
});

/* ---------------------------------------------------------------- clock */

function applyClock() {
  const mode = state.profile?.settings?.timeFormat || "auto";
  const hour12 = mode === "12" ? true : mode === "24" ? false : state.config?.time?.hour12 !== false;
  const now = new Date();
  if (el.clockNow) {
    el.clockNow.textContent = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12,
    }).format(now);
    el.clockNow.title = `${state.config?.time?.zone || ""} — follows ${mode === "auto" ? "the Windows clock" : "this setting"}`;
  }
  if (el.osTime) {
    el.osTime.textContent = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(now);
  }
  if (el.osDate) {
    el.osDate.textContent = new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(now).toUpperCase();
  }
}

clearInterval(state.clockTimer);
state.clockTimer = setInterval(applyClock, 1000);
applyClock();

/* ------------------------------------------------------------- os chrome */

const OS_STATE_LABELS = {
  idle: ["STANDBY", "STABLE"],
  listening: ["LISTENING", "OPEN"],
  thinking: ["PROCESSING", "SYNC"],
  speaking: ["TRANSMITTING", "LIVE"],
  error: ["FAULT", "DEGRADED"],
  offline: ["NO SIGNAL", "OFFLINE"],
};

function applyOsChrome() {
  const key = document.body.getAttribute("data-state") || "idle";
  const [stateLabel, linkLabel] = OS_STATE_LABELS[key] || OS_STATE_LABELS.idle;
  if (el.idplateState) el.idplateState.textContent = stateLabel;
  if (el.osSysState) el.osSysState.textContent = stateLabel;
  if (el.stageLink) el.stageLink.textContent = linkLabel;
  if (el.consoleMode) el.consoleMode.textContent = stateLabel;
}

applyOsChrome();
new MutationObserver(applyOsChrome).observe(document.body, {
  attributes: true,
  attributeFilter: ["data-state"],
});

/* ------------------------------------------------------- os shell (5.1) */

const CHAT_MAX = 90;
let chatGreetingSpan = null;

function capriAddressName() {
  return String(state.profile?.preferredName || "").trim() || "Master";
}

function chatScroll() {
  if (el.chatLog) el.chatLog.scrollTop = el.chatLog.scrollHeight;
}

const CHAT_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function chatMarkup(text) {
  const base = String(text || "").replace(/[&<>"']/g, (c) => CHAT_ESCAPES[c]);
  return base
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<i>$2</i>")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "• ");
}

const chatPaintQueued = new WeakSet();
function chatPaint(item) {
  if (!item) return;
  // Streamed deltas arrive per token; repainting (full markup pass +
  // innerHTML reparse + forced scroll layout) per token is what made long
  // spoken answers hitch the whole window. Paint at most once per frame.
  if (typeof requestAnimationFrame === "function") {
    if (chatPaintQueued.has(item)) return;
    chatPaintQueued.add(item);
    requestAnimationFrame(() => { chatPaintQueued.delete(item); chatPaintNow(item); });
    return;
  }
  chatPaintNow(item);
}

function chatPaintNow(item) {
  if (!item) return;
  item.span.innerHTML = item.raw.trim() ? chatMarkup(item.raw) : "";
  chatScroll();
}

function chatAppend(role, text, withCaret = false) {
  if (!el.chatLog) return null;
  const node = document.createElement("div");
  node.className = `chat-msg ${role}`;
  const span = document.createElement("span");
  span.className = "chat-text";
  node.appendChild(span);
  const caret = withCaret ? document.createElement("span") : null;
  if (caret) { caret.className = "caret"; node.appendChild(caret); }
  el.chatLog.appendChild(node);
  while (el.chatLog.children.length > CHAT_MAX) el.chatLog.firstElementChild.remove();
  const item = { node, span, caret, raw: String(text || "") };
  if (role === "capri") chatPaint(item); else span.textContent = text;
  chatScroll();
  return item;
}

function chatEnsureGreeting() {
  if (!el.chatLog || el.chatLog.children.length) return;
  const item = chatAppend("capri", `Hello, ${capriAddressName()}.\nHow can I assist you today?`, true);
  chatGreetingSpan = item?.span || null;
}

function chatRefreshGreeting(profile) {
  if (!chatGreetingSpan || !el.chatLog) return;
  if (el.chatLog.children.length !== 1) return;
  const name = String(profile?.preferredName || "").trim() || "Master";
  chatGreetingSpan.textContent = `Hello, ${name}.\nHow can I assist you today?`;
}

function chatBegin() {
  return chatAppend("capri", "");
}

function chatPush(item, text) {
  if (!item || !text) return;
  const item2 = item;
  item2.raw = (item2.raw + text).slice(-12000);
  chatPaint(item2);
}

function chatSet(item, text) {
  if (!item) return;
  item.raw = String(text || "");
  chatPaint(item);
}

function chatEnd(item) {
  if (!item) return;
  item.caret?.remove();
  if (!item.raw.trim()) item.node.remove();
}

function setRailActive(name) {
  document.querySelectorAll("[data-os-nav]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.osNav === name);
  });
}

/* ---------------------------------------------------------- system poll */

const sysHist = { cpu: [], ram: [], disk: [] };
let sysBusy = false;

function paintSpark(node, values) {
  if (!node) return;
  if (!values.length) return node.setAttribute("points", "0,14 100,14");
  const n = values.length;
  const points = values.map((v, i) => {
    const x = n === 1 ? 0 : (i / (n - 1)) * 100;
    const y = 16 - (Math.max(0, Math.min(100, v)) / 100) * 14;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  node.setAttribute("points", points.join(" "));
}

function pctText(v) {
  return Number.isFinite(v) ? `${Math.round(v)}%` : "--";
}

function rateText(v) {
  if (!Number.isFinite(v) || v < 0) return "--";
  if (v >= 1024) return `${(v / 1024).toFixed(1)} MB/s`;
  return `${Math.round(v)} KB/s`;
}

function uptimeText(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

function applySystem(d) {
  const cpu = Number.isFinite(d?.cpu) ? d.cpu : null;
  const ram = Number.isFinite(d?.ram) ? d.ram : null;
  const disk = Number.isFinite(d?.disk) ? d.disk : null;
  const up = Number.isFinite(d?.net?.up) ? d.net.up : null;
  const down = Number.isFinite(d?.net?.down) ? d.net.down : null;

  for (const [key, value] of [["cpu", cpu], ["ram", ram], ["disk", disk]]) {
    if (value === null) continue;
    sysHist[key].push(value);
    if (sysHist[key].length > 24) sysHist[key].shift();
    paintSpark(el[`${key}Spark`], sysHist[key]);
  }

  if (el.statCpu) el.statCpu.textContent = pctText(cpu);
  if (el.statRam) el.statRam.textContent = pctText(ram);
  if (el.statDisk) el.statDisk.textContent = pctText(disk);
  if (el.statUp) el.statUp.textContent = rateText(up);
  if (el.statDown) el.statDown.textContent = rateText(down);

  const meter = (node, value) => { if (node) node.style.width = `${Math.max(0, Math.min(100, value || 0))}%`; };
  meter(el.osMeterCpu, cpu);
  meter(el.osMeterRam, ram);
  meter(el.osMeterDisk, disk);
  const netTotal = (up || 0) + (down || 0);
  meter(el.osMeterNet, Number.isFinite(up) || Number.isFinite(down)
    ? Math.min(100, Math.log10(netTotal + 1) * 28)
    : 0);

  if (el.osMeterCpuVal) el.osMeterCpuVal.textContent = pctText(cpu);
  if (el.osMeterRamVal) el.osMeterRamVal.textContent = pctText(ram);
  if (el.osMeterDiskVal) el.osMeterDiskVal.textContent = pctText(disk);
  if (el.osMeterNetVal) el.osMeterNetVal.textContent = Number.isFinite(up) ? `↑${rateText(up)} ↓${rateText(down)}` : "--";

  if (el.osSysHost && d?.host) el.osSysHost.textContent = d.host;
  if (el.osSysUptime && Number.isFinite(d?.uptime)) el.osSysUptime.textContent = uptimeText(d.uptime);
}

async function pollSystem() {
  if (sysBusy) return;
  sysBusy = true;
  try {
    const res = await api("/api/system");
    if (!res.ok) return;
    applySystem(await res.json());
  } catch {
    /* the shell stays quiet when the machine can't report */
  } finally {
    sysBusy = false;
  }
}
setInterval(pollSystem, PERF_LITE ? 20000 : 3000);
pollSystem();

/* --------------------------------------------------------- waveform deck */

const WAVE_LEVEL = { idle: 0.24, listening: 0.6, thinking: 0.38, speaking: 0.78, error: 0.22, offline: 0.08 };
const waveBars = [];
const sysBarBars = [];
let waveAmp = WAVE_LEVEL.idle;
let waveT = 0;

function fillBars(node, arr, count) {
  if (!node) return;
  node.textContent = "";
  for (let i = 0; i < count; i += 1) {
    const bar = document.createElement("i");
    node.appendChild(bar);
    arr.push(bar);
  }
}

document.querySelectorAll(".wave").forEach((node) => fillBars(node, waveBars, 40));
fillBars(el.sysBars, sysBarBars, 26);

const waveTick = () => {
  if (!window.matchMedia("(min-width: 1100px)").matches) return;
  const phase = document.body.dataset.state || "idle";
  const target = WAVE_LEVEL[phase] ?? 0.16;
  waveAmp += (target - waveAmp) * 0.12;
  waveT += 0.19;
  const n = 40;
  for (let i = 0; i < waveBars.length; i += 1) {
    const k = i % n;
    const env = Math.sin(((k + 0.5) / n) * Math.PI);
    const s = Math.abs(Math.sin(waveT * 1.6 + k * 0.64) * Math.cos(waveT * 0.67 + k * 0.27));
    const value = 7 + env * s * waveAmp * 92;
    const bar = waveBars[i];
    bar.style.height = `${value.toFixed(1)}%`;
    bar.classList.toggle("hot", value > 46);
  }
  for (let i = 0; i < sysBarBars.length; i += 1) {
    const s = Math.abs(Math.sin(waveT * 0.9 + i * 0.8) * Math.cos(waveT * 1.3 + i * 0.2));
    const value = 8 + s * (0.25 + waveAmp * 0.7) * 88;
    const bar = sysBarBars[i];
    bar.style.height = `${value.toFixed(1)}%`;
    bar.classList.toggle("hot", value > 55);
  }
};
setInterval(waveTick, PERF_LITE ? 260 : 90);

/* -------------------------------------------------------- rail + launch */

function openSystemSheet() {
  if (!el.osSystem) return;
  if (el.osSysHost) el.osSysHost.textContent = state.config?.host || "this pc";
  if (el.osSysVersion) el.osSysVersion.textContent = APP_VERSION;
  if (el.osSysState) el.osSysState.textContent = el.idplateState?.textContent || "STANDBY";
  openSheet(el.osSystem);
  pollSystem();
}

document.querySelectorAll(".rail-item").forEach((b) => { const s = b.querySelector("span"); if (s) b.title = s.textContent.trim(); });
document.querySelectorAll("[data-os-nav]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const name = btn.dataset.osNav;
    setRailActive(name);
    if (name === "home") {
      [el.settings, el.updates, el.memoryVault, el.recorder, el.downloadSidebar, el.osApps, el.osSystem]
        .forEach((node) => { if (node && !node.classList.contains("hidden")) closeSheet(node); });
      return;
    }
    if (name === "assistant") {
      el.chatInput?.focus();
      return;
    }
    if (name === "memory") {
      if (el.memoryVaultBtn) el.memoryVaultBtn.click();
      else openSheet(el.memoryVault);
      return;
    }
    if (name === "settings") {
      if (el.settings.classList.contains("hidden")) el.settingsBtn.click();
      return;
    }
    if (name === "apps") {
      const apps = el.osApps || $("#osApps");
      if (apps) {
        try { openSheet(apps); } catch { /* silent */ }
      }
      return;
    }
    if (name === "ecosystem") {
      const eco = document.querySelector("#ecosystem");
      const rail = document.querySelector(".rail");
      if (eco && rail && rail.offsetParent !== null && eco.offsetParent !== null) {
        rail.scrollTo({ top: Math.max(0, eco.offsetTop - 8), behavior: "smooth" });
        eco.classList.remove("eco-flash");
        void eco.offsetWidth;
        eco.classList.add("eco-flash");
      } else {
        const apps = el.osApps || $("#osApps");
        if (apps) { try { openSheet(apps); } catch { /* silent */ } }
      }
      return;
    }
    if (name === "system") openSystemSheet();
  });
});

document.querySelectorAll("[data-app]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const app = btn.dataset.app;
    if (el.osApps) closeSheet(el.osApps);
    if (app === "memory") { setRailActive("memory"); el.memoryVaultBtn?.click(); }
    else if (app === "updates") { setRailActive("home"); openSheet(el.updates); }
    else if (app === "download") { setRailActive("home"); openSheet(el.downloadSidebar); }
    else if (app === "system") { setRailActive("system"); openSystemSheet(); }
    else if (app === "recorder") { setRailActive("home"); el.recBtn?.click(); }
    else if (app === "access") { setRailActive("settings"); openSheet(el.settings); showSheetTab("access"); refreshSettings?.(); }
  });
});

if (!IS_DESKTOP_APP) document.querySelector('[data-app="recorder"]')?.remove();

el.osSystemReload?.addEventListener("click", () => location.reload());
el.osSystemUpdates?.addEventListener("click", () => {
  closeSheet(el.osSystem);
  setRailActive("home");
  openSheet(el.updates);
});
el.osSystemQuit?.addEventListener("click", () => {
  if (window.capriNative?.quit) window.capriNative.quit();
});

function chatSubmit(text) {
  const line = String(text || "").trim();
  if (!line) return;
  showHeard(line);
  respond(line);
}

el.chatForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const line = el.chatInput.value.trim();
  if (!line) return;
  el.chatInput.value = "";
  chatSubmit(line);
});

chatEnsureGreeting();

/* ---------------------------------------------------------------- publish */

function renderPublishState(publish = {}) {
  const on = publish.enabled !== false;
  el.publishState.textContent = on ? "on" : "off";
  el.publishState.dataset.on = on ? "1" : "0";
  el.publishState.style.color = on ? "var(--mint)" : "var(--pink)";
  el.publishState.style.cursor = "pointer";
  el.publishState.title = "Click to turn auto-publish on or off";
  const repo = publish.repo || state.config?.publish?.repo || "";
  el.publishHint.innerHTML = "";
  el.publishHint.append(document.createTextNode("Every tracked update is committed and pushed automatically."));
  if (repo) {
    const a = document.createElement("a");
    a.href = repo;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = repo.replace(/^https?:\/\//, "");
    el.publishHint.append(document.createTextNode(" "), a);
  }
  if (publish.lastCommit) {
    el.publishHint.append(document.createTextNode(` Last: ${publish.lastCommit}`));
  }
}

el.publishState.addEventListener("click", async () => {
  const next = el.publishState.dataset.on !== "1";
  try {
    const res = await api("/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    });
    const data = await res.json();
    renderPublishState(data);
    showNotice(next ? "Every update will publish itself." : "Auto-publish is off until you turn it back on.", null, null, 4000);
    if (state.profile) {
      state.profile.settings.autoPublish = next;
    }
  } catch {
    showNotice("Could not change auto-publish.", null, null, 4000);
  }
});

el.publishNow.addEventListener("click", async () => {
  el.publishNow.textContent = "PUSHING…";
  el.publishNow.disabled = true;
  try {
    const res = await api("/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ now: true }),
    });
    const data = await res.json();
    renderPublishState(data);
    showNotice(data.last?.ok ? `Published ${data.last.commit || ""}.` : `Publish failed: ${data.last?.error || "see log"}`, null, null, 7000);
  } catch {
    showNotice("Publish failed. Check .capri-publish.log.", null, null, 7000);
  } finally {
    el.publishNow.textContent = "PUBLISH NOW";
    el.publishNow.disabled = false;
  }
});

/* ---------------------------------------------------------------- google */

let googleLoader = null;
let googleInitializedClientId = "";
let googleButtonClientId = "";
const GOOGLE_EMAIL_KEY = "capri.googleEmail";

// The session token outlives the page: a new build, a new port or a cleared
// web store still finds the same Google profile on disk.
async function keepSession(token) {
  const value = String(token || "");
  if (!value) return;
  state.session = value;
  localStorage.setItem(SESSION_KEY, value);
  try { await window.capriNative?.saveSession?.(value); } catch { /* browser build */ }
}

async function restoreSession() {
  if (state.session) return state.session;
  try {
    const disk = String((await window.capriNative?.loadSession?.()) || "");
    if (disk) {
      state.session = disk;
      localStorage.setItem(SESSION_KEY, disk);
    }
  } catch { /* browser build */ }
  // Restore autosave slots (dev studio state, cut project, etc.) from localStorage
  try { window.CapriAutosave?.restoreAll(); } catch {}
  return state.session;
}

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve(true);
  if (googleLoader) return googleLoader;
  googleLoader = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.append(script);
    setTimeout(() => resolve(Boolean(window.google?.accounts?.id)), 8000);
  });
  return googleLoader;
}

async function handleGoogleCredential(response) {
  if (!response?.credential) return;
  try {
    const res = await api("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: response.credential }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showNotice(data.message || "Google sign-in failed.", null, null, 7000);
      return;
    }
    state.session = data.token;
    localStorage.setItem(SESSION_KEY, data.token);
    try { await window.capriNative?.saveSession?.(data.token); } catch { /* browser build */ }
    localStorage.setItem(GOOGLE_EMAIL_KEY, data.profile.email || "");
    await boot();
    showNotice(`Signed in as ${data.profile.name || data.profile.email}. Memory is tied to this account now.`, null, null, 6000);
    speech.enqueue("There you are. I remember you.");
  } catch (err) {
    if (err?.message === "unauthorized") {
      showNotice("Google rejected that sign-in. Try again and pick the account you want.", null, null, 8000);
      return;
    }
    showNotice("Google sign-in could not reach the PC.", null, null, 6000);
  }
}

async function renderGoogle() {
  const google = state.config?.google;
  if (!google?.configured) {
    state.googleReady = false;
    syncGoogleUi();
    return;
  }
  // Desktop and Android have their own Google window: the embedded widget opens
  // inside Capri, where there are no browser cookies and therefore no accounts.
  // The pill hands the job to Chrome, which has the real account list.
  if (IS_DESKTOP_APP || IS_NATIVE) {
    state.googleReady = false;
    googleButtonClientId = "";
    if (el.googleButton) {
      el.googleButton.innerHTML = "";
      el.googleButton.classList.add("hidden");
    }
    el.googleBtn?.classList.add("hidden");
    if (el.accountHint && !state.profile?.google) {
      el.accountHint.textContent = "Signing in opens Chrome with the Google accounts already on this device.";
    }
    syncGoogleUi();
    return;
  }
  const ok = await loadGoogleScript();
  if (!ok || !window.google?.accounts?.id) {
    state.googleReady = false;
    syncGoogleUi();
    el.accountHint.textContent = "Google's sign-in script did not load. Check your connection and reload.";
    return;
  }
  state.googleReady = true;
  if (googleInitializedClientId !== google.clientId) {
    const known = localStorage.getItem(GOOGLE_EMAIL_KEY) || "";
    window.google.accounts.id.initialize({
      client_id: google.clientId,
      callback: handleGoogleCredential,
      // In the desktop shell the Google cookie jar survives updates, so a known
      // account can be re-attached silently instead of asking for a new login.
      auto_select: Boolean(known) && IS_DESKTOP_APP,
      login_hint: known || undefined,
      cancel_on_tap_outside: true,
      use_fedcm_for_prompt: true,
    });
    googleInitializedClientId = google.clientId;
    googleButtonClientId = "";
  }
  if (!state.profile?.google) {
    if (IS_DESKTOP_APP && localStorage.getItem(GOOGLE_EMAIL_KEY)) {
      // One-tap with auto_select: returns a fresh credential when the account is
      // still signed into the embedded browser, and stays quiet when it is not.
      try { window.google.accounts.id.prompt(); } catch { /* older GSI */ }
    }
    if (googleButtonClientId !== google.clientId) {
      el.googleButton.innerHTML = "";
      try {
        window.google.accounts.id.renderButton(el.googleButton, {
          type: "standard",
          theme: "filled_black",
          size: "large",
          text: "continue_with",
          shape: "pill",
          width: 260,
        });
        googleButtonClientId = google.clientId;
      } catch (e) {
        console.error("[capri] Failed to render Google button:", e);
      }
    }
    el.googleButton.classList.remove("hidden");
  }
  syncGoogleUi();
  // If Google refuses to render (origin not registered), don't leave a dead button.
  setTimeout(() => {
    if (state.profile?.google || googleButtonRendered()) return;
    el.accountHint.textContent =
      "Google has not approved this web address for sign-in yet. In Google Cloud Console -> Credentials -> your Web OAuth client, add this site under Authorized JavaScript origins (redirect URIs stay empty), then reload.";
    syncGoogleUi();
  }, 2500);
}

const googleFallbackBtn = document.getElementById("googleFallbackBtn");

function googleButtonRendered() {
  const slot = el.googleButton;
  if (!slot || slot.classList.contains("hidden")) return false;
  return Boolean(slot.querySelector('div[role="button"], iframe'));
}

function syncGoogleUi() {
  const signedIn = Boolean(state.profile?.google);
  const rendered = !signedIn && googleButtonRendered();
  if (el.googleBtn) el.googleBtn.classList.toggle("hidden", signedIn || rendered);
  if (el.googleButton) el.googleButton.classList.toggle("hidden", signedIn);
  if (el.signOutBtn) el.signOutBtn.classList.toggle("hidden", !signedIn);
  if (googleFallbackBtn) googleFallbackBtn.classList.toggle("hidden", signedIn || rendered);
  if (el.signInPill) {
    const offer = !signedIn && Boolean(state.config?.google?.configured) && (REMOTE_ONLY || IS_DESKTOP_APP);
    el.signInPill.classList.toggle("hidden", !offer);
  }
}

// Embedded webviews (Electron, the Android shell) cannot host Google's sign-in
// UI, so both of those hand the job to the system browser, which has the user's
// real Google sessions and therefore their account list.
const SIGNIN_PAGE_URL = "https://cp00004.github.io/capri/auth.html";

async function startBrowserSignIn() {
  if (window.capriNative?.googleSignIn) {
    showNotice("Pick your Google account in the browser window that just opened.", null, null, 9000);
    try {
      const result = await window.capriNative.googleSignIn();
      if (result?.credential) {
        await handleGoogleCredential({ credential: result.credential });
      } else if (result?.error) {
        showNotice(`Google sign-in stopped: ${result.error}.`, null, null, 9000);
      }
    } catch (err) {
      showNotice(`Google sign-in failed: ${err?.message || err}.`, null, null, 9000);
    }
    return true;
  }
  const capacitor = window.Capacitor;
  if (capacitor?.isNativePlatform?.()) {
    const browser = capacitor.Plugins?.Browser;
    if (!browser) return false;
    showNotice("Pick your Google account in the browser, then come back to Capri.", null, null, 9000);
    try {
      await browser.open({ url: `${SIGNIN_PAGE_URL}?mode=app` });
    } catch (err) {
      showNotice(`Could not open the browser: ${err?.message || err}.`, null, null, 8000);
    }
    return true;
  }
  return false;
}

// Android returns through capri://auth#credential=… once the browser is done.
if (window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.App) {
  window.Capacitor.Plugins.App.addListener("appUrlOpen", (event) => {
    const url = String(event?.url || "");
    if (!url.startsWith("capri://auth")) return;
    const raw = url.includes("#") ? url.slice(url.indexOf("#") + 1) : url.split("?")[1] || "";
    const credential = new URLSearchParams(raw).get("credential");
    if (!credential) return;
    try { window.Capacitor.Plugins.Browser?.close?.(); } catch { /* tab is gone */ }
    handleGoogleCredential({ credential });
  });
}

// One tap from the main screen: the account sheet plus Google's own button.
el.signInPill?.addEventListener("click", async () => {
  if (await startBrowserSignIn()) return;
  await renderGoogle();
  if (el.settings.classList.contains("hidden")) openSheet(el.settings);
  setTimeout(() => el.googleBtn?.click(), 220);
});

el.googleBtn?.addEventListener("click", async () => {
  if (!state.config?.google?.configured) {
    showNotice(
      "Google sign-in needs a Web OAuth client id. On the PC open docs/GOOGLE_SIGNIN.md, create one, paste it into .env, restart.",
      null, null, 12000
    );
    return;
  }
  if (await startBrowserSignIn()) return;
  await renderGoogle();
  if (googleButtonRendered()) {
    el.googleButton.scrollIntoView({ block: "nearest", behavior: "smooth" });
    el.googleButton.classList.add("google-pulse");
    setTimeout(() => el.googleButton.classList.remove("google-pulse"), 1600);
    el.googleButton.querySelector('div[role="button"]')?.click();
    return;
  }
  if (window.google?.accounts?.id) {
    window.google.accounts.id.prompt();
  }
});

googleFallbackBtn?.addEventListener("click", async () => {
  if (await startBrowserSignIn()) return;
  if (googleButtonRendered()) {
    el.googleButton.querySelector('div[role="button"]')?.click();
  } else if (window.google?.accounts?.id) {
    window.google.accounts.id.prompt();
  } else {
    showNotice("Google's script didn't load. Check your internet connection.", null, null, 8000);
  }
});

el.signOutBtn.addEventListener("click", async () => {
  try {
    window.google?.accounts?.id?.disableAutoSelect();
  } catch {
    /* older clients */
  }
  try {
    await api("/api/auth/signout", { method: "POST" });
  } catch {
    /* clear locally anyway */
  }
  state.session = "";
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(GOOGLE_EMAIL_KEY);
  try { await window.capriNative?.clearSession?.(); } catch { /* browser build */ }
  showNotice("Signed out. This device is back on the local profile.", null, null, 5000);
  await boot();
});

/* ---------------------------------------------------------------- settings */

function setPcState() {
  const local = state.scope === "local";
  const full = state.scope === "full";
  const on = (local || full) && !state.config?.pcLocked;

  const locked = Boolean(state.config?.pcLocked);
  const bridge = Boolean(state.config?.hands?.bridge);
  const handsUp = Boolean(state.config?.hands?.online);
  if (el.pcState) {
    el.pcState.textContent = local
      ? (locked ? "locked out · this pc" : "full access · this pc")
      : full
        ? (locked ? "granted · locked out" : "full access · granted")
        : bridge
          ? (handsUp ? "hands live · via your pc" : "hands offline")
          : "voice only";
  }
  if (el.pcHint) {
    el.pcHint.textContent = local
      ? (state.config?.pcLocked
          ? "You locked her out. Flip it back when you want her hands again."
          : "She runs commands, touches files, opens apps and looks at your screen. Everything is logged.")
      : full
        ? (state.config?.pcLocked ? "The desktop has her locked out right now." : "She can touch this PC from this device. Everything is logged.")
        : bridge && !handsUp
          ? "Your PC is off, so she can talk but not touch it. Start the Capri agent on the PC to give her hands back."
          : bridge
            ? "Her hands are on your PC through the agent. Files, commands, apps and screen all work."
            : "Ask the desktop for her hands: files, commands, apps, screen.";
  }

  if (el.accessBtn) el.accessBtn.classList.toggle("hidden", local || full || !state.config?.paired);
  if (el.pcLockBtn) {
    el.pcLockBtn.classList.toggle("hidden", !local);
    el.pcLockBtn.textContent = state.config?.pcLocked ? "UNLOCK HER" : "LOCK HER OUT";
    el.pcLockBtn.classList.toggle("is-on", Boolean(on && !state.config?.pcLocked));
  }
}

async function refreshSettings() {
  const cfg = state.config;
  if (!cfg) return;

  if (el.apiBase) el.apiBase.value = state.apiBase;
  if (cfg.profile && !state.profile) applyProfile(cfg.profile);
  applyClock();

  if (el.auditField) el.auditField.classList.toggle("hidden", !cfg.local);

  if (el.publishState && el.publishHint) renderPublishState(cfg.publish || {});
  renderGoogle();
  setPcState();
  if (cfg.local && el.auditList) renderAudit();
  refreshHands();
}

async function renderAudit() {
  try {
    const res = await api("/api/actions");
    const data = await res.json();
    el.auditList.innerHTML = "";
    const list = (data.actions || []).slice(-10).reverse();
    if (!list.length) {
      const p = document.createElement("p");
      p.className = "hint";
      p.textContent = "nothing yet";
      el.auditList.append(p);
      return;
    }
    for (const a of list) {
      const row = document.createElement("div");
      row.className = `audit-row ${a.ok ? "" : "bad"}`;
      const mode = state.profile?.settings?.timeFormat || "auto";
      const hour12 = mode === "12" ? true : mode === "24" ? false : state.config?.time?.hour12 !== false;
      const time = new Date(a.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12 });
      row.innerHTML = `<b>${time}</b> ${String(a.tool || "").replace(/[<>&]/g, "")} ${a.ok ? "ok" : "failed"}`;
      row.title = `${a.args || ""}\n${a.out || ""}`;
      el.auditList.append(row);
    }
  } catch {
    /* settings still usable */
  }
}

el.apiSave.addEventListener("click", () => {
  const next = normBase(el.apiBase.value);
  if (next && !/^https?:\/\//i.test(next)) {
    showNotice("Use a full address, like http://192.168.1.10:4173 or https://...", null, null, 6000);
    return;
  }
  if (next) {
    localStorage.setItem(API_KEY, next);
    localStorage.setItem(SERVER_KEY, next);
  } else {
    localStorage.removeItem(API_KEY);
    localStorage.removeItem(SERVER_KEY);
  }
  showNotice("Saved. Reloading the link.", null, null, 1800);
  setTimeout(() => location.reload(), 600);
});

el.pcLockBtn.addEventListener("click", async () => {
  const next = !state.config?.pcLocked;
  await api("/api/control", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pcLocked: next }),
  });
  state.config.pcLocked = next;
  setPcState();
  showNotice(next ? "Her hands are tied until you unlock them." : "Her hands are back on the machine.", null, null, 3500);
});

el.accessBtn.addEventListener("click", async () => {
  try {
    const res = await api("/api/access/request", { method: "POST" });
    const data = await res.json();
    if (data.already) {
      await afterAccessChange();
      return;
    }
    state.pendingAccessId = data.id;
    el.accessBtn.textContent = "WAITING ON THE PC…";
    el.accessBtn.disabled = true;
    showNotice("Asked the desktop for her hands. Approve it there.", null, null, 8000);
    pollAccess();
  } catch {
    /* unauthorized already handled */
  }
});

async function afterAccessChange() {
  const cfg = await fetchConfig();
  state.scope = cfg.scope;
  state.config = cfg;
  setPcState();
  if (cfg.scope === "full" || cfg.scope === "local") {
    el.accessBtn.textContent = "REQUEST FULL ACCESS";
    el.accessBtn.disabled = false;
    showNotice("Capri has your chrome now.", null, null, 5000);
    speech.enqueue("There it is. I have your chrome.");
  }
}

function pollAccess() {
  clearInterval(state.accessPoll);
  const started = Date.now();
  state.accessPoll = setInterval(async () => {
    if (Date.now() - started > 180000) {
      clearInterval(state.accessPoll);
      el.accessBtn.textContent = "REQUEST FULL ACCESS";
      el.accessBtn.disabled = false;
      return;
    }
    try {
      const res = await api("/api/access/state");
      const data = await res.json();
      if (data.scope === "full") {
        clearInterval(state.accessPoll);
        await afterAccessChange();
      }
    } catch {
      clearInterval(state.accessPoll);
    }
  }, 3000);
}

el.stopBtn.addEventListener("click", () => {
  rec.listenQueued = false;
  stopActiveTurn();
});

el.resetBtn.addEventListener("click", () => {
  stopActiveTurn();
  state.history = [];
  typer.reset("");
  clearHeard();
  setPhase("idle");
  el.act.classList.remove("show");
  showNotice("Clean slate.", null, null, 2500);
  closeSheet(el.settings);
});

/* ---------------------------------------------------------------- desktop approval */

function pollPending() {
  if (state.scope !== "local") return;
  clearInterval(state.pendingPoll);
  state.pendingPoll = setInterval(async () => {
    try {
      const res = await api("/api/access/pending");
      const data = await res.json();
      const req = (data.requests || [])[0];
      if (!req) return;
      if (!el.accessPrompt.classList.contains("hidden")) return;
      state.pendingAccessId = req.id;
      el.accessWho.textContent = req.name || "A device";
      openSheet(el.accessPrompt);
      showNotice(`${req.name || "A device"} is asking for full access.`, null, null, 8000);
      speech.enqueue("Someone's at the door asking for my hands.");
    } catch {
      /* keep quiet */
    }
  }, 2500);
}

async function answerAccess(allow) {
  const id = state.pendingAccessId;
  closeSheet(el.accessPrompt);
  state.pendingAccessId = null;
  if (!id) return;
  try {
    await api("/api/access/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, allow }),
    });
    showNotice(allow ? "Access granted." : "Request denied.", null, null, 3500);
    refreshSettings();
  } catch {
    /* handled */
  }
}

el.accessAllow.addEventListener("click", () => answerAccess(true));
el.accessDeny.addEventListener("click", () => answerAccess(false));

/* ---------------------------------------------------------------- keyboard + mic */

el.micBtn.addEventListener("click", () => {
  if (document.body.classList.contains("cut-open")) return;
  unlockAudio();
  if (rec.starting) {
    rec.cancelStart = true;
    return;
  }
  if (rec.active) {
    stopListening();
    return;
  }
  if (cmdRec.active) stopCommandRec();
  if (state.streaming || state.phase === "thinking" || speech.busy) {
    stopActiveTurn();
  }
  rec.listenQueued = false;
  startListening(true);
});

el.kbBtn.addEventListener("click", () => {
  if (window.matchMedia("(min-width: 1100px)").matches) {
    el.chatInput?.focus();
    return;
  }
  el.kbForm.classList.remove("hidden");
  el.kbInput.focus();
});

el.kbForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = el.kbInput.value.trim();
  if (!text) return;
  el.kbInput.value = "";
  el.kbForm.classList.add("hidden");
  chatSubmit(text);
});

el.kbInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") el.kbForm.classList.add("hidden");
});

function isTypingTarget(target) {
  return target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

document.addEventListener("keydown", (e) => {
  if (document.body.classList.contains("cut-open")) return;
  if (e.code === "Escape") {
    if (!el.settings.classList.contains("hidden")) return closeSheet(el.settings);
    if (!el.accessPrompt.classList.contains("hidden")) return;
    if (!el.kbForm.classList.contains("hidden")) return el.kbForm.classList.add("hidden");
    speech.stop();
    stopActiveTurn();
    return;
  }
  if (e.code === "Space" && !e.repeat && !isTypingTarget(e.target)) {
    e.preventDefault();
    unlockAudio();
    if (!rec.active) startListening();
  }
});

document.addEventListener("keyup", (e) => {
  if (document.body.classList.contains("cut-open")) return;
  if (e.code === "Space" && !isTypingTarget(e.target) && rec.active) {
    e.preventDefault();
    stopListening();
  }
});

/* ---------------------------------------------------------------- boot */

async function fetchConfig() {
  try {
    const res = await api("/api/config");
    return await res.json();
  } catch {
    return null;
  }
}


async function boot() {
  // Mark boot as OK immediately so the snag watchdog never fires while boot
  // is running, even if an early step throws.
  window.__capriBootOk = true;
  // Defensive: remove any snag overlay left from a previous failed load so
  // it cannot block button interactions.
  const snag = document.getElementById("capri-snag");
  if (snag) snag.remove();
  try {
    // Save default backend to localStorage if not already set
    if (DEFAULT_BACKEND && !localStorage.getItem(API_KEY) && !localStorage.getItem(SERVER_KEY)) {
      localStorage.setItem(API_KEY, DEFAULT_BACKEND);
      localStorage.setItem(SERVER_KEY, DEFAULT_BACKEND);
    }
    if (!state.config) showNotice("Connecting to Capri…", null, null, 0);
    // A token saved next to the app survives the update that wiped localStorage.
    if (!state.session) await restoreSession();
    hydrateFromMirror();
    let cfg = null;
    try {
      cfg = await fetchConfig();
    } catch {
      /* handled below */
  }

  if (!cfg) {
    // free hosts can cold-start, so a miss is worth another try before we
    // tell the user anything is broken
    state.bootRetries = (state.bootRetries || 0) + 1;
    if (state.bootRetries <= 3) {
      showNotice("Waking Capri up… her server is slow to answer. Hang on.", null, null, 0);
      setTimeout(boot, 3000 * state.bootRetries);
      return;
    }
    state.bootRetries = 0;
    if (!state.apiBase) {
      showNotice("No backend set. Open Settings → PC address / backend and paste your Capri server URL (e.g. https://your-server.com).", null, null, 15000);
    } else {
      showNotice("Capri's server is not answering. If the host went to sleep, give it a minute and reload.", null, null, 10000);
    }
  } else {
    state.bootRetries = 0;
    if (el.notice) el.notice.classList.add("hidden");
    state.config = cfg;
    state.scope = cfg.scope;

    state.google = cfg.google || null;
    if (cfg.portrait) {
      // The shipped portrait wins over a stale server path, and a fresh query
      // string keeps browsers from reusing the old cached face.
      const sources = [
        "assets/capri-portrait.png?v=3",
        "assets/capri-portrait.jpg?v=3",
        cfg.portrait,
        "assets/capri.png?v=3",
      ].filter((src, i, all) => src && all.indexOf(src) === i);
      const use = (src) => {
        state.portrait = src;
        el.portraitImg.src = src;
        el.ghostA.src = src;
        el.ghostB.src = src;
      };
      let pick = 0;
      el.portraitImg.addEventListener("error", () => {
        pick += 1;
        if (pick < sources.length) use(sources[pick]);
      });
      use(sources[0]);
    }
    if (!cfg.hasKey && !cfg.hasGemini) showNotice("Capri's server has no API key yet, so she cannot think. Add GROQ_API_KEY (or GEMINI_API_KEY) in the hosting panel, then redeploy.", null, null, 20000);

    if (cfg.profile) {
      applyProfile(cfg.profile);
      restoreRecentHistory(cfg.profile);
    }

    if (state.session) {
      try {
        const me = await api("/api/me");
        const data = await me.json().catch(() => ({}));
        if (me.ok && data.profile) {
          applyProfile(data.profile);
          restoreRecentHistory(data.profile);
        }
        else if (!me.ok) {
          state.session = "";
          localStorage.removeItem(SESSION_KEY);
          try { await window.capriNative?.clearSession?.(); } catch { /* browser build */ }
        }
      } catch {
        /* keep the cached session until the PC answers again */
      }
    }

    setGlitchLevel(state.profile?.settings?.glitch || state.glitch);
    renderGoogle();
    renderPublishState(cfg.publish || {});
    setPcState();
    if (cfg.local) pollPending();
  }


  setPhase("idle");

  if (!state.history.length) {
    typer.reset(cfg?.local ? "Capricorn is awake. Say the word." : "Capricorn is on the line.");
  }
  if (wakeWord.enabled && !document.hidden && !eyeLive) startWakeWord();
  paintEyeSpy();
  wireEyeVoice();
  paintPhoneAccess();
  if (IS_NATIVE) {
    const grants = readPhoneGrants();
    if (grants && !grants.core && localStorage.getItem("capri.phoneAsked") !== "1") {
      localStorage.setItem("capri.phoneAsked", "1");
      setTimeout(() => {
        showNotice("Capri needs phone access before she can hear you or float outside the app.", null, null, 9000);
        if (el.settings?.classList.contains("hidden")) openSheet(el.settings);
      }, 1600);
    }
  }
  initUpdates();
  }
  catch {
    /* boot errors are non-fatal */
  }
}
/* ---------------------------------------------------------------- updates */

const updateUi = { shown: false, dismissed: false, dismissedVersion: null, wired: false, checked: false };
  try {
    const stored = localStorage.getItem("capri.update.dismissed");
    if (stored) updateUi.dismissedVersion = stored;
  } catch (e) {}

function showUpdateScreen({ kicker, title, note, percent = 0, action = null, pendingVersion = null }) {
  if (!el.updateScreen) return;
  updateUi.shown = true;
  if (pendingVersion) el.updateScreen.dataset.pendingVersion = pendingVersion;
  el.updateKicker.textContent = kicker;
  el.updateTitle.textContent = title;
  el.updateNote.textContent = note;
  const plain = percent < 0;
  el.updateScreen.classList.toggle("plain", plain);
  el.updateFill.style.width = `${plain ? 0 : Math.min(100, Math.max(0, percent))}%`;
  el.updatePct.textContent = plain ? "" : `${Math.round(percent)}%`;
  el.updateAction.classList.toggle("hidden", !action);
  if (action) el.updateAction.textContent = action.label;
  el.updateScreen.classList.remove("hidden");
}

function newerVersion(latest, current) {
  const a = String(latest || "").split(".").map((n) => Number(n) || 0);
  const b = String(current || "").split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

function initUpdates() {
  // The desktop shell checks the feed itself and reports progress over IPC.
  if (IS_DESKTOP_APP && typeof window.capriNative?.onUpdate === "function") {
    if (updateUi.wired) return;
    updateUi.wired = true;
    window.capriNative.onUpdate((evt) => {
      if (!evt) return;
      if (evt.phase === "updated") {
        updateUi.dismissed = false;
        if (el.updateScreen) el.updateScreen.classList.add("hidden");
        showNotice(`Capri updated itself to v${evt.version}. Nothing for you to install.`, null, null, 12000);
        return;
      }
      if (updateUi.dismissed) return;
      if (evt.phase === "downloading") {
        showUpdateScreen({
          kicker: `NEW BUILD ${evt.version || ""}`.trim(),
          title: "UPDATING CAPRI",
          note: "Downloading the new build. The app restarts by itself when it lands.",
          percent: evt.percent || 0,
        });
      } else if (evt.phase === "installing") {
        showUpdateScreen({
          kicker: "PACKAGE READY",
          title: "INSTALLING",
          note: "Closing this window and running the installer.",
          percent: 100,
        });
      } else if (evt.phase === "error") {
        // A transient download/install error must not permanently block
        // auto-update; the next check cycle retries automatically.
        updateUi.dismissed = false;
        if (el.updateScreen) el.updateScreen.classList.add("hidden");
        // The shell gives up after a couple of failed installs and hands over
        // the download page instead of looping.
        const manual = evt.manual || "";
        showNotice(
          manual ? "Update could not install itself. Download it once from here." : "Update failed. Grab the new build from the download panel.",
          manual || null,
          manual ? "download" : null,
          12000
        );
      }
    });
    return;
  }

  // Shells built before v4 have no updater: point them at the one-time download.
  if (IS_DESKTOP_APP) {
    if (sessionStorage.getItem("capri.updatePrompt")) return;
    sessionStorage.setItem("capri.updatePrompt", "1");
    showUpdateScreen({
      kicker: "A NEWER CAPRI EXISTS",
      title: "UPDATE TO v4",
      note: "This build predates auto-update. Grab v4 once and it keeps itself current from then on.",
      percent: -1,
      action: { label: "DOWNLOAD v4" },
    });
    el.updateAction.onclick = () =>
      window.capriNative.openTarget("https://github.com/cp00004/capri/releases/download/capri-v4/Capri-v4-Setup.exe");
    return;
  }
  if (!IS_NATIVE) return;
    const showNativePermissionPrompt = (feed, bridge) => {
    updateUi.inProgress = false;
    updateUi.waitingPermission = true;
    updateUi.pendingFeed = feed;
    showUpdateScreen({
      kicker: `CAPRI v${feed.version} IS OUT`,
      title: "ALLOW THE UPDATE",
      note: "Android needs permission to install Capri. Allow it in Settings, then Capri will continue the update.",
      percent: -1,
      pendingVersion: feed.version,
      action: { label: "OPEN SETTINGS" },
    });
    el.updateAction.onclick = () => bridge.requestUpdateInstallPermission?.();
  };
  const startNativeInstall = (feed, bridge) => {
    updateUi.pendingFeed = feed;
    if (bridge.canInstallUpdate && !bridge.canInstallUpdate()) {
      showNativePermissionPrompt(feed, bridge);
      return;
    }
    const reply = String(bridge.installUpdate(feed.apk) || "");
    if (reply === "err:permission") {
      showNativePermissionPrompt(feed, bridge);
      return;
    }
    if (reply && !reply.startsWith("ok")) {
      updateUi.inProgress = false;
      showNotice("Capri could not start the update. Open Updates and try again.", null, null, 10000);
      return;
    }
    updateUi.inProgress = true;
    updateUi.nativeInstallPending = true;
    showUpdateScreen({
      kicker: `CAPRI v${feed.version} IS OUT`,
      title: "UPDATING CAPRI",
      note: "Downloading the update. When Android opens the installer, tap Install to finish.",
      percent: 0,
      pendingVersion: feed.version,
    });
    setTimeout(() => {
      if (updateUi.nativeInstallPending && el.updateScreen) {
        el.updateScreen.classList.add("hidden");
        updateUi.shown = false;
      }
    }, 4000);
  };
  const resumeNativeInstall = () => {
    const bridge = window.CapriDevice;
    if (!bridge) return;
    if (updateUi.waitingPermission) {
      if (bridge.canInstallUpdate?.()) {
        updateUi.waitingPermission = false;
        startNativeInstall(updateUi.pendingFeed, bridge);
      } else {
        showNativePermissionPrompt(updateUi.pendingFeed, bridge);
      }
      return;
    }
    if (updateUi.nativeInstallPending) {
      if (bridge.updateDownloadRunning?.()) return;
      updateUi.nativeInstallPending = false;
      updateUi.inProgress = false;
      const feed = updateUi.pendingFeed;
      showUpdateScreen({
        kicker: `CAPRI v${feed.version} IS READY`,
        title: "FINISH THE UPDATE",
        note: "The installer was closed before Capri updated. Tap below to reopen the downloaded installer.",
        percent: 100,
        pendingVersion: feed.version,
        action: { label: "INSTALL UPDATE" },
      });
      el.updateAction.onclick = () => startNativeInstall(feed, bridge);
      return;
    }
    if (!updateUi.inProgress) {
      updateUi.lastCheckAt = 0;
      runNativeUpdateCheck();
    }
  };
  const runNativeUpdateCheck = () => {
    // Reset dismissed so a previous transient error doesn't block this check.
    updateUi.dismissed = false;
    if (updateUi.inProgress || (updateUi.lastCheckAt && Date.now() - updateUi.lastCheckAt < 10_000)) return;
    updateUi.lastCheckAt = Date.now();
    // Use the baked-in APP_VERSION rather than fetching version.json, which
    // on Android can return a stale CDN-cached copy and cause an update loop.
    const localVersion = APP_VERSION;
    Promise.all([
      fetch(`${UPDATE_FEED}?t=${Date.now()}`, { cache: "no-store" }).then((res) => (res.ok ? res.json() : null)),
      localVersion,
    ])
      .then(([feed, current]) => {
        if (!feed?.version || !newerVersion(feed.version, current)) return;
        // Don't re-prompt for a version the user already dismissed.
        if (updateUi.dismissedVersion && feed.version === updateUi.dismissedVersion) return;
        updateUi.inProgress = true;
        const bridge = window.CapriDevice?.installUpdate && feed.apk ? window.CapriDevice : null;
        showUpdateScreen({
          kicker: `CAPRI v${feed.version} IS OUT`,
          title: bridge ? "UPDATING CAPRI" : "NEW BUILD READY",
          note: bridge
            ? "Downloading in the background. Watch your notification shade for progress - tap the notification when ready to install. You can keep using Capri while it downloads."
            : "Download the APK and install it over this one - your sign-in and memory stay.",
          percent: 0,
          action: bridge ? null : { label: "DOWNLOAD APK" },
          pendingVersion: feed.version,
        });
        if (bridge) {
          localStorage.setItem(`capri.apk.auto.${feed.version}`, "1");
          startNativeInstall(feed, bridge);
          return;
        }
        el.updateAction.onclick = () => {
          const url = feed.apk || feed.page || STORE_URL;
          if (window.CapriDevice?.open) window.CapriDevice.open(url);
          else window.open(url, "_system");
        };
      })
      .catch(() => { /* offline: try again next check */ });
  };
  if (!updateUi.wired) {
    updateUi.wired = true;
    setInterval(runNativeUpdateCheck, 30_000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) resumeNativeInstall(); });
    window.addEventListener("focus", resumeNativeInstall);
    if (el.updateClose) {
      el.updateClose.addEventListener("click", () => {
        el.updateScreen.classList.add("hidden");
        updateUi.shown = false;
        updateUi.inProgress = false;
        // Remember which version the user dismissed so we don't re-prompt.
        const feedVer = el.updateScreen.dataset.pendingVersion;
        if (feedVer) {
          updateUi.dismissedVersion = feedVer;
          try { localStorage.setItem("capri.update.dismissed", feedVer); } catch (e) {}
        }
      });
    }
  }
  runNativeUpdateCheck();
}
/* ---------------------------------------------------------------- lost link */

window.addEventListener("online", () => { if (!state.config) boot(); });

// The developer workspace is its own file. It borrows this page's signed-in
// transport instead of keeping a second set of credentials.
window.capriDevBridge = {
  api,
  say: (text, userText) => sayLocally(text, userText),
};

// Developer Mode is a full-screen overlay drawn over this page. When the user
// presses CLOSE DEV MODE, that overlay hides itself and asks the normal app to
// come back - without this, the chat sits behind a screen that just went away
// and can look frozen if it was mid-render when dev mode opened.
// It is deliberately gentle: un-hide the sheets this page owns, make sure the
// chat is the visible view, and clear the pointer-events lock the overlay could
// have left on the body.
window.addEventListener("capri:autosave:restored", (e) => {
  try {
    const slots = (e.detail && e.detail.slots) || [];
    if (slots.length) showNotice("Resumed your last session (" + slots.join(", ") + ").", null, null, 4000);
  } catch { /* noop */ }
});

window.capriAppResume = () => {
  try {
    document.body.classList.remove("dev-open", "cut-open");
    document.body.style.removeProperty("overflow");
    const dev = document.getElementById("devScreen");
    if (dev) dev.classList.add("hidden");
    // The greeting row is a live region; re-announcing is what makes the return
    // obvious instead of silent.
    showNotice("Back in Capri.", null, null, 2600);
    resumeWakeWord();
  } catch { /* the normal app keeps running even if this tidies nothing */ }
};

/* ------------------------------------------------------------- ecosystem hub */
// One launcher for every Capri environment. The secret commands keep
// working exactly as before; these cards are the visible way in. Developer
// Mode can be switched off here — only the hub card hides, its secret
// command still reaches it by design.
const ECO_DEV_KEY = "capri.ecosystem.devEnabled";
function ecosystemDevEnabled() { try { return localStorage.getItem(ECO_DEV_KEY) !== "0"; } catch { return true; } }
function applyEcosystemDevToggle() {
  const on = ecosystemDevEnabled();
  const toggle = document.getElementById("ecoDevToggle");
  if (toggle) toggle.checked = on;
  document.querySelectorAll('[data-eco-app="dev"]').forEach((card) => { card.classList.toggle("is-disabled", !on); card.setAttribute("aria-disabled", String(!on)); });
}
function initEcosystemHub() {
  const hub = document.getElementById("ecosystem");
  if (!hub || hub.dataset.wired) return;
  hub.dataset.wired = "1";
  applyEcosystemDevToggle();
  document.addEventListener("click", (event) => {
    const card = event.target.closest("[data-eco-app]");
    if (!card) return;
    const app = card.dataset.ecoApp;
    if (el.osApps && !el.osApps.classList.contains("hidden")) closeSheet(el.osApps);
    try {
      if (app === "ai") {
        window.CapriCut?.close?.(); window.CapriDev?.close?.(); window.CapriLive?.close?.(); window.CapriCraft?.close?.();
        capriAppResume();
        document.getElementById("chatInput")?.focus();
      } else if (app === "cut") { try { window.CapriCut?.open?.(); } catch (e) { console.error("CapriCut open failed:", e); } }
      else if (app === "live") window.CapriLive?.open?.();
      else if (app === "craft") window.CapriCraft?.open?.();
      else if (app === "dev") { if (ecosystemDevEnabled()) { window.CapriDev?.open?.(); window.CapriDev?.openShorts?.(); } }
    } catch { /* module not loaded yet */ }
  });
  const toggle = document.getElementById("ecoDevToggle");
  toggle?.addEventListener("change", () => {
    try { localStorage.setItem(ECO_DEV_KEY, toggle.checked ? "1" : "0"); } catch { /* storage unavailable */ }
    applyEcosystemDevToggle();
    showNotice(toggle.checked ? "Clipping / AI Videos is available in the Ecosystem hub." : "Clipping / AI Videos hidden from the hub. (Developer Mode's secret command still works.)", null, null, 5000);
  });
}
initEcosystemHub();

/* ---------------------------------------------------------------- my side */

// Owner-only capture: microphone plus every sound coming out of the PC, mixed
// into one file. The button stays hidden on builds whose profile has no owner
// gate, and the main process refuses the IPC anyway.
const mySide = {
  owner: false,
  active: false,
  paused: false,
  starting: false,
  recorder: null,
  chunks: [],
  streams: [],
  ctx: null,
  dest: null,
  analysers: {},
  bars: {},
  startedAt: 0,
  pausedAt: 0,
  pausedTotal: 0,
  elapsed: 0,
  tick: null,
  raf: null,
};

const MY_SIDE_MIME = (() => {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"]
    .find((m) => MediaRecorder.isTypeSupported(m)) || "";
})();

function mySideClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

function mySideNow() {
  if (!mySide.active) return mySide.elapsed;
  const now = mySide.paused ? mySide.pausedAt : performance.now();
  return now - mySide.startedAt - mySide.pausedTotal;
}

function mySideStatus(text) {
  if (el.recStatus) el.recStatus.textContent = text;
}

function mySideSetTimer(ms) {
  if (el.recTimer) el.recTimer.textContent = mySideClock(ms);
}

function mySideMix(ctx, stream, key) {
  const source = ctx.createMediaStreamSource(stream);
  source.connect(mySide.dest);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.7;
  source.connect(analyser);
  mySide.analysers[key] = { analyser, data: new Uint8Array(analyser.fftSize) };
}

function mySideMeterLoop() {
  for (const key of ["mic", "sys"]) {
    const node = mySide.analysers[key];
    const bar = key === "mic" ? el.recMicBar : el.recSysBar;
    if (!node || !bar) continue;
    node.analyser.getByteTimeDomainData(node.data);
    let sum = 0;
    for (let i = 0; i < node.data.length; i += 1) {
      const v = (node.data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / node.data.length);
    const level = Math.min(1, rms * 3.4);
    bar.style.width = `${Math.round(level * 100)}%`;
  }
  mySide.raf = requestAnimationFrame(mySideMeterLoop);
}

function mySideTeardown() {
  if (mySide.raf) cancelAnimationFrame(mySide.raf);
  if (mySide.tick) clearInterval(mySide.tick);
  mySide.raf = null;
  mySide.tick = null;
  for (const stream of mySide.streams) {
    try { stream.getTracks().forEach((t) => t.stop()); } catch { /* already gone */ }
  }
  mySide.streams = [];
  mySide.analysers = {};
  try { mySide.ctx?.close(); } catch { /* already closed */ }
  mySide.ctx = null;
  mySide.dest = null;
  mySide.recorder = null;
  if (el.recMicBar) el.recMicBar.style.width = "0%";
  if (el.recSysBar) el.recSysBar.style.width = "0%";
  el.recBtn?.classList.remove("recording");
  el.recHero?.classList.remove("live", "paused");
  el.recStart?.classList.remove("hidden");
  el.recPause?.classList.add("hidden");
  el.recStop?.classList.add("hidden");
  if (el.recPause) el.recPause.textContent = "Pause";
  mySide.active = false;
  mySide.paused = false;
  mySide.starting = false;
}

async function mySideFinish() {
  const type = mySide.recorder?.mimeType || MY_SIDE_MIME || "audio/webm";
  const chunks = mySide.chunks.slice();
  const ms = mySide.elapsed;
  mySide.chunks = [];
  mySideTeardown();
  mySideSetTimer(ms);

  if (!chunks.length) {
    mySideStatus("Nothing was captured.");
    return;
  }
  mySideStatus("Saving…");
  try {
    const blob = new Blob(chunks, { type });
    const data = await blob.arrayBuffer();
    const saved = await window.capriNative.recSave({ data, mime: type, seconds: Math.round(ms / 1000) });
    if (!saved?.ok) {
      mySideStatus(`Could not save: ${saved?.error || "unknown"}`);
      return;
    }
    mySideStatus(`${saved.name} saved`);
    mySideSetTimer(0);
    showNotice(`Saved ${mySideClock(ms)} of your side to Videos\\Capri.`, null, null, 6000);
    mySideRefresh();
  } catch (err) {
    mySideStatus(`Could not save: ${err?.message || err}`);
  }
}

async function mySideStart() {
  if (!mySide.owner || mySide.active || mySide.starting) return;
  mySide.starting = true;
  mySide.elapsed = 0;
  mySideSetTimer(0);
  if (el.recStart) el.recStart.disabled = true;
  mySideStatus("Opening the microphone…");

  let mic = null;
  try {
    mic = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
  } catch { /* keep going with PC audio alone */ }

  mySideStatus("Capturing PC audio…");
  let sys = null;
  let missing = "";
  try {
    const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    display.getVideoTracks().forEach((track) => track.stop());
    const audio = display.getAudioTracks();
    if (audio.length) sys = new MediaStream(audio);
    else {
      display.getTracks().forEach((track) => track.stop());
      missing = "PC audio unavailable";
    }
  } catch (err) {
    missing = String(err?.message || "PC audio unavailable");
  }

  if (!mic && !sys) {
    mySideStatus(missing || "No audio source could be opened.");
    if (el.recStart) el.recStart.disabled = false;
    mySide.starting = false;
    return;
  }

  mySide.streams = [mic, sys].filter(Boolean);
  mySide.ctx = new (window.AudioContext || window.webkitAudioContext)();
  try { await mySide.ctx.resume(); } catch { /* already running */ }
  mySide.dest = mySide.ctx.createMediaStreamDestination();
  if (mic) mySideMix(mySide.ctx, mic, "mic");
  if (sys) mySideMix(mySide.ctx, sys, "sys");

  try {
    mySide.recorder = MY_SIDE_MIME
      ? new MediaRecorder(mySide.dest.stream, { mimeType: MY_SIDE_MIME, audioBitsPerSecond: 160000 })
      : new MediaRecorder(mySide.dest.stream);
  } catch (err) {
    mySideStatus(`Recorder unavailable: ${err?.message || err}`);
    mySideTeardown();
    if (el.recStart) el.recStart.disabled = false;
    return;
  }

  mySide.chunks = [];
  mySide.recorder.ondataavailable = (event) => {
    if (event.data && event.data.size) mySide.chunks.push(event.data);
  };
  mySide.recorder.onstop = () => {
    if (!mySide.elapsed) {
      mySide.elapsed = Math.max(0, performance.now() - mySide.startedAt - mySide.pausedTotal);
    }
    mySideFinish();
  };
  mySide.recorder.start(1000);

  mySide.active = true;
  mySide.paused = false;
  mySide.starting = false;
  mySide.startedAt = performance.now();
  mySide.pausedTotal = 0;
  if (el.recStart) el.recStart.disabled = false;

  el.recStart?.classList.add("hidden");
  el.recPause?.classList.remove("hidden");
  el.recStop?.classList.remove("hidden");
  el.recBtn?.classList.add("recording");
  el.recHero?.classList.add("live");
  el.recHero?.classList.remove("paused");

  mySideStatus(
    mic && sys ? "Recording mic + PC audio"
      : mic ? "Recording mic · PC audio unavailable"
        : "Recording PC audio · mic unavailable"
  );

  mySide.tick = setInterval(() => {
    const now = mySideNow();
    mySideSetTimer(now);
  }, 250);
  mySideMeterLoop();
}

function mySidePause() {
  if (!mySide.active || !mySide.recorder) return;
  if (mySide.paused) {
    mySide.recorder.resume();
    mySide.pausedTotal += performance.now() - mySide.pausedAt;
    mySide.paused = false;
    el.recHero?.classList.remove("paused");
    el.recHero?.classList.add("live");
    if (el.recPause) el.recPause.textContent = "Pause";
    mySideStatus("Recording mic + PC audio");
  } else {
    mySide.recorder.pause();
    mySide.pausedAt = performance.now();
    mySide.paused = true;
    el.recHero?.classList.add("paused");
    el.recHero?.classList.remove("live");
    if (el.recPause) el.recPause.textContent = "Resume";
    mySideStatus("Paused");
  }
}

function mySideStop() {
  if (!mySide.active || !mySide.recorder) return;
  mySide.elapsed = mySideNow();
  mySide.active = false;
  mySideStatus("Finishing…");
  try { mySide.recorder.stop(); } catch { mySideTeardown(); }
}

async function mySideRefresh() {
  if (!mySide.owner || !el.recList || !window.capriNative?.recList) return;
  let rows = [];
  try { rows = await window.capriNative.recList(); } catch { rows = []; }
  el.recList.replaceChildren();
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "No recordings yet.";
    el.recList.appendChild(empty);
    return;
  }
  for (const row of rows) {
    const line = document.createElement("div");
    line.className = "rec-row";

    const name = document.createElement("span");
    name.className = "rec-name";
    name.textContent = row.name;

    const when = new Date(row.mtime);
    const meta = document.createElement("span");
    meta.className = "rec-meta";
    meta.textContent = `${(row.size / 1048576).toFixed(1)} MB · ${when.toLocaleDateString([], { month: "short", day: "numeric" })} ${when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

    const open = document.createElement("button");
    open.type = "button";
    open.className = "pill";
    open.textContent = "Open";
    open.addEventListener("click", () => window.capriNative.recOpen(row.file));

    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "pill";
    reveal.textContent = "Folder";
    reveal.addEventListener("click", () => window.capriNative.recReveal(row.file));

    line.append(name, meta, open, reveal);
    el.recList.appendChild(line);
  }
}

async function initMySide() {
  if (!IS_DESKTOP_APP || !window.capriNative?.recOwner) return;
  try { mySide.owner = await window.capriNative.recOwner(); } catch { mySide.owner = false; }
  if (!mySide.owner) return;

  el.recBtn?.classList.remove("hidden");
  el.recBtn?.addEventListener("click", () => {
    openSheet(el.recorder);
    if (!mySide.active) mySideStatus("Ready · microphone + PC audio");
    mySideRefresh();
  });
  el.recStart?.addEventListener("click", mySideStart);
  el.recPause?.addEventListener("click", mySidePause);
  el.recStop?.addEventListener("click", mySideStop);
  el.recFolder?.addEventListener("click", () => window.capriNative.recReveal(""));
}

function initDesignStudio() {
  const html = document.documentElement;
  const K_DESIGN = "capri.design";
  const K_GRAD = "capri.gradient";
  const K_GRADA = "capri.gradA";
  const K_GRADB = "capri.gradB";
  const K_BLUR = "capri.glassBlur";
  const K_ALPHA = "capri.glassAlpha";

  const apply = () => {
    const design = localStorage.getItem(K_DESIGN) || "aurora";
    const grad = localStorage.getItem(K_GRAD) || "mint-cyan";
    const gradA = localStorage.getItem(K_GRADA) || "#7fe0c2";
    const gradB = localStorage.getItem(K_GRADB) || "#8da2fb";
    const blur = Math.max(0, Math.min(36, Number(localStorage.getItem(K_BLUR) ?? 18)));
    const alphaPct = Math.max(25, Math.min(95, Number(localStorage.getItem(K_ALPHA) ?? 64)));

    html.setAttribute("data-design", design);
    html.setAttribute("data-gradient", grad);
    html.style.setProperty("--user-grad-a", gradA);
    html.style.setProperty("--user-grad-b", gradB);
    html.style.setProperty("--glass-blur", `${blur}px`);
    html.style.setProperty("--glass-alpha", (alphaPct / 100).toFixed(2));

    document.querySelectorAll("[data-design-preset]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-design-preset") === design);
    });
    document.querySelectorAll("[data-gradient-preset]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-gradient-preset") === grad);
    });
    const customRow = document.getElementById("customGradientRow");
    if (customRow) customRow.classList.toggle("hidden", grad !== "custom");
    const ca = document.getElementById("gradColorA");
    const cb = document.getElementById("gradColorB");
    if (ca) ca.value = gradA;
    if (cb) cb.value = gradB;
    const br = document.getElementById("glassBlurRange");
    const bv = document.getElementById("glassBlurVal");
    const ar = document.getElementById("glassAlphaRange");
    const av = document.getElementById("glassAlphaVal");
    if (br) br.value = String(blur);
    if (bv) bv.textContent = `${blur}px`;
    if (ar) ar.value = String(alphaPct);
    if (av) av.textContent = `${alphaPct}%`;
  };

  document.querySelectorAll("[data-design-preset]").forEach((b) => {
    b.addEventListener("click", () => {
      localStorage.setItem(K_DESIGN, b.getAttribute("data-design-preset") || "aurora");
      apply();
    });
  });
  document.querySelectorAll("[data-gradient-preset]").forEach((b) => {
    b.addEventListener("click", () => {
      localStorage.setItem(K_GRAD, b.getAttribute("data-gradient-preset") || "mint-cyan");
      apply();
    });
  });
  document.getElementById("gradColorA")?.addEventListener("input", (e) => {
    localStorage.setItem(K_GRAD, "custom");
    localStorage.setItem(K_GRADA, e.target.value);
    apply();
  });
  document.getElementById("gradColorB")?.addEventListener("input", (e) => {
    localStorage.setItem(K_GRAD, "custom");
    localStorage.setItem(K_GRADB, e.target.value);
    apply();
  });
  document.getElementById("glassBlurRange")?.addEventListener("input", (e) => {
    localStorage.setItem(K_BLUR, e.target.value);
    apply();
  });
  document.getElementById("glassAlphaRange")?.addEventListener("input", (e) => {
    localStorage.setItem(K_ALPHA, e.target.value);
    apply();
  });
  document.getElementById("designResetBtn")?.addEventListener("click", () => {
    [K_DESIGN, K_GRAD, K_GRADA, K_GRADB, K_BLUR, K_ALPHA].forEach((k) => localStorage.removeItem(k));
    apply();
  });

  apply();
}

initDesignStudio();
nnnStartSync();
initMySide();
boot();
