// TikTok-style caption overlay: short chunks, active word highlighted, pop-in.
import { easeOutBack, clamp } from "../util/math.js";

export class Captions {
  constructor(el, chunks, style = {}) {
    this.el = el; this.chunks = chunks;
    this.style = { top: 0.66, size: 88, color: "#ffffff", active: "#ffd83a", stroke: 16, font: '"Arial Black", "Arial Rounded MT Bold", Impact, sans-serif', ...style };
    Object.assign(el.style, { top: `${this.style.top * 100}%`, fontFamily: this.style.font, fontSize: `${this.style.size}px` });
    this.lastKey = "";
  }
  update(t) {
    const c = this.chunks.find((k) => t >= k.start && t < k.end);
    if (!c) { if (this.lastKey) { this.el.innerHTML = ""; this.lastKey = ""; } return; }
    const active = c.words.findIndex((w) => t >= w.start && t < w.end);
    const key = `${c.start}:${active}`;
    if (key !== this.lastKey) {
      this.el.innerHTML = c.words.map((w, i) =>
        `<span style="color:${i === active ? this.style.active : this.style.color};-webkit-text-stroke:${this.style.stroke}px #111;paint-order:stroke fill">${w.text.toUpperCase()}</span>`).join(" ");
      this.lastKey = key;
    }
    const s = 0.75 + 0.25 * easeOutBack(clamp((t - c.start) / 0.14));
    this.el.style.transform = `translate(-50%, -50%) scale(${s.toFixed(3)})`;
  }
}
