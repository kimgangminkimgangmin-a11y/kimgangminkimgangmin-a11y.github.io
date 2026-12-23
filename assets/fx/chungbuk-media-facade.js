/*
  Chungbuk Media Facade 2025 "Light and Night" — section fx: "The building is the canvas"

  The main building of the Chungbuk Provincial Office, rebuilt as real 3D geometry from the artist's
  elevation drawing (every number in ELEV below is traced from that drawing: 2000 × 424 units), standing
  in the night as a hairline drawing.

    · the pointer is a light: windows near it switch on one after another and fade slowly (each lit window
      is a small room behind the glass, so it has its own parallax)
    · the camera shifts with the pointer through a lens-shift frustum: the wing plane stays put while the
      tower, the porch and the window reveals slide in front of / behind it
    · on a phone a finger drawn across (or resting) is that pointer, and the view leans in around it, so that the
      windows are large enough to see; when it lets go the whole building comes back
    · press anywhere on the facade: the projection starts there and floods the real architecture brick by
      brick, the building's own lines first; every press moves on to the next scene of the show
    · left alone, the show runs by itself and ends with the light leaving the building for the sky

  How a frame is made (raw WebGL2, no dependencies):
    1  "content master" pass — the current scene (and the next one, during a flood) is composed flat in
       elevation space. 1 windows (a lamp carried along behind the wall), 5 fireworks and 6 space are drawn
       entirely live after the on-site photographs of those scenes; 2 steel, 3 brick, 4 garden start from the
       rectified photographs (steel / brick / garden .webp) with live layers bound to the architecture on top.
       Trails follow a closed form of drag and gravity; the marks are distance fields traced from the photographs
    2  the master is projected onto the mesh (HDR, 4× MSAA), with brick courses, reveals, glass, rooms
    3  the place: garden pines, shrubs, lamp posts and visitors (place.webp, rendered in Blender as separate
       light directions, so the running projection lights them), in their true size
    4  hairlines, sky beams, rising light, then a small bloom and the tone curve

  Contract:  <section class="fx" id="fx" data-img="…fallback.jpg" aria-label="…">
  Assets:    "<this script's folder>/chungbuk-media-facade/" (override with data-fx-base)
*/
(() => {
"use strict";
const section = document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

const SRC = (document.currentScript && document.currentScript.src) || "";
let BASE = section.dataset.fxBase || (SRC ? new URL("chungbuk-media-facade/", SRC).href : "chungbuk-media-facade/");
if (!/\/$/.test(BASE)) BASE += "/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ------------------------------------------------------------------------------------------------ style
const style = document.createElement("style");
style.textContent = `
#fx.lnf{--air:calc(var(--sec,140px)*.7);min-height:0;height:min(calc(var(--col,84vw)*.44 + var(--air)),100vh);height:min(calc(var(--col,84vw)*.44 + var(--air)),100svh);margin-top:0;background:#000;position:relative;overflow:hidden;outline:none;
  touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
#fx.lnf.lnf-on{cursor:pointer}
#fx.lnf.lnf-drag{cursor:grabbing}
#fx .lnf-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx .lnf-img{position:absolute;left:var(--side,8vw);bottom:0;width:var(--col,84vw);height:calc(100% - var(--air));object-fit:contain;display:block}
#fx .lnf-col{position:absolute;left:0;top:0;width:var(--col,84vw);height:var(--air);visibility:hidden;pointer-events:none}
#fx.lnf:focus-visible::after{content:"";position:absolute;left:var(--side,8vw);width:var(--col,84vw);top:var(--air);bottom:7px;outline:1px solid #8F877B;outline-offset:6px;pointer-events:none}
@media (max-width:900px){#fx.lnf{height:min(calc(var(--col,89vw)*.53 + var(--air)),100vh);height:min(calc(var(--col,89vw)*.53 + var(--air)),100svh)}#fx.lnf .eye-b{bottom:0}}`;      // the front stands on the column of the page; its sky begins in the space under the picture before it
section.appendChild(style);
section.classList.add("lnf");
if (!section.hasAttribute("tabindex")) section.tabIndex = 0;
if (!section.hasAttribute("role")) section.setAttribute("role", "button");
if (!section.hasAttribute("aria-label")) section.setAttribute("aria-label", "Light and Night");

let dead = false;
function fallback() {
  if (dead) return; dead = true;
  const eye = section.querySelector(".eye-b"); if (eye) { if (window.Eye.state !== "off") window.Eye.stop(); eye.remove(); }      // a picture that stands still needs no camera
  section.classList.remove("lnf-on"); section.querySelectorAll(".lnf-cv").forEach(n => n.remove()); photo();
}
let still = null;
function photo() {
  if (still) return; let src = section.dataset.img || "";
  if (!src) { try { src = (JSON.parse(section.dataset.imgs || "[]") || [])[0] || ""; } catch (e) { /* none */ } }
  if (!src) return;
  const i = still = new Image(); i.className = "lnf-img"; i.alt = ""; i.decoding = "async"; i.src = src; section.insertBefore(i, section.firstChild);
}

// ------------------------------------------------------------------------------------------------ the drawing
// traced from _src/elevation.jpg (x → right, Y ↓ down, 1 unit = 1 px of the drawing). Depths (z) are not in
// the drawing: they follow the on-site photographs.
const ELEV = {
  w: 2000, h: 424,
  wing: { x0: 0, x1: 813, roof: 39.5, band: 46.5, top: 52.5, base: 401, foot: 406 },
  tower: { x0: 813, x1: 1187, cap: [809.5, 1190.5, 0, 3.8], top: 5 },
  porch: { x0: 905, x1: 1095, capA: [897.5, 1102.5, 290, 292.6], capB: [901.5, 1098.5, 292.6, 300], top: 300, open: [946, 1053.8, 331.5], doors: [[946, 962.3], [978.3, 1021.6], [1037.5, 1053.8]], doorTop: 343.5 },
  winX: [55.5, 140, 225, 310, 396, 496, 611.5, 722.3], winW: 46.3,
  rows: [[104.6, 170.5], [230.8, 297], [335.3, 401]], lintel: 2.8, sill: 3,
  tall: [[848, 879], [914.2, 946], [981, 1018.6], [1053.8, 1085.4], [1120.8, 1152]], tallY: [48.5, 289.6],
  quoin: [[48.6, 55.5, 53, 102], [48.6, 55.5, 173.3, 228.4], [48.6, 55.5, 299.4, 332.4]]
};
const Z = { tower: 66, porch: 200, rec: 19, tallRec: 22, roof: 17, band: 10, cap: 9, sill: 4.5 };

// ---- mesh: 11 floats  pos3 nrm3 kind id uv2 depth
//   kind 0 brick · 1 glass · 2 reveal · 3 stone · 4 ground · 5 dark filler
const V = [], WIN = [];
const px3 = (x, Y, z) => [x - 1000, 424 - Y, z];
function quad(a, b, c, d, n, kind, id, uv, dep) {   // a TL, b TR, c BR, d BL (as seen from the front of the face)
  const t = uv || [[0, 0], [0, 0], [0, 0], [0, 0]], q = dep || [0, 0, 0, 0];
  const P = [a, b, c, d], I = [0, 2, 1, 0, 3, 2];
  for (const i of I) V.push(P[i][0], P[i][1], P[i][2], n[0], n[1], n[2], kind, id, t[i][0], t[i][1], q[i]);
}
function front(x0, x1, Y0, Y1, z, kind, holes) {     // wall with rectangular openings, split on a shared grid
  const xs = [x0, x1], ys = [Y0, Y1];
  (holes || []).forEach(h => { xs.push(h[0], h[1]); ys.push(h[2], h[3]); });
  const u = a => [...new Set(a)].sort((p, q) => p - q), X = u(xs), Y = u(ys);
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
    const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
    if ((holes || []).some(h => cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3])) continue;
    quad(px3(X[i], Y[j], z), px3(X[i + 1], Y[j], z), px3(X[i + 1], Y[j + 1], z), px3(X[i], Y[j + 1], z), [0, 0, 1], kind, 0);
  }
}
// box front + returns back to z0.  side uv.x carries how far the content is folded back along the return
function block(x0, x1, Y0, Y1, z0, z1, kind, holes, o) {
  front(x0, x1, Y0, Y1, z1, kind, holes);
  const D = z1 - z0, f = k => [[k, 0], [k, 0], [k, 0], [k, 0]], dd = [0, D, D, 0], ee = [D, 0, 0, D];
  if (!o || !o.noSides) {
    quad(px3(x0, Y0, z0), px3(x0, Y0, z1), px3(x0, Y1, z1), px3(x0, Y1, z0), [-1, 0, 0], kind, 0, f(-.8), ee);
    quad(px3(x1, Y0, z1), px3(x1, Y0, z0), px3(x1, Y1, z0), px3(x1, Y1, z1), [1, 0, 0], kind, 0, f(-.8), dd);
  }
  quad(px3(x0, Y0, z0), px3(x1, Y0, z0), px3(x1, Y0, z1), px3(x0, Y0, z1), [0, 1, 0], kind === 0 ? 5 : kind, 0);
  quad(px3(x0, Y1, z1), px3(x1, Y1, z1), px3(x1, Y1, z0), px3(x0, Y1, z0), [0, -1, 0], kind, 0);
}
function opening(x0, x1, Y0, Y1, z, rec, type) {     // recessed window: reveals + glass
  const id = WIN.length + 1; WIN.push({ x0, x1, Y0, Y1, z, type, cx: (x0 + x1) / 2, cy: (Y0 + Y1) / 2 });
  const b = z - rec, f = k => [[k, 0], [k, 0], [k, 0], [k, 0]], R = rec;
  quad(px3(x0, Y0, z), px3(x0, Y0, b), px3(x0, Y1, b), px3(x0, Y1, z), [1, 0, 0], 2, id, f(.15), [0, R, R, 0]);
  quad(px3(x1, Y0, b), px3(x1, Y0, z), px3(x1, Y1, z), px3(x1, Y1, b), [-1, 0, 0], 2, id, f(.15), [R, 0, 0, R]);
  quad(px3(x0, Y0, z), px3(x1, Y0, z), px3(x1, Y0, b), px3(x0, Y0, b), [0, -1, 0], 2, id, f(.15), [0, 0, R, R]);
  quad(px3(x0, Y1, b), px3(x1, Y1, b), px3(x1, Y1, z), px3(x0, Y1, z), [0, 1, 0], 2, id, f(.15), [R, R, 0, 0]);
  quad(px3(x0, Y0, b), px3(x1, Y0, b), px3(x1, Y1, b), px3(x0, Y1, b), [0, 0, 1], 1, id, [[0, 0], [1, 0], [1, 1], [0, 1]], [type, type, type, type]);
}
const mir = r => [2000 - r[1], 2000 - r[0], r[2], r[3]];
// ---- hairlines: a3 b3 weight class(0 outline · 1 opening · 2 fine)
const L = [];
const line = (x0, Y0, z0, x1, Y1, z1, w, c) => L.push(...px3(x0, Y0, z0), ...px3(x1, Y1, z1), w, c);
const rectL = (x0, x1, Y0, Y1, z, w, c) => { line(x0, Y0, z, x1, Y0, z, w, c); line(x1, Y0, z, x1, Y1, z, w, c); line(x1, Y1, z, x0, Y1, z, w, c); line(x0, Y1, z, x0, Y0, z, w, c); };

(function build() {
  const E = ELEV, W = E.wing, T = E.tower, P = E.porch;
  for (const side of [0, 1]) {
    const m = r => side ? mir(r) : r;
    const holes = [];
    E.rows.forEach(r => E.winX.forEach(x => holes.push(m([x, x + E.winW, r[0], r[1]]))));
    const wr = m([W.x0, W.x1, W.top, W.base]);
    front(wr[0], wr[1], wr[2], wr[3], 0, 0, holes);
    holes.forEach(h => {
      opening(h[0], h[1], h[2], h[3], 0, Z.rec, 0);
      // sill
      if (h[3] < 400) { block(h[0], h[1], h[3], h[3] + E.sill, 0, Z.sill, 3); rectL(h[0], h[1], h[3], h[3] + E.sill, Z.sill, .5, 2); }
      rectL(h[0], h[1], h[2], h[3], 0, .95, 1);
      rectL(h[0], h[1], h[2], h[3], -Z.rec, .34, 2);
      for (const [a, b] of [[h[0], h[2]], [h[1], h[2]], [h[0], h[3]], [h[1], h[3]]]) line(a, b, 0, a, b, -Z.rec, .34, 2);
      line(h[0], h[2] - E.lintel, 0, h[1], h[2] - E.lintel, 0, .5, 2);
    });
    const c0 = m([W.x0, W.x1, W.roof, W.band]), c1 = m([W.x0, W.x1, W.band, W.top]), c2 = m([W.x0, W.x1, W.base, W.foot]);
    block(c0[0], c0[1], c0[2], c0[3], -60, Z.roof, 3); block(c1[0], c1[1], c1[2], c1[3], 0, Z.band, 3); block(c2[0], c2[1], c2[2], c2[3], 0, 5, 3);
    const xo = side ? 2000 : 0, xi = side ? 1187 : 813;
    line(xo, W.roof, Z.roof, xi, W.roof, Z.roof, 1.15, 0); line(xo, W.band, Z.roof, xi, W.band, Z.roof, .7, 0); line(xo, W.top, Z.band, xi, W.top, Z.band, .7, 0);
    line(xo, W.roof, Z.roof, xo, W.band, Z.roof, 1, 0); line(xo, W.band, Z.band, xo, W.top, Z.band, .8, 0); line(xo, W.top, 0, xo, W.foot, 0, 1, 0);
    line(xo, W.base, 5, xi, W.base, 5, .8, 0); line(xo, W.foot, 5, xi, W.foot, 5, 1, 0);
    // end walls of the wings
    const n = side ? 1 : -1, a = px3(xo, W.top, 0), b = px3(xo, W.top, -260), c = px3(xo, 424, -260), d = px3(xo, 424, 0);
    side ? quad(a, b, c, d, [n, 0, 0], 0, 0, [[-.8, 0], [-.8, 0], [-.8, 0], [-.8, 0]], [0, 260, 260, 0]) : quad(b, a, d, c, [n, 0, 0], 0, 0, [[-.8, 0], [-.8, 0], [-.8, 0], [-.8, 0]], [260, 0, 0, 260]);
    line(xo, W.roof, Z.roof, xo, W.roof, -60, .6, 0);
    front(Math.min(xo, xi), Math.max(xo, xi), W.foot, 424, -2, 5);
    E.quoin.forEach(q => { const r = m(q); rectL(r[0], r[1], r[2], r[3], 0, .42, 2); for (let y = r[2] + 3.4; y < r[3] - 1; y += 3.4) line(r[0], y, 0, r[1], y, 0, .36, 2); });
  }
  // tower
  const th = E.tall.map(t => [t[0], t[1], E.tallY[0], E.tallY[1]]), lw = [[848, 879, 335.3, 401], [1120.8, 1152, 335.3, 401]];
  block(T.x0, T.x1, T.top, 424, -150, Z.tower, 0, [...th, ...lw]);
  th.forEach(h => opening(h[0], h[1], h[2], h[3], Z.tower, Z.tallRec, 1));
  lw.forEach(h => opening(h[0], h[1], h[2], h[3], Z.tower, Z.rec, 0));
  [...th, ...lw].forEach((h, i) => {
    const r = i < 5 ? Z.tallRec : Z.rec;
    rectL(h[0], h[1], h[2], h[3], Z.tower, .95, 1); rectL(h[0], h[1], h[2], h[3], Z.tower - r, .34, 2);
    for (const [a, b] of [[h[0], h[2]], [h[1], h[2]], [h[0], h[3]], [h[1], h[3]]]) line(a, b, Z.tower, a, b, Z.tower - r, .34, 2);
  });
  const tc = T.cap; block(tc[0], tc[1], tc[2], T.top, -150, Z.tower + Z.cap, 3);
  rectL(tc[0], tc[1], tc[2], T.top, Z.tower + Z.cap, 1.1, 0);
  for (const x of [tc[0], tc[1]]) line(x, tc[2], Z.tower + Z.cap, x, tc[2], -150, .6, 0);
  for (const x of [T.x0, T.x1]) { line(x, T.top, Z.tower, x, 424, Z.tower, 1.1, 0); line(x, W.top, 0, x, 424, 0, .6, 0); }
  line(T.x0, 424, Z.tower, P.x0, 424, Z.tower, 1, 0); line(P.x1, 424, Z.tower, T.x1, 424, Z.tower, 1, 0);
  // porch
  const o = P.open, zb = Z.tower + 34;
  block(P.x0, P.x1, P.top, 424, Z.tower, Z.porch, 3, [[o[0], o[1], o[2], 424]]);
  { const D = Z.porch - zb, f = [[.25, 0], [.25, 0], [.25, 0], [.25, 0]];
    quad(px3(o[0], o[2], Z.porch), px3(o[0], o[2], zb), px3(o[0], 424, zb), px3(o[0], 424, Z.porch), [1, 0, 0], 3, 0, f, [0, D, D, 0]);
    quad(px3(o[1], o[2], zb), px3(o[1], o[2], Z.porch), px3(o[1], 424, Z.porch), px3(o[1], 424, zb), [-1, 0, 0], 3, 0, f, [D, 0, 0, D]);
    quad(px3(o[0], o[2], Z.porch), px3(o[1], o[2], Z.porch), px3(o[1], o[2], zb), px3(o[0], o[2], zb), [0, -1, 0], 3, 0, f, [0, 0, D, D]); }
  front(o[0], o[1], o[2], 424, zb, 3, P.doors.map(d => [d[0], d[1], P.doorTop, 424]));
  P.doors.forEach(d => { opening(d[0], d[1], P.doorTop, 424, zb, 10, 2); line(d[0], P.doorTop, zb, d[1], P.doorTop, zb, .6, 1); line(d[0], P.doorTop, zb, d[0], 424, zb, .6, 1); line(d[1], P.doorTop, zb, d[1], 424, zb, .6, 1); });
  line(o[0], o[2], Z.porch, o[1], o[2], Z.porch, 1, 1); line(o[0], o[2], Z.porch, o[0], 424, Z.porch, 1, 1); line(o[1], o[2], Z.porch, o[1], 424, Z.porch, 1, 1);
  line(o[0], o[2], zb, o[1], o[2], zb, .4, 2); line(o[0], o[2], zb, o[0], 424, zb, .4, 2); line(o[1], o[2], zb, o[1], 424, zb, .4, 2);
  line(o[0], o[2], Z.porch, o[0], o[2], zb, .4, 2); line(o[1], o[2], Z.porch, o[1], o[2], zb, .4, 2);
  const a = P.capA, b = P.capB;
  block(a[0], a[1], a[2], a[3], Z.tower, Z.porch + 8, 3); block(b[0], b[1], b[2], b[3], Z.tower, Z.porch + 4, 3);
  rectL(a[0], a[1], a[2], a[3], Z.porch + 8, 1, 0); rectL(b[0], b[1], b[2], b[3], Z.porch + 4, .7, 0);
  for (const x of [P.x0, P.x1]) { line(x, P.top, Z.porch, x, 424, Z.porch, 1.1, 0); line(x, P.top, Z.tower, x, 424, Z.tower, .5, 0); line(x, 424, Z.tower, x, 424, Z.porch, .6, 0); }
  for (const x of [a[0], a[1]]) line(x, a[2], Z.tower, x, a[2], Z.porch + 8, .6, 0);
  line(P.x0, 424, Z.porch, o[0], 424, Z.porch, 1, 0); line(o[1], 424, Z.porch, P.x1, 424, Z.porch, 1, 0);
  // the plaza
  const g = (x, z) => [x, 0, z];
  quad(g(-3200, -2), g(3200, -2), g(3200, 1500), g(-3200, 1500), [0, 1, 0], 4, 0);
})();
const NW = WIN.length;

