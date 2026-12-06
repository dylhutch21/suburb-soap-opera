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
      const dir = this.facing[s.target].clone().multiplyScalar(1).add(toOther.multiplyScalar(cfg.side)).normalize();
      const dist = cfg.dist * (s.type === "zoom" ? 0.9 : lerp(1, 0.95, p)) * Math.max(0.8, this.scales[s.target] ?? 1); // slow 5% push-in through each close-up (fine now the framing varies between wides and close-ups)
      pos.copy(A).addScaledVector(dir, dist); pos.y = A.y + 0.04;
      fov = cfg.fov;
      const half = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist;
      look.copy(A).addScaledVector(UP, -cfg.frame * half); // head sits in the upper third, captions below
    }
    // gentle handheld drift
    const k = 0.012;
    pos.x += noise1(t * 0.6, 1) * k; pos.y += noise1(t * 0.5, 2) * k * 0.7;
    look.x += noise1(t * 0.4, 3) * k * 0.5;
    cam.fov = fov; cam.position.copy(pos); cam.lookAt(look); cam.updateProjectionMatrix();
  }
}
