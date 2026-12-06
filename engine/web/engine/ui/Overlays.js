// Timed on-screen graphics, drawn as HTML over the canvas (crisp text, platform-safe positions).
//   indicator  small pill, upper left: "SERIES 1 • EP 08" (anchor episodes, opening seconds only)
//   text       meme overlay: one short relatable line near the top
//   strap      reality-TV lower third for confessionals: name + a one-line descriptor
//   badge      thumbnail-only label (rendered into stills, never into video)
//   clip       a phone video playing back (a character's TikTok): { text: caption sticker, handle?: "@name" }, until: "end"
//   phone      full-screen phone graphic (dimmed scene behind). screen: { from, messages: [text | { text, out: true }],
//              divider?, scroll?: true (scrolls up to older messages), buzz?: true (shakes as it vibrates) }
//              or a booking confirmation: { type: "booking", title?: "My booking", lines: ["PREMIER INN · SWINDON", ...] }
// Every overlay: { type, text, sub?, from, until, fade, style? }. Times in seconds; fade in and out over `fade`.
const SAFE = { top: 0.12, side: 0.06, bottom: 0.2 }; // TikTok/Reels UI: the search bar and For You tabs cover the top ~12%, the caption and buttons the bottom fifth and right edge
const clamp01 = (x) => Math.max(0, Math.min(1, x));

