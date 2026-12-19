(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const native = () => window.capriNative || null;

  const SETTINGS_KEY = "capri-craft-settings-v1";
  const SERVERS_KEY = "capri-craft-servers-v1";
  const PRESETS = {
    emerald: { c1: "#10b981", c2: "#06b6d4" },
    violet:  { c1: "#8b5cf6", c2: "#ec4899" },
    ocean:   { c1: "#0ea5e9", c2: "#22d3ee" },
    sunset:  { c1: "#f59e0b", c2: "#ef4444" },
    crimson: { c1: "#ef4444", c2: "#ec4899" },
  };

  let settings = {
    javaPath: "java",
    ram: 2048,
    version: "",
    modsDir: "",
    accountId: "",
    design: { preset: "emerald", c1: "#10b981", c2: "#06b6d4", glow: 75, glass: true },
    touch: { enabled: true, layout: "stick", scale: 100, opacity: 85, sens: 10 },
  };
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    settings = {
      ...settings,
      ...parsed,
      design: { ...settings.design, ...(parsed.design || {}) },
      touch: { ...settings.touch, ...(parsed.touch || {}) },
    };
  } catch {}
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
  }

  let servers = [];
  try { servers = JSON.parse(localStorage.getItem(SERVERS_KEY) || "[]"); } catch {}
  if (!Array.isArray(servers)) servers = [];
  function saveServers() {
    try { localStorage.setItem(SERVERS_KEY, JSON.stringify(servers)); } catch {}
  }

  let versions = []; // [{ id, type }]
  let installedVersions = []; // [{ id, source, loader }]
  let mods = [];
  let craftInstances = [];
  try { craftInstances = JSON.parse(localStorage.getItem("capri-craft-instances-v1") || "[]"); } catch {}
  if (!Array.isArray(craftInstances)) craftInstances = [];
  let accounts = [];
  let hardware = null;
  let selectedVersion = settings.version || "";
  let pickerTab = "all";
  let pickerFilter = "";
  let modSource = "modrinth";
  let modVersionFilter = "all";
  let pendingOfflineSkin = "";
  let isBusy = false;
  let launchCancelled = false;

  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtNum = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(n || 0);

  function log(msg) {
    const el = $("craftLog");
    if (!el) return;
    const ts = new Date().toLocaleTimeString([], { hour12: false });
    el.textContent += `[${ts}] ${msg}\n`;
    el.scrollTop = el.scrollHeight;
  }

  function applyDesign() {
    const screen = $("craftScreen");
    if (!screen) return;
    const d = settings.design || {};
    screen.style.setProperty("--craft-accent", d.c1 || "#10b981");
    screen.style.setProperty("--craft-accent-2", d.c2 || "#06b6d4");
    screen.style.setProperty("--craft-glow", String((d.glow ?? 75) / 100));
    screen.classList.toggle("no-glass", d.glass === false);
    if ($("craftColor1")) $("craftColor1").value = d.c1 || "#10b981";
    if ($("craftColor2")) $("craftColor2").value = d.c2 || "#06b6d4";
    if ($("craftGlowRange")) $("craftGlowRange").value = String(d.glow ?? 75);
    if ($("craftGlowVal")) $("craftGlowVal").textContent = `${d.glow ?? 75}%`;
    if ($("craftGlassToggle")) $("craftGlassToggle").checked = d.glass !== false;
    document.querySelectorAll(".craft-preset").forEach((b) => {
      b.classList.toggle("active", b.dataset.preset === d.preset);
    });
  }

  function showPage(name) {
    const labels = { home: "Play", instances: "Instances", mods: "Mods & Packs", servers: "Servers", saves: "Saves", settings: "Settings" };
    if ($("craftPageTitle")) $("craftPageTitle").textContent = labels[name] || name;
    document.querySelectorAll(".craft-page").forEach((p) => p.classList.remove("active"));
    $("craftPage-" + name)?.classList.add("active");
    document.querySelectorAll(".craft-navbtn").forEach((b) => b.classList.toggle("active", b.dataset.page === name));
    if (name === "mods" && $("craftModResults") && !$("craftModResults").dataset.loaded) {
      searchMods();
    }
    if (name === "saves") refreshSaves();
    if (name === "servers") renderServers();
  }

  function getActiveAccount() {
    if (!accounts.length) return null;
    return accounts.find((a) => a.id === settings.accountId) || accounts[0];
  }

  function isVersionInstalled(ver) {
    return installedVersions.some((x) => x.id === ver);
  }

  function updateSummaryUI() {
    const folderInst = settings.instanceDir ? craftInstances.find((x) => x.path === settings.instanceDir) : null;
    const inst = installedVersions.find((x) => x.id === selectedVersion);
    const loader = folderInst ? (folderInst.loader || "Vanilla") : (inst ? inst.loader : "Vanilla");
    const installed = selectedVersion ? isVersionInstalled(selectedVersion) : false;
    const displayName = folderInst ? `${folderInst.name} (${selectedVersion || folderInst.version} • ${loader})` : (selectedVersion ? `Minecraft ${selectedVersion} (${loader})` : "Select Version / Modpack");

    if ($("craftSelVersion")) $("craftSelVersion").textContent = folderInst ? `${folderInst.name} • ${selectedVersion || folderInst.version}` : (selectedVersion ? `${selectedVersion}${installed ? " • Installed" : " • Not Installed"}` : "No version selected");
    if ($("craftLaunchPickerText")) $("craftLaunchPickerText").textContent = displayName;
    if ($("craftBannerVersion")) $("craftBannerVersion").textContent = selectedVersion ? `MINECRAFT ${selectedVersion.toUpperCase()}` : "NO VERSION SELECTED";
    if ($("craftBannerLoader")) $("craftBannerLoader").textContent = `${loader.toUpperCase()} • ${mods.length} MOD${mods.length === 1 ? "" : "S"}`;
    if ($("craftBannerTitle")) $("craftBannerTitle").textContent = folderInst ? folderInst.name : (selectedVersion ? `Minecraft ${selectedVersion}` : "Capri Craft Launcher");
    if ($("craftBannerSub")) $("craftBannerSub").textContent = folderInst ? `Folder instance (${folderInst.version} ${loader}) • ${mods.length} mods` : (installed ? `${loader} instance ready • ${mods.length} mods loaded` : (selectedVersion ? "Click Play to download and launch this version" : "Choose a version, mod, or modpack from the dropdown"));
    if ($("craftPlayLabel")) $("craftPlayLabel").textContent = installed || !selectedVersion ? "PLAY" : "INSTALL & PLAY";

    if ($("craftInstanceName")) $("craftInstanceName").textContent = folderInst ? `${folderInst.name} (${loader})` : (selectedVersion ? `${selectedVersion} (${loader})` : "None");
    if ($("craftRamVal")) $("craftRamVal").textContent = hardware ? `${settings.ram} MB / ${hardware.ram} GB` : `${settings.ram} MB`;
    if ($("craftJavaVal")) $("craftJavaVal").textContent = settings.javaPath || "java";
    if ($("craftModsCountVal")) $("craftModsCountVal").textContent = String(mods.length);
    if ($("craftInstanceCount")) $("craftInstanceCount").textContent = String(installedVersions.length);
    if ($("craftInstalledModCount")) $("craftInstalledModCount").textContent = String(mods.length);
    if ($("craftRamSliderVal")) $("craftRamSliderVal").textContent = `${settings.ram} MB`;

    const acc = getActiveAccount();
    if ($("craftAccountName")) $("craftAccountName").textContent = acc ? acc.name : "Not Signed In";
    const statusEl = $("craftAccountStatus");
    if (statusEl) {
      if (!acc) {
        statusEl.textContent = "Click to sign in";
        statusEl.classList.add("offline");
      } else if (acc.type === "microsoft") {
        statusEl.textContent = "Online • Microsoft";
        statusEl.classList.remove("offline");
      } else {
        statusEl.textContent = "Offline • Local";
        statusEl.classList.add("offline");
      }
    }
    const skinEl = $("craftSkinPreview");
    if (skinEl) {
      if (acc && acc.skin) {
        skinEl.innerHTML = `<img src="${esc(acc.skin)}" alt="Skin">`;
      } else if (acc && acc.type === "microsoft" && acc.name) {
        skinEl.innerHTML = `<img src="https://mc-heads.net/avatar/${encodeURIComponent(acc.name)}/48" alt="${esc(acc.name)}">`;
      } else {
        skinEl.innerHTML = `<svg viewBox="0 0 32 32" width="44" height="44" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#1e293b"/><rect x="6" y="6" width="20" height="20" rx="2" fill="#d49b72"/><rect x="6" y="6" width="20" height="6" fill="#3b2618"/><rect x="9" y="14" width="4" height="3" fill="#fff"/><rect x="11" y="14" width="2" height="3" fill="#2563eb"/><rect x="19" y="14" width="4" height="3" fill="#fff"/><rect x="19" y="14" width="2" height="3" fill="#2563eb"/><rect x="13" y="20" width="6" height="2" fill="#7c4a2d"/></svg>`;
      }
    }
  }

  const MOBILE_VERSIONS_KEY = "capri-craft-mobile-versions-v1";
  const MOBILE_MODS_KEY = "capri-craft-mobile-mods-v1";
  const readMobileVersions = () => { try { return JSON.parse(localStorage.getItem(MOBILE_VERSIONS_KEY) || "[]"); } catch { return []; } };
  const writeMobileVersions = (list) => { try { localStorage.setItem(MOBILE_VERSIONS_KEY, JSON.stringify(list)); } catch {} };
  const readMobileMods = () => { try { return JSON.parse(localStorage.getItem(MOBILE_MODS_KEY) || "[]"); } catch { return []; } };
  const writeMobileMods = (list) => { try { localStorage.setItem(MOBILE_MODS_KEY, JSON.stringify(list)); } catch {} };
  function triggerFileDownload(url, filename) {
    try {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      window.open(url, "_blank", "noopener");
    }
  }

  async function refreshVersions() {
    const n = native();
    if (n && n.craftInstalledVersions) {
      try { installedVersions = await n.craftInstalledVersions(); } catch { installedVersions = []; }
    } else {
      installedVersions = readMobileVersions();
    }
    let loaded = false;
    if (n && n.mcManifest) {
      try {
        const m = await n.mcManifest();
        if (Array.isArray(m) && m.length) {
          versions = m.map((v) => ({ id: v.id || v, type: v.type || "release" }));
          loaded = true;
        }
      } catch {}
    }
    if (!loaded) {
      try {
        const r = await fetch("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json");
        const m = await r.json();
        versions = (m.versions || []).map((v) => ({ id: v.id, type: v.type }));
        loaded = true;
      } catch {}
    }
    if (!loaded) {
      versions = ["1.21.4","1.21.1","1.20.4","1.20.1","1.19.2","1.18.2","1.16.5","1.12.2"].map((id) => ({ id, type: "release" }));
    }

    if (!selectedVersion) {
      if (installedVersions.length) selectedVersion = installedVersions[0].id;
      else {
        const firstRel = versions.find((v) => v.type === "release");
        if (firstRel) selectedVersion = firstRel.id;
      }
      settings.version = selectedVersion;
      saveSettings();
    }

    renderVersionsList();
    renderPickerDropdown();
    updateSummaryUI();
  }

  function renderVersionsList() {
    const ul = $("craftVersions");
    if (!ul) return;
    const q = ($("craftVersionSearch")?.value || "").trim().toLowerCase();
    const tf = $("craftVersionTypeFilter")?.value || "release";
    let list = versions;
    if (tf === "installed") {
      const set = new Set(installedVersions.map((x) => x.id));
      list = installedVersions.map((x) => ({ id: x.id, type: "release" })).concat(versions.filter((v) => !set.has(v.id) && false));
    } else if (tf === "release") {
      list = versions.filter((v) => v.type === "release");
    } else if (tf === "snapshot") {
      list = versions.filter((v) => v.type === "snapshot");
    }
    if (q) list = list.filter((v) => v.id.toLowerCase().includes(q));
    if ($("craftVersionCount")) $("craftVersionCount").textContent = `${list.length} versions (${installedVersions.length} installed)`;
    ul.innerHTML = "";
    list.slice(0, 150).forEach((v) => {
      const li = document.createElement("li");
      const inst = isVersionInstalled(v.id);
      const isSnap = v.type !== "release";
      if (v.id === selectedVersion) li.classList.add("sel");
      li.innerHTML = `<span>${esc(v.id)}</span><span style="display:flex;gap:6px">${inst ? '<span class="badge inst">Installed</span>' : ""}<span class="badge ${isSnap ? "snap" : ""}">${isSnap ? "snapshot" : "release"}</span></span>`;
      li.onclick = () => {
        selectedVersion = v.id;
        settings.version = v.id;
        saveSettings();
        renderVersionsList();
        renderPickerDropdown();
        updateSummaryUI();
      };
      ul.appendChild(li);
    });
  }

  function renderPickerDropdown() {
    const listEl = $("craftPickerList");
    if (!listEl) return;
    const q = pickerFilter.trim().toLowerCase();
    let items = [];

    if (pickerTab === "all" || pickerTab === "installed") {
      installedVersions.forEach((v) => {
        items.push({ kind: "installed", id: v.id, label: `${v.id} (${v.loader})`, tag: "Installed" });
      });
      craftInstances.forEach((inst) => {
        items.push({ kind: "instance", id: inst.path, label: `${inst.name} (${inst.version} ${inst.loader})`, tag: "Instance" });
      });
    }
    if (pickerTab === "all" || pickerTab === "versions") {
      versions.filter((v) => v.type === "release").slice(0, 80).forEach((v) => {
        if (pickerTab === "all" && isVersionInstalled(v.id)) return;
        items.push({ kind: "version", id: v.id, label: `Minecraft ${v.id}`, tag: isVersionInstalled(v.id) ? "Installed" : "Release" });
      });
    }
    if (pickerTab === "all" || pickerTab === "mods") {
      mods.filter((m) => !m.endsWith(".mrpack")).forEach((m) => {
        items.push({ kind: "mod", id: m, label: m, tag: "Mod" });
      });
    }
    if (pickerTab === "all" || pickerTab === "modpacks") {
      mods.filter((m) => m.endsWith(".mrpack") || /pack/i.test(m)).forEach((m) => {
        items.push({ kind: "modpack", id: m, label: m, tag: "Modpack" });
      });
    }

    if (q) items = items.filter((i) => i.label.toLowerCase().includes(q) || i.tag.toLowerCase().includes(q));
    listEl.innerHTML = "";
    if (!items.length) {
      listEl.innerHTML = `<div style="padding:14px;text-align:center;color:var(--craft-muted);font-size:12px">No matching versions, mods, or modpacks.</div>`;
      return;
    }

    items.slice(0, 100).forEach((item) => {
      const row = document.createElement("div");
      const isSelected = (item.kind === "instance" && item.id === settings.instanceDir) || ((item.kind === "version" || item.kind === "installed") && !settings.instanceDir && item.id === selectedVersion);
      row.className = "craft-dropdown-item" + (isSelected ? " sel" : "");
      row.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(item.label)}</span><span class="tag ${item.tag === "Installed" || item.tag === "Instance" ? "inst" : ""}">${esc(item.tag)}</span>`;
      row.onclick = () => {
        if (item.kind === "instance") {
          const inst = craftInstances.find((x) => x.path === item.id);
          if (inst && inst.version) { selectedVersion = inst.version; settings.version = inst.version; }
          settings.instanceDir = item.id;
          settings.modsDir = item.id.replace(/[\\/]+$/, "") + "\\mods";
          saveSettings();
          renderCraftInstances();
          refreshMods();
          updateSummaryUI();
          renderPickerDropdown();
        } else if (item.kind === "version" || item.kind === "installed") {
          selectedVersion = item.id;
          settings.version = item.id;
          settings.instanceDir = "";
          settings.modsDir = "";
          saveSettings();
          renderCraftInstances();
          refreshMods();
          updateSummaryUI();
          renderVersionsList();
          renderPickerDropdown();
        } else {
          showPage("mods");
        }
        $("craftLaunchDropdown")?.classList.add("hidden");
        $("craftLaunchPickerBtn")?.setAttribute("aria-expanded", "false");
      };
      listEl.appendChild(row);
    });
  }

  function renderCraftInstances() {
    const select = $("craftModsInstanceSelect");
    if (!select) return;
    const current = settings.modsDir || "";
    select.innerHTML = '<option value="">Default mods folder</option>' + craftInstances.map((item) => `<option value="${esc(item.path)}">${esc(item.name)} — ${esc(item.version)} ${esc(item.loader)}</option>`).join("");
    select.value = craftInstances.some((item) => item.path === settings.instanceDir) ? settings.instanceDir : "";
  }

  async function browseLocalMods() {
    const n = native(); const source = $("craftImportModsPath")?.value?.trim() || "";
    const files = await n?.craftListFolderFiles?.(source) || [];
    const list = $("craftImportModsList"); if (!list) return;
    list.style.display = "block";
    const q = ($("craftImportModsSearch")?.value || "").trim().toLowerCase();
    const filtered = files.filter((f) => f.toLowerCase().includes(q));
    list.innerHTML = filtered.length ? "" : '<li style="padding:12px">No matching files found.</li>';
    filtered.forEach((file) => {
      const row = document.createElement("li"); row.innerHTML = `<span>${esc(file)}</span>`;
      const add = document.createElement("button"); add.type = "button"; add.className = "craft-btn"; add.textContent = "+"; add.setAttribute("aria-label", `Add ${file}`);
      add.onclick = async () => { const target = settings.modsDir || $("craftModsDir")?.value || ""; const result = await n?.craftCopyFolderFile?.({ sourceDir: source, targetDir: target, name: file }); if (result?.ok) { add.textContent = "Added"; await refreshMods(); } else log(`Could not add ${file}: ${result?.error || "choose a target mods folder"}`); };
      row.appendChild(add); list.appendChild(row);
    });
  }

  async function refreshMods() {
    const n = native();
    if (n && n.craftListMods) {
      try { mods = await n.craftListMods(settings.modsDir); } catch { mods = []; }
    } else {
      mods = readMobileMods().map((m) => m.filename || m.title || m);
    }
    updateSummaryUI();
    renderPickerDropdown();
    if (modSource === "installed") renderInstalledMods();
  }

  function renderInstalledMods() {
    const box = $("craftModResults");
    if (!box) return;
    box.innerHTML = "";
    if (!mods.length) {
      box.innerHTML = `<div style="padding:24px;text-align:center;color:var(--craft-muted);font-size:13px">No local mods found in your mods folder. Switch to <strong>Modrinth</strong> or <strong>CurseForge</strong> to install mods!</div>`;
      return;
    }
    mods.forEach((m) => {
      const card = document.createElement("div");
      card.className = "craft-mod-card";
      card.innerHTML = `
        <div class="craft-mod-icon" style="display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--craft-accent)">JAR</div>
        <div class="craft-mod-info">
          <div class="craft-mod-title">${esc(m)}</div>
          <div class="craft-mod-meta"><span>${native() ? "Local file" : "Downloaded on device"}</span></div>
        </div>`;
      const btn = document.createElement("button");
      btn.className = "craft-btn danger";
      btn.textContent = "Remove";
      btn.onclick = async () => {
        if (native()?.craftRemoveMod) {
          await native().craftRemoveMod(m, settings.modsDir);
        } else {
          writeMobileMods(readMobileMods().filter((x) => (x.filename || x.title || x) !== m));
        }
        await refreshMods();
      };
      card.appendChild(btn);
      box.appendChild(card);
    });
  }

  function renderModVersionChips() {
    const wrap = $("craftModVersionTabs");
    if (!wrap) return;
    const chips = ["all", "1.21.4", "1.21.1", "1.20.4", "1.20.1", "1.19.2", "1.18.2", "1.16.5", "1.12.2"];
    wrap.innerHTML = "";
    chips.forEach((v) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "craft-chip" + (modVersionFilter === v ? " active" : "");
      b.textContent = v === "all" ? "All Versions" : v;
      b.onclick = () => {
        modVersionFilter = v;
        renderModVersionChips();
        if (modSource !== "installed") searchMods();
      };
      wrap.appendChild(b);
    });
  }

  async function searchMods() {
    const box = $("craftModResults");
    if (!box) return;
    box.dataset.loaded = "1";
    if (modSource === "installed") {
      renderInstalledMods();
      return;
    }
    const query = $("craftModSearch")?.value?.trim() || "";
    const type = $("craftModType")?.value || "mod";
    const loader = $("craftModLoader")?.value || "all";
    box.innerHTML = `<div style="padding:20px;text-align:center;color:var(--craft-muted);font-size:13px">Searching ${modSource === "curseforge" ? "CurseForge" : "Modrinth"}...</div>`;

    let res = null;
    const n = native();
    if (n && n.craftModSearch) {
      res = await n.craftModSearch({ query, source: modSource, type, version: modVersionFilter, loader, limit: 20 });
    } else if (modSource === "curseforge") {
      try {
        const classId = type === "modpack" ? 4471 : type === "resourcepack" ? 12 : type === "shader" ? 6552 : 6;
        const p = new URLSearchParams({ gameId: "432", classId: String(classId), pageSize: "20", sortField: query ? "1" : "2", sortOrder: "desc" });
        if (query) p.set("searchFilter", query);
        if (modVersionFilter !== "all") p.set("gameVersion", modVersionFilter);
        if (loader !== "all") {
          const lid = loader === "forge" ? "1" : loader === "fabric" ? "4" : loader === "quilt" ? "5" : loader === "neoforge" ? "6" : "";
          if (lid) p.set("modLoaderType", lid);
        }
        const r = await fetch("https://api.curse.tools/v1/cf/mods/search?" + p.toString());
        const d = await r.json();
        res = {
          ok: true,
          hits: (d.data || []).map((m) => ({
            id: String(m.id), slug: m.slug || String(m.id), title: m.name, description: m.summary || "",
            author: (m.authors && m.authors[0] && m.authors[0].name) || "Unknown", downloads: m.downloadCount || 0,
            icon_url: (m.logo && m.logo.thumbnailUrl) || "", project_type: type, source: "curseforge",
            url: (m.links && m.links.websiteUrl) || `https://www.curseforge.com/minecraft/mc-mods/${m.slug || m.id}`,
          })),
        };
      } catch (e) {
        res = { ok: false, error: String(e.message || e), hits: [] };
      }
    } else {
      // Web / mobile fallback for Modrinth
      try {
        const facets = [[`project_type:${type}`]];
        if (modVersionFilter !== "all") facets.push([`versions:${modVersionFilter}`]);
        if (loader !== "all" && (type === "mod" || type === "modpack")) facets.push([`categories:${loader}`]);
        const p = new URLSearchParams({ query, limit: "20", index: query ? "relevance" : "downloads", facets: JSON.stringify(facets) });
        const r = await fetch("https://api.modrinth.com/v2/search?" + p.toString());
        const d = await r.json();
        res = {
          ok: true,
          hits: (d.hits || []).map((h) => ({
            id: h.project_id, slug: h.slug, title: h.title, description: h.description || "",
            author: h.author || "Unknown", downloads: h.downloads || 0, icon_url: h.icon_url || "",
            project_type: h.project_type || type, source: "modrinth", url: `https://modrinth.com/${h.project_type || "mod"}/${h.slug}`,
          })),
        };
      } catch (e) {
        res = { ok: false, error: String(e.message || e), hits: [] };
      }
    }

    box.innerHTML = "";
    if (!res || !res.ok) {
      box.innerHTML = `<div style="padding:20px;text-align:center;color:#fca5a5;font-size:13px">${esc(res?.error || "Search failed.")}</div>`;
      return;
    }
    if (!res.hits.length) {
      box.innerHTML = `<div style="padding:20px;text-align:center;color:var(--craft-muted);font-size:13px">No results found. Try a different query or version filter.</div>`;
      return;
    }

    res.hits.forEach((h) => {
      const card = document.createElement("div");
      card.className = "craft-mod-card";
      const iconHtml = h.icon_url ? `<img class="craft-mod-icon" src="${esc(h.icon_url)}" alt="">` : `<div class="craft-mod-icon"></div>`;
      card.innerHTML = `
        ${iconHtml}
        <div class="craft-mod-info">
          <div class="craft-mod-title">${esc(h.title)} <span class="badge">${esc(h.source)}</span></div>
          <div class="craft-mod-desc">${esc(h.description)}</div>
          <div class="craft-mod-meta"><span>by ${esc(h.author)}</span><span>${fmtNum(h.downloads)} downloads</span></div>
        </div>`;
      const btn = document.createElement("button");
      btn.className = "craft-btn";
      btn.textContent = "Install";
      btn.onclick = async () => {
        if (!native()?.craftModInstall) {
          btn.disabled = true;
          btn.textContent = "Downloading...";
          try {
            const ver = modVersionFilter !== "all" ? modVersionFilter : selectedVersion;
            let fileUrl = "", fileName = `${h.slug || h.id}.jar`;
            if (h.source === "modrinth") {
              const vp = new URLSearchParams();
              if (ver) vp.set("game_versions", JSON.stringify([ver]));
              if (loader !== "all" && (type === "mod" || type === "modpack")) vp.set("loaders", JSON.stringify([loader]));
              let vlist = await (await fetch(`https://api.modrinth.com/v2/project/${encodeURIComponent(h.id)}/version?` + vp.toString())).json();
              if (!Array.isArray(vlist) || !vlist.length) {
                vlist = await (await fetch(`https://api.modrinth.com/v2/project/${encodeURIComponent(h.id)}/version`)).json();
              }
              const chosen = Array.isArray(vlist) ? vlist[0] : null;
              const file = chosen && ((chosen.files || []).find((f) => f.primary) || (chosen.files || [])[0]);
              if (file && file.url) { fileUrl = file.url; fileName = file.filename || fileName; }
            } else if (h.source === "curseforge") {
              const cf = await (await fetch(`https://api.curse.tools/v1/cf/mods/${encodeURIComponent(h.id)}/files`)).json();
              const files = cf.data || [];
              const chosen = (ver ? files.find((f) => (f.gameVersions || []).includes(ver)) : null) || files[0];
              if (chosen && chosen.downloadUrl) { fileUrl = chosen.downloadUrl; fileName = chosen.fileName || fileName; }
            }
            if (!fileUrl) throw new Error("Direct download unavailable");
            triggerFileDownload(fileUrl, fileName);
            const cur = readMobileMods().filter((x) => x.filename !== fileName);
            cur.unshift({ id: h.id, title: h.title, filename: fileName, source: h.source, url: fileUrl });
            writeMobileMods(cur);
            btn.textContent = "Installed";
            log(`Downloaded ${fileName}`);
            await refreshMods();
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "Install";
            log(`Download failed: ${err.message || err}`);
          }
          return;
        }
        btn.disabled = true;
        btn.textContent = "Installing...";
        const r = await native().craftModInstall({
          id: h.id, source: h.source, type: h.project_type || type,
          version: modVersionFilter !== "all" ? modVersionFilter : selectedVersion,
          loader, modsDir: settings.modsDir, instanceDir: settings.instanceDir || "",
        });
        if (r && r.ok) {
          btn.textContent = "Installed";
          log(`Installed ${r.filename} -> ${r.dir}`);
          await refreshMods();
        } else {
          btn.disabled = false;
          btn.textContent = "Install";
          log(`Mod install failed: ${r?.error || "unknown"}`);
        }
      };
      card.appendChild(btn);
      box.appendChild(card);
    });
  }

  async function refreshAccounts() {
    const n = native();
    if (n && n.craftListAccounts) {
      try { accounts = await n.craftListAccounts(); } catch { accounts = []; }
    } else {
      try { accounts = JSON.parse(localStorage.getItem("capri-craft-accounts-web") || "[]"); } catch { accounts = []; }
    }
    renderModalAccounts();
    updateSummaryUI();
  }

  function renderModalAccounts() {
    const box = $("craftModalAccounts");
    if (!box) return;
    box.innerHTML = "";
    if (!accounts.length) {
      box.innerHTML = `<div style="font-size:12px;color:var(--craft-muted);padding:8px 0">No saved accounts yet. Sign in below.</div>`;
      return;
    }
    const active = getActiveAccount();
    accounts.forEach((a) => {
      const row = document.createElement("div");
      row.className = "craft-server-item";
      const isAct = active && active.id === a.id;
      row.innerHTML = `
        <div class="craft-server-info">
          <div class="craft-server-name">${esc(a.name)} ${isAct ? '<span class="badge inst">Active</span>' : ""}</div>
          <div class="craft-server-meta">${a.type === "microsoft" ? "Microsoft Account" : "Offline Profile"}</div>
        </div>`;
      const actions = document.createElement("div");
      actions.style.display = "flex";
      actions.style.gap = "6px";
      if (!isAct) {
        const useBtn = document.createElement("button");
        useBtn.className = "craft-btn secondary";
        useBtn.textContent = "Use";
        useBtn.style.padding = "5px 10px";
        useBtn.onclick = () => {
          settings.accountId = a.id;
          saveSettings();
          renderModalAccounts();
          updateSummaryUI();
        };
        actions.appendChild(useBtn);
      }
      const delBtn = document.createElement("button");
      delBtn.className = "craft-btn danger";
      delBtn.textContent = "Remove";
      delBtn.style.padding = "5px 10px";
      delBtn.onclick = async () => {
        if (native()?.craftRemoveAccount) await native().craftRemoveAccount(a.id);
        else {
          accounts = accounts.filter((x) => x.id !== a.id);
          localStorage.setItem("capri-craft-accounts-web", JSON.stringify(accounts));
        }
        await refreshAccounts();
      };
      actions.appendChild(delBtn);
      row.appendChild(actions);
      box.appendChild(row);
    });
  }

  async function startMicrosoftLogin() {
    const n = native();
    const flow = $("craftMsFlowBox");
    const status = $("craftMsStatus");
    const codeEl = $("craftMsCode");
    if (!n || !n.mcMsDeviceCode) {
      if (flow) flow.classList.remove("hidden");
      if (codeEl) codeEl.textContent = "DESKTOP";
      if (status) status.textContent = "Microsoft sign-in requires the Capri Desktop app.";
      return;
    }
    if (flow) flow.classList.remove("hidden");
    if (status) status.textContent = "Requesting Microsoft device code...";
    try {
      const r = await n.mcMsDeviceCode();
      if (!r || r.error || !r.user_code) {
        if (status) status.textContent = r?.error_description || r?.error || "Failed to start Microsoft sign-in.";
        return;
      }
      if (codeEl) codeEl.textContent = r.user_code;
      if ($("craftMsOpenLink")) $("craftMsOpenLink").href = r.verification_uri || "https://www.microsoft.com/link";
      if (status) status.textContent = `Enter code ${r.user_code} at microsoft.com/link — waiting for confirmation...`;
      const interval = (r.interval || 5) * 1000;
      const expires = Date.now() + (r.expires_in || 900) * 1000;
      while (Date.now() < expires) {
        await new Promise((res) => setTimeout(res, interval));
        const p = await n.mcMsPoll(r.device_code);
        if (p && p.ok) {
          if (status) status.textContent = `Signed in as ${p.account?.name || "Player"}!`;
          settings.accountId = p.account?.id || "";
          saveSettings();
          await refreshAccounts();
          log(`Signed in with Microsoft as ${p.account?.name}`);
          return;
        }
        if (p && p.error && p.error !== "authorization_pending") {
          if (status) status.textContent = `Error: ${p.error_description || p.error}`;
          return;
        }
      }
      if (status) status.textContent = "Code expired. Click Continue with Microsoft to try again.";
    } catch (e) {
      if (status) status.textContent = "Error: " + (e.message || e);
    }
  }

  async function addOfflineAccount() {
    const name = $("craftOfflineName")?.value?.trim();
    if (!name) return;
    const acc = { name, type: "offline", skin: pendingOfflineSkin };
    if (native()?.craftAddAccount) {
      const created = await native().craftAddAccount(acc);
      settings.accountId = created?.id || "";
    } else {
      const entry = { ...acc, id: String(Date.now()) };
      accounts.push(entry);
      localStorage.setItem("capri-craft-accounts-web", JSON.stringify(accounts));
      settings.accountId = entry.id;
    }
    saveSettings();
    pendingOfflineSkin = "";
    if ($("craftOfflineName")) $("craftOfflineName").value = "";
    if ($("craftSkinStatus")) $("craftSkinStatus").textContent = "";
    await refreshAccounts();
    log(`Active offline profile: ${name}`);
  }

  async function adaptToDevice() {
    log("Detecting hardware for optimal settings...");
    let hw = null;
    if (native()?.mcHardware) {
      try { hw = await native().mcHardware(); } catch {}
    }
    if (!hw) {
      hw = {
        cpu: navigator.platform || "Browser Device",
        cores: navigator.hardwareConcurrency || 4,
        ram: navigator.deviceMemory || 8,
        freeRam: Math.round((navigator.deviceMemory || 8) * 0.6),
        platform: navigator.platform || "web",
        javaPath: settings.javaPath || "java",
      };
    }
    hardware = hw;
    const recRam = Math.min(Math.max(2048, Math.round((hw.ram || 8) * 0.5 * 1024)), 8192);
    settings.ram = recRam;
    if (hw.javaPath && hw.javaPath !== "java") settings.javaPath = hw.javaPath;
    saveSettings();

    if ($("craftRam")) $("craftRam").value = recRam;
    if ($("craftRamRange")) $("craftRamRange").value = recRam;
    if ($("craftJava")) $("craftJava").value = settings.javaPath;
    if ($("craftHw")) {
      $("craftHw").innerHTML = `
        <div class="craft-stat"><span class="label">CPU</span><span class="value">${esc(hw.cpu)} (${hw.cores} cores)</span></div>
        <div class="craft-stat"><span class="label">Memory</span><span class="value">${hw.ram} GB total (${hw.freeRam} GB free)</span></div>
        <div class="craft-stat"><span class="label">Recommended RAM</span><span class="value">${recRam} MB</span></div>
        <div class="craft-stat"><span class="label">Java</span><span class="value">${esc(settings.javaPath)}</span></div>`;
    }
    updateSummaryUI();
    log(`Adapted to device: ${hw.cores} cores, ${hw.ram} GB RAM -> allocated ${recRam} MB.`);
  }

  async function installVersion(ver) {
    const v = ver || selectedVersion;
    if (!v) { log("Select a version first."); return false; }
    const n = native();
    $("craftProgressWrap")?.classList.remove("hidden");
    if ($("craftProgressBar")) $("craftProgressBar").style.width = "5%";
    if ($("craftProgressText")) $("craftProgressText").textContent = "5%";
    if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = `Installing ${v}...`;
    log(`Installing Minecraft ${v}...`);

    if (!n || !n.mcInstallVersion) {
      try {
        const m = await (await fetch("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json")).json();
        if (launchCancelled) return false;
        const entry = (m.versions || []).find((x) => x.id === v);
        if (!entry) throw new Error(`Version ${v} not found in Mojang manifest.`);
        if ($("craftProgressBar")) $("craftProgressBar").style.width = "45%";
        if ($("craftProgressText")) $("craftProgressText").textContent = "45%";
        const vjson = await (await fetch(entry.url)).json();
        if (launchCancelled) return false;
        if ($("craftProgressBar")) $("craftProgressBar").style.width = "85%";
        if ($("craftProgressText")) $("craftProgressText").textContent = "85%";
        const cur = readMobileVersions().filter((x) => x.id !== v);
        cur.unshift({
          id: v,
          source: "mobile",
          loader: "Vanilla",
          clientUrl: vjson?.downloads?.client?.url || "",
          javaMajor: vjson?.javaVersion?.majorVersion || 21,
        });
        writeMobileVersions(cur);
        if ($("craftProgressBar")) $("craftProgressBar").style.width = "100%";
        if ($("craftProgressText")) $("craftProgressText").textContent = "100%";
        if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = `Installed ${v}`;
        log(`Installed Minecraft ${v} on device.`);
        await refreshVersions();
        return true;
      } catch (err) {
        log(`Install failed: ${err.message || err}`);
        if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = "Install failed";
        return false;
      }
    }

    const r = await n.mcInstallVersion(v);
    if (r && r.ok) {
      if ($("craftProgressBar")) $("craftProgressBar").style.width = "100%";
      if ($("craftProgressText")) $("craftProgressText").textContent = "100%";
      log(`Installed ${v}.`);
      await refreshVersions();
      return true;
    }
    log(`Install failed: ${r?.error || "unknown"}`);
    if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = "Install failed";
    return false;
  }

  async function cancelLaunch() {
    if (!isBusy) return;
    launchCancelled = true;
    if ($("craftCancelBtn")) $("craftCancelBtn").disabled = true;
    if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = "Cancelling...";
    try { await native()?.mcCancelLaunch?.(); } catch {}
    $("craftProgressWrap")?.classList.add("hidden");
    $("craftCancelBtn")?.classList.add("hidden");
    if ($("craftCancelBtn")) $("craftCancelBtn").disabled = false;
    if ($("craftPlayBtn")) $("craftPlayBtn").disabled = false;
    if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = "Cancelled";
    isBusy = false;
    log("Launch cancelled.");
  }

  async function launch(serverAddr) {
    if (isBusy) return;
    const v = selectedVersion || settings.version;
    if (!v) { log("Select a version first."); return; }
    const n = native();
    isBusy = true;
    launchCancelled = false;
    if ($("craftPlayBtn")) $("craftPlayBtn").disabled = true;
    $("craftCancelBtn")?.classList.remove("hidden");
    try {
      if (!isVersionInstalled(v)) {
        const ok = await installVersion(v);
        if (!ok || launchCancelled) return;
      }
      if (launchCancelled) return;
      const acc = getActiveAccount();
      if (!n || !n.mcLaunch) {
        if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = `Playing ${v} (Mobile)`;
        log(`Launching ${v} in Mobile Touch HUD (${mods.length} mods, user ${acc ? acc.name : "Player"})...`);
        const touchStatus = $("craftTouchStatus");
        if (touchStatus) touchStatus.textContent = `MC ${v} • ${mods.length} mods`;
        $("craftTouchHud")?.classList.remove("hidden");
        return;
      }
      if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = `Launching ${v}...`;
      log(`Launching ${v} as ${acc ? acc.name : "Player"}...`);
      const r = await n.mcLaunch({
        version: v,
        gameDir: settings.instanceDir || "",
        javaPath: settings.javaPath,
        ram: settings.ram,
        username: acc?.name || "Player",
        uuid: acc?.uuid || "",
        accessToken: acc?.token || "",
        userType: acc?.type === "microsoft" ? "msa" : "legacy",
        server: serverAddr || "",
      });
      if (launchCancelled || (r && r.canceled)) {
        if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = "Cancelled";
        return;
      }
      if (r && r.ok) {
        if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = `Running ${v}`;
        log(`Launched ${v}.`);
      } else {
        if ($("craftLaunchStatus")) $("craftLaunchStatus").textContent = "Launch failed";
        log(`Launch failed: ${r?.error || "unknown"}`);
      }
    } finally {
      isBusy = false;
      if ($("craftPlayBtn")) $("craftPlayBtn").disabled = false;
      $("craftCancelBtn")?.classList.add("hidden");
    }
  }

  async function refreshNews() {
    const box = $("craftNews");
    if (!box) return;
    let entries = [];
    if (native()?.craftNews) {
      try { const r = await native().craftNews(); entries = r?.entries || []; } catch {}
    }
    if (!entries.length) {
      box.innerHTML = `<div style="font-size:12px;color:var(--craft-muted)">Unable to reach Mojang news feed right now.</div>`;
      return;
    }
    box.innerHTML = "";
    entries.slice(0, 3).forEach((e) => {
      const row = document.createElement("div");
      row.className = "craft-news-item";
      row.innerHTML = `
        ${e.image ? `<img class="craft-news-thumb" src="${esc(e.image)}" alt="">` : ""}
        <div class="craft-news-body">
          <div class="craft-news-title">${esc(e.title)}</div>
          <div class="craft-news-date">${esc(e.tag)}${e.date ? " • " + esc(e.date) : ""}</div>
        </div>
        <a class="craft-link-btn" href="${esc(e.readMoreUrl)}" target="_blank" rel="noopener">Read</a>`;
      box.appendChild(row);
    });
  }

  async function renderServers() {
    const homeBox = $("craftQuickServers");
    const fullBox = $("craftServersFullList");
    const renderInto = (box, compact) => {
      if (!box) return;
      box.innerHTML = "";
      if (!servers.length) {
        box.innerHTML = `<div style="font-size:12px;color:var(--craft-muted)">No servers saved. Add one in Servers.</div>`;
        return;
      }
      servers.slice(0, compact ? 3 : 50).forEach((s, idx) => {
        const row = document.createElement("div");
        row.className = "craft-server-item";
        const pingTxt = s.online === true ? `${s.latency}ms • ${s.players?.online ?? 0}/${s.players?.max ?? 0} players` : s.online === false ? "Offline" : "Click Ping";
        row.innerHTML = `
          <div class="craft-server-info">
            <div class="craft-server-name"><span class="craft-dot ${s.online ? "on" : ""}"></span> ${esc(s.name || s.addr)}</div>
            <div class="craft-server-meta">${esc(s.addr)} • ${esc(pingTxt)}</div>
          </div>`;
        const btns = document.createElement("div");
        btns.style.display = "flex";
        btns.style.gap = "6px";
        const conn = document.createElement("button");
        conn.className = "craft-btn";
        conn.textContent = "Join";
        conn.style.padding = "5px 10px";
        conn.style.fontSize = "11.5px";
        conn.onclick = () => launch(s.addr);
        btns.appendChild(conn);
        if (!compact) {
          const del = document.createElement("button");
          del.className = "craft-btn danger";
          del.textContent = "Remove";
          del.style.padding = "5px 10px";
          del.style.fontSize = "11.5px";
          del.onclick = () => { servers.splice(idx, 1); saveServers(); renderServers(); };
          btns.appendChild(del);
        }
        row.appendChild(btns);
        box.appendChild(row);
      });
    };
    renderInto(homeBox, true);
    renderInto(fullBox, false);

    if (native()?.craftPingServer && servers.length) {
      for (const s of servers.slice(0, 5)) {
        try {
          const p = await native().craftPingServer(s.addr);
          s.online = Boolean(p && p.online);
          s.latency = p?.latency || 0;
          s.players = p?.players || null;
        } catch {}
      }
      renderInto(homeBox, true);
      renderInto(fullBox, false);
    }
  }

  async function refreshSaves() {
    const box = $("craftSavesList");
    if (!box) return;
    if (!native()?.craftListSaves) {
      box.innerHTML = `<div style="font-size:12.5px;color:var(--craft-muted)">Saves listing requires the Capri Desktop app.</div>`;
      return;
    }
    const saves = await native().craftListSaves();
    box.innerHTML = "";
    if (!saves.length) {
      box.innerHTML = `<div style="font-size:12.5px;color:var(--craft-muted)">No worlds found yet. Launch Minecraft and create a world!</div>`;
      return;
    }
    saves.forEach((w) => {
      const row = document.createElement("div");
      row.className = "craft-server-item";
      row.style.marginBottom = "6px";
      row.innerHTML = `
        <div class="craft-server-info">
          <div class="craft-server-name">${esc(w.name)}</div>
          <div class="craft-server-meta">${esc(w.source)} • Updated ${new Date(w.modified).toLocaleDateString()}</div>
        </div>`;
      box.appendChild(row);
    });
  }

  function open() {
    const screen = $("craftScreen");
    if (screen) { screen.classList.add("open"); screen.style.display = "flex"; }
    applyDesign();
    if ($("craftJava")) $("craftJava").value = settings.javaPath;
    if ($("craftRam")) $("craftRam").value = settings.ram;
    if ($("craftRamRange")) $("craftRamRange").value = settings.ram;
    if ($("craftModsDir")) $("craftModsDir").value = settings.modsDir;
    renderModVersionChips();
    renderCraftInstances();
    refreshVersions();
    refreshMods();
    refreshAccounts();
    refreshNews();
    renderServers();
  }

  function close() {
    const screen = $("craftScreen");
    if (screen) { screen.classList.remove("open"); screen.style.display = "none"; }
    saveSettings();
  }

  function wire() {
    document.querySelectorAll(".craft-navbtn").forEach((b) => b.addEventListener("click", () => showPage(b.dataset.page)));
    $("craftCloseBtn")?.addEventListener("click", close);
    $("craftPlayBtn")?.addEventListener("click", () => launch());
    $("craftCancelBtn")?.addEventListener("click", cancelLaunch);
    $("craftInstanceSettingsBtn")?.addEventListener("click", () => showPage("settings"));
    $("craftManageServersBtn")?.addEventListener("click", () => showPage("servers"));
    $("craftOpenFolderBtn")?.addEventListener("click", () => native()?.craftOpenFolder?.("game"));
    $("craftOpenModsFolderBtn")?.addEventListener("click", () => native()?.craftOpenFolder?.("mods"));
    $("craftOpenSavesBtn")?.addEventListener("click", () => native()?.craftOpenFolder?.("saves"));
    $("craftRefreshSavesBtn")?.addEventListener("click", refreshSaves);
    $("craftRefreshNewsBtn")?.addEventListener("click", refreshNews);
    $("craftClearLogBtn")?.addEventListener("click", () => { if ($("craftLog")) $("craftLog").textContent = ""; });

    // Dropdown next to Play
    $("craftLaunchPickerBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const dd = $("craftLaunchDropdown");
      const openNow = dd?.classList.toggle("hidden") === false;
      $("craftLaunchPickerBtn")?.setAttribute("aria-expanded", openNow ? "true" : "false");
      if (openNow) renderPickerDropdown();
    });
    document.addEventListener("click", (e) => {
      const wrap = $("craftLaunchPickerWrap");
      if (wrap && !wrap.contains(e.target)) {
        $("craftLaunchDropdown")?.classList.add("hidden");
        $("craftLaunchPickerBtn")?.setAttribute("aria-expanded", "false");
      }
    });
    $("craftPickerSearch")?.addEventListener("input", (e) => { pickerFilter = e.target.value; renderPickerDropdown(); });
    document.querySelectorAll("#craftPickerTabs .craft-chip").forEach((c) => {
      c.addEventListener("click", () => {
        pickerTab = c.dataset.tab || "all";
        document.querySelectorAll("#craftPickerTabs .craft-chip").forEach((x) => x.classList.toggle("active", x === c));
        renderPickerDropdown();
      });
    });

    // Instances page
    $("craftVersionSearch")?.addEventListener("input", renderVersionsList);
    $("craftVersionTypeFilter")?.addEventListener("change", renderVersionsList);
    $("craftRefreshVersions")?.addEventListener("click", refreshVersions);
    $("craftInstallBtn")?.addEventListener("click", () => installVersion());
    const chooseFolder = async (inputId) => { const input = $(inputId); const folder = await native()?.craftChooseFolder?.(input?.value || ""); if (folder && input) input.value = folder; };
    $("craftChooseInstancePath")?.addEventListener("click", () => chooseFolder("craftInstancePath"));
    $("craftChooseModsPath")?.addEventListener("click", () => chooseFolder("craftImportModsPath"));
    $("craftImportModsToggle")?.addEventListener("change", (e) => { $("craftImportModsControls").style.display = e.target.checked ? "flex" : "none"; $("craftImportModsList").style.display = e.target.checked ? "block" : "none"; });
    $("craftSearchLocalMods")?.addEventListener("click", browseLocalMods);
    $("craftImportModsSearch")?.addEventListener("keydown", (e) => { if (e.key === "Enter") browseLocalMods(); });
    $("craftNewFolderBtn")?.addEventListener("click", async () => {
      const name = $("craftNewInstanceName")?.value?.trim(); const parent = $("craftInstancePath")?.value?.trim();
      if (!name || !parent) { log("Enter an instance name and choose its parent folder first."); return; }
      const loader = $("craftVersionLoader")?.value || "vanilla";
      const result = await native()?.craftCreateInstanceFolder?.({ name, parent, version: selectedVersion, loader });
      if (!result?.ok) { log(`Could not create instance: ${result?.error || "desktop app required"}`); return; }
      const instance = { name, path: result.path, version: selectedVersion, loader };
      craftInstances = [instance, ...craftInstances.filter((x) => x.path !== instance.path)];
      try { localStorage.setItem("capri-craft-instances-v1", JSON.stringify(craftInstances)); } catch {}
      settings.instanceDir = result.path; settings.modsDir = result.path + "\\mods"; saveSettings(); renderCraftInstances(); refreshMods();
      log(`Created ${loader} instance folder for Minecraft ${selectedVersion}: ${result.path}`);
      if (loader !== "vanilla") {
        log(`Installing ${loader} loader for ${selectedVersion}...`);
        try { const r = await native()?.mcInstallLoader?.({ version: selectedVersion, loader }); log(r && r.ok ? (r.message || "Loader installed.") : "Loader install failed: " + (r && r.error || "unknown")); } catch (e) { log("Loader error: " + (e.message||e)); }
      }
      if ($("craftImportModsToggle")?.checked) await browseLocalMods();
    });
    $("craftNewInstanceBtn")?.addEventListener("click", () => {
      const f = $("craftNewInstanceForm"); if (f) f.style.display = f.style.display === "none" ? "block" : "none";
      const sel = $("craftNewInstanceVersion"); if (sel && !sel.options.length) { versions.forEach(v => { const o=document.createElement("option"); o.value=v.id||v; o.textContent=v.id||v; sel.appendChild(o); }); if (selectedVersion) sel.value = selectedVersion; }
    });
    $("craftNewInstanceCancel")?.addEventListener("click", () => { const f = $("craftNewInstanceForm"); if (f) f.style.display = "none"; });

    $("craftNewInstanceCreate")?.addEventListener("click", async () => {
      const name = $("craftNewInstanceName")?.value?.trim();
      const version = $("craftNewInstanceVersion")?.value || selectedVersion;
      const loader = $("craftNewInstanceLoader")?.value || "vanilla";
      if (!name) { log("Enter an instance name first."); return; }
      const result = await native()?.craftCreateInstanceFolder?.({ name, version, loader });
      if (!result?.ok) { log(`Could not create instance: ${result?.error || "desktop app required"}`); return; }
      const instance = { name, path: result.path, version, loader };
      craftInstances = [instance, ...craftInstances.filter((x) => x.path !== instance.path)];
      try { localStorage.setItem("capri-craft-instances-v1", JSON.stringify(craftInstances)); } catch {}
      settings.instanceDir = result.path; settings.modsDir = result.path.replace(/[\\/]+$/, "") + "\\mods"; saveSettings(); renderCraftInstances(); refreshMods(); updateSummaryUI(); renderPickerDropdown();
      log(`Created ${loader} instance folder for Minecraft ${version}: ${result.path}`);
      if (loader !== "vanilla") {
        log(`Installing ${loader} loader for ${version}...`);
        try { const r = await native()?.mcInstallLoader?.({ version, loader }); log(r && r.ok ? (r.message || "Loader installed.") : "Loader install failed: " + (r && r.error || "unknown")); } catch (e) { log("Loader error: " + (e.message||e)); }
      }
      const f = $("craftNewInstanceForm"); if (f) f.style.display = "none";
    });

    $("craftModsInstanceSelect")?.addEventListener("change", (e) => { settings.instanceDir = e.target.value || ""; settings.modsDir = settings.instanceDir ? settings.instanceDir + "\\mods" : ""; saveSettings(); refreshMods(); });
    $("craftChooseModsTarget")?.addEventListener("click", async () => { const folder = await native()?.craftChooseFolder?.(settings.modsDir); if (folder) { settings.modsDir = folder; settings.instanceDir = ""; saveSettings(); renderCraftInstances(); refreshMods(); } });

    // Mods & Packs page
    document.querySelectorAll("#craftModSourceTabs .craft-chip").forEach((c) => {
      c.addEventListener("click", () => {
        modSource = c.dataset.source || "modrinth";
        document.querySelectorAll("#craftModSourceTabs .craft-chip").forEach((x) => x.classList.toggle("active", x === c));
        const sb = $("craftModSearchBar");
        if (sb) sb.style.display = modSource === "installed" ? "none" : "flex";
        searchMods();
      });
    });
    $("craftModSearchBtn")?.addEventListener("click", searchMods);
    $("craftModSearch")?.addEventListener("keydown", (e) => { if (e.key === "Enter") searchMods(); });
    $("craftModType")?.addEventListener("change", searchMods);
    $("craftModLoader")?.addEventListener("change", searchMods);

    // Servers page
    $("craftServerAddBtn")?.addEventListener("click", () => {
      const addr = $("craftServerAddr")?.value?.trim();
      const name = $("craftServerName")?.value?.trim() || addr;
      if (!addr) return;
      servers.unshift({ name, addr });
      saveServers();
      if ($("craftServerName")) $("craftServerName").value = "";
      if ($("craftServerAddr")) $("craftServerAddr").value = "";
      renderServers();
    });
    $("craftServerConnectBtn")?.addEventListener("click", () => {
      const addr = $("craftServerAddr")?.value?.trim();
      if (addr) launch(addr);
    });

    // Settings & Design
    $("craftJava")?.addEventListener("change", (e) => { settings.javaPath = e.target.value || "java"; saveSettings(); updateSummaryUI(); });
    $("craftRam")?.addEventListener("change", (e) => {
      settings.ram = Math.max(512, Number(e.target.value) || 2048);
      if ($("craftRamRange")) $("craftRamRange").value = settings.ram;
      saveSettings(); updateSummaryUI();
    });
    $("craftRamRange")?.addEventListener("input", (e) => {
      settings.ram = Number(e.target.value) || 2048;
      if ($("craftRam")) $("craftRam").value = settings.ram;
      saveSettings(); updateSummaryUI();
    });
    $("craftModsDir")?.addEventListener("change", (e) => { settings.modsDir = e.target.value; saveSettings(); refreshMods(); });
    $("craftAdaptBtn")?.addEventListener("click", adaptToDevice);

    document.querySelectorAll(".craft-preset").forEach((b) => {
      b.addEventListener("click", () => {
        const p = PRESETS[b.dataset.preset];
        if (!p) return;
        settings.design.preset = b.dataset.preset;
        settings.design.c1 = p.c1;
        settings.design.c2 = p.c2;
        saveSettings();
        applyDesign();
      });
    });
    $("craftColor1")?.addEventListener("input", (e) => { settings.design.preset = "custom"; settings.design.c1 = e.target.value; saveSettings(); applyDesign(); });
    $("craftColor2")?.addEventListener("input", (e) => { settings.design.preset = "custom"; settings.design.c2 = e.target.value; saveSettings(); applyDesign(); });
    $("craftGlowRange")?.addEventListener("input", (e) => { settings.design.glow = Number(e.target.value); saveSettings(); applyDesign(); });
    $("craftGlassToggle")?.addEventListener("change", (e) => { settings.design.glass = e.target.checked; saveSettings(); applyDesign(); });
    $("craftResetDesignBtn")?.addEventListener("click", () => {
      settings.design = { preset: "emerald", c1: "#10b981", c2: "#06b6d4", glow: 75, glass: true };
      saveSettings(); applyDesign();
    });

    // Centered Account Modal
    const openModal = () => { $("craftAccountModal")?.classList.remove("hidden"); renderModalAccounts(); };
    const closeModal = () => { $("craftAccountModal")?.classList.add("hidden"); };
    $("craftSwitchAccount")?.addEventListener("click", (e) => { e.stopPropagation(); openModal(); });
    $("craftAccountCard")?.addEventListener("click", openModal);
    $("craftModalCloseBtn")?.addEventListener("click", closeModal);
    $("craftAccountModal")?.addEventListener("click", (e) => { if (e.target === $("craftAccountModal")) closeModal(); });
    $("craftMsAccountBtn")?.addEventListener("click", startMicrosoftLogin);
    $("craftMsCopyBtn")?.addEventListener("click", () => {
      const code = $("craftMsCode")?.textContent || "";
      if (code && navigator.clipboard) navigator.clipboard.writeText(code);
    });
    $("craftOfflineAccountBtn")?.addEventListener("click", addOfflineAccount);
    $("craftSkinPickBtn")?.addEventListener("click", () => $("craftSkinFile")?.click());
    $("craftSkinFile")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        pendingOfflineSkin = String(reader.result || "");
        if ($("craftSkinStatus")) $("craftSkinStatus").textContent = file.name;
      };
      reader.readAsDataURL(file);
    });

    native()?.onCraftInstallProgress?.((d) => {
      if (!d) return;
      $("craftProgressWrap")?.classList.remove("hidden");
      if ($("craftProgressBar")) $("craftProgressBar").style.width = `${d.pct || 0}%`;
      if ($("craftProgressText")) $("craftProgressText").textContent = `${d.pct || 0}%`;
      if ($("craftLaunchStatus") && d.stage) $("craftLaunchStatus").textContent = d.stage;
    });
    native()?.onCraftGameLog?.((line) => {
      if (line) log("[MC] " + line);
    });

    // Mobile Touch Controls HUD & Settings
    const applyTouchSettings = () => {
      const t = settings.touch || {};
      const hud = $("craftTouchHud");
      if (hud) {
        hud.style.setProperty("--touch-scale", String((t.scale || 100) / 100));
        hud.style.setProperty("--touch-opacity", String((t.opacity || 85) / 100));
        hud.classList.toggle("claw", t.layout === "claw");
      }
      const stickWrap = $("craftTouchStickZone");
      const dpadWrap = $("craftTouchDpad");
      if (stickWrap) stickWrap.classList.toggle("hidden", t.layout === "dpad");
      if (dpadWrap) dpadWrap.classList.toggle("hidden", t.layout !== "dpad");

      if ($("craftTouchEnable")) $("craftTouchEnable").checked = t.enabled !== false;
      if ($("craftTouchLayout")) $("craftTouchLayout").value = t.layout || "stick";
      if ($("craftTouchScale")) $("craftTouchScale").value = String(t.scale || 100);
      if ($("craftTouchScaleVal")) $("craftTouchScaleVal").textContent = `${t.scale || 100}%`;
      if ($("craftTouchOpacity")) $("craftTouchOpacity").value = String(t.opacity || 85);
      if ($("craftTouchOpacityVal")) $("craftTouchOpacityVal").textContent = `${t.opacity || 85}%`;
      if ($("craftTouchSens")) $("craftTouchSens").value = String(t.sens || 10);
      if ($("craftTouchSensVal")) $("craftTouchSensVal").textContent = `${((t.sens || 10) / 10).toFixed(1)}x`;
    };
    applyTouchSettings();

    const setTouchFeedback = (msg) => {
      const fb = $("craftTouchFeedback");
      if (fb) fb.textContent = msg;
    };
    const openTouchHud = () => {
      applyTouchSettings();
      $("craftTouchHud")?.classList.remove("hidden");
      setTouchFeedback("Mobile Touch Controls Active");
    };
    const closeTouchHud = () => {
      $("craftTouchHud")?.classList.add("hidden");
    };
    $("craftTouchHudBtn")?.addEventListener("click", openTouchHud);
    $("craftOpenTouchHudBtn")?.addEventListener("click", openTouchHud);
    $("craftTouchExitBtn")?.addEventListener("click", closeTouchHud);
    $("craftTouchLayoutCycleBtn")?.addEventListener("click", () => {
      const order = ["stick", "dpad", "claw"];
      const next = order[(order.indexOf(settings.touch.layout) + 1) % order.length];
      settings.touch.layout = next;
      saveSettings();
      applyTouchSettings();
      setTouchFeedback(`Layout: ${next.toUpperCase()}`);
    });

    $("craftTouchEnable")?.addEventListener("change", (e) => { settings.touch.enabled = e.target.checked; saveSettings(); applyTouchSettings(); });
    $("craftTouchLayout")?.addEventListener("change", (e) => { settings.touch.layout = e.target.value; saveSettings(); applyTouchSettings(); });
    $("craftTouchScale")?.addEventListener("input", (e) => { settings.touch.scale = Number(e.target.value) || 100; saveSettings(); applyTouchSettings(); });
    $("craftTouchOpacity")?.addEventListener("input", (e) => { settings.touch.opacity = Number(e.target.value) || 85; saveSettings(); applyTouchSettings(); });
    $("craftTouchSens")?.addEventListener("input", (e) => { settings.touch.sens = Number(e.target.value) || 10; saveSettings(); applyTouchSettings(); });

    // Virtual thumbstick
    const stickBase = $("craftTouchStickBase");
    const stickKnob = $("craftTouchStickKnob");
    if (stickBase && stickKnob) {
      let stickPid = null;
      const updateStick = (clientX, clientY) => {
        const r = stickBase.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const maxR = r.width * 0.36;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
        stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        const dirs = [];
        if (dy < -12) dirs.push("W");
        if (dy > 12) dirs.push("S");
        if (dx < -12) dirs.push("A");
        if (dx > 12) dirs.push("D");
        setTouchFeedback(dirs.length ? `Move: ${dirs.join("+")}` : "Idle");
      };
      stickBase.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        stickPid = e.pointerId;
        stickBase.setPointerCapture?.(e.pointerId);
        updateStick(e.clientX, e.clientY);
      });
      stickBase.addEventListener("pointermove", (e) => {
        if (stickPid === e.pointerId) updateStick(e.clientX, e.clientY);
      });
      const resetStick = (e) => {
        if (stickPid !== e.pointerId) return;
        stickPid = null;
        stickKnob.style.transform = "translate(0, 0)";
        setTouchFeedback("Idle");
      };
      stickBase.addEventListener("pointerup", resetStick);
      stickBase.addEventListener("pointercancel", resetStick);
    }

    // Look drag on stage background
    const lookPad = $("craftTouchLookPad");
    if (lookPad) {
      let lookPid = null, lastX = 0, lastY = 0;
      lookPad.addEventListener("pointerdown", (e) => {
        if (e.target !== lookPad) return;
        lookPid = e.pointerId;
        lastX = e.clientX;
        lastY = e.clientY;
      });
      lookPad.addEventListener("pointermove", (e) => {
        if (lookPid !== e.pointerId) return;
        const sens = (settings.touch?.sens || 10) / 10;
        const dx = Math.round((e.clientX - lastX) * sens);
        const dy = Math.round((e.clientY - lastY) * sens);
        lastX = e.clientX;
        lastY = e.clientY;
        if (dx || dy) setTouchFeedback(`Look: ${dx >= 0 ? "+" : ""}${dx}, ${dy >= 0 ? "+" : ""}${dy}`);
      });
      const endLook = (e) => { if (lookPid === e.pointerId) lookPid = null; };
      lookPad.addEventListener("pointerup", endLook);
      lookPad.addEventListener("pointercancel", endLook);
    }

    // Action & D-Pad buttons + toggles
    document.querySelectorAll("#craftTouchHud [data-mc-key], #craftTouchHud [data-mc-action]").forEach((btn) => {
      const toggleMode = btn.dataset.mcToggle;
      btn.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (toggleMode) {
          const active = btn.classList.toggle("active");
          setTouchFeedback(`${btn.textContent.trim()}: ${active ? "ON" : "OFF"}`);
          return;
        }
        btn.classList.add("active");
        const label = btn.dataset.mcAction || btn.dataset.mcKey || btn.textContent.trim();
        setTouchFeedback(`Action: ${label}`);
      });
      const release = () => { if (!toggleMode) btn.classList.remove("active"); };
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });

    // Hotbar 1-9
    document.querySelectorAll("#craftTouchHotbar .mc-slot").forEach((slot) => {
      slot.addEventListener("click", (e) => {
        e.stopPropagation();
        document.querySelectorAll("#craftTouchHotbar .mc-slot").forEach((s) => s.classList.remove("active"));
        slot.classList.add("active");
        setTouchFeedback(`Hotbar Slot ${slot.dataset.slot}`);
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();

  window.CapriCraft = { open, close, isElectron: Boolean(native()?.isElectron) };
})();
// Add mod to selected folder
function addModToFolder(modId, modName) {
  const inst = $("craftModsInstanceSelect")?.value || "";
  if (!inst) { log("Select a Minecraft instance folder first."); return; }
  const modsDir = inst.replace(/[\\/]+$/, "") + "\\mods";
  const already = document.querySelectorAll(`[data-modid="${modId}"]`).length;
  if (already) { log(modName + " is already in your mods folder."); return; }
  const div = document.createElement("div");
  div.className = "craft-mod-chip";
  div.style.cssText = "display:flex;gap:6px;padding:4px 6px;margin:2px 0;border:1px solid rgba(255,255,255,.1);border-radius:4px;background:rgba(255,255,255,.06);font-size:11px;";
  div.setAttribute("data-modid", modId);
  div.innerHTML = '<span>' + (modName || "Unknown") + '</span><button class="craft-btn secondary craft-btn-small" style="padding:2px 6px;font-size:10px;min-width:24px">+</button>';
  const plusBtn = div.querySelector("button");
  plusBtn.onclick = (e) => { e.stopPropagation(); const action = plusBtn.dataset.action; if (action === "remove") { div.remove(); log(modName + " removed from mods."); } else { addModToFolder(modId, modName); } };
  plusBtn.dataset.action = "add";
  const container = $("craftModResults");
  if (container) container.appendChild(div);
  log(modName + " added to " + inst);
}

function renderModResults(hits) {
  const out = $("craftModResults");
  if (!out) return;
  out.innerHTML = "";
  if (!hits.length) { out.innerHTML = "No results."; return; }
  hits.forEach((h) => {
    const div = document.createElement("div");
    div.className = "craft-mod-result";
    const icon = h.icon_url ? '<img src="' + h.icon_url + '" style="width:32px;height:32px;border-radius:6px;float:left;margin-right:8px">' : '<div style="width:32px;height:32px;background:#333;border-radius:6px;float:left;margin-right:8px"></div>';
    const titleDiv = document.createElement("div");
    titleDiv.style.cssText = "font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;float:left;width:calc(100% - 40px)";
    titleDiv.textContent = h.title || "Unknown";
    const metaDiv = document.createElement("div");
    metaDiv.style.cssText = "font-size:10px;color:#aaa;margin-top:2px;float:left;width:calc(100% - 40px)";
    metaDiv.textContent = (h.author || "") + " · " + (h.downloads || 0) + " downloads";
    const actions = document.createElement("div");
    actions.style.cssText = "clear:both;margin-top:4px";
    const addBtn = document.createElement("button");
    addBtn.className = "craft-btn secondary craft-btn-small"
    addBtn.style.cssText = "padding:2px 6px;font-size:10px;min-width:24px;float:right";
    addBtn.textContent = "+";
    addBtn.onclick = (e) => { e.stopPropagation(); addModToFolder(h.id, h.title); };
    actions.appendChild(addBtn);
    div.appendChild(icon);
    div.appendChild(titleDiv);
    div.appendChild(metaDiv);
    div.appendChild(actions);
    out.appendChild(div);
  });
}


