// Episode categorisation. Each episode JSON carries a hand-set "tags" block (the creative brief);
// everything else (who's in it, set, length, swearing...) is worked out from the script itself.
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";

// SCRIPT_GUIDE.md "Comedy mechanism" table
export const MECHANISMS = ["escalation", "horrifying revelation", "anti-climax", "literal interpretation", "dramatic irony",
  "role reversal", "false competence", "casual insanity", "visual contradiction", "misdirection"];
// the relationship the episode is about
export const DYNAMICS = ["Martin vs Sandra", "Martin vs Brian", "Martin vs Kevin", "David exposes the family", "Sandra and Janet"];
const ABSURDITY = ["", "observational", "observational", "exaggerated", "exaggerated", "ridiculous", "ridiculous", "surreal", "surreal", "deranged", "deranged"];
const DARKNESS = ["", "harmless", "harmless", "uncomfortable", "uncomfortable", "morally questionable", "morally questionable", "dark comedy", "dark comedy", "extreme black comedy", "extreme black comedy"];
const ORDER = ["martin", "sandra", "david", "brian", "kevin", "janet"]; // how cast lists are written
const PROFANITY = /\bf+u+c+k+\w*/gi, MILD = /\b(bloody|bastard|prick|dick|shat|shit|sod|git|arse)\b/gi;

/** Problems with an episode's hand-set tags (used by the validator). */
export function tagErrors(ep) {
  const t = ep.tags, out = [];
  if (!t) return [`missing "tags": { "absurdity": 1-10, "darkness": 1-10, "mechanism": "...", "dynamic": "..." }`];
  for (const k of ["absurdity", "darkness"]) if (!Number.isInteger(t[k]) || t[k] < 1 || t[k] > 10) out.push(`tags.${k} must be a whole number 1-10`);
  if (!MECHANISMS.includes(t.mechanism)) out.push(`tags.mechanism "${t.mechanism}" (use: ${MECHANISMS.join(", ")})`);
  if (!DYNAMICS.includes(t.dynamic)) out.push(`tags.dynamic "${t.dynamic}" (use: ${DYNAMICS.join(", ")})`);
  return out;
}

const name = (id) => id[0].toUpperCase() + id.slice(1);

/** Full category record for one episode JSON (raw, as read from disk). */
export function categorise(ep, file) {
  const ids = Object.keys(ep.cast || {}).sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);
  const spoken = new Set((ep.beats || []).filter((b) => b.text).map((b) => b.speaker));
  const text = (ep.beats || []).map((b) => b.text || "").join(" ");
  const env = ep.environment?.type || "livingRoom", opts = ep.environment?.options || {};
  const num = Number((ep.id.match(/^ep(\d+)/) || [])[1]);
  const t = ep.tags || {};
  const id = ep.id, out = path.join(paths.output, `${id}.mp4`);
  return {
    episode: num, id, title: ep.title,
    cast: ids.map(name).join(" + "),                                // e.g. "Martin + Sandra + Brian"
    characters: ids,
    speaking: ids.filter((c) => spoken.has(c)).map(name).join(" + "),
    brian: ids.includes("brian"), david: ids.includes("david"), neighbours: ids.includes("kevin") || ids.includes("janet"),
    set: env, night: env === "bedroom" || !!opts.night,
    props: (opts.props || []).join(" "),
    length: ep.format?.duration || null,
    words: text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length,
    absurdity: t.absurdity ?? null, absurdityLabel: ABSURDITY[t.absurdity] || "",
    darkness: t.darkness ?? null, darknessLabel: DARKNESS[t.darkness] || "",
    mechanism: t.mechanism || "", dynamic: t.dynamic || "",
    fbomb: (text.match(PROFANITY) || []).length > 0, mildSwears: (text.match(MILD) || []).length,
    glitch: (ep.beats || []).some((b) => b.action === "glitch"),
    rendered: fs.existsSync(out), caption: fs.existsSync(path.join(paths.output, `${id}.txt`)),
    file: path.relative(paths.root, file),
  };
}

const COLUMNS = ["episode", "title", "cast", "speaking", "set", "night", "length", "words", "absurdity", "absurdityLabel", "darkness",
  "darknessLabel", "mechanism", "dynamic", "brian", "david", "neighbours", "fbomb", "mildSwears", "glitch", "props", "rendered", "caption", "id"];
const cell = (v) => { const s = Array.isArray(v) ? v.join(" ") : String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** Categorise every episode and write output/catalogue.csv + output/catalogue.json. */
export function writeCatalogue() {
  const files = fs.readdirSync(paths.episodes).filter((f) => /^ep\d+.*\.json$/.test(f)).sort().map((f) => path.join(paths.episodes, f));
  const rows = files.map((f) => categorise(JSON.parse(fs.readFileSync(f, "utf8")), f));
  fs.mkdirSync(paths.output, { recursive: true });
  fs.writeFileSync(path.join(paths.output, "catalogue.json"), JSON.stringify(rows, null, 2));
  fs.writeFileSync(path.join(paths.output, "catalogue.csv"), [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(","))].join("\n") + "\n");
  return rows;
}
