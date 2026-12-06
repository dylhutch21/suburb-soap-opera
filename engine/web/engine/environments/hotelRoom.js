// Room 214 at the Premier Inn, inside (s1e07): Martin and Janet's lip-oil packing room. A purple headboard on a warm-grey wall,
// a double bed buried in shipping boxes, a table of generic lip-oil tubes on trays in the foreground, their TikTok LIVE
// setup (a phone on a stand and a ring light), drawn curtains, a warm bedside lamp.
// Seats (standing, a loose line in front of the bed): "left", "midLeft", "midRight", "right".
// Inserts: "tubes" (close on the table of lip oils).
import * as THREE from "three";
import { rng } from "../util/math.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, mat, pos, parent, rot = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === "string" ? M(mat) : mat); m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function build(scene, opts = {}) {
  const r = rng(707), room = new THREE.Group(); room.name = "env:hotelRoom"; scene.add(room);
  const BZ = -2.4, W = 3.8, H = 2.5;
  // carpet (the corridor's purple, plainer in the room), walls, purple headboard panel
  const carpet = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#5a5f6a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? "#50555f" : "#656a75"; g.fillRect(r() * w, r() * h, 2, 2); } }, 6, 6);
  box(10, 0.04, 9, new THREE.MeshLambertMaterial({ map: carpet }), [0, -0.02, 0], room, [0, 0, 0], false);
  const wall = M("#ebe5db");
  box(W, H, 0.12, wall, [0, H / 2, BZ], room, [0, 0, 0], false);
  for (const s of [-1, 1]) box(0.12, H, 6, wall, [s * W / 2, H / 2, BZ + 3], room, [0, 0, 0], false);
  { // ceiling: off-white, painted shading (a lit ceiling goes dark from below): brightest over the room's light, falling
  // off towards the walls and corners, a soft dark band where it meets each wall, and a recessed downlight
  const shade = canvasTex(512, 512, (g, w, h) => { // u = x across the room, v = z (top of the canvas = back wall)
    g.fillStyle = "#a9a298"; g.fillRect(0, 0, w, h);
    const pool = g.createRadialGradient(w * 0.5, h * 0.3, 10, w * 0.5, h * 0.3, w * 0.62);
    pool.addColorStop(0, "#d8d2c8"); pool.addColorStop(0.55, "#c2bbb0"); pool.addColorStop(1, "rgba(169,162,152,0)");
    g.fillStyle = pool; g.fillRect(0, 0, w, h);
    for (const [x0, y0, x1, y1] of [[0, 0, 40, 0], [w, 0, w - 40, 0], [0, 0, 0, 40]]) { // shadow where the ceiling meets the side and back walls
      const e = g.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, "rgba(90,84,76,0.45)"); e.addColorStop(1, "rgba(90,84,76,0)"); g.fillStyle = e; g.fillRect(0, 0, w, h); }
    const lamp = g.createRadialGradient(w * 0.5, h * 0.3, 2, w * 0.5, h * 0.3, 26); lamp.addColorStop(0, "#fffaf0"); lamp.addColorStop(0.4, "#f4ecdc"); lamp.addColorStop(1, "rgba(244,236,220,0)");
    g.fillStyle = lamp; g.fillRect(0, 0, w, h);
  });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, 6), new THREE.MeshBasicMaterial({ map: shade }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, BZ + 3); room.add(ceil); }
  box(1.9, H - 0.02, 0.04, "#b9b2a8", [0.75, H / 2, BZ + 0.08], room, [0, 0, 0], false);          // warm-grey feature panel
  // the double bed (back right) with a padded headboard, white duvet, purple throw, and boxes all over it
  box(1.55, 0.9, 0.1, "#5c3e8c", [0.75, 0.95, BZ + 0.14], room);
  box(1.5, 0.35, 1.6, "#3a3140", [0.75, 0.18, BZ + 0.98], room);
  box(1.52, 0.16, 1.57, "#f6f4f0", [0.75, 0.43, BZ + 0.99], room);
  box(1.54, 0.04, 0.45, "#6a4aa0", [0.75, 0.52, BZ + 1.5], room);
  for (const x of [0.38, 1.12]) box(0.48, 0.12, 0.3, "#ffffff", [x, 0.56, BZ + 0.4], room);
  // stock: shipping boxes stacked on the floor, more on the bed (some open)
  const card = ["#b08452", "#a77b4a", "#b88d5b", "#9f7444"].map((c) => M(c)), tape = M("#d9c39a");
  const carton = (x, y, z, ry, w = 0.42, h = 0.3, d = 0.34) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), card[Math.floor(r() * card.length)]); b.position.set(x, y + h / 2, z); b.rotation.y = ry;
    b.castShadow = b.receiveShadow = true; room.add(b);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, d + 0.004), tape); t.position.y = h / 2 + 0.002; b.add(t); return b;
  };
  for (let row = 0; row < 4; row++) for (const [x, z] of [[-1.45, BZ + 0.35], [-1.0, BZ + 0.35], [-1.45, BZ + 0.75]]) if (row < 3 || r() > 0.4) carton(x + (r() - 0.5) * 0.04, row * 0.305, z, (r() - 0.5) * 0.12);
  for (const [x, z] of [[0.35, BZ + 1.0], [0.85, BZ + 1.15], [1.2, BZ + 0.85], [0.6, BZ + 1.4]]) carton(x, 0.51, z, (r() - 0.5) * 0.5, 0.36, 0.24, 0.3);
  carton(0.85, 0.75, BZ + 1.15, 0.2, 0.34, 0.22, 0.28);
  // drawn curtains on the left of the back wall, a sliver of night between them
  box(0.5, 1.6, 0.02, "#0e1428", [-0.55, 1.4, BZ + 0.07], room, [0, 0, 0], false);
  for (const x of [-0.92, -0.2]) box(0.55, 1.95, 0.08, "#8d8a86", [x, 1.3, BZ + 0.12], room);
  // bedside lamp, right of the bed
  box(0.4, 0.5, 0.4, "#6e5a48", [1.75 - 0.02, 0.25, BZ + 0.4], room);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: "#ffe2b0", side: THREE.DoubleSide })); shade.position.set(1.73, 0.83, BZ + 0.4); room.add(shade);
  // the table of lip oils, front left (hotel desk pulled out): trays of tubes in rows, a packing tape gun, mailer bags
  const table = new THREE.Group(); table.position.set(-1.2, 0, 1.15); table.rotation.y = 0.25; room.add(table);
  box(1.1, 0.05, 0.6, "#7a5a3e", [0, 0.72, 0], table);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.04, 0.7, 0.04, "#5b4330", [sx * 0.5, 0.35, sz * 0.25], table);
  const oils = ["#ff7aa8", "#e8406b", "#c97b6a", "#9c2f5a", "#f2a38a", "#ff9ec7"].map((c) => new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.88 }));
  const caps = [M("#d7b25a"), M("#1c1c1e"), M("#f2f2f2")], tray = M("#ece6f3");
  for (const [tx, tz] of [[-0.28, -0.08], [0.18, -0.12], [-0.05, 0.16]]) {
    const t = new THREE.Group(); t.position.set(tx, 0.745, tz); t.rotation.y = (r() - 0.5) * 0.3; table.add(t);
    box(0.36, 0.02, 0.24, tray, [0, 0, 0], t);
    const oil = oils[Math.floor(r() * oils.length)], cap = caps[Math.floor(r() * caps.length)];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 8), oil); tube.position.set(-0.14 + i * 0.056, 0.045, -0.08 + j * 0.054); tube.castShadow = true; t.add(tube);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.04, 8), cap); c.position.set(tube.position.x, 0.1, tube.position.z); t.add(c);
    }
  }
  for (let i = 0; i < 7; i++) { // loose tubes lying on the table
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.11, 8), oils[i % oils.length]); tube.rotation.set(Math.PI / 2, 0, r() * 3); tube.position.set(0.3 + r() * 0.18, 0.765, -0.15 + r() * 0.3); table.add(tube);
  }
  box(0.22, 0.01, 0.3, "#d9d2e8", [0.4, 0.75, 0.1], table, [0, 0.3, 0]); box(0.22, 0.01, 0.3, "#c6bddb", [0.42, 0.76, 0.12], table, [0, 0.1, 0]); // mailer bags
  // TikTok LIVE corner, front right: phone on a stand facing the bed, ring light behind it
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 28), new THREE.MeshBasicMaterial({ color: "#fffaf0" })); ring.position.set(1.4, 1.45, 0.5); ring.rotation.y = 2.6; room.add(ring);
  box(0.025, 1.3, 0.025, "#222", [1.4, 0.65, 0.5], room);
  box(0.08, 0.15, 0.012, "#111", [1.36, 1.45, 0.44], room, [0, 2.6, 0]);
  for (const a of [0, 2.1, 4.2]) box(0.02, 0.02, 0.4, "#222", [1.4 + Math.sin(a) * 0.15, 0.03, 0.5 + Math.cos(a) * 0.15], room, [0, a, 0]);
  // lighting: warm room light, the lamp, a cool cast from the ring light
  scene.add(new THREE.HemisphereLight("#fff2e4", "#7a746c", 1.3));
  const key = new THREE.DirectionalLight("#fff0da", 1.5); key.position.set(-1.6, 6, 4); key.target.position.set(0, 0.8, -1);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(key, key.target);
  const lamp = new THREE.PointLight("#ffcf8a", 1.4, 3.5, 1.4); lamp.position.set(1.73, 0.95, BZ + 0.45); room.add(lamp);
  const ringLight = new THREE.PointLight("#f4f8ff", 0.9, 3.5, 1.4); ringLight.position.set(1.3, 1.45, 0.35); room.add(ringLight);
  scene.background = new THREE.Color("#2a2724");

  const stand = (x, z, rotY) => ({ position: new THREE.Vector3(x, 0.6, z), rotationY: rotY, legs: "stand", floor: 0 });
  return {
    root: room,
    seats: { left: stand(-0.8, 0.25, 0.4), midLeft: stand(-0.28, -0.05, 0.15), midRight: stand(0.3, 0.05, -0.2), right: stand(0.85, 0.3, -0.45) },
    props: {},
    cameraHints: {
      closeSide: 0.3,
      wide: { position: [0, 1.45, 4.8], look: [0, 1.0, -0.4], fov: 44 },
      inserts: { tubes: { position: [-0.8, 1.15, 1.85], look: [-1.23, 0.76, 1.12], fov: 36 } },
    },
  };
}
