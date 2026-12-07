#!/usr/bin/env node
// Trailer: cut whole lines out of finished anchor episodes and join them with a beat of black and a low boom between
// each, a "SERIES 1 • TRAILER" pill over everything, and the anchor end card (with the sting) at the end.
//
//   node src/cli/trailer.mjs content/trailer/<id>.json [--test]
//
// A clip is { episode: "<anchor id>", from: "<first line>", to: "<last line>" (optional: defaults to from) }.
// The lines are found in output/anchor/<episode>.srt, so the source episode must be rendered. Cuts land on line
// boundaries: a little before the first word, a little after the last, never into a neighbouring line. Nothing is
// re-voiced or re-rendered: what the audience sees is exactly the finished episode. Test renders go to build/<id>/;
// a full render needs status.script "approved" and goes to output/trailer/.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import puppeteer from "puppeteer";
import { paths } from "../config.mjs";
import { SERIES } from "../series.mjs";
import { renderEndCard, joinPieces, probeDuration } from "../render/endcard.mjs";
import { VIDEO_ARGS } from "../render/capture.mjs";

const args = process.argv.slice(2), file = args.find((a) => !a.startsWith("--")), test = args.includes("--test");
if (!file) { console.error("usage: node src/cli/trailer.mjs content/trailer/<id>.json [--test]"); process.exit(1); }
const item = JSON.parse(fs.readFileSync(file, "utf8"));
if (item.status?.script !== "approved" && !test) { console.error(`✖ status.script is "${item.status?.script}". Full renders need an approved script; use --test.`); process.exit(1); }

const T = { width: 1080, height: 1920, fps: 30 };
const work = path.join(paths.build, item.id), outDir = test ? work : path.join(paths.output, "trailer");
fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${item.id}${test ? "-test" : ""}.mp4`);
const ff = (a) => { const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" }); if (r.status !== 0) throw new Error("ffmpeg failed: " + a.join(" ")); };
const AUDIO = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"];
// the clips are already 1080x1920 BT.709 TV range: same encoder settings as the engine, without its scale filter
const CLIP_V = (() => { const v = VIDEO_ARGS(T), i = v.indexOf("-vf"); return [...v.slice(0, i), ...v.slice(i + 2)]; })();

// --- subtitles -> words with times (each SRT chunk's time is shared by its words)
const ts = (s) => { const [h, m, x] = s.split(":"); return +h * 3600 + +m * 60 + +x.replace(",", "."); };
function srt(ep) {
  const f = path.join(paths.output, "anchor", `${ep}.srt`);
  if (!fs.existsSync(f)) throw new Error(`${ep} has no rendered subtitles (${f}); render the episode first`);
  const chunks = fs.readFileSync(f, "utf8").trim().split(/\n\s*\n/).map((b) => {
    const l = b.split("\n"), [a, z] = l[1].split(" --> ");
    return { start: ts(a), end: ts(z), text: l.slice(2).join(" ") };
  });
  return chunks.flatMap((c, ci) => c.text.split(/\s+/).filter(Boolean).map((w) => ({ w, ci, start: c.start, end: c.end })));
}
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9*']/g, "").replace(/'/g, "");
const same = (srtWord, want) => srtWord.includes("*") || norm(srtWord) === norm(want); // captions censor swearing
function find(words, line, after = 0) {
  const want = line.split(/\s+/).filter(Boolean);
  for (let i = after; i <= words.length - want.length; i++) if (want.every((w, k) => same(words[i + k].w, w))) return { i, j: i + want.length - 1 };
  throw new Error(`line not found in subtitles: "${line}"`);
}

// --- the pill, drawn once as a transparent PNG in the episode indicator's style (web/engine/ui/Overlays.js)
async function pill(text) {
  const png = path.join(work, "label.png"), ind = SERIES.formats.anchor.indicator;
  const b = await puppeteer.launch({ headless: true }), p = await b.newPage();
  await p.setViewport({ width: T.width, height: T.height, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}
    .ov{position:absolute;top:${Math.max(ind.top, 0.125) * T.height}px;left:${ind.left * T.width}px;font-size:${ind.size}px;padding:12px 26px;border-radius:999px;
      background:rgba(12,12,14,.62);color:#fff;letter-spacing:3px;font-family:"Helvetica Neue",Arial,sans-serif;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.25)}
    </style></head><body><div class="ov">${text.replace(/[&<>]/g, "")}</div></body></html>`);
  await p.screenshot({ path: png, omitBackground: true }); await b.close();
  return png;
}

