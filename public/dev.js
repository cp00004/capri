/* CAPRI // developer mode
   Hidden, PC-only workspace. Opened by the spoken command, never by a setting.
   The agent loop lives here; the Electron shell performs each tool inside the
   workspace the user opened, and the server only picks the next move. */
(() => {
  "use strict";
  const D = window.capriDev;
  if (!D?.isElectron) return;

  const $ = (id) => document.getElementById(id);
  const bridge = () => window.capriDevBridge;
  const dev = {
    open: false,
    root: "",
    file: "",
    dirty: false,
    busy: false,
    logInit: false,
    messages: [],
    attachments: [],
    alwaysAllow: new Set(),
    tree: new Map(),
    expanded: new Set(),
    promptResolve: null,
    video: null,
    info: null,
    videos: [],
    shortsBusy: false,
    // The folder Shorts Studio exports into, as reported by the main process.
    outDir: "",
    // Set by the "fresh transcription" control; consumed by the next read.
    freshTranscript: false,
    // Only ever set by the real-app check; see `forTest` on window.CapriDev.
    pickOverride: null,
    platform: "youtube",
    contentMode: "shorts",
    storyType: "whatif",
    storyAspect: "vertical",
    storySeconds: 20,
    storyBusy: false,
    storyScript: null,
    toonStyle: "cocomelon",
    toonAspect: "vertical",
    toonSeconds: 15,
    toonMusic: true,
    toonPhotos: [],
    toonBusy: false,
    toonStory: null,
    nameMode: "",
    mainView: "chat",
  };

  /* ------------------------------------------------------------ shell UI */

  function initRefs() {
    dev.els = {
      screen: $("devScreen"),
      wsLabel: $("devWsLabel"),
      tree: $("devTree"),
      log: $("devLog"),
      attach: $("devAttach"),
      input: $("devInput"),
      send: $("devSend"),
      editor: $("devEditor"),
      fileLabel: $("devFileLabel"),
      dirty: $("devDirty"),
      terminal: $("devTerminal"),
      perm: $("devPerm"),
      permCmd: $("devPermCmd"),
      permOnce: $("devPermOnce"),
      permAlways: $("devPermAlways"),
      permDeny: $("devPermDeny"),
      shortsFiles: $("shortsFiles"),
      shortsRun: $("shortsRun"),
      shortsContinue: $("shortsContinue"),
      shortsProgress: $("shortsProgress"),
      shortsResult: $("shortsResult"),
      nameForm: $("devNameForm"),
      nameInput: $("devNameInput"),
      viewTabs: document.querySelector(".dev-viewtabs"),
      ytView: $("devYoutubeView"),
      storyView: $("devStoryView"),
      storyTitle: $("storyTitle"),
      storyMeta: $("storyMeta"),
      storyRun: $("storyRun"),
      storyProgress: $("storyProgress"),
      storyResult: $("storyResult"),
      storyStage: $("storyStage"),
      storyTopic: $("storyTopic"),
      toonView: $("devToonView"),
      toonTitle: $("toonTitle"),
      toonMeta: $("toonMeta"),
      toonRun: $("toonRun"),
      toonThumbRun: $("toonThumbRun"),
      toonProgress: $("toonProgress"),
      toonResult: $("toonResult"),
      toonStage: $("toonStage"),
      toonFiles: $("toonFiles"),
      toonMusic: $("toonMusic"),
      toonPrompt: $("toonPrompt"),
      ytTitle: $("ytVideoTitle"),
      ytMeta: $("ytVideoMeta"),
      ytContext: $("ytContext"),
      ytPreview: $("ytPreview"),
      ytLength: $("ytFactLength"),
      ytFrame: $("ytFactFrame"),
      ytPlatform: $("ytFactPlatform"),
      ytSource: $("ytFactSource"),
      ytOutput: $("ytFactOutput"),
      shortsFolder: $("shortsFolder"),
      shortsFresh: $("shortsFresh"),
    };
    // Where the shorts go is a per-run choice, not a workspace detail, so it is
    // switched from here. The native picker is replaced in tests via the same
    // seam as the video picker.
    dev.els.shortsFolder?.addEventListener("click", async () => {
      try {
        const r = await D.pickShortsRoot();
        if (!r?.dir) return;
        dev.outDir = r.dir;
        paintStudio();
        sysLine(`shorts will be saved in ${r.dir}`);
      } catch (err) {
        sysLine(`could not change the folder: ${err?.message || err}`);
      }
    });
    dev.els.shortsFresh?.addEventListener("change", () => {
      // Blocking otherwise: the fresh read is what the checkbox is for, and a
      // transcript that is complete but wrong is exactly when a user needs it.
      dev.freshTranscript = Boolean(dev.els.shortsFresh.checked);
    });
  }

  function sysLine(text) {
    const p = document.createElement("p");
    p.className = "dev-msg sys";
    p.textContent = text;
    dev.els.log.appendChild(p);
    dev.els.log.scrollTop = dev.els.log.scrollHeight;
  }

  function addUser(text, attachments) {
    const p = document.createElement("div");
    p.className = "dev-msg user";
    p.textContent = text + (attachments.length ? `\n[${attachments.length} image${attachments.length > 1 ? "s" : ""}]` : "");
    dev.els.log.appendChild(p);
    dev.els.log.scrollTop = dev.els.log.scrollHeight;
  }

  function addCapri(text) {
    if (!text) return;
    const p = document.createElement("div");
    p.className = "dev-msg capri";
    p.textContent = text;
    dev.els.log.appendChild(p);
    dev.els.log.scrollTop = dev.els.log.scrollHeight;
  }

  function toolSummary(name, args, out) {
    if (out?.error) return out.error;
    if (name === "list_dir") return `${out.entries?.length ?? 0} items`;
    if (name === "read_file") return `${out.path} · ${out.bytes ?? 0} bytes${out.truncated ? " · truncated" : ""}`;
    if (name === "write_file" || name === "edit_file") return `${out.path} · ${out.bytes ?? 0} bytes written`;
    if (name === "run_command") return `exit ${out.code}${out.timedOut ? " · timed out" : ""}`;
    if (name === "move_path") return `${out.from} -> ${out.to}`;
    if (name === "delete_path") return `${out.path} removed`;
    if (name === "open_path") return "revealed in Explorer";
    return "done";
  }

  function addTool(name, args, out) {
    const fail = Boolean(out?.error);
    const card = document.createElement("div");
    card.className = `dev-tool${fail ? " fail" : ""}`;
    const head = document.createElement("div");
    head.className = "dev-tool-head";
    head.textContent = `${fail ? "FAILED" : "TOOL"} · ${name}`;
    card.appendChild(head);
    const summary = document.createElement("div");
    summary.textContent = toolSummary(name, args, out);
    card.appendChild(summary);
    let detail = "";
    if (name === "run_command") detail = String(out?.output || out?.error || "").slice(-4000);
    else if (name === "read_file") detail = String(out?.text || "").slice(0, 3000);
    else if (name === "list_dir") detail = (out?.entries || []).map((e) => `${e.dir ? "DIR " : "    "}${e.name}${e.dir ? "" : `  ${e.size}B`}`).join("\n");
    else if (out?.error) detail = out.error;
    else if (out?.text) detail = out.text;
    if (detail) {
      const pre = document.createElement("pre");
      pre.textContent = detail;
      card.appendChild(pre);
    }
    dev.els.log.appendChild(card);
    dev.els.log.scrollTop = dev.els.log.scrollHeight;
  }

  function paintBusy() {
    if (!dev.els?.send) return;
    dev.els.send.disabled = dev.busy;
    dev.els.send.textContent = dev.busy ? "..." : "RUN";
  }

  function showView(name) {
    dev.mainView = name;
    for (const b of document.querySelectorAll("[data-dev-view]")) {
      b.classList.toggle("active", b.getAttribute("data-dev-view") === name);
    }
    $("devChat").classList.toggle("hidden", name !== "chat");
    $("devEditorView").classList.toggle("hidden", name !== "editor");
    $("devTerminalView").classList.toggle("hidden", name !== "terminal");
  }


  function showTab(name) {
    for (const b of document.querySelectorAll("[data-dev-tab]")) {
      b.classList.toggle("active", b.getAttribute("data-dev-tab") === name);
    }
    $("devExplorer").classList.toggle("hidden", name !== "explorer");
    $("devContent").classList.toggle("hidden", name !== "content");
    const content = name === "content";
    dev.els.viewTabs.classList.toggle("hidden", content);
    if (content) {
      $("devChat").classList.add("hidden");
      $("devEditorView").classList.add("hidden");
      $("devTerminalView").classList.add("hidden");
      const mode = dev.contentMode;
      dev.els.ytView.classList.toggle("hidden", mode !== "shorts");
      dev.els.storyView.classList.toggle("hidden", mode !== "story");
      dev.els.toonView.classList.toggle("hidden", mode !== "toon");
      if (mode === "story") paintStory();
      else if (mode === "toon") paintToon();
      else paintStudio();
    } else {
      dev.els.ytView.classList.add("hidden");
      dev.els.storyView.classList.add("hidden");
      dev.els.toonView.classList.add("hidden");
      showView(dev.mainView || "chat");
    }
  }

  /* ------------------------------------------------------------ workspace */

  async function initRoot() {
    try {
      if (dev.root) {
        // restored from auto-save: just paint it
        if (dev.els.wsLabel) dev.els.wsLabel.textContent = dev.root;
        await loadTree(".").catch(() => {});
        return;
      }
      const r = await D.root();
      if (r?.root) {
        dev.root = r.root;
        dev.els.wsLabel.textContent = r.root;
        await loadTree(".");
      }
    } catch { /* no folder yet */ }
  }

  async function chooseFolder() {
    try {
      const r = await D.pickFolder();
      if (!r?.root) return;
      dev.root = r.root;
      dev.els.wsLabel.textContent = r.root;
      dev.tree.clear();
      dev.expanded.clear();
      dev.file = "";
      await loadTree(".");
      sysLine(`workspace open: ${r.root}`);
    } catch (err) {
      sysLine(`could not open folder: ${err.message || err}`);
    }
  }

  async function loadTree(p) {
    const r = await D.list(p || ".");
    dev.tree.set(r.path, r.entries);
    renderTree();
    return r;
  }

  async function reloadTree() {
    const openDirs = [".", ...dev.expanded];
    await Promise.all(openDirs.map((p) => D.list(p).then((r) => dev.tree.set(r.path, r.entries)).catch(() => {})));
    renderTree();
  }

  function treeRow(label, depth, opts, onClick) {
    const row = document.createElement("div");
    row.className = `dev-tree-row${opts.dir ? " dir" : ""}${opts.active ? " active" : ""}`;
    row.style.paddingLeft = `${4 + depth * 13}px`;
    const caret = document.createElement("span");
    caret.className = "dev-caret";
    caret.textContent = opts.dir ? (opts.expanded ? "v" : ">") : "";
    row.appendChild(caret);
    const name = document.createElement("span");
    name.textContent = label;
    row.appendChild(name);
    if (opts.size) {
      const size = document.createElement("span");
      size.className = "dev-size";
      size.textContent = `${Math.round(opts.size / 1024)}k`;
      row.appendChild(size);
    }
    row.addEventListener("click", onClick);
    return row;
  }

  function renderTree() {
    const box = dev.els.tree;
    box.textContent = "";
    if (!dev.root) {
      const p = document.createElement("p");
      p.className = "dev-empty";
      p.textContent = "Open a folder to give her a desk.";
      box.appendChild(p);
      return;
    }
    const entries = dev.tree.get(".");
    if (!entries) return;
    const draw = (list, depth) => {
      for (const e of list) {
        const isOpen = dev.expanded.has(e.path);
        box.appendChild(treeRow(e.name, depth, { dir: e.dir, expanded: isOpen, active: e.path === dev.file, size: e.dir ? 0 : e.size }, async () => {
          if (e.dir) {
            if (dev.expanded.has(e.path)) dev.expanded.delete(e.path);
            else {
              dev.expanded.add(e.path);
              if (!dev.tree.has(e.path)) {
                try { await loadTree(e.path); return; } catch { /* vanished */ }
              }
            }
            renderTree();
          } else {
            openFile(e.path);
          }
        }));
        if (e.dir && isOpen) {
          const kids = dev.tree.get(e.path);
          if (kids) draw(kids, depth + 1);
        }
      }
    };
    draw(entries, 0);
  }

  async function openFile(p) {
    try {
      const r = await D.read(p, 100000);
      dev.file = p;
      dev.dirty = false;
      dev.els.fileLabel.textContent = p;
      dev.els.editor.value = r.text;
      paintDirty();
      showView("editor");
      renderTree();
    } catch (err) {
      sysLine(`could not open ${p}: ${err.message || err}`);
    }
  }

  function paintDirty() {
    dev.els.dirty.textContent = dev.dirty ? "● unsaved" : "";
  }

  async function saveFile() {
    if (!dev.file) return;
    try {
      await D.write(dev.file, dev.els.editor.value);
      dev.dirty = false;
      paintDirty();
      sysLine(`saved ${dev.file}`);
      await reloadTree();
    } catch (err) {
      sysLine(`save failed: ${err.message || err}`);
    }
  }

  function openNameForm(mode) {
    if (!dev.root) {
      sysLine("Open a folder first.");
      chooseFolder();
      return;
    }
    dev.nameMode = mode;
    dev.els.nameForm.classList.remove("hidden");
    dev.els.nameInput.value = "";
    dev.els.nameInput.placeholder = mode === "file" ? "name it, e.g. script.py" : "name the folder";
    dev.els.nameInput.focus();
  }

  function closeNameForm() {
    dev.nameMode = "";
    dev.els.nameForm.classList.add("hidden");
  }

  async function createName() {
    const name = String(dev.els.nameInput.value || "").trim();
    if (!name || !dev.nameMode) return;
    const mode = dev.nameMode;
    closeNameForm();
    try {
      if (mode === "file") {
        await D.write(name, "");
        await reloadTree();
        await openFile(name);
      } else {
        await D.mkdir(name);
        await reloadTree();
      }
      sysLine(mode === "file" ? `created file ${name}` : `created folder ${name}`);
    } catch (err) {
      sysLine(`could not create ${name}: ${err.message || err}`);
    }
  }

  /* ------------------------------------------------------------ approvals */

  function askPerm(title, note) {
    return new Promise((resolve) => {
      dev.promptResolve = (verdict) => {
        dev.promptResolve = null;
        dev.els.perm.classList.add("hidden");
        resolve(verdict);
      };
      dev.els.permCmd.textContent = note ? `${title}\n\n${note}` : title;
      dev.els.permAlways.style.display = /^DELETE/.test(title) ? "none" : "";
      dev.els.perm.classList.remove("hidden");
    });
  }

  /* ------------------------------------------------------------ agent loop */

  async function stepAPI() {
    const b = bridge();
    if (!b?.api) throw new Error("the page bridge is not ready");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 150_000);
    try {
      const res = await b.api("/api/dev/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: dev.messages, workspaceRoot: dev.root }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || `relay refused (${res.status})`);
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function execTool(call) {
    let args = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { error: "arguments were not valid JSON" }; }
    const name = call.function?.name;
    try {
      if (name === "list_dir") {
        const r = await D.list(args.path || ".");
        dev.tree.set(r.path, r.entries);
        if (!dev.tree.has(".")) await loadTree(".");
        else renderTree();
        return { path: r.path, entries: r.entries };
      }
      if (name === "read_file") return await D.read(args.path, args.max_chars);
      if (name === "write_file") {
        const r = await D.write(args.path, args.content ?? "", args.mode);
        await reloadTree();
        if (dev.file === r.path) await openFile(r.path);
        return r;
      }
      if (name === "edit_file") {
        const r = await D.edit(args.path, args.old_text ?? "", args.new_text ?? "");
        await reloadTree();
        if (dev.file === r.path) await openFile(r.path);
        return r;
      }
      if (name === "make_dir") {
        const r = await D.mkdir(args.path);
        await reloadTree();
        return r;
      }
      if (name === "move_path") {
        const r = await D.move(args.from, args.to);
        await reloadTree();
        return r;
      }
      if (name === "delete_path") {
        const verdict = await askPerm(`DELETE  ${args.path}`, "This removes it from the workspace for good.");
        if (verdict === "deny") return { error: "the user denied the delete" };
        const r = await D.remove(args.path, args.recursive);
        await reloadTree();
        return r;
      }
      if (name === "run_command") {
        const command = String(args.command || "");
        const key = `run:${command}`;
        if (!dev.alwaysAllow.has(key)) {
          const verdict = await askPerm(`${args.shell === "cmd" ? "cmd" : "powershell"}  ${command}`, `cwd: ${args.cwd || "."}\n\nShe can touch the whole PC from here. Only approve what you understand.`);
          if (verdict === "deny") return { error: "the user denied the command" };
          if (verdict === "always") dev.alwaysAllow.add(key);
        }
        const r = await D.run(args);
        appendTerminal(`$ ${command}\n${r.output || ""}${r.timedOut ? "\n[timed out]" : ""}\n`);
        return r;
      }
      if (name === "open_path") return await D.reveal(args.path);
      return { error: `unknown tool: ${name}` };
    } catch (err) {
      return { error: String(err?.message || err) };
    }
  }

  async function sendTurn(text) {
    const input = String(text || "").trim();
    if (!input || dev.busy) return;
    if (!dev.root) {
      sysLine("Open a workspace folder first - she works on files, not vibes.");
      return;
    }
    dev.els.input.value = "";
    const attached = dev.attachments.slice();
    dev.attachments = [];
    renderAttach();
    const userContent = attached.length
      ? [{ type: "text", text: input }, ...attached.map((a) => ({ type: "image_url", image_url: { url: a.dataUrl } }))]
      : input;
    dev.messages.push({ role: "user", content: userContent });
    addUser(input, attached);
    dev.busy = true;
    paintBusy();
    sysLine("she is working");
    try {
      for (let step = 0; step < 12; step += 1) {
        const data = await stepAPI();
        const calls = Array.isArray(data.tool_calls) ? data.tool_calls : [];
        dev.messages.push({
          role: "assistant",
          content: data.content || "",
          ...(calls.length ? { tool_calls: calls } : {}),
        });
        if (data.content) addCapri(data.content);
        if (!calls.length) break;
        for (const call of calls) {
          const args = (() => { try { return JSON.parse(call.function?.arguments || "{}"); } catch { return {}; } })();
          const out = await execTool(call);
          dev.messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(out).slice(0, 60000) });
          addTool(call.function?.name || "tool", args, out);
        }
      }
    } catch (err) {
      sysLine(`agent stopped: ${err.message || err}`);
    } finally {
      dev.busy = false;
      paintBusy();
    }
  }

  /* ------------------------------------------------------------ attachments */

  function renderAttach() {
    const box = dev.els.attach;
    box.textContent = "";
    box.classList.toggle("hidden", !dev.attachments.length);
    dev.attachments.forEach((a, i) => {
      const chip = document.createElement("span");
      chip.className = "dev-chip";
      const img = document.createElement("img");
      img.src = a.dataUrl;
      img.alt = a.name;
      chip.appendChild(img);
      const label = document.createElement("span");
      label.textContent = a.name;
      chip.appendChild(label);
      const x = document.createElement("button");
      x.type = "button";
      x.textContent = "×";
      x.title = "Remove";
      x.addEventListener("click", () => { dev.attachments.splice(i, 1); renderAttach(); });
      chip.appendChild(x);
      box.appendChild(chip);
    });
  }

  async function addImages() {
    try {
      const files = await D.pickImages();
      for (const f of files) {
        const img = await D.readImage(f.path);
        dev.attachments.push(img);
        if (dev.attachments.length >= 6) break;
      }
      renderAttach();
    } catch (err) {
      sysLine(`could not add image: ${err.message || err}`);
    }
  }

  /* ------------------------------------------------------------ terminal */

  function appendTerminal(text) {
    const t = dev.els.terminal;
    t.textContent += `\n${text}`;
    t.scrollTop = t.scrollHeight;
  }

  /* ------------------------------------------------------------ shorts */

  const PLATFORMS = {
    youtube: { name: "YouTube Shorts", note: "9:16 · up to 60s · retention-first" },
    both: { name: "YouTube + TikTok", note: "9:16 · up to 60s · one pass per feed" },
    tiktok: { name: "TikTok", note: "9:16 · up to 60s · hook in the first second" },
  };

  const CAMS = {
    mix: "Mix",
    push_in: "Dolly In",
    pull_out: "Dolly Out",
    crash_zoom: "Crash Zoom",
    orbit: "Orbit",
    crane: "Crane Up",
    bullet: "Bullet Time",
    fpv: "FPV Drone",
    handheld: "Handheld",
  };

  function shortsProgress(text) {
    const box = dev.els.shortsProgress;
    box.classList.remove("hidden");
    box.innerHTML = "";
    for (const line of String(text).split("\n")) {
      const p = document.createElement("div");
      p.textContent = line;
      box.appendChild(p);
    }
  }

  async function pickVideos() {
    // PICK VIDEOS must always work. It used to bail out while `shortsBusy` was
    // true, and because a bug left that flag stuck on after a finished run, the
    // button silently did nothing forever. The picker does not touch a run that
    // is already going: it only appends to the queue.
    try {
      // The native dialog is one of only two things an automated check cannot
      // click, so a check may stand in for it. Everything after this line - the
      // de-duplication, the probe, the rows - is the real code path.
      const files = dev.pickOverride ? await dev.pickOverride() : await D.pickVideos();
      if (!files.length) return;
      const added = [];
      for (const f of files) {
        if (dev.videos.some((v) => v.path.toLowerCase() === f.path.toLowerCase())) continue;
        const entry = { path: f.path, name: f.name, info: null, state: "reading" };
        dev.videos.push(entry);
        added.push(entry);
        renderVideoList();
        try {
          entry.info = await D.probe(f.path);
          entry.state = entry.info.hasAudio ? "ready" : "no audio - skipped";
          // A video whose saved transcript stopped short can be finished without
          // re-reading what is already on disk. Checked here so CONTINUE is
          // offered for a file from a previous session too, not only one that
          // stopped during this visit.
          if (entry.info.hasAudio) {
            const SC = window.CapriSttCache;
            if (SC && typeof D?.sttCacheLoad === "function") {
              const ident = SC.identity(f.path, entry.info);
              if (ident.ok) {
                const doc = await D.sttCacheLoad(ident.id).catch(() => null);
                entry.resumable = Boolean(doc && SC.sameVideo(doc, ident) && SC.partial(doc));
              }
            }
          }
        } catch (err) {
          entry.state = "unreadable";
          sysLine(`could not read ${f.name}: ${err.message || err}`);
        }
        renderVideoList();
      }
      const first = added.find((v) => v.state === "ready") || added[0] || dev.videos.find((v) => v.state === "ready") || dev.videos[0];
      if (first) selectVideo(first);
    } catch (err) {
      sysLine(`could not read those videos: ${err.message || err}`);
    }
    try { saveDevState(); } catch {}
    try { window.CapriAutosave?.requestSave(); } catch {}
  }

  function selectVideo(entry) {
    dev.video = entry ? { path: entry.path, name: entry.name } : null;
    dev.info = entry?.info || null;
    paintStudio();
    renderVideoList();
  }

  function removeVideo(entry) {
    const at = dev.videos.indexOf(entry);
    if (at < 0) return;
    // Removing a row is a UI action, so it must never be able to dead-end. A run
    // in flight does not own this list any more: it took its own copy of the
    // queue when it started. Blocking the X while `shortsBusy` was true is what
    // left a finished run unable to clear its video - and a stuck flag made that
    // permanent. The run notices on its next paint that the entry is gone.
    dev.videos.splice(at, 1);
    entry.removed = true;
    if (dev.video?.path === entry.path) {
      const next = dev.videos[Math.min(at, dev.videos.length - 1)];
      selectVideo(next || null);
    } else {
      renderVideoList();
      paintStudio();
    }
    if (!dev.videos.length) {
      dev.els.shortsProgress.classList.add("hidden");
      dev.els.shortsResult.classList.add("hidden");
      paintStudio();
    }
  }

  function renderVideoList() {
    const box = dev.els.shortsFiles;
    if (!box) return;
    box.textContent = "";
    box.classList.toggle("hidden", !dev.videos.length);
    dev.videos.forEach((v, i) => {
      const row = document.createElement("div");
      row.className = `dev-file${dev.video?.path === v.path ? " active" : ""}`;
      row.title = v.path;
      row.addEventListener("click", () => { selectVideo(v); });
      const label = document.createElement("span");
      label.textContent = v.name;
      row.appendChild(label);
      const meta = document.createElement("small");
      const facts = v.info ? `${clock(v.info.duration)} · ${v.info.width}x${v.info.height}` : "reading…";
      meta.textContent = `${i + 1}/${dev.videos.length} · ${facts}${v.state && v.state !== "ready" ? ` · ${v.state}` : ""}`;
      row.appendChild(meta);
      const x = document.createElement("button");
      x.type = "button";
      x.className = "dev-file-x";
      x.setAttribute("aria-label", `Remove ${v.name}`);
      x.textContent = "\u00d7";
      x.addEventListener("click", (e) => { e.stopPropagation(); removeVideo(v); });
      row.appendChild(x);
      box.appendChild(row);
    });
  }

  function setPlatform(name) {
    if (!PLATFORMS[name]) return;
    dev.platform = name;
    for (const b of document.querySelectorAll("[data-platform]")) {
      b.classList.toggle("active", b.getAttribute("data-platform") === name);
    }
    paintStudio();
  }

  function mediaUrl(abs) {
    return `/api/dev/media?path=${encodeURIComponent(String(abs || ""))}`;
  }

  /* ------------------------------------------------------------ stories */

  const STORY_TYPES = { whatif: "What If", how: "How It Works", truestory: "True Story" };

  function setContentMode(name) {
    if (name !== "shorts" && name !== "story" && name !== "toon") return;
    dev.contentMode = name;
    for (const b of document.querySelectorAll("[data-content-mode]")) {
      b.classList.toggle("active", b.getAttribute("data-content-mode") === name);
    }
    $("devContentShorts").classList.toggle("hidden", name !== "shorts");
    $("devContentStory").classList.toggle("hidden", name !== "story");
    $("devContentToon").classList.toggle("hidden", name !== "toon");
    showTab("content");
  }

  function setStoryType(name) {
    if (!STORY_TYPES[name]) return;
    dev.storyType = name;
    for (const b of document.querySelectorAll("[data-story-type]")) {
      b.classList.toggle("active", b.getAttribute("data-story-type") === name);
    }
    paintStory();
  }

  function setStoryAspect(name) {
    dev.storyAspect = name === "wide" ? "wide" : "vertical";
    for (const b of document.querySelectorAll("[data-story-aspect]")) {
      b.classList.toggle("active", b.getAttribute("data-story-aspect") === dev.storyAspect);
    }
    paintStory();
  }

  function setStorySecs(value) {
    const n = Number(value) || 20;
    dev.storySeconds = Math.min(180, Math.max(15, n));
    for (const b of document.querySelectorAll("[data-story-secs]")) {
      b.classList.toggle("active", Number(b.getAttribute("data-story-secs")) === dev.storySeconds);
    }
    paintStory();
  }

  function storyTopic() {
    return String(dev.els.storyTopic?.value || "").trim();
  }

  function paintStory() {
    if (!dev.els?.storyTitle) return;
    const topic = storyTopic();
    const frame = dev.storyAspect === "wide" ? "16:9" : "9:16";
    dev.els.storyTitle.textContent = dev.storyScript?.title || (topic ? shortIdea(topic) : "No topic yet");
    dev.els.storyMeta.textContent = topic
      ? `${STORY_TYPES[dev.storyType]} · ${frame} · ${fmtLen(dev.storySeconds)} · she writes the hook and beats, then renders every frame here · lands in ${dev.root ? `${dev.root}\\stories` : "stories/ after you open a folder"}`
      : "Pick a format and type a topic in the rail. What If pushes one idea to its limit, How It Works opens it up, True Story retells a real event.";
    dev.els.storyRun.disabled = !(topic && dev.root) || dev.storyBusy;
  }

  function storyProgress(text) {
    const box = dev.els.storyProgress;
    box.classList.remove("hidden");
    box.textContent = text;
  }

  async function runStory() {
    if (dev.storyBusy) return;
    const topic = storyTopic();
    if (!topic) {
      storyProgress("TYPE A TOPIC FIRST\nThe rail holds the topic.");
      return;
    }
    if (!dev.root) {
      storyProgress("OPEN A WORKSPACE FOLDER FIRST\nThe film is written into <folder>/stories.");
      return;
    }
    if (!window.CapriZdf) {
      storyProgress("STORIES ENGINE MISSING\nReload the app and try again.");
      return;
    }
    dev.storyBusy = true;
    dev.storyScript = null;
    dev.els.storyResult.classList.add("hidden");
    dev.els.storyStage.classList.remove("hidden");
    dev.els.storyStage.textContent = "";
    paintStory();
    const started = Date.now();
    let stage = "WRITING THE SCRIPT";
    const ticker = setInterval(() => {
      storyProgress(`${stage}\n${Math.round((Date.now() - started) / 1000)}s`);
    }, 1000);
    storyProgress("WRITING THE SCRIPT\nbuilding the hook and beats");
    try {
      const script = await D.storyScript({ topic, type: dev.storyType, seconds: dev.storySeconds });
      script.type = dev.storyType;
      dev.storyScript = script;
      stage = "RENDERING";
      storyProgress(`RENDERING\n"${script.title}" · ${script.scenes.length} scenes`);
      const render = await window.CapriZdf.renderStory({
        script,
        seconds: dev.storySeconds,
        aspect: dev.storyAspect,
        host: dev.els.storyStage,
        onProgress: (p) => { stage = `RENDERING ${Math.round(p * 100)}%`; },
      });
      stage = "SCORING";
      storyProgress("SCORING\nbuilding the soundtrack");
      const music = window.CapriZdf.makeScore(render.seconds, dev.storyType, script.seed);
      stage = "VOICE OVER";
      storyProgress("VOICE OVER\nnarrating the story");
      let soundtrack = music?.wavBuf || null;
      try {
        const voiced = await window.CapriZdf.makeNarration({ scenes: script.scenes, seconds: render.seconds, music });
        if (voiced?.wavBuf) soundtrack = voiced.wavBuf;
      } catch (err) {
        sysLine(`narration skipped: ${err.message || err}`);
      }
      stage = "WRITING MP4";
      storyProgress("WRITING MP4\nconverting the recording");
      const r = await D.toonSave({
        kind: "video",
        folder: "stories",
        name: script.title || topic.slice(0, 40),
        videoBuf: render.videoBuf,
        wavBuf: soundtrack,
        width: render.width,
        height: render.height,
        seconds: render.seconds,
        aspect: render.aspect,
      });
      storyProgress(`DONE\n${r.seconds}s · ${r.aspect} · ${script.scenes.length} scenes · ${Math.round(r.bytes / 100000) / 10} MB\n${r.path}`);
      renderStoryResult(r, script);
      sysLine(`story film ready: ${r.path}`);
    } catch (err) {
      storyProgress(`FAILED\n${err.message || err}`);
    } finally {
      clearInterval(ticker);
      dev.storyBusy = false;
      paintStory();
    }
  }

  function renderStoryResult(r, script) {
    const box = dev.els.storyResult;
    box.textContent = "";
    box.classList.remove("hidden");
    const head = document.createElement("div");
    head.className = "yt-results-head";
    const h = document.createElement("h4");
    h.textContent = `${script.title} · ${STORY_TYPES[script.type] || script.type}`;
    head.appendChild(h);
    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "dev-mini";
    reveal.textContent = "OPEN STORIES FOLDER";
    reveal.addEventListener("click", () => D.reveal(r.path));
    head.appendChild(reveal);
    box.appendChild(head);

    const card = document.createElement("article");
    card.className = "yt-short";
    if (r.aspect === "16:9") card.style.gridTemplateColumns = "minmax(0, 440px) minmax(0, 1fr)";
    const frame = document.createElement("div");
    frame.className = "yt-short-frame";
    const player = document.createElement("video");
    player.className = "yt-short-video";
    player.controls = true;
    player.loop = true;
    player.autoplay = true;
    player.muted = true;
    player.playsInline = true;
    player.style.aspectRatio = r.aspect === "16:9" ? "16 / 9" : "9 / 16";
    player.src = mediaUrl(r.abs);
    frame.appendChild(player);
    const num = document.createElement("span");
    num.className = "yt-short-num";
    num.textContent = r.aspect;
    frame.appendChild(num);
    card.appendChild(frame);

    const body = document.createElement("div");
    body.className = "yt-short-body";
    const title = document.createElement("h4");
    title.textContent = `"${script.hook}"`;
    body.appendChild(title);
    const when = document.createElement("div");
    when.className = "dev-when";
    when.textContent = `${r.seconds}s · ${r.width}x${r.height} · ${Math.round(r.bytes / 100000) / 10} MB · 30fps · ${script.source === "template" ? "local beats" : "AI script"}`;
    body.appendChild(when);
    const beats = document.createElement("div");
    beats.className = "yt-short-from";
    beats.textContent = script.scenes.map((s, i) => `${i + 1}. ${s.narration}  [${s.visual} · ${s.symbol}]`).join("\n");
    beats.style.whiteSpace = "pre-wrap";
    body.appendChild(beats);
    const where = document.createElement("div");
    where.className = "dev-tags";
    where.textContent = r.path;
    body.appendChild(where);
    const actions = document.createElement("div");
    actions.className = "dev-actions";
    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "dev-mini";
    openBtn.textContent = "OPEN FILE";
    openBtn.addEventListener("click", () => D.open(r.abs).catch((e) => sysLine(String(e.message || e))));
    actions.appendChild(openBtn);
    const again = document.createElement("button");
    again.type = "button";
    again.className = "dev-mini";
    again.textContent = "MAKE AGAIN";
    again.addEventListener("click", () => runStory());
    actions.appendChild(again);
    body.appendChild(actions);
    card.appendChild(body);
    box.appendChild(card);
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ------------------------------------------------------------ toon */

  const TOON_STYLES = { cocomelon: "Toddler 3D", flat: "Flat 2D", chibi: "Chibi", sticker: "Sticker" };

  function setToonStyle(name) {
    if (!TOON_STYLES[name]) return;
    dev.toonStyle = name;
    for (const b of document.querySelectorAll("[data-toon-style]")) {
      b.classList.toggle("active", b.getAttribute("data-toon-style") === name);
    }
    paintToon();
  }

  function setToonAspect(name) {
    dev.toonAspect = name === "wide" ? "wide" : "vertical";
    for (const b of document.querySelectorAll("[data-toon-aspect]")) {
      b.classList.toggle("active", b.getAttribute("data-toon-aspect") === dev.toonAspect);
    }
    paintToon();
  }

  function setToonSecs(value) {
    const n = Number(value) || 15;
    dev.toonSeconds = Math.min(480, Math.max(10, n));
    for (const b of document.querySelectorAll("[data-toon-secs]")) {
      b.classList.toggle("active", Number(b.getAttribute("data-toon-secs")) === dev.toonSeconds);
    }
    paintToon();
  }

  function toggleToonMusic() {
    dev.toonMusic = !dev.toonMusic;
    if (dev.els.toonMusic) {
      dev.els.toonMusic.textContent = `MUSIC: ${dev.toonMusic ? "ON" : "OFF"}`;
      dev.els.toonMusic.setAttribute("aria-pressed", String(dev.toonMusic));
      dev.els.toonMusic.classList.toggle("active", dev.toonMusic);
    }
    paintToon();
  }

  function renderToonPhoto() {
    const box = dev.els.toonFiles;
    if (!box) return;
    box.textContent = "";
    if (!dev.toonPhotos.length) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    dev.toonPhotos.forEach((photo, index) => {
      const row = document.createElement("div");
      row.className = "dev-file";
      row.style.paddingLeft = "52px";
      const thumb = document.createElement("img");
      thumb.alt = "";
      thumb.style.cssText = "position:absolute;left:6px;top:6px;width:38px;height:38px;object-fit:cover;border:1px solid var(--line);border-radius:50%;";
      row.appendChild(thumb);
      D.readImage(photo.path)
        .then((r) => { thumb.src = r.dataUrl; })
        .catch(() => { thumb.remove(); row.style.paddingLeft = ""; });
      const name = document.createElement("span");
      name.textContent = `#${index + 1} · ${photo.name}`;
      row.appendChild(name);
      const x = document.createElement("button");
      x.type = "button";
      x.className = "dev-file-x";
      x.setAttribute("aria-label", "Remove photo");
      x.textContent = "\u00d7";
      x.addEventListener("click", () => {
        if (dev.toonBusy) return;
        dev.toonPhotos = dev.toonPhotos.filter((f) => f.path !== photo.path);
        renderToonPhoto();
        paintToon();
      });
      row.appendChild(x);
      box.appendChild(row);
    });
  }

  async function pickToonPhoto() {
    if (dev.toonBusy) return;
    try {
      const files = await D.pickImages();
      if (!files.length) return;
      const known = new Set(dev.toonPhotos.map((f) => f.path));
      for (const f of files) {
        if (!known.has(f.path)) dev.toonPhotos.push(f);
        if (dev.toonPhotos.length >= 4) break;
      }
      renderToonPhoto();
      paintToon();
    } catch (err) {
      sysLine(`could not add that photo: ${err.message || err}`);
    }
  }

  function toonProgress(text) {
    const box = dev.els.toonProgress;
    box.classList.remove("hidden");
    box.textContent = text;
  }

  function shortIdea(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    return t.length > 64 ? `${t.slice(0, 61)}...` : t;
  }

  function fmtLen(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r ? `${m}m ${r}s` : `${m}m`;
  }

  function paintToon() {
    if (!dev.els?.toonTitle) return;
    const prompt = String(dev.els.toonPrompt?.value || "").trim();
    const frame = dev.toonAspect === "wide" ? "16:9" : "9:16";
    dev.els.toonTitle.textContent = dev.toonStory?.title || (prompt ? shortIdea(prompt) : "No idea yet");
    const bits = [TOON_STYLES[dev.toonStyle], frame, fmtLen(dev.toonSeconds)];
    if (dev.toonPhotos.length) bits.push(`${dev.toonPhotos.length} character photo${dev.toonPhotos.length > 1 ? "s" : ""}`);
    bits.push(dev.toonMusic ? "music" : "no music");
    dev.els.toonMeta.textContent = prompt
      ? `${bits.join(" · ")} · she writes the beats, then animates every frame on this machine · lands in ${dev.root ? `${dev.root}\\toon` : "toon/ after you open a folder"}`
      : "Type an idea in the rail. She writes the story beats, animates a rigged toon in a painted world, scores it, and hands back a real MP4.";
    if (dev.els.toonMusic) {
      dev.els.toonMusic.textContent = `MUSIC: ${dev.toonMusic ? "ON" : "OFF"}`;
      dev.els.toonMusic.setAttribute("aria-pressed", String(dev.toonMusic));
      dev.els.toonMusic.classList.toggle("active", dev.toonMusic);
    }
    const ready = Boolean(prompt) && Boolean(dev.root) && !dev.toonBusy;
    dev.els.toonRun.disabled = !ready;
    dev.els.toonThumbRun.disabled = !ready;
    renderToonPhoto();
  }

  async function readToonImages() {
    const list = [];
    for (const photo of dev.toonPhotos) {
      try {
        const r = await D.readImage(photo.path);
        if (r?.dataUrl) list.push(r.dataUrl);
      } catch { /* skip broken photo */ }
    }
    return list;
  }

  async function runToon() {
    if (dev.toonBusy) return;
    const prompt = String(dev.els.toonPrompt?.value || "").trim();
    if (!prompt) {
      toonProgress("TYPE AN IDEA FIRST\nThe rail holds the idea. One line is plenty.");
      return;
    }
    if (!dev.root) {
      toonProgress("OPEN A WORKSPACE FOLDER FIRST\nThe short is written into <folder>/toon.");
      return;
    }
    if (!window.CapriToon) {
      toonProgress("TOON ENGINE MISSING\nReload the app and try again.");
      return;
    }
    dev.toonBusy = true;
    dev.toonStory = null;
    dev.els.toonResult.classList.add("hidden");
    dev.els.toonStage.classList.remove("hidden");
    dev.els.toonStage.textContent = "";
    paintToon();
    const started = Date.now();
    let stage = "WRITING THE STORY";
    const ticker = setInterval(() => {
      toonProgress(`${stage}\n${Math.round((Date.now() - started) / 1000)}s`);
    }, 1000);
    toonProgress("WRITING THE STORY\nbuilding the beat sheet");
    try {
      const story = await D.toonScript({ prompt, seconds: dev.toonSeconds });
      story.style = dev.toonStyle;
      dev.toonStory = story;
      stage = "ANIMATING";
      toonProgress(`ANIMATING\n"${story.title}" · ${story.scenes.length} scenes`);
      const photoDataUrls = await readToonImages();
      const render = await window.CapriToon.renderShort({
        story,
        seconds: dev.toonSeconds,
        aspect: dev.toonAspect,
        host: dev.els.toonStage,
        photoDataUrls,
        onProgress: (p) => { stage = `ANIMATING ${Math.round(p * 100)}%`; },
      });
      stage = "SCORING";
      toonProgress("SCORING\nbuilding the soundtrack");
      const music = dev.toonMusic ? window.CapriToon.makeMusic(render.seconds, story.seed) : null;
      stage = "WRITING MP4";
      toonProgress("WRITING MP4\nconverting the recording");
      const r = await D.toonSave({
        kind: "video",
        name: story.title || prompt.slice(0, 40),
        videoBuf: render.videoBuf,
        wavBuf: music?.wavBuf || null,
        width: render.width,
        height: render.height,
        seconds: render.seconds,
        aspect: render.aspect,
      });
      toonProgress(`DONE\n${r.seconds}s · ${r.aspect} · ${story.scenes.length} scenes · ${Math.round(r.bytes / 100000) / 10} MB\n${r.path}`);
      renderToonResult(r, story);
      sysLine(`toon short ready: ${r.path}`);
    } catch (err) {
      toonProgress(`FAILED\n${err.message || err}`);
    } finally {
      clearInterval(ticker);
      dev.toonBusy = false;
      paintToon();
    }
  }

  async function runToonThumb() {
    if (dev.toonBusy) return;
    const prompt = String(dev.els.toonPrompt?.value || "").trim();
    if (!prompt) {
      toonProgress("TYPE AN IDEA FIRST\nThe rail holds the idea.");
      return;
    }
    if (!dev.root) {
      toonProgress("OPEN A WORKSPACE FOLDER FIRST\nThumbnails are written into <folder>/toon/thumbs.");
      return;
    }
    if (!window.CapriToon) {
      toonProgress("TOON ENGINE MISSING\nReload the app and try again.");
      return;
    }
    dev.toonBusy = true;
    dev.els.toonResult.classList.add("hidden");
    paintToon();
    const started = Date.now();
    const ticker = setInterval(() => {
      toonProgress(`DRAWING THUMBNAILS\n${Math.round((Date.now() - started) / 1000)}s`);
    }, 1000);
    toonProgress("DRAWING THUMBNAILS\nwriting the hook");
    try {
      const story = await D.toonScript({ prompt, seconds: dev.toonSeconds });
      story.style = dev.toonStyle;
      dev.toonStory = story;
      const photoDataUrls = await readToonImages();
      const t = await window.CapriToon.renderThumbs({ story, photoDataUrls });
      toonProgress("WRITING PNGs\nsaving both crops");
      const r = await D.toonSave({ kind: "thumb", name: story.title || "toon", pngs: t.pngs });
      toonProgress(`DONE\n2 thumbnails · 1280x720 + 1080x1920\n${r.path}`);
      renderToonResult(r, story);
      sysLine(`thumbnails ready: ${r.path}`);
    } catch (err) {
      toonProgress(`FAILED\n${err.message || err}`);
    } finally {
      clearInterval(ticker);
      dev.toonBusy = false;
      paintToon();
    }
  }

  function renderToonResult(r, story) {
    const box = dev.els.toonResult;
    box.textContent = "";
    box.classList.remove("hidden");
    const head = document.createElement("div");
    head.className = "yt-results-head";
    const h = document.createElement("h4");
    h.textContent = r.kind === "thumb" ? "Thumbnails - wide + vertical cover" : `${story.title} · ${story.scenes.length} scenes`;
    head.appendChild(h);
    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "dev-mini";
    reveal.textContent = "OPEN TOON FOLDER";
    reveal.addEventListener("click", () => D.reveal(r.kind === "thumb" ? r.files[0].path : r.path));
    head.appendChild(reveal);
    box.appendChild(head);

    if (r.kind === "thumb") {
      const card = document.createElement("article");
      card.className = "yt-short";
      card.style.gridTemplateColumns = "minmax(0, 1fr)";
      const gallery = document.createElement("div");
      gallery.className = "toon-thumbs";
      for (const f of r.files) {
        const fig = document.createElement("figure");
        const img = document.createElement("img");
        img.alt = f.label;
        img.src = mediaUrl(f.abs);
        const cap = document.createElement("figcaption");
        cap.className = "yt-short-from";
        cap.textContent = `${f.label} · ${f.width}x${f.height}`;
        fig.appendChild(img);
        fig.appendChild(cap);
        const open = document.createElement("button");
        open.type = "button";
        open.className = "dev-mini";
        open.textContent = "OPEN";
        open.addEventListener("click", () => D.open(f.abs).catch((e) => sysLine(String(e.message || e))));
        fig.appendChild(open);
        gallery.appendChild(fig);
      }
      card.appendChild(gallery);
      const body = document.createElement("div");
      body.className = "yt-short-body";
      const title = document.createElement("h4");
      title.textContent = `"${story.thumbText}"`;
      body.appendChild(title);
      const when = document.createElement("div");
      when.className = "dev-when";
      when.textContent = `${story.scenes.length} scenes · palette ${story.palette.join(" ")}`;
      body.appendChild(when);
      const where = document.createElement("div");
      where.className = "dev-tags";
      where.textContent = r.files.map((f) => f.path).join("\n");
      where.style.whiteSpace = "pre-wrap";
      body.appendChild(where);
      const actions = document.createElement("div");
      actions.className = "dev-actions";
      const again = document.createElement("button");
      again.type = "button";
      again.className = "dev-mini";
      again.textContent = "REDRAW";
      again.addEventListener("click", () => runToonThumb());
      actions.appendChild(again);
      body.appendChild(actions);
      card.appendChild(body);
      box.appendChild(card);
      box.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const card = document.createElement("article");
    card.className = "yt-short";
    if (r.aspect === "16:9") card.style.gridTemplateColumns = "minmax(0, 440px) minmax(0, 1fr)";
    const frame = document.createElement("div");
    frame.className = "yt-short-frame";
    const player = document.createElement("video");
    player.className = "yt-short-video";
    player.controls = true;
    player.loop = true;
    player.autoplay = true;
    player.muted = true;
    player.playsInline = true;
    player.style.aspectRatio = r.aspect === "16:9" ? "16 / 9" : "9 / 16";
    player.src = mediaUrl(r.abs);
    frame.appendChild(player);
    const num = document.createElement("span");
    num.className = "yt-short-num";
    num.textContent = r.aspect;
    frame.appendChild(num);
    card.appendChild(frame);

    const body = document.createElement("div");
    body.className = "yt-short-body";
    const title = document.createElement("h4");
    title.textContent = story.title;
    body.appendChild(title);
    const when = document.createElement("div");
    when.className = "dev-when";
    when.textContent = `${r.seconds}s · ${r.width}x${r.height} · ${Math.round(r.bytes / 100000) / 10} MB · 30fps · ${story.source === "template" ? "local story beats" : "AI story beats"}`;
    body.appendChild(when);
    const beats = document.createElement("div");
    beats.className = "yt-short-from";
    beats.textContent = story.scenes.map((s, i) => `${i + 1}. ${s.caption} · ${s.action} · ${s.bg}`).join("\n");
    beats.style.whiteSpace = "pre-wrap";
    body.appendChild(beats);
    const where = document.createElement("div");
    where.className = "dev-tags";
    where.textContent = r.path;
    body.appendChild(where);
    const actions = document.createElement("div");
    actions.className = "dev-actions";
    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "dev-mini";
    openBtn.textContent = "OPEN FILE";
    openBtn.addEventListener("click", () => D.open(r.abs).catch((e) => sysLine(String(e.message || e))));
    actions.appendChild(openBtn);
    const again = document.createElement("button");
    again.type = "button";
    again.className = "dev-mini";
    again.textContent = "ANIMATE AGAIN";
    again.addEventListener("click", () => runToon());
    actions.appendChild(again);
    body.appendChild(actions);
    card.appendChild(body);
    box.appendChild(card);
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /**
   * What CONTINUE should say, given the studio's state.
   *
   * Pure and separate from the DOM so the rule can be tested on its own: no
   * button when nothing stopped short, and a count when several videos did.
   */
  function resumeOffer(videos, { hasRoot, busy }) {
    const list = (videos || []).filter((v) => v?.info?.hasAudio && v.resumable);
    const show = Boolean(hasRoot) && list.length > 0 && !busy;
    return {
      show,
      count: list.length,
      paths: list.map((v) => v.path),
      label: !show ? "" : list.length === 1 ? "CONTINUE" : `CONTINUE (${list.length})`,
      title: "Finish the speech regions this video still has unread. Everything already read is kept.",
    };
  }

  function paintStudio() {
    if (!dev.els?.ytTitle) return;
    const video = dev.video;
    const info = dev.info;
    const count = dev.videos.length;
    const at = video ? dev.videos.findIndex((v) => v.path === video.path) : -1;
    dev.els.ytTitle.textContent = video ? video.name : count ? `${count} videos queued` : "No video selected";
    dev.els.ytMeta.textContent =
      video && info
        ? `${count > 1 ? `${at + 1} of ${count} · ` : ""}${clock(info.duration)} · ${info.width}x${info.height} · ${PLATFORMS[dev.platform].name} · ${PLATFORMS[dev.platform].note}`
        : count
          ? "Reading the queue. Pick the video you want on screen, then ANALYZE & CUT to run the whole batch."
          : "Pick one or several downloaded videos in the rail. She watches each whole video, keeps the moments people can't scroll past, and edits every one.";
    dev.els.ytContext.classList.toggle("hidden", !video || !info);
    if (video && info) {
      const src = mediaUrl(video.path);
      if (dev.els.ytPreview.getAttribute("src") !== src) dev.els.ytPreview.src = src;
      dev.els.ytLength.textContent = `${clock(info.duration)} · ${Math.round(info.duration)}s${count > 1 ? ` · ${count} videos queued` : ""}`;
      dev.els.ytFrame.textContent = `${info.width}x${info.height}${info.fps ? ` · ${Math.round(info.fps)}fps` : ""}`;
      dev.els.ytPlatform.textContent = `${PLATFORMS[dev.platform].name} - ${PLATFORMS[dev.platform].note}`;
      dev.els.ytSource.textContent = video.path;
      dev.els.ytOutput.textContent = dev.outDir
        ? dev.outDir
        : "Shorts folder (chosen when you run)";
    } else {
      dev.els.ytPreview.removeAttribute("src");
      dev.els.ytPreview.load?.();
    }
    const ready = dev.videos.some((v) => v.info?.hasAudio);
    // No `dev.root` here: a workspace is not needed to cut a short.
    dev.els.shortsRun.disabled = !ready || dev.shortsBusy;
    // CONTINUE only exists when a run actually stopped short. It resumes the
    // same video from the transcript saved on disk, so the seconds already read
    // are not paid for twice.
    const offer = resumeOffer(dev.videos, { hasRoot: Boolean(dev.root), busy: dev.shortsBusy });
    dev.els.shortsContinue.classList.toggle("hidden", !offer.show);
    dev.els.shortsContinue.disabled = !offer.show;
    // Always write the label, so a hidden button never keeps a stale count that a
    // screen reader or a later paint could pick up.
    dev.els.shortsContinue.textContent = offer.label;
    dev.els.shortsContinue.title = offer.title;
  }

  function shutdown(text) {
    dev.els.shortsProgress.classList.remove("hidden");
    dev.els.shortsProgress.textContent = text;
  }

  // Clip length rules, mirrored from the server's scoring defaults so the UI
  // and the ranker cannot disagree.
  //
  // A postable short is not a single punchline: 50-60 seconds is the target,
  // with a minute allowed before it stops being a short. Six seconds was the old
  // floor and it shipped one-liners with no setup and no reaction.
  const CLIP = { min: 40, idealMin: 50, idealMax: 60, max: 75 };
  const CM = () => window.CapriClipMath;

  // Everything the read learns that is not a clip: what degraded and why. Kept
  // on the entry so Developer Mode can tell the truth about the pass.
  function blankReport() {
    return {
      audio: { ok: false, reason: "", events: 0 },
      scenes: { ok: false, reason: "", cuts: 0 },
      stt: { ok: false, granularity: "none", chunks: 0, words: 0, providers: [] },
      ocr: { ok: false, reason: "", samples: 0 },
      vision: { frames: 0, sent: 0, failed: 0 },
      passes: { proposed: 0, reviewed: 0, accepted: 0, rejected: 0 },
      degraded: [],
      // Neutral remarks. A re-run reusing saved work belongs here, not in
      // `degraded`, or a clean resume would be shown under "DEGRADED THIS RUN".
      notes: [],
      // Which stage emptied the set, when one did: "plan", "review", or "rank".
      // Set at the point of the early return so the empty run can name the real
      // cause instead of always blaming the bar.
      empty: "",
      // Analysis and export are tracked separately: a clip can be found and
      // approved and still have no MP4, and that is not an empty analysis.
      export: { exported: 0, failed: 0 },
    };
  }

  /**
   * Read the stream once: acoustic events, speech regions, shot cuts, then a
   * word-level transcript per speech region.
   *
   * The order matters. Speech regions come from the loudness contour, so every
   * transcript chunk starts and ends in a real pause - which is what makes the
   * word timestamps usable for clip boundaries instead of approximate blocks.
   * The audio pass and the scene pass do not depend on each other, so they run
   * together.
   */
  /**
   * The saved transcript for this file, ready to resume from.
   *
   * Returns null when there is no cache at all (no browser bridge, or a file
   * Capri cannot identify), in which case the read simply behaves as it always
   * did. A cache belonging to a different cut of a same-named file is dropped
   * rather than reused: its timestamps would land on the wrong seconds.
   */
  /**
   * Open the saved transcript for this file, or start a fresh one.
   *
   * `force` skips the saved work on purpose. A transcript can be complete and
   * still wrong - the provider misheard, or the user simply wants it redone - and
   * without this there was no way to ask for that.
   */
  async function openTranscriptCache(video, info, report, force) {
    const SC = window.CapriSttCache;
    if (!SC || typeof D?.sttCacheLoad !== "function") return null;
    const ident = SC.identity(video, info);
    if (!ident.ok) {
      // Say why instead of silently reading it again every run.
      report.notes.push("this file has no content fingerprint, so its transcript cannot be resumed next time");
      return null;
    }
    if (force) {
      try { await D.sttCacheDrop(ident.id); } catch { /* the fresh read overwrites it anyway */ }
      report.notes.push("you asked for a fresh transcription, so the saved one was not reused");
      return { id: ident.id, ident, doc: SC.empty(ident), store: D };
    }
    let doc = null;
    try { doc = await D.sttCacheLoad(ident.id); } catch { doc = null; }
    // A transcript written by the previous version lives under an id built from a
    // path spelling that cannot be re-derived now. It is looked for only so it can
    // be checked and upgraded: a transcript of a 3.4-hour stream costs real money
    // and real time, and discarding one that provably belongs to this exact file
    // (same path, byte size and duration) would throw that away. The doc's own
    // video record is the search key; the fingerprint is added by the upgrade, so
    // from then on it is identified by its bytes like any other.
    if (!doc && typeof D.sttCacheLegacy === "function") {
      let old = null;
      try {
        old = await D.sttCacheLegacy({ path: ident.path, size: ident.size, duration: ident.duration });
      } catch { old = null; }
      const up = old && old.doc ? SC.upgrade(old.doc, ident) : null;
      if (up) {
        doc = up;
        report.notes.push(`reused a transcript saved by the previous version (${SC.size(up)} region${SC.size(up) === 1 ? "" : "s"} kept) - it now follows this file's contents`);
        try {
          await D.sttCacheSave(ident.id, up);
          // The old file is removed only after the new one is on disk, so an
          // interrupted upgrade cannot lose the transcript entirely.
          if (old.id) await D.sttCacheDrop(old.id);
        } catch { /* the in-memory doc still resumes this run */ }
      }
    }
    if (doc && !SC.sameVideo(doc, ident)) {
      report.degraded.push("discarded a saved transcript whose fingerprint did not match this file");
      try { await D.sttCacheDrop(ident.id); } catch { /* the stale file is simply ignored */ }
      doc = null;
    }
    return { id: ident.id, ident, doc: doc || SC.empty(ident), store: D };
  }

  async function readVideo(video, info, report, force = false) {
    // Loaded before the transcript starts so a resumed run knows what it can skip.
    const cache = await openTranscriptCache(video, info, report, force).catch(() => null);
    const [audio, chunks, scenes] = await Promise.all([
      D.audioAnalyse({ video, sampleRate: 16000 }).catch((err) => ({ ok: false, reason: String(err?.message || err), events: [] })),
      D.speechChunks({ video, targetSeconds: 45, maxSeconds: 90, minSeconds: 8 }).catch((err) => ({ ok: false, reason: String(err?.message || err), chunks: [] })),
      D.scenes({ video, threshold: 0.32 }).catch((err) => ({ ok: false, reason: String(err?.message || err), times: [] })),
    ]);

    report.audio = { ok: Boolean(audio?.ok), reason: audio?.reason || "", events: (audio?.events || []).length };
    report.scenes = { ok: scenes?.ok !== false, reason: scenes?.reason || "", cuts: (scenes?.times || []).length };
    if (!audio?.ok) report.degraded.push(`no acoustic analysis: ${audio?.reason || "audio decode failed"}`);

    const chunksOk = Boolean(chunks?.ok && (chunks.chunks || []).length);
    if (!chunksOk) report.degraded.push(`speech regions unavailable: ${chunks?.reason || "no audio"}`);

    const regions = chunksOk ? chunks.chunks : [{ start: 0, end: Math.max(1, info.duration) }];
    const pauses = chunksOk ? (chunks.pauses || []) : [];

    const { words, segments, granularity, providers, failed, perChunk, lost, deferred, cached } =
      await transcribeChunks(video, regions, report, cache);
    report.stt = {
      ok: words.length > 0 || segments.length > 0,
      granularity,
      chunks: failed ? regions.length - failed : regions.length,
      regions: regions.length,
      failed,
      complete: (lost || []).length === 0 && (deferred || []).length === 0,
      words: words.length,
      providers: [...new Set(providers)],
      // Which provider served which speech region, so a partial read can name
      // the provider that let the run down.
      detail: perChunk || [],
      deferred: (deferred || []).length,
      cached: cached || 0,
    };
    if (granularity === "none") {
      // Say what actually went wrong. "I could not hear speech" is confusing when
      // the real problem is a missing audio track or a provider rejecting every
      // chunk, so the specific cause wins when there is one.
      const why = !audio?.ok
        ? (audio.reason || "the audio could not be read")
        : chunks?.reason
          ? chunks.reason
          : "the speech reader returned nothing for every speech region";
      // Every region queued behind the budget is not a broken video, it is a
      // video waiting its turn. Saying "could not read the speech" there would
      // read as a fault and hide the one action that helps.
      if ((deferred || []).length && !(lost || []).length) {
        throw new Error(
          `The speech budget ran out before any of this ${regions.length > 1 ? `${regions.length} speech regions` : "region"} could be read.`
          + " That is the account's hourly audio limit, not a problem with the video."
          + " Press CONTINUE when the window refills and it picks up from here."
        );
      }
      // Name the engines that refused. Without this the user sees only Capri's
      // own 502 and cannot tell a dead key from a provider outage.
      const engines = [...new Set((lost || []).map((l) => l.why).filter(Boolean))].slice(0, 2);
      const detail = engines.length ? ` What every engine said: ${engines.join("; ")}` : "";
      throw new Error(
        `I could not read the speech in that video - ${why}.${detail}`
        + " Nothing was transcribed, so this run is not a partial result - it did not finish."
      );
    }
    if (granularity === "segment") {
      report.degraded.push("word-level timing unavailable - captions and cuts are approximate");
    }

    return {
      events: audio?.events || [],
      curve: audio?.curve || [],
      pauses,
      scenes: scenes?.times || [],
      words,
      segments,
      granularity,
      // Carried out so a re-run in the same session can report what this read
      // covered and who served it. Without them that path knew only the words,
      // and reported a full transcript as zero speech regions.
      perChunk,
      regions: regions.length,
      // A partial read must not be reused as if it were finished, or a re-run
      // would report a transcript with holes in it as complete.
      incomplete: (lost || []).length > 0 || (deferred || []).length > 0,
      cached,
    };
  }

  /**
   * Transcribe each speech region with word timing.
   *
   * Word timestamps come back relative to each chunk, so they are shifted onto
   * the stream's own clock here. If a chunk only yields sentence timing, that is
   * recorded rather than being dressed up as word-accurate.
   *
   * A failed region is retried on its own; it never restarts the run and never
   * erases the chunks that already succeeded. Whatever is missing at the end is
   * reported by name, because a transcript with a hole in it is not a full read.
   */
  async function transcribeChunks(video, regions, report, cache) {
    const SC = window.CapriSttCache;
    const WORKERS = 3;
    // Remember the video's full shape on disk so a later session can tell this
    // transcript stopped short and offer to finish it.
    if (cache && SC) SC.markTotal(cache.doc, regions.length);
    const words = [];
    const segments = [];
    const providers = [];
    const perChunk = [];
    const lost = [];
    // Regions whose answer came from a previous run instead of the speech reader.
    let cached = 0;
    // Chunks queued behind the account's speech budget rather than lost.
    const deferred = [];
    let deferredCount = 0;
    let deferredRescued = 0;
    // Circuit breaker: once the speech budget is gone for this run (a reset
    // more than two minutes out, or the reader wedging outright), asking every
    // remaining region just burns hours. Remaining regions park as deferred -
    // saved unread on the same clock, finished by CONTINUE when room returns.
    let budgetDead = false;
    let wedgedAsks = 0;
    let failed = 0;
    let wordChunks = 0;
    let done = 0;
    let next = 0;
    /* Saves are serialised and coalesced. Serialised because three workers
       finishing at once would interleave read-modify-write on one document and
       lose regions; coalesced because a 3.4h read saves 236 times, and
       re-serialising a growing transcript each time is pure overhead. The
       document is updated in memory immediately, so nothing is lost - only the
       disk write is shared, and a write always carries every region saved so far. */
    let saves = Promise.resolve();
    let saveQueued = false;
    let saveFailed = false;
    let lastSave = null;

    const persist = (region, payload, meta) => {
      if (!cache || !SC) return;
      SC.add(cache.doc, region, payload, meta);
      if (saveQueued) return;
      saveQueued = true;
      saves = saves.then(async () => {
        saveQueued = false;
        try {
          lastSave = await cache.store.sttCacheSave(cache.id, cache.doc);
          if (lastSave && lastSave.ok === false) saveFailed = true;
        } catch { saveFailed = true; }
      });
    };

    /** Write once more at the end so the final region is certainly on disk. */
    const flush = async () => {
      await saves;
      if (!cache || !SC) return;
      try {
        lastSave = await cache.store.sttCacheSave(cache.id, cache.doc);
        if (lastSave && lastSave.ok === false) saveFailed = true;
      } catch { saveFailed = true; }
    };

    const ask = async (region, index) => {
      const span = Math.max(1, region.end - region.start);
      const wav = await D.wav({ video, start: region.start, duration: span });
      const bytes = Uint8Array.from(atob(wav.data), (c) => c.charCodeAt(0));
      const ctrl = new AbortController();
      // A deferred chunk can legitimately sit in the budget queue for a while.
      // The server caps its own queue wait at ~240s before deferring, so past
      // 300s the request itself is wedged, not queued - stop it there.
      const timer = setTimeout(() => ctrl.abort(), 300_000);
      const query = new URLSearchParams({
        lang: "en",
        at: clock(region.start),
        i: String(index),
        n: String(regions.length),
        // The server needs the region length to place split parts on the clock.
        span: String(+span.toFixed(3)),
      });
      try {
        const res = await bridge().api(`/api/stt/words?${query}`, {
          method: "POST",
          headers: { "Content-Type": "audio/wav" },
          body: new Blob([bytes], { type: "audio/wav" }),
          signal: ctrl.signal,
        });
        if (!res.ok) {
          // The server explains what every engine said; surface that instead of
          // a bare status code, so the report names the real cause.
          const detail = await res.json().catch(() => null);
          const said = (detail?.attempts || []).map((a) => `${a.label}${a.status ? ` ${a.status}` : ""}`).join(", ");
          const why = detail?.message || `speech reader refused (${res.status})`;
          throw Object.assign(
            new Error(said ? `${why} [${said}]` : why),
            {
              status: res.status,
              // A budget refusal is a "come back later", not a lost chunk.
              deferred: Boolean(detail?.deferred),
              retryAfter: Number(detail?.retryAfter) || 0,
            }
          );
        }
        return await res.json();
      } catch (err) {
        // An abort here is a chunk that took longer than its own clock. The
        // browser's own wording for that ("signal is aborted without reason")
        // names neither the chunk nor the clock, so say it properly.
        throw err?.name === "AbortError"
          ? Object.assign(
            new Error(`the speech reader did not answer for ${clock(region.start)} within 300s, so that chunk was stopped`),
            { status: 0, wedged: true }
          )
          : err;
      } finally {
        clearTimeout(timer);
      }
    };

    /** Fold one server answer into the transcript, on this region's clock. */
    const collect = (data, offset) => {
      const tag = data.provider || "unknown";
      providers.push(tag);
      let got = 0;
      if ((data.words || []).length) {
        wordChunks += 1;
        for (const w of data.words) {
          words.push({ word: String(w.word || "").trim(), start: +(w.start + offset).toFixed(3), end: +(w.end + offset).toFixed(3) });
          got += 1;
        }
      } else if ((data.segments || []).length) {
        for (const s of data.segments) {
          segments.push({ start: +(s.start + offset).toFixed(3), end: +(s.end + offset).toFixed(3), text: String(s.text || "").trim() });
          got += 1;
        }
      } else if (String(data.text || "").trim()) {
        // Plain text with no timing at all: keep it for the model, but flag it
        // so nothing downstream pretends to know when it was said.
        segments.push({ start: offset, end: offset + 0.001, text: String(data.text).trim() });
        got += 1;
      }
      return { provider: tag, items: got };
    };

    const worker = async () => {
      while (next < regions.length) {
        const index = next++;
        const region = regions[index];
        const span = Math.max(0.001, region.end - region.start);
        let data = null;
        let retried = false;

        // Already read on an earlier run: reuse the answer instead of spending
        // the account's audio budget on the same seconds twice. A cached answer
        // is folded in by exactly the code below, so it keeps its own shape.
        const hit = cache && SC ? SC.find(cache.doc, region) : null;
        if (hit) {
          data = hit.payload;
          cached += 1;
        }

        // A chunk may have to be resent several times while the account's audio
        // window refills. The server answers "queued" promptly rather than
        // holding the request past the HTTP client's 300s patience, so resending
        // is normal, not a failure. These bound the total wait so one chunk can
        // never stall the whole read forever.
        // Auto-resume: when the speech window is spent the reader waits for it
        // to refill and carries on by itself (checkpointed per chunk), instead
        // of parking the rest of the video behind a button the user must press.
        // The bounds stay as a last resort: hours spent, still no window, then
        // park (resumable) rather than stall forever.
        const MAX_QUEUE_WAITS = 80;
        const QUEUE_BUDGET_MS = 14_400_000;
        const queueStart = Date.now();
        let queueWaits = 0;

        if (!hit && budgetDead) {
          deferred.push({ start: region.start, end: region.end, why: "speech budget exhausted - parked unread for CONTINUE" });
        }
        for (;;) {
          if (data || (!hit && budgetDead)) break;
          try {
            data = await ask(region, index);
            if (queueWaits) deferredRescued += 1;
            break;
          } catch (err) {
            if (err?.deferred) {
              queueWaits += 1;
              const outOfPatience =
                queueWaits > MAX_QUEUE_WAITS || Date.now() - queueStart > QUEUE_BUDGET_MS;
              if (outOfPatience) {
                // Still queued after a fair wait. Keep it pending rather than
                // calling it unreadable: the audio is fine, the window is not.
                deferred.push({ start: region.start, end: region.end, why: String(err?.message || err) });
                break;
              }
              // Honour the server's hint, but never return in under half a
              // minute: a window that just emptied cannot have refilled yet.
              const hint = Number(err.retryAfter) > 0 ? Number(err.retryAfter) * 1000 : 60_000;
              // No parking here: the checkpoint (every chunk read so far is
              // already saved) is the position, and the wait below ends with
              // the same chunk asked again. A window that emptied refills on
              // its own schedule; the run simply rides it out, in short naps
              // with the countdown on screen, up to the patience bounds above.
              const wait = Math.max(30_000, Math.min(600_000, hint));
              deferredCount += 1;
              // Sleep in slices so the countdown stays on screen; the slice
              // count derives from the wait itself, never from the wall clock.
              const slices = Math.max(1, Math.ceil(wait / 30_000));
              for (let slice = 0; slice < slices; slice += 1) {
                const left = wait - slice * 30_000;
                const leftTxt = left > 65_000
                  ? `${Math.floor(left / 60_000)}m ${Math.floor((left % 60_000) / 1000)}s`
                  : `${Math.ceil(left / 1000)}s`;
                shortsProgress(
                  `READING THE VIDEO\nSPEECH BUDGET FULL — checkpoint saved at ${clock(region.start)} · waiting ${leftTxt} for the window to refill, then resuming on its own` +
                  ` (${done}/${regions.length} read so far)`
                );
                await new Promise((r) => setTimeout(r, Math.min(30_000, left)));
              }
              continue;
            }

            if (err?.wedged) {
              // The reader stopped answering at all. Two wedges in a row means
              // the pipe is dead, not the chunk: park this one unread and stop
              // asking, so a wedged relay cannot eat the whole run chunk by chunk.
              wedgedAsks += 1;
              deferred.push({ start: region.start, end: region.end, why: String(err?.message || err) });
              if (wedgedAsks >= 2) budgetDead = true;
              break;
            }
            // Not a queue wait: one independent retry of this chunk only. The
            // server already retried transient provider faults, so this covers
            // the case where the request itself never landed.
            if (!retried) {
              retried = true;
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }

            failed += 1;
            lost.push({ start: region.start, end: region.end, why: String(err?.message || err) });
            report.degraded.push(`speech chunk ${clock(region.start)} failed after retry: ${err?.message || err}`);
            break;
          }
        }

        if (data) {
          if (data.split && Array.isArray(data.parts)) {
            // A split answer: each part says where it starts inside the region,
            // so nested splits still land on the right second.
            const partProviders = [];
            let placed = 0;
            for (const part of data.parts) {
              const info = collect(part, region.start + Number(part.at || 0));
              partProviders.push(info.provider);
              placed += info.items;
            }
            perChunk.push({ start: +region.start.toFixed(2), end: +region.end.toFixed(2), provider: partProviders.join("+"), items: placed, split: true, retried, cached: Boolean(hit) });
            // A fresh answer is saved whole, split or not, so the next run can
            // replay it through this same branch.
            if (!hit) persist(region, data, { provider: partProviders.join("+"), retried });
            if (!hit) report.degraded.push(`speech chunk ${clock(region.start)} was split into ${data.parts.length} pieces to get through (${[...new Set(partProviders)].join(" + ")})`);
          } else {
            const info = collect(data, region.start);
            perChunk.push({ start: +region.start.toFixed(2), end: +region.end.toFixed(2), provider: info.provider, items: info.items, split: false, retried, cached: Boolean(hit) });
            if (!hit) persist(region, data, { provider: info.provider, retried });
          }
        }

        done += 1;
        shortsProgress(
          `READING THE VIDEO\n${done}/${regions.length} speech regions · ${words.length} words timed`
          + `${cached ? ` · ${cached} kept from last run` : ""}${lost.length ? ` · ${lost.length} lost` : ""}`
        );
      }
    };

    await Promise.all(Array.from({ length: Math.min(WORKERS, regions.length) }, () => worker()));
    // Let every queued save finish before the read reports, so a run that ends
    // here leaves nothing on disk unsaved.
    await flush();
    words.sort((a, b) => a.start - b.start);
    segments.sort((a, b) => a.start - b.start);

    const granularity = words.length ? "word" : segments.length ? "segment" : "none";
    // A mixed read is word-accurate in places and approximate in others; call it
    // segment so nothing overstates its precision.
    // Cached regions count as read: the transcript covers them.
    const mixed = wordChunks > 0 && wordChunks < regions.length - failed;

    // Which provider served which chunk, and what never came back at all.
    // `deferred` is kept apart from `lost`: those regions are queued behind the
    // speech budget, not unreadable, and a warning about them must not read as a
    // permanent hole in the transcript.
    report.transcript = {
      complete: lost.length === 0 && deferred.length === 0,
      regions: regions.length,
      lost,
      deferred,
      chunks: perChunk,
      providers: [...new Set(providers)],
      cached,
      budget: deferredCount ? { pauses: deferredCount, rescued: deferredRescued } : null,
    };
    if (cached) {
      // A note, not a degradation: reusing a saved region is the feature working.
      // It has to say whether the read finished. "172 of 236 kept, so 172 were
      // skipped" reads like a hole in the transcript, when in fact this run read
      // the last 64 and the transcript is now complete.
      const finished = lost.length === 0 && deferred.length === 0;
      const fresh = regions.length - cached;
      let line = `${cached} of ${regions.length} speech regions were kept from an earlier run and reused`;
      if (finished) {
        line += fresh
          ? ` - the ${fresh} still missing were read now, so the transcript is complete`
          : " - that is the whole transcript, so nothing was left to read";
      }
      (report.notes ||= []).push(line);
    }
    if (saveFailed) {
      report.degraded.push(
        "this transcript could not be saved for a later run, so the next run will have to read the whole video again"
      );
    }
    if (deferred.length) {
      report.degraded.push(
        `speech budget ran out: ${deferred.length} of ${regions.length} speech regions are still queued`
        + " - the account allows a fixed amount of audio per hour, and this video needs more than that."
        + " This run stopped before it could finish them."
      );
    }
    if (deferredCount && deferredRescued) {
      // This is the recovery path succeeding, not a fault. It used to be pushed
      // into `degraded`, so a run whose budget paused and then refilled showed
      // "DEGRADED THIS RUN" while every region had in fact been read - which
      // made a clean transcript look broken. A note says what happened without
      // claiming something went wrong.
      const n = deferredCount;
      (report.notes ||= []).push(
        `the speech budget paused the read ${n} time${n === 1 ? "" : "s"}, and ${deferredRescued} chunk${deferredRescued === 1 ? " was" : "s were"} read after waiting - nothing is missing from the transcript`
      );
    }
    if (lost.length) {
      report.degraded.push(
        `transcript is incomplete: ${lost.length} of ${regions.length} speech regions could not be read, so any moment inside them is missing`
      );
    }

    return { words, segments, granularity: mixed ? "segment" : granularity, providers, failed, perChunk, lost, deferred, cached };
  }


  /**
   * Frames at the timestamps the analysis chose, in batches small enough that a
   * single IPC call stays quick and a vision provider is not handed a wall of
   * images.
   */
  async function framesAtTimes(video, times, width = 720) {
    const spots = [...new Set(times.map((t) => +Number(t).toFixed(2)))]
      .filter((t) => Number.isFinite(t) && t >= 0)
      .sort((a, b) => a - b);
    if (!spots.length) return { frames: [], failed: 0, reason: "no timestamps to grab" };
    const r = await D.frames({ video, times: spots, width, quality: 4, concurrency: 3 });
    return { frames: r?.frames || [], failed: r?.failed || 0, reason: r?.reason || "" };
  }


  /**
   * Browser wording for a cut request is not a verdict on the footage.
   *
   * "signal is aborted without reason" names no stage and no limit, and it was
   * reported twice on transcripts that had read completely. It is the browser's
   * own text for a request that was cut, so it can surface from any transport
   * call - not only the ones `apiJson` already names. Whatever path raised it,
   * it must never be shown as if it were a finding about the video.
   */
  function nameAbortError(text) {
    const said = String(text || "");
    // Chromium uses two spellings for a cut request: "signal is aborted without
    // reason" and "The user aborted a request." Both name no stage, and neither
    // is something the footage did.
    return /signal is aborted|aborted without reason|the user aborted a request|\bAbortError\b/i.test(said)
      ? "a step was stopped before it answered - it names no stage, so a request was cut short rather than a verdict on the footage"
      : said;
  }

  function clock(t) {
    const s = Math.max(0, Math.round(Number(t) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  }

  function srtTime(t) {
    const ms = Math.max(0, Math.round(t * 1000));
    const h = String(Math.floor(ms / 3_600_000)).padStart(2, "0");
    const m = String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, "0");
    const s = String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0");
    const r = String(ms % 1000).padStart(3, "0");
    return `${h}:${m}:${s},${r}`;
  }

  /**
   * Captions for one clip. Word timing when the read has it, segment timing
   * otherwise, and the caller is told which so the UI can be honest.
   */
  function cuesForClip(read, start, end) {
    const built = CM().buildCues({
      words: read.words || [],
      segments: read.segments || [],
      from: start,
      to: end,
    });
    return { cues: CM().settleCues(built.cues), source: built.source };
  }

  /**
   * The upload package for one clip: title, hook, caption, hashtags, the score
   * breakdown and where the file actually is.
   *
   * Built from the item rather than passed around, because it has to be rebuilt
   * whenever an export is retried - the file path is not known until the MP4
   * exists, and a package pointing at a file that is not there is worse than none.
   */
  function metaFor(item) {
    const { pick, plan, start, end } = item;
    const p = plan || {};
    const review = pick.review || p.review || {};
    const components = item.components || p.components || {};
    const evidence = item.evidence || [];
    const file = item.cut?.abs || item.cut?.path || "";
    return [
      `VIDEO\n${item.videoName}`,
      `PLATFORM\n${PLATFORMS[item.platform]?.name || item.platform}`,
      `TITLE\n${review.title || ""}`,
      `HOOK\n${review.hook_line || ""}`,
      `CAPTION\n${review.caption || ""}`,
      `HASHTAGS\n${(review.hashtags || []).map((h) => `#${h}`).join(" ")}`,
      `DESCRIPTION\n${review.description || ""}`,
      `WHY IT KEEPS VIEWERS\n${review.why || p.moment?.why || ""}`,
      `ENTERTAINMENT SCORE\n${pick.score ?? "?"}/100`,
      `SCORE BREAKDOWN\nhumor ${components.humor ?? "?"} · unexpected ${components.unexpected ?? "?"} · reaction ${components.reaction ?? "?"} · entertainment ${components.entertainment ?? "?"} · context ${components.context ?? "?"} · replay ${components.replay ?? "?"} · hook ${components.hook ?? "?"}`,
      `EVIDENCE\n${evidence.length ? evidence.map((e) => `${e.type} @ ${e.start}-${e.end}s (${Math.round(e.confidence * 100)}%)`).join(", ") : "none inside the clip"}`,
      `VALIDATION\npass two ${p.passTwo === "accepted" ? "accepted" : "not reviewed"} · captions ${item.captionSource === "word" ? "word-accurate" : item.captionSource === "segment" ? "approximate" : "none"}`,
      `SOURCE\n${item.video}`,
      `WINDOW\n${start.toFixed(2)}s - ${end.toFixed(2)}s`,
      // The real location, so the info file tells the user where the MP4 is
      // instead of a workspace-relative `shorts/...` that does not exist.
      `FILE\n${file}`,
    ].join("\n\n");
  }

  /**
   * Render one clip's captions and MP4, then its package file.
   *
   * Reused by the retry path: an export that failed before is retried by calling
   * this again, which re-encodes the file but never re-plans, re-reviews or
   * re-transcribes. `item` is updated in place so the caller keeps one object.
   */
  async function exportClip(item) {
    const { fileBase, start, end } = item;
    const length = end - start;
    const info = item.info;
    // `info` is only needed for the frame size; a retry after a restart may not
    // have it, so fall back to the source's own dimensions chosen by cutClip.
    const built = cuesForClip(item.read || {}, start, end);
    await D.writeShorts(`shorts/${fileBase}.srt`, buildSrt(built.cues));
    await D.writeShorts(`shorts/${fileBase}.ass`, buildAss(built.cues));
    const cut = await D.cut({
      video: item.video,
      start,
      duration: length,
      out: `shorts/${fileBase}.mp4`,
      captions: `shorts/${fileBase}.ass`,
      width: info?.width,
      height: info?.height,
    });
    item.cut = cut;
    item.cues = built.cues.length;
    item.captionSource = built.source;
    return { cut, fileBase, cues: built.cues.length, captionSource: built.source };
  }

  function buildSrt(cues) {
    return cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}`).join("\n\n") + "\n";
  }

  function assTime(t) {
    const cs = Math.max(0, Math.round(t * 100));
    const h = Math.floor(cs / 360000);
    const m = Math.floor((cs % 360000) / 6000);
    const s = Math.floor((cs % 6000) / 100);
    const c = cs % 100;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
  }

  // CapCut-style captions: big bold white text, heavy outline, low third.
  function buildAss(cues) {
    const head = [
      "[Script Info]",
      "ScriptType: v4.00+",
      "PlayResX: 1080",
      "PlayResY: 1920",
      "WrapStyle: 0",
      "ScaledBorderAndShadow: yes",
      "",
      "[V4+ Styles]",
      "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
      "Style: Capri,Arial,70,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,1,0,1,6,2,2,60,60,240,1",
      "",
      "[Events]",
      "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ];
    const lines = cues.map((c) => {
      const text = CM().wrapCue(String(c.text).replace(/[{}]/g, ""), 26, 3).join("\\N");
      return `Dialogue: 0,${assTime(c.start)},${assTime(Math.max(c.end, c.start + 0.7))},Capri,,0,0,0,,${text}`;
    });
    return [...head, ...lines].join("\n") + "\n";
  }

  function slug(text) {
    return String(text || "short").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "short";
  }

  /** Does the clip contain speech that could carry a joke? */
  function speechInside(read, start, end) {
    if ((read.words || []).some((w) => w.end > start && w.start < end)) return true;
    return (read.segments || []).some((s) =>
      s.end > start && s.start < end && String(s.text || "").trim().length > 3);
  }

  /**
   * Where to look inside one candidate window.
   *
   * Frames are chosen from the evidence, not a grid: the peaks of the strongest
   * acoustic events, any shot cut, then even coverage as a floor. That way a
   * three-second visual gag gets a frame even in a two-minute window.
   */
  // One frame is deliberate: a 720px still costs about 770 input tokens, measured
  // against a 7000-per-minute vision budget, and a screening pass over several
  // windows gets nothing at all if every window asks for two. Pass two, which
  // decides what ships, is where the second frame is worth paying for.
  function probeTimes(w, read, limit = 1) {
    const times = [];
    const events = (read.events || [])
      .filter((e) => Number(e.end) > w.start && Number(e.start) < w.end)
      .sort((a, b) => (Number(b.confidence) || 0) - (Number(a.confidence) || 0))
      .slice(0, 2);
    for (const e of events) {
      const at = Number.isFinite(Number(e.peak)) ? Number(e.peak) : Number(e.start);
      times.push(Math.min(w.end - 0.1, Math.max(w.start, at)));
    }
    for (const cut of read.scenes || []) {
      if (cut > w.start + 0.3 && cut < w.end - 0.3) times.push(cut);
    }
    const span = Math.max(1, w.end - w.start);
    for (let i = 1; i <= 3; i += 1) times.push(w.start + span * (i / 4));

    const out = [];
    for (const raw of times) {
      const t = +Number(raw).toFixed(2);
      if (!Number.isFinite(t) || t < w.start || t > w.end) continue;
      if (out.some((o) => Math.abs(o - t) < 1.2)) continue;
      out.push(t);
      if (out.length >= limit) break;
    }
    return out;
  }

  /**
   * Frames evenly spread through a reviewed clip, for the strict second read.
   *
   * One. The whole account gets 7000 vision tokens a minute and a still costs
   * about 770, so a run that frames two screening windows and two reviews can
   * exactly afford one picture per call. The frame still catches a clip that is
   * black, static, or showing the wrong window; a second one only bought a 429
   * and a transcript-only read.
   */
  function reviewTimes(start, end, count = 1) {
    const span = Math.max(0.5, end - start);
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const t = +(start + span * ((i + 0.5) / count)).toFixed(2);
      out.push(Math.min(Math.max(0, t), Math.max(0, end - 0.2)));
    }
    return [...new Set(out)];
  }

  /**
   * One JSON call to the local server, bounded by its own clock.
   *
   * `label` names the stage so a timeout says "the ranking step did not answer"
   * instead of the browser's "signal is aborted without reason", which told the
   * user nothing and read like an empty analysis.
   *
   * A timeout or a 5xx gets one more try. That is deliberately not a retry loop:
   * the transcript is already saved, so the worst case is one extra model call,
   * and a stage that is simply broken fails fast with its own name on it.
   */
  async function apiJson(path, body, timeoutMs, label = "the analysis step") {
    const seconds = Math.max(1, Math.round(Number(timeoutMs) / 1000));
    let last = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await bridge().api(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: ctrl.signal,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const err = Object.assign(
            new Error(data?.message || data?.error || `${label} was refused (${res.status})`),
            { status: res.status }
          );
          throw err;
        }
        return data;
      } catch (err) {
        // An abort surfaces as a DOMException with a useless message, and so
        // does a dropped socket. Give both a name the user can act on.
        const aborted = err?.name === "AbortError" || /aborted/i.test(String(err?.message || ""));
        // The label is a whole phrase, so "the review at 0:42 did not answer" is
        // a sentence rather than "the review at 0:42 step".
        const named = aborted
          ? Object.assign(
            new Error(`${label} did not answer within ${seconds}s, so it was stopped`),
            { status: 0 }
          )
          : err;
        last = named;
        const status = Number(named?.status);
        // A dropped socket arrives with no status at all, which is exactly the
        // transient case. Treating that as "not worth retrying" singled out the
        // one failure a second attempt actually fixes.
        //
        // One exception: when the server says it already stopped the work on its
        // own clock, repeating it just spends the same minutes again. That is a
        // bounded answer, not a transient fault.
        const selfBounded = status === 502 && /did not answer within .* so it was stopped/i.test(String(named?.message || ""));
        const worthRetrying = !selfBounded
          && (aborted || !Number.isFinite(status) || status === 0 || status === 429 || status >= 500);
        if (!worthRetrying || attempt === 2) break;
        await new Promise((r) => setTimeout(r, 1200 + Math.round(Math.random() * 800)));
      } finally {
        clearTimeout(timer);
      }
    }
    throw last;
  }

  /**
   * A bounded queue for visual work.
   *
   * A review job grabs frames and uploads them, and each upload is the expensive
   * part of a relay's minute. Three at once is what the run already did; more
   * would only queue at the provider anyway. The point of this helper is that the
   * cap is stated once and the work is always released, including on a throw.
   */
  function visualQueue(size = 2) {
    let active = 0;
    const waiting = [];
    const run = (job) => new Promise((resolve, reject) => {
      const start = () => {
        active += 1;
        Promise.resolve()
          .then(job)
          .then((v) => { active -= 1; next(); resolve(v); })
          .catch((e) => { active -= 1; next(); reject(e); });
      };
      if (active < size) start();
      else waiting.push(start);
    });
    const next = () => {
      const start = waiting.shift();
      if (start) start();
    };
    return run;
  }

  /** Retry a visual job once, with a short jittered wait, before giving up on it. */
  async function withVisualRetry(job, attempts = 2) {
    let last = null;
    for (let i = 1; i <= attempts; i += 1) {
      try {
        return await job();
      } catch (err) {
        last = err;
        const status = Number(err?.status);
        // Only a transient refusal is worth another call. A rejected window is a
        // verdict, not a fault, and retrying it just spends quota.
        const transient = status === 429 || status >= 500 || !Number.isFinite(status);
        if (!transient || i === attempts) break;
        await new Promise((r) => setTimeout(r, 800 * i + Math.round(Math.random() * 600)));
      }
    }
    throw last;
  }

  /**
   * The read for one platform: plan, propose, review, rank, then cut.
   *
   * Nothing here decides what is funny. The endpoints do that, and the ranker
   * compares every survivor together with one rubric.
   */
  // Cross-run clip history: windows already exported from a video are not
  // proposed again on the next run (CONTINUE used to hand back the very same
  // clips). Keyed by video path + duration; recorded at export, consulted
  // once per run before any review time is spent.
  function producedKey(videoPath, duration) {
    return `${videoPath || ""}|${Math.round(Number(duration) || 0)}`;
  }
  function producedWindows(key) {
    try {
      const all = JSON.parse(localStorage.getItem("capri.clips.produced.v1") || "{}");
      return Array.isArray(all[key]) ? all[key] : [];
    } catch { return []; }
  }
  function recordProduced(key, start, end) {
    try {
      const all = JSON.parse(localStorage.getItem("capri.clips.produced.v1") || "{}");
      const list = Array.isArray(all[key]) ? all[key] : [];
      list.push({ start: Math.round(Number(start) || 0), end: Math.round(Number(end) || 0) });
      all[key] = list.slice(-400);
      localStorage.setItem("capri.clips.produced.v1", JSON.stringify(all));
    } catch { /* history is a courtesy, never a blocker */ }
  }

  async function runPlatform(ctx) {
    const { entry, video, info, read, platform, tag, report, stamp, state } = ctx;
    const feed = PLATFORMS[platform].name;
    const label = ctx.multi ? ` · ${feed.toUpperCase()}` : "";
    const before = state.made.length;

    // 1. Which windows are even worth asking about.
    const plan = await apiJson("/api/dev/clip/plan", {
      duration: info.duration,
      events: read.events,
      segments: read.segments,
      // A word-accurate read has no segments: send the words too, or the planner
      // cannot see the speech and proposes nothing.
      words: read.words,
      maxCandidates: 12,
    }, 60_000, "the clip planning step");
    const candidates = (plan?.candidates || []).filter((c) => c.end - c.start >= 4);
    // ClipsAI-style TextTiling (topic boundaries from the transcript itself) adds
    // windows the planner may have missed. Additive only: planned windows stay
    // first, and anything within 15s of one is treated as the same moment.
    try {
      const tile = CM().textTileCandidates(read, { maxClips: 8 }) || [];
      let added = 0;
      for (const t of tile) {
        if (candidates.length >= 20) break;
        if (candidates.some((c) => Math.abs(c.start - t.start) + Math.abs(c.end - t.end) < 15)) continue;
        candidates.push({ start: t.start, end: t.end, kind: "topic" });
        added += 1;
      }
      if (added) report.notes.push(`TextTiling topic-finding (ClipsAI method) added ${added} window${added === 1 ? "" : "s"} the planner had not proposed`);
    } catch { /* topic tiling is a bonus pass; the plan stands without it */ }
    // Skip windows an earlier run already exported from this video: a resumed
    // or repeated run should find NEW moments, not re-cut the same ones.
    if (ctx.dedupe !== false) {
      const produced = producedWindows(producedKey(video.path, info.duration));
      if (produced.length) {
        const kept = candidates.filter((c) => {
          const len = Math.max(1, c.end - c.start);
          const mid = (c.start + c.end) / 2;
          return !produced.some((p) => {
            if (mid >= p.start + 4 && mid <= p.end - 4) return true;
            const overlap = Math.min(c.end, p.end) - Math.max(c.start, p.start);
            return overlap >= len * 0.5;
          });
        });
        if (kept.length < candidates.length) {
          report.notes.push(`skipped ${candidates.length - kept.length} window(s) already exported from earlier runs of this video`);
          candidates.length = 0;
          candidates.push(...kept);
        }
      }
    }
    if (!candidates.length) {
      report.empty = "plan";
      if (!ctx.multi) throw new Error("She read the whole video and found no stretch worth looking at.");
      return { nothing: true };
    }
    shortsProgress(`VIDEO ${tag}${label}\n${candidates.length} moment${candidates.length === 1 ? "" : "s"} to look at · grabbing frames`);

    // 2. Frames at the evidence, plus on-screen text.
    const want = new Set();
    for (const c of candidates) for (const t of probeTimes(c, read)) want.add(t);
    const probeSpots = [...want].slice(0, 40);
    const [shot, ocr] = await Promise.all([
      framesAtTimes(video.path, probeSpots, 720).catch((err) => ({ frames: [], failed: probeSpots.length, reason: String(err?.message || err) })),
      D.ocr({ video: video.path, times: probeSpots.slice(0, 14), width: 900 }).catch((err) => ({ ok: false, reason: String(err?.message || err), samples: [] })),
    ]);
    report.vision.frames += shot.frames.length;
    report.ocr = { ok: Boolean(ocr?.ok), reason: ocr?.reason || "", samples: (ocr?.samples || []).length };
    if (!shot.frames.length) report.degraded.push(`frame grabs failed: ${shot.reason || "no frames"}`);

    // 3. Pass one: propose moments inside those windows.
    let waited = 0;
    ctx.tick = setInterval(() => {
      waited += 1;
      shortsProgress(`VIDEO ${tag}${label} · READING THE MOMENTS\n${candidates.length} windows · ${read.granularity === "word" ? "word-accurate" : "approximate"} transcript · ${shot.frames.length} frames · ${waited}s`);
    }, 1000);
    let proposed = null;
    try {
      proposed = await apiJson("/api/dev/clip/propose", {
        duration: info.duration,
        platform,
        transcript: { words: read.words, segments: read.segments, granularity: read.granularity },
        events: read.events,
        ocr: ocr?.samples || [],
        frames: shot.frames,
        windows: candidates.map((c) => ({ start: c.start, end: c.end })),
      }, 600_000, "the clip proposal step");
    } catch (err) {
      // The screening pass broke. Its output is only a shortlist - the strict
      // review is the verdict - so the planned windows are still reviewed rather
      // than reporting a whole transcript as empty because one call failed.
      report.degraded.push(`the screening pass failed (${err?.message || err}) - the planned windows were reviewed directly`);
    } finally {
      if (ctx.tick) { clearInterval(ctx.tick); ctx.tick = null; }
    }

    const moments = (proposed?.moments || []);
    report.passes.proposed += moments.length;
    if (proposed?.failures?.length) {
      report.degraded.push(`${proposed.failures.length} window(s) failed in pass one: ${proposed.failures[0].error}`);
    }
    // Windows the screening pass ran out of time for. Nothing was asked about
    // them, so they are not failures - they are handed to the strict review
    // below like any other planned window that produced no proposal.
    const deferredWindows = proposed?.deferred || [];
    if (deferredWindows.length) {
      report.notes.push(
        `the screening pass ran out of time before ${deferredWindows.length} window${deferredWindows.length === 1 ? "" : "s"}, so ${deferredWindows.length === 1 ? "it was" : "they were"} reviewed directly`
      );
      // Anything the screening pass did not return a moment for is still a
      // candidate for the review: nothing about it has been judged yet.
      for (const w of deferredWindows) {
        const c = candidates.find((x) => Math.abs(x.start - Number(w.start)) < 0.5 && Math.abs(x.end - Number(w.end)) < 0.5);
        if (c) c.deferred = true;
      }
    }
    // Windows the model judged without all their pictures. Not fatal, but the
    // user should know the read was partly blind rather than assume it saw.
    if (proposed?.visionGaps?.length) {
      report.degraded.push(`pass one was partly blind: ${proposed.visionGaps[0]}`);
      report.vision.partial = proposed.visionGaps.length;
    }
    // Pass one is a shortlist, not the verdict - pass two is what decides. So
    // when it comes back empty (or broke outright) on a stream whose transcript
    // is complete, do not end the run: hand the plan's own windows to the strict
    // review and let it judge the real footage. A whole transcript must never
    // produce nothing simply because the cheap screening pass was cautious.
    if (!moments.length) {
      // Four is deliberate: the strict review is a paid model call per window,
      // so a cautious screening pass gets a bounded second chance, not 12 calls.
      const salvaged = candidates.slice(0, 4).map((c) => ({
        start: c.start, end: c.end,
        kind: c.kind || "other",
        why: proposed
          ? "the screening pass was cautious, so the window itself was reviewed"
          : "the screening pass did not answer, so the window itself was reviewed",
        setup: "", payoff: "", uses: [], confidence: 0.3,
      }));
      if (salvaged.length) {
        report.notes.push(
          proposed
            ? `the screening pass proposed nothing, so ${salvaged.length} planned window${salvaged.length === 1 ? "" : "s"} ${salvaged.length === 1 ? "was" : "were"} sent straight to the strict review`
            : `${salvaged.length} planned window${salvaged.length === 1 ? " was" : "s were"} sent straight to the strict review instead of giving up on the read`
        );
        moments.push(...salvaged);
        report.passes.proposed += salvaged.length;
      }
    }
    if (!moments.length) {
      report.empty = "plan";
      if (!ctx.multi) throw new Error("She read the whole video but no stretch of it could even be proposed.");
      return { nothing: true };
    }
    // A window the screening pass never reached is a plan, not a verdict. Add
    // the ones it deferred so a slow pass cannot shrink the run: bounded like
    // the salvage path, because the strict review is a paid call per window.
    for (const c of candidates.filter((x) => x.deferred).slice(0, 4)) {
      if (moments.some((m) => m.end > c.start && m.start < c.end)) continue;
      moments.push({
        start: c.start, end: c.end,
        kind: c.kind || "other",
        why: "the screening pass ran out of time, so the window itself was reviewed",
        setup: "", payoff: "", uses: [], confidence: 0.3,
      });
    }

    // Pass one may name up to three moments in each of twelve windows, so "every
    // proposal" can mean forty strict reviews - each a paid call that can queue,
    // and the ranker only ever returns six. Reviewing them all took most of an
    // hour on a long stream to choose between clips that were never going to
    // place. Keep the strongest dozen, which is several times what the ranker
    // can use, and say so when the rest were dropped rather than silently
    // shrinking the field.
    const REVIEW_CAP = 12;
    if (moments.length > REVIEW_CAP) {
      const kept = moments
        .slice()
        .sort((a, b) => Number(b.confidence ?? 0) - Number(a.confidence ?? 0))
        .slice(0, REVIEW_CAP);
      report.notes.push(
        `the screening pass named ${moments.length} moments; the ${REVIEW_CAP} most confident were reviewed`
      );
      moments.length = 0;
      moments.push(...kept);
    }

    // 4. Pass two: review every proposal on its own evidence.
    const reviewed = [];
    let ri = 0;
    // Two visual jobs at a time, not three workers on three frames at once: each
    // upload spends a relay's per-minute budget, so a wider fan-out only converts
    // a working review into a 429 and then a transcript-only fallback.
    const visualSlot = visualQueue(2);
    const reviewWorker = async () => {
      while (ri < moments.length) {
        const moment = moments[ri++];
        const index = ri;
        shortsProgress(`VIDEO ${tag}${label} · REVIEWING ${index}/${moments.length}\n${clock(moment.start)} -> ${clock(moment.end)}`);
        const candidate = candidates.find((c) => moment.end > c.start && moment.start < c.end) || {
          kind: "dialogue", strength: 0.3, events: [],
        };
        try {
          // Frames are taken inside the slot too: decoding four 720px stills at
          // once is the same oversubscription on the machine as on the relay.
          const data = await visualSlot(() => withVisualRetry(async () => {
            const times = reviewTimes(Number(moment.start), Number(moment.end));
            const shot2 = await framesAtTimes(video.path, times, 720).catch(() => ({ frames: [], failed: times.length }));
            report.vision.frames += shot2.frames.length;
            if (!shot2.frames.length) report.vision.failed += 1;
            return apiJson("/api/dev/clip/review", {
              duration: info.duration,
              platform,
              moment,
              transcript: { words: read.words, segments: read.segments, granularity: read.granularity },
              events: read.events,
              ocr: ocr?.samples || [],
              frames: shot2.frames,
              minClip: CLIP.min,
              maxClip: CLIP.max,
            }, 120_000, `the review at ${clock(moment.start)}`);
          }));
          const review = data?.review;
          if (!review) continue;
          // Provenance is a fact about the review, not a guess: it says whether
          // the second pass saw a picture or only the transcript. Kept on the
          // candidate so the results panel can never imply full validation for a
          // text-only read.
          const seen = data?.provenance || { transcript: true, visual: false, note: data?.vision || "no picture supplied" };
          if (data?.vision) {
            report.degraded.push(`review at ${clock(moment.start)} was partly blind: ${data.vision}`);
          }
          if (!seen.visual) report.vision.partial = Math.max(Number(report.vision.partial) || 0, 1);
          report.passes.reviewed += 1;
          if (review.decision === "reject") {
            report.passes.rejected += 1;
            reviewed.push({
              id: `${platform}:${moment.start}-${moment.end}`,
              rejected: true,
              moment, candidate, review, provenance: seen,
              start: Number(moment.start), end: Number(moment.end),
              reasons: [review.reject_reason || "rejected on review"],
            });
            // Not `return`: that ended this worker's whole loop, so one rejection
            // silently stopped every later moment in the list from being reviewed.
            continue;
          }
          report.passes.accepted += 1;
          reviewed.push({
            id: `${platform}:${review.start}-${review.end}`,
            moment, candidate, review,
            start: Number(review.start), end: Number(review.end),
            bareReaction: Boolean(candidate.bareReaction),
            hasDialogue: speechInside(read, Number(review.start), Number(review.end)),
            passTwo: "accepted",
            provenance: seen,
          });
        } catch (err) {
          report.passes.reviewed += 1;
          report.degraded.push(`review failed at ${clock(moment.start)}: ${err?.message || err}`);
          // A failed review is not an acceptance: the proposal is dropped rather
          // than posted unvalidated.
        }
      }
    };
    // Three workers on a two-slot queue means the third parks outside the slot
    // waiting for a turn it only gets after a full review. Two workers, two
    // slots: every review starts as soon as one finishes, and none is left
    // holding a place in line while the progress line says "REVIEWING".
    await Promise.all([reviewWorker(), reviewWorker()]);

    if (!reviewed.some((r) => !r.rejected)) {
      // Last resort, and it is a fact not a guess: the review relay never
      // answered (capped or timed out), which is different from "nothing here
      // is worth posting". Keep the strongest planned/topic windows as-is,
      // transcript-read only, named by the word-based tagger at export time,
      // rather than returning zero clips from a mostly-read video.
      const salvage = [];
      for (const c of candidates) {
        if (salvage.length >= 4) break;
        const dur = c.end - c.start;
        if (dur < 6) continue;
        const s0 = c.start;
        const e0 = dur > 58 ? c.start + 58 : c.end;
        salvage.push({
          id: `${platform}:${s0}-${e0}`,
          moment: { start: s0, end: e0, kind: c.kind || "other" },
          candidate: c,
          review: { start: s0, end: e0, decision: "accept", title: "", hashtags: [], confidence: 0.3 },
          start: s0, end: e0,
          bareReaction: Boolean(c.bareReaction),
          hasDialogue: speechInside(read, s0, e0),
          passTwo: "salvaged",
          provenance: { transcript: true, visual: false, note: "kept without review - the review relay did not answer" },
        });
      }
      if (salvage.length) {
        reviewed.push(...salvage);
        report.passes.accepted += salvage.length;
        report.degraded.push(`the strict review never answered, so ${salvage.length} planned window(s) were kept as-is from the transcript read instead of posting nothing`);
      } else {
        report.empty = "review";
        if (!ctx.multi) throw new Error("Nothing survived the second read - every proposed clip was rejected on review.");
        return { nothing: true };
      }
    }

    // 5. Global ranking with one rubric.
    //
    // If the ranker itself breaks, the clips that already passed the strict review
    // are still worth cutting: the review is what decides whether a clip holds up,
    // and the ranker only orders them. Throwing approved work away because an
    // ordering step timed out is the same class of bug as calling a failed export
    // "nothing postable".
    let ranked = null;
    try {
      ranked = await apiJson("/api/dev/clip/rank", {
        clips: reviewed.map((r) => ({
          id: r.id,
          start: r.start,
          end: r.end,
          review: r.review,
          candidate: {
            kind: r.candidate.kind,
            strength: r.candidate.strength,
            events: (r.candidate.events || []).map((e) => ({ type: e.type, start: e.start, end: e.end, confidence: e.confidence })),
          },
          bareReaction: r.bareReaction,
          hasDialogue: r.hasDialogue,
          passTwo: r.rejected ? "rejected" : "accepted",
        })),
        minClip: CLIP.min,
        maxClip: CLIP.max,
        idealMin: CLIP.idealMin,
        idealMax: CLIP.idealMax,
        duration: info.duration,
        max: 6,
      }, 60_000, "the ranking step");
    } catch (err) {
      report.degraded.push(`the ranking step failed (${err?.message || err}) - the clips that passed review were kept and ordered by review score instead`);
    }
    report.rank = ranked;

    const byId = new Map(reviewed.map((r) => [r.id, r]));
    let picks = (ranked?.picks || []).map((p) => ({ ...byId.get(p.id), ...p })).filter((p) => p.moment);
    // With no ranking, fall back to the clips the strict review approved, best
    // review score first. Bounded to the same six the ranker would have returned.
    if (!ranked) {
      picks = reviewed
        .filter((r) => !r.rejected)
        .sort((a, b) => Number(b.review?.score ?? b.review?.confidence ?? 0) - Number(a.review?.score ?? a.review?.confidence ?? 0))
        .slice(0, 6)
        .map((r) => ({ ...r, score: Number(r.review?.score ?? Math.round((Number(r.review?.confidence) || 0) * 100)) }));
    }
    // The ranker compares content, not provenance. Carrying the review's
    // provenance back onto each pick keeps the "was this actually watched?"
    // answer attached to the clip that gets cut.
    for (const p of picks) {
      const src = byId.get(p.id);
      if (src) p.provenance = p.provenance || src.provenance;
    }
    if (!picks.length) {
      report.empty = "rank";
      if (!ctx.multi) throw new Error("Nothing cleared the bar for posting.");
      return { nothing: true };
    }

    // 6. Cut.
    const cutCache = new Map();
    const pfx = ctx.multi ? (platform === "tiktok" ? "-tt" : "-yt") : "";

    // Rank compares the model's own windows, but the boundaries that actually get
    // cut are different: snapping can move a start or end by a second or more, and
    // two proposals that looked separate can collapse onto the same footage.
    //
    // Two distinct ways one joke got split across two files on the fixture: the
    // windows overlapped after snapping, and - more subtly - they met exactly, so a
    // setup clip ending at 22.54 and a punchline clip starting at 22.54 looked like
    // neighbours rather than a divided bit. So refine first, then merge a clip whose
    // start is the other's end, and drop anything that genuinely overlaps.
    const merged = [];
    // Two picks closer together than one short cannot both be shorts. Growing
    // either one to the length collides with the other, and the plan then drops
    // one of two real moments to keep the length rule. They are one moment
    // divided by the model's own boundaries, so they are joined before refining.
    const joinedPicks = [];
    for (const pick of picks) {
      const prev = joinedPicks[joinedPicks.length - 1];
      const gap = prev ? Number(pick.start) - Number(prev.end) : Infinity;
      if (prev && gap < CLIP.min && Number(pick.end) - Number(prev.start) <= CLIP.max) {
        report.degraded.push(
          `${clock(prev.start)}-${clock(prev.end)} and ${clock(pick.start)}-${clock(pick.end)} were less than ${CLIP.min}s apart, so they were cut as one short`
        );
        prev.end = Math.max(Number(prev.end), Number(pick.end));
        prev.start = Math.min(Number(prev.start), Number(pick.start));
        continue;
      }
      joinedPicks.push({ ...pick, start: Number(pick.start), end: Number(pick.end) });
    }
    // Growth needs to know what footage its neighbours already own. Picks arrive
    // in score order, so the neighbour map is built from a time-sorted copy.
    const orderedById = new Map();
    const byTime = joinedPicks.slice().sort((x, y) => Number(x.start) - Number(y.start));
    byTime.forEach((p, i) => {
      const prev = byTime[i - 1];
      const next = byTime[i + 1];
      orderedById.set(p.id, {
        from: prev ? Math.max(Number(prev.end), Number(p.start) - 1) : 0,
        to: next ? Math.min(Number(next.start), Number(p.end) + 1) : 0,
      });
    });
    for (const pick of joinedPicks) {
      const room = orderedById.get(pick.id) || { from: 0, to: 0 };
      const bounds = CM().refine({
        start: pick.start,
        end: pick.end,
        words: read.words,
        pauses: read.pauses,
        duration: info.duration,
        minClip: CLIP.min,
        idealMin: CLIP.idealMin,
        idealMax: CLIP.idealMax,
        maxClip: CLIP.max,
        growFrom: room.from,
        growTo: room.to,
      });
      // Abutting windows. A gap under 1.2s is shorter than a breath - the same
      // threshold `refine` uses to decide speech has stopped - so two clips either
      // side of it are the continuations of one run of speech, not two different
      // moments. Snapping widened the gap here to 0.6s, which at 0.25s looked like
      // two separate clips and shipped a setup without its punchline.
      const neighbour = merged.find((p) => Math.abs(p.end - bounds.start) < 1.2 || Math.abs(bounds.end - p.start) < 1.2);
      if (neighbour) {
        const joined = CM().refine({
          start: Math.min(neighbour.start, bounds.start),
          end: Math.max(neighbour.end, bounds.end),
          words: read.words,
          pauses: read.pauses,
          duration: info.duration,
          minClip: CLIP.min,
          idealMin: CLIP.idealMin,
          idealMax: CLIP.idealMax,
          maxClip: CLIP.max,
        });
        if (joined.end - joined.start <= CLIP.max) {
          report.degraded.push(`${clock(bounds.start)}-${clock(bounds.end)} was the other half of ${clock(neighbour.start)}-${clock(neighbour.end)}, so they were joined`);
          neighbour.start = joined.start;
          neighbour.end = joined.end;
          continue;
        }
      }
      const clash = merged.find((p) => Math.min(p.end, bounds.end) - Math.max(p.start, bounds.start) > 0.35);
      if (clash) {
        report.degraded.push(`${clock(bounds.start)}-${clock(bounds.end)} overlapped ${clock(clash.start)}-${clock(clash.end)} once snapped, so it was not cut`);
        continue;
      }
      merged.push({ ...pick, start: bounds.start, end: bounds.end });
    }
    const planned = merged;

    for (let i = 0; i < planned.length; i += 1) {
      const pick = planned[i];
      const start = pick.start;
      const end = pick.end;
      const length = end - start;
      shortsProgress(`VIDEO ${tag}${label} · CUTTING ${i + 1}/${planned.length}\n${clock(start)} -> ${clock(end)} · ${length.toFixed(1)}s · ${pick.score}/100`);
      // One row per planned clip, added before the encode so a failed export is
      // still a known candidate rather than a lost one. `status` is the only
      // thing that differs between a clip and a clip that failed to render.
      state.seq += 1;
      const review = pick.review || {};
      // Title/hashtag brain, fallback only: when the review carries no name or
      // tags, hers are generated from what is actually said inside the clip.
      if (!String(review.title || "").trim() || !(review.hashtags || []).length) {
        try {
          const tags = CM().clipTags(read, start, end);
          if (!String(review.title || "").trim() && tags.title) review.title = tags.title;
          if (!(review.hashtags || []).length && tags.hashtags.length) review.hashtags = tags.hashtags;
        } catch { /* keep whatever the review gave */ }
      }
      const item = {
        // `pick` is the post-ready shape the results panel renders; `plan` keeps
        // the planner's own fields (moment, components, passTwo) for the package
        // file and the score breakdown.
        pick: { ...review, start, end, score: pick.score },
        plan: pick,
        start, end,
        fileBase: `${slug(review.title || pick.moment?.kind || "short")}-${stamp}-${state.seq}`,
        base: "",
        video: video.path,
        videoName: entry.name,
        info,
        read,
        platform,
        pfx,
        report,
        // Derived once so the results panel does not have to know where they
        // came from, and so a retried export keeps the same provenance.
        evidence: CM().eventsWithin(read.events || [], start, end),
        components: pick.components || {},
        // What the pipeline actually saw for this clip. `visual:false` means a
        // transcript-only judgement, which the panel must say out loud rather
        // than presenting as a full visual validation.
        provenance: pick.provenance || pick.moment?.provenance || { transcript: true, visual: false, note: "judged from the transcript only" },
        captionSource: "",
        status: "pending",
        error: "",
        attempts: 0,
        suggested: { start: pick.start, end: pick.end, score: pick.score },
      };
      state.made.push(item);
      const key = `${start.toFixed(2)}|${end.toFixed(2)}`;
      try {
        const cacheHit = cutCache.get(key);
        if (cacheHit) {
          // The same footage already encoded for the other platform: reuse the
          // file, only the info file differs.
          Object.assign(item, cacheHit);
        } else {
          const done = await exportClip(item);
          cutCache.set(key, { cut: done.cut, fileBase: done.fileBase, cues: done.cues, captionSource: done.captionSource });
        }
        item.base = `${item.fileBase}${pfx}`;
        item.meta = metaFor(item);
        await D.writeShorts(`shorts/${item.base}.txt`, item.meta);
        item.status = "exported";
        recordProduced(producedKey(item.video, item.info?.duration), start, end);
        item.error = "";
      } catch (err) {
        // A clip is not thrown away because its MP4 failed. The analysis is done
        // and paid for; the file is the only missing part, so the candidate stays
        // listed with its failure and can be rendered again on its own.
        item.status = "export-failed";
        item.error = nameAbortError(String(err?.message || err));
        item.attempts += 1;
        state.failures.push(`${entry.name}${ctx.multi ? ` ${feed}` : ""} ${clock(start)}-${clock(end)}: export failed - ${item.error}`);
      }
    }
    const exported = state.made.slice(before).filter((m) => m.status === "exported").length;
    const failedExports = state.made.slice(before).filter((m) => m.status === "export-failed").length;
    // Kept on the report so the run summary can tell "analysis found nothing"
    // apart from "analysis found clips and the encoder failed" - two different
    // problems with two different fixes.
    report.export = { ...(report.export || {}), exported: (report.export?.exported || 0) + exported, failed: (report.export?.failed || 0) + failedExports };
    entry.state = exported ? "done" : failedExports ? "export failed" : "nothing postable";
    return { made: exported, failedExports };
  }

  /**
   * The folder a run exports into, verified before any work starts.
   *
   * Writable-checking up front matters: a run that discovers at cut time that
   * its folder is read-only has already spent the transcript and the model calls.
   * The check is done by writing a small probe file, because a directory can exist
   * and still refuse writes.
   */
  async function ensureShortsOutput() {
    let dir = "";
    try {
      const r = await D.shortsRoot();
      dir = String(r?.dir || "");
    } catch (err) {
      throw new Error(`I could not work out where to save the shorts - ${err?.message || err}`);
    }
    if (!dir) throw new Error("I could not work out where to save the shorts.");
    // The main process creates the folder and writes a probe file into it, which
    // is the only reliable test: a directory can exist and still refuse writes.
    // Doing it here means a bad folder fails now, not after the transcript is paid
    // for. `ok:false` comes back with the reason the write failed.
    let check = null;
    try {
      check = await D.shortsRoot();
    } catch (err) {
      check = { ok: false, error: String(err?.message || err) };
    }
    if (check && check.ok === false) {
      throw new Error(`I cannot write to the Shorts folder (${dir}) - ${check.error || "it refused a test file"}`);
    }
    // Remember it for the UI so the panel shows the real destination instead of
    // a workspace path.
    dev.outDir = dir;
    return dir;
  }

  async function runShorts(resume = false) {
    if (dev.shortsBusy) return;
    const queue = dev.videos.filter((v) => v.info?.hasAudio && v.state !== "working"
      && (!resume || v.resumable));
    if (!queue.length) return;
    // Shorts do not need a coding workspace. They export to the Shorts folder,
    // which is created on demand - needing a folder open was the reason a run
    // died with "Open a workspace folder first" before it cut anything.
    if (!CM()) {
      shutdown("FAILED\nclip-math.js did not load - reload the app and try again.");
      return;
    }
    try {
      const out = await ensureShortsOutput();
      dev.outDir = out;
    } catch (err) {
      shutdown(`FAILED\n${err.message || err}`);
      return;
    }
    dev.shortsBusy = true;
    dev.els.shortsRun.disabled = true;
    dev.els.shortsResult.classList.add("hidden");
    const state = { made: [], failures: [], seq: 0 };
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    try {
      for (let vi = 0; vi < queue.length; vi += 1) {
        const entry = queue[vi];
        // The row can be removed while the batch runs. The run took its own copy
        // of the queue, so it finishes this video rather than half-processing it,
        // but it must not paint a row that is no longer in the list.
        if (entry.removed) continue;
        const video = { path: entry.path, name: entry.name };
        const info = entry.info;
        const tag = `${vi + 1}/${queue.length} · ${entry.name}`;
        entry.state = "working";
        renderVideoList();
        const report = blankReport();
        entry.clipReport = report;
        try {
          shortsProgress(`VIDEO ${tag}\nreading the audio · ${clock(info.duration)}`);
          // One read per file, reused on a re-run at the same length. A partial
          // read is never reused: it would be reported as a finished transcript
          // when regions are still missing, so the reader is called again and it
          // resumes from the saved regions instead.
          let read = entry.read;
          let fresh = false;
          if (dev.freshTranscript) {
            // Asked for a fresh transcript: ignore both the saved doc and the
            // in-session read, read the whole file again, and clear the request so
            // a following run reuses what this one produced.
            entry.read = null;
            read = null;
            fresh = true;
            dev.freshTranscript = false;
          }
          if (!read || read.duration !== info.duration || read.incomplete) {
            read = await readVideo(video.path, info, report, fresh);
            entry.read = { ...read, duration: info.duration };
          } else {
            // The cached read is still valid; copy its shape into the report so
            // Developer Mode shows what actually ran. The region count is real,
            // not zero: every one of them was read, just not on this run.
            const served = read.perChunk || [];
            // A read that finished names its own region count. Fall back to the
            // served chunks only for a read saved before that was recorded.
            const total = Number(read.regions) || served.length;
            report.audio = { ok: (read.events || []).length > 0 || !report.degraded.length, reason: "", events: (read.events || []).length };
            report.scenes = { ok: true, reason: "", cuts: (read.scenes || []).length };
            report.stt = {
              ok: true, granularity: read.granularity,
              chunks: total, words: (read.words || []).length,
              providers: [...new Set(served.map((c) => c.provider).filter(Boolean))],
            };
            report.transcript = {
              complete: true,
              regions: total,
              lost: [],
              deferred: [],
              chunks: served,
              providers: report.stt.providers,
              cached: total,
            };
            report.notes.push(
              total
                ? `the whole transcript was already read in this session - all ${total} speech regions were reused, so no audio was sent again`
                : "the whole transcript was already read in this session, so no audio was sent again"
            );
          }
          report.stt.granularity = read.granularity;
          report.duration = info.duration;
          // A read that stopped short of the full transcript can be finished
          // later from the saved regions. Recorded here so the studio can offer
          // CONTINUE, and cleared the moment a read is complete.
          entry.resumable = Boolean(read.incomplete);

          const targets = dev.platform === "both" ? ["youtube", "tiktok"] : [dev.platform];
          const multi = targets.length > 1;
          const ctx = { entry, video, info, read, tag, report, stamp, state, multi, tick: null };
          const results = [];
          for (const platform of targets) {
            ctx.platform = platform;
            // Dedupe against earlier runs only on the first platform pass:
            // the same run still owes every platform its own encode.
            ctx.dedupe = results.length === 0;
            try {
              results.push(await runPlatform(ctx));
            } catch (err) {
              state.failures.push(`${entry.name}${multi ? ` ${PLATFORMS[platform].name}` : ""}: ${nameAbortError(err?.message || err)}`);
              results.push({ failed: String(err.message || err) });
            } finally {
              if (ctx.tick) { clearInterval(ctx.tick); ctx.tick = null; }
            }
          }
          const allNothing = results.every((r) => r.nothing || r.failed);
          const mine = state.made.filter((m) => m.report === report);
          const okCount = mine.filter((m) => m.status === "exported").length;
          const failedCount = mine.filter((m) => m.status === "export-failed").length;
          if (allNothing && !okCount && !failedCount) {
            const first = results.find((r) => r.failed);
            entry.state = first ? "failed" : "nothing postable";
            if (first && !multi) throw new Error(first.failed);
          }
          // Analysis and export are separate outcomes. An approved clip whose MP4
          // did not render is still a result - it is not "nothing postable", and
          // saying so would hide work the user can retry.
          if (okCount) entry.state = "done";
          else if (failedCount) entry.state = "export failed";
          renderShortsResults(state.made, false);
        } catch (err) {
          entry.state = "failed";
          // A read that failed partway is exactly the case CONTINUE exists for:
          // what it did read is already on disk, so the next press finishes it
          // instead of starting the video again.
          if (report.transcript && report.transcript.complete === false) entry.resumable = true;
          state.failures.push(`${entry.name}: ${nameAbortError(err?.message || err)}`);
        } finally {
          renderVideoList();
        }
      }
      if (!state.made.some((m) => m.status === "exported" || m.status === "export-failed")) {
        // Nothing was produced, so the reason is the whole result: name the
        // actual cause instead of a generic failure. "unknown error" used to
        // hide a transcript that was still queued behind the speech budget.
        const reports = dev.videos.filter((v) => v.clipReport).map((v) => v.clipReport);
        // A step that broke is not the same result as "the video had no clips".
        // The heading says which one, because the fix is different: one is a
        // re-run, the other means the footage genuinely had nothing.
        const broke = Boolean(state.failures.length);
        // A named stage is what the user can act on. A bare abort is what the
        // browser says when a request is cut - it names no step and no limit, and
        // it is exactly the line that was reported as "signal is aborted without
        // reason" twice while the transcript had in fact read cleanly. Whatever
        // path produced it, it must not reach the panel untranslated.
        const nameAbort = nameAbortError;
        const real = nameAbort(state.failures[0])
          || (reports.some((r) => r?.transcript && r.transcript.complete === false)
            ? "the transcript is still incomplete - the speech left unread is saved, so CONTINUE finishes it"
            : reports.length
              ? explainEmpty(reports)
              : "no video could be analysed");
        // Shown in the panel before it is thrown, so the header is followed by the
        // reason instead of leaving the user guessing.
        renderShortsResults([], false, reports, real, broke ? "analysis stopped early" : "nothing postable");
        throw new Error(`every video failed - ${real}`);
      }
      renderShortsResults(state.made, true);
      const where = dev.outDir || "";
      const good = state.made.filter((m) => m.status === "exported").length;
      const bad = state.made.filter((m) => m.status === "export-failed").length;
      shortsProgress(
        `DONE\n${good} short${good === 1 ? "" : "s"} exported from ${queue.length} video${queue.length === 1 ? "" : "s"}`
        + `${bad ? ` · ${bad} failed to render (RETRY EXPORT keeps the analysis)` : ""}`
        + `${state.failures.length ? ` · ${state.failures.length} skipped` : ""}\n${where}`
      );
      sysLine(
        bad
          ? `${good} short${good === 1 ? "" : "s"} ready, ${bad} file${bad === 1 ? "" : "s"} failed to render - RETRY EXPORT does not re-analyse`
          : `${good} short${good === 1 ? "" : "s"} ready in ${where || "the Shorts folder"}`
      );
    } catch (err) {
      shutdown(`FAILED\n${nameAbortError(err?.message || err)}`);
    } finally {
      // `dev.shortsBusy` is the lock every other control reads: the X button,
      // PICK VIDEOS, selecting a row, and the run button itself. If it is ever
      // left true the studio is bricked until a restart, so releasing it must
      // not depend on anything that can throw. It used to sit after a `ticker`
      // reference that was never declared in this function, which threw a
      // ReferenceError every time and skipped the release - exactly the
      // "cannot remove the video, cannot pick another one" report.
      dev.shortsBusy = false;
      try { await D.cleanup(); } catch { /* temp only */ }
      try { renderVideoList(); } catch { /* list rebuilt on the next paint */ }
      try { paintStudio(); } catch { /* repaint is cosmetic */ }
    }
  }

  /**
   * Why an empty run was empty, in plain words.
   *
   * "nothing postable" alone cannot be acted on: the fix is completely different
   * if the screening pass was cautious, if the strict review rejected every
   * proposal, or if the ranker refused everything below its bar. Each stage now
   * records itself in `report.empty`, so this names the one that actually
   * emptied the set instead of repeating that the video cleared no bar.
   */
  function explainEmpty(reports) {
    const stages = new Set((reports || []).map((r) => r?.empty).filter(Boolean));
    const passes = (reports || []).map((r) => r?.passes || {});
    const proposed = passes.reduce((n, p) => n + (p.proposed || 0), 0);
    const accepted = passes.reduce((n, p) => n + (p.accepted || 0), 0);
    const rejected = passes.reduce((n, p) => n + (p.rejected || 0), 0);
    // An encoder failure is not an empty analysis. If clips were found and
    // approved, say so and name the export as the problem - blaming the bar here
    // would send the user to re-run an analysis that worked.
    const exportFailed = (reports || []).reduce((n, r) => n + (r?.export?.failed || 0), 0);
    const exported = (reports || []).reduce((n, r) => n + (r?.export?.exported || 0), 0);
    if (exportFailed && !exported) {
      return `the analysis found and approved ${exportFailed} clip${exportFailed === 1 ? "" : "s"}, but the MP4 export failed - the clips are still listed and RETRY EXPORT re-renders them without reading the video again`;
    }

    if (stages.has("plan")) {
      return `the whole video was read, but no stretch of it could be proposed for review${proposed ? ` (${proposed} proposed)` : ""}`;
    }
    if (stages.has("review")) {
      const seen = accepted + rejected || proposed;
      return `the whole video was read and ${seen} clip${seen === 1 ? " was" : "s were"} reviewed, but every one was rejected - none of them held up on a second look`;
    }
    if (stages.has("rank")) {
      return `the whole video was read and ${accepted} clip${accepted === 1 ? "" : "s"} got through review, but none scored high enough to post`;
    }
    return "she read the whole video but nothing in it cleared the bar for posting";
  }

  // One block per short: the finished vertical file plays right there, the
  // caption/info script sits next to it, and the copy buttons grab the post.
  // With no clips it still renders the reason, because a run that produced
  // nothing needs an explanation more than a success does.
  function renderShortsResults(entries, scroll = true, failingReports = [], reason = "", heading = "nothing postable") {
    const box = dev.els.shortsResult;
    box.textContent = "";
    box.classList.remove("hidden");
    if (!entries.length) {
      const head = document.createElement("div");
      head.className = "yt-results-head";
      const h = document.createElement("h4");
      // A broken stage is not an empty video. Saying "nothing postable" over a
      // timeout told the user her footage had no clips when the truth was that a
      // step never answered - two problems with completely different next steps.
      h.textContent = heading || "nothing postable";
      head.appendChild(h);
      box.appendChild(head);
      // Say why in one plain line. "nothing postable" on its own leaves the user
      // with no idea whether the video was unreadable, empty, or simply not
      // funny - and those need completely different next steps.
      if (reason) {
        const why = document.createElement("p");
        why.className = "yt-meta";
        why.textContent = reason;
        box.appendChild(why);
      }
      appendReport(box, failingReports.length ? failingReports : dev.videos.map((v) => v.clipReport).filter(Boolean));
      if (scroll) box.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    // Clips that cleared analysis and only failed to render are counted
    // separately. They are real candidates - calling the run "nothing postable"
    // because ffmpeg failed would throw away paid work and mislead the user about
    // what the video contained.
    const exported = entries.filter((e) => e.status !== "export-failed");
    const failed = entries.filter((e) => e.status === "export-failed");
    const head = document.createElement("div");
    head.className = "yt-results-head";
    const h = document.createElement("h4");
    const sources = new Set(entries.map((e) => e.videoName || "this video"));
    const made = exported.length;
    h.textContent = `${made} short${made === 1 ? "" : "s"} ready${failed.length ? ` · ${failed.length} failed to export` : ""} from ${sources.size} video${sources.size === 1 ? "" : "s"}`;
    head.appendChild(h);
    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "dev-mini";
    reveal.textContent = "OPEN SHORTS FOLDER";
    reveal.addEventListener("click", () => D.reveal(exported[0]?.cut?.path || failed[0]?.fileBase || "."));
    head.appendChild(reveal);
    box.appendChild(head);
    if (failed.length) {
      // Say what happened in the user's terms. The analysis is not repeated on a
      // retry, which is the point: the expensive part is already done.
      const note = document.createElement("p");
      note.className = "yt-meta";
      note.textContent = `${failed.length} clip${failed.length === 1 ? " was" : "s were"} analysed and approved but the MP4 did not render. `
        + "Your review work is kept - RETRY EXPORT re-renders only the file, it does not analyse the video again.";
      box.appendChild(note);
    }
    // Visual validation is not required to keep a candidate: if every visual
    // provider failed, the clip stays in the list marked transcript-only so it can
    // be reviewed later. This banner is in the existing panel, not a new screen.
    const transcriptOnly = entries.filter((e) => !e.provenance?.visual);
    if (transcriptOnly.length) {
      const note = document.createElement("p");
      note.className = "yt-meta";
      note.textContent = `${transcriptOnly.length} of ${entries.length} clip${entries.length === 1 ? "" : "s"} were judged from the transcript only - no picture reached the model for ${transcriptOnly.length === 1 ? "it" : "them"}. `
        + "They are kept so you can still review them; they are not fully visually validated.";
      box.appendChild(note);
    }
    const copyText = (pick) => `${pick.title || ""}\n${(pick.hashtags || []).map((t) => `#${t}`).join(" ")}`;
    const copy = (text, note) => {
      navigator.clipboard?.writeText(text).then(() => sysLine(note)).catch(() => {});
    };
    for (const entry of entries) {
      const { pick, cut, base, meta } = entry;
      const isFailed = entry.status === "export-failed";
      const card = document.createElement("article");
      card.className = `yt-short${isFailed ? " export-failed" : ""}`;
      const frame = document.createElement("div");
      frame.className = "yt-short-frame";
      const player = document.createElement("video");
      player.className = "yt-short-video";
      player.controls = true;
      player.preload = "metadata";
      player.playsInline = true;
      // A failed clip has no file to play. Leave the element empty rather than
      // pointing it at a path that does not exist and showing a browser error.
      if (!isFailed && cut?.abs) player.src = mediaUrl(cut.abs);
      frame.appendChild(player);
      const num = document.createElement("span");
      num.className = "yt-short-num";
      num.textContent = String(entries.indexOf(entry) + 1).padStart(2, "0");
      frame.appendChild(num);
      card.appendChild(frame);
      const body = document.createElement("div");
      body.className = "yt-short-body";
      const title = document.createElement("h4");
      title.textContent = pick.title || "Untitled short";
      body.appendChild(title);
      const length = Math.max(0, (Number(pick.end) || 0) - (Number(pick.start) || 0));
      const when = document.createElement("div");
      when.className = "dev-when";
      when.textContent = `${clock(pick.start)} - ${clock(pick.end)} · ${length.toFixed(1)}s · ${PLATFORMS[entry.platform || dev.platform].name}${pick.score ? ` · score ${pick.score}/100` : ""}`;
      body.appendChild(when);
      if (isFailed) {
        // Three separate facts, so "failed" is not mistaken for "not funny":
        // the analysis passed, the file is missing, and this is what retrying does.
        const badge = document.createElement("div");
        badge.className = "yt-short-status";
        badge.textContent = "EXPORT FAILED · ANALYSIS DONE";
        body.appendChild(badge);
        const why = document.createElement("p");
        why.className = "yt-meta";
        why.textContent = entry.error || "The MP4 could not be written.";
        body.appendChild(why);
      } else if (entry.status === "exported") {
        const badge = document.createElement("div");
        badge.className = "yt-short-status ok";
        badge.textContent = "EXPORTED · FILE VERIFIED";
        body.appendChild(badge);
      }
      const from = document.createElement("div");
      from.className = "yt-short-from";
      from.textContent = `from ${entry.videoName || "selected video"}`;
      body.appendChild(from);
      const tags = document.createElement("div");
      tags.className = "dev-tags";
      tags.textContent = (pick.hashtags || []).map((t) => `#${t}`).join(" ");
      body.appendChild(tags);
      const actions = document.createElement("div");
      actions.className = "dev-actions";
      if (isFailed) {
        // Retry only the render. The candidate, its window, its review and its
        // captions are all still here, so nothing is analysed a second time.
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "dev-mini";
        retry.textContent = "RETRY EXPORT";
        retry.addEventListener("click", async () => {
          retry.disabled = true;
          retry.textContent = "RENDERING…";
          try {
            const done = await exportClip(entry);
            entry.base = `${done.fileBase}${entry.pfx || ""}`;
            entry.meta = metaFor(entry);
            await D.writeShorts(`shorts/${entry.base}.txt`, entry.meta);
            entry.status = "exported";
            entry.error = "";
            entry.attempts += 1;
            sysLine(`export fixed - ${entry.base}.mp4`);
            renderShortsResults(entries, false);
          } catch (err) {
            entry.error = String(err?.message || err);
            entry.attempts += 1;
            retry.disabled = false;
            retry.textContent = "RETRY EXPORT";
            const line = document.createElement("p");
            line.className = "yt-meta";
            line.textContent = `Still failed: ${entry.error}`;
            body.insertBefore(line, actions);
          }
        });
        actions.appendChild(retry);
      } else {
        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "dev-mini";
        openBtn.textContent = "OPEN FILE";
        openBtn.addEventListener("click", () => D.open(cut.path).catch((e) => sysLine(String(e.message || e))));
        actions.appendChild(openBtn);
      }
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "dev-mini";
      copyBtn.textContent = "COPY TITLE + TAGS";
      copyBtn.addEventListener("click", () => copy(copyText(pick), "title and hashtags copied"));
      actions.appendChild(copyBtn);
      const copyAll = document.createElement("button");
      copyAll.type = "button";
      copyAll.className = "dev-mini";
      copyAll.textContent = "COPY INFO FILE";
      copyAll.addEventListener("click", () => copy(meta || "", "info file copied"));
      actions.appendChild(copyAll);
      body.appendChild(actions);
      const info = document.createElement("details");
      info.className = "yt-short-info";
      const sum = document.createElement("summary");
      const shownBase = base || entry.fileBase || "package";
      sum.textContent = isFailed ? `${shownBase}.txt · package ready, video missing` : `${shownBase}.txt · written next to the video`;
      info.appendChild(sum);
      const pre = document.createElement("pre");
      pre.className = "yt-short-txt";
      pre.textContent = meta || "";
      info.appendChild(pre);
      body.appendChild(info);

      // Developer Mode transparency: what the engine actually detected and how
      // the clip was validated. This is the difference between "it scored 71"
      // and "here is why it scored 71, and here is what it could not check".
      const whyBox = document.createElement("details");
      whyBox.className = "yt-short-info";
      const whySum = document.createElement("summary");
      whySum.textContent = "WHY THIS CLIP";
      whyBox.appendChild(whySum);
      const grid = document.createElement("div");
      grid.className = "clip-evidence";
      const scoreWord = (n) => (n >= 70 ? "strong" : n >= 50 ? "fair" : "weak");
      const rows = [
        ["ENTERTAINMENT", `${pick.score ?? "?"}/100 · ${scoreWord(Number(pick.score))}`, "score"],
        ["WHY IT WAS PICKED", pick.why || entry.plan?.review?.why || entry.plan?.moment?.why || "not explained", ""],
        ["WINDOW", `${clock(entry.suggested?.start ?? pick.start)} → ${clock(entry.suggested?.end ?? pick.end)} suggested · ${clock(pick.start)} → ${clock(pick.end)} cut`, ""],
        ["AUDIO EVENTS", (entry.evidence || entry.plan?.evidence || []).length
          ? (entry.evidence || entry.plan.evidence).map((e) => `${e.type.replace(/_/g, " ")} ${e.start}-${e.end}s (${Math.round((e.confidence || 0) * 100)}%)`).join("\n")
          : "none detected inside this clip", ""],
        ["FULL VALIDATION", (entry.plan?.passTwo || entry.pick?.passTwo) === "accepted" ? "yes — second read accepted it" : "no — accepted on the first pass only", "warn"],
        // Provenance, said plainly. A clip judged from the transcript is a real
        // clip, but it was not watched - and the difference is the whole point of
        // this row.
        ["VISUAL CHECK", entry.provenance?.visual
          ? `yes — ${entry.provenance.note || "frames seen"}`
          : `no — ${entry.provenance?.note || "judged from the transcript only"}`, entry.provenance?.visual ? "" : "warn"],
        ["CAPTIONS", entry.captionSource === "word" ? "word-accurate timing" : entry.captionSource === "segment" ? "approximate — sentence timing only" : "none", entry.captionSource === "word" ? "" : "warn"],
      ];
      const comp = entry.components || {};
      const parts = ["humor", "unexpected", "reaction", "entertainment", "context", "replay", "hook"]
        .filter((k) => Number.isFinite(Number(comp[k])))
        .map((k) => `${k} ${comp[k]}`);
      if (parts.length) rows.splice(1, 0, ["RUBRIC", parts.join(" · "), ""]);
      for (const [label, value, tone] of rows) {
        const cell = document.createElement("div");
        cell.className = `clip-evidence-row${tone ? ` ${tone}` : ""}`;
        const key = document.createElement("span");
        key.className = "clip-evidence-key";
        key.textContent = label;
        const val = document.createElement("span");
        val.className = "clip-evidence-val";
        val.textContent = value;
        cell.append(key, val);
        grid.appendChild(cell);
      }
      whyBox.appendChild(grid);
      body.appendChild(whyBox);

      card.appendChild(body);
      box.appendChild(card);
    }

    // Per-video report: what ran, what degraded, and why anything was skipped.
    const reports = [];
    for (const entry of entries) if (entry.report && !reports.includes(entry.report)) reports.push(entry.report);
    appendReport(box, reports);
    if (scroll) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /**
   * "DEGRADED THIS RUN": everything the pipeline could not do, said plainly.
   *
   * Shared by the success and the nothing-postable paths, because a run with no
   * clips needs this explanation more than a run that worked.
   */
  function appendReport(box, reports) {
    for (const report of reports || []) {
      if (!report) continue;
      const lines = [];
      if (report.degraded?.length) lines.push(...report.degraded);
      if (report.audio && report.audio.ok === false && report.audio.reason) lines.push(`no acoustic analysis: ${report.audio.reason}`);
      // A silent file already explains itself above. "speech reader unavailable:
      // none" is not a cause, it is the absence of one - `granularity` reads
      // "none" precisely because there was no audio to transcribe - so saying it
      // adds a second, vaguer line about the same problem.
      const audioDead = report.audio && report.audio.ok === false;
      if (report.stt && report.stt.ok === false && !audioDead
        && !report.degraded?.some((d) => /speech|hear/i.test(d))) {
        const why = report.stt.reason
          || (report.stt.granularity && report.stt.granularity !== "none" ? report.stt.granularity : "");
        if (why) lines.push(`speech reader unavailable: ${why}`);
      }
      if (report.ocr?.ok === false && report.ocr?.reason && report.ocr.reason !== "no readable on-screen text") {
        lines.push(`on-screen text unavailable: ${report.ocr.reason}`);
      }
      // Say plainly how complete the read was. A run that lost speech regions is
      // not a full analysis, and the provider that dropped them is worth naming.
      if (report.transcript && report.transcript.complete === false) {
        const t = report.transcript;
        const served = (t.chunks || []).filter((c) => c.provider).map((c) => c.provider);
        const mixed = [...new Set(served)].length > 1;
        const lostCount = t.lost?.length || 0;
        const queued = t.deferred?.length || 0;
        // A region waiting on the budget was not refused, so say "still queued"
        // rather than "never read" - and say what to do about it.
        const parts = [];
        if (lostCount) parts.push(`${lostCount} of ${t.regions} speech regions were never read`);
        if (queued) parts.push(`${queued} of ${t.regions} ${queued === 1 ? "is" : "are"} still queued behind the hourly speech budget`);
        lines.unshift(
          `INCOMPLETE TRANSCRIPT: ${parts.join(" and ")}`
          + (mixed ? ` (providers that did answer: ${[...new Set(served)].join(", ")})` : "")
        );
        // Say what a re-run will actually do. The saved regions are the difference
        // between "start over" and "pick up where this stopped", and the user
        // needs to know the second run is not wasted work.
        const kept = t.cached || 0;
        const canResume = kept > 0 || t.regions > (lostCount + queued);
        if (queued) {
          lines.unshift(
            "TO FINISH THIS TRANSCRIPT: Capri waits for the speech window and resumes on its own — or press CONTINUE to pick it up right now. The pause is the account's hourly audio limit, not a problem with the video."
            + (canResume ? " The regions already read are saved, so it continues from there instead of starting over." : "")
          );
        } else if (canResume) {
          lines.unshift(
            "TO FINISH THIS TRANSCRIPT: press CONTINUE. The regions already read are saved, so it continues from there instead of starting over."
          );
        }
      }
      const unique = [...new Set(lines)];
      if (!unique.length) continue;
      const warn = document.createElement("div");
      warn.className = "clip-report";
      const head = document.createElement("strong");
      head.textContent = "DEGRADED THIS RUN";
      warn.appendChild(head);
      const list = document.createElement("ul");
      for (const line of unique) {
        const li = document.createElement("li");
        li.textContent = line;
        list.appendChild(li);
      }
      warn.appendChild(list);
      box.appendChild(warn);
    }

    // What a re-run reused is information, not a warning. Saying it here keeps
    // the degraded box meaningful: it only ever names things that went wrong.
    const notes = [...new Set((reports || []).flatMap((r) => r?.notes || []))];
    if (notes.length) {
      const note = document.createElement("div");
      note.className = "clip-report";
      const head = document.createElement("strong");
      // The heading has to describe the notes under it. Resume notes are about
      // work carried over from a previous run; a budget pause that recovered is
      // about this run recovering on its own, and calling that "from an earlier
      // run" would be plainly wrong.
      const resumed = notes.some((n) => /earlier run/i.test(n));
      const unfinished = (reports || []).some((r) => r?.transcript && r.transcript.complete === false);
      // "RESUMED" reads like work still outstanding. When every report finished
      // its transcript, the honest heading is that it was finished, not resumed.
      head.textContent = resumed
        ? (unfinished ? "RESUMED FROM AN EARLIER RUN" : "FINISHED FROM AN EARLIER RUN")
        : "NOTES";
      note.appendChild(head);
      const list = document.createElement("ul");
      for (const line of notes) {
        const li = document.createElement("li");
        li.textContent = line;
        list.appendChild(li);
      }
      note.appendChild(list);
      box.appendChild(note);
    }
  }

  /* ------------------------------------------------------------ open/close */

  function open() {
    if (!dev.els) initRefs();
    if (dev.open) return;
    dev.open = true;
    dev.els.screen.classList.remove("hidden");
    if (!dev.logInit) {
      dev.logInit = true;
      sysLine("developer mode armed · this never shows up in settings");
      sysLine("open a folder, then point her at videos in CONTENT - she watches each one and cuts the moments worth posting");
    }
    initRoot().then(() => { try { renderVideoList(); paintStudio(); } catch {} ; try { const off = resumeOffer(dev.videos, { hasRoot: Boolean(dev.root), busy: dev.shortsBusy }); if (off.show) { setTimeout(() => { try { dev.els.shortsContinue?.click(); } catch {} }, 600); } } catch {} }).catch(() => {});
    setTimeout(() => dev.els.input?.focus(), 80);
    try { window.capriNative?.log?.("dev: opened"); } catch { /* browser */ }
  }

  function close() {
    if (!dev.els?.screen) return;
    // Save studio state before hiding, so reopening picks up exactly where left off
    try { saveDevState(); } catch {}
    try { window.CapriAutosave?.flush(); } catch {}
    dev.open = false;
    dev.els.screen.classList.add("hidden");
    closeNameForm();
    if (dev.promptResolve) dev.promptResolve("deny");
    try { window.capriNative?.log?.("dev: closed"); } catch { /* browser */ }
  }

  /**
   * Leave Developer Mode and wipe what it remembered.
   *
   * Closing used to only hide the screen, so the next visit still had the old
   * videos, the old clips, the old chat and the old progress line sitting there -
   * and a run that had been interrupted could still be holding the studio lock.
   * "Back to normal Capri" has to mean a clean desk: every piece of studio state
   * is reset and the normal app is told to come back.
   *
   * The workspace folder on disk is not touched. Developer Mode writes into a
   * folder the user chose; leaving must not delete their files.
   */
  function resetStudio() {
    // A run in flight keeps its own reference to the queue, so it finishes and
    // releases the lock on its own. Clearing the lock here is still right: after
    // leaving, the studio must never come back locked.
    dev.videos = [];
    dev.video = null;
    dev.info = null;
    dev.shortsBusy = false;
    dev.clipReport = null;
    dev.messages = [];
    dev.attachments = [];
    dev.alwaysAllow = new Set();
    dev.busy = false;
    dev.file = "";
    dev.dirty = false;
    dev.storyScript = null;
    dev.storyBusy = false;
    dev.toonPhotos = [];
    dev.toonBusy = false;
    dev.toonStory = null;
    dev.platform = "youtube";
    dev.contentMode = "shorts";
    dev.storyType = "whatif";
    dev.storyAspect = "vertical";
    dev.storySeconds = 20;
    dev.toonStyle = "cocomelon";
    dev.toonAspect = "vertical";
    dev.toonSeconds = 15;
    dev.toonMusic = true;
    dev.mainView = "chat";

    // Anything on screen belonging to the studio goes with the state.
    try {
      if (dev.els) {
        for (const id of ["shortsProgress", "shortsResult", "shortsFiles", "toonFiles",
          "storyProgress", "storyResult", "toonProgress", "toonResult"]) {
          const el = dev.els[id];
          if (!el) continue;
          el.classList.add("hidden");
          el.textContent = "";
        }
        if (dev.els.shortsContinue) {
          dev.els.shortsContinue.classList.add("hidden");
          dev.els.shortsContinue.textContent = "";
        }
        if (dev.els.ytPreview) {
          dev.els.ytPreview.removeAttribute("src");
          dev.els.ytPreview.load?.();
        }
        if (dev.els.ytContext) dev.els.ytContext.classList.add("hidden");
        if (dev.els.log) dev.els.log.textContent = "";
        if (dev.els.editor) dev.els.editor.value = "";
        if (dev.els.terminal) dev.els.terminal.textContent = "";
        if (dev.els.toonPrompt) dev.els.toonPrompt.value = "";
        if (dev.els.toonMusic) {
          dev.els.toonMusic.setAttribute("aria-pressed", "true");
          dev.els.toonMusic.textContent = "MUSIC: ON";
        }
      }
      // The file tree is the user's folder, not studio state: re-read it on the
      // next visit instead of showing a tree for a folder that may have changed.
      dev.tree.clear();
      dev.expanded.clear();
      renderVideoList();
      paintStudio();
    } catch { /* a fresh visit repaints everything anyway */ }
  }

  /**
   * The button's action: leave, wipe the studio, hand the screen back.
   *
   * `close()` on its own only hides the screen, which is right for the small
   * header X (come back to what you were doing). The big CLOSE DEV MODE button is
   * "I am done here", so it resets as well - and it tells the normal app to
   * reappear, because on its own the dev screen is a full-screen overlay and
   * hiding it would leave the chat behind it looking untouched but stale.
   */
  function exitToApp() {
    resetStudio();
    close();
    // `capriAppResume` is the normal app's own hook. Optional-chained because the
    // dev screen must still close cleanly outside the packaged app.
    try { window.capriAppResume?.(); } catch { /* normal app repaints on its own */ }
    try { window.capriNative?.log?.("dev: exited to app"); } catch { /* browser */ }
  }

  // The studio's own state is private by design. This exposes only what an
  // automated check (or a user with the console open) needs to see the resume
  const DEV_STATE_KEY = "capri.dev.studio.v1";
  function saveDevState() {
    try {
      const snap = {
        root: dev.root,
        videos: dev.videos.map((v) => ({ path: v.path, name: v.name, state: v.state, info: v.info, resumable: v.resumable })),
        selected: dev.video ? dev.video.path : "",
        platform: dev.platform,
        contentMode: dev.contentMode,
      };
      localStorage.setItem(DEV_STATE_KEY, JSON.stringify(snap));
    } catch (e) { /* quota or private mode */ }
  }
  function restoreDevState() {
    try {
      const raw = localStorage.getItem(DEV_STATE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d) return false;
      if (d.root) dev.root = d.root;
      if (Array.isArray(d.videos)) dev.videos = d.videos.map((v) => ({ path: v.path, name: v.name, info: v.info || { duration: 0, hasAudio: true }, state: (v.state === "working" ? "ready" : (v.state || "ready")), resumable: (v.state === "working" ? true : v.resumable) }));
      if (d.selected) {
        const m = dev.videos.find((v) => v.path === d.selected);
        if (m) { dev.video = m; dev.info = m.info; }
      }
      if (d.platform) dev.platform = d.platform;
      if (d.contentMode) dev.contentMode = d.contentMode;
      dev.shortsBusy = false;
      return true;
    } catch (e) { return false; }
  }
  // Restore on load
  restoreDevState();
  try { window.addEventListener("beforeunload", saveDevState); window.addEventListener("pagehide", saveDevState); } catch {}

  // Save every 5 seconds while visible
  setInterval(() => { try { saveDevState(); } catch {} }, 5000);

  // decision without reaching into the internals: whether the button is on
  // screen, and which videos it would act on.
  if (window.CapriAutosave) {
    window.CapriAutosave.register("dev", {
      capture: function () {
        try {
          return {
            root: dev.root,
            videos: dev.videos.map((v) => ({ path: v.path, name: v.name, state: v.state, info: v.info, resumable: v.resumable })),
            selected: dev.video ? dev.video.path : "",
            platform: dev.platform,
            contentMode: dev.contentMode,
            shortsBusy: dev.shortsBusy,
          };
        } catch (e) { return null; }
      },
      restore: function (d) {
        try {
          if (!d) return false;
          if (d.root) dev.root = d.root;
          if (Array.isArray(d.videos)) dev.videos = d.videos.map((v) => ({ path: v.path, name: v.name, info: v.info || { duration: 0, hasAudio: true }, state: (v.state === "working" ? "ready" : (v.state || "ready")), resumable: (v.state === "working" ? true : v.resumable) }));
          if (d.selected) {
            const m = dev.videos.find((v) => v.path === d.selected);
            if (m) { dev.video = m; dev.info = m.info; }
          }
          if (d.platform) dev.platform = d.platform;
          if (d.contentMode) dev.contentMode = d.contentMode;
          dev.shortsBusy = false;
          return true;
        } catch (e) { return false; }
      },
    });
  }

  window.CapriDev = {
    open,
    close,
    exit: exitToApp,
    reset: resetStudio,
    snapshot: () => ({
      open: dev.open,
      busy: Boolean(dev.shortsBusy),
      videos: dev.videos.map((v) => ({ name: v.name, state: v.state, resumable: Boolean(v.resumable) })),
      selected: dev.video?.path || "",
      messages: dev.messages.length,
      platform: dev.platform,
      contentMode: dev.contentMode,
    }),
    isOpen: () => dev.open,
    continueState: () => ({
      visible: Boolean(dev.els?.shortsContinue && !dev.els.shortsContinue.classList.contains("hidden")),
      label: dev.els?.shortsContinue?.textContent || "",
      busy: Boolean(dev.shortsBusy),
      resumable: dev.videos.filter((v) => v.resumable).map((v) => v.path),
      offer: resumeOffer(dev.videos, { hasRoot: Boolean(dev.root), busy: dev.shortsBusy }),
    }),
    // Repaint after a test or a user pokes the state; harmless in normal use.
    repaint: () => paintStudio(),
    /** Open Developer Mode straight on the clipping studio (shorts). */
    openShorts: () => { showTab("content"); setContentMode("shorts"); },
    // The resume rule itself, so an automated check can exercise every branch
    // without a real 3-hour video and without poking the DOM.
    offer: resumeOffer,
    // The report renderer, for the same reason: what a run says about itself is
    // the part most likely to drift, and pinning it needs the real function
    // rather than a copy of it.
    renderReport: appendReport,
    /**
     * Seams for the real-app check only (`scripts/release/studio-unlock-app-check.cjs`).
     *
     * Everything here calls the shipped functions - it replaces inputs, never
     * behaviour. Two inputs are impossible to reach from outside the renderer:
     * the native file dialog (a check cannot click it) and a queue that is
     * already probed (a probe needs a real file on disk). Nothing in the app
     * reads this object, so it stays inert in normal use.
     */
    forTest: {
      /** Stand in for the native dialog; the rest of pickVideos runs for real. */
      pickWith: (fn) => { dev.pickOverride = fn; },
      /** Put videos in the studio as if they had just been probed. Memory only. */
      seed: (videos, root) => {
        if (root !== undefined) dev.root = root;
        dev.videos = (videos || []).map((v) => ({
          path: v.path,
          name: v.name,
          info: v.info || { duration: 42, width: 1080, height: 1920, fps: 30, hasAudio: true },
          state: "ready",
        }));
        dev.video = null;
        dev.info = null;
        renderVideoList();
        paintStudio();
      },
      /** Hold or release the studio lock, to prove a control ignores it. */
      setBusy: (on) => { dev.shortsBusy = Boolean(on); paintStudio(); },
      /** Run the real batch and hand back its promise. */
      runShorts: (resume) => runShorts(Boolean(resume)),
      /** The cache decision a run makes before it reads a word, for a real app check. */
      openTranscriptCache: (video, info, report, force) => openTranscriptCache(video, info, report, Boolean(force)),
      /**
       * The real staged request helper.
       *
       * A check cannot wait out a 600s model call, so the only way to prove what
       * a timeout *says* in the shipped app is to hand the real function a short
       * clock and a bridge that never answers. It replaces the transport, never
       * the behaviour.
       */
      apiJson: (...args) => apiJson(...args),
    },
  };

  function wire() {
    initRefs();
    $("devClose").addEventListener("click", close);
    // The big button means "I am done": leave and leave nothing behind. The
    // header X stays a plain close so a mistaken click does not lose a studio
    // that is mid-setup.
    $("devExit").addEventListener("click", exitToApp);
    $("devOpenFolder").addEventListener("click", chooseFolder);
    $("devAddImages").addEventListener("click", addImages);
    $("devRefresh").addEventListener("click", () => reloadTree().catch(() => {}));
    $("devNewFile").addEventListener("click", () => openNameForm("file"));
    $("devNewFolder").addEventListener("click", () => openNameForm("folder"));
    dev.els.nameForm.addEventListener("submit", (e) => {
      e.preventDefault();
      createName();
    });
    $("devNameCancel").addEventListener("click", closeNameForm);
    dev.els.nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeNameForm(); }
    });
    $("devSave").addEventListener("click", saveFile);
    dev.els.editor.addEventListener("input", () => { dev.dirty = true; paintDirty(); });
    dev.els.editor.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const el = e.target;
        const at = el.selectionStart;
        el.value = el.value.slice(0, at) + "  " + el.value.slice(el.selectionEnd);
        el.selectionStart = el.selectionEnd = at + 2;
        dev.dirty = true;
        paintDirty();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveFile();
      }
    });
    $("devForm").addEventListener("submit", (e) => {
      e.preventDefault();
      sendTurn(dev.els.input.value);
    });
    dev.els.input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendTurn(dev.els.input.value);
      }
    });
    document.querySelectorAll("[data-dev-tab]").forEach((b) => {
      b.addEventListener("click", () => showTab(b.getAttribute("data-dev-tab")));
    });
    document.querySelectorAll("[data-dev-view]").forEach((b) => {
      b.addEventListener("click", () => showView(b.getAttribute("data-dev-view")));
    });
    dev.els.permOnce.addEventListener("click", () => dev.promptResolve?.("once"));
    dev.els.permAlways.addEventListener("click", () => dev.promptResolve?.("always"));
    dev.els.permDeny.addEventListener("click", () => dev.promptResolve?.("deny"));
    $("shortsPick").addEventListener("click", pickVideos);
    $("shortsRun").addEventListener("click", () => runShorts(false));
    dev.els.shortsContinue.addEventListener("click", () => runShorts(true));
    document.querySelectorAll("[data-platform]").forEach((b) => {
      b.addEventListener("click", () => setPlatform(b.getAttribute("data-platform")));
    });
    document.querySelectorAll("[data-content-mode]").forEach((b) => {
      b.addEventListener("click", () => setContentMode(b.getAttribute("data-content-mode")));
    });
    document.querySelectorAll("[data-story-type]").forEach((b) => {
      b.addEventListener("click", () => setStoryType(b.getAttribute("data-story-type")));
    });
    document.querySelectorAll("[data-story-aspect]").forEach((b) => {
      b.addEventListener("click", () => setStoryAspect(b.getAttribute("data-story-aspect")));
    });
    document.querySelectorAll("[data-story-secs]").forEach((b) => {
      b.addEventListener("click", () => setStorySecs(b.getAttribute("data-story-secs")));
    });
    $("storyRun").addEventListener("click", runStory);
    dev.els.storyTopic.addEventListener("input", paintStory);
    document.querySelectorAll("[data-toon-style]").forEach((b) => {
      b.addEventListener("click", () => setToonStyle(b.getAttribute("data-toon-style")));
    });
    document.querySelectorAll("[data-toon-aspect]").forEach((b) => {
      b.addEventListener("click", () => setToonAspect(b.getAttribute("data-toon-aspect")));
    });
    document.querySelectorAll("[data-toon-secs]").forEach((b) => {
      b.addEventListener("click", () => setToonSecs(b.getAttribute("data-toon-secs")));
    });
    $("toonMusic").addEventListener("click", toggleToonMusic);
    $("toonPick").addEventListener("click", pickToonPhoto);
    $("toonRun").addEventListener("click", runToon);
    $("toonThumbRun").addEventListener("click", runToonThumb);
    dev.els.toonPrompt.addEventListener("input", paintToon);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && dev.open) {
        if (dev.promptResolve) { dev.promptResolve("deny"); return; }
        if (dev.nameMode) { closeNameForm(); return; }
        close();
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
