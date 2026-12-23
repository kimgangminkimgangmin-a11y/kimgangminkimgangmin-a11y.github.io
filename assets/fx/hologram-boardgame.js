/*
  셜록홀로 (Sherlock Holo) — section fx: the castle front of the game

  The game: a board with twelve small square doors, a digital hologram of a miniature room behind each one, and a flashlight.
  Here that board stands in a dark hall: hewn stones, plank shutters 1-9 and arched doors 10-12 are real geometry (Blender),
  behind them hang the twelve modelled rooms, seen through their plates from one eye (off-axis projection per window).

    · light resting on a door leaks out through its cracks, then the leaf swings open on its hinge, heavy and slow;
      it takes the flashlight, throws its shadow on the stones, and the room's light falls on its back and on the jambs
    · in the opening the hologram builds up out of dark glass: a green single-wavelength image with laser speckle grows into
      the depth, then, straight before the plate and under the lamp, it comes together in full colour
    · reflection hologram: the wavelength drifts with the vertical angle, light is lost at the edge of the viewing zone, what
      lies far behind the plate disperses, hogel cells, the lamp's glint and the streak the grating pulls out of it
    · nobody there: the lamp visits the doors by itself, one after another; a door long left alone closes gently
    · eye: window.Eye (camera head tracking) when live, otherwise pointer, device tilt, or the wandering lamp
    · click / tap opens a door; on an open one it brings the window a little forward; Esc or a click outside returns; arrows step
  No text but the numbers carved in the doors. Raw WebGL2, no dependencies.

  Contract:  <section class="fx" id="fx" data-img="…" [data-fx-base="…/hologram-boardgame/"]>
  Assets:    <base>/rooms/index.json, NN.bin, NN-a|s|l|n.webp    written by content/fx/hologram-boardgame/_src/export.py
             <base>/doors/doors.bin, wall-a|n.webp, doors-a|n.webp    written by _src/doors/ (art.py, build.py, pack.py)
             for phones: rooms/NN-sp|lp.webp, doors/wall|doors-ap.webp, -np.jpg    written by _src/small.py
*/
(() => {
"use strict";
const section = document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

const SCRIPT = (document.currentScript && document.currentScript.src) || "";
let IMGS = [];
try { IMGS = JSON.parse(section.dataset.imgs || "[]"); } catch (e) { IMGS = []; }
const FALLBACK = section.dataset.img || (Array.isArray(IMGS) && IMGS[0]) || "";
let BASE = section.dataset.fxBase || (SCRIPT ? new URL("hologram-boardgame/", SCRIPT).href : "hologram-boardgame/");
if (!/\/$/.test(BASE)) BASE += "/";
const GATE = BASE + "doors/"; BASE += "rooms/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const D0 = 1.9, EZ = .55;                        // neutral eye, in window widths: distance, height
const TILE = 1.26;                               // drawn square / plate: room for what comes out of the frame

// ---------------------------------------------------------------- markup + scoped style
const style = document.createElement("style");
style.textContent = `
#fx{height:94vh;height:94svh;min-height:560px;background:#000;cursor:default;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
#fx.hb-hot{cursor:pointer}
#fx .hb-cv,#fx .hb-img{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx .hb-img{object-fit:contain}
@media (pointer:coarse){#fx .eye-b::after{content:"";position:absolute;inset:-8px -10px}}
@media (max-width:899px) and (min-height:521px){#fx .eye-b{bottom:18px}}
`;
section.appendChild(style);
if (!section.hasAttribute("tabindex")) section.tabIndex = 0;
let dead = false;
function fallback(){
  dead = true; stop();
  section.querySelectorAll(".hb-cv,.eye-b").forEach(n => n.remove());
  if (!FALLBACK || section.querySelector(".hb-img")) return;
  const img = document.createElement("img");
  img.className = "hb-img"; img.src = FALLBACK; img.alt = ""; img.decoding = "async"; img.loading = "lazy";
  section.appendChild(img);
}
const canvas = document.createElement("canvas");
canvas.className = "hb-cv"; canvas.setAttribute("aria-hidden", "true");
section.appendChild(canvas);
const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });

// ---------------------------------------------------------------- small maths
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const soft = (x, m) => m * Math.tanh(x / m);
const now_ = () => performance.now();
class Spring {                                    // critically damped, exact step: frame-rate independent, never overshoots
  constructor(x = 0, tau = .3){ this.x = x; this.v = 0; this.t = x; this.w = 2 / tau; }
  step(dt, tau){ const w = tau ? 2 / tau : this.w, d = this.x - this.t, q = (this.v + w * d) * dt, e = Math.exp(-w * dt); this.x = this.t + (d + q) * e; this.v = (this.v - w * q) * e; return this.x; }
  set(x){ this.x = this.t = x; this.v = 0; }
}
class Gaze {                                      // goes with the hand and the head at once; when one takes over from the other, what is left of the old place fades meanwhile. src 0: nobody, all slow
  constructor(x = 0){ this.x = this.t = this.t0 = x; this.v = 0; this.src = 0; this.b = new Spring(x); this.o = new Spring(0); }
  step(dt, src, tau){
    const { b, o } = this; if (src !== this.src) { if (src) { o.x = this.x - this.t; o.v = this.v; b.x = this.t0 = this.t; b.v = 0; } else { b.x = this.x; b.v = this.v; o.x = o.v = 0; } this.src = src; }
    b.t = this.t; if (tau) b.step(dt, tau); else { b.x = this.t; b.v = (this.t - this.t0) / Math.max(dt, .004); } this.t0 = this.t; o.step(dt, .22); this.v = b.v + o.v; return this.x = b.x + o.x;
  }
  set(x){ this.x = this.t = this.t0 = x; this.v = 0; this.src = -9; }
}

// ---------------------------------------------------------------- windows and their grid
// three by four, as on the real board: 1-9 plank shutters, below them the arched doors 11, 10, 12. One wall for every screen.
const ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 10, 12], PX = 1.42, PZ = 1.28, UW = 2 * PX + 1, UH = 3 * PZ + 1;
const KE = .405, DW = 7;                         // one eye before the whole wall, DW window widths away; far enough that an open leaf never stands before the next window
let win = [], cw = 1, ch = 1, W = 1, H = 1, dpr = 1, scaleQ = 1, S = 150, focusK = 1.5, spanX = 1.92, spanY = 2.42, small = false, midY = 0, vw0 = 0, vh0 = 0;
function layout(){
  if (innerWidth !== vw0) { vw0 = innerWidth; vh0 = innerHeight; }              // a browser bar that comes and goes changes only the height: the wall does not follow it
  const w = section.clientWidth || 1; let h = section.clientHeight || 1; small = w < 620;
  const lying = coarse && !small && vh0 < 520, wide = w >= 900 && !lying;         // a phone held sideways: the whole wall on one screen
  if (wide) { if (section.style.height) { section.style.height = section.style.minHeight = ""; h = section.clientHeight; } S = Math.min(204, w * .84 / UW, (h - 80) / UH); }
  else { S = lying ? clamp(vh0 / (UH + .1), 72, 88) : Math.min(168, w * (small ? .9 : .8) / UW); const want = Math.round(S * (UH + .56)); if (Math.abs(want - h) > 1) { section.style.height = want + "px"; section.style.minHeight = "0"; h = want; } }
  S = Math.round(S); focusK = lying ? 2.1 : small ? 1.9 : 1.5;
  midY = h / 2;
  for (const q of win) { q.x = w / 2 + q.cx * S; q.y = midY - q.cz * S; if (q.z.x < .01 && q.i !== focus) { q.fx = q.x; q.fy = q.y; } }
  return [w, h];
}
function size(force){
  const [w, h] = layout(), d = Math.min(devicePixelRatio || 1, 2) * scaleQ;
  if (!force && w === cw && h === ch && d === dpr) return;
  if (cw === 1) { for (const s of [Ex, Lx]) s.set(w / 2); for (const s of [Ey, Ly]) s.set(h / 2); }
  cw = w; ch = h; dpr = d; W = Math.max(1, Math.round(w * d)); H = Math.max(1, Math.round(h * d));
  canvas.width = W; canvas.height = H;
  calm = 0; if (gl && !lost) targets(); if (focus >= 0) stage(win[focus]);
  if (ready) paint(now_());                                                      // a canvas that got a new size is empty until it is drawn: no black frame in between
}

// ---------------------------------------------------------------- the doors
const TOUR = [5, 1, 9, 10, 3, 7, 12, 2, 6, 11, 4, 8], STAY = 46, STAY_IDLE = 58, AT_ONCE = 8;
let hard = null, tourAt = 0, tourT = 0, tourN = 0, tourQ = null;
function makeWin(n, k, e){
  const r = Math.sin(n * 12.9898) * 43758.5453, j = r - Math.floor(r);
  return { i: k, n, id: e ? e.id : null, v: e ? e.v : 0, cx: (k % 3 - 1) * PX, cz: (1.5 - (k / 3 | 0)) * PZ, fx: 0, fy: 0, side: [-1, (k / 3 | 0) % 2 ? 1 : -1, 1][k % 3], x: 0, y: 0, lit: new Spring(0, .7), z: new Spring(0, .5), state: e ? 0 : 3, e: [0, D0, EZ], drawn: null, dirty: true, g: null, big: null, tile: null, used: 0,
    open: false, since: 0, last: 0, charge: 0, lk: new Spring(0, .5), s1: new Spring(0, .5), a: 0, av: 0, max: (k % 3 === 1 ? 1.62 : 1.80) + (j - .5) * .08, tau: .39 + .07 * j, rec: 0, mip: -1e9 };
}
function swing(q, on){ if (q.open === on) return; if (on && q.state !== 2) { q.charge = 1; q.want = true; return; } q.want = false; q.open = on; q.since = 0; q.last = clock; if (!on) q.charge = 0; }
function doors(dt, pace){
  for (const q of win) {
    if (q.want && q.state === 2) swing(q, true);
    if (reduce) { if (q.state === 2 && !q.open) { q.open = true; q.a = q.max; q.rec = 1; q.s1.set(q.max); } continue; }
    q.since += dt; const f = q.i === focus;
    if (q.open) { if (q.lit.x > .35 && pace < .5 || f) q.last = clock; if (!f && clock - q.last > (hover ? STAY : STAY_IDLE)) swing(q, false); }
    // first it comes unstuck, then the weight follows; a follower with a hair of play at the end instead of a stop
    q.s1.t = q.open ? (q.since < .5 ? .060 : q.max) : 0; q.s1.step(dt, q.open ? (q.since < .5 ? .26 : q.tau) : q.tau * 1.35);
    const w = 4.6, n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) { q.av += (w * w * (q.s1.x - q.a) - 2 * .62 * w * q.av) * h; q.a += q.av * h; }
    if (q.a < 0) { q.a = 0; q.av = Math.max(q.av, 0); } if (!q.open && q.a < .0006 && Math.abs(q.av) < .002) { q.a = 0; q.av = 0; }
    q.lk.t = q.open ? 1 : q.charge; q.lk.step(dt, q.open ? .3 : .55);
    if (q.open && q.a > .16) q.rec = Math.min(1, q.rec + dt / 2.2); else if (!q.open && q.a < .9) q.rec = Math.max(0, q.rec - dt / 1.1);
  }
}
// ---------------------------------------------------------------- state
let running = false, visible = false, raf = 0, prev = 0, clock = 0, lost = false, ready = false, seen = false;
const Ex = new Gaze(0), Ey = new Gaze(0), Ez = new Gaze(1);     // the eye over the wall (css px) and its distance
const Lx = new Gaze(0), Ly = new Gaze(0);                          // where the flashlight points (css px)
const Tx = new Spring(0, .08), Ty = new Spring(0, .08);                            // device tilt, window widths
const Fx = new Gaze(0), Fy = new Gaze(0);                          // eye before the window one looks into, without the tilt
const look = () => [Fx.x + Tx.x * 1.6, Fy.x + Ty.x * 1.6];
const Amb = new Spring(0, 1.6);
let focus = -1, hover = false, lastMove = -1e9, cx = 0, cy = 0, hot = -1;

