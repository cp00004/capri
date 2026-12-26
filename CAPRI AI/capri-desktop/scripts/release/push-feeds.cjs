// Push version.json to BOTH GitHub update feeds so PC and Android (old + new APKs)
// always receive the same version, apkSha256, and apkSize.
// Run from anywhere; uses git credential fill for the GitHub token.
process.chdir(require("path").join(__dirname, "..", ".."));
const fs = require("fs");
const { execFileSync } = require("child_process");

function token() {
  const out = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n",
    encoding: "utf8",
  });
  const m = out.match(/^password=(.*)$/m);
  return m ? m[1].trim() : "";
}

const raw = fs.readFileSync("version.json", "utf8");
const parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
const b64 = Buffer.from(raw, "utf8").toString("base64");
const H = {
  Authorization: `Bearer ${token()}`,
  "User-Agent": "capri-release",
  Accept: "application/vnd.github+json",
  "Content-Type": "application/json",
};

const targets = [
  ["cp00004/cp00004.github.io", "capri/version.json"],
  ["cp00004/cp00004.github.io", "capri/public/version.json"],
  ["cp00004/capri", "version.json"],
];

(async () => {
  for (const [repo, file] of targets) {
    const url = `https://api.github.com/repos/${repo}/contents/${file}`;
    const cur = await fetch(url, { headers: H }).then((r) => r.json());
    if (!cur.sha) {
      throw new Error(`lookup failed for ${repo}/${file}: ${cur.message || JSON.stringify(cur)}`);
    }
    const res = await fetch(url, {
      method: "PUT",
      headers: H,
      body: JSON.stringify({
        message: `chore: update feed to v${parsed.version}`,
        content: b64,
        sha: cur.sha,
      }),
    });
    const out = await res.json();
    if (!res.ok) {
      throw new Error(`PUT failed for ${repo}/${file}: ${res.status} ${out.message || ""}`);
    }
    console.log(`UPDATED ${repo}/${file} -> v${parsed.version} (${out.commit.sha.slice(0, 7)})`);
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
