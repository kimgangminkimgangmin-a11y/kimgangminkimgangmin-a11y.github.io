/*
  A scene of a page, played large.

  bigStage() gives a scene one quiet control. It lays the scene over the whole window; the page behind it stands still
  and is found again at the same place. A phone plays in landscape: held upright, the picture is turned a quarter by CSS
  (Safari on iPhone can neither go full screen nor lock its orientation), and once the phone itself lies on its side
  nothing is turned any more. Where the browser can, it also goes truly full screen and locks the orientation.
  Escape, the back gesture and the control leave it.

  A scene imports this file itself (the build copies web/ as it is):   import(new URL("_stage.js" + query, SCRIPT))
  Markup made by the scene:   hold (keeps the place in the page) > box (is laid over the window) > el (the stage, any size of box)
  Returned: on, turn, local(e) → { x, y, w, h } of a pointer in the stage's own upright pixels, open(), close(), bar (where further controls may stand)

  mark() and meant() are for scenes that are played: the sign of a key or of a finger, and keys that work before anybody has clicked. See below.
*/
const style = document.createElement("style");
style.textContent = `
html.bs-lock{overflow:hidden!important;overscroll-behavior:none}
html.bs-lock main{z-index:25}
.bs-hold{position:relative}
.bs-box{position:absolute;inset:0}
.bs-box.big{position:fixed;z-index:5;inset:auto;left:0;top:0;width:100vw;width:100dvw;height:100vh;height:100dvh;background:#0c0c0e;display:grid;place-items:center;overflow:hidden;touch-action:none;animation:bs-in .7s cubic-bezier(.3,0,.2,1) both}
.bs-box.big.turn{width:100vh;width:100dvh;height:100vw;height:100dvw;transform-origin:0 0;transform:translateX(100vw) rotate(90deg);transform:translateX(100dvw) rotate(90deg)}
.bs-box.big>:first-child{width:100%!important;height:100%!important;max-height:125vw!important;aspect-ratio:auto!important;margin:0!important;outline:none!important;touch-action:none!important}
.bs-box.big.turn>:first-child{max-height:none!important}
.bs-box.back{animation:bs-in .7s cubic-bezier(.3,0,.2,1) both}
@keyframes bs-in{from{opacity:0}}
.bs-bar{position:absolute;right:0;top:0;z-index:2;display:flex;flex-direction:row-reverse;color:#fff}
.big>.bs-bar{right:max(10px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top))}
.big.turn>.bs-bar{right:max(10px,env(safe-area-inset-bottom));top:max(8px,env(safe-area-inset-right))}
.bs-bar button{display:grid;place-items:center;width:48px;height:48px;padding:0;margin:0;border:0;background:none;color:inherit;cursor:pointer;opacity:.78;transition:opacity .5s;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.bs-bar button[hidden]{display:none}
.bs-bar button:hover{opacity:1}
.bs-bar button:focus-visible{outline:1px solid #8F877B;outline-offset:-6px;opacity:1}.bs-bar button.by-hand{outline:none}
.bs-bar svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 2.5px rgba(0,0,0,.5))}
@media (max-height:560px){.bs-box:not(.big)>.bs-bar{top:auto;bottom:0}}      /* a phone on its side: up there the page's own header lies over it and would take the touch */
@media (prefers-reduced-motion:reduce){.bs-box.big,.bs-box.back{animation:none}}
.bs-mark{position:absolute;left:0;top:0;pointer-events:none;opacity:0;transition:opacity .25s;will-change:transform}
.bs-mark.on{opacity:1}
.bs-mark svg{display:block;width:100%;height:auto;overflow:visible}
.bs-mark path,.bs-mark circle{fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round}
.bs-mark .b{fill:rgba(12,12,15,.52);stroke-width:2.3}.bs-mark .l{stroke-width:3.4}
.bs-mark .r{stroke:#c6000d;stroke-width:4;stroke-linecap:butt;stroke-dasharray:1 1;stroke-dashoffset:1;opacity:0;transition:opacity .5s}.bs-mark.turn .r{opacity:1;transition:none}
.bs-mark.down .b{fill:#f6f5f8}.bs-mark.down .l{stroke:#0e0e14}
.bs-finger{transition-duration:.35s}
.bs-finger svg{transform:translate(9%,11%);transform-origin:39.4% 33.3%;transition:transform .24s cubic-bezier(.3,0,.2,1)}.bs-finger.down svg{transform:scale(.94)}
.bs-finger .b{stroke-width:1.7}.bs-finger .l{stroke-width:1.5}.bs-finger.down .l{stroke:#7c7c86}
.bs-finger .o{stroke-width:1.6;opacity:0;transform:scale(.4);transition:opacity .3s,transform 0s .3s}.bs-finger.down .o{opacity:.85;transform:none;transition:opacity .15s,transform .32s cubic-bezier(.2,.7,.2,1)}
.bs-finger .r{stroke-width:3;transform:rotate(-90deg)}
@media (prefers-reduced-motion:reduce){.bs-finger svg,.bs-finger .o{transition:none}}
`;
document.head.appendChild(style);

