#!/usr/bin/env node
// QA scorecard for one content item (docs/FORMATS.md "QA scorecards").
//   node src/cli/qa.mjs <content.json>            automated technical checks on the rendered video + the creative scorecard
//   node src/cli/qa.mjs <content.json> --write    also save it as output/<kind>/<id>.qa.md (or build/<id>/ for test renders)
// The technical checks are measured from the file. The creative questions are for a human (or Claude, reading the
// script and stills) to answer; nothing here scores them automatically.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { paths } from "../config.mjs";
import { expand, validateItem, outDirFor, FORMAT } from "../pipeline/formats.mjs";
import { checkItem } from "../pipeline/continuity.mjs";
import { probeDuration } from "../render/endcard.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => a.endsWith(".json"));
if (!file) { console.error("usage: node src/cli/qa.mjs <content.json> [--write]"); process.exit(1); }
const item = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
const exp = expand(item), kind = exp.kind;
const outDir = outDirFor(kind);
const real = path.join(outDir, `${item.id}.mp4`), test = path.join(paths.build, item.id, `${item.id}-test.mp4`);
const video = fs.existsSync(real) ? real : fs.existsSync(test) ? test : null;
const isTest = video === test;
const base = video ? video.replace(/\.mp4$/, "") : null;

const rows = []; // [ok: true|false|null, check, detail]
const check = (ok, name, detail = "") => rows.push([ok, name, detail]);
const run = (cmd, a) => { try { return execFileSync(cmd, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return (e.stdout || "") + (e.stderr || ""); } };
const runErr = (a) => String(spawnSync("ffmpeg", a, { encoding: "utf8", maxBuffer: 64 << 20 }).stderr || ""); // ffmpeg reports on stderr

// script-level (same rules make.mjs enforces)
const v = validateItem(item, exp), c = kind === "pilot" ? { errors: [], warnings: [] } : checkItem(item, exp);
check(!v.errors.length, "Format rules", v.errors.join("; ") || "pass");
check(!c.errors.length, "Continuity", c.errors.join("; ") || (c.warnings.length ? `pass, ${c.warnings.length} warning(s)` : "pass"));
check(kind === "pilot" || item.status?.script === "approved", "Script approved", item.status?.script ?? "pilot");

if (!video) check(false, "Rendered video", "none: render it (or --test) first");
else {
  check(!isTest ? true : null, "Rendered video", `${path.relative(paths.root, video)}${isTest ? " (TEST render: not publishable)" : ""}`);
  const p = JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-of", "json", video])).streams;
  const vs = p.find((s) => s.codec_type === "video"), as = p.find((s) => s.codec_type === "audio");
  check(vs?.width === 1080 && vs?.height === 1920, "Resolution 1080×1920", `${vs?.width}×${vs?.height}`);
  check(vs?.r_frame_rate === "30/1", "30 fps", vs?.r_frame_rate);
  check(vs?.codec_name === "h264" && vs?.pix_fmt === "yuv420p", "H.264 yuv420p", `${vs?.codec_name} ${vs?.pix_fmt}`);
  check(!!as && as.codec_name === "aac", "AAC audio track", as ? `${as.codec_name} ${as.sample_rate} Hz ${as.channels}ch` : "missing");
  const dur = probeDuration(video);
  const range = kind === "anchor" ? [FORMAT.anchor.minDuration, FORMAT.anchor.maxDuration] : kind === "pilot" ? [33, 63.5] : [FORMAT[kind].minDuration, FORMAT[kind].maxDuration + 0.99];
  // Dylan can approve a longer cut for one item: status.runtimeApproved = the longest runtime he signed off (seconds)
  const okMax = item.status?.runtimeApproved ? Math.max(range[1], item.status.runtimeApproved) : range[1];
  check(dur >= range[0] && dur <= okMax, `Runtime ${range[0]}–${range[1]}s${okMax > range[1] ? ` (up to ${okMax}s approved)` : ""}`, `${dur.toFixed(2)}s`);
  if (kind === "anchor") check(dur >= 61, "Over 61s (monetised programmes)", `${dur.toFixed(2)}s`);
  // loudness: integrated LUFS (memes are silent on purpose unless a licensed file is supplied: sound is added in-app)
  const lufs = Number((runErr(["-hide_banner", "-nostats", "-i", video, "-af", "ebur128", "-f", "null", "-"]).match(/I:\s+(-?[\d.]+) LUFS/g) || []).at(-1)?.match(/-?[\d.]+/)?.[0]);
  if (kind === "meme" && !item.audio?.file) check(lufs < -60 || Number.isNaN(lufs), "Silent (sound added in-app)", Number.isNaN(lufs) ? "silent" : `${lufs} LUFS`);
  else check(lufs >= -16.5 && lufs <= -11.5, "Loudness ≈ -14 LUFS", `${lufs} LUFS`);
  if (kind === "anchor") { // end card: last ~1.5s should be (mostly) black with white text
    const y = runErr(["-hide_banner", "-sseof", "-1.2", "-i", video, "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"]);
    const avg = [...String(y).matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]);
    const mean = avg.length ? avg.reduce((a, b) => a + b, 0) / avg.length : null;
    check(mean != null && mean < 40, "Black end card at the end", mean == null ? "couldn't read" : `mean luma ${mean.toFixed(1)}/255`);
    const ov = exp.scenes[0].overlays?.find((o) => o.type === "indicator");
    check(!!ov, "Episode indicator on scene 1", ov ? `"${ov.text}" until ${ov.until}s` : "missing");
  }
  check(fs.existsSync(`${base}.srt`) && fs.statSync(`${base}.srt`).size > 0 || (kind === "meme" && !exp.scenes[0].beats.some((b) => b.text)), "Captions file (.srt)", fs.existsSync(`${base}.srt`) ? "present" : "missing");
  const staging = `${base}.staging.txt`, blockedShots = fs.existsSync(staging) ? fs.readFileSync(staging, "utf8").trim().split("\n").filter(Boolean) : [];
  check(blockedShots.length === 0, "No blocked close-ups (nobody in front of the speaker)", blockedShots.length ? `${blockedShots.length}: ${blockedShots.join("; ")}` : "clear");
  const thumb = path.join(path.dirname(video), `${item.id}.jpg`);
  check(fs.existsSync(thumb), "Thumbnail", fs.existsSync(thumb) ? path.relative(paths.root, thumb) : "missing: --thumb");
  const cap = path.join(outDir, `${item.id}.txt`);
  if (fs.existsSync(cap)) {
    const t = fs.readFileSync(cap, "utf8"), tags = t.match(/#[\p{L}\p{N}_]+/gu) || [];
    check(t.length <= 2200 && tags.length >= 3 && tags.length <= 5, "Post caption (≤2,200 chars, 3–5 hashtags)", `${t.length} chars, ${tags.length} hashtags`);
  } else check(isTest ? null : false, "Post caption", `missing: ${path.relative(paths.root, cap)}`);
  if (kind !== "pilot") check(isTest ? null : fs.existsSync(path.join(outDir, `${item.id}.meta.json`)), "Metadata for Alfred", isTest ? "test renders don't write metadata" : "");
}

// the creative half: questions only a viewer can answer (score each 1–5)
const CREATIVE = {
  meme: ["Readable and funny with the sound OFF?", "Overlay text lands in under 2 seconds?", "Would someone send this to a friend (share test)?", "Loops cleanly (end flows into start)?", "Relatable without knowing the show?", "Sound chosen in-app, punch on the beat, reuse rights checked?"],
  confessional: ["In character, and only what this character would say?", "Funny in the first 3 seconds?", "Reveals nothing new (story stays in the anchors)?", "Makes you like or love-to-hate this character more?", "Ends on a button, not a fade?", "Invites a reply (comment bait that isn't begging)?"],
  anchor: ["Hook in 0–3s: a clear question or shock?", "Rehook around 30s: a new turn keeps them past halfway?", "Payoff lands: the episode's own question is answered?", "Cliffhanger opens a NEW question?", "End card CTA fits the cliffhanger (≤6 words)?", "Follows for a newcomer with no backstory?", "Continuity: nothing contradicts canon?", "At least one quotable line?"],
  pilot: ["Hook in the first 3 seconds?", "Punchline lands?", "Pacing quick throughout?"],
}[kind];

const mark = (ok) => (ok === true ? "✔" : ok === false ? "✖" : "–");
const L = [`# QA: ${item.title} (${item.id}) [${kind}]`, "", `Checked ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC${isTest ? ", on a TEST render" : ""}.`, "", "## Technical (measured)", "", "| | Check | Result |", "|---|---|---|"];
for (const [ok, n, d] of rows) L.push(`| ${mark(ok)} | ${n} | ${d} |`);
L.push("", "## Creative (score 1–5; 4+ on every line to publish)", "", "| Score | Question |", "|---|---|");
for (const q of CREATIVE) L.push(`|   | ${q} |`);
const fails = rows.filter((r) => r[0] === false).length;
L.push("", fails ? `**${fails} technical check(s) failing. Not ready to publish.**` : "**Technical checks pass.** Creative scores still need a human.");
const md = L.join("\n") + "\n";
console.log(md);
if (args.includes("--write")) {
  const to = path.join(isTest || !video ? path.join(paths.build, item.id) : outDir, `${item.id}.qa.md`);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, md); console.log(`→ ${path.relative(paths.root, to)}`);
}
process.exit(fails ? 1 : 0);