// ---------------------------------------------------------------- shaders
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const VS_ROOM = HEAD + `
uniform vec3 uO; uniform float uK; uniform vec3 uE; uniform float uM;      // origin and step of the mesh, eye (x, distance, z), tile / plate
layout(location=0) in vec3 aP; layout(location=1) in vec2 aM; layout(location=2) in vec2 aN; layout(location=3) in vec2 aR; layout(location=4) in vec2 aT;
out vec3 vP, vN; out vec2 vT, vM, vR;
void main(){
  vec3 P = uO + aP * uK; float w = uE.y + P.y;                             // the plate is y = 0, the eye at y = -distance
  vec2 q = uE.xz + (P.xz - uE.xz) * uE.y / w;
  vP = P; vT = aT; vM = aM; vR = aR;
  vec3 n = vec3(aN, 1. - abs(aN.x) - abs(aN.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); vN = normalize(n);
  float nn = uE.y - .25, ff = uE.y + 2.6;
  gl_Position = vec4((q - vec2(0., .5)) * 2. / uM * w, (ff + nn) / (ff - nn) * w - 2. * ff * nn / (ff - nn), w);
}`;
const FS_DEPTH = HEAD + `out vec4 o; void main(){ o = vec4(1.); }`;
const FS_ROOM = (FRONT, RICH, GLASS) => HEAD + (FRONT ? "#define FRONT\n" : "") + (RICH ? "#define RICH\n" : "") + (GLASS ? "#define GLASS\n" : "") + `
uniform sampler2D uA, uL, uNr; uniform sampler2DShadow uSh;
uniform vec3 uE; uniform float uLm, uRec; uniform vec4 uGr;
uniform vec3 uF, uAim; uniform vec4 uFl;      // flashlight: position (x, y, z), direction; strength, cos inner, cos outer, shadow on
uniform vec4 uKp[3]; uniform vec3 uKc[3];      // the room's own lamps: position, share of the light; colour
in vec3 vP, vN; in vec2 vT, vM, vR; out vec4 o;
float lobe(vec3 n, vec3 h, float a){ float d = max(dot(n, h), 0.); float a2 = a * a, k = d * d * (a2 - 1.) + 1.; return a2 / (k * k); }
// what polished parts mirror: a box as large as the room with soft lights at real places, so that a highlight travels over a flat plate when the eye moves
float pane(vec2 q, vec2 h, float b){ vec2 d = smoothstep(vec2(-b), vec2(b), h - abs(q)); return d.x * d.y; }
float studio(vec3 p, vec3 r, float b){
  vec3 k = (mix(vec3(-1.05, -1.9, -.02), vec3(1.05, 1.15, 1.25), step(0., r)) - p) / (r + vec3(1e-4) * (step(0., r) * 2. - 1.)); float t = min(k.x, min(k.y, k.z)); vec3 q = p + r * t; b *= .35 + t;
  vec3 e = smoothstep(vec3(.16), vec3(0.), abs(k - t));                                                             // the walls run softly into each other
  float up = .42 + 2.3 * pane(q.xy - vec2(-.18, .30), vec2(.42, .13), b) + 1.1 * pane(q.xy - vec2(.35, -.75), vec2(.30, .16), b), dn = .34, si = .34 + 1.5 * pane(q.yz - vec2(.05, .66), vec2(.17, .34), b),
    fr = .40 + 2.5 * pane(q.xz - vec2(-.52, .95), vec2(.15, .30), b) + 1.3 * pane(q.xz - vec2(.58, .80), vec2(.07, .42), b), bk = .46;
  vec3 w = e / max(e.x + e.y + e.z, 1e-3); return w.x * si + w.y * (r.y > 0. ? bk : fr) + w.z * (r.z > 0. ? up : dn);
}
void main(){
#ifdef FRONT
  if (vP.y > 0.) { vec2 q = uE.xz + (vP.xz - uE.xz) * uE.y / (uE.y + vP.y); if (abs(q.x) > .5 || abs(q.y - .5) > .5) discard; }
#endif
  vec2 t = vec2(vT.x, 1. - vT.y);
  vec3 alb = texture(uA, t).rgb, l = texture(uL, t).rgb; l = l * l * uLm;
  vec3 N = normalize(vN), V = normalize(vec3(uE.x, -uE.y, uE.z) - vP); float rough = vR.x;
#ifdef RICH
  vec3 m = texture(uNr, t).rgb; rough = m.b; vec2 b = (m.rg - .502) * (2. - 1.1 * smoothstep(.08, .68, vM.x));
  vec3 p1 = dFdx(vP), p2 = dFdy(vP); vec2 u1 = dFdx(vT), u2 = dFdy(vT);
  vec3 c2 = cross(p2, N), c1 = cross(N, p1), T = c2 * u1.x + c1 * u2.x, B = c2 * u1.y + c1 * u2.y; float iv = max(dot(T, T), dot(B, B));
  if (iv > 0.) { float s = inversesqrt(iv); N = normalize(T * s * b.x + B * s * b.y + N * sqrt(max(1. - dot(b, b), .1))); }
#endif
  float metal = smoothstep(.08, .68, vM.x), em = vM.y * 25.5, lum = dot(l, vec3(.3, .55, .15));
  // ---- the room in its own, baked light; metal answers to the eye
  vec3 F0 = mix(vec3(.04), alb, metal), R = reflect(-V, N); float a = max(rough * rough, .03);
  vec3 dn = fwidth(N); a = sqrt(a * a + min(.5 * dot(dn, dn), .20));                                               // small steep parts: wider, calmer
  float env = studio(vP, R, .05 + a * .9);
  vec3 base = max(alb * l, vec3(1e-5)), hot = mix(alb, sqrt(alb), .55 * clamp(env - .9, 0., 1.)) / max(alb, vec3(.004));
  vec3 gk = uGr.rgb * pow(base / .18, vec3(uGr.w - 1.)); l *= gk;                    // the grade of the room, see export.py
  vec3 c = base * gk * mix(vec3(1.), env * hot, metal);
  float gloss = clamp(1. - rough, 0., 1.); c += l * (1. - metal) * (.04 + .22 * pow(1. - max(dot(N, V), 0.), 5.)) * min(max(env - .75, 0.), 1.) * gloss * gloss * 7.;     // varnish, paint, glaze: only where an edge or a slope really meets the soft boxes
  vec3 sp = vec3(0.);
  for (int i = 0; i < 3; i++){ vec3 d = uKp[i].xyz - vP; vec3 h = normalize(normalize(d) + V); float aw = min(a + .12, 1.); sp += uKc[i] * uKp[i].w * lobe(N, h, aw) * smoothstep(-.1, .3, dot(N, normalize(d))); }
  c += F0 * min(sp, vec3(6.)) * l * mix(.16, .20, metal) + l * metal * F0 * .5 * pow(1. - max(dot(N, V), 0.), 5.);
  // ---- flashlight
  vec3 d = uF - vP; float r2 = dot(d, d); vec3 L = d * inversesqrt(r2); float ct = dot(-L, uAim), beam = smoothstep(uFl.z, uFl.y, ct); beam = beam * beam * .85 + beam * .15;
  if (uFl.x > 0. && beam > 0.) {
    float nl = max(dot(N, L), 0.), sh = 1.;
#ifdef RICH
    if (uFl.w > 0.) {
      vec3 P = vP + normalize(vN) * .0035; float D = -uF.y, w = D + P.y; vec2 q = ((uF.xz + (P.xz - uF.xz) * D / w) - vec2(0., .5)) / ${TILE.toFixed(2)} + .5; float nn = D - .25, ff = D + 2.6;
      float z = ((ff + nn) / (ff - nn) - 2. * ff * nn / (ff - nn) / w) * .5 + .5 - .0009, e = .0026; sh = 0.;
      for (int i = 0; i < 9; i++) { float k = float(i) * 2.4, g = sqrt((float(i) + .5) / 9.) * e; sh += texture(uSh, vec3(q + vec2(cos(k), sin(k)) * g, z)); } sh = mix(1., sh / 9., uFl.w);
    }
#endif
    vec3 h = normalize(L + V); float at = ${(D0 * D0).toFixed(3)} / r2; vec3 li = vec3(1., .945, .85) * uFl.x * beam * at * sh;
    // a hologram gives back the light it was recorded with: the lamp mostly brings that up, and adds a little of its own
    c = c * (1. + .55 * uFl.x * beam * sh) + alb * li * nl * mix(.24, .10, metal) + F0 * li * lobe(N, h, max(a, .05)) * nl * mix(.8, .6, metal);
  }
  if (em > 0.) c = alb * min(em, 1.6) * .9 + c * .1;
  // the picture is written into the depth: first what stands at the plate, then further and further behind it
  float dp = clamp((vP.y + .12) / 1.02, 0., 1.), sw = (1. - (1. - uRec) * (1. - uRec)) * 1.32, wr = 1. - smoothstep(sw - .32, sw, dp); c *= wr * (1. + .5 * smoothstep(.5, .95, wr) * (1. - wr) * 4. * step(uRec, .999));
#ifdef GLASS
  float fr = pow(1. - max(dot(N, V), 0.), 4.), al = clamp(vR.y + fr * .55, 0., 1.); c = c * al / max(al, .01) + F0 * sp * .5; c = c / (1. + max(max(c.r, max(c.g, c.b)) - .8, 0.));
  float gl = wr * max(studio(vP, R, .05) - .5, 0.) * (.09 + .75 * fr) * clamp(lum * 1.6 + .15, 0., 1.);       // the lights stand on the glass, also where it is clear
  o = vec4(c * al + vec3(gl * .55), min(al + gl * .3, 1.)); return;
#endif
  float mx = max(c.r, max(c.g, c.b)); c *= 1. / (1. + max(mx - .72, 0.) * .85); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))), .25 * smoothstep(.9, 2.2, mx));     // soft shoulder
#ifdef FRONT
  // a plate gives light only along sight lines through itself: what reaches over its edge fades there, nothing hangs in the air cut off
  vec2 fq = abs(uE.xz + (vP.xz - uE.xz) * uE.y / (uE.y + vP.y) - vec2(0., .5)); float over = max(fq.x, fq.y) - .5, fa = vP.y > 0. ? 0. : over > 0. ? smoothstep(.028, 0., over) * smoothstep(.5, .46, abs(vP.x)) : 1.; o = vec4(over > 0. ? c * fa : c, vP.y > 0. ? clamp(vP.y / .9, 0., 1.) * .45 : .5 + .5 * fa);
#else
  o = vec4(c, clamp(vP.y / .9, 0., 1.) * .45);
#endif
}`;
const VS_QUAD = HEAD + `uniform vec4 uRect; out vec2 p; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5; p = q; gl_Position = vec4(uRect.xy + q * uRect.zw, 0., 1.); }`;
const LIB = `
float h21(vec2 v){ uvec2 q = uvec2(ivec2(v) + 65536); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 16u)) * 2246822519u; n ^= n >> 13u; return float(n * 3266489917u >> 8u) / 16777216.; }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec3 enc(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
// ---- stone, wood and iron
const VS_HARD = HEAD + `
uniform vec3 uO; uniform float uK; uniform vec3 uE; uniform vec4 uScr, uRot; uniform vec3 uC; uniform float uLift;     // eye from the middle of the window; place on the screen; hinge; place on the wall
layout(location=0) in vec3 aP; layout(location=1) in vec2 aM; layout(location=2) in vec2 aN; layout(location=3) in vec2 aR; layout(location=4) in vec2 aT;
out vec3 vW, vQ, vN; out vec2 vT, vM, vR, vA;
void main(){
  vec3 P = uO + aP * uK; vQ = P; vec2 d = P.xy - uRot.zw; P.xy = uRot.zw + vec2(d.x * uRot.x - d.y * uRot.y, d.x * uRot.y + d.y * uRot.x); vA = P.xy;
  vec3 n = vec3(aN, 1. - abs(aN.x) - abs(aN.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.);
  n.xy = vec2(n.x * uRot.x - n.y * uRot.y, n.x * uRot.y + n.y * uRot.x); vN = n;
  vT = aT; vM = aM; vR = aR; vW = P + uC; float w = uE.y + P.y; vec2 q = uE.xz + (P.xz - uE.xz) * uE.y / w; const float nn = 2.6, ff = 10.4;
  gl_Position = vec4((uScr.xy + q * uScr.zw) * w, (ff + nn) / (ff - nn) * w - 2. * ff * nn / (ff - nn) - uLift * .30 * w, w);
}`;
const VS_CAST = HEAD + `
uniform vec3 uO; uniform float uK; uniform vec4 uRot; uniform vec3 uC; uniform mat4 uCm; layout(location=0) in vec3 aP;
void main(){ vec3 P = uO + aP * uK; vec2 d = P.xy - uRot.zw; P.xy = uRot.zw + vec2(d.x * uRot.x - d.y * uRot.y, d.x * uRot.y + d.y * uRot.x); gl_Position = uCm * vec4(P + uC, 1.); }`;
const FS_HARD = KIND => HEAD + LIB + `
#define KIND ${KIND}
uniform sampler2D uA, uNr, uPl; uniform highp sampler2DShadow uCa; uniform mat4 uCm;
uniform vec3 uE, uC; uniform vec4 uRot, uF; uniform vec3 uAim; uniform float uAm, uDim, uSoft; uniform vec2 uRim;     // lamp: place, strength
uniform vec4 uLk[12]; uniform float uOp[12];                                                       // light in the cracks of every door; how far it stands open, signed by its hinge
uniform vec4 uGl; uniform float uGs; uniform vec4 uOwn; uniform float uPart;                       // light of the plate behind: one wavelength, share of full colour, strength
uniform highp sampler2DShadow uCb; uniform float uSelf;                                             // its own shadows alone, and how much they count: a window in front leaves the shadows of the wall behind
in vec3 vW, vQ, vN; in vec2 vT, vM, vR, vA; out vec4 o;
float fall(highp sampler2DShadow m, vec3 s){ float r = 0.; for (int k = 0; k < TAPS; k++) { float a = float(k) * 2.39996, e = sqrt((float(k) + .5) / float(TAPS)) * uSoft; r += texture(m, vec3(s.xy + vec2(cos(a), sin(a)) * e, s.z - .0006)); } return r / float(TAPS); }
void main(){
  vec3 alb = texture(uA, vT).rgb, m = texture(uNr, vT).rgb; float ao = m.b * m.b, metal = 0., rough = .9; vec3 Ng = normalize(vN), X = vec3(uRot.xy, 0.), N;
#if KIND == 0
  vec2 b = (m.rg - .502) * 2.9; N = normalize(vec3(-b.x, -1., -b.y));
#else
  alb *= vM.y * 1.5; metal = smoothstep(.2, .7, vM.x); rough = vR.x; vec2 b = (m.rg - .502) * 2.; if (vR.y > .75) b = b.yx;
  N = normalize(Ng - (X * b.x + vec3(0., 0., 1.) * b.y) * smoothstep(.3, .8, abs(dot(Ng, vec3(-uRot.y, uRot.x, 0.)))));
  if (uPart < .5) ao = mix(.03, .55, smoothstep(-.06, -.20, vA.y));
#endif
  vec3 V = normalize(vec3(uE.x, -uE.y, uE.z) + vec3(uC.x, 0., uC.z) - vW); vec3 c;
  // ---- the hall: a little cold light from high on the left
  const vec3 mo = vec3(-.52, -.62, .587); float am = ao * (.30 * (.6 + .4 * N.z) + 1.05 * max(dot(N, mo), 0.)); vec3 lk = vec3(0.);
#if KIND == 0
  vec2 g = clamp(floor(vec2(vW.x / ${PX} + 1.5, 2. - vW.z / ${PZ})), vec2(0.), vec2(2., 3.)); int i = int(g.x + g.y * 3. + .5);
  vec2 w = vW.xz - vec2((g.x - 1.) * ${PX}, (1.5 - g.y) * ${PZ}), od = abs(w) - .553; float ds = length(max(od, 0.)) + min(max(od.x, od.y), 0.);
  float op = uOp[i], beside = smoothstep(.30, .0, w.x * sign(op) - .55) * step(0., w.x * sign(op)) * smoothstep(.62, .45, abs(w.y)); am *= 1. - .62 * abs(op) * beside;      // the open leaf stands before these stones
  float ed = smoothstep(3.15, 2.0, abs(vW.x)) * smoothstep(3.05, 2.35, abs(vW.z)); am *= ed * ed;
  vec2 to = normalize(-w + 1e-4); lk = uLk[i].rgb * uLk[i].w * (exp(-max(ds, 0.) / .035) * .50 + exp(-max(ds, 0.) / .13) * .10) * clamp(.35 + 1.3 * dot(N.xz, to), 0., 1.4);
#else
  float cr = abs(max(abs(vQ.x), abs(vQ.z)) - .5105); lk = uOwn.rgb * uOwn.w * (exp(-cr / .0045) * 2.2 + exp(-cr / .016) * .30) * (.35 + 1.1 * vn(vQ.xz * 3.3 + uC.xz)) * (.25 + .75 * smoothstep(-.21, -.17, vQ.y));
#endif
  c = alb * am * uAm * vec3(.62, .78, 1.) + metal * alb * am * uAm * .8 * pow(max(dot(reflect(-V, N), mo), 0.), 6.);
  c += lk * (alb * 1.6 + .03);
  // ---- flashlight
  vec3 d = uF.xyz - vW; float r2 = dot(d, d); vec3 L = d * inversesqrt(r2); float ct = dot(-L, uAim), rd = sqrt(max(1. - ct * ct, 0.)) / max(ct, .1) * 4.;
  float beam = ct > 0. ? exp(-pow(rd / .74, 2.6)) * (1. + .16 * smoothstep(.42, .62, rd)) + .085 * exp(-rd * rd / 2.6) : 0.;
  if (uF.w * beam > .002) {
    float nl = dot(N, L), sh = 1.;
    if (nl > 0.) {
      vec4 q = uCm * vec4(vW + Ng * .010 + L * .006, 1.); vec3 s = q.xyz / q.w * .5 + .5;
      if (all(greaterThan(s.xy, vec2(.004))) && all(lessThan(s.xy, vec2(.996)))) { sh = uSelf < 1. ? fall(uCa, s) : 0.; if (uSelf > 0.) sh = mix(sh, fall(uCb, s), uSelf); }
      vec3 h = normalize(L + V); float nh = max(dot(N, h), 0.), a = max(rough * rough, .05), a2 = a * a, k = nh * nh * (a2 - 1.) + 1., sp = a2 / (k * k) * .25; vec3 F0 = mix(vec3(.04), alb * 1.6 + .02, metal);
      vec3 li = vec3(1., .915, .77) * uF.w * beam * sh * nl * 16. / r2; c += li * (alb * (1. - metal * .7) + F0 * sp) * mix(1., .55 + .45 * min(ao * 2., 1.), .6);
    }
  }
#if KIND == 1
  // ---- the hologram's own light on the back of the leaf and in the reveal: nine patches of the plate, with their colours
  if (uGs > .003) {
    vec3 P = vec3(vA.x, vA.y, vQ.z), E = vec3(0.);
    for (int j = 0; j < 9; j++) { vec2 q = vec2(float(j % 3) - 1., float(j / 3) - 1.) * .32; vec3 e = vec3(q.x, .02, q.y) - P; float d2 = dot(e, e) + .015; e *= inversesqrt(d2);
      vec3 t = textureLod(uPl, vec2(q.x, q.y) / ${TILE.toFixed(2)} + .5, 5.).rgb; t = mix(uGl.rgb * (dot(t, vec3(.25, .6, .15)) + .02), t, uGl.w); E += t * max(dot(N, e) * .85 + .15 * step(0., dot(Ng, e)), 0.) * max(e.y, 0.) / d2; }
    c += E * (.111 / 3.14159) * uGs * (alb + .015);
  }
#endif
  #if KIND == 0
  c *= ed;
#endif
  c *= uDim * smoothstep(0., uRim.y, min(gl_FragCoord.y, uRim.x - gl_FragCoord.y)); float mx = max(c.r, max(c.g, c.b)); c /= 1. + max(mx - .6, 0.) * .9;
  o = vec4(enc(c) + (h21(gl_FragCoord.xy) - .5) / 255., 1.);
}`.replace(/TAPS/g, coarse ? "6" : "14");
// ---- the plate: glass, emulsion, viewing zone
const VS_PLATE = HEAD + `uniform vec4 uRect; uniform float uZ; out vec2 p; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5; p = q; gl_Position = vec4(uRect.xy + q * uRect.zw, uZ, 1.); }`;
const SPECTRUM = `
float g_(float x, float mu, float a, float b){ float t = (x - mu) / (x < mu ? a : b); return exp(-.5 * t * t); }      // wavelength in nm -> linear sRGB (CIE 1931 fit, Wyman, Sloan, Shirley 2013)
vec3 spectral(float l){
  float X = 1.056 * g_(l, 599.8, 37.9, 31.) + .362 * g_(l, 442., 16., 26.7) - .065 * g_(l, 501.1, 20.4, 26.2), Y = .821 * g_(l, 568.8, 46.9, 40.5) + .286 * g_(l, 530.9, 16.3, 31.1), Z = 1.217 * g_(l, 437., 11.8, 36.) + .681 * g_(l, 459., 26., 13.8);
  vec3 c = max(vec3(3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .2040 * Y + 1.0570 * Z), 0.); return c / max(max(c.r, c.g), max(c.b, 1e-4));
}`;
const FS_PLATE = HEAD + LIB + SPECTRUM + `
uniform sampler2D uImg; uniform float uM, uPx, uLit, uRec, uDim, uSeed, uDpr, uAng; uniform vec3 uE; uniform vec3 uL; uniform vec2 uG; uniform vec4 uOwn;   // uPx: plate width in device px; uL: aim on the plate, strength; uG: where the lamp mirrors
in vec2 p; out vec4 o;
void main(){
  vec2 q = p * uM; float aa = 1. / uPx; vec2 qd = abs(q) - .5; float sd = max(qd.x, qd.y), ins = clamp(.5 - sd / aa, 0., 1.);
  vec4 t = textureLod(uImg, p + .5, 0.); float front = clamp(t.a * 2. - 1., 0., 1.), dep = t.a > .5 ? 0. : t.a / .45;
  // ---- where the eye stands before the plate
  float av = atan(uE.z - .55 - q.y * .30, uE.y) * 57.3, ah = atan(uE.x - q.x * .30, uE.y) * 57.3, off = length(vec2(ah / 33., av / 20.)), zone = 1. - .74 * smoothstep(.42, 1.12, off);
  float full = smoothstep(.50, 1., uRec) * uLit * (1. - .55 * smoothstep(.45, 1.1, off)), born = smoothstep(0., .30, uRec);
  // ---- only what lies at the plate is sharp in white light; the further behind it, the more its wavelengths part, up and down
  float sp = dep * (.0026 + .00042 * abs(av)) * mix(1.6, 1., full); vec2 dv = vec2(0., sp / uM); vec3 a = textureLod(uImg, p + .5 + dv, 0.).rgb, b = textureLod(uImg, p + .5 - dv, 0.).rgb;
  vec3 c = vec3(mix(t.r, a.r, .85), t.g, mix(t.b, b.b, .85)); const vec3 LU = vec3(.2126, .7152, .0722); float Y = dot(c, LU), Yg = dot(a * .3 + t.rgb * .4 + b * .3, LU);
  // ---- one wavelength, drifting with the vertical angle; three of them together in the sweet spot
  float lam = 506. + 30. * tanh((1.7 * av - 22. * q.y + .5 * ah) / 30.); vec3 mono = mix(spectral(lam), vec3(.45, .80, .85), .24);
  float mm = pow(Yg, 1.30) * (1. - .42 * smoothstep(.22, .72, length(q))); mm = mm * 1.25 / (1. + mm * .95); vec3 ghost = (mix(mix(vec3(.08, .36, 1.), mono, smoothstep(.0, .13, Yg)), vec3(.58, .94, .84), smoothstep(.12, .75, mm) * .62) * mm * 1.05 + t.rgb * .11) * (.30 + .26 * zone + .60 * (1. - uRec));
  float dr = clamp(av * .040 - q.y * .55 + abs(ah) * .010, -.8, .8); vec3 tint = vec3(1. + .24 * dr, 1. - .02 * abs(dr), 1. - .32 * dr); tint /= dot(tint, LU);
  vec3 f3 = mix(vec3(Y), c, 1.10) * tint * (.35 + .65 * zone) * 1.10 * (1. - .40 * smoothstep(.26, .78, length(q - clamp(uL.xy, -.3, .3) * .5))); f3 = mix(mix(vec3(.10, .55, 1.), mono, .6) * Y * 1.25, f3, .45 + .55 * smoothstep(.0, .16, Y)); /* the shadows stay with the glass */ vec3 img = mix(ghost, max(f3, 0.), full) * (Y / (Y + .004));
  // ---- coherent light has a grain, and it changes with the place of the eye, not with time
  vec2 fc = gl_FragCoord.xy; float kk = ah * .9 + av * 1.3 + uSeed * 3., kf = smoothstep(0., 1., fract(kk)), k0 = floor(kk); vec2 sc = floor((q + 2.) * uPx / max(1.15 * uDpr, 1.)) + 0.;
  float s = mix(-log(max(h21(sc + k0 * 17.), 1e-3)), -log(max(h21(sc + (k0 + 1.) * 17.), 1e-3)), kf); img *= mix(1., s, mix(.22, .07, full));
  float hp = uPx / 104.; vec2 hf = fract((q + .5) * 104.) - .5, hc = floor((q + .5) * 104.); float cell = smoothstep(2.2, 4.5, hp), gap = smoothstep(.5, .5 - 1.2 / hp, max(abs(hf.x), abs(hf.y))), hr = h21(hc + uSeed * 31.);
  img *= mix(1., (.95 + .05 * gap) * (.970 + .06 * hr) * 1.03, cell * (.5 + .5 * step(.5, 1. - front)));
  // ---- the glass: blue-black and deep, bevelled, a breath of the hall on it
  vec2 e = .5 - abs(q); float m = min(e.x, e.y), bev = smoothstep(0., .013, m); vec2 td = uL.xy - q; float d2 = dot(td, td), near = exp(-d2 * .9) * uL.z, open = smoothstep(.15, .8, uAng); vec2 n = qd.x > qd.y ? vec2(sign(q.x), 0.) : vec2(0., sign(q.y));
  vec3 glass = vec3(.0010, .0022, .0068) * (1. + .9 * q.y) + vec3(.0008, .0020, .0040) * near; float film = vn(q * 2.1 + uSeed * 5.) * 2.6 + vn(q * 5.3 + 9.) * .6 + ah * .035 + av * .06;
  vec3 sheen = spectral(430. + 230. * fract(film)) * (.0004 + .0028 * pow(1. - abs(fract(film) - .5) * 2., 3.)) * (.25 + 1.2 * near) * (1. - .8 * full);
  // dust and hairlines, only there while the lamp stands on them
  vec2 dc = (q + .5) * 34., di = floor(dc); float h = h21(di + uSeed * 57.), tw = .5 + .5 * sin(h * 700. + ah * .55 + av * .8); vec2 dp_ = dc - di - .2 - .6 * vec2(h21(di + 3.7 + uSeed), h21(di + 91.3 + uSeed)); float ds = length(dp_) / 34. * uPx, dust = step(.955, h) * smoothstep(.95 * uDpr, .15, ds) * tw * (h > .985 ? 1.3 : .5), hair = 0.;
  for (int i = 0; i < 4; i++) { float r1 = h21(vec2(i, uSeed) + 11.), r2 = h21(vec2(i, uSeed) + 23.), r3 = h21(vec2(i, uSeed) + 37.), an = -.5 + r3 * 1.0; vec2 o_ = q - (vec2(r1, r2) - .5) * .8, u = vec2(cos(an), sin(an)); float al = dot(o_, u), ac = dot(o_, vec2(-u.y, u.x)) + al * al * (r1 - .5); hair += smoothstep(.8 * uDpr, 0., abs(ac) * uPx) * smoothstep(.05 + .10 * r2, .0, abs(al)); }
  vec3 marks = vec3(.72, .95, 1.) * (dust * .13 + hair * .014) * near * open;
  // the lamp in the glass, and what the grating makes of it
  vec2 gp = uG - q; float g2 = dot(gp, gp), core = exp(-g2 * 6200.) * 1.5 + exp(-g2 * 520.) * .07 + exp(-g2 * 40.) * .006, sy = exp(-gp.x * gp.x * 3400.) * exp(-abs(gp.y) * 8.), sx = exp(-gp.y * gp.y * 6200.) * exp(-abs(gp.x) * 10.);
  vec3 streak = (spectral(clamp(560. + gp.y * 330., 415., 665.)) * sy * .055 + spectral(clamp(560. + abs(gp.x) * 420., 415., 665.)) * sx * .018) * (.7 + .6 * hr), glint = (core * vec3(1., .95, .86) + streak) * uL.z * open;
  // the cut edge takes the lamp from its side, green within the thickness
  float rim = clamp(1. - abs(sd + aa) / (aa * 1.1), 0., 1.), face = .5 + .5 * dot(n, normalize(td + 1e-4)), thick = (1. - smoothstep(.0, .015, m)) * ins;
  vec3 edge = mix(vec3(.45, .82, .76), vec3(1., .94, .84), near) * rim * (.020 + .62 * near * face * face) + thick * mix(vec3(.30, .85, .70), mono, .5) * (.004 + .06 * near * (1. - face) + .035 * mm * born);
  vec3 img_ = img * born * mix(.45, 1., bev), inside = mix(img_ + glass + sheen + marks + edge * open + glint, img_, front);
  // shut: no picture yet, only light standing behind the boards
  float shut = 1. - smoothstep(.03, .34, uAng); inside += uOwn.rgb * uOwn.w * shut * (2.2 + 3.6 * exp(-dot(q, q) * 5.));
  vec3 col = mix(t.rgb * born * mix(.34, 1., full), inside, ins) * uDim; float al = mix(front * born, 1., ins); if (al < .003) discard;
  float mx = max(col.r, max(col.g, col.b)); col /= 1. + max(mx - .82, 0.); o = vec4(enc(col / (ins > 0. ? 1. : max(al, .003))) + (h21(fc) - .5) / 255., al);
}`;
const FS_HALO = HEAD + LIB + `
uniform float uM, uSeed; uniform vec4 uOwn; in vec2 p; out vec4 o;      // light in the air before the cracks
void main(){ vec2 q = p * uM, d = abs(q) - .510; float sd = abs(length(max(d, 0.)) + min(max(d.x, d.y), 0.)), v = .45 + 1.1 * vn(q * 3.1 + uSeed * 7.); vec3 c = uOwn.rgb * uOwn.w * v * (exp(-sd / .014) * .055 + exp(-sd / .11) * .040) * smoothstep(.5, .3, max(abs(p.x), abs(p.y))); o = vec4(c + (h21(gl_FragCoord.xy) - .5) / 255., 1.); }`;

let P = {}, built = null, vaoNone = null, ms = null, msC = null, msD = null, msN = 0, shT = null, shF = null, aniso = null, most = 1, samples = 4, RICH = !coarse;
const SHN = 768, ONE = [1, 1, 1, 1];
function program(vs, fs){
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  return { p, a, b, u: null };
}
function finish(q){                               // linked together, checked later: lets the driver compile in parallel
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q.a) || gl.getShaderInfoLog(q.b) || gl.getProgramInfoLog(q.p));
  q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++){ const a = gl.getActiveUniform(q.p, i).name.replace("[0]", ""); q.u[a] = gl.getUniformLocation(q.p, a); }
  gl.useProgram(q.p); const S1 = { uA: 0, uL: 1, uNr: 2, uSh: 3, uImg: 0, uPl: 1, uCa: 4, uCb: 5 };
  for (const k in S1) if (q.u[k] && !(k === "uL" && q.plate)) gl.uniform1i(q.u[k], S1[k]);
}
function setup(){
  P = { solid: program(VS_ROOM, FS_ROOM(false, RICH, false)), front: program(VS_ROOM, FS_ROOM(true, RICH, false)), glass: program(VS_ROOM, FS_ROOM(true, false, true)), plate: program(VS_PLATE, FS_PLATE), halo: program(VS_PLATE, FS_HALO), stone: program(VS_HARD, FS_HARD(0)), wood: program(VS_HARD, FS_HARD(1)), cast: program(VS_CAST, FS_DEPTH) };
  if (RICH) P.depth = program(VS_ROOM, FS_DEPTH); P.plate.plate = true;
  vaoNone = gl.createVertexArray(); ms = msC = msD = shT = shF = null; msN = 0;
  aniso = gl.getExtension("EXT_texture_filter_anisotropic"); most = aniso ? Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1; samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));      // asked once, while nothing is waiting: later the answer would hold the page
  if (RICH) {
    shT = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHN, SHN);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  cas = [castMap(), castMap(), castMap()];
  for (const q of win) { q.tile = q.big = null; q.g = null; q.state = 0; }
  // the driver builds the programs beside the page; each one is asked for only when it is done, one at a time
  const todo = Object.values(P), k = gl.getExtension("KHR_parallel_shader_compile");
  return built = new Promise((res, rej) => { const look = () => {
    if (lost) return; if (!todo.length) return res(); if (k && !gl.getProgramParameter(todo[0].p, k.COMPLETION_STATUS_KHR) && !gl.isContextLost()) { setTimeout(look, 25); return; }
    try { finish(todo.shift()); setTimeout(look, 0); } catch (e) { rej(e); } }; setTimeout(look, 25); });
}
const pxOf = q => { const n = Math.round(S * (q.i === focus || q.z.x > .02 ? focusK : 1) * dpr * TILE); return Math.min(n + (n & 1), 1400); };
function targets(){                               // one multisampled buffer for all, one resolved picture per window
  const n = Math.min(Math.ceil(S * focusK * dpr * TILE) + 4, 1404); if (n === msN) return; msN = n;
  if (!ms) { ms = gl.createFramebuffer(); }
  if (msC) { gl.deleteRenderbuffer(msC); gl.deleteRenderbuffer(msD); }
  const s = samples; gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.SRGB8_ALPHA8, n, n); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msC);
  msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, n, n); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function tile(q, n){
  if (q.tile && q.tile.n === n) return q.tile;
  if (q.tile) { gl.deleteTexture(q.tile.t); gl.deleteFramebuffer(q.tile.f); }
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(n)) + 1, gl.SRGB8_ALPHA8, n, n);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  q.dirty = true; q.mip = -1e9; return q.tile = { t, f, n };
}

// ---------------------------------------------------------------- assets
async function bitmap(url){
  const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); const b = await r.blob(), o = { premultiplyAlpha: "none", colorSpaceConversion: "none" };
  try { return await createImageBitmap(b, o); } catch (e) { const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); URL.revokeObjectURL(im.src); return im; }
}
function texture(bm, srgb){
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bm); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (srgb && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, most);
  if (bm.close) bm.close(); return t;
}
async function unpack(u){                          // bytes → mesh, see export.py for the format. Uses nothing from outside: it also runs in the worker
  if (u[0] === 31 && u[1] === 139) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const hl = u[0] | u[1] << 8 | u[2] << 16, h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))), n = h.nv, v = new Uint8Array(n * 16), v16 = new Uint16Array(v.buffer); let o = 4 + hl;
  const w16 = k => { let a = 0; for (let i = 0; i < n; i++) { const z = u[o + i] | u[o + n + i] << 8; a = (a + ((z >> 1) ^ -(z & 1))) & 65535; v16[i * 8 + k] = a; } o += 2 * n; };
  const w8 = k => { let a = 0; for (let i = 0; i < n; i++) { a = (a + u[o + i]) & 255; v[i * 16 + k] = a; } o += n; };
  w16(0); w16(1); w16(2); for (let k = 6; k < 12; k++) w8(k); w16(6); w16(7);
  const m = h.r.reduce((a, b) => a + b, 0), I = n < 65536 ? new Uint16Array(m) : new Uint32Array(m); let hw = 0;
  for (let i = 0; i < m; i++) { const c = u[o + i] | u[o + m + i] << 8 | u[o + 2 * m + i] << 16; I[i] = hw - c; if (c === 0) hw++; }
  return { h, v, I };
}
let hand = null; const jobs = new Map();          // a worker does the unpacking beside the page; where there is none, the page does it itself
function aside(u){
  if (hand === null) try {
    hand = new Worker(URL.createObjectURL(new Blob(["const f=" + unpack + ";onmessage=async e=>{let d=null;try{d=await f(e.data[1])}catch(x){}postMessage([e.data[0],d],d?[d.v.buffer,d.I.buffer]:[])}"], { type: "text/javascript" })));
    hand.onmessage = e => { const j = jobs.get(e.data[0]); jobs.delete(e.data[0]); if (j) e.data[1] ? j.res(e.data[1]) : unpack(j.u).then(j.res, j.rej); };
    hand.onerror = () => { hand = false; for (const j of jobs.values()) unpack(j.u).then(j.res, j.rej); jobs.clear(); };
  } catch (e) { hand = false; }
  return hand ? new Promise((res, rej) => { const n = aside.n = (aside.n || 0) + 1; jobs.set(n, { u, res, rej }); hand.postMessage([n, u]); }) : unpack(u);
}
async function geometry(url){ const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); return aside(new Uint8Array(await r.arrayBuffer())); }
function mesh(d){
  const a = gl.createVertexArray(); gl.bindVertexArray(a); const b = gl.createBuffer(), e = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.v, gl.STATIC_DRAW);
  [[3, gl.UNSIGNED_SHORT, false, 0], [2, gl.UNSIGNED_BYTE, true, 6], [2, gl.BYTE, true, 8], [2, gl.UNSIGNED_BYTE, true, 10], [2, gl.UNSIGNED_SHORT, true, 12]].forEach((q, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, q[0], q[1], q[2], 16, q[3]); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.I, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const r = d.h.r, at = r.map((_, i) => r.slice(0, i).reduce((x, y) => x + y, 0));
  // the room's lamps: how much of the light each one gives, seen from the middle of the room
  const L = (d.h.lamps || []).slice(0, 3).map(l => { const q = [l.p[0], l.p[1] - .5, l.p[2] - .4], d2 = l.s ? 1 : q[0] * q[0] + q[1] * q[1] + q[2] * q[2], m = Math.max(...l.c, 1e-6); return { p: l.p, c: l.c.map(x => x / m), e: m / d2 }; }), sum = L.reduce((x, l) => x + l.e, 1e-6);
  const kp = new Float32Array(12), kc = new Float32Array(9); L.forEach((l, i) => { kp.set([...l.p, l.e / sum], i * 4); kc.set(l.c, i * 3); });
  return { a, h: d.h, type: d.I.BYTES_PER_ELEMENT === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, bpe: d.I.BYTES_PER_ELEMENT, r, at, kp, kc };
}
async function gate(){                            // the wall, the frame, twelve doors: one mesh, two pairs of pictures
  const f = x => GATE + x + "?v=a1dfd322", A = coarse ? "-ap.webp" : "-a.webp", B = coarse ? "-np.jpg" : "-n.webp";       // a phone has its own, half as large
  const [d, a, n, b, c] = await Promise.all([geometry(f("doors.bin")), bitmap(f("wall" + A)), bitmap(f("wall" + B)), bitmap(f("doors" + A)), bitmap(f("doors" + B))]);
  if (dead || lost) return; const T = [texture(a, true), null, null, null]; await idle1(); T[1] = texture(n, false); await idle1(); T[2] = texture(b, true); await idle1(); T[3] = texture(c, false); await idle1();
  if (dead || lost) return; hard = mesh(d); hard.T = T;
}
const idle1 = () => new Promise(r => (window.requestIdleCallback || (f => setTimeout(f, 16)))(r, { timeout: 200 }));
async function room(q){
  if (q.state) return; q.state = 1;
  try {
    const f = x => BASE + q.id + x + "?v=" + q.v;
    const [d, a, l, n] = await Promise.all([geometry(f(".bin")), bitmap(f(RICH ? "-s.webp" : "-sp.webp")), bitmap(f(RICH ? "-l.webp" : "-lp.webp")), RICH ? bitmap(f("-n.webp")) : null]);
    if (dead || lost) { q.state = 0; return; }
    await idle1(); if (lost) { q.state = 0; return; } const A = texture(a, true); await idle1(); const L = texture(l, false); await idle1(); const N = n ? texture(n, false) : null; await idle1(); if (lost) { q.state = 0; return; }
    q.g = mesh(d); q.A = A; q.L = L; q.N = N; q.dirty = true; q.state = 2; q.warm = true; if (!running) paint(now_());
  } catch (e) {                                   // a room that cannot come: its door stays shut
    q.state = 3; console.error("[fx] sherlock holo:", e); if (win.every(w => w.state === 3)) return fallback();
  }
}
function sharp(q){                                // full-size colours for the window one looks into; the last three stay
  if (!q || !RICH || q.big || q.bigReq || q.state !== 2) { if (q) q.used = now_(); return; } q.bigReq = true; q.used = now_();
  bitmap(BASE + q.id + "-a.webp?v=" + q.v).then(async b => { await idle1(); if (dead || lost) return; q.big = texture(b, true); q.dirty = true; q.bigReq = false;
    for (const w of win.filter(w => w.big).sort((x, y) => y.used - x.used).slice(3)) { gl.deleteTexture(w.big); w.big = null; w.dirty = true; } if (!running) paint(now_()); }).catch(() => { q.bigReq = false; });
}
async function loadAll(){
  const g = gate(), r = await fetch(BASE + "index.json", { cache: "no-cache" }); if (!r.ok) throw new Error("index.json " + r.status);
  const list = (await r.json()).rooms; if (!list.length) throw new Error("no rooms");
  win = ORDER.map((n, k) => makeWin(n, k, list.find(e => +e.id === n))); size(true); if (coarse) await g; nextRooms(); await g; await built; if (dead || lost) return;       // a phone gets the wall first, then the rooms
  ready = true; size(true); start();
}
let nearly = false;                               // the wall is half a screen away or nearer
function nextRooms(){ if (lost || dead || (!nearly && win.filter(q => q.state).length > 2)) return;    // three at a time: windows in view first, then the nearest to the view. With the wall come only the three doors the lamp goes to first, the others when somebody comes near: until then the line belongs to the pictures above
  const b = canvas.getBoundingClientRect(), lo = -b.top, hi = innerHeight - b.top, far = q => !nearly ? TOUR.indexOf(q.n) : Math.max(0, lo - q.y, q.y - hi) * 4 + Math.hypot(q.x - cw / 2, q.y - clamp((lo + hi) / 2, 0, ch)), todo = win.filter(q => !q.state).sort((a, b) => far(a) - far(b));
  const free = 3 - win.filter(q => q.state === 1).length; for (const q of todo.slice(0, Math.max(0, free))) room(q).then(nextRooms);
}

// ---------------------------------------------------------------- drawing
const eyeW = () => [clamp((Ex.x - cw / 2) / S + Tx.x / KE, -2.7, 2.7), DW * Ez.x, clamp((midY - Ey.x) / S * .8 + Ty.x / KE, -2.4, 2.4)];
function view(q){                                 // eye and flashlight of one window, window units, z from the lower edge
  const w = eyeW(), D = D0 * Ez.x; let ex = soft((w[0] - q.cx) * KE, 1.08), ez = EZ + soft((w[2] - q.cz) * KE * .8, .6);
  let px = (Lx.x - q.x) / S, pz = (q.y - Ly.x) / S; const f = clamp(q.z.x, 0, 1); q.eg = [w[0] - q.cx, w[1], w[2] - q.cz];
  if (f > 0) { const [lx, ly] = look(); ex = mix(ex, soft(lx, 1.08), f); ez = mix(ez, EZ + soft(ly, .6), f); const s = S * mix(1, focusK, f); px = (Lx.x - q.px) / s; pz = (q.py - Ly.x) / s; q.eg[0] = mix(q.eg[0], soft(lx, 1.08) / KE, f); q.eg[2] = mix(q.eg[2], soft(ly, .6) / KE, f); }
  return { e: [ex, D, ez], px, pz };
}
function stage(q, here){                          // a window in front keeps its place and grows; it moves in only as far as it takes to be seen whole: below the header, its open leaf within the screen (here: opened by hand, so what the screen shows now counts)
  const r = section.getBoundingClientRect(), bar = document.querySelector(".bar"), s = S * focusK, wide = !section.style.height, g = wide ? 10 : cw * .055, fit = (x, a, b) => a > b ? (a + b) / 2 : clamp(x, a, b);
  q.fx = fit(q.x, g + s * (q.side < 0 ? 1.05 : .53), cw - g - s * (q.side > 0 ? 1.05 : .53));
  q.fy = fit(q.y, Math.max(20, here ? (bar ? bar.getBoundingClientRect().bottom : 0) - r.top + 14 : 0) + s * .53, Math.min(ch - 34, here ? innerHeight - r.top - 14 : 1e5) - s * .53);
}
const over = (a, b, f) => { const s = S * mix(1, focusK, f) * 1.15; return Math.abs(mix(a.x, a.fx, f) - mix(b.x, b.fx, f)) < s && Math.abs(mix(a.y, a.fy, f) - mix(b.y, b.fy, f)) < s; };      // would the two lie over each other, both that far in front?
function place(q){ const f = clamp(q.z.x, 0, 1); q.s = S * mix(1, focusK, f); q.px = mix(q.x, q.fx, f); q.py = mix(q.y, q.fy, f);
  q.hx = (Lx.x - cw / 2) / S - (Lx.x - q.px) / q.s; q.hz = (midY - Ly.x) / S - (q.py - Ly.x) / q.s; }      // where it hangs for the lamp: in the wall its own place, in front the place where the screen shows it
let lampOn = 0, drawnTris = 0;
function render(q, v, beam){
  const n = pxOf(q), T = tile(q, n), g = q.g, h = g.h, E = v.e, M = TILE;
  const F = [E[0] * .92 + .34, -E[1] * .94, E[2] - .30], aim = [v.px - F[0], -F[1] + .25, v.pz + .5 - F[2]], al = Math.hypot(...aim);
  gl.bindVertexArray(g.a); gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
  const draw = (i, k) => { const c = g.r.slice(i, k).reduce((a, b) => a + b, 0); if (c) { gl.drawElements(gl.TRIANGLES, c, g.type, g.at[i] * g.bpe); drawnTris += c / 3; } };
  const shade = RICH && beam > .02;
  if (shade) {                                    // what the flashlight sees
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SHN, SHN); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    const u = P.depth.u; gl.useProgram(P.depth.p); gl.uniform3fv(u.uO, h.o); gl.uniform1f(u.uK, h.k); gl.uniform3f(u.uE, F[0], -F[1], F[2]); gl.uniform1f(u.uM, M); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); draw(0, 2); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.viewport(0, 0, n, n); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const tx = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }; tx(0, q.big && n > 560 ? q.big : q.A); tx(1, q.L); if (RICH) { tx(2, q.N); tx(3, shT); }
  const use = p => {
    const u = p.u; gl.useProgram(p.p); gl.uniform3fv(u.uO, h.o); gl.uniform1f(u.uK, h.k); gl.uniform3fv(u.uE, E); gl.uniform1f(u.uM, M); gl.uniform1f(u.uLm, h.lm); gl.uniform1f(u.uRec, q.rec); gl.uniform4fv(u.uGr, h.g || ONE);
    gl.uniform3fv(u.uF, F); gl.uniform3f(u.uAim, aim[0] / al, aim[1] / al, aim[2] / al); gl.uniform4f(u.uFl, beam * .22, .9975, .966, shade ? 1 : 0); gl.uniform4fv(u.uKp, g.kp); gl.uniform3fv(u.uKc, g.kc);
  };
  const m0 = Math.floor(n * (.5 - .5 / M)), m1 = Math.ceil(n * (.5 + .5 / M));
  gl.scissor(m0, m0, m1 - m0, m1 - m0); use(P.solid); draw(0, 4);
  if (g.r[1] + g.r[3]) { gl.scissor(0, 0, n, n); use(P.front); draw(1, 2); draw(3, 4); }
  if (g.r[4] + g.r[5]) { gl.scissor(0, 0, n, n); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); use(P.glass); draw(4, 6); gl.depthMask(true); gl.disable(gl.BLEND); }
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.f); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.bindVertexArray(null);
}
let turn = 0, cas = []; const CAS = coarse ? 768 : 1536;
function castMap(){                               // what the flashlight sees of the wall and the doors; the other two each see one window in front: the doors behind it throw no shadow on it
  const casT = gl.createTexture(), casF = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, casT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, CAS, CAS);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, casF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, casT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { t: casT, f: casF };
}
function fresh(q, v, beam){
  render(q, v, beam); q.drawn = { e: v.e.slice(), px: v.px, pz: v.pz, beam, n: pxOf(q), rec: q.rec }; q.dirty = false; q.warm = false;
  if (clock - q.mip > (q.rec < 1 ? .05 : .4)) { q.mip = clock; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tile.t); gl.generateMipmap(gl.TEXTURE_2D); }       // small copies of the picture: the light it throws on the leaf
}
const norm3 = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cam = new Float32Array(16), leaks = new Float32Array(48), opens = new Float32Array(12); let lampP = [0, -4, 0], lampA = [0, 1, 0];
function lampSet(){
  const w = eyeW(), x = (Lx.x - cw / 2) / S, z = (midY - Ly.x) / S; lampP = [x * .62 + w[0] * .30 + .62, -4, z * .62 + w[2] * .30 + .86]; const A = [x, FACE, z], f = norm3(A.map((v, i) => v - lampP[i])), r = norm3(cross3(f, [0, 0, 1])), u = cross3(r, f), d = Math.hypot(...A.map((v, i) => v - lampP[i])), t = 1.75 / 4, n = d - 1.9, m = d + 1.5; lampA = f;
  const P = lampP, row = [r.map(v => v / t).concat(-dot3(r, P) / t), u.map(v => v / t).concat(-dot3(u, P) / t), f.map(v => v * (m + n) / (m - n)).concat(-dot3(f, P) * (m + n) / (m - n) - 2 * m * n / (m - n)), f.concat(-dot3(f, P))];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) cam[j * 4 + i] = row[i][j];
}
const FACE = -.17, STILL = [1, 0, 0, 0];
const rotOf = q => { const a = q.a * q.side; return [Math.cos(a), Math.sin(a), q.side * hard.h.piv[0], hard.h.piv[1]]; };
const leakOf = q => { const al = q.g && q.g.h.al || [.6, .6, .5], m = Math.max(...al, .01), l = q.lk.x; return [mix(.16, al[0] / m, .55) * 1.0, mix(1., al[1] / m, .55) * .92, mix(.62, al[2] / m, .55) * .72, l * l]; };
function part(i){ gl.drawElements(gl.TRIANGLES, hard.r[i], hard.type, hard.at[i] * hard.bpe); drawnTris += hard.r[i] / 3; }
function front(beamAll, top){                     // wall, frames, doors
  const h = hard.h, z = q => clamp(q.z.x, 0, 1); lampSet(); gl.bindVertexArray(hard.a); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE4);
  for (const q of win) if (z(q) <= .001) q.slot = 0; else if (!q.slot) q.slot = win.some(o => o.slot === 1) ? 2 : 1;
  if (beamAll > .01) for (let k = 0; k < cas.length; k++) {
    const c = cas[k]; if (k && !win.some(q => q.slot === k)) continue; gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, CAS, CAS); gl.clear(gl.DEPTH_BUFFER_BIT); const u = P.cast.u; gl.useProgram(P.cast.p); gl.uniform3fv(u.uO, h.o); gl.uniform1f(u.uK, h.k); gl.uniformMatrix4fv(u.uCm, false, cam); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    if (!k) { gl.uniform4f(u.uRot, 1, 0, 0, 0); gl.uniform3f(u.uC, 0, 0, 0); part(0); }
    for (const q of win) { if (Math.hypot(Lx.x - q.px, Ly.x - q.py) > S * 3.4 || (k && q.slot !== k)) continue; gl.uniform3f(u.uC, q.hx, -.5 * z(q), q.hz); gl.uniform4f(u.uRot, 1, 0, 0, 0); part(1); gl.uniform4fv(u.uRot, rotOf(q)); part(1 + q.n); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const w = eyeW(), tx = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, use = p => {
    const u = p.u; gl.useProgram(p.p); gl.uniform3fv(u.uO, h.o); gl.uniform1f(u.uK, h.k); gl.uniformMatrix4fv(u.uCm, false, cam); gl.uniform4f(u.uF, lampP[0], lampP[1], lampP[2], 2.5 * lampOn); gl.uniform3fv(u.uAim, lampA); gl.uniform1f(u.uAm, .34 * lampOn); gl.uniform1f(u.uSoft, .0042); gl.uniform2f(u.uRim, H, 30 * dpr); return u; };
  win.forEach((q, i) => { q.own = leakOf(q); leaks.set(q.own, i * 4); leaks[i * 4 + 3] *= 1 - ss(.10, .9, q.a); opens[i] = q.side * Math.sin(Math.min(q.a, 1.57)); });
  let u = use(P.stone); tx(0, hard.T[0]); tx(2, hard.T[1]); tx(4, cas[0].t); gl.uniform3fv(u.uE, w); gl.uniform4f(u.uScr, 0, 1 - midY / ch * 2, S / cw * 2, S / ch * 2); gl.uniform4f(u.uRot, 1, 0, 0, 0); gl.uniform3f(u.uC, 0, 0, 0); gl.uniform1f(u.uLift, 0); gl.uniform1f(u.uDim, 1 - .5 * top); gl.uniform4fv(u.uLk, leaks); gl.uniform1fv(u.uOp, opens); part(0);
  u = use(P.wood); tx(0, hard.T[2]); tx(2, hard.T[3]); tx(5, cas[1].t); gl.uniform1f(u.uSelf, 0);
  const glow = (q, k) => {                         // the light of its hologram on frame and leaf
    const lam = 506 + 26 * Math.tanh((q.vw.e[2] - EZ) * 2), full = ss(.5, 1, q.rec) * q.lit.x, born = ss(0, .3, q.rec); tx(1, q.tile ? q.tile.t : null);
    gl.uniform4f(u.uGl, clamp((lam - 505) / 70, .16, .5), .9, clamp(.68 - (lam - 505) / 55, .3, 1), full); gl.uniform1f(u.uGs, q.tile && q.a > .02 ? k * born * mix(5., 5.6, full) : 0); };
  for (const q of win) if (z(q) > .001) {          // the place in the wall that a window has left keeps its frame
    gl.uniform3f(u.uE, w[0] - q.cx, w[1], w[2] - q.cz); gl.uniform4f(u.uScr, q.x / cw * 2 - 1, 1 - q.y / ch * 2, S / cw * 2, S / ch * 2); gl.uniform3f(u.uC, q.cx, 0, q.cz); gl.uniform1f(u.uLift, -.07); gl.uniform1f(u.uDim, 1 - .5 * top);      // always behind the window that comes back
    glow(q, 1 - ss(0, .3, z(q))); gl.uniform4f(u.uOwn, 0, 0, 0, 0); gl.uniform4f(u.uRot, 1, 0, 0, 0); gl.uniform1f(u.uPart, 0); part(1);
  }
  for (const q of win) {
    const f = z(q); if (q.slot) tx(5, cas[q.slot].t); gl.uniform1f(u.uSelf, q.slot ? ss(0, .35, f) : 0); gl.uniform3fv(u.uE, q.eg); gl.uniform4f(u.uScr, q.px / cw * 2 - 1, 1 - q.py / ch * 2, q.s / cw * 2, q.s / ch * 2); gl.uniform3f(u.uC, q.hx, -.5 * f, q.hz); gl.uniform1f(u.uLift, f); gl.uniform1f(u.uDim, 1 - .5 * clamp(top - f, 0, 1));
    glow(q, 1); gl.uniform4f(u.uOwn, q.own[0], q.own[1], q.own[2], leaks[q.i * 4 + 3]);
    gl.uniform4f(u.uRot, 1, 0, 0, 0); gl.uniform1f(u.uPart, 0); part(1); gl.uniform4fv(u.uRot, rotOf(q)); gl.uniform1f(u.uPart, 1); part(1 + q.n);
  }
}
function paint(now){
  if (!ready || lost || dead || !hard) return;
  drawnTris = 0; turn++; const live = win.filter(q => q.state === 2);
  for (const q of win) { place(q); q.vw = view(q); }
  const rest = []; let warmed = 0;                // the dim ones take turns, the one furthest behind first: at most half of them in one frame
  for (const q of live) {
    const v = q.vw; if (q.a <= 0 && !q.open) { if (q.warm && !warmed) { warmed = 1; const k = q.rec; q.rec = 1; fresh(q, v, 1); q.rec = k; q.dirty = true; } continue; }      // drawn once behind the shut door, so that nothing has to be prepared when it opens
    const beam = lampOn * (1 - ss(.6, 1.22, Math.hypot(v.px, v.pz))) * (focus >= 0 && q.i !== focus ? 1 - .85 * clamp(win[focus].z.x, 0, 1) : 1);
    const d = q.drawn, px = q.s * dpr * .34; let ch_ = q.dirty || !d || d.n !== pxOf(q) || d.rec !== q.rec;
    if (!ch_ && beam <= .02 && d.beam <= .02 && q.z.x <= .01) { const mv = Math.max(Math.abs(v.e[0] - d.e[0]), Math.abs(v.e[2] - d.e[2]), Math.abs(v.e[1] - d.e[1]) * .5) * px; if (mv > (coarse ? .3 : .14)) rest.push([mv, q, v, beam]); }
    else if (!ch_) { const mv = Math.max(Math.abs(v.e[0] - d.e[0]), Math.abs(v.e[2] - d.e[2]), Math.abs(v.e[1] - d.e[1]) * .5) * px; const lm = Math.max(beam, d.beam) * Math.max(Math.abs(v.px - d.px), Math.abs(v.pz - d.pz)) * q.s * dpr;
      ch_ = mv > .06 || lm > .3 || Math.abs(beam - d.beam) > .004; }
    if (ch_) fresh(q, v, beam);
  }
  rest.sort((a, b) => b[0] - a[0]).slice(0, live.length > 4 ? Math.ceil(live.length / 2.4) : 4).forEach(r => fresh(r[1], r[2], r[3]));
  let top = 0; for (const q of win) top = Math.max(top, clamp(q.z.x, 0, 1));
  front(lampOn, top);
  // ---- the plates, behind their frames and before their rooms
  gl.bindVertexArray(vaoNone); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); let u = P.plate.u; gl.useProgram(P.plate.p); gl.activeTexture(gl.TEXTURE0);
  const nn = 2.6, ff = 10.4, w = eyeW();
  for (const q of win.slice().sort((a, b) => a.z.x - b.z.x)) {
    const f = clamp(q.z.x, 0, 1), s = q.s, ts = s * TILE, d = q.eg[1] - .125; gl.bindTexture(gl.TEXTURE_2D, q.tile ? q.tile.t : null);
    gl.uniform4f(u.uRect, q.px / cw * 2 - 1, 1 - q.py / ch * 2, ts / cw * 2, ts / ch * 2); gl.uniform1f(u.uZ, (ff + nn) / (ff - nn) - 2 * ff * nn / (ff - nn) / d - f * .30);
    gl.uniform1f(u.uM, TILE); gl.uniform1f(u.uPx, s * dpr); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uLit, clamp(q.lit.x, 0, 1)); gl.uniform1f(u.uRec, q.tile ? q.rec : 0); gl.uniform1f(u.uAng, q.a); gl.uniform1f(u.uDim, (1 - .5 * clamp(top - f, 0, 1)) * Math.min(1, lampOn * 1.2)); gl.uniform1f(u.uSeed, q.n);
    const lx = lampP[0] - q.hx, lz = lampP[2] - q.hz, k = 4 / (4 + q.eg[1]), sw = clamp(1.5 - Math.hypot(q.vw.px, q.vw.pz) * .8, 0, 1);          // the lamp mirrored in the glass
    gl.uniform2f(u.uG, mix(lx, q.eg[0], k) - (f > 0 ? f * lx * .4 : 0), mix(lz, q.eg[2], k) - (f > 0 ? f * lz * .4 : 0)); gl.uniform4f(u.uOwn, q.own[0], q.own[1], q.own[2], q.own[3]);
    gl.uniform3fv(u.uE, q.vw.e); gl.uniform3f(u.uL, q.vw.px, q.vw.pz, lampOn * sw); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // ---- light in the air before the cracks
  gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); u = P.halo.u; gl.useProgram(P.halo.p); gl.uniform1f(u.uZ, 0); gl.uniform1f(u.uM, 1.7);
  for (const q of win) { const l = leaks[q.i * 4 + 3] * (1 - ss(.0, .5, q.a)); if (l < .004) continue; const s = q.s * 1.7 * 1.045, e = q.eg, m = .2 / (e[1] - .2); gl.uniform4f(u.uRect, (q.px - e[0] * m * q.s) / cw * 2 - 1, 1 - (q.py + e[2] * m * q.s) / ch * 2, s / cw * 2, s / ch * 2); gl.uniform1f(u.uSeed, q.n); gl.uniform4f(u.uOwn, q.own[0], q.own[1], q.own[2], l); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  gl.disable(gl.BLEND); gl.depthMask(true);
}

// ---------------------------------------------------------------- loop
let slow = 0, eased = false;                     // fewer pixels when frames come late; if that does not help, the browser holds them back and the picture stays sharp
function rounds(dt){                              // nobody here: the lamp goes from door to door and rests before each one
  tourT += dt; const free = q => q.state === 2 && !q.open;
  if (!tourQ || tourT > (tourN < 5 ? 5.0 : 6.6)) {
    let q = null; for (let k = 0; k < 12 && !q; k++) { const c = win.find(w => w.n === TOUR[(tourAt + k) % 12]); if (c && free(c)) { q = c; tourAt = (tourAt + k + 1) % 12; } }
    if (q || !tourQ) { tourQ = q || win[4]; const up = win.filter(w => w.open && w !== tourQ).sort((a, b) => a.last - b.last); if (up.length >= AT_ONCE) swing(up[0], false); }
    else tourQ = win[(tourQ.i + 5) % 12]; tourT = 0; tourN++;
  }
  const q = tourQ; return [q.x + S * (.10 * Math.sin(clock * .47) + .05), q.y + S * (.07 * Math.sin(clock * .36 + 1) - .04)];
}
function advance(dt, now){
  clock += dt; const E = window.Eye, head = !!(E && E.live), k = KE, cX = cw / 2, cY = midY;
  const held = !!(down && down.touch), active = hover || held || now - lastMove < (coarse ? 5200 : 2600); let lx = cx, ly = cy, ex, ey, ez = 1; if (active && !wasActive) grip++; wasActive = active;
  const mine = grip + (focus + 1) * 1e5; let sF = 0, sL = active ? mine : head ? -1 : 0;      // who leads the look and the lamp: 0 nobody, -1 the head, otherwise a hand
  if (head) {
    ex = cX + clamp(E.x * D0 * 1.6, -1.1, 1.1) / k * S; ey = cY - clamp(E.y * D0 * 1.6, -.7, .7) / (k * .8) * S; ez = clamp(E.z || 1, .72, 1.3);
    if (!active) { lx = clamp(ex, cX - spanX * S, cX + spanX * S); ly = clamp(ey, cY - spanY * S, cY + spanY * S); }
  } else {
    if (!active) { [lx, ly] = reduce ? [cX, cY] : focus < 0 && seen ? rounds(dt) : [Lx.t, Ly.t]; } else { tourT = Math.max(tourT, 3.2); lx = clamp(cx, cX - (spanX + .5) * S, cX + (spanX + .5) * S); }
    ex = lx; ey = ly;
  }
  if (focus >= 0 && coarse && !head && !held && !reduce && now - lastMove > 26000) close();       // put down and left alone: the window goes back into the wall, the lamp walks on
  if (focus >= 0) {                               // before one window: the pointer looks around in it, the head looks around in it
    const q = win[focus], s = S * focusK, w = Math.max(.5, Math.min(1.5, cw / s / 2));
    let fx, fy; sF = mine;
    if (head) { fx = E.x * D0 * 1.6; fy = E.y * D0 * 1.6; sF = -1; }
    else if (drag) { fx = drag.fx; fy = drag.fy; }
    else if (active && !coarse) { fx = clamp((cx - q.px) / s / w, -1, 1) * 1.02; fy = clamp((q.py - cy) / s / 1.1, -1, 1) * .55; }
    else if (coarse && now - dragEnd < 1800) { fx = Fx.t; fy = Fy.t; }
    else { fx = reduce ? 0 : .62 * Math.sin(clock * .47 + 1) + .2 * Math.sin(clock * .29); fy = reduce ? 0 : .16 * Math.sin(clock * .36); sF = 0; }
    Fx.t = fx; Fy.t = fy;
    if (!active || coarse) { lx = q.px + clamp(look()[0], -1, 1) * -.16 * s; ly = q.py - .06 * s; sL = -2; } else { lx = clamp(cx, q.px - s * .62, q.px + s * .62); ly = clamp(cy, q.py - s * .62, q.py + s * .62); }
  }
  Ex.t = ex; Ey.t = ey; Ez.t = ez; Lx.t = lx; Ly.t = ly;
  // the head comes already steadied from eye.js and is used as it is
  const sE = head ? -1 : active ? mine : 0, tE = head ? 0 : active ? .06 : 1.5, tL = sL > 0 ? .06 : sL < 0 ? .12 : 1.1, tF = sF < 0 ? 0 : sF ? .06 : 1.1;
  for (const g of [Ex, Ey, Ez]) g.step(dt, sE, tE); Lx.step(dt, sL, tL); Ly.step(dt, sL, tL); Tx.step(dt); Ty.step(dt); Fx.step(dt, sF, tF); Fy.step(dt, sF, tF);
  Amb.t = seen ? 1 : 0; lampOn = Amb.step(dt);
  const pace = Math.hypot(Lx.v, Ly.v) / S, next = win[focus];
  if (next && !next.free) next.free = !win.some(o => o !== next && o.z.x > Math.max(.01, next.z.x) && over(next, o, o.z.x / 2));      // they are level at about half of what is left: from there on the next one is in front
  for (const q of win) {
    q.z.t = q.i === focus && q.free ? 1 : 0; q.z.step(dt, next && !next.free ? .42 : .55); if (q.i !== focus && q.z.x < .0015 && Math.abs(q.z.v) < .01) q.z.set(0);
    const dx = (Lx.x - q.px) / q.s, dy = (Ly.x - q.py) / q.s, d = Math.hypot(dx, dy); let l = 1 - ss(.46, 1.12, d);
    if (focus >= 0) { const f = clamp(win[focus].z.x, 0, 1); l = q.i === focus ? mix(l, 1, f) : l * (1 - .9 * f); }
    q.lit.t = l * lampOn; q.lit.step(dt, l > q.lit.x ? .45 : .9);
    // a lamp that rests charges the door; one that passes only lets it glimmer
    const rest = focus < 0 && !q.open && lampOn > .5 ? (1 - ss(.42, .62, Math.max(Math.abs(dx), Math.abs(dy)))) * (1 - ss(.5, 3.2, pace)) : 0;
    if (!q.open && !q.want) { q.charge = clamp(q.charge + (rest > .02 ? rest * dt / 1.15 : -dt / 1.4), 0, 1); if (q.charge >= 1 && (held || !(active && coarse))) { swing(q, true); if (held) down.done = true; } }      // a finger that rests on a door opens it, as a resting pointer does
  }
  doors(dt, pace);
}
let grip = 0, wasActive = false, calm = 0; const was = new Float64Array(84), is = new Float64Array(84);
function still(){                                 // eye, lamp and doors stand as they stood in the last picture: a lamp that rests costs nothing
  let k = 0; const put = (x, u) => { is[k++] = x * u; }; for (const g of [Ex, Ey, Lx, Ly]) put(g.x, 1); for (const g of [Ez, Tx, Ty, Fx, Fy]) put(g.x, S); put(lampOn, 200);
  for (const q of win) { put(q.lit.x, 200); put(q.z.x, S); put(q.a, S); put(q.lk.x, 200); put(q.rec, 200); put(q.warm || (q.dirty && q.state === 2 && (q.open || q.a > 0)) ? turn : 0, 1); }
  let d = 0; for (let i = 0; i < k; i++) d = Math.max(d, Math.abs(is[i] - was[i])); if (d > .03) { was.set(is); calm = 0; } else calm++;
  return calm > 14;                               // a few pictures more: the dim windows take turns
}
function frame(now){
  if (!running) return; raf = requestAnimationFrame(frame);
  const raw = (now - prev) / 1000; prev = now; const dt = clamp(raw, 0, 1 / 30);
  for (const q of win) if (q.px === undefined) place(q);
  advance(dt, now); if (still()) return; paint(now);
  if (raw > 1 / 42 && raw < .25) { if (++slow > 70 && scaleQ > .55) { slow = 0; if (scaleQ < .7 && !eased) { scaleQ = 1; eased = true; } else if (!eased) scaleQ *= .8; size(true); } } else if (slow > 0) slow -= .5;
}
function start(){ if (running || lost || dead || !ready || !visible) return; running = true; calm = 0; prev = now_(); raf = requestAnimationFrame(frame); }
function stop(){ running = false; cancelAnimationFrame(raf); }

// ---------------------------------------------------------------- hands
function covers(q, x, y){                         // is this point on the window, its frame or its open leaf, as they stand on the screen? A finger is given a little more
  const u = (x - q.px) / q.s, v = (q.py - y) / q.s, m = (coarse ? 12 : 5) / q.s; if (Math.max(Math.abs(u), Math.abs(v)) < .555 + m) return true; if (!hard || !q.eg || q.a < .05) return false;
  const r = rotOf(q), [ex, ey, ez] = q.eg, on = (px, py) => { const k = ey / (ey + py); return [ex + (px - ex) * k, ez + (-.5 - ez) * k, ez + (.5 - ez) * k]; }, a = on(r[2], r[3]), b = on(r[2] * (1 - 2 * r[0]), r[3] - 2 * r[2] * r[1]);      // the leaf from its hinge to its free edge, see VS_HARD
  if (u < Math.min(a[0], b[0]) - m || u > Math.max(a[0], b[0]) + m) return false; const t = clamp((u - a[0]) / (b[0] - a[0] || 1e-6), 0, 1); return v > mix(a[1], b[1], t) - m && v < mix(a[2], b[2], t) + m;
}
function at(x, y){
  if (focus >= 0 && covers(win[focus], x, y)) return focus;
  for (const q of win) if (q.i !== focus && Math.abs(x - q.x) <= S * .56 && Math.abs(y - q.y) <= S * .56) return q.i;
  return -1;
}
function touched(i){                              // a shut door is opened, an open one comes a little forward
  if (i < 0) return close(); const q = win[i]; if (i === focus) return close();
  if (!q.open) { if (focus >= 0) close(); swing(q, true); sharp(q); if (!running) start(); return; }
  open(i);
}
function open(i){ if (i < 0 || i >= win.length || win[i].state !== 2) return; const v = view(win[i]); if (focus < 0 && win[i].z.x < .01) { Fx.set(v.e[0] - Tx.x * 1.6); Fy.set(v.e[2] - EZ - Ty.x * 1.6); } if (focus !== i) win[i].free = false; focus = i; if (win[i].z.x < .01) stage(win[i], true); if (coarse) lastMove = Math.max(lastMove, now_() - 5200); win[i].dirty = true; swing(win[i], true); sharp(win[i]); if (reduce) win[i].z.set(1); if (!running) start(); }
function close(){ if (focus >= 0) { win[focus].dirty = true; focus = -1; } }
const local = e => { const r = section.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
let down = null, drag = null, dragEnd = -1e9, hotT = 0;
section.addEventListener("pointermove", e => {
  const [x, y] = local(e), mouse = e.pointerType !== "touch";
  if (mouse) { if (!hover) grip++; hover = true; } else if (!down || e.pointerId !== down.id) return;
  cx = x; cy = y; lastMove = now_();
  if (down && !mouse && focus >= 0) {             // a finger drawn sideways looks around; up and down stays the page's
    if (!drag && Math.abs(x - down.x) > 7) drag = { fx: Fx.x, fy: Fy.x, x };
    if (drag) { drag.fx = clamp(drag.fx - (x - drag.x) / (S * focusK) * 1.5, -1.05, 1.05); drag.x = x; }
  }
  if (mouse && !down) { const h = at(x, y); section.classList.toggle("hb-hot", h >= 0 && win[h].state < 3); if (h !== hot) { hot = h; clearTimeout(hotT); if (h >= 0) hotT = setTimeout(() => sharp(win[h]), 220); } }
}, { passive: true });
section.addEventListener("pointerdown", e => { if (e.button) return; if (!e.isPrimary) { if (down) down.done = true; return; } const [x, y] = local(e); drag = null; down = { x, y, hit: at(x, y), id: e.pointerId, touch: e.pointerType === "touch", done: false }; if (down.touch) grip++; cx = x; cy = y; lastMove = now_(); });
function up(e){
  if (down && e.pointerId !== down.id) return; if (e.type === "pointercancel") lastMove = Math.min(lastMove, now_() - 3400);      // the page is being scrolled: the lamp soon goes its own way again
  const d = down; down = null; if (drag) { drag = null; dragEnd = now_(); return; } if (!d || d.done || e.type !== "pointerup") return;
  const [x, y] = local(e); if (Math.hypot(x - d.x, y - d.y) > 8) return;
  touched(d.hit);
}
section.addEventListener("pointerup", up); section.addEventListener("pointercancel", up); section.addEventListener("click", askTilt);
section.addEventListener("pointerleave", () => { hover = false; hot = -1; section.classList.remove("hb-hot"); lastMove = Math.min(lastMove, now_() - 1400); });
section.addEventListener("keydown", e => {
  const c = 3, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -c, ArrowDown: c }[e.key];
  if (focus >= 0) { if (e.key === "Escape" || e.key === "Enter") { close(); e.preventDefault(); } else if (d) { open((focus + d + win.length) % win.length); e.preventDefault(); } }
  else if (e.key === "Enter" && win.length) { touched(hot >= 0 ? hot : win.reduce((a, q) => q.lit.x > a.lit.x ? q : a, win[0]).i); e.preventDefault(); }
});
addEventListener("keydown", e => { if (e.key === "Escape" && visible && focus >= 0 && !section.contains(document.activeElement)) close(); });

// phones: tilting the device moves the eye (iOS asks once; the first tap is the gesture it needs)
let tilt0 = null, tiltOn = false, asked = false;
const half = d => d - 180 * Math.round(d / 180);
function onTilt(e){
  if (e.beta == null || !visible) return; const a = (screen.orientation ? screen.orientation.angle : window.orientation) || 0; if (!tilt0 || tilt0.a !== a) tilt0 = { b: e.beta, g: e.gamma, a };
  const db = half(e.beta - tilt0.b), dg = half(e.gamma - tilt0.g), c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); tilt0.b += db * .003; tilt0.g += dg * .003;           // re-centres on the way it is held
  Tx.t = clamp((dg * c + db * s) * .030, -.75, .75); Ty.t = clamp((db * c - dg * s) * -.018, -.4, .4);      // left and right stay left and right when the phone lies on its side
}
function askTilt(){
  if (asked || reduce || !coarse || !("DeviceOrientationEvent" in window)) return; asked = true; const D = DeviceOrientationEvent, on = () => { if (!tiltOn) { tiltOn = true; addEventListener("deviceorientation", onTilt); } };
  if (typeof D.requestPermission === "function") D.requestPermission().then(s => { if (s === "granted") on(); }).catch(() => {}); else on();
}
if (coarse && "DeviceOrientationEvent" in window && typeof DeviceOrientationEvent.requestPermission !== "function") askTilt();

// ---------------------------------------------------------------- boot
layout();                                         // the height is right from the start: nothing on the page moves when the wall arrives
if (!gl || typeof DecompressionStream === "undefined") { fallback(); return; }
try { setup().catch(e => { console.error("[fx] sherlock holo:", e); fallback(); }); } catch (e) { console.error("[fx] sherlock holo:", e); fallback(); return; }
if (window.Eye && Eye.attach) { try { Eye.attach(section); } catch (e) { console.warn(e); } }
new ResizeObserver(() => { if (!dead && ready) size(false); }).observe(section);
addEventListener("resize", () => { !dead && ready ? size(false) : layout(); }, { passive: true });
document.addEventListener("visibilitychange", () => { calm = 0; });       // whoever comes back to the page finds a fresh picture
let wanted = false;
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "120% 0px", () => { wanted = true; return loadAll().catch(e => { console.error("[fx] sherlock holo:", e); fallback(); }); });
new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting)) return; o.disconnect(); nearly = true; nextRooms(); }, { rootMargin: "50% 0px" }).observe(section);      // the other rooms only when somebody comes near
new IntersectionObserver(es => { for (const e of es) { visible = e.isIntersecting; if (visible && e.intersectionRatio > .2) seen = true; visible ? start() : stop(); } }, { threshold: [0, .21, .6] }).observe(section);
const gone = () => { if (!lost || dead) return; document.hidden ? setTimeout(gone, 4000) : fallback(); };       // a context that does not come back leaves the still
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; hard = null; ready = false; stop(); setTimeout(gone, 4000); });
canvas.addEventListener("webglcontextrestored", () => { if (dead) return; lost = false; try { setup().catch(fallback); if (wanted) (win.length ? gate().then(() => built).then(() => { if (lost || dead) return; ready = true; size(true); nextRooms(); start(); }) : loadAll()).catch(fallback); } catch (e) { fallback(); } });
})();
