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
import { Overlays } from "/engine/ui/Overlays.js";
import { sock } from "/engine/props/sock.js";
import { smartphone } from "/engine/props/phone.js";
import { preloadModels, MODELS } from "/engine/util/models.js";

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
await preloadModels(MODELS).catch((e) => console.warn("models: falling back to procedural props", e)); // Blender builds, assets/models
const env = buildEnvironment(scene, tl.environment);

// cast
const chars = {}, heads = {}, facing = {}, performers = {}, scales = {};
const twoHanded = []; // { ch, mesh, prop }: props gripped by both hands (box, binoculars)
for (const [id, c] of Object.entries(tl.cast)) {
  const ch = c.spec.kind === "cat" ? new Cat({ name: id, ...c.spec }) : new Character({ name: id, ...c.spec });
  const seat = env.seats[c.seat] || Object.values(env.seats)[Object.keys(chars).length];
  ch.root.position.copy(seat.position); ch.root.rotation.y = seat.rotationY;
  if (c.nudge) { ch.root.position.x += c.nudge[0]; ch.root.position.z += c.nudge[1] || 0; } // cast.<id>.nudge: [dx, dz] metres off the seat mark (spacing in a tight line-up)
  if (seat.tilt) ch.root.rotation.x = seat.tilt; // e.g. propped up against pillows
  if (seat.legs) ch.legMode = seat.legs;          // e.g. "bed": legs straight out under the covers
  scene.add(ch.root); chars[id] = ch;
  if (seat.legs === "stand" && seat.floor != null && c.spec.kind !== "cat") {
    // plant the soles on the floor: thigh + shin + half a shoe reach 0.525*height + 0.035 below the hips (0.07 above root)
    const s = c.spec.scale || 1, h = ch.spec?.build?.height ?? c.spec.build?.height ?? 1;
    ch.root.position.y = seat.floor + s * (0.525 * h + 0.035 - 0.07);
    scene.add(contactShadow(c.nudge ? seat.position.clone().add(new THREE.Vector3(c.nudge[0], 0, c.nudge[1] || 0)) : seat.position, seat.floor)); // soft dark patch under standing feet: grounds them
  }
  for (const [hand, prop] of Object.entries(c.hold || {})) { // props held in a hand (the arm is locked by the Performer)
    const mesh = heldProp(prop); if (!mesh) continue;
    if (hand === "both") { ch.chest.add(mesh); twoHanded.push({ ch, mesh, prop }); } // two-handed: rides on the chest, placed between the hands each frame
    else ch.arms[hand === "left" ? 1 : -1].hand.add(mesh);
  }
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
  if (q.get("expr")?.startsWith(id + ":")) performers[id].emotions = [{ t: -10, v: q.get("expr").split(":")[1] }]; // thumbnails: force a reaction face
  performers[id].restHeadLocal = chars[id].root.worldToLocal(heads[id].clone());
}

// "enter" beats: a character stays hidden until their entrance, then pops up into place (e.g. over the fence)
const entrances = ids.filter((id) => tl.tracks[id]?.appear != null).map((id) => ({ ch: chars[id], t: tl.tracks[id].appear, y: chars[id].root.position.y, rise: tl.tracks[id].enterStyle !== "cut" }));
const applyEntrances = (t) => {
  for (const e of entrances) {
    const k = Math.min(1, Math.max(0, (t - e.t) / 0.3)), ease = 1 - Math.pow(1 - k, 3);
    e.ch.root.visible = t >= e.t;
    e.ch.root.position.y = e.rise ? e.y - (1 - ease) * 0.55 : e.y; // "cut" entrances: just there when the camera cuts to them
  }
};

// soft contact shadow: a radial-gradient decal on the floor under a standing character
function contactShadow(p, floor) {
  let blobTex = contactShadow.tex;
  if (!blobTex) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62); grd.addColorStop(0, "rgba(0,0,0,0.55)"); grd.addColorStop(0.55, "rgba(0,0,0,0.25)"); grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128); blobTex = contactShadow.tex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(p.x, floor + 0.004, p.z); m.renderOrder = 1;
  return m;
}

