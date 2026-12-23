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
    // Mirror to main process so a full app quit still has the snapshot.
    try {
      const snap = {};
      for (const [name, slot] of slots) {
        try {
          const d = typeof slot.capture === "function" ? slot.capture() : null;
          if (d != null) snap[name] = d;
        } catch {}
      }
      window.capriNative?.saveSession?.(JSON.stringify(snap));
    } catch { /* browser build */ }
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
    // Also try main-process session snapshot as fallback.
    try {
      const disk = window.capriNative?.loadSession?.();
      if (disk && typeof disk.then === "function") {
        disk.then((t) => {
          try {
            if (!t) return;
            const parsed = JSON.parse(t);
            for (const [name, slot] of slots) {
              if (parsed[name] && typeof slot.restore === "function") {
                slot.restore(parsed[name]);
              }
            }
          } catch { /* noop */ }
        }).catch(() => {});
      }
    } catch { /* browser build */ }
    if (restored.length) {
      try { window.dispatchEvent(new CustomEvent("capri:autosave:restored", { detail: { slots: restored } })); } catch { /* noop */ }
    }
    return restored;
  }

  function clearSlot(name) {
    safeRemove(KEY_PREFIX + name);
  }

  const api = {
    register(name, slot) {
      if (!name || !slot) return;
      slots.set(name, slot);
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

  // periodic safety net every 10s (was 30s — closer to continuous)
  setInterval(() => { if (document.visibilityState === "visible") scheduleSave(); }, 10000);

  window.CapriAutosave = api;
})();
