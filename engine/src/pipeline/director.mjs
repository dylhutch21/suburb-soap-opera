// Automatic shot planning: establishing wide -> speaker close-ups (J-cuts)
// -> reaction shots in long pauses -> punch-in reaction on the final beat.
const MIN_SHOT = 0.7;

export function planShots(lines, duration, beatsMeta = []) {
  const shots = [];
  const push = (s) => {
    s.start = Math.max(0, +s.start.toFixed(3));
    const prev = shots.at(-1);
    if (prev) {
      if (s.start <= prev.start + MIN_SHOT) { // too short: replace previous decision
        if (shots.length === 1 && prev.type === "wide") s.start = prev.start + MIN_SHOT; else { shots.pop(); s.start = prev.start; }
      }
      const p2 = shots.at(-1);
      if (p2 && p2.type === s.type && p2.target === s.target) return; // continuous
    }
    shots.push(s);
  };

  lines.forEach((l, i) => {
    const meta = beatsMeta[i] || {};
    const cutIn = Math.max(0, l.start - 0.15);
    if (meta.shot) push({ start: cutIn, type: meta.shot, target: meta.shotTarget || l.speaker, other: l.listener });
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

  shots.forEach((s, i) => { s.end = +(i < shots.length - 1 ? shots[i + 1].start : duration).toFixed(3); });
  return shots;
}
