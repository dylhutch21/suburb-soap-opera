// Reality-TV confessional sets: one character, one fixed, recognisable framing per character.
// Options: { set: "martin" | "sandra" | "kevin" | "janet" | "doris" }
//   martin  a chair pulled out in front of the family kitchen table (the real kitchen set)
//   sandra  stool behind the kitchen island, mug of tea
//   kevin   driver's seat of his white leased Audi (UK right-hand drive)
//   janet   wicker chair in an immaculate conservatory
//   doris   peering out from behind net curtains (character model pending approval)
// Every set seats its character at "confessional" (origin, facing +z, the camera) and frames them with
// cameraHints.wide, the canonical confessional shot. "zoom" / "xcu" shots punch in from there.
import * as THREE from "three";
import { rng } from "../util/math.js";
import * as kitchen from "./kitchen.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, color, pos, parent, rot = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(rt, rb, h, color, pos, parent, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const floral = (base, petal, leaf, seed) => canvasTex(256, 256, (g, w, h) => {
  const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = r() * w, y = r() * h, s = 7 + r() * 7;
    g.fillStyle = leaf; g.beginPath(); g.ellipse(x + s, y + s * 0.4, s * 0.7, s * 0.35, 0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = petal; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.42, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#e9c46a"; g.beginPath(); g.arc(x, y, s * 0.3, 0, Math.PI * 2); g.fill();
  }
});
const tiled = (tex, rx, ry) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry); return tex; };

function lights(scene, { key = "#ffe7c4", keyI = 2.2, hemi = 1.3, fill = 0.7, bg = "#1d1a18" } = {}) {
  scene.add(new THREE.HemisphereLight("#fff4e6", "#a08a74", hemi));
  const k = new THREE.DirectionalLight(key, keyI); k.position.set(1.6, 3.2, 3.2); k.target.position.set(0, 0.8, 0);
  k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02;
  Object.assign(k.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 10 });
  scene.add(k, k.target);
  const f = new THREE.DirectionalLight("#d6e6ff", fill); f.position.set(-2.4, 1.8, 2.2); scene.add(f);
  scene.background = new THREE.Color(bg);
}

// ── sets ─────────────────────────────────────────────────────────────────────
function martin(room, scene) { // the family kitchen (kitchen.js), a chair turned to face the camera
  const k = kitchen.build(scene, { confessional: true });
  return { seat: k.seats.confessional, wide: k.cameraHints.confessional };
}

function sandra(room, scene) { // kitchen island, stool, a mug of tea she will not be offering you
  box(4.4, 3, 0.1, "#ead9a6", [0, 1.5, -1.25], room).castShadow = false;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) box(0.3, 0.15, 0.02, (i + j) % 2 ? "#f3ecdc" : "#e4dccb", [-0.9 + i * 0.31, 1.15 + j * 0.16, -1.19], room, [0, 0, 0], false);
  box(4.4, 0.92, 0.6, "#6f9a8d", [0, 0.46, -0.9], room); box(4.4, 0.05, 0.64, "#c9a06a", [0, 0.945, -0.9], room);
  box(0.6, 0.55, 0.3, "#6f9a8d", [1.3, 1.85, -1.05], room); box(0.6, 0.55, 0.3, "#6f9a8d", [-1.3, 1.85, -1.05], room);
  box(4.4, 0.04, 3, "#d9cbb0", [0, -0.02, 0.4], room).castShadow = false;
  const stool = new THREE.Group(); room.add(stool);
  cyl(0.2, 0.2, 0.05, "#3b3b3b", [0, 0.6, 0], stool); cyl(0.03, 0.03, 0.6, "#8a9096", [0, 0.3, 0], stool); cyl(0.18, 0.2, 0.03, "#8a9096", [0, 0.015, 0], stool);
  // the island, in front of her (top at 0.92): hides everything below the ribs, like every kitchen confessional
  box(1.5, 0.9, 0.62, "#efe8da", [0, 0.45, 0.55], room); box(1.6, 0.06, 0.72, "#c9c1b2", [0, 0.93, 0.55], room);
  const mug = new THREE.Group(); mug.position.set(0.32, 0.96, 0.42); room.add(mug);
  cyl(0.055, 0.05, 0.12, "#2f6f8f", [0, 0.06, 0], mug); cyl(0.047, 0.047, 0.01, "#8a5a32", [0, 0.115, 0], mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 10), M("#2f6f8f")); handle.position.set(0.065, 0.06, 0); mug.add(handle);
  const steam = M("#ffffff", { transparent: true, opacity: 0.35 });
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018 + i * 0.006, 0), steam); s.position.set(i * 0.01, 0.16 + i * 0.05, 0); mug.add(s); }
  const fruit = new THREE.Group(); fruit.position.set(-0.45, 0.96, 0.55); room.add(fruit);
  cyl(0.14, 0.09, 0.07, "#f7f5ef", [0, 0.035, 0], fruit);
  for (const [x, z, c] of [[0.03, 0.02, "#e0a23c"], [-0.05, -0.02, "#e0a23c"], [0.0, -0.05, "#7fae4c"]]) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), M(c)); f.position.set(x, 0.1, z); fruit.add(f); }
  lights(scene, { keyI: 2.4, hemi: 1.45 });
  return { seat: { position: new THREE.Vector3(0, 0.62, 0), rotationY: 0 },
    wide: { position: [0.15, 1.48, 2.0], look: [0.05, 1.22, 0], fov: 40 } };
}

