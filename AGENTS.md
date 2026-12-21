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
