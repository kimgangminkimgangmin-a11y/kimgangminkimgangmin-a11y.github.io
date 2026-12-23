/*
  Arcana — Konkuk University Gymnasium media facade — section fx: "Original | On site"

  One vertical line divides the picture. On one side the artist's scenes as the software sends them (the original
  render, laid into the site camera's view, on black, with a hairline of the building's drawing under it); on the other
  the same moment recorded in front of the gymnasium. The line follows the pointer (drag on touch). The picture stands on
  the page's column; the line and its handle are the same as in VVV (ink-vvv.js): change them in both files.

  Both halves come from ONE video, so they can never drift apart:
    rows   0– 687  the site recording (NHRW4897, the building band of the frame)
    rows 688–1375  ARCANA_Final at the same instant (offset solved from the cuts: site = original + 0.1 s),
                   warped into the camera view by a dense map fitted to ~11 000 feature matches over the whole show
  Shown are rows 132–679 of either half: above them there is only the black of the night.
  Segment: 57–110 s of the show, the part the artist made.

  Contract:  <section class="fx" id="fx" data-img="…poster.jpg" aria-label="…">
  Assets:    "<this script's folder>/konkuk-gymnasium-media-facade/compare.mp4" (1920×1376), "…/compare-m.mp4" (the same, 960×688, for small screens)
*/
(() => {
"use strict";
const section = document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

const SRC = (document.currentScript && document.currentScript.src) || "";
const BASE = SRC ? new URL("konkuk-gymnasium-media-facade/", SRC).href : "../../assets/fx/konkuk-gymnasium-media-facade/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const VW = 1920, HALF = 688, Y0 = 132, VH = 548, POSTER_T = 4;                // the still is the film's own picture at 4 s, the façade about to be complete: the film begins there

const style = document.createElement("style");
style.textContent = `
#fx.fx{height:auto;min-height:0;display:flex;justify-content:center}
#fx .kc-stage{position:relative;overflow:hidden;width:var(--col);aspect-ratio:${VW}/${VH}}
#fx canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .5s linear}
#fx canvas.on{opacity:1}
#fx .kc-v{position:absolute;width:2px;height:2px;opacity:0;pointer-events:none}`;
section.appendChild(style);
const stage = document.createElement("div"); stage.className = "kc-stage"; section.appendChild(stage);
const cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); stage.appendChild(cv);
const g = cv.getContext("2d", { alpha: false });
const video = document.createElement("video");
video.className = "kc-v"; video.muted = true; video.loop = true; video.playsInline = true; video.preload = "none";
video.setAttribute("muted", ""); video.setAttribute("playsinline", ""); video.setAttribute("aria-hidden", "true");
stage.appendChild(video);
const poster = new Image(); poster.decoding = "async";

// ---------------------------------------------------------------- the line between the two pictures (the same text in ink-vvv.js and konkuk-gymnasium-media-facade.js)
// A hairline as high as the picture, with a round handle. The hand moves it at once; left alone it walks softly to the other side and rests there.
// An upright swipe scrolls the page as ever: a finger takes the line when it moves sideways, stays, or taps.
function divider(stage, label, still, wake){
  const css = document.createElement("style"), el = document.createElement("div"), s = { x: .5, v: 0 };
  css.textContent = `
.cmp{cursor:ew-resize;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.cmp-l{position:absolute;left:0;top:0;bottom:0;width:0;outline:none;opacity:0;transition:opacity .6s linear;pointer-events:none}
.cmp-l.on{opacity:1}
.cmp-l::before{content:"";position:absolute;left:0;top:0;bottom:0;width:1px;background:linear-gradient(var(--paper) calc(50% - var(--h)/2),transparent 0 calc(50% + var(--h)/2),var(--paper) 0)}
.cmp-l svg{position:absolute;left:calc(.5px - var(--h)/2);top:calc(50% - var(--h)/2);width:var(--h);height:var(--h);border-radius:50%;background:rgba(0,0,0,.42);fill:none;stroke:var(--paper)}
.cmp-l svg *{vector-effect:non-scaling-stroke}
.cmp-l:focus-visible svg{outline:1px solid var(--ash);outline-offset:5px}`;
  el.className = "cmp-l"; el.tabIndex = 0; el.innerHTML = '<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="18.5"/><path d="M15.5 14.5 11 19l4.5 4.5M22.5 14.5 27 19l-4.5 4.5"/></svg>';
  for (const [k, v] of [["role", "slider"], ["aria-orientation", "horizontal"], ["aria-label", label], ["aria-valuemin", 0], ["aria-valuemax", 100], ["aria-valuenow", 50]]) el.setAttribute(k, v);
  stage.classList.add("cmp"); stage.append(css, el);
  const unit = x => Math.min(Math.max(x, 0), 1), rel = e => { const r = stage.getBoundingClientRect(); return unit((e.clientX - r.left) / Math.max(r.width, 1)); };
  let goal = .5, rate = 1.5, hand = false, held = false, until = 0, turn = 0, w = 1, px = 1, said = 50, finger = null;
  const follow = (x, rest) => { if (!d.live) return; hand = true; until = performance.now() + rest; goal = unit(x); wake(); };
  const d = {
    x: .5, live: false, asked: null,                                         // asked: touched before the line was there
    fit(width, height, dpr){ w = width; px = dpr; el.style.setProperty("--h", Math.min(Math.max(height * .12, 28), 38) + "px"); this.place(); },
    place(){ el.style.transform = `translateX(${(s.x * w).toFixed(2)}px)`; const n = Math.round(s.x * 100); if (n !== said) el.setAttribute("aria-valuenow", said = n); },
    start(from, to){ s.x = from; s.v = 0; goal = to; rate = 2.2; turn = performance.now() + 5000; this.live = true; el.classList.add("on"); if (this.asked !== null) follow(this.asked, 5000); this.asked = null; },
    stop(){ this.live = false; el.classList.remove("on"); },
    step(dt, now){                                                           // → whether it is still moving
      if (!this.live) return false;
      if (hand && !held && now > until) { hand = false; turn = now; rate = 1.5; }
      if (!hand && !still && now >= turn) { turn = now + 6500; goal = goal > .5 ? .4 : .6; rate = 1.5; }
      if (hand) rate += (60 - rate) * (1 - Math.exp(-6 * dt));               // it is picked up softly, then keeps up with the hand
      const to = Math.round(goal * w * px) / (w * px), o = s.x - to, k = Math.exp(-rate * dt), q = (s.v + rate * o) * dt;      // critically damped, exact at any frame rate
      s.x = to + (o + q) * k; s.v = (s.v - rate * q) * k;
      const moves = Math.abs(s.x - to) * w > .05 || Math.abs(s.v) * w > .5; if (!moves) { s.x = to; s.v = 0; }
      this.x = s.x; this.place(); return moves;
    },
    remove(){ el.remove(); stage.classList.remove("cmp"); }
  };
  const take = () => { if (!finger) return; clearTimeout(finger.t); held = true; if (d.live) follow(finger.at, 5000); else { d.asked = finger.at; wake(); } };
  stage.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") { if (e.button) return; if (!d.live) { d.asked = rel(e); wake(); return; } held = true; try { stage.setPointerCapture(e.pointerId); } catch (_) {} follow(rel(e), 20000); return; }
    if (e.isPrimary) { finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: rel(e), t: setTimeout(take, 140) }; }
  });
  stage.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { if (!finger) follow(rel(e), 20000); return; }
    if (!finger || e.pointerId !== finger.id) return;
    finger.at = rel(e); const ax = Math.abs(e.clientX - finger.x), ay = Math.abs(e.clientY - finger.y); if (held || (ax > 5 && ax > ay)) take();
  });
  const drop = e => {
    if (e.pointerType !== "mouse") { if (!finger || e.pointerId !== finger.id) return; if (e.type === "pointerup" && !held) take(); clearTimeout(finger.t); finger = null; }
    held = false; until = performance.now() + (e.pointerType === "mouse" ? 20000 : 5000);
  };
  stage.addEventListener("pointerup", drop); stage.addEventListener("pointercancel", drop);
  el.addEventListener("keydown", e => {
    const by = e.shiftKey ? .1 : .025, to = { ArrowLeft: goal - by, ArrowDown: goal - by, ArrowRight: goal + by, ArrowUp: goal + by, Home: 0, End: 1 }[e.key];
    if (to !== undefined && d.live) { e.preventDefault(); follow(to, 20000); }
  });
  return d;
}
// a phone may refuse to start a film by itself (low power mode): the first touch anywhere starts it
function begin(video, wanted, refused){
  const q = video.play(); if (!q || !q.catch) return;
  q.catch(e => {
    if (!e || e.name !== "NotAllowedError") return;
    if (refused) refused();
    const again = () => { ["touchend", "click"].forEach(n => removeEventListener(n, again, true)); if (wanted()) begin(video, wanted); };
    ["touchend", "click"].forEach(n => addEventListener(n, again, { capture: true, passive: true }));
  });
}
const line = divider(stage, section.getAttribute("aria-label") || "Arcana", reduce, () => kick());

