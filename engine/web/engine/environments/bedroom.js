// Reusable low-poly bedroom at night. Martin and Sandra sit up in a double bed (Sandra on the left,
// Martin on the right, as on the sofa/armchair), propped on pillows with their legs under the duvet.
// Options: { props: ["poo"] } puts Brian's contribution on Martin's side of the bed; "hotTub" builds Kevin's hot tub
// next door (cutaways only, seats hotTubLeft/hotTubRight).
import * as THREE from "three";
import { rng, lerp } from "../util/math.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, color, pos, rot = [0, 0, 0], parent, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
function blob(r, color, pos, scl, parent, detail = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.scale.set(...scl); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

export const DEFAULTS = {
  wall: "#b7a9c9", wallSide: "#c9bcd8", carpet: "#8f7e6e", headboard: "#5d6f9a", duvet: "#f2efe6", duvetPattern: "#9fc3d9",
  sheet: "#ffffff", pillow: "#f7f5ef", wood: "#8a6142", lampShade: "#f4e3bf", night: "#1d2a4a", seed: 5, props: [],
};

const MATTRESS = 0.55, DUVET = 0.74; // mattress top, duvet top
const BED = { x: 0, z0: -2.08, z1: -0.08, w: 1.8 };

function signTexture(text) { // "Live Laugh Love" plaque above the bed
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#f7f1e3"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#4a3b5c"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "italic 120px 'Snell Roundhand', 'Brush Script MT', cursive";
  g.fillText(text, 512, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function poo(parent, pos) { // swirl of brown + cartoon stink lines
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const brown = M("#6b4423"), brown2 = M("#7d5230");
  const tier = (r, y, m) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.62, 6, 10), m); t.rotation.x = Math.PI / 2; t.position.y = y; t.castShadow = true; g.add(t); };
  tier(0.055, 0.03, brown); tier(0.04, 0.075, brown2); tier(0.026, 0.11, brown);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 6), brown2); tip.position.y = 0.145; tip.rotation.z = 0.35; tip.castShadow = true; g.add(tip);
  const green = M("#8fbf4a", { emissive: "#2c4a10" });
  for (let k = 0; k < 3; k++) { // wavy stink lines
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.035, 0.008), green);
      seg.position.set((k - 1) * 0.05 + Math.sin(i * 1.6 + k) * 0.012, 0.2 + i * 0.03, 0); seg.rotation.z = Math.cos(i * 1.6 + k) * 0.5; g.add(seg);
    }
  }
  return g;
}

