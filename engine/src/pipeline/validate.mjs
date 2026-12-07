// Enforces the [checked] rules in SCRIPT_GUIDE.md before any audio or frames are made.
import { EXPRESSIONS } from "../../web/engine/animation/expressions.js";
import { GESTURES } from "../../web/engine/animation/gestures.js";
import { CAT_GESTURES } from "../../web/engine/animation/catGestures.js";
import { tagErrors } from "./tags.mjs";

export const RULES = {
  maxProfanity: 1,        // "fuck"/"fucking" per video
  wordsPerSecond: 3.1,    // measured: Kokoro delivers 2.9-3.2 words/s (ep001-ep008, median ~3.1)
  minAvgPause: 0.3,       // tightest the back-and-forth can go before lines tread on each other
  maxWordsPerLine: 16,
  maxAvgPause: 0.6,       // seconds between lines (ep003/004 median ~0.46s); above this it drags
  leadAndTail: 2.25,      // lead-in (one frame: videos open on the first line, no static freeze) + typical end hold
  minDuration: 33,        // seconds; shorter videos aren't made any more
  lengths: [33, 40, 50, 63], // the standard episode lengths (63 = 1:03, for monetised videos)
};
export const PROFANITY = /\bf+u+c+k+\w*/gi;
const SHOTS = ["wide", "two", "mcu", "cu", "xcu", "full", "insert", "zoom"];
// environments and their seat / spot names (keep in sync with web/engine/environments/*.js)
const ENVIRONMENTS = {
  livingRoom: ["sofa", "sofaLeft", "armchair", "rug", "coffeeTable", "scooter", "standBack", "standRight"],
  garden: ["bench", "benchLeft", "chair", "sofa", "sofaLeft", "armchair", "patio", "table", "fenceLeft", "fenceRight"],
  bedroom: ["bedLeft", "bedRight", "sofa", "armchair", "bedside", "bedFoot", "floor", "hotTubLeft", "hotTubRight"],
  kitchen: ["chairLeft", "chairRight", "chairSide", "sofa", "sofaLeft", "armchair", "worktop", "floor", "standBack", "standRight", "groupLeft", "groupMidLeft", "groupMidRight", "groupRight"],
  confessional: ["confessional"], driveway: ["driveLeft", "driveRight", "scooter", "doorIn", "doorBeside", "doorstep", "stepNear", "stepMid", "stepFar", "caller"], hotel: ["standLeft", "standRight"], audi: ["driver", "passenger"], garage: ["standLeft", "standRight", "standKid", "centre"], corridor: ["doorLeft", "doorRight", "inLeft", "inRight", "doorway", "behind", "threshold", "thresholdSide"], hotelRoom: ["left", "midLeft", "midRight", "right"], // options.set: martin | sandra | kevin | janet | doris
};
const PROPS = { livingRoom: ["book", "trophy"], bedroom: ["poo", "hotTub"], kitchen: ["dishwasher", "yoghurt", "phone", "burnerPhone"], garden: ["chainsaw", "flask", "border"], driveway: ["sockPhone"] }; // environment.options.props; each can be the target of an "insert" shot
const ACTIONS = ["glitch", "stare"];                                            // human action beats
const CAT_ACTIONS = Object.keys(CAT_GESTURES).filter((g) => g !== "none"); // what a silent (cat) cast member can do