// ------------------------------------------------------------------------------------------------ shaders
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
float sat(float x){ return clamp(x,0.,1.); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
`;
const VS_FULL = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

// ---- content masters: e = elevation units, Y down. Output is the light leaving the wall, linear.
const C_HEAD = HEAD + `
in vec2 v; out vec4 o;
uniform sampler2D uTex; uniform float uT; uniform float uPx;   // uPx: elevation units per content pixel
uniform float uLow;
const vec2 ES=vec2(2000.,424.);
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 master(vec2 e){ return lin(texture(uTex,e/ES).rgb); }
uniform sampler2D uMk;                                   // marks.png: distance fields of the emblem and the sign
void emblem(inout vec3 c,vec2 e,float sc,vec2 at,float k){ vec2 q=(e-at)/sc; if(q.x<0.||q.x>80.||q.y<0.||q.y>95.) return; vec3 m=texture(uMk,vec2(q.x/80.*216.,q.y/95.*256.)/vec2(512.,256.)).rgb; float a=.045/sc*max(1.,uPx);
  float pu=smoothstep(.5-a,.5+a,m.g), gr=smoothstep(.5-a,.5+a,m.b); c=mix(c,mix(vec3(.070,.030,.46),vec3(.130,.012,.32),sat((q.y-8.)/26.))*k,pu*.92); c=mix(c,mix(vec3(.055,.42,.26),vec3(.022,.150,.36),sat((q.y-46.)/30.))*k,gr*.92); }
bool inTower(vec2 e){ return abs(e.x-1000.)<187.5; }
bool inPorch(vec2 e){ return abs(e.x-1000.)<95.5 && e.y>290.; }
float brickAlb(vec2 e){ vec2 c=vec2(e.x/8.,e.y/2.45); c.x+=step(1.,mod(floor(c.y),2.))*.5; return .72+.5*h21(floor(c)); }
`;
const C_MAIN = `void main(){ vec2 e=vec2(v.x,1.-v.y)*ES; o=vec4(max(scene(e),0.),1.); }`;

// where the blue clouds of the last scene are: shared by its wall and by its particles
const CLOUD = `
float cloud(vec2 e,float t){ vec2 q=e*.0034+vec2(0.,t*.010); vec2 w=vec2(fbm(q+vec2(t*.013,3.)),fbm(q+vec2(8.3,-t*.011))); float n=fbm(q*1.5+w*2.1+1.7); return smoothstep(.43,.80,n)*(.42+.58*smoothstep(30.,250.,e.y)); }
`;
const SCENES = [
// 1 — every window throws its light sideways over the brick, as if a lamp were carried along behind the wall
`
uniform vec4 uLa,uLb;                                    // the lamps: x y strength reach
const float WX[8]=float[8](55.5,140.,225.,310.,396.,496.,611.5,722.3);
// light of lamp L through the opening r (x0 x1 y0 y1) at e: 1 in the opening, then drawn out away from the lamp
float beam(vec2 e,vec2 L,vec4 r,float len){ vec2 d=e-L; d=mix(d,vec2(1e-3),lessThan(abs(d),vec2(1e-3))); vec2 a=(r.xz-L)/d,b=(r.yw-L)/d; vec2 lo=min(a,b),hi=max(a,b); float t0=max(max(lo.x,lo.y),0.),t1=min(min(hi.x,hi.y),1.); if(t1<=t0) return 0.;
  float D=length(d), s=(1.-t1)*D; return smoothstep(0.,2.+s*.24,(t1-t0)*D)*exp(-s/len)*(1.-smoothstep(len*1.1,len*2.3,s)); }
vec2 low(vec2 L,vec4 r){ return vec2(L.x,mix((r.z+r.w)*.5,L.y,.42)); }
vec3 warm(float g){ return mix(vec3(.105,.046,.0065),vec3(.50,.43,.052),smoothstep(.05,.85,g))*g; }
vec3 scene(vec2 e){
  float al=.60+.55*(brickAlb(e)-.72); float X=e.x<1000.?e.x:2000.-e.x; vec3 c=vec3(.0011,.0006,.0003)*al;
  float side=e.x<1000.?-1.:1.; vec2 LA=vec2((uLa.x-1000.)*side*-1.,uLa.y), LB=vec2((uLb.x-1000.)*side*-1.,uLb.y); // both wings are computed as the left one: x runs outwards
  vec2 q=vec2(X-1000.,e.y); LA.x=e.x<1000.?uLa.x-1000.:1000.-uLa.x; LB.x=e.x<1000.?uLb.x-1000.:1000.-uLb.x;
  if(X<813.){ float g=0.,p=0.;
    for(int i=0;i<8;i++){ float x0=WX[i]-1000.; float id=float(i)+(side>0.?8.:0.); float on=smoothstep(0.,1.5,uT-.25-2.0*h11(id+1.7)-.0011*abs(WX[i]-813.)); if(on<=0.) continue; if(abs(q.x-x0-23.)>190.) continue;
      // a post passes before the lamp now and then: one window goes dark
      float dk=1.-.86*smoothstep(52.,22.,abs(WX[i]+23.+side*0.-(side>0.?656.+60.*sin(uT*.13):330.+260.*sin(uT*.11+2.4))));
      for(int j=0;j<3;j++){ vec4 r=j==0?vec4(x0,x0+46.3,104.6,170.5):j==1?vec4(x0,x0+46.3,230.8,297.):vec4(x0,x0+46.3,335.3,401.); if(e.y<r.z-60.||e.y>r.w+60.) continue;
        float a=uLa.z*exp(-abs(x0+23.-LA.x)/uLa.w), b=uLb.z*exp(-abs(x0+23.-LB.x)/uLb.w);
        g=max(g,on*dk*max(a*beam(q,low(LA,r),r,52.),b*beam(q,low(LB,r),r,70.)));
        if(q.x>r.x&&q.x<r.y&&e.y>r.z&&e.y<r.w) p=on*(.30+.70*dk)*(.62+.38*max(a,b)); } }
    c+=al*warm(g)*(.75+.5*fbm(e*vec2(.03,.05)));
    c=mix(c,vec3(.185,.235,.030)*p*(1.02-.14*sin((q.x)*.13)),step(.001,p));
  } else {
    float ax=abs(e.x-1000.), on=smoothstep(.2,2.6,uT); float w=ax<18.8?1.:abs(ax-70.)<16.?1.:abs(ax-136.4)<15.6?1.:0.;
    if(e.y>48.5&&e.y<289.6){ if(w>.5) c=vec3(.070,.128,.022)*on*(1.08-.25*sat((e.y-60.)/230.)); else { float dd=min(min(abs(ax-18.8),min(abs(ax-54.),abs(ax-86.))),min(abs(ax-120.8),abs(ax-152.))); float o=ax>152.?22.:3.2; c+=al*warm(.62*exp(-dd/o))*on*1.2; } }
    else if(e.y>335.3&&e.y<401.&&ax>120.8&&ax<152.) c=vec3(.180,.230,.030)*on; else if(e.y>320.&&ax>152.) c+=al*warm(.55*exp(-(ax-152.)/15.)*smoothstep(322.,340.,e.y))*on;
    if(inPorch(e)&&e.y<300.) c+=vec3(.42,.35,.050)*(.35+.65*smoothstep(.35,.7,vn(vec2(e.x*.035,uT*.08))))*on;
  }
  float rl=e.y<46.5&&X<813.?smoothstep(46.5,41.,e.y):e.y<4.&&X>809.?1.:0.; c+=vec3(.40,.32,.036)*rl*(.30+.70*vn(vec2(e.x*.055,1.)))*(.7+.3*vn(vec2(e.x*.4,4.)))*smoothstep(.3,2.8,uT-.0008*abs(e.x-1000.));
  c+=al*vec3(.040,.014,.002)*exp(-max(e.y-50.,0.)/7.)*step(46.5,e.y)*step(X,813.)*(.4+.9*vn(vec2(e.x*.09,7.)))*smoothstep(.5,3.,uT);
  return c*1.9;
}`,
// 2 — steel structure, light swimming along it, fragments of imagination floating behind the columns
`
uniform vec4 uFa[12]; uniform vec4 uFb[12];            // fragment: x y r angle · hue seed lobes depth
float column(vec2 e){ float x=abs(e.x-1000.); float s=0.;
  if(x<187.){ s=smoothstep(148.,152.,x); return max(s,1.-smoothstep(46.,50.,e.y)); }
  s=max(s,smoothstep(16.5,15.5,abs(e.x-283.))); s=max(s,smoothstep(18.5,17.5,abs(e.x-573.)));
  s=max(s,smoothstep(19.5,18.5,abs(e.x-1420.))); s=max(s,smoothstep(19.5,18.5,abs(e.x-1703.)));
  return max(s,1.-smoothstep(61.,63.,e.y)); }
vec3 pal(float h){ h=floor(h*7.); return h<1.?vec3(.40,.018,.34):h<2.?vec3(.78,.20,.012):h<3.?vec3(.74,.035,.022):h<4.?vec3(.012,.03,.62):h<5.?vec3(.60,.56,.05):h<6.?vec3(.14,.42,.02):vec3(.18,.50,.46); }
vec3 scene(vec2 e){
  vec2 w=vec2(fbm(e*.011+vec2(0.,uT*.10)),fbm(e*.011+vec2(9.,-uT*.08)))-.47;
  vec3 b0=master(e); float mx=max(b0.g,b0.b), st=sat((min(b0.g,b0.b)*1.4+.02-b0.r*1.2)*9.)*smoothstep(.012,.07,mx);
  float col=column(e);
  vec3 c=inPorch(e)?b0:mix(master(e+w*20.*(1.-col)),b0,max(col,st*.75));
  // the fragments
  if(!inPorch(e)) for(int i=0;i<12;i++){ vec4 a=uFa[i],b=uFb[i]; vec2 p=e-a.xy; float R=a.z; if(dot(p,p)>R*R*3.2) continue;
    p=rot(a.w)*p; float th=atan(p.y,p.x), r=length(p);
    float sh=R*(1.+.10*sin(th*b.z+b.y*6.3)+.17*sin(th*2.+b.y*17.+uT*.3)+.04*sin(th*(b.z+2.)+b.y*31.));
    vec2 cq=rot(b.y*12.)*p; float fd=max(r-sh,max(cq.y-R*(.18+.5*fract(b.y*7.)),b.z>3.5?cq.x-R*.5:-1e3));   // broken off along straight edges
    float m=smoothstep(uPx,-uPx,fd)*(1.-col*step(.35,b.w));
    vec3 k=pal(b.x)*.72*(.55+.5*sat(.5-p.y/R*.5+.2*p.x/R))*(.55+.5*brickAlb(e))*(.82+.3*fbm(e*.06));
    vec2 q=rot(b.y*9.)*(p-vec2(.18,-.22)*R); float hole=smoothstep(uPx,-uPx,(length(q*vec2(.55,1.35))-.17*R)*step(b.z,2.5)+step(2.5,b.z)*9.);
    k=mix(k,vec3(.42,.48,.52),hole*.8);
    float shd=smoothstep(sh*1.18,sh*.9,length(p+rot(a.w)*vec2(-5.,-7.)*b.w));
    c*=1.-.45*shd*(1.-m)*(1.-col*step(.35,b.w));
    c=mix(c,k,m); }
  // light travelling along the steel
  float s2=max(col*step(e.y,400.),st);
  float a1=pow(.5+.5*sin(e.x*.0125-uT*1.15+sin(e.y*.02)*.6),26.), a2=pow(.5+.5*sin(e.y*.021+uT*1.5+floor(e.x/140.)*2.1),22.);
  float hb=1.-smoothstep(60.,64.,e.y);
  float run=mix(a2,a1,max(hb,st*(1.-col)));
  c+=s2*run*(b0*3.2+vec3(.16,.40,.46)*(.25+lum3));
  c*=1.+.35*s2;
  return c*1.12;
}`.replace("lum3", "dot(b0,vec3(.3,.6,.1))"),
// 3 — red brick palace: a raking light walks along the facade, the painted windows come on
`
vec3 scene(vec2 e){
  vec3 c=master(e);
  float d=1.6; float l=dot(master(e-vec2(d,0.)),vec3(.5)),r=dot(master(e+vec2(d,0.)),vec3(.5)),u=dot(master(e-vec2(0.,d)),vec3(.5)),b=dot(master(e+vec2(0.,d)),vec3(.5));
  float sx=1000.+1150.*sin(uT*.26-1.1), sy=-120.;
  vec2 L=normalize(vec2(sx-e.x,(sy-e.y)*1.6));
  float m=(l+r+u+b)*.25+.012, em=clamp(dot(vec2(r-l,b-u),-L)/m,-1.,1.);
  float pool=exp(-pow((e.x-sx)/420.,2.));
  c*=.80+.95*pool+em*(.26+.55*pool);
  c+=c*vec3(1.1,.55,.2)*pool*.35;
  // windows of the upper floor
  float ax=abs(e.x-1000.); vec4 k=vec4(0.);
  if(ax>187.&&e.y>104.&&e.y<172.){ float X=1000.-ax; float w=-1.; float xs[8]=float[8](55.5,140.,225.,310.,396.,496.,611.5,722.3);
    for(int i=0;i<8;i++) if(X>xs[i]+3.&&X<xs[i]+43.3) w=float(i);
    if(w>=0.){ float id=w+(e.x>1000.?8.:0.); float on=smoothstep(0.,.8,sin(uT*.45+h11(id+3.)*6.28)+.35); c=mix(c,c*vec3(2.5,1.75,.9)+vec3(.10,.035,.004),on*.85*smoothstep(170.,120.,e.y*.8+20.)); } }
  // embers in the arcade
  vec2 g=vec2(e.x/46.,(e.y+uT*17.)/46.), i=floor(g); vec2 hh=h22(i); vec2 q=(fract(g)-.5-(hh-.5)*.7)*46.; q.x+=sin(uT*.8+hh.x*20.)*5.;
  float em2=smoothstep(1.5,.3,length(q))*step(.58,hh.y)*smoothstep(150.,260.,e.y);
  c+=vec3(1.5,.55,.12)*em2*(.4+.6*sin(uT*3.+hh.x*40.));
  c*=1.-.62*smoothstep(6.5,10.5,uT)*smoothstep(206.,186.,e.y)*smoothstep(46.,54.,e.y)*(1.-smoothstep(.10,.30,c.g));
  emblem(c,e,1.,vec2(957.,-3.),.42*smoothstep(1.,3.,uT));
  return c*1.95;
}`,
// 4 — the garden: ivy grows along cornice and edges, grass moves, fireflies
`
float leaf(vec2 p,float L,out float rib){ // pointed oval along +x
  p.x/=L; float y=abs(p.y)/L; float w=.40*pow(sat(1.-abs(p.x*1.02+.12)),.62)*(1.-.35*p.x); rib=smoothstep(.06,.0,y)*step(abs(p.x),.8); return min(w-y,.86-abs(p.x+.10))*L; }
float ivyMask(vec2 e,out float path){ float ax=abs(e.x-1000.);
  float m=0.; path=0.;
  if(ax>187.){ float strip=smoothstep(108.+14.*sin(e.x*.05),92.,e.y); float col=smoothstep(258.,228.,ax+9.*sin(e.y*.06)); m=max(strip*.95,col); path=ax-187.+(strip>col?0.:e.y*.25); }
  else if(e.y<292.){ float X=ax; float pier=0.; pier=max(pier,smoothstep(1.,5.,X-19.)*smoothstep(1.,5.,54.-X)); pier=max(pier,smoothstep(1.,5.,X-86.)*smoothstep(1.,5.,121.-X)); pier=max(pier,smoothstep(1.,5.,X-153.)); m=max(pier*.72,smoothstep(50.,36.,e.y)*.62); path=e.y*1.2+40.; }
  else { m=ax>95.?.6*smoothstep(1.,5.,max(ax-153.,121.-ax)):0.; path=420.; }
  return m; }
vec3 scene(vec2 e){
  vec3 c=master(e)*1.35;
  float wind=sin(uT*.9+e.x*.006)*.5+sin(uT*1.7+e.x*.013+2.)*.3;
  // ground light breathes
  c*=.85+.25*sin(uT*.5+e.x*.003);
  // ivy
  float pth; float M=ivyMask(e,pth); float grow=uT*210.+30.;
  c*=mix(1.,.80,M*smoothstep(0.,120.,grow-pth));
  if(M>.01){ for(int ly=0;ly<2;ly++){ float S=ly==0?7.6:5.8; vec2 g=e/S+float(ly)*13.7; vec2 ib=floor(g);
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 id=ib+vec2(i,j); vec2 h=h22(id+float(ly)*71.); vec2 ctr=(id+.5+(h-.5)*.9-float(ly)*13.7)*S; float pp; float mm=ivyMask(ctr,pp);
        float k=h21(id+5.3); if(k>mm*(ly==0?.80:.66)*(.30+1.0*fbm(ctr*.028+3.))) continue; float gr=smoothstep(0.,90.,grow-pp-k*60.); if(gr<=0.) continue;
        float a=1.2+(h.x-.5)*2.6+wind*.28*(.5+h.y)+sin(uT*2.1+h.x*30.)*.06; vec2 p=rot(a)*(e-ctr); float L=S*(.62+.42*h.y)*gr; float rib; float d=leaf(p,L,rib);
        float sh=leaf(rot(a)*(e-ctr-vec2(1.6,2.4)),L,rib); c*=1.-.5*smoothstep(0.,1.2,sh);
        d=leaf(p,L,rib); float m=smoothstep(-uPx*.6,uPx*.6,d);
        float lit=.25+.95*h21(id+9.)*h21(id+9.)+.35*sat(p.y/L*2.+.3); lit*=.55+.75*smoothstep(120.,20.,e.y)+.2*wind;
        vec3 lc=mix(mix(vec3(.035,.11,.010),vec3(.10,.15,.012),h.y),vec3(.46,.47,.07),lit*.75)*lit*.82; lc*=(1.+rib*.35)*.80;
        c=mix(c,lc,m); } } }
  // grass, lit from the ground
  if(!inTower(e)&&e.y>318.){ for(int ly=0;ly<3;ly++){ float f=float(ly); float S=5.4-f*.9; float gx=e.x/S+f*31.7; float i0=floor(gx);
      for(int i=-2;i<=2;i++){ float id=i0+float(i); float h=h11(id+f*101.); float H=(34.+f*-7.+34.*h*h)*smoothstep(.0,1.8,uT+.4); float root=(id+.5+(h11(id+f*7.+.5)-.5)*.8-f*31.7)*S;
        float y=402.-e.y; float t=y/H; if(t<0.||t>1.) continue; float bend=(h-.5)*16.+wind*9.*(1.+.4*f); float x=e.x-root-bend*t*t; float wd=1.35*(1.-t)+.10;
        float m=smoothstep(uPx*.7,-uPx*.7,abs(x)-wd); vec3 gc=mix(vec3(.16,.62,.05),vec3(.05,.16,.02),t)*(.35+.75*h)*(.55+.25*f)*(.75+.35*sin(e.x*.012+uT*.4));
        c=mix(c,gc,m); } } }
  emblem(c,e,.52,vec2(979.,-1.),.30*smoothstep(1.,3.5,uT));
  // fireflies
  if(!inPorch(e)&&e.y>170.) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 id=floor(e/62.)+vec2(i,j); vec2 h=h22(id+3.); if(h.x<.28) continue;
      vec2 p=(id+.5)*62.+vec2(sin(uT*(.3+h.x*.5)+h.y*40.),cos(uT*(.25+h.y*.5)+h.x*40.))*26.; float d=length(e-p); float b=pow(.5+.5*sin(uT*(1.1+h.y)+h.x*50.),3.);
      vec3 fc=p.y>285.?vec3(.25,1.,.28):vec3(1.,.62,.22); c+=fc*b*(smoothstep(2.3,.7,d)*2.6+exp(-d*d/60.)*.22)*smoothstep(170.,215.,p.y)*smoothstep(.5,2.5,uT); }
  return c*1.95;
}`,
// 5 — fireworks: the dark wall, what the bursts throw on it, the red haze at its foot, crystals of light, the emblem (the trails are drawn on top, see VS_R)
`
uniform vec4 uBa[10]; uniform vec4 uBb[10];              // x y age radius · colour gain
vec4 crystal(vec2 e,vec2 c,float w,float h,float k){ vec2 p=e-c; p.x+=p.y*.10*(k-.5); float d=max(abs(p.x)-w,abs(p.y)+abs(p.x+w*.25)*.75-h); float f=p.x<-w*.30?.42:p.x<w*.45?1.:.62;
  vec3 a=mix(vec3(.02,.06,.80),mix(vec3(.05,.55,.80),vec3(.08,.62,.26),step(.6,k)),sat(.5-p.y/h*.6)); float br=.62+.38*sin(uT*.55+k*17.); f*=.75+.5*vn(p*.12+k*40.);
  return vec4(a*f*br*smoothstep(uPx,-uPx,d)*.85+vec3(.012,.03,.55)*exp(-max(d,0.)/15.)*.22*br,1.); }
