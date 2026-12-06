// Reusable low-poly living room. build() returns seat anchors + camera hints.
// Options: colours (see DEFAULTS: wall, sofa, curtains, art [3 colours]…) restyle it as another house (Kevin and Janet's: s1e09).
//          { wide: {position, look, fov} } overrides the wide.
//          { props: ["book"] } puts a cheap "Dominate Your Cat" paperback on the coffee table, Martin's end (insert shot).
//          { props: ["trophy"] } a bowls trophy on the coffee table with a legible plaque (options.trophyText: lines; insert shot "trophy").
//          { scooter: true } parks Doris's mobility scooter left of the sofa (seat "scooter");
//          { standing: true } adds standing marks: "standBack" (behind the armchair) and "standRight".
import * as THREE from "three";
import { rng, lerp } from "../util/math.js";
import { scooter } from "../props/scooter.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, color, pos, rot = [0, 0, 0], parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "string" ? M(color) : color);
  m.position.set(...pos); m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

export const DEFAULTS = {
  wall: "#a9bf9f", wallSide: "#c9b28e", floor: "#b98a5e", skirting: "#f1ebe0", rug: "#c9644f", rugBorder: "#e8d3a8",
  sofa: "#5d7fa3", armchair: "#c98b4a", wood: "#7a5232", lampShade: "#f4e3bf", sky: "#bfe3ff", curtains: "#d98f6a", art: ["#e7c86a", "#7fb0c9", "#d65a4a"], seed: 7, props: [],
};

function sofa(color, seats = 2) {
  const g = new THREE.Group(), w = 0.62 * seats + 0.3, dark = "#" + new THREE.Color(color).multiplyScalar(0.85).getHexString();
  box(w, 0.2, 0.62, dark, [0, 0.12, 0], [0, 0, 0], g); // base
  for (let i = 0; i < seats; i++) box(0.6, 0.12, 0.56, color, [(-(seats - 1) / 2 + i) * 0.62, 0.27, 0.03], [0, 0, 0], g); // cushions
  box(w, 0.5, 0.18, dark, [0, 0.43, -0.25], [-0.12, 0, 0], g); // back
  for (let i = 0; i < seats; i++) box(0.56, 0.32, 0.12, color, [(-(seats - 1) / 2 + i) * 0.62, 0.5, -0.15], [-0.18, 0, 0], g);
  for (const s of [1, -1]) box(0.16, 0.42, 0.66, dark, [s * (w / 2 - 0.08), 0.24, 0], [0, 0, 0], g);
  for (const sx of [1, -1]) for (const sz of [1, -1]) box(0.05, 0.05, 0.05, "#3a2a1e", [sx * (w / 2 - 0.08), 0.0, sz * 0.26], [0, 0, 0], g);
  return { group: g, seatTop: 0.33 };
}

function plant(parent, pos, r) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  box(0.26, 0.3, 0.26, "#c4703f", [0, 0.15, 0], [0, 0.3, 0], g);
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(lerp(0.13, 0.2, r()), 0), M(i % 2 ? "#4f8a4a" : "#6aa35a"));
    leaf.position.set((r() - 0.5) * 0.3, 0.45 + r() * 0.45, (r() - 0.5) * 0.3); leaf.castShadow = true; g.add(leaf);
  }
}

