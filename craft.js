(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const native = () => window.capriNative || null;

  const SETTINGS_KEY = "capri-craft-settings-v1";
  let settings = { javaPath: "java", ram: 2048, version: "", modsDir: "", account: "" };
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch {}
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }

  let versions = [], mods = [], accounts = [], hardware = null;
  let selectedVersion = settings.version || "";
  let versionFilter = "";
  let currentPage = "home";

  function log(msg) {
    const el = $("craftLog");
    if (!el) return;
    el.textContent += msg + "\n";
    el.scrollTop = el.scrollHeight;
  }

  function showPage(name) {
    currentPage = name;
    const t = $("craftPageTitle"); if (t) t.textContent = name.charAt(0).toUpperCase()+name.slice(1);
    document.querySelectorAll(".craft-page").forEach((p) => p.classList.remove("active"));
    const p = $("craftPage-" + name);
    if (p) p.classList.add("active");
    document.querySelectorAll(".craft-navbtn").forEach((b) => b.classList.toggle("active", b.dataset.page === name));
  }

  async function refreshVersions() {
    const n = native();
    if (n && n.mcManifest) {
      try { const m = await n.mcManifest(); const arr = (m && m.versions) ? m.versions : (Array.isArray(m)?m:[]); versions = arr.map((v) => v.id || v); renderVersions(); return; } catch (e) { console.error(e); }
    }
    // Web fallback: fetch Mojang manifest directly
    try {
      const r = await fetch("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json");
      const m = await r.json();
      versions = (m.versions || []).map((v) => v.id);
      renderVersions();
      return;
    } catch {}
    if (n && n.craftListVersions) {
      try { versions = await n.craftListVersions(); renderVersions(); return; } catch {}
    }
    versions = ["1.21.4","1.21","1.20.4","1.19.4","1.18.2","1.17.1","1.16.5","1.15.2","1.14.4","1.13.2","1.12.2"];
    renderVersions();
  }
  function renderVersions() {
    const ul = $("craftVersions");
    if (!ul) return;
    ul.innerHTML = "";
    const filtered = versionFilter ? versions.filter((v) => v.toLowerCase().includes(versionFilter.toLowerCase())) : versions;
    (filtered.length ? filtered : ["(none)"]).forEach((v) => {
      const li = document.createElement("li");
      const isSnap = /snapshot|pre|rc|w\d{2}/i.test(v);
      li.innerHTML = `<span>${v}</span><span class="badge ${isSnap ? "snap" : ""}">${isSnap ? "snapshot" : "release"}</span>`;
      if (v === selectedVersion) li.classList.add("sel");
      li.onclick = () => { selectedVersion = v; settings.version = v; saveSettings(); renderVersions(); const el = $("craftSelVersion"); if (el) el.textContent = v; };
      ul.appendChild(li);
    });
    const cnt = $("craftVersionCount");
    if (cnt) cnt.textContent = filtered.length + " / " + versions.length;
  }

  async function refreshMods() {
    const n = native();
    if (!n || !n.craftListMods) { mods = []; renderMods(); return; }
    try { mods = await n.craftListMods(settings.modsDir); } catch { mods = []; }
    renderMods();
  }
  function renderMods() {
    const box = $("craftMods");
    if (!box) return;
    box.innerHTML = "";
    if (!mods.length) { box.innerHTML = "<div style='color:#8a93a0;font-size:12px;padding:8px'>No mods found.</div>"; return; }
    mods.forEach((m) => {
      const d = document.createElement("div");
      d.className = "craft-mod";
      d.innerHTML = `<span>${m}</span>`;
      const b = document.createElement("button");
      b.className = "craft-btn danger"; b.textContent = "Remove"; b.style.padding = "4px 10px"; b.style.fontSize = "11px";
      b.onclick = async () => { try { await native()?.craftRemoveMod?.(m, settings.modsDir); } catch {} await refreshMods(); };
      d.appendChild(b);
      box.appendChild(d);
    });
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
    if (!accounts.length) { box.innerHTML = "<div style='color:#8a93a0;font-size:12px;padding:8px'>No accounts. Add one below.</div>"; return; }
    accounts.forEach((a) => {
      const d = document.createElement("div");
      d.className = "craft-mod";
      d.innerHTML = `<span>${a.name} <small style="opacity:.6">(${a.type})</small></span>`;
      const b = document.createElement("button");
      b.className = "craft-btn danger"; b.textContent = "Remove"; b.style.padding = "4px 10px"; b.style.fontSize = "11px";
      b.onclick = async () => { try { await native()?.craftRemoveAccount?.(a.id); } catch {} await refreshAccounts(); };
      d.appendChild(b);
      box.appendChild(d);
    });
  }

  async function adaptToDevice() {
    log("Adapting to device...");
    const n = native();
    if (!n || !n.mcHardware) { log("Hardware detection not available. Restart Capri or update to the latest version."); return; }
    let hw = null;
    try { hw = await n.mcHardware(); } catch {}
    if (!hw) { log("Hardware detection failed."); return; }
    hardware = hw;
    const el = $("craftHw");
    if (el) el.innerHTML = `
      <div class="craft-stat"><span class="label">CPU</span><span class="value">${hw.cpu}</span></div>
      <div class="craft-stat"><span class="label">Cores</span><span class="value">${hw.cores}</span></div>
      <div class="craft-stat"><span class="label">RAM</span><span class="value">${hw.ram} GB (${hw.freeRam} free)</span></div>
      <div class="craft-stat"><span class="label">Platform</span><span class="value">${hw.platform}</span></div>`;
    const ram = Math.min(Math.round(hw.ram * 0.5 * 1024), 4096);
    settings.ram = ram;
    if ($("craftRam")) $("craftRam").value = ram;
    saveSettings();
    log("CPU: " + hw.cpu + " (" + hw.cores + " cores)");
    log("RAM: " + hw.ram + " GB -> recommended " + ram + " MB");
    log("Profile: Balanced. Render distance 8, sim 6.");
  }

  async function installVersion() {
    const v = selectedVersion || settings.version;
    if (!v) { log("Select a version first."); return; }
    const n = native();
    if (!n || !n.mcInstallVersion) {
      log("Native feature not available. Your Capri app may need updating or restarting.");
      log("Please restart Capri and ensure you are on the latest version (check Settings > About).");
      return;
    }
    log("Installing " + v + " (this may take a few minutes)...");
    const bar = $("craftProgressBar");
    const txt = $("craftProgressText");
    let pct = 0;
    const timer = setInterval(() => { pct = Math.min(95, pct + 2); if (bar) bar.style.width = pct + "%"; if (txt) txt.textContent = pct + "%"; }, 500);
    try {
      const r = await n.mcInstallVersion(v);
      clearInterval(timer);
      if (bar) bar.style.width = "100%";
      if (txt) txt.textContent = "100%";
      log(r && r.ok ? "Installed " + v + "." : "Install failed: " + (r && r.error || "unknown"));
      // add to download dropdown
      const sel = $("craftDownloadSelect");
      if (sel && r && r.ok) { const o = document.createElement("option"); o.textContent = v + " (installed)"; sel.appendChild(o); }
    } catch (e) { clearInterval(timer); log("Error: " + (e.message || e)); }
  }

  async function launch() {
    const v = selectedVersion || settings.version;
    if (!v) { log("Select a version first."); return; }
    const n = native();
    if (!n || !n.mcLaunch) {
      log("Launch not available. Restart Capri or update to the latest version.");
      return;
    }
    log("Launching " + v + "...");
    try {
      const r = await n.mcLaunch({ version: v, javaPath: settings.javaPath, ram: settings.ram, username: settings.account || "Player" });
      log(r && r.ok ? "Launched " + v + "." : "Launch failed: " + (r && r.error || "unknown"));
    } catch (e) { log("Error: " + (e.message || e)); }
  }

  async function msLogin() {
    log("Starting Microsoft device code flow...");
    const n = native();
    try {
      const r = await n?.mcMsDeviceCode?.();
      if (!r) { log("Microsoft sign-in not available. Restart Capri or update to the latest version."); return; }
      if (r.error) { log("Microsoft auth error: " + r.error + " - " + (r.error_description||"")); log("Fix: In Azure Portal -> App registrations -> this app -> Authentication, enable 'Allow public client flows'."); return; }
      if (!r.user_code) { log("Device code unavailable: " + JSON.stringify(r)); return; }
      log("Go to " + r.verification_uri + " and enter code: " + r.user_code);
      // poll
      const interval = (r.interval || 5) * 1000;
      const expires = Date.now() + (r.expires_in || 900) * 1000;
      while (Date.now() < expires) {
        await new Promise((res) => setTimeout(res, interval));
        const p = await n?.mcMsPoll?.(r.device_code);
        if (p && p.ok) { log("Signed in as " + (p.account && p.account.name)); await refreshAccounts(); return; }
        if (p && p.error && p.error !== "authorization_pending") { log("Auth error: " + p.error + " " + (p.error_description||"")); return; }
      }
      log("Device code expired.");
    } catch (e) { log("Error: " + (e.message || e)); }
  }

  function log(msg) {
    const el = $("craftLog");
    if (!el) return;
    el.textContent += msg + "\n";
    el.scrollTop = el.scrollHeight;
  }

  function open() {
    const n = native();
    if (!n) { console.warn("[CapriCraft] no native bridge - running in web mode"); log("NOTE: You are on the web build. Download the Capri desktop app from GitHub releases for native features."); }
    else { console.log("[CapriCraft] native bridge OK, mcInstallVersion=" + typeof n.mcInstallVersion); if (!n.mcInstallVersion) log("Native handlers missing - please update Capri to the latest version via Settings."); }
    const screen = $("craftScreen");
    if (screen) { screen.classList.add("open"); screen.style.display = "flex"; }
    selectedVersion = settings.version;
    if ($("craftJava")) $("craftJava").value = settings.javaPath;
    if ($("craftRam")) $("craftRam").value = settings.ram;
    if ($("craftModsDir")) $("craftModsDir").value = settings.modsDir;
    if ($("craftSelVersion")) $("craftSelVersion").textContent = selectedVersion || "none";
    const vs = $("craftVersionSelect"); if (vs) {
      vs.innerHTML = "";
      versions.forEach(v => { const o=document.createElement("option"); o.value=v; o.textContent=v; if(v===selectedVersion) o.selected=true; vs.appendChild(o); });
      vs.addEventListener("change", (e) => { selectedVersion = e.target.value; settings.version = selectedVersion; saveSettings(); const el = $("craftSelVersion"); if (el) el.textContent = selectedVersion; });
    }
    if ($("craftSelVersion2")) $("craftSelVersion2").textContent = selectedVersion || "none";
    if ($("craftJavaVal")) $("craftJavaVal").textContent = settings.javaPath;
    if ($("craftRamVal")) $("craftRamVal").textContent = settings.ram + " MB";
    refreshVersions();
    refreshMods();
    refreshAccounts();
  }
  function close() {
    const screen = $("craftScreen");
    if (screen) { screen.classList.remove("open"); screen.style.display = "none"; }
    saveSettings();
  }

  function wire() {
    document.querySelectorAll(".craft-navbtn").forEach((b) => b.addEventListener("click", () => showPage(b.dataset.page)));
    $("craftJava")?.addEventListener("change", (e) => { settings.javaPath = e.target.value; saveSettings(); });
    $("craftRam")?.addEventListener("change", (e) => { settings.ram = Number(e.target.value) || 2048; saveSettings(); });
    $("craftModsDir")?.addEventListener("change", (e) => { settings.modsDir = e.target.value; saveSettings(); refreshMods(); });
    $("craftVersionSearch")?.addEventListener("input", (e) => { versionFilter = e.target.value; renderVersions(); });
    $("craftInstallBtn")?.addEventListener("click", installVersion);
    $("craftLaunchBtn")?.addEventListener("click", launch);
    $("craftAdaptBtn")?.addEventListener("click", adaptToDevice);
    $("craftAdaptBtn2")?.addEventListener("click", adaptToDevice);
    $("craftMsLoginBtn")?.addEventListener("click", msLogin);
    $("craftRefreshMods")?.addEventListener("click", refreshMods);
    $("craftRefreshVersions")?.addEventListener("click", refreshVersions);
    $("craftAddAccountBtn")?.addEventListener("click", async () => {
      const name = $("craftAccountName")?.value?.trim() || "Player";
      const type = $("craftAccountType")?.value || "offline";
      try { await native()?.craftAddAccount?.({ name, type }); } catch {}
      if ($("craftAccountName")) $("craftAccountName").value = "";
      await refreshAccounts();
    });
    $("craftCloseBtn")?.addEventListener("click", close);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();

  window.CapriCraft = { open, close, isElectron: Boolean(native()?.isElectron) };
})();