vec3 scene(vec2 e){
  float al=.80+.28*(brickAlb(e)-.72); vec3 c=vec3(.0012,.0002,.0002)*al;
  float hz=smoothstep(285.,405.,e.y), hm=smoothstep(.40,.72,fbm(vec2(e.x*.0075+3.1,e.y*.006-uT*.045))); hm*=1.-.75*float(inPorch(e));
  c+=al*vec3(.30,.007,.012)*hz*hz*(.02+1.2*hm*hm);
  c+=al*vec3(.10,.015,.42)*hz*hz*smoothstep(.55,.85,fbm(vec2(e.x*.006+41.,uT*.05)))*.7;
  // lanterns in the haze, out of focus
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 id=floor(vec2(e.x/40.,(e.y-326.)/30.))+vec2(i,j); if(id.y<0.||id.y>2.) continue; vec2 h=h22(id+31.); float k=smoothstep(.42,.70,fbm(vec2(id.x*.30+3.1,1.9-uT*.045)))*step(.38,h.x); if(k<=0.) continue;
    vec2 q=e-vec2((id.x+.5+(h.x-.5)*.8)*40.,326.+(id.y+.5+(h.y-.5)*.8)*30.); float r=3.+3.4*h.y; float d=length(q); float br=k*(.7+.3*sin(uT*(.5+h.x*.5)+h.y*40.)); if(inPorch(e)) br*=.3;
    c+=br*(vec3(1.5,.42,.26)*smoothstep(r,r*.45,d)+vec3(.55,.022,.030)*exp(-d*d/(r*r*9.))); }
  // what every burst throws on the brick around it
  for(int i=0;i<10;i++){ vec4 a=uBa[i],b=uBb[i]; if(a.z<0.||b.w<=0.) continue; vec2 q=(e-a.xy)/a.w; float r2=dot(q,q); if(r2>5.) continue; c+=al*b.rgb*b.w*(.012*exp(-r2*2.6)+2.6*exp(-r2*95.)+.50*exp(-r2*20.)); }
  if(e.y>322.){ c+=crystal(e,vec2(912.,384.),11.,34.,.15).rgb+crystal(e,vec2(934.,392.),8.,26.,.72).rgb+crystal(e,vec2(1066.,388.),10.,31.,.28).rgb+crystal(e,vec2(1084.,396.),7.,22.,.85).rgb+crystal(e,vec2(806.,398.),9.,24.,.78).rgb+crystal(e,vec2(1306.,400.),9.,22.,.66).rgb; }
  if(e.y<46.5&&!inTower(e)) c+=vec3(.105,.092,.098)*(.55+.45*vn(vec2(e.x*.02,2.)))*smoothstep(46.,41.,e.y); if(e.y<4.) c+=mix(vec3(.12,.10,.11),vec3(.55,.05,.16),smoothstep(.45,.8,fbm(vec2(e.x*.02,uT*.06))));
  return c;
}`,
// 6 — the light leaves for space: a dark wall, deep blue clouds here and there (the particles are drawn on top, see VS_Q)
CLOUD + `
vec3 scene(vec2 e){
  float al=.80+.28*(brickAlb(e)-.72), k=cloud(e,uT); vec3 c=vec3(.0004,.0005,.0022)*al;
  c+=al*vec3(.0065,.0015,.0006)*smoothstep(250.,60.,e.y)*(1.-k)*(.5+.5*vn(e*.012));
  c+=al*(vec3(.0015,.016,.30)*k*k+vec3(.012,.075,.46)*pow(k,5.)*1.2);
  c+=al*vec3(.016,.006,.15)*pow(cloud(e+vec2(730.,90.),uT*.8),4.)*.7;
  if(e.y<46.5&&!inTower(e)) c+=vec3(.070,.092,.19)*(.6+.4*vn(vec2(e.x*.02,2.)))*smoothstep(46.,41.,e.y); if(e.y<4.) c+=vec3(.12,.15,.26); if(inPorch(e)&&e.y<296.) c+=vec3(.035,.055,.24);
  return c*(1.-.35*uLow);
}`];

const EMBLEM = `
void main(){ vec2 e=vec2(v.x,1.-v.y)*ES; vec4 c=vec4(0.);
  // the emblem, a slowly turning crystal
  if(abs(e.x-1000.)<112.&&e.y<305.){ float al=.80+.28*(brickAlb(e)-.72); float on=smoothstep(1.2,3.2,uT); float sc=mix(.93,1.,on); vec2 q=(e-vec2(1000.,172.))/sc+vec2(1000.,172.); vec2 uv=vec2(216.+(q.x-890.)/220.*216.,(q.y-40.)/260.*256.)/vec2(512.,256.); vec3 m=texture(uMk,uv).rgb;
    float aa=.032*max(1.,uPx*.8), pu=smoothstep(.5-aa,.5+aa,m.g)*step(q.y,176.), gr=smoothstep(.5-aa,.5+aa,m.b)*step(150.,q.y); float tn=sin(uT*.22)*5.;
    vec3 pc=mix(vec3(.115,.018,.40),vec3(.050,.022,.60),smoothstep(20.,8.,abs(q.x-1000.))*smoothstep(150.,100.,q.y)); pc*=.8+.35*sat((150.-q.y)/80.);
    float x=q.x-tn; vec3 gc=x<942.?vec3(.050,.36,.155):x<976.?vec3(.115,.47,.105):x<1017.?vec3(.045,.33,.170):vec3(.085,.38,.085); gc*=1.12-.45*sat((q.y-170.)/130.); vec2 dq=abs(q-vec2(963.+tn*1.6,222.)); gc*=1.-.66*smoothstep(uPx,-uPx,(dq.x/21.+dq.y/13.5-1.)*11.);
    vec2 rq=abs(q-vec2(976.,172.)); float rh=smoothstep(uPx,-uPx,(rq.x/34.+rq.y/20.-1.)*16.); c=mix(c,vec4(.022,.003,.075,1.),rh*on*.8); c=mix(c,vec4(pc*(.75+.35*al)*.95,1.),pu*on); c=mix(c,vec4(gc*(.75+.35*al)*1.05,1.),gr*on); }
  o=c; }`;
// ---- fireworks: every star is thrown out, slowed by the air and pulled down; its trail is the path it has just flown, the embers sink and go out
const SEG = 30;
const VS_R = HEAD.replace("precision highp float;", "precision highp float;") + `
uniform vec4 uB; uniform vec4 uK; uniform float uPx; uniform vec3 uC0,uC1;       // x y age reach · type stars seed life · head and trail colour
out vec2 vQ; out vec4 vI; out vec3 vA; out vec3 vB;                       // across, units before the head · light, place on the path, star, beads
float k,G,V,dl; vec2 dir;
float ease(float t){ return t*t/(t+.22); }                                 // the shell opens from rest
vec2 at(float t,float age){ float q=ease(t), f=(1.-exp(-k*q)); return dir*V*f+vec2(sin(t*2.1+dl*9.)*age*1.4,G/k*(q-f/k)+(uK.x<.5?1.2:3.4)*age*age); }
void main(){ float ty=uK.x,n=uK.y,sd=uK.z,id=float(gl_InstanceID); float h1=h11(id+sd*91.),h2=h11(id*1.7+sd*37.+5.),h3=h11(id*2.3+sd*53.+9.),h4=h11(id*3.1+sd*17.+2.); dl=h4;
  float a=(id+(h1-.5)*.95)/n*6.28318+sd*6.; float rr=mix(.52,1.,pow(h2,.6)),W,Lt,tg,tb;
  if(ty<.5){ k=.95; G=13.; W=2.7; Lt=1.55; tg=.80; tb=uK.w*.74; rr=mix(.38,1.,h2)*(1.-.24*sin(a)); }            // comets: few, thick, white hot
  else if(ty<1.5){ k=.80; G=30.; W=1.45; Lt=3.6; tg=2.1; tb=uK.w*.80; rr=mix(.42,1.,pow(h2,.42)); }  // willow: long arms that bend to the ground
  else if(ty<2.5){ k=1.5; G=10.; W=1.25; Lt=1.5; tg=1.1; tb=uK.w*.70; rr=sqrt(h2); }                 // gold: a dense flower
  else { k=.55; G=44.; W=1.8; Lt=1.05; tg=.62; tb=uK.w*.85; a=-1.5708+(h1-.5)*1.05; rr=mix(.45,1.,h2); }  // a spray from the ground
  float t=uB.z-(ty>2.5?h3*uK.w*.45:h3*.12); dir=vec2(cos(a),sin(a)); V=uB.w*rr*(ty>2.5?1.6:1.12);
  float head=min(t,tb*(.72+.28*h3)), tail=max(t-Lt*(.65+.5*h4),ty<.5?.22:.10); float vis=step(tail+.01,head); head=max(head,tail+.01);
  float u=float(gl_VertexID>>1)/float(${SEG}), side=float(gl_VertexID&1)*2.-1.; float ts=mix(tail,head,u), age=max(t-ts,0.);
  vec2 p=at(ts,age), p2=at(ts+.02,max(age-.02,0.)), q=p2-p; float l=length(q); q=l>1e-4?q/l:dir;
  float w=W*(.65+.7*h4)*mix(ty<.5?.55:.55,1.,pow(u,ty<.5?.45:.7))*sqrt(max(1.-pow(max(u-.80,0.)/.20,2.),.004));
  float hw=w*3.4+uPx; p+=vec2(-q.y,q.x)*side*hw; vQ=vec2(side*hw/w,0.);
  float env=smoothstep(0.,.35,t)*(1.-smoothstep(uK.w*.62,uK.w,uB.z)); float hot=exp(-age/tg)*(1.-.8*smoothstep(tb*.45,tb,t));
  vI=vec4(vis*env*(.10+.90*exp(-age/tg)),ts,id+sd*50.,ty); vA=mix(uC1,uC0,sat(hot*1.15-.15)*(ty<.5?1.:.55)); vB=vec3(hot,w,u);
  vec2 e=uB.xy+p; gl_Position=vec4(e.x/1000.-1.,1.-e.y/212.,0.,1.); }`;
const FS_R = HEAD + `
in vec2 vQ; in vec4 vI; in vec3 vA; in vec3 vB; out vec4 o;
void main(){ float x=vQ.x*vQ.x, core=exp(-x*1.25), halo=exp(-x*.33)*.16; float b=vn(vec2(vI.y*(vI.w<.5?9.:15.),vI.z*7.3)), g=vn(vec2(vI.y*41.,vI.z*3.1));
  float bead=vI.w<.5?.46+.80*b:.16+1.35*smoothstep(.38,.80,b)*(.5+.8*g);
  vec3 c=vA*(core*bead+halo)+vec3(1.,.90,.84)*core*bead*vB.x*(vI.w<.5?1.5:.38); o=vec4(c*vI.x*(vI.w<.5?2.1:1.9),1.); }`;
// ---- particles: dust far away, a few near ones out of focus with coloured rims, all drifting one way at their own pace; also the embers of the fireworks
const VS_Q = HEAD + CLOUD + `
uniform float uT,uPx,uLow,uMode; uniform vec4 uBa[10]; out vec2 vQ; flat out vec4 vI; flat out vec3 vC;
void main(){ float id=float(gl_InstanceID); float h1=h11(id+1.3),h2=h11(id*1.31+7.),h3=h11(id*1.77+3.),h4=h11(id*2.13+11.),h5=h11(id*.73+23.); vec2 e; float s,b,st; vec3 c;
  if(uMode<.5){ float z=pow(h3,2.); bool big=h5<.030, mid=h5<.16; s=big?4.4+4.6*h4:mid?1.8+1.7*h4:.70+.75*h4; float sp=big?9.:mid?6.:2.2+3.*z;
    vec2 span=vec2(2240.,520.); e=vec2(h1*span.x+uT*sp*1.25,h2*span.y+uT*sp*.16+sin(uT*.23+h4*40.)*3.); e.y-=uLow*uLow*uLow*(420.+s*70.); e=mod(e,span)-vec2(120.,48.);
    float k=cloud(e,uT); float dens=smoothstep(.0,.35,k); b=big?(.55+.45*dens):mid?(.18+.82*dens):(.10+.90*dens)*(h4>dens*1.1+.22?.0:1.); b*=(.80+.20*sin(uT*(.35+h2*.5)+h1*50.))*smoothstep(0.,2.5,uT-h2*1.6);
    c=h4<.16?vec3(1.,.80,.42):h4<.62?vec3(.86,.97,1.):vec3(.70,.88,1.); b*=big?2.0:mid?2.1:1.7; st=1.+1.1*h2*(big?.45:1.)+uLow*uLow*.8; vI=vec4(b,big?1.:mid?.6:0.,0.,0.); }
  else { vec4 B=uBa[int(mod(id,10.))]; float t=B.z-.5-h3*2.2; float a=h1*6.28318, R=B.w*(.25+1.0*sqrt(h2)); float q=max(t,0.); e=B.xy+vec2(cos(a),sin(a)*.9)*R+vec2(sin(q*1.3+h4*30.)*4.,q*9.+q*q*3.); s=.55+.75*h4; b=(B.z<0.?0.:1.)*smoothstep(0.,.7,t)*smoothstep(4.2,1.4,t)*(.7+.3*sin(q*3.+h5*40.))*1.5;
    c=h5<.5?vec3(1.,.82,.72):h5<.8?vec3(1.,.30,.34):vec3(.95,.55,.95); st=1.35; vI=vec4(b,0.,0.,0.); }
  float r=s*(vI.y>.8?3.4:vI.y>.3?2.6:1.9)+uPx; vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.); vQ=q*r/s; vC=c; vI.z=st; vI.w=h3;
  e+=q*r*vec2(st,1.)*(uMode<.5?mix(vec2(1.),vec2(1./st,st),uLow):vec2(1.)); if(b<.004) e=vec2(-9999.); gl_Position=vec4(e.x/1000.-1.,1.-e.y/212.,0.,1.); }`;
const FS_Q = HEAD + `
in vec2 vQ; flat in vec4 vI; flat in vec3 vC; out vec4 o;
void main(){ float d=length(vQ), f=vI.y; float so=f>.8?.55:f>.3?.62:.75; vec2 k=vec2(.20*f*(vI.w<.5?1.:-1.),.05*f);      // red and blue part a little, as in the projector's lens
  vec3 a=vec3(smoothstep(1.+so*.5,1.-so,length(vQ+k)),smoothstep(1.+so*.5,1.-so,d),smoothstep(1.+so*.5,1.-so,length(vQ-k)));
  vec3 c=a*vC*(f>.8?1.25:1.)+vec3(.035,.11,.62)*exp(-d*d*.42)*(f>.3?.55:.18)*step(.001,f+.2); c*=smoothstep(3.6,2.4,d); o=vec4(c*vI.x,1.); }`;

// ---- the place in front: pines, hedge, lamps, visitors. Modelled and rendered in Blender (Cycles, _src/place.py) as light passes:
//      R what the projector gives, G what the lit facade behind gives, B open sky (visitors: the telephone's screen). The living picture supplies the colours.
const PL_W = 1024, PL_H = 1416, PL = [[412,2,504,527,-74.0,-1.3,146.6,153.3],[2,2,406,555,-49.3,-1.3,118.1,161.5],[2,561,493,483,-68.2,-1.6,143.4,140.5],[2,1321,477,92,-70.4,-1.6,138.8,26.8],[478,1048,348,118,-51.2,-1.6,101.2,34.3],[424,1048,50,140,-5.3,-0.7,10.8,30.2],[499,561,95,288,-10.2,-0.2,20.5,62.3],[2,1048,179,269,-19.7,-0.2,38.7,58.2],[185,1048,150,260,-17.1,-0.2,32.4,56.2],[339,1048,81,251,-8.4,-0.2,17.5,54.3],[785,561,100,274,-10.4,-0.2,21.6,59.2],[598,561,183,277,-19.5,-0.2,39.6,59.9]];
const PLACE = [];
const pl = (n, x, z, k, flip, kind) => PLACE.push({ n, x, z, k: k || 1, f: flip ? -1 : 1, kind: kind || 0 });
[[0, 26, 96, 1.02], [1, 292, 88, 1.0, 1], [0, 442, 100, .98], [2, 1531, 92, 1.08], [1, 1690, 86, .96], [0, 1948, 100, 1.04, 1]].forEach(a => pl(...a));
[[3, 120, 34], [4, 225, 40, .8, 1], [3, 372, 30, .85, 1], [4, 545, 36, .9], [3, 690, 30, .7], [4, 792, 98, .62, 1], [4, 1206, 98, .62], [3, 1290, 32, .8, 1], [4, 1405, 36, .86, 1], [3, 1590, 30, .9], [4, 1762, 40, .84], [3, 1872, 34, 1, 1]].forEach(a => pl(...a));
[[5, 700, 112, .9], [5, 748, 112, .9], [5, 1252, 112, .9], [5, 1300, 112, .9]].forEach(a => pl(...a));
[[-1, 634, 78, 166], [-1, 1266, 78, 166], [-1, 252, 70, 172], [-1, 1748, 70, 172]].forEach(a => pl(a[0], a[1], a[2], a[3], 0, 2));
[[7, 520, 268, 1], [9, 588, 330, .98, 1], [8, 1392, 292, 1, 1], [10, 1476, 356, 1], [6, 812, 520, 1, 0, 1], [11, 1212, 560, 1, 1, 1], [7, 1660, 470, 1, 1], [6, 318, 610, 1, 0, 1], [9, 1080, 700, 1], [6, 1500, 520, 1, 0, 1], [8, 700, 430, 1]].forEach(a => pl(a[0], a[1], a[2], a[3], a[4], 1));
PLACE.sort((a, b) => a.z - b.z);
const VS_K = `#version 300 es
in vec4 aA; in vec4 aB; in vec4 aC; uniform mat4 uVP; uniform vec3 uRight; out vec2 vU; out vec3 vP; flat out vec2 vK;   // foot x z, kind, seed · left bottom width height · atlas rect
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vec3 p=vec3(aA.x-1000.,0.,aA.y)+uRight*(aB.x+q.x*aB.z)+vec3(0.,aB.y+q.y*aB.w,0.); vP=p; vU=vec2(aC.x+q.x*aC.z,aC.y+(1.-q.y)*aC.w); vK=vec2(aA.z,q.x); vK.y=aA.w; if(aA.z>1.5) vU=q; gl_Position=uVP*vec4(p,1.); }`;

// ---- building
const VS_B = `#version 300 es
in vec3 aPos; in vec3 aN; in vec2 aK; in vec3 aUv; uniform mat4 uVP; uniform float uG[${NW + 1}];
out vec3 vP; flat out vec3 vN; flat out vec2 vK; out vec3 vU; flat out float vG;
void main(){ vP=aPos; vN=aN; vK=aK; vU=aUv; vG=uG[int(aK.y+.5)]; gl_Position=uVP*vec4(aPos,1.); }`;
const FLOOD = `
uniform vec3 uSeed; uniform float uR;                    // where the projection starts, and how far it has come
float cellR(vec2 e){ vec2 c=floor(vec2(e.x/12.+step(1.,mod(floor(e.y/4.9),2.))*.5,e.y/4.9)); vec2 m=vec2(c.x*12.,(c.y+.5)*4.9); float d=length((m-uSeed.xy)*vec2(1.,1.25)); return max(.5,d+(h21(c)-.5)*(26.+d*.16)+(fbm(m*.014+uSeed.xy)-.5)*(60.+d*.28)); }
`;
const FS_B = HEAD + `
in vec3 vP; flat in vec3 vN; flat in vec2 vK; in vec3 vU; flat in float vG; out vec4 o;
uniform sampler2D uA,uB,uLM,uMk; uniform vec3 uCam; uniform float uAir; uniform vec3 uPt; uniform float uMixA,uMixB,uIn; ` + FLOOD + `
const vec2 ES=vec2(2000.,424.);
vec3 tx(sampler2D s,vec2 e,float b){ return texture(s,vec2(e.x/ES.x,1.-e.y/ES.y),b).rgb; }
vec3 show(vec2 e,float bias,out float edge){ float r=cellR(e); float on=step(r,uR); edge=on*exp(-max(uR-r,0.)/46.)*step(.001,uR)*smoothstep(2600.,1500.,uR); 
  vec3 a=tx(uA,e,bias)*uMixA, b=tx(uB,e,bias)*uMixB; return mix(a,b,on)*(1.+edge*.9); }