// --- a low trailer "boom": a falling sine thump with a soft click on the front, generated here (no library, no licence)
function boom(dur) {
  const f = path.join(work, `boom-${dur}.wav`);
  const expr = `0.9*sin(2*PI*(38+70*exp(-t*22))*t)*exp(-t*7)+0.25*sin(2*PI*90*t)*exp(-t*40)+0.06*(random(0)-0.5)*exp(-t*60)`;
  ff(["-f", "lavfi", "-i", `aevalsrc='${expr}|${expr}':s=48000:d=${dur}`, "-af", `afade=t=out:st=${Math.max(0, dur - 0.04)}:d=0.04`, f]);
  return f;
}

const gap = item.gap ?? 0.3, label = item.label ? await pill(item.label) : null;
const pieces = [], subs = []; let clock = 0;
for (const [k, c] of item.clips.entries()) {
  const src = path.join(paths.output, "anchor", `${c.episode}.mp4`), words = srt(c.episode);
  const a = find(words, c.from), z = c.to ? find(words, c.to, a.i) : a;
  const first = words[a.i], last = words[z.j];
  const prevEnd = a.i > 0 ? words.filter((w) => w.ci < first.ci).at(-1)?.end ?? 0 : 0;
  const nextStart = words.find((w) => w.ci > last.ci)?.start ?? probeDuration(src);
  const s = +Math.max(first.start - (c.lead ?? 0.15), prevEnd + 0.04, 0).toFixed(3);
  const e = +Math.min(last.end + (c.tail ?? 0.3), nextStart - 0.06).toFixed(3);
  if (s < 4.2 && /^s\d+e\d+/.test(c.episode)) console.log(`  ⚠ clip ${k + 1} starts at ${s}s: the episode's own "EP" pill is still on screen until ~4s`);
  const d = +(e - s).toFixed(3), piece = path.join(work, `clip-${k + 1}.mp4`);
  const vf = label ? ["-filter_complex", `[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]`, "-map", "[v]", "-map", "0:a"] : ["-map", "0:v", "-map", "0:a"];
  ff(["-ss", String(s), "-t", String(d), "-i", src, ...(label ? ["-loop", "1", "-t", String(d), "-i", label] : []), ...vf,
    ...CLIP_V, "-af", `afade=t=in:d=0.03,afade=t=out:st=${Math.max(0, d - 0.08).toFixed(3)}:d=0.08`, ...AUDIO, "-t", String(d), piece]);
  pieces.push(piece);
  for (const w of words.slice(a.i, z.j + 1)) { // subtitles for this clip, on the trailer's clock
    const prev = subs.at(-1);
    if (prev && prev.key === `${k}:${w.ci}`) prev.text += " " + w.w;
    else subs.push({ key: `${k}:${w.ci}`, start: clock + Math.max(0, w.start - s), end: clock + Math.min(d, w.end - s), text: w.w });
  }
  clock += d;
  console.log(`  clip ${k + 1}: ${c.episode} ${s.toFixed(2)}–${e.toFixed(2)}s (${d.toFixed(2)}s) "${c.from}"${c.to && c.to !== c.from ? ` … "${c.to}"` : ""}`);
  if (k < item.clips.length - 1 && gap > 0) { // a beat of black and the boom; the last clip hard-cuts to the end card
    const g = path.join(work, `gap-${k + 1}.mp4`);
    const sound = item.boom === false ? ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"] : ["-i", boom(gap)];
    ff(["-f", "lavfi", "-i", `color=c=black:s=${T.width}x${T.height}:r=${T.fps}:d=${gap}`, ...sound, "-map", "0:v", "-map", "1:a", ...VIDEO_ARGS(T), ...AUDIO, "-t", String(gap), g]);
    pieces.push(g); clock += gap;
  }
}
const ec = { ...SERIES.formats.anchor.endCard, ...(item.endCard || {}) };
pieces.push(await renderEndCard({ ...ec, kicker: ec.kicker ?? "", footer: ec.footer ?? "" }, path.join(work, "endcard.mp4"), T));
joinPieces(pieces, out);

const t2s = (x) => { const ms = Math.round(x * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
fs.writeFileSync(out.replace(/\.mp4$/, ".srt"), subs.map((c, i) => `${i + 1}\n${t2s(c.start)} --> ${t2s(c.end)}\n${c.text}\n`).join("\n"));
console.log(`✔ ${out} (${probeDuration(out).toFixed(2)}s)`);
if (test) console.log("  (test render: not written to output/)");
