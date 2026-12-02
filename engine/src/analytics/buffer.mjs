// Reading the series' posts and their numbers from Buffer.
//
// Two routes, both read only, both free:
//  1. Buffer's GraphQL API (the same data the Buffer MCP serves) with a personal API key, which is what the
//     scheduled jobs use. The key is read from the BUFFER_API_KEY environment variable or the macOS Keychain
//     item named by series.json "keychainItem"; it is never stored in the repo.
//  2. A JSON file saved from the Buffer MCP inside a Claude session (`analytics import <file>`).
// Both are normalised to the same shape before storing.
//
// Free plan limits are 150 requests / 15 min and 600 / day, shared with anything else using the key.
// One collection is 3-6 requests.
import { SERIES } from "../series.mjs";
import { execFileSync } from "node:child_process";

export const ACCOUNT = process.env.SERIES_ACCOUNT || SERIES.account;
const SERVICES = ["tiktok", "instagram"];

export function apiKey() {
  if (process.env.BUFFER_API_KEY) return process.env.BUFFER_API_KEY.trim();
  try {
    return execFileSync("security", ["find-generic-password", "-s", SERIES.keychainItem, "-w"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}

async function gql(key, query) {
  const res = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query }),
  });
  if (res.status === 401) throw new Error("Buffer refused the API key (revoked or mistyped).");
  if (res.status === 429) throw new Error(`Buffer rate limit reached; retry after ${res.headers.get("Retry-After") ?? "a while"}s.`);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.errors?.length || !body.data) throw new Error(`Buffer: ${body?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`}`);
  return body.data;
}

const metricsObj = (m) => (Array.isArray(m) ? (m.length ? Object.fromEntries(m.map((x) => [x.type, x.value])) : null) : m || null);

// whole-second UTC, so the same measurement from the API and the MCP is recognised as one
const sec = (t) => (t ? new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z") : null);

// TikTok reports reach as 0 when it doesn't supply it: that is "unknown", not zero people.
function fixMetrics(m, service) {
  if (m && service === "tiktok" && m.reach === 0) { const { reach, ...rest } = m; return rest; }
  return m;
}

/** One post, from the API, the MCP (list_posts/get_post) or the older buffer-posts.json, in one shape. */
export function normalise(p, channel = {}) {
  const video = (p.assets || []).find((a) => a?.video)?.video;
  return {
    id: p.id,
    service: p.service || p.channelService || channel.service,
    channelId: p.channelId || channel.id || null,
    account: channel.name || p.account || ACCOUNT,
    status: p.status,
    sentAt: sec(p.sentAt),
    dueAt: sec(p.dueAt),
    link: p.externalLink || p.link || null,
    text: (p.text || "").trim(),
    videoTitle: p.videoTitle || video?.title || null,
    durationMs: p.durationMs || video?.durationMs || null,
    error: p.error?.message || (typeof p.error === "string" ? p.error : null),
    metricsUpdatedAt: sec(p.metricsUpdatedAt),
    metrics: fixMetrics(metricsObj(p.metrics), p.service || p.channelService || channel.service),
  };
}

/** Every post (sent, scheduled, errored) on the series' TikTok and Instagram channels. */
export async function fetchPosts(key) {
  const { account } = await gql(key, "query { account { organizations { id name } } }");
  const out = [];
  for (const org of account.organizations) {
    const { channels } = await gql(key, `query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id name service } }`);
    const mine = channels.filter((c) => c.name === ACCOUNT && SERVICES.includes(c.service));
    if (!mine.length) continue;
    const byId = new Map(mine.map((c) => [c.id, c]));
    let after = null;
    for (let page = 0; page < 6; page++) {
      const r = await gql(key, `query {
        posts(first: 50${after ? `, after: ${JSON.stringify(after)}` : ""}, input: {
          organizationId: ${JSON.stringify(org.id)},
          filter: { channelIds: ${JSON.stringify(mine.map((c) => c.id))}, status: [sent, scheduled, sending, error] },
          sort: [{ field: dueAt, direction: desc }]
        }) {
          pageInfo { hasNextPage endCursor }
          edges { node { id text status dueAt sentAt channelId channelService externalLink metricsUpdatedAt
            error { message } metrics { type value } assets { ... on VideoAsset { video { title durationMs } } } } }
        }
      }`);
      for (const { node } of r.posts.edges) out.push(normalise(node, byId.get(node.channelId)));
      if (!r.posts.pageInfo.hasNextPage) break;
      after = r.posts.pageInfo.endCursor;
    }
  }
  if (!out.length) throw new Error(`no Buffer channels named ${ACCOUNT} on TikTok or Instagram`);
  return out;
}

/** Posts from a file saved from the Buffer MCP: { fetchedAt, posts: [...] } or a bare array of posts. */
export function fromFile(json) {
  const posts = Array.isArray(json) ? json : json.posts || json.edges?.map((e) => e.node) || [];
  return { fetchedAt: json.fetchedAt || new Date().toISOString(), posts: posts.map((p) => normalise(p)) };
}