export const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`;
const OPEN = "M12 3h5v5M8 17H3v-5M17 3l-5.5 5.5M3 17l5.5-5.5", SHUT = "M4.5 4.5l11 11M15.5 4.5l-11 11";
const H = document.documentElement, coarse = matchMedia("(pointer: coarse)");
const all = [];
let now = null, pending = 0;
if (history.state && history.state.bigStage) { const { bigStage, ...rest } = history.state; history.replaceState(rest, ""); }      // the page was loaded again while a scene was large
const still = e => { if (now && e.cancelable) e.preventDefault(); };

const tr = t => window.tr ? window.tr(t) : t;      // the words of the site (app.js); without it as they stand here
export function bigStage({ hold, box, el, name = "", change = () => {}, cover = () => {} }){
  hold.classList.add("bs-hold"); box.classList.add("bs-box");
  const bar = document.createElement("div"); bar.className = "bs-bar";
  const b = document.createElement("button"); b.type = "button"; bar.appendChild(b); box.appendChild(bar);
  const me = { on: false, turn: false, bar, cover, open, close, local, hide(){ close(); bar.style.display = "none"; }, show(){ bar.style.display = ""; } };
  all.push(me);
  let keep = null, inert = [], films = [], full = false, ours = false, until = 0, keys = false;      // keys: opened from the keyboard, so the line round the control is wanted when it is closed again
  face();
  b.addEventListener("click", e => { if (me.on) close(); else { keys = !e.detail; open(); } });
  document.addEventListener("keydown", e => { if (e.key === "Tab") b.classList.remove("by-hand"); }, true);
  for (const t of ["touchmove", "wheel"]) box.addEventListener(t, still, { passive: false });
  box.addEventListener("gesturestart", still);
  addEventListener("resize", fit); if (window.visualViewport) visualViewport.addEventListener("resize", fit);
  addEventListener("popstate", () => { pending = 0; if (me.on) shut(); else back(); });
  document.addEventListener("fullscreenchange", () => { if (document.fullscreenElement) return; if (me.on && full) { full = false; close(); } back(); });
  document.addEventListener("keydown", e => { if (me.on && e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); close(); } });
  return me;

  function face(){ b.innerHTML = svg(me.on ? SHUT : OPEN); b.setAttribute("aria-label", me.on ? tr("닫기") : tr("크게 하기")); if (name) b.title = me.on ? tr("닫기") : tr("크게 하기"); }
  // a pointer in the stage's own pixels, whichever way the stage is turned
  function local(p){ const r = el.getBoundingClientRect(); return me.turn ? { x: p.clientY - r.top, y: r.right - p.clientX, w: r.height || 1, h: r.width || 1 } : { x: p.clientX - r.left, y: p.clientY - r.top, w: r.width || 1, h: r.height || 1 }; }
  function fit(){ if (!me.on) { back(); return; } const t = coarse.matches && innerHeight > innerWidth; if (t !== me.turn) { me.turn = t; box.classList.toggle("turn", t); change(me); } }
  // the page comes back to where the scene was left in the window
  function back(){
    if (!keep || me.on || performance.now() > until) return; const r = hold.getBoundingClientRect(), top = Math.abs(innerWidth - keep.w) > 2 ? (innerHeight - r.height) / 2 : keep.top;
    if (Math.abs(r.top - top) > 1) scrollBy({ top: r.top - top, left: 0, behavior: "instant" });
  }
  function open(){
    if (me.on || now || pending && performance.now() - pending < 700) return; now = me; me.on = true; keep = { top: hold.getBoundingClientRect().top, w: innerWidth };
    H.classList.add("bs-lock"); box.classList.remove("back"); box.classList.add("big"); box.setAttribute("data-lenis-prevent", ""); fit();
    // nothing behind it can be reached, and nothing behind it moves
    for (let n = box; n && n !== document.body; n = n.parentElement) for (const s of n.parentElement ? n.parentElement.children : []) if (s !== n && !s.inert && !/^(SCRIPT|STYLE|LINK)$/.test(s.tagName)) { s.inert = true; inert.push(s); }
    films = [...document.querySelectorAll("video")].filter(v => !v.paused && !box.contains(v)); films.forEach(v => v.pause());
    for (const o of all) if (o !== me) o.cover(true);
    try { history.pushState({ ...(history.state || {}), bigStage: 1 }, ""); ours = true; } catch (_) { ours = false; }
    face(); change(me); el.focus({ preventScroll: true });
    const lock = () => { if (coarse.matches && screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(() => {}); };
    try { if (H.requestFullscreen && document.fullscreenEnabled !== false) { const p = H.requestFullscreen({ navigationUI: "hide" }); if (p) p.then(() => { if (me.on) { full = true; lock(); } else document.exitFullscreen().catch(() => {}); }, () => {}); } } catch (_) {}
  }
  function close(){ if (!me.on) return; const h = ours; shut(); if (h) { pending = performance.now(); history.back(); } }
  function shut(){
    me.on = false; me.turn = false; now = null; ours = false; until = performance.now() + 1500;
    box.classList.remove("big", "turn"); box.classList.add("back"); box.removeAttribute("data-lenis-prevent"); H.classList.remove("bs-lock"); inert.forEach(s => { s.inert = false; }); inert = [];
    if (full || document.fullscreenElement === H) { full = false; try { screen.orientation.unlock(); } catch (_) {} if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    for (const o of all) if (o !== me) o.cover(false);
    films.forEach(v => { v.play().catch(() => {}); }); films = [];
    face(); change(me); back(); requestAnimationFrame(() => { back(); requestAnimationFrame(back); }); b.classList.toggle("by-hand", !keys); b.focus({ preventScroll: true });
  }
}

// ------------------------------------------------------------------ the marks of play
// The key Remnant itself puts on its screen when something can be done, drawn after the game: white outline over dark glass, white while it is down, a red line running round it while it is held.
// Where there is no keyboard a finger stands for it, in the same drawing. A mark lies on the stage (el), never takes a pointer and is moved by the scene:
//   at(x, y, size) middle of the key or tip of the finger, in the stage's own upright pixels    on(yes)    down(yes)    turn(0 … 1) the red line, 0 lets it fade
const LETTER = { A: "M14.6 37 24 11.6 33.4 37M18 28.2h12", D: "M15.6 11.6v25.4h6.6c7.6 0 12.2-5 12.2-12.7S29.8 11.6 22.2 11.6z", E: "M32.4 11.2H17.2v26.2h15.2M17.2 24.2h13", S: "M32 16.4c-1.2-3.4-4.2-5.4-8-5.4-4.6 0-7.8 2.7-7.8 6.5 0 8.6 16.2 4.4 16.2 13.4 0 4-3.4 6.9-8.3 6.9-4.4 0-7.6-2.2-8.8-6", W: "M9.4 11.8 17 36.6 24 15.6l7 21 7.6-24.8" };
const CAP = "M24 2.4H41.4a4.2 4.2 0 0 1 4.2 4.2V41.4a4.2 4.2 0 0 1-4.2 4.2H6.6a4.2 4.2 0 0 1-4.2-4.2V6.6A4.2 4.2 0 0 1 6.6 2.4Z";
const PALM = "M-4.6 24.5V0A4.6 4.6 0 0 1 4.6 0V14.8A4.2 4.2 0 0 1 13 14.8V17A4 4 0 0 1 21 17V19.6A3.8 3.8 0 0 1 28.6 19.6V32C28.6 42 23 48 14.4 48H11.2C5.2 48 1.6 45.6-1.6 41.4L-11.6 27.6A4 4 0 0 1-5.2 22.8Z", FOLD = "M4.6 14.8V22.6M13 17V23.2M21 19.6V24.4";
export function mark(el, what){
  const n = document.createElement("div"), f = what === "finger"; n.className = "bs-mark" + (f ? " bs-finger" : ""); n.setAttribute("aria-hidden", "true");
  n.innerHTML = f ? `<svg viewBox="-26 -26 66 78"><circle class="o" r="19"/><circle class="r" r="19" pathLength="1"/><path class="b" d="${PALM}"/><path class="l" d="${FOLD}"/></svg>` : `<svg viewBox="0 0 48 48"><path class="b" d="${CAP}"/><path class="r" d="${CAP}" pathLength="1"/><path class="l" d="${LETTER[what]}"/></svg>`;
  el.appendChild(n); const line = n.querySelector(".r"), is = {}, set = (c, v) => { v = !!v; if (is[c] !== v) n.classList.toggle(c, is[c] = v); }, k = f ? 26 / 66 : .5; let size = 0, was = "";
  return { at(x, y, s){ if (Math.abs(s - size) > .2) n.style.width = (size = s).toFixed(1) + "px"; const q = devicePixelRatio || 1, v = `translate3d(${Math.round((x - s * k) * q) / q}px,${Math.round((y - s * k) * q) / q}px,0)`; if (v !== was) n.style.transform = was = v; },
    on(v){ set("on", v); }, down(v){ set("down", v); }, turn(v){ if (v > 0) line.style.strokeDashoffset = (1 - Math.min(1, v)).toFixed(3); set("turn", v > 0); } };
}
// A letter pressed anywhere on the page is meant for the scene that lies in the middle of the window, so that the keys it shows work at once. Arrows only while nothing else has the focus
export function meant(e, el){
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector(".lb:not([hidden])")) return false;
  const a = document.activeElement, own = !a || a === document.body || a === H || a.closest(".bs-box") === el.closest(".bs-box");
  if (!own && (/^Arrow/.test(e.code) || a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return false;
  const r = el.getBoundingClientRect(), y = innerHeight / 2; return r.top < y && r.bottom > y;
}
