// Series 1 production formats. A content file has a "kind"; this module turns it into one or more
// renderable scenes (plain episode objects the timeline already understands) and checks the format's rules.
//
//   kind "meme"          7–12s, one reusable reaction from reactions/*.json + a text overlay + an audio requirement
//   kind "confessional"  15–20s, one character in their canonical confessional set, reality-TV strap
//   kind "anchor"        ~65s, several scenes (any set, any cast, confessional cutaways), episode indicator,
//                        abrupt cut to a 2s black end card with a contextual CTA and the drama sting
//   (no kind)            a pilot episode from episodes/: one scene, unchanged pilot rules
//
// See docs/FORMATS.md for the creative standards and docs/ENGINE.md for the fields.
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { SERIES } from "../series.mjs";

export const KINDS = ["meme", "confessional", "anchor"];
export const FORMAT = SERIES.formats;
const CONFESSIONAL_CAST = ["martin", "sandra", "kevin", "janet", "doris"];       // canonical sets (web/engine/environments/confessional.js)

// vocabularies for the metadata Alfred and the analytics group by
export const VOCAB = {
  hook: ["accusation", "discovery", "emotional question", "confrontation", "suspicious object", "caught lying", "overheard", "absurd premise"],
  payoff: ["reveal", "reversal", "comeuppance", "confession", "callback", "topper"],
  cliffhanger: ["witness", "new evidence", "secret", "unanswered accusation", "contradiction", "arrival", "financial discovery", "betrayal", "suspicious message", "reversal", "reinterpretation"],
  cta: ["follow", "speculation", "loyalty", "discussion", "judgement"],
  comedy: ["deadpan", "escalation", "dramatic irony", "literal interpretation", "false competence", "casual insanity", "visual contradiction", "misdirection", "role reversal", "anti-climax", "petty grievance"],
  confessionalMode: ["confessional", "statement", "comment response", "rant", "opinion", "denial", "advice", "mock interview", "reaction", "announcement", "review"],
  canon: ["canon", "non-canonical"],
};

const pad2 = (n) => String(n).padStart(2, "0");
export const outDirFor = (kind) => (kind && kind !== "pilot" ? path.join(paths.output, kind) : paths.output);

function reaction(name) {
  const f = path.join(paths.root, "reactions", `${name}.json`);
  if (!fs.existsSync(f)) throw new Error(`no reaction "${name}" (have: ${fs.readdirSync(path.join(paths.root, "reactions")).map((x) => x.replace(/\.json$/, "")).join(", ")})`);
  return JSON.parse(fs.readFileSync(f, "utf8"));
}

