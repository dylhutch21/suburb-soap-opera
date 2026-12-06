// Martin and Sandra's single garage, inside: the closed up-and-over door at the back, painted block walls, a concrete
// floor with an oil stain, a fluorescent strip light, shelves of paint tins, and stacks of sealed cardboard boxes
// (Martin's stock, s1e05). In the corner: his ring light and a phone on a tripod, where he films his TikToks.
// Seats (standing, feet on the floor): "standLeft", "standRight", "standKid" (David, front left), "centre" (to camera,
// in front of the middle stack: Martin's TikTok clip).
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
  const r = rng(505), room = new THREE.Group(); room.name = "env:garage"; scene.add(room);
  const W = 3.2, BZ = -2.2, H = 2.45; // inner width, back (door) line, ceiling
  // concrete floor: speckled grey, an oil stain where the Corsa should be
  const floorTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#9d9a94"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = r() > 0.5 ? "#938f89" : "#a8a59f"; g.fillRect(r() * w, r() * h, 2, 2); }
    const st = g.createRadialGradient(w * 0.55, h * 0.4, 4, w * 0.55, h * 0.4, 70); st.addColorStop(0, "rgba(40,38,36,0.55)"); st.addColorStop(1, "rgba(40,38,36,0)");
    g.fillStyle = st; g.fillRect(0, 0, w, h);
  }, 2, 2);
  box(W + 0.2, 0.04, 6, new THREE.MeshLambertMaterial({ map: floorTex }), [0, -0.02, 0.6], room, [0, 0, 0], false);
  // painted block walls (cream emulsion over breeze blocks)
  const blocks = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#dcd6c8"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c4bdad"; g.lineWidth = 3;
    for (let y = 0, row = 0; y <= h; y += 64, row++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      for (let x = (row % 2) * 64; x <= w; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }
  }, 3, 4);
  const wallMat = new THREE.MeshLambertMaterial({ map: blocks });
  for (const s of [-1, 1]) box(0.12, H, 5, wallMat, [s * (W / 2 + 0.06), H / 2, 0.3], room, [0, 0, 0], false);
  box(W + 0.3, 0.08, 5, "#cfc9bb", [0, H + 0.04, 0.3], room, [0, 0, 0], false);                       // ceiling
  // the up-and-over door, closed, seen from inside: ribbed steel panel, frame, centre lock, tracks overhead
  const door = canvasTex(256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#c9cbca"); grd.addColorStop(1, "#dfe1df"); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#aeb1b0"; g.lineWidth = 3; for (let x = 16; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
  box(W + 0.3, H, 0.1, wallMat, [0, H / 2, BZ - 0.08], room, [0, 0, 0], false);                    // back wall around the door
  box(2.3, 2.0, 0.04, new THREE.MeshLambertMaterial({ map: door }), [0, 1.0, BZ - 0.01], room, [0, 0, 0], false);
  for (const s of [-1, 1]) box(0.08, 2.05, 0.08, "#6b6e72", [s * 1.17, 1.02, BZ + 0.02], room);
  box(2.42, 0.08, 0.08, "#6b6e72", [0, 2.04, BZ + 0.02], room);
  box(0.12, 0.2, 0.05, "#8a8d90", [0, 1.0, BZ + 0.03], room);                                           // lock handle
  for (const s of [-1, 1]) box(0.05, 0.05, 2.2, "#55585c", [s * 1.1, 2.2, BZ + 1.1], room, [0, 0, 0], false); // door tracks
  // fluorescent strip light
  box(1.3, 0.05, 0.12, "#e9e9e4", [0, H - 0.04, -0.4], room, [0, 0, 0], false);
  box(1.2, 0.03, 0.06, new THREE.MeshBasicMaterial({ color: "#fbfff6" }), [0, H - 0.08, -0.4], room, [0, 0, 0], false);
  // shelving on the right wall: paint tins, a toolbox, a dusty exercise bike frame below it
  const sx = W / 2 - 0.22;
  for (const y of [0.9, 1.45, 2.0]) box(0.36, 0.03, 1.6, "#8a6a48", [sx, y, -1.1], room);
  for (const z of [-1.85, -0.35]) box(0.04, 2.1, 0.04, "#6f5539", [sx + 0.15, 1.05, z], room);
  const tins = ["#d24b3c", "#e8e2d2", "#3f6fb0", "#e0b33a", "#5e8c4f"];
  for (const y of [0.92, 1.47, 2.02]) for (let z = -1.7; z < -0.5; z += 0.22) if (r() > 0.25) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 10), M(tins[Math.floor(r() * tins.length)])); t.position.set(sx - 0.02, y + 0.1, z); t.castShadow = true; room.add(t);
  }
  box(0.3, 0.16, 0.45, "#c43b2f", [sx - 0.02, 0.3, -0.9], room);                                       // toolbox under the shelves
  // stock: stacks of sealed cardboard boxes, with parcel tape across the lids
  const card = ["#b08452", "#a77b4a", "#b88d5b", "#9f7444"].map((c) => M(c)), tape = M("#d9c39a");
  const stack = (x, z, cols, rows, deep = 1, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; room.add(g);
    for (let k = 0; k < deep; k++) for (let row = 0; row < rows; row++) for (let c = 0; c < cols; c++) {
      if (row === rows - 1 && r() < 0.2) continue;
      const bx = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.4), card[Math.floor(r() * card.length)]);
      bx.position.set((c - (cols - 1) / 2) * 0.48 + (r() - 0.5) * 0.04, 0.17 + row * 0.345, -k * 0.42); bx.rotation.y = (r() - 0.5) * 0.12;
      bx.castShadow = bx.receiveShadow = true; g.add(bx);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.004, 0.405), tape); tp.position.y = 0.172; bx.add(tp);
    }
  };
  stack(-1.0, -1.7, 2, 5, 2, 0.05);   // tall stack, back left
  stack(0.0, -1.85, 2, 4, 1, 0);      // middle stack against the door (behind Martin's TikToks)
  stack(-1.3, -0.7, 1, 3, 1, 0.2);    // short stack on the left wall
  stack(0.9, -1.75, 1, 3, 1, -0.1);   // back right, under the shelves
  // Martin's content corner: ring light on a stand and a phone on a tripod, front right
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 28), new THREE.MeshBasicMaterial({ color: "#fffaf0" }));
  ring.position.set(1.15, 1.45, 0.55); ring.rotation.y = -0.6; room.add(ring);
  box(0.025, 1.3, 0.025, "#222", [1.15, 0.65, 0.55], room);
  for (const a of [0, 2.1, 4.2]) box(0.02, 0.02, 0.4, "#222", [1.15 + Math.sin(a) * 0.15, 0.03, 0.55 + Math.cos(a) * 0.15], room, [0, a, 0]);
  // lighting: cold strip light overhead, a warmer fill from the open side door
  scene.add(new THREE.HemisphereLight("#f4f6f2", "#8a857c", 1.35));
  const key = new THREE.DirectionalLight("#fff6e6", 1.6); key.position.set(-1.2, 6, 3.5); key.target.position.set(0, 0.6, -0.8);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  scene.add(key, key.target);
  const strip = new THREE.PointLight("#f2fbff", 1.6, 6, 1.2); strip.position.set(0, H - 0.2, -0.4); room.add(strip);
  const fill = new THREE.DirectionalLight("#ffe1b8", 0.5); fill.position.set(3, 2, 3); scene.add(fill);
  scene.background = new THREE.Color("#2a2826");

  const stand = (x, z, rotY) => ({ position: new THREE.Vector3(x, 0.6, z), rotationY: rotY, legs: "stand", floor: 0 });
  return {
    root: room,
    seats: { standLeft: stand(-0.42, -0.35, 0.28), standRight: stand(0.42, -0.35, -0.28), standKid: stand(-0.8, 0.3, 0.45), centre: stand(0, -0.9, 0) },
    props: {},
    cameraHints: { closeSide: 0.2, wide: { position: [0.05, 1.3, 4.0], look: [-0.05, 0.9, -0.8], fov: 42 } },
  };
}
