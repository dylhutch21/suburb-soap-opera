// Front driveway of Martin and Sandra's semi, daytime: red-brick front with a white uPVC door and bay window, tarmac
// drive, low front wall and hedge, and Martin's battered silver Vauxhall Corsa parked side-on (passenger side to camera).
// Seats (standing): "driveLeft" (Martin) and "driveRight" (Sandra), in front of the car, turned towards each other.
// Options: { props: ["sockPhone"] } adds an insert corner: a phone half inside a grey sock on the Corsa's passenger
// seat (insert shot "sockPhone"). Fixed two-shot: cameraHints.wide.
import * as THREE from "three";
import { sock } from "../props/sock.js";
import { rng } from "../util/math.js";
import { smartphone } from "../props/phone.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, color, pos, parent, rot = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(rt, rb, h, color, pos, parent, rot = [0, 0, 0], seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
const brick = (rx, ry) => canvasTex(256, 256, (g, w, h) => {
  const r = rng(7); g.fillStyle = "#d9cfc0"; g.fillRect(0, 0, w, h); // mortar
  for (let y = 0, row = 0; y < h; y += 32, row++) for (let x = row % 2 ? -32 : 0; x < w; x += 64) {
    const k = r(); g.fillStyle = k < 0.33 ? "#a8553c" : k < 0.66 ? "#b5603f" : "#9a4a35"; g.fillRect(x + 3, y + 3, 58, 26);
  }
}, rx, ry);
const tarmac = (rx, ry) => canvasTex(256, 256, (g, w, h) => {
  const r = rng(3); g.fillStyle = "#5d5e62"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const v = 70 + r() * 40; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(r() * w, r() * h, 2, 2); }
}, rx, ry);

/** Martin's Corsa: small silver hatchback, a bit battered (scuffed bumper, odd-coloured door, rust spots). Front faces -x. */
function corsa(parent, pos) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const silver = M("#b9bec5"), silverDark = M("#9da3ab"), oddDoor = M("#aab1a3"), glass = M("#2d3a46", { flatShading: false }), black = M("#26282b"), rubber = M("#1d1d1f");
  const L = 2.9, W = 1.25;
  box(L, 0.46, W, silver, [0, 0.42, 0], g);                                        // lower body
  box(0.55, 0.16, W * 0.98, silver, [-L / 2 + 0.3, 0.71, 0], g, [0, 0, -0.18]);     // bonnet slope
  box(L * 0.62, 0.48, W * 0.9, silver, [0.18, 0.9, 0], g);                          // cabin
  box(0.3, 0.42, W * 0.9, silver, [-0.82, 0.88, 0], g, [0, 0, 0.55]);               // windscreen pillar
  // windows (passenger side faces +z) and windscreen
  box(0.78, 0.32, 0.02, glass, [-0.25, 0.94, W * 0.45 + 0.005], g, [0, 0, 0], false);
  box(0.62, 0.32, 0.02, glass, [0.6, 0.94, W * 0.45 + 0.005], g, [0, 0, 0], false);
  box(0.02, 0.3, W * 0.8, glass, [-0.93, 0.9, 0], g, [0, 0, 0.55], false);
  box(0.02, 0.36, W * 0.8, glass, [1.07, 0.92, 0], g, [0, 0, -0.18], false);
  box(0.76, 0.5, 0.02, oddDoor, [-0.25, 0.47, W / 2 + 0.005], g, [0, 0, 0], false); // front passenger door: replacement panel, not quite the same silver
  box(0.6, 0.5, 0.02, silver, [0.6, 0.47, W / 2 + 0.005], g, [0, 0, 0], false);
  for (const x of [-0.1, 0.72]) box(0.14, 0.03, 0.03, black, [x, 0.6, W / 2 + 0.02], g);   // door handles
  box(L + 0.06, 0.12, W + 0.04, black, [0, 0.24, 0], g);                              // bumpers/sills
  box(0.3, 0.05, 0.03, silverDark, [-L / 2 + 0.35, 0.3, W / 2 + 0.03], g, [0, 0, -0.25]); // scuffed, sagging corner of the bumper
  for (const [x, y] of [[0.95, 0.38], [1.1, 0.5], [-0.55, 0.3]]) box(0.06, 0.04, 0.01, "#8b4a2b", [x, y, W / 2 + 0.012], g, [0, 0, 0], false); // rust
  for (const s of [1, -1]) { // lights
    box(0.03, 0.1, 0.24, "#f4f1e3", [-L / 2 - 0.01, 0.55, s * 0.42], g);
    box(0.03, 0.14, 0.18, "#c0392b", [L / 2 + 0.01, 0.62, s * 0.45], g);
  }
  box(0.02, 0.1, 0.4, "#f2d23c", [L / 2 + 0.04, 0.42, 0], g);                         // rear plate (yellow)
  box(0.02, 0.1, 0.4, "#f7f5ee", [-L / 2 - 0.04, 0.38, 0], g);                        // front plate (white)
  box(0.05, 0.05, 0.14, black, [-0.62, 0.82, W / 2 + 0.06], g);                       // wing mirror
  for (const [x, z] of [[-0.95, 1], [0.95, 1], [-0.95, -1], [0.95, -1]]) {           // wheels
    cyl(0.27, 0.27, 0.2, rubber, [x, 0.27, z * (W / 2 - 0.06)], g, [Math.PI / 2, 0, 0], 14);
    cyl(0.16, 0.16, 0.21, silverDark, [x, 0.27, z * (W / 2 - 0.05)], g, [Math.PI / 2, 0, 0], 10);
  }
  return g;
}

