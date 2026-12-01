// Render square profile-picture / branding stills of the cast.
//   node src/cli/portrait.mjs [presetName ...]   -> output/branding/pfp-<name>.png (+ circle previews sheet)
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import puppeteer from "puppeteer";
import { startServer } from "../server/serve.mjs";
import { paths } from "../config.mjs";
import { PRESETS } from "../branding/pfpPresets.mjs";

const charDir = path.join(paths.root, "characters");
const specs = Object.fromEntries(fs.readdirSync(charDir).filter((f) => f.endsWith(".json")).map((f) => [path.basename(f, ".json"), JSON.parse(fs.readFileSync(path.join(charDir, f), "utf8"))]));
const want = process.argv.slice(2);
const list = Object.entries(PRESETS).filter(([n]) => !want.length || want.includes(n));
const outDir = path.join(paths.root, "output", "branding");
fs.mkdirSync(outDir, { recursive: true });

const server = await startServer(0);
const browser = await puppeteer.launch({ headless: true, args: ["--ignore-gpu-blocklist", "--use-angle=metal", "--font-render-hinting=none"] });
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("  [page]", m.text()); });
page.on("pageerror", (e) => console.log("  [page error]", e.message));
await page.setViewport({ width: 1080, height: 1080, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${server.address().port}/portrait/`, { waitUntil: "networkidle0" });
await page.waitForFunction("window.__portrait && window.__portrait.ready");

const files = [];
for (const [name, preset] of list) {
  await page.evaluate((p, s) => window.__portrait.render(p, s), preset, specs);
  const file = path.join(outDir, `pfp-${name}.png`);
  await page.screenshot({ path: file, type: "png", clip: { x: 0, y: 0, width: 1080, height: 1080 } });
  files.push(file); console.log("✓", path.relative(paths.root, file));
}
await browser.close(); server.close();

// contact sheet: each option masked to a circle (how TikTok / Instagram show it), 360px each
if (files.length) {
  const inputs = files.flatMap((f) => ["-i", f]);
  const cols = Math.min(3, files.length), rows = Math.ceil(files.length / cols);
  const mask = files.map((_, i) => `[${i}:v]scale=360:360,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(X-180,Y-180),178),255,0)'[c${i}]`).join(";");
  const layout = files.map((_, i) => `${(i % cols) * 400 + 20}_${Math.floor(i / cols) * 400 + 20}`).join("|");
  const sheet = path.join(outDir, "pfp-circle-previews.png");
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-f", "lavfi", "-i", `color=c=#f4f1ea:s=${cols * 400}x${rows * 400}`,
    "-filter_complex", `${mask};${files.map((_, i) => `[c${i}]`).join("")}xstack=inputs=${files.length}:layout=${layout}:fill=#f4f1ea[st];[${files.length}:v][st]overlay=0:0:format=auto,format=rgb24`,
    "-frames:v", "1", sheet], { stdio: "inherit" });
  if (r.status === 0) console.log("✓", path.relative(paths.root, sheet));
}
