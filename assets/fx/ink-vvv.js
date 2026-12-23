/*
  Ink 36th Graduate Exhibition — VVV ("View Vision Value") — section fx: "Unfold"

  The show was made as an unfolded template: one long strip that holds both gallery walls side by side,
  the black V door cut out of it. When the section comes into view, that strip appears flat, then folds
  at the corner and lands on the two walls of the real room, exactly where the projectors put it.
  From then on a single vertical line divides the frame: on one side the mapped content as the software
  sees it (content on black, hairline wall and door outlines, a trace of the room), on the other the same
  moment recorded on site — light on peeling concrete, the white wall, the V door. The line follows the
  pointer (drag on touch). No text: the picture explains itself. The picture stands on the page's column, the line and
  its handle are the same as in Arcana (konkuk-gymnasium-media-facade.js): change them in both files.

  All three layers come from ONE video, so they can never drift apart:
    rows    0–1079  on-site recording (INK_VVV_ARCHIVE, 4K → 1920)
    rows 1088–2167  the content render, warped into that camera view (per-frame tracked homographies)
    rows 2176–2587  the flat content strip (INK_VVV_Final, 5042×1080 → 1920×412)
  The handheld camera drifts, so the wall quads are tracked per video frame (TRACK below: int16 ×4,
  16 numbers per frame = left-wall quad + right-wall quad in 1920×1080 camera pixels, TL TR BR BL).

  Markup:
    <section class="fx" id="fx"
      data-img="…/02.jpg"                                         (poster + fallback)
      data-videos='["…/ink-vvv-map.mp4","…/ink-vvv-map-960.mp4"]'  (1920×2592 and 960×1296, same timing)
      aria-label="…"></section>
*/
(() => {
"use strict";
const section = document.querySelector("section.fx[data-videos]") || document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

const SCRIPT_SRC = (document.currentScript && document.currentScript.src) || "";
let VIDEOS = [];
try { VIDEOS = JSON.parse(section.dataset.videos || "[]"); } catch (e) { VIDEOS = []; }
if (!VIDEOS.length && SCRIPT_SRC) VIDEOS = ["ink-vvv/ink-vvv-map.mp4", "ink-vvv/ink-vvv-map-960.mp4"].map(p => new URL(p, SCRIPT_SRC).href);
let IMGS = [];
try { IMGS = JSON.parse(section.dataset.imgs || "[]"); } catch (e) { IMGS = []; }
const POSTER = section.dataset.img || IMGS[0] || "";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = matchMedia("(pointer:coarse)").matches && Math.min(screen.width, screen.height) < 560;

// ---------------------------------------------------------------- geometry of the source
const FPS = 24000 / 1001;
const CAM_W = 1920, CAM_H = 1080;
const V_H = 2592;                                   // composite height at 1920 wide
const ROW_CAM = 0, ROW_MAP = 1088, ROW_STRIP0 = 2176, ROW_STRIP1 = 2588;
const SEAM = 2622 / 5042;                           // left wall | right wall, as a fraction of the strip
const DOOR = [0.31612, 0.16204, 0.55909, 0.95648];  // door rect in right-wall uv (u0 v0 u1 v1)
const STRIP_ASP = 5042 / 1080;
const POSTER_T = 7.0;                               // reduced motion: hold this moment

const TRACK_B64 = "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";
const TRACK = (() => {
  const s = atob(TRACK_B64), n = s.length >> 1, dv = new DataView(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) dv.setUint8(i, s.charCodeAt(i));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = dv.getInt16(i * 2, true) / 4;
  return out;
})();
const NFR = TRACK.length / 16;

// ---------------------------------------------------------------- markup + scoped style
const css = `
#fx.fx{height:auto;min-height:0;display:flex;justify-content:center}
#fx .fx-stage{position:relative;overflow:hidden;background:#000;width:min(var(--col),(100svh - 24px)*16/9);aspect-ratio:16/9}
#fx .fx-cv,#fx .fx-img{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx .fx-img{inset:auto;left:0;top:-2.94%;width:105.84%;height:105.84%;object-fit:cover}
#fx .fx-cv{opacity:0;transition:opacity .5s linear}
#fx .fx-cv.on{opacity:1}
#fx .fx-vid{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
`;
const style = document.createElement("style");
style.textContent = css;
section.appendChild(style);
const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

const stage = el("div", "fx-stage");
const poster = el("img", "fx-img");
poster.alt = ""; poster.decoding = "async";
const hang = () => { if (POSTER && !poster.src) poster.src = POSTER; };
let canvas = el("canvas", "fx-cv");
canvas.setAttribute("aria-hidden", "true");
const video = el("video", "fx-vid");
video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
video.setAttribute("muted", ""); video.setAttribute("playsinline", ""); video.setAttribute("webkit-playsinline", "");
video.preload = "none"; video.disablePictureInPicture = true; video.setAttribute("aria-hidden", "true");
stage.append(poster, canvas, video);
section.appendChild(stage);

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
const line = divider(stage, section.getAttribute("aria-label") || "VVV", reduce, () => start());

// ---------------------------------------------------------------- state
let cw = 0, ch = 0, dpr = 1, W = 1, H = 1;
let visible = false, running = false, raf = 0, lost = false, fb = false;
let hasFrame = false, newFrame = false, frameIdx = 0, srcSet = false, playWanted = false, texW = 0, texH = 0;
let introStart = -1, introDone = reduce, leftAt = 0;
let lastT = performance.now(), dirty = true;
const t0 = performance.now();
const T_FOLD0 = .5, T_FOLD1 = 2.4, T_BAKE0 = 2.35, T_BAKE1 = 2.8, T_REAL0 = 2.6, T_END = 4.2;

// ---------------------------------------------------------------- layout
// the camera's picture without its right margin, where a visitor's hand comes in
const CROP = { x: 0, y: 30, w: 1814, h: 1814 * 9 / 16 };
function layout(){
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 2);
  if (w === cw && h === ch && d === dpr) return false;
  cw = w; ch = h; dpr = d;
  W = Math.max(1, Math.round(w * dpr)); H = Math.max(1, Math.round(h * dpr));
  if (gl && !lost && prog) { canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); }
  line.fit(w, h, d);
  return true;
}

