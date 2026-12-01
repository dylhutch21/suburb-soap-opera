// Reusable low-poly suburban back garden. Same layout as the living room (bench where the sofa is,
// patio chair where the armchair is) so a script can switch "livingRoom" <-> "garden" without other changes.
import * as THREE from "three";
import { rng, lerp } from "../util/math.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, color, pos, rot = [0, 0, 0], parent, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
function blob(r, color, pos, scl, parent, detail = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), M(color)); m.position.set(...pos); m.scale.set(...scl);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

export const DEFAULTS = {
  lawn: "#79b85a", patio: "#cfc6b4", fence: "#9a6a45", fenceDark: "#7d5434", bench: "#a8743f", chair: "#f1efe9",
  sky: "#9fd4f4", house: "#e7d3b5", roof: "#b5573e", shed: "#6f8f6a", seed: 11,
  washingLine: true,
  night: false,       // moonlit night: dark sky, moon, lit windows, a warm patio lantern
  props: [],          // "chainsaw" (on Martin's lap), "flask" (on the table), "border" (chalk line across the lawn) // false when the neighbours lean over the back fence (it hangs in front of them)
};

function bench(color) { // 2-seat slatted garden bench, seat top 0.33 to match the sofa
  const g = new THREE.Group(), w = 1.5, dark = "#" + new THREE.Color(color).multiplyScalar(0.8).getHexString();
  for (let i = 0; i < 4; i++) box(w, 0.035, 0.12, color, [0, 0.31, -0.2 + i * 0.135], [0, 0, 0], g);
  for (let i = 0; i < 3; i++) box(w, 0.1, 0.03, color, [0, 0.5 + i * 0.13, -0.28 - i * 0.025], [-0.15, 0, 0], g);
  for (const s of [1, -1]) {
    box(0.06, 0.62, 0.06, dark, [s * (w / 2 - 0.05), 0.5, -0.3], [-0.15, 0, 0], g); // back legs
    box(0.06, 0.31, 0.06, dark, [s * (w / 2 - 0.05), 0.155, 0.2], [0, 0, 0], g);   // front legs
    box(0.06, 0.03, 0.6, dark, [s * (w / 2 - 0.05), 0.5, -0.03], [0, 0, 0], g);    // arm rests
    box(0.05, 0.2, 0.05, dark, [s * (w / 2 - 0.05), 0.4, 0.2], [0, 0, 0], g);
  }
  return { group: g, seatTop: 0.33 };
}

function patioChair(color) { // the classic white plastic patio chair
  const g = new THREE.Group(), w = 0.66;
  box(w, 0.05, 0.6, color, [0, 0.305, 0.02], [0, 0, 0], g);
  const back = box(w, 0.48, 0.05, color, [0, 0.58, -0.27], [-0.18, 0, 0], g);
  for (let i = 0; i < 3; i++) box(0.05, 0.3, 0.06, "#d8d5cc", [-0.18 + i * 0.18, 0.04, 0.012], [0, 0, 0], back, false); // slots
  for (const s of [1, -1]) {
    box(0.05, 0.03, 0.5, color, [s * (w / 2 - 0.02), 0.5, -0.02], [0, 0, 0], g);
    for (const z of [0.25, -0.24]) box(0.05, 0.3, 0.05, color, [s * (w / 2 - 0.05), 0.15, z], [z > 0 ? 0.06 : -0.06, 0, s * 0.06], g);
  }
  return { group: g, seatTop: 0.33 };
}

function house(parent, pos, w, h, d, o, r) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  box(w, h, d, o.house, [0, h / 2, 0], [0, 0, 0], g);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.62, d * 0.62, w + 0.3, 3, 1), M(o.roof));
  roof.rotation.z = Math.PI / 2; roof.rotation.y = 0; roof.rotation.x = Math.PI / 6; roof.position.set(0, h + d * 0.28, 0); roof.castShadow = true; g.add(roof);
  for (const x of [-w / 4, w / 4]) for (const y of [h * 0.3, h * 0.72]) {
    box(0.7, 0.6, 0.04, "#f6f1e7", [x, y, d / 2 + 0.01], [0, 0, 0], g, false);
    const pane = r() > 0.5 ? "#8fbfe0" : "#a7cfe8";
    box(0.58, 0.48, 0.04, o.night ? M(y > h / 2 ? "#ffd98a" : "#2a3350", { emissive: y > h / 2 ? "#c98a2a" : "#000000" }) : pane, [x, y, d / 2 + 0.03], [0, 0, 0], g, false); // night: bedroom lights on
  }
  box(0.25, 0.9, 0.25, "#9a5a42", [w / 3, h + d * 0.55, -0.1], [0, 0, 0], g); // chimney
}

