// Reusable low-poly kitchen, daytime. Martin and Sandra sit on chairs at a round kitchen table, in the same
// spots as the sofa/armchair, with the units, sink, dishwasher, hob and fridge along the back wall.
// Options: { props: ["dishwasher"] } opens the dishwasher door with the bottom rack pulled out (insert shot); "yoghurt" puts a furry 2019 yoghurt pot on the table (insert shot); "phone" puts a smartphone face-up on the table (insert shot "phone"; screen from options.phoneScreen, see props/phone.js).
import * as THREE from "three";
import { rng, lerp } from "../util/math.js";
import { smartphone, phoneInsert } from "../props/phone.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, color, pos, rot = [0, 0, 0], parent, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
function cyl(rt, rb, h, color, pos, parent, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

export const DEFAULTS = {
  wall: "#ead9a6", wallSide: "#e2cf98", tileA: "#f3ecdc", tileB: "#c9644f", units: "#6f9a8d", worktop: "#c9a06a",
  steel: "#c3c9cf", fridge: "#f2efe8", wood: "#9a6a42", chair: "#b5814f", cloth: "#e7eef5", clothCheck: "#d65a4a",
  sky: "#bfe3ff", seed: 11, props: [],
};

const D0 = -2.2, UNIT_D = 0.6, TOP = 0.92; // back wall, unit depth, worktop height
const FRONT = D0 + UNIT_D;                  // front face of the base units

function chair(color) { // simple wooden kitchen chair; seat top at 0.46, back behind
  const g = new THREE.Group(), dark = "#" + new THREE.Color(color).multiplyScalar(0.8).getHexString();
  box(0.46, 0.05, 0.44, color, [0, 0.435, 0], [0, 0, 0], g);
  for (const sx of [1, -1]) for (const sz of [1, -1]) box(0.04, 0.42, 0.04, dark, [sx * 0.19, 0.205, sz * 0.18], [0, 0, 0], g);
  for (const sx of [1, -1]) box(0.04, 0.55, 0.04, dark, [sx * 0.19, 0.72, -0.2], [-0.08, 0, 0], g);
  for (const y of [0.78, 0.92]) box(0.42, 0.07, 0.03, color, [0, y, -0.215], [-0.08, 0, 0], g);
  return { group: g, seatTop: 0.46 };
}

function plate(parent, pos, rot, color = "#f7f5ef") {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.012, 12), M(color));
  p.position.set(...pos); p.rotation.set(...rot); p.castShadow = true; parent.add(p); return p;
}

function yoghurt(parent, pos, r) { // pot from 2019: peeled foil lid, mouldy fur spilling over the rim like a fringe
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.085, 12), M("#f7f3ea")); pot.position.y = 0.0425; pot.castShadow = true; g.add(pot);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0505, 0.046, 0.03, 12, 1, true), M("#e8899a")); band.position.y = 0.045; g.add(band); // faded strawberry label
  const foil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.003, 0.06), M("#c9ced3")); foil.position.set(0.035, 0.1, -0.02); foil.rotation.set(-0.2, 0.3, 0.9); g.add(foil); // peeled-back lid
  const furA = M("#8a9a6a"), furB = M("#6f7d52"), furC = M("#a8b48a");
  for (let i = 0; i < 9; i++) { // the fur mound
    const a = r() * Math.PI * 2, d = r() * 0.03;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018 + r() * 0.012, 0), [furA, furB, furC][i % 3]);
    b.position.set(Math.cos(a) * d, 0.09 + r() * 0.02, Math.sin(a) * d); b.castShadow = true; g.add(b);
  }
  for (let i = 0; i < 64; i++) { // tufts, longer at the front where it hangs over the edge like a fringe
    const a = (i / 64) * Math.PI * 2 + r() * 0.1, front = Math.max(0, Math.cos(a - Math.PI / 2));
    const len = 0.014 + r() * 0.012 + front * (0.025 + r() * 0.02);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.0032, len, 3), [furA, furB, furC][i % 3]);
    const dir = new THREE.Vector3(Math.cos(a) * 0.8, 0.35 - front * 1.3 + (r() - 0.5) * 0.3, Math.sin(a) * 0.8).normalize();
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    t.position.set(Math.cos(a) * 0.046, 0.087, Math.sin(a) * 0.046).add(dir.clone().multiplyScalar(len / 2));
    g.add(t);
  }
  for (let i = 0; i < 30; i++) { // fine fuzz all over the mound
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.0028, 0.012 + r() * 0.01, 3), [furA, furC][i % 2]);
    const dir = new THREE.Vector3(r() - 0.5, 0.7 + r() * 0.3, r() - 0.5).normalize();
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    t.position.set((r() - 0.5) * 0.06, 0.105 + r() * 0.015, (r() - 0.5) * 0.06); g.add(t);
  }
  const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.13), M("#c3c9cf")); spoon.position.set(-0.07, 0.003, 0.03); spoon.rotation.y = 0.5; g.add(spoon); // nobody's touching it
  return g;
}

