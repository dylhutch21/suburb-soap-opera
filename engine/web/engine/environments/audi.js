// Kevin's white leased Audi, seen from the front through the windscreen: Kevin in the driver's seat (UK right-hand
// drive), a passenger beside him. Dashboard and wheel low in front, pillars and roof framing the shot, rear seats and the
// rear window behind them.
//   options: { night: true }  parked on a dark street (stakeouts): streetlight through the side glass, dash glow
//            outside: "house" (default by day: Kevin's brick garage and white garage door behind the car) | "street" (default at night)
// Seats: "driver", "passenger". Characters face the camera (+z).
import * as THREE from "three";
import { rng } from "../util/math.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, mat, pos, parent, rot = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === "string" ? M(mat) : mat); m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function build(scene, opts = {}) {
  const o = { night: false, ...opts }, outside = o.outside || (o.night ? "street" : "house");
  const room = new THREE.Group(); room.name = "env:audi"; scene.add(room);
  const seatC = "#4d5159", cab = "#555961", lining = o.night ? "#6d7076" : "#a3a5aa", dash = "#454950";
  const SX = 0.31; // seat centres either side of the middle
  // front seats (driver on the right of the car = screen right, since we look back at them)
  for (const x of [-SX, SX]) {
    box(0.5, 0.14, 0.5, seatC, [x, 0.22, -0.05], room);                       // cushion
    box(0.5, 0.78, 0.14, seatC, [x, 0.72, -0.34], room, [-0.16, 0, 0]);       // backrest
    box(0.26, 0.2, 0.12, seatC, [x, 1.22, -0.44], room, [-0.16, 0, 0]);       // headrest
  }
  box(0.2, 0.32, 0.6, cab, [0, 0.3, 0.05], room);                             // centre console
  box(1.7, 0.04, 2.6, "#26282c", [0, 0.0, -0.2], room, [0, 0, 0], false);     // floor
  // dashboard across the front, low: it hides the legs, not the people
  box(1.7, 0.2, 0.42, dash, [0, 0.4, 0.62], room);
  box(1.7, 0.06, 0.3, "#3a3d43", [0, 0.52, 0.55], room, [-0.25, 0, 0]);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 24), M("#121314")); // steering wheel in front of the driver
  wheel.position.set(-SX, 0.6, 0.38); wheel.rotation.set(-0.5, 0, 0); room.add(wheel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), M("#1a1a1a")); hub.position.copy(wheel.position); hub.rotation.set(Math.PI / 2 - 0.45, 0, 0); room.add(hub);
  const glow = new THREE.MeshBasicMaterial({ color: o.night ? "#7fd0ff" : "#2a3a48" });
  box(0.3, 0.06, 0.02, glow, [-SX, 0.52, 0.44], room, [-0.4, 0, 0], false);    // instrument cluster (glows at night)
  box(0.24, 0.12, 0.02, glow, [0, 0.54, 0.46], room, [-0.3, 0, 0], false);    // infotainment screen
  // cabin shell: roof lining, doors, pillars, rear bench and rear window
  box(1.8, 0.06, 2.4, new THREE.MeshBasicMaterial({ color: o.night ? "#3a3d48" : "#b9bbbf" }), [0, 1.72, -0.3], room, [0, 0, 0], false); // roof lining (unlit colour: never a black band)
  for (const s of [-1, 1]) {
    box(0.06, 0.62, 2.4, "#e9edf0", [s * 0.86, 0.36, -0.3], room, [0, 0, 0], false);  // doors (white bodywork)
    box(0.05, 0.6, 2.3, cab, [s * 0.82, 0.38, -0.3], room, [0, 0, 0], false);          // door cards
    box(0.07, 1.2, 0.07, "#1d1f23", [s * 0.84, 1.1, 0.68], room, [0.35, 0, 0], false); // A-pillars, raked
    box(0.06, 0.75, 0.12, lining, [s * 0.84, 1.32, -0.75], room, [0, 0, 0], false);      // B-pillars
  }
  box(1.5, 0.18, 0.5, cab, [0, 0.3, -1.1], room);                             // rear bench
  box(1.5, 0.55, 0.12, cab, [0, 0.62, -1.35], room, [-0.2, 0, 0]);
  const RZ = -1.62, wx = 0.6, wy0 = 0.92, wy1 = 1.5;
  box(1.8, wy0, 0.06, lining, [0, wy0 / 2, RZ], room, [0, 0, 0], false);
  box(1.8, 1.75 - wy1, 0.06, lining, [0, (wy1 + 1.75) / 2, RZ], room, [0, 0, 0], false);
  for (const s of [-1, 1]) box(0.9 - wx, wy1 - wy0, 0.06, lining, [s * (wx + 0.9) / 2, (wy0 + wy1) / 2, RZ], room, [0, 0, 0], false);
  for (const [w, h, x, y] of [[2 * wx + 0.06, 0.04, 0, wy0], [2 * wx + 0.06, 0.04, 0, wy1], [0.04, wy1 - wy0, -wx, (wy0 + wy1) / 2], [0.04, wy1 - wy0, wx, (wy0 + wy1) / 2]])
    box(w, h, 0.08, "#1a1b1e", [x, y, RZ + 0.02], room, [0, 0, 0], false);
  // windscreen frame: the camera looks in through the glass, so the frame edges sit at the edges of the shot
  box(1.9, 0.06, 0.08, "#1d1f23", [0, 1.7, 0.9], room, [0, 0, 0], false);     // header rail
  // white bodywork round the glass: the shot is the front of the car, so the roof edge and bonnet read as an Audi, not a box
  const body = o.night ? "#c9ccd2" : "#eef1f3";
  box(1.94, 0.12, 0.16, body, [0, 1.8, 0.86], room, [0, 0, 0], false);       // roof edge above the windscreen
  box(1.9, 0.04, 2.7, body, [0, 1.84, -0.4], room, [0, 0, 0], false);        // roof skin
  for (const s of [-1, 1]) box(0.12, 1.22, 0.1, body, [s * 0.93, 1.17, 0.74], room, [0.35, 0, 0], false); // pillar bodywork outside the black trim
  const paint = canvasTex(256, 256, (g, w, h) => { // glossy paint: sky reflection at the back, a soft highlight band, two creases
    const n = o.night, grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, n ? "#5b6170" : "#8d939c"); grd.addColorStop(0.35, n ? "#8b909c" : "#c4c8ce"); grd.addColorStop(1, n ? "#a7abb4" : "#b3b8bf");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w * 0.5, h * 0.45); g.rotate(-0.5); const hl = g.createLinearGradient(0, -30, 0, 30);
    hl.addColorStop(0, "rgba(255,255,255,0)"); hl.addColorStop(0.5, n ? "rgba(255,210,150,0.35)" : "rgba(255,255,255,0.7)"); hl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hl; g.fillRect(-w, -30, 2 * w, 60); g.restore();
    g.strokeStyle = n ? "rgba(40,44,56,0.5)" : "rgba(120,126,136,0.45)"; g.lineWidth = 3;
    for (const x of [0.27, 0.73]) { g.beginPath(); g.moveTo(w * x, 0); g.lineTo(w * (x + (x < 0.5 ? -0.05 : 0.05)), h); g.stroke(); }
  });
  const bonnetTop = new THREE.MeshLambertMaterial({ map: paint }), bonnetSide = M(body);
  const bonnet = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.05, 1.2), [bonnetSide, bonnetSide, bonnetTop, bonnetSide, bonnetSide, bonnetSide]);
  bonnet.position.set(0, 0.6, 1.5); bonnet.rotation.x = 0.1; bonnet.receiveShadow = true; room.add(bonnet); // bonnet, sloping down to the nose
  box(1.94, 0.012, 0.02, "#9a9ea6", [0, 0.64, 1.0], room, [0.1, 0, 0], false); // bonnet shut line
  box(1.9, 0.04, 0.12, "#2a2c30", [0, 0.64, 0.93], room, [0, 0, 0], false);  // wiper scuttle
  for (const s of [-1, 1]) box(0.36, 0.035, 0.03, "#111", [s * 0.3, 0.665, 0.95], room, [0, 0, s * 0.08], false); // wipers
  // sides above the doors: window frames, tinted glass and B-pillars, so no gap shows round the pillars
  const glass = new THREE.MeshLambertMaterial({ color: o.night ? "#1a2236" : "#3c4656", transparent: true, opacity: 0.55 });
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.12, 2.5), glass); side.position.set(s * 0.9, 1.24, -0.4); room.add(side);
    box(0.08, 0.08, 2.6, body, [s * 0.92, 1.8, -0.4], room, [0, 0, 0], false);   // cant rail along the roof edge
    box(0.08, 0.1, 2.6, body, [s * 0.92, 0.68, -0.4], room, [0, 0, 0], false);   // door top / window line
    box(0.09, 1.14, 0.14, body, [s * 0.92, 1.24, -0.75], room, [0, 0, 0], false);  // B-pillar
    box(0.09, 1.14, 0.2, body, [s * 0.92, 1.24, -1.6], room, [0, 0, 0], false);   // C-pillar
  }
  // the nose: bumper, dark grille, headlights, a blank white plate; road underneath
  box(1.94, 0.42, 0.2, body, [0, 0.3, 2.12], room, [0, 0, 0], false);
  box(0.8, 0.3, 0.04, "#1b1c1f", [0, 0.34, 2.23], room, [0, 0, 0], false);
  box(0.44, 0.1, 0.02, "#f4f4f0", [0, 0.24, 2.26], room, [0, 0, 0], false);
  const lamp = new THREE.MeshBasicMaterial({ color: o.night ? "#fff6dc" : "#d8dde2" });
  for (const s of [-1, 1]) box(0.42, 0.08, 0.04, lamp, [s * 0.7, 0.45, 2.22], room, [0, 0, 0], false);
  box(12, 0.02, 14, o.night ? "#20232b" : "#7d7a74", [0, -0.01, 0], room, [0, 0, 0], false); // road / drive
  // outside, through the rear and side windows
  if (outside === "house") { // Kevin's garage: brick front, a white sectional door behind the car, concrete lintel (plane 9m x 6m, ground at y 0)
    const r = rng(77), PX = 2048 / 9, Y = (y) => (5 - y) * PX, X = (x) => (x + 4.5) * PX;
    const wallTex = canvasTex(2048, 1366, (g, w, h) => {
      g.fillStyle = "#b9afa2"; g.fillRect(0, 0, w, h); const cols = ["#6f3328", "#7b3a2d", "#622c23", "#83412f", "#74362a"];
      const bw = 0.215 * PX, bh = 0.065 * PX, m = 0.01 * PX;
      for (let y = h, row = 0; y > -bh; y -= bh + m, row++) for (let x = (row % 2) * -(bw / 2); x < w; x += bw + m) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y - bh, bw, bh); }
      const x0 = X(-1.3), x1 = X(1.3), top = Y(2.1), bot = Y(0);
      g.fillStyle = "#a9a59c"; g.fillRect(x0 - 0.12 * PX, top - 0.2 * PX, x1 - x0 + 0.24 * PX, 0.2 * PX);  // concrete lintel
      g.fillStyle = "#3a3c40"; g.fillRect(x0 - 0.05 * PX, top, x1 - x0 + 0.1 * PX, bot - top);            // frame
      const door = g.createLinearGradient(0, top, 0, bot); door.addColorStop(0, "#d9dad6"); door.addColorStop(1, "#eeeeea");
      g.fillStyle = door; g.fillRect(x0, top + 0.03 * PX, x1 - x0, bot - top - 0.03 * PX);
      g.strokeStyle = "#b4b5b0"; g.lineWidth = 4;                                                        // sectional panels
      for (let k = 1; k < 4; k++) { const y = top + ((bot - top) * k) / 4; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
      g.strokeStyle = "#c9cac5"; g.lineWidth = 2;
      for (let k = 0; k < 4; k++) { const y = top + ((bot - top) * (k + 0.5)) / 4; g.beginPath(); g.moveTo(x0 + 10, y); g.lineTo(x1 - 10, y); g.stroke(); }
      g.fillStyle = "#8b8c88"; g.fillRect((x0 + x1) / 2 - 0.12 * PX, bot - 0.55 * PX, 0.24 * PX, 0.05 * PX);  // handle
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshLambertMaterial({ map: wallTex })); wall.position.set(0, 2, -2.6); room.add(wall);
  } else {
    const r = rng(9), street = canvasTex(512, 256, (g, w, h) => { // dark street: houses, lit windows, a streetlamp's glow
      g.fillStyle = "#0e1428"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#1a2036"; g.fillRect(0, h * 0.35, w, h * 0.65);
      for (let i = 0; i < 14; i++) { g.fillStyle = r() > 0.4 ? "#f2b866" : "#2b3350"; g.fillRect(r() * w, h * (0.45 + r() * 0.3), 18, 14); }
      const grd = g.createRadialGradient(w * 0.7, h * 0.25, 2, w * 0.7, h * 0.25, 60); grd.addColorStop(0, "rgba(255,200,120,0.9)"); grd.addColorStop(1, "rgba(255,200,120,0)");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: street })); back.position.set(0, 1.6, -2.6); room.add(back);
  }
  // lighting
  if (o.night) {
    scene.add(new THREE.HemisphereLight("#5a6a9a", "#1a1a22", 1.0));
    const lamp = new THREE.DirectionalLight("#ffc98a", 1.3); lamp.position.set(-3, 4, 2.5); lamp.target.position.set(0, 0.8, -0.3); scene.add(lamp, lamp.target); // streetlight through the side glass
    const fill = new THREE.DirectionalLight("#9fb4e6", 0.8); fill.position.set(2.5, 2, 4); scene.add(fill);
    const dashGlow = new THREE.PointLight("#7fd0ff", 0.6, 1.6, 1.5); dashGlow.position.set(0, 0.75, 0.4); room.add(dashGlow);
    scene.background = new THREE.Color("#0e1428");
  } else {
    scene.add(new THREE.HemisphereLight("#fff4e6", "#8a8f96", 1.4));
    const key = new THREE.DirectionalLight("#fff1dc", 1.8); key.position.set(-2, 5, 4); key.target.position.set(0, 0.8, -0.3);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004;
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 12 });
    scene.add(key, key.target);
    const fill = new THREE.DirectionalLight("#cfe3ff", 0.6); fill.position.set(3, 2, 3); scene.add(fill);
    scene.background = new THREE.Color("#8a8f96");
  }
  const seat = (x) => ({ position: new THREE.Vector3(x, 0.3, -0.02), rotationY: 0 });
  return {
    root: room,
    seats: { driver: seat(-SX), passenger: seat(SX) },
    props: {},
    cameraHints: { closeSide: 0.15, wide: { position: [0, 0.98, 4.2], look: [0, 1.0, -0.2], fov: 36 } },
  };
}
