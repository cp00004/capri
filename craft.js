(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const bridge = () => window.capriNative || null;

  const SETTINGS_KEY = "capri-craft-settings-v1";
  function loadSettings() {
    const def = { javaPath: "java", ram: 2048, version: "", modsDir: "" };
    try { return { ...def, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return def; }
  }
  let settings = loadSettings();
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }

  let versions = [];
  let mods = [];
  let selectedVersion = "";
  let versionFilter = "";
  let accounts = [];
  let activeAccount = "";

  function native() { return bridge(); }

  async function refreshVersions() {
    const n = native();
    if (n && n.mcManifest) {
      try {
        const m = await n.mcManifest();
        versions = (m || []).map((v) => v.id);
        renderVersions();
        return;
      } catch {}
    }
    if (!n || !n.craftListVersions) { versions = ["1.21.4","1.21","1.20.4","1.19.4","1.18.2","1.12.2"]; renderVersions(); return; }
    try { versions = await n.craftListVersions(); } catch { versions = []; }
    renderVersions();
  }
  async function refreshMods() {
    const n = native();
    if (!n || !n.craftListMods) { mods = []; renderMods(); return; }
    try { mods = await n.craftListMods(settings.modsDir); } catch { mods = []; }
    renderMods();
  }

  async function refreshAccounts() {
    const n = native();
    if (!n || !n.craftListAccounts) { accounts = []; renderAccounts(); return; }
    try { accounts = await n.craftListAccounts(); } catch { accounts = []; }
    renderAccounts();
  }
  function renderAccounts() {
    const box = $("craftAccounts");
    if (!box) return;
    box.innerHTML = "";
    if (!accounts.length) { box.innerHTML = "<div style=\"color:#8a93a0;font-size:12px\">No accounts. Add one below.</div>"; return; }
    accounts.forEach((a) => {
      const d = document.createElement("div");
      d.className = "craft-mod";
      d.innerHTML = "<span>" + a.name + " <small style=\"opacity:.6\">(" + a.type + ")</small></span>";
      const b = document.createElement("button");
      b.className = "craft-btn danger"; b.textContent = "Remove";
      b.onclick = async () => { try { await native()?.craftRemoveAccount?.(a.id); } catch {} await refreshAccounts(); };
      d.appendChild(b);
      box.appendChild(d);
    });
  }

  function renderVersions() {
    const ul = $("craftVersions");
    if (!ul) return;
    ul.innerHTML = "";
    const filtered = versionFilter ? versions.filter((v)=>v.toLowerCase().includes(versionFilter.toLowerCase())) : versions;
    (filtered.length ? filtered : ["(none)"]).forEach((v) => {
      const li = document.createElement("li");
      li.textContent = v;
      if (v === selectedVersion) li.classList.add("sel");
      li.onclick = () => { selectedVersion = v; settings.version = v; saveSettings(); renderVersions(); };
      ul.appendChild(li);
    });
  }
  function renderMods() {
    const box = $("craftMods");
    if (!box) return;
    box.innerHTML = "";
    if (!mods.length) { box.innerHTML = "<div style='color:#8a93a0;font-size:12px'>No mods found.</div>"; return; }
    mods.forEach((m) => {
      const d = document.createElement("div");
      d.className = "craft-mod";
      d.innerHTML = `<span>${m}</span>`;
      const b = document.createElement("button");
      b.className = "craft-btn danger";
      b.textContent = "Remove";
      b.onclick = async () => {
        try { await native()?.craftRemoveMod?.(m, settings.modsDir); } catch {}
        await refreshMods();
      };
      d.appendChild(b);
      box.appendChild(d);
    });
  }

  function log(msg) {
    const el = $("craftLog");
    if (!el) return;
    el.textContent += msg + "\n";
    el.scrollTop = el.scrollHeight;
  }

  async function launch() {
    log("Launching " + (selectedVersion || settings.version || "?") + "...");
    try {
      const r = await native()?.craftLaunch?.({ version: selectedVersion || settings.version, javaPath: settings.javaPath, ram: settings.ram, modsDir: settings.modsDir });
      log(r ? (r.ok ? "Launched." : "Failed: " + (r.error || "unknown")) : "No native bridge (web build).");
    } catch (e) { log("Error: " + (e.message || e)); }
  }

  function open() {
    if (!window.capriCraft?.isElectron && !native()) {}
    const screen = $("craftScreen");
    if (screen) { screen.classList.add("open"); screen.style.display = "flex"; }
    selectedVersion = settings.version;
    if ($("craftJava")) $("craftJava").value = settings.javaPath;
    if ($("craftRam")) $("craftRam").value = settings.ram;
    if ($("craftModsDir")) $("craftModsDir").value = settings.modsDir;
    refreshVersions();
    refreshMods();
    refreshAccounts();
  }
  function close() {
    const screen = $("craftScreen");
    if (screen) { screen.classList.remove("open"); screen.style.display = "none"; }
    try { saveSettings(); } catch {}
  }

  // wire inputs
  function wire() {
    $("craftJava")?.addEventListener("change", (e) => { settings.javaPath = e.target.value; saveSettings(); });
    $("craftRam")?.addEventListener("change", (e) => { settings.ram = Number(e.target.value) || 2048; saveSettings(); });
    $("craftModsDir")?.addEventListener("change", (e) => { settings.modsDir = e.target.value; saveSettings(); refreshMods(); });
    $("craftLaunchBtn")?.addEventListener("click", launch);
    $("craftRefreshMods")?.addEventListener("click", refreshMods);
    $("craftRefreshVersions")?.addEventListener("click", refreshVersions);
    $("craftVersionSearch")?.addEventListener("input", (e) => { versionFilter = e.target.value; renderVersions(); });
    $("craftCloseBtn")?.addEventListener("click", close);
    $("craftInstallBtn")?.addEventListener("click", async () => {
      const v = selectedVersion || settings.version;
      if (!v) { log("Select a version first."); return; }
      log("Installing " + v + " (downloading client, libraries, assets)...");
      try {
        const r = await native()?.mcInstallVersion?.(v);
        log(r && r.ok ? "Installed " + v + "." : "Install failed: " + (r && r.error || "unknown"));
      } catch (e) { log("Error: " + (e.message||e)); }
    });
    $("craftAdaptBtn")?.addEventListener("click", async () => {
      log("Adapting to device...");
      try {
        const hw = await native()?.mcHardware?.();
        if (hw) {
          log("CPU: " + hw.cpu + " (" + hw.cores + " cores)");
          log("RAM: " + hw.ram + " GB (" + hw.freeRam + " free)");
          log("Platform: " + hw.platform);
          const ram = Math.min(Math.round(hw.ram * 0.5 * 1024), 4096);
          settings.ram = ram;
          if ($("craftRam")) $("craftRam").value = ram;
          saveSettings();
          log("Recommended RAM: " + ram + " MB. Profile: Balanced.");
        } else { log("No hardware info (web build)."); }
      } catch (e) { log("Error: " + (e.message||e)); }
    });
    $("craftMsLoginBtn")?.addEventListener("click", async () => {
      log("Starting Microsoft device code flow...");
      try {
        const r = await native()?.mcMsDeviceCode?.();
        if (r && r.user_code) { log("Go to " + r.verification_uri + " and enter code: " + r.user_code); }
        else { log("Device code not available (needs registered Azure client id). " + JSON.stringify(r)); }
      } catch (e) { log("Error: " + (e.message||e)); }
    });
    $("craftAddAccountBtn")?.addEventListener("click", async () => {
      const name = $("craftAccountName")?.value?.trim() || "Player";
      const type = $("craftAccountType")?.value || "offline";
      try { await native()?.craftAddAccount?.({ name, type }); } catch {}
      if ($("craftAccountName")) $("craftAccountName").value = "";
      await refreshAccounts();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();

  window.CapriCraft = { open, close, isElectron: Boolean(native()?.isElectron) };
})();
