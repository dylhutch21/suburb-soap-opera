// Turns the stored snapshots into evidence. Rules that keep it honest:
//  - Nothing is estimated. A milestone with no Buffer measurement near it is "missed" or "pending", never interpolated.
//  - Posts are compared at the same age (2/24/48/72 h after publication) and within their own platform.
//  - Every comparison reports its sample size; small samples are labelled insufficient and not acted on.
//  - Findings are associations between tags and performance, not causes. Many tags are tested at once, so
//    p-values are corrected (Benjamini-Hochberg) and only corrected results count as consistent.
import { SERIES } from "../series.mjs";
import { MECHANISMS, DYNAMICS, SUBJECTS, HOOKS, PUNCHLINES } from "../pipeline/tags.mjs";
import { episodes, kvGet, seriesItems } from "./store.mjs";

export const SETTINGS = {
  milestones: [2, 24, 48, 72],
  // a measurement counts for a milestone if Buffer took it inside this window (hours after publication)
  windows: { 2: [1, 4], 24: [18, 30], 48: [42, 54], 72: [66, 80] },
  rollingPosts: 10,     // benchmark = median of the previous N posts on the platform at the same age
  minBaseline: 5,       // fewer earlier posts than this: no benchmark, so no breakout call
  breakout: 2.0,        // views >= 2x the rolling benchmark at the same age
  strong: 1.5,
  restrictionRatio: 0.15, // 24 h views under 15% of benchmark: possible restriction, check the app
  analysisAge: 72,      // main age for "what works"; 24 h analysis is reported alongside
  minGroup: 5,          // a tag value needs this many posts (and the rest too) to be judged
  minCorr: 8,           // numeric correlations need this many posts
  shrinkK: 4,           // allocation: each tag value's mean is shrunk towards average as if it had k average posts
  explore: 0.25,        // share of the suggested mix kept for experiments
  permutations: 4000,
};
const SERVICE = { tiktok: "TikTok", instagram: "Instagram" };
export const svcName = (s) => SERVICE[s] || s;

// ── small statistics helpers ──────────────────────────────────────────────────
export const median = (a) => { const s = a.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const rate = (n, d) => (n != null && d ? n / d : null);
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); // deterministic, so reports are reproducible
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length);
  for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; }
  return r;
}
function pearson(x, y) {
  const mx = mean(x), my = mean(y); let n = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return dx && dy ? n / Math.sqrt(dx * dy) : 0;
}
export const spearman = (x, y) => pearson(ranks(x), ranks(y));
function permP(stat, x, y, fn) {
  seed = 12345; let hit = 0; const yy = [...y];
  for (let i = 0; i < SETTINGS.permutations; i++) if (Math.abs(fn(x, shuffle(yy))) >= Math.abs(stat) - 1e-12) hit++;
  return (hit + 1) / (SETTINGS.permutations + 1);
}
function bh(tests) { // Benjamini-Hochberg q-values, in place
  const t = tests.filter((x) => x.p != null).sort((a, b) => a.p - b.p), m = t.length;
  let prev = 1; for (let i = m - 1; i >= 0; i--) { prev = Math.min(prev, (t[i].p * m) / (i + 1)); t[i].q = prev; }
}
const band = (n) => (n == null ? null : n <= 2 ? "1–2" : n <= 4 ? "3–4" : n <= 6 ? "5–6" : n <= 8 ? "7–8" : "9–10");
const lenBand = (s) => (s == null ? null : s < 36 ? "under 36s" : s < 46 ? "36–45s" : s < 56 ? "46–55s" : "56s+");

// ── per-post facts ────────────────────────────────────────────────────────────
function rates(s, duration, service) {
  if (!s) return null;
  const inter = (s.likes ?? 0) + (s.comments ?? 0) + (s.shares ?? 0) + (s.saves ?? 0);
  return {
    views: s.views, reach: s.reach, likes: s.likes, comments: s.comments, shares: s.shares, saves: s.saves,
    ageH: s.age_h, measuredAt: s.metrics_at,
    shareRate: rate(s.shares, s.views), commentRate: rate(s.comments, s.views), likeRate: rate(s.likes, s.views),
    saveRate: service === "instagram" ? rate(s.saves, s.views) : null, // TikTok saves are not in Buffer
    engagementRate: s.views ? inter / s.views : null,
    platformEngagementRate: s.eng_rate,
    avgWatch: s.avg_watch,
    // proxy: Buffer has average watch time but no retention curve. Can exceed 100% when people rewatch.
    completion: s.avg_watch != null && duration ? s.avg_watch / duration : null,
    viewsPerReach: service === "instagram" && s.reach ? s.views / s.reach : null,
  };
}

