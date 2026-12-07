// Interprets the shot list (from the pipeline) into camera placement each frame.
// Shot types: wide | two | mcu | cu | xcu | full | insert | zoom (reality-TV punch-in: mcu -> xcu in ~0.35s, then holds). Framing is computed from character
// rest head positions so it is stable and deterministic.
import * as THREE from "three";
import { smooth, lerp, noise1 } from "../util/math.js";

// dist chosen for a 9:16 frame: head ~ 45% (cu) / 30% (mcu) / 65% (xcu) of frame width
const SHOT = { mcu: { dist: 3.1, fov: 30, side: 0.5, frame: 0.42 }, cu: { dist: 2.25, fov: 30, side: 0.42, frame: 0.36 }, xcu: { dist: 1.5, fov: 30, side: 0.3, frame: 0.3 },
  full: { dist: 4.3, fov: 30, side: 0.12, frame: 0.32 } }; // whole body incl. legs
const UP = new THREE.Vector3(0, 1, 0);

export class Director {
  constructor(camera, shots, { heads, facing, hints, scales = {} }) {
    this.camera = camera; this.shots = shots; this.heads = heads; this.facing = facing; this.hints = hints; this.scales = scales;
    this.current = null;
  }
  // RULE (no clipping in close-ups): before a close-up is used, test the camera position against every other character's
  // head and chest (rest positions). Anyone nearer the camera than the target who would appear in frame, or anyone not well
  // behind the target who overlaps their head, is in the way (a neighbour level with them at the edge of frame is fine).
  // The swing towards the listener is reduced, then mirrored to the other side, until the shot is clear. Chosen once per
  // shot (stable, deterministic). If no angle is clear, the least-blocked one wins and a "camera: no clear …" warning is
  // printed in the render log: fix the staging (seat or cast nudge).
  #clearSide(s, cfg, A, toOther) {
    const key = `${s.start}|${s.target}|${s.type}`;
    if ((this.sideCache ||= {})[key] != null) return this.sideCache[key];
    const base = s.type === "zoom" ? SHOT.mcu : cfg, dist = base.dist * Math.max(0.8, this.scales[s.target] ?? 1);
    const halfW = Math.atan(Math.tan(THREE.MathUtils.degToRad(base.fov / 2)) * (9 / 16)); // 9:16 frame: half its width, as an angle
    const blockers = Object.entries(this.heads).filter(([id]) => id !== s.target)
      .flatMap(([id, h]) => { const sc = this.scales[id] ?? 1; return [{ p: h, r: 0.2 * sc }, { p: h.clone().addScaledVector(UP, -0.42 * sc), r: 0.24 * sc }]; });
    let best = 1, bestCost = Infinity;
    for (const k of [1, 0.5, 0, -0.5, -1]) {
      const dir = this.facing[s.target].clone().add(toOther.clone().multiplyScalar(base.side * k)).normalize();
      const cam = A.clone().addScaledVector(dir, dist), vT = A.clone().sub(cam), dT = vT.length(), rT = Math.atan(0.2 * (this.scales[s.target] ?? 1) / dT);
      let cost = 0;
      for (const b of blockers) {
        const vB = b.p.clone().sub(cam), dB = vB.length(), ang = vB.angleTo(vT), rB = Math.atan(b.r / dB);
        const inFront = dB < dT - 0.05 && ang < halfW + rB;            // nearer the camera than the target, and in shot
        const overlaps = dB < dT + 0.3 && ang < rT + rB;               // not well behind, and covering the target's head
        if (inFront || overlaps) cost += Math.max(inFront ? halfW + rB - ang : 0, overlaps ? rT + rB - ang : 0);
      }
      if (cost === 0) { best = k; bestCost = 0; break; }
      if (cost < bestCost) { best = k; bestCost = cost; }
    }
    if (bestCost > 0) console.warn(`camera: no clear ${s.type} of ${s.target} at ${s.start.toFixed(2)}s; someone is in front (fix the staging: seat or nudge)`);
    return (this.sideCache[key] = best);
  }
  shotAt(t) { return this.shots.find((s) => t >= s.start && t < s.end) || this.shots.at(-1); }

  update(t) {
    const s = this.shotAt(t); this.current = s;
    const p = smooth((t - s.start) / Math.max(0.5, s.end - s.start));
    const cam = this.camera, pos = new THREE.Vector3(), look = new THREE.Vector3();
    let fov;
    const ins = s.type === "insert" && this.hints.inserts?.[s.target];
    if (ins) { // cutaway to a prop (e.g. what Brian left on the bed), slow push-in
      look.fromArray(ins.look); pos.fromArray(ins.position).lerp(look, lerp(0, 0.15, p)); fov = ins.fov || 32;
    } else if (s.type === "wide" || s.type === "two" || !this.heads[s.target]) {
      const h = this.hints.wide;
      look.fromArray(h.look); pos.fromArray(h.position);
      if (s.type === "two") { // the varied wide: the same set swung ~13° round to one side (s.orbit = ±1), a touch further back so nobody is cropped
        const off = pos.clone().sub(look).applyAxisAngle(UP, 0.23 * (s.orbit || 1)).multiplyScalar(1.03); pos.copy(look).add(off);
      }
      pos.lerp(look, lerp(0, 0.04, p)); // barely-there drift: no visible push, no jump at the next cut
      fov = h.fov;
    } else {
      let cfg = SHOT[s.type] || SHOT.cu;
      if (s.type === "zoom") { // fast snap-zoom from mcu to xcu, then hold: the "did she just say that" push
        const z = smooth(Math.min(1, (t - s.start) / (s.zoomTime ?? 0.35)));
        const a = SHOT.mcu, b = SHOT.xcu;
        cfg = { dist: lerp(a.dist, b.dist, z) / 0.9, fov: lerp(a.fov, b.fov, z), side: lerp(a.side, b.side, z), frame: lerp(a.frame, b.frame, z) };
      }
      if (this.hints.closeSide != null) cfg = { ...cfg, side: Math.min(cfg.side, this.hints.closeSide) }; // tight sets (a car): close-ups swing less, so the camera stays in front of the glass
      const A = this.heads[s.target].clone(), B = this.heads[s.other] ? this.heads[s.other].clone() : A.clone().add(new THREE.Vector3(1, 0, 0));
      const toOther = B.clone().sub(A).setY(0).normalize();
      const k = this.#clearSide(s, cfg, A, toOther); // never shoot through someone: swing less, or round the other side
      const dir = this.facing[s.target].clone().multiplyScalar(1).add(toOther.multiplyScalar(cfg.side * k)).normalize();
      const dist = cfg.dist * (s.type === "zoom" ? 0.9 : lerp(1, 0.95, p)) * Math.max(0.8, this.scales[s.target] ?? 1); // slow 5% push-in through each close-up (fine now the framing varies between wides and close-ups)
      pos.copy(A).addScaledVector(dir, dist); pos.y = A.y + 0.04;
      fov = cfg.fov;
      const half = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist;
      look.copy(A).addScaledVector(UP, -(s.frame ?? cfg.frame) * half); // head sits in the upper third, captions below (s.frame lowers it, e.g. under a meme overlay)
    }
    // gentle handheld drift
    const k = 0.012;
    pos.x += noise1(t * 0.6, 1) * k; pos.y += noise1(t * 0.5, 2) * k * 0.7;
    look.x += noise1(t * 0.4, 3) * k * 0.5;
    cam.fov = fov; cam.position.copy(pos); cam.lookAt(look); cam.updateProjectionMatrix();
  }
}