const CSS = `
.ov { position:absolute; pointer-events:none; font-family:"Arial Black","Arial Rounded MT Bold",Impact,sans-serif; will-change:opacity; }
.ov-indicator { padding:12px 26px; border-radius:999px; background:rgba(12,12,14,.62); color:#fff; letter-spacing:3px; font-family:"Helvetica Neue",Arial,sans-serif; font-weight:700; box-shadow:0 6px 18px rgba(0,0,0,.25); }
.ov-text { left:50%; transform:translateX(-50%); width:86%; text-align:center; color:#fff; line-height:1.12; -webkit-text-stroke:12px #111; paint-order:stroke fill; text-shadow:0 8px 16px rgba(0,0,0,.35); }
.ov-strap { left:6%; max-width:80%; }
.ov-strap .name { display:inline-block; background:#ffd83a; color:#111; padding:10px 26px 8px; font-size:54px; letter-spacing:2px; }
.ov-strap .sub { display:block; margin-top:6px; background:rgba(12,12,14,.82); color:#fff; padding:10px 26px; font-size:34px; font-family:"Helvetica Neue",Arial,sans-serif; font-weight:700; letter-spacing:1px; width:fit-content; }
.ov-badge { left:50%; transform:translateX(-50%); padding:18px 40px; border-radius:22px; background:#111; color:#fff; font-size:84px; letter-spacing:4px; white-space:nowrap; box-shadow:0 10px 30px rgba(0,0,0,.35); }
.ov-badge.anchor { background:#d8352a; } .ov-badge.confessional { background:#ffd83a; color:#111; } .ov-badge.meme { background:#111; }
.ov-clip { inset:0; border:30px solid #0e0e10; border-radius:0; box-shadow: inset 0 0 0 3px #2c2d31; font-family:-apple-system,"Helvetica Neue",Arial,sans-serif; }
.ov-clip::before { content:""; position:absolute; inset:-30px; border-radius:110px; box-shadow: 0 0 0 60px #0e0e10; }
.ov-clip .cap { position:absolute; left:50%; transform:translateX(-50%); background:#fff; color:#111; font-weight:800; font-size:50px; padding:14px 28px; border-radius:16px; white-space:nowrap; letter-spacing:1px; }
.ov-clip .who { position:absolute; left:44px; color:#fff; font-weight:700; font-size:40px; text-shadow:0 2px 8px rgba(0,0,0,.6); }
.ov-clip .bar { position:absolute; left:0; right:0; height:8px; background:rgba(255,255,255,.35); } .ov-clip .bar i { display:block; height:100%; width:0; background:#fff; }
.ov-clip .rec { position:absolute; right:44px; width:26px; height:26px; border-radius:50%; background:#ff3b30; box-shadow:0 0 0 6px rgba(255,59,48,.25); }
#captions { z-index: 5; } .ov-indicator { z-index: 4; }
.ov-phone { inset:0; background:rgba(8,8,10,.62); display:flex; align-items:flex-start; justify-content:center; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif; }
.ov-phone .body { margin-top:28%; width:64%; aspect-ratio: 9 / 19.2; background:#111; border-radius:96px; padding:16px; box-shadow:0 30px 80px rgba(0,0,0,.55), inset 0 0 0 4px #3a3b3f; }
.ov-phone .scr { position:relative; width:100%; height:100%; background:#fff; border-radius:80px; overflow:hidden; }
.ov-phone .island { position:absolute; top:22px; left:50%; transform:translateX(-50%); width:190px; height:56px; border-radius:28px; background:#000; z-index:2; }
.ov-phone .sb { position:absolute; top:30px; left:58px; right:58px; display:flex; justify-content:space-between; font-weight:600; font-size:32px; color:#000; z-index:2; }
.ov-phone .head { position:absolute; top:0; left:0; right:0; height:250px; background:rgba(246,246,248,.97); border-bottom:2px solid #d8d8dc; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; padding-bottom:22px; z-index:1; }
.ov-phone .av { width:96px; height:96px; border-radius:50%; background:linear-gradient(#a5a9b3,#878c97); color:#fff; font-size:48px; font-weight:600; display:flex; align-items:center; justify-content:center; }
.ov-phone .nm { margin-top:10px; font-size:32px; color:#000; }
.ov-phone .list { position:absolute; left:0; right:0; top:270px; padding:0 30px; display:flex; flex-direction:column; gap:16px; }
.ov-phone .div { align-self:center; color:#8e8e93; font-size:28px; font-weight:600; letter-spacing:1px; margin:6px 0 4px; }
.ov-phone .b { max-width:76%; padding:20px 30px; border-radius:40px; font-size:42px; line-height:1.22; }
.ov-phone .b.in { align-self:flex-start; background:#e9e9eb; color:#000; }
.ov-phone .b.out { align-self:flex-end; background:#1e8bff; color:#fff; }
.ov-phone .bk-head { position:absolute; top:0; left:0; right:0; height:250px; background:#2b2f6b; color:#fff; display:flex; align-items:flex-end; padding:0 0 30px 54px; font-size:46px; font-weight:700; }
.ov-phone .bk-card { position:absolute; top:300px; left:40px; right:40px; background:#f4f4f7; border-radius:40px; padding:46px 44px; display:flex; flex-direction:column; gap:30px; }
.ov-phone .bk-card .l { font-size:46px; font-weight:700; color:#111; letter-spacing:1px; line-height:1.15; }
.ov-phone .bk-card .l:first-child { color:#2b2f6b; }
.ov-phone .bk-card hr { border:none; border-top:3px dashed #c9c9d1; margin:0; }
.ov-phone .ph-img { position:absolute; top:110px; left:0; width:100%; height:62%; object-fit:contain; opacity:0; } /* whole photo in the upper screen, clear of the subtitles */
.ov-phone .nt-time { position:absolute; top:150px; left:0; right:0; text-align:center; color:#fff; font-size:170px; font-weight:600; letter-spacing:-4px; }
.ov-phone .nt-date { position:absolute; top:120px; left:0; right:0; text-align:center; color:#e8ecf6; font-size:36px; font-weight:600; }
.ov-phone .nt-card { position:absolute; top:400px; left:28px; right:28px; background:rgba(245,245,250,.93); border-radius:44px; padding:30px 32px; display:flex; gap:24px; align-items:flex-start; }
.ov-phone .nt-card .ic { flex:none; width:84px; height:84px; border-radius:20px; background:#e07b1f; color:#fff; font-size:50px; display:flex; align-items:center; justify-content:center; }
.ov-phone .nt-card .tx { flex:1; min-width:0; } .ov-phone .nt-card .ap { display:flex; justify-content:space-between; font-size:28px; color:#6b6f78; font-weight:600; letter-spacing:1px; }
.ov-phone .nt-card .tt { font-size:44px; font-weight:800; color:#111; margin-top:6px; } .ov-phone .nt-card .bd { font-size:44px; color:#111; margin-top:4px; line-height:1.2; }
.ov-phone .ph-label { position:absolute; left:50%; bottom:150px; transform:translateX(-50%); background:#fff; color:#111; font-size:48px; font-weight:800; letter-spacing:2px; padding:16px 30px; border-radius:20px; white-space:nowrap; opacity:0; }
.ov-phone .ba-head { position:absolute; top:0; left:0; right:0; height:300px; background:#0f5a4a; color:#fff; display:flex; flex-direction:column; justify-content:flex-end; padding:0 0 34px 54px; }
.ov-phone .ba-head .t { font-size:50px; font-weight:700; } .ov-phone .ba-head .s { font-size:30px; opacity:.8; letter-spacing:2px; margin-top:8px; font-weight:600; }
.ov-phone .ba-bal { position:absolute; top:360px; left:54px; right:54px; } .ov-phone .ba-bal .l { font-size:30px; font-weight:700; color:#6b6f78; letter-spacing:2px; } .ov-phone .ba-bal .v { font-size:120px; font-weight:800; color:#111; letter-spacing:-2px; margin-top:6px; }
.ov-phone .ba-day { position:absolute; top:340px; left:54px; font-size:30px; font-weight:700; color:#6b6f78; letter-spacing:2px; }
.ov-phone .ba-rows { position:absolute; top:400px; left:30px; right:30px; display:flex; flex-direction:column; gap:20px; }
.ov-phone .ba-row { display:flex; align-items:center; gap:26px; background:#f4f4f7; border-radius:34px; padding:34px 30px; font-size:42px; font-weight:700; color:#111; line-height:1.2; }
.ov-phone .ba-row .ic { flex:none; width:80px; height:80px; border-radius:50%; background:#1d9a6c; color:#fff; font-size:54px; display:flex; align-items:center; justify-content:center; }
`;

