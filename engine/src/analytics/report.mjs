// Written outputs: the daily briefing, the weekly strategic review (Markdown) and the dashboard (one HTML file,
// no internet needed). Everything is generated from the analysis; no language model, so no running cost.
import { SERIES } from "../series.mjs";
import fs from "node:fs";
import path from "node:path";
import { ANALYTICS_DIR } from "./store.mjs";
import { SETTINGS, svcName, postLabel, median } from "./analyse.mjs";

const pct = (x, d = 1) => (x == null ? "–" : `${(x * 100).toFixed(d)}%`);
const num = (x) => (x == null ? "–" : Math.round(x).toLocaleString("en-GB"));
const x2 = (x) => (x == null ? "–" : `${x.toFixed(2)}×`);
const day = (iso) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–");
const today = (now) => new Date(now).toLocaleDateString("en-CA", { timeZone: "Europe/London" });

function sampleNote(a) {
  const n = a.byAge[a.mainAge].rows.length;
  return n < SETTINGS.minGroup * 2
    ? `${n} episode${n === 1 ? "" : "s"} with ${a.mainAge}h results so far. Comparisons need ${SETTINGS.minGroup}+ episodes on each side, so treat anything below as provisional.`
    : `${n} episodes with ${a.mainAge}h results.`;
}

function findings(tests, limit = 6) {
  const real = tests.filter((t) => t.confidence === "consistent" || t.confidence === "suggestive");
  const desc = (t) => t.kind === "group"
    ? `${t.label} = ${t.value}: ${x2(t.ratio)} the views of other episodes (n=${t.n} vs ${t.rest}; p=${t.p?.toFixed(3) ?? "–"}, q=${t.q?.toFixed(2) ?? "–"}; ${t.confidence})`
    : `${t.label}: rank correlation ${t.rho.toFixed(2)} with performance (n=${t.n}; p=${t.p?.toFixed(3) ?? "–"}; ${t.confidence})`;
  return real.sort((a, b) => a.q - b.q).slice(0, limit).map(desc);
}

// ── daily ─────────────────────────────────────────────────────────────────────
export function dailyBriefing(a) {
  const now = new Date(a.now), since = now - 24 * 3.6e6;
  const L = [];
  L.push(`---\ndescription: "${SERIES.name} daily analytics briefing, ${today(now)}. Read it for how the page is doing."\n---\n`);
  L.push(`# ${SERIES.name}: daily analytics, ${new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}\n`);
  L.push(`Buffer numbers as of ${day(a.lastFetch)}. Buffer refreshes them about once a day, so some milestones arrive late or not at all.\n`);

  const fresh = a.sent.filter((p) => new Date(p.sentAt) >= since);
  const hits = [];
  for (const p of a.sent) for (const T of SETTINGS.milestones) {
    const m = p.milestones[T];
    if (m.status === "ok" && new Date(m.measuredAt) >= since) hits.push({ p, T, m, b: p.bench[T] });
  }
  L.push("## Last 24 hours");
  if (!fresh.length && !hits.length) L.push("- Nothing new posted and no new milestone numbers.");
  for (const p of fresh) L.push(`- Posted: ${postLabel(p)}, ${day(p.sentAt)}.`);
  for (const { p, T, m, b } of hits) {
    const vs = b.rollingMedian ? `, ${x2(b.index)} the typical ${Math.round(b.rollingMedian)} (${b.verdict})` : ` (no benchmark yet: ${b.baselineN}/${SETTINGS.minBaseline} earlier posts)`;
    L.push(`- ${postLabel(p)} at ${T}h: ${num(m.views)} views${vs}; share rate ${pct(m.shareRate, 2)}, engagement ${pct(m.engagementRate)}, average watch ${m.avgWatch?.toFixed(1) ?? "–"}s (${pct(m.completion, 0)} of length).`);
  }
  const breaks = a.sent.filter((p) => SETTINGS.milestones.some((T) => p.bench[T]?.verdict === "breakout" && new Date(p.milestones[T].measuredAt) >= since));
  if (breaks.length) L.push(`\n**Breakout:** ${breaks.map(postLabel).join("; ")}.`);

  const f = a.flags;
  const urgent = [...f.restriction, ...f.health];
  if (urgent.length) { L.push("\n## Needs a look"); urgent.forEach((x) => L.push(`- ${x}`)); }
  if (f.fatigue.length) { L.push("\n## Fatigue watch"); f.fatigue.forEach((x) => L.push(`- ${x}`)); }

  const next = a.scheduled.filter((p) => new Date(p.dueAt) - now < 36 * 3.6e6);
  if (next.length) { L.push("\n## Going out next"); next.forEach((p) => L.push(`- ${postLabel(p)}, ${day(p.dueAt)}.`)); }

  for (const [svc, c] of Object.entries(a.conversion)) L.push(`\n${svcName(svc)} followers: ${num(c.followers)} (${c.gained >= 0 ? "+" : ""}${c.gained} since ${c.from.slice(0, 10)}).`);
  L.push(`\n${sampleNote(a)} Dashboard: engine/output/analytics/dashboard.html.`);
  return L.join("\n") + "\n";
}

