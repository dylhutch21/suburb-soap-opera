#!/usr/bin/env node
// Story and production status.
//   node src/cli/story.mjs            arcs, open questions, events by status, characters missing models
//   node src/cli/story.mjs check      run the continuity + format checks over every Series 1 content file
//   node src/cli/story.mjs status     every content item: format, approval, render, schedule (and rebuild output/manifest.json)
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { loadStory, checkItem } from "../pipeline/continuity.mjs";
import { expand, validateItem } from "../pipeline/formats.mjs";
import { contentFiles, writeManifest } from "../pipeline/metadata.mjs";

const cmd = process.argv[2] || "report";
const story = loadStory();

if (cmd === "report") {
  console.log(`Series ${story.series} continuity (story/continuity.json)\n`);
  for (const a of story.arcs) console.log(`${a.id}  ${a.title}  [${a.status}]  E${String(a.episodes[0]).padStart(2, "0")}–E${String(a.episodes[1]).padStart(2, "0")}\n      ${a.production}`);
  console.log("\nOpen questions:");
  for (const q of story.questions.filter((q) => q.status === "open")) console.log(`  ? ${q.question}  (raised ${q.raised})`);
  const by = {}; for (const e of story.events) (by[e.status] ||= []).push(e);
  for (const [s, list] of Object.entries(by)) { console.log(`\n${s} events:`); for (const e of list) console.log(`  ${e.id.padEnd(18)} ${e.episode ?? "(episode tbc)"}  ${e.fact}`); }
  const missing = Object.entries(story.characters).filter(([, c]) => !c.model);
  if (missing.length) console.log(`\nNo model yet: ${missing.map(([id, c]) => `${id} (${c.modelNote})`).join("; ")}`);
} else if (cmd === "check") {
  let bad = 0;
  for (const f of contentFiles().filter((f) => f.includes(`${path.sep}content${path.sep}`))) {
    const item = JSON.parse(fs.readFileSync(f, "utf8")), exp = expand(item);
    const r = checkItem(item, exp, story), v = validateItem(item, exp);
    const errs = [...v.errors, ...r.errors], warns = [...v.warnings, ...r.warnings];
    console.log(`${errs.length ? "✖" : "✔"} ${path.relative(paths.root, f)}`);
    for (const e of errs) console.log(`    ✖ ${e}`);
    for (const w of warns) console.log(`    ⚠ ${w}`);
    bad += errs.length;
  }
  process.exit(bad ? 1 : 0);
} else if (cmd === "status") {
  const items = writeManifest();
  const row = (m) => [m.format.padEnd(12), (m.id || "").padEnd(36), String(m.approval).padEnd(9), m.render?.status.padEnd(13), m.runtime ? `${m.runtime}s`.padEnd(8) : "–".padEnd(8), m.publication?.status ?? ""].join(" ");
  console.log(["format".padEnd(12), "id".padEnd(36), "script".padEnd(9), "render".padEnd(13), "runtime".padEnd(8), "publication"].join(" "));
  for (const m of items) console.log(m.error ? `! ${m.file}: ${m.error}` : row(m));
  console.log(`\nmanifest: ${path.relative(paths.root, path.join(paths.output, "manifest.json"))}`);
} else console.log("commands: (none) | check | status");
