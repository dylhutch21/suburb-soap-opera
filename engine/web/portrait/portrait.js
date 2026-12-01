// Square portrait renderer for profile pictures / thumbnails.
// window.__portrait.render(preset, specs) poses the cast directly (no timeline) and frames their faces.
import * as THREE from "three";
import { Character } from "/engine/characters/Character.js";
import { Cat } from "/engine/characters/Cat.js";
import { CAT_GESTURES } from "/engine/animation/catGestures.js";
import { expression } from "/engine/animation/expressions.js";
import { GESTURES } from "/engine/animation/gestures.js";

const REST_ARM = { flex: 0.05, abd: 0.14, yaw: 0, bend: 0.2, lift: 0, reach: 1 }; // arms hanging (standing portrait)

const S = 1080;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(S, S); renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById("stage").insertBefore(renderer.domElement, document.getElementById("fx"));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20); scene.add(camera);
scene.add(new THREE.HemisphereLight("#fff6ea", "#8a7a9a", 1.6));
const key = new THREE.DirectionalLight("#fff1dc", 2.2); key.position.set(1.2, 2.2, 2.4); scene.add(key);
const rim = new THREE.DirectionalLight("#ffffff", 1.6); rim.position.set(-1.6, 1.4, -1.5); scene.add(rim);
const fill = new THREE.DirectionalLight("#ffe9d6", 1.3); fill.position.set(-0.4, -0.2, 2); scene.add(fill);
const eye = new THREE.PointLight("#fff2e0", 1.6, 6, 1.2); eye.position.set(0.3, -0.05, 0); camera.add(eye);

let cast = [];

function face(name, over = {}) {
  const e = expression(name);
  return { lidLower: 0, eyeYaw: 0, eyePitch: 0, open: e.open || 0, width: 1, round: e.round || 0, ...e, ...over };
}
function pose(name, over = {}, gesture, near = 1) {
  const e = expression(name);
  const p = { lean: e.lean || 0, twist: 0, sway: 0, headX: e.headX || 0, headY: 0, headZ: e.headZ || 0, arms: { 1: { ...REST_ARM }, [-1]: { ...REST_ARM } } };
  if (gesture) {
    const g = (GESTURES[gesture] || CAT_GESTURES[gesture])(0.6, { partnerAngle: 0.6 * near, near, far: -near });
    if (g.cat) p.cat = { ...g.cat };
    for (const k of ["lean", "twist", "headX", "headY", "headZ"]) if (g[k] != null) p[k] += g[k];
    for (const s of [1, -1]) if (g.arms?.[s]) p.arms[s] = { ...REST_ARM, ...g.arms[s] };
  }
  for (const [k, v] of Object.entries(over)) p[k] = k === "arms" ? { ...p.arms, ...v } : (p[k] ?? 0) + v;
  return p;
}

/**
 * preset: { bg, fx, title, cast: [{ id, x, rotY, emotion, gesture, face:{}, pose:{} }], frame: { center:[x,y], height, yOffset } }
 * specs:  { martin: {...}, sandra: {...} } from characters/*.json
 */
async function render(preset, specs) {
  for (const c of cast) scene.remove(c.root);
  cast = [];
  const heads = [];
  for (const m of preset.cast) {
    const sp = specs[m.id], ch = sp.kind === "cat" ? new Cat({ name: m.id, ...sp }) : new Character({ name: m.id, ...sp });
    ch.root.position.set(m.x || 0, 0, m.z || 0); ch.root.rotation.y = m.rotY || 0;
    scene.add(ch.root); cast.push(ch);
    ch.apply(pose(m.emotion, m.pose, m.gesture, m.x > 0 ? -1 : 1), face(m.emotion, m.face), m.t ?? 0.6);
    scene.updateMatrixWorld(true);
    heads.push(ch.headWorld(new THREE.Vector3()));
  }
  // frame: centre between the heads, then shift the subject so faces sit just above the middle of the circle
  const c = heads.reduce((a, h) => a.add(h), new THREE.Vector3()).multiplyScalar(1 / heads.length);
  const f = preset.frame || {};
  const h = f.height ?? 0.8;                         // world units visible vertically
  const d = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const look = new THREE.Vector3(c.x + (f.dx || 0), c.y + (f.yOffset ?? -0.06), c.z);
  const yaw = f.yaw || 0, pitch = f.pitch ?? 0.06;
  camera.position.set(look.x + Math.sin(yaw) * d * Math.cos(pitch), look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * d * Math.cos(pitch));
  camera.lookAt(look); camera.updateProjectionMatrix();
  // faces look into the lens unless the preset says otherwise
  for (const [i, m] of preset.cast.entries()) {
    if (m.lookCamera === false) continue;
    const ch = cast[i], local = ch.root.worldToLocal(camera.position.clone()), hd = ch.root.worldToLocal(heads[i].clone());
    const p = pose(m.emotion, m.pose, m.gesture, m.x > 0 ? -1 : 1);
    const yawC = Math.atan2(local.x - hd.x, local.z - hd.z), pitchC = Math.atan2(local.y - hd.y, Math.hypot(local.x - hd.x, local.z - hd.z));
    ch.apply(p, face(m.emotion, { eyeYaw: THREE.MathUtils.clamp(yawC - p.headY - p.twist, -0.5, 0.5), eyePitch: THREE.MathUtils.clamp(pitchC + p.headX * 0.8, -0.35, 0.35), ...m.face }), m.t ?? 0.6);
  }

  document.getElementById("bg").style.background = preset.bg;
  document.getElementById("fx").innerHTML = preset.fx || "";
  const t = document.getElementById("title");
  t.innerHTML = preset.title?.html || ""; Object.assign(t.style, preset.title?.style || {});
  await document.fonts.ready;
  renderer.render(scene, camera);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return true;
}

window.THREE = THREE;
window.__portrait = { render, scene, camera, renderer, get cast() { return cast; }, ready: true };