// two-handed props sit between the hands: the box is centred on them and sized to the gap so the palms hold its sides
// (not resting on its lid); the binoculars sit level with the hands, barrels between the fingers
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function gripTwoHanded() {
  for (const { ch, mesh, prop } of twoHanded) {
    ch.root.updateMatrixWorld(true);
    ch.arms[1].hand.getWorldPosition(_a); ch.arms[-1].hand.getWorldPosition(_b);
    const gap = _a.distanceTo(_b) / ch.root.scale.x;
    ch.chest.worldToLocal(_a.add(_b).multiplyScalar(0.5));
    if (prop === "box") { mesh.position.set(_a.x, _a.y - 0.03, _a.z - 0.02); mesh.scale.x = Math.max(0.6, (gap - 0.06) / 0.34); }
    else if (prop === "console") mesh.position.set(_a.x, _a.y + 0.02, _a.z);
    else mesh.position.set(_a.x, _a.y + 0.01, _a.z - 0.01);
  }
}

function heldProp(name) {
  const g = new THREE.Group();
  if (name === "phone") { // upright in the palm, screen facing the holder; scaled up a touch so it reads at two-shot size
    const p = smartphone(g, [0, 0, 0], { screen: { type: "lock" } }); p.scale.setScalar(1.25); p.rotation.set(Math.PI / 2 - 0.35, Math.PI, 0); p.position.set(0, -0.02, 0.05);
  } else if (name === "sock") { // grey sock pinched at the cuff, hanging from the fingers
    const k = sock({ flat: 0.42 }); k.scale.setScalar(1.3); k.position.set(0, -0.01, 0.02); g.add(k);
  } else if (name === "box") { // sealed brown cardboard box with a strip of parcel tape (in chest space, in front of the tummy)
    const card = new THREE.MeshLambertMaterial({ color: "#b08452", flatShading: true });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.26), card); g.add(b);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.005, 0.265), new THREE.MeshLambertMaterial({ color: "#d9c39a" })); tape.position.y = 0.122; g.add(tape);
    const tapeF = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.005), tape.material); tapeF.position.set(0, 0.09, 0.131); g.add(tapeF);
    g.position.set(0, -0.3, 0.3);
  } else if (name === "console") { // handheld games console: dark slab with a lit screen, a red grip and a blue grip
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.016), new THREE.MeshLambertMaterial({ color: "#26272b" })); g.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), new THREE.MeshBasicMaterial({ color: "#7fc4ff" })); scr.position.z = -0.009; scr.rotation.y = Math.PI; g.add(scr); // screen faces the player
    for (const [x, c] of [[-0.12, "#e8473c"], [0.12, "#2f8fe0"]]) { const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.022), new THREE.MeshLambertMaterial({ color: c })); grip.position.x = x; g.add(grip); }
    g.rotation.x = -0.5;
  } else if (name === "letter") { // an opened A4 letter, folded in thirds, held up to read: white sheet, a printed letterhead band and lines
    const paper = new THREE.MeshLambertMaterial({ color: "#f6f4ee", side: THREE.DoubleSide });
    const ink = new THREE.MeshBasicMaterial({ color: "#5d6470" }), head = new THREE.MeshBasicMaterial({ color: "#b3262d" });
    for (const [y, rx] of [[0.07, 0.1], [0, 0], [-0.07, -0.1]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.07), paper); f.position.y = y; f.rotation.x = rx; g.add(f); }
    const band = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.014), head); band.position.set(0, 0.092, -0.004); band.rotation.set(0.1, Math.PI, 0); g.add(band);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.15 - (i % 3) * 0.02, 0.005), ink); l.position.set(0, 0.05 - i * 0.02, -0.004); l.rotation.y = Math.PI; g.add(l); }
    g.rotation.x = -0.3; g.position.set(0, 0.02, 0.06);
  } else if (name === "flowers") { // supermarket bouquet in a clear cellophane cone, with a yellow reduced sticker
    const cello = new THREE.MeshLambertMaterial({ color: "#eef6f8", transparent: true, opacity: 0.55, side: THREE.DoubleSide, flatShading: true });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8, 1, true), cello); cone.rotation.x = Math.PI; cone.position.y = 0.12; g.add(cone);
    const stem = new THREE.MeshLambertMaterial({ color: "#4f8a4a", flatShading: true });
    for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4), stem); st.position.set(Math.sin(i * 2.3) * 0.03, 0.08, Math.cos(i * 2.3) * 0.03); st.rotation.set(Math.cos(i * 2.3) * 0.15, 0, -Math.sin(i * 2.3) * 0.15); g.add(st); }
    const cols = ["#e8457a", "#f2c94c", "#e86f5b", "#f4f1ea", "#9b7ed6", "#e8457a", "#f2c94c"];
    for (let i = 0; i < 7; i++) { const a = i * 2.3, d = i === 0 ? 0 : 0.055; const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), new THREE.MeshLambertMaterial({ color: cols[i], flatShading: true })); b.position.set(Math.sin(a) * d, 0.26 + (i % 3) * 0.015, Math.cos(a) * d); g.add(b); }
    for (let i = 0; i < 5; i++) { const lf = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 3), stem); const a = i * 1.26; lf.position.set(Math.sin(a) * 0.075, 0.21, Math.cos(a) * 0.075); lf.rotation.set(Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); g.add(lf); }
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.035), new THREE.MeshBasicMaterial({ color: "#ffd21f", side: THREE.DoubleSide })); sticker.position.set(0, 0.06, 0.07); sticker.rotation.x = 0.3; g.add(sticker);
    g.position.set(0, -0.05, 0.04); g.rotation.x = 0.15;
  } else if (name === "binoculars") { // two black barrels on a bridge, held at chest height
    const blk = new THREE.MeshLambertMaterial({ color: "#1c1d20", flatShading: true }), lens = new THREE.MeshBasicMaterial({ color: "#3d5a78" });
    for (const x of [-0.045, 0.045]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.15, 10), blk); t.rotation.x = Math.PI / 2; t.position.x = x; g.add(t);
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), lens); l.position.set(x, 0, 0.076); g.add(l);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), blk); g.add(bridge);
    g.position.set(0, -0.01, 0.25);
  } else return null;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const director = new Director(camera, tl.shots, { heads, facing, scales, hints: env.cameraHints });
