#!/usr/bin/env node
// Series analytics. See SCRIPT_GUIDE.md "Analytics".
//
//   node src/cli/analytics.mjs collect [--force]   fetch from Buffer if due, update the database and dashboard
//   node src/cli/analytics.mjs import <file.json>  load a snapshot saved from the Buffer MCP
//   node src/cli/analytics.mjs daily | weekly      write the daily briefing / weekly review (collects first)
//   node src/cli/analytics.mjs dashboard           rebuild output/analytics/dashboard.html
//   node src/cli/analytics.mjs status              data health and what's been collected
//   node src/cli/analytics.mjs followers <tiktok|instagram> <count> [ISO time]   record a real follower count
//   node src/cli/analytics.mjs link <post id> <episode id>                       fix a post's episode by hand
//   node src/cli/analytics.mjs schedule install [--export-dir <folder>] | uninstall | status
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { paths } from "../config.mjs";
import { SERIES } from "../series.mjs";
import { openDb, syncEpisodes, storePosts, logRun, kvGet, kvSet, addFollowers, linkPost, ANALYTICS_DIR, DB_FILE } from "../analytics/store.mjs";
import { apiKey, fetchPosts, fromFile, ACCOUNT } from "../analytics/buffer.mjs";
import { analyse, SETTINGS, svcName, postLabel } from "../analytics/analyse.mjs";
import { dailyBriefing, weeklyReview, dashboard, writeReport } from "../analytics/report.mjs";

const [cmd = "status", ...args] = process.argv.slice(2);
const flag = (f) => args.includes(f);
const db = openDb();
syncEpisodes(db);

// Fetch hourly while any post is young enough to hit a milestone (or one is due), otherwise every 6 hours.
function due(now = new Date()) {
  const last = kvGet(db, "lastFetchAttempt");
  const since = last ? (now - new Date(last)) / 3.6e6 : Infinity;
  const young = db.prepare("select count(*) n from posts where (status = 'sent' and sent_at > ?) or (status = 'scheduled' and due_at < ?)")
    .get(new Date(now - 82 * 3.6e6).toISOString(), new Date(+now + 3.6e6).toISOString()).n;
  return since >= (young ? 0.83 : 6);
}

async function collect(force = false) {
  const key = apiKey();
  if (!key) {
    logRun(db, "collect", false, "no Buffer API key");
    console.log("No Buffer API key, so nothing was fetched. Store one in the Keychain (see SCRIPT_GUIDE.md, Analytics), or import an MCP snapshot.");
    return false;
  }
  if (!force && !due()) { console.log("Not due; skipped Buffer."); return true; }
  kvSet(db, "lastFetchAttempt", new Date().toISOString());
  try {
    const posts = await fetchPosts(key);
    const r = storePosts(db, posts, { source: "buffer-api" });
    kvSet(db, "lastFetchOk", new Date().toISOString());
    logRun(db, "collect", true, `${r.posts} posts, ${r.newSnapshots} new snapshots`);
    console.log(`Buffer: ${r.posts} posts, ${r.newSnapshots} new snapshots.`);
    return true;
  } catch (e) {
    logRun(db, "collect", false, e.message);
    console.error(`Buffer collection failed: ${e.message}`);
    return false;
  }
}

function rebuild() {
  const a = analyse(db);
  const out = writeReport("dashboard.html", dashboard(a), a);
  return { a, dashboard: out.file };
}