const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Returns { errors: string[], warnings: string[], stats } */
export function validateEpisode(ep, rules = RULES) {
  const errors = [], warnings = [];
  // kind: "pilot" (episodes/), "meme", "confessional", or "scene" (one scene of an anchor episode). See src/pipeline/formats.mjs.
  const kind = ep.kind || "pilot", pilot = kind === "pilot";
  const cast = Object.keys(ep.cast || {});
  const isCat = (id) => !!ep.cast?.[id]?.spec?.silent;
  const dialogue = (ep.beats || []).filter((b) => b.text);
  if (!dialogue.length && kind !== "meme" && !(kind === "scene" && ep.beats.some((b) => b.hold))) errors.push("script has no dialogue beats"); // anchor scenes may be silent (e.g. a 2s establishing moment)
  if (pilot) for (const e of tagErrors(ep)) errors.push(e); // pilot episodes carry the pilot tags block (src/pipeline/tags.mjs); Series 1 formats carry "meta"
  const env = ep.environment?.type || "livingRoom";
  for (const p of ep.environment?.options?.props || []) if (!(PROPS[env] || []).includes(p)) errors.push(`unknown prop "${p}" for ${env} (use: ${(PROPS[env] || []).join(", ") || "none"})`);
  if (!ENVIRONMENTS[env]) errors.push(`unknown environment "${env}" (use: ${Object.keys(ENVIRONMENTS).join(", ")})`);
  else for (const [id, c] of Object.entries(ep.cast || {})) if (c.seat && !ENVIRONMENTS[env].includes(c.seat)) errors.push(`${id}: no seat "${c.seat}" in ${env} (use: ${ENVIRONMENTS[env].join(", ")})`);

  let swears = 0, totalWords = 0, holdSecs = 0;
  ep.beats.forEach((b, i) => {
    const at = `beat ${i + 1}${b.text ? ` ("${b.text}")` : ""}`;
    if (b.speaker && !cast.includes(b.speaker)) errors.push(`${at}: speaker "${b.speaker}" is not in cast (${cast.join(", ")})`);
    for (const [key, val] of [["emotion", b.emotion], ["listenerEmotion", b.listenerEmotion], ...Object.values(b.cast || {}).map((d) => ["cast.emotion", d.emotion])]) {
      if (val && !EXPRESSIONS[val]) errors.push(`${at}: unknown ${key} "${val}" (use: ${Object.keys(EXPRESSIONS).join(", ")})`);
    }
    for (const [key, val] of [["gesture", b.gesture], ["listenerGesture", b.listenerGesture]]) {
      if (val && !GESTURES[val]) errors.push(`${at}: unknown ${key} "${val}" (use: ${Object.keys(GESTURES).join(", ")})`);
    }
    for (const [cid, d] of Object.entries(b.cast || {})) {
      if (!cast.includes(cid)) { errors.push(`${at}: cast direction for "${cid}", who isn't in cast`); continue; }
      const lib = isCat(cid) ? CAT_GESTURES : GESTURES;
      if (d.gesture && !lib[d.gesture]) errors.push(`${at}: unknown gesture "${d.gesture}" for ${cid} (use: ${Object.keys(lib).join(", ")})`);
    }
    if (b.speaker && isCat(b.speaker) && b.text) errors.push(`${at}: ${b.speaker} is a cat and can't talk. Use an action beat (${CAT_ACTIONS.join(", ")}) or "cast" directions`);
    if (b.action) {
      const allowed = isCat(b.speaker) ? CAT_ACTIONS : ACTIONS;
      if (!allowed.includes(b.action)) errors.push(`${at}: unknown action "${b.action}" for ${b.speaker} (use: ${allowed.join(", ")})`);
      if (!b.speaker) errors.push(`${at}: action "${b.action}" needs a speaker (the character performing it)`);
      if (b.text) errors.push(`${at}: an action beat can't also have text; split it into two beats`);
      holdSecs += b.action === "glitch" ? (b.freeze ?? 1) + (b.glitch ?? 1.3) + (b.settle ?? 0.45) : b.hold || 1;
    }
    if (b.shot && !SHOTS.includes(b.shot)) errors.push(`${at}: unknown shot "${b.shot}" (use: ${SHOTS.join(", ")})`);
    if (b.shot === "insert") {
      const have = ep.environment?.options?.props || [];
      if (!b.shotTarget || !have.includes(b.shotTarget)) errors.push(`${at}: an "insert" shot needs "shotTarget" naming a prop in environment.options.props (have: ${have.join(", ") || "none"})`);
    }
    if (b.text) {
      const n = words(b.text);
      totalWords += n;
      if (n > rules.maxWordsPerLine) errors.push(`${at}: ${n} words, max ${rules.maxWordsPerLine} per line`);
      swears += (b.text.match(PROFANITY) || []).length;
      if (b.say && b.say.split(/\s+/).filter(Boolean).length !== b.text.split(/\s+/).filter(Boolean).length) errors.push(`${at}: "say" must have the same number of words as "text" (it's only a respelling)`);
      if (!b.emotion) warnings.push(`${at}: no emotion set`);
    }
  });
  dialogue.forEach((b, i) => {
    const prev = dialogue[i - 2];
    if (prev && b.gesture && b.gesture !== "none" && prev.speaker === b.speaker && prev.gesture === b.gesture) warnings.push(`"${b.text}": same gesture "${b.gesture}" as ${b.speaker}'s previous line`);
  });

  if (swears > rules.maxProfanity) errors.push(`${swears} uses of "fuck"/"fucking"; max ${rules.maxProfanity} per video`);
  if (kind === "confessional" && cast.filter((c) => !isCat(c)).length !== 1) errors.push("a confessional has exactly one character");
  const stats = () => ({ holdSecs: +holdSecs.toFixed(1), words: totalWords, lines: dialogue.length, profanity: swears, estSpeech: +(totalWords / rules.wordsPerSecond).toFixed(1) });
  if (kind === "scene" || (kind === "meme" && !dialogue.length)) return { errors, warnings, stats: stats() }; // natural length / reaction only: timing is checked on the whole item
  if (!pilot) rules = { ...rules, minDuration: 0, lengths: [ep.format?.duration], leadAndTail: ep.format?.maxTail != null && ep.format.maxTail < 0.5 ? 0.4 : 1.2 }; // a scene that cuts straight to an end card has almost no tail // meme / confessional: duration range checked by formats.mjs
  const duration = ep.format?.duration ?? rules.minDuration;
  if (duration < rules.minDuration) errors.push(`duration ${duration}s is under the ${rules.minDuration}s minimum (use ${rules.lengths.join(", ")}s)`);
  else if (!rules.lengths.includes(duration)) warnings.push(`duration ${duration}s isn't a standard length (${rules.lengths.join(", ")}s)`);
  const estSpeech = totalWords / rules.wordsPerSecond;
  // deliberate holds (pauseFixed, e.g. a held reaction or a split around an action) aren't "slowness"
  const beats = ep.beats.slice(0, -1);
  const fixedSecs = beats.reduce((s, b) => s + (b.pauseFixed ? b.pauseAfter ?? 0 : 0), 0);
  const fixedGaps = beats.filter((b) => b.pauseFixed && b.text).length;
  const gaps = Math.max(1, dialogue.length - 1 - fixedGaps);
  const fixedTime = holdSecs + fixedSecs + rules.leadAndTail;
  const maxWords = Math.floor((duration - fixedTime - gaps * rules.minAvgPause) * rules.wordsPerSecond);
  if (totalWords > maxWords) errors.push(`~${estSpeech.toFixed(1)}s of speech (${totalWords} words) won't fit ${duration}s even with tight ${rules.minAvgPause}s gaps; max ~${maxWords} words`);
  else {
    // quick pacing: the time left after speech and holds is shared between the gaps
    const avgPause = (duration - estSpeech - fixedTime) / gaps;
    if (avgPause > rules.maxAvgPause) {
      const need = Math.ceil((duration - fixedTime - gaps * 0.5) * rules.wordsPerSecond - totalWords);
      errors.push(`too little dialogue for ${duration}s: ~${avgPause.toFixed(2)}s between lines (max ${rules.maxAvgPause}s). Add ~${need} words or shorten the duration`);
    }
  }

  return { errors, warnings, stats: { holdSecs: +holdSecs.toFixed(1), words: totalWords, lines: dialogue.length, profanity: swears, estSpeech: +estSpeech.toFixed(1) } };
}