export function build(scene, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, r = rng(o.seed), room = new THREE.Group(); room.name = "env:kitchen"; scene.add(room);
  const W = 6, D1 = 4.8, H = 3.8; // tall enough that the wide shot never sees over the wall

  // chequerboard tiled floor + walls
  const tile = 0.4;
  for (let ix = -8; ix < 8; ix++) for (let iz = -6; iz < 12; iz++) {
    const c = (ix + iz) & 1 ? o.tileB : o.tileA;
    box(tile, 0.02, tile, M("#" + new THREE.Color(c).multiplyScalar(lerp(0.96, 1.03, r())).getHexString()), [ix * tile + tile / 2, -0.01, D0 + iz * tile + tile / 2], [0, 0, 0], room, false);
  }
  box(W, H, 0.1, o.wall, [0, H / 2, D0 - 0.05], [0, 0, 0], room).castShadow = false;
  for (const s of [1, -1]) box(0.1, H, D1 - D0, o.wallSide, [s * (W / 2 + 0.05), H / 2, (D0 + D1) / 2], [0, 0, 0], room).castShadow = false;

  // base units along the back wall: [x centre, kind]
  const kinds = [[-2.3, "oven"], [-1.7, "drawers"], [-1.1, "door"], [-0.5, "sink"], [0.1, "dishwasher"], [0.7, "door"], [1.3, "drawers"]];
  const unitDark = "#" + new THREE.Color(o.units).multiplyScalar(0.82).getHexString();
  const brass = M("#d9b36a");
  let dishwasher;
  for (const [x, kind] of kinds) {
    const u = new THREE.Group(); u.position.set(x, 0, D0 + UNIT_D / 2); room.add(u);
    const zf = UNIT_D / 2 + 0.005; // front face
    box(0.6, 0.08, UNIT_D - 0.06, "#3a3330", [0, 0.04, -0.03], [0, 0, 0], u); // plinth
    if (kind === "dishwasher") {
      box(0.58, TOP - 0.12, UNIT_D, o.steel, [0, 0.08 + (TOP - 0.12) / 2, 0], [0, 0, 0], u);
      box(0.5, 0.07, 0.01, "#2b2f33", [0, TOP - 0.1, zf], [0, 0, 0], u, false); // control strip
      box(0.03, 0.02, 0.01, M("#7dff9a", { emissive: "#2aff5a" }), [0.18, TOP - 0.1, zf + 0.004], [0, 0, 0], u, false); // little green light
      box(0.4, 0.025, 0.03, "#8a9096", [0, TOP - 0.18, zf + 0.012], [0, 0, 0], u); // handle
      dishwasher = u;
    } else {
      box(0.6, TOP - 0.12, UNIT_D, o.units, [0, 0.08 + (TOP - 0.12) / 2, 0], [0, 0, 0], u);
      if (kind === "oven") {
        box(0.5, 0.42, 0.01, "#2b2b2b", [0, 0.42, zf], [0, 0, 0], u, false);
        box(0.38, 0.26, 0.01, M("#5a3a22", { emissive: "#2a1408" }), [0, 0.42, zf + 0.003], [0, 0, 0], u, false); // oven window
        box(0.44, 0.025, 0.03, "#8a9096", [0, 0.68, zf + 0.012], [0, 0, 0], u);
      } else if (kind === "drawers") {
        for (const y of [0.25, 0.5, 0.74]) { box(0.56, 0.005, 0.01, unitDark, [0, y + 0.11, zf], [0, 0, 0], u, false); box(0.12, 0.02, 0.025, brass, [0, y, zf + 0.01], [0, 0, 0], u); }
      } else {
        box(0.008, TOP - 0.2, 0.01, unitDark, [0, 0.08 + (TOP - 0.12) / 2, zf], [0, 0, 0], u, false);
        for (const s of [1, -1]) box(0.02, 0.1, 0.025, brass, [s * 0.05, TOP - 0.22, zf + 0.01], [0, 0, 0], u);
      }
    }
  }
  // worktop with a sink cut-out look, hob, tap
  box(4.3, 0.04, UNIT_D + 0.04, o.worktop, [-0.5, TOP + 0.02, D0 + UNIT_D / 2 + 0.02], [0, 0, 0], room);
  box(0.48, 0.02, 0.38, "#9aa3ab", [-0.5, TOP + 0.035, D0 + 0.32], [0, 0, 0], room, false); // sink basin rim
  box(0.42, 0.01, 0.32, "#6d757c", [-0.5, TOP + 0.045, D0 + 0.32], [0, 0, 0], room, false);
  const tap = new THREE.Group(); tap.position.set(-0.5, TOP + 0.04, D0 + 0.1); room.add(tap);
  cyl(0.018, 0.022, 0.26, o.steel, [0, 0.13, 0], tap); box(0.03, 0.03, 0.16, o.steel, [0, 0.26, 0.07], [0, 0, 0], tap);
  box(0.56, 0.015, 0.5, "#1f1f22", [-2.3, TOP + 0.045, D0 + 0.3], [0, 0, 0], room, false); // hob
  for (const [hx, hz] of [[-0.13, -0.11], [0.13, -0.11], [-0.13, 0.11], [0.13, 0.11]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 4, 14), M("#4a4a4e")); ring.rotation.x = Math.PI / 2; ring.position.set(-2.3 + hx, TOP + 0.056, D0 + 0.3 + hz); room.add(ring);
  }

  // splashback tiles, wall cupboards, window over the sink
  for (let i = 0; i < 22; i++) for (let j = 0; j < 3; j++) {
    const x = -2.6 + i * 0.2 + (j % 2) * 0.1;
    if (x > -1.0 && x < 0.0 && j > 0) continue; // window gap
    if (x > 1.6) continue;
    box(0.19, 0.14, 0.012, "#f7f3ea", [x, TOP + 0.13 + j * 0.15, D0 + 0.006], [0, 0, 0], room, false);
  }
  for (const x of [-2.3, -1.7, 0.4, 1.0]) {
    box(0.58, 0.68, 0.34, o.units, [x, 1.92, D0 + 0.17], [0, 0, 0], room);
    box(0.02, 0.12, 0.025, brass, [x + (x < 0 ? 0.22 : -0.22), 1.66, D0 + 0.35], [0, 0, 0], room);
  }
  const win = new THREE.Group(); win.position.set(-0.5, 1.72, D0 + 0.02); room.add(win);
  box(0.95, 0.9, 0.06, "#f1ebe0", [0, 0, 0], [0, 0, 0], win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.81, 0.76), new THREE.MeshBasicMaterial({ color: o.sky })); sky.position.z = 0.035; win.add(sky);
  box(0.04, 0.76, 0.03, "#f1ebe0", [0, 0, 0.05], [0, 0, 0], win);
  box(1.05, 0.05, 0.12, "#f1ebe0", [0, -0.46, 0.05], [0, 0, 0], win); // sill
  for (let i = 0; i < 3; i++) { // herbs on the sill
    cyl(0.04, 0.032, 0.07, "#c4703f", [-0.3 + i * 0.3, -0.39, 0.06], win, 7);
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), M(i % 2 ? "#4f8a4a" : "#6aa35a")); leaf.position.set(-0.3 + i * 0.3, -0.31, 0.06); win.add(leaf);
  }
  const blind = box(0.9, 0.12, 0.04, "#d65a4a", [0, 0.4, 0.07], [0, 0, 0], win); blind.castShadow = false;

  // worktop clutter: kettle, toaster, utensil pot, fruit bowl on the table later
  const kettle = new THREE.Group(); kettle.position.set(1.15, TOP + 0.04, D0 + 0.32); room.add(kettle);
  cyl(0.08, 0.1, 0.2, "#e86f5b", [0, 0.1, 0], kettle); cyl(0.03, 0.05, 0.04, "#e86f5b", [0, 0.22, 0], kettle);
  box(0.04, 0.12, 0.04, "#3a3330", [-0.11, 0.12, 0], [0, 0, 0], kettle); box(0.04, 0.02, 0.12, "#e86f5b", [0.1, 0.13, 0], [0, 0, -0.6], kettle);
  box(0.26, 0.16, 0.16, "#c3c9cf", [-1.6, TOP + 0.12, D0 + 0.32], [0, 0.1, 0], room); // toaster
  for (const s of [1, -1]) box(0.17, 0.005, 0.03, "#2b2b2b", [-1.6, TOP + 0.205, D0 + 0.32 + s * 0.035], [0, 0.1, 0], room, false);
  cyl(0.06, 0.05, 0.14, "#5d7fa3", [-1.15, TOP + 0.11, D0 + 0.2], room, 8);
  for (let i = 0; i < 4; i++) box(0.012, 0.2, 0.012, i % 2 ? "#8a6142" : "#2b2b2b", [-1.15 + (i - 1.5) * 0.02, TOP + 0.25, D0 + 0.2], [0, 0, (i - 1.5) * 0.15], room);

  // fridge (right), with magnets and a laminated list
  const fr = new THREE.Group(); fr.position.set(2.1, 0, D0 + 0.38); room.add(fr);
  box(0.8, 1.95, 0.72, o.fridge, [0, 0.975, 0], [0, 0, 0], fr);
  box(0.78, 0.01, 0.01, "#cfc9bd", [0, 1.25, 0.365], [0, 0, 0], fr, false);
  for (const y of [1.0, 1.55]) box(0.03, 0.3, 0.04, "#cfc9bd", [-0.33, y, 0.38], [0, 0, 0], fr);
  box(0.24, 0.32, 0.005, "#ffffff", [0.1, 1.55, 0.364], [0, 0, 0.04], fr, false); // the list (laminated)
  for (let i = 0; i < 6; i++) box(0.16, 0.012, 0.004, i === 0 ? "#d65a4a" : "#555a66", [0.1 + (i === 0 ? 0 : -0.02), 1.66 - i * 0.045, 0.368], [0, 0, 0.04], fr, false);
  for (const [mx, my, c] of [[0.1, 1.73, "#f2c94c"], [-0.15, 1.4, "#5d7fa3"], [0.25, 1.1, "#6aa35a"], [-0.05, 0.9, "#d65a4a"]]) box(0.05, 0.05, 0.02, c, [mx, my, 0.37], [0, 0, 0], fr);

  // round kitchen table with a gingham cloth, fruit bowl and mugs
  const table = new THREE.Group(); table.position.set(0.05, 0, -0.25); room.add(table);
  cyl(0.06, 0.08, 0.68, o.wood, [0, 0.34, 0], table, 8);
  cyl(0.28, 0.3, 0.04, o.wood, [0, 0.02, 0], table, 10);
  cyl(0.46, 0.46, 0.04, o.wood, [0, 0.7, 0], table, 16);
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.1, 16, 1, true), M(o.cloth, { side: THREE.DoubleSide })); cloth.position.y = 0.67; table.add(cloth);
  cyl(0.5, 0.5, 0.012, o.cloth, [0, 0.725, 0], table, 16);
  for (let i = -2; i <= 2; i++) { box(0.98 - Math.abs(i) * 0.18, 0.002, 0.06, o.clothCheck, [0, 0.733, i * 0.18], [0, 0, 0], table, false); box(0.06, 0.003, 0.98 - Math.abs(i) * 0.18, o.clothCheck, [i * 0.18, 0.734, 0], [0, 0, 0], table, false); }
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M("#5d7fa3", { side: THREE.DoubleSide })); bowl.position.set(0.0, 0.86, -0.3); table.add(bowl);
  for (const [fx, fz, c] of [[0, 0, "#e86f5b"], [0.06, -0.05, "#f2c94c"], [-0.06, -0.03, "#6aa35a"], [0.02, 0.06, "#e86f5b"]]) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), M(c)); f.position.set(fx, 0.8, -0.3 + fz * 0.6); f.castShadow = true; table.add(f);
  }
  for (const [mx, mz, c] of [[-0.28, -0.18, "#f2c94c"], [0.3, -0.2, "#e86f5b"]]) { cyl(0.04, 0.035, 0.09, c, [mx, 0.785, mz], table, 8); }

  // chairs, angled like the sofa/armchair so the existing camera framing works
  const seatAnchor = (grp, top) => ({ position: new THREE.Vector3(0, top, 0.06).applyAxisAngle(new THREE.Vector3(0, 1, 0), grp.rotation.y).add(grp.position), rotationY: grp.rotation.y });
  const place = (x, z, rot) => { const c = chair(o.chair); c.group.position.set(x, 0, z); c.group.rotation.y = rot; room.add(c.group); return seatAnchor(c.group, c.seatTop); };
  const left = place(-0.62, -0.72, 0.68), right = place(0.74, -0.62, -0.68), side = place(-1.2, -0.25, 1.05);

  // props
  const props = {}, inserts = {};
  if (o.props.includes("dishwasher")) {
    // door folds down, bottom rack slides out, plates all lined up facing the middle (Martin's system)
    const door = box(0.56, 0.02, 0.62, o.steel, [0.1, 0.11, FRONT + 0.31], [0, 0, 0], room);
    box(0.5, 0.01, 0.56, "#9aa3ab", [0.1, 0.125, FRONT + 0.31], [0, 0, 0], room, false);
    const rack = new THREE.Group(); rack.position.set(0.1, 0.22, FRONT + 0.2); room.add(rack);
    const wire = M("#8a9096");
    box(0.5, 0.01, 0.48, wire, [0, 0, 0], [0, 0, 0], rack);
    for (const s of [1, -1]) box(0.5, 0.1, 0.01, wire, [0, 0.05, s * 0.24], [0, 0, 0], rack, false);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) plate(rack, [s * 0.12, 0.1, -0.2 + i * 0.075], [Math.PI / 2, 0, s * 0.35], i % 3 === 2 ? "#cfe3f2" : "#f7f5ef");
    const spoon = box(0.03, 0.26, 0.02, "#a0703f", [0, 0.16, 0.18], [0.2, 0, 0.1], rack); spoon.castShadow = true; // the wooden spoon
    props.dishwasher = rack; door.name = "dishwasherDoor";
    inserts.dishwasher = { position: [0.5, 0.95, FRONT + 1.0], look: [0.1, 0.25, FRONT + 0.2], fov: 38 };
  }

  if (o.props.includes("phone") || o.props.includes("burnerPhone")) { // "burnerPhone" kept as an alias
    const p = new THREE.Vector3(0.12, 0.737, -0.02); // on the table, front edge, between them
    props.phone = smartphone(room, p.toArray(), { rotY: 0, screen: opts.phoneScreen || opts.phoneLines });
    props.burnerPhone = props.phone;
    inserts.phone = inserts.burnerPhone = phoneInsert(p);
  }

  if (o.props.includes("yoghurt")) {
    const p = new THREE.Vector3(-0.02, 0.737, -0.08); // on the table, Sandra's side, front edge
    props.yoghurt = yoghurt(room, p.toArray(), r);
    inserts.yoghurt = { position: [p.x + 0.2, p.y + 0.3, p.z + 0.55], look: [p.x, p.y + 0.06, p.z], fov: 34 };
  }

  // bright daytime lighting
  scene.add(new THREE.HemisphereLight("#fff6e6", "#b89a80", 1.35));
  const key = new THREE.DirectionalLight("#ffeccc", 2.3); key.position.set(2.2, 4.2, 3.6); key.target.position.set(0, 0.6, -0.8);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 0.5, far: 12 });
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight("#d6e8ff", 0.75); fill.position.set(-3, 2.2, 2.5); scene.add(fill);
  const sun = new THREE.PointLight("#fff1c8", 1.2, 4, 1.5); sun.position.set(-0.5, 1.7, D0 + 0.5); scene.add(sun); // light through the window
  scene.background = new THREE.Color("#2a2220");
  scene.fog = new THREE.Fog("#d9c9a0", 7, 14);

  const seats = {
    chairLeft: left, chairRight: right, chairSide: side,
    worktop: { position: new THREE.Vector3(0.8, TOP + 0.04, D0 + 0.34), rotationY: -0.2 },   // cat spot: up on the worktop (Martin hates this)
    floor: { position: new THREE.Vector3(1.25, 0.01, 0.35), rotationY: -0.4 },               // cat spot: on the floor by Martin
  };
  Object.assign(seats, { sofa: left, armchair: right, sofaLeft: side }); // living-room names still work
  const cameraHints = { wide: { position: [-0.2, 1.5, 4.45], look: [-0.2, 0.86, -0.7], fov: 49 }, inserts };
  if (opts.confessional) { // Martin's confessional: a chair pulled out in front of the table, facing the camera
    const c = chair(o.chair); c.group.position.set(0.15, 0, 0.55); room.add(c.group);
    seats.confessional = seatAnchor(c.group, c.seatTop);
    cameraHints.confessional = { position: [0.55, 1.2, 3.0], look: [0.1, 0.85, 0], fov: 40 };
  }
  return { root: room, seats, props, cameraHints };
}
