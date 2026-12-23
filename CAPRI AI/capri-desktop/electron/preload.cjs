/**
 * CAPRI // preload.cjs
 * Exposes native window controls + electron flag to the renderer.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("capriNative", {
  isElectron: true,
  openTarget: (target) => ipcRenderer.invoke("capri-open", String(target || "")),
  minimize:   () => ipcRenderer.send("win-minimize"),
  maximize:   () => ipcRenderer.send("win-maximize"),
  close:      () => ipcRenderer.send("win-close"),
  quit:       () => ipcRenderer.send("win-quit"),
  version:    () => ipcRenderer.invoke("capri-version"),
  googleSignIn: () => ipcRenderer.invoke("capri-google-signin"),
  notify: (body, title) => ipcRenderer.invoke("capri-notify", { body: String(body || ""), title: title || "Capri" }),
  eyeSpy: (config) => ipcRenderer.send("capri-eye-config", config || {}),
  noNut: (action, code, ms, reason) => ipcRenderer.invoke("capri-nnn", {
    action: String(action || ""),
    code: String(code || ""),
    ms: Number(ms) || 0,
    reason: String(reason || ""),
  }),
  // The loss report signs itself with the Google account she is talking to.
  noNutId: (email, name) => ipcRenderer.invoke("capri-nnn-id", {
    email: String(email || ""),
    name: String(name || ""),
  }),
  eyeReply: (text) => ipcRenderer.send("capri-eye-reply", String(text || "")),
  addressed: () => ipcRenderer.send("capri-addressed"),
  // Tells the floating eye when her voice is in the room, so its own ear steps
  // back instead of hearing Capri say her own name.
  speaking: (on) => ipcRenderer.send("capri-speaking", Boolean(on)),
  // What she heard, what she opened, why a turn died. One line each in capri.log.
  log: (message) => ipcRenderer.send("capri-log", String(message || "")),
  saveSession: (token) => ipcRenderer.invoke("capri-session-save", String(token || "")),
  loadSession: () => ipcRenderer.invoke("capri-session-load"),
  clearSession: () => ipcRenderer.invoke("capri-session-clear"),
  // Owner-only recorder. The main process re-checks the gate on every call.
  recOwner: () => ipcRenderer.invoke("capri-rec-owner"),
  recSave: (payload) => ipcRenderer.invoke("capri-rec-save", payload || {}),
  recList: () => ipcRenderer.invoke("capri-rec-list"),
  recReveal: (file) => ipcRenderer.invoke("capri-rec-reveal", String(file || "")),
  recOpen: (file) => ipcRenderer.invoke("capri-rec-open", String(file || "")),
  handsPolicy: () => ipcRenderer.invoke("capri-hands-policy"),
  handsPolicySet: (patch) => ipcRenderer.invoke("capri-hands-policy-set", patch || {}),
  handsUndo: () => ipcRenderer.invoke("capri-hands-undo"),
  onEyeAsk: (cb) => {
    if (typeof cb === "function") ipcRenderer.on("capri-eye-ask", (_event, text) => cb(String(text || "")));
  },
  onNnnNah: (cb) => {
    if (typeof cb === "function") ipcRenderer.on("capri-nnn-nah", (_event, text) => cb(String(text || "")));
  },
  onEyeLive: (cb) => {
    if (typeof cb === "function") ipcRenderer.on("capri-eye-live", (_event, live) => cb(Boolean(live)));
  },
  // The tray can switch Eye Spy back on; the page owns the setting, so it has
  // to mirror the change or the toggle would lie until the next reload.
  onEyeSet: (cb) => {
    if (typeof cb === "function") ipcRenderer.on("capri-eye-set", (_event, on) => cb(Boolean(on)));
  },
  craftListVersions: () => ipcRenderer.invoke("craft-list-versions"),
  craftInstalledVersions: () => ipcRenderer.invoke("craft-installed-versions"),
  craftListMods: (dir) => ipcRenderer.invoke("craft-list-mods", String(dir || "")),
  craftChooseFolder: (dir) => ipcRenderer.invoke("craft-choose-folder", String(dir || "")),
  craftCreateInstanceFolder: (data) => ipcRenderer.invoke("craft-create-instance-folder", data || {}),
  craftListFolderFiles: (dir) => ipcRenderer.invoke("craft-list-folder-files", String(dir || "")),
  craftCopyFolderFile: (data) => ipcRenderer.invoke("craft-copy-folder-file", data || {}),
  craftRemoveMod: (name, dir) => ipcRenderer.invoke("craft-remove-mod", { name: String(name||""), dir: String(dir||"") }),
  craftPaths: () => ipcRenderer.invoke("craft-paths"),
  craftOpenFolder: (sub) => ipcRenderer.invoke("craft-open-folder", String(sub || "")),
  craftListSaves: () => ipcRenderer.invoke("craft-list-saves"),
  craftModSearch: (opts) => ipcRenderer.invoke("craft-mod-search", opts || {}),
  craftModInstall: (opts) => ipcRenderer.invoke("craft-mod-install", opts || {}),
  craftNews: () => ipcRenderer.invoke("craft-news"),
  craftPingServer: (addr) => ipcRenderer.invoke("craft-ping-server", String(addr || "")),
  craftLaunch: (cfg) => ipcRenderer.invoke("craft-launch", cfg || {}),
  mcManifest: () => ipcRenderer.invoke("mc-manifest"),
  mcInstallVersion: (id) => ipcRenderer.invoke("mc-install-version", String(id||"")),
  mcInstallLoader: (cfg) => ipcRenderer.invoke("mc-install-loader", cfg || {}),
  onCraftInstallProgress: (cb) => {
    if (typeof cb === "function") ipcRenderer.on("craft-install-progress", (_e, d) => cb(d || {}));
  },
  onCraftGameLog: (cb) => {
    if (typeof cb === "function") ipcRenderer.on("craft-game-log", (_e, line) => cb(String(line || "")));
  },
  mcLaunch: (cfg) => ipcRenderer.invoke("mc-launch", cfg || {}),
  mcCancelLaunch: () => ipcRenderer.invoke("mc-cancel-launch"),
  mcHardware: () => ipcRenderer.invoke("mc-hardware"),
  mcMsDeviceCode: () => ipcRenderer.invoke("mc-ms-device-code"),
  mcMsPoll: (dc) => ipcRenderer.invoke("mc-ms-poll", String(dc||"")),
  craftListAccounts: () => ipcRenderer.invoke("craft-list-accounts"),
  craftAddAccount: (acc) => ipcRenderer.invoke("craft-add-account", acc || {}),
  craftRemoveAccount: (id) => ipcRenderer.invoke("craft-remove-account", String(id||"")),
  onUpdate:   (cb) => {
    if (typeof cb !== "function") return;
    ipcRenderer.on("capri-update", (_event, data) => cb(data || {}));
  },
});

// Developer mode talks to the workspace tools in the main process. Every call
// stays inside the folder the user opened; destructive and shell actions are
// confirmed by the dev screen before they reach this bridge.
contextBridge.exposeInMainWorld("capriCut", {
  isElectron: true,
  pickMedia: () => ipcRenderer.invoke("capri-cut-pick-media"),
  probe: (p) => ipcRenderer.invoke("capri-cut-probe", String(p || "")),
  thumbnail: (p) => ipcRenderer.invoke("capri-cut-thumbnail", String(p || "")),
  generate: (kind, dur, w, h) => ipcRenderer.invoke("capri-cut-generate", String(kind || ""), Number(dur || 4), Number(w || 1280), Number(h || 720)),
  outputRoot: () => ipcRenderer.invoke("capri-cut-output-root"),
  pickOutputRoot: () => ipcRenderer.invoke("capri-cut-pick-output-root"),
  preview: (project) => ipcRenderer.invoke("capri-cut-preview", project || {}),
  mediaUrl: (p) => "capri-media://local/" + encodeURIComponent(String(p || "")),
  export: (project, format) => ipcRenderer.invoke("capri-cut-export", project || {}, String(format || "mp4")),
  reveal: (p) => ipcRenderer.invoke("capri-cut-reveal", String(p || "")),
  open: (p) => ipcRenderer.invoke("capri-cut-open", String(p || "")),
});

contextBridge.exposeInMainWorld("capriDev", {
  isElectron: true,
  root: () => ipcRenderer.invoke("capri-dev-root"),
  setRoot: (dir) => ipcRenderer.invoke("capri-dev-set-root", String(dir || "")),
  // Shorts Studio output lives outside the coding workspace on purpose.
  shortsRoot: () => ipcRenderer.invoke("capri-dev-shorts-root"),
  setShortsRoot: (dir) => ipcRenderer.invoke("capri-dev-shorts-set-root", String(dir || "")),
  pickShortsRoot: () => ipcRenderer.invoke("capri-dev-shorts-pick-root"),
  writeShorts: (p, text) => ipcRenderer.invoke("capri-dev-shorts-write", String(p || ""), String(text ?? "")),
  pickFolder: () => ipcRenderer.invoke("capri-dev-pick-folder"),
  pickVideos: () => ipcRenderer.invoke("capri-dev-pick-videos"),
  pickImages: () => ipcRenderer.invoke("capri-dev-pick-images"),
  list: (p) => ipcRenderer.invoke("capri-dev-list", String(p || ".")),
  read: (p, max) => ipcRenderer.invoke("capri-dev-read", String(p || ""), Number(max) || 0),
  write: (p, text, mode) => ipcRenderer.invoke("capri-dev-write", String(p || ""), String(text ?? ""), mode || "overwrite"),
  edit: (p, oldText, newText) => ipcRenderer.invoke("capri-dev-edit", String(p || ""), String(oldText ?? ""), String(newText ?? "")),
  mkdir: (p) => ipcRenderer.invoke("capri-dev-mkdir", String(p || "")),
  move: (from, to) => ipcRenderer.invoke("capri-dev-move", String(from || ""), String(to || "")),
  remove: (p, recursive) => ipcRenderer.invoke("capri-dev-delete", String(p || ""), Boolean(recursive)),
  run: (args) => ipcRenderer.invoke("capri-dev-run", args || {}),
  readImage: (p) => ipcRenderer.invoke("capri-dev-read-image", String(p || "")),
  probe: (p) => ipcRenderer.invoke("capri-dev-probe", String(p || "")),
  wav: (args) => ipcRenderer.invoke("capri-dev-wav", args || {}),
  frame: (args) => ipcRenderer.invoke("capri-dev-frame", args || {}),
  cut: (args) => ipcRenderer.invoke("capri-dev-cut", args || {}),
  camera: (args) => ipcRenderer.invoke("capri-dev-camera", args || {}),
  toonScript: (args) => ipcRenderer.invoke("capri-dev-toon-script", args || {}),
  toonSave: (args) => ipcRenderer.invoke("capri-dev-toon-save", args || {}),
  storyScript: (args) => ipcRenderer.invoke("capri-dev-story-script", args || {}),
  reveal: (p) => ipcRenderer.invoke("capri-dev-reveal", String(p || "")),
  open: (p) => ipcRenderer.invoke("capri-dev-open", String(p || "")),
  ffmpeg: () => ipcRenderer.invoke("capri-dev-ffmpeg"),
  // Clipping engine (2.0). Audio events, shots, targeted frames, OCR.
  audioAnalyse: (args) => ipcRenderer.invoke("capri-dev-audio-analyse", args || {}),
  scenes: (args) => ipcRenderer.invoke("capri-dev-scenes", args || {}),
  frames: (args) => ipcRenderer.invoke("capri-dev-frames", args || {}),
  ocr: (args) => ipcRenderer.invoke("capri-dev-ocr", args || {}),
  speechChunks: (args) => ipcRenderer.invoke("capri-dev-speech-chunks", args || {}),
  // Resumable transcript cache: saved beside the app, keyed by the video.
  sttCacheLoad: (id) => ipcRenderer.invoke("capri-stt-cache-load", String(id || "")),
  sttCacheSave: (id, doc) => ipcRenderer.invoke("capri-stt-cache-save", String(id || ""), doc || null),
  sttCacheDrop: (id) => ipcRenderer.invoke("capri-stt-cache-drop", String(id || "")),
  // A transcript saved under the previous identity. Located by the video record it
  // carries, because its v1 id cannot be re-derived from the path we have now.
  sttCacheLegacy: (want) => ipcRenderer.invoke("capri-stt-cache-legacy", want || {}),
  cleanup: () => ipcRenderer.invoke("capri-dev-cleanup"),
});

// Capri Live studio (recording / streaming). Capture stays in the renderer;
// the main process owns sources, saving, the RTMP push and game polling.
// ChatGPT account link (Settings → Links). The OAuth dance and the tokens
// live in the main process; the renderer only ever sees linked/not-linked.
contextBridge.exposeInMainWorld("capriChatgpt", {
  isElectron: true,
  status: () => ipcRenderer.invoke("capri-chatgpt-status"),
  link: () => ipcRenderer.invoke("capri-chatgpt-link"),
  unlink: () => ipcRenderer.invoke("capri-chatgpt-unlink"),
});

contextBridge.exposeInMainWorld("capriLive", {
  isElectron: true,
  sources: () => ipcRenderer.invoke("live-sources"),
  setSource: (id) => ipcRenderer.invoke("live-set-source", String(id || "")),
  save: (name, data) => ipcRenderer.invoke("live-save", { name: String(name || ""), data }),
  saveBegin: (name) => ipcRenderer.invoke("live-save-begin", String(name || "")),
  saveAppend: (id, data) => ipcRenderer.send("live-save-append", String(id || ""), data),
  saveEnd: (id) => ipcRenderer.invoke("live-save-end", String(id || "")),
  dir: () => ipcRenderer.invoke("live-dir"),
  pickDir: () => ipcRenderer.invoke("live-pick-dir"),
  openDir: () => ipcRenderer.invoke("live-open-dir"),
  setKey: (k) => ipcRenderer.invoke("live-set-key", String(k || "")),
  streamStart: (platform) => ipcRenderer.invoke("live-stream-start", { platform: String(platform || "twitch") }),
  streamChunk: (data) => ipcRenderer.send("live-stream-chunk", data),
  streamStop: () => ipcRenderer.invoke("live-stream-stop"),
  gameMonitor: (on) => ipcRenderer.invoke("live-game-monitor", Boolean(on)),
  onGame: (cb) => { if (typeof cb === "function") ipcRenderer.on("live-game", (_e, d) => cb(d || {})); },
  onStreamStatus: (cb) => { if (typeof cb === "function") ipcRenderer.on("live-stream-status", (_e, d) => cb(d || {})); },
});
