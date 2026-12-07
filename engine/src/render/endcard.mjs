// Signature anchor end card: abrupt cut to near-black, a small grey kicker, the CTA in clean white type, a small grey
// footer, and the drama sting. ~2 seconds.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import puppeteer from "puppeteer";
import { stingFile } from "../audio/sting.mjs";
import { VIDEO_ARGS } from "./capture.mjs";

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

export async function renderEndCard(card, outFile, t = { width: 1080, height: 1920, fps: 30 }) {
  const dir = path.dirname(outFile); fs.mkdirSync(dir, { recursive: true });
  const png = outFile.replace(/\.mp4$/, ".png");
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: t.width, height: t.height, deviceScaleFactor: 1 });
  // three tiers, centred: KICKER (small, grey, spaced caps) / Main line (large, white, as written; "\n" breaks) / FOOTER
  const W = t.width, main = card.size || 104, small = Math.round(main * 0.44);
  const lines = esc(card.text).split(/\\n|\n/).join("<br>");
  await page.setContent(`<!doctype html><html><head><style>
    body{margin:0;width:${W}px;height:${t.height}px;background:${card.background};display:flex;align-items:center;justify-content:center;
      font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
    .wrap{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:86%}
    .kicker,.footer{font-weight:500;font-size:${small}px;letter-spacing:${Math.round(small * 0.08)}px;text-transform:uppercase;line-height:1.2}
    .kicker{color:${card.kickerColor || "#bdbdbd"};margin-bottom:${Math.round(main * 0.42)}px}
    .footer{color:${card.footerColor || "#8c8c8c"};margin-top:${Math.round(main * 0.5)}px}
    .main{color:${card.color};font-weight:600;font-size:${main}px;line-height:1.14;letter-spacing:-1px}
  </style></head><body><div class="wrap">
    ${card.kicker ? `<div class="kicker">${esc(card.kicker)}</div>` : ""}
    <div class="main">${lines}</div>
    ${card.footer ? `<div class="footer">${esc(card.footer)}</div>` : ""}
  </div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: png });
  await browser.close();
  const audio = card.sting ? ["-i", stingFile(48000)] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"];
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-framerate", String(t.fps), "-i", png, ...audio,
    "-map", "0:v", "-map", "1:a", ...VIDEO_ARGS(t), "-af", "apad", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
    "-t", String(card.duration), "-movflags", "+faststart", outFile], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("end card encode failed");
  return outFile;
}

/** Join same-format pieces without re-encoding video; audio is re-normalised once across the whole episode. */
export function joinPieces(files, outFile, { silent = false } = {}) {
  const list = outFile.replace(/\.mp4$/, ".concat.txt");
  fs.writeFileSync(list, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n") + "\n");
  // silent pieces (memes) keep their silent track as it is; loudnorm has nothing to measure
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "copy",
    ...(silent ? [] : ["-af", "loudnorm=I=-14:TP=-1.5:LRA=11"]), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", outFile], { stdio: "inherit" });
  fs.unlinkSync(list);
  if (r.status !== 0) throw new Error("joining scenes failed");
  return outFile;
}

export function probeDuration(file) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file], { encoding: "utf8" });
  return +(+r.stdout.trim()).toFixed(3);
}
