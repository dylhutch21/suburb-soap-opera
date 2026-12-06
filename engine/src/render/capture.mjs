// Headless deterministic frame capture -> FFmpeg (H.264 + AAC, vertical).
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";
import { startServer } from "../server/serve.mjs";

// staging problems the camera reports while rendering ("camera: no clear cu of kevin at 12.09s; …"): collected per run so
// make.mjs can write them beside the video, where qa.mjs fails the "No blocked close-ups" check
export const stagingWarnings = [];
async function openEngine(epId, { width, height }, extra = "") {
  const server = await startServer(0); // ephemeral port: never clashes with a running preview
  const port = server.address().port;
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-angle=metal", "--disable-background-timer-throttling", "--font-render-hinting=none"],
  });
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (!["error", "warn", "warning"].includes(m.type())) return;
    const t = m.text(); if (t.startsWith("camera: ")) { if (!stagingWarnings.includes(t)) stagingWarnings.push(t); else return; }
    console.log("  [page]", t);
  });
  page.on("pageerror", (e) => console.log("  [page error]", e.message));
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/?ep=${epId}&render=1${extra}`, { waitUntil: "networkidle0" });
  await page.waitForFunction("window.__engine && window.__engine.ready", { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  const close = async () => { await browser.close(); server.close(); };
  return { page, close };
}

/** Render selected timestamps to PNG stills (for visual review). */
export async function renderStills(timeline, times, outDir, { cam, query = "", ext = "png", names } = {}) {
  const { page, close } = await openEngine(timeline.id, timeline, (cam ? `&cam=${cam}` : "") + query);
  fs.mkdirSync(outDir, { recursive: true });
  const files = [];
  for (const t of times) {
    await page.evaluate((f) => window.__engine.renderFrame(f), Math.round(t * timeline.fps));
    const file = path.join(outDir, names?.[files.length] ?? `still_${t.toFixed(2)}.${ext}`);
    await page.screenshot({ path: file, type: ext === "jpg" ? "jpeg" : "png", ...(ext === "jpg" ? { quality: 92 } : {}) });
    files.push(file);
  }
  await close();
  return files;
}

/** Render the full video with audio muxed in. */
/** The exact x264/AAC settings every piece uses, so scenes and the end card join without re-encoding video. */
export const VIDEO_ARGS = (t) => ["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high",
  "-r", String(t.fps), "-vf", `scale=${t.width}:${t.height}:flags=lanczos:in_range=pc:out_range=tv,format=yuv420p`, "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];

export async function renderVideo(timeline, audioFile, outFile, { log = console.log, crf = 18 } = {}) {
  const { page, close } = await openEngine(timeline.id, timeline);
  const frames = Math.round(timeline.duration * timeline.fps);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  // loudnorm turns digital silence into NaN (aac then refuses it): a silent scene (e.g. a 2s establishing hold) is passed through as is
  const buf = fs.readFileSync(audioFile); let silent = true; for (let i = 44; i + 1 < buf.length; i += 2) if (buf.readInt16LE(i) !== 0) { silent = false; break; }
  const ff = spawn("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(timeline.fps), "-c:v", "mjpeg", "-i", "-",
    "-i", audioFile,
    "-map", "0:v", "-map", "1:a",
    ...VIDEO_ARGS(timeline),
    ...(silent ? [] : ["-af", "loudnorm=I=-14:TP=-1.5:LRA=11"]), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
    "-t", timeline.duration.toFixed(3), "-movflags", "+faststart", outFile,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    await page.evaluate((f) => window.__engine.renderFrame(f), i);
    const buf = await page.screenshot({ type: "jpeg", quality: 97, optimizeForSpeed: true });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 30 === 0 || i === frames - 1) log(`  frame ${i + 1}/${frames} (${((Date.now() - t0) / (i + 1)).toFixed(0)} ms/frame)`);
  }
  ff.stdin.end();
  await done;
  await close();
  return outFile;
}