/** Content item -> { kind, id, item, scenes: [episode objects], endCard? } */
export function expand(item) {
  const kind = item.kind || "pilot";
  const base = { format: { width: 1080, height: 1920, fps: 30 }, captions: { censor: true, ...(FORMAT[kind]?.captions || {}) } };
  if (kind === "pilot") return { kind, id: item.id, item, scenes: [{ ...item, kind: "pilot" }] };

  if (kind === "meme") {
    // one reaction (item.reaction), or a montage: item.reactions = [{ reaction, duration?, shots? }, ...] rendered as
    // separate pieces and joined with hard cuts. The overlay runs unbroken across the cuts. Durations default to an even
    // split of item.duration; any that are set are taken first.
    const o = FORMAT.meme.overlay;
    const reel = item.reactions || [{ reaction: item.reaction, character: item.character, seat: item.seat, environment: item.environment, beats: item.beats, shots: item.shots, duration: item.duration }];
    const fixed = reel.reduce((s, x) => s + (x.duration || 0), 0), free = reel.filter((x) => !x.duration).length;
    const scenes = reel.map((x, k) => {
      const r = reaction(x.reaction), who = x.character || r.character;
      const dur = x.duration || +((item.duration - fixed) / free).toFixed(3);
      const montage = reel.length > 1; // montage pieces cut straight on: no settling tail, the holds fill the piece
      const holdTotal = dur - (montage ? 0.06 : 0.1), wsum = r.beats.reduce((s, b) => s + (b.weight ?? 1), 0);
      const beats = (x.beats || r.beats.map((b) => ({ ...b }))).map((b) => {
        const out = { speaker: who, look: "camera", pauseAfter: 0, pauseFixed: true, ...b };
        if (!out.text) out.hold = +(((b.weight ?? 1) / wsum) * holdTotal).toFixed(3);
        if (b.look === "away") delete out.look;
        delete out.weight; return out;
      });
      return {
        ...base, id: reel.length > 1 ? `${item.id}--r${k + 1}` : item.id, title: item.title, kind: reel.length > 1 ? "scene" : kind, parent: reel.length > 1 ? item.id : undefined,
        format: { ...base.format, duration: dur, maxTail: montage ? 0.02 : 0.1, ...(montage ? { minTail: 0.02 } : {}) },
        environment: x.environment || r.environment,
        cast: { [who]: { character: who, seat: x.seat || r.seat, emotion: r.startEmotion || "neutral", lookAt: "camera" } },
        beats, shots: x.shots || r.shots,
        overlays: item.overlay ? [{ type: "text", text: item.overlay.text ?? item.overlay, from: 0, until: "end", fade: 0.001, style: { top: o.top, size: o.size } }] : [],
        captionStyle: { top: FORMAT.meme.captions.top },
        music: k === 0 && item.audio?.file ? { file: item.audio.file, gain: item.audio.gain, offset: item.audio.offset } : undefined,
        sfx: k === 0 ? item.sfx : undefined,
      };
    });
    return { kind, id: item.id, item, scenes };
  }

  if (kind === "confessional") {
    const who = item.character;
    // optional end card (e.g. a launch teaser advertising the series): the anchor card's look and sting, the item's words
    const endCard = item.endCard ? { ...FORMAT.anchor.endCard, kicker: "", footer: "", ...item.endCard } : undefined;
    // with a card, item.duration is the whole video: the scene ends right after the last word and the card cuts straight in
    const format = endCard ? { ...base.format, duration: +(item.duration - endCard.duration).toFixed(3), minTail: 0.15, maxTail: 0.25 } : { ...base.format, duration: item.duration };
    return { kind, id: item.id, item, endCard, scenes: [confessionalScene(item, who, { ...base, id: item.id, title: item.title, kind, format }, true)] };
  }

  if (kind === "anchor") {
    const m = item.meta || {}, ind = FORMAT.anchor.indicator;
    const label = ind.format.replace("{series}", m.series ?? 1).replace("{episode}", pad2(m.episode ?? 0));
    const scenes = item.scenes.map((sc, k) => {
      const id = `${item.id}--s${k + 1}`;
      const common = { ...base, id, title: `${item.title} (scene ${k + 1})`, kind: "scene", parent: item.id, format: { ...base.format, duration: "auto", maxTail: sc.tail ?? 0.3, minTail: sc.tail ?? (k < item.scenes.length - 1 ? 0.25 : undefined) } };
      const s = sc.confessional ? confessionalScene(sc, sc.confessional, common, false) : { ...common, ...sc, kind: "scene", format: common.format };
      if (!sc.confessional && !sc.shotBase && !sc.shots && !s.shotPlan) s.shotPlan = "series"; // wide opener, speaker close-ups, varied wides
      s.overlays = [...(s.overlays || [])];
      if (k === 0 && m.indicator !== false) s.overlays.unshift({ type: "indicator", text: label, from: 0, until: ind.until, fade: ind.fade, style: { top: ind.top, left: ind.left, size: ind.size } });
      return s;
    });
    const ec = FORMAT.anchor.endCard;
    // end card: small grey kicker, the CTA large in white, small grey footer. Kicker/footer default from the CTA type
    // (series.json formats.anchor.endCard.byCta); a script can override any of them in "endCard".
    const byCta = ec.byCta?.[m.cta?.type] || ec.byCta?.follow || {};
    const fill = (x) => (x == null ? "" : String(x).replace("{series}", SERIES.name.toUpperCase()));
    const card = { ...ec, ...byCta, ...(item.endCard || {}) };
    return { kind, id: item.id, item, label, scenes, endCard: { ...card, kicker: fill(card.kicker), footer: fill(card.footer), text: item.endCard?.text || m.cta?.text || "Follow for Part 2." } };
  }
  throw new Error(`unknown kind "${kind}" (use: ${KINDS.join(", ")}, or none for a pilot episode)`);
}

function confessionalScene(src, who, common, standalone) {
  const strapCfg = FORMAT.confessional.strap, name = SERIES_NAMES[who] || who;
  const beats = src.beats.map((b) => ({ speaker: who, look: "camera", ...b }));
  return {
    ...common,
    environment: { type: "confessional", options: { set: who } },
    cast: { [who]: { character: who, seat: "confessional", emotion: src.startEmotion || beats[0]?.emotion || "neutral", lookAt: "camera", ...(src.overrides ? { overrides: src.overrides } : {}) } }, // overrides: e.g. Kevin's best shirt
    beats, shotBase: "wide", shots: src.shots,
    overlays: strapCfg.show && src.strap !== false ? [{ type: "strap", text: src.strap?.name || name, sub: src.strap?.sub, from: strapCfg.from, until: standalone ? strapCfg.until : Math.min(strapCfg.until, 3), fade: 0.25 }] : [],
    captionStyle: { top: FORMAT.confessional.captions.top },
    sfx: src.sfx,
  };
}
const SERIES_NAMES = { martin: "Martin", sandra: "Sandra", kevin: "Kevin", janet: "Janet", doris: "Doris", david: "David" };

