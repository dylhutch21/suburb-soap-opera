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

  update(t) {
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
    const pose = { lean: face.lean || 0, twist: 0, sway: 0, headX: face.headX || 0, headY: 0, headZ: face.headZ || 0, arms: { 1: { ...REST_ARM }, [-1]: { ...REST_ARM } } };
    const ctx = { partnerAngle, near, far };
    let gestureArms = { 1: 0, [-1]: 0 };
    for (const g of this.track.gesture) {
      const u = t - g.t, end = g.hold + G_IN;
      if (u < 0 || u > end + G_OUT) continue;
      const w = smooth(u / G_IN) * (1 - smooth((u - end) / G_OUT));
      const fn = GESTURES[g.name] || GESTURES.none, gp = fn(u, ctx);
      for (const k of ["lean", "twist", "headX", "headY", "headZ"]) if (gp[k] != null) pose[k] += gp[k] * w;
      for (const s of [1, -1]) {
        const a = gp.arms?.[s]; if (!a) continue;
        const base = pose.arms[s];
        for (const key of Object.keys(REST_ARM)) base[key] = lerp(base[key], a[key] ?? REST_ARM[key], w);
        gestureArms[s] = Math.max(gestureArms[s], w);
      }
    }

    // talking beats: small hand + head motion following the voice
    const id = idleLayer(t, this.seed, talk.amp);
    if (talk.amp > 0) {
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
    this.char.apply(pose, faceOut);
  }
}
