// Continuity guard for Series 1 content. Reads story/continuity.json and stops a script that would:
//  - reference something that isn't canon yet (or only a draft idea),
//  - let a spin-off (meme or confessional) reveal story, or know more than its publish point allows,
//  - have a character know something they haven't found out yet,
//  - use a character who has no approved model.
// A content file declares "continuity": { "asOf": "s1e07", "references": [event ids], "reveals": [event ids] }.
//   asOf        the last anchor episode the audience has seen when this goes out (anchors: their own episode)
//   references  canon events the script mentions or relies on
//   reveals     (anchors only) events this episode puts on screen for the first time
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";

export const STORY = path.join(paths.root, "story", "continuity.json");
export const loadStory = () => JSON.parse(fs.readFileSync(STORY, "utf8"));

/** "s1e07" -> 107, "before s1e01" -> 0. Comparable episode positions. */
export function epPos(x) {
  if (x == null) return null;
  if (/^before/.test(x)) return 0;
  const m = String(x).match(/s(\d+)e(\d+)/i);
  return m ? Number(m[1]) * 100 + Number(m[2]) : null;
}
export const epId = (series, episode) => `s${series}e${String(episode).padStart(2, "0")}`;

export function checkItem(item, exp, story = loadStory(), { designReview = false } = {}) {
  const errors = [], warnings = [], kind = exp.kind, c = item.continuity || {};
  const events = Object.fromEntries(story.events.map((e) => [e.id, e]));
  const asOf = kind === "anchor" ? epId(item.meta?.series ?? 1, item.meta?.episode ?? 0) : c.asOf;
  const at = epPos(asOf);
  const speakers = [...new Set(exp.scenes.flatMap((s) => s.beats.filter((b) => b.text).map((b) => b.speaker)))];

  for (const who of new Set(exp.scenes.flatMap((s) => Object.keys(s.cast || {})))) {
    const ch = story.characters[who];
    if (!ch) errors.push(`"${who}" isn't in the character bible (story/continuity.json)`);
    else if (!ch.model || !fs.existsSync(path.join(paths.root, ch.model))) {
      // a design awaiting approval (characters/<id>.json exists, not yet in the bible) may appear in review stills only
      if (designReview && fs.existsSync(path.join(paths.root, "characters", `${who}.json`))) warnings.push(`${who}: design not approved yet (review stills only)`);
      else errors.push(`${who} has no approved model yet (${ch.modelNote || "add characters/" + who + ".json"})`);
    }
  }
  if (kind === "meme") {
    if ((c.reveals || []).length) errors.push("memes never reveal story (they are non-canonical)");
    for (const id of c.references || []) { const e = events[id]; if (e && epPos(e.audience) > (at ?? 0)) errors.push(`meme references "${id}" before the audience has seen it`); }
    return { errors, warnings };
  }
  if (kind === "confessional" && (c.reveals || []).length) errors.push("confessionals can't reveal story: new information belongs in anchor episodes");
  if (at == null) { if (kind !== "pilot") errors.push(`continuity.asOf "${asOf}" isn't an episode id like s1e07`); return { errors, warnings }; }

  for (const id of c.references || []) {
    const e = events[id];
    if (!e) { errors.push(`references unknown event "${id}" (story/continuity.json events)`); continue; }
    if (e.status === "draft") errors.push(`references "${id}", which is only a draft idea, not canon`);
    if (e.status === "approved" && kind !== "anchor") errors.push(`references "${id}", an approved future storyline that hasn't aired`);
    const seen = epPos(e.audience);
    if (kind !== "anchor" && (seen == null || seen > at)) errors.push(`references "${id}" before the audience has seen it (aired ${e.audience ?? "not yet"}, this is as of ${asOf})`);
    if (kind === "anchor" && seen != null && seen > at) errors.push(`references "${id}", which only airs in ${e.audience}`);
    for (const who of speakers) {
      const knows = epPos(e.knownBy?.[who]);
      if (knows == null || knows > at) warnings.push(`${who} speaks in a script that references "${id}", but by ${asOf} ${who} ${knows == null ? "never learns it" : `only learns it in ${e.knownBy[who]}`}. Fine if they don't mention it; wrong if they do`);
    }
  }
  if (kind === "anchor") for (const id of c.reveals || []) {
    const e = events[id];
    if (!e) errors.push(`reveals unknown event "${id}": add it to story/continuity.json (status "approved") first`);
    else if (e.status === "draft") errors.push(`reveals "${id}", which is still a draft idea: get the storyline approved first`);
    else if (e.episode && e.episode !== asOf) warnings.push(`reveals "${id}", which the continuity file places in ${e.episode}`);
  }
  return { errors, warnings };
}
