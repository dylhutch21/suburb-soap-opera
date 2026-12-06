// Front driveway of Martin and Sandra's semi, daytime: red-brick front with a white uPVC door and bay window, tarmac
// drive, low front wall and hedge, and Martin's battered silver Vauxhall Corsa parked side-on (passenger side to camera).
// Seats (standing): "driveLeft" (Martin) and "driveRight" (Sandra), in front of the car, turned towards each other.
// Options: { props: ["sockPhone"] } adds an insert corner: a phone half inside a grey sock on the Corsa's passenger
// seat (insert shot "sockPhone"). Fixed two-shot: cameraHints.wide.
//   { house: "kevin" }  Kevin and Janet's house next door instead (darker brick, mirrored front, anthracite composite door)
//   { car: "corsa" (default) | "audi" (Kevin's white Audi) | "none" }  carColors: { body: "#…" } recolours the Audi model
//   { night: true }     after dark: moonlight, porch light, lamplit bay window, a streetlamp behind the camera
//   { scooter: true }   Doris's mobility scooter at the left mark; seat "scooter" (Doris sits on it)
//   { door: "open" }    the front door swung open into a lit hallway (stairs, coats). Doorstep seats: "doorIn" (in the
//                       doorway, nearest the path), "doorBeside" (beside them, just inside), "doorstep" (a caller on the
//                       path, to one side, facing the door). The wide becomes a doorstep shot. Use with { car: "none" }.
//   { crowd: true }     with door "open": "stepNear", "stepMid", "stepFar" and "caller": a shallow arc out front, and a wider wide.
import * as THREE from "three";
import { sock } from "../props/sock.js";
import { scooter } from "../props/scooter.js";
import { rng } from "../util/math.js";
import { smartphone } from "../props/phone.js";
import { model } from "../util/models.js";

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
const BRICK = { martin: { mortar: "#d9cfc0", bricks: ["#a8553c", "#b5603f", "#9a4a35"] }, kevin: { mortar: "#b9afa2", bricks: ["#6f3328", "#7b3a2d", "#622c23"] } };
const brick = (rx, ry, house = "martin") => canvasTex(256, 256, (g, w, h) => {
  const r = rng(7), p = BRICK[house] || BRICK.martin; g.fillStyle = p.mortar; g.fillRect(0, 0, w, h); // mortar
  for (let y = 0, row = 0; y < h; y += 32, row++) for (let x = row % 2 ? -32 : 0; x < w; x += 64) {
    const k = r(); g.fillStyle = k < 0.33 ? p.bricks[0] : k < 0.66 ? p.bricks[1] : p.bricks[2]; g.fillRect(x + 3, y + 3, 58, 26);
  }
}, rx, ry);
const tarmac = (rx, ry) => canvasTex(256, 256, (g, w, h) => {
  const r = rng(3); g.fillStyle = "#5d5e62"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const v = 70 + r() * 40; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(r() * w, r() * h, 2, 2); }
}, rx, ry);

/** Martin's Corsa: small silver hatchback, a bit battered (scuffed bumper, odd-coloured door, rust spots). Front faces -x. */
function corsa(parent, pos) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const built = model("corsa"); if (built) { g.add(built); return g; } // Blender build (src/blender/corsa.py), same footprint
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

