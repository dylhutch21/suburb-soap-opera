// Reusable smartphone prop: a modern slab phone (rounded black body, thin bezel, pill-shaped camera cut-out) lying
// face-up, with a readable screen drawn on a canvas. No logos.
//   smartphone(parent, [x,y,z], { rotY, screen })
// screen (all text is wrapped to fit; nothing is cut off):
//   { type: "contacts", title: "Contacts", contacts: ["J"] }
//   { type: "messages", from: "J", messages: ["Same place Thursday.", "Don't tell Sandra."] }   grey incoming bubbles
//   { type: "notification", from: "Bella_VIP", text: "Babe I need £400…", time: "now" }       lock-screen banner
//   { type: "lock", clock: "09:41", date: "Saturday 14 March" }                              plain lock screen
// A plain array of lines is treated as { type: "messages", from: lines[0], messages: lines.slice(1) }.
import * as THREE from "three";

const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
export const PHONE = { w: 0.072, l: 0.15, t: 0.008 };
const SW = 600, SH = 1300; // screen canvas (portrait, ~19.5:9 minus bezel)
const FONT = `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;

function wrap(g, text, maxW) {
  const out = []; let line = "";
  for (const word of String(text).split(/\s+/)) {
    const tryL = line ? `${line} ${word}` : word;
    if (g.measureText(tryL).width <= maxW || !line) line = tryL; else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  return out;
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function statusBar(g, dark) {
  g.fillStyle = dark ? "#fff" : "#000"; g.font = `600 34px ${FONT}`; g.textBaseline = "middle";
  g.fillText("9:41", 48, 58);
  g.fillRect(SW - 120, 46, 54, 24); g.fillRect(SW - 64, 52, 6, 12); // battery
  g.fillStyle = "#000"; rrect(g, SW / 2 - 95, 24, 190, 58, 29); g.fill(); // camera pill
}

function draw(screen) {
  const c = document.createElement("canvas"); c.width = SW; c.height = SH; const g = c.getContext("2d");
  const s = Array.isArray(screen) ? { type: "messages", from: screen[0], messages: screen.slice(1) } : screen || { type: "contacts", contacts: ["J"] };
  if (s.type === "lock") { // lock screen: wallpaper, padlock, big clock, no notifications
    const grd = g.createLinearGradient(0, 0, SW, SH); grd.addColorStop(0, "#4b5d86"); grd.addColorStop(1, "#1c2238"); g.fillStyle = grd; g.fillRect(0, 0, SW, SH);
    statusBar(g, true);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = `500 34px ${FONT}`; g.fillText("🔒", SW / 2, 170);
    g.font = `400 40px ${FONT}`; g.fillText(s.date || "Saturday 14 March", SW / 2, 250);
    g.font = `600 170px ${FONT}`; g.fillText(s.clock || "09:41", SW / 2, 420); g.textAlign = "left";
  } else if (s.type === "notification") {
    const grd = g.createLinearGradient(0, 0, 0, SH); grd.addColorStop(0, "#3a4a6b"); grd.addColorStop(1, "#1b2233"); g.fillStyle = grd; g.fillRect(0, 0, SW, SH);
    statusBar(g, true);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `600 150px ${FONT}`; g.textBaseline = "alphabetic"; g.fillText(s.clock || "23:14", SW / 2, 330); g.textAlign = "left";
    g.font = `400 40px ${FONT}`; const lines = wrap(g, s.text, SW - 120);
    const h = 120 + lines.length * 50; rrect(g, 30, 420, SW - 60, h, 36); g.fillStyle = "rgba(245,245,247,0.92)"; g.fill();
    g.fillStyle = "#000"; g.font = `600 40px ${FONT}`; g.fillText(s.from || "", 60, 485);
    g.fillStyle = "#6e6e73"; g.font = `400 32px ${FONT}`; g.textAlign = "right"; g.fillText(s.time || "now", SW - 60, 485); g.textAlign = "left";
    g.fillStyle = "#000"; g.font = `400 40px ${FONT}`; lines.forEach((l, i) => g.fillText(l, 60, 545 + i * 50));
  } else if (s.type === "contacts") {
    g.fillStyle = "#fff"; g.fillRect(0, 0, SW, SH); statusBar(g, false);
    g.fillStyle = "#000"; g.font = `700 64px ${FONT}`; g.textBaseline = "alphabetic"; g.fillText(s.title || "Contacts", 40, 220);
    g.fillStyle = "#8e8e93"; g.font = `400 34px ${FONT}`; g.fillText(`${(s.contacts || []).length} contact${(s.contacts || []).length === 1 ? "" : "s"}`, 40, 275);
    (s.contacts || []).forEach((n, i) => {
      const y = 330 + i * 120; g.fillStyle = "#e5e5ea"; g.fillRect(40, y, SW - 80, 2);
      g.fillStyle = "#b9bcc4"; g.beginPath(); g.arc(90, y + 62, 40, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff"; g.font = `600 40px ${FONT}`; g.textAlign = "center"; g.fillText(String(n)[0].toUpperCase(), 90, y + 76); g.textAlign = "left";
      g.fillStyle = "#000"; g.font = `600 50px ${FONT}`; g.fillText(n, 155, y + 80);
    });
  } else { // messages
    g.fillStyle = "#fff"; g.fillRect(0, 0, SW, SH); statusBar(g, false);
    g.fillStyle = "#f2f2f7"; g.fillRect(0, 100, SW, 190); g.fillStyle = "#d1d1d6"; g.fillRect(0, 290, SW, 2);
    g.fillStyle = "#b9bcc4"; g.beginPath(); g.arc(SW / 2, 165, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.font = `600 44px ${FONT}`; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(String(s.from || "?")[0].toUpperCase(), SW / 2, 181);
    g.fillStyle = "#000"; g.font = `500 32px ${FONT}`; g.fillText(s.from || "", SW / 2, 262); g.textAlign = "left";
    let y = 330; g.font = `400 42px ${FONT}`;
    for (const m of s.messages || []) {
      const lines = wrap(g, m, SW - 200), w = Math.max(...lines.map((l) => g.measureText(l).width)) + 56, h = lines.length * 52 + 34;
      rrect(g, 30, y, w, h, 34); g.fillStyle = "#e9e9eb"; g.fill();
      g.fillStyle = "#000"; lines.forEach((l, i) => g.fillText(l, 58, y + 58 + i * 52));
      y += h + 18;
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}

function roundedSlab(w, l, t, r) {
  const sh = new THREE.Shape(), x = -w / 2, y = -l / 2;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + l - r);
  sh.quadraticCurveTo(x + w, y + l, x + w - r, y + l); sh.lineTo(x + r, y + l); sh.quadraticCurveTo(x, y + l, x, y + l - r);
  sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2); return geo; // lies flat, top face at y = t, the phone's top end towards -z
}

export function smartphone(parent, pos, { rotY = 0, screen } = {}) {
  const { w, l, t } = PHONE, g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; parent.add(g);
  const body = new THREE.Mesh(roundedSlab(w, l, t, 0.011), M("#2b2d31")); body.castShadow = true; body.receiveShadow = true; g.add(body);
  const glass = new THREE.Mesh(roundedSlab(w - 0.002, l - 0.002, 0.0006, 0.01), new THREE.MeshLambertMaterial({ color: "#050505" })); glass.position.y = t; g.add(glass);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.006, l - 0.006), new THREE.MeshBasicMaterial({ map: draw(screen), toneMapped: false }));
  scr.rotation.x = -Math.PI / 2; scr.position.y = t + 0.0008; g.add(scr);
  return g;
}

/** Insert camera for a phone lying at p: near top-down, phone filling ~70% of a portrait frame, screen upright. */
export function phoneInsert(p, fov = 32) {
  const d = (PHONE.l / 0.7) / (2 * Math.tan((fov * Math.PI) / 360));
  return { position: [p.x, p.y + d, p.z + d * 0.18], look: [p.x, p.y, p.z + 0.002], fov };
}
