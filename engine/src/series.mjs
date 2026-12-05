// Everything that makes this engine one particular series lives in series.json at the engine root:
// name, social account, Keychain item, launchd label, preview port, cast and tag vocabulary.
// To start a new series, copy the engine and edit series.json (SCRIPT_GUIDE.md "Starting a new series").
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "series.json");

// Comedy mechanics that suit any short-form sketch series; a series.json "tags" block can replace them.
const DEFAULT_TAGS = {
  mechanisms: ["escalation", "horrifying revelation", "anti-climax", "literal interpretation", "dramatic irony",
    "role reversal", "false competence", "casual insanity", "visual contradiction", "misdirection"],
  hooks: ["accusation", "innocent question", "announcement", "complaint", "rumour", "absurd premise", "mid-situation"],
  punchlines: ["comeback", "doubling down", "topper", "callback", "reversal", "reveal", "confession", "threat", "outburst"],
};

function load() {
  if (!fs.existsSync(FILE)) throw new Error(`missing ${FILE}: every engine copy needs a series.json (see SCRIPT_GUIDE.md "Starting a new series")`);
  const s = JSON.parse(fs.readFileSync(FILE, "utf8"));
  for (const k of ["name", "account", "keychainItem", "scheduleLabel"]) if (!s[k]) throw new Error(`series.json: "${k}" is required`);
  for (const k of ["dynamics", "subjects"]) if (!s.tags?.[k]?.length) throw new Error(`series.json: "tags.${k}" needs at least one entry`);
  return {
    name: s.name, account: s.account, keychainItem: s.keychainItem, scheduleLabel: s.scheduleLabel,
    port: Number(process.env.ENGINE_PORT || s.port || 5178),
    cast: { order: s.cast?.order || [], tracked: s.cast?.tracked || {}, groups: s.cast?.groups || {} },
    tags: { ...DEFAULT_TAGS, ...s.tags },
    tests: (s.tests || []).map((t) => [t.key, t.label, t.value ?? true]),
    schedule: s.schedule || null,   // publishing slots (UK time)
    formats: s.formats || {},       // per-format settings: durations, indicator, end card, overlays, captions
  };
}

export const SERIES = load();