function kevin(room, scene) { // white Audi on finance; he sits in it to feel important
  const grey = "#2b2d31", trim = "#3b3e44";
  box(1.0, 0.18, 0.62, grey, [0, 0.2, 0], room);                           // seat base
  box(0.62, 0.95, 0.16, grey, [0, 0.75, -0.36], room, [-0.18, 0, 0]);      // seat back
  box(0.3, 0.22, 0.12, grey, [0, 1.35, -0.47], room, [-0.18, 0, 0]);       // headrest
  box(0.24, 0.6, 0.6, trim, [-0.6, 0.45, -0.05], room);                     // centre console
  cyl(0.03, 0.03, 0.2, "#111", [-0.6, 0.85, 0.1], room, 8);                 // gearstick
  box(2.6, 1.8, 0.06, "#e9edf0", [1.15, 0.9, -0.3], room, [0, Math.PI / 2, 0]); // door (white bodywork)
  box(0.04, 0.55, 1.1, M("#a9d1ee", { transparent: true, opacity: 0.35 }), [1.1, 1.25, -0.1], room);   // side window
  box(2.6, 0.08, 1.6, "#1f2124", [0, 1.85, -0.2], room);                    // roof lining
  box(2.6, 0.05, 1.6, "#1c1d20", [0, 0.02, 0.2], room).castShadow = false; // footwell
  // steering wheel low in front (UK right-hand drive: wheel in front of the driver)
  const WX = 0.08, WY = 0.62, WZ = 0.5; // below his chin: the camera sits on the passenger-side dashboard
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), M("#121314"));
  wheel.position.set(WX, WY, WZ); wheel.rotation.set(-0.95, -0.25, 0); room.add(wheel);
  const hub = cyl(0.035, 0.035, 0.06, "#1a1a1a", [WX, WY, WZ], room, 8); hub.rotation.set(Math.PI / 2 - 0.95, -0.25, 0);
  const badge = new THREE.Group(); badge.position.set(WX, WY + 0.005, WZ + 0.02); badge.rotation.set(-0.95, -0.25, 0); room.add(badge);
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 14), M("#c9ced3")); r.position.x = (i - 1.5) * 0.026; badge.add(r); } // four rings
  // outside: a sunny cul-de-sac through the back window
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: "#bfe3ff" }));
  outside.position.set(0, 1.2, -1.2); room.add(outside);
  box(3, 0.6, 0.05, "#9bbf7a", [0, 0.55, -1.15], room, [0, 0, 0], false);
  box(0.9, 0.7, 0.05, "#c26a4a", [-0.7, 0.95, -1.12], room, [0, 0, 0], false); // a neighbour's house
  box(0.04, 0.9, 1.4, "#111", [-1.05, 1.2, -0.1], room);                    // B-pillar
  lights(scene, { keyI: 1.9, hemi: 1.15, bg: "#bfe3ff" });
  return { seat: { position: new THREE.Vector3(0, 0.29, 0), rotationY: 0 },
    wide: { position: [-0.62, 1.08, 1.75], look: [0.02, 0.9, 0], fov: 44 } };
}