/** Insert corner: the Corsa's passenger seat, a grey sock with a phone half inside it. */
function sockPhone(parent, at) {
  const g = new THREE.Group(); g.position.set(...at); parent.add(g);
  const fabric = canvasTex(128, 128, (c, w, h) => { const r = rng(5); c.fillStyle = "#4a4d55"; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = r() > 0.5 ? "#555963" : "#3f424a"; c.fillRect(r() * w, r() * h, 2, 2); } }, 2, 2);
  box(0.62, 0.12, 0.58, new THREE.MeshLambertMaterial({ map: fabric }), [0, 0, 0], g);         // seat cushion
  box(0.62, 0.7, 0.14, new THREE.MeshLambertMaterial({ map: fabric }), [0, 0.38, -0.32], g, [0.18, 0, 0]); // backrest
  box(0.06, 0.02, 0.5, "#c9c9c9", [0.27, 0.07, 0], g);                                          // piping
  box(0.3, 0.3, 0.9, "#2a2b2f", [0.5, 0.05, 0], g);                                             // centre console
  box(0.6, 0.2, 0.9, "#2a2b2f", [-0.5, -0.05, 0], g);                                           // door card
  const phone = smartphone(g, [0.02, 0.065, 0.03], { rotY: 0.5, screen: { type: "lock" } });  // face up, lock screen
  phone.scale.setScalar(1.15);
  // sock lying on its side, cuff over the phone's middle, the phone's top end poking out; leg runs along the phone
  const outer = new THREE.Group(); outer.position.set(0.02, 0.083, 0.03); outer.rotation.y = 0.5 - Math.PI / 2; g.add(outer);
  const lying = sock({ radius: 0.05, flat: 0.32, color: "#55585f", accent: "#33353a" }); lying.rotation.z = Math.PI / 2; outer.add(lying);
  const l = new THREE.PointLight("#fff3dc", 0.35, 2.5, 1.5); l.position.set(0.2, 0.8, 0.6); g.add(l);
  return g;
}