function tree(parent, pos, r, scale = 1) {
  const g = new THREE.Group(); g.position.set(...pos); g.scale.setScalar(scale); parent.add(g);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.6, 6), M("#7a5232")); trunk.position.y = 0.8; trunk.castShadow = true; g.add(trunk);
  for (let i = 0; i < 6; i++) blob(lerp(0.45, 0.7, r()), i % 2 ? "#4f8a4a" : "#62a052", [(r() - 0.5) * 0.9, 1.9 + r() * 0.8, (r() - 0.5) * 0.7], [1, 0.85, 1], g);
}

function flowers(parent, x0, x1, z, r) {
  box(x1 - x0, 0.06, 0.45, "#6b4a33", [(x0 + x1) / 2, 0.03, z], [0, 0, 0], parent, false); // soil
  for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.22 + r() * 0.15) {
    const h = lerp(0.18, 0.4, r());
    box(0.02, h, 0.02, "#4f8a4a", [x, h / 2, z + (r() - 0.5) * 0.25], [0, 0, 0], parent, false);
    blob(lerp(0.05, 0.08, r()), ["#e85d75", "#f2c94c", "#9b7ed6", "#ffffff", "#f08a4b"][Math.floor(r() * 5)], [x, h + 0.03, z + (r() - 0.5) * 0.25], [1, 0.8, 1], parent);
    blob(0.09, "#5c9a4c", [x + 0.06, 0.08, z + (r() - 0.5) * 0.3], [1.2, 0.7, 1], parent);
  }
}

function gnome(parent, pos, rotY) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; parent.add(g);
  box(0.12, 0.14, 0.1, "#3d6fb0", [0, 0.07, 0], [0, 0, 0], g);
  blob(0.055, "#f2c7a4", [0, 0.18, 0.01], [1, 1, 1], g);
  blob(0.06, "#f7f3ea", [0, 0.14, 0.04], [1, 1.2, 0.6], g); // beard
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), M("#d63a3a")); hat.position.y = 0.29; hat.castShadow = true; g.add(hat);
}