const thumbMode = q.has("badge"); // thumbnails: a clean frame with only the badge (no subtitles, episode pill or phone screens)
const captions = new Captions(document.getElementById("captions"), thumbMode ? [] : tl.captions, tl.captionStyle);
// timed graphics (episode indicator, meme text, confessional strap); ?badge=TEXT&variant=anchor adds a thumbnail label to stills
const badge = q.get("badge") ? [{ type: "badge", text: q.get("badge"), variant: q.get("variant") || "anchor", from: -1, until: Infinity, fade: 0.001 }] : [];
const overlays = new Overlays(stage, [...(thumbMode ? [] : tl.overlays || []), ...badge], { W, H });

function renderAt(t) {
  if (!window.__engine?.freeCam) director.update(t); // freeCam: inspection tools drive the camera
  else { const f = window.__engine.freeCam; camera.position.fromArray(f.pos); camera.fov = f.fov || 40; camera.lookAt(new THREE.Vector3().fromArray(f.look)); camera.updateProjectionMatrix(); }
  for (const p of Object.values(performers)) p.update(t);
  applyEntrances(t);
  gripTwoHanded();
  captions.update(t);
  overlays.update(t);
  renderer.render(scene, camera);
}

window.THREE = THREE;
await Promise.all([...stage.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))); // overlay photos are loaded before any frame is captured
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
