// Builds Capri's own Java engine glue:
//   - android/app/src/main/assets/engine/capri-probe.jar (Java probe class)
//   - android/app/src/main/jniLibs/<abi>/libcaprijvm.so (JNI launcher glue)
// Run from anywhere; paths are resolved from the repo root.
process.chdir(require("path").join(__dirname, "..", ".."));
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = process.cwd();

function findJdkTool(name) {
  const homes = [
    process.env.JAVA_HOME,
    "C:\\Java\\jdk-21.0.13.1+2",
    "C:\\Program Files\\Android\\Android Studio\\jbr",
  ].filter(Boolean);
  for (const home of homes) {
    const exe = path.join(home, "bin", name + ".exe");
    if (fs.existsSync(exe)) return exe;
    const plain = path.join(home, "bin", name);
    if (fs.existsSync(plain)) return plain;
  }
  return name;
}

function findNdk() {
  const local = process.env.LOCALAPPDATA || "";
  const sdkNdk = path.join(local, "Android", "Sdk", "ndk");
  const candidates = [
    process.env.ANDROID_NDK_HOME,
    process.env.ANDROID_NDK_ROOT,
    path.join(sdkNdk, "r26d"),
    path.join(sdkNdk, "android-ndk-r26d"),
  ].filter(Boolean);
  if (fs.existsSync(sdkNdk)) {
    for (const entry of fs.readdirSync(sdkNdk)) {
      candidates.push(path.join(sdkNdk, entry));
    }
  }
  for (const dir of candidates) {
    const clang = path.join(dir, "toolchains", "llvm", "prebuilt", "windows-x86_64", "bin", "clang.exe");
    if (fs.existsSync(clang)) return { dir, clang };
  }
  throw new Error("Android NDK not found. Set ANDROID_NDK_HOME or install NDK r26d in the SDK.");
}

function buildProbeJar() {
  const javac = findJdkTool("javac");
  const jar = findJdkTool("jar");
  const javaDir = path.join(root, "android", "engine", "java");
  const srcDir = path.join(javaDir, "com", "capri", "engine");
  const srcs = ["CapriProbe.java", "CapriInput.java"].map((f) => path.join(srcDir, f));
  const classes = path.join(root, "android", "engine", "build", "classes");
  fs.rmSync(classes, { recursive: true, force: true });
  fs.mkdirSync(classes, { recursive: true });
  execFileSync(javac, ["-encoding", "UTF-8", "-d", classes, ...srcs], { stdio: "inherit" });
  const assetDir = path.join(root, "android", "app", "src", "main", "assets", "engine");
  fs.mkdirSync(assetDir, { recursive: true });
  const out = path.join(assetDir, "capri-probe.jar");
  execFileSync(jar, ["--create", "--file", out, "-C", classes, "."], { stdio: "inherit" });
  console.log(`engine jar: ${path.relative(root, out)} (${fs.statSync(out).size} bytes)`);

  // Minimal JNI callback bridge required by the bundled Android libglfw.so.
  const bridgeSrcs = [
    path.join(javaDir, "git", "artdeell", "dnbootstrap", "glfw", "GLFW.java"),
    path.join(javaDir, "git", "artdeell", "dnbootstrap", "glfw", "GLFWCursor.java"),
  ];
  const bridgeClasses = path.join(root, "android", "engine", "build", "glfw-bridge-classes");
  fs.rmSync(bridgeClasses, { recursive: true, force: true });
  fs.mkdirSync(bridgeClasses, { recursive: true });
  execFileSync(javac, ["-encoding", "UTF-8", "-d", bridgeClasses, ...bridgeSrcs], { stdio: "inherit" });
  const bridgeOut = path.join(assetDir, "capri-glfw-bridge.jar");
  execFileSync(jar, ["--create", "--file", bridgeOut, "-C", bridgeClasses, "."], { stdio: "inherit" });
  console.log(`engine jar: ${path.relative(root, bridgeOut)} (${fs.statSync(bridgeOut).size} bytes)`);
}

