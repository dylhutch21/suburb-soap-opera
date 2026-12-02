#!/usr/bin/env node
// Script -> MP4 in one command.
//   node src/cli/make.mjs episodes/ep001-biscuit.json            full render
//   node src/cli/make.mjs episodes/ep001-biscuit.json --stills 1,4.5,9   review stills only
//   node src/cli/make.mjs episodes/ep001-biscuit.json --voice-only
//   node src/cli/make.mjs episodes/ep001-biscuit.json --check          validate script only
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { loadEpisode, buildTimeline } from "../pipeline/timeline.mjs";
import { validateEpisode } from "../pipeline/validate.mjs";
import { renderVideo, renderStills } from "../render/capture.mjs";
import { writeCatalogue } from "../pipeline/tags.mjs";
import { openDb, syncEpisodes } from "../analytics/store.mjs";

const args = process.argv.slice(2);
const epFile = args.find((a) => a.endsWith(".json")) || "episodes/ep001-biscuit.json";
const flag = (n) => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; return v == null || v.startsWith("--") ? true : v; };

const t0 = Date.now();
const ep = loadEpisode(path.resolve(epFile));
console.log(`▶ ${ep.title} (${ep.id})`);
// script rules (SCRIPT_GUIDE.md): errors stop the build, warnings are advisory
const check = validateEpisode(ep);
for (const w of check.warnings) console.log(`  ⚠ ${w}`);
if (check.errors.length) {
  for (const e of check.errors) console.error(`  ✖ ${e}`);
  console.error(`✖ script breaks ${check.errors.length} rule(s) in SCRIPT_GUIDE.md; not rendering.`);
  process.exit(1);
}
console.log(`  script ok: ${check.stats.lines} lines, ${check.stats.words} words (~${check.stats.estSpeech}s speech), profanity ${check.stats.profanity}/1`);
if (flag("--check")) process.exit(0);
console.log("1/3 voices + alignment");
const { timeline, outDir, audioFile } = await buildTimeline(ep);
if (flag("--voice-only")) process.exit(0);

const stills = flag("--stills");
if (stills) {
  const times = stills === true ? timeline.shots.map((s) => +(s.start + Math.min(0.6, (s.end - s.start) / 2)).toFixed(2)) : String(stills).split(",").map(Number);
  const files = await renderStills(timeline, times, path.join(outDir, "stills", String(flag("--name") || "review")), { cam: flag("--cam") });
  console.log(files.join("\n"));
  process.exit(0);
}

console.log("2/3 rendering frames");
const out = path.join(paths.output, `${ep.id}.mp4`);
await renderVideo(timeline, audioFile, out);
console.log("3/3 packaging");
fs.copyFileSync(path.join(outDir, "captions.srt"), path.join(paths.output, `${ep.id}.srt`));
console.log(`✔ ${out} (${((Date.now() - t0) / 1000).toFixed(1)}s total)`);
// last step, after the video exists: the post caption sits next to it as output/<id>.txt (UTF-8, emojis fine)
const captionFile = path.join(paths.output, `${ep.id}.txt`);
writeCatalogue(); // keep output/catalogue.csv current with every render
syncEpisodes(openDb()); // and classify the episode in the analytics database before it is published
if (!fs.existsSync(captionFile)) console.log(`→ next: write the post caption to ${captionFile} (see SCRIPT_GUIDE.md "Post caption")`);