export function buildPosts(db, now = new Date()) {
  const eps = new Map(episodes(db).map((e) => [e.id, e]));
  const items = seriesItems();
  const snaps = db.prepare("select * from snapshots order by age_h").all();
  const byPost = new Map();
  for (const s of snaps) byPost.set(s.post_id, [...(byPost.get(s.post_id) || []), s]);
  return db.prepare("select * from posts order by coalesce(sent_at, due_at)").all().map((p) => {
    const ep = p.tags_at_publish ? JSON.parse(p.tags_at_publish) : eps.get(p.episode_id) || null;
    const current = eps.get(p.episode_id);
    const duration = p.duration_s || ep?.length || null;
    const list = byPost.get(p.id) || [];
    const ageNow = p.sent_at ? (now - new Date(p.sent_at)) / 3.6e6 : null;
    const milestones = {};
    for (const T of SETTINGS.milestones) {
      const [lo, hi] = SETTINGS.windows[T];
      const inWin = list.filter((s) => s.age_h >= lo && s.age_h <= hi).sort((a, b) => Math.abs(a.age_h - T) - Math.abs(b.age_h - T));
      const status = inWin.length ? "ok" : ageNow == null ? "n/a" : ageNow < hi ? "pending" : "missed";
      milestones[T] = { status, ...(inWin.length ? rates(inWin[0], duration, p.service) : {}) };
    }
    return {
      id: p.id, service: p.service, status: p.status, sentAt: p.sent_at, dueAt: p.due_at, link: p.link, text: p.text,
      error: p.error, episodeId: p.episode_id, matchMethod: p.match_method, ep, duration, ageNow,
      format: eps.has(p.episode_id) ? "pilot" : items.get(p.episode_id) ?? null, // pilot | meme | confessional | anchor | null (unmatched)
      classifiedLate: !!(current && p.sent_at && current.classifiedAt > p.sent_at),
      latest: rates(list.at(-1), duration, p.service), snapshots: list.length, milestones,
    };
  });
}

// ── benchmarks and breakouts ──────────────────────────────────────────────────
export function benchmark(posts) {
  const sent = posts.filter((p) => p.status === "sent" && p.sentAt).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  for (const p of sent) {
    p.bench = {};
    for (const T of SETTINGS.milestones) {
      const m = p.milestones[T];
      const prior = sent.filter((q) => q.service === p.service && q.sentAt < p.sentAt && q.milestones[T].status === "ok").slice(-SETTINGS.rollingPosts);
      // leave-one-out platform median: used for "what works" so early posts can be compared too
      const others = sent.filter((q) => q.service === p.service && q !== p && q.milestones[T].status === "ok");
      const rollMed = prior.length >= SETTINGS.minBaseline ? median(prior.map((q) => q.milestones[T].views)) : null;
      const looMed = others.length ? median(others.map((q) => q.milestones[T].views)) : null;
      const idx = m.status === "ok" && rollMed ? m.views / rollMed : null;
      p.bench[T] = {
        baselineN: prior.length, rollingMedian: rollMed, index: idx,
        relative: m.status === "ok" && looMed ? Math.log2((m.views + 1) / (looMed + 1)) : null, // log2 vs typical post, same platform & age
        verdict: m.status !== "ok" ? null : idx == null ? "no baseline yet" : idx >= SETTINGS.breakout ? "breakout" : idx >= SETTINGS.strong ? "strong" : idx <= 0.5 ? "weak" : "typical",
        medianShareRate: prior.length >= SETTINGS.minBaseline ? median(prior.map((q) => q.milestones[T].shareRate)) : null,
        medianCompletion: prior.length >= SETTINGS.minBaseline ? median(prior.map((q) => q.milestones[T].completion)) : null,
      };
    }
  }
  return sent;
}