// ---------------------------------------------------------------- fallback
function fallback(){
  fb = true; stop(); hang();
  canvas.remove();
  try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {}
  video.remove(); line.remove();
}

let gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" });

// ---------------------------------------------------------------- shader
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uV;
uniform vec2 uRes;            // device px
uniform vec4 uCrop;           // camera px shown: x y w h
uniform vec2 uVid;            // composite size in px (1920×2592 or 960×1296)
uniform mat3 uIL, uIR;        // stage px → left / right wall uv (folding strip)
uniform vec2 uQ[12];          // outline corners in stage px: left wall, right wall, door
uniform float uBake, uGhost, uLine, uSplit, uPx, uTime;
out vec4 o;

const float SEAM = ${SEAM.toFixed(6)};
const float R0 = ${(ROW_CAM).toFixed(1)}, RM = ${ROW_MAP.toFixed(1)}, S0 = ${ROW_STRIP0.toFixed(1)}, S1 = ${ROW_STRIP1.toFixed(1)};
float h21(vec2 c){ return fract(sin(dot(c, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }

vec3 camLayer(vec2 cam, float row0){
  vec2 k = uVid / vec2(1920., 2592.);
  cam = clamp(cam, vec2(.5), vec2(1919.5, 1079.5) );
  vec2 px = vec2(cam.x, row0 + cam.y) * k;
  px.y = clamp(px.y, (row0 + .5) * k.y + .5, (row0 + 1079.5) * k.y - .5);
  return texture(uV, px / uVid).rgb;
}
// a wall of the flat strip, through its current homography; a = coverage (anti-aliased)
vec3 wall(mat3 M, vec2 fc, float u0, float u1, out float a){
  vec3 q = M * vec3(fc, 1.);
  a = 0.;
  if (q.z <= 0.) return vec3(0.);
  vec2 uv = q.xy / q.z;
  vec2 fw = max(fwidth(uv), vec2(1e-6));
  vec2 e = min(uv, 1. - uv) / fw;
  a = clamp(.5 + min(e.x, e.y), 0., 1.);
  if (a <= 0.) return vec3(0.);
  vec2 k = uVid / vec2(1920., 2592.);
  float x = mix(u0, u1, clamp(uv.x, 0., 1.)) * 1920.;
  float y = mix(S0 + .5, S1 - .5, clamp(uv.y, 0., 1.));
  return texture(uV, vec2(x, y) * k / uVid).rgb;
}
float seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  return length(pa - ba * h);
}
float quadLine(vec2 p, int i){
  float d = min(min(seg(p, uQ[i], uQ[i+1]), seg(p, uQ[i+1], uQ[i+2])), min(seg(p, uQ[i+2], uQ[i+3]), seg(p, uQ[i+3], uQ[i])));
  return clamp(1. - (d - .5 * uPx) / max(uPx * .75, .75), 0., 1.);
}

void main(){
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);     // stage px, y down
  vec2 cam = uCrop.xy + fc / uRes * uCrop.zw;

  // digital side: the strip folding onto the walls → the baked, tracked render
  float aL, aR;
  vec3 st = wall(uIL, fc, 0., SEAM, aL) * aL;
  vec3 sr = wall(uIR, fc, SEAM, 1., aR) * aR;
  vec3 strip = st + sr * (1. - aL);
  vec3 mapped = camLayer(cam, RM);
  vec3 dig = mix(strip, mapped, uBake);
  vec3 real = camLayer(cam, R0);
  float gl0 = lum(real);
  vec3 ghost = vec3(gl0) * vec3(.92, .95, 1.) * .11 * uGhost;
  dig = max(dig, ghost);
  float ln = max(max(quadLine(fc, 0), quadLine(fc, 4)), quadLine(fc, 8));
  dig = mix(dig, vec3(.925, .902, .863), ln * uLine);

  // the line: digital to the left, the room to the right
  float t = clamp(fc.x - uSplit + .5, 0., 1.);
  vec3 col = mix(dig, real, t);
  col += (h21(fc) - .5) / 255.;
  o = vec4(max(col, 0.), 1.);
}`;

const FAR = gl && gl.getExtension("KHR_parallel_shader_compile");
let prog = null, link = null, uni = {}, tex = null, flat = null;
function compile(){                                                          // sent off when the film begins to load; nobody waits for it
  if (!gl || link || gl.isContextLost()) return;
  link = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(link, x); }
  gl.bindAttribLocation(link, 0, "p"); gl.linkProgram(link); setTimeout(built, 40);
}
function built(){
  if (prog || !link || fb || lost) return;
  if (FAR && !gl.getProgramParameter(link, FAR.COMPLETION_STATUS_KHR)) { setTimeout(built, 40); return; }
  if (!gl.getProgramParameter(link, gl.LINK_STATUS)) { if (!gl.isContextLost()) { console.warn("[fx] ink-vvv:", gl.getProgramInfoLog(link)); plain(); } return; }
  prog = link; gl.useProgram(prog); uni = {};
  ["uV", "uRes", "uCrop", "uVid", "uIL", "uIR", "uQ", "uBake", "uGhost", "uLine", "uSplit", "uPx", "uTime"].forEach(n => uni[n] = gl.getUniformLocation(prog, n));
  gl.uniform1i(uni.uV, 0);
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  texW = texH = 0; canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); show();
}
function plain(){                                                            // without WebGL: the two pictures side by side of the line, no folding
  if (gl) { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; gl = null; }
  flat = canvas.getContext("2d", { alpha: false }); canvas.width = W; canvas.height = H; introDone = true; show();
}
function upload(){
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return false;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (vw !== texW || vh !== texH) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, video); texW = vw; texH = vh; }
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, video);
  return true;
}

// ---------------------------------------------------------------- projective maths (Heckbert): unit square ↔ quad
function sq2quad(q){       // q: [x0,y0, x1,y1, x2,y2, x3,y3] for (0,0) (1,0) (1,1) (0,1) → row-major 3×3
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0,
          y1 - y0 + g * y1, y3 - y0 + h * y3, y0,
          g, h, 1];
}
function inv3(m){
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C || 1e-12;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
          B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
          C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
const colMajor = m => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
function apply(m, u, v){ const w = m[6] * u + m[7] * v + m[8]; return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w]; }

// ---------------------------------------------------------------- per-frame quads in stage px
const camQ = new Float64Array(16);
function trackAt(f){
  const o = (((f % NFR) + NFR) % NFR) * 16;
  const k = W / CROP.w;
  for (let i = 0; i < 16; i += 2) { camQ[i] = (TRACK[o + i] - CROP.x) * k; camQ[i + 1] = (TRACK[o + i + 1] - CROP.y) * k; }
  return camQ;
}
function flatQuads(){                                                        // lying flat the strip is as wide as the page's column, like the film above
  const h = W / STRIP_ASP, y0 = (H - h) / 2, y1 = y0 + h, xs = W * SEAM;
  return [0, y0, xs, y0, xs, y1, 0, y1,  xs, y0, W, y0, W, y1, xs, y1];
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
// seam corners lead, outer corners follow: the strip folds at the corner of the room
const LEAD = [1, 0, 0, 1,  0, 1, 1, 0];    // per corner (L: TL TR BR BL, R: TL TR BR BL): 0 = seam
function foldQuads(fold, cq){
  const fq = flatQuads(), out = new Float64Array(16);
  for (let c = 0; c < 8; c++) {
    const lag = LEAD[c] ? .22 : 0;
    const e = ease(Math.min(Math.max((fold - lag) / (1 - .22), 0), 1));
    out[c * 2] = fq[c * 2] + (cq[c * 2] - fq[c * 2]) * e;
    out[c * 2 + 1] = fq[c * 2 + 1] + (cq[c * 2 + 1] - fq[c * 2 + 1]) * e;
  }
  return out;
}

// ---------------------------------------------------------------- draw
const qBuf = new Float32Array(24);
function draw(now){
  if (flat) {
    const k = video.videoWidth / 1920, c = Math.round(line.x * W), u = CROP.w * c / W;
    if (c > 0) flat.drawImage(video, CROP.x * k, (ROW_MAP + CROP.y) * k, u * k, CROP.h * k, 0, 0, c, H);
    if (c < W) flat.drawImage(video, (CROP.x + u) * k, (ROW_CAM + CROP.y) * k, (CROP.w - u) * k, CROP.h * k, c, 0, W - c, H);
    return;
  }
  const s = introStart < 0 ? (reduce ? 1e9 : 0) : (now - introStart) / 1000;
  const fold = reduce ? 1 : Math.min(Math.max((s - T_FOLD0) / (T_FOLD1 - T_FOLD0), 0), 1);
  const bake = reduce ? 1 : sstep(T_BAKE0, T_BAKE1, s);
  const ghost = reduce ? 1 : sstep(1.5, T_FOLD1, s);
  const cq = trackAt(frameIdx);
  const q = fold >= 1 ? cq : foldQuads(fold, cq);
  const mL = sq2quad(Array.from(q.subarray(0, 8))), mR = sq2quad(Array.from(q.subarray(8, 16)));
  // outlines: both walls + the door, through the right wall's map
  for (let i = 0; i < 16; i++) qBuf[i] = q[i];
  const d = [apply(mR, DOOR[0], DOOR[1]), apply(mR, DOOR[2], DOOR[1]), apply(mR, DOOR[2], DOOR[3]), apply(mR, DOOR[0], DOOR[3])];
  for (let i = 0; i < 4; i++) { qBuf[16 + i * 2] = d[i][0]; qBuf[17 + i * 2] = d[i][1]; }

  gl.useProgram(prog);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform2f(uni.uRes, W, H);
  gl.uniform4f(uni.uCrop, CROP.x, CROP.y, CROP.w, CROP.h);
  gl.uniform2f(uni.uVid, texW || 1920, texH || V_H);
  gl.uniformMatrix3fv(uni.uIL, false, colMajor(inv3(mL)));
  gl.uniformMatrix3fv(uni.uIR, false, colMajor(inv3(mR)));
  gl.uniform2fv(uni.uQ, qBuf);
  gl.uniform1f(uni.uBake, bake);
  gl.uniform1f(uni.uGhost, ghost);
  gl.uniform1f(uni.uLine, .3 + .25 * (1 - fold));
  gl.uniform1f(uni.uSplit, line.live ? line.x * W : W + 2);
  gl.uniform1f(uni.uPx, dpr);
  gl.uniform1f(uni.uTime, ((now - t0) / 1000) % 97);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// ---------------------------------------------------------------- loop
const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
let told = 0, asOf = -1;                                                     // last frame announced, last time shown
const near = () => { const r = stage.getBoundingClientRect(); return (Math.min(r.bottom, innerHeight * .94) - Math.max(r.top, 0)) / Math.max(r.height, 1) >= .5; };
function frame(now){
  if (!running) return;
  const dt = Math.min((now - lastT) / 1000, .1); lastT = now;
  // some browsers keep quiet about the frames of a film that is itself not visible: then its clock is asked instead
  if (hasFrame && !video.paused && (!RVFC || now - told > 300) && video.currentTime !== asOf) {
    asOf = video.currentTime; frameIdx = Math.floor(asOf * FPS + .02); newFrame = true;
  }
  const can = hasFrame && !lost && (prog || flat);
  if (!introDone && can) {                                                   // the strip lies flat until half of the picture is in the window; then it folds, and the room comes in from the right
    if (introStart < 0) { if (near()) introStart = now; }
    else {
      if (line.asked !== null) introStart -= dt * 1600;                      // touched while it unfolds: it finishes sooner
      const s = (now - introStart) / 1000;
      if (s >= T_REAL0 && !line.live) line.start(1, .6);
      introDone = line.live && s >= T_BAKE1; dirty = true;
    }
  }
  const moves = line.step(dt, now);
  if (can) {
    if (newFrame) { if (!flat) upload(); newFrame = false; draw(now); }
    else if (moves || dirty) draw(now);
    dirty = false;
  }
  raf = requestAnimationFrame(frame);
}
let pausedAt = 0;
function start(){
  if (running || !visible || fb) return;
  running = true; lastT = performance.now();
  if (pausedAt && introStart > 0 && !introDone) introStart += performance.now() - pausedAt;
  pausedAt = 0;
  if (playWanted && !reduce) play();
  raf = requestAnimationFrame(frame);
}
function stop(){
  if (running) pausedAt = performance.now();
  running = false; cancelAnimationFrame(raf);
  if (!video.paused) video.pause();
}
function drawStill(){
  if (fb || lost || !hasFrame || !(prog || flat)) return;
  if (!flat) upload(); newFrame = false; draw(performance.now());
}
function show(){                                                             // the first picture is on the canvas before the canvas comes in over the photograph
  if (fb || lost || !hasFrame || !(prog || flat)) return;
  drawStill(); canvas.classList.add("on"); if ((reduce || flat) && !line.live) line.start(reduce ? .5 : 1, reduce ? .5 : .6);
  if (visible) start(); else if (!video.paused) video.pause();
}

// ---------------------------------------------------------------- film
function onFrame(_, meta){
  frameIdx = Math.round(meta.mediaTime * FPS);
  newFrame = true; told = performance.now();
  if (!running) drawStill();
  video.requestVideoFrameCallback(onFrame);
}
const play = () => { if (video.paused) begin(video, () => visible, () => { if (!hasFrame) video.currentTime = POSTER_T; }); };
function loadVideo(){
  if (srcSet || fb || !VIDEOS.length) return;
  srcSet = true; compile();
  const small = phone || !gl || (section.clientWidth || 1) * Math.min(devicePixelRatio || 1, 2) < 1200;
  video.src = small && VIDEOS[1] ? VIDEOS[1] : VIDEOS[0];
  video.preload = "auto";
  if (RVFC) video.requestVideoFrameCallback(onFrame);
  const first = () => {
    if (hasFrame || video.readyState < 2 || (reduce && !video.currentTime)) return;
    hasFrame = true; newFrame = true; frameIdx = Math.round(video.currentTime * FPS); playWanted = true; show();
  };
  ["loadeddata", "playing", "seeked"].forEach(n => video.addEventListener(n, first));
  if (reduce) video.addEventListener("loadedmetadata", () => { video.currentTime = POSTER_T; }, { once: true });
  video.addEventListener("error", () => { console.warn("[fx] ink-vvv: the film could not be loaded", video.currentSrc); fallback(); }, { once: true });
  video.load();
  if (!reduce) play();                                                       // iOS fetches no picture before a film is asked to play
}

// ---------------------------------------------------------------- boot
layout();
if (!VIDEOS.length) fallback();
else if (!gl) plain();
else {
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; prog = link = null; canvas.classList.remove("on"); });      // the photograph underneath stands in
  canvas.addEventListener("webglcontextrestored", () => { lost = false; newFrame = true; compile(); });
}
new ResizeObserver(() => { if (layout()) { dirty = true; drawStill(); } }).observe(stage);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "250% 0px", hang); ahead(section, "900px 0px", loadVideo, "film");
new IntersectionObserver(entries => {
  const now = performance.now(); visible = entries[entries.length - 1].isIntersecting;
  if (visible) {
    if (introDone && gl && !reduce && leftAt && now - leftAt > 12000) { introStart = -1; introDone = false; line.stop(); dirty = true; }      // seen afresh: it unfolds again
    start();
  } else { if (introDone) leftAt = now; stop(); }
}).observe(section);
})();
