/* Capri universal auto-save.
   Any app (Cut, Clips/AI, Live, side apps) registers a slot with:
     CapriAutosave.register(name, { capture, restore })
   - capture() returns a JSON-serializable snapshot of current state (or null to skip)
   - restore(data) re-applies a saved snapshot
   The module debounces saves (800ms), flushes on visibilitychange/pagehide/beforeunload,
   and on load restores any saved slot, firing "capri:autosave:restored" with the slot name. */
(function () {
  "use strict";
  const KEY_PREFIX = "capri.autosave.v1.";
  const slots = new Map();
  let saveTimer = 0;
  let lastSavedAt = 0;

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, val); return true; } catch { return false; }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch { /* noop */ }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 800);
  }

  function flush() {
    saveTimer = 0;
    for (const [name, slot] of slots) {
      try {
        const data = typeof slot.capture === "function" ? slot.capture() : null;
        if (data == null) continue;
        safeSet(KEY_PREFIX + name, JSON.stringify({ v: 1, at: Date.now(), data }));
      } catch (e) { /* never break the app on save */ }
    }
    lastSavedAt = Date.now();
  }

  function restoreAll() {
    const restored = [];
    for (const [name, slot] of slots) {
      try {
        const raw = safeGet(KEY_PREFIX + name);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.v !== 1 || parsed.data == null) continue;
        if (typeof slot.restore === "function") {
          const ok = slot.restore(parsed.data);
          if (ok !== false) restored.push(name);
        }
      } catch { /* corrupt snapshot — drop it */ }
    }
    if (restored.length) {
      try { window.dispatchEvent(new CustomEvent("capri:autosave:restored", { detail: { slots: restored } })); } catch { /* noop */ }
    }
    return restored;
  }

  function clearSlot(name) {
    safeRemove(KEY_PREFIX + name);
  }

  const api = {
// Electron session persistence path: main process saves/loads a session token
// that survives app quit / restart. Renderer calls requestSave()/flush(), and
// on app quit the main process writes a snapshot so reopens resume exactly where
// left off.
saveSessionToken: "",
loadSession() {
  try {
    const t = String(this.saveSessionToken);
    if (!t) return;
    const api2 = window.CapriAutosave || {};
    if (api2.restoreAll) api2.restoreAll();
    // also restore dev + cut slots specifically
    if (window.CapriAutosave) {
      window.CapriAutosave.restoreAll();
    }
  } catch { /* corrupt */ }
},
requestSave() { /* will be set below */ },
flush() {
  // build snapshot of all slots
  const snap = {};
  for (const [name, slot] of slots) {
    try {
      const data = typeof slot.capture === "function" ? slot.capture() : null;
      if (data != null) snap[name] = data;
    } catch {}
  }
  // send to main process for persistent storage
  try { window.capriNative?.saveSession(JSON.stringify(snap)); } catch {}
  lastSavedAt = Date.now();
}

    register(name, slot) {
      if (!name || !slot) return;
      slots.set(name, slot);
      // attempt restore for this slot on next microtask if data exists
      return this;
    },
    unregister(name) { slots.delete(name); },
    requestSave() { scheduleSave(); },
    flush,
    restoreAll,
    clearSlot,
    lastSavedAt() { return lastSavedAt; },
    hasSaved(name) { return !!safeGet(KEY_PREFIX + name); },
  };

  // flush on tab hide / close
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("pagehide", flush);
  window.addEventListener("beforeunload", flush);

  // periodic safety net every 30s
  setInterval(() => { if (document.visibilityState === "visible") scheduleSave(); }, 30000);

  window.CapriAutosave = api;
})();