// ── per format (meme / confessional / anchor / pilot) ───────────────────────────
// Each format has a different job (memes: discovery, anchors: loyalty, confessionals: attachment), so each is
// judged on its own numbers and never ranked against the others on raw views.
// Per 1,000 views at the same age. Follows per post, profile visits, non-follower reach, retention curves,
// returning viewers and search traffic are NOT available from Buffer, so they are not shown.
export function byFormat(sent, T = 24) {
  const out = {};
  for (const p of sent) {
    const m = p.milestones[T]; if (m?.status !== "ok") continue;
    const k = `${p.format ?? "unmatched"}|${p.service}`;
    (out[k] ||= { format: p.format ?? "unmatched", service: p.service, rows: [] }).rows.push(m);
  }
  const per1k = (r) => (r == null ? null : r * 1000);
  return Object.values(out).map(({ format, service, rows }) => ({
    format, service, n: rows.length, age: T,
    medianViews: median(rows.map((r) => r.views)),
    sharesPer1k: per1k(median(rows.map((r) => r.shareRate))),
    commentsPer1k: per1k(median(rows.map((r) => r.commentRate))),
    likesPer1k: per1k(median(rows.map((r) => r.likeRate))),
    savesPer1k: service === "instagram" ? per1k(median(rows.map((r) => r.saveRate))) : null,
    medianCompletion: median(rows.map((r) => r.completion)),
  })).sort((a, b) => a.format.localeCompare(b.format) || a.service.localeCompare(b.service));
}

// one row per episode for analysis: its relative performance at age T on each platform, and averaged
function episodeScores(sent, T) {
  const by = new Map();
  for (const p of sent) {
    const r = p.bench?.[T]?.relative;
    if (r == null || !p.ep) continue;
    const e = by.get(p.ep.id) || { ep: p.ep, sentAt: p.sentAt, per: {} };
    e.per[p.service] = r; if (p.sentAt < e.sentAt) e.sentAt = p.sentAt;
    by.set(p.ep.id, e);
  }
  return [...by.values()].map((e) => ({ ...e, y: mean(Object.values(e.per)) })).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}

// ── what goes with stronger performance ──────────────────────────────────────
const FEATURES = [
  ["dynamic", "Dynamic"], ["mechanism", "Humour type"], ["subject", "Subject"], ["hook", "Hook type"], ["punchline", "Punchline type"],
  ["cast", "Cast"], ["set", "Set"], ["lengthBand", "Length"], ["darknessBand", "Darkness"], ["absurdityBand", "Absurdity"],
  ["relatabilityBand", "Relatability"], ...Object.entries(SERIES.cast.tracked),
  ["fbomb", "Has an f-word"], ["night", "Night-time"], ["malfunction", "Malfunction"],
];
const NUMERIC = [["darkness", "Darkness"], ["absurdity", "Absurdity"], ["relatability", "Relatability"], ["length", "Length (s)"], ["words", "Words"]];
const featureOf = (ep, k) => ({ lengthBand: lenBand(ep.length), darknessBand: band(ep.darkness), absurdityBand: band(ep.absurdity), relatabilityBand: band(ep.relatability),
  malfunction: ep.malfunction ?? ep.glitch }[k] ?? ep[k]); // tags frozen before 1 Dec 2026 called it "glitch"

/** Dylan's running tests: one tag compared with everything else, reported even while the sample is too small to judge. */
export const TESTS = SERIES.tests; // series.json "tests"
export function testResults(rows) {
  return TESTS.map(([k, label, value]) => {
    const a = rows.filter((r) => featureOf(r.ep, k) === value), b = rows.filter((r) => featureOf(r.ep, k) !== value);
    const t = correlate(rows).find((x) => x.key === k && x.value === String(value));
    return { label, n: a.length, rest: b.length, with: a.length ? 2 ** mean(a.map((r) => r.y)) : null, without: b.length ? 2 ** mean(b.map((r) => r.y)) : null,
      episodes: a.map((r) => r.ep.episode), confidence: t?.confidence ?? "insufficient sample", p: t?.p ?? null };
  });
}
const diffMeans = (x, y) => { const a = [], b = []; x.forEach((g, i) => (g ? a : b).push(y[i])); return a.length && b.length ? mean(a) - mean(b) : 0; };