/** Kevin's white Audi A3-style hatchback on finance: clean, glossy, low and sleek, black grille, no badges. Front faces -x. */
function audi(parent, pos, colors) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const built = model("audi", { colors }); if (built) { g.add(built); return g; }   // Blender build (src/blender/audi.py), same footprint
  const white = M("#f2f3f5", { flatShading: false }), whiteShade = M("#dfe1e5"), glass = M("#1f2a35", { flatShading: false }), black = M("#141518"), rubber = M("#1d1d1f"), alloy = M("#c3c7cc");
  const L = 3.1, W = 1.3;
  box(L, 0.44, W, white, [0, 0.42, 0], g);                                          // lower body
  box(0.7, 0.14, W * 0.98, white, [-L / 2 + 0.38, 0.68, 0], g, [0, 0, -0.12]);      // long low bonnet
  box(L * 0.55, 0.42, W * 0.88, white, [0.3, 0.86, 0], g);                          // cabin
  box(0.42, 0.4, W * 0.88, white, [-0.6, 0.84, 0], g, [0, 0, 0.75]);               // raked windscreen pillar
  box(0.36, 0.38, W * 0.88, white, [1.18, 0.84, 0], g, [0, 0, -0.5]);              // sloping hatch
  box(0.85, 0.28, 0.02, glass, [-0.05, 0.9, W * 0.44 + 0.005], g, [0, 0, 0], false); // side glass (camera side +z)
  box(0.62, 0.26, 0.02, glass, [0.78, 0.9, W * 0.44 + 0.005], g, [0, 0, 0], false);
  box(0.02, 0.3, W * 0.8, glass, [-0.74, 0.85, 0], g, [0, 0, 0.75], false);
  box(0.03, 0.05, W * 0.9, black, [-L / 2 - 0.01, 0.42, 0], g);                     // grille bar
  box(0.03, 0.22, 0.5, black, [-L / 2 - 0.01, 0.38, 0], g);                         // big single-frame grille
  for (const s of [1, -1]) {
    box(0.03, 0.06, 0.3, M("#e9f3ff"), [-L / 2 - 0.01, 0.56, s * 0.42], g);         // slim LED headlights
    box(0.03, 0.07, 0.26, M("#b3202a"), [L / 2 + 0.01, 0.62, s * 0.44], g);
  }
  box(L - 0.4, 0.015, 0.02, whiteShade, [0, 0.6, W / 2 + 0.006], g, [0, 0, 0], false); // shoulder crease
  for (const x of [-0.05, 0.72]) box(0.16, 0.03, 0.03, whiteShade, [x, 0.62, W / 2 + 0.02], g); // door handles
  box(L + 0.04, 0.1, W + 0.03, M("#2a2b2e"), [0, 0.2, 0], g);                       // sills
  for (const [x, z] of [[-1.0, 1], [1.0, 1], [-1.0, -1], [1.0, -1]]) {
    cyl(0.29, 0.29, 0.21, rubber, [x, 0.29, z * (W / 2 - 0.06)], g, [Math.PI / 2, 0, 0], 16);
    cyl(0.2, 0.2, 0.22, alloy, [x, 0.29, z * (W / 2 - 0.05)], g, [Math.PI / 2, 0, 0], 10);
  }
  return g;
}

/** Front lawn: a mown, striped grass texture on the ground plus thousands of short 3D blades (one instanced mesh,
 * seeded so every render is identical), and a stone edging strip where it meets the drive. */
function lawn(parent, [x, y, z], w, d) {
  const tex = canvasTex(256, 256, (g, W, H) => {
    const r = rng(11); g.fillStyle = "#5f9a43"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "rgba(255,255,220,0.07)" : "rgba(0,40,0,0.06)"; g.fillRect(0, (i * H) / 4, W, H / 4); } // mowing stripes
    for (let i = 0; i < 5000; i++) { const v = r(); g.fillStyle = v < 0.33 ? "#4f8a37" : v < 0.66 ? "#6fae4d" : "#7fbf58"; g.fillRect(r() * W, r() * H, 1.5, 3); }
  }, w * 1.2, d * 1.2);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), new THREE.MeshLambertMaterial({ map: tex })); ground.position.set(x, y + 0.0, z); ground.receiveShadow = true; parent.add(ground);
  box(0.08, 0.05, d, "#b8b2a6", [x + w / 2 + 0.04, 0.01, z], parent);                      // edging stones along the drive
  // blades: a thin tapered triangle, randomly placed, turned, leaned and tinted
  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute([-0.006, 0, 0, 0.006, 0, 0, 0, 1, 0], 3)); blade.computeVertexNormals();
  const N = 14000, mesh = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), N), r = rng(23);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const h = 0.035 + r() * 0.05;
    e.set((r() - 0.5) * 0.6, r() * Math.PI * 2, (r() - 0.5) * 0.6); q.setFromEuler(e);
    m.compose(new THREE.Vector3(x + (r() - 0.5) * w * 0.97, y + 0.014, z + (r() - 0.5) * d * 0.98), q, new THREE.Vector3(1 + r(), h, 1));
    mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHSL(0.27 + r() * 0.05, 0.45 + r() * 0.15, 0.32 + r() * 0.14));
  }
  mesh.receiveShadow = true; parent.add(mesh);
  return ground;
}