function bookCover() { // self-published look: loud red, shouty title, clip-art cat, car-park price sticker
  const c = document.createElement("canvas"); c.width = 384; c.height = 512; const g = c.getContext("2d");
  g.fillStyle = "#d8352a"; g.fillRect(0, 0, 384, 512);
  g.fillStyle = "#f4c430"; g.fillRect(0, 0, 384, 26); g.fillRect(0, 486, 384, 26);
  g.fillStyle = "#fff6dc"; g.textAlign = "center"; g.font = "900 64px Arial Black, Impact, sans-serif";
  g.fillText("DOMINATE", 192, 104); g.fillText("YOUR CAT", 192, 172);
  g.fillStyle = "#f4c430"; g.font = "bold 22px Arial, sans-serif"; g.fillText("BE THE ALPHA. IN 7 DAYS.", 192, 212);
  g.fillStyle = "#1d1d1d"; // cat silhouette
  g.beginPath(); g.ellipse(192, 380, 78, 62, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(192, 290, 48, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(150, 268); g.lineTo(158, 222); g.lineTo(184, 252); g.fill();
  g.beginPath(); g.moveTo(234, 268); g.lineTo(226, 222); g.lineTo(200, 252); g.fill();
  g.lineWidth = 16; g.strokeStyle = "#1d1d1d"; g.lineCap = "round"; g.beginPath(); g.moveTo(262, 410); g.quadraticCurveTo(320, 400, 306, 330); g.stroke();
  g.fillStyle = "#f4c430"; g.beginPath(); g.arc(174, 288, 8, 0, Math.PI * 2); g.arc(210, 288, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#fff6dc"; g.font = "bold 20px Arial, sans-serif"; g.fillText("by G. Pratt", 192, 474);
  g.save(); g.translate(318, 300); g.rotate(0.25); // price sticker
  g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#d8352a"; g.font = "900 30px Arial Black, Impact, sans-serif"; g.fillText("£40", 0, 11); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function book(parent, pos, rotY) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; parent.add(g);
  const pages = M("#f3ecd6"), spine = M("#b52a21"), cover = new THREE.MeshLambertMaterial({ map: bookCover() });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.2), [pages, spine, cover, spine, pages, pages]);
  b.position.y = 0.015; b.castShadow = true; b.receiveShadow = true; g.add(b);
  return g;
}

// a bowls trophy: wooden plinth with an engraved brass plaque (canvas text, so it reads in a photo), gold cup, a bowl on top
function trophy(room, pos, lines) {
  const g = new THREE.Group(); g.position.set(...pos); room.add(g);
  const gold = M("#d9b13b"), wood = M("#5a3a22");
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.14), wood); base.position.y = 0.045; base.castShadow = true; g.add(base);
  const c = document.createElement("canvas"); c.width = 512; c.height = 200; const x = c.getContext("2d");
  x.fillStyle = "#e2c25a"; x.fillRect(0, 0, 512, 200); x.strokeStyle = "#8a6a1e"; x.lineWidth = 10; x.strokeRect(8, 8, 496, 184);
  x.fillStyle = "#2a1d0a"; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach((l, i) => { x.font = `bold ${i === 0 ? 46 : 40}px Arial, sans-serif`; x.fillText(l, 256, 48 + i * 54); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.066), new THREE.MeshBasicMaterial({ map: tex })); plaque.position.set(0, 0.045, 0.0705); g.add(plaque);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.08, 8), gold); stem.position.y = 0.13; g.add(stem);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.035, 0.12, 10), gold); cup.position.y = 0.23; cup.castShadow = true; g.add(cup);
  for (const s of [1, -1]) { const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 4, 8, Math.PI), gold); hdl.position.set(s * 0.075, 0.23, 0); hdl.rotation.z = -s * Math.PI / 2; g.add(hdl); }
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M("#1f1f24")); bowl.position.y = 0.335; bowl.castShadow = true; g.add(bowl);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 8), M("#f2c94c")); spot.position.set(0, 0.335, 0.046); g.add(spot);
  return g;
}