function janet(room, scene) { // immaculate conservatory: white uPVC, cream cushions, an orchid she talks to more than Kevin
  const glass = M("#d9eef8", { transparent: true, opacity: 0.45 }), frame = "#f6f6f2";
  const back = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), new THREE.MeshBasicMaterial({ color: "#a9d68a" })); back.position.set(0, 1.4, -1.6); room.add(back);
  box(5, 1.1, 0.05, "#b8e0f5", [0, 2.5, -1.58], room, [0, 0, 0], false);           // sky over the garden
  for (let i = -3; i <= 3; i++) box(0.06, 2.3, 0.06, frame, [i * 0.62, 1.4, -1.1], room);
  box(4.4, 0.06, 0.08, frame, [0, 2.55, -1.1], room); box(4.4, 0.06, 0.08, frame, [0, 0.62, -1.1], room);
  box(4.4, 1.9, 0.02, glass, [0, 1.58, -1.12], room, [0, 0, 0], false);
  box(4.4, 0.62, 0.12, "#e8e2d4", [0, 0.31, -1.1], room);                         // dwarf wall
  for (let k = 0; k < 9; k++) box(0.45, 0.02, 3, k % 2 ? "#ece6da" : "#e2dccf", [-1.8 + k * 0.45, -0.01, 0.4], room, [0, 0, 0], false); // tiles
  const wick = "#c8a46e", chair = new THREE.Group(); chair.position.set(0, 0, -0.08); room.add(chair);
  box(0.8, 0.3, 0.66, wick, [0, 0.15, 0], chair); box(0.74, 0.1, 0.6, "#f2ead8", [0, 0.35, 0.02], chair);
  const backRest = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.75, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9), M(wick, { side: THREE.DoubleSide }));
  backRest.position.set(0, 0.68, 0.02); backRest.castShadow = true; chair.add(backRest);
  box(0.62, 0.5, 0.12, "#f2ead8", [0, 0.66, -0.24], chair, [-0.12, 0, 0]);
  const plant = (x, z, h) => { const p = new THREE.Group(); p.position.set(x, 0, z); room.add(p); cyl(0.14, 0.1, 0.24, "#f7f7f2", [0, 0.12, 0], p);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, h, 4), M(i % 2 ? "#4f8a4a" : "#6aa35a")); l.position.set((i - 2.5) * 0.03, 0.24 + h / 2, 0); l.rotation.z = (i - 2.5) * 0.18; p.add(l); } };
  plant(-1.05, -0.6, 0.7); plant(1.15, -0.7, 0.5);
  const side = new THREE.Group(); side.position.set(0.85, 0, 0.0); room.add(side);
  cyl(0.22, 0.22, 0.03, "#f6f6f2", [0, 0.55, 0], side); cyl(0.03, 0.03, 0.55, "#f6f6f2", [0, 0.27, 0], side);
  cyl(0.04, 0.035, 0.13, M("#e9edf0", { transparent: true, opacity: 0.6 }), [0.05, 0.63, 0], side); // a glass of something chilled
  const orchid = new THREE.Group(); orchid.position.set(-0.1, 0.57, 0.02); side.add(orchid);
  cyl(0.05, 0.04, 0.08, "#ffffff", [0, 0.04, 0], orchid);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.025, 0), M("#e9a6d2")); f.position.set(0.02 * i, 0.2 + i * 0.03, 0); orchid.add(f); }
  lights(scene, { keyI: 2.5, hemi: 1.6, key: "#fff6e6", fill: 0.9, bg: "#b8e0f5" });
  return { seat: { position: new THREE.Vector3(0, 0.4, 0), rotationY: 0 },
    wide: { position: [0.25, 1.2, 2.2], look: [0.05, 0.95, 0], fov: 40 } };
}

function doris(room, scene) { // the front-room window, from the street side: a net curtain twitching
  box(4.4, 3, 0.12, "#c9b9a2", [0, 1.5, 0.75], room, [0, 0, 0], false);       // house front (with a window hole below)
  // window frame around the hole the camera looks through
  const W = 1.5, H = 1.3, cy = 1.25;
  const wall = M("#b7a58c");
  box(4.4, 3 - (cy + H / 2), 0.14, wall, [0, (3 + cy + H / 2) / 2, 0.78], room); // above
  box(4.4, cy - H / 2, 0.14, wall, [0, (cy - H / 2) / 2, 0.78], room);           // below
  for (const s of [1, -1]) box((4.4 - W) / 2, H, 0.14, wall, [s * (W / 2 + (4.4 - W) / 4), cy, 0.78], room);
  for (const s of [1, -1]) box(0.06, H, 0.1, "#f6f6f2", [s * W / 2, cy, 0.8], room);
  box(W + 0.06, 0.06, 0.1, "#f6f6f2", [0, cy + H / 2, 0.8], room); box(W + 0.2, 0.08, 0.2, "#f6f6f2", [0, cy - H / 2, 0.84], room);
  // net curtain, pulled aside on her side
  const lace = new THREE.MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: 0.72, side: THREE.DoubleSide,
    map: tiled(canvasTex(64, 64, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 64); g.strokeStyle = "#d8d8d8"; g.lineWidth = 2; for (let i = 0; i < 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); } }), 6, 6) });
  const net = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.55, H * 0.95, 6, 1), lace); net.position.set(-W * 0.24, cy, 0.62); room.add(net);
  const bunch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, H * 0.95, 8), lace); bunch.position.set(W * 0.36, cy, 0.6); room.add(bunch);
  // her front room behind: dim, floral, a clock
  box(4.4, 3, 0.1, "#9c8a6e", [0, 1.5, -1.0], room).castShadow = false;
  box(4.4, 0.04, 2, "#6a4d36", [0, 0.0, -0.1], room).castShadow = false;
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12), M("#f7f3ea")); clock.rotation.x = Math.PI / 2; clock.position.set(0.55, 1.75, -0.94); room.add(clock);
  lights(scene, { keyI: 1.7, hemi: 1.0, bg: "#2a2420" });
  return { seat: { position: new THREE.Vector3(0, 0.45, 0), rotationY: 0 },
    wide: { position: [0.1, 1.25, 2.6], look: [0.0, 1.05, 0], fov: 34 } };
}

const SETS = { martin, sandra, kevin, janet, doris };
export const CONFESSIONAL_SETS = Object.keys(SETS);

export function build(scene, opts = {}) {
  const set = SETS[opts.set] ? opts.set : "martin";
  const room = new THREE.Group(); room.name = `env:confessional:${set}`; scene.add(room);
  const s = SETS[set](room, scene);
  scene.fog = null;
  return { root: room, seats: { confessional: s.seat }, props: {}, cameraHints: { wide: s.wide, inserts: {} } };
}
