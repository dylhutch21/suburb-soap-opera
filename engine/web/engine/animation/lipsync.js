// Envelope-driven jaw + phoneme-class mouth shapes.
import { clamp, lerp, smooth } from "../util/math.js";

export const VISEMES = {
  rest: { open: 0,    width: 1,    round: 0 },
  A:    { open: 1,    width: 1.08, round: 0 },
  E:    { open: 0.55, width: 1.22, round: 0 },
  O:    { open: 0.75, width: 0.8,  round: 1 },
  M:    { open: 0,    width: 0.95, round: 0.1 },
  F:    { open: 0.12, width: 1.05, round: 0 },
  C:    { open: 0.4,  width: 1.08, round: 0.1 },
};

export function sampleEnv(track, t) {
  const x = t * track.envRate, i = Math.floor(x), f = x - i, e = track.env;
  const v = (k) => e[Math.max(0, Math.min(e.length - 1, k))] || 0;
  return lerp(v(i), v(i + 1), f);
}

/** Mouth shape for a speaking character at time t. */
export function mouthAt(track, t) {
  const amp = clamp(Math.max(sampleEnv(track, t), sampleEnv(track, t + 0.035) * 0.9) * 1.1);
  const vs = track.visemes;
  let i = -1;
  for (let k = 0; k < vs.length && vs[k].t <= t; k++) i = k;
  const cur = i >= 0 ? VISEMES[vs[i].v] : VISEMES.rest;
  const prev = i > 0 ? VISEMES[vs[i - 1].v] : VISEMES.rest;
  const f = i >= 0 ? smooth((t - vs[i].t) / 0.06) : 1;
  const shape = { open: lerp(prev.open, cur.open, f), width: lerp(prev.width, cur.width, f), round: lerp(prev.round, cur.round, f) };
  const open = amp < 0.06 ? 0 : clamp(Math.pow(amp, 0.8) * (0.35 + shape.open * 0.75));
  return { open, width: shape.width, round: shape.round * clamp(amp * 2), amp };
}
