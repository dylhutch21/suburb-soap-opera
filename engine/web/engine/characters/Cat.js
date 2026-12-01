// Procedural low-poly cat (Brian). Same interface as Character: root, headR, headWorld(), apply(pose, face, t),
// so the Performer, Director and pipeline drive it like any cast member. It never talks (spec.silent).
// Faces +z, sits on its haunches with the root on the surface it's sitting on.
import * as THREE from "three";
import { flat, hideUnderLids } from "./Character.js";
import { CAT_GESTURES } from "../animation/catGestures.js";
import { clamp, lerp, rng } from "../util/math.js";

const DEFAULT = { name: "Cat", fur: "#8e9198", stripes: "#5b5e66", belly: "#f2eee6", eyes: "#b9d84a", nose: "#e8899a", collar: "#d63a3a", tag: "#f2c94c", size: 1 };
const shade = (hex, k) => "#" + new THREE.Color(hex).multiplyScalar(k).getHexString();
function mesh(geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
const TAIL_N = 7, TAIL_LEN = 0.052;
const UPV = new THREE.Vector3(0, 1, 0);
/** Fur tufts: small cones sticking out of an ellipsoid (centre c, radii rad) along its normal, skipping the `avoid` test. */
function spikes(parent, mat, c, rad, n, r, avoid = () => false, len = [0.025, 0.045]) {
  for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, d = new THREE.Vector3(Math.sqrt(1 - u * u) * Math.cos(a), u, Math.sqrt(1 - u * u) * Math.sin(a));
    if (avoid(d)) continue;
    const h = lerp(len[0], len[1], r()), cone = new THREE.Mesh(new THREE.ConeGeometry(lerp(0.011, 0.018, r()), h, 4), mat);
    const nrm = new THREE.Vector3(d.x / rad[0], d.y / rad[1], d.z / rad[2]).normalize(); // ellipsoid normal
    cone.quaternion.setFromUnitVectors(UPV, nrm.clone().lerp(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), 0.35).normalize());
    cone.position.set(c[0] + d.x * rad[0], c[1] + d.y * rad[1], c[2] + d.z * rad[2]).addScaledVector(nrm, h * 0.3);
    cone.castShadow = true; parent.add(cone); i++;
  }
}

export class Cat {
  constructor(specIn = {}) {
    const spec = (this.spec = { ...DEFAULT, ...specIn });
    this.gestures = CAT_GESTURES;
    const S = spec.size, R = 0.115;
    const sc = (this.scruffy = spec.scruffy || {}); // { eyes: {1: k, -1: k}, droopEar: side, dribble: true, spikes: true }
    const r = rng(spec.seed || spec.name);
    this.headR = R * S;
    const fur = flat(spec.fur), dark = flat(spec.stripes), belly = flat(spec.belly), furD = flat(shade(spec.fur, 0.9));
    this.root = new THREE.Group(); this.root.name = `cat:${spec.name}`;
    const rig = (this.rig = new THREE.Group()); rig.scale.setScalar(S); this.root.add(rig);

    // --- body: haunches + upright chest, pivoting at the hips so it can lean/arch
    this.body = new THREE.Group(); this.body.position.set(0, 0.04, -0.05); rig.add(this.body);
    mesh(new THREE.SphereGeometry(0.13, 10, 8), fur, this.body, [0, 0.05, 0], [0, 0, 0], [1.05, 0.8, 1.15]);
    this.chest = new THREE.Group(); this.chest.position.set(0, 0.09, 0.08); this.chest.rotation.x = -0.32; this.body.add(this.chest);
    this.chestMesh = mesh(new THREE.SphereGeometry(0.095, 10, 8), fur, this.chest, [0, 0.07, 0], [0, 0, 0], [0.98, 1.35, 0.95]);
    mesh(new THREE.SphereGeometry(0.062, 8, 6), belly, this.chest, [0, 0.06, 0.06], [0, 0, 0], [1, 1.45, 0.6]); // white bib
    for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(0.11, 0.012, 0.02), dark, this.chest, [0, 0.1 + k * 0.03, -0.085], [0.3, 0, 0], [1, 1, 1], false); // back stripes
    if (sc.spikes) { // matted, spiky fur
      spikes(this.chest, fur, [0, 0.07, 0], [0.093, 0.128, 0.09], 10, r, (d) => d.z > 0.35 || d.y < -0.5);
      spikes(this.body, fur, [0, 0.05, 0], [0.136, 0.104, 0.15], 11, r, (d) => d.y < -0.15 || d.z > 0.6);
    }

