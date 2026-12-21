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
  const srcDir = path.join(root, "android", "engine", "java", "com", "capri", "engine");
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
      "-shared", "-fPIC", "-O2", "-Wall", "-Wextra",
      "-o", out, ...srcs,
      "-llog", "-ldl", "-lm", "-landroid", "-lEGL", "-lGLESv2",
    ], { stdio: "inherit" });
    console.log(`native: ${path.relative(root, out)} (${fs.statSync(out).size} bytes)`);
  }
}

buildProbeJar();
buildNative();
console.log("engine build complete");
