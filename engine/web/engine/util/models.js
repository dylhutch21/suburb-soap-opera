// Low-poly models built in Blender (engine/src/blender/*.py → engine/assets/models/<name>.glb).
// Loaded once, before the scene is built, then cloned synchronously by props and sets. Every material is
// re-made as a flat-shaded MeshLambertMaterial in its Blender base colour, so models match the procedural style.
//   await preloadModels(["scooter"]);  model("scooter", { colors: { body: "#8e1f2f" } })  → THREE.Group or null
// Material roles come from Blender material names: "scooter_body" → role "body".
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Preloaded by app.js before every scene. A prop whose model is missing falls back to its procedural build.
export const MODELS = ["scooter", "corsa", "audi"];

const cache = new Map();
const loader = new GLTFLoader();

export async function preloadModels(names) {
  await Promise.all(names.filter((n) => !cache.has(n)).map(async (n) => {
    try { cache.set(n, (await loader.loadAsync(`/assets/models/${n}.glb`)).scene); }
    catch (e) { console.warn(`models: ${n}.glb not loaded, using the procedural build`, e); }
  }));
}

export const hasModel = (name) => cache.has(name);

export function model(name, { colors = {} } = {}) {
  const src = cache.get(name);
  if (!src) return null;
  const g = src.clone(true), made = new Map();
  g.traverse((o) => {
    if (!o.isMesh) return;
    const role = (o.material.name || "").replace(/^[^_]+_/, "");
    if (!made.has(role)) {
      const color = colors[role] ? new THREE.Color(colors[role]) : o.material.color.clone();
      made.set(role, new THREE.MeshLambertMaterial({ color, flatShading: true, name: role }));
    }
    o.material = made.get(role);
    o.castShadow = true; o.receiveShadow = true;
  });
  return g;
}
