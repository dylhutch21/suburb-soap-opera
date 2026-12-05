// Automatic shot planning: establishing wide -> speaker close-ups (J-cuts)
// -> reaction shots in long pauses -> punch-in reaction on the final beat.
const MIN_SHOT = 0.7;

export function planShots(lines, duration, beatsMeta = [], actions = [], { base, plan } = {}) {
  // base: "wide" keeps one fixed framing (confessionals) and only cuts where a beat asks for a shot
  const shots = [];
  const push = (s) => {
    s.start = Math.max(0, +s.start.toFixed(3));
    const prev = shots.at(-1);
    if (prev) {
      if (s.start <= prev.start + MIN_SHOT) { // too short: replace previous decision
        if (shots.length === 1 && prev.type === "wide") s.start = prev.start + MIN_SHOT; else { shots.pop(); s.start = prev.start; }
      }
      const p2 = shots.at(-1);
      if (p2 && p2.type === s.type && (p2.target === s.target || s.type === "wide" || s.type === "two")) return; // continuous (a wide is the same framing whoever speaks)
    }
    shots.push(s);
  };

  const pending = [...actions].sort((a, b) => a.start - b.start);
  const flushActions = (before) => { // non-dialogue beats (e.g. a glitch) can request their own shot
    while (pending.length && pending[0].start < before) {
      const a = pending.shift();
      if (a.shot) push({ start: a.start + a.shotDelay, type: a.shot, target: a.shotTarget || a.speaker, other: a.listener });
    }
  };
  lines.forEach((l, i) => {
    flushActions(l.start);
    const meta = beatsMeta[i] || {};
    const cutIn = Math.max(0, l.start - 0.15);
    if (meta.shot) push({ start: cutIn, type: meta.shot, target: meta.shotTarget || l.speaker, other: l.listener });
    else if (base) push({ start: i === 0 ? 0 : cutIn, type: base, target: l.speaker, other: l.listener });
    else if (plan === "series") {
      // Series 1 anchors: open wide to establish who's there, then medium close-ups of whoever speaks,
      // dropping back to a slightly tighter wide ("two") every fourth line so it never sits on faces for long
      if (i === 0) {
        push({ start: 0, type: "wide" });
        if (l.end - (l.start + 2.0) >= 0.8) push({ start: l.start + 2.0, type: "mcu", target: l.speaker, other: l.listener });
      } else if (i % 4 === 0) push({ start: cutIn, type: "two", orbit: (i / 4) % 2 ? 1 : -1 }); // alternate the angle each time
      else push({ start: cutIn, type: "mcu", target: l.speaker, other: l.listener });
    }
    else if (i === 0) {
      push({ start: 0, type: "wide" });
      if (l.end - (l.start + 1.2) >= 0.7) push({ start: l.start + 1.2, type: "cu", target: l.speaker, other: l.listener });
    } else push({ start: cutIn, type: "cu", target: l.speaker, other: l.listener });

    const next = lines[i + 1];
    const gapEnd = next ? next.start - 0.15 : duration;
    if (meta.reaction && l.listener && gapEnd - l.end >= 0.55) {
      // final punch-in is an xcu, unless the listener gestures (keep hands in frame)
      const type = meta.reactionShot || (next || meta.listenerGesture ? "cu" : "xcu");
      push({ start: l.end + 0.05, type, target: l.listener, other: l.speaker });
    }
  });

  flushActions(Infinity);
  shots.forEach((s, i) => { s.end = +(i < shots.length - 1 ? shots[i + 1].start : duration).toFixed(3); });
  return shots;
}