// the same, for the diffuse spill on the plaza: no brick edges
vec3 spill(vec2 e){ float on=step(.001,uR)*smoothstep(170.,-170.,length((e-uSeed.xy)*vec2(1.,1.25))-uR+120.); return mix(tx(uA,e,5.2)*uMixA,tx(uB,e,5.2)*uMixB,on); }
// the room behind a window: box-projected, so it moves behind the glass
vec3 room(vec2 uv,vec2 wh,vec3 rd,float id,float type){
  vec3 p=vec3(uv.x*wh.x,-uv.y*wh.y,0.); float pad=type>1.5?4.:15., D=type>1.5?70.:78.; vec3 lo=vec3(-pad,-wh.y-18.,-D), hi=vec3(wh.x+pad,type>.5?10.:9.,0.);
  vec3 t1=((lo-p)/rd), t2=((hi-p)/rd); vec3 tm=max(t1,t2); float t=min(min(tm.x,tm.y),tm.z); vec3 h=p+rd*t; float h1=h11(id*7.3),h2=h11(id*3.1+2.);
  vec3 wcol=mix(vec3(1.,.55,.19),vec3(1.,.69,.33),h1); float dz=-h.z/D; vec3 c;
  if(t==tm.y&&rd.y>0.){ float sx=abs(fract((h.x-lo.x)/(hi.x-lo.x)*2.)-.5); float lamp=smoothstep(.16,.12,sx)*smoothstep(.02,.05,abs(fract(dz*3.)-.5)); c=wcol*.50+vec3(1.,.90,.68)*lamp*2.6; }
  else if(t==tm.y){ c=wcol*.16; }
  else if(t==tm.z){ c=wcol*mix(.34,.62,sat((h.y-lo.y)/(hi.y-lo.y)));
    float bx=(h.x-lo.x)/(hi.x-lo.x), by=(h.y-lo.y)/(hi.y-lo.y); float dd=step(abs(bx-(.22+.5*h2)),.13)*step(by,.72); c*=1.-.55*dd*step(.35,h1); float sh=step(abs(bx-(.80-.5*h2)),.15)*step(.30,fract(by*5.))*step(by,.8); c*=1.-.35*sh*step(h1,.55); }
  else c=wcol*mix(.52,.28,dz)*mix(.7,1.,sat((h.y-lo.y)/(hi.y-lo.y)));
  // blind, drawn down to a different height in every room
  float by=type>1.5?.001:.10+.42*h2*h2; float bl=step(uv.y,by); c=mix(c,wcol*(.66+.10*sin(uv.y*wh.y*2.2))*(1.-.25*uv.y/by),bl*.82);
  return c; }