// ── weekly ────────────────────────────────────────────────────────────────────
export function weeklyReview(a) {
  const now = new Date(a.now), weekAgo = now - 7 * 864e5;
  const L = [];
  L.push(`---\ndescription: "${SERIES.name} weekly strategic review, week to ${today(now)}: what performed, what correlates, suggested content mix."\n---\n`);
  L.push(`# ${SERIES.name}: weekly review, week to ${new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}\n`);
  L.push(`These are suggestions. The creative calls and script approval stay with Dylan. ${sampleNote(a)}\n`);

  L.push("## This week, by platform (equal ages)");
  for (const svc of ["tiktok", "instagram"]) {
    const ps = a.sent.filter((p) => p.service === svc && new Date(p.sentAt) >= weekAgo);
    L.push(`\n**${svcName(svc)}**: ${ps.length} post${ps.length === 1 ? "" : "s"}.`);
    if (!ps.length) continue;
    L.push("\n| Episode | 2h | 24h | 48h | 72h | vs typical @24h | Share rate @24h | Completion @24h |\n|---|---|---|---|---|---|---|---|");
    for (const p of ps) {
      const c = (T) => (p.milestones[T].status === "ok" ? num(p.milestones[T].views) : p.milestones[T].status);
      const m = p.milestones[24], b = p.bench[24];
      L.push(`| ${p.ep ? `${p.ep.episode} ${p.ep.title}` : "unmatched"} | ${c(2)} | ${c(24)} | ${c(48)} | ${c(72)} | ${b?.index != null ? x2(b.index) : "no baseline"} | ${pct(m.shareRate, 2)} | ${pct(m.completion, 0)} |`);
    }
  }

  L.push("\n## By format (24h, medians, each format judged on its own job)");
  L.push("Memes are for discovery (reach, shares), anchors for loyalty (completion, comments), confessionals for attachment (comments, shares). Don't rank formats against each other on raw views. Follows, profile visits, non-follower reach, retention curves, returning viewers and search traffic aren't available from Buffer, so they're not here: read them in the TikTok and Instagram apps.");
  if (!a.formats.length) L.push("\nNo posts have a 24h reading yet.");
  else {
    L.push("\n| Format | Platform | Posts | Views | Shares /1k | Comments /1k | Likes /1k | Saves /1k | Completion |\n|---|---|---|---|---|---|---|---|---|");
    const k = (v) => (v == null ? "–" : v.toFixed(1));
    for (const r of a.formats) L.push(`| ${r.format} | ${svcName(r.service)} | ${r.n} | ${num(r.medianViews)} | ${k(r.sharesPer1k)} | ${k(r.commentsPer1k)} | ${k(r.likesPer1k)} | ${k(r.savesPer1k)} | ${pct(r.medianCompletion, 0)} |`);
  }

  L.push(`\n## What goes with stronger performance (${a.mainAge}h, each platform vs its own typical post)`);
  L.push("Correlation only. Episodes differ in many ways at once, and the posting day, the time and the account's growth all play a part. A tag that goes with higher views hasn't been shown to cause them. Only results that survive the multiple-testing correction are called consistent.");
  const pooled = findings(a.byAge[a.mainAge].pooled);
  L.push(pooled.length ? pooled.map((x) => `- ${x}`).join("\n") : "- Nothing clears the bar yet: samples are too small or the differences are within noise.");
  for (const svc of ["tiktok", "instagram"]) {
    const pp = a.byAge[a.mainAge].perPlatform[svc];
    const fs_ = findings(pp.tests, 3);
    L.push(`- ${svcName(svc)} only (n=${pp.n}): ${fs_.length ? fs_.join("; ") : "nothing clears the bar yet."}`);
  }
  const insufficient = a.byAge[a.mainAge].pooled.filter((t) => t.confidence === "insufficient sample").length;
  if (insufficient) L.push(`- ${insufficient} other comparisons have too few episodes to judge.`);

  const d = a.darkness;
  L.push("\n## Darkness and audience growth");
  if (d.n < 3) L.push(`- Not enough measured episodes yet (n=${d.n}).`);
  else {
    L.push(`- Darkness vs performance: rank correlation ${d.rho.toFixed(2)} (n=${d.n}${d.p != null ? `, p=${d.p.toFixed(3)}` : ""})${d.enough ? "" : `, below the ${SETTINGS.minCorr}-episode minimum, so provisional`}.`);
    L.push(`- With posting order held constant (the account may simply be growing while episodes get darker): ${d.partial?.toFixed(2) ?? "–"}.`);
    L.push(`- Is darkness rising over time? Trend ${d.trend.toFixed(2)}; average darkness first 5 episodes ${d.earlyDarkness?.toFixed(1)}, last 5 ${d.recentDarkness?.toFixed(1)}.`);
  }
  L.push(d.growth.length >= 3
    ? `- Darkness vs followers gained per day in the days after each post: ${d.growthRho.toFixed(2)} (n=${d.growth.length}${d.growthEnough ? "" : ", provisional"}).`
    : "- Follower growth can't be linked to darkness yet: it needs follower readings shortly before and 2–5 days after posts.");

  L.push("\n## Tests you're running");
  for (const t of a.tests) {
    const eps = t.episodes.length ? `Ep${t.episodes.length > 1 ? "s" : ""} ${t.episodes.join(", ")}` : "none measured yet";
    L.push(t.n
      ? `- ${t.label}: ${eps}. With it, ${x2(t.with)} the typical post; without it, ${x2(t.without)} (n=${t.n} vs ${t.rest}). ${t.confidence === "insufficient sample" ? `Too few to judge: needs ${SETTINGS.minGroup} episodes with it.` : `Reading: ${t.confidence}${t.p != null ? ` (p=${t.p.toFixed(3)})` : ""}.`}`
      : `- ${t.label}: no measured episodes yet.`);
  }
  const f = a.flags;
  if (f.fatigue.length || f.restriction.length) {
    L.push("\n## Flags");
    [...f.restriction, ...f.fatigue].forEach((x) => L.push(`- ${x}`));
  }

  const al = a.allocation;
  L.push("\n## Suggested mix for the next 7 episodes");
  L.push(al.note);
  L.push("\n| Dynamic | Suggested | Last 10 episodes | Measured eps | Avg vs typical |\n|---|---|---|---|---|");
  for (const [dyn, n] of Object.entries(al.plan)) {
    const s = al.scores[dyn];
    L.push(`| ${dyn} | ${n} | ${al.used[dyn] || 0} | ${s?.n || 0} | ${s ? x2(2 ** s.mean) : "–"} |`);
  }

  L.push("\n## Concepts to consider");
  L.push("Starting points only. Ask Claude to pitch any of them; nothing is written or rendered without your approval.");
  const an = (w) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);
  const head = { evidence: "Follow the evidence", promising: "Promising, needs more episodes", experiment: "Experiment" };
  a.concepts.forEach((c, i) => L.push(`${i + 1}. **${head[c.strategy]}${c.strategy === "evidence" && !c.proven ? " (nothing has enough data yet, so this leans on early signs)" : ""}:** ${c.dynamic} about ${c.subject}, played as ${c.mechanism}, opening on ${an(c.hook)} and landing on ${an(c.punchline)}.\n   Basis: ${c.basis.join("; ")}.`));

  L.push("\n## Data gaps");
  f.missing.forEach((x) => L.push(`- ${x}`));
  f.health.forEach((x) => L.push(`- ${x}`));
  return L.join("\n") + "\n";
}