function buildNative() {
  const ndk = findNdk();
  console.log(`NDK: ${ndk.dir}`);
  const prebuiltRoot = path.join(ndk.dir, "toolchains", "llvm", "prebuilt");
  const hostDir = fs.readdirSync(prebuiltRoot).map((name) => path.join(prebuiltRoot, name))
    .find((dir) => fs.existsSync(path.join(dir, "sysroot", "usr", "lib")));
  if (!hostDir) throw new Error(`NDK sysroot libraries not found under ${prebuiltRoot}`);
  const sysrootLib = path.join(hostDir, "sysroot", "usr", "lib");
  const srcs = [
    path.join(root, "android", "engine", "native", "capri_jvm.c"),
    path.join(root, "android", "engine", "native", "capri_egl.c"),
  ];
  const abis = [
    { abi: "arm64-v8a", target: "aarch64-linux-android24", triple: "aarch64-linux-android" },
    { abi: "armeabi-v7a", target: "armv7a-linux-androideabi24", triple: "arm-linux-androideabi" },
    { abi: "x86", target: "i686-linux-android24", triple: "i686-linux-android" },
    { abi: "x86_64", target: "x86_64-linux-android24", triple: "x86_64-linux-android" },
  ];
  for (const { abi, target, triple } of abis) {
    const outDir = path.join(root, "android", "app", "src", "main", "jniLibs", abi);
    fs.mkdirSync(outDir, { recursive: true });
    const libcxx = path.join(sysrootLib, triple, "libc++_shared.so");
    if (!fs.existsSync(libcxx)) throw new Error(`NDK libc++ runtime missing: ${libcxx}`);
    fs.copyFileSync(libcxx, path.join(outDir, "libc++_shared.so"));
    const out = path.join(outDir, "libcaprijvm.so");
    execFileSync(ndk.clang, [
      `--target=${target}`,
      "-shared", "-fPIC", "-O2", "-Wall", "-Wextra", "-Wl,--no-undefined",
      "-o", out, ...srcs,
      "-llog", "-ldl", "-lm", "-landroid", "-lEGL", "-lGLESv2",
    ], { stdio: "inherit" });
    console.log(`native: ${path.relative(root, out)} (${fs.statSync(out).size} bytes)`);

    // Build libcapri_gl3.so wrapper (exports unprefixed GL 3.3 sampler aliases
    // and overrides glXGetProcAddress to fall back to gl4es_* and libGLESv3).
    const gl3Src = path.join(root, "android", "engine", "native", "capri_gl3.c");
    const gl3Out = path.join(outDir, "libcapri_gl3.so");
    if (fs.existsSync(gl3Src) && fs.existsSync(path.join(outDir, "libglshim.so"))) {
      execFileSync(ndk.clang, [
        `--target=${target}`,
        "-shared", "-fPIC", "-O2", "-Wall", "-Wextra", "-Wl,--no-undefined",
        `-L${outDir}`, "-Wl,--no-as-needed",
        "-o", gl3Out, gl3Src,
        "-lglshim", "-llog", "-ldl",
      ], { stdio: "inherit" });
      console.log(`native: ${path.relative(root, gl3Out)} (${fs.statSync(gl3Out).size} bytes)`);
    }
  }
}

function findCmakeTools() {
  const local = process.env.LOCALAPPDATA || "";
  const cmakeBase = path.join(local, "Android", "Sdk", "cmake");
  if (!fs.existsSync(cmakeBase)) return null;
  for (const ver of fs.readdirSync(cmakeBase).sort().reverse()) {
    const bin = path.join(cmakeBase, ver, "bin");
    const cmake = path.join(bin, "cmake.exe");
    const ninja = path.join(bin, "ninja.exe");
    if (fs.existsSync(cmake) && fs.existsSync(ninja)) return { cmake, ninja };
  }
  return null;
}