export function build(scene, opts = {}) {
  const o = { props: [], ...opts }, room = new THREE.Group(); room.name = "env:driveway"; scene.add(room);
  // ground: tarmac drive, pavement, lawn strip
  box(9, 0.04, 12, new THREE.MeshLambertMaterial({ map: tarmac(6, 8) }), [0, -0.02, 1.5], room).castShadow = false;
  box(9, 0.05, 1.2, "#c3c0b8", [0, 0, 5.6], room).castShadow = false;                     // pavement (behind the camera)
  box(1.4, 0.05, 5, "#7cb15b", [-3.6, 0, -0.4], room).castShadow = false;                 // lawn
  // house front
  const wall = new THREE.MeshLambertMaterial({ map: brick(8, 6) });
  box(9, 4.2, 0.2, wall, [0, 2.1, -3.0], room).castShadow = false;
  box(1.0, 2.05, 0.06, "#f7f7f4", [1.45, 1.03, -2.88], room);                             // uPVC door
  box(0.7, 0.7, 0.02, "#bcd6e8", [1.45, 1.45, -2.84], room, [0, 0, 0], false);             // door glass
  box(0.12, 0.04, 0.04, "#c8a64b", [1.82, 1.0, -2.83], room);                              // letterbox/handle
  box(2.2, 1.4, 0.3, "#f7f7f4", [-1.2, 1.55, -2.85], room);                                 // bay window frame
  for (const x of [-1.85, -1.2, -0.55]) box(0.56, 1.2, 0.02, "#bcd6e8", [x, 1.55, -2.69], room, [0, 0, 0], false);
  box(2.2, 0.12, 0.4, "#e8e4da", [-1.2, 0.8, -2.8], room);                                  // sill
  box(1.1, 0.08, 0.5, "#4b4f57", [1.45, 2.2, -2.75], room);                                 // porch canopy
  box(0.5, 0.75, 0.5, "#2f5f3a", [2.5, 0.38, -2.6], room);                                  // wheelie bin
  box(0.52, 0.06, 0.55, "#24492d", [2.5, 0.78, -2.6], room);
  // front wall and hedge
  box(9, 0.45, 0.25, wall, [0, 0.22, 5.0], room); // front wall (behind the camera, for reverse angles)
  for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), M("#4f8a3f")); h.position.set(-4.4 + i * 0.5, 0.55, 0.9); h.scale.set(1, 0.9, 0.7); room.add(h); }
  // the Corsa, side-on behind the two of them
  corsa(room, [0.1, 0, -1.35]);
  // lighting: overcast-bright British daytime
  scene.add(new THREE.HemisphereLight("#f4f7ff", "#8d8578", 1.45));
  const key = new THREE.DirectionalLight("#fff2dc", 2.0); key.position.set(3, 5, 4); key.target.position.set(0, 0.6, -0.8);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight("#d8e6ff", 0.7); fill.position.set(-3, 2.5, 3); scene.add(fill);
  scene.background = new THREE.Color("#b9d7ee");
  scene.fog = new THREE.Fog("#c9dcec", 9, 18);

  const stand = (x, rotY) => ({ position: new THREE.Vector3(x, STAND_Y, 0.15), rotationY: rotY, legs: "stand" });
  const seats = { driveLeft: stand(-0.42, 0.75), driveRight: stand(0.42, -0.75) };
  const props = {}, inserts = {};
  if (o.props.includes("sockPhone")) {
    const at = [30, 0.5, 0];
    props.sockPhone = sockPhone(room, at);
    inserts.sockPhone = { position: [at[0] + 0.18, at[1] + 0.72, at[2] + 0.62], look: [at[0] + 0.03, at[1] + 0.04, at[2] + 0.02], fov: 36 };
  }
  // fixed waist-up two-shot, car behind them
  return { root: room, seats, props, cameraHints: { wide: { position: [0.1, 1.25, 4.3], look: [0.05, 0.86, -0.45], fov: 40 }, inserts } };
}

export const STAND_Y = 0.6; // root (hips) height for a standing character