export class Overlays {
  constructor(stage, items = [], { W = 1080, H = 1920 } = {}) {
    if (!document.getElementById("ov-css")) { const st = document.createElement("style"); st.id = "ov-css"; st.textContent = CSS; document.head.appendChild(st); }
    this.items = items.map((o) => { const el = this.make(o, W, H); return { fade: 0.25, from: 0, until: Infinity, ...o, el }; }); // make() first: it sets o.anim, which the copy must carry
    for (const o of this.items) stage.appendChild(o.el);
  }
  make(o, W, H) {
    const el = document.createElement("div"), st = o.style || {};
    el.className = `ov ov-${o.type}`;
    if (o.type === "indicator") {
      Object.assign(el.style, { top: `${Math.max(st.top ?? 0, SAFE.top + 0.005) * H}px`, left: `${(st.left ?? SAFE.side) * W}px`, fontSize: `${st.size ?? 34}px` });
      el.textContent = o.text;
    } else if (o.type === "black") { // a full-frame black card (a beat of black between scenes); optional centred white text
      Object.assign(el.style, { position: "absolute", left: "0", top: "0", width: `${W}px`, height: `${H}px`, background: "#000", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: `${st.size ?? 80}px`, fontWeight: "800", letterSpacing: "0.04em" });
      el.textContent = o.text || "";
    } else if (o.type === "text") {
      Object.assign(el.style, { top: `${Math.max(st.top ?? 0.14, SAFE.top + 0.01) * H}px`, fontSize: `${st.size ?? 74}px`, color: st.color ?? "#fff" });
      el.textContent = o.text;
    } else if (o.type === "strap") {
      Object.assign(el.style, { top: `${(st.top ?? 0.6) * H}px` });
      el.innerHTML = `<span class="name"></span>${o.sub ? '<span class="sub"></span>' : ""}`;
      el.querySelector(".name").textContent = String(o.text).toUpperCase();
      if (o.sub) el.querySelector(".sub").textContent = o.sub;
    } else if (o.type === "phone" && o.screen?.type === "booking") {
      const sc = o.screen, esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      el.innerHTML = `<div class="body"><div class="scr"><div class="island"></div><div class="sb" style="color:#fff"><span>${esc(sc.clock || "9:41")}</span><span>▮▮▮ ▭</span></div>
        <div class="bk-head">${esc(sc.title || "My booking")}</div>
        <div class="bk-card">${(sc.lines || []).map((l, i) => `${i ? "<hr>" : ""}<div class="l">${esc(l)}</div>`).join("")}</div></div></div>`;
      o.anim = { list: null, body: el.querySelector(".body"), scroll: false, buzz: !!sc.buzz };
    } else if (o.type === "phone" && o.screen?.type === "photo") {
      // a photo (or several, shown one after another, evenly across the overlay), full screen, with an optional label
      const sc = o.screen, esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
      el.innerHTML = `<div class="body"><div class="scr" style="background:#000"><div class="island"></div><div class="sb" style="color:#fff"><span>${esc(sc.clock || "9:41")}</span><span>▮▮▮ ▭</span></div>
        ${(sc.photos || []).map((p) => `<img class="ph-img" src="/assets/${esc(p.image)}">${p.label ? `<div class="ph-label">${esc(p.label)}</div>` : '<div class="ph-label" style="display:none"></div>'}`).join("")}</div></div>`;
      o.anim = { list: null, body: el.querySelector(".body"), scroll: false, buzz: !!sc.buzz, photos: [...el.querySelectorAll(".ph-img")].map((img, i) => [img, el.querySelectorAll(".ph-label")[i]]) };
    } else if (o.type === "phone" && o.screen?.type === "notification") {
      // lock screen with one notification banner (app, title, body): e.g. a delivery alert on Martin's burner
      const sc = o.screen, esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      el.innerHTML = `<div class="body"><div class="scr" style="background:linear-gradient(#1f2a4d,#4b3a6e)"><div class="island"></div>
        <div class="nt-date">${esc(sc.date || "Friday")}</div><div class="nt-time">${esc(sc.clock || "22:47")}</div>
        <div class="nt-card"><div class="ic">${esc(sc.icon || "📦")}</div><div class="tx"><div class="ap"><span>${esc(String(sc.app || "").toUpperCase())}</span><span>now</span></div>
        <div class="tt">${esc(sc.title || "")}</div><div class="bd">${esc(sc.body || "")}</div></div></div></div></div>`;
      o.anim = { list: null, body: el.querySelector(".body"), scroll: false, buzz: !!sc.buzz };
    } else if (o.type === "phone" && o.screen?.type === "bank") {
      const sc = o.screen, esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      el.innerHTML = `<div class="body"><div class="scr"><div class="island"></div><div class="sb" style="color:#fff"><span>${esc(sc.clock || "9:41")}</span><span>▮▮▮ ▭</span></div>
        <div class="ba-head"><div class="t">${esc(sc.title || "Account")}</div>${sc.heading ? `<div class="s">${esc(sc.heading)}</div>` : ""}</div>
        ${sc.balance != null ? `<div class="ba-bal"><div class="l">${esc(String(sc.balanceLabel || "Balance").toUpperCase())}</div><div class="v">${esc(sc.balance)}</div></div>` : ""}
        ${sc.day ? `<div class="ba-day">${esc(sc.day)}</div>` : ""}
        <div class="ba-rows">${(sc.lines || []).map((l) => `<div class="ba-row"><div class="ic">+</div><div>${esc(l)}</div></div>`).join("")}</div></div></div>`;
      o.anim = { list: null, body: el.querySelector(".body"), scroll: false, buzz: !!sc.buzz };
    } else if (o.type === "phone") {
      const sc = o.screen || {}, esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      const msgs = (sc.messages || []).map((m) => (typeof m === "string" ? { text: m } : m));
      el.innerHTML = `<div class="body"><div class="scr"><div class="island"></div><div class="sb"><span>${esc(sc.clock || "9:41")}</span><span>▮▮▮ ▭</span></div>
        <div class="head"><div class="av">${esc(String(sc.from || "?")[0].toUpperCase())}</div><div class="nm">${esc(sc.from || "")}</div></div>
        <div class="list">${sc.divider ? `<div class="div">${esc(sc.divider)}</div>` : ""}${msgs.map((m) => `<div class="b ${m.out ? "out" : "in"}">${esc(m.text)}</div>`).join("")}</div></div></div>`;
      o.anim = { list: el.querySelector(".list"), body: el.querySelector(".body"), scroll: !!sc.scroll, buzz: !!sc.buzz };
    } else if (o.type === "clip") { // a phone video being played back (a character's TikTok): phone edge round the frame, caption sticker, handle, progress bar
      const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      el.innerHTML = `<div class="cap" style="top:${(SAFE.top + 0.04) * H}px">${esc(o.text || "")}</div>${o.handle ? `<div class="who" style="top:${0.8 * H}px">${esc(o.handle)}</div>` : ""}<div class="bar" style="top:${0.855 * H}px"><i></i></div>`;
      o.anim = { bar: el.querySelector(".bar i") };
    } else if (o.type === "badge") {
      el.classList.add(o.variant || "anchor");
      Object.assign(el.style, { top: `${(st.top ?? 0.68) * H}px`, fontSize: `${st.size ?? 84}px` }); // lower third: clear of faces, inside the profile grid's 3:4 crop
      el.textContent = o.text;
    }
    el.style.opacity = "0";
    return el;
  }
  update(t) {
    for (const o of this.items) {
      const f = Math.max(0.001, o.fade);
      const a = clamp01((t - o.from) / f) * clamp01((o.until - t) / f);
      o.el.style.opacity = (o.from <= 0 && t < f ? clamp01((o.until - t) / f) : a).toFixed(3); // visible from the very first frame when from = 0
      if (o.anim) { // phone: scroll up to older messages, and/or vibrate as it arrives
        const u = t - o.from;
        if (o.anim.bar) o.anim.bar.style.width = `${(100 * clamp01(u / Math.max(0.5, o.until - o.from - 1))).toFixed(1)}%`; // clip: until is scene end + 1
        if (o.anim.scroll) { const k = Math.min(1, Math.max(0, (u - 0.15) / 0.7)), e = 1 - Math.pow(1 - k, 3); o.anim.list.style.transform = `translateY(${(-420 * (1 - e)).toFixed(1)}px)`; }
        if (o.anim.photos?.length) { // one photo at a time, evenly across the overlay
          const n = o.anim.photos.length, span = Math.max(0.1, (o.until - o.from) / n), k = Math.min(n - 1, Math.max(0, Math.floor(u / span)));
          o.anim.photos.forEach(([img, lab], i) => { img.style.opacity = i === k ? "1" : "0"; if (lab) lab.style.opacity = i === k ? "1" : "0"; });
        }
        if (o.anim.buzz) { const on = (u >= 0 && u < 0.38) || (u >= 0.55 && u < 0.93); o.anim.body.style.transform = on ? `translateX(${(Math.sin(u * 190) * 7).toFixed(1)}px) rotate(${(Math.sin(u * 150) * 0.6).toFixed(2)}deg)` : "none"; }
      }
    }
  }
}
