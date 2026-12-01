// Text <-> audio alignment without a forced aligner:
//  1. find speech bounds + internal silences from the energy envelope
//  2. map punctuation breaks onto the longest internal silences
//  3. distribute words inside each phrase by phoneme count (espeak IPA)
//  4. expand words into timed viseme classes for lip-sync
import { phonemize } from "phonemizer";

export const ENV_RATE = 60; // envelope samples per second

/** RMS energy envelope at ENV_RATE Hz. */
export function envelope(samples, sampleRate, rate = ENV_RATE) {
  const win = Math.round(sampleRate / rate);
  const n = Math.ceil(samples.length / win);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let j = i * win; j < Math.min(samples.length, (i + 1) * win); j++) { s += samples[j] * samples[j]; c++; }
    out[i] = Math.sqrt(s / Math.max(1, c));
  }
  return out;
}

function percentile(arr, p) {
  const a = Array.from(arr).sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(p * a.length))] || 0;
}

/** Speech start/end (seconds) and internal silences >= minGap. */
export function analyseSpeech(env, rate = ENV_RATE, minGap = 0.07) {
  const peak = percentile(env, 0.95) || 1e-6;
  const thr = peak * 0.08;
  let first = env.findIndex((v) => v > thr);
  let last = env.length - 1; while (last > 0 && env[last] <= thr) last--;
  if (first < 0) { first = 0; last = env.length - 1; }
  const silences = [];
  let runStart = -1;
  for (let i = first; i <= last; i++) {
    if (env[i] <= thr * 1.2) { if (runStart < 0) runStart = i; }
    else if (runStart >= 0) {
      if ((i - runStart) / rate >= minGap) silences.push({ start: runStart / rate, end: i / rate });
      runStart = -1;
    }
  }
  return { start: first / rate, end: (last + 1) / rate, silences, peak };
}

const STRESS = /[ˈˌːˑ̩̯]/g;
const PHONEME_RE = /(aɪ|aʊ|eɪ|oʊ|əʊ|ɔɪ|eə|ɪə|ʊə|tʃ|dʒ|.)/gu;

/** Split IPA into phoneme tokens (diphthongs/affricates kept together). */
export function ipaTokens(ipa) {
  return (ipa.replace(STRESS, "").replace(/\s+/g, "").match(PHONEME_RE) || []);
}

/** Viseme classes understood by the web lip-sync. */
export function visemeOf(ph) {
  if (/^(m|b|p)$/.test(ph)) return "M";       // lips closed
  if (/^(f|v)$/.test(ph)) return "F";         // lip to teeth
  if (/^(u|ʊ|w|oʊ|əʊ|ʊə|ɔɪ|uː|o|ɔ|ɒ|aʊ)$/.test(ph)) return "O"; // rounded
  if (/^(ɑ|a|æ|ʌ|aɪ|ɐ|ɜ)$/.test(ph)) return "A"; // wide open
  if (/^(i|ɪ|e|ɛ|eɪ|eə|ɪə|ə|ᵻ|ɚ|ɝ)$/.test(ph)) return "E"; // spread
  if (/^(s|z|ʃ|ʒ|tʃ|dʒ|t|d|θ|ð|n|l|ɹ|r|j|k|g|ŋ|h|ɾ|ʔ|x)$/.test(ph)) return "C"; // consonant, teeth near
  return "C";
}

/** Tokenise display text into words, recording whether a pause-worthy break follows. */
export function splitWords(text) {
  return text.split(/\s+/).filter(Boolean).map((raw) => ({
    text: raw,
    clean: raw.replace(/[^\p{L}\p{N}'’-]/gu, ""),
    breakAfter: /[.,!?;:…—-]$/.test(raw) || /\.\.\.$/.test(raw),
  }));
}

/**
 * Align a single line. Times are relative to the clip start.
 * Returns { words: [{text,start,end}], visemes: [{t,v}], speech: {start,end} }
 */
export async function alignLine(text, samples, sampleRate, lang) {
  const env = envelope(samples, sampleRate);
  const sp = analyseSpeech(env);
  const words = splitWords(text);
  const ipa = await Promise.all(words.map((w) => (w.clean ? phonemize(w.clean, lang).then((r) => r.join(" ")) : "")));
  words.forEach((w, i) => { w.phonemes = ipaTokens(ipa[i]); w.weight = Math.max(1, w.phonemes.length) + 0.6; });

  // phrases split at punctuation
  const phrases = [[]];
  words.forEach((w, i) => { phrases.at(-1).push(w); if (w.breakAfter && i < words.length - 1) phrases.push([]); });

  // choose the N-1 longest silences for the N phrase boundaries, keep temporal order
  const gaps = [...sp.silences].sort((a, b) => (b.end - b.start) - (a.end - a.start))
    .slice(0, phrases.length - 1).sort((a, b) => a.start - b.start);

  // phrase time ranges
  const totalW = words.reduce((s, w) => s + w.weight, 0);
  const ranges = [];
  let cursor = sp.start;
  phrases.forEach((ph, i) => {
    let end;
    if (i < phrases.length - 1) {
      if (gaps.length === phrases.length - 1) end = gaps[i].start;
      else { const frac = ph.reduce((s, w) => s + w.weight, 0) / totalW; end = cursor + frac * (sp.end - sp.start); }
    } else end = sp.end;
    ranges.push({ start: cursor, end });
    cursor = i < phrases.length - 1 && gaps.length === phrases.length - 1 ? gaps[i].end : end;
  });

  const outWords = [], visemes = [];
  phrases.forEach((ph, i) => {
    const r = ranges[i];
    const pw = ph.reduce((s, w) => s + w.weight, 0);
    let t = r.start;
    for (const w of ph) {
      const d = (w.weight / pw) * (r.end - r.start);
      outWords.push({ text: w.text, start: +t.toFixed(3), end: +(t + d).toFixed(3) });
      const n = Math.max(1, w.phonemes.length);
      w.phonemes.forEach((p, k) => visemes.push({ t: +(t + (k / n) * d).toFixed(3), v: visemeOf(p) }));
      t += d;
    }
    visemes.push({ t: +r.end.toFixed(3), v: "rest" });
  });
  return { words: outWords, visemes, speech: { start: sp.start, end: sp.end }, env };
}
