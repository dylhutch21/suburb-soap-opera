// Procedural "dun-dun" drama sting: no samples, no licensing. Two low hits (the second lower and longer),
// a noise impact and a sub boom. Used for the anchor end card and as a beat-level sfx ("sfx": "sting").
import path from "node:path";
import fs from "node:fs";
import { writeWav } from "./wav.mjs";
import { paths } from "../config.mjs";

export function stingSamples(sr = 24000, { length = 1.9 } = {}) {
  const n = Math.round(length * sr), out = new Float32Array(n);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const hit = (t0, f0, decay, amp) => {
    const s0 = Math.round(t0 * sr);
    for (let i = 0; s0 + i < n; i++) {
      const t = i / sr, env = Math.exp(-t / decay) * Math.min(1, t / 0.004);
      let v = 0;
      for (const [mul, g] of [[1, 1], [2, 0.5], [3, 0.28], [1.5, 0.35], [4.02, 0.12]]) v += g * Math.sin(2 * Math.PI * f0 * mul * t + mul);
      out[s0 + i] += v * env * amp;
    }
  };
  const boom = (t0, amp) => { const s0 = Math.round(t0 * sr); for (let i = 0; s0 + i < n; i++) { const t = i / sr; out[s0 + i] += Math.sin(2 * Math.PI * (48 - 18 * t) * t) * Math.exp(-t / 0.35) * amp; } };
  const noise = (t0, amp) => { const s0 = Math.round(t0 * sr); let lp = 0; for (let i = 0; i < 0.25 * sr && s0 + i < n; i++) { lp += 0.18 * (rnd() - lp); out[s0 + i] += lp * Math.exp(-(i / sr) / 0.06) * amp; } };
  hit(0, 73.4, 0.22, 0.5); noise(0, 0.9); boom(0, 0.6);           // dun
  hit(0.42, 61.7, 0.65, 0.62); noise(0.42, 1.1); boom(0.42, 0.85); // DUN
  let pk = 0; for (const v of out) pk = Math.max(pk, Math.abs(v));
  for (let i = 0; i < n; i++) out[i] = (out[i] / pk) * 0.95 * Math.min(1, (n - i) / (0.15 * sr));
  return out;
}

/** assets/sfx/sting.wav at the voices' sample rate (created on first use). */
export function stingFile(sr = 24000) {
  const file = path.join(paths.root, "assets", "sfx", sr === 24000 ? "sting.wav" : `sting-${sr}.wav`);
  if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeWav(file, stingSamples(sr), sr); }
  return file;
}

// Phone vibrating on a hard surface/in a hand: two short rough buzzes. Procedural, like the sting.
export function buzzSamples(sr = 24000) {
  const n = Math.round(1.05 * sr), out = new Float32Array(n);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const [t0, len] of [[0, 0.38], [0.55, 0.38]]) {
    const s0 = Math.round(t0 * sr);
    for (let i = 0; i < len * sr && s0 + i < n; i++) {
      const t = i / sr, env = Math.min(1, t / 0.015) * Math.min(1, (len - t) / 0.03);
      const motor = Math.sign(Math.sin(2 * Math.PI * 172 * t)) * 0.35 + Math.sin(2 * Math.PI * 344 * t) * 0.25; // square-ish motor hum
      const rattle = rnd() * 0.18 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 31 * t));
      out[s0 + i] += (motor + rattle) * env * 0.8;
    }
  }
  return out;
}
export function buzzFile(sr = 24000) {
  const file = path.join(paths.root, "assets", "sfx", sr === 24000 ? "buzz.wav" : `buzz-${sr}.wav`);
  if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeWav(file, buzzSamples(sr), sr); }
  return file;
}

// Three firm knocks on a hotel-room door: a low woody thump (damped sine + a short filtered click) per knock.
export function knockSamples(sr = 24000) {
  const n = Math.round(1.0 * sr), out = new Float32Array(n);
  let seed = 23; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const [t0, amp] of [[0, 0.9], [0.24, 1], [0.48, 0.95]]) {
    const s0 = Math.round(t0 * sr); let lp = 0;
    for (let i = 0; i < 0.2 * sr && s0 + i < n; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (150 - 60 * t) * t) * Math.exp(-t / 0.035) + 0.5 * Math.sin(2 * Math.PI * 310 * t) * Math.exp(-t / 0.018);
      lp += 0.35 * (rnd() - lp); const click = lp * Math.exp(-t / 0.006) * 0.8;
      out[s0 + i] += (body + click) * amp;
    }
  }
  let pk = 0; for (const v of out) pk = Math.max(pk, Math.abs(v));
  for (let i = 0; i < n; i++) out[i] = (out[i] / pk) * 0.95;
  return out;
}
export function knockFile(sr = 24000) {
  const file = path.join(paths.root, "assets", "sfx", sr === 24000 ? "knock.wav" : `knock-${sr}.wav`);
  if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeWav(file, knockSamples(sr), sr); }
  return file;
}

// A two-tone "ding-dong" doorbell chime: two struck bars (E5 then C5), each a few inharmonic partials with a bell decay.
export function doorbellSamples(sr = 24000) {
  const n = Math.round(1.6 * sr), out = new Float32Array(n);
  for (const [t0, f0] of [[0, 659.3], [0.45, 523.3]]) {
    const s0 = Math.round(t0 * sr);
    for (let i = 0; s0 + i < n; i++) {
      const t = i / sr, env = Math.min(1, t / 0.003);
      let v = 0;
      for (const [mul, g, d] of [[1, 1, 0.7], [2.76, 0.35, 0.25], [5.4, 0.12, 0.1], [0.5, 0.18, 0.5]]) v += g * Math.sin(2 * Math.PI * f0 * mul * t) * Math.exp(-t / d);
      out[s0 + i] += v * env;
    }
  }
  let pk = 0; for (const v of out) pk = Math.max(pk, Math.abs(v));
  for (let i = 0; i < n; i++) out[i] = (out[i] / pk) * 0.9 * Math.min(1, (n - i) / (0.1 * sr));
  return out;
}
export function doorbellFile(sr = 24000) {
  const file = path.join(paths.root, "assets", "sfx", sr === 24000 ? "doorbell.wav" : `doorbell-${sr}.wav`);
  if (!fs.existsSync(file)) { fs.mkdirSync(path.dirname(file), { recursive: true }); writeWav(file, doorbellSamples(sr), sr); }
  return file;
}
