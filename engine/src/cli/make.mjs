#!/usr/bin/env node
// Script -> MP4 in one command, for every format (see docs/FORMATS.md, src/pipeline/formats.mjs).
//   node src/cli/make.mjs <file.json>                  full render (pilot episode, meme, confessional or anchor)
//   node src/cli/make.mjs <file.json> --check          validate only (script rules, format rules, continuity)
//   node src/cli/make.mjs <file.json> --stills [1,4.5] review stills (anchor: times are per scene, all scenes)
//   node src/cli/make.mjs <file.json> --scene 2        anchor: only that scene (with --stills)
//   node src/cli/make.mjs <file.json> --thumb [sec]    render the thumbnail only (cover frame + format badge)
//   node src/cli/make.mjs <file.json> --test           pipeline test: full render into build/<id>/, allowed on drafts, never publishable
//   node src/cli/make.mjs <file.json> --voice-only
// Pilot episodes write output/pilot/<id>.*; Series 1 formats write output/<kind>/<id>.* (+ .meta.json for Alfred).
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { prepareEpisode, buildTimeline } from "../pipeline/timeline.mjs";
import { validateEpisode } from "../pipeline/validate.mjs";
import { expand, validateItem, estimateRuntime, outDirFor, FORMAT } from "../pipeline/formats.mjs";
import { checkItem as continuityCheck } from "../pipeline/continuity.mjs";
import { writeMetadata, writeManifest } from "../pipeline/metadata.mjs";
import { renderVideo, renderStills, stagingWarnings } from "../render/capture.mjs";
import { renderEndCard, joinPieces, probeDuration } from "../render/endcard.mjs";
import { writeCatalogue } from "../pipeline/tags.mjs";
import { openDb, syncEpisodes } from "../analytics/store.mjs";
import { toSRT } from "../pipeline/captions.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => a.endsWith(".json")) || "episodes/ep001-biscuit.json";
const flag = (n) => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; return v == null || v.startsWith("--") ? true : v; };

const t0 = Date.now();
const item = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
const exp = expand(item), kind = exp.kind;
console.log(`▶ ${item.title} (${item.id}) [${kind}${exp.label ? `, ${exp.label}` : ""}]`);

// 1. rules: each scene's script, then the format, then continuity
let bad = 0;
const scenes = exp.scenes.map((s) => prepareEpisode(structuredClone(s)));
for (const [k, s] of scenes.entries()) {
  const c = validateEpisode(s);
  const tag = scenes.length > 1 ? `  scene ${k + 1}: ` : "  ";
  for (const w of c.warnings) console.log(`${tag}⚠ ${w}`);
  for (const e of c.errors) console.error(`${tag}✖ ${e}`);
  bad += c.errors.length;
  if (!c.errors.length) console.log(`${tag}script ok: ${c.stats.lines} lines, ${c.stats.words} words (~${c.stats.estSpeech}s speech), profanity ${c.stats.profanity}/1`);
}
// the f-word cap is per video, so count across every scene; an episode can only go over it with Dylan's recorded sign-off
{ const total = scenes.reduce((n, s) => n + validateEpisode(s).stats.profanity, 0), ov = item.rules?.maxProfanity;
  const max = ov?.max ?? 1;
  if (total > max) { console.error(`  ✖ ${total} uses of "fuck"/"fucking" across the episode; max ${max} per video`); bad++; }
  else if (ov) console.log(`  ⚠ profanity ${total}/${max}: over the usual 1, signed off by ${ov.approvedBy}`); }
