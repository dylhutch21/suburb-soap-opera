// Script (episode JSON) -> voiced, aligned, directed timeline JSON + mixed WAV.
import fs from "node:fs";
import path from "node:path";
import { paths } from "../config.mjs";
import { synthesize, prewarm, voiceLang } from "../tts/kokoro.mjs";
import { alignLine, envelope, ENV_RATE } from "../tts/align.mjs";
import { writeWav, readWav } from "../audio/wav.mjs";
import { planShots } from "./director.mjs";
import { buildCaptions, toSRT } from "./captions.mjs";
import { stingFile, buzzFile, knockFile, doorbellFile } from "../audio/sting.mjs";
import { execFileSync } from "node:child_process";

// arm poses for holding props (see Performer: flex = forward raise, abd = outward, yaw = inward/outward swing, bend = elbow)
const HOLD_POSES = {
  phone: { flex: 0.62, abd: 0.12, yaw: -0.45, bend: 1.75, lift: 0, reach: 1 },   // held up in front of the chest, screen towards her
  flowers: { flex: 0.42, abd: 0.1, yaw: -0.3, bend: 1.2, lift: 0, reach: 1 },  // bouquet held up in front, at his side of the chest
  letter: { flex: 0.62, abd: 0.12, yaw: -0.45, bend: 1.75, lift: 0, reach: 1 },  // held up to read, like the phone
  sock: { flex: 0.32, abd: 0.16, yaw: 0.05, bend: 0.75, lift: 0, reach: 1 },     // dangling from a hand by her side
  default: { flex: 0.5, abd: 0.12, yaw: -0.2, bend: 1.4, lift: 0, reach: 1 },
  // two-handed ("both"): the same pose on each arm, the prop sits on the chest between the hands
  box: { flex: 0.55, abd: 0.05, yaw: -0.38, bend: 1.15, lift: 0, reach: 1 },         // carried in front of the tummy
  console: { flex: 0.6, abd: 0.06, yaw: -0.45, bend: 1.55, lift: 0, reach: 1 },   // handheld games console, thumbs on the buttons, eyes on the screen
  binoculars: { flex: 0.85, abd: 0.08, yaw: -0.5, bend: 1.95, lift: 0, reach: 1 },   // held at chest height, ready to raise
};
const LEAD_IN = 0.04, MIN_PAUSE = 0.12, MIN_TAIL = 0.7;
export const MAX_STRETCHED_PAUSE = 0.6; // fitting never slows the back-and-forth beyond this

export function loadEpisode(file) { return prepareEpisode(JSON.parse(fs.readFileSync(file, "utf8"))); }