export function correlate(rows) {
  const tests = [];
  const y = rows.map((r) => r.y);
  for (const [k, label] of FEATURES) {
    const vals = [...new Set(rows.map((r) => String(featureOf(r.ep, k))))].filter((v) => v !== "null" && v !== "undefined" && v !== "");
    if (vals.length < 2) continue;
    for (const v of vals) {
      const g = rows.map((r) => String(featureOf(r.ep, k)) === v);
      const n = g.filter(Boolean).length, rest = rows.length - n;
      const d = diffMeans(g, y);
      const enough = n >= SETTINGS.minGroup && rest >= SETTINGS.minGroup;
      tests.push({ kind: "group", key: k, label, value: v, n, rest, effect: d, ratio: 2 ** d, p: n >= 3 && rest >= 3 ? permP(d, g, y, diffMeans) : null, enough });
    }
  }
  for (const [k, label] of NUMERIC) {
    const pairs = rows.filter((r) => r.ep[k] != null);
    if (pairs.length < 3) continue;
    const x = pairs.map((r) => r.ep[k]), yy = pairs.map((r) => r.y);
    const rho = spearman(x, yy);
    tests.push({ kind: "numeric", key: k, label, n: pairs.length, rho, p: pairs.length >= 5 ? permP(rho, x, yy, spearman) : null, enough: pairs.length >= SETTINGS.minCorr });
  }
  bh(tests);
  for (const t of tests) {
    t.confidence = !t.enough ? "insufficient sample" : t.q != null && t.q < 0.1 ? "consistent" : t.p != null && t.p < 0.1 ? "suggestive" : "no clear link";
  }
  return tests;
}

// ── darkness and audience growth ─────────────────────────────────────────────
function partialRank(x, y, z) {
  const rxy = spearman(x, y), rxz = spearman(x, z), ryz = spearman(y, z);
  const d = Math.sqrt((1 - rxz ** 2) * (1 - ryz ** 2));
  return d ? (rxy - rxz * ryz) / d : null;
}
export function darknessStudy(rows, followers, sent) {
  const out = { n: rows.length };
  const x = rows.map((r) => r.ep.darkness), y = rows.map((r) => r.y), order = rows.map((_, i) => i);
  if (rows.length >= 3) {
    out.rho = spearman(x, y);
    out.trend = spearman(order, x); // is darkness rising over time?
    out.perfTrend = spearman(order, y);
    out.partial = partialRank(x, y, order); // darkness vs performance with posting order held constant
    out.p = rows.length >= 5 ? permP(out.rho, x, y, spearman) : null;
  }
  out.enough = rows.length >= SETTINGS.minCorr;
  const recent = rows.slice(-5).map((r) => r.ep.darkness), early = rows.slice(0, 5).map((r) => r.ep.darkness);
  out.recentDarkness = mean(recent); out.earlyDarkness = mean(early);
  // growth: followers gained per day after each post, only where real readings bracket the 3 days after it
  out.growth = [];
  for (const svc of Object.keys(followers)) {
    const f = followers[svc];
    for (const p of sent.filter((q) => q.service === svc && q.ep)) {
      const t0 = new Date(p.sentAt).getTime();
      const before = [...f].reverse().find((r) => new Date(r.at).getTime() <= t0 && t0 - new Date(r.at).getTime() < 2 * 864e5);
      const after = f.find((r) => new Date(r.at).getTime() >= t0 + 2 * 864e5 && new Date(r.at).getTime() <= t0 + 5 * 864e5);
      if (before && after) out.growth.push({ service: svc, ep: p.ep.id, darkness: p.ep.darkness, perDay: (after.count - before.count) / ((new Date(after.at) - new Date(before.at)) / 864e5) });
    }
  }
  if (out.growth.length >= 3) out.growthRho = spearman(out.growth.map((g) => g.darkness), out.growth.map((g) => g.perDay));
  out.growthEnough = out.growth.length >= SETTINGS.minCorr;
  return out;
}