/** Item-level rules (the per-scene script rules live in validate.mjs). Returns { errors, warnings }. */
export function validateItem(item, exp) {
  const errors = [], warnings = [], kind = exp.kind;
  if (kind === "pilot") return { errors, warnings };
  if (!/^[a-z0-9][a-z0-9-]*$/.test(item.id || "")) errors.push(`id "${item.id}" must be lower-case words and hyphens`);
  const st = item.status || {};
  if (!["draft", "approved"].includes(st.script)) errors.push(`status.script must be "draft" or "approved"`);
  if (kind === "meme") {
    const f = FORMAT.meme;
    if (!(item.duration >= f.minDuration && item.duration <= f.maxDuration)) errors.push(`meme duration ${item.duration}s: use ${f.minDuration}–${f.maxDuration}s`);
    const text = item.overlay?.text ?? item.overlay;
    if (!text) errors.push(`a meme needs "overlay": { "text": "..." } (the one-second premise)`);
    else if (text.length > f.overlay.maxChars) errors.push(`overlay is ${text.length} characters; keep it under ${f.overlay.maxChars} so it reads in a second`);
    if (/\b(ep(isode)?\.?\s*\d+|series\s*\d)/i.test(text || "")) errors.push(`memes never carry episode numbering`);
    if (!item.audio?.requirement && !item.audio?.file) errors.push(`a meme needs "audio": { "requirement": "..." } (the sound to pick in-app) or a licensed local "file"`);
    if (item.canon !== "non-canonical") warnings.push(`memes are non-canonical by default; set "canon": "non-canonical"`);
  }
  if (kind === "confessional") {
    const f = FORMAT.confessional;
    if (!CONFESSIONAL_CAST.includes(item.character)) errors.push(`character "${item.character}" has no confessional set (have: ${CONFESSIONAL_CAST.join(", ")}). David's needs creative approval first`);
    if (!(item.duration >= f.minDuration && item.duration <= f.maxDuration)) errors.push(`confessional duration ${item.duration}s: use ${f.minDuration}–${f.maxDuration}s`);
    if (!item.continuity?.asOf) errors.push(`a confessional needs "continuity": { "asOf": "<last anchor id published before it>" } so it can't spoil or know too much`);
    if (item.meta?.mode && !VOCAB.confessionalMode.includes(item.meta.mode)) errors.push(`meta.mode "${item.meta.mode}" (use: ${VOCAB.confessionalMode.join(", ")})`);
  }
  if (kind === "anchor") {
    const m = item.meta || {};
    for (const k of ["series", "episode", "arc", "arcEpisode"]) if (m[k] == null) errors.push(`meta.${k} is required`);
    for (const [k, list] of [["hook", VOCAB.hook], ["payoff", VOCAB.payoff], ["cliffhanger", VOCAB.cliffhanger]]) if (!list.includes(m[k])) errors.push(`meta.${k} "${m[k] ?? ""}" (use: ${list.join(", ")})`);
    if (!VOCAB.cta.includes(m.cta?.type)) errors.push(`meta.cta.type "${m.cta?.type ?? ""}" (use: ${VOCAB.cta.join(", ")})`);
    for (const k of ["question", "newQuestion", "rehook"]) if (!m[k]) errors.push(`meta.${k} is required (the question this episode answers, the new one it opens, and the ~30s rehook)`);
    const cta = exp.endCard.text;
    if (cta.split(/\s+/).length > 6) errors.push(`end card "${cta}" is ${cta.split(/\s+/).length} words; it must read in two seconds (6 words max)`);
    if (!item.scenes?.length) errors.push("an anchor needs at least one scene");
  }
  return { errors, warnings };
}

/** Rough runtime before voicing: speech at the measured rate + pauses + holds + end card. */
export function estimateRuntime(exp, wps = 3.1) {
  let t = 0;
  for (const s of exp.scenes) {
    const lines = s.beats.filter((b) => b.text);
    t += lines.reduce((a, b) => a + b.text.split(/\s+/).length / wps, 0) + s.beats.reduce((a, b) => a + (b.text ? 0 : b.hold || (b.action ? 1 : 0)) + (b.pauseAfter ?? 0.3), 0) + 0.4;
  }
  if (exp.kind === "anchor") t += exp.endCard.duration;
  if (exp.kind !== "anchor") return +((exp.scenes.every((s) => s.format.duration > 0) ? exp.scenes.reduce((a, s) => a + s.format.duration, 0) : t) + (exp.endCard?.duration ?? 0)).toFixed(1); // card included // memes, confessionals: their set length (a montage: the sum)
  return +t.toFixed(1);
}
