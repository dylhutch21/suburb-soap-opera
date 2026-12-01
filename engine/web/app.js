// Scene host used both for interactive preview and deterministic headless rendering.
//   /?ep=<id>           preview with audio + scrubber
//   /?ep=<id>&render=1  exposes window.__engine.renderFrame(i) for the capture script
import * as THREE from "three";
import { buildEnvironment } from "/engine/environments/index.js";
import { Character } from "/engine/characters/Character.js";
import { Cat } from "/engine/characters/Cat.js";
import { Performer } from "/engine/animation/Performer.js";
import { Director } from "/engine/camera/Director.js";
import { Captions } from "/engine/ui/Captions.js";

const q = new URLSearchParams(location.search);
const epId = q.get("ep") || "ep001-biscuit";
const renderMode = q.has("render");
if (renderMode) document.body.classList.add("render");

const tl = await (await fetch(`/build/${epId}/timeline.json`)).json();
const W = tl.width, H = tl.height;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const stage = document.getElementById("stage");
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 40);
scene.add(camera);
// soft "eye light" riding on the camera keeps faces readable in every shot
const eyeLight = new THREE.PointLight("#fff2e0", 1.4, 6, 1.2); eyeLight.position.set(0.3, -0.05, 0); camera.add(eyeLight);
const env = buildEnvironment(scene, tl.environment);

// cast
const chars = {}, heads = {}, facing = {}, performers = {}, scales = {};
for (const [id, c] of Object.entries(tl.cast)) {
  const ch = c.spec.kind === "cat" ? new Cat({ name: id, ...c.spec }) : new Character({ name: id, ...c.spec });
  const seat = env.seats[c.seat] || Object.values(env.seats)[Object.keys(chars).length];
  ch.root.position.copy(seat.position); ch.root.rotation.y = seat.rotationY;
  if (seat.tilt) ch.root.rotation.x = seat.tilt; // e.g. propped up against pillows
  if (seat.legs) ch.legMode = seat.legs;          // e.g. "bed": legs straight out under the covers
  scene.add(ch.root); chars[id] = ch;
}
scene.updateMatrixWorld(true);
const ids = Object.keys(chars);
const people = ids.filter((id) => !tl.cast[id].spec.silent); // speaking cast; silent ones (Brian) just watch
for (const id of ids) {
  heads[id] = chars[id].headWorld(new THREE.Vector3());
  facing[id] = new THREE.Vector3(Math.sin(chars[id].root.rotation.y), 0, Math.cos(chars[id].root.rotation.y));
  scales[id] = chars[id].headR / 0.2; // small heads (the cat) get a proportionally closer camera
}
const resolveTarget = (name, self) => {
  if (name === "__partner__") return heads[people.find((i) => i !== self)];
  if (name === "camera") return camera.position;
  return heads[name];
};
for (const id of ids) {
  performers[id] = new Performer(id, chars[id], tl.tracks[id], { startEmotion: tl.cast[id].startEmotion, resolveTarget });
  performers[id].restHeadLocal = chars[id].root.worldToLocal(heads[id].clone());
}

// "enter" beats: a character stays hidden until their entrance, then pops up into place (e.g. over the fence)
const entrances = ids.filter((id) => tl.tracks[id]?.appear != null).map((id) => ({ ch: chars[id], t: tl.tracks[id].appear, y: chars[id].root.position.y }));
const applyEntrances = (t) => {
  for (const e of entrances) {
    const k = Math.min(1, Math.max(0, (t - e.t) / 0.3)), ease = 1 - Math.pow(1 - k, 3);
    e.ch.root.visible = t >= e.t;
    e.ch.root.position.y = e.y - (1 - ease) * 0.55;
  }
};

const director = new Director(camera, tl.shots, { heads, facing, scales, hints: env.cameraHints });
const captions = new Captions(document.getElementById("captions"), tl.captions, tl.captionStyle);

function renderAt(t) {
  if (!window.__engine?.freeCam) director.update(t); // freeCam: inspection tools drive the camera
  else { const f = window.__engine.freeCam; camera.position.fromArray(f.pos); camera.fov = f.fov || 40; camera.lookAt(new THREE.Vector3().fromArray(f.look)); camera.updateProjectionMatrix(); }
  for (const p of Object.values(performers)) p.update(t);
  applyEntrances(t);
  captions.update(t);
  renderer.render(scene, camera);
}

window.THREE = THREE;
const camQ = q.get("cam")?.split(",").map(Number); // inspection: ?cam=x,y,z,lx,ly,lz,fov
window.__engine = {
  freeCam: camQ ? { pos: camQ.slice(0, 3), look: camQ.slice(3, 6), fov: camQ[6] || 40 } : null,
  scene, camera, renderer, timeline: tl, chars, performers, director,
  renderAt,
  renderFrame: async (i) => { renderAt(i / tl.fps); await new Promise((r) => requestAnimationFrame(r)); return true; },
  frames: Math.round(tl.duration * tl.fps),
  ready: true,
};

if (!renderMode) {
  const fit = () => { const s = Math.min(innerHeight / H, (innerWidth - 360) / W); stage.style.transform = `scale(${s})`; };
  addEventListener("resize", fit); fit();
  const audio = new Audio(`/build/${epId}/voice.wav`);
  const play = document.getElementById("play"), scrub = document.getElementById("scrub");
  const timeEl = document.getElementById("time"), shotEl = document.getElementById("shot");
  document.getElementById("info").textContent = `${tl.title} — ${tl.duration.toFixed(2)}s @ ${tl.fps}fps, ${tl.shots.length} shots`;
  let t = Number(q.get("t") || 0), playing = false, last = 0;
  play.onclick = () => { playing = !playing; play.textContent = playing ? "Pause" : "Play"; if (playing) { if (t >= tl.duration) t = 0; audio.currentTime = t; audio.play(); } else audio.pause(); };
  scrub.oninput = () => { t = (scrub.value / 1000) * tl.duration; audio.currentTime = t; };
  const loop = (now) => {
    if (playing) { t = audio.currentTime; if (audio.ended || t >= tl.duration) { playing = false; play.textContent = "Play"; } }
    renderAt(t);
    timeEl.textContent = t.toFixed(2); shotEl.textContent = director.current ? `${director.current.type} ${director.current.target || ""}` : "";
    if (playing) scrub.value = (t / tl.duration) * 1000;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