let visible = false, raf = 0, last = 0, ready = false, fresh = true, clock = -1, begun = reduce;
const near = () => { const r = stage.getBoundingClientRect(); return (Math.min(r.bottom, innerHeight * .94) - Math.max(r.top, 0)) / Math.max(r.height, 1) >= .5; };
function size(){
  const d = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth || 1, W = Math.min(Math.round(w * d), VW), H = Math.round(W * VH / VW);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; fresh = true; }
  line.fit(w, stage.clientHeight, d);
}
function kick(){ if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now){
  raf = 0;
  const dt = Math.min((now - last) / 1000, .1); last = now;
  if (!begun && video.src && near()) { begun = true; begin(video, () => visible); }                                     // the façade waits, complete but for its last pieces, until half of the picture is in the window
  const src = ready ? video : poster.complete && poster.naturalWidth ? poster : null, moves = line.step(dt, now);
  if (ready && video.currentTime !== clock) { clock = video.currentTime; fresh = true; }
  if (src && (fresh || moves)) {
    const W = cv.width, H = cv.height, k = (src.videoWidth || src.naturalWidth) / VW, c = Math.round(line.x * W), u = VW * c / W;
    if (c > 0) g.drawImage(src, 0, (HALF + Y0) * k, u * k, VH * k, 0, 0, c, H);                    // original
    if (c < W) g.drawImage(src, u * k, Y0 * k, (VW - u) * k, VH * k, c, 0, W - c, H);              // on site
    fresh = false;
    if (!cv.className) { cv.className = "on"; line.start(.5, .5); }
  }
  if (visible) raf = requestAnimationFrame(frame);
}
const film = () => { ready = true; fresh = true; kick(); };
video.addEventListener("loadedmetadata", () => { video.currentTime = POSTER_T; }, { once: true });
video.addEventListener("seeked", () => { if (video.readyState >= 2) film(); else ["canplay", "playing"].forEach(n => video.addEventListener(n, film, { once: true })); }, { once: true });
video.addEventListener("error", () => { ready = false; fresh = true; });                                  // the still stays, the line still divides it
poster.onload = () => { fresh = true; kick(); };

new IntersectionObserver(es => {
  visible = es[0].isIntersecting;
  if (visible) {
    size();
    if (begun && !reduce) begin(video, () => visible); kick();
  } else if (!video.paused) video.pause();
}, { rootMargin: "160px 0px" }).observe(section);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself. The still first, the film shortly before one arrives
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "250% 0px", () => { if (section.dataset.img) poster.src = section.dataset.img; });
ahead(section, "900px 0px", () => { video.src = BASE + (matchMedia("(pointer:coarse)").matches && stage.clientWidth < 560 ? "compare-m.mp4" : "compare.mp4"); video.preload = "auto"; }, "film");
new ResizeObserver(() => { size(); kick(); }).observe(stage);
size();
})();