export function build(scene, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, r = rng(o.seed), env = new THREE.Group(); env.name = "env:garden"; scene.add(env);
  const FZ = -2.3; // back fence line

  // lawn: big ground + patchy tiles for a faceted, mown look
  box(30, 0.04, 30, o.lawn, [0, -0.03, 0], [0, 0, 0], env, false);
  for (let x = -4; x < 4; x += 0.6) for (let z = FZ; z < 5; z += 0.6) {
    const c = new THREE.Color(o.lawn).multiplyScalar(lerp(0.9, 1.08, r()) * ((Math.floor(x / 0.6) % 2) ? 1 : 0.96)); // mowing stripes
    box(0.6, 0.012, 0.6, M("#" + c.getHexString()), [x + 0.3, -0.004, z + 0.3], [0, 0, 0], env, false);
  }
  // patio slabs under the seating
  for (let x = -2.0; x < 2.0; x += 0.5) for (let z = -1.55; z < 0.95; z += 0.5) {
    const c = new THREE.Color(o.patio).multiplyScalar(lerp(0.9, 1.05, r()));
    box(0.48, 0.03, 0.48, M("#" + c.getHexString()), [x + 0.25, 0.01, z + 0.25], [0, 0, 0], env, false);
  }

  // fences: back + sides, vertical boards between posts
  const fence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    const g = new THREE.Group(); g.position.set(x0, 0, z0); g.rotation.y = ang - Math.PI / 2; env.add(g);
    for (let d = 0; d < len; d += 0.15) box(0.14, 1.5 + (Math.floor(d / 0.15) % 2) * 0.03, 0.03, M(r() > 0.5 ? o.fence : o.fenceDark), [d + 0.07, 0.75, 0], [0, 0, 0], g);
    for (let d = 0; d <= len; d += 1.8) box(0.1, 1.6, 0.1, o.fenceDark, [d, 0.8, 0.05], [0, 0, 0], g);
    for (const y of [0.35, 1.2]) box(len, 0.08, 0.04, o.fenceDark, [len / 2, y, 0.04], [0, 0, 0], g);
  };
  fence(-4.2, FZ, 4.2, FZ);
  fence(-3.4, 3.5, -3.4, FZ); fence(3.4, FZ, 3.4, 3.5);

  // the neighbours: houses and a tree over the fence, a few clouds
  house(env, [-1.6, 0, -6.5], 4.2, 3.2, 3, o, r);
  house(env, [3.6, 0, -7.2], 3.6, 3.0, 3, { ...o, house: "#d9c7d8", roof: "#7a5b4e" }, r);
  tree(env, [1.4, 0, -3.4], r, 1.15); tree(env, [-3.9, 0, -3.0], r, 0.9);
  for (let i = 0; i < 5; i++) {
    const cl = new THREE.Group(); cl.position.set(lerp(-6, 6, r()), lerp(5, 7.5, r()), lerp(-14, -10, r())); env.add(cl); cl.visible = !o.night;
    for (let k = 0; k < 4; k++) { const b = blob(lerp(0.5, 0.9, r()), "#ffffff", [k * 0.6 - 0.9, r() * 0.2, 0], [1.3, 0.6, 0.8], cl); b.castShadow = false; b.material = M("#ffffff", { emissive: "#7a8a99" }); }
  }

  // shed (back left), flower bed, washing line, gnome
  const shed = new THREE.Group(); shed.position.set(-2.55, 0, -1.55); shed.rotation.y = 0.35; env.add(shed);
  box(1.3, 1.7, 1.1, o.shed, [0, 0.85, 0], [0, 0, 0], shed);
  box(1.5, 0.08, 1.35, "#3f3a36", [0, 1.83, 0], [0, 0, 0.12], shed);
  box(0.55, 1.25, 0.04, "#5e7c5a", [0.25, 0.63, 0.56], [0, 0, 0], shed);
  box(0.3, 0.25, 0.04, "#cfe8f5", [-0.35, 1.15, 0.56], [0, 0, 0], shed);
  flowers(env, -1.6, 2.9, FZ + 0.3, r);
  const line = new THREE.Group(); env.add(line);
  for (const x of [-1.7, 1.9]) box(0.06, 1.95, 0.06, "#8c8c8c", [x, 0.97, FZ + 0.65], [0, 0, 0], line);
  box(3.6, 0.012, 0.012, "#efefef", [0.1, 1.9, FZ + 0.65], [0, 0, 0], line, false);
  [["#e85d75", 0.34, 0.42], ["#5d7fa3", 0.3, 0.5], ["#f2c94c", 0.16, 0.2], ["#ffffff", 0.42, 0.34], ["#9b7ed6", 0.14, 0.24], ["#78b37a", 0.32, 0.46]].forEach(([c, w, h], i) => {
    box(w, h, 0.02, c, [-1.35 + i * 0.58, 1.9 - h / 2, FZ + 0.65], [0, 0, (r() - 0.5) * 0.08], line);
    box(0.02, 0.05, 0.03, "#c9a26b", [-1.35 + i * 0.58, 1.9, FZ + 0.66], [0, 0, 0], line, false); // pegs
  });
  line.visible = o.washingLine; // built either way so the rest of the garden's random layout stays the same
  gnome(env, [1.75, 0, -1.25], -0.5);

  // table + tea
  const table = new THREE.Group(); table.position.set(0.05, 0, 0.05); env.add(table);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 10), M("#e9e4da")); top.position.y = 0.36; top.castShadow = true; top.receiveShadow = true; table.add(top);
  box(0.05, 0.34, 0.05, "#8c8c8c", [0, 0.17, 0], [0, 0, 0], table);
  box(0.4, 0.03, 0.05, "#8c8c8c", [0, 0.015, 0], [0, 0, 0], table); box(0.05, 0.03, 0.4, "#8c8c8c", [0, 0.015, 0], [0, 0, 0], table);
  const pot = blob(0.08, "#5d7fa3", [-0.12, 0.45, 0.02], [1, 0.85, 1], table, 1);
  box(0.06, 0.02, 0.02, "#5d7fa3", [-0.03, 0.47, 0.02], [0, 0, 0.6], table); void pot;
  for (const [x, z, c] of [[0.15, -0.08, "#e86f5b"], [0.2, 0.12, "#f2c94c"]]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 8), M(c)); mug.position.set(x, 0.43, z); mug.castShadow = true; table.add(mug);
  }

  // seating: same spots and angles as the living room
  const b = bench(o.bench); b.group.position.set(-0.78, 0, -0.8); b.group.rotation.y = 0.62; env.add(b.group);
  const c = patioChair(o.chair); c.group.position.set(0.86, 0, -0.62); c.group.rotation.y = -0.62; env.add(c.group);
  const seatAnchor = (grp, localX, top) => {
    const p = new THREE.Vector3(localX, top, 0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), grp.rotation.y).add(grp.position);
    return { position: p, rotationY: grp.rotation.y };
  };

  if (!o.night) {
    // daylight rig
    scene.add(new THREE.HemisphereLight("#dff1ff", "#6f8f4f", 1.45));
    const sun = new THREE.DirectionalLight("#fff0d2", 2.7); sun.position.set(2.6, 5.5, 3.2); sun.target.position.set(0, 0.5, -0.6);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight("#cfe3ff", 0.6); fill.position.set(-3, 2.2, 2.5); scene.add(fill);
    scene.background = new THREE.Color(o.sky);
    scene.fog = new THREE.Fog(o.sky, 9, 22);
  } else {
    // night rig: cool moonlight + a warm patio lantern so faces stay readable
    scene.add(new THREE.HemisphereLight("#7d8fc4", "#1d2a1a", 0.75));
    const moonLight = new THREE.DirectionalLight("#a9bcff", 1.25); moonLight.position.set(-2.5, 5, 2.5); moonLight.target.position.set(0, 0.5, -0.6);
    moonLight.castShadow = true; moonLight.shadow.mapSize.set(2048, 2048); moonLight.shadow.radius = 5; moonLight.shadow.bias = -0.0004; moonLight.shadow.normalBias = 0.02;
    Object.assign(moonLight.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
    scene.add(moonLight, moonLight.target);
    const front = new THREE.DirectionalLight("#ffd8a8", 0.9); front.position.set(0.5, 2.0, 4); scene.add(front); // soft key from the house's back door
    const lantern = new THREE.Group(); lantern.position.set(-1.25, 0, 0.35); env.add(lantern);
    box(0.04, 1.1, 0.04, "#2b2b2b", [0, 0.55, 0], [0, 0, 0], lantern);
    box(0.14, 0.18, 0.14, M("#ffe2a0", { emissive: "#ffb84a" }), [0, 1.18, 0], [0, 0, 0], lantern, false);
    const glow = new THREE.PointLight("#ffc47a", 2.2, 4.5, 1.4); glow.position.set(0, 1.2, 0.1); lantern.add(glow);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), new THREE.MeshBasicMaterial({ color: "#fff6d6", fog: false })); moon.position.set(-3.5, 6.5, -14); env.add(moon);
    for (let i = 0; i < 40; i++) {
      const st = new THREE.Mesh(new THREE.CircleGeometry(lerp(0.03, 0.07, (i * 37 % 11) / 11), 4), new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false }));
      st.position.set(-9 + ((i * 53) % 18), 4 + ((i * 29) % 7) * 0.6, -15); env.add(st);
    }
    scene.background = new THREE.Color("#141d38");
    scene.fog = new THREE.Fog("#141d38", 10, 24);
  }

  const seats = {
    bench: seatAnchor(b.group, 0.36, b.seatTop), benchLeft: seatAnchor(b.group, -0.36, b.seatTop), chair: seatAnchor(c.group, 0, c.seatTop),
    patio: { position: new THREE.Vector3(0.05, 0.025, 0.62), rotationY: 0 },   // cat spot: on the slabs in front of the table
    table: { position: new THREE.Vector3(0.12, 0.38, 0.1), rotationY: 0 },     // cat spot: on the table, obviously
  };
  // neighbours (Kevin and Janet) standing behind the back fence, on a step so their heads and shoulders show over it
  const overFence = (x, rotY) => ({ position: new THREE.Vector3(x, 1.1, FZ - 0.27), rotationY: rotY, legs: "stand" });
  Object.assign(seats, { fenceLeft: overFence(-0.42, 0.12), fenceRight: overFence(0.42, -0.12) });
  Object.assign(seats, { sofa: seats.bench, sofaLeft: seats.benchLeft, armchair: seats.chair }); // living-room names still work

  const props = {}, inserts = {};
  if (o.props.includes("chainsaw")) { // resting across Martin's lap in the patio chair, bar sticking out to his left
    const a = seats.chair, g = new THREE.Group(); env.add(g);
    const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.rotationY);
    g.position.copy(a.position).add(new THREE.Vector3(0, 0.17, 0)).addScaledVector(fwd, 0.17);
    g.rotation.y = a.rotationY;
    const dark = "#3a3a3a";
    box(0.24, 0.14, 0.12, "#e8711f", [0, 0, 0], [0, 0, 0], g);                    // body
    box(0.1, 0.035, 0.035, dark, [-0.02, 0.105, 0], [0, 0, 0], g);                // top handle
    for (const x of [-0.065, 0.025]) box(0.025, 0.06, 0.025, dark, [x, 0.08, 0], [0, 0, 0], g);
    box(0.08, 0.035, 0.08, dark, [-0.15, 0.0, 0], [0, 0, 0], g);                  // rear handle
    box(0.022, 0.12, 0.022, "#c0392b", [0.1, 0.03, 0.065], [0, 0, 0.2], g);        // hand guard
    box(0.6, 0.06, 0.02, "#c9ced3", [0.41, -0.01, 0], [0, 0, 0], g);              // guide bar (long: sticks out past his hands)
    for (let i = 0; i < 14; i++) box(0.022, 0.012, 0.024, "#5a5e63", [0.14 + i * 0.04, 0.025, 0], [0, 0, 0.3], g, false); // chain teeth
    box(0.035, 0.025, 0.025, "#f2c94c", [-0.05, 0.03, 0.07], [0, 0, 0], g, false); // pull-cord grip
    props.chainsaw = g;
    const p = g.position, side = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.rotationY);
    const cam = p.clone().addScaledVector(fwd, 1.7).addScaledVector(side, 0.35).add(new THREE.Vector3(0, 0.75, 0)); // portrait frames are narrow: stand well back
    const look = p.clone().addScaledVector(side, 0.18).add(new THREE.Vector3(0, 0.05, 0));
    inserts.chainsaw = { position: cam.toArray(), look: look.toArray(), fov: 44 };
  }
  if (o.props.includes("flask")) { // tartan flask and a cup on the patio table
    const g = new THREE.Group(); g.position.set(0.3, 0.38, 0.05); env.add(g);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), M("#b83a3a")); f.position.y = 0.12; f.castShadow = true; g.add(f);
    for (const y of [0.06, 0.12, 0.18]) box(0.092, 0.012, 0.092, "#2f5a3a", [0, y, 0], [0, 0, 0], g, false);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 10), M("#c3c9cf")); cap.position.set(0.1, 0.03, 0.04); g.add(cap);
    props.flask = g;
  }
  if (o.props.includes("border")) { // Martin's chalk "border" across the lawn and patio, with a hand-painted sign
    for (let z = -2.15; z < 3.2; z += 0.2) box(0.05, 0.006, 0.12, M("#f7f7f2", { emissive: "#55554f" }), [0.2 + Math.sin(z * 3) * 0.03, 0.03, z], [0, Math.sin(z * 5) * 0.2, 0], env, false);
    const sign = new THREE.Group(); sign.position.set(0.42, 0, 2.05); sign.rotation.y = -0.3; // down the lawn, clear of cat close-ups on the patio env.add(sign);
    box(0.03, 0.55, 0.03, "#7a5232", [0, 0.27, 0], [0, 0, 0], sign);
    box(0.36, 0.2, 0.02, "#f2ead8", [0, 0.55, 0.02], [0, 0, 0], sign);
    for (let i = 0; i < 2; i++) box(0.26 - i * 0.06, 0.02, 0.005, "#c0392b", [0, 0.59 - i * 0.06, 0.033], [0, 0, 0], sign, false); // "KEEP OUT" scrawl
    props.border = sign;
  }
  return { root: env, seats, props, cameraHints: { wide: { position: [0.02, 1.6, 3.6], look: [0.02, 0.72, -0.55], fov: 44 }, inserts } };
}
