// Uploads the OpenJDK runtime component archives to the dedicated
// "capri-engine" GitHub release so Capri's own engine can download them on
// first run without bloating the APK or the git repo.
//
// Usage: node scripts/release/upload-engine.cjs <assets-dir>
process.chdir(require("path").join(__dirname, "..", ".."));
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const OWNER = "cp00004";
const REPO = "capri";
const TAG = "capri-engine";
const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
  console.error("usage: node scripts/release/upload-engine.cjs <assets-dir>");
  process.exit(1);
}

function token() {
  const out = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n", encoding: "utf8",
  });
  const m = out.match(/^password=(.*)$/m);
  return m ? m[1].trim() : "";
}

const H = () => ({
  Authorization: `Bearer ${token()}`,
  "User-Agent": "capri-engine",
  Accept: "application/vnd.github+json",
});

async function getRelease() {
  let r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases/tags/${TAG}`, { headers: H() });
  if (r.status === 404) {
    r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases`, {
      method: "POST",
      headers: { ...H(), "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: TAG,
        name: "Capri Java engine runtime (OpenJDK 21)",
        body: "Open-source OpenJDK 21 Android runtime components downloaded on first run by Capri's own Java engine.",
        prerelease: true,
      }),
    });
  }
  if (!r.ok) throw new Error(`release lookup/create ${r.status}: ${await r.text()}`);
  return r.json();
}

async function main() {
  const rel = await getRelease();
  console.log(`release ${TAG} id=${rel.id}`);
  const listRes = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases/${rel.id}/assets?per_page=100`, { headers: H() });
  const existing = await listRes.json();
  const files = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile()).sort();
  for (const name of files) {
    const file = path.join(dir, name);
    const size = fs.statSync(file).size;
    const same = Array.isArray(existing) ? existing.find((a) => a.name === name) : null;
    if (same) {
      if (same.size === size) {
        console.log(`skip (already uploaded): ${name} (${size} bytes)`);
        continue;
      }
      const del = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases/assets/${same.id}`, {
        method: "DELETE", headers: H(),
      });
      if (!del.ok && del.status !== 204) throw new Error(`delete ${name} failed ${del.status}`);
    }
    console.log(`uploading ${name} (${size} bytes)...`);
    const body = fs.readFileSync(file);
    const up = await fetch(
      `https://uploads.github.com/repos/${OWNER}/${REPO}/releases/${rel.id}/assets?name=${encodeURIComponent(name)}`,
      {
        method: "POST",
        headers: { ...H(), "Content-Type": "application/octet-stream", "Content-Length": String(size) },
        body,
      }
    );
    if (!up.ok) throw new Error(`upload ${name} failed ${up.status}: ${await up.text()}`);
    const j = await up.json();
    console.log(`  -> ${j.browser_download_url}`);
  }
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
