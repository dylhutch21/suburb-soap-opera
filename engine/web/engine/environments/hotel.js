// Budget hotel entrance, Swindon: rendered facade, purple sign band reading PREMIER INN (name only, no logo),
// open sliding glass doors under a canopy, a lit lobby behind, pavement, bollards and planters.
// Used for Doris's long-lens photos (s1e03). Seats: "standLeft", "standRight" (standing, feet on the pavement).
//   options: { turn: 0.6 } how far the two stand turned towards each other (default 0.12, nearly to camera)
//            { night: true } night: dim sky, orange streetlamp, lit lobby and canopy downlights, some rooms lit (s1e04)
import * as THREE from "three";
import { rng } from "../util/math.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, mat, pos, parent, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === "string" ? M(mat) : mat); m.position.set(...pos);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function build(scene, opts = {}) {
  const o = { night: false, ...opts }, r = rng(31), room = new THREE.Group(); room.name = "env:hotel"; scene.add(room);
  const FZ = -1.6; // facade line
  // pavement: grey slabs with joints
  const slabs = canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = "#b9b6b0"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? "#aeaba5" : "#c4c1bb"; g.fillRect(r() * W, r() * H, 2, 2); }
    g.strokeStyle = "#8f8c86"; g.lineWidth = 3; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(0, (i * H) / 2); g.lineTo(W, (i * H) / 2); g.stroke(); g.beginPath(); g.moveTo((i * W) / 2, 0); g.lineTo((i * W) / 2, H); g.stroke(); }
  }, 14, 8);
  box(20, 0.04, 12, new THREE.MeshLambertMaterial({ map: slabs }), [0, -0.02, 3], room, false);
  // facade: pale render with a darker plinth, upper-floor windows
  const wall = "#e7e2d8";
  for (const s of [-1, 1]) {                                                               // wall either side of the doorway
    box(8.8, 7, 0.3, wall, [s * 5.6, 3.5, FZ - 0.15], room);
    box(8.8, 0.5, 0.34, "#8d8a85", [s * 5.6, 0.25, FZ - 0.13], room);
  }
  box(2.4, 4.6, 0.3, wall, [0, 4.7, FZ - 0.15], room);                                     // over the doorway
  const winLit = new THREE.MeshBasicMaterial({ color: "#f0c27a" });
  for (const x of [-6.6, -4.4, 4.4, 6.6, -2.2, 2.2]) for (const y of [3.9, 5.7]) {
    box(1.2, 1.1, 0.08, o.night && r() > 0.45 ? winLit : "#2c3442", [x, y, FZ + 0.02], room, false); // at night some rooms are lit
    box(1.34, 0.08, 0.14, "#f2efe8", [x, y - 0.6, FZ + 0.05], room, false);
  }
  for (const x of [-4.4, 4.4, -6.6, 6.6]) box(1.4, 1.5, 0.08, "#2c3442", [x, 1.45, FZ + 0.02], room, false); // ground-floor windows
  // sign band: deep purple with white lettering
  const signTex = canvasTex(1024, 160, (g, W, H) => {
    g.fillStyle = "#3d2a6e"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#ffffff"; g.font = "bold 96px Helvetica, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("PREMIER INN", W / 2, H / 2 + 4);
  });
  { const plain = new THREE.MeshBasicMaterial({ color: "#3d2a6e" }), face = new THREE.MeshBasicMaterial({ map: signTex });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.66, 0.16), [plain, plain, plain, plain, face, plain]); // lettering on the front face only
    sign.position.set(0, 3.55, FZ + 0.12); room.add(sign); }
  // entrance: canopy on two posts, open sliding doors, warm lobby
  box(3.4, 0.14, 1.6, "#3d2a6e", [0, 2.62, FZ + 0.75], room);
  for (const x of [-1.6, 1.6]) box(0.09, 2.6, 0.09, "#55565c", [x, 1.3, FZ + 1.45], room);
  for (const s of [-1, 1]) box(0.08, 2.4, 0.34, "#1d1f24", [s * 1.16, 1.2, FZ - 0.15], room, false); // door frame
  box(2.4, 0.1, 0.34, "#1d1f24", [0, 2.35, FZ - 0.15], room, false);
  const lobby = new THREE.Group(); lobby.position.set(0, 0, FZ - 0.05); room.add(lobby);
  box(2.2, 2.25, 0.05, new THREE.MeshBasicMaterial({ color: "#e9c890" }), [0, 1.13, -1.6], lobby, false); // lit back wall
  box(2.2, 0.04, 1.6, "#9c8a74", [0, 0.01, -0.8], lobby, false);
  box(2.3, 0.06, 1.7, new THREE.MeshBasicMaterial({ color: "#d6c3a0" }), [0, 2.32, -0.8], lobby, false); // lobby ceiling
  box(0.9, 0.95, 0.4, "#4b3a6a", [0.5, 0.48, -1.2], lobby);                                 // reception desk
  for (const s of [-1, 1]) {
    box(0.06, 2.3, 1.6, "#d8d0c2", [s * 1.12, 1.15, -0.8], lobby, false);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.03), new THREE.MeshLambertMaterial({ color: "#a9c4cf", transparent: true, opacity: 0.35 }));
    glass.position.set(s * 1.55, 1.08, FZ + 0.06); room.add(glass);                         // door leaves slid open
    box(1.08, 0.06, 0.05, "#55565c", [s * 1.55, 2.18, FZ + 0.06], room, false);
  }
  const lobbyLight = new THREE.PointLight("#ffd9a0", 2.2, 5, 1.5); lobbyLight.position.set(0, 2.0, FZ - 0.9); room.add(lobbyLight);
  // street furniture
  for (const x of [-2.6, 2.6]) {
    box(0.9, 0.5, 0.5, "#6e6a64", [x, 0.25, FZ + 0.5], room);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), M("#4f7d3a")); bush.position.set(x, 0.72, FZ + 0.5); bush.castShadow = true; room.add(bush);
  }
  for (const x of [-1.9, 1.9]) box(0.14, 0.85, 0.14, "#2b2c30", [x, 0.42, 0.6], room);
  // lighting: overcast afternoon, or night (dim blue sky, an orange streetlamp, the lobby and canopy lights doing the work)
  scene.add(o.night ? new THREE.HemisphereLight("#4a5a8a", "#1a1a24", 0.9) : new THREE.HemisphereLight("#eef3ff", "#9a958c", 1.5));
  if (o.night) {
    const canopy = new THREE.PointLight("#ffe2b0", 3.2, 6, 1.0); canopy.position.set(0, 2.3, FZ + 2.2); room.add(canopy); // downlight under the canopy: faces stay readable
    for (const x of [-1.2, 1.2]) { const spot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), new THREE.MeshBasicMaterial({ color: "#fff1d0" })); spot.rotation.x = Math.PI / 2; spot.position.set(x, 2.545, FZ + 1.1); room.add(spot); }
  }
  const key = o.night ? new THREE.DirectionalLight("#ffb86a", 1.1) : new THREE.DirectionalLight("#fff3dd", 1.9); key.position.set(-2.5, 7, 4); key.target.position.set(0, 0.6, -0.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  scene.add(key, key.target);
  scene.background = new THREE.Color(o.night ? "#1a2240" : "#c9d3dd");
  scene.fog = new THREE.Fog(o.night ? "#1a2240" : "#c9d3dd", 12, 24);

  const stand = (x, rotY) => ({ position: new THREE.Vector3(x, 0.6, -0.35), rotationY: rotY, legs: "stand", floor: 0 });
  return {
    root: room,
    seats: { standLeft: stand(-0.34, o.turn ?? 0.12), standRight: stand(0.34, -(o.turn ?? 0.12)) },
    props: {},
    cameraHints: { wide: { position: [0.25, 1.45, 5.4], look: [0, 1.6, -1.5], fov: 40 } },
  };
}