// ── flags ─────────────────────────────────────────────────────────────────────
export function flags(db, posts, sent, rows, eps, now = new Date()) {
  const f = { restriction: [], missing: [], fatigue: [], health: [] };
  for (const p of posts.filter((x) => x.status === "error")) f.restriction.push(`${label(p)} failed to publish: ${p.error || "no reason given"}`);
  for (const p of sent) {
    if (p.ageNow > 30 && !p.snapshots) f.restriction.push(`${label(p)} has no numbers ${Math.round(p.ageNow)}h after posting (removed, private, or under review?). Check the app.`);
    const b = p.bench?.[24], m = p.milestones[24];
    if (m.status === "ok" && b?.rollingMedian && m.views < SETTINGS.restrictionRatio * b.rollingMedian)
      f.restriction.push(`${label(p)}: ${m.views} views at 24h vs a typical ${Math.round(b.rollingMedian)}. That is low enough to suggest a restriction or a flagged sound. Check the post in the app. This is a hypothesis; the low number alone doesn't confirm it.`);
    if (!p.episodeId) f.missing.push(`${svcName(p.service)} post ${p.sentAt?.slice(0, 10)} "${p.text.slice(0, 50)}" isn't matched to an episode. Link it with: analytics link ${p.id} <episode id>`);
  }
  for (const T of SETTINGS.milestones) {
    const missed = sent.filter((p) => p.milestones[T].status === "missed");
    if (missed.length) f.missing.push(`${T}h: no Buffer measurement for ${missed.length} of ${sent.length} posts (${short(missed)}). Buffer refreshes about daily, so early milestones are often skipped; nothing is filled in.`);
  }
  const late = [...new Set(sent.filter((p) => p.classifiedLate).map((p) => p.ep.episode))];
  if (late.length) f.missing.push(`Episodes ${late.join(", ")} were classified after they were published, so their tags may reflect hindsight.`);
  const incomplete = eps.filter((e) => !e.subject || !e.hook || !e.punchline || e.relatability == null);
  if (incomplete.length) f.missing.push(`Episodes missing classification: ${incomplete.map((e) => e.episode).join(", ")}.`);
  if (sent.some((p) => p.service === "tiktok")) f.missing.push("TikTok: Buffer gives no saves or reach, so save rate is Instagram-only.");
  f.missing.push("Neither platform gives a retention curve through Buffer. \"Completion\" is average watch time ÷ length.");
  const fol = db.prepare("select count(*) n from followers").get().n;
  if (!fol) f.missing.push("No follower counts recorded, so follower conversion and growth can't be measured yet. Add readings with: analytics followers <tiktok|instagram> <count>");

  // fatigue: a tag value whose last 3 episodes each did worse than the one before, ending below its own earlier average
  for (const k of ["dynamic", "subject", "mechanism", "hook", "punchline"]) {
    const vals = new Set(rows.map((r) => r.ep[k]));
    for (const v of vals) {
      const ys = rows.filter((r) => r.ep[k] === v).map((r) => r.y);
      if (ys.length < 5) continue;
      const last = ys.slice(-3), early = mean(ys.slice(0, -3));
      if (last[0] > last[1] && last[1] > last[2] && mean(last) < early) f.fatigue.push(`${v} (${k}): the last 3 episodes each did worse than the one before, and below its earlier average (n=${ys.length}). Possible fatigue.`);
    }
  }
  const recentEps = eps.filter((e) => posts.some((p) => p.episodeId === e.id && p.status === "sent")).slice(-6);
  if (recentEps.length >= 6) for (const k of ["dynamic", "subject"]) {
    const c = {}; recentEps.forEach((e) => (c[e[k]] = (c[e[k]] || 0) + 1));
    for (const [v, n] of Object.entries(c)) if (n >= 3) f.fatigue.push(`${v} (${k}) is in ${n} of the last 6 published episodes. Heavy rotation; watch for fatigue.`);
  }
  if (rows.length >= 10) {
    const a = median(rows.slice(-5).map((r) => r.y)), b = median(rows.slice(-10, -5).map((r) => r.y));
    if (a < b - 0.5) f.fatigue.push(`The last 5 episodes performed ${(2 ** (b - a)).toFixed(1)}× worse than the 5 before (typical-post basis). Account-level slowdown or fatigue.`);
  }

  // data health
  const last = db.prepare("select at, ok, detail from runs where kind = 'collect' order by at desc limit 1").get();
  const lastOk = kvGet(db, "lastFetchOk");
  if (!lastOk) f.health.push("Buffer has never been collected automatically. Store the API key (see SCRIPT_GUIDE.md, Analytics).");
  else if (now - new Date(lastOk) > 26 * 3.6e6) f.health.push(`Last successful Buffer collection was ${lastOk.slice(0, 16).replace("T", " ")} UTC (over a day ago).`);
  if (last && !last.ok) f.health.push(`Last collection failed: ${last.detail}`);
  return f;
}
const short = (ps) => { const e = [...new Set(ps.map((p) => p.ep ? `Ep ${p.ep.episode}` : "unmatched"))]; return e.length > 6 ? `${e.slice(0, 6).join(", ")} and ${e.length - 6} more` : e.join(", "); };
const label = (p) => `${p.ep ? `Ep ${p.ep.episode} "${p.ep.title}"` : "Unmatched post"} on ${svcName(p.service)}`;
export { label as postLabel };

