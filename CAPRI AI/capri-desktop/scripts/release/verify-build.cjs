// Verify what actually shipped inside the APK and the packaged exe.
// Run from the repo root regardless of where this file lives.
process.chdir(require("path").join(__dirname, "..", ".."));
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const AdmZip = (() => { try { return require("adm-zip"); } catch { return null; } })();

// The version under test comes from package.json, so this script cannot drift
// out of step with a release bump.
const pkgVersion = JSON.parse(
  fs.readFileSync("package.json", "utf8").replace(/^\uFEFF/, "")
).version;

const apk = process.argv[2] || "android/app/build/outputs/apk/release/app-release.apk";
const exeDir = process.argv[3] || "dist-electron/win-unpacked";
let bad = 0;
const ok = (label, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${extra ? "  " + extra : ""}`);
  if (!cond) bad += 1;
};

function checkText(label, text) {
  const bom = text.charCodeAt(0) === 0xfeff;
  ok(`${label} has no BOM`, !bom);
  return text.replace(/^\uFEFF/, "");
}

// ---- APK ----
if (apk && fs.existsSync(apk)) {
  const aapt = path.join(process.env.LOCALAPPDATA, "Android", "Sdk", "build-tools", "36.0.0", "aapt2.exe");
  try {
    const out = execFileSync(aapt, ["dump", "badging", apk], { encoding: "utf8" });
    const ver = (out.match(/versionName='([^']+)'/) || [])[1];
    const code = (out.match(/versionCode='([^']+)'/) || [])[1];
    ok(`APK versionName is ${pkgVersion}`, ver === pkgVersion, `got ${ver}`);
    // versionCode climbs with every release; read it from gradle rather than
    // pinning a number that goes stale after each bump.
    const gradle = fs.readFileSync("android/app/build.gradle", "utf8");
    const wantCode = (gradle.match(/versionCode\s+(\d+)/) || [])[1];
    ok(`APK versionCode is ${wantCode}`, code === wantCode, `got ${code}`);
  } catch (e) {
    console.log("could not read apk badging: " + e.message);
  }
}

// ---- packaged exe ----
const appRoot = exeDir ? path.join(exeDir, "resources", "app") : "";
if (exeDir && fs.existsSync(exeDir)) {
  const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, "package.json"), "utf8"));
  ok(`packaged app version is ${pkgVersion}`, pkg.version === pkgVersion, `got ${pkg.version}`);

  // ---- server-side modules the app cannot start without ----
// The shipped bundle is built from an allowlist, so a new module that is not
// copied in fails at runtime with a bare import error. Check it here instead.
if (fs.existsSync(exeDir)) {
  for (const f of ["lib/clipping/stt-retry.cjs", "lib/clipping/analysis.cjs", "lib/clipping/scoring.cjs", "lib/clipping/media-analytics.cjs"]) {
    const p = path.join(appRoot, f);
    ok(`packaged ${f} present`, fs.existsSync(p));
  }
  const serverPath = path.join(appRoot, "server.js");
  const scoringPath = path.join(appRoot, "lib", "clipping", "scoring.cjs");
  if (fs.existsSync(scoringPath)) {
    const scoring = fs.readFileSync(scoringPath, "utf8");
    // The reported failure: a long stream's windows all tied on strength, the
    // stable sort broke the tie by timestamp, and the opening 13 minutes of a
    // 204-minute stream used up every slot.
    ok("packaged scoring.cjs spreads windows across the timeline", /function spread\(/.test(scoring));
    ok("packaged scoring.cjs counts speech as evidence", /opts\.hasDialogue\) score \+= 0\.25/.test(scoring));
  }
  if (fs.existsSync(serverPath)) {
    const server = fs.readFileSync(serverPath, "utf8");
    ok("packaged server.js imports the retry policy", /stt-retry\.cjs/.test(server));
    ok("packaged server.js can split a failed chunk", /function splitWav\(/.test(server));
    // The reported failure's two server-side causes: a one-pass relay sweep and
    // an unreadable JSON reply treated as a dead window.
    ok("packaged server.js queues a capped relay", /queueMs/.test(server) && /sweeps >= 4/.test(server));
    ok("packaged server.js retries unreadable JSON", /async function jsonCompletion\(/.test(server));
    ok("packaged server.js does not blame pictures for a cap", /function isRelayCap\(/.test(server));
    // The planner must see timed words, or a word-accurate read looks silent.
    ok("packaged server.js plans from words", /body\.words/.test(server));
    // The propose stage must read the reply wrapper correctly, or its provider,
    // vision note and debug reply are all silently undefined.
    ok("packaged server.js reads the propose reply wrapper", /const reply = out\.out \|\| \{\}/.test(server));
  }
  const devPath = path.join(appRoot, "public", "dev.js");
  if (fs.existsSync(devPath)) {
    const dev = fs.readFileSync(devPath, "utf8");
    ok("packaged dev.js reports an incomplete transcript", /INCOMPLETE TRANSCRIPT/.test(dev));
    ok("packaged dev.js resumes a saved transcript", /openTranscriptCache/.test(dev));
    // The Continue button is the user-facing half of resuming: without these the
    // app would keep its saved regions but give no way to finish them.
    ok("packaged dev.js offers CONTINUE for a stopped run", /function resumeOffer\(/.test(dev));
    ok("packaged dev.js paints the CONTINUE button", /shortsContinue\.classList\.toggle/.test(dev));
    ok("packaged dev.js resumes instead of restarting", /runShorts\(resume = false\)/.test(dev));
    // A finished resumed transcript must say it finished. The reported run put
    // "172 of 236 were not read again" over a transcript that was actually whole.
    ok("packaged dev.js says a resume finished", /FINISHED FROM AN EARLIER RUN/.test(dev));
    ok("packaged dev.js no longer says regions were not read again", !/were not read again/.test(dev));
    ok("packaged dev.js carries the full region count out of a read", /perChunk,\s*\n\s*regions: regions\.length,/.test(dev));
    ok("packaged dev.js has no generic \"unknown error\" fallback", !/\|\| "unknown error"/.test(dev));
    // The studio used to lock itself for the whole session after any run: the
    // `finally` referenced a `ticker` never declared in runShorts, threw, and
    // skipped the release. The Ã— and PICK VIDEOS then did nothing.
    ok("packaged dev.js releases the studio lock", /dev\.shortsBusy = false;/.test(dev));
    ok("packaged dev.js has no undeclared ticker in runShorts", !/if \(ticker\) clearInterval\(ticker\);/.test(dev));
    ok("packaged dev.js removes a video without the lock", /function removeVideo[\s\S]{0,600}?dev\.videos\.splice\(/.test(dev));
    ok("packaged dev.js has the exit action", /function exitToApp\(/.test(dev) && /devExit"\)\.addEventListener\("click", exitToApp\)/.test(dev));
    // A word-accurate read sends timed words and no segments. The planner used to
    // read only `segments`, so a perfect transcript looked like silence and the
    // run ended "nothing postable".
    ok("packaged dev.js sends words to the planner", /words:\s*read\.words/.test(dev));
    ok("packaged dev.js treats a recovered budget pause as a note", /nothing is missing from the transcript/.test(dev));
    ok("packaged dev.js explains nothing-postable", /renderShortsResults\(\[\], false, reports, real, /.test(dev));
    // A stage that broke is not an empty video: the panel has to say which one.
    ok("packaged dev.js tells a broken stage from an empty video", /"analysis stopped early" : "nothing postable"/.test(dev));
    ok("packaged dev.js names the stage in a timeout", /did not answer within \$\{seconds\}s, so it was stopped/.test(dev));
    // The reported failure: a 3.4-hour stream whose transcript was complete ended
    // "nothing postable" because the planner only ever looked at its intro.
    ok("packaged dev.js salvages an empty screening pass", /the screening pass proposed nothing/.test(dev));
    ok("packaged dev.js names the stage that emptied the run", /function explainEmpty/.test(dev));
    // Clipping must not need a coding workspace: the run used to stop with "Open a
    // workspace folder first" and, with one open, wrote its clips into the project.
    ok("packaged dev.js needs no workspace to cut", /async function ensureShortsOutput\(/.test(dev));
    ok("packaged dev.js writes captions into the shorts folder", /D\.writeShorts\(`shorts\/\$\{fileBase\}\.srt`/.test(dev));
    ok("packaged dev.js no longer gates the run on a workspace", !/shortsRun\.disabled = !\(ready && dev\.root\)/.test(dev));
    // A failed MP4 must not discard an approved clip: it stays listed, marked, and
    // retryable without repeating the analysis.
    ok("packaged dev.js keeps a clip whose export failed", /status = "export-failed"/.test(dev));
    ok("packaged dev.js can retry only the export", /RETRY EXPORT/.test(dev) && /async function exportClip\(/.test(dev));
    ok("packaged dev.js records visual provenance", /VISUAL CHECK/.test(dev) && /provenance:\s*pick\.provenance/.test(dev));
    ok("packaged dev.js can force a fresh transcription", /freshTranscript/.test(dev));
    // Tightening the cache identity must not discard a transcript the user already
    // paid for. A v1 doc that matches this exact file is upgraded, not re-read.
    ok("packaged dev.js looks for a v1 transcript before giving up", /D\.sttCacheLegacy\(/.test(dev));
    ok("packaged app.js can hand the screen back", /window\.capriAppResume\s*=/.test(fs.readFileSync(path.join(appRoot, "public", "app.js"), "utf8")));
  }
  const htmlPath = path.join(appRoot, "public", "index.html");
  if (fs.existsSync(htmlPath)) {
    ok("packaged index.html has the CONTINUE button", /id="shortsContinue"/.test(fs.readFileSync(htmlPath, "utf8")));
    // `.ghost` is the app's decorative glitch layer and is display:none !important.
    // A dev button reusing it renders 0x0 and cannot be clicked at all - which is
    // why CLOSE DEV MODE was invisible.
    const html = fs.readFileSync(htmlPath, "utf8");
    ok("packaged index.html keeps the exit button", /id="devExit"/.test(html));
    ok("packaged dev buttons avoid the decorative ghost class",
      !/<button[^>]*class="[^"]*dev-(btn|mini)[^"]*ghost/.test(html));
  }
  const cachePath = path.join(appRoot, "public", "stt-cache.js");
  if (fs.existsSync(cachePath)) {
    const cache = fs.readFileSync(cachePath, "utf8");
    ok("packaged stt-cache.js carries the region matcher", /function find\(/.test(cache));
    // A saved doc must be able to prove it stopped short, or CONTINUE cannot
    // survive an app restart.
    ok("packaged stt-cache.js can tell a partial transcript", /function partial\(/.test(cache) && /function markTotal\(/.test(cache));
    // The cache is keyed on the file's bytes, not its name: path + size could not
    // tell two same-length downloads apart.
    ok("packaged stt-cache.js keys on a content fingerprint", /fingerprint/.test(cache) && /VERSION = 2/.test(cache));
    // Tightening the identity must not throw away a transcript the user already
    // paid for: a v1 doc that provably belongs to this exact file is upgraded.
    ok("packaged stt-cache.js upgrades a v1 transcript", /function upgrade\(doc, ident\)/.test(cache));
  }
  const storePath = path.join(appRoot, "lib", "clipping", "stt-cache-store.cjs");
  if (fs.existsSync(storePath)) {
    const storeSrc = fs.readFileSync(storePath, "utf8");
    ok("packaged cache store writes atomically", /renameSync/.test(storeSrc));
    // The v1 id cannot be re-derived, so an old transcript is found by the video
    // record it carries. Without this the upgrade path could never reach it.
    ok("packaged cache store can find a v1 transcript", /function findLegacy\(dir, want\)/.test(storeSrc));
  } else {
    ok("packaged cache store present", false);
  }
}

for (const f of ["clip-math.js", "stt-cache.js", "dev.js", "app.js", "cut.js", "cut.css", "index.html", "version.json"]) {
    const p = path.join(appRoot, "public", f);
    const exists = fs.existsSync(p);
    ok(`packaged public/${f} present`, exists);
    if (!exists) continue;
    const text = checkText(`packaged public/${f}`, fs.readFileSync(p, "utf8"));
    if (f === "version.json") {
      let parsed = null;
      try { parsed = JSON.parse(text); } catch { /* handled below */ }
      ok("packaged version.json parses (updater can read it)", Boolean(parsed));
      ok(`packaged feed version is ${pkgVersion}`, parsed?.version === pkgVersion, `got ${parsed?.version}`);
      const apkPath = apk && fs.existsSync(apk) ? apk : "android/app/build/outputs/apk/release/app-release.apk";
      if (parsed?.apkSha256 && fs.existsSync(apkPath)) {
        const apkHash = crypto.createHash("sha256").update(fs.readFileSync(apkPath)).digest("hex");
        ok("packaged feed APK hash matches the release APK", parsed.apkSha256 === apkHash,
          `feed ${parsed.apkSha256.slice(0, 12)} actual ${apkHash.slice(0, 12)}`);
      }
    }
    if (f === "index.html") {
      const refs = [...text.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
      const missing = refs
        .filter((r) => !/^https?:/.test(r))
        .map((r) => r.split("?")[0])
        .filter((r) => !fs.existsSync(path.join(appRoot, "public", r)));
      ok("every local script index.html references exists", missing.length === 0, missing.join(", "));
      ok("index.html references clip-math.js", text.includes("clip-math.js"));
    }
    if (f === "clip-math.js") {
      // The sentence-boundary helpers live here, not in dev.js.
      ok("packaged clip-math.js carries the new boundary logic",
        /finishSentence/.test(text) && /trimLeadingTail/.test(text));
    }
    if (f === "dev.js") {
      // dev.js reaches the math through the CapriClipMath bridge.
      ok("packaged dev.js uses the clip-math bridge", /CM\(\)/.test(text) && /CapriClipMath/.test(text));
    }
    if (f === "app.js") {
      ok(`packaged app.js APP_VERSION is ${pkgVersion}`, text.includes(`APP_VERSION = "${pkgVersion}"`));
      try {
        execFileSync(process.execPath, ["--check", p], { stdio: "pipe" });
        ok("packaged app.js has valid JavaScript syntax", true);
      } catch (e) {
        ok("packaged app.js has valid JavaScript syntax", false, String(e.stderr || e.message).split("\n")[1] || "");
      }
    }
    if (f === "index.html") {
      ok(`packaged index.html cache-bust is ${pkgVersion}`, text.includes(`?v=${pkgVersion}`)
        && !/\?v=6\.4\.(15[0-9])/.test(text));
    }
  }
  const packagedCraft = path.join(appRoot, "public", "craft.js");
  if (fs.existsSync(packagedCraft)) {
    try {
      execFileSync(process.execPath, ["--check", packagedCraft], { stdio: "pipe" });
      ok("packaged craft.js has valid JavaScript syntax", true);
    } catch (e) {
      ok("packaged craft.js has valid JavaScript syntax", false);
    }
    const craftSrc = fs.readFileSync(packagedCraft, "utf8");
    ok("packaged craft.js uses Android's native mod/instance bridge",
      /androidMods\(\)/.test(craftSrc) && /device\(\)\.craftModInstall/.test(craftSrc)
      && /device\(\)\.craftCreateInstance/.test(craftSrc)
      && /launchMinecraft\(serverAddr \|\| "", ver, user, activeInstanceName\(\), activeLoader\(\)\)/.test(craftSrc));
  }
  try {
    execFileSync(process.execPath, [path.join(__dirname, "verify-cut.cjs"), appRoot], { stdio: "inherit" });
  } catch {
    ok("packaged Capri Cut passes focused checks", false);
  }
}

// ---- android synced assets ----
const androidPub = path.join(process.cwd(), "android", "app", "src", "main", "assets", "public");
if (fs.existsSync(androidPub)) {
  for (const f of ["index.html", "version.json", "app.js", "cut.js", "cut.css"]) {
    const p = path.join(androidPub, f);
    if (!fs.existsSync(p)) { ok(`android assets ${f} present`, false); continue; }
    const text = checkText(`android assets ${f}`, fs.readFileSync(p, "utf8"));
    if (f === "version.json") {
      const feed = JSON.parse(text);
      ok(`android feed version is ${pkgVersion}`, feed.version === pkgVersion, `got ${feed.version}`);
    }
    if (f === "app.js") {
      ok(`android app.js APP_VERSION is ${pkgVersion}`, text.includes(`APP_VERSION = "${pkgVersion}"`));
      ok("android assets app.js matches desktop public/app.js",
        crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex")
          === crypto.createHash("sha256").update(fs.readFileSync("public/app.js")).digest("hex"));
    }
    if (f === "index.html") {
      ok(`android assets index.html cache-bust is ${pkgVersion}`, text.includes(`?v=${pkgVersion}`)
        && !/\?v=6\.4\.(15[0-9])/.test(text));
    }
    if (f === "cut.js") ok("android card drags release the playhead hit area", text.includes('document.body.classList.add("cut-look-dragging")')
      && text.includes('document.body.classList.remove("cut-look-dragging")'));
    if (f === "cut.css") {
      ok("android playhead line accepts pointer dragging",
        /\.cut-playhead\s*\{[^}]*pointer-events:\s*auto;[^}]*cursor:\s*grab/s.test(text));
      ok("android playhead lets card drops pass through", text.includes("body.cut-look-dragging .cut-playhead")
        && text.includes("body.cut-look-dragging .cut-playhead::before"));
    }
  }
  const androidCraft = path.join(androidPub, "craft.js");
  if (fs.existsSync(androidCraft)) {
    ok("android assets craft.js matches desktop public/craft.js",
      crypto.createHash("sha256").update(fs.readFileSync(androidCraft)).digest("hex")
        === crypto.createHash("sha256").update(fs.readFileSync("public/craft.js")).digest("hex"));
  }
}

// ---- Capri Java engine wiring (no Pojav app) ----
const craftJava = path.join(process.cwd(), "android", "app", "src", "main", "java", "com", "capri", "app", "CapriCraft.java");
if (fs.existsSync(craftJava)) {
  const craftText = fs.readFileSync(craftJava, "utf8");
  ok("CapriCraft downloads from Mojang metadata", /piston-meta\.mojang\.com/.test(craftText) && /version_manifest_v2/.test(craftText));
  ok("CapriCraft launches through CapriGameActivity", /CapriGameActivity\.class/.test(craftText));
  ok("CapriCraft builds a JVM classpath/launch spec", /launchSpec/.test(craftText) && /java\.class\.path/.test(craftText));
}
const manifestText = fs.readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
ok("Android manifest declares CapriGameActivity", manifestText.includes(".CapriGameActivity"));
ok("PojavLauncher is not declared in manifest", !/net\.kdt\.pojavlaunch/i.test(manifestText));
// ---- Capri's own Java engine (Stage 1) ----
const appJavaDir = path.join(process.cwd(), "android", "app", "src", "main", "java", "com", "capri", "app");
for (const f of ["CapriJvm.java", "CapriEngine.java"]) {
  ok(`own engine source ${f} present`, fs.existsSync(path.join(appJavaDir, f)));
}
const engineNative = path.join(process.cwd(), "android", "engine", "native", "capri_jvm.c");
if (fs.existsSync(engineNative)) {
  const c = fs.readFileSync(engineNative, "utf8");
  ok("own engine native glue creates the JVM in-process", /JNI_CreateJavaVM/.test(c));
  ok("own engine native glue does not exec another launcher", !/\b(system|popen|execv|execl)\s*\(/.test(c));
  ok("own engine native glue does not use the old JLI launcher", !/JLI_Launch/.test(c));
} else {
  ok("own engine native glue present", false);
}
const engineAbis = ["arm64-v8a", "armeabi-v7a", "x86", "x86_64"];
const elfAbi = {
  "arm64-v8a": [2, 0xb7],
  "armeabi-v7a": [1, 0x28],
  "x86": [1, 0x03],
  "x86_64": [2, 0x3e],
};
function validElf(file, abi) {
  if (!fs.existsSync(file)) return false;
  const buf = fs.readFileSync(file);
  if (buf.length < 20 || buf[0] !== 0x7f || buf[1] !== 0x45 || buf[2] !== 0x4c || buf[3] !== 0x46) return false;
  const want = elfAbi[abi];
  return buf[4] === want[0] && buf.readUInt16LE(18) === want[1];
}
for (const abi of engineAbis) {
  const so = path.join(process.cwd(), "android", "app", "src", "main", "jniLibs", abi, "libcaprijvm.so");
  ok(`own engine native lib ${abi} present`, fs.existsSync(so) && fs.statSync(so).size > 0);
  const libcxx = path.join(process.cwd(), "android", "app", "src", "main", "jniLibs", abi, "libc++_shared.so");
  ok(`Android C++ runtime ${abi} present`, fs.existsSync(libcxx) && fs.statSync(libcxx).size > 0);
  // LWJGL 3 bundled natives verified in CapriCraft.launchSpec; libopenal.so was
  // missing from the APK and blocked modern Minecraft (Java 25 / LWJGL 3.4.1+).
  for (const name of ["libopenal.so", "libglfw.so", "libgl4es_114.so", "libfreetype.so"]) {
    const nativeSo = path.join(process.cwd(), "android", "app", "src", "main", "jniLibs", abi, name);
    ok(`${name} ${abi} present with matching ELF ABI`, validElf(nativeSo, abi));
  }
}
const engineBuild = fs.readFileSync(path.join(process.cwd(), "scripts", "engine", "build-engine.cjs"), "utf8");
ok("engine build packages NDK libc++ for each Android ABI", /libc\+\+_shared\.so/.test(engineBuild) && /sysrootLib/.test(engineBuild));
const jvmNative = fs.readFileSync(path.join(process.cwd(), "android", "engine", "native", "capri_jvm.c"), "utf8");
ok("JNI preloads libc++ before loading Java 25 libjvm", /preloaded Android C\+\+ runtime/.test(jvmNative) && /dlopen\(libcxx_path/.test(jvmNative));
const eglNative = fs.readFileSync(path.join(process.cwd(), "android", "engine", "native", "capri_egl.c"), "utf8");
const gameActivity = fs.readFileSync(path.join(appJavaDir, "CapriGameActivity.java"), "utf8");
ok("launch panel waits until Minecraft presents its first frame",
  /eglSwapBuffers\(g_display, g_surface\)/.test(eglNative) && /onMinecraftFirstFrame/.test(eglNative) && /onMinecraftFirstFrame\(\)/.test(gameActivity));
const hideLoadingIndex = gameActivity.indexOf("loadingOverlay.setVisibility(View.GONE)");
const launchCallIndex = gameActivity.indexOf("CapriJvm.launch(");
ok("launch progress panel is not hidden before the game starts",
  hideLoadingIndex >= 0 && hideLoadingIndex > launchCallIndex);
ok("launch failures hide the progress bar and show the status message",
  /progressView\.setVisibility\(failed \? View\.GONE : View\.VISIBLE\)/.test(gameActivity)
    && /statusView\.setText\(msg\)/.test(gameActivity));
const probeJar = path.join(process.cwd(), "android", "app", "src", "main", "assets", "engine", "capri-probe.jar");
ok("own engine probe jar present", fs.existsSync(probeJar) && fs.statSync(probeJar).size > 0);
const capriInputSrc = fs.readFileSync(
  path.join(process.cwd(), "android", "engine", "java", "com", "capri", "engine", "CapriInput.java"), "utf8");
ok("LWJGL2 GUI clicks use tapped coordinates instead of (0,0)",
  /putMouseEventWithCoords\.invoke\(null, \(byte\) button, \(byte\) \(down \? 1 : 0\),\s*x, y, 0, System\.nanoTime\(\)\)/.test(capriInputSrc)
  && !/putMouseEventWithCoords\.invoke\(null, \(byte\) button, \(byte\) \(down \? 1 : 0\), 0, 0, 0/.test(capriInputSrc));
const mojoInputSrc = fs.readFileSync(path.join(appJavaDir, "CapriMojoInput.java"), "utf8");
ok("MojoLauncher InGUI/InGame touch processors replace Capri custom touch",
  /InGUIEventProcessor/.test(mojoInputSrc)
  && /InGameEventProcessor/.test(mojoInputSrc)
  && /TapDetector/.test(mojoInputSrc)
  && /LeftClickGesture/.test(mojoInputSrc)
  && /RightClickGesture/.test(mojoInputSrc)
  && /mojoInput\.processTouchEvent\(ev\)/.test(gameActivity));
ok("Capri custom double-tap / direct-tap touch code is deleted",
  !/lastVirtualTapTime/.test(gameActivity)
  && !/fireLeftClickAt/.test(gameActivity)
  && !/directMouseDown/.test(gameActivity)
  && !/longPressRunnable/.test(gameActivity));
ok("Mojo ic_mouse_pointer.webp cursor asset is packaged",
  fs.existsSync(path.join(process.cwd(), "android", "app", "src", "main", "res", "drawable", "ic_mouse_pointer.webp"))
  && /ic_mouse_pointer/.test(gameActivity)
  && /ACTION_HOVER_MOVE/.test(gameActivity));
const bridgeJar = path.join(process.cwd(), "android", "app", "src", "main", "assets", "engine", "capri-glfw-bridge.jar");
ok("own engine GLFW JNI bridge jar present", fs.existsSync(bridgeJar) && fs.statSync(bridgeJar).size > 0);
const glfwJvmNative = fs.readFileSync(path.join(process.cwd(), "android", "engine", "native", "capri_jvm.c"), "utf8");
ok("own engine initializes GLFW JNI bridge before Minecraft starts",
  glfwJvmNative.includes("Java_git_artdeell_dnbootstrap_glfw_GLFW_initialize"));
ok("own engine initializes GLFW bridge on LWJGL3's exact libglfw.so",
  glfwJvmNative.includes("open_game_glfw") && glfwJvmNative.includes("capri_glfw_path"));
ok("own engine configures GL4ES EGL renderer via MojoExec",
  glfwJvmNative.includes("Java_git_artdeell_mojoexec_MojoExec_prepareEgl"));
ok("native glue exports capri_egl_get_native_window and links with --no-undefined",
  eglNative.includes("ANativeWindow *capri_egl_get_native_window(void)")
    && eglNative.includes("capri_glfw_path()")
    && /-Wl,--no-undefined/.test(engineBuild));
const craftTextFull = fs.readFileSync(craftJava, "utf8");
ok("LWJGL3 classpath excludes desktop glibc natives jars",
  craftTextFull.includes('lower.contains("natives-")') && craftTextFull.includes('lower.endsWith("-natives")'));
ok("LWJGL3 native directory matches between installer and game activity",
  gameActivity.includes('new File(CapriCraft.root(getApplicationContext()), "lwjgl3-natives-" + currentVersion)'));
const gradleText = fs.readFileSync(path.join(process.cwd(), "android", "app", "build.gradle"), "utf8");
ok("own engine can unpack xz runtime archives", /org\.tukaani:xz:/.test(gradleText));
const engineJava = path.join(appJavaDir, "CapriEngine.java");
if (fs.existsSync(engineJava)) {
  const src = fs.readFileSync(engineJava, "utf8");
  ok("own engine downloads OpenJDK runtime from the capri-engine release",
    /releases\/download\/capri-engine/.test(src) && /jre-21-universal\.tar\.xz/.test(src));
  ok("own engine selects Java 25 for Minecraft versions that require it",
    /java-25-openjdk/.test(src) && /jre-25-/.test(src) && /required > 21 \? 25 : 21/.test(src));
  ok("Java 25 runtime downloads are pinned and checksum-verified",
    /openjdk-2026\.11\.01-0456/.test(src) && /java25Sha256\(name\)/.test(src));
  ok("own engine unpacks the runtime in app-private storage",
    /XZInputStream/.test(src) && /extractTarXz/.test(src) && /getFilesDir\(\)/.test(src));
  ok("own engine runtime does not depend on PojavManager", !/PojavManager/.test(src));
}
const mainActivityPath = path.join(appJavaDir, "MainActivity.java");
if (fs.existsSync(mainActivityPath)) {
  const src = fs.readFileSync(mainActivityPath, "utf8");
  ok("own engine probe can be triggered from adb intent", /capri_engine_probe/.test(src));
  ok("own engine bridge exposes probe/status", /engineProbe/.test(src) && /engineStatus/.test(src));
  ok("PLAY routes to CapriCraft (no PojavManager)", /CapriCraft\.start/.test(src) && !/PojavManager/.test(src));
  ok("CapriCraft status bridge exposed to web UI", /craftStatus/.test(src) && /launchMinecraft/.test(src));
  ok("Android bridge creates, deletes, lists and installs real mods and instances",
    /craftCreateInstance/.test(src) && /craftDeleteInstance/.test(src)
    && /craftListMods/.test(src) && /craftModInstall/.test(src) && /craftModRemove/.test(src)
    && /launchMinecraft\(String server, String version, String username, String instance, String loader\)/.test(src));
}
const mainCraftSrc = fs.existsSync(craftJava) ? fs.readFileSync(craftJava, "utf8") : "";
ok("CapriCraft uses per-instance game_directory and applies mod loaders",
  /resolveInstanceDir/.test(mainCraftSrc) && /instanceDir\(app, instance\)/.test(mainCraftSrc)
  && /game_directory/.test(mainCraftSrc) && /applyModLoader/.test(mainCraftSrc)
  && /Auto-selected Fabric loader/.test(mainCraftSrc));
const updateCheckerSrc = fs.readFileSync(path.join(appJavaDir, "UpdateChecker.java"), "utf8");
ok("Android updater requires both global feeds to agree before downloading",
  /readFeed\(\)/.test(updateCheckerSrc) && /VERSION_API_URL/.test(updateCheckerSrc)
  && /update feeds disagree/.test(updateCheckerSrc));
const desktopMainSrc = fs.readFileSync(path.join(process.cwd(), "electron", "main.cjs"), "utf8");
ok("Desktop updater waits for both feeds to agree before downloading",
  /feeds disagree/.test(desktopMainSrc) && /UPDATE_FEED_API/.test(desktopMainSrc));
const craftPath = path.join(appJavaDir, "CapriCraft.java");
if (fs.existsSync(craftPath)) {
  const src = fs.readFileSync(craftPath, "utf8");
  ok("CapriCraft passes the version metadata Java requirement to the launcher",
    /optJSONObject\("javaVersion"\)/.test(src) && /javaMajorVersion/.test(src));
  ok("CapriCraft supports both LWJGL 2 and LWJGL 3 (all Minecraft versions)",
    /org\.lwjgl:lwjgl-glfw/.test(src) && /isLwjgl3/.test(src) && /libglfw\.so/.test(src));
  ok("CapriCraft bundles a genuine libopenal.so for LWJGL 3", /libopenal\.so/.test(src));
  ok("CapriCraft reports byte-based end-to-end install progress", /class Band/.test(src) && /FastDownload\.download/.test(src));
  ok("CapriCraft downloads the runtime required by the version (no wasted Java 21)", /ensureRuntime\(app, major/.test(src) && /javaMajorVersion/.test(src));
}
const updatePage = fs.readFileSync(path.join(process.cwd(), "app.js"), "utf8");
const updateBridgePath = path.join(appJavaDir, "MainActivity.java");
const updateBridge = fs.readFileSync(updateBridgePath, "utf8");
ok("Android update flow resumes after Settings or a cancelled installer",
  /resumeNativeInstall/.test(updatePage) && /nativeInstallPending/.test(updatePage));
ok("Android update flow exposes install permission and download state",
  /canInstallUpdate/.test(updateBridge) && /updateDownloadRunning/.test(updateBridge) && /requestUpdateInstallPermission/.test(updateBridge));
const buildBatPath = path.join(process.cwd(), "scripts", "release", "build-apk.bat");
if (fs.existsSync(buildBatPath)) {
  ok("APK build script builds the own engine before gradle",
    /build-engine\.cjs/.test(fs.readFileSync(buildBatPath, "utf8")));
}
if (apk && fs.existsSync(apk)) {
  try {
    const jarTool = fs.existsSync("C:\\Java\\jdk-21.0.13.1+2\\bin\\jar.exe")
      ? "C:\\Java\\jdk-21.0.13.1+2\\bin\\jar.exe" : "jar";
    const entries = execFileSync(jarTool, ["tf", apk], { encoding: "utf8" }).split(/\r?\n/);
    for (const abi of engineAbis) {
      ok(`APK contains libcaprijvm.so for ${abi}`, entries.includes(`lib/${abi}/libcaprijvm.so`));
      ok(`APK contains libc++_shared.so for ${abi}`, entries.includes(`lib/${abi}/libc++_shared.so`));
      for (const name of ["libopenal.so", "libglfw.so", "libgl4es_114.so", "libfreetype.so"]) {
        ok(`APK contains ${name} for ${abi}`, entries.includes(`lib/${abi}/${name}`));
      }
    }
    ok("APK contains the own engine probe jar", entries.includes("assets/engine/capri-probe.jar"));
    ok("APK contains the own engine GLFW JNI bridge jar", entries.includes("assets/engine/capri-glfw-bridge.jar"));
  } catch (e) {
    ok("APK own engine entries readable", false, e.message);
  }
}

console.log(bad === 0 ? "\nALL CHECKS PASSED" : `\n${bad} CHECK(S) FAILED`);
process.exit(bad === 0 ? 0 : 1);