// Kevin's hot tub next door: a separate little night-time garden corner well outside the bedroom
// (no bedroom camera can see it), reached only by "insert" cutaways. Seats hotTubLeft/hotTubRight.
export const HOT_TUB = new THREE.Vector3(14, 0, 0), TUB_SEAT = 0.5, TUB_WATER = 0.86;
function hotTub(scene, r) {
  const g = new THREE.Group(); g.position.copy(HOT_TUB); scene.add(g);
  box(9, 0.04, 9, "#2f5a34", [0, -0.02, 0], [0, 0, 0], g, false); // lawn
  for (let i = 0; i < 40; i++) box(0.12, 0.01, 0.4, M("#" + new THREE.Color("#2f5a34").multiplyScalar(lerp(0.85, 1.15, r())).getHexString()), [lerp(-4, 4, r()), 0.003, lerp(-4, 4, r())], [0, r() * 3, 0], g, false);
  for (let x = -3.6; x <= 3.6; x += 0.3) box(0.28, 1.7 + r() * 0.06, 0.05, M("#" + new THREE.Color("#6b4a32").multiplyScalar(lerp(0.85, 1.1, r())).getHexString()), [x, 0.85, -1.6], [0, 0, 0], g); // back fence
  box(1.7, 0.42, 0.1, "#1f1a24", [0.2, 2.2, -1.62], [0, 0, 0], g, false);                      // Kevin's house wall above the fence
  const win = box(0.6, 0.45, 0.02, M("#ffd27a", { emissive: "#ffb347", emissiveIntensity: 0.6 }), [0.2, 2.2, -1.55], [0, 0, 0], g, false);
  // the tub: a chunky wooden octagon with a lip, glowing water and bubbles
  const R = 0.92, RIM = 0.14, wood = M("#7a5236", { side: THREE.DoubleSide });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.02, TUB_WATER - 0.01, 8), M("#7a5236"));
  base.position.y = (TUB_WATER - 0.01) / 2; base.rotation.y = Math.PI / 8; base.castShadow = base.receiveShadow = true; g.add(base);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, RIM, 8, 1, true), wood); // open rim above the water line
  wall.position.y = TUB_WATER + RIM / 2 - 0.01; wall.rotation.y = Math.PI / 8; g.add(wall);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R * 0.98, 0.06, 4, 8), M("#5c3d28")); lip.rotation.set(Math.PI / 2, 0, Math.PI / 8); lip.position.y = TUB_WATER + RIM; g.add(lip);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.97, R * 0.97, 0.02, 8), M("#5fd0e6", { emissive: "#2aa7c4", emissiveIntensity: 0.55, transparent: true, opacity: 0.85 }));
  water.position.y = TUB_WATER; water.rotation.y = Math.PI / 8; g.add(water);
  blob(0.22, M("#f4f1dc", { emissive: "#f4f1dc", emissiveIntensity: 0.8 }), [-2.4, 3.1, -3.5], [1, 1, 1], g); // moon
  const bubbleM = M("#e8fbff", { emissive: "#9fe8f5", emissiveIntensity: 0.4 });
  for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.82; blob(0.025 + r() * 0.035, bubbleM, [Math.cos(a) * d, TUB_WATER + 0.01, Math.sin(a) * d], [1, 0.6, 1], g); }
  const steps = box(0.7, 0.2, 0.35, "#6b4a32", [0, 0.1, R + 0.15], [0, 0, 0], g);
  // fairy lights on the fence, underwater glow, warm patio light on the faces
  const bulbs = ["#ffd166", "#ef476f", "#06d6a0", "#118ab2"];
  for (let i = 0; i < 18; i++) { const x = -2.6 + i * 0.31; blob(0.035, M(bulbs[i % 4], { emissive: bulbs[i % 4], emissiveIntensity: 1 }), [x, 1.62 - Math.sin(i * 0.9) * 0.05, -1.54], [1, 1, 1], g); }
  const glow = new THREE.PointLight("#5fe0ff", 1.1, 2.4, 1.6); glow.position.set(0, TUB_WATER + 0.15, 0.3); g.add(glow);
  const warm = new THREE.PointLight("#ffd6a0", 2.6, 6, 1.4); warm.position.set(0.6, 2.4, 2.6); g.add(warm);
  return g;
}