function buildMojoGlfw(ndkDir) {
  const tools = findCmakeTools();
  const mojoJni = path.join(root, "android", "mojo-engine", "src", "main", "jni");
  if (!tools || !fs.existsSync(mojoJni)) {
    console.log("Skipping Mojo GLFW build (CMake or mojo-engine/jni not found)");
    return;
  }
  const abis = ["arm64-v8a", "armeabi-v7a", "x86", "x86_64"];
  const toolchain = path.join(ndkDir, "build", "cmake", "android.toolchain.cmake");
  for (const abi of abis) {
    const bld = path.join(root, "android", "engine", "build", "mojo-" + abi);
    fs.mkdirSync(bld, { recursive: true });
    execFileSync(tools.cmake, [
      "-S", mojoJni, "-B", bld, "-G", "Ninja",
      `-DCMAKE_MAKE_PROGRAM=${tools.ninja}`,
      `-DCMAKE_TOOLCHAIN_FILE=${toolchain}`,
      `-DANDROID_ABI=${abi}`,
      "-DANDROID_PLATFORM=android-24",
      "-DANDROID_STL=c++_shared",
      "-DCMAKE_BUILD_TYPE=Release",
      "-DCMAKE_C_FLAGS=-include stdbool.h",
    ], { stdio: "inherit" });
    execFileSync(tools.cmake, ["--build", bld, "--target", "mojoexec", "glfw"], { stdio: "inherit" });
    const outDir = path.join(root, "android", "app", "src", "main", "jniLibs", abi);
    fs.mkdirSync(outDir, { recursive: true });
    for (const [sub, name] of [["mojoexec", "libmojoexec.so"], [path.join("glfw", "src"), "libglfw.so"]]) {
      const src = path.join(bld, sub, name);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(outDir, name));
        console.log(`mojo native: ${path.relative(root, path.join(outDir, name))} (${fs.statSync(src).size} bytes)`);
      }
    }
  }
}

function verifyElfAbi(filePath, abi) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 20) throw new Error(`ELF too small (${buf.length} bytes): ${filePath}`);
  if (buf[0] !== 0x7f || buf[1] !== 0x45 || buf[2] !== 0x4c || buf[3] !== 0x46) {
    throw new Error(`Invalid ELF magic header: ${filePath}`);
  }
  const eiClass = buf[4]; // 1 = 32-bit, 2 = 64-bit
  const eMachine = buf.readUInt16LE(18);
  const expected = {
    "arm64-v8a": { cls: 2, machine: 0xb7, label: "ELF64 AArch64" },
    "armeabi-v7a": { cls: 1, machine: 0x28, label: "ELF32 ARM" },
    "x86": { cls: 1, machine: 0x03, label: "ELF32 x86" },
    "x86_64": { cls: 2, machine: 0x3e, label: "ELF64 x86_64" },
  }[abi];
  if (expected && (eiClass !== expected.cls || eMachine !== expected.machine)) {
    throw new Error(
      `ELF ABI mismatch for ${abi} (${filePath}): expected ${expected.label}, got class=${eiClass} machine=0x${eMachine.toString(16)}`
    );
  }
  const sha256 = require("crypto").createHash("sha256").update(buf).digest("hex");
  return sha256;
}

