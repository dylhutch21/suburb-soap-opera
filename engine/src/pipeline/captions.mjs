// Group timed words into short punchy caption chunks (TikTok style).
import { PROFANITY } from "./validate.mjs";

/** "fucking" -> "f*cking": keeps the word readable, avoids on-screen profanity reach limits. */
export const censor = (text) => text.replace(PROFANITY, (w) => w[0] + "*" + w.slice(2));

export function buildCaptions(lines, { maxWords = 3, maxChars = 16, censor: doCensor = true } = {}) {
  const chunks = [];
  for (const l of lines) {
    let cur = [];
    const flush = () => { if (cur.length) chunks.push({ speaker: l.speaker, words: cur, start: cur[0].start, end: cur.at(-1).end }); cur = []; };
    for (const w of l.words) {
      const len = cur.reduce((s, x) => s + x.text.length + 1, 0) + w.text.length;
      if (cur.length && (cur.length >= maxWords || len > maxChars)) flush();
      cur.push(doCensor ? { ...w, text: censor(w.text) } : w);
      if (/[.,!?;:…]$/.test(w.text)) flush();
    }
    flush();
  }
  // hold each chunk until the next starts (or +0.5s) so captions don't flicker
  chunks.forEach((c, i) => {
    const next = chunks[i + 1];
    c.end = +Math.min(next ? next.start : c.end + 0.5, c.end + 0.5).toFixed(3);
  });
  return chunks;
}

const ts = (t) => {
  const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};
export function toSRT(chunks) {
  return chunks.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.words.map((w) => w.text).join(" ")}\n`).join("\n");
}
