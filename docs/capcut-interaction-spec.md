# Capri Cut — CapCut Desktop interaction specification

Behavioral reference verified against the official CapCut resources
(capcut-desktop-tutorial, how-to-use-capcut, types-of-filmmaking-transitions,
how-to-add-keyframes-in-capcut; CapCut Desktop 9.9.0). Capri keeps its own
identity and data model; only interaction behavior is aligned. Anything not
verified in the references is marked as a Capri extension, not CapCut behavior.

## Workspace (verified)

Four fixed zones: top-left media/tools bin (Media, Audio, Text, Captions,
Effects, Transitions, Filters, Stickers), top-center player (playback,
timecode, ratio, zoom/fit, transform on frame), top-right Inspector, bottom
full-width timeline (Main Track, lanes above/below, Split/Magnet/Snap bar).
Top bar: project name, Settings, Shortcuts, Export.

Capri mapping: left library panes = bin; center preview = player; right
inspector = Inspector; bottom timeline = timeline. Inspector content follows
the timeline selection (clip / text / audio / effect instance / transition /
detached look); with nothing selected it shows project/placeholder content.
Capri deliberately does **not** copy CapCut's quirk where switching selection
type drops inspector sliders — Capri selection is sticky and reliable.

## Per-interaction specification

### Selecting timeline objects
- Click: object becomes selected immediately; inspector switches to that
  object's controls; timeline row highlights it; preview shows it at playhead.
- Data: `state.selected = {kind, id, effectUid?}` only. No project mutation.
- Capri: selection is set on **pointerdown** (not the trailing click, which
  drags/re-renders intermittently swallow). Right-click also selects the exact
  object (instance uid included) before showing the context menu.

### Moving / trimming / resizing
- Drag clip body: move (main-track clips reorder; magnet track closes gaps).
- Drag clip edges: trim in/out (source window follows). Drag effect/look/
  transition edges: resize that instance's range only.
- Snapping (N): edges snap to playhead, neighbours, markers. Capri: snap
  toggle exists; `N` toggles it. Main track is inherently magnetic in Capri
  (starts derive from order), so delete/trim never leaves main-track gaps.
- Data: only the dragged object's start/duration/sourceIn change.

### Split
- CapCut: `Ctrl+B` split selected at playhead; `Ctrl+Shift+B` split all
  unlocked tracks; `B` = blade mode (click slices), `A` = select mode.
- Capri: `Ctrl+B` (and toolbar/menu) split selected at playhead — visual
  splits carry effect instances trimmed by overlap with fresh uids; text and
  audio split with source offsets. Split-all and blade mode are **not**
  implemented (documented gap; Capri has no track-lock system either).

### Ripple trim (CapCut verified)
- `Q` trim left of playhead, `W` trim right of playhead, `Ctrl+Shift+D`
  delete + close gap. Capri implements Q/W for clips, texts, audio, detached
  looks and effect instances; main-track gap closing is inherent.

### Nudge (CapCut verified)
- `Alt+Left/Right` moves the selected object one frame (1/30s). Visual clips
  on the magnetic main track swap with their neighbour. Effect instances,
  transitions, texts, audio and detached looks move by the frame delta,
  clamped to their bounds.

### Effects / filters (stacking, Capri core rule)
- Click a preset in the tray: applies as a **new independent instance** to the
  selected clip (or the clip under the playhead when selection is text/none/
  transition — never a silent no-op). Drag onto timeline/preview: lands at the
  drop point as its own segment (to clip end) with a live ghost segment.
- Hover a preset: preview-tests the look on the player (CapCut-verified for
  transitions; applied to effects/filters too), clears on leave. Right-click
  toggles a locked test preview; Esc clears.
- Multiple copies of the same preset coexist; instances are addressed by uid,
  never by preset id. Inspector stack list edits the selected instance only
  (amount, timing, enable, reorder, duplicate, delete).

### Transitions
- Live at joins between clips; hover previews; drag onto a join or click a
  preset to apply at the selected/playhead join. Duration by dragging the
  marker edges or the inspector slider. Multiple instances per join allowed;
  delete removes one at a time.

### Delete
- `Delete`/`Backspace`, toolbar button, or context menu deletes exactly the
  selected object: a whole clip/text/audio/look, **one** effect instance, or
  **one** transition instance. Selection is cleared; nothing else changes.

### Keyframes (reference)
- CapCut: diamond beside Position/Scale/Rotation/Opacity/Volume in the
  Inspector; click at playhead sets a keyframe at the current value, moving
  playhead + changing the value adds more; `Alt+K` toggles the keyframe panel,
  `Shift+Alt+K` adds, `Alt+J/L` step between diamonds; diamonds drag to retime.
- Capri: **documented gap** — Capri has no keyframe system yet (static
  transform + effect instance timing only). Not faked with dead UI.

### Playback / preview
- `Space` play/pause; `Left/Right` step 0.1s, `Shift+Left/Right` 1s (Capri
  extension of CapCut's 1-frame/5-frame stepping); scrub by dragging the
  playhead/ruler. Preview transform box: drag corners/edges (anchored),
  bottom edge resizes vertically only.

### Keyboard (verified set vs Capri)
Implemented: Ctrl+Z / Ctrl+Shift+Z undo/redo, Ctrl+X/C/V/D/A-clone flows
(Ctrl+X cut, Ctrl+C copy, Ctrl+V paste, Ctrl+D duplicate; Ctrl+A select-all is
a documented gap — Capri is single-selection by design), Ctrl++/Ctrl+- zoom,
Shift+Z fit, Alt+Arrows nudge, N snap toggle, Ctrl+B split, Q/W ripple trim,
Ctrl+Shift+D delete, Ctrl+E export, Ctrl+I import (menu/button), Space,
arrows, Home/End, Delete/Backspace. Not implemented: P magnet toggle (main
track always magnetic), blade mode B/A, M mute (mute button exists),
Alt+K keyframes, Ctrl+T text (button exists), Ctrl+R speed panel (speed
controls exist in inspector), Ctrl+N/O/S project keys (project menu exists).
Every plain-letter key is ignored while typing in a field.

### Save / undo / export
- Capri autosaves the project to local storage on every commit; undo/redo
  history wraps every mutation (drag = one entry). Export (Ctrl+E or button)
  renders MP4 via ffmpeg with the project ratio and instance graph intact.

## Known gaps (tracked, not hidden)
1. Keyframes (diamonds, Alt+K panel) — no Capri keyframe data model yet.
2. Split-all-tracks (Ctrl+Shift+B) and blade mode (B/A).
3. Track locks and multi-select (Ctrl+A).
4. Magnet toggle (P) — main track is always magnetic in Capri by construction.
