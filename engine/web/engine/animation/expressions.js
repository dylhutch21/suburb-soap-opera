// Facial expression presets. All values are additive-free absolute targets
// that the performer blends between. Add new emotions here to reuse them in scripts.
export const EXPRESSIONS = {
  neutral:    { brow: 0,    browInner: 0,    lidUpper: 0.22, lidLower: 0.05, pupil: 1,    smile: 0.15, headX: 0,     headZ: 0,     lean: 0 },
  happy:      { brow: 0.35, browInner: 0.1,  lidUpper: 0.18, lidLower: 0.35, pupil: 1.05, smile: 1,    headX: -0.05, headZ: 0.06,  lean: 0 },
  suspicious: { brow: -0.35,browInner: -0.7, lidUpper: 0.4,  lidLower: 0.22, pupil: 0.85, smile: -0.25,headX: 0.1,   headZ: -0.12, lean: 0.08, browL: 0.55, lidTilt: 0.1 },
  innocent:   { brow: 0.8,  browInner: 0.55, lidUpper: 0.05, lidLower: 0,    pupil: 1.25, smile: 0.35, headX: -0.06, headZ: 0.14,  lean: -0.04 },
  nervous:    { brow: 0.55, browInner: 0.9,  lidUpper: 0.12, lidLower: 0.1,  pupil: 0.8,  smile: -0.45,headX: 0.06,  headZ: -0.06, lean: -0.06, skew: 0.6 },
  deadpan:    { brow: -0.15,browInner: 0,    lidUpper: 0.44, lidLower: 0.08, pupil: 0.95, smile: -0.1, headX: 0.03,  headZ: 0,     lean: 0 },
  shocked:    { brow: 1,    browInner: 0.3,  lidUpper: 0,    lidLower: 0,    pupil: 0.65, smile: -0.4, headX: -0.12, headZ: 0,     lean: -0.12, open: 0.45, round: 0.7, stare: 1 }, // stare: no blinking while held
  angry:      { brow: -0.6, browInner: -1,   lidUpper: 0.38, lidLower: 0.25, pupil: 0.8,  smile: -0.7, headX: 0.12,  headZ: 0,     lean: 0.12 },
  awkward:    { brow: 0.4,  browInner: 0.7,  lidUpper: 0.15, lidLower: 0.1,  pupil: 0.9,  smile: 0.55, headX: 0.04,  headZ: 0.1,   lean: -0.03, skew: -0.8 },
  sad:        { brow: 0.2,  browInner: 1,    lidUpper: 0.45, lidLower: 0,    pupil: 1.1,  smile: -0.7, headX: 0.15,  headZ: 0.08,  lean: 0.05 },
  smug:       { brow: 0.1,  browInner: -0.2, lidUpper: 0.5,  lidLower: 0.25, pupil: 1,    smile: 0.7,  headX: -0.08, headZ: 0.1,   lean: -0.06, skew: 0.9, browR: 0.4 },
};
export const expression = (name) => EXPRESSIONS[name] || EXPRESSIONS.neutral;