// ── suggested mix and concepts (suggestions only: Dylan decides) ──────────────
function shrunk(rows, k) {
  const g = {};
  for (const r of rows) (g[r.ep[k]] ||= []).push(r.y);
  return Object.fromEntries(Object.entries(g).map(([v, ys]) => [v, { n: ys.length, mean: mean(ys), shrunk: (ys.reduce((a, b) => a + b, 0)) / (ys.length + SETTINGS.shrinkK) }]));
}
export function allocation(rows, eps, slots) {
  const used = {};
  for (const e of eps.slice(-10)) used[e.dynamic] = (used[e.dynamic] || 0) + 1;
  const s = shrunk(rows, "dynamic");
  const validated = Object.values(s).some((x) => x.n >= SETTINGS.minGroup);
  const plan = Object.fromEntries(DYNAMICS.map((d) => [d, 0]));
  if (!validated) {
    // no evidence yet: spread evenly, favouring what's been used least lately
    const order = [...DYNAMICS].sort((a, b) => (used[a] || 0) - (used[b] || 0));
    for (let i = 0; i < slots; i++) plan[order[i % order.length]]++;
    return { validated, slots, plan, used, scores: s, note: "No dynamic has enough measured episodes yet, so this is an even rotation weighted to the least-used. It is not evidence-based." };
  }
  const exploit = Math.round(slots * (1 - SETTINGS.explore)), explore = slots - exploit;
  const w = DYNAMICS.filter((d) => s[d]?.n).map((d) => [d, 2 ** s[d].shrunk]), tot = w.reduce((a, [, x]) => a + x, 0); // only measured dynamics earn evidence slots
  const raw = w.map(([d, x]) => [d, (exploit * x) / tot]);
  raw.forEach(([d, x]) => (plan[d] += Math.floor(x)));
  let left = exploit - Object.values(plan).reduce((a, b) => a + b, 0);
  raw.sort((a, b) => (b[1] % 1) - (a[1] % 1)).forEach(([d]) => left-- > 0 && plan[d]++);
  const thin = [...DYNAMICS].sort((a, b) => (s[a]?.n || 0) - (s[b]?.n || 0));
  for (let i = 0; i < explore; i++) plan[thin[i % thin.length]]++;
  return { validated, slots, plan, used, scores: s, note: `${exploit} slots follow the measured results (shrunk towards average, so small samples count for less); ${explore} are kept for under-tested dynamics.` };
}