export function build(scene, opts = {}) {
  const o = { props: [], ...opts }, room = new THREE.Group(); room.name = "env:driveway"; scene.add(room);
  // ground: tarmac drive, pavement, lawn strip
  box(26, 0.04, 14, new THREE.MeshLambertMaterial({ map: tarmac(17, 9) }), [0, -0.02, 1.5], room).castShadow = false; // reaches the side walls
  box(9, 0.05, 1.2, "#c3c0b8", [0, 0, 5.6], room).castShadow = false;                     // pavement (behind the camera)
  lawn(room, [-3.95, 0, 0.05], 2.3, 5.9);                                                // front lawn: mown-grass texture + 3D blades
  // house front
  const kevin = o.house === "kevin", front = new THREE.Group(); room.add(front);
  const wall = new THREE.MeshLambertMaterial({ map: brick(8, 6, kevin ? "kevin" : "martin") }); // Kevin's: darker brick
  const open = o.door === "open", h = kevin ? -1 : 1, dx = 1.45 * h; // h: which way the house is mirrored; dx: the door's x
  if (!open) box(26, 4.6, 0.2, wall, [0, 2.3, -3.0], room).castShadow = false;                    // house front (wide, so angled close-ups never run off its end)
  else { // the front with a doorway cut in it, the brick scaled to match the whole wall
    const piece = (x0, x1, y0, y1) => box(x1 - x0, y1 - y0, 0.2, new THREE.MeshLambertMaterial({ map: brick(8 * (x1 - x0) / 26, 6 * (y1 - y0) / 4.6, kevin ? "kevin" : "martin") }), [(x0 + x1) / 2, (y0 + y1) / 2, -3.0], room).castShadow = false;
    piece(-13, dx - 0.5, 0, 4.6); piece(dx + 0.5, 13, 0, 4.6); piece(dx - 0.5, dx + 0.5, 2.05, 4.6);
    // the hall: warm cream walls, oak floor, stairs up one side, coats on hooks, a runner, a warm ceiling light
    const hall = M("#eadfcd"), X = (v) => dx + v * -h; // X: offsets measured away from the hinge side
    box(1.5, 0.04, 2.2, "#7c6350", [dx, 0.0, -4.1], room, [0, 0, 0], false);
    box(0.5, 0.01, 1.8, "#8e2f3a", [X(0.05), 0.025, -4.0], room, [0, 0, 0], false);
    for (const sx of [-1, 1]) box(0.08, 2.5, 2.2, hall, [dx + sx * 0.72, 1.25, -4.1], room, [0, 0, 0], false);
    box(1.5, 2.5, 0.08, hall, [dx, 1.25, -5.2], room, [0, 0, 0], false);
    box(1.5, 0.06, 2.2, "#f4eee4", [dx, 2.5, -4.1], room, [0, 0, 0], false);
    for (let i = 0; i < 9; i++) box(0.62, 0.2, 0.26, i % 2 ? "#e9e3d8" : "#efe9de", [X(0.36), 0.1 + i * 0.2, -3.75 - i * 0.18], room, [0, 0, 0], false); // stairs
    box(0.05, 0.95, 0.05, "#5a4232", [X(0.06), 0.47, -3.72], room);                                                        // newel post
    for (const [z, c] of [[-4.4, "#3d4a5c"], [-4.62, "#a8553c"]]) box(0.06, 0.5, 0.2, c, [X(-0.66), 1.45, z], room);    // coats on hooks
    const lamp = new THREE.PointLight("#ffd9a0", 2.6, 5, 1.4); lamp.position.set(dx, 2.2, -3.9); room.add(lamp);
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff0cf" })); shade.position.set(dx, 2.32, -4.0); room.add(shade);
    const spill = new THREE.PointLight("#ffd7a3", 2.2, 3.6, 1.3); spill.position.set(dx + 0.2 * -h, 1.75, -2.55); room.add(spill); // hall light spilling out onto the step (lights the caller's face)
  }
  // the roof: grey concrete tiles pitched back from the top of the front wall, a ridge and a chimney (seen only in wide, high shots)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(26, 0.12, 3.4), M(kevin ? "#4a4c52" : "#5a524c")); roof.position.set(0, 5.75, -4.2); roof.rotation.x = 0.72; roof.receiveShadow = true; room.add(roof);
  box(26, 0.1, 0.3, "#3f3a36", [0, 4.62, -2.95], room, [0, 0, 0], false);                                 // fascia
  box(0.7, 1.2, 0.7, new THREE.MeshLambertMaterial({ map: brick(0.4, 0.6, kevin ? "kevin" : "martin") }), [kevin ? 2.4 : -2.4, 6.6, -4.8], room); // chimney stack
  // the neighbouring semis' side walls either side of the drive: brick behind every camera angle, never open sky
  const side = new THREE.MeshLambertMaterial({ map: brick(8, 5, kevin ? "kevin" : "martin") });
  for (const sx of [-1, 1]) {
    box(0.2, 5.2, 9, side, [sx * 5.2, 2.6, 1.4], room).castShadow = false;
    box(0.08, 4.8, 0.08, "#2b2d30", [sx * 5.08, 2.4, -1.2], room);                   // downpipe
    box(0.05, 0.9, 0.7, "#bcd6e8", [sx * 5.08, 1.6, 2.2], room, [0, 0, 0], false);   // small side window
  }
  if (kevin) front.scale.x = -1; // next door: the same semi, mirrored
  if (open) { // the door leaf swung into the hall, hinged on the side away from the bay window
    const hinge = new THREE.Group(); hinge.position.set(1.95, 0, -2.95); hinge.rotation.y = -1.45; front.add(hinge);
    box(1.0, 2.05, 0.06, kevin ? "#3c4047" : "#f7f7f4", [-0.5, 1.03, 0], hinge);
    box(0.12, 0.04, 0.04, kevin ? "#c9ccd1" : "#c8a64b", [-0.86, 1.0, 0.05], hinge);
  } else box(1.0, 2.05, 0.06, kevin ? "#3c4047" : "#f7f7f4", [1.45, 1.03, -2.88], front);        // door: white uPVC (Martin) / anthracite composite (Kevin)
  if (open) {} else if (kevin) for (const y of [0.7, 1.05, 1.4, 1.75]) box(0.08, 0.16, 0.02, "#bcd6e8", [1.45, y, -2.84], front, [0, 0, 0], false); // slim glazing strip
  else box(0.7, 0.7, 0.02, "#bcd6e8", [1.45, 1.45, -2.84], front, [0, 0, 0], false);      // door glass
  if (!open) box(0.12, 0.04, 0.04, kevin ? "#c9ccd1" : "#c8a64b", [1.82, 1.0, -2.83], front);                     // letterbox/handle
  box(2.2, 1.4, 0.3, "#f7f7f4", [-1.2, 1.55, -2.85], front);                                 // bay window frame
  for (const x of [-1.85, -1.2, -0.55]) box(0.56, 1.2, 0.02, "#bcd6e8", [x, 1.55, -2.69], front, [0, 0, 0], false);
  box(2.2, 0.12, 0.4, "#e8e4da", [-1.2, 0.8, -2.8], front);                                  // sill
  box(1.1, 0.08, 0.5, "#4b4f57", [1.45, 2.2, -2.75], front);                                 // porch canopy
  box(0.5, 0.75, 0.5, "#2f5f3a", [2.5, 0.38, -2.6], front);                                  // wheelie bin
  box(0.52, 0.06, 0.55, "#24492d", [2.5, 0.78, -2.6], front);
  // front wall and hedge
  box(9, 0.45, 0.25, wall, [0, 0.22, 5.0], room); // front wall (behind the camera, for reverse angles)
  for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), M("#4f8a3f")); h.position.set(-4.4 + i * 0.5, 0.55, 0.9); h.scale.set(1, 0.9, 0.7); room.add(h); }
  // the Corsa, side-on behind the two of them
  const car = o.car || "corsa";
  if (car === "corsa") corsa(room, [0.1, 0, -1.35]);
  else if (car === "audi") audi(room, [0.1, 0, -1.4], o.carColors); // carColors: e.g. { body: "#1b1d22" } for a different car (a photo prop)
  // lighting: overcast-bright British daytime, or { night: true }: dark blue sky, cool moonlight, a warm porch
  // light over the door and lamplight glowing through the bay window
  const night = !!o.night;
  scene.add(new THREE.HemisphereLight(night ? "#4a5b8c" : "#f4f7ff", night ? "#1c1a22" : "#8d8578", night ? 0.75 : 1.45));
  const key = new THREE.DirectionalLight(night ? "#9fb4e6" : "#fff2dc", night ? 0.7 : 2.0); key.position.set(3, 5, 4); key.target.position.set(0, 0.6, -0.8);
  // high sun: short shadows that sit under people, tight shadow bias so feet meet their shadows (no floating)
  key.position.set(1.4, 8, 3.2);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 2.5; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(night ? "#ffc98a" : "#d8e6ff", night ? 0.55 : 0.7); fill.position.set(-3, 2.5, 3); scene.add(fill);
  scene.background = new THREE.Color(night ? "#0f1630" : "#b9d7ee");
  scene.fog = new THREE.Fog(night ? "#121a33" : "#c9dcec", 9, 18);
  if (night) {
    const doorX = kevin ? -1.45 : 1.45, bayX = kevin ? 1.2 : -1.2;
    const porch = new THREE.PointLight("#ffcf8a", 3.2, 6, 1.6); porch.position.set(doorX, 2.05, -2.3); scene.add(porch);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff1c4" })); bulb.position.set(doorX, 2.1, -2.62); room.add(bulb);
    for (const x of [bayX - 0.65, bayX, bayX + 0.65]) { // lamplit window panes
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.2), new THREE.MeshBasicMaterial({ color: "#f2b866" })); pane.position.set(x, 1.55, -2.675); room.add(pane);
    }
    const glow = new THREE.PointLight("#ffb661", 1.6, 4, 1.8); glow.position.set(bayX, 1.5, -2.0); scene.add(glow);
    const street = new THREE.PointLight("#ffd9a0", 2.2, 9, 1.4); street.position.set(2.5, 3.2, 3.2); scene.add(street); // streetlamp behind the camera
  }

  const stand = (x, rotY) => ({ position: new THREE.Vector3(x, STAND_Y, 0.15), rotationY: rotY, legs: "stand", floor: 0 });
  const seats = { driveLeft: stand(-0.42, 0.75), driveRight: stand(0.42, -0.75) };
  if (o.scooter) { // Doris parked on her scooter at the left mark, angled towards whoever stands on the right
    const sc = scooter(room, [-0.32, 0, -0.15], { rotY: 0.55 });
    seats.scooter = { position: new THREE.Vector3(0, sc.seatTop, -0.14).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.55).add(sc.group.position), rotationY: 0.55 };
  }
  if (open) { // doorstep marks; x offsets point away from the hinge, rotations mirror with the house
    const at = (x, z, rot) => ({ position: new THREE.Vector3(dx + x * -h, STAND_Y, z), rotationY: rot * -h, legs: "stand", floor: 0 });
    Object.assign(seats, { doorIn: at(0.22, -2.72, 0.5), doorBeside: at(-0.24, -2.8, 0.35), doorstep: at(0.9, -2.2, -1.75) });
    // { crowd: true }: everyone spills out onto the front in a shallow arc, all turned towards one spot on the path (so close-ups
    // shoot from the path side, clear of the others): "stepNear", "stepMid", "stepFar" out along the house front on the hinge
    // side, and "caller" on the path at the far end of the arc (instead of "doorstep")
    if (o.crowd) Object.assign(seats, { stepNear: at(-0.85, -2.42, 0.3), stepMid: at(-1.4, -2.2, 0.6), stepFar: at(-1.92, -1.9, 0.88), caller: at(1.0, -2.05, -0.75) });
  }
  const props = {}, inserts = {};
  if (o.props.includes("sockPhone")) {
    const at = [30, 0.5, 0];
    props.sockPhone = sockPhone(room, at);
    inserts.sockPhone = { position: [at[0] + 0.18, at[1] + 0.72, at[2] + 0.62], look: [at[0] + 0.03, at[1] + 0.04, at[2] + 0.02], fov: 36 };
  }
  // fixed waist-up two-shot, car behind them
  const wide = open ? { position: [dx + 0.45 * -h, 1.45, 1.3], look: [dx + 0.35 * -h, 1.15, -2.5], fov: 40 } : { position: [0.1, 1.25, 4.3], look: [0.05, 0.86, -0.45], fov: 40 };
  if (open && o.crowd) Object.assign(wide, { position: [dx + 2.35 * -h, 1.75, 1.2], look: [dx + -0.45 * -h, 1.05, -2.3], fov: 60 }); // three-quarter view along the arc from the caller's end
  return { root: room, seats, props, cameraHints: { closeSide: open ? 0.3 : undefined, wide, inserts } };
}

export const STAND_Y = 0.6; // root (hips) height for a standing character
