// Structured metadata for every publication (pilot episodes, memes, confessionals, anchors).
// output/<kind>/<id>.meta.json per item, plus output/manifest.json listing everything: the file Alfred
// (or any agent) reads to know what exists, what's approved, rendered, scheduled and published.
// Nothing here is invented: fields with no source are null.
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { expand, estimateRuntime, outDirFor } from "./formats.mjs";

export const CONTENT_DIR = path.join(paths.root, "content");
export const MANIFEST = path.join(paths.output, "manifest.json");

/** Every content file: pilot episodes/*.json and content/<kind>/*.json */
export function contentFiles() {
  const out = [];
  for (const f of fs.readdirSync(paths.episodes).filter((x) => /^ep\d+.*\.json$/.test(x)).sort()) out.push(path.join(paths.episodes, f));
  if (fs.existsSync(CONTENT_DIR)) for (const k of fs.readdirSync(CONTENT_DIR).sort()) {
    const d = path.join(CONTENT_DIR, k); if (!fs.statSync(d).isDirectory() || k === "trailer") continue; // trailers: cut from finished episodes by src/cli/trailer.mjs
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith(".json")).sort()) out.push(path.join(d, f));
  }
  return out;
}

const hashtags = (t) => [...new Set((t.match(/#[\p{L}\p{N}_]+/gu) || []))];

export function metadataFor(item, { runtime = null } = {}) {
  const exp = expand(item), kind = exp.kind, dir = outDirFor(kind);
  const video = path.join(dir, `${item.id}.mp4`), captionFile = path.join(dir, `${item.id}.txt`), thumb = path.join(dir, `${item.id}.jpg`);
  const caption = fs.existsSync(captionFile) ? fs.readFileSync(captionFile, "utf8").trim() : null;
  const m = item.meta || {}, st = item.status || {}, pub = st.publish || {};
  const characters = [...new Set(exp.scenes.flatMap((s) => Object.keys(s.cast || {})))];
  const prev = fs.existsSync(path.join(dir, `${item.id}.meta.json`)) ? JSON.parse(fs.readFileSync(path.join(dir, `${item.id}.meta.json`), "utf8")) : {};
  const rel = (f) => (fs.existsSync(f) ? path.relative(paths.root, f) : null);
  return {
    id: item.id, format: kind, title: item.title ?? null,
    series: kind === "anchor" ? m.series ?? null : null,
    episode: kind === "anchor" ? m.episode ?? null : kind === "pilot" ? Number((item.id.match(/^ep(\d+)/) || [])[1]) : null,
    arc: m.arc ?? null, arcEpisode: m.arcEpisode ?? null,
    characters,
    theme: m.theme ?? item.tags?.subject ?? null,
    hook: m.hook ?? item.tags?.hook ?? null,
    conflict: m.conflict ?? null,
    comedy: m.comedy ?? item.tags?.mechanism ?? null,
    rehook: m.rehook ?? null, payoff: m.payoff ?? item.tags?.punchline ?? null,
    cliffhanger: m.cliffhanger ?? null,
    cta: kind === "anchor" ? { type: m.cta?.type ?? null, text: exp.endCard?.text ?? null } : null,
    question: m.question ?? null, newQuestion: m.newQuestion ?? null,
    audio: kind === "meme" ? { source: item.audio?.file ? "licensed file" : "platform-native", requirement: item.audio?.requirement ?? null, file: item.audio?.file ?? null }
      : { source: "generated voices", requirement: null, file: null },
    canon: kind === "meme" ? item.canon ?? "non-canonical" : "canon",
    continuity: item.continuity ?? null,
    runtime: runtime ?? prev.runtime ?? null, estimatedRuntime: estimateRuntime(exp),
    caption, hashtags: caption ? hashtags(caption) : [],
    thumbnail: rel(thumb), video: rel(video),
    render: { status: fs.existsSync(video) ? "rendered" : "not rendered", renderedAt: fs.existsSync(video) ? fs.statSync(video).mtime.toISOString() : null },
    approval: kind === "pilot" ? "approved" : st.script ?? "draft",
    publication: { status: pub.status ?? (pub.publishedAt ? "published" : pub.plannedAt ? "scheduled" : "unscheduled"), plannedAt: pub.plannedAt ?? null, publishedAt: pub.publishedAt ?? null, posts: pub.posts ?? {} },
    tags: item.tags ?? null,
  };
}

export function writeMetadata(item, opts = {}) {
  const meta = metadataFor(item, opts), dir = outDirFor(meta.format);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${item.id}.meta.json`), JSON.stringify(meta, null, 2) + "\n");
  return meta;
}

/** Rebuild output/manifest.json from every content file (reads existing .meta.json runtimes). */
export function writeManifest() {
  const all = [];
  for (const f of contentFiles()) {
    try { all.push({ file: path.relative(paths.root, f), ...metadataFor(JSON.parse(fs.readFileSync(f, "utf8"))) }); }
    catch (e) { all.push({ file: path.relative(paths.root, f), error: e.message }); }
  }
  fs.mkdirSync(paths.output, { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify({ generatedAt: new Date().toISOString(), items: all }, null, 2) + "\n");
  return all;
}
