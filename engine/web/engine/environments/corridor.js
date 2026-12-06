// Budget-hotel corridor (the Premier Inn, s1e06): purple patterned carpet, pale walls with a purple stripe, ceiling
// downlights, dark veneer doors with brushed-steel numbers and key-card locks. Room 214 is in the middle of the back wall.
// The room itself always stays off camera: open, the door shows only the lit entrance hall behind it.
//   options: { open: true }     214's door swung open into the room (someone can stand in the doorway)
//            { reverse: true }  (with open) the camera looks out from just inside 214 at whoever is on the threshold:
//                               the hall wall goes, the corridor's far wall and door 215 appear behind them
// Seats (standing): "doorLeft", "doorRight" (either side of 214, listening), "inLeft", "inRight" (inside, behind the closed
// door: heard, not seen), "doorway" (in the open door, facing out), "behind" (just behind the doorway), "threshold" (facing
// into the room), "thresholdSide" (beside the threshold, leaning in).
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
const numberTex = (n) => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = "#c9ccd0"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a2b30"; g.font = "bold 92px Helvetica, Arial, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), w / 2, h / 2 + 4);
});

export function build(scene, opts = {}) {
  const o = { open: false, reverse: false, ...opts }, r = rng(214), room = new THREE.Group(); room.name = "env:corridor"; scene.add(room);
  const WZ = -1.2, FZ = 0.55, H = 2.5, DW = 0.92, DH = 2.05; // back wall, far wall (reverse only), ceiling, door size
  // carpet: deep purple with a small repeating diamond pattern
  const carpet = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#3e2a5c"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) {
      g.fillStyle = "#56407a"; g.beginPath(); g.moveTo(x + 16, y + 6); g.lineTo(x + 26, y + 16); g.lineTo(x + 16, y + 26); g.lineTo(x + 6, y + 16); g.closePath(); g.fill(); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? "#35234f" : "#48336a"; g.fillRect(r() * w, r() * h, 2, 2); }
  }, 10, 6);
  box(14, 0.04, 10, new THREE.MeshLambertMaterial({ map: carpet }), [0, -0.02, -1.5], room, [0, 0, 0], false);
  // walls: pale grey-cream, a purple stripe at dado height, white skirting
  const wall = M("#e6e1d8"), stripe = M("#5a3f8a");
  const wallRun = (z, gap, face) => { // a long wall along x with a door-sized gap at x = 0 (gap: open the doorway)
    for (const s of [-1, 1]) {
      const x0 = gap ? DW / 2 + 0.06 : 0, len = 7 - x0;
      box(len, H, 0.14, wall, [s * (x0 + len / 2), H / 2, z], room, [0, 0, 0], false);
      box(len, 0.1, 0.03, stripe, [s * (x0 + len / 2), 1.0, z + face * 0.085], room, [0, 0, 0], false);
      box(len, 0.1, 0.03, "#f4f2ee", [s * (x0 + len / 2), 0.05, z + face * 0.085], room, [0, 0, 0], false);
    }
    if (gap) box(DW + 0.12, H - DH, 0.14, wall, [0, (H + DH) / 2, z], room, [0, 0, 0], false); // over the door
  };
  wallRun(WZ, true, 1);
  box(14, 0.06, 4, "#f1efea", [0, H + 0.03, WZ + 1.6], room, [0, 0, 0], false);           // ceiling
  for (const x of [-2.4, 0, 2.4]) {                                                         // downlights
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), new THREE.MeshBasicMaterial({ color: "#fff8e8" })); d.rotation.x = Math.PI / 2; d.position.set(x, H - 0.005, WZ + 0.7); room.add(d);
  }
  // a door: veneer leaf, steel number plate, key-card lock with a little red LED, lever handle, closer arm
  const veneer = M("#5b3d2a"), frame = M("#f1efea");
  const door = (x, z, n, face, parent = room) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    box(DW, DH, 0.05, veneer, [0, DH / 2, 0], g);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshBasicMaterial({ map: numberTex(n) })); plate.position.set(0, 1.62, face * 0.03); if (face < 0) plate.rotation.y = Math.PI; g.add(plate);
    box(0.07, 0.16, 0.03, "#2b2c30", [face * 0 + 0.34, 1.12, face * 0.035], g);
    box(0.02, 0.02, 0.01, new THREE.MeshBasicMaterial({ color: "#ff3b30" }), [0.34, 1.17, face * 0.052], g, [0, 0, 0], false);
    box(0.14, 0.025, 0.03, "#b8bcc2", [0.3, 1.02, face * 0.05], g);
    box(0.3, 0.03, 0.04, "#9a9ea4", [-0.15, DH - 0.08, face * 0.05], g);
    return g;
  };
  for (const s of [-1, 1]) { box(0.06, DH + 0.06, 0.18, frame, [s * (DW / 2 + 0.03), DH / 2, WZ], room, [0, 0, 0], false); }
  box(DW + 0.12, 0.06, 0.18, frame, [0, DH + 0.03, WZ], room, [0, 0, 0], false);
  // neighbours along the back wall
  for (const [x, n] of [[-2.7, 212], [2.7, 216]]) {
    for (const s of [-1, 1]) box(0.06, DH + 0.06, 0.18, frame, [x + s * (DW / 2 + 0.03), DH / 2, WZ], room, [0, 0, 0], false);
    box(DW + 0.12, 0.06, 0.18, frame, [x, DH + 0.03, WZ], room, [0, 0, 0], false);
    door(x, WZ + 0.08, n, 1);
  }
  // 214: closed, or swung open into the room (hinged on the left)
  if (!o.open) door(0, WZ, 214, 1);
  else {
    const hinge = new THREE.Group(); hinge.position.set(-DW / 2, 0, WZ - 0.03); hinge.rotation.y = 1.45; room.add(hinge);
    const leaf = door(DW / 2, 0, 214, 1, hinge); leaf.position.x = DW / 2;
    // inside: a short entrance hall, lit warm (the room itself is round the corner, out of shot)
    const hall = M("#efe7da");
    for (const s of [-1, 1]) box(0.1, H, 2.4, hall, [s * 0.75, H / 2, WZ - 1.3], room, [0, 0, 0], false);
    box(1.6, 0.06, 2.4, "#f4efe6", [0, H, WZ - 1.3], room, [0, 0, 0], false);
    box(1.5, 0.04, 2.4, "#8a7a6a", [0, 0.0, WZ - 1.3], room, [0, 0, 0], false);
    if (!o.reverse) box(1.5, H, 0.1, hall, [0, H / 2, WZ - 2.3], room, [0, 0, 0], false); // hall end wall: nothing of the room shows
    const glow = new THREE.PointLight("#ffd3e2", 2.4, 4.5, 1.2); glow.position.set(0, 1.7, WZ - 1.6); room.add(glow); // a warm, faintly pink light from the room
  }
  if (o.reverse) { // looking out of 214: the far side of the corridor, door 215 opposite and a fire-exit sign
    wallRun(FZ, false, -1);
    for (const s of [-1, 1]) box(0.06, DH + 0.06, 0.18, frame, [s * (DW / 2 + 0.03), DH / 2, FZ], room, [0, 0, 0], false);
    box(DW + 0.12, 0.06, 0.18, frame, [0, DH + 0.03, FZ], room, [0, 0, 0], false);
    door(0, FZ - 0.08, 215, -1);
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.16), new THREE.MeshBasicMaterial({ color: "#1fa35a" })); exit.position.set(1.4, 2.25, FZ - 0.08); exit.rotation.y = Math.PI; room.add(exit);
  }
  // fire extinguisher by 212, a room-number sign
  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 12), M("#c8281e")); ext.position.set(-1.6, 0.4, WZ + 0.15); ext.castShadow = true; room.add(ext);
  const sign = canvasTex(256, 96, (g, w, h) => { g.fillStyle = "#5a3f8a"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "bold 44px Helvetica, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("201–220 →", w / 2, h / 2 + 2); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: sign })); sg.position.set(1.55, 1.6, WZ + 0.08); room.add(sg);
  // lighting: even, slightly warm hotel corridor light
  scene.add(new THREE.HemisphereLight("#fff6ea", "#6a5a78", 1.35));
  const key = new THREE.DirectionalLight("#fff2de", 1.4); key.position.set(-1.5, 6, 4); key.target.position.set(0, 0.8, WZ);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(key, key.target);
  for (const x of [-2.4, 0, 2.4]) { const p = new THREE.PointLight("#ffeccc", 0.9, 3.2, 1.4); p.position.set(x, H - 0.15, WZ + 0.7); room.add(p); }
  scene.background = new THREE.Color("#2a2433");

  const stand = (x, z, rotY) => ({ position: new THREE.Vector3(x, 0.6, z), rotationY: rotY, legs: "stand", floor: 0 });
  return {
    root: room,
    seats: {
      doorLeft: stand(-0.78, WZ + 0.5, 0.85), doorRight: stand(0.78, WZ + 0.5, -0.85),
      inLeft: stand(-0.35, WZ - 1.4, 0.3), inRight: stand(0.35, WZ - 1.4, -0.3),
      doorway: stand(0, WZ - 0.1, 0), behind: stand(0.32, WZ - 0.75, -0.25),
      threshold: stand(0, WZ + 0.2, Math.PI), thresholdSide: stand(0.42, WZ + 0.38, Math.PI + 0.35),
    },
    props: {},
    cameraHints: { closeSide: 0.25, wide: { position: [0, 1.45, 3.9], look: [0, 1.1, WZ], fov: 46 } },
  };
}
