// Procedural low-poly character: rig, faceted body, expressive face.
// Everything is built from primitives so any spec (or just a seed) yields a character.
import * as THREE from "three";
import { rng, pick, lerp, clamp } from "../util/math.js";
import { SKIN, HAIR, CLOTH, TROUSERS, HAIR_STYLES } from "./palettes.js";
// hair styles that only exist in the sculpted builder: these switch it on by themselves
const SCULPTED_ONLY = ["long", "pixie", "bangs", "wavy", "curly", "ponytail", "pigtails", "topknot", "shag", "waves", "crew", "crop"];

const mats = new Map();
export function flat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, flatShading: opts.smooth ? false : true, ...opts, smooth: undefined }));
  return mats.get(key);
}
function mesh(geo, mat, { shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}
// Eyelids are hemisphere caps rotated over the eye. Shrink the glint as a lid's edge passes over it, so it
// never shows on top of a closed or half-closed lid from any camera angle.
const _p = new THREE.Vector3(), _q = new THREE.Quaternion();
export function hideUnderLids(e) {
  if (!e.glint) return;
  e.glint.updateMatrix(); e.ball.updateMatrix();
  _p.setFromMatrixPosition(e.glint.matrix).applyMatrix4(e.ball.matrix); // glint centre in socket space
  const up = _p.clone().applyQuaternion(_q.copy(e.upper.quaternion).invert()).y;   // > 0: under the upper lid
  const lo = -_p.clone().applyQuaternion(_q.copy(e.lower.quaternion).invert()).y;  // > 0: under the lower lid
  const k = clamp((-Math.max(up, lo)) / e.glintR);                                  // 1 = clear, 0 = covered
  e.glint.visible = k > 0.04;
  e.glint.scale.set(k, k, (e.glint.userData.zs ??= e.glint.scale.z) * k);
}
const shade = (hex, k) => "#" + new THREE.Color(hex).multiplyScalar(k).getHexString();

/** Fill any missing fields of a spec deterministically from its seed. */
export function resolveSpec(spec = {}) {
  const r = rng(spec.seed ?? spec.name ?? "anon");
  const d = {
    name: "Anon",
    skin: pick(r, SKIN),
    hair: { style: pick(r, HAIR_STYLES), color: pick(r, HAIR) },
    shirt: pick(r, CLOTH), trousers: pick(r, TROUSERS), shoes: "#2a2626",
    sleeves: r() > 0.3 ? "long" : "short",
    build: { head: lerp(0.95, 1.08, r()), girth: lerp(0.9, 1.15, r()), height: lerp(0.95, 1.05, r()) },
    nose: pick(r, ["button", "long", "wide"]),
    eyes: { size: lerp(0.95, 1.1, r()), spacing: lerp(0.95, 1.08, r()) },
    brows: { thickness: lerp(0.8, 1.3, r()) },
    extras: [],
    blush: r() > 0.5,
  };
  return {
    ...d, ...spec,
    hair: { ...d.hair, ...(spec.hair || {}) }, build: { ...d.build, ...(spec.build || {}) },
    eyes: { ...d.eyes, ...(spec.eyes || {}) }, brows: { ...d.brows, ...(spec.brows || {}) },
  };
}

export class Character {
  constructor(specIn) {
    const spec = (this.spec = resolveSpec(specIn));
    const B = spec.build, R = (this.headR = 0.2 * B.head), g = B.girth, hgt = B.height;
    // swim: "trunks" (topless) or "bikini" (topless body + bikini top); clothes below the waist are unchanged (they're underwater)
    const skin = flat(spec.skin), shirt = spec.swim ? skin : flat(spec.shirt), trousers = flat(spec.trousers);
    this.root = new THREE.Group(); this.root.name = `char:${spec.name}`;
    // scale: shrinks the whole figure (children). headR is the on-screen head size, so the camera frames them right
    if (spec.scale) { this.root.scale.setScalar(spec.scale); this.headR = R * spec.scale; }
    if (spec.legs) this.legMode = spec.legs; // e.g. "out" for a kid; a seat's own legs (bed) still wins

    // --- hips / legs
    this.hips = new THREE.Group(); this.hips.position.y = 0.07; this.root.add(this.hips);
    const pelvis = mesh(new THREE.CylinderGeometry(0.15 * g, 0.16 * g, 0.13, 8), trousers);
    pelvis.position.y = 0.02; this.hips.add(pelvis);
    this.legs = {};
    for (const side of [1, -1]) {
      const thigh = new THREE.Group(); thigh.position.set(side * 0.085 * g, 0, 0); this.hips.add(thigh);
      const tm = mesh(new THREE.CylinderGeometry(0.072 * g, 0.064 * g, 0.27 * hgt, 7), trousers); tm.position.y = -0.135 * hgt; thigh.add(tm);
      const knee = new THREE.Group(); knee.position.y = -0.27 * hgt; thigh.add(knee);
      const km = mesh(new THREE.DodecahedronGeometry(0.066 * g, 0), trousers); knee.add(km);
      const sm = mesh(new THREE.CylinderGeometry(0.062 * g, 0.056, 0.24 * hgt, 7), trousers); sm.position.y = -0.12 * hgt; knee.add(sm);
      const shoe = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.17), flat(spec.shoes)); shoe.position.set(0, -0.255 * hgt, 0.035); knee.add(shoe);
      this.legs[side] = { thigh, knee, shoe };
    }

    // --- spine / torso
    this.spine = new THREE.Group(); this.spine.position.y = 0.05; this.hips.add(this.spine);
    const torsoH = 0.4 * hgt;
    const torso = mesh(new THREE.CylinderGeometry(0.175 * g, 0.155 * g, torsoH, 8), shirt); torso.position.y = torsoH / 2; this.spine.add(torso);
    const collar = mesh(new THREE.CylinderGeometry(0.12 * g, 0.175 * g, 0.06, 8), shirt); collar.position.y = torsoH + 0.03; this.spine.add(collar);
    if (spec.swim === "bikini") { // halter straps from the neck to a top with two cups
      const bik = flat(spec.bikini || "#e8457a"), ty = torsoH - 0.095;
      const band = mesh(new THREE.CylinderGeometry(0.168 * g, 0.165 * g, 0.03, 8), bik); band.position.y = ty - 0.045; this.spine.add(band);
      for (const sx of [1, -1]) {
        const cup = mesh(new THREE.DodecahedronGeometry(0.058 * g, 0), bik); cup.scale.set(1, 0.85, 0.5); cup.position.set(sx * 0.068 * g, ty, 0.15 * g); this.spine.add(cup);
        const strap = mesh(new THREE.BoxGeometry(0.028, 0.15, 0.02), bik);
        strap.position.set(sx * 0.05 * g, ty + 0.085, 0.14 * g); strap.rotation.set(-0.4, 0, sx * 0.38); this.spine.add(strap);
      }
    }
    if (spec.extras.includes("suit") && !spec.swim) { // jacket (the shirt colour) open over a white shirt front: a tapering V down the chest
      const front = mesh(new THREE.CylinderGeometry(0.06 * g, 0.004, 0.25, 3), flat(spec.shirtFront || "#f2f2ee"), { shadow: false });
      front.rotation.set(-0.08, Math.PI, 0); front.scale.z = 0.25; front.position.set(0, torsoH - 0.115, 0.158 * g); this.spine.add(front);
    }
    if (spec.extras.includes("openShirt") && !spec.swim) { // collared shirt, top two buttons open: a V of skin, collar points, a couple of buttons
      const v = mesh(new THREE.CylinderGeometry(0.05 * g, 0.004, 0.13, 3), flat(spec.skin), { shadow: false });
      v.rotation.set(-0.08, Math.PI, 0); v.scale.z = 0.25; v.position.set(0, torsoH - 0.055, 0.162 * g); this.spine.add(v);
      for (const s of [1, -1]) {
        const pt = mesh(new THREE.BoxGeometry(0.075, 0.05, 0.012), flat(shade(spec.shirt, 1.12)), { shadow: false });
        pt.position.set(s * 0.06 * g, torsoH - 0.005, 0.15 * g); pt.rotation.set(-0.5, 0, s * 0.6); this.spine.add(pt);
      }
      for (const y of [0.14, 0.2, 0.26]) { const b = mesh(new THREE.SphereGeometry(0.009, 6, 4), flat("#f2efe6"), { shadow: false }); b.position.set(0, torsoH - y, 0.168 * g); this.spine.add(b); }
    }
    if (spec.extras.includes("tie") && !spec.swim) {
      const tie = mesh(new THREE.BoxGeometry(0.05, 0.22, 0.02), flat(spec.tieColor || "#b83a3a"));
      tie.position.set(0, torsoH - 0.12, (spec.extras.includes("suit") ? 0.172 : 0.165) * g); tie.rotation.x = -0.08; this.spine.add(tie);
    }
    this.chest = new THREE.Group(); this.chest.position.y = torsoH - 0.02; this.spine.add(this.chest);

    // --- arms
    this.arms = {};
    for (const side of [1, -1]) {
      const shoulder = new THREE.Group(); shoulder.position.set(side * 0.2 * g, 0, 0); this.chest.add(shoulder);
      const sb = mesh(new THREE.DodecahedronGeometry(0.068 * g, 0), shirt); shoulder.add(sb);
      const upper = new THREE.Group(); upper.rotation.order = "YZX"; shoulder.add(upper);
      const um = mesh(new THREE.CylinderGeometry(0.058 * g, 0.052 * g, 0.2, 7), shirt); um.position.y = -0.1; upper.add(um);
      const elbow = new THREE.Group(); elbow.position.y = -0.2; upper.add(elbow);
      const fm = mesh(new THREE.CylinderGeometry(0.05 * g, 0.045, 0.18, 7), spec.sleeves === "long" ? shirt : skin); fm.position.y = -0.09; elbow.add(fm);
      const em = mesh(new THREE.DodecahedronGeometry(0.052 * g, 0), spec.sleeves === "long" ? shirt : skin); elbow.add(em);
      const hand = mesh(new THREE.DodecahedronGeometry(0.058, 0), skin); hand.scale.set(0.9, 1.1, 0.8); hand.position.y = -0.21; elbow.add(hand);
      this.arms[side] = { shoulder, upper, elbow, hand, um, fm };
    }

    // --- neck / head
    this.neck = new THREE.Group(); this.neck.position.y = 0.06; this.chest.add(this.neck);
    const nm = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 6), skin); nm.position.y = 0.02; this.neck.add(nm);
    this.head = new THREE.Group(); this.head.position.y = 0.07; this.neck.add(this.head);
    this.face = new THREE.Group(); this.face.position.y = R * 0.92; this.head.add(this.face); // head centre
    const skull = mesh(new THREE.SphereGeometry(R, 14, 11), skin); skull.receiveShadow = false; this.face.add(skull);
    for (const side of [1, -1]) {
      const ear = mesh(new THREE.DodecahedronGeometry(R * 0.2, 0), flat(shade(spec.skin, 0.95)));
      ear.scale.set(0.5, 1, 0.8); ear.position.set(side * R * 0.98, -R * 0.05, -R * 0.05); this.face.add(ear);
    }
    this.#buildEyes(spec, R);
    this.#buildBrows(spec, R);
    this.#buildNose(spec, R);
    this.#buildMouth(spec, R);
    this.#buildHair(spec, R);
    this.#buildExtras(spec, R);

    this.root.traverse((o) => { if (o.isMesh) o.userData.character = spec.name; });
  }

  #buildEyes(spec, R) {
    const er = (this.eyeR = 0.058 * spec.eyes.size), sx = 0.078 * spec.eyes.spacing;
    const white = flat("#ffffff", { smooth: true, emissive: "#3a3a3a" });
    const black = flat("#121212", { smooth: true });
    const lidMat = flat(spec.skin, { smooth: true, side: THREE.DoubleSide });
    this.eyes = {};
    for (const side of [1, -1]) {
      const socket = new THREE.Group();
      const y = R * 0.12, x = side * sx;
      socket.position.set(x, y, Math.sqrt(R * R - x * x - y * y) - er * 0.45);
      this.face.add(socket);
      const ball = new THREE.Group(); socket.add(ball);
      ball.add(mesh(new THREE.SphereGeometry(er, 16, 12), white, { shadow: false }));
      const pupil = mesh(new THREE.SphereGeometry(er * 0.48, 12, 10), black, { shadow: false });
      pupil.scale.z = 0.45; pupil.position.z = er * 0.82; ball.add(pupil);
      const glint = mesh(new THREE.SphereGeometry(er * 0.13, 6, 4), flat("#ffffff", { smooth: true, emissive: "#ffffff" }), { shadow: false });
      // flattened disc on the pupil's surface, kept inside the lid shell (1.1 er) so closing lids cover it (lids need enough segments: flat facets sit inside their radius)
      glint.scale.z = 0.25; glint.position.set(er * 0.16, er * 0.2, er * 1.03); ball.add(glint);
      const upper = mesh(new THREE.SphereGeometry(er * 1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, { shadow: false });
      const lower = mesh(new THREE.SphereGeometry(er * 1.09, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat, { shadow: false });
      socket.add(upper, lower);
      this.eyes[side] = { socket, ball, pupil, upper, lower, glint, glintR: er * 0.13 };
    }
  }

  #buildBrows(spec, R) {
    const m = flat(shade(spec.hair.style === "bald" ? spec.skin : spec.hair.color, spec.hair.style === "bald" ? 0.7 : 0.85));
    this.brows = {};
    for (const side of [1, -1]) {
      const b = mesh(new THREE.BoxGeometry(0.085, 0.02 * spec.brows.thickness, 0.025), m, { shadow: false });
      const x = side * 0.08 * spec.eyes.spacing, y = R * 0.12 + this.eyeR + 0.035;
      b.position.set(x, y, Math.sqrt(Math.max(0, R * R - x * x - y * y)) + 0.006);
      b.userData.base = b.position.clone();
      b.rotation.y = side * 0.25;
      this.face.add(b); this.brows[side] = b;
    }
  }

  #buildNose(spec, R) {
    const m = flat(shade(spec.skin, 0.97));
    let n;
    if (spec.nose === "long") { n = mesh(new THREE.ConeGeometry(0.026, 0.075, 5), m); n.rotation.x = Math.PI / 2 - 0.3; }
    else if (spec.nose === "wide") { n = mesh(new THREE.DodecahedronGeometry(0.03, 0), m); n.scale.set(1.35, 0.85, 0.8); }
    else { n = mesh(new THREE.DodecahedronGeometry(0.024, 0), m); n.scale.z = 0.85; }
    n.position.set(0, -R * 0.14, R * 0.97); this.face.add(n);
  }

  #buildMouth(spec, R) {
    this.mouthN = 14;
    const n = this.mouthN;
    const mk = (color) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
      const idx = [];
      for (let i = 0; i < n - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.frustumCulled = false; this.face.add(m); return m;
    };
    this.mouth = { fill: mk("#3b1518"), tongue: mk("#c9575f"), teeth: mk("#fbf7ee"), y: -R * 0.42, R: R + 0.006 };
    this.setMouth({ open: 0, width: 1, round: 0, smile: 0.2 });
  }

  /** Rebuild mouth strips. open 0..1, width ~1, round 0..1, smile -1..1 */
  setMouth({ open = 0, width = 1, round = 0, smile = 0, skew = 0 }) {
    const { fill, tongue, teeth, y: my, R } = this.mouth, n = this.mouthN;
    const w = 0.13 * width * lerp(1, 0.62, round) * lerp(1, 0.92, open);
    const hU = 0.022 * open * lerp(1, 1.3, round), hL = 0.075 * open * lerp(1, 0.85, round);
    const p = lerp(0.75, 0.45, round), t0 = 0.0065;
    const put = (m, fnTop, fnBot, dz) => {
      const pos = m.geometry.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * 2 - 1, x = u * w / 2;
        for (const [k, yy] of [[0, fnTop(u)], [1, fnBot(u)]]) {
          const Y = my + yy + skew * u * 0.012;
          const z = Math.sqrt(Math.max(1e-6, R * R - x * x - Y * Y)) + dz;
          pos.set([x, Y, z], (i * 2 + k) * 3);
        }
      }
      m.geometry.attributes.position.needsUpdate = true;
      m.geometry.computeBoundingSphere();
    };
    const base = (u) => smile * 0.028 * (u * u) - smile * 0.008;
    const env = (u) => Math.pow(Math.max(0, 1 - u * u), p);
    const top = (u) => base(u) + (hU + t0) * env(u);
    const bot = (u) => base(u) - (hL + t0) * env(u);
    put(fill, top, bot, 0);
    const teethH = clamp(open * 3) * 0.018;
    put(teeth, (u) => top(u) - 0.002 * env(u), (u) => Math.max(bot(u) + 0.003, top(u) - teethH * env(u) - 0.001), 0.0015);
    const tongueH = clamp(open * 2 - 0.3) * 0.02;
    put(tongue, (u) => Math.min(top(u) - 0.004, bot(u) + tongueH * env(u) * 1.2), (u) => bot(u) + 0.002 * env(u), 0.001);
    teeth.visible = open > 0.08; tongue.visible = open > 0.25;
  }

  #buildHair(spec, R) {
    const style = spec.hair.style, m = flat(spec.hair.color), m2 = flat(shade(spec.hair.color, 0.88));
    const add = (geo, mat, pos, rot = [0, 0, 0], scl = [1, 1, 1]) => {
      const h = mesh(geo, mat); h.position.set(...pos); h.rotation.set(...rot); h.scale.set(...scl); this.face.add(h); return h;
    };
    if (style === "bald") return;
    // Two hair builders (see SCULPTED_ONLY at the top for the styles only the sculpted one has). Classic (default): stacked caps and boxes, as every existing episode was rendered.
    // Sculpted (hair.sculpted: true, or style "long"): one Mii-style shell that hugs the skull, cuts into points
    // across the forehead and, for longer styles, hangs and flares. Ported from the Thats-Interesting engine.
    if (style === "horseshoe") { // balding: bald on top, a band of hair round the back and sides
      add(new THREE.SphereGeometry(R * 1.05, 14, 7, Math.PI * 0.82, Math.PI * 1.36, Math.PI * 0.3, Math.PI * 0.32), m2, [0, -R * 0.02, -R * 0.02]); // band round the back, ear to ear
      for (const s of [1, -1]) add(new THREE.BoxGeometry(R * 0.2, R * 0.46, R * 0.62), m, [s * R * 0.95, R * 0.12, -R * 0.08], [0, 0, s * 0.14]); // thick tufts over the ears, visible from the front
      return;
    }
    if (spec.hair.sculpted || SCULPTED_ONLY.includes(style)) this.#sculptedHair(spec, R, style, m, m2);
    else {
      const cap = (k, tilt, len = 0.42) => add(new THREE.SphereGeometry(R * k, 11, 6, 0, Math.PI * 2, 0, Math.PI * len), m, [0, R * 0.02, -R * 0.02], [tilt, 0, 0]);
      cap(1.07, -0.32);
      // back of head: phi in (pi, 2pi) is the z<0 half in three's sphere parameterisation
      add(new THREE.SphereGeometry(R * 1.06, 10, 6, Math.PI * 0.92, Math.PI * 1.16, Math.PI * 0.12, Math.PI * 0.55), m2, [0, 0, -R * 0.02]);
      if (style === "buzz") return;
      if (style === "short" || style === "quiff") {
        add(new THREE.BoxGeometry(R * 1.3, R * 0.28, R * 0.45), m, [0, R * 0.78, R * 0.5], [0.55, 0, 0.06]);
        if (style === "quiff") add(new THREE.DodecahedronGeometry(R * 0.45, 0), m, [0, R * 1.02, R * 0.35], [0.3, 0, 0], [1.4, 0.8, 1]);
        for (const s of [1, -1]) add(new THREE.BoxGeometry(R * 0.2, R * 0.5, R * 0.5), m2, [s * R * 0.92, R * 0.28, -R * 0.1], [0, 0, s * 0.1]);
      }
      if (style === "bob" || style === "bun") {
        add(new THREE.BoxGeometry(R * 1.55, R * 0.32, R * 0.5), m, [0, R * 0.74, R * 0.56], [0.62, 0, -0.08]); // fringe
        for (const s of [1, -1]) {
          add(new THREE.BoxGeometry(R * 0.36, R * (style === "bob" ? 1.45 : 0.8), R * 1.15), m, [s * R * 0.94, style === "bob" ? -R * 0.12 : R * 0.25, -R * 0.12], [0, 0, s * 0.08]);
        }
        if (style === "bob") add(new THREE.BoxGeometry(R * 1.75, R * 1.0, R * 0.5), m2, [0, -R * 0.08, -R * 0.82]);
        else add(new THREE.DodecahedronGeometry(R * 0.42, 0), m, [0, R * 1.05, -R * 0.45]);
      }
    }
    this._spikeBudget = spec.hair.spikes || 0;
    // with a sculpted shell, spikes only grow out of hair: never from skin (temples, sideburn gaps, nape)
    const onHair = (d) => !this._hairline || Math.acos(clamp(d.y, -1, 1)) < this._hairline(Math.atan2(d.x, d.z)) - 0.2;
    if (style === "spiky" && spec.hair.spikes) {
      // dense spikes over the whole scalp (fibonacci spiral), each pointing straight out from the head
      const SL = spec.hair.spikeLength ?? 1, n = spec.hair.spikes, r = rng(`${spec.seed ?? spec.name}-hair`), up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < n * 3; i++) {
        const y = 1 - (i / (n * 3 - 1)) * 1.4, rad = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.39996;
        const dir = new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad);
        if (dir.y < -0.35 || (dir.z > 0.35 && dir.y < 0.62)) continue; // down the back and sides, clear of the face
        if (Math.abs(dir.x) > 0.75 && dir.y < 0.3 && dir.z > -0.45) continue; // and clear of the ears
        if (!onHair(dir)) continue;
        if (--this._spikeBudget < 0) break;
        const len = R * (0.42 + r() * 0.3) * SL, sp = mesh(new THREE.ConeGeometry(R * (0.15 + r() * 0.05), len, 4), r() > 0.3 ? m : m2);
        const tilt = dir.clone().add(new THREE.Vector3((r() - 0.5) * 0.3, 0.15, (r() - 0.5) * 0.3)).normalize();
        sp.quaternion.setFromUnitVectors(up, tilt);
        sp.position.copy(dir.multiplyScalar(R * 1.0)).add(tilt.clone().multiplyScalar(len * 0.32)).add(new THREE.Vector3(0, R * 0.02, -R * 0.02));
        this.face.add(sp);
      }
      // an arc of tufts around each ear, temple to the back, so the sides bristle too
      for (const side of [1, -1]) for (const deg of [55, 80, 105, 130, 155, 180, 205, 228]) {
        const a = (deg * Math.PI) / 180, dir = new THREE.Vector3(side * 0.8, 0.6 * Math.sin(a), 0.6 * Math.cos(a) - 0.08).normalize();
        if (!onHair(dir)) continue;
        const len = R * (0.4 + r() * 0.22) * SL, sp = mesh(new THREE.ConeGeometry(R * (0.14 + r() * 0.04), len, 4), r() > 0.4 ? m : m2);
        const tilt = dir.clone().add(new THREE.Vector3(0, 0.12, 0)).normalize();
        sp.quaternion.setFromUnitVectors(up, tilt);
        sp.position.copy(dir.multiplyScalar(R * 0.98)).add(tilt.clone().multiplyScalar(len * 0.3));
        this.face.add(sp);
      }
      // sideSpikes: extra tufts per side filling the patch between the crown and the ears (its own random
      // stream, so the spikes above don't move)
      const ns = spec.hair.sideSpikes || 0, r2 = rng(`${spec.seed ?? spec.name}-hair-sides`);
      for (const side of [1, -1]) for (let i = 0; i < ns; i++) {
        const u = (i + 0.5) / ns, a = lerp(-0.55, 0.5, u) + (r2() - 0.5) * 0.12; // back to front
        const dir = new THREE.Vector3(side * 0.85, 0.36 + (i % 2) * 0.26 + r2() * 0.1, a).normalize(); // two staggered rows
        if (!onHair(dir)) continue;
        const len = R * (0.42 + r2() * 0.22) * SL, sp = mesh(new THREE.ConeGeometry(R * (0.15 + r2() * 0.04), len, 4), r2() > 0.4 ? m : m2);
        const tilt = dir.clone().add(new THREE.Vector3(0, 0.25, 0)).normalize();
        sp.quaternion.setFromUnitVectors(up, tilt);
        sp.position.copy(dir.multiplyScalar(R * 0.99)).add(tilt.clone().multiplyScalar(len * 0.3));
        this.face.add(sp);
      }
    } else if (style === "spiky") {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        add(new THREE.ConeGeometry(R * 0.22, R * 0.55, 4), m, [Math.cos(a) * R * 0.5, R * 1.0, Math.sin(a) * R * 0.5 - R * 0.05], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]);
      }
    }
  }

  #sculptedHair(spec, R, style, m, m2) {
    const H = spec.hair; // part: -1..1 sweeps the fringe to one side
    const STYLES = { // F/S/B: hairline polar angle at front/side/back; zig, n: fringe points; thick: crown height; vol: side puff
      buzz:   { F: 0.62, S: 1.4,  B: 2.25, fz: 0.9,  zig: 0,    n: 0, thick: 0.05, vol: 0.03, flare: 0 },
      short:  { F: 0.62, S: 1.45, B: 2.35, fz: 0.95, zig: 0.3,  n: 3, thick: 0.17, vol: 0.1,  flare: 0 },
      quiff:  { F: 0.42, S: 1.45, B: 2.35, fz: 0.9,  zig: 0.08, n: 2, thick: 0.13, vol: 0.09, flare: 0, lift: 0.5 },
      spiky:  { F: 0.6,  S: 1.42, B: 1.95, fz: 0.62, zig: 0.2,  n: 3, thick: 0.08, vol: 0.06, flare: 0 },
      bob:    { F: 0.68, S: 2.5,  B: 2.45, fz: 0.85, zig: 0.26, n: 4, thick: 0.16, vol: 0.13, flare: 0.08 },
      bun:    { F: 0.66, S: 1.55, B: 2.3,  fz: 0.85, zig: 0.22, n: 4, thick: 0.1,  vol: 0.07, flare: 0 },
      long:   { F: 0.7,  S: 3.2,  B: 3.35, fz: 0.85, zig: 0.26, n: 4, thick: 0.16, vol: 0.14, flare: 0.07, wave: 0.1 },
      // more longer / feminine looks (tails, buns and curls are added after the shell, below)
      pixie:    { F: 0.56, S: 1.4,  B: 2.2,  fz: 0.9,  zig: 0.16, n: 3, thick: 0.12, vol: 0.07, flare: 0, sweep: 0.9 },
      bangs:    { F: 0.98, S: 3.2,  B: 3.35, fz: 0.8,  zig: 0,    n: 0, thick: 0.16, vol: 0.13, flare: 0.05 },
      wavy:     { F: 0.68, S: 3.1,  B: 3.3,  fz: 0.85, zig: 0.18, n: 3, thick: 0.18, vol: 0.18, flare: 0.16, wave: 0.22, sweep: 0.6 },
      curly:    { F: 0.62, S: 2.6,  B: 2.75, fz: 0.85, zig: 0.12, n: 5, thick: 0.3,  vol: 0.32, flare: 0.3 },
      ponytail: { F: 0.6,  S: 1.5,  B: 2.2,  fz: 0.85, zig: 0.1,  n: 3, thick: 0.08, vol: 0.05, flare: 0, sweep: 0.5 },
      pigtails: { F: 0.66, S: 1.52, B: 2.25, fz: 0.85, zig: 0.22, n: 4, thick: 0.08, vol: 0.05, flare: 0 },
      topknot:  { F: 0.58, S: 1.48, B: 2.2,  fz: 0.85, zig: 0.06, n: 2, thick: 0.07, vol: 0.05, flare: 0 },
      // peak (via hair.shape): a centre-parted point of hair down the forehead (pw = its half-width); jag/jf: zigzag layers
      // down the sides (jtri: pointed, else smooth waves); tuft/tf: blade-like tufts stepping down from the crown
      shag:     { F: 0.76, S: 2.75, B: 2.85, fz: 0.85, zig: 0,    n: 0, thick: 0.14, vol: 0.2,  flare: 0.04, jag: 0.07, jf: 2.2, jtri: 1, ns: 12 },
      waves:    { F: 0.76, S: 3.2,  B: 3.35, fz: 0.85, zig: 0,    n: 0, thick: 0.15, vol: 0.17, flare: 0.03, jag: 0.09, jf: 1.07, ns: 14 },
      crew:     { F: 0.8,  S: 1.62, B: 2.3,  fz: 0.95, zig: 0,    n: 0, thick: 0.12, vol: 0.12, flare: 0, tuft: 0.15, tf: 2.6, ns: 12 },
      crop:     { F: 0.72, S: 1.5,  B: 2.3,  fz: 0.95, zig: 0.1,  n: 5, thick: 0.12, vol: 0.08, flare: 0, tuft: 0.09, tf: 3, ns: 14 },
    };
    const P = { ...(STYLES[style] || STYLES.short), ...(H.shape || {}) };
    const sweep = H.part ?? P.sweep ?? 0;
    const PH = 1.42; // polar angle where long hair stops following the skull and starts to hang
    const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
    // hairline: polar angle (0 = crown) where the hair ends, as a function of azimuth (0 = front)
    const hairline = (az) => {
      let a = Math.atan2(Math.sin(az), Math.cos(az)); // -pi..pi
      const A = Math.abs(a);
      let phi;
      const side = P.S + (P.B - P.S) * ss(Math.PI * 0.55, Math.PI * 0.85, A); // down to the nape at the back
      if (A <= P.fz) {
        let f = P.F;
        if (P.n) { const u = ((a + P.fz) / (2 * P.fz)) * P.n, fr = u - Math.floor(u); f += P.zig * (1 - Math.abs(2 * fr - 1)); } // pointed fringe
        if (P.peak) f += P.peak * Math.max(0, 1 - Math.abs(a) / P.pw) ** 1.3; // centre parting
        phi = f + sweep * 0.22 * (a / P.fz + 1) * 0.5;
      } else phi = P.F;
      phi = phi + (side - phi) * ss(P.fz - 0.05, P.fz + 0.55, A);
      if (P.wave && phi > PH + 0.3) phi += Math.sin(az * 7) * P.wave;
      return phi;
    };
    // surface point at azimuth az, polar angle phi, radial offset k (outer shell k = 1, inner k = 0)
    // outer-surface relief that varies down the head, so it shows in the silhouette: layers and tufts
    const relief = (phi, az) => {
      const ph = !P.smooth ? phi : phi + 0.12 * Math.sin(az * 3) + 0.06 * Math.sin(az * 7 + 1); // wobble the layers so they aren't neat rings (fine mesh only: in the blocky build the rows are the waves)
      let f = 0;
      if (P.jag) { const x = ph * P.jf, fr = x - Math.floor(x); f += P.jag * (P.jtri ? 1 - Math.abs(2 * fr - 1) : 0.5 - 0.5 * Math.cos(fr * Math.PI * 2)) * ss(0.75, 1.25, phi); }
      if (P.tuft) { const x = ph * P.tf; f += P.tuft * (1 - (x - Math.floor(x))) ** 1.4 * ss(0.05, 0.25, phi) * (1 - ss(1.05, 1.4, phi)); }
      return f;
    };
    const point = (az, phi, k) => {
      const top = Math.cos(Math.min(phi, PH)), Rs = R * (1 + (0.05 + P.thick * Math.max(0, top) ** 1.5 + P.vol * Math.sin(Math.min(phi, PH)) ** 2 + relief(phi, az)) * k - 0.02 * (1 - k));
      const lift = (P.lift || 0) * Math.max(0, Math.cos(az)) ** 2 * Math.sin(Math.PI * clamp(phi / 0.9)) * k; // quiff: a swell over the forehead
      const sx = Math.sin(az), cz = Math.cos(az);
      if (phi <= PH) {
        const r = Math.sin(phi) * Rs + lift * R * 0.25 * Math.max(0, Math.cos(az)), y = Math.cos(phi) * Rs + lift * R * 0.35;
        return [sx * r, y, cz * r];
      }
      const d = phi - PH, r = Math.sin(PH) * Rs * (1 + P.flare * d * d), y = Math.cos(PH) * Rs - d * R * 0.95;
      const inset = (1 - k) * P.thick * R; // inner face of hanging hair sits just inside the outer one
      return [sx * (r - inset), y, cz * (r - inset)];
    };
    // Blocky build: big flat panels, like the low-poly heads. Columns sit exactly on the fringe's points and
    // notches (so they stay crisp), with wide columns round the rest of the head; each row is one step of any
    // wave or tuft. shape.smooth: true gives the old fine mesh.
    const azs = [];
    if (P.smooth) for (let i = 0; i <= 72; i++) azs.push(-P.fz + (i / 72) * Math.PI * 2);
    else {
      const nf = P.n ? 2 * P.n : 4; // fringe: a point or notch per column
      for (let i = 0; i < nf; i++) azs.push(-P.fz + (i / nf) * 2 * P.fz);
      const back = Math.PI * 2 - 2 * P.fz, nb = Math.max(6, Math.round(back / 0.3));
      for (let i = 0; i <= nb; i++) azs.push(P.fz + (i / nb) * back);
    }
    const NA = azs.length - 1, NS = P.smooth ? (P.jag || P.tuft ? 48 : 16) : P.ns || Math.round(clamp(P.B / 0.26, 7, 13)), pos = [], idx = [];
    const ring = (k, s) => azs.map((az) => point(az, hairline(az) * s, k));
    this._hairline = hairline; // spikes only grow where this shell is
    const rows = []; // outer crown->edge, then inner edge->crown, so the rim between them closes the shell
    for (let j = 0; j <= NS; j++) rows.push(ring(1, Math.max(1e-3, j / NS)));
    for (let j = NS; j >= 0; j--) rows.push(ring(0, Math.max(1e-3, j / NS)));
    for (const row of rows) for (const p of row) pos.push(...p);
    const W = NA + 1;
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < NA; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const shell = mesh(geo, flat(spec.hair.color, { side: THREE.DoubleSide }));
    shell.position.set(0, R * 0.02, -R * 0.03); this.face.add(shell);
    if (style === "bun") {
      const bun = mesh(new THREE.IcosahedronGeometry(R * 0.36, 1), m); bun.position.set(0, R * 0.98, -R * 0.55); bun.scale.set(1, 0.9, 0.9); this.face.add(bun);
    }
    if (style === "topknot") {
      const bun = mesh(new THREE.IcosahedronGeometry(R * 0.34, 1), m); bun.position.set(0, R * 1.3, -R * 0.12); bun.scale.set(1, 0.85, 1); this.face.add(bun);
    }
    // a tail of hair: a lathed teardrop from the hair tie (y = 0) down to the tip (y = -len)
    const tie = flat(H.tie || "#d6455d");
    const tail = (anchor, len, w, rx, rz) => {
      const prof = [];
      for (let i = 0; i <= 10; i++) { const u = i / 10; prof.push(new THREE.Vector2(w * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.35)) ** 0.8) * (1 - u * 0.75) + 1e-3, -u * len)); }
      prof.push(new THREE.Vector2(1e-3, -len));
      const t = mesh(new THREE.LatheGeometry(prof, 9), m); t.position.set(...anchor); t.rotation.set(rx, 0, rz); this.face.add(t);
      const band = mesh(new THREE.TorusGeometry(w * 0.45, w * 0.13, 5, 10), tie, { shadow: false });
      band.position.set(...anchor); band.rotation.set(rx + Math.PI / 2, 0, rz); this.face.add(band);
    };
    if (style === "ponytail") tail([0, R * 0.55, -R * 1.05], R * 1.55, R * 0.42, 0.42, 0);
    if (style === "pigtails") for (const s of [1, -1]) tail([s * R * 0.95, R * 0.12, -R * 0.38], R * 1.2, R * 0.33, 0.12, s * 0.38);
    if (style === "curly") {
      // curls: little balls studded over the outer shell, two shades
      const r = rng(`${spec.seed ?? spec.name}-curls`), n = H.curls || 90;
      for (let i = 0; i < n; i++) {
        const az = i * 2.39996 + r() * 0.3, phi = hairline(az) * (0.12 + 0.86 * Math.sqrt((i + 0.5) / n));
        const [x, y, z] = point(az, phi, 1), c = mesh(new THREE.IcosahedronGeometry(R * (0.15 + r() * 0.08), 0), r() > 0.35 ? m : m2, { shadow: false });
        c.position.set(x, y + R * 0.02, z - R * 0.03); c.rotation.set(r() * 3, r() * 3, 0); this.face.add(c);
      }
    }
  }

  // Full beard: a thick shell over the jaw, chin and cheeks, up the sideburns to the hair, with a window
  // left round the mouth (sized for it wide open) and a band of moustache above it.
  #buildBeard(spec, R) {
    const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
    const AZ = 1.72, NA = 44, NP = 26, pos = [], idx = [];
    const topAt = (A) => 1.76 - 0.5 * ss(1.05, 1.5, A);  // across the cheeks, rising up the sideburns
    const botAt = (A) => 2.9 - 0.55 * ss(0.9, 1.6, A);   // under the chin, back along the jaw
    const vtx = (az, phi) => {
      const k = R * (1.035 + 0.09 * ss(1.95, 2.75, phi) * Math.cos(az * 0.8)); // fuller at the chin
      return [Math.sin(az) * Math.sin(phi) * k, Math.cos(phi) * k, Math.cos(az) * Math.sin(phi) * k];
    };
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NP; j++) {
      const az = -AZ + (2 * AZ * i) / NA, A = Math.abs(az);
      pos.push(...vtx(az, topAt(A) + (botAt(A) - topAt(A)) * (j / NP)));
    }
    const at = (i, j) => pos.slice((i * (NP + 1) + j) * 3, (i * (NP + 1) + j) * 3 + 3);
    for (let i = 0; i < NA; i++) for (let j = 0; j < NP; j++) {
      const a = i * (NP + 1) + j, b = a + NP + 1, p = at(i, j), q = at(i + 1, j + 1), x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2;
      if (Math.abs(x) < R * 0.4 && y < -R * 0.29 && y > -R * 0.86) continue; // mouth window
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    this.face.add(mesh(geo, flat(spec.beardColor || spec.hair.color, { side: THREE.DoubleSide }), { shadow: false }));
  }

  #buildExtras(spec, R) {
    const ex = spec.extras || [];
    if (ex.includes("moustache")) {
      const mm = mesh(new THREE.BoxGeometry(0.11, 0.028, 0.03), flat(shade(spec.hair.color, 0.9)), { shadow: false });
      mm.position.set(0, -R * 0.27, R * 0.97); mm.rotation.x = -0.25; this.face.add(mm);
    }
    if (ex.includes("walrus")) { // a big droopy moustache that hangs down past the corners of the mouth
      const wm = flat(spec.moustacheColor || shade(spec.hair.color, 0.92));
      const bar = mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), wm, { shadow: false }); bar.position.set(0, -R * 0.24, R * 0.97); bar.rotation.x = -0.25; this.face.add(bar);
      for (const s of [1, -1]) {
        const end = mesh(new THREE.BoxGeometry(0.04, 0.045, 0.035), wm, { shadow: false });
        end.position.set(s * 0.07, -R * 0.3, R * 0.94); end.rotation.set(-0.3, 0, s * 0.35); this.face.add(end);
      }
    }
    if (ex.includes("beard")) this.#buildBeard(spec, R);
    if (ex.includes("stubble")) {
      const st = mesh(new THREE.SphereGeometry(R * 1.004, 12, 6, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.64, Math.PI * 0.26), new THREE.MeshLambertMaterial({ color: spec.hair.color, transparent: true, opacity: 0.22, flatShading: true }), { shadow: false });
      st.rotation.y = 0; this.face.add(st);
    }
    if (ex.includes("glasses")) {
      const gm = flat(spec.glassesColor || "#222222");
      for (const s of [1, -1]) {
        const ring = mesh(new THREE.TorusGeometry(this.eyeR * 1.25, 0.008, 4, 10), gm, { shadow: false });
        ring.position.copy(this.eyes[s].socket.position); ring.position.z += this.eyeR * 0.75; this.face.add(ring);
      }
      const bridge = mesh(new THREE.BoxGeometry(0.04, 0.01, 0.01), gm, { shadow: false });
      bridge.position.set(0, this.eyes[1].socket.position.y, this.eyes[1].socket.position.z + this.eyeR * 0.8); this.face.add(bridge);
    }
    if (ex.includes("sunglasses")) { // dark wraparound lenses over the eyes (the eyes stay animated behind them, unseen)
      const fm = flat("#151515"), lens = new THREE.MeshLambertMaterial({ color: "#0c0d10", flatShading: true });
      for (const s of [1, -1]) {
        const p = this.eyes[s].socket.position;
        const l = mesh(new THREE.CylinderGeometry(this.eyeR * 1.32, this.eyeR * 1.32, 0.012, 14), lens, { shadow: false });
        l.rotation.x = Math.PI / 2; l.scale.set(1.15, 1, 0.82); l.position.set(p.x, p.y, p.z + this.eyeR * 1.05); this.face.add(l);
      }
      const p = this.eyes[1].socket.position;
      const bar = mesh(new THREE.BoxGeometry(Math.abs(p.x) * 2 + this.eyeR * 3.1, 0.016, 0.014), fm, { shadow: false });
      bar.position.set(0, p.y + this.eyeR * 1.0, p.z + this.eyeR * 1.06); this.face.add(bar);
      for (const s of [1, -1]) { // arms back to the ears
        const arm = mesh(new THREE.BoxGeometry(0.01, 0.012, R * 0.9), fm, { shadow: false });
        arm.position.set(s * R * 0.9, p.y + this.eyeR * 0.6, p.z - R * 0.35); this.face.add(arm);
      }
    }
    if (spec.blush) {
      const bm = new THREE.MeshBasicMaterial({ color: "#ff7a7a", transparent: true, opacity: 0.28, depthWrite: false });
      for (const s of [1, -1]) {
        const c = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), bm);
        const x = s * R * 0.55, y = -R * 0.18; c.position.set(x, y, Math.sqrt(R * R - x * x - y * y) + 0.003);
        c.lookAt(c.position.clone().multiplyScalar(2)); c.scale.set(1.2, 0.8, 1); this.face.add(c);
      }
    }
  }

  /** Head world position (centre of face). */
  headWorld(out = new THREE.Vector3()) { return this.face.getWorldPosition(out); }

  /**
   * Apply a full pose + face state. Angles in radians.
   * pose: { lean, twist, sway, headX, headY, headZ, legs:'sit'|'stand',
   *         arms: {1|-1: {flex, abd, yaw, bend, lift}} }
   * face: { brow, browInner, browL, browR, lidUpper, lidLower, pupil, eyeYaw, eyePitch, open, width, round, smile, skew }
   */
  apply(pose, face) {
    const ho = pose.hipsOffset || [0, 0, 0];
    this.hips.position.set(ho[0], 0.07 + ho[1], ho[2]);
    const hunch = this.spec.hunch || 0; // spec.hunch: a permanent forward stoop (radians); the head tips back up so the eyes stay level
    this.spine.rotation.set((pose.lean || 0) + hunch, pose.twist || 0, pose.sway || 0);
    this.head.rotation.set((pose.headX || 0) - hunch * 0.85, pose.headY || 0, pose.headZ || 0);
    this.neck.rotation.x = (pose.headX || 0) * 0.3;
    for (const side of [1, -1]) {
      const a = pose.arms[side], arm = this.arms[side];
      arm.upper.rotation.set(-a.flex, side * a.yaw, side * a.abd);
      arm.elbow.rotation.x = -a.bend;
      const reach = a.reach || 1; // cartoon stretch so short chibi arms can reach the face
      arm.um.scale.y = reach; arm.um.position.y = -0.1 * reach; arm.elbow.position.y = -0.2 * reach;
      arm.fm.scale.y = reach; arm.fm.position.y = -0.09 * reach; arm.hand.position.y = -0.21 * reach;
      arm.shoulder.position.y = a.lift || 0;
      const leg = this.legs[side];
      const mode = pose.legs || this.legMode || "sit"; // legMode comes from the seat (e.g. "bed")
      const sit = mode !== "stand", bed = mode === "bed" || mode === "out"; // "out": a kid whose legs stick out over the sofa edge
      const lift = pose.legLift || 0; // 1 = legs flung straight up into the air
      leg.thigh.rotation.set(sit ? -Math.PI / 2 + (bed ? 0 : 0.05) - lift * 1.1 - (pose.thighJit?.[side] || 0) : 0, 0, sit ? side * ((bed ? 0.03 : 0.04) + lift * 0.5) : 0); // lifted legs splay into a V
      if (leg.shoe) leg.shoe.visible = mode !== "bed"; // nobody wears shoes in bed (and they'd poke through the duvet)
      leg.knee.rotation.x = bed ? (mode === "out" ? 0.32 : 0.08) * (1 - lift) + (pose.kick?.[side] || 0) : sit ? (Math.PI / 2 - 0.12) * (1 - lift * 0.85) + (pose.kick?.[side] || 0) : 0; // in bed: legs out straight under the duvet
    }
    // face
    const er = this.eyeR;
    for (const side of [1, -1]) {
      const e = this.eyes[side];
      e.ball.rotation.set(-(face.eyePitch || 0), face.eyeYaw || 0, 0);
      e.pupil.scale.set(face.pupil || 1, face.pupil || 1, 0.45);
      const up = clamp(face.lidUpper ?? 0.2), lo = clamp(face.lidLower ?? 0);
      e.upper.rotation.set(lerp(-1.45, 1.62, up), 0, side * (face.lidTilt || 0));
      e.lower.rotation.set(lerp(1.45, 0.25, lo), 0, 0);
      hideUnderLids(e);
      const b = this.brows[side];
      const raise = (face.brow || 0) + (side === 1 ? face.browL || 0 : face.browR || 0);
      b.position.y = b.userData.base.y + raise * 0.03;
      b.position.z = b.userData.base.z - Math.max(0, raise) * 0.004;
      b.rotation.z = -side * (face.browInner || 0) * 0.45; // inner end up = worried, down = angry
    }
    this.setMouth(face);
    void er;
  }
}