function buildOpenAL(ndkDir) {
  const tools = findCmakeTools();
  if (!tools) {
    console.log("Skipping OpenAL build (CMake/Ninja not found)");
    return;
  }
  const OPENAL_TAG = "1.23.1";
  const OPENAL_COMMIT = "d3875f333fb6abe2f39d82caca329414871ae53b";
  const abis = ["arm64-v8a", "armeabi-v7a", "x86", "x86_64"];
  const missing = abis.filter((abi) => {
    const p = path.join(root, "android", "app", "src", "main", "jniLibs", abi, "libopenal.so");
    if (!fs.existsSync(p)) return true;
    try {
      verifyElfAbi(p, abi);
      return false;
    } catch (err) {
      console.warn(`Rebuilding invalid OpenAL for ${abi}: ${err.message}`);
      return true;
    }
  });
  if (missing.length === 0) {
    console.log("OpenAL already present and ELF-verified for all ABIs");
    return;
  }
  const srcDir = path.join(root, "android", "engine", "build", "openal-soft-src");
  if (!fs.existsSync(path.join(srcDir, "CMakeLists.txt"))) {
    fs.mkdirSync(path.dirname(srcDir), { recursive: true });
    console.log(`Cloning kcat/openal-soft ${OPENAL_TAG}...`);
    execFileSync("git", [
      "clone", "--depth", "1", "--branch", OPENAL_TAG,
      "https://github.com/kcat/openal-soft.git", srcDir,
    ], { stdio: "inherit" });
  }
  const head = execFileSync("git", ["-C", srcDir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (head !== OPENAL_COMMIT) {
    fs.rmSync(srcDir, { recursive: true, force: true });
    throw new Error(
      `openal-soft commit verification failed: expected ${OPENAL_COMMIT} (${OPENAL_TAG}), got ${head}`
    );
  }
  console.log(`openal-soft source verified at commit ${head}`);
  // Quote libopenal.version so paths containing spaces (e.g. "CAPRI AI") don't break ld.lld.
  const cmakeListsPath = path.join(srcDir, "CMakeLists.txt");
  const cmakeLists = fs.readFileSync(cmakeListsPath, "utf8");
  const unquotedFlag = "LINK_FLAGS \" -Wl,--version-script=${OpenAL_SOURCE_DIR}/libopenal.version\")";
  const quotedFlag = "LINK_FLAGS \" -Wl,--version-script=\\\"${OpenAL_SOURCE_DIR}/libopenal.version\\\"\")";
  if (cmakeLists.includes(unquotedFlag)) {
    fs.writeFileSync(cmakeListsPath, cmakeLists.replace(unquotedFlag, quotedFlag), "utf8");
    console.log("Patched openal-soft CMakeLists.txt to quote libopenal.version path");
  }
  const toolchain = path.join(ndkDir, "build", "cmake", "android.toolchain.cmake");
  for (const abi of missing) {
    const bld = path.join(root, "android", "engine", "build", "openal-" + abi);
    fs.mkdirSync(bld, { recursive: true });
    execFileSync(tools.cmake, [
      "-S", srcDir, "-B", bld, "-G", "Ninja",
      `-DCMAKE_MAKE_PROGRAM=${tools.ninja}`,
      `-DCMAKE_TOOLCHAIN_FILE=${toolchain}`,
      `-DANDROID_ABI=${abi}`,
      "-DANDROID_PLATFORM=android-24",
      "-DANDROID_STL=c++_shared",
      "-DCMAKE_BUILD_TYPE=Release",
      "-DLIBTYPE=SHARED",
      "-DALSOFT_UTILS=OFF",
      "-DALSOFT_EXAMPLES=OFF",
      "-DALSOFT_TESTS=OFF",
      "-DALSOFT_INSTALL=OFF",
      "-DALSOFT_BACKEND_OPENSL=ON",
      "-DALSOFT_BACKEND_OBOE=OFF",
      "-DALSOFT_BACKEND_WAVE=OFF",
      "-DALSOFT_REQUIRE_OPENSL=ON",
    ], { stdio: "inherit" });
    execFileSync(tools.cmake, ["--build", bld, "--target", "OpenAL"], { stdio: "inherit" });
    const built = path.join(bld, "libopenal.so");
    if (!fs.existsSync(built)) {
      throw new Error(`OpenAL build finished without libopenal.so for ${abi}: ${built}`);
    }
    const sha256 = verifyElfAbi(built, abi);
    const outDir = path.join(root, "android", "app", "src", "main", "jniLibs", abi);
    fs.mkdirSync(outDir, { recursive: true });
    const dest = path.join(outDir, "libopenal.so");
    fs.copyFileSync(built, dest);
    console.log(`openal native: ${path.relative(root, dest)} (${fs.statSync(dest).size} bytes, sha256=${sha256})`);
  }
}

buildProbeJar();
buildNative();
if (!process.argv.includes("--jvm-only")) {
  const _ndkDir = findNdk().dir;
  buildMojoGlfw(_ndkDir);
  buildOpenAL(_ndkDir);
}
console.log("engine build complete");
