// Profile-picture designs for "Suburb Soap Opera". Rendered by src/cli/portrait.mjs.
// TikTok and Instagram crop to a circle: keep faces and text inside the middle ~85%.
const burst = (a, b, at = "50% 46%") =>
  `repeating-conic-gradient(from 0deg at ${at}, ${a} 0deg 10deg, ${b} 10deg 20deg)`;
const glow = (c, at = "50% 46%") => `radial-gradient(circle at ${at}, ${c} 0%, transparent 62%)`;

export const PRESETS = {
  // both gasping at something scandalous: the soap-opera "dun dun dun" frame
  "drama-gasp": {
    bg: `${glow("rgba(255,214,120,.55)")}, ${burst("#c2185b", "#d63a7a")}`,
    frame: { height: 0.98, yOffset: -0.07 },
    cast: [
      { id: "sandra", x: -0.235, rotY: 0.3, emotion: "shocked", pose: { headZ: 0.14, lean: 0.06 } },
      { id: "martin", x: 0.235, rotY: -0.3, emotion: "shocked", pose: { headZ: -0.14, lean: 0.06 } },
    ],
  },
  // drama-gasp with the page name underneath (same title treatment as "logo")
  "drama-gasp-logo": {
    bg: `${glow("rgba(255,214,120,.55)", "50% 40%")}, ${burst("#c2185b", "#d63a7a", "50% 40%")}`,
    frame: { height: 1.12, yOffset: -0.17 },
    cast: [
      { id: "sandra", x: -0.235, rotY: 0.3, emotion: "shocked", pose: { headZ: 0.14, lean: 0.06 } },
      { id: "martin", x: 0.235, rotY: -0.3, emotion: "shocked", pose: { headZ: -0.14, lean: 0.06 } },
    ],
    title: {
      html: `<span class="small">Suburb</span>Soap Opera`,
      style: { bottom: "175px", fontSize: "92px", color: "#ffd83a" },
    },
  },
  // Sandra's side-eye at a very pleased-with-himself Martin
  "side-eye": {
    bg: `${glow("rgba(255,255,255,.35)")}, ${burst("#138a8a", "#1fa3a0")}`,
    frame: { height: 0.98, yOffset: -0.07 },
    cast: [
      { id: "sandra", x: -0.235, rotY: 0.18, emotion: "suspicious", lookCamera: false, face: { eyeYaw: 0.5, eyePitch: 0 }, pose: { headY: 0.12 } },
      { id: "martin", x: 0.235, rotY: -0.12, emotion: "smug" },
    ],
  },
  // Martin solo, smug, big face for tiny avatar sizes
  "martin-smug": {
    bg: `${glow("rgba(255,255,255,.5)", "50% 44%")}, ${burst("#f2b705", "#f7c935", "50% 44%")}`,
    frame: { height: 0.72, yOffset: -0.035 },
    cast: [{ id: "martin", x: 0, rotY: -0.18, emotion: "smug" }],
  },
  // Sandra solo, unimpressed deadpan
  "sandra-deadpan": {
    bg: `${glow("rgba(255,255,255,.45)", "50% 44%")}, ${burst("#e86a92", "#f084a6", "50% 44%")}`,
    frame: { height: 0.72, yOffset: -0.035 },
    cast: [{ id: "sandra", x: 0, rotY: 0.18, emotion: "deadpan" }],
  },
  // the logo version: both faces + the page name, sized to stay inside the circle crop
  "logo": {
    bg: `${glow("rgba(255,230,160,.6)", "50% 40%")}, ${burst("#5b2a86", "#6d37a0", "50% 40%")}`,
    frame: { height: 1.12, yOffset: -0.17 },
    cast: [
      { id: "sandra", x: -0.235, rotY: 0.25, emotion: "suspicious", lookCamera: false, face: { eyeYaw: 0.45 } },
      { id: "martin", x: 0.235, rotY: -0.25, emotion: "innocent" },
    ],
    title: {
      html: `<span class="small">Suburb</span>Soap Opera`,
      style: { bottom: "175px", fontSize: "92px", color: "#ffd83a" },
    },
  },
};