export function build(scene, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, r = rng(o.seed), room = new THREE.Group(); room.name = "env:bedroom"; scene.add(room);
  const W = 6, D0 = -2.2, D1 = 4.8, H = 3.0;

  // carpet + walls
  box(W, 0.04, D1 - D0, o.carpet, [0, -0.02, (D0 + D1) / 2], [0, 0, 0], room, false);
  for (let i = 0; i < 60; i++) box(0.3, 0.01, 0.3, M("#" + new THREE.Color(o.carpet).multiplyScalar(lerp(0.92, 1.06, r())).getHexString()), [lerp(-W / 2, W / 2, r()), 0.002, lerp(D0, 2, r())], [0, r() * 3, 0], room, false);
  box(W, H, 0.1, o.wall, [0, H / 2, D0 - 0.05], [0, 0, 0], room).castShadow = false;
  for (const s of [1, -1]) box(0.1, H, D1 - D0, o.wallSide, [s * (W / 2 + 0.05), H / 2, (D0 + D1) / 2], [0, 0, 0], room).castShadow = false;
  box(W, 0.12, 0.04, "#f1ebe0", [0, 0.06, D0 + 0.02], [0, 0, 0], room);

  // bed: frame, mattress, headboard, pillows, duvet with leg lumps
  const bed = new THREE.Group(); room.add(bed);
  const zc = (BED.z0 + BED.z1) / 2, L = BED.z1 - BED.z0;
  box(BED.w + 0.08, 0.28, L + 0.04, o.wood, [0, 0.2, zc], [0, 0, 0], bed);
  for (const sx of [1, -1]) for (const z of [BED.z0 + 0.06, BED.z1 - 0.06]) box(0.08, 0.08, 0.08, "#5a3a22", [sx * (BED.w / 2 - 0.02), 0.04, z], [0, 0, 0], bed);
  box(BED.w, 0.22, L, o.sheet, [0, MATTRESS - 0.11, zc], [0, 0, 0], bed);
  box(BED.w + 0.2, 1.05, 0.12, o.headboard, [0, 0.75, BED.z0 - 0.04], [0, 0, 0], bed);
  for (let i = 0; i < 5; i++) box(0.04, 0.8, 0.02, "#" + new THREE.Color(o.headboard).multiplyScalar(0.85).getHexString(), [-0.8 + i * 0.4, 0.82, BED.z0 + 0.03], [0, 0, 0], bed, false); // buttoned panels
  for (const sx of [-0.42, 0.42]) {
    blob(0.2, o.pillow, [sx, MATTRESS + 0.12, BED.z0 + 0.2], [1.6, 0.55, 0.9], bed, 1).rotation.x = -0.5;
    blob(0.18, "#e9e4f2", [sx, MATTRESS + 0.24, BED.z0 + 0.12], [1.5, 0.5, 0.8], bed, 1).rotation.x = -0.9;
  }
  const duvetZ0 = -1.42;
  box(BED.w + 0.1, DUVET - MATTRESS + 0.02, BED.z1 - duvetZ0 + 0.06, o.duvet, [0, (DUVET + MATTRESS) / 2 - 0.01, (duvetZ0 + BED.z1) / 2 + 0.03], [0, 0, 0], bed);
  box(BED.w + 0.1, 0.3, 0.04, o.duvet, [0, DUVET - 0.15, BED.z1 + 0.06], [0, 0, 0], bed); // drop at the foot
  for (const s of [1, -1]) box(0.04, 0.3, BED.z1 - duvetZ0 + 0.06, o.duvet, [s * (BED.w / 2 + 0.05), DUVET - 0.15, (duvetZ0 + BED.z1) / 2 + 0.03], [0, 0, 0], bed);
  box(BED.w + 0.12, 0.05, 0.16, "#ffffff", [0, DUVET + 0.005, duvetZ0 + 0.05], [0, 0, 0], bed); // turned-down sheet edge
  for (let i = 0; i < 6; i++) box(BED.w + 0.11, 0.004, 0.08, o.duvetPattern, [0, DUVET + 0.012, duvetZ0 + 0.3 + i * 0.22], [0, 0, 0], bed, false); // stripes
  for (const sx of [-0.33, 0.33]) blob(0.16, o.duvet, [sx, DUVET, -0.95], [1.05, 0.35, 2.6], bed, 1); // legs under the covers
  for (const sx of [-0.33, 0.33]) for (const fx of [-0.06, 0.06]) blob(0.06, o.duvet, [sx + fx, DUVET + 0.06, -0.5], [1, 1.2, 0.9], bed); // toes

  // bedside tables, lamps, alarm clock, water, book
  for (const s of [1, -1]) {
    const t = new THREE.Group(); t.position.set(s * 1.2, 0, BED.z0 + 0.3); room.add(t);
    box(0.5, 0.55, 0.42, o.wood, [0, 0.275, 0], [0, 0, 0], t);
    box(0.44, 0.02, 0.02, "#d9b36a", [0, 0.38, 0.22], [0, 0, 0], t, false); // drawer handle line
    const lx = s === -1 ? -0.14 : -0.08; // Sandra's lamp sits at the back corner, leaving room for Brian
    box(0.06, 0.3, 0.06, "#d9b36a", [lx, 0.7, -0.1], [0, 0, 0], t);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.18, 8, 1, true), M(o.lampShade, { side: THREE.DoubleSide, emissive: "#8a6d3a" }));
    shade.position.set(lx, 0.92, -0.1); t.add(shade);
    const light = new THREE.PointLight("#ffcf8a", 1.8, 3.2, 1.5); light.position.set(lx, 0.88, 0.0); t.add(light);
  }
  const clock = new THREE.Group(); clock.position.set(1.3, 0.55, BED.z0 + 0.38); room.add(clock); // Martin's side
  box(0.16, 0.09, 0.07, "#2b2b2b", [0, 0.045, 0], [0, -0.3, 0], clock);
  box(0.12, 0.05, 0.01, M("#ff4a3a", { emissive: "#ff2a1a" }), [0.012, 0.05, 0.034], [0, -0.3, 0], clock, false);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.11, 8), M("#cfe8f5", { transparent: true, opacity: 0.7 })); glass.position.set(1.08, 0.61, BED.z0 + 0.42); room.add(glass);

  // "Live Laugh Love" above the bed
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), new THREE.MeshLambertMaterial({ map: signTexture("Live Laugh Love") }));
  sign.position.set(0, 1.62, D0 + 0.02); room.add(sign);
  box(1.14, 0.31, 0.02, "#e2d6bf", [0, 1.62, D0 + 0.005], [0, 0, 0], room, false);

  // window at night (back wall, left), wardrobe (right), rug
  const win = new THREE.Group(); win.position.set(-2.0, 1.65, D0 + 0.02); room.add(win);
  box(1.0, 1.1, 0.06, "#f1ebe0", [0, 0, 0], [0, 0, 0], win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.96), new THREE.MeshBasicMaterial({ color: o.night })); sky.position.z = 0.035; win.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), new THREE.MeshBasicMaterial({ color: "#fff6d6" })); moon.position.set(0.2, 0.25, 0.04); win.add(moon);
  for (let i = 0; i < 8; i++) { const st = new THREE.Mesh(new THREE.CircleGeometry(0.008, 4), new THREE.MeshBasicMaterial({ color: "#ffffff" })); st.position.set(lerp(-0.38, 0.38, r()), lerp(-0.4, 0.42, r()), 0.04); win.add(st); }
  box(0.04, 0.96, 0.03, "#f1ebe0", [0, 0, 0.05], [0, 0, 0], win); box(0.86, 0.04, 0.03, "#f1ebe0", [0, 0.05, 0.05], [0, 0, 0], win);
  for (const s of [1, -1]) box(0.28, 1.4, 0.06, "#7d6aa0", [s * 0.62, -0.05, 0.12], [0, 0, 0], win);
  const ward = new THREE.Group(); ward.position.set(2.3, 0, D0 + 0.35); room.add(ward);
  box(1.0, 2.1, 0.6, "#d9c7a8", [0, 1.05, 0], [0, 0, 0], ward);
  box(0.02, 1.9, 0.02, "#9a8566", [0, 1.05, 0.31], [0, 0, 0], ward, false);
  for (const s of [1, -1]) box(0.03, 0.18, 0.03, "#b08a4a", [s * 0.06, 1.1, 0.32], [0, 0, 0], ward, false);
  box(1.8, 0.012, 1.0, "#c98fa0", [0, 0.008, 0.45], [0, 0, 0], room, false);
  box(1.95, 0.008, 1.15, "#e8d3a8", [0, 0.004, 0.45], [0, 0, 0], room, false);

  // props
  const props = {}, inserts = {};
  if (o.props.includes("poo")) {
    const p = new THREE.Vector3(0.66, DUVET + 0.005, -1.05); // Martin's side, right beside him
    props.poo = poo(room, p.toArray());
    inserts.poo = { position: [p.x + 0.32, p.y + 0.32, p.z + 0.62], look: [p.x, p.y + 0.08, p.z], fov: 32 };
  }

  let tubSeats = {};
  if (o.props.includes("hotTub")) {
    hotTub(scene, r);
    const T = HOT_TUB;
    inserts.hotTub = { position: [T.x, 2.3, T.z + 2.95], look: [T.x, 1.0, T.z - 0.25], fov: 44 };
    tubSeats = {
      hotTubLeft: { position: new THREE.Vector3(T.x - 0.38, TUB_SEAT, T.z - 0.28), rotationY: 0.32, legs: "bed" },
      hotTubRight: { position: new THREE.Vector3(T.x + 0.38, TUB_SEAT, T.z - 0.28), rotationY: -0.32, legs: "bed" },
    };
  }

  // night lighting: warm lamps, cool moonlight, enough fill to keep faces readable
  scene.add(new THREE.HemisphereLight("#ffe9d0", "#5a4a6a", 1.15));
  const key = new THREE.DirectionalLight("#ffe2b8", 1.9); key.position.set(2.0, 3.8, 3.2); key.target.position.set(0, 0.7, -1.0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 0.5, far: 12 });
  scene.add(key, key.target);
  const moonLight = new THREE.DirectionalLight("#9fb4ff", 0.6); moonLight.position.set(-3, 2.5, 1); scene.add(moonLight);
  scene.background = new THREE.Color("#1e1826");
  scene.fog = new THREE.Fog("#2a2234", 7, 14);

  const bedSeat = (x, rotY) => ({ position: new THREE.Vector3(x, MATTRESS, -1.38), rotationY: rotY, tilt: -0.12, legs: "bed" });
  const seats = {
    bedLeft: bedSeat(-0.33, 0.12), bedRight: bedSeat(0.33, -0.12),
    bedside: { position: new THREE.Vector3(-1.13, 0.555, BED.z0 + 0.36), rotationY: 0.5 },     // cat spot: Sandra's bedside table, beside her
    bedFoot: { position: new THREE.Vector3(-0.1, DUVET + 0.01, -0.3), rotationY: 0.15 }, // cat spot: foot of the bed (blocks close-ups; wide-only scenes)
    floor: { position: new THREE.Vector3(0.95, 0.01, 0.35), rotationY: -0.35 },          // cat spot: on the rug
  };
  Object.assign(seats, { sofa: seats.bedLeft, armchair: seats.bedRight }); // living-room names still work
  Object.assign(seats, tubSeats);
  return { root: room, seats, props, cameraHints: { wide: { position: [-0.22, 1.85, 3.25], look: [-0.22, 0.85, -1.05], fov: 44 }, inserts } };
}
