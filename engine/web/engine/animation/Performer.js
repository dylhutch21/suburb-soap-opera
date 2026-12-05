// Turns a character's timeline tracks into a pose + face at any time t.
// Pure function of t (deterministic) so frames can be rendered in any order.
import * as THREE from "three";
import { expression } from "./expressions.js";
import { GESTURES, REST_ARM, idleLayer } from "./gestures.js";
import { mouthAt } from "./lipsync.js";
import { clamp, lerp, smooth, mixParams, rng, hash } from "../util/math.js";

const EMO_BLEND = 0.35, G_IN = 0.28, G_OUT = 0.4;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class Performer {
  constructor(id, character, track, { startEmotion = "neutral", resolveTarget }) {
    this.id = id; this.char = character; this.track = track; this.resolveTarget = resolveTarget;
    this.seed = (hash(id) % 1000) / 10;
    this.emotions = [{ t: -10, v: startEmotion }, ...track.emotion];
    this.hold = track.hold || {}; // side (1 = left, -1 = right) -> locked arm pose while holding a prop (gestures leave that arm alone)
    // deterministic blink schedule (+ blinks on emotion changes)
    const r = rng(id + ":blink"); this.blinks = [];
    for (let t = 0.6 + r() * 1.5; t < 120; t += 1.8 + r() * 2.8) this.blinks.push(t);
    track.emotion.forEach((e) => this.blinks.push(e.t + 0.05));
    this.blinks.sort((a, b) => a - b);
  }

  faceAt(t) {
    let i = 0; for (let k = 0; k < this.emotions.length; k++) if (this.emotions[k].t <= t) i = k;
    const cur = expression(this.emotions[i].v), prev = expression(this.emotions[Math.max(0, i - 1)].v);
    return mixParams(prev, cur, smooth((t - this.emotions[i].t) / EMO_BLEND));
  }

  blinkAt(t) {
    let i = 0; for (let k = 0; k < this.emotions.length; k++) if (this.emotions[k].t <= t + 0.1) i = k;
    if (expression(this.emotions[i].v).stare) return 0; // wide-eyed stares don't blink
    let b = 0;
    for (const bt of this.blinks) { const d = t - bt; if (d > -0.08 && d < 0.14) b = Math.max(b, d < 0 ? 1 + d / 0.08 : 1 - d / 0.14); if (bt > t + 1) break; }
    return clamp(b);
  }

  /** Direction to a target point in this character's root-local frame. */
  localDir(worldPos) {
    const root = this.char.root;
    _v.copy(worldPos); root.worldToLocal(_v);
    const head = this.restHeadLocal || root.worldToLocal(this.char.headWorld(_w));
    return { x: _v.x - head.x, y: _v.y - head.y, z: _v.z - head.z, px: _v.x };
  }

  lookAt(t) {
    let target = null;
    for (const e of this.track.look) if (e.t <= t) target = e.target;
    return target;
  }

  speakingAt(t) { return this.track.speaking.some((s) => t >= s.start - 0.05 && t <= s.end + 0.05); }

  /** Pose + face for time t (pure; nothing applied). */
  compute(t) {
    const face = this.faceAt(t);
    const talk = this.speakingAt(t) ? mouthAt(this.track, t) : { open: 0, width: 1, round: 0, amp: 0 };

    // look target
    const tgtName = this.lookAt(t), tgt = tgtName && this.resolveTarget(tgtName);
    let yaw = 0, pitch = 0, partnerAngle = 0.6;
    if (tgt) {
      const d = this.localDir(tgt);
      yaw = Math.atan2(d.x, d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    }
    const partner = this.resolveTarget("__partner__", this.id);
    if (partner) { const d = this.localDir(partner); partnerAngle = Math.atan2(d.x, d.z); }
    const near = partnerAngle >= 0 ? 1 : -1, far = -near;

    // gestures
    const pose = { lean: face.lean || 0, twist: 0, sway: 0, headX: face.headX || 0, headY: 0, headZ: face.headZ || 0, arms: { 1: { ...REST_ARM, ...this.hold[1] }, [-1]: { ...REST_ARM, ...this.hold[-1] } }, cat: {} };
    const lib = this.char.gestures || GESTURES; // cats bring their own gesture library
    const ctx = { partnerAngle, near, far };
    let gestureArms = { 1: 0, [-1]: 0 };
    for (const g of this.track.gesture) {
      const u = t - g.t, end = g.hold + G_IN;
      if (u < 0 || u > end + G_OUT) continue;
      const w = smooth(u / G_IN) * (1 - smooth((u - end) / G_OUT));
      const fn = lib[g.name] || lib.none, gp = fn(u, ctx);
      for (const k of ["lean", "twist", "headX", "headY", "headZ"]) if (gp[k] != null) pose[k] += gp[k] * w;
      for (const [k, v] of Object.entries(gp.cat || {})) pose.cat[k] = (pose.cat[k] || 0) + v * w;
      for (const s of [1, -1]) {
        const a = gp.arms?.[s]; if (!a || this.hold[s]) continue;
        const base = pose.arms[s];
        for (const key of Object.keys(REST_ARM)) base[key] = lerp(base[key], a[key] ?? REST_ARM[key], w);
        gestureArms[s] = Math.max(gestureArms[s], w);
      }
    }

    // talking beats: small hand + head motion following the voice
    const id = idleLayer(t, this.seed, talk.amp);
    if (talk.amp > 0 && !this.hold[near]) {
      const arm = pose.arms[near], k = (1 - gestureArms[near]) * talk.amp;
      arm.flex += k * 0.25 + Math.sin(t * 7 + this.seed) * 0.06 * k;
      arm.bend += k * 0.35;
    }
    pose.lean += id.lean; pose.sway += id.sway; pose.headX += id.headX; pose.headZ += id.headZ;
    pose.arms[1].lift += id.lift; pose.arms[-1].lift += id.lift;

    // head follows gaze partially, eyes do the rest
    const headYaw = clamp(yaw * 0.55, -0.7, 0.7) + id.headY;
    pose.headY += headYaw;
    pose.headX += -clamp(pitch * 0.4, -0.3, 0.3);
    const eyeYaw = clamp(yaw - pose.headY - pose.twist, -0.5, 0.5);
    const eyePitch = clamp(pitch + pose.headX * 0.8, -0.35, 0.35);

    const blink = this.blinkAt(t);
    const faceOut = {
      ...face,
      lidUpper: Math.max(face.lidUpper, blink), lidLower: face.lidLower,
      eyeYaw, eyePitch,
      open: Math.max(talk.open, face.open || 0), width: talk.amp > 0 ? talk.width : 1,
      round: talk.amp > 0 ? Math.max(talk.round, face.round || 0) : face.round || 0,
      smile: lerp(face.smile, face.smile * 0.4, clamp(talk.amp * 1.5)),
    };
    return { pose, face: faceOut };
  }

  update(t) {
    const g = (this.track.glitch || []).find((e) => t >= e.t && t < e.t + e.freeze + e.glitch + e.settle);
    const s = g ? glitchState(this, g, t) : this.compute(t);
    this.char.apply(s.pose, s.face, t);
  }
}

// ---- deliberate "animation malfunction" -------------------------------------
// freeze: the whole character holds the exact state from the freeze moment (mouth stuck mid-word)
// glitch: frame-rate jitter on every limb, head snapped to one side, legs flung into the air
// settle: the jitter decays back into normal animation
function lerpDeep(a, b, w) {
  if (typeof a === "string" || typeof b === "string") return w < 0.5 ? a ?? b : b ?? a;
  if ((a == null || typeof a === "number") && (b == null || typeof b === "number")) return lerp(a ?? 0, b ?? 0, w);
  if (Array.isArray(a) || Array.isArray(b)) return [0, 1, 2].map((i) => lerp(a?.[i] ?? 0, b?.[i] ?? 0, w));
  const out = {};
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) out[k] = lerpDeep(a?.[k], b?.[k], w);
  return out;
}

