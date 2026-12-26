# Capri — standing rules

## Release rule (always, no need to be asked twice)

Whenever the user asks to add, fix, or change anything in Capri, finish the
change, verify it, and then **immediately in the same turn** ship a new
version to all users who have Capri installed (not just the local copy):

1. Bump the version: `package.json`, `android/app/build.gradle`
   (`versionName` + `versionCode` + 1), `version.json` + `public/version.json`,
   `APP_VERSION` in `app.js` + `public/app.js`, and the `?v=` cache-bust
   tokens in `index.html` + `public/index.html`
   (`scripts/release/bump-cache.cjs`).
2. Build the APK: `scripts/release/build-apk.bat`
   (cap sync + `assembleRelease`).
3. Run `node scripts/release/update-feed.cjs` so the feed carries the new
   APK hash/size.
4. Build the Windows installer: `npm run build:exe` (electron-builder).
5. Run `node scripts/release/make-sha.cjs` (sha256 sidecars).
6. Run `node scripts/release/verify-build.cjs` — do not publish on failure.
7. Publish the assets to the `capri-v4` GitHub release:
   `node scripts/release/gh-publish.cjs` (dry-run with `--dry` first).
8. Run `node scripts/release/sync-root.cjs`, then commit and push so the
   update feed (GitHub Pages) serves the new version to installed apps.
9. Confirm with `node scripts/release/gh-verify.cjs`.

Never change anything that already works. Keep `capri-desktop/` and
`capri-desktop/public/` in sync for shared front-end files
(`cut.js`, `cut.css`, `index.html`, `app.js`, `version.json`).

## Update log rule

Every Capri release must add an entry to `UPDATE_LOG` in `app.js` and keep
`public/app.js` in sync. Label entries by platform. When a release changes both
PC and Android, put the PC entry immediately above the Android entry.

## Storage rule (always)

Keep this PC's storage lean. Anything regenerable or already safely on
GitHub (published build outputs in dist-electron/, caches, .capri-dev
temp files, android build intermediates) must not pile up locally:
once it is on the GitHub release/repo, delete the local copies. Push
source changes to GitHub promptly so the repo is the backup, not this
disk. Never delete or move the user's own data (projects, media such
as vibe_videos/, recordings) without asking first. Files over GitHub's
100MB per-file limit cannot enter git; use Release assets or ask.

## File management rule (always)

ALL CAPRI FILES AND FOLDERS MUST REMAIN INSIDE THE MAIN CAPRI DIRECTORY
(`CAPRI AI/capri-desktop/` and its subdirectories).

- Never create, extract, download, install, or store Capri-related files
  directly inside Downloads, Desktop, Documents, or other unrelated directories.
- All Capri-generated files, folders, assets, builds, temporary files,
  configuration files, and project resources must be stored inside the
  designated Capri directory or its appropriate subdirectories.
- If an external download is unavoidable, move it into the appropriate
  Capri directory immediately.
- Check existing Capri-related files outside the main directory and safely
  organize them without deleting important user data.
- Apply this rule to every module, installer, updater, build process, and
  future development task.

## Centralized global update rule (always)

ONE centralized update infrastructure serves all Capri users:

- Android APK and Windows EXE are both published from the same release
  process to the `capri-v4` GitHub release.
- The global update metadata lives at
  `https://raw.githubusercontent.com/cp00004/cp00004.github.io/main/capri/version.json`
  and identifies the latest version for each platform with correct download URLs.
- Every Capri installation detects new releases from this single source.
- No update is device-specific; every user gets the same global update.
- The release infrastructure works independently of any connected phone,
  USB, ADB, or screen mirroring.

## Mandatory release procedure (always)

NO UPDATE IS CONSIDERED COMPLETE UNTIL BOTH PLATFORMS HAVE BEEN BUILT,
PUBLISHED, AND VERIFIED.

Mandatory release sequence:

1. Complete the code changes.
2. Build the Android APK (`scripts/release/build-apk.bat`).
3. Build the Windows EXE (`npm run build:exe`).
4. Verify both builds contain the latest source changes.
5. Increment version numbers (package.json, build.gradle versionName +
   versionCode + 1, version.json + public/version.json, APP_VERSION,
   `?v=` cache-bust tokens).
6. Verify package identity and signing (same keystore for every APK).
7. Run `node scripts/release/update-feed.cjs` so the feed carries the new
   APK hash/size.
8. Run `node scripts/release/make-sha.cjs` (sha256 sidecars).
9. Run `node scripts/release/verify-build.cjs` — do not publish on failure.
10. Publish both artifacts to the `capri-v4` GitHub release
    (`node scripts/release/gh-publish.cjs`).
11. Run `node scripts/release/sync-root.cjs` and `node scripts/release/push-feeds.cjs`
    (updates `cp00004/cp00004.github.io/capri/version.json`,
    `cp00004/cp00004.github.io/capri/public/version.json`, and
    `cp00004/capri/version.json` via GitHub API so both PC and old/new APKs
    receive the update — `cp00004/capri` overrides `/capri/` on Pages).
    Then commit and push source changes.
12. Confirm with `node scripts/release/gh-verify.cjs` and verify both live
    `raw.githubusercontent.com` feed URLs return the new version + hash.

Always run `node --check` on modified JS files (`app.js`, `public/app.js`,
`dev.js`, `cut.js`, `craft.js`, `live.js`, `autosave.js`) before building —
a syntax error in `UPDATE_LOG` or `boot()` breaks every button on APK and EXE.

If either platform fails, the release is PARTIALLY FAILED, not successful.
Never silently publish only one platform.

## Phone independence rule (always)

Never depend on a connected phone, USB, ADB, screen mirroring, remote
device access, or physical device presence to build or publish Android
updates. The APK is built locally via Gradle and published to GitHub
Releases. The update feed is served from GitHub Pages.

## No repeated failed publishing rule (always)

Never repeat a failed publishing procedure without first identifying and
correcting the root cause. Investigate build configuration, versioning,
signing keys, release URLs, CDN caching, and update-check logic before
retrying.

## Release testing rule (always)

Every release must be tested against the previous published version:
version comparison must detect the new version as newer, and the public
download URLs must return the correct new artifacts.

## Truthful reporting rule (always)

Report actual results. Never fabricate successful builds, uploads,
deployments, or tests. If something cannot be completed because
credentials, permissions, infrastructure, or external access are missing,
explicitly identify the blocker.

## UI regression testing rule (always)

NO CAPRI BUILD MAY BE CONSIDERED RELEASE-READY UNTIL ALL MAIN INTERFACE
BUTTONS, TABS, NAVIGATION ELEMENTS, AND INTERACTIVE CONTROLS HAVE PASSED
FUNCTIONALITY TESTING ON BOTH ANDROID AND WINDOWS.

Every future update must include UI regression testing. Before shipping:

1. Verify every button is visible and enabled.
2. Trigger each button's actual interaction.
3. Confirm the correct screen, tab, menu, or module appears.
4. Check for runtime errors and JavaScript console output.
5. Confirm the interaction can be repeated without breaking the interface.
6. Test on both Android APK (touchscreen) and Windows EXE (mouse/keyboard).

## Workflow-check rule (always)

Before any release is considered complete, verify the GitHub Actions
workflow run for the publishing commit has `conclusion: success`.

- Check `https://api.github.com/repos/cp00004/capri/actions/runs` for the latest run
- Confirm `conclusion` is `success` (not `failure`, `cancelled`, or `null`)
- Confirm `status` is `completed` (not `in_progress` or `queued`)
- The run must be for the commit that contains the version bump
- If the workflow fails, identify and correct the root cause before retrying
- Never publish only one platform; the workflow verifies both APK and EXE assets are present