// ── dashboard ─────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const COLORS = { tiktok: "var(--tt)", instagram: "var(--ig)" };

function lineChart(a) { // views by age, one line per post
  const W = 640, H = 280, P = 48;
  const series = a.sent.filter((p) => p.snapshots).map((p) => ({ p, pts: SETTINGS.milestones.map((T) => [T, p.milestones[T].views]).filter(([, v]) => v != null) })).filter((s) => s.pts.length);
  if (!series.length) return `<p class="empty">No milestone numbers yet.</p>`;
  const maxV = Math.max(10, ...series.flatMap((s) => s.pts.map(([, v]) => v)));
  const X = (t) => P + (t / 72) * (W - 2 * P), Y = (v) => H - P - (Math.log10(v + 1) / Math.log10(maxV + 1)) * (H - 2 * P);
  const ticks = [1, 10, 100, 1000, 10000, 100000].filter((v) => v <= maxV * 1.2);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Views by hours since posting">
    ${ticks.map((v) => `<line x1="${P}" x2="${W - P}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${P - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${num(v)}</text>`).join("")}
    ${SETTINGS.milestones.map((T) => `<text x="${X(T)}" y="${H - 12}" class="ax" text-anchor="middle">${T}h</text>`).join("")}
    ${series.map((s) => `<g><title>${esc(postLabel(s.p))}</title><polyline fill="none" stroke="${COLORS[s.p.service]}" stroke-width="2" points="${s.pts.map(([t, v]) => `${X(t)},${Y(v)}`).join(" ")}"/>
      ${s.pts.map(([t, v]) => `<circle cx="${X(t)}" cy="${Y(v)}" r="3" fill="${COLORS[s.p.service]}"><title>${esc(postLabel(s.p))}: ${num(v)} views at ${t}h</title></circle>`).join("")}</g>`).join("")}
  </svg>`;
}

function barChart(a, svc, T = 24) { // views at T h per post, with the rolling benchmark
  const ps = a.sent.filter((p) => p.service === svc);
  if (!ps.length) return `<p class="empty">No ${svcName(svc)} posts yet.</p>`;
  const W = 640, H = 200, P = 36, bw = Math.max(6, Math.min(40, (W - 2 * P) / ps.length - 4));
  const vals = ps.map((p) => p.milestones[T].views ?? 0), maxV = Math.max(10, ...vals, ...ps.map((p) => p.bench[T]?.rollingMedian ?? 0));
  const Y = (v) => H - P - (v / maxV) * (H - 2 * P);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${svcName(svc)} views at ${T} hours">
    <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" class="grid"/>
    <text x="${P - 6}" y="${Y(maxV) + 4}" class="ax" text-anchor="end">${num(maxV)}</text>
    ${ps.map((p, i) => {
      const x = P + i * (bw + 4), m = p.milestones[T], b = p.bench[T];
      const cls = b?.verdict === "breakout" ? "bk" : m.status === "ok" ? "" : "na";
      return `<g><title>${esc(postLabel(p))}: ${m.status === "ok" ? `${num(m.views)} views at ${T}h` : m.status}${b?.rollingMedian ? `; typical ${num(b.rollingMedian)}` : ""}</title>
        <rect x="${x}" y="${m.status === "ok" ? Y(m.views) : H - P - 3}" width="${bw}" height="${m.status === "ok" ? H - P - Y(m.views) : 3}" fill="${COLORS[svc]}" class="${cls}"/>
        ${b?.rollingMedian ? `<line x1="${x - 2}" x2="${x + bw + 2}" y1="${Y(b.rollingMedian)}" y2="${Y(b.rollingMedian)}" class="bench"/>` : ""}
        <text x="${x + bw / 2}" y="${H - P + 14}" class="ax" text-anchor="middle">${p.ep?.episode ?? "?"}</text></g>`;
    }).join("")}
  </svg>`;
}

