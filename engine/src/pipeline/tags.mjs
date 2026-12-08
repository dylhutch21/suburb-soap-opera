// Episode categorisation. Each episode JSON carries a hand-set "tags" block (the creative brief);
// everything else (who's in it, set, length, swearing...) is worked out from the script itself.
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { SERIES } from "../series.mjs";
import { outDirFor } from "./formats.mjs";

// Tag vocabulary comes from series.json (dynamics, subjects) plus shared defaults (mechanisms, hooks, punchlines): src/series.mjs
export const MECHANISMS = SERIES.tags.mechanisms;
export const DYNAMICS = SERIES.tags.dynamics;     // the relationship the episode is about
export const SUBJECTS = SERIES.tags.subjects;     // what the episode is about
export const HOOKS = SERIES.tags.hooks;           // how the first line grabs: SCRIPT_GUIDE.md "Hook types"
export const PUNCHLINES = SERIES.tags.punchlines; // what kind of last line lands it: SCRIPT_GUIDE.md "Punchline types"
const ABSURDITY = ["", "observational", "observational", "exaggerated", "exaggerated", "ridiculous", "ridiculous", "surreal", "surreal", "deranged", "deranged"];
const DARKNESS = ["", "harmless", "harmless", "uncomfortable", "uncomfortable", "morally questionable", "morally questionable", "dark comedy", "dark comedy", "extreme black comedy", "extreme black comedy"];
const ORDER = SERIES.cast.order; // how cast lists are written
const PROFANITY = /\bf+u+c+k+\w*/gi, MILD = /\b(bloody|bastard|prick|dick|shat|shit|sod|git|arse)\b/gi;

/** Problems with an episode's hand-set tags (used by the validator). */
export function tagErrors(ep) {
  const t = ep.tags, out = [];
  if (!t) return [`missing "tags": { "absurdity": 1-10, "darkness": 1-10, "relatability": 1-10, "mechanism": "...", "dynamic": "...", "subject": "...", "hook": "...", "punchline": "..." }`];
  for (const k of ["absurdity", "darkness", "relatability"]) if (!Number.isInteger(t[k]) || t[k] < 1 || t[k] > 10) out.push(`tags.${k} must be a whole number 1-10`);
  if (!MECHANISMS.includes(t.mechanism)) out.push(`tags.mechanism "${t.mechanism}" (use: ${MECHANISMS.join(", ")})`);
  if (!DYNAMICS.includes(t.dynamic)) out.push(`tags.dynamic "${t.dynamic}" (use: ${DYNAMICS.join(", ")})`);
  if (!SUBJECTS.includes(t.subject)) out.push(`tags.subject "${t.subject}" (use: ${SUBJECTS.join(", ")})`);
  if (!HOOKS.includes(t.hook)) out.push(`tags.hook "${t.hook}" (use: ${HOOKS.join(", ")})`);
  if (!PUNCHLINES.includes(t.punchline)) out.push(`tags.punchline "${t.punchline}" (use: ${PUNCHLINES.join(", ")})`);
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
  const id = ep.id, out = path.join(outDirFor("pilot"), `${id}.mp4`);
  return {
    episode: num, id, title: ep.title,
    cast: ids.map(name).join(" + "),                                // e.g. "Martin + Sandra + Brian"
    characters: ids,
    speaking: ids.filter((c) => spoken.has(c)).map(name).join(" + "),
    ...Object.fromEntries(ORDER.map((c) => [c, ids.includes(c)])),                     // one true/false per cast member
    ...Object.fromEntries(Object.entries(SERIES.cast.groups).map(([g, m]) => [g, m.some((c) => ids.includes(c))])),
    set: env, night: env === "bedroom" || !!opts.night,
    props: (opts.props || []).join(" "),
    length: ep.format?.duration || null,
    words: text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length,
    absurdity: t.absurdity ?? null, absurdityLabel: ABSURDITY[t.absurdity] || "",
    darkness: t.darkness ?? null, darknessLabel: DARKNESS[t.darkness] || "",
    relatability: t.relatability ?? null,
    mechanism: t.mechanism || "", dynamic: t.dynamic || "", subject: t.subject || "", hook: t.hook || "", punchline: t.punchline || "",
    firstLine: (ep.beats || []).find((b) => b.text)?.text || "", lastLine: (ep.beats || []).filter((b) => b.text).at(-1)?.text || "",
    fbomb: (text.match(PROFANITY) || []).length > 0, mildSwears: (text.match(MILD) || []).length,
    malfunction: (ep.beats || []).some((b) => b.action === "glitch"), // a character's "glitch" action beat
    rendered: fs.existsSync(out), caption: fs.existsSync(path.join(outDirFor("pilot"), `${id}.txt`)),
    file: path.relative(paths.root, file),
  };
}

const COLUMNS = ["episode", "title", "cast", "speaking", "set", "night", "length", "words", "absurdity", "absurdityLabel", "darkness",
  "darknessLabel", "relatability", "mechanism", "dynamic", "subject", "hook", "punchline", ...Object.keys(SERIES.cast.tracked), ...Object.keys(SERIES.cast.groups), "fbomb", "mildSwears", "malfunction", "props", "rendered", "caption", "id"];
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
