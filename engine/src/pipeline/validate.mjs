// Enforces the [checked] rules in SCRIPT_GUIDE.md before any audio or frames are made.
import { EXPRESSIONS } from "../../web/engine/animation/expressions.js";
import { GESTURES } from "../../web/engine/animation/gestures.js";

export const RULES = {
  maxProfanity: 1,        // "fuck"/"fucking" per video
  wordsPerSecond: 3.0,    // measured: Kokoro delivers ~3.0 words/s (ep001-003)
  speechShare: 0.75,      // max share of runtime that can be speech
  maxWordsPerLine: 16,
};
export const PROFANITY = /\bf+u+c+k+\w*/gi;
const SHOTS = ["wide", "two", "mcu", "cu", "xcu"];

const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Returns { errors: string[], warnings: string[], stats } */
export function validateEpisode(ep, rules = RULES) {
  const errors = [], warnings = [];
  const cast = Object.keys(ep.cast || {});
  const dialogue = (ep.beats || []).filter((b) => b.text);
  if (!dialogue.length) errors.push("script has no dialogue beats");

  let swears = 0, totalWords = 0;
  ep.beats.forEach((b, i) => {
    const at = `beat ${i + 1}${b.text ? ` ("${b.text}")` : ""}`;
    if (b.speaker && !cast.includes(b.speaker)) errors.push(`${at}: speaker "${b.speaker}" is not in cast (${cast.join(", ")})`);
    for (const [key, val] of [["emotion", b.emotion], ["listenerEmotion", b.listenerEmotion], ...Object.values(b.cast || {}).map((d) => ["cast.emotion", d.emotion])]) {
      if (val && !EXPRESSIONS[val]) errors.push(`${at}: unknown ${key} "${val}" (use: ${Object.keys(EXPRESSIONS).join(", ")})`);
    }
    for (const [key, val] of [["gesture", b.gesture], ["listenerGesture", b.listenerGesture], ...Object.values(b.cast || {}).map((d) => ["cast.gesture", d.gesture])]) {
      if (val && !GESTURES[val]) errors.push(`${at}: unknown ${key} "${val}" (use: ${Object.keys(GESTURES).join(", ")})`);
    }
    if (b.shot && !SHOTS.includes(b.shot)) errors.push(`${at}: unknown shot "${b.shot}" (use: ${SHOTS.join(", ")})`);
    if (b.text) {
      const n = words(b.text);
      totalWords += n;
      if (n > rules.maxWordsPerLine) errors.push(`${at}: ${n} words, max ${rules.maxWordsPerLine} per line`);
      swears += (b.text.match(PROFANITY) || []).length;
      if (!b.emotion) warnings.push(`${at}: no emotion set`);
    }
  });
  dialogue.forEach((b, i) => {
    const prev = dialogue[i - 2];
    if (prev && b.gesture && b.gesture !== "none" && prev.speaker === b.speaker && prev.gesture === b.gesture) warnings.push(`"${b.text}": same gesture "${b.gesture}" as ${b.speaker}'s previous line`);
  });

  if (swears > rules.maxProfanity) errors.push(`${swears} uses of "fuck"/"fucking"; max ${rules.maxProfanity} per video`);
  const duration = ep.format?.duration ?? 15;
  const estSpeech = totalWords / rules.wordsPerSecond, budget = duration * rules.speechShare;
  if (estSpeech > budget) errors.push(`~${estSpeech.toFixed(1)}s of speech (${totalWords} words) won't fit ${duration}s; budget is ~${Math.floor(budget * rules.wordsPerSecond)} words`);
  else if (estSpeech < duration * 0.4) warnings.push(`only ~${estSpeech.toFixed(1)}s of speech for ${duration}s; it will feel slow (aim for ${Math.round(duration * 0.55 * rules.wordsPerSecond)}+ words)`);

  return { errors, warnings, stats: { words: totalWords, lines: dialogue.length, profanity: swears, estSpeech: +estSpeech.toFixed(1) } };
}
