// Doris's mobility scooter: a four-wheeled shopping scooter with a padded captain's seat and armrests, a tiller with
// handlebars at lap height and a wire basket on the front. Local axes: the rider faces +z.
//   scooter(parent, [x,y,z], { rotY, color })  returns { group, seatTop } (seatTop: local y of the cushion)
import * as THREE from "three";
import { model } from "../util/models.js";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
function box(w, h, d, mat, pos, parent, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(r, h, mat, pos, parent, rot = [0, 0, 0], seg = 14, r2 = r) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, h, seg), mat); m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

export function scooter(parent, pos, { rotY = 0, color = "#8e1f2f", useModel = true } = {}) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; parent.add(g);
  // useModel: the Blender build (src/blender/scooter.py), if preloaded; same footprint and seatTop
  const built = useModel && model("scooter", { colors: { body: color } });
  if (built) { g.add(built); return { group: g, seatTop: 0.62 }; }
  const body = M(color), trim = M("#2a2b2f"), chrome = M("#c9ccd1"), tyre = M("#1b1b1d"), seatM = M("#2f3036"), wire = M("#9aa0a8");
  // base deck and shroud
  box(0.56, 0.1, 1.12, trim, [0, 0.16, 0.02], g);                         // chassis
  box(0.58, 0.05, 0.62, M("#3a3b40"), [0, 0.235, 0.1], g);                 // footplate
  box(0.6, 0.26, 0.42, body, [0, 0.3, -0.36], g);                          // rear shroud (battery box)
  box(0.5, 0.3, 0.26, body, [0, 0.33, 0.52], g, [-0.35, 0, 0]);            // front shroud
  for (const s of [1, -1]) box(0.06, 0.05, 0.1, M("#f4f0d8"), [s * 0.17, 0.33, 0.66], g);  // headlights
  box(0.5, 0.05, 0.05, M("#c0392b"), [0, 0.36, -0.58], g);                 // rear reflector
  // wheels
  for (const [x, z] of [[0.3, 0.44], [-0.3, 0.44], [0.3, -0.38], [-0.3, -0.38]]) {
    cyl(0.12, 0.08, tyre, [x, 0.12, z], g, [0, 0, Math.PI / 2], 14);
    cyl(0.06, 0.085, chrome, [x, 0.12, z], g, [0, 0, Math.PI / 2], 10);
  }
  // seat post, cushion, backrest and armrests
  const seatTop = 0.62;
  cyl(0.035, 0.22, chrome, [0, 0.43, -0.18], g);
  box(0.5, 0.09, 0.46, seatM, [0, seatTop - 0.045, -0.16], g);
  box(0.48, 0.48, 0.09, seatM, [0, seatTop + 0.22, -0.4], g, [-0.12, 0, 0]);
  box(0.44, 0.1, 0.06, seatM, [0, seatTop + 0.5, -0.43], g, [-0.12, 0, 0]);   // headrest pad
  for (const s of [1, -1]) {
    box(0.06, 0.05, 0.36, trim, [s * 0.29, seatTop + 0.17, -0.14], g);         // armrest
    box(0.03, 0.17, 0.03, chrome, [s * 0.29, seatTop + 0.08, -0.28], g);
  }
  // tiller, handlebars, mirror and basket
  const till = new THREE.Group(); till.position.set(0, 0.36, 0.5); till.rotation.x = -0.5; g.add(till); // low tiller: bars at lap height, rider stays in view
  cyl(0.04, 0.4, trim, [0, 0.2, 0], till);
  box(0.22, 0.1, 0.08, body, [0, 0.4, 0], till);                          // console
  cyl(0.02, 0.5, trim, [0, 0.44, 0.02], till, [0, 0, Math.PI / 2], 8);      // handlebar
  for (const s of [1, -1]) cyl(0.026, 0.1, M("#151515"), [s * 0.22, 0.44, 0.02], till, [0, 0, Math.PI / 2], 8);
  const basket = new THREE.Group(); basket.position.set(0, 0.22, 0.17); till.add(basket);
  box(0.36, 0.2, 0.24, new THREE.MeshLambertMaterial({ color: "#9aa0a8", transparent: true, opacity: 0.55 }), [0, 0, 0], basket);
  for (const x of [-0.18, 0, 0.18]) box(0.01, 0.2, 0.24, wire, [x, 0, 0], basket);
  box(0.37, 0.015, 0.25, wire, [0, 0.1, 0], basket);
  return { group: g, seatTop };
}