const fmt = validateItem(item, exp), cont = kind === "pilot" ? { errors: [], warnings: [] } : continuityCheck(item, exp, undefined, { designReview: !!flag("--stills") && !flag("--test") });
for (const w of [...fmt.warnings, ...cont.warnings]) console.log(`  ⚠ ${w}`);
for (const e of [...fmt.errors, ...cont.errors]) console.error(`  ✖ ${e}`);
bad += fmt.errors.length + cont.errors.length;
if (kind !== "pilot") console.log(`  estimated runtime ~${estimateRuntime(exp)}s${kind === "anchor" ? ` (target ${FORMAT.anchor.targetDuration}s incl. ${exp.endCard.duration}s end card)` : ""}`);
if (bad) { console.error(`✖ ${bad} rule(s) broken; not rendering. See SCRIPT_GUIDE.md and docs/FORMATS.md.`); process.exit(1); }
if (flag("--check")) process.exit(0);
const test = !!flag("--test");
if (kind !== "pilot" && item.status?.script !== "approved" && !test && !flag("--stills") && !flag("--thumb") && !flag("--voice-only"))
  { console.error(`✖ status.script is "${item.status?.script}". Full renders need an approved script (stills and thumbnails don't).`); process.exit(1); }

// 2. voices + timelines
console.log("1/3 voices + alignment");
const built = [];
const only = flag("--scene") ? Number(flag("--scene")) - 1 : null;
for (const [k, s] of scenes.entries()) { if (only != null && k !== only) continue; built.push({ k, ...(await buildTimeline(s, { gaps: kind === "pilot" ? "longest" : "nearest" })) }); }
if (flag("--voice-only")) process.exit(0);

const outDir = test ? path.join(paths.build, item.id) : outDirFor(kind);
fs.mkdirSync(outDir, { recursive: true });
const badgeText = kind === "anchor" ? exp.label : kind === "confessional" ? (item.thumbnail?.text || item.character).toUpperCase() : (item.thumbnail?.text || "");

// thumbnails: a cover frame with the format's badge (anchor: SERIES 1 • EP 08; confessional: name; meme: optional short text)
// Anchors pick their own cover unless thumbnail.at is set: a close-up of one character, shown with a shocked face.
// Who gets the cover rotates by episode (THUMB_ROTATION), so it isn't always Martin; thumbnail.character / .expression override.
const THUMB_ROTATION = ["sandra", "kevin", "martin", "doris", "janet", "david"];
function pickCover() {
  const cands = [];
  for (const b of built) {
    const tl = b.timeline, covered = (t) => (tl.overlays || []).some((o) => o.type === "phone" && t >= o.from - 0.1 && t <= o.until + 0.1);
    for (const s of tl.shots) {
      if (!["mcu", "cu", "xcu"].includes(s.type) || !s.target || s.end - s.start < 0.8) continue;
      const t = +(s.start + Math.min(0.7, (s.end - s.start) / 2)).toFixed(2);
      if (!covered(t)) cands.push({ b, t, who: s.target });
    }
  }
  if (!cands.length) return null;
  const want = item.thumbnail?.character, ep = item.meta?.episode ?? 1;
  const order = want ? [want] : [...THUMB_ROTATION.slice((ep - 1) % THUMB_ROTATION.length), ...THUMB_ROTATION.slice(0, (ep - 1) % THUMB_ROTATION.length)];
  for (const who of order) { const c = cands.filter((x) => x.who === who); if (c.length) return c[Math.floor(c.length * 0.6)]; } // a moment past the middle: the story has turned
  return cands[0];
}
async function thumbnail(at) {
  const auto = at == null && item.thumbnail?.at == null && kind === "anchor" ? pickCover() : null;
  const sceneIx = item.thumbnail?.scene ? item.thumbnail.scene - 1 : 0, b = auto?.b || built.find((x) => x.k === sceneIx) || built[0];
  const t = auto?.t ?? at ?? item.thumbnail?.at ?? Math.min(b.timeline.duration - 0.1, 1.2);
  const expr = auto ? `&expr=${auto.who}:${item.thumbnail?.expression || "shocked"}` : "";
  const q = (badgeText ? `&badge=${encodeURIComponent(badgeText)}&variant=${kind === "pilot" ? "anchor" : kind}` : "") + expr;
  const [f] = await renderStills(b.timeline, [t], outDir, { query: q, ext: "jpg", names: [`${item.id}.jpg`] });
  return f;
}

