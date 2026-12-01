// Body gesture library. Each gesture returns an arm/torso pose overlay given
// local time u (seconds into the gesture) and context (partner direction etc).
// Arms: side +1 = character's left, -1 = right. flex=forward raise, abd=outward, yaw=outward swing, bend=elbow.
import { noise1 } from "../util/math.js";

export const REST_ARM = { flex: 0.15, abd: 0.1, yaw: -0.12, bend: 1.05, lift: 0, reach: 1 }; // hands resting on thighs (seated)

const both = (a) => ({ 1: { ...a }, [-1]: { ...a } });
const wob = (u, f = 3, a = 0.05, s = 0) => Math.sin(u * f + s) * a;

export const GESTURES = {
  lean_in: (u, c) => ({ lean: 0.28, headX: -0.05, arms: { [c.near]: { flex: 0.95, abd: 0.05, yaw: -0.35, bend: 1.5 + wob(u, 6, 0.12) } } }),
  shrug: (u) => {
    const s = Math.sin(Math.min(1, u / 0.35) * Math.PI / 2);
    return { headZ: 0.16 * s, lean: -0.05, arms: both({ flex: 0.55, abd: 0.55 * s, yaw: 0.55, bend: 1.65, lift: 0.045 * s }) };
  },
  point: (u, c) => ({
    twist: c.partnerAngle * 0.2, lean: 0.1,
    arms: { [c.near]: { flex: 1.35 + wob(u, 9, 0.06), abd: 0.0, yaw: Math.abs(c.partnerAngle) * 0.9 - 0.05, bend: 0.15 } },
  }),
  wipe_mouth: (u, c) => ({
    headX: 0.08, headY: -c.partnerAngle * 0.35,
    arms: { [c.far]: { flex: 1.05, abd: -0.05, yaw: -0.7 + Math.sin(u * 14) * 0.18, bend: 2.25 } },
  }),
  hands_up: (u) => ({ lean: -0.08, arms: both({ flex: 0.75, abd: 0.45, yaw: 0.2, bend: 1.95 + wob(u, 8, 0.08) }) }),
  cross_arms: () => ({ lean: -0.08, headX: 0.04, arms: { 1: { flex: 0.28, abd: 0.12, yaw: -0.55, bend: 1.75 }, [-1]: { flex: 0.36, abd: 0.12, yaw: -0.6, bend: 1.62 } } }),
  // chibi arms are short: the head drops and tilts into the hand rather than the hand reaching the face
  facepalm: (u, c) => ({ headX: 0.3, headZ: c.far * -0.1, lean: 0.18, arms: { [c.far]: { flex: 1.5, abd: -0.05, yaw: -0.5, bend: 1.5 + wob(u, 2.5, 0.04), reach: 1.35 } } }),
  explain: (u, c) => ({ arms: { [c.near]: { flex: 0.8 + wob(u, 5, 0.15), abd: 0.15, yaw: 0.1, bend: 1.5 + wob(u, 7, 0.2, 1) }, [c.far]: { flex: 0.6 + wob(u, 5, 0.1, 2), abd: 0.1, yaw: 0.0, bend: 1.4 } } }),
  slow_turn_camera: () => ({ headY: 0, headX: 0.02 }),
  head_shake: (u) => ({ headY: Math.sin(u * 16) * 0.22 * Math.max(0, 1 - u / 1.2) }),
  nod: (u) => ({ headX: Math.max(0, Math.sin(u * 11)) * 0.18 * Math.max(0, 1 - u / 1.2) }),
  none: () => ({}),
};

/** Idle + talking motion layered on top of everything. */
export function idleLayer(t, seed, talk) {
  const br = Math.sin(t * 2.2 + seed) * 0.5 + 0.5;
  return {
    lean: br * 0.015 + noise1(t * 0.4, seed) * 0.02,
    sway: noise1(t * 0.3, seed + 3) * 0.02,
    headX: noise1(t * 0.7, seed + 5) * 0.03 + talk * 0.06,
    headY: noise1(t * 0.5, seed + 7) * 0.05,
    headZ: noise1(t * 0.45, seed + 9) * 0.03,
    lift: br * 0.006,
  };
}
