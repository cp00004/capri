(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const bridge = () => window.capriLive || null;
  const SETTINGS_KEY = "capri-live-settings-v1";

  const QUALITY = {
    "720p30": { label: "720p · 30fps", w: 1280, h: 720, fps: 30, mbps: 6 },
    "720p60": { label: "720p · 60fps", w: 1280, h: 720, fps: 60, mbps: 9 },
    "1080p30": { label: "1080p · 30fps", w: 1920, h: 1080, fps: 30, mbps: 10 },
    "1080p60": { label: "1080p · 60fps", w: 1920, h: 1080, fps: 60, mbps: 16 },
  };
  const PERSONALITIES = {
    balanced: { label: "Balanced", wSys: 0.34, wMic: 0.33, wScene: 0.33 },
    competitive: { label: "Competitive — loud game moments", wSys: 0.5, wMic: 0.2, wScene: 0.3 },
    funny: { label: "Funny — your reactions", wSys: 0.2, wMic: 0.5, wScene: 0.3 },
    impressive: { label: "Impressive — big sudden moments", wSys: 0.25, wMic: 0.15, wScene: 0.6 },
  };

  function loadSettings() {
    const def = { quality: "1080p30", bufferSec: 120, mic: true, sysAudio: true, micGain: 1, sysGain: 1, personality: "balanced", gameMonitor: true, games: "", platform: "twitch" };
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      return { ...def, ...raw };
    } catch { return def; }
  }
  let settings = loadSettings();
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  }

  // ---- runtime state ----
  let selectedSourceId = "";
  let stream = null;
  let micStream = null;
  let audioCtx = null;
  let mixedDest = null;
  let micGainNode = null;
  let sysGainNode = null;
  let analyserMic = null;
  let analyserSys = null;
  let recorder = null;
  let recorderMime = "";
  let chunks = [];               // { buf: Blob, t: performance.now at receipt }
  let bytesWindow = [];          // { t, n } for bitrate estimate
  let recording = false;
  let recStartT = 0;
  let paused = false;
  let pauseStartT = 0;
  let pauseAccumMs = 0;
  let streaming = false;
  let streamStartT = 0;
  let streamKeyMem = "";
  let reviewUrl = "";
  let fgInfo = null;             // { process, title }
  const highlights = [];         // { id, blob, url, thumb, score, reason, at, game }
  let hlTimer = null;
  let statsTimer = null;
  let clockTimer = null;
  let lastCandidateAt = 0;
  let pendingFinalize = null;
  const sig = { mic: [], sys: [], scene: [], prevFrame: null, canvas: null };
  let frameCount = 0;
  let lastFpsSample = 0;

  function status(msg) { const el = $("liveStatus"); if (el) el.textContent = msg; }
  function fmtClock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }
  function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---- sources ----
  async function refreshSources() {
    const box = $("liveSources");
    const b = bridge();
    if (!b) {
      box.innerHTML = '<p class="live-note">Screen capture runs in the Capri desktop app. Open Capri Live there to record a screen or window.</p>';
      return;
    }
    box.innerHTML = '<p class="live-note">Loading sources…</p>';
    let list = [];
    try { list = await b.sources(); } catch { list = []; }
    if (!list.length) {
      box.innerHTML = '<p class="live-note">No screens or windows found. Press Refresh.</p>';
      return;
    }
    box.innerHTML = "";
    for (const src of list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "live-source" + (src.id === selectedSourceId ? " selected" : "");
      btn.dataset.sourceId = src.id;
      const thumb = src.thumb ? '<img src="' + src.thumb + '" alt="">' : '<span class="live-source-ph">' + (src.kind === "screen" ? "SCREEN" : "WINDOW") + "</span>";
      btn.innerHTML = thumb + "<span>" + esc(src.name) + "</span>";
      btn.addEventListener("click", () => {
        selectedSourceId = src.id;
        box.querySelectorAll(".live-source").forEach((el) => el.classList.toggle("selected", el.dataset.sourceId === src.id));
        $("liveSourceName").textContent = "Selected: " + src.name;
      });
      box.appendChild(btn);
    }
    if (!selectedSourceId && list[0]) {
      selectedSourceId = list[0].id;
      box.querySelectorAll(".live-source").forEach((el) => el.classList.toggle("selected", el.dataset.sourceId === selectedSourceId));
      $("liveSourceName").textContent = "Selected: " + list[0].name;
    }
  }

  // ---- audio graph ----
  function analyserPeak(analyser) {
    if (!analyser) return 0;
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i += 4) { const v = Math.abs(buf[i]); if (v > peak) peak = v; }
    return peak;
  }
  async function ensureMic() {
    if (micStream || !settings.mic) return;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    } catch {
      status("Microphone unavailable — recording system audio only.");
      settings.mic = false;
      const t = $("liveMicToggle"); if (t) t.checked = false;
      return;
    }
    if (!audioCtx || !mixedDest) return;
    const src = audioCtx.createMediaStreamSource(micStream);
    micGainNode = audioCtx.createGain();
    micGainNode.gain.value = settings.mic ? settings.micGain : 0;
    analyserMic = audioCtx.createAnalyser();
    analyserMic.fftSize = 1024;
    src.connect(micGainNode);
    micGainNode.connect(analyserMic);
    analyserMic.connect(mixedDest);
  }
  async function buildAudioGraph() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    try { await Promise.race([audioCtx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 800))]); } catch { /* suspended until a gesture; Electron lifts this */ }
    mixedDest = audioCtx.createMediaStreamDestination();
    const sysTrack = stream.getAudioTracks()[0];
    if (sysTrack) {
      const src = audioCtx.createMediaStreamSource(new MediaStream([sysTrack]));
      sysGainNode = audioCtx.createGain();
      sysGainNode.gain.value = settings.sysAudio ? settings.sysGain : 0;
      analyserSys = audioCtx.createAnalyser();
      analyserSys.fftSize = 1024;
      src.connect(sysGainNode);
      sysGainNode.connect(analyserSys);
      analyserSys.connect(mixedDest);
    }
    await ensureMic();
  }
  function applyGains() {
    if (micGainNode) micGainNode.gain.value = settings.mic ? settings.micGain : 0;
    if (sysGainNode) sysGainNode.gain.value = settings.sysAudio ? settings.sysGain : 0;
  }

  // ---- recorder + rolling replay buffer ----
  function pickMime() {
    const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", ""];
    for (const c of candidates) {
      if (!c || (window.MediaRecorder && MediaRecorder.isTypeSupported(c))) return c;
    }
    return "";
  }
  function pruneChunks() {
    const now = performance.now();
    let keepFrom = now - settings.bufferSec * 1000;
    if (recording) keepFrom = Math.min(keepFrom, recStartT);
    while (chunks.length && chunks[0].t < keepFrom) chunks.shift();
    while (bytesWindow.length && bytesWindow[0].t < now - 6000) bytesWindow.shift();
  }
  function startRecorder() {
    const q = QUALITY[settings.quality] || QUALITY["1080p30"];
    recorderMime = pickMime();
    const tracks = [...stream.getVideoTracks(), ...(mixedDest ? mixedDest.stream.getAudioTracks() : [])];
    const combined = new MediaStream(tracks);
    recorder = new MediaRecorder(combined, {
      mimeType: recorderMime || undefined,
      videoBitsPerSecond: q.mbps * 1000000,
      audioBitsPerSecond: 160000,
    });
    recorder.ondataavailable = (event) => {
      if (!event.data || !event.data.size) return;
      chunks.push({ buf: event.data, t: performance.now() });
      bytesWindow.push({ t: performance.now(), n: event.data.size });
      pruneChunks();
      if (streaming) {
        event.data.arrayBuffer().then((ab) => {
          const b = bridge();
          if (b && streaming) b.streamChunk(new Uint8Array(ab));
        }).catch(() => {});
      }
    };
    recorder.onerror = () => status("Recorder error — check the capture source.");
    recorder.start(1000);
  }
  function blobFromChunks(fromT, toT) {
    const parts = chunks.filter((c) => c.t >= fromT && (toT == null || c.t <= toT)).map((c) => c.buf);
    if (!parts.length) return null;
    return new Blob(parts, { type: recorderMime || "video/webm" });
  }

  // ---- capture lifecycle ----
  async function startCapture() {
    if (stream) return;
    const b = bridge();
    if (b?.setSource) { try { await b.setSource(selectedSourceId || ""); } catch { /* noop */ } }
    const q = QUALITY[settings.quality] || QUALITY["1080p30"];
    status("Starting capture…");
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: q.fps }, width: { ideal: q.w }, height: { ideal: q.h } },
        audio: { echoCancellation: false, noiseSuppression: false },
      });
    } catch (err) {
      status("Capture cancelled or unavailable: " + (err?.name || "error"));
      return;
    }
    const video = $("livePreview");
    video.srcObject = stream;
    try { await video.play(); } catch { /* preview only */ }
    $("livePreviewEmpty").classList.add("hidden");
    const vtrack = stream.getVideoTracks()[0];
    if (vtrack) vtrack.addEventListener("ended", () => { if (stream) stopCapture("The captured source ended."); });
    await buildAudioGraph();
    startRecorder();
    sig.mic = []; sig.sys = []; sig.scene = []; sig.prevFrame = null;
    lastCandidateAt = 0;
    startLoops();
    $("liveCaptureBtn").textContent = "Stop capture";
    $("liveRecordBtn").disabled = false;
    $("liveReplayBtn").disabled = false;
    $("liveStreamBtn").disabled = false;
    status("Capturing — Replay buffer is rolling (" + settings.bufferSec + "s).");
  }
  function stopCapture(reason) {
    if (pendingFinalize) { clearTimeout(pendingFinalize); pendingFinalize = null; }
    stopLoops();
    if (streaming) { streaming = false; bridge()?.streamStop(); updateStreamUi(); }
    if (recording) { recording = false; }
    try { recorder?.stop(); } catch { /* noop */ }
    recorder = null;
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    mixedDest = null; micGainNode = null; sysGainNode = null; analyserMic = null; analyserSys = null;
    chunks = [];
    const video = $("livePreview");
    if (video) video.srcObject = null;
    const empty = $("livePreviewEmpty");
    if (empty) empty.classList.remove("hidden");
    $("liveCaptureBtn").textContent = "Capture";
    $("liveRecordBtn").disabled = true;
    $("livePauseBtn").disabled = true;
    $("livePauseBtn").textContent = "Pause";
    $("liveReplayBtn").disabled = true;
    $("liveStreamBtn").disabled = true;
    $("liveRecBadge").classList.add("hidden");
    $("liveStatRes").textContent = "—";
    $("liveStatFps").textContent = "— fps";
    $("liveStatBitrate").textContent = "— Mbps";
    paused = false;
    status(reason || "Capture stopped.");
  }

  // ---- recording ----
  function recElapsedMs(now) {
    if (!recording) return 0;
    let elapsed = now - recStartT - pauseAccumMs;
    if (paused) elapsed -= (now - pauseStartT);
    return Math.max(0, elapsed);
  }
  async function saveBlob(blob, name) {
    const b = bridge();
    if (!b) return { ok: false, error: "desktop app required" };
    if (blob.size <= 64 * 1024 * 1024) {
      const data = new Uint8Array(await blob.arrayBuffer());
      return b.save(name, data);
    }
    const begin = await b.saveBegin(name);
    if (!begin?.ok) return begin || { ok: false };
    const SLICE = 8 * 1024 * 1024;
    for (let off = 0; off < blob.size; off += SLICE) {
      const part = new Uint8Array(await blob.slice(off, Math.min(blob.size, off + SLICE)).arrayBuffer());
      b.saveAppend(begin.id, part);
    }
    return b.saveEnd(begin.id);
  }
  async function toggleRecord() {
    if (!recorder) return;
    if (!recording) {
      recording = true;
      paused = false;
      pauseAccumMs = 0;
      recStartT = performance.now();
      $("liveRecBadge").classList.remove("hidden");
      $("liveRecordBtn").textContent = "■ Stop & save";
      $("livePauseBtn").disabled = false;
      $("livePauseBtn").textContent = "Pause";
      status("Recording…");
      return;
    }
    recording = false;
    $("liveRecBadge").classList.add("hidden");
    $("liveRecordBtn").textContent = "● Record";
    $("livePauseBtn").disabled = true;
    const blob = blobFromChunks(recStartT, null);
    if (!blob || blob.size < 8192) {
      status("Recording was too short to save.");
      return;
    }
    status("Saving recording (" + (blob.size / 1048576).toFixed(1) + " MB)…");
    const res = await saveBlob(blob, "capri-live-" + stamp() + ".webm");
    status(res?.ok ? "Saved: " + res.path : "Save failed: " + (res?.error || "unknown error"));
  }
  function togglePause() {
    if (!recorder || recorder.state === "inactive") return;
    if (!paused) {
      recorder.pause();
      paused = true;
      pauseStartT = performance.now();
      $("livePauseBtn").textContent = "Resume";
    } else {
      recorder.resume();
      paused = false;
      pauseAccumMs += performance.now() - pauseStartT;
      $("livePauseBtn").textContent = "Pause";
    }
  }

  // ---- instant replay ----
  function showReview(blob, label) {
    if (!blob) { status("Nothing buffered yet — let capture run a few seconds first."); return; }
    if (reviewUrl) URL.revokeObjectURL(reviewUrl);
    reviewUrl = URL.createObjectURL(blob);
    const player = $("liveReview");
    player.src = reviewUrl;
    $("liveReviewWrap").classList.remove("hidden");
    player.play().catch(() => {});
    status(label || "Replay ready.");
  }
  function instantReplay() {
    const from = performance.now() - settings.bufferSec * 1000;
    const blob = blobFromChunks(Math.max(from, chunks.length ? chunks[0].t : from), null);
    showReview(blob, "Instant replay — last " + settings.bufferSec + " seconds from the buffer.");
  }

  // ---- streaming (RTMP push lives in the main process) ----
  function updateStreamUi() {
    $("liveStreamBtn").textContent = streaming ? "■ Stop stream" : "Go Live";
    $("liveStreamBtn").classList.toggle("live-onair", streaming);
    $("liveLiveBadge").classList.toggle("hidden", !streaming);
  }
  async function toggleStream() {
    const b = bridge();
    if (!b) { status("Streaming runs in the Capri desktop app."); return; }
    if (streaming) {
      streaming = false;
      try { await b.streamStop(); } catch { /* noop */ }
      updateStreamUi();
      status("Stream stopped.");
      return;
    }
    const key = ($("liveKey").value || streamKeyMem || "").trim();
    if (key) { streamKeyMem = key; await b.setKey(key); }
    const res = await b.streamStart(settings.platform);
    if (!res?.ok) { status("Could not start stream: " + (res?.error || "unknown error")); return; }
    streaming = true;
    streamStartT = performance.now();
    updateStreamUi();
    status("You are live (" + settings.platform + "). Chunks flow to ffmpeg in the desktop app.");
  }

  // ---- highlight brain (honest signals only) ----
  function zScore(value, arr, absFloor) {
    if (arr.length < 20) return 0;
    if (value < absFloor) return 0;
    let mean = 0;
    for (const v of arr) mean += v;
    mean /= arr.length;
    let variance = 0;
    for (const v of arr) variance += (v - mean) * (v - mean);
    // Floor the stddev so a perfectly quiet/static history (std ~ 0) makes a
    // real spike score high instead of being divided away to nothing.
    const std = Math.max(Math.sqrt(variance / arr.length), mean * 0.5, 0.0015);
    if (value - mean < absFloor) return 0;
    return (value - mean) / std;
  }
  function sceneDiff(video) {
    if (!sig.canvas) { sig.canvas = document.createElement("canvas"); sig.canvas.width = 64; sig.canvas.height = 36; }
    const ctx = sig.canvas.getContext("2d", { willReadFrequently: true });
    try { ctx.drawImage(video, 0, 0, 64, 36); } catch { return null; }
    const data = ctx.getImageData(0, 0, 64, 36).data;
    const cur = new Float32Array(64 * 36);
    for (let i = 0; i < cur.length; i++) cur[i] = data[i * 4];
    if (!sig.prevFrame) { sig.prevFrame = cur; return null; }
    let diff = 0;
    for (let i = 0; i < cur.length; i++) diff += Math.abs(cur[i] - sig.prevFrame[i]);
    sig.prevFrame = cur;
    return diff / cur.length;
  }
  function gameBonus() {
    if (!fgInfo || !settings.games.trim()) return { bonus: 0, name: "" };
    const tokens = settings.games.split(/[,\n]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    const hay = (fgInfo.process + " " + fgInfo.title).toLowerCase();
    const hit = tokens.find((t) => hay.includes(t));
    return hit ? { bonus: 10, name: fgInfo.process } : { bonus: 0, name: "" };
  }
  function analyseTick() {
    const video = $("livePreview");
    const sysPeak = analyserPeak(analyserSys);
    const micPeak = analyserPeak(analyserMic);
    const diff = video && video.readyState >= 2 ? sceneDiff(video) : null;
    const sysZ = zScore(sysPeak, sig.sys, 0.04);
    const micZ = zScore(micPeak, sig.mic, 0.04);
    let sceneZ = 0;
    if (diff != null) {
      sceneZ = zScore(diff, sig.scene, 1.5);
      sig.scene.push(diff);
      if (sig.scene.length > 240) sig.scene.shift();
    }
    sig.sys.push(sysPeak); if (sig.sys.length > 240) sig.sys.shift();
    sig.mic.push(micPeak); if (sig.mic.length > 240) sig.mic.shift();
    const mm = $("liveMicMeter"); if (mm) mm.style.width = Math.min(100, micPeak * 160) + "%";
    const sm = $("liveSysMeter"); if (sm) sm.style.width = Math.min(100, sysPeak * 160) + "%";
    const now = performance.now();
    const triggered = sysZ > 2.6 || micZ > 2.6 || sceneZ > 2.8;
    if (!triggered || now - lastCandidateAt < 20000 || pendingFinalize) return;
    lastCandidateAt = now;
    let thumb = "";
    try { thumb = sig.canvas ? sig.canvas.toDataURL() : ""; } catch { thumb = ""; }
    const p = PERSONALITIES[settings.personality] || PERSONALITIES.balanced;
    const clamp01 = (z) => Math.max(0, Math.min(1, z / 6));
    const comp = { sys: clamp01(sysZ), mic: clamp01(micZ), scene: clamp01(sceneZ) };
    const score = Math.round(100 * (p.wSys * comp.sys + p.wMic * comp.mic + p.wScene * comp.scene));
    const dominant = comp.sys >= comp.mic && comp.sys >= comp.scene ? "sys" : comp.mic >= comp.scene ? "mic" : "scene";
    const reason = dominant === "sys" ? "Loud moment in the game audio" : dominant === "mic" ? "Spike in your microphone" : "Sudden scene change";
    const triggerT = now;
    pendingFinalize = setTimeout(() => {
      pendingFinalize = null;
      const blob = blobFromChunks(triggerT - 15000, triggerT + 15000);
      if (!blob || blob.size < 8192) return;
      const gb = gameBonus();
      const item = {
        id: "hl-" + Date.now(),
        blob,
        url: URL.createObjectURL(blob),
        thumb,
        score: Math.min(100, score + gb.bonus),
        reason,
        at: new Date(),
        game: gb.name,
      };
      highlights.unshift(item);
      while (highlights.length > 20) { const old = highlights.pop(); if (old) URL.revokeObjectURL(old.url); }
      renderHighlights();
      status("New highlight clipped (" + item.score + "/100) — check the Highlights panel.");
    }, 15500);
  }
  function renderHighlights() {
    const box = $("liveHighlights");
    if (!highlights.length) {
      box.innerHTML = '<p class="live-note">No highlights yet. Capture something loud, fast or sudden and Capri Live will clip the moment around it for your review.</p>';
      return;
    }
    box.innerHTML = "";
    for (const item of highlights) {
      const row = document.createElement("div");
      row.className = "live-hl";
      row.innerHTML =
        (item.thumb ? '<img src="' + item.thumb + '" alt="">' : '<span class="live-hl-ph">CLIP</span>') +
        '<div class="live-hl-meta"><strong>' + item.score + "/100 · " + esc(item.reason) + "</strong>" +
        "<span>" + item.at.toLocaleTimeString() + (item.game ? " · foreground: " + esc(item.game) : "") + "</span></div>" +
        '<div class="live-hl-btns">' +
        '<button type="button" data-hl="play">Play</button>' +
        '<button type="button" data-hl="save">Save</button>' +
        '<button type="button" data-hl="cut">Open in Cut</button>' +
        "</div>";
      row.querySelector('[data-hl="play"]').addEventListener("click", () => {
        if (reviewUrl) URL.revokeObjectURL(reviewUrl);
        reviewUrl = item.url;
        const player = $("liveReview");
        player.src = reviewUrl;
        $("liveReviewWrap").classList.remove("hidden");
        player.play().catch(() => {});
      });
      row.querySelector('[data-hl="save"]').addEventListener("click", async () => {
        status("Saving highlight…");
        const res = await saveBlob(item.blob, "capri-live-highlight-" + stamp() + ".webm");
        status(res?.ok ? "Highlight saved: " + res.path : "Save failed: " + (res?.error || "unknown error"));
      });
      row.querySelector('[data-hl="cut"]').addEventListener("click", async () => {
        const res = await saveBlob(item.blob, "capri-live-highlight-" + stamp() + ".webm");
        if (!res?.ok) { status("Save failed: " + (res?.error || "unknown error")); return; }
        status("Highlight saved to " + res.path + " — opening Capri Cut to import it.");
        if (window.CapriCut?.open) window.CapriCut.open();
      });
      box.appendChild(row);
    }
  }

  // ---- loops / stats ----
  function rafCount() { frameCount++; requestAnimationFrame(rafCount); }
  function startLoops() {
    stopLoops();
    hlTimer = setInterval(analyseTick, 250);
    statsTimer = setInterval(() => {
      const video = $("livePreview");
      const now = performance.now();
      const dt = (now - lastFpsSample) / 1000;
      if (lastFpsSample && dt > 0) {
        $("liveStatFps").textContent = Math.round(frameCount / dt) + " fps";
        frameCount = 0;
      }
      lastFpsSample = now;
      const track = stream?.getVideoTracks?.()[0];
      const st = track?.getSettings?.() || {};
      $("liveStatRes").textContent = st.width && st.height ? st.width + "×" + st.height : "—";
      pruneChunks();
      let bytes = 0;
      for (const w of bytesWindow) bytes += w.n;
      $("liveStatBitrate").textContent = (bytes * 8 / 5 / 1000000).toFixed(1) + " Mbps";
      if (recording) $("liveRecTime").textContent = fmtClock(recElapsedMs(now));
      if (streaming) $("liveLiveTime").textContent = fmtClock(now - streamStartT);
    }, 1000);
    clockTimer = setInterval(() => {
      const now = performance.now();
      if (recording) $("liveRecTime").textContent = fmtClock(recElapsedMs(now));
      if (streaming) $("liveLiveTime").textContent = fmtClock(now - streamStartT);
    }, 250);
    lastFpsSample = performance.now();
    requestAnimationFrame(rafCount);
  }
  function stopLoops() {
    if (hlTimer) clearInterval(hlTimer);
    if (statsTimer) clearInterval(statsTimer);
    if (clockTimer) clearInterval(clockTimer);
    hlTimer = null; statsTimer = null; clockTimer = null;
  }

  // ---- settings / ui wiring ----
  function applySettingsToUi() {
    $("liveQuality").value = QUALITY[settings.quality] ? settings.quality : "1080p30";
    $("liveBuffer").value = String(settings.bufferSec);
    $("liveMicToggle").checked = Boolean(settings.mic);
    $("liveSysToggle").checked = Boolean(settings.sysAudio);
    $("liveMicGain").value = String(settings.micGain);
    $("liveSysGain").value = String(settings.sysGain);
    $("livePersonality").value = PERSONALITIES[settings.personality] ? settings.personality : "balanced";
    $("liveGameToggle").checked = Boolean(settings.gameMonitor);
    $("liveGames").value = settings.games || "";
    $("livePlatform").value = settings.platform === "youtube" ? "youtube" : "twitch";
    $("liveNowPlaying").textContent = settings.gameMonitor ? "Listening for the foreground app…" : "Foreground app detection off";
  }
  function wire() {
    const qSel = $("liveQuality");
    qSel.innerHTML = Object.entries(QUALITY).map(([k, v]) => '<option value="' + k + '">' + v.label + "</option>").join("");
    const pSel = $("livePersonality");
    pSel.innerHTML = Object.entries(PERSONALITIES).map(([k, v]) => '<option value="' + k + '">' + v.label + "</option>").join("");
    applySettingsToUi();

    $("liveClose").addEventListener("click", close);
    $("liveRefreshSources").addEventListener("click", () => refreshSources());
    $("liveCaptureBtn").addEventListener("click", () => { if (stream) stopCapture("Capture stopped."); else startCapture(); });
    $("liveRecordBtn").addEventListener("click", toggleRecord);
    $("livePauseBtn").addEventListener("click", togglePause);
    $("liveReplayBtn").addEventListener("click", instantReplay);
    $("liveReviewClose").addEventListener("click", () => {
      $("liveReviewWrap").classList.add("hidden");
      const p = $("liveReview"); p.pause(); p.removeAttribute("src"); p.load();
    });
    $("liveStreamBtn").addEventListener("click", toggleStream);
    $("livePlatform").addEventListener("change", (e) => { settings.platform = e.target.value; saveSettings(); });
    $("liveKeySave").addEventListener("click", async () => {
      const key = $("liveKey").value.trim();
      streamKeyMem = key;
      const b = bridge();
      if (b && key) await b.setKey(key);
      status(key ? "Stream key saved for this session (kept only in the desktop app)." : "Stream key cleared.");
    });
    $("liveQuality").addEventListener("change", (e) => { settings.quality = e.target.value; saveSettings(); status("Quality applies to the next capture."); });
    $("liveBuffer").addEventListener("change", (e) => { settings.bufferSec = Number(e.target.value) || 120; saveSettings(); pruneChunks(); });
    $("livePersonality").addEventListener("change", (e) => { settings.personality = e.target.value; saveSettings(); });
    $("liveGames").addEventListener("change", (e) => { settings.games = e.target.value; saveSettings(); });
    $("liveMicToggle").addEventListener("change", async (e) => {
      settings.mic = e.target.checked; saveSettings();
      if (settings.mic) await ensureMic();
      applyGains();
    });
    $("liveSysToggle").addEventListener("change", (e) => { settings.sysAudio = e.target.checked; saveSettings(); applyGains(); });
    $("liveMicGain").addEventListener("input", (e) => { settings.micGain = Number(e.target.value); saveSettings(); applyGains(); });
    $("liveSysGain").addEventListener("input", (e) => { settings.sysGain = Number(e.target.value); saveSettings(); applyGains(); });
    $("liveGameToggle").addEventListener("change", (e) => {
      settings.gameMonitor = e.target.checked; saveSettings();
      bridge()?.gameMonitor(settings.gameMonitor);
      $("liveNowPlaying").textContent = settings.gameMonitor ? "Listening for the foreground app…" : "Foreground app detection off";
      if (!settings.gameMonitor) fgInfo = null;
    });
    $("livePickDir").addEventListener("click", async () => {
      const res = await bridge()?.pickDir();
      if (res?.path) $("liveDirPath").textContent = res.path;
      status(res?.ok ? "Recordings folder updated." : "Folder unchanged.");
    });
    $("liveOpenDir").addEventListener("click", () => bridge()?.openDir());
    wireBridge();
  }
  let bridgeWired = false;
  function wireBridge() {
    if (bridgeWired) return;
    const b = bridge();
    if (!b) return;
    bridgeWired = true;
    if (b.onGame) b.onGame((d) => {
      fgInfo = d;
      $("liveNowPlaying").textContent = "Foreground: " + (d.process || "—") + (d.title ? " — " + d.title : "");
    });
    if (b.onStreamStatus) b.onStreamStatus((d) => {
      if (streaming && d && d.streaming === false) {
        streaming = false;
        updateStreamUi();
        status("Stream ended" + (d.error ? ": " + d.error : (d.code != null ? " (ffmpeg exit " + d.code + ")" : "")) + ".");
      }
    });
  }

  // ---- open / close ----
  async function open() {
    $("liveScreen").classList.remove("hidden");
    if (typeof window.capriAppPause === "function") window.capriAppPause();
    applySettingsToUi();
    wireBridge();
    const b = bridge();
    if (b) {
      try { const dir = await b.dir(); if (dir) $("liveDirPath").textContent = dir; } catch { /* noop */ }
      if (settings.gameMonitor) { try { await b.gameMonitor(true); } catch { /* noop */ } }
    }
    refreshSources();
    status(bridge() ? "Ready — pick a source and press Capture." : "Open Capri Live in the desktop app to capture your screen.");
  }
  function close() {
    if (stream || recording || streaming) stopCapture("Capri Live closed — capture stopped.");
    const b = bridge();
    if (b && settings.gameMonitor) b.gameMonitor(false).catch(() => {});
    $("liveScreen").classList.add("hidden");
    if (typeof window.capriAppResume === "function") window.capriAppResume();
  }

  wire();
  window.CapriLive = { open, close };
})();