export function build(scene, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, r = rng(o.seed), room = new THREE.Group(); room.name = "env:livingRoom"; scene.add(room);
  const W = 6, D0 = -2.2, D1 = 4.8, H = 3.0;

  // floor planks
  for (let i = 0, x = -W / 2; x < W / 2; i++, x += 0.32) {
    const c = new THREE.Color(o.floor).multiplyScalar(lerp(0.9, 1.06, r()));
    const p = box(0.315, 0.04, D1 - D0, M("#" + c.getHexString()), [x + 0.16, -0.02, (D0 + D1) / 2], [0, 0, 0], room); p.castShadow = false;
  }
  // walls + skirting
  box(W, H, 0.1, o.wall, [0, H / 2, D0 - 0.05], [0, 0, 0], room).castShadow = false;
  box(W + 0.2, 0.08, D1 - D0, new THREE.MeshBasicMaterial({ color: "#d8cdb8" }), [0, H + 0.04, (D0 + D1) / 2], [0, 0, 0], room).castShadow = false; // ceiling (casts no shadow, so the sun still reaches the room)
  box(0.1, H, D1 - D0, o.wallSide, [-W / 2 - 0.05, H / 2, (D0 + D1) / 2], [0, 0, 0], room).castShadow = false;
  box(0.1, H, D1 - D0, o.wallSide, [W / 2 + 0.05, H / 2, (D0 + D1) / 2], [0, 0, 0], room).castShadow = false;
  box(W, 0.12, 0.04, o.skirting, [0, 0.06, D0 + 0.02], [0, 0, 0], room);
  for (const s of [1, -1]) box(0.04, 0.12, D1 - D0, o.skirting, [s * (W / 2 - 0.02), 0.06, (D0 + D1) / 2], [0, 0, 0], room);
  // dado rail
  box(W, 0.05, 0.05, o.skirting, [0, 1.0, D0 + 0.02], [0, 0, 0], room);

  // window on back wall
  const win = new THREE.Group(); win.position.set(-0.55, 1.65, D0 + 0.02); room.add(win);
  box(1.3, 1.15, 0.06, o.skirting, [0, 0, 0], [0, 0, 0], win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.0), new THREE.MeshBasicMaterial({ color: o.sky }));
  sky.position.z = 0.035; win.add(sky);
  box(0.05, 1.0, 0.04, o.skirting, [0, 0, 0.05], [0, 0, 0], win); box(1.14, 0.05, 0.04, o.skirting, [0, 0.05, 0.05], [0, 0, 0], win);
  box(1.4, 0.06, 0.16, o.skirting, [0, -0.6, 0.07], [0, 0, 0], win);
  for (const s of [1, -1]) box(0.32, 1.45, 0.06, o.curtains, [s * 0.82, -0.05, 0.19], [0, 0, s * 0.02], win); // curtains, hung just in front of the sill so it never pokes through

  // picture frames
  const frame = (x, y, w, h, art) => { box(w, h, 0.04, "#3c2c22", [x, y, D0 + 0.03], [0, 0, 0], room); box(w - 0.08, h - 0.08, 0.02, art, [x, y, D0 + 0.055], [0, 0, 0], room); };
  frame(0.75, 1.75, 0.5, 0.62, o.art[0]); frame(1.35, 1.6, 0.36, 0.36, o.art[1]);
  box(0.18, 0.18, 0.02, o.art[2], [0.75, 1.75, D0 + 0.07], [0, 0, 0.785], room);

  // clock (side wall right)
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12), M("#f7f3ea"));
  clock.rotation.z = Math.PI / 2; clock.position.set(W / 2 - 0.02, 1.95, -0.9); room.add(clock);
  box(0.01, 0.1, 0.012, "#222", [W / 2 - 0.045, 1.98, -0.9], [0, 0, 0], room); box(0.01, 0.012, 0.08, "#222", [W / 2 - 0.045, 1.95, -0.87], [0, 0, 0], room);

  // bookshelf back-right
  const shelf = new THREE.Group(); shelf.position.set(2.2, 0, D0 + 0.22); room.add(shelf);
  box(0.9, 1.7, 0.36, o.wood, [0, 0.85, 0], [0, 0, 0], shelf);
  for (let k = 0; k < 4; k++) {
    let x = -0.38;
    while (x < 0.34) {
      const bw = lerp(0.05, 0.1, r()), bh = lerp(0.22, 0.32, r());
      box(bw, bh, 0.24, ["#c9644f", "#e8c25a", "#5d7fa3", "#78b37a", "#efe6d2", "#9b7ed6"][Math.floor(r() * 6)], [x + bw / 2, 0.12 + k * 0.4 + bh / 2, 0.08], [0, 0, (r() - 0.5) * 0.08], shelf);
      x += bw + 0.012;
    }
  }
  // floor lamp back-left
  const lamp = new THREE.Group(); lamp.position.set(-2.45, 0, -1.85); room.add(lamp);
  box(0.3, 0.04, 0.3, "#2e2e2e", [0, 0.02, 0], [0, 0, 0], lamp); box(0.04, 1.5, 0.04, "#2e2e2e", [0, 0.77, 0], [0, 0, 0], lamp);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.32, 8, 1, true), M(o.lampShade, { side: THREE.DoubleSide, emissive: "#6b5a3a" }));
  shade.position.y = 1.6; lamp.add(shade);
  const lampLight = new THREE.PointLight("#ffcf8a", 2.2, 4.5, 1.6); lampLight.position.set(0, 1.55, 0); lamp.add(lampLight);

  plant(room, [2.35, 0, -0.6], r); plant(room, [-2.35, 0, 0.6], r);

  // rug + coffee table + props
  box(2.4, 0.012, 1.5, o.rugBorder, [0.05, 0.006, 0.05], [0, 0, 0], room).castShadow = false;
  box(2.2, 0.016, 1.3, o.rug, [0.05, 0.01, 0.05], [0, 0, 0], room).castShadow = false;
  const table = new THREE.Group(); table.position.set(0.05, 0, 0.05); room.add(table);
  box(0.9, 0.06, 0.5, o.wood, [0, 0.33, 0], [0, 0, 0], table);
  for (const sx of [1, -1]) for (const sz of [1, -1]) box(0.05, 0.3, 0.05, "#5a3a22", [sx * 0.38, 0.15, sz * 0.2], [0, 0, 0], table);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 10), M("#f7f5ef")); plate.position.set(-0.12, 0.37, 0.02); plate.castShadow = true; table.add(plate);
  for (let i = 0; i < 6; i++) box(0.015, 0.01, 0.015, "#b07a3e", [-0.12 + (r() - 0.5) * 0.14, 0.385, 0.02 + (r() - 0.5) * 0.12], [0, r() * 3, 0], table); // crumbs
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 8), M("#e86f5b")); mug.position.set(0.22, 0.41, -0.05); mug.castShadow = true; table.add(mug);
  const props = {}, inserts = {};
  if (o.props.includes("book")) {
    const p = new THREE.Vector3(0.34, 0.36, 0.2); // world: coffee table, Martin's end, front edge
    props.book = book(room, p.toArray(), -0.12);
    inserts.book = { position: [p.x + 0.02, p.y + 0.5, p.z + 0.4], look: [p.x, p.y + 0.02, p.z - 0.01], fov: 36 };
  }

  if (o.props.includes("trophy")) {
    const p = new THREE.Vector3(0.05, 0.36, 0.1); // world: middle of the coffee table
    props.trophy = trophy(room, p.toArray(), o.trophyText || ["SWINDON BOWLS", "OVER-60s DOUBLES", "2018"]);
    inserts.trophy = { position: [p.x + 0.05, p.y + 0.42, p.z + 0.75], look: [p.x, p.y + 0.2, p.z], fov: 34 };
  }

  // seating
  const s = sofa(o.sofa, 2); s.group.position.set(-0.78, 0, -0.8); s.group.rotation.y = 0.62; room.add(s.group);
  const a = sofa(o.armchair, 1); a.group.position.set(0.86, 0, -0.62); a.group.rotation.y = -0.62; room.add(a.group);
  const seatAnchor = (grp, localX, top) => {
    const p = new THREE.Vector3(localX, top, 0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), grp.rotation.y).add(grp.position);
    return { position: p, rotationY: grp.rotation.y };
  };

  // lighting rig
  const hemi = new THREE.HemisphereLight("#fff4e6", "#b89a80", 1.3); scene.add(hemi);
  const key = new THREE.DirectionalLight("#ffe7c4", 2.4); key.position.set(2.2, 4.2, 3.6); key.target.position.set(0, 0.6, -0.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 0.5, far: 12 });
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight("#cfe3ff", 0.7); fill.position.set(-3, 2.2, 2.5); scene.add(fill);
  const rim = new THREE.DirectionalLight("#fff1d6", 1.1); rim.position.set(-0.6, 2.5, -2); scene.add(rim);

  scene.background = new THREE.Color("#2a2220");
  scene.fog = new THREE.Fog("#c8b79a", 7, 14);

  const extra = {};
  if (o.scooter) { // Doris parked on her scooter between the sofa and the armchair, facing the room
    // parked back towards the wall (rear corner ~1cm off it) so the front basket clears the sofa's right-hand sitter's arm
    const rot = -0.12, sc = scooter(room, [0.2, 0, -1.55], { rotY: rot });
    extra.scooter = { position: new THREE.Vector3(0, sc.seatTop, -0.14).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(sc.group.position), rotationY: rot };
  }
  if (o.standing) { // standing marks; "floor" plants the feet (app.js grounds standing characters to it)
    extra.standBack = { position: new THREE.Vector3(1.25, 0.6, -1.5), rotationY: -0.45, legs: "stand", floor: 0 };
    extra.standRight = { position: new THREE.Vector3(1.62, 0.6, 0.05), rotationY: -0.95, legs: "stand", floor: 0 };
  }

  return {
    root: room,
    seats: {
      ...extra,
      sofa: seatAnchor(s.group, 0.31, s.seatTop), sofaLeft: seatAnchor(s.group, -0.31, s.seatTop),
      armchair: seatAnchor(a.group, 0, a.seatTop),
      rug: { position: new THREE.Vector3(0.05, 0.018, 0.62), rotationY: 0 },          // cat spot: on the rug in front of the table
      coffeeTable: { position: new THREE.Vector3(0.12, 0.36, 0.08), rotationY: 0 },  // cat spot: on the coffee table
    },
    props,
    cameraHints: { wide: { position: [-0.12, 1.62, 3.75], look: [-0.12, 0.7, -0.6], fov: 47 }, inserts },
  };
}