function glitchState(perf, g, t) {
  const frozen = perf.compute(g.t);
  frozen.face.lidUpper = perf.faceAt(g.t).lidUpper; // never freeze mid-blink
  frozen.face.open = Math.max(frozen.face.open, 0.45); // stuck mid-word
  if (t < g.t + g.freeze) return frozen;

  const f = Math.floor(t * 30); // new random values every frame = vibration
  const r = (k, ff = f) => { const x = Math.sin((ff * 12.9898 + k * 78.233 + perf.seed) * 0.731) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const tilt = g.tilt ?? 0.75;
  const pose = {
    ...frozen.pose,
    headZ: tilt + r(1) * 0.12, headX: r(2) * 0.2, headY: frozen.pose.headY + r(3) * 0.25,
    lean: -0.45 + r(4) * 0.06, twist: r(5) * 0.18, sway: r(6) * 0.1,
    arms: Object.fromEntries([1, -1].map((s) => [s, { flex: 1.1 + r(10 + s) * 0.7, abd: 0.8 + r(20 + s) * 0.5, yaw: r(30 + s) * 0.5, bend: 0.5 + r(40 + s) * 0.7, lift: r(50 + s) * 0.03, reach: 1 }])),
    legLift: 1, thighJit: { 1: r(60) * 0.18, [-1]: r(61) * 0.18 }, kick: { 1: r(62) * 0.3, [-1]: r(63) * 0.3 },
    hipsOffset: [r(70) * 0.012, Math.abs(r(71)) * 0.015, r(72) * 0.012],
  };
  const f3 = Math.floor(f / 3); // eyes snap a little slower than the limbs
  const face = {
    ...frozen.face,
    eyeYaw: r(80, f3) * 0.5, eyePitch: r(89, f3) * 0.3, lidUpper: r(81) > 0.3 ? 0.7 : 0, lidLower: 0,
    open: Math.abs(r(82)) * 0.8, width: 1 + r(83) * 0.3, round: Math.abs(r(84)), smile: r(85),
    brow: r(86), browInner: r(87), pupil: 1 + r(88) * 0.4,
  };
  const glitched = { pose, face };
  const ts = t - (g.t + g.freeze + g.glitch);
  if (ts < 0) return glitched;
  return lerpDeep(glitched, perf.compute(t), smooth(ts / g.settle)); // settle back to normal
}
