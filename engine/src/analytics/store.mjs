// Local analytics database (output/analytics/analytics.db, SQLite built into Node: nothing to install).
//
//   episodes   each episode's classification, refreshed from the scripts; classified_at is when it was first seen
//   posts      every Buffer post on the series' channels, matched to its episode; the episode's tags are frozen
//              into tags_at_publish the first time the post is seen as sent
//   snapshots  one row per (post, time Buffer measured it). age_h is hours from publication to Buffer's
//              measurement (metricsUpdatedAt), not to when we fetched, so ages are comparable between posts
//   followers  follower counts per platform, only from a real source (entered by hand; Buffer has none)
//   runs       every collection attempt, so gaps in the data are visible rather than silent
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { paths } from "../config.mjs";
import { writeCatalogue } from "../pipeline/tags.mjs";
import { contentFiles } from "../pipeline/metadata.mjs";
import { outDirFor } from "../pipeline/formats.mjs";

/** Series 1 content (memes, confessionals, anchors): id -> format, read from content/<kind>/*.json */
export function seriesItems() {
  const out = new Map();
  for (const f of contentFiles().filter((f) => f.includes(`${path.sep}content${path.sep}`))) {
    try { const j = JSON.parse(fs.readFileSync(f, "utf8")); if (j.id && j.kind) out.set(j.id, j.kind); } catch {}
  }
  return out;
}

export const ANALYTICS_DIR = path.join(paths.output, "analytics");
export const DB_FILE = path.join(ANALYTICS_DIR, "analytics.db");

const SCHEMA = `
create table if not exists episodes (
  id text primary key, episode integer, title text, data text not null,
  classified_at text not null, updated_at text not null);
create table if not exists posts (
  id text primary key, service text not null, channel_id text, account text, status text, sent_at text, due_at text,
  link text, text text, video_title text, duration_s real, episode_id text, match_method text, error text,
  tags_at_publish text, first_seen text not null, last_seen text not null);
create table if not exists snapshots (
  post_id text not null, metrics_at text not null, fetched_at text not null, age_h real,
  views integer, reach integer, likes integer, comments integer, shares integer, saves integer,
  eng_rate real, avg_watch real, watch_min real, source text, raw text,
  primary key (post_id, metrics_at));
create table if not exists followers (
  service text not null, account text not null, at text not null, count integer not null, source text not null,
  primary key (service, account, at));
create table if not exists runs (at text not null, kind text not null, ok integer not null, detail text);
create table if not exists kv (k text primary key, v text);
`;

export function openDb(file = DB_FILE) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("pragma busy_timeout = 60000; pragma journal_mode = wal;" + SCHEMA); // jobs can overlap: wait rather than fail
  return db;
}

export const kvGet = (db, k) => db.prepare("select v from kv where k = ?").get(k)?.v ?? null;
export const kvSet = (db, k, v) => db.prepare("insert into kv (k, v) values (?, ?) on conflict(k) do update set v = excluded.v").run(k, v);
export const logRun = (db, kind, ok, detail = "") =>
  db.prepare("insert into runs (at, kind, ok, detail) values (?, ?, ?, ?)").run(new Date().toISOString(), kind, ok ? 1 : 0, String(detail).slice(0, 2000));

/** Refresh every episode's classification from the scripts. classified_at keeps the first time it was seen. */
export function syncEpisodes(db) {
  const rows = writeCatalogue();
  const now = new Date().toISOString();
  const up = db.prepare(`insert into episodes (id, episode, title, data, classified_at, updated_at) values (?, ?, ?, ?, ?, ?)
    on conflict(id) do update set episode = excluded.episode, title = excluded.title, data = excluded.data, updated_at = excluded.updated_at`);
  for (const r of rows) up.run(r.id, r.episode, r.title, JSON.stringify(r), now, now);
  return rows;
}

export function episodes(db) {
  return db.prepare("select * from episodes order by episode").all().map((r) => ({ ...JSON.parse(r.data), classifiedAt: r.classified_at }));
}