const stills = flag("--stills");
if (stills) {
  for (const b of built) {
    const times = stills === true ? b.timeline.shots.map((s) => +(s.start + Math.min(0.6, (s.end - s.start) / 2)).toFixed(2)) : String(stills).split(",").map(Number);
    const files = await renderStills(b.timeline, times, path.join(b.outDir, "stills", String(flag("--name") || "review")), { cam: flag("--cam") });
    if (built.length > 1) console.log(`scene ${b.k + 1}:`);
    console.log(files.join("\n"));
  }
  process.exit(0);
}
if (flag("--thumb")) { console.log(await thumbnail(flag("--thumb") === true ? undefined : Number(flag("--thumb")))); process.exit(0); }
if (only != null) { console.error("✖ --scene is for --stills; a full render needs every scene"); process.exit(1); }

// 3. render: one piece per scene, then (anchor) the end card, then join
console.log("2/3 rendering frames");
const out = path.join(outDir, `${item.id}${test ? "-test" : ""}.mp4`);
const pieces = [], blocked = [];
for (const b of built) {
  const seen = stagingWarnings.length;
  const piece = built.length === 1 && !exp.endCard ? out : path.join(paths.build, item.id, `scene-${b.k + 1}.mp4`);
  if (built.length > 1) console.log(`  scene ${b.k + 1}/${built.length} (${b.timeline.duration.toFixed(2)}s)`);
  await renderVideo(b.timeline, b.audioFile, piece);
  for (const w of stagingWarnings.slice(seen)) blocked.push(`scene ${b.k + 1}: ${w.replace(/^camera: /, "")}`);
  pieces.push({ file: piece, timeline: b.timeline, outDir: b.outDir });
}
console.log("3/3 packaging");
if (exp.endCard) {
  const card = await renderEndCard(exp.endCard, path.join(paths.build, item.id, "endcard.mp4"), scenes[0].format);
  joinPieces([...pieces.map((p) => p.file), card], out);
} else if (pieces.length > 1) joinPieces(pieces.map((p) => p.file), out, { silent: kind === "meme" }); // meme montage
// captions: every scene's chunks on one clock (actual piece lengths), as one SRT
let offset = 0; const chunks = [];
for (const p of pieces) {
  for (const c of p.timeline.captions) chunks.push({ ...c, start: c.start + offset, end: c.end + offset, words: c.words });
  offset += pieces.length > 1 ? probeDuration(p.file) : p.timeline.duration;
}
fs.writeFileSync(path.join(outDir, `${item.id}${test ? "-test" : ""}.srt`), toSRT(chunks));
// the camera's no-clipping rule (Director.js): close-ups it couldn't clear are listed beside the video; qa.mjs fails on them
const stagingFile = path.join(outDir, `${item.id}${test ? "-test" : ""}.staging.txt`);
if (blocked.length) fs.writeFileSync(stagingFile, blocked.join("\n") + "\n"); else fs.rmSync(stagingFile, { force: true });
const runtime = probeDuration(out);
console.log(`✔ ${out} (${runtime.toFixed(2)}s, built in ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
if (kind === "anchor") {
  const a = FORMAT.anchor;
  if (runtime < a.minDuration || runtime > a.maxDuration) console.log(`  ⚠ runtime ${runtime.toFixed(1)}s is outside ${a.minDuration}–${a.maxDuration}s; tighten or extend the script (never pad).`);
  if (runtime < 61) console.log(`  ⚠ under 61s: not comfortably over one minute for monetised programmes.`);
}
if (blocked.length) console.log(`  ⚠ ${blocked.length} close-up(s) with someone in front (see ${path.relative(paths.root, stagingFile)}): fix the staging (seat or cast nudge)`);
if (kind !== "pilot") console.log(`  thumbnail: ${await thumbnail()}`);
if (test) { console.log("  (test render: not written to output/, no metadata)"); process.exit(0); }
if (kind !== "pilot") { writeMetadata(item, { runtime }); writeManifest(); }

// pilot bookkeeping (unchanged): catalogue + analytics classification
writeCatalogue(); syncEpisodes(openDb());
const captionFile = path.join(outDir, `${item.id}.txt`);
if (!fs.existsSync(captionFile)) console.log(`→ next: write the post caption to ${captionFile} (see docs/FORMATS.md "Captions")`);
