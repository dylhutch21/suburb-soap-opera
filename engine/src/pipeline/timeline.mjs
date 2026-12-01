// Script (episode JSON) -> voiced, aligned, directed timeline JSON + mixed WAV.
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { synthesize, prewarm, voiceLang } from "../tts/kokoro.mjs";
import { alignLine, envelope, ENV_RATE } from "../tts/align.mjs";
import { writeWav, readWav } from "../audio/wav.mjs";
import { planShots } from "./director.mjs";
import { buildCaptions, toSRT } from "./captions.mjs";

const LEAD_IN = 0.04, MIN_PAUSE = 0.12, MIN_TAIL = 0.7;
export const MAX_STRETCHED_PAUSE = 0.6; // fitting never slows the back-and-forth beyond this

export function loadEpisode(file) {
  const ep = JSON.parse(fs.readFileSync(file, "utf8"));
  ep.format = { width: 1080, height: 1920, fps: 30, duration: 15, ...ep.format };
  for (const [id, c] of Object.entries(ep.cast)) {
    const specFile = path.join(paths.characters, `${c.character || id}.json`);
    c.spec = { ...(fs.existsSync(specFile) ? JSON.parse(fs.readFileSync(specFile, "utf8")) : { seed: id }), ...(c.overrides || {}) };
    c.voice = c.voice || c.spec.voice || "af_heart";
  }
  return ep;
}

/** Resample a clip by factor p (>1 = higher and quicker). Linear interpolation is plenty for speech. */
function repitch(a, p) {
  if (p === 1) return a;
  const src = a.samples, n = Math.floor(src.length / p), out = new Float32Array(n);
  for (let k = 0; k < n; k++) { const x = k * p, i = Math.floor(x), f = x - i; out[k] = src[i] * (1 - f) + (src[i + 1] ?? src[i]) * f; }
  return { ...a, samples: out };
}

// gesture name -> sound file in assets/sfx, its level relative to the loudest speech, and when it starts after the gesture
const SFX = { hiss: { file: "hiss.wav", gain: 0.55, delay: 0.08, min: 0.5, max: 2.3 } };
const sfxCache = {};
function mixSfx(mix, sr, e, level) {
  const spec = SFX[e.name];
  const clip = (sfxCache[e.name] ||= readWav(path.join(paths.root, "assets", "sfx", spec.file)));
  if (clip.sampleRate !== sr) throw new Error(`sfx ${spec.file} is ${clip.sampleRate} Hz, voices are ${sr} Hz`);
  const src = clip.samples;
  let srcPk = 0; for (const v of src) srcPk = Math.max(srcPk, Math.abs(v));
  const len = Math.min(src.length, Math.round(Math.min(spec.max, Math.max(spec.min, e.hold)) * sr)), fade = Math.round(0.35 * sr);
  const at = Math.round((e.t + spec.delay) * sr), g = level / (srcPk || 1);
  for (let s = 0; s < len; s++) { const k = at + s; if (k >= mix.length) break; mix[k] += src[s] * g * Math.min(1, (len - s) / fade); }
}