const norm = (s) => (s || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();

/** Which episode a post is: a manual link, the uploaded file name, or the first line of the saved caption. */
function matchEpisode(p, eps, existing) {
  if (existing?.match_method === "manual") return { id: existing.episode_id, method: "manual" };
  const title = p.videoTitle || existing?.video_title;
  const byFile = title && eps.find((e) => title.startsWith(e.id) || title.includes(e.id.slice(0, 5)));
  if (byFile) return { id: byFile.id, method: "file name" };
  const text = norm(p.text);
  for (const e of eps) {
    const cap = path.join(outDirFor("pilot"), `${e.id}.txt`);
    if (!fs.existsSync(cap)) continue;
    const first = norm(fs.readFileSync(cap, "utf8").split("\n")[0]);
    if (first && text.startsWith(first)) return { id: e.id, method: "caption" };
  }
  // Series 1 formats: the uploaded file name, or the first line of output/<kind>/<id>.txt
  for (const [id, kind] of seriesItems()) {
    if (title && title.startsWith(id)) return { id, method: "file name" };
    const cap = path.join(outDirFor(kind), `${id}.txt`);
    if (!fs.existsSync(cap)) continue;
    const first = norm(fs.readFileSync(cap, "utf8").split("\n")[0]);
    if (first && text.startsWith(first)) return { id, method: "caption" };
  }
  return existing?.episode_id ? { id: existing.episode_id, method: existing.match_method } : { id: null, method: null };
}

/**
 * Store a batch of normalised posts (see buffer.mjs normalise()). Snapshots are only written for real
 * metrics Buffer returned; nothing is estimated or filled in.
 */
export function storePosts(db, posts, { source, fetchedAt = new Date().toISOString() }) {
  const eps = episodes(db);
  const byId = new Map(eps.map((e) => [e.id, e]));
  const get = db.prepare("select * from posts where id = ?");
  const upsert = db.prepare(`insert into posts (id, service, channel_id, account, status, sent_at, due_at, link, text, video_title,
      duration_s, episode_id, match_method, error, tags_at_publish, first_seen, last_seen)
    values (:id, :service, :channel_id, :account, :status, :sent_at, :due_at, :link, :text, :video_title, :duration_s,
      :episode_id, :match_method, :error, :tags_at_publish, :now, :now)
    on conflict(id) do update set service = excluded.service, channel_id = coalesce(excluded.channel_id, channel_id),
      account = coalesce(excluded.account, account), status = excluded.status, sent_at = coalesce(excluded.sent_at, sent_at),
      due_at = excluded.due_at, link = coalesce(excluded.link, link), text = excluded.text,
      video_title = coalesce(excluded.video_title, video_title), duration_s = coalesce(excluded.duration_s, duration_s),
      episode_id = excluded.episode_id, match_method = excluded.match_method, error = excluded.error,
      tags_at_publish = coalesce(tags_at_publish, excluded.tags_at_publish), last_seen = excluded.last_seen`);
  const snap = db.prepare(`insert or ignore into snapshots (post_id, metrics_at, fetched_at, age_h, views, reach, likes, comments,
      shares, saves, eng_rate, avg_watch, watch_min, source, raw)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  let snaps = 0;
  db.exec("begin");
  try {
    for (const p of posts) {
      const was = get.get(p.id);
      const m = matchEpisode(p, eps, was);
      const ep = m.id ? byId.get(m.id) : null;
      const dur = p.durationMs ? p.durationMs / 1000 : null;
      upsert.run({
        id: p.id, service: p.service, channel_id: p.channelId ?? null, account: p.account ?? null, status: p.status,
        sent_at: p.sentAt ?? null, due_at: p.dueAt ?? null, link: p.link ?? null, text: p.text ?? "", video_title: p.videoTitle ?? null,
        duration_s: dur, episode_id: m.id, match_method: m.method, error: p.error ?? null,
        tags_at_publish: p.status === "sent" && ep ? JSON.stringify(ep) : null, now: fetchedAt,
      });
      const x = p.metrics;
      if (p.status !== "sent" || !x || !p.metricsUpdatedAt || !p.sentAt) continue;
      const age = (new Date(p.metricsUpdatedAt) - new Date(p.sentAt)) / 3.6e6;
      if (age < 0) continue; // measured before it went out: not a real reading
      const r = snap.run(p.id, p.metricsUpdatedAt, fetchedAt, age, x.views ?? null, x.reach ?? null, x.reactions ?? x.likes ?? null,
        x.comments ?? null, x.shares ?? null, x.saves ?? null, x.engagementRate ?? null, x.averageTimeWatched ?? null,
        x.totalTimeWatched ?? null, source, JSON.stringify(x));
      snaps += Number(r.changes);
    }
    db.exec("commit");
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
  return { posts: posts.length, newSnapshots: snaps };
}

export function addFollowers(db, service, account, count, at = new Date().toISOString(), source = "manual") {
  db.prepare("insert or replace into followers (service, account, at, count, source) values (?, ?, ?, ?, ?)").run(service, account, at, count, source);
}

export function linkPost(db, postId, episodeId) {
  const r = db.prepare("update posts set episode_id = ?, match_method = 'manual' where id = ?").run(episodeId, postId);
  if (!r.changes) throw new Error(`no post ${postId}`);
}