const LABELS = { collect: "collect", daily: "daily", weekly: "weekly" };
const plistPath = (job) => path.join(os.homedir(), "Library/LaunchAgents", `${SERIES.scheduleLabel}.${job}.plist`);
function plist(job, when, exportDir) {
  const logDir = path.join(ANALYTICS_DIR, "logs");
  const x = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const env = { PATH: "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin", ...(exportDir ? { ANALYTICS_EXPORT_DIR: exportDir } : {}) };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${SERIES.scheduleLabel}.${job}</string>
  <key>ProgramArguments</key><array><string>${x(process.execPath)}</string><string>--no-warnings</string><string>${x(path.join(paths.root, "src/cli/analytics.mjs"))}</string><string>${LABELS[job]}</string></array>
  <key>WorkingDirectory</key><string>${x(paths.root)}</string>
  <key>EnvironmentVariables</key><dict>${Object.entries(env).map(([k, v]) => `<key>${k}</key><string>${x(v)}</string>`).join("")}</dict>
  ${when}
  <key>StandardOutPath</key><string>${x(path.join(logDir, `${job}.log`))}</string>
  <key>StandardErrorPath</key><string>${x(path.join(logDir, `${job}.log`))}</string>
  <key>ProcessType</key><string>Background</string>
</dict></plist>
`;
}
const JOBS = {
  collect: "<key>StartInterval</key><integer>3600</integer><key>RunAtLoad</key><true/>",
  daily: "<key>StartCalendarInterval</key><dict><key>Hour</key><integer>7</integer><key>Minute</key><integer>30</integer></dict>",
  weekly: "<key>StartCalendarInterval</key><dict><key>Weekday</key><integer>1</integer><key>Hour</key><integer>7</integer><key>Minute</key><integer>40</integer></dict>",
};

function schedule(sub) {
  const uid = String(process.getuid());
  if (sub === "install") {
    const i = args.indexOf("--export-dir");
    const exportDir = i >= 0 ? path.resolve(args[i + 1]) : process.env.ANALYTICS_EXPORT_DIR || null;
    fs.mkdirSync(path.join(ANALYTICS_DIR, "logs"), { recursive: true });
    for (const [job, when] of Object.entries(JOBS)) {
      const p = plistPath(job);
      try { execFileSync("launchctl", ["bootout", `gui/${uid}`, p], { stdio: "ignore" }); } catch {}
      fs.writeFileSync(p, plist(job, when, exportDir));
      execFileSync("launchctl", ["bootstrap", `gui/${uid}`, p]);
      console.log(`installed ${p}`);
    }
    console.log(`Hourly collection, daily briefing at 07:30, weekly review Mondays 07:40.${exportDir ? ` Briefings also copied to ${exportDir}.` : ""}`);
  } else if (sub === "uninstall") {
    for (const job of Object.keys(JOBS)) {
      const p = plistPath(job);
      try { execFileSync("launchctl", ["bootout", `gui/${uid}`, p], { stdio: "ignore" }); } catch {}
      if (fs.existsSync(p)) fs.unlinkSync(p);
      console.log(`removed ${p}`);
    }
  } else {
    for (const job of Object.keys(JOBS)) {
      let state = "not installed";
      try { const o = execFileSync("launchctl", ["print", `gui/${uid}/${SERIES.scheduleLabel}.${job}`], { stdio: ["ignore", "pipe", "ignore"] }).toString(); state = (o.match(/last exit code = (.*)/)?.[1] ?? "loaded"); state = `loaded, last exit ${state}`; } catch {}
      console.log(`${job.padEnd(8)} ${state}`);
    }
  }
}

switch (cmd) {
  case "collect": {
    await collect(flag("--force"));
    console.log(`dashboard: ${rebuild().dashboard}`);
    break;
  }
  case "import": {
    const file = args[0];
    if (!file) throw new Error("usage: analytics import <file.json>");
    const { fetchedAt, posts } = fromFile(JSON.parse(fs.readFileSync(file, "utf8")));
    const r = storePosts(db, posts, { source: "buffer-mcp", fetchedAt });
    kvSet(db, "lastFetchOk", fetchedAt);
    logRun(db, "import", true, `${file}: ${r.posts} posts, ${r.newSnapshots} new snapshots`);
    console.log(`Imported ${r.posts} posts, ${r.newSnapshots} new snapshots (measured ${fetchedAt}).`);
    console.log(`dashboard: ${rebuild().dashboard}`);
    break;
  }
  case "daily":
  case "weekly": {
    await collect();
    const { a } = rebuild();
    const r = writeReport(cmd, cmd === "daily" ? dailyBriefing(a) : weeklyReview(a), a);
    logRun(db, cmd, true, r.exported || r.file);
    console.log(`${cmd}: ${r.file}${r.exported ? `\ncopied to: ${r.exported}` : ""}`);
    break;
  }
  case "dashboard":
    console.log(rebuild().dashboard);
    break;
  case "followers": {
    const [svc, count, at] = args;
    if (!["tiktok", "instagram"].includes(svc) || !/^\d+$/.test(count || "")) throw new Error("usage: analytics followers <tiktok|instagram> <count> [ISO time]");
    addFollowers(db, svc, ACCOUNT, Number(count), at || new Date().toISOString(), "manual");
    console.log(`Recorded ${svcName(svc)} followers: ${count}.`);
    rebuild();
    break;
  }
  case "link":
    linkPost(db, args[0], args[1]);
    console.log(`Linked ${args[0]} to ${args[1]}.`);
    rebuild();
    break;
  case "schedule":
    schedule(args[0]);
    break;
  case "status": {
    const { a } = rebuild();
    const n = (q) => db.prepare(q).get().n;
    console.log(`database   ${DB_FILE}`);
    console.log(`episodes   ${a.eps.length} classified`);
    console.log(`posts      ${a.sent.length} sent, ${a.scheduled.length} scheduled, ${n("select count(*) n from snapshots")} snapshots, ${n("select count(*) n from followers")} follower readings`);
    console.log(`buffer key ${apiKey() ? "found" : "missing"}; last good fetch ${a.lastFetch || "never"}`);
    for (const p of a.sent) console.log(`  ${postLabel(p).padEnd(42)} ${SETTINGS.milestones.map((T) => `${T}h:${p.milestones[T].status === "ok" ? p.milestones[T].views : p.milestones[T].status}`).join("  ")}`);
    for (const x of [...a.flags.restriction, ...a.flags.fatigue, ...a.flags.health]) console.log(`! ${x}`);
    break;
  }
  default:
    console.log("commands: collect [--force] | import <file> | daily | weekly | dashboard | status | followers <svc> <n> | link <post> <episode> | schedule install|uninstall|status");
}