function scatter(a) { // darkness vs relative performance
  const rows = a.byAge[a.mainAge].rows;
  if (!rows.length) return `<p class="empty">No measured episodes yet.</p>`;
  const W = 360, H = 260, P = 36;
  const ys = rows.map((r) => r.y), lo = Math.min(-1, ...ys), hi = Math.max(1, ...ys);
  const X = (d) => P + ((d - 1) / 9) * (W - 2 * P), Y = (v) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Darkness against performance">
    <line x1="${P}" x2="${W - P}" y1="${Y(0)}" y2="${Y(0)}" class="grid"/><text x="${W - P}" y="${Y(0) - 5}" class="ax" text-anchor="end">typical</text>
    <text x="${P}" y="${Y(hi) + 4}" class="ax">${x2(2 ** hi)}</text>
    ${[1, 4, 7, 10].map((d) => `<text x="${X(d)}" y="${H - 10}" class="ax" text-anchor="middle">${d}</text>`).join("")}
    <text x="${W / 2}" y="${H}" class="ax" text-anchor="middle">darkness</text>
    ${rows.map((r) => `<circle cx="${X(r.ep.darkness)}" cy="${Y(r.y)}" r="5" class="dot"><title>Ep ${r.ep.episode} ${esc(r.ep.title)}: darkness ${r.ep.darkness}, ${x2(2 ** r.y)} typical</title></circle>`).join("")}
  </svg>`;
}

export function dashboard(a) {
  const f = a.flags, T = a.mainAge;
  const tests = a.byAge[T].pooled.filter((t) => t.kind === "group").sort((x, y) => (x.q ?? 1) - (y.q ?? 1));
  const kpi = (label, value, sub = "") => `<div class="kpi"><div class="kl">${label}</div><div class="kv">${value}</div><div class="ks">${sub}</div></div>`;
  const tt = a.sent.filter((p) => p.service === "tiktok"), ig = a.sent.filter((p) => p.service === "instagram");
  const totalViews = (ps) => ps.reduce((t, p) => t + (p.latest?.views ?? 0), 0);
  const fol = (svc) => a.followers[svc]?.at(-1)?.count;
  const rows = a.posts.filter((p) => p.status !== "scheduled").map((p) => {
    const c = (T) => { const m = p.milestones[T], b = p.bench?.[T]; return m.status === "ok" ? `<td class="${b?.verdict || ""}">${num(m.views)}${b?.index != null ? `<small> ${x2(b.index)}</small>` : ""}</td>` : `<td class="na">${m.status}</td>`; };
    const l = p.latest;
    return `<tr><td>${p.ep ? `${p.ep.episode}. ${esc(p.ep.title)}` : "unmatched"}</td><td><span class="pill ${p.service}">${svcName(p.service)}</span></td><td>${day(p.sentAt)}</td>
      ${SETTINGS.milestones.map(c).join("")}<td>${pct(l?.shareRate, 2)}</td><td>${pct(l?.engagementRate)}</td><td>${pct(l?.completion, 0)}</td><td>${p.link ? `<a href="${esc(p.link)}">open</a>` : ""}</td></tr>`;
  }).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Series Analytics</title><style>
:root{--bg:#f7f6f3;--card:#fff;--fg:#1d1d1f;--mut:#6b6b70;--line:#e4e2dc;--tt:#e0245e;--ig:#7a5af8;--good:#0f8a4a;--bad:#c2410c}
@media (prefers-color-scheme:dark){:root{--bg:#141416;--card:#1d1d20;--fg:#ececef;--mut:#9a9aa3;--line:#2e2e33;--tt:#ff5c8a;--ig:#a28bff;--good:#3ccf7e;--bad:#ff8a4c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{max-width:1100px;margin:0 auto;padding:24px 16px 64px}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:0 0 12px}
.sub{color:var(--mut);margin:0 0 20px}.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:16px;overflow-x:auto}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}.kl{color:var(--mut);font-size:12px}.kv{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}.ks{color:var(--mut);font-size:12px}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--mut);font-weight:500;font-size:12px}
td small{color:var(--mut)}td.breakout{color:var(--good);font-weight:600}td.weak{color:var(--bad)}td.na{color:var(--mut);font-size:12px}
.pill{font-size:11px;padding:2px 6px;border-radius:99px;color:#fff}.pill.tiktok{background:var(--tt)}.pill.instagram{background:var(--ig)}
svg{width:100%;height:auto}.grid{stroke:var(--line)}.ax{fill:var(--mut);font-size:13px}.bench{stroke:var(--fg);stroke-width:2;stroke-dasharray:3 2}svg .bk{stroke:var(--good);stroke-width:3}svg .na{opacity:.3}.dot{fill:var(--fg);opacity:.7}
.empty{color:var(--mut)}ul{margin:0;padding-left:18px}li{margin:4px 0}.conf{font-size:12px;color:var(--mut)}.consistent{color:var(--good);font-weight:600}.suggestive{color:var(--fg)}
a{color:inherit}
</style></head><body><main>
<h1>${SERIES.name} analytics</h1>
<p class="sub">Generated ${day(a.now)} · Buffer numbers as of ${day(a.lastFetch)} · ${a.sent.length} sent posts, ${a.scheduled.length} scheduled · ${esc(sampleNote(a))}</p>
<div class="kpis">
${kpi("TikTok views", num(totalViews(tt)), `${tt.length} posts`)}${kpi("Instagram views", num(totalViews(ig)), `${ig.length} posts`)}
${kpi("TikTok followers", fol("tiktok") != null ? num(fol("tiktok")) : "–", fol("tiktok") != null ? "" : "not recorded")}${kpi("Instagram followers", fol("instagram") != null ? num(fol("instagram")) : "–", fol("instagram") != null ? "" : "not recorded")}
${kpi("Breakouts", a.sent.filter((p) => SETTINGS.milestones.some((T) => p.bench[T]?.verdict === "breakout")).length, `≥${SETTINGS.breakout}× rolling benchmark`)}
${kpi("Flags", f.restriction.length + f.fatigue.length + f.health.length, `${f.missing.length} data gaps`)}
</div>
<div class="grid2">
<div class="card"><h2>Views by age since posting (log scale)</h2>${lineChart(a)}<p class="conf"><span style="color:var(--tt)">■</span> TikTok <span style="color:var(--ig)">■</span> Instagram</p></div>
<div class="card"><h2>Darkness vs performance (${T}h, vs typical post)</h2>${scatter(a)}<p class="conf">${a.darkness.n >= 3 ? `Rank correlation ${a.darkness.rho.toFixed(2)}, n=${a.darkness.n}${a.darkness.enough ? "" : ", provisional"}. A correlation, not a cause.` : "Needs 3+ measured episodes."}</p></div>
</div>
<div class="grid2">
<div class="card"><h2>TikTok views at 24h by episode</h2>${barChart(a, "tiktok")}<p class="conf">Dashed line: median of the previous ${SETTINGS.rollingPosts} posts (needs ${SETTINGS.minBaseline}). Green outline: breakout.</p></div>
<div class="card"><h2>Instagram views at 24h by episode</h2>${barChart(a, "instagram")}</div>
</div>
<div class="card"><h2>Posts at equal ages</h2><table><tr><th>Episode</th><th>Platform</th><th>Posted</th>${SETTINGS.milestones.map((T) => `<th>${T}h views</th>`).join("")}<th>Share rate</th><th>Engagement</th><th>Completion*</th><th></th></tr>${rows}</table>
<p class="conf">× = views ÷ median of the previous ${SETTINGS.rollingPosts} posts on the same platform at the same age. *Average watch ÷ length (Buffer has no retention curve). "missed" means Buffer measured nothing near that age; nothing is filled in.</p></div>
<div class="card"><h2>Creative characteristics (${T}h, pooled across platforms)</h2>
${tests.length ? `<table><tr><th>Tag</th><th>Value</th><th>Episodes</th><th>vs the rest</th><th>p</th><th>q</th><th>Reading</th></tr>${tests.map((t) => `<tr><td>${esc(t.label)}</td><td>${esc(t.value)}</td><td>${t.n} vs ${t.rest}</td><td>${x2(t.ratio)}</td><td>${t.p?.toFixed(3) ?? "–"}</td><td>${t.q?.toFixed(2) ?? "–"}</td><td class="${t.confidence.split(" ")[0]}">${t.confidence}</td></tr>`).join("")}</table>` : `<p class="empty">No measured episodes yet.</p>`}
<p class="conf">Associations only, not causes. q corrects for testing many tags at once. Below ${SETTINGS.minGroup} episodes on either side a comparison is not judged.</p></div>
<div class="grid2">
<div class="card"><h2>Flags</h2>${[...f.restriction, ...f.fatigue, ...f.health].length ? `<ul>${[...f.restriction, ...f.fatigue, ...f.health].map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="empty">None.</p>`}</div>
<div class="card"><h2>Data gaps</h2><ul>${f.missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
</div>
<div class="card"><h2>Suggested mix, next 7 episodes</h2><p class="conf">${esc(a.allocation.note)} Suggestions only.</p>
<table><tr><th>Dynamic</th><th>Suggested</th><th>Last 10</th><th>Measured</th></tr>${Object.entries(a.allocation.plan).map(([d, n]) => `<tr><td>${esc(d)}</td><td>${n}</td><td>${a.allocation.used[d] || 0}</td><td>${a.allocation.scores[d]?.n || 0}</td></tr>`).join("")}</table></div>
</main></body></html>`;
}

/** Write a report into output/analytics, and copy the latest into EXPORT_DIR if set (e.g. a synced notes folder). */
export function writeReport(name, text, a) {
  const dir = path.join(ANALYTICS_DIR, name === "dashboard.html" ? "" : "briefings");
  fs.mkdirSync(dir, { recursive: true });
  const dated = name === "dashboard.html" ? path.join(ANALYTICS_DIR, name) : path.join(dir, `${name}-${today(a.now)}.md`);
  fs.writeFileSync(dated, text);
  const exp = process.env.ANALYTICS_EXPORT_DIR;
  let exported = null;
  if (exp && name !== "dashboard.html") {
    fs.mkdirSync(exp, { recursive: true });
    exported = path.join(exp, name === "daily" ? "Daily analytics briefing.md" : "Weekly strategic review.md");
    fs.writeFileSync(exported, text);
  }
  return { file: dated, exported };
}
export { median };