void main(){
  vec3 P=vP; vec2 e=vec2(P.x+1000.,424.-P.y); float kind=floor(vK.x+.5); vec3 V=normalize(uCam-P); vec3 c=vec3(0.); float ed=0.;
  if(kind>4.5){ o=vec4(0.,0.,0.,1.); return; }
  if(kind>3.5){ // the square: dark stone that takes a little of the facade's colour, strongest near its foot, and is lost in the night on every side
    float ax=abs(e.x-1000.); float fz=mix(150.,0.,smoothstep(40.,330.,ax)); float d=max(P.z-fz,0.); vec3 s=vec3(0.); float w=0.;
    for(int i=-4;i<=4;i++){ float q=float(i)*.5; vec2 ee=vec2(clamp(e.x+q*(60.+d*.7),40.,1960.),300.-60.*abs(q)-min(d,300.)*.25); float g=exp(-q*q*.5); s+=spill(ee)*g; w+=g; } s/=w;
    float side=smoothstep(1330.,560.,ax+d*.25), far=exp(-d/150.)*.75+exp(-d/420.)*.25; far*=smoothstep(900.,250.,d);
    float bed=mix(1.,.10,smoothstep(64.,26.,P.z)*smoothstep(100.,200.,ax));           // the planting along the wall lies in its own shade
    vec2 jn=abs(fract(P.xz/52.)-.5), jw=fwidth(P.xz/52.); float pav=1.-.22*max(smoothstep(.5-jw.x-.012,.5,jn.x),smoothstep(.5-jw.y-.012,.5,jn.y))*smoothstep(.35,.08,jw.y); pav*=.90+.20*h21(floor(P.xz/52.)); float fr=.72+.28*fbm(P.xz*.05);
    c=s*.105*far*side*bed*pav*fr;
    float lm=texture(uLM,vec2(clamp(e.x/2000.,0.,1.),.12)).r; c+=vec3(1.,.60,.26)*lm*.030*exp(-d/90.)*pav*fr*side*bed;
    o=vec4(c,1.); return; }
  if(kind==1.){ // glass
    vec2 wh=vec2(46.3,66.); float ty=vU.z; if(ty>.5&&ty<1.5) wh=vec2(abs(vK.y-51.)<.5?37.6:31.5,241.); else if(ty>1.5) wh=vec2(16.3,80.5); else if(vK.y>53.5) wh=vec2(31.,66.);
    if(ty>1.5&&abs(e.x-1000.)<25.) wh.x=43.3;
    vec2 u=vU.xy, fw=fwidth(u)*wh; vec2 m=u*wh; float bar=0., bw=.85; float pnl=0.;
    #define BAR(d) (1.-smoothstep(bw-.5*max(fw.x,fw.y),bw+.7*max(fw.x,fw.y),abs(d)))
    if(ty<.5){ bar=max(BAR(m.x-wh.x*.5),max(BAR(m.y-wh.y*.26),BAR(m.y-wh.y*.77))); }
    else if(ty<1.5){ bar=BAR(m.x-wh.x*.5); bar=max(bar,max(max(BAR(m.y-wh.y*.22),BAR(m.y-wh.y*.275)),max(BAR(m.y-wh.y*.39),BAR(m.y-wh.y*.446)))); bar=max(bar,max(max(BAR(m.y-wh.y*.745),BAR(m.y-wh.y*.80)),BAR(m.y-wh.y*.93))); pnl=max(step(u.y,.22),step(.446,u.y)*step(u.y,.745)); }
    else bar=BAR(m.x-wh.x*.5)*step(30.,wh.x);
    bar=max(bar,max(BAR(min(m.x,wh.x-m.x)-.2),BAR(min(m.y,wh.y-m.y)-.2)));
    vec3 s=show(e,0.,ed); float shade=smoothstep(0.,9.,m.y)*.6+.4;
    s=mix(s,vec3(dot(s,vec3(.35,.5,.15))),.10); c=s*(1.62+.28*sin(m.x*.9+vK.y)*.12)*(ty>1.5?.6:1.)*shade*(1.-.42*pnl);   // white blinds behind the panes: the projection is brighter on them than on brick
    vec3 r=room(u,wh,-V,vK.y,ty); if(pnl>.5) r*=.42+.18*step(.5,fract(m.y*.34)); 
    float g=vG; c=c*(1.-.55*g)+r*g*1.25*vec3(1.,mix(.70,1.,g),mix(.38,1.,g));
    c*=1.-bar*(.86-.25*(1.-g));
    float fr=pow(1.-sat(V.z),3.); c+=vec3(.02,.03,.05)*fr*uIn*.3;
    o=vec4(c,1.); return; }
  // ---- masonry: which piece of the content falls on this face
  vec2 ec=e; float lit=1., dep=vU.z;
  if(abs(vN.x)>.5){ ec.x+=vN.x*dep*vU.x; lit=kind==2.?.44:kind==0.?.27:.46; }
  else if(abs(vN.y)>.5){ ec.y-=vN.y*dep*vU.x; lit=vN.y>0.?.42:.66; }
  if(kind==2.) lit*=mix(1.,.45,dep/22.);
  vec3 s=show(ec,0.,ed);
  // brick courses (fade out before they can alias)
  vec2 b=abs(vN.x)>.5?vec2(P.z,e.y):abs(vN.y)>.5?vec2(e.x,P.z):e; vec2 fb=fwidth(b); float tex=1.;
  if(kind!=3.){ vec2 q=vec2(b.x/8.,b.y/2.45); float row=floor(q.y); q.x+=mod(row,2.)*.5; vec2 f=fract(q); float a=h21(vec2(floor(q.x),row)); float far=smoothstep(1.5,.55,fb.y);
    float mo=max(smoothstep(.5-.16-fb.y*.3,.5,abs(f.y-.5)),smoothstep(.5-.05-fb.x*.06,.5,abs(f.x-.5))); tex=mix(1.,(.80+.42*a)*(1.-.34*mo),far); tex*=mix(1.,.90+.2*h21(floor(q*vec2(.5,.25))),.8); }
  else tex=.95+.1*vn(b*.35);
  if(kind==3.&&vN.z>.5&&e.y<60.) s*=1.35;                 // white cornices carry the projection brighter
  c=s*tex*lit;
  // the white letters and the emblem on the tower
  if(kind==0.&&vN.z>.5&&e.y<46.&&e.x>826.&&e.x<906.){ vec2 q=vec2((e.x-850.2)/54.5,(e.y-17.7)/20.6); vec3 amb=s*3.4+vec3(.010,.0098,.0105)*uAir;
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ float m=texture(uMk,vec2((432.+q.y*80.)/512.,1.-q.x)).r, a=clamp(fwidth(m)*.7,.02,.4); c=mix(c,amb,smoothstep(.5-a,.5+a,m)); }
    vec2 r=(e-vec2(817.,7.))/.42; if(r.x>0.&&r.x<80.&&r.y>0.&&r.y<95.){ vec3 m=texture(uMk,vec2(r.x/80.*216.,r.y/95.*256.)/vec2(512.,256.)).rgb; vec2 a=clamp(fwidth(m.gb)*.7,.02,.4); c=mix(c,amb*vec3(.42,.25,.80),smoothstep(.5-a.x,.5+a.x,m.g)); c=mix(c,amb*vec3(.18,.80,.72),smoothstep(.5-a.y,.5+a.y,m.b)); } }
  // head shadow under the roof line and beside the tower
  if(kind==0.&&vN.z>.5&&abs(e.x-1000.)>187.){ c*=.72+.28*smoothstep(52.,60.,e.y); c*=.80+.20*smoothstep(0.,26.,abs(e.x-1000.)-187.); }
  // window light on the masonry
  float lm=texture(uLM,vec2(e.x/2000.,1.-e.y/424.)).r;
  vec3 warm=vec3(1.,.56,.22);
  if(kind==2.){ c+=warm*vG*tex*(.12+.55*smoothstep(0.,22.,dep))*(vN.y>0.?1.3:.9); }
  else if(vN.z>.5) c+=warm*lm*.16*tex*(kind==3.?1.5:1.);
  // the light in the visitor's hand grazes the wall
  vec3 Lp=uPt-P; float ld=length(Lp); c+=vec3(1.,.70,.42)*tex*uIn*.055*exp(-dot(Lp.xy,Lp.xy)/9000.)*sat(dot(vN,Lp/ld)*1.2+.1);
  o=vec4(c,1.);
}`;

const FS_K = HEAD + `
in vec2 vU; in vec3 vP; flat in vec2 vK; out vec4 o; uniform sampler2D uA,uB,uLM,uPl; uniform float uMixA,uMixB,uShow,uCrowd,uTime; ` + FLOOD + `
const vec2 ES=vec2(2000.,424.);
vec3 tx(sampler2D s,vec2 e,float b){ return texture(s,vec2(e.x/ES.x,1.-e.y/ES.y),b).rgb; }
vec3 pic(vec2 e,float bias,float soft){ e=clamp(e,vec2(4.,8.),vec2(1996.,416.)); float on=step(.001,uR)*smoothstep(soft,-soft,length((e-uSeed.xy)*vec2(1.,1.25))-uR+soft*.7); return mix(tx(uA,e,bias)*uMixA,tx(uB,e,bias)*uMixB,on); }
void main(){
  vec4 t; if(vK.x>1.5){ float x=vU.x*2.-1.; float cv=smoothstep(1.,.75,abs(x)); t=vec4(sqrt(.10+.12*(1.-x*x)),sqrt(.5*pow(abs(x),3.)),.3,1.)*cv; }
  else { vec2 u=vU/vec2(float(${PL_W * 2}),float(${PL_H})); t=vec4(texture(uPl,u).rgb,texture(uPl,u+vec2(.5,0.)).g); }
  if(t.a<.004) discard; vec3 m=t.rgb/t.a; m*=m;
  // the projector stands on the square: the picture lands on whatever is in its way
  vec3 Pj=vec3(0.,150.,1900.); vec2 h=mix(Pj.xy,vP.xy,1900./(1900.-vP.z)); vec2 e=vec2(h.x+1000.,424.-h.y), w=vec2(vP.x+1000.,424.-vP.y);
  vec3 back=pic(w,4.5,150.)*.5+pic(vec2(w.x,w.y*.5+90.),5.6,190.)*.5; float lm=texture(uLM,vec2(clamp(w.x/2000.,0.,1.),clamp(1.-w.y/424.,.12,1.))).r; back+=vec3(1.,.56,.22)*lm*.22;
  vec3 c; if(vK.x<.5){ vec3 alb=vec3(.17,.23,.080); c=pic(e,1.4,40.)*alb*pow(m.r,1.35)*2.1+back*vec3(.20,.24,.085)*m.g*.9+vec3(.0016,.0019,.0022)*m.b; }
  else if(vK.x>1.5) c=pic(e,1.4,40.)*.10*m.r+back*.20*m.g;
  else { c=back*vec3(.42,.38,.36)*m.g*exp(-(vP.z-250.)/520.)+vec3(.0007,.0008,.0011); float sc=m.b*(.88+.12*sin(uTime*.7+vK.y*9.)); c+=(pic(vec2(1000.+(vU.x-vU.y)*2.,230.),6.,300.)*.6+vec3(.42,.47,.55))*sc*.9; }
  o=vec4(c*t.a,t.a)*uShow*(vK.x>.5&&vK.x<1.5?uCrowd:1.); }`;

// ---- hairlines
const VS_L = `#version 300 es
in vec2 q; in vec3 a0; in vec3 a1; in vec2 aW; uniform mat4 uVP; uniform vec2 uRes; uniform float uWd,uDraw;
out float vS; out float vT; flat out vec2 vW; out vec2 vE; flat out float vI;
void main(){ vec4 A=uVP*vec4(a0,1.), B=uVP*vec4(a1,1.); vec2 pa=A.xy/A.w*uRes*.5, pb=B.xy/B.w*uRes*.5; vec2 d=pb-pa; float l=max(length(d),1e-4); d/=l; vec2 n=vec2(-d.y,d.x);
  float hw=uWd*.5+1.; vec4 C=q.x<.5?A:B; vec2 p=(q.x<.5?pa:pb)+n*q.y*hw+d*(q.x<.5?-.5:.5); vS=q.y*hw; vT=q.x; vW=aW; vec3 w=mix(a0,a1,q.x); vE=vec2(w.x+1000.,424.-w.y);
  float cx=min(abs(a0.x),abs(a1.x)); vI=uDraw*1.9-cx/1000.*.75-(aW.y>.5?.18:0.); gl_Position=vec4(p/(uRes*.5)*C.w,C.z-.0006*C.w,C.w); }`;
const FS_L = HEAD + `
in float vS; in float vT; flat in vec2 vW; in vec2 vE; flat in float vI; out vec4 o; uniform float uWd,uLine,uOnA,uOnB; uniform vec3 uPt; uniform float uIn; uniform vec3 uTint; ` + FLOOD + `
void main(){ float cov=sat(uWd*.5+.5-abs(vS)); float dr=sat(vI*1.6); if(vT>dr) discard;
  float d=length((vE-uSeed.xy)*vec2(1.,1.25)); float k=uR-d; float done=step(0.,k);
  float lv=mix(uOnA,uOnB,done); float base=mix(vW.x*.46,vW.x*.012,lv);
  float fl=step(.001,uR)*(smoothstep(-210.,-20.,k)*smoothstep(90.,-10.,k))*smoothstep(2500.,1700.,uR); fl*=.55+.45*step(.5,h21(floor(vE/23.)));
  vec3 c=vec3(.925,.90,.86)*base+uTint*fl*(vW.y>1.5?.35:1.25)*(.35+vW.x*.65);
  vec2 q=vE-vec2(uPt.x+1000.,424.-uPt.y); c+=vec3(1.,.80,.56)*vW.x*uIn*.42*exp(-dot(q,q)/14000.)*(1.-lv*.7);
  float tip=smoothstep(.12,0.,dr-vT)*step(dr,.999); c+=vec3(1.,.86,.66)*tip*.9;
  o=vec4(c*cov*uLine,cov*uLine); }`;

// ---- sky: the thin blue beams from the roof (as on site), drawn behind the building
const FS_S = HEAD + `
in vec2 v; out vec4 o; uniform vec2 uRes; uniform vec4 uBm[9]; uniform float uBI,uTime,uUnit; uniform vec4 uGl;
void main(){ vec2 p=v*uRes; vec3 c=vec3(0.);
  for(int i=0;i<9;i++){ vec4 b=uBm[i]; vec2 d=p-b.xy; float a=b.z; vec2 dir=vec2(sin(a),cos(a)); float t=dot(d,dir), s=dot(d,vec2(dir.y,-dir.x)); if(t<-2.) continue; float L=t/uUnit;
    float w=(.62+L*.0062)*uUnit; float f=exp(-s*s/(w*w))*(1.1/(1.+L*.0085))*smoothstep(1150.,120.,L); f*=.82+.18*vn(vec2(L*.02-uTime*.25,float(i)*7.)); c+=vec3(.16,.24,1.)*f*b.w; c+=vec3(.7,.8,1.)*exp(-dot(d,d)/(uUnit*uUnit*7.))*b.w*2.; }
  c*=uBI*.135; o=vec4(max(c,0.),1.); }`;

// ---- rising light (points)
const VS_P = `#version 300 es
in vec4 aS; uniform mat4 uVP; uniform float uLift,uTime,uPS; out float vA; out vec3 vC;
void main(){ float t=fract(aS.w+uTime*(.035+.05*aS.y)); float k=uLift; vec3 p; p.x=(aS.x*2.-1.)*1000.+sin(uTime*.6+aS.w*40.)*14.; float roof=abs(p.x)<190.?424.:385.; p.y=mix(120.,roof+620.,t*t*.55+t*.45); p.z=24.+aS.z*260.-abs(p.x)*.05;
  vA=k*smoothstep(0.,.16,t)*smoothstep(1.,.45,t)*(.5+.5*sin(uTime*(2.+3.*aS.z)+aS.w*90.)); vC=aS.y<.25?vec3(1.,.74,.46):vec3(.62,.80,1.); gl_Position=uVP*vec4(p,1.); gl_PointSize=uPS*(1.4+3.2*aS.z*aS.z); }`;
const FS_P = `#version 300 es
precision highp float; in float vA; in vec3 vC; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d)*vA; o=vec4(vC*a*1.9,a); }`;

// ---- bloom + tone
const FS_D = HEAD + `in vec2 v; out vec4 o; uniform sampler2D s; uniform vec2 t; uniform float uPre;
void main(){ vec3 a=texture(s,v+t*vec2(-1,-1)).rgb+texture(s,v+t*vec2(1,-1)).rgb+texture(s,v+t*vec2(-1,1)).rgb+texture(s,v+t*vec2(1,1)).rgb; a*=.125; vec3 b=texture(s,v+t*vec2(-2,0)).rgb+texture(s,v+t*vec2(2,0)).rgb+texture(s,v+t*vec2(0,2)).rgb+texture(s,v+t*vec2(0,-2)).rgb; a+=b*.0625+texture(s,v).rgb*.25; if(uPre>.5){ float m=max(a.r,max(a.g,a.b)); a=min(a,vec3(8.))*smoothstep(.10,1.1,m); } o=vec4(a,1.); }`;
const FS_U = HEAD + `in vec2 v; out vec4 o; uniform sampler2D s; uniform vec2 t; uniform float k;
void main(){ vec3 a=texture(s,v).rgb*4.; a+=(texture(s,v+t*vec2(1,0)).rgb+texture(s,v+t*vec2(-1,0)).rgb+texture(s,v+t*vec2(0,1)).rgb+texture(s,v+t*vec2(0,-1)).rgb)*2.; a+=texture(s,v+t).rgb+texture(s,v-t).rgb+texture(s,v+t*vec2(1,-1)).rgb+texture(s,v+t*vec2(-1,1)).rgb; o=vec4(a/16.*k,1.); }`;
const FS_T = HEAD + `in vec2 v; out vec4 o; uniform sampler2D s,b; uniform float uTime,uBl;
void main(){ vec3 c=texture(s,v).rgb+texture(b,v).rgb*uBl; float m=max(c.r,max(c.g,c.b)); float n=m<.6?m:.6+.4*(1.-exp(-(m-.6)/.55)); c*=m>0.?n/m:1.; c*=smoothstep(0.,.10,v.y)*smoothstep(1.,.80,v.y); c=mix(c,vec3(n),sat((m-1.3)*.16)); c=pow(max(c,0.),vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.; o=vec4(c,1.); }`;

// ------------------------------------------------------------------------------------------------ state
const canvas = document.createElement("canvas");
canvas.className = "lnf-cv"; canvas.setAttribute("aria-hidden", "true");
section.appendChild(canvas);
const ruler = document.createElement("i"); ruler.className = "lnf-col"; section.appendChild(ruler);      // the column of the page and the space above the scene, measured

let gl = null, pr = {}, fb = {}, tex = {}, vao = {}, hdr = false, W = 1, H = 1, cw = 1, ch = 1, dpr = 1, unit = .5, small = false;
let visible = false, running = false, raf = 0, booted = false, contentW = 0, contentH = 0, lines = L.length / 8;
const glow = new Float32Array(NW + 1), want = new Float32Array(NW + 1), hold = new Float32Array(NW + 1);
const LMW = 250, LMH = 53, lmF = new Float32Array(LMW * LMH), lmB = new Uint8Array(LMW * LMH); let lmKernels = [];
const FILES = ["steel.webp", "brick.webp", "garden.webp", "marks.png", "place.webp"];
const TINT = [[1.0, .86, .6], [1.05, 1.0, .34], [.45, .95, 1.1], [1.25, .62, .28], [.75, 1.1, .42], [1.3, .42, .62], [.42, .68, 1.35]];

// show: cur/next are scene numbers, 0 = night, 1..5 = scenes
const show = { cur: 0, tCur: 0, next: -1, tNext: 0, R: 0, seed: [1000, 200], age: 0, hold: 5.2, lift: 0 };
const ptr = { x: 0, y: 0, has: false, inside: 0, last: -1e9, wx: 0, wy: 200, wz: 0, type: "mouse", down: false, sx: 0, sy: 0, moved: false, t: 0, pid: -1, held: 0, turn: 0, away: true, wasGrip: false };
const cam = { x: 0, y: 150, z: 0, src: 0, b: { x: [0, 0], y: [150, 0], z: [0, 0] }, o: { x: [0, 0], y: [0, 0], z: [0, 0] }, yaw: 0, lean: 0, vl: 0, nx: 0, ny: 0 };
let now = 0, prevT = 0, placeT = 0, introT = -1, idleT = 0, dolly = 0, quality = 1, slow = 0, since = 0, gov = 0;

// ---- fragments of scene 1 and the bursts of scene 4
const FR = Array.from({ length: 12 }, (_, i) => ({ x: 40 + (i + rnd() * .8) * 165, y: 150 + rnd() * 230, r: 11 + rnd() * rnd() * 34, a: rnd() * 6, va: (rnd() - .5) * .35, vx: (rnd() - .5) * 11, vy: -(3 + rnd() * 8), h: rnd(), s: rnd(), n: 2 + Math.floor(rnd() * 3), d: rnd() }));
// the fireworks: few and large, one after another.  x y radius type(0 comets 1 willow 2 gold 3 spray) stars life, colours of head and trail
const BU = Array.from({ length: 10 }, () => ({ t: -1, x: 0, y: 0, r: 60, k: 0, n: 20, s: 0, life: 5, c0: [1, 1, 1], c1: [1, 0, 0], g: 0 }));
const RED = [[1, .62, .56], [.80, .030, .035]], PINK = [[1, .60, .82], [.78, .030, .30]], ROSE = [[1, .74, .70], [.62, .055, .080]], GOLD = [[1, .74, .34], [.80, .21, .030]], VIO = [[.86, .66, 1], [.42, .05, .55]];
const SHOW = [   // [seconds after the start of the round, x, y, r, type, stars, life, colours]
  [.2, 1000, 176, 330, 1, 42, 8.2, ROSE], [1.1, 632, 262, 205, 0, 21, 5.4, PINK], [2.2, 330, 430, 190, 3, 30, 5.6, PINK], [2.9, 1687, 214, 200, 0, 18, 5.4, RED], [4.4, 1573, 72, 108, 2, 84, 6, GOLD], [5.7, 176, 128, 150, 0, 17, 5.4, RED],
  [6.6, 1330, 432, 170, 3, 26, 5.4, VIO], [7.6, 1240, 190, 250, 1, 40, 7.6, RED], [9.0, 420, 170, 220, 0, 20, 5.4, ROSE], [10.2, 1840, 200, 170, 1, 34, 7, PINK], [11.4, 760, 210, 200, 0, 20, 5.4, PINK]];
const ROUND = 12.4, ba = new Float32Array(40), bb = new Float32Array(40), fa = new Float32Array(48), fb4 = new Float32Array(48); let fT = -1;
function fireAt(x, y, r, k, n, life, col) { let b = BU.find(q => q.t < 0); if (!b) b = BU.reduce((a, q) => q.t / q.life > a.t / a.life ? q : a); Object.assign(b, { t: 0, x, y, r, k, n, life, c0: col[0], c1: col[1], s: rnd() }); }
function stepScenes(dt, t4) {
  FR.forEach((f, i) => { f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; if (f.y < -f.r * 1.5) { f.y = 424 + f.r * 1.4; f.x = 60 + rnd() * 1880; f.h = rnd(); } if (f.x < -80) f.x = 2080; if (f.x > 2080) f.x = -80;
    fa.set([f.x, f.y, f.r, f.a], i * 4); fb4.set([f.h, f.s, f.n, f.d], i * 4); });
  if (t4 >= 0) { const a = fT; fT = fT < 0 ? 0 : fT + dt; SHOW.forEach(q => { const u = q[0], w = Math.floor((fT - u) / ROUND), v = a < 0 ? -1 : Math.floor((a - u) / ROUND); if (w > v && fT >= u) fireAt(q[1] + (w ? (rnd() - .5) * 90 : 0), q[2] + (w && q[4] !== 3 ? (rnd() - .5) * 40 : 0), q[3], q[4], q[5], q[6], q[7]); }); } else fT = -1;
  BU.forEach((b, i) => { if (b.t >= 0) { b.t += dt; if (b.t > b.life) b.t = -1; } b.g = b.t < 0 ? 0 : smooth(0, .55, b.t) * Math.pow(1 - smooth(.3, b.life * .8, b.t), 1.2); ba.set([b.x, b.y, b.t, b.r], i * 4); bb.set([b.c1[0], b.c1[1], b.c1[2], b.g * (b.k === 3 ? .5 : 1)], i * 4); });
}

// ------------------------------------------------------------------------------------------------ GL plumbing
function prog(vs, fs, attrs) {
  const p = gl.createProgram(); const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; };
  const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs);
  (attrs || ["p"]).forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
  return { p, a, b, u: null, ok: false };
}
function use(o) {
  if (!o.ok) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o.a) + gl.getShaderInfoLog(o.b) + gl.getProgramInfoLog(o.p));
    o.u = {}; const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(o.p, i).name; o.u[k.replace(/\[0\]$/, "")] = gl.getUniformLocation(o.p, k); }
    o.ok = true;
  }
  gl.useProgram(o.p); return o.u;
}
const bindT = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
function target(w, h, mip, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const lv = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, lv, hdr ? gl.RGBA16F : gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h, mip };
}
const drop = o => { if (!o) return; if (o.t) gl.deleteTexture(o.t); if (o.f) gl.deleteFramebuffer(o.f); if (o.rc) gl.deleteRenderbuffer(o.rc); if (o.rd) gl.deleteRenderbuffer(o.rd); };
function setup() {
  ksp = gl.getExtension("KHR_parallel_shader_compile");
  hdr = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  pr = { s: SCENES.map(s => prog(VS_FULL, C_HEAD + s + C_MAIN)), b: prog(VS_B, FS_B, ["aPos", "aN", "aK", "aUv"]), l: prog(VS_L, FS_L, ["q", "a0", "a1", "aW"]),
    sky: prog(VS_FULL, FS_S), em: prog(VS_FULL, C_HEAD + EMBLEM), r: prog(VS_R, FS_R, []), q: prog(VS_Q, FS_Q, []), k: prog(VS_K, FS_K, ["aA", "aB", "aC"]), pt: prog(VS_P, FS_P, ["aS"]), dn: prog(VS_FULL, FS_D), up: prog(VS_FULL, FS_U), tn: prog(VS_FULL, FS_T) };
  fb = {}; tex = { m: [null, null, null, null, null] };
  const buf = (d, t) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, t || gl.STATIC_DRAW); return b; };
  const at = (i, n, st, of, dv) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, of); if (dv) gl.vertexAttribDivisor(i, 1); };
  vao.f = gl.createVertexArray(); gl.bindVertexArray(vao.f); buf(new Float32Array([-1, -1, 3, -1, -1, 3])); at(0, 2, 0, 0);
  vao.b = gl.createVertexArray(); gl.bindVertexArray(vao.b); buf(new Float32Array(V)); at(0, 3, 44, 0); at(1, 3, 44, 12); at(2, 2, 44, 24); at(3, 3, 44, 32);
  vao.l = gl.createVertexArray(); gl.bindVertexArray(vao.l); buf(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])); at(0, 2, 0, 0); buf(new Float32Array(L)); at(1, 3, 32, 0, 1); at(2, 3, 32, 12, 1); at(3, 2, 32, 24, 1);
  const N = 420, P = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) P[i] = rnd(); vao.p = gl.createVertexArray(); gl.bindVertexArray(vao.p); buf(P); at(0, 4, 0, 0); vao.n = N;
  vao.e = gl.createVertexArray();
  { const D = new Float32Array(PLACE.length * 12); PLACE.forEach((p, i) => { const post = p.n < 0, t = post ? [0, 0, 1, 1, -1.7, 0, 3.4, p.k] : PL[p.n], k = post ? 1 : p.k, f = p.f < 0; D.set([p.x, p.z, p.kind, rnd() * 9, (f ? -t[4] - t[6] : t[4]) * k, t[5] * k, t[6] * k, t[7] * k, f ? t[0] + t[2] : t[0], t[1], f ? -t[2] : t[2], t[3]], i * 12); });
    vao.k = gl.createVertexArray(); gl.bindVertexArray(vao.k); buf(D); for (let i = 0; i < 3; i++) at(i, 4, 48, i * 16, 1); }
  gl.bindVertexArray(null);
  tex.lm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.lm); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, LMW, LMH, 0, gl.RED, gl.UNSIGNED_BYTE, lmB);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  tex.k = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.k); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  W = 0; size(); made++; loadImages();
}
// soft light of every window on the wall around it
(function kernels() {
  lmKernels = WIN.map(w => { const o = [], X0 = w.x0 / 2000 * LMW, X1 = w.x1 / 2000 * LMW, Y0 = w.Y0 / 424 * LMH, Y1 = w.Y1 / 424 * LMH;
    for (let y = Math.max(0, Math.floor(Y0 - 9)); y < Math.min(LMH, Y1 + 10); y++) for (let x = Math.max(0, Math.floor(X0 - 9)); x < Math.min(LMW, X1 + 9); x++) {
      const dx = Math.max(X0 - x - .5, x + .5 - X1, 0), dy = Math.max(Y0 - y - .5, (y + .5 - Y1) * .8, 0), v = Math.exp(-(dx * dx + dy * dy) / 10); if (v > .004) o.push((LMH - 1 - y) * LMW + x, v); } return o; });
})();
// The pictures are decoded beside the page and go to the graphics card in strips, one a frame: one of them whole would hold the page up.
// A phone shows the building some 700 pixels wide: it takes them at half the size (…-m.webp)
const lite = Math.min(screen.width, screen.height) < 600, turn = () => new Promise(requestAnimationFrame);
let queue = Promise.resolve(), made = 0;
function loadImages() {
  const m = made;
  FILES.forEach((f, i) => {
    const url = BASE + (lite && i !== 3 ? f.replace(".", "-m.") : f) + (section.hasAttribute("data-fx-debug") ? "?" + Date.now() : "");
    const old = () => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async"; im.onerror = no; im.onload = () => { const go = () => ok(im); im.decode ? im.decode().then(go, go) : go(); }; im.src = url; });
    new Promise(ok => ok(fetch(url))).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" })).catch(old)
      .then(im => { queue = queue.then(() => upload(im, i, m)).catch(() => {}); }, () => {});
  });
}
async function upload(im, i, m) {
  const w = im.width, h = im.height, n = im.close ? Math.ceil(w * h / 6e5) : 1, s = Math.ceil(h / n), gone = () => dead || m !== made || gl.isContextLost(), P = gl.TEXTURE_2D; let t = null;
  for (let y = 0; y < h; y += s) {
    await turn(); if (gone()) return;
    if (!t) { t = gl.createTexture(); gl.bindTexture(P, t); gl.texStorage2D(P, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h); }
    gl.bindTexture(P, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(P, 0, 0, y, w, Math.min(s, h - y), gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }
  gl.generateMipmap(P); gl.texParameteri(P, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(P, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(P, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(P, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  tex.m[i] = t; if (im.close) im.close();
}

// ------------------------------------------------------------------------------------------------ size + camera
const DIST = 1750, DOLLY = .055; let rise = 0, ground = 0;
function size() {
  cw = section.clientWidth || 1; ch = section.clientHeight || 1; dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * quality);
  const w = Math.round(cw * dpr), h = Math.round(ch * dpr);
  small = cw <= 900; const air = ruler.offsetHeight, rest = ch - air; unit = Math.min((ruler.offsetWidth || cw * .84) / 2000, .62 * rest / 424) / (1 + DOLLY);       // css px per elevation unit: the whole front, always, from edge to edge of the column once the light is on
  ground = air + rest * (small ? .74 : .79); rise = (ground - ch / 2) / unit;      // the ground, in units under the middle of the window
  if (w === W && h === H && fb.main) return;
  W = w; H = h; canvas.width = W; canvas.height = H;
  [fb.main, fb.res, ...(fb.bl || []), fb.a, fb.b].forEach(drop);
  const ok = hdr && gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), s = Math.min(4, hdr ? (ok && ok[0]) || 0 : gl.getParameter(gl.MAX_SAMPLES) || 0), m = { f: gl.createFramebuffer(), rc: gl.createRenderbuffer(), rd: gl.createRenderbuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, m.f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, m.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, hdr ? gl.RGBA16F : gl.RGBA8, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, m.rc);
  gl.bindRenderbuffer(gl.RENDERBUFFER, m.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, m.rd);
  fb.main = m; fb.res = target(W, H);
  fb.bl = []; let bw = W, bh = H; for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); fb.bl.push(target(bw, bh)); }
  contentW = clamp(Math.round(unit * 2000 * dpr * 1.08 / 8) * 8, 1024, 2560); contentH = Math.round(contentW * .212 / 2) * 2;
  fb.a = target(contentW, contentH, true); fb.b = target(contentW, contentH, true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const VP = new Float32Array(16); let view = null;
function lens(v) {   // test only: the camera of a site photograph [f cx cy rx ry rz tx ty tz], w, h
  const [f, cx, cy, rx, ry, rz, tx, ty, tz] = v.p, C = Math.cos, S = Math.sin, mul = (a, b) => a.map(r => b[0].map((_, j) => r.reduce((t, q, k) => t + q * b[k][j], 0)));
  const M = mul(mul([[C(rz), -S(rz), 0], [S(rz), C(rz), 0], [0, 0, 1]], [[1, 0, 0], [0, C(rx), -S(rx)], [0, S(rx), C(rx)]]), [[C(ry), 0, S(ry)], [0, 1, 0], [-S(ry), 0, C(ry)]]), T = M.map(r => -(r[0] * tx + r[1] * ty + r[2] * tz));
  const n = 40, F = 6000, a = 2 * f / v.w, b = 2 * f / v.h, c = 1 - 2 * cx / v.w, d = 2 * cy / v.h - 1, e = -(F + n) / (F - n), g = -2 * F * n / (F - n), R = [...M.map((r, i) => [...r, T[i]])], w = R[2].map(q => -q);
  const row = [R[0].map((q, i) => a * q + c * R[2][i]), R[1].map((q, i) => b * q + d * R[2][i]), R[2].map((q, i) => e * q + (i === 3 ? g : 0)), w];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) VP[i * 4 + j] = row[j][i];
  view = { ex: tx, ey: ty, ez: tz, hw: 1000, hh: 400, cx: 0, cy: 0, s: 0, c: 1, px: 0, camx: tx, D: tz, right: M[0] };
}
function camera() {
  if (size.lens) return lens(size.lens);
  // lens-shift frustum: the wing plane (z = 0) keeps its place and scale, everything else slides by its depth
  // leaning in: larger around the finger, what lies under it stays there
  const near = cw < 600 ? 1.05 : small ? .55 : .25, high = clamp((ch * .95 - ground) / unit / near, 120, 330);      // not so high that the foot of the house leaves the picture
  const zoom = 1 + cam.lean * near, z0 = 1 + dolly + cam.z, keep = 1 - 1 / zoom, w0 = cw / unit * .5 / z0, h0 = ch / unit * .5 / z0, y0 = rise;
  const hw = w0 / zoom, hh = h0 / zoom, cx = clamp(cam.nx * w0, -940, 940) * keep, cy = y0 + (clamp(y0 + cam.ny * h0, 120, high) - y0) * keep, ex = cam.x, ey = cam.y, D = DIST;
  const n = 200, f = 4200, k = n / D, l = (cx - hw - ex) * k, r = (cx + hw - ex) * k, b = (cy - hh - ey) * k, t = (cy + hh - ey) * k;
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), px = 0;
  // view = T(-e) · R(yaw)
  const m = [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, px - c * px - ex, -ey, s * px - D, 1];
  const p = [2 * n / (r - l), 0, 0, 0, 0, 2 * n / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let v = 0; for (let q = 0; q < 4; q++) v += p[q * 4 + j] * m[i * 4 + q]; VP[i * 4 + j] = v; }
  // eye in building space
  const vx = ex - px, vz = D; view = { zoom, ex: px + c * vx - s * vz, ey, ez: s * vx + c * vz, hw, hh, cx, cy, s, c, px, camx: ex, D, right: [c, 0, s] };
}
function pick(x, y) {   // css px → point on the facade (elevation units), tower and porch planes first
  const v = view; if (!v) return { x: 1000, y: 212, z: 0 };
  const nx = v.cx + (x / cw * 2 - 1) * v.hw, ny = v.cy + (1 - y / ch * 2) * v.hh;      // on the un-yawed z=0 plane
  const back = (X, Z) => [v.px + v.c * (X - v.px) - v.s * Z, v.s * (X - v.px) + v.c * Z];
  const q = back(nx, 0), E = [v.ex, v.ey, v.ez], d = [q[0] - E[0], ny - E[1], q[1] - E[2]];
  const at = z => { const t = (z - E[2]) / d[2]; return [E[0] + d[0] * t, E[1] + d[1] * t]; };
  let p = at(Z.porch); if (Math.abs(p[0]) < 102 && p[1] < 134 && p[1] > -6) return { x: p[0] + 1000, y: 424 - p[1], z: Z.porch };
  p = at(Z.tower); if (Math.abs(p[0]) < 190 && p[1] < 426) return { x: p[0] + 1000, y: 424 - p[1], z: Z.tower };
  p = at(0); return { x: p[0] + 1000, y: 424 - p[1], z: 0 };
}
const project = (x, y, z) => { const a = VP, w = a[3] * x + a[7] * y + a[11] * z + a[15]; return [(a[0] * x + a[4] * y + a[8] * z + a[12]) / w * .5 + .5, (a[1] * x + a[5] * y + a[9] * z + a[13]) / w * .5 + .5]; };

// ------------------------------------------------------------------------------------------------ the show
const LAST = 6, DUR = [6.5, 13, 13, 12, 13.5, 15.5, 14], FIRST = 3.2;      // FIRST: the first time the drawing stands only until it is complete, then the light comes
function go(scene, x, y, byUser) {
  if (scene > 1 && scene < 5 && !tex.m[scene - 2]) scene = 5;      // photographs still loading: the live scenes can always play
  if (show.next >= 0) {                                 // pressed again mid-flood: what is already there wins
    if (show.R > 620) settle(); else if (byUser) { show.seed = [x, y]; show.R = 0; show.next = scene; show.tNext = 0; return; } else return;
  }
  show.begun = true; show.next = scene; show.tNext = reduce ? 4 : 0; show.R = 0.01; show.seed = [clamp(x, 0, 2000), clamp(y, 0, 424)]; show.age = 0;
  if (scene === 5) { BU.forEach(b => { b.t = -1; }); fT = -1; if (byUser) fireAt(show.seed[0], clamp(show.seed[1], 70, 300), 200, 0, 20, 5.4, PINK); }
}
function settle() { show.cur = show.next; show.tCur = show.tNext; show.next = -1; show.R = 0; show.age = 0; const t = fb.a; fb.a = fb.b; fb.b = t; }
const following = () => { const c = show.next >= 0 ? show.next : show.cur; return c >= LAST ? 1 : c + 1; };
function press(x, y) { go(following(), x, y, true); ptr.last = now; }
const ASEED = [[1000, 200], [60, 300], [1000, 30], [1930, 80], [420, 380], [1000, 400], [1560, 120]]; let ai = 0;

// ------------------------------------------------------------------------------------------------ frame
function update(dt) {
  if (introT < 0) introT = 0; introT += dt;
  // --- pointer, camera
  ptr.in = mix(ptr.in || 0, ptr.inside && ptr.has ? 1 : 0, 1 - Math.exp(-dt * 5));
  let tx = 0, ty = 150, tz = 0, src = 0; const E = window.Eye;      // src: who moves the view. 0 is nobody
  if (E && E.live) { tx = E.x * DIST * 1.6; ty = 150 + E.y * DIST * 1.6; tz = clamp((1 - E.z) * .16, -.03, .05); src = -1; }        // the head itself, as in the anamorphic original
  else if (ptr.has && now - ptr.last < 9 && ptr.type === "mouse") { tx = (ptr.x / cw * 2 - 1) * 760; ty = mix(300, 70, clamp(ptr.y / ch, 0, 1)); if (ptr.away) { ptr.away = false; ptr.turn++; } src = ptr.turn; }
  else { ptr.away = true; if (!reduce) { tx = Math.sin(now * .17) * 440 + Math.sin(now * .071 + 2) * 90; ty = 150 + Math.sin(now * .11 + 1) * 45; } }
  // a finger: the view goes with it at once, and when it has let go drifts back into its own slow walk
  const touch = ptr.down && ptr.type !== "mouse"; if (touch) { ptr.held += dt; ptr.last = now; } const grip = touch && (ptr.moved || ptr.held > .32) && !(E && E.live);
  if (grip) { tx = (ptr.x / cw * 2 - 1) * 620; ty = mix(260, 90, clamp(ptr.y / ch, 0, 1)); if (!ptr.wasGrip) ptr.turn++; src = ptr.turn; } ptr.wasGrip = grip;
  if (reduce && !(E && E.live)) { tx *= .35; ty = 150; }
  { const om = 2 / (grip ? .55 : 1.3), e = Math.exp(-om * dt), d = cam.lean - (grip ? 1 : 0), q = (cam.vl + om * d) * dt; cam.lean = (grip ? 1 : 0) + (d + q) * e; cam.vl = (cam.vl - om * q) * e; if (!grip && cam.lean < 1e-4) cam.lean = 0; }
  if (grip) { const k = cam.lean < .02 ? 1 : 1 - Math.exp(-dt / .05); cam.nx = mix(cam.nx, clamp(ptr.x / cw * 2 - 1, -1, 1), k); cam.ny = mix(cam.ny, clamp(1 - ptr.y / ch * 2, -1, 1), k); }
  tx = 780 * Math.tanh(tx / 780); ty = clamp(ty, 60, 330);
  // hand and head are obeyed at once (the head comes already steadied from eye.js); what is left of the old place fades meanwhile, so that a change of hands never jumps
  const pull = (s, to, tau) => { const om = 2 / tau, e = Math.exp(-om * dt), d = s[0] - to, q = (s[1] + om * d) * dt; s[0] = to + (d + q) * e; s[1] = (s[1] - om * q) * e; }, turned = src !== cam.src; cam.src = src;
  for (const [p, to] of [["x", tx], ["y", ty], ["z", tz]]) {
    const b = cam.b[p], o = cam.o[p]; if (turned) { const v = b[1] + o[1]; if (src) { o[0] = cam[p] - to; o[1] = v; b[0] = to; b[1] = 0; } else { b[0] = cam[p]; b[1] = v; o[0] = o[1] = 0; } }
    if (src < 0) { b[1] = (to - b[0]) / dt; b[0] = to; } else pull(b, to, src ? .06 : 1.2); pull(o, 0, .22); cam[p] = b[0] + o[0];
  }
  cam.yaw = -cam.x / 760 * (small ? .11 : .085);
  const onAir = show.next > 0 ? Math.max(show.cur > 0 ? 1 : 0, smooth(0, 900, show.R)) : show.next === 0 ? 1 - smooth(200, 1500, show.R) : show.cur > 0 ? 1 : 0;
  show.air = mix(show.air || 0, onAir, 1 - Math.exp(-dt * 3)); dolly = DOLLY * smooth(0, 1, show.air);
  if (tex.m[4]) placeT += dt; show.place = smooth(.2, 3, Math.min(placeT, introT - .8));      // the garden comes out of the dark after the drawing
  camera();
  if (ptr.has) { const p = pick(ptr.x, ptr.y); const kk = 1 - Math.exp(-dt * 30); ptr.wx = mix(ptr.wx, p.x, kk); ptr.wy = mix(ptr.wy, p.y, kk); ptr.wz = p.z; ptr.over = p.x > -40 && p.x < 2040 && p.y > -30 && p.y < 450; }
  // --- windows
  let dirty = false; const idle = now - ptr.last;
  if (show.cur === 0 && show.next < 0 && idle > (show.begun ? 2.2 : 1) && introT > 1.5 && !ptr.down) { idleT -= dt; if (idleT <= 0) { const i = 1 + Math.floor(Math.random() * NW); want[i] = 1; hold[i] = 1.6 + Math.random() * 2.4; idleT = .28 + Math.random() * .5; } }
  for (let i = 1; i <= NW; i++) {
    const w = WIN[i - 1];
    if (ptr.in > .3 && ptr.inside && now - ptr.last < 6) { const dx = Math.max(w.x0 - ptr.wx, ptr.wx - w.x1, 0), dy = Math.max(w.Y0 - ptr.wy, ptr.wy - w.Y1, 0), d = Math.hypot(dx, dy); if (d < (small ? ptr.type === "mouse" ? 110 : 140 : 58)) { if (hold[i] <= 0 && glow[i] < .1) hold[i] = -d * .004 - .0001; want[i] = 1; w.at = now; } }
    if (want[i] > 0 && w.at !== undefined && now - w.at > .7 && hold[i] <= 0) want[i] = 0;
    if (w.at === undefined || now - w.at > .7) { if (hold[i] > 0) { hold[i] -= dt; if (hold[i] <= 0) want[i] = 0; } }
    const g0 = glow[i]; if (want[i] > 0) { hold[i] < 0 ? hold[i] = Math.min(0, hold[i] + dt) : 0; if (hold[i] >= 0) glow[i] += (1 - glow[i]) * (1 - Math.exp(-dt * 8)); } else glow[i] *= Math.exp(-dt * .62);
    if (glow[i] < .004) glow[i] = 0; if (Math.abs(glow[i] - g0) > 1e-4) dirty = true;
  }
  if (dirty) { lmF.fill(0); for (let i = 0; i < NW; i++) { const g = glow[i + 1]; if (g > 0) { const k = lmKernels[i]; for (let j = 0; j < k.length; j += 2) lmF[k[j]] += k[j + 1] * g; } } for (let i = 0; i < lmF.length; i++) lmB[i] = Math.min(255, lmF[i] * 190); gl.bindTexture(gl.TEXTURE_2D, tex.lm); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LMW, LMH, gl.RED, gl.UNSIGNED_BYTE, lmB); }
  // --- show
  const sdt = reduce ? dt * .3 : dt; show.tCur += sdt; show.age += dt;
  if (show.next >= 0) {
    show.tNext += sdt; const p = show.age / (reduce ? .9 : 3.6); show.R = reduce ? p * 2600 : 40 * p + 2500 * Math.pow(p, 1.75);
    if (show.R > 2560) settle();
  } else if (!reduce) {
    const c = show.cur;
    if (c ? show.age > DUR[c] : show.begun ? show.age > DUR[0] && (idle > 5 || !ptr.has) : introT > FIRST && (idle > 1.5 || introT > 9)) { const s = ASEED[ai++ % ASEED.length]; go(c >= LAST ? 0 : c + 1, s[0], s[1]); }
  }
  const t5 = show.cur === LAST ? show.tCur : show.next === LAST ? show.tNext : 0;
  show.up = show.cur === LAST ? smooth(9, 17, t5) : 0;
  show.lift = mix(show.lift, show.next === LAST || show.cur === LAST ? show.up : 0, 1 - Math.exp(-dt * .9));
  stepScenes(sdt, show.cur === 5 || show.next === 5 ? 1 : -1);
}
function content(target, scene, t) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h);
  let u = use(pr.s[scene - 1]); bindT(0, scene > 1 && scene < 5 ? tex.m[scene - 2] || tex.k : tex.k); bindT(1, tex.m[3] || tex.k); const px = 2000 / target.w;
  u.uTex && gl.uniform1i(u.uTex, 0); u.uMk && gl.uniform1i(u.uMk, 1); gl.uniform1f(u.uT, t); u.uPx && gl.uniform1f(u.uPx, px); u.uLow && gl.uniform1f(u.uLow, show.up || 0);
  if (scene === 1) { gl.uniform4f(u.uLa, 1010 - 330 * (1 - Math.cos(t * .19)), 262 + 14 * Math.sin(t * .23), .72, 900); gl.uniform4f(u.uLb, 2330 - 420 * (1 - Math.cos(t * .15)), 250, 1, 760); }
  if (scene === 2) { gl.uniform4fv(u.uFa, fa); gl.uniform4fv(u.uFb, fb4); }
  if (scene === 5) { gl.uniform4fv(u.uBa, ba); gl.uniform4fv(u.uBb, bb); }
  gl.bindVertexArray(vao.f); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (scene >= 5) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vao.e);
    if (scene === 5) { u = use(pr.r); gl.uniform1f(u.uPx, px); for (const b of BU) if (b.t >= 0) { gl.uniform4f(u.uB, b.x, b.y, b.t, b.r); gl.uniform4f(u.uK, b.k, b.n, b.s, b.life); gl.uniform3f(u.uC0, ...b.c0); gl.uniform3f(u.uC1, ...b.c1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (SEG + 1), b.n); } }
    if (scene === 5) { u = use(pr.em); gl.uniform1i(u.uMk, 1); gl.uniform1f(u.uT, t); gl.uniform1f(u.uPx, px); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao.f); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(vao.e); gl.blendFunc(gl.ONE, gl.ONE); }
    u = use(pr.q); gl.uniform1f(u.uT, t); gl.uniform1f(u.uPx, px); gl.uniform1f(u.uLow, show.up || 0); gl.uniform1f(u.uMode, scene === 5 ? 1 : 0); gl.uniform4fv(u.uBa, ba); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, scene === 5 ? 420 : 3400);
    gl.disable(gl.BLEND);
  }
  gl.bindTexture(gl.TEXTURE_2D, target.t); gl.generateMipmap(gl.TEXTURE_2D);
}
function render() {
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  if (show.cur > 0) content(fb.a, show.cur, show.tCur);
  if (show.next > 0) content(fb.b, show.next, show.tNext);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb.main.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  let u = use(pr.sky); const roof = [[165, -.62], [340, -.5], [508, -.2], [675, -.42], [870, .16], [1130, -.16], [1338, .12], [1478, .5], [1665, .34]], bm = new Float32Array(36);
  roof.forEach((r, i) => { const tw = i === 4 || i === 5, p = project(r[0] - 1000, tw ? 424 : 384.5, tw ? 40 : -20); bm.set([p[0] * W, p[1] * H, -r[1] * .95 + (reduce ? 0 : Math.sin(now * .13 + i * 1.7) * .13), tw ? .0 : 1], i * 4); });
  gl.uniform2f(u.uRes, W, H); gl.uniform4fv(u.uBm, bm); gl.uniform1f(u.uBI, show.air || 0); gl.uniform1f(u.uTime, now % 600); gl.uniform1f(u.uUnit, unit * dpr * (view.zoom || 1));
  gl.bindVertexArray(vao.f); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
  // building
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
  u = use(pr.b); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1fv(u.uG, glow); bindT(0, fb.a.t); bindT(1, fb.b.t); bindT(2, tex.lm); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uLM, 2); bindT(3, tex.m[3] || tex.k); gl.uniform1i(u.uMk, 3); gl.uniform1f(u.uAir, show.air || 0);
  gl.uniform1f(u.uMixA, show.cur > 0 ? 1 : 0); gl.uniform1f(u.uMixB, show.next > 0 ? 1 : 0); gl.uniform3f(u.uCam, view.ex, view.ey, view.ez);
  const pin = (ptr.in || 0) * (show.air > .5 ? .5 : 1); const pt = [ptr.wx - 1000, 424 - ptr.wy, (ptr.wz || 0) + 60];
  gl.uniform3f(u.uPt, ...pt); gl.uniform1f(u.uIn, pin); gl.uniform3f(u.uSeed, show.seed[0], show.seed[1], 0); gl.uniform1f(u.uR, show.next >= 0 ? show.R : 0);
  gl.bindVertexArray(vao.b); gl.drawArrays(gl.TRIANGLES, 0, V.length / 11 - (size.lens && view.ey < 0 ? 6 : 0)); gl.disable(gl.POLYGON_OFFSET_FILL);
  // lines
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
  u = use(pr.l); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uWd, Math.max(1, dpr * .62)); gl.uniform1f(u.uDraw, reduce ? 2 : clamp(introT / 2.7, 0, 2)); gl.uniform1f(u.uLine, 1);
  gl.uniform1f(u.uOnA, show.cur > 0 ? 1 : 0); gl.uniform1f(u.uOnB, show.next > 0 ? 1 : 0); gl.uniform3f(u.uSeed, show.seed[0], show.seed[1], 0); gl.uniform1f(u.uR, show.next >= 0 ? show.R : 0); gl.uniform3f(u.uPt, ...pt); gl.uniform1f(u.uIn, pin); gl.uniform3f(u.uTint, ...TINT[Math.max(0, show.next)]);
  gl.bindVertexArray(vao.l); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines);
  if (show.lift > .01 && !reduce) { u = use(pr.pt); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uLift, show.lift); gl.uniform1f(u.uTime, now % 900); gl.uniform1f(u.uPS, dpr * clamp(unit * 1.9, .7, 1.3)); gl.bindVertexArray(vao.p); gl.drawArrays(gl.POINTS, 0, vao.n); }
  // what stands in front, back to front
  if (tex.m[4]) { u = use(pr.k); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uRight, ...view.right); bindT(0, fb.a.t); bindT(1, fb.b.t); bindT(2, tex.lm); bindT(3, tex.m[4]);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uLM, 2); gl.uniform1i(u.uPl, 3); gl.uniform1f(u.uMixA, show.cur > 0 ? 1 : 0); gl.uniform1f(u.uMixB, show.next > 0 ? 1 : 0); gl.uniform1f(u.uShow, show.place); gl.uniform1f(u.uCrowd, size.lens ? 0 : 1); gl.uniform1f(u.uTime, now % 600);
    gl.uniform3f(u.uSeed, show.seed[0], show.seed[1], 0); gl.uniform1f(u.uR, show.next >= 0 ? show.R : 0); gl.bindVertexArray(vao.k); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, PLACE.length); }
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
  // resolve, bloom, tone
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb.main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.res.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindVertexArray(vao.f); u = use(pr.dn); gl.uniform1i(u.s, 0); let src = fb.res;
  fb.bl.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bindT(0, src.t); gl.uniform2f(u.t, 1 / src.w, 1 / src.h); gl.uniform1f(u.uPre, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b; });
  u = use(pr.up); gl.uniform1i(u.s, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = fb.bl.length - 1; i > 0; i--) { const a = fb.bl[i], b = fb.bl[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bindT(0, a.t); gl.uniform2f(u.t, 1 / a.w, 1 / a.h); gl.uniform1f(u.k, .82); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  u = use(pr.tn); bindT(0, fb.res.t); bindT(1, fb.bl[0].t); gl.uniform1i(u.s, 0); gl.uniform1i(u.b, 1); gl.uniform1f(u.uTime, now % 100); gl.uniform1f(u.uBl, .065); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
let warmI = 0, lost = false, ksp = null, opened = false, waited = 0;
const done = o => o.ok || gl.getProgramParameter(o.p, ksp.COMPLETION_STATUS_KHR);
function frame(t) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const raw = t - prevT, dt = Math.min(1 / 30, Math.max(.001, raw / 1000)); prevT = t; now += dt;
  // the programs are made beside the page; the first picture waits for the ones it needs (a black night until then)
  if (!opened) { if (ksp && (waited += Math.min(raw, 100)) < 5000 && ![pr.b, pr.l, pr.sky, pr.k, pr.dn, pr.up, pr.tn].every(done)) return; opened = true; }
  // weak GPU: fewer pixels, same picture. If that does not help (a phone in low power mode simply runs at 30) it gets them back
  if (raw < 200 && gov >= 0) { slow = mix(slow, raw, .03); if (++since > 80 && slow > 27 && quality > .55 && now > 2) { if (gov && slow > gov * .9) { quality = 1; gov = -1; } else { gov = slow; quality *= .8; } since = 0; size(); } }
  if (still) { still.remove(); still = null; canvas.style.visibility = ""; }
  if (warmI < 6 && (!ksp || done(pr.s[warmI]) && done(pr.r) && done(pr.em) && done(pr.q)) && show.next < 0 && introT > .5 + warmI * .3) { warmI++; const b = BU[0], keep = b.t; if (warmI === 5 && keep < 0) b.t = .8; content(fb.b, warmI, 1); b.t = keep; }   // every scene is drawn once, unseen, so none has to be prepared when it is called
  try { update(dt); render(); } catch (e) { console.error("[fx] light and night:", e); stop(); fallback(); return; }
  section.classList.toggle("lnf-on", !!(ptr.has && ptr.over));
}
function start() { if (running || dead || lost || !booted || !visible || document.hidden) return; running = true; prevT = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); }

// ------------------------------------------------------------------------------------------------ input
const at = e => { const r = section.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
section.addEventListener("pointerenter", e => { if (!e.isPrimary) return; at(e); ptr.type = e.pointerType; ptr.inside = 1; if (!ptr.has && view) { const p = pick(ptr.x, ptr.y); ptr.wx = p.x; ptr.wy = p.y; } ptr.has = true; ptr.last = now; });
section.addEventListener("pointermove", e => {
  if (!e.isPrimary || (ptr.down && e.pointerId !== ptr.pid)) return;      // a second finger changes nothing
  at(e); ptr.type = e.pointerType; ptr.has = true; ptr.inside = 1; ptr.last = now;
  if (ptr.down && e.pointerId === ptr.pid) {
    const dx = Math.abs(ptr.x - ptr.sx), dy = Math.abs(ptr.y - ptr.sy); if (e.pointerType === "mouse" ? Math.hypot(dx, dy) > 9 : dx > 9 && dx > dy) ptr.moved = true;      // up and down belongs to the page
    if (e.pointerType !== "mouse" && ptr.moved) section.classList.add("lnf-drag");      // a finger drawn across turns the view, as the pointer does
  }
  ptr.t = e.timeStamp;
}, { passive: true });
section.addEventListener("pointerdown", e => { if (e.button || !e.isPrimary) return; at(e); ptr.type = e.pointerType; ptr.has = true; ptr.inside = 1; ptr.down = true; ptr.moved = false; ptr.sx = ptr.x; ptr.sy = ptr.y; ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.pid = e.pointerId; ptr.held = 0; ptr.t0 = ptr.t = e.timeStamp; ptr.last = now; if (view) { const p = pick(ptr.x, ptr.y); ptr.wx = p.x; ptr.wy = p.y; } });
const up = e => { if (!ptr.down || e.pointerId !== ptr.pid) return; ptr.down = false; section.classList.remove("lnf-drag"); if (e.type === "pointerup" && !ptr.moved && booted && !dead && (e.pointerType === "mouse" ? e.timeStamp - ptr.t0 < 900 : ptr.held <= .45 && Math.hypot(e.clientX - ptr.cx, e.clientY - ptr.cy) < 14)) { at(e); const p = pick(ptr.x, ptr.y); press(p.x, p.y); } if (e.pointerType !== "mouse") ptr.inside = 0; ptr.last = now; };
window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
section.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { ptr.inside = 0; ptr.last = Math.min(ptr.last, now - 2); } });
section.addEventListener("keydown", e => {
  if (e.target !== section || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat && booted && !dead) press(1000, 210); }
});

// ------------------------------------------------------------------------------------------------ boot (only when the section comes near)
function boot() {
  if (booted || dead) return;
  gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!gl) { fallback(); return; }
  try { setup(); } catch (e) { console.error("[fx] light and night:", e); fallback(); return; }
  booted = true; start(); if (window.Eye) window.Eye.attach(section);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; stop(); canvas.style.visibility = "hidden"; photo(); giveUp(); });
  canvas.addEventListener("webglcontextrestored", () => { try { lost = false; warmI = 0; opened = false; waited = 0; setup(); start(); } catch (e) { fallback(); } });
  new ResizeObserver(() => { if (!gl.isContextLost() && !dead) { const w = W, h = H; size(); if ((w !== W || h !== H) && view && opened) { camera(); render(); } } }).observe(section);
}
function giveUp() { setTimeout(() => { if (lost && !dead) document.hidden ? giveUp() : fallback(); }, 5000); }      // the picture did not come back: the still takes its place
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "80% 0px", boot);
new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; visible ? start() : stop(); }, { threshold: 0.02 }).observe(section);
document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());

// test hook, only when the page asks for it
if (section.hasAttribute("data-fx-debug")) window.__lnf = { show, ptr, cam, glow, go, press, settle, size, BU, PLACE, tex, pr, WIN, stop, start, step(dt, n) { for (let i = 0; i < (n || 1); i++) { now += dt; update(dt); } render(); }, get state() { return { W, H, contentW, contentH, hdr, unit, small, running }; } };
})();