// Three starting points, each a different bet: what the evidence backs, what looks good but needs more episodes,
// and an experiment with the least-used options. Tags already in heavy rotation are avoided.
export function concepts(rows, eps) {
  const recent = eps.slice(-6);
  const heavy = (k, v) => recent.filter((e) => e[k] === v).length >= 3;
  const vocab = { dynamic: DYNAMICS, mechanism: MECHANISMS, subject: SUBJECTS, hook: HOOKS, punchline: PUNCHLINES };
  const pick = (strategy, taken) => {
    const c = { strategy, basis: [] };
    for (const [k, vals] of Object.entries(vocab)) {
      const s = shrunk(rows, k), uses = (v) => eps.filter((e) => e[k] === v).length;
      let opts = vals.filter((v) => !heavy(k, v) && !taken.has(`${k}|${v}`));
      if (!opts.length) opts = vals;
      let v;
      if (strategy === "experiment") v = [...opts].sort((a, b) => uses(a) - uses(b))[0];
      else {
        const pool = opts.filter((x) => s[x] && (strategy === "evidence" ? s[x].n >= SETTINGS.minGroup : s[x].n < SETTINGS.minGroup) && s[x].mean > 0);
        const measured = opts.filter((x) => s[x]?.n && s[x].mean > 0).sort((a, b) => s[b].shrunk - s[a].shrunk);
        v = pool.sort((a, b) => s[b].shrunk - s[a].shrunk)[0] ?? measured[0] ?? [...opts].sort((a, b) => uses(a) - uses(b))[0];
      }
      c[k] = v;
      const x = s[v];
      c.basis.push(x ? `${k} ${v}: ${x.n} measured, ${(2 ** x.mean).toFixed(2)}× typical${x.n < SETTINGS.minGroup ? " (too few to rely on)" : ""}` : `${k} ${v}: untested`);
    }
    c.proven = Object.keys(vocab).filter((k) => (shrunk(rows, k)[c[k]]?.n ?? 0) >= SETTINGS.minGroup).length;
    return c;
  };
  const taken = new Set(), out = [];
  for (const st of ["evidence", "promising", "experiment"]) {
    const c = pick(st, taken);
    for (const k of Object.keys(vocab)) taken.add(`${k}|${c[k]}`);
    out.push(c);
  }
  return out;
}

// ── everything ────────────────────────────────────────────────────────────────
export function analyse(db, now = new Date()) {
  const eps = episodes(db);
  const posts = buildPosts(db, now);
  const sent = benchmark(posts);
  const followerRows = db.prepare("select * from followers order by at").all();
  const followers = {};
  for (const r of followerRows) (followers[r.service] ||= []).push(r);
  const byAge = {};
  for (const T of [24, SETTINGS.analysisAge]) {
    const rows = episodeScores(sent, T);
    const perPlatform = {};
    for (const svc of ["tiktok", "instagram"]) {
      const pr = rows.filter((r) => r.per[svc] != null).map((r) => ({ ...r, y: r.per[svc] }));
      perPlatform[svc] = { n: pr.length, tests: correlate(pr) };
    }
    byAge[T] = { rows, pooled: correlate(rows), perPlatform };
  }
  const main = byAge[SETTINGS.analysisAge].rows.length >= 3 ? byAge[SETTINGS.analysisAge].rows : byAge[24].rows;
  const mainAge = main === byAge[SETTINGS.analysisAge].rows ? SETTINGS.analysisAge : 24;
  // follower conversion: account-level only (Buffer has no per-post follows): followers gained per 1,000 views between readings
  const conversion = {};
  for (const [svc, f] of Object.entries(followers)) {
    if (f.length < 2) continue;
    const a = f.at(-2), b = f.at(-1);
    const views = sent.filter((p) => p.service === svc).reduce((t, p) => t + (p.latest?.views ?? 0), 0);
    conversion[svc] = { from: a.at, to: b.at, gained: b.count - a.count, followers: b.count, note: "Views can't be split exactly to the period between readings, so this uses the views gained by posts in between." };
    const inWin = sent.filter((p) => p.service === svc && p.sentAt >= a.at && p.sentAt <= b.at);
    const v = inWin.reduce((t, p) => t + (p.latest?.views ?? 0), 0);
    conversion[svc].perThousandViews = v ? ((b.count - a.count) / v) * 1000 : null;
    conversion[svc].totalViews = views;
  }
  const scheduled = posts.filter((p) => p.status === "scheduled").sort((a, b) => (a.dueAt || "").localeCompare(b.dueAt || ""));
  return {
    now: now.toISOString(), lastFetch: kvGet(db, "lastFetchOk"), eps, posts, sent, scheduled, followers, conversion, byAge, mainAge,
    formats: byFormat(sent, 24),
    darkness: darknessStudy(main, followers, sent),
    tests: testResults(main),
    flags: flags(db, posts, sent, main, eps, now),
    allocation: allocation(main, eps, 7), // the next 7 episodes
    concepts: concepts(main, eps),
    settings: SETTINGS,
  };
}