export async function buildTimeline(ep, { log = console.log } = {}) {
  const outDir = path.join(paths.build, ep.id);
  fs.mkdirSync(outDir, { recursive: true });
  const castIds = Object.keys(ep.cast);
  const people = castIds.filter((id) => !ep.cast[id].spec.silent); // silent cast (Brian the cat) never speaks or "listens"
  const silent = castIds.filter((id) => ep.cast[id].spec.silent);
  const otherOf = (id) => people.find((c) => c !== id);

  // 1. voice + align every dialogue beat
  // "say" (optional) is a phonetic respelling for the voice; captions always show "text"
  // "pitch" (character spec) raises the voice without changing tempo: synthesise slower, then play back faster.
  // e.g. David (a kid) is a British voice at pitch 1.15. The voice keeps its natural delivery speed.
  const pitchOf = (id) => ep.cast[id].spec.pitch ?? 1;
  const speedOf = (b) => (b.speed ?? ep.cast[b.speaker].speed ?? ep.cast[b.speaker].spec.speed ?? 1) / pitchOf(b.speaker);
  await prewarm(ep.beats.filter((b) => b.text).map((b) => ({ text: b.say ?? b.text, voice: ep.cast[b.speaker].voice, speed: speedOf(b) })));
  const clips = [];
  for (const [i, b] of ep.beats.entries()) {
    if (!b.text) { clips.push(null); continue; }
    const cast = ep.cast[b.speaker];
    const t0 = Date.now();
    const a = repitch(await synthesize(b.say ?? b.text, { voice: cast.voice, speed: speedOf(b) }), pitchOf(b.speaker));
    const al = await alignLine(b.say ?? b.text, a.samples, a.sampleRate, voiceLang(cast.voice));
    if (b.say) { const shown = b.text.split(/\s+/).filter(Boolean); al.words.forEach((w, k) => (w.text = shown[k] ?? w.text)); }
    clips.push({ ...a, ...al });
    log(`  voice ${i + 1}/${ep.beats.length} ${b.speaker}: "${b.text}" (${(al.speech.end - al.speech.start).toFixed(2)}s speech, ${Date.now() - t0}ms)`);
  }
  const sr = clips.find(Boolean)?.sampleRate || 24000;

  // 2. lay out beats; fit to target duration by adjusting pauses / tail
  const actionDur = (b) => (b.action === "glitch" ? (b.freeze ?? 1) + (b.glitch ?? 1.3) + (b.settle ?? 0.45) : b.hold || 1);
  const dur = (i) => (clips[i] ? clips[i].speech.end - clips[i].speech.start : actionDur(ep.beats[i]));
  const pauses = ep.beats.map((b) => b.pauseAfter ?? 0.3);
  const fixed = ep.beats.map((b) => !!b.pauseFixed); // exact holds: never stretched or squeezed
  const speechTotal = ep.beats.reduce((s, _, i) => s + dur(i), 0);
  const target = ep.format.duration;
  let pauseTotal = pauses.slice(0, -1).reduce((s, p) => s + p, 0);
  let tail = Math.max(MIN_TAIL, pauses.at(-1));
  let total = LEAD_IN + speechTotal + pauseTotal + tail;
  if (total > target) { // compress pauses proportionally, never below MIN_PAUSE
    const over = total - target, flex = pauses.slice(0, -1).reduce((s, p, i) => s + (fixed[i] ? 0 : Math.max(0, p - MIN_PAUSE)), 0);
    const k = flex > 0 ? Math.min(1, over / flex) : 0;
    for (let i = 0; i < pauses.length - 1; i++) if (!fixed[i]) pauses[i] -= Math.max(0, pauses[i] - MIN_PAUSE) * k;
    pauseTotal = pauses.slice(0, -1).reduce((s, p) => s + p, 0);
    total = LEAD_IN + speechTotal + pauseTotal + tail;
    if (total > target + 0.01) log(`  ! script runs ${total.toFixed(2)}s, over the ${target}s target; consider speed > 1`);
  }
  // slack: let the ending breathe up to maxTail, spread the rest into the pauses (comic timing)
  let slack = Math.max(0, target - total);
  const tailAdd = Math.min(slack, Math.max(0, (ep.format.maxTail ?? 2.4) - tail));
  tail += tailAdd; slack -= tailAdd;
  if (slack > 0 && pauses.length > 1) {
    const pw = pauses.slice(0, -1).reduce((s, p, i) => s + (fixed[i] ? 0 : p), 0) || 1;
    let used = 0;
    for (let i = 0; i < pauses.length - 1; i++) {
      if (fixed[i]) continue;
      const add = Math.min(slack * (pauses[i] / pw), Math.max(0, MAX_STRETCHED_PAUSE - pauses[i]));
      pauses[i] += add; used += add;
    }
    pauseTotal += used;
    const left = slack - used;
    if (left > 0.05) log(`  ! script is ~${left.toFixed(1)}s short of ${target}s at quick pacing; add ~${Math.ceil(left * 3)} words`);
    tail += left;
  } else tail += slack;
  const duration = Math.max(target, +(LEAD_IN + speechTotal + pauseTotal + tail).toFixed(3));

  // 3. place clips, mix audio, build per-character tracks
  const mix = new Float32Array(Math.ceil(duration * sr));
  const tracks = Object.fromEntries(castIds.map((id) => [id, { emotion: [], gesture: [], look: [], glitch: [], visemes: [], speaking: [], env: new Float32Array(Math.ceil(duration * ENV_RATE)) }]));
  const lines = [], actions = [];
  let t = LEAD_IN;
  ep.beats.forEach((b, i) => {
    const c = clips[i], d = dur(i);
    const speaker = b.speaker, listener = b.listener || otherOf(speaker);
    if (c) {
      const off = Math.round((t - c.speech.start) * sr); // clip sample 0 lands here
      const s0 = Math.max(0, Math.round((c.speech.start - 0.04) * sr)), s1 = Math.min(c.samples.length, Math.round((c.speech.end + 0.08) * sr));
      for (let s = s0; s < s1; s++) { const k = off + s; if (k >= 0 && k < mix.length) mix[k] += c.samples[s] * (b.gain ?? 1); }
      const shift = t - c.speech.start;
      const words = c.words.map((w) => ({ text: w.text, start: +(w.start + shift).toFixed(3), end: +(w.end + shift).toFixed(3) }));
      const line = { index: i, speaker, listener, text: b.text, start: +t.toFixed(3), end: +(t + d).toFixed(3), words };
      lines.push(line);
      const tr = tracks[speaker];
      tr.speaking.push({ start: line.start, end: line.end });
      c.visemes.forEach((v) => tr.visemes.push({ t: +(v.t + shift).toFixed(3), v: v.v }));
      const e0 = Math.round(t * ENV_RATE) - Math.round(c.speech.start * ENV_RATE);
      c.env.forEach((v, k) => { const j = e0 + k; if (j >= 0 && j < tr.env.length) tr.env[j] = Math.max(tr.env[j], v); });
    }
    // performance directions
    const at = +t.toFixed(3);
    if (b.action && speaker) {
      if (b.action === "glitch") tracks[speaker].glitch.push({ t: at, freeze: b.freeze ?? 1, glitch: b.glitch ?? 1.3, settle: b.settle ?? 0.45, tilt: b.tilt ?? 0.75 });
      else tracks[speaker].gesture.push({ t: at, name: b.action, hold: Math.max(0.3, d - 0.35) }); // e.g. Brian hisses during a held beat
      actions.push({ index: i, action: b.action, speaker, listener, start: at, end: +(t + d).toFixed(3), shot: b.shot ?? (silent.includes(speaker) ? "cu" : undefined), shotTarget: b.shotTarget, shotDelay: b.shotDelay ?? 0 });
    }
    if (b.enter && speaker) tracks[speaker].appear = +Math.max(0, at - 0.3).toFixed(3); // hidden until now, then pops up into place
    if (speaker) {
      if (b.emotion) tracks[speaker].emotion.push({ t: at, v: b.emotion });
      if (b.gesture && !b.action) tracks[speaker].gesture.push({ t: +(at + (b.gestureDelay ?? 0.05)).toFixed(3), name: b.gesture, hold: b.gestureHold ?? Math.max(0.6, d - 0.3) });
      tracks[speaker].look.push({ t: at, target: b.look || listener });
    }
    if (listener && tracks[listener]) {
      // listenerDelay: seconds after the line starts, or "end" to react exactly as the line finishes
      const lt = +(b.listenerDelay === "end" ? at + d : at + (b.listenerDelay ?? 0.25)).toFixed(3);
      if (b.listenerEmotion) tracks[listener].emotion.push({ t: lt, v: b.listenerEmotion });
      if (b.listenerGesture) tracks[listener].gesture.push({ t: lt, name: b.listenerGesture, hold: b.listenerGestureHold ?? Math.max(0.6, d - 0.2) });
      tracks[listener].look.push({ t: at, target: b.listenerLook || speaker });
    }
    // silent cast watch whoever is talking (cats follow the noise) unless directed otherwise
    for (const cid of silent) if (cid !== speaker && !b.cast?.[cid]?.look) tracks[cid].look.push({ t: +(at + 0.2).toFixed(3), target: speaker });
    // with three or more people, whoever isn't in the exchange watches the speaker too
    if (speaker) for (const cid of people) if (cid !== speaker && cid !== listener && !b.cast?.[cid]?.look && !ep.cast[cid].lookAt) tracks[cid].look.push({ t: +(at + 0.3).toFixed(3), target: speaker });
    for (const [cid, dir] of Object.entries(b.cast || {})) { // free-form per-character directions
      const dt = +(at + (dir.delay ?? 0)).toFixed(3);
      if (dir.emotion) tracks[cid].emotion.push({ t: dt, v: dir.emotion });
      if (dir.gesture) tracks[cid].gesture.push({ t: dt, name: dir.gesture, hold: dir.hold ?? 1 });
      if (dir.look) tracks[cid].look.push({ t: dt, target: dir.look });
    }
    t += d + (i < ep.beats.length - 1 ? pauses[i] : 0);
  });

  // cast "lookAt" (a cast id or "camera"): where someone looks when they're not in the exchange, e.g. people in another place
  for (const cid of castIds) if (ep.cast[cid].lookAt) tracks[cid].look.unshift({ t: 0, target: ep.cast[cid].lookAt });
  // events can arrive out of order (delays, per-cast directions); performers expect time order
  for (const tr of Object.values(tracks)) for (const k of ["emotion", "gesture", "look"]) tr[k].sort((a, b) => a.t - b.t);
  // normalise envelopes per character
  for (const tr of Object.values(tracks)) {
    const vals = Array.from(tr.env).filter((v) => v > 1e-4).sort((a, b) => a - b);
    const ref = vals[Math.floor(vals.length * 0.9)] || 1;
    tr.env = Array.from(tr.env, (v) => +Math.min(1.2, v / ref).toFixed(3));
    tr.envRate = ENV_RATE;
  }
  // sound effects: every cat hiss gets the hiss sound (episode "sfx": false turns them off)
  let pk = 0; for (const v of mix) pk = Math.max(pk, Math.abs(v));
  const sfx = [];
  if (ep.sfx !== false) {
    for (const cid of silent) for (const g of tracks[cid].gesture) if (SFX[g.name]) sfx.push({ name: g.name, t: g.t, hold: g.hold });
    for (const e of sfx) mixSfx(mix, sr, e, (pk || 0.5) * SFX[e.name].gain);
  }
  pk = 0; for (const v of mix) pk = Math.max(pk, Math.abs(v));
  // peak-normalise the mix to -1 dBFS
  if (pk > 0) { const g = 0.89 / pk; for (let k = 0; k < mix.length; k++) mix[k] *= g; }
  const audioFile = path.join(outDir, "voice.wav");
  writeWav(audioFile, mix, sr);

  const shots = planShots(lines, duration, ep.beats.filter((b) => b.text), actions);
  const captions = buildCaptions(lines, ep.captions || {});
  fs.writeFileSync(path.join(outDir, "captions.srt"), toSRT(captions));

  const timeline = {
    id: ep.id, title: ep.title, ...ep.format, duration,
    environment: ep.environment, captionStyle: ep.captionStyle || {},
    cast: Object.fromEntries(castIds.map((id) => [id, { spec: ep.cast[id].spec, seat: ep.cast[id].seat, startEmotion: ep.cast[id].emotion || "neutral" }])),
    lines, captions, shots, tracks, sfx, audio: "voice.wav",
  };
  fs.writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify(timeline));
  log(`  timeline: ${duration.toFixed(2)}s, ${lines.length} lines, ${shots.length} shots, ${captions.length} caption chunks`);
  return { timeline, outDir, audioFile };
}