    // --- neck, collar, head
    this.neck = new THREE.Group(); this.neck.position.set(0, 0.17, 0.0); this.chest.add(this.neck);
    this.neck.rotation.x = 0.32; // undo chest tilt so the head starts level
    const col = mesh(new THREE.TorusGeometry(0.058, 0.011, 5, 12), flat(spec.collar), this.neck, [0, 0.0, 0.0], [Math.PI / 2 + 0.25, 0, 0]);
    col.castShadow = false;
    this.tag = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.005, 8), flat(spec.tag, { emissive: "#3a2a00" }), this.neck, [0, -0.025, 0.064], [Math.PI / 2, 0, 0]);
    this.head = new THREE.Group(); this.head.position.set(0, 0.02, 0.01); this.neck.add(this.head);
    this.face = new THREE.Group(); this.face.position.set(0, 0.085, 0.02); this.head.add(this.face); // head centre
    mesh(new THREE.SphereGeometry(R, 12, 10), fur, this.face, [0, 0, 0], [0, 0, 0], [1.14, 0.94, 1]);
    for (const s of [1, -1]) mesh(new THREE.DodecahedronGeometry(0.045, 0), fur, this.face, [s * 0.1, -0.045, 0.01], [0, s * 0.4, 0], [1, 0.8, 0.9]); // cheek fluff
    const onHead = (x, y, k = 1.005) => { const z = Math.sqrt(Math.max(0, R * R - (x / 1.14) ** 2 - (y / 0.94) ** 2)); return [x, y, z * k]; };
    for (const [x, rz] of [[-0.026, 0.25], [0, 0], [0.026, -0.25]]) { // forehead "M"
       const p = onHead(x, 0.062, 0.995); const m = mesh(new THREE.BoxGeometry(0.01, 0.036, 0.004), dark, this.face, p, [0, 0, rz], [1, 1, 1], false); m.lookAt(new THREE.Vector3(...p).multiplyScalar(2)); m.rotateZ(rz);
    }
    for (const s of [1, -1]) for (const k of [0, 1]) { // cheek stripes
      const p = onHead(s * 0.1, -0.005 - k * 0.02, 0.985); const m = mesh(new THREE.BoxGeometry(0.03, 0.008, 0.004), dark, this.face, p, [0, 0, 0], [1, 1, 1], false); m.lookAt(new THREE.Vector3(...p).multiplyScalar(2)); m.rotateZ(s * 0.2);
    }

    if (sc.spikes) {
      spikes(this.face, fur, [0, 0, 0], [R * 1.12, R * 0.92, R * 0.98], 14, r, (d) => d.z > 0.3 || d.y < -0.55, [0.022, 0.042]); // crown + back of head
      for (const s of [1, -1]) spikes(this.face, fur, [s * 0.1, -0.045, 0.01], [0.045, 0.036, 0.04], 3, r, (d) => d.x * s < 0.2, [0.025, 0.04]); // cheek tufts
    }

    // ears
    this.ears = {};
    for (const s of [1, -1]) {
      const droop = sc.droopEar === s ? 1 : 0;
      const g = new THREE.Group(); g.position.set(s * (0.072 + droop * 0.014), 0.07 - droop * 0.04, -0.01); this.face.add(g);
      mesh(new THREE.ConeGeometry(0.046, 0.09, 4), furD, g, [0, 0.04, 0], [0, Math.PI / 4, 0], [1, 1, 0.55]);
      mesh(new THREE.ConeGeometry(0.03, 0.064, 4), flat(spec.nose), g, [0, 0.035, 0.012], [0, Math.PI / 4, 0], [1, 1, 0.3], false);
      this.ears[s] = g;
    }
    this.earDroop = sc.droopEar ? { side: sc.droopEar, amt: 1.15 } : null;

    // eyes: big coloured iris, slit pupil, fur-coloured lids
    const er = (this.eyeR = 0.036), iris = flat(spec.eyes, { smooth: true, emissive: shade(spec.eyes, 0.12) }), black = flat("#101010", { smooth: true });
    const lidMat = flat(spec.fur, { smooth: true, side: THREE.DoubleSide });
    this.eyes = {};
    for (const s of [1, -1]) {
      const p = onHead(s * 0.05, 0.016);
      const k = sc.eyes?.[s] ?? 1; // mismatched eyes
      const socket = new THREE.Group(); socket.position.set(p[0] + s * (k - 1) * 0.012, p[1] + (k - 1) * 0.01, p[2] - er * 0.62 + (k - 1) * er * 0.25); socket.scale.setScalar(k); this.face.add(socket);
      const ball = new THREE.Group(); socket.add(ball);
      mesh(new THREE.SphereGeometry(er, 14, 10), iris, ball, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
      const pupil = mesh(new THREE.SphereGeometry(er * 0.78, 12, 10), black, ball, [0, 0, er * 0.7], [0, 0, 0], [0.3, 1, 0.45], false);
      const glint = mesh(new THREE.SphereGeometry(er * 0.16, 6, 4), flat("#ffffff", { emissive: "#ffffff" }), ball, [er * 0.25, er * 0.3, er * 0.985], [0, 0, 0], [1, 1, 0.35], false); // flat, inside the lids
      const upper = mesh(new THREE.SphereGeometry(er * 1.12, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, socket, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
      const lower = mesh(new THREE.SphereGeometry(er * 1.1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat, socket, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
      this.eyes[s] = { ball, pupil, glint, upper, lower, glintR: er * 0.16 };
    }

    // muzzle, nose, mouth, whiskers
    for (const s of [1, -1]) mesh(new THREE.SphereGeometry(0.031, 8, 6), belly, this.face, [s * 0.022, -0.045, R * 0.86], [0, 0, 0], [1.1, 0.85, 0.8]);
    mesh(new THREE.SphereGeometry(0.026, 8, 6), belly, this.face, [0, -0.072, R * 0.78], [0, 0, 0], [1, 0.7, 0.8]); // chin
    mesh(new THREE.ConeGeometry(0.017, 0.016, 3), flat(spec.nose), this.face, [0, -0.02, R * 0.99], [Math.PI / 2 + Math.PI / 2, 0, Math.PI], [1.3, 1, 0.8], false);
    this.mouthClosed = new THREE.Group(); this.face.add(this.mouthClosed);
    for (const s of [1, -1]) mesh(new THREE.BoxGeometry(0.026, 0.005, 0.006), black, this.mouthClosed, [s * 0.012, -0.058, R * 0.965], [0, 0, s * 0.45], [1, 1, 1], false);
    this.mouthOpen = new THREE.Group(); this.mouthOpen.position.set(0, -0.06, R * 0.88); this.face.add(this.mouthOpen);
    mesh(new THREE.SphereGeometry(0.028, 10, 8), flat("#3b1518"), this.mouthOpen, [0, 0, 0], [0, 0, 0], [1, 1, 0.6], false);
    this.tongue = mesh(new THREE.SphereGeometry(0.016, 8, 6), flat("#d9707e"), this.mouthOpen, [0, -0.012, 0.012], [0, 0, 0], [1, 0.5, 1.2], false);
    this.fangs = [1, -1].map((s) => mesh(new THREE.ConeGeometry(0.005, 0.014, 4), flat("#fbf7ee"), this.mouthOpen, [s * 0.012, 0.012, 0.014], [Math.PI, 0, 0], [1, 1, 1], false));
    const wm = flat("#f4f1ea");
    for (const s of [1, -1]) for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(0.1, 0.0035, 0.0035), wm, this.face, [s * 0.085, -0.04 - k * 0.011, R * 0.83], [0, -s * 0.25, s * (0.12 - k * 0.12)], [1, 1, 1], false);
    if (sc.dribble) { // a string of drool from the corner of the mouth
      const drool = new THREE.MeshLambertMaterial({ color: "#d9f1ff", emissive: "#4a6a80", transparent: true, opacity: 0.85 });
      this.dribble = new THREE.Group(); this.dribble.position.set(-0.021, -0.062, R * 0.93); this.face.add(this.dribble);
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0055, 1, 6), drool); strand.position.y = -0.5; strand.castShadow = false;
      this.dribbleStrand = new THREE.Group(); this.dribbleStrand.add(strand); this.dribble.add(this.dribbleStrand);
      this.dribbleDrop = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), drool); this.dribbleDrop.scale.y = 1.35; this.dribble.add(this.dribbleDrop);
    }

    // --- front legs (pivot at the shoulder so a paw can lift to the mouth) + back feet
    this.legs = {};
    for (const s of [1, -1]) {
      const g = new THREE.Group(); g.position.set(s * 0.045, 0.17, 0.085); rig.add(g);
      mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.16, 6), fur, g, [0, -0.08, 0]);
      mesh(new THREE.SphereGeometry(0.03, 7, 5), belly, g, [0, -0.162, 0.01], [0, 0, 0], [1, 0.65, 1.25]); // paw
      this.legs[s] = g;
      mesh(new THREE.SphereGeometry(0.04, 7, 5), fur, rig, [s * 0.1, 0.018, 0.05], [0, 0, 0], [0.8, 0.45, 1.5]); // back feet
    }

    // --- tail: chain of segments lying on the ground, curling round the right side
    this.tail = [];
    let parent = new THREE.Group(); parent.position.set(0.02, 0.025, -0.16); rig.add(parent); this.tailBase = parent;
    for (let i = 0; i < TAIL_N; i++) {
      const seg = new THREE.Group(); if (i) seg.position.y = TAIL_LEN; parent.add(seg);
      const r0 = lerp(0.024, 0.016, i / TAIL_N);
      const m = mesh(new THREE.CylinderGeometry(r0 * 0.9, r0, TAIL_LEN * 1.15, 6), i % 2 ? fur : (i > TAIL_N - 3 ? dark : furD), seg, [0, TAIL_LEN / 2, 0]);
      this.tail.push({ seg, m }); parent = seg;
    }
    if (sc.spikes) spikes(parent, fur, [0, TAIL_LEN, 0], [0.02, 0.02, 0.02], 6, r, () => false, [0.03, 0.045]); // tufty tail tip
    this.root.traverse((o) => { if (o.isMesh) o.userData.character = spec.name; });
    this.apply({ lean: 0, headX: 0, headY: 0, headZ: 0 }, { lidUpper: 0.3 }, 0);
  }

  headWorld(out = new THREE.Vector3()) { return this.face.getWorldPosition(out); }

  /** pose/face are the same shape the Performer gives humans (arms ignored); pose.cat carries cat-only channels. */
  apply(pose, face, t = 0) {
    const c = pose.cat || {}, hiss = clamp(c.hiss || 0), meow = clamp(c.meow || 0), groom = clamp(c.groom || 0), sleep = clamp(c.sleep || 0), snub = clamp(c.snub || 0);
    const breathe = Math.sin(t * 2.1) * 0.5 + 0.5;
    // body: lean, hiss arch + puff, breathing
    this.body.rotation.set((pose.lean || 0) * 0.6 - hiss * 0.25, (pose.twist || 0) * 0.5, (pose.sway || 0) * 0.5);
    this.body.position.y = 0.04 + hiss * 0.03;
    const puff = 1 + hiss * 0.14;
    this.body.scale.setScalar(puff);
    this.chestMesh.scale.set(0.98 * (1 + breathe * 0.02), 1.35, 0.95 * (1 + breathe * 0.03));
    // head: performer gaze/expression + a little cat head-bob
    this.head.rotation.set((pose.headX || 0) + sleep * 0.1, (pose.headY || 0), (pose.headZ || 0) + Math.sin(t * 0.7) * 0.03 * (1 - sleep));
    this.neck.rotation.x = 0.32 + hiss * 0.15;
    // front legs: plant on the ground; groom lifts the right paw to the mouth
    for (const s of [1, -1]) {
      const g = s === -1 ? groom : 0;
      this.legs[s].rotation.set(-g * 2.5, 0, s * (-g * 0.75) + hiss * s * 0.08);
    }
    // ears: perk up when surprised, flatten (airplane ears) when cross or hissing, idle twitch
    const flatK = clamp(-(face.browInner || 0) * 0.45 - Math.min(0, face.brow || 0) * 0.6 + hiss * 1.2 + snub * 0.2);
    const perk = clamp((face.brow || 0) * 0.6) * (1 - flatK);
    const twitchPhase = (t * 0.37) % 4;
    for (const s of [1, -1]) {
      const twitch = s === 1 && twitchPhase < 0.18 ? Math.sin(twitchPhase / 0.18 * Math.PI) * 0.35 : 0;
      this.ears[s].rotation.set(-flatK * 0.7 + perk * 0.15, 0, s * (-0.22 - flatK * 1.0 + perk * 0.12) - s * twitch);
      this.ears[s].scale.y = 1 + perk * 0.15;
      if (this.earDroop?.side === s) { this.ears[s].rotation.z += s * -this.earDroop.amt; this.ears[s].rotation.x += 0.35; } // lop-sided: one ear flops down
    }
    if (this.dribble) { // drool stretches and sways; shorter when the mouth is open
      const len = 0.05 + Math.sin(t * 1.7) * 0.012 + Math.max(0, Math.sin(t * 0.45)) * 0.02;
      this.dribbleStrand.scale.y = len; this.dribbleDrop.position.y = -len;
      this.dribble.rotation.z = Math.sin(t * 2.3) * 0.12 - (pose.headZ || 0) * 0.8; // hangs roughly downward
      this.dribble.rotation.x = -(pose.headX || 0) * 0.8;
    }
    // eyes: slit pupils that go round and huge when shocked, thin when hissing
    const slit = face.stare ? 0.92 : clamp(0.32 * (face.pupil || 1) - hiss * 0.15, 0.12, 1);
    const lid = Math.max(clamp(face.lidUpper ?? 0.3), sleep, snub * 0.75);
    for (const s of [1, -1]) {
      const e = this.eyes[s];
      e.ball.rotation.set(-(face.eyePitch || 0), face.eyeYaw || 0, 0);
      e.pupil.scale.set(slit, face.stare ? 0.95 : 1, 0.45);
      e.upper.rotation.set(lerp(-1.45, 1.62, lid), 0, s * ((face.lidTilt || 0) + hiss * 0.35));
      e.lower.rotation.set(lerp(1.45, 0.3, Math.max(clamp(face.lidLower || 0), sleep * 0.5)), 0, 0);
      hideUnderLids(e);
      e.glint.visible = lid < 0.8;
    }
    // mouth: shut "w", or open for shock / meow / hiss
    const open = clamp(Math.max((face.open || 0) * 0.7, meow * 0.9, hiss * 1, groom * (c.lick || 0) * 0.5));
    this.mouthClosed.visible = open < 0.08;
    this.mouthOpen.visible = open >= 0.08;
    this.mouthOpen.scale.set(lerp(0.8, 1.15, hiss), Math.max(0.2, open * 1.3), 1);
    this.tongue.position.z = 0.012 + groom * (c.lick || 0) * 0.02;
    for (const f of this.fangs) f.visible = open > 0.35;
    // tail: lazy swish, fast flicks when annoyed, bolt upright and puffed when hissing
    const flick = clamp(c.flick || 0) * (1 - hiss);
    this.tailBase.rotation.set(lerp(-Math.PI / 2 + 0.12, -0.1, hiss), 0, 0);
    this.tail.forEach(({ seg, m }, i) => {
      const lazy = Math.sin(t * 1.2 - i * 0.6) * 0.12 * (1 - sleep * 0.8);
      const fast = Math.sin(t * 11 - i * 0.9) * 0.45 * flick * (i / TAIL_N);
      seg.rotation.set(hiss * (i ? 0.05 : 0), 0, lerp(0.34, 0.04, hiss) + lazy + fast + (i > 4 ? 0.15 : 0) * (1 - hiss));
      m.scale.set(1 + hiss * 0.8, 1, 1 + hiss * 0.8);
    });
  }
}