/** Fill format defaults and resolve each cast member's character spec and voice (works on in-memory scenes too). */
export function prepareEpisode(ep) {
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
const SFX = { hiss: { file: "hiss.wav", gain: 0.55, delay: 0.08, min: 0.5, max: 2.3 }, sting: { file: "sting.wav", gain: 0.7, delay: 0, min: 1.9, max: 1.9 }, buzz: { file: "buzz.wav", gain: 0.45, delay: 0, min: 1.05, max: 1.05 }, knock: { file: "knock.wav", gain: 0.8, delay: 0.1, min: 1.0, max: 1.0 }, doorbell: { file: "doorbell.wav", gain: 0.6, delay: 0.05, min: 1.2, max: 1.6 } };
const sfxCache = {};
function mixSfx(mix, sr, e, level) {
  const spec = SFX[e.name];
  if (e.name === "sting") stingFile(sr);
  if (e.name === "buzz") buzzFile(sr);
  if (e.name === "knock") knockFile(sr);
  if (e.name === "doorbell") doorbellFile(sr);
  const clip = (sfxCache[e.name] ||= readWav(path.join(paths.root, "assets", "sfx", spec.file)));
  if (clip.sampleRate !== sr) throw new Error(`sfx ${spec.file} is ${clip.sampleRate} Hz, voices are ${sr} Hz`);
  const src = clip.samples;
  let srcPk = 0; for (const v of src) srcPk = Math.max(srcPk, Math.abs(v));
  const len = Math.min(src.length, Math.round(Math.min(spec.max, Math.max(spec.min, e.hold)) * sr)), fade = Math.round(0.35 * sr);
  const at = Math.round((e.t + spec.delay) * sr), g = level / (srcPk || 1);
  for (let s = 0; s < len; s++) { const k = at + s; if (k >= mix.length) break; mix[k] += src[s] * g * Math.min(1, (len - s) / fade); }
}

export async function buildTimeline(ep, { log = console.log, gaps = "nearest" } = {}) { // gaps: "longest" for pilots (see tts/align.mjs)
  const outDir = path.join(paths.build, ep.id);
  fs.mkdirSync(outDir, { recursive: true });
  const castIds = Object.keys(ep.cast);
  // a "cut" entrance needs the camera on the newcomer when they first speak, so nobody sees them appear
  for (const b of ep.beats) if (b.enter && b.text && !b.shot && b.enterStyle !== "rise") b.shot = "mcu";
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
    const al = await alignLine(b.say ?? b.text, a.samples, a.sampleRate, voiceLang(cast.voice), { gaps });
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
  const minTail = ep.format.minTail ?? MIN_TAIL; // anchor scenes that cut to another scene use a short tail, so nobody freezes before the cut
  const natural = LEAD_IN + speechTotal + pauses.slice(0, -1).reduce((s, p) => s + p, 0) + Math.max(minTail, pauses.at(-1));
  const target = ep.format.duration === "auto" ? natural : ep.format.duration; // "auto": scenes inside an anchor episode run at their natural length
  let pauseTotal = pauses.slice(0, -1).reduce((s, p) => s + p, 0);
  let tail = Math.max(minTail, pauses.at(-1));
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
  const lines = [], actions = [], sfxBeats = [], phoneOverlays = [];
  let t = LEAD_IN;
  ep.beats.forEach((b, i) => {
    const c = clips[i], d = dur(i);
    const speaker = b.speaker, listener = speaker ? b.listener || otherOf(speaker) : null; // screen-only beats (a phone insert) have no speaker
    if (c) {
      const off = Math.round((t - c.speech.start) * sr); // clip sample 0 lands here
      const s0 = Math.max(0, Math.round((c.speech.start - 0.04) * sr)), s1 = Math.min(c.samples.length, Math.round((c.speech.end + 0.08) * sr));
      // "muffle": heard through a closed door: two one-pole low-passes (~1 kHz), then brought back up to the dry line's
      // loudness (RMS) so it's as easy to follow as anyone in the corridor (only the tone changes)
      let src = c.samples;
      if (b.muffle) { src = new Float32Array(c.samples.length); const a = 1 - Math.exp(-2 * Math.PI * 1000 / sr); let y1 = 0, y2 = 0, e0 = 0, e1 = 0;
        for (let s = 0; s < src.length; s++) { y1 += a * (c.samples[s] - y1); y2 += a * (y1 - y2); src[s] = y2; e0 += c.samples[s] ** 2; e1 += y2 * y2; }
        if (e1 > 0) { const k = Math.sqrt(e0 / e1); for (let s = 0; s < src.length; s++) src[s] *= k; } }
      const g = b.gain ?? 1;
      for (let s = s0; s < s1; s++) { const k = off + s; if (k >= 0 && k < mix.length) mix[k] += src[s] * g; }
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
      else if (b.action !== "stare") tracks[speaker].gesture.push({ t: at, name: b.action, hold: Math.max(0.3, d - 0.35) }); // "stare": hold still, camera on them // e.g. Brian hisses during a held beat
      actions.push({ index: i, action: b.action, speaker, listener, start: at, end: +(t + d).toFixed(3), shot: b.shot ?? (silent.includes(speaker) ? "cu" : undefined), shotTarget: b.shotTarget, shotDelay: b.shotDelay ?? 0 });
    }
    // "phone": a full-screen phone graphic over this beat (and its pause), e.g. a message arriving or being read out
    // phoneFor: show the phone for exactly this many seconds from the beat's start (it may run on over the next line)
    if (b.overlay) phoneOverlays.push({ fade: 0.12, ...b.overlay, from: +(t - 0.02).toFixed(3), until: +(t + (b.overlayFor ?? d + 0.3)).toFixed(3) }); // a text card over this line (e.g. "47 FOLLOWERS" as it's read out)
    if (b.phone) phoneOverlays.push({ type: "phone", screen: b.phone, from: +(t - 0.02).toFixed(3), until: +(b.phoneFor != null ? t + b.phoneFor : t + d + (i < ep.beats.length - 1 ? pauses[i] : 0) + 0.02).toFixed(3), fade: 0.001 });
    if (b.sfx) sfxBeats.push({ name: b.sfx, t: +(t + (b.sfxDelay ?? 0)).toFixed(3), hold: 2 }); // e.g. "sfx": "sting" on a revelation
    // entrances: hidden until the camera cuts to them on this line (the director cuts 0.15s before it), so they're simply there.
    // "enterStyle": "rise" keeps the old pop-up (e.g. someone bobbing up over a fence).
    if (b.enter && speaker) { const rise = b.enterStyle === "rise"; tracks[speaker].appear = +Math.max(0, at - (rise ? 0.3 : 0.15)).toFixed(3); tracks[speaker].enterStyle = rise ? "rise" : "cut"; }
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
    for (const e of sfxBeats) if (SFX[e.name]) sfx.push(e); else log(`  ! unknown sfx "${e.name}" (use: ${Object.keys(SFX).join(", ")})`);
    for (const e of sfx) mixSfx(mix, sr, e, (pk || 0.5) * SFX[e.name].gain);
  }
  // audio bed: a licensed local file (memes: the chosen sound; anchors: optional score), ducked under dialogue
  if (ep.music?.file) {
    const src = path.resolve(paths.root, ep.music.file), tmp = path.join(outDir, "music.wav");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(ep.music.offset ?? 0), "-i", src, "-ac", "1", "-ar", String(sr), "-c:a", "pcm_s16le", tmp]);
    const m = readWav(tmp).samples, gain = ep.music.gain ?? (lines.length ? 0.35 : 1), duck = ep.music.duck ?? 0.35, at = Math.round((ep.music.start ?? 0) * sr);
    const talking = new Float32Array(mix.length); for (const l of lines) for (let k = Math.round((l.start - 0.15) * sr); k < Math.round((l.end + 0.2) * sr); k++) if (k >= 0 && k < mix.length) talking[k] = 1;
    let d = 1; const step = 1 / (0.12 * sr); // ~120ms duck ramps
    for (let k = 0; k < mix.length; k++) { d += talking[k] ? Math.max(-step, duck - d) : Math.min(step, 1 - d); const j = k - at; if (j >= 0 && j < m.length) mix[k] += m[j] * gain * d; }
    log(`  audio bed: ${ep.music.file}${lines.length ? `, ducked to ${duck} under dialogue` : ""}`);
  }
  pk = 0; for (const v of mix) pk = Math.max(pk, Math.abs(v));
  // peak-normalise the mix to -1 dBFS
  if (pk > 0) { const g = 0.89 / pk; for (let k = 0; k < mix.length; k++) mix[k] *= g; }
  const audioFile = path.join(outDir, "voice.wav");
  writeWav(audioFile, mix, sr);

  // shots: hand-written list ("shots": [{ "start" | "at" (fraction of the run), "type", "target" }]) or the automatic plan
  const soleTarget = castIds.filter((id) => !ep.cast[id].spec.silent).length === 1 ? castIds.find((id) => !ep.cast[id].spec.silent) : undefined; // one-person scenes: shots without a target frame that person
  let shots = ep.shots ? ep.shots.map((s) => ({ ...(s.type !== "wide" && soleTarget ? { target: soleTarget } : {}), ...s, start: +(s.start ?? (s.at ?? 0) * duration).toFixed(3) })).sort((a, b) => a.start - b.start)
    : planShots(lines, duration, ep.beats.filter((b) => b.text), actions, { base: ep.shotBase, plan: ep.shotPlan });
  if (!ep.shots && ep.openShots?.length) {
    // hand-written opening shots (e.g. an insert of a prop), then the automatic plan takes over from "openUntil"
    const until = ep.openUntil === "phone" ? (phoneOverlays[0]?.until ?? 1.5) : (ep.openUntil ?? 1.5); // "phone": once the opening phone screen goes
    // the plan's wide opener starts at "openUntil" and holds at least 2s; whatever was due to cut in during that time cuts in after it
    const hold = until + 2.0;
    const later = shots.filter((s) => s.end > hold + 0.4);
    if (later.length) later[0] = { ...later[0], start: Math.max(later[0].start, hold) };
    const opensWide = ep.openShots.at(-1).type === "wide"; // an opening wide just carries on
    const rest = [...(opensWide ? [] : [{ start: until, type: "wide" }]), ...later.filter((s, i) => !(i === 0 && s.type === "wide"))];
    shots = [...ep.openShots.map((s) => ({ ...s, start: +(s.start ?? 0) })), ...rest];
    shots.forEach((s, i) => { s.end = +(i < shots.length - 1 ? shots[i + 1].start : duration).toFixed(3); });
  }
  if (ep.shots) shots.forEach((s, i) => { delete s.at; s.end = +(i < shots.length - 1 ? shots[i + 1].start : duration).toFixed(3); });
  if (!shots.length) shots = [{ start: 0, end: duration, type: "wide" }];
  const overlays = [...(ep.overlays || []), ...phoneOverlays].map((o) => ({ ...o, from: o.from ?? 0, until: o.until === "end" || o.until == null ? duration + 1 : o.until }));
  // opening state: everyone starts already looking where they'll look and feeling what they'll feel, so the first
  // frames don't snap from a neutral face-front pose into the scene (very visible on scene changes inside anchors)
  const startEmotion = {};
  for (const id of castIds) {
    const tr = tracks[id]; tr.look.sort((a, b) => a.t - b.t); tr.emotion.sort((a, b) => a.t - b.t);
    const first = ep.cast[id].lookAt || tr.look[0]?.target;
    if (first && !(tr.look[0]?.t <= 0)) tr.look.unshift({ t: -10, target: first });
    startEmotion[id] = tr.emotion[0] && tr.emotion[0].t < 0.6 ? tr.emotion[0].v : ep.cast[id].emotion || "neutral";
  }
  // held props ("hold": { "right": "phone", "left": "sock" } on a cast member): that arm is locked in a holding pose all scene
  for (const id of castIds) {
    const h = ep.cast[id].hold; if (!h) continue;
    tracks[id].hold = {};
    for (const [hand, prop] of Object.entries(h)) for (const side of hand === "both" ? [1, -1] : [hand === "left" ? 1 : -1]) tracks[id].hold[side] = HOLD_POSES[prop] || HOLD_POSES.default;
  }
  const captions = ep.captions?.off ? [] : buildCaptions(lines, ep.captions || {}); // "captions": { "off": true } for staging stills
  fs.writeFileSync(path.join(outDir, "captions.srt"), toSRT(captions));

  const timeline = {
    id: ep.id, title: ep.title, ...ep.format, duration,
    environment: ep.environment, captionStyle: ep.captionStyle || {},
    cast: Object.fromEntries(castIds.map((id) => [id, { spec: ep.cast[id].spec, seat: ep.cast[id].seat, nudge: ep.cast[id].nudge, startEmotion: startEmotion[id], hold: ep.cast[id].hold }])),
    lines, captions, shots, overlays, tracks, sfx, audio: "voice.wav",
  };
  fs.writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify(timeline));
  log(`  timeline: ${duration.toFixed(2)}s, ${lines.length} lines, ${shots.length} shots, ${captions.length} caption chunks`);
  return { timeline, outDir, audioFile };
}
