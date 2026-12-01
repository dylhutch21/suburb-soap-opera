// Gesture library for cats (no arms). Each returns head/body overlay plus a `cat` block
// of cat-only channels that Cat.apply() interprets:
//   hiss (arched back, ears flat, fangs, puffed tail), meow (mouth open, chin up),
//   groom (paw to mouth, tongue), flick (fast annoyed tail), sleep (eyes shut, head down), snub (turns head away)
export const CAT_GESTURES = {
  hiss: (u) => ({ lean: -0.15, headX: -0.12, cat: { hiss: 1, flick: 0.3 + Math.sin(u * 30) * 0.05 } }),
  meow: (u) => ({ headX: -0.25, cat: { meow: Math.min(1, u / 0.15) * (u < 0.7 ? 1 : 0.35) } }),
  groom: (u) => ({ headX: 0.5, headY: -0.2, headZ: -0.15, cat: { groom: 1, lick: Math.max(0, Math.sin(u * 9)) } }),
  tail_flick: () => ({ cat: { flick: 1 } }),
  sleep: (u) => ({ headX: 0.32, headZ: 0.12, lean: 0.05, cat: { sleep: 1, breathe: Math.sin(u * 2.2) } }),
  snub: (u, c) => ({ headY: -Math.sign(c.partnerAngle || 1) * 0.95, headX: -0.18, cat: { snub: 1 } }), // sharp turn away, never past the shoulder
  none: () => ({}),
};
