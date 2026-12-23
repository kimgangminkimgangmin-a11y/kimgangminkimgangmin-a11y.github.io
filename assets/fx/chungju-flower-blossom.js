/*
  충주본색 x 청춘만발 — section fx: "Sheer Layers"

  The installation hung many strips of sheer voile at different depths in a dark room and threw ONE
  projected image across all of them. Each strip catches part of the light and lets the rest through,
  so the picture breaks into layers: the front strip shows it brightly, the strips behind show it again,
  fainter and a little offset (the projector does not stand where your eye is).
  The pointer is your hand walking through the curtains: strips near it sway and part like cloth,
  while the projection stays fixed in space, so the image slides across the moving fabric.

  Raw WebGL2, no deps:
    · CPU Verlet cloth: 12 strips × 8×28 particles, rod-pinned, strain-limited (no rubber), hand = sphere that carries air with it;
      drawn as a cubic spline surface through the particles, so neither the folds nor the shadows have corners
    · projector pass: per-layer transmission maps (texture array) rendered from the projector,
      so every strip is lit only by the light the strips in front of it let through
    · eye pass: back wall, then strips back-to-front with premultiplied translucency (linear HDR target)
      shading = projector uv sample × transmission × analytic pleats × uneven threads × hem/selvedge
    · composite: filmic tone curve, vignette (darkens only), 1/255 dither. Nothing is blurred.

  Contract: <section class="fx" id="fx" data-imgs='["…"]'> → this script fills it (the picture named there stands in where there is no WebGL).
  Click / tap switches the projected source.
*/
(() => {
"use strict";
const section = document.querySelector("section.fx[data-imgs]") || document.querySelector("section.fx[data-img]") || document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";
const BASE = new URL("chungju-flower-blossom/", (document.currentScript && document.currentScript.src) || location.href).href;
const SMALL = matchMedia("(max-width:900px),(pointer:coarse) and (max-height:560px)").matches;      // a phone, upright or on its side

let URLS = [];
try { URLS = JSON.parse(section.dataset.imgs || "[]"); } catch (e) { URLS = []; }
if (!URLS.length && section.dataset.img) URLS = [section.dataset.img];
const STAND = URLS[1] || URLS[0];                     // a photograph of the curtains, for where there is no WebGL (the first one shows the booth)

// ---------------------------------------------------------------- the projected pictures, in the order they appear
// file: in content/fx/chungju-flower-blossom/ (with -s: the same picture at 1200 px, for small screens)
// crop: region of the picture that is projected (uv, top-left origin, [x0, y0, x1, y1]); gain: brightness, so that they read at the same exposure
// fit: 0 = contain in the projector frame, 1 = cover; zoom > 1 pushes in; focus = crop-space centre
// mono / contrast: shown as ink on paper; feather: the content fades to projector black over this much of the crop at its edges
const SOURCES = [
  { key: "ink pine", file: "flowers/pine",    crop: [0, 0, 1, 1], gain: .54, fit: .15, zoom: 1, focus: [.5, .5], feather: .03, mono: 1, contrast: 1.15 },      // taken from the artist's own film of the room (A011), without the mesh and the glints of the projector
  { key: "poppy",    file: "flowers/poppy",   crop: [.03, 0, .97, 1], gain: 1.1, fit: 0, zoom: .87, focus: [.5, .5], feather: .02, mono: 0, contrast: 1 },
  { key: "anemone",  file: "flowers/anemone-blue", crop: [.03, 0, .97, 1], gain: 1, fit: 0, zoom: .87, focus: [.5, .5], feather: .02, mono: 0, contrast: 1 },
];
const urlOf = S => S.url || BASE + S.file + (SMALL ? "-s.webp" : ".webp");

// ---------------------------------------------------------------- the room (world units ≈ metres)
// strips: x centre, width, hem height (bottom edge). Index = depth order, front (0) → back.
const PANELS = [
  [-1.55, .62, -.92], [ .38, .50, -.80], [-.58, .70, -1.00], [1.46, .66, -.86],
  [-1.98, .56, -.74], [ .96, .58, -1.06], [-.06, .62, -.84], [2.16, .72, -.98],
  [-1.20, .66, -.90], [ .62, .56, -.78], [-2.52, .80, -1.04], [1.66, .76, -.94],
];
const NP = PANELS.length;
const DZ = .13;                       // spacing between curtain lines
const TOP = 4.0;                      // the rod, always above the frame (portrait included)
const WALL_Z = -2.3;                  // dark back wall catches what passes every strip
const EYE0 = [0, .05, 4.6], LOOK = [0, -.05, -.7];
const PJ = [.62, 1.05, 7.4], PJ_LOOK = [0, -.08, -.6];   // projector: behind / above the visitor, off the eye axis
const BASE_Y = [EYE0[1], LOOK[1], PJ[1], PJ_LOOK[1]];   // on tall screens the whole rig rises so the hems stay near the bottom edge
const C = 8, R = 28, VPP = C * R, NV = NP * VPP;         // cloth resolution per strip (the simulated points)
const HIGH = 2.6, RH = 8, rowT = (r, len) => r <= RH ? HIGH * r / RH : HIGH + (len - HIGH) * (r - RH) / (R - 1 - RH);   // rows lie wide apart up at the rod, close where they are seen
const GW = C + 2, GH = R + 2, MX = (C - 1) * (SMALL ? 2 : 3), MY = (R - 1) * (SMALL ? 3 : 4);       // the drawn surface: a cubic spline through the points, so nothing has corners
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer:coarse)").matches;

// state
let dpr = 1, W = 1, H = 1, cw = 0, ch = 0, asp = 1, tanH = .23;
let visible = false, running = false, raf = 0, prev = 0, lost = false, introStart = -1;
let progs = null, bufs = null, hdr = null, trans = null, texs = [], srcInfo = [];
let cur = 0, from = 0, mixT = 1, hasHDR = false, quality = 1, slow = 0, limit = .0215;
let VP = null, PVP = null, pAsp = 1.6;
const t0 = performance.now();

// ---------------------------------------------------------------- markup + scoped style
const css = `
.fx{cursor:crosshair;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;
    font-family:inherit;-webkit-font-smoothing:antialiased;color:#ECE6DC}
.fx .fx-cv,.fx .fx-img{position:absolute;inset:0;width:100%;height:100%;display:block}
.fx .fx-img{object-fit:cover}
.fx .fx-cv{opacity:0;transition:opacity .7s linear}
.fx .fx-cv.on{opacity:1}
#fx.fx:focus-visible{outline:none}
#fx.fx:focus-visible::after{content:"";position:absolute;inset:3px;border:1px solid var(--paper);pointer-events:none;z-index:2}      /* the canvas would cover an outline */
.fx .fx-cap{font-size:clamp(11px,.68vw,13px);font-weight:400;letter-spacing:.36em;text-transform:uppercase;color:#8F877B;
    line-height:2;font-variant-numeric:tabular-nums;white-space:nowrap}
.fx .fx-hud{position:absolute;bottom:clamp(18px,2.2vw,40px);pointer-events:none;z-index:1;
    transition:opacity 1.4s cubic-bezier(.19,1,.22,1)}
.fx .fx-hint{left:clamp(18px,2.2vw,40px)}
.fx .fx-hint.dim{opacity:.55}
.fx .fx-count{right:clamp(18px,2.2vw,40px);margin-right:-.36em}
.fx .fx-count b{font-weight:400;color:#ECE6DC}
@media (max-width:560px){ .fx .fx-count{bottom:auto;top:clamp(18px,2.2vw,40px)} }
@media (max-width:900px),(pointer:coarse) and (max-height:560px){ #fx.fx{height:120vw;height:min(120vw,100svh);min-height:0} #fx .fx-img{object-fit:contain} }      /* small screens: a curtain as tall as the picture on it */
`;
const style = document.createElement("style");
style.textContent = css;
section.appendChild(style);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

function fallback(){
  section.querySelectorAll(".fx-cv,.fx-hud,.eye-b").forEach(n => n.remove());
  if (section.querySelector(".fx-img") || !STAND) return;
  const img = el("img", "fx-img");
  img.src = STAND; img.alt = ""; img.decoding = "async"; img.loading = "lazy";
  section.appendChild(img);
}

const canvas = el("canvas", "fx-cv");
canvas.setAttribute("aria-hidden", "true");
section.appendChild(canvas);
let gl = null, life = 0;                                     // life: counts how often the context was taken away; work begun before that is dropped

const hint = el("div", "fx-hud fx-hint fx-cap", "Move through the curtains");
const count = el("div", "fx-hud fx-count fx-cap", "");
count.setAttribute("aria-hidden", "true");
section.append(hint, count);
function setCount(){
  const n = SOURCES.length;
  count.innerHTML = n > 1 ? `<b>${String(cur + 1).padStart(2, "0")}</b> / ${String(n).padStart(2, "0")}` : "";
}

// ---------------------------------------------------------------- small linear algebra (column-major)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function lookAt(e, c){
  const f = norm(sub(c, e)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f);
  return { m: [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1], f, s, u };
}
function persp(tY, a, n, fa){
  return [1 / (tY * a), 0, 0, 0, 0, 1 / tY, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
}
function mul(a, b){
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

// ---------------------------------------------------------------- cloth
const pos = new Float32Array(NV * 3), prv = new Float32Array(NV * 3), rst = new Float32Array(NV * 3);
const inv = new Float32Array(NV);                     // inverse mass (0 = pinned to the rod)
const grid = new Float32Array(NP * GW * GH * 4);       // the points with one more row and column around every strip: x y z and the drop t, in metres
const restDx = new Float32Array(NP), panelLen = new Float32Array(NP), panelZ = new Float32Array(NP), rowL = new Float32Array(NP * R);
const BEND = .22, SHEAR = .06;                         // how firmly the sheet resists being folded across, and being pulled askew
let cA, cB, cL, cK;                                    // distance constraints and how firmly each holds
{
  const A = [], B = [], L = [], K = [];
  const add = (a, b, k) => { A.push(a); B.push(b); K.push(k); L.push(Math.hypot(rst[a * 3] - rst[b * 3], rst[a * 3 + 1] - rst[b * 3 + 1], rst[a * 3 + 2] - rst[b * 3 + 2])); };
  for (let k = 0; k < NP; k++) {
    const [xc, w, hem] = PANELS[k];
    const z = -k * DZ, len = TOP - hem;
    panelZ[k] = z; panelLen[k] = len; restDx[k] = w / (C - 1);
    const ph = k * 2.39;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = k * VPP + r * C + c, s = c * restDx[k], t = rowT(r, len);
      // a gentle gathered wave across the width (the rod gathers the fabric), deepening toward the hem
      const wave = (.018 + .012 * (t / len)) * Math.sin(s * 2 * Math.PI / .34 + ph);
      rst[i * 3] = xc - w / 2 + s; rst[i * 3 + 1] = TOP - t; rst[i * 3 + 2] = z + wave;
      inv[i] = r === 0 ? 0 : 1; if (r && !c) rowL[k * R + r] = t - rowT(r - 1, len);
    }
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = k * VPP + r * C + c;
      if (c < C - 1) add(i, i + 1, 1);
      if (r < R - 1) add(i, i + C, 1);
      if (r < R - 2) add(i, i + 2 * C, .8);             // light bending stiffness along the drop
      if (c < C - 2) add(i, i + 2, BEND);                // and across: a hand folds the voile softly, it does not crumple it like paper
      if (r < R - 1 && c < C - 1) { add(i, i + C + 1, SHEAR); add(i + 1, i + C, SHEAR); }      // the threads keep their right angle, more or less
    }
  }
  cA = Uint16Array.from(A); cB = Uint16Array.from(B); cL = Float32Array.from(L); cK = Float32Array.from(K);
  pos.set(rst); prv.set(rst);
}

const hand = { x: 0, y: 0, tx: 0, ty: 0, amt: 0, on: false, seen: false, was: false };      // was: there already in the step before, so its speed is known
const eyeOff = { x: 0, y: 0 }, eyePt = { x: 0, y: 0, vx: 0, vy: 0 }, head = { x: 0, y: 0, ox: 0, oy: 0 };
const HAND = .025, VIEW = .065;                       // seconds: the hand behind the pointer, the viewpoint behind the visitor
let simT = 0;
// the air the hand takes along: it follows the hand at once, lingers a moment, and carries the voile with it (so a quick stroke counts as much as a slow one)
const wake = new Float32Array(NP * 4);                // for every strip: where the air moves, and how fast
const trail = new Float32Array(NP * 2), DRAG = 7, LINGER = .11, REACH = .34, GUST = 2.6;

function simulate(dt){
  simT += dt;
  const dt2 = dt * dt, damp = Math.pow(reduce ? .955 : .972, dt * 60);
  const g = -9.8, wind = reduce ? 0 : 1, vmax = 2.8 * dt;
  stir(dt);
  for (let k = 0; k < NP; k++) {
    const base = k * VPP, wX = wake[k * 4], wY = wake[k * 4 + 1], wVx = wake[k * 4 + 2], wVy = wake[k * 4 + 3], blows = wVx * wVx + wVy * wVy > .01;
    for (let r = 1; r < R; r++) {
      const depth = r / (R - 1);
      const wx = wind * .22 * Math.sin(simT * .63 + k * 1.91 + r * .11) * depth;
      const wz = wind * (.30 * Math.sin(simT * .47 + k * 2.73 + r * .09) + .12 * Math.sin(simT * 1.31 + k * .7 + r * .23)) * depth;
      for (let c = 0; c < C; c++) {
        const i = base + r * C + c, j = i * 3;
        const x = pos[j], y = pos[j + 1], z = pos[j + 2];
        let mx = x - prv[j], my = y - prv[j + 1], mz = z - prv[j + 2];
        const ml = Math.sqrt(mx * mx + my * my + mz * mz), mk = ml > vmax ? damp * vmax / ml : damp;      // voile is carried by the air: however fast the hand, it never whips
        mx *= mk; my *= mk; mz *= mk;
        if (blows) {
          const ax = x - wX, ay = y - wY, q = Math.exp(-(ax * ax + ay * ay) / (REACH * REACH)) * DRAG * dt;
          if (q > 1e-4) { mx += (wVx * dt - mx) * q; my += (wVy * dt - my) * q * .3; }
        }
        pos[j]     = x + mx + wx * dt2;
        pos[j + 1] = y + my + g * dt2;
        pos[j + 2] = z + mz + (wz + Math.sin(simT * .9 + c * .8 + k) * .05 * wind) * dt2;
        prv[j] = x; prv[j + 1] = y; prv[j + 2] = z;
      }
    }
  }
  collide();
  relax(4);
  // strain limit down every column: sheer voile does not stretch (this is what keeps it from looking rubbery)
  for (let k = 0; k < NP; k++) {
    for (let c = 0; c < C; c++) for (let r = 1; r < R; r++) {
      const i = k * VPP + r * C + c, j = i * 3, u = j - C * 3, lim = rowL[k * R + r] * 1.015;
      const dx = pos[j] - pos[u], dy = pos[j + 1] - pos[u + 1], dz = pos[j + 2] - pos[u + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > lim) { const s = lim / d; pos[j] = pos[u] + dx * s; pos[j + 1] = pos[u + 1] + dy * s; pos[j + 2] = pos[u + 2] + dz * s; }
    }
  }
  collide();
}

// Gauss-Seidel distance constraints (locals only: this is the hot loop)
function relax(iters){
  const P = pos, A = cA, B = cB, Lr = cL, Kr = cK, IW = inv, n = A.length;
  for (let it = 0; it < iters; it++) {
    for (let q = 0; q < n; q++) {
      const a = A[q], b = B[q], wa = IW[a], wb = IW[b], ws = wa + wb;
      if (ws === 0) continue;
      const ja = a * 3, jb = b * 3;
      const dx = P[jb] - P[ja], dy = P[jb + 1] - P[ja + 1], dz = P[jb + 2] - P[ja + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
      const f = Kr[q] * (d - Lr[q]) / (d * ws), fa = f * wa, fb = f * wb;
      P[ja] += dx * fa; P[ja + 1] += dy * fa; P[ja + 2] += dz * fa;
      P[jb] -= dx * fb; P[jb + 1] -= dy * fb; P[jb + 2] -= dz * fb;
    }
  }
}

// the hand: a sphere that reaches into every curtain line where the pointer ray crosses it,
// a little in front of the fabric, so it pushes the cloth back and parts it sideways
const RAD = coarse ? .26 : .23;
let cam = null;
function rayAt(nx, ny){
  // ray from the (drifting) eye through the section point nx, ny ∈ [-1, 1]
  const e = [EYE0[0] + eyeOff.x, EYE0[1] + eyeOff.y, EYE0[2]];
  const d = norm([cam.f[0] + (cam.s[0] * nx * asp + cam.u[0] * ny) * tanH, cam.f[1] + (cam.s[1] * nx * asp + cam.u[1] * ny) * tanH, cam.f[2] + (cam.s[2] * nx * asp + cam.u[2] * ny) * tanH]);
  return [e, d];
}
function stir(dt){
  if (!cam) return;
  const [e, d] = rayAt(hand.x, hand.y), k0 = 1 - Math.exp(-dt / LINGER), on = hand.amt > .3 && hand.was ? 1 : 0;
  for (let k = 0; k < NP; k++) {
    const t = (panelZ[k] - e[2]) / d[2], x = e[0] + d[0] * t, y = e[1] + d[1] * t, q = k * 4, o = k * 2;
    let vx = on * (x - trail[o]) / dt, vy = on * (y - trail[o + 1]) / dt; const v = Math.hypot(vx, vy), lim = v > 1e-6 ? GUST * Math.tanh(v / GUST) / v : 0;
    trail[o] = x; trail[o + 1] = y; vx *= lim; vy *= lim;
    wake[q] += (x - wake[q]) * k0; wake[q + 1] += (y - wake[q + 1]) * k0; wake[q + 2] += (vx - wake[q + 2]) * k0; wake[q + 3] += (vy - wake[q + 3]) * k0;
    if (!hand.was) { wake[q] = x; wake[q + 1] = y; }
  }
  hand.was = hand.amt > .02;
}
function collide(){
  if (hand.amt < .002 || !cam) return;
  const [e, d] = rayAt(hand.x, hand.y);
  for (let k = 0; k < NP; k++) {
    const rk = RAD * hand.amt * (1 - .38 * k / (NP - 1));
    const t = (panelZ[k] - e[2]) / d[2];
    const cx = e[0] + d[0] * t, cy = e[1] + d[1] * t, cz = panelZ[k] + .55 * rk;
    const r2 = rk * rk, base = k * VPP;
    // quick reject on the strip's x extent
    const x0 = pos[(base + (R >> 1) * C) * 3], x1 = pos[(base + (R >> 1) * C + C - 1) * 3];
    if (cx < Math.min(x0, x1) - rk - .5 || cx > Math.max(x0, x1) + rk + .5) continue;
    for (let i = base + C; i < base + VPP; i++) {
      const j = i * 3;
      const dx = pos[j] - cx, dy = pos[j + 1] - cy, dz = pos[j + 2] - cz;
      const q = dx * dx + dy * dy + dz * dz;
      if (q >= r2) continue;
      const l = Math.sqrt(q);
      if (l < 1e-5) { pos[j + 2] = cz - rk; continue; }
      const p = (rk - l) / l;
      pos[j] += dx * p; pos[j + 1] += dy * p * .35; pos[j + 2] += dz * p;
    }
  }
}

// the points as the graphics card wants them: every strip with a border that carries its edge straight on
function writeGrid(){
  const G = grid, P = pos;
  for (let k = 0; k < NP; k++) {
    const o0 = k * GW * GH * 4, p0 = k * VPP * 3, len = panelLen[k];
    for (let r = 0; r < R; r++) {
      let o = o0 + ((r + 1) * GW + 1) * 4, p = p0 + r * C * 3; const t = rowT(r, len);
      for (let c = 0; c < C; c++, o += 4, p += 3) { G[o] = P[p]; G[o + 1] = P[p + 1]; G[o + 2] = P[p + 2]; G[o + 3] = t; }
      const l = o0 + (r + 1) * GW * 4, e = l + (GW - 1) * 4;
      for (let q = 0; q < 4; q++) { G[l + q] = 2 * G[l + 4 + q] - G[l + 8 + q]; G[e + q] = 2 * G[e - 4 + q] - G[e - 8 + q]; }
    }
    const w = GW * 4, last = o0 + (GH - 1) * w;
    for (let q = 0; q < w; q++) { G[o0 + q] = 2 * G[o0 + w + q] - G[o0 + 2 * w + q]; G[last + q] = 2 * G[last - w + q] - G[last - 2 * w + q]; }
  }
}

// ---------------------------------------------------------------- shaders
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
`;
// the strip as a smooth surface: a uniform cubic B-spline over the simulated points, its slopes give normal, tangent and how far the cloth is bunched up
const VS_PANEL = HEAD + `
uniform mat4 uVP; uniform highp sampler2D uPos; uniform int uK; uniform float uDs;
out vec3 vP; out vec3 vN; out vec3 vT; out float vC; out vec2 vUV;
vec4 W(float t){ float u = 1. - t; return vec4(u * u * u, 3. * t * t * t - 6. * t * t + 4., -3. * t * t * t + 3. * t * t + 3. * t + 1., t * t * t) / 6.; }
vec4 D(float t){ float u = 1. - t; return vec4(-u * u, 3. * t * t - 4. * t, -3. * t * t + 2. * t + 1., t * t) * .5; }
void main(){
  vec2 g = vec2(gl_VertexID % ${MX + 1}, gl_VertexID / ${MX + 1}) * vec2(${((C - 1) / MX).toFixed(8)}, ${((R - 1) / MY).toFixed(8)});
  ivec2 b = min(ivec2(g + 1e-4), ivec2(${C - 2}, ${R - 2})); vec2 f = g - vec2(b);
  vec4 wx = W(f.x), wy = W(f.y), dx = D(f.x), dy = D(f.y), p = vec4(0.); vec3 pu = vec3(0.), pv = vec3(0.);
  for (int j = 0; j < 4; j++) {
    vec4 a = vec4(0.); vec3 d = vec3(0.);
    for (int i = 0; i < 4; i++) { vec4 q = texelFetch(uPos, ivec2(b.x + i, uK * ${GH} + b.y + j), 0); a += q * wx[i]; d += q.xyz * dx[i]; }
    p += a * wy[j]; pu += d * wy[j]; pv += a.xyz * dy[j];
  }
  float l = length(pu) + 1e-6;
  vP = p.xyz; vT = pu / l; vN = normalize(cross(pu, pv)); vC = l / uDs; vUV = vec2(g.x * uDs, p.w);
  gl_Position = uVP * vec4(p.xyz, 1.);
}`;

const PLEAT = `
uniform float uFoldK, uFoldPh, uFoldA, uWid, uLen;
// the soft folds of a gathered voile, deeper where the cloth is bunched up and toward the hem
float gSl;                          // signed slope of the last pleat() call (fabric side facing left / right)
vec3 pleat(vec3 n, vec3 T, vec2 m, float cmp){
  float s = m.x, amp = uFoldA * (.34 + .16 * m.y / uLen + 1.5 * clamp(1. - cmp, 0., .45));
  // gathered voile is never regular: the folds wander across the width and lean a little on their way down
  float ph = s * uFoldK + uFoldPh + 1.9 * sin(s * uFoldK * .27 + uFoldPh * 2.1) + .8 * sin(s * uFoldK * .61 + 4.) + .55 * sin(m.y * 1.15 + uFoldPh * 3.);
  float a = cos(ph), b = cos(s * uFoldK * 1.71 + uFoldPh * 1.73 - .5 * sin(m.y * .8 + uFoldPh));
  gSl = a / sqrt(.55 * a * a + .45) + .22 * b;
  return normalize(n - T * amp * gSl);
}
// the cut edges of the strip: analytic coverage, so a swaying edge never stair-steps, neither the cloth nor its shadow
float cut(vec2 m){ vec2 f = fwidth(m) + 1e-5; return clamp(min(m.x, uWid - m.x) / f.x + .5, 0., 1.) * clamp((uLen - m.y) / f.y + .5, 0., 1.); }`;

const FS_TRANS = HEAD + PLEAT + `
in vec3 vP; in vec3 vN; in vec3 vT; in float vC; in vec2 vUV;
uniform vec3 uPJ; uniform float uCatch;
out vec4 o;
void main(){
  vec3 L = normalize(uPJ - vP);
  vec3 n = normalize(vN); if (dot(n, L) < 0.) n = -n;
  n = pleat(n, normalize(vT), vUV, vC);
  float nl = max(abs(dot(n, L)), .14), ft = fwidth(vUV.y) + 1e-5;
  float c = uCatch * (1. + .4 * min(abs(gSl), 1.2)) * (1. + .85 * smoothstep(-ft, ft, vUV.y - uLen + .034));      // pleat sides + doubled hem
  o = vec4(vec3(mix(1., pow(1. - c, 1. / nl), cut(vUV))), 1.);      // what passes on to the layers behind
}`;

const SAMPLE = `
uniform sampler2D uImgA, uImgB;
uniform vec4 uFitA, uFitB;          // scale.xy, centre.xy (frame uv → crop uv)
uniform vec4 uCrA, uCrB;            // crop uv → texture uv: scale.xy, corner.xy
uniform float uGainA, uGainB;
uniform float uFeaA, uFeaB;         // content feather at the crop edges (crop uv)
uniform vec2 uTonA, uTonB;          // mono amount, contrast exponent
uniform vec2 uTexA, uTexB;          // texel size
uniform float uMix, uPower;
uniform mat4 uPVP;
uniform sampler2DArray uTrans;
vec3 img(sampler2D t, vec2 fuv, vec4 fit, vec4 cr, float gain, vec2 ts, float fea, vec2 ton){
  vec2 uv = vec2(fit.z + (fuv.x - .5) * fit.x, fit.w - (fuv.y - .5) * fit.y);
  vec2 aw = fwidth(uv) + 1e-5;
  vec2 m2 = smoothstep(vec2(0.), aw + fea, uv) * smoothstep(vec2(0.), aw + fea, 1. - uv);   // the content dissolves into projector black
  uv = uv * cr.xy + cr.zw;
  vec3 c = texture(t, uv).rgb;
  vec3 nb = texture(t, uv + vec2(ts.x, 0.)).rgb + texture(t, uv - vec2(ts.x, 0.)).rgb
          + texture(t, uv + vec2(0., ts.y)).rgb + texture(t, uv - vec2(0., ts.y)).rgb;
  c = max(c * 1.6 - nb * .15, 0.);                                  // a touch of unsharp: keeps the photo edges crisp at projector scale
  c = mix(c, vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(1., .975, .93), ton.x);   // ink on warm paper
  c = pow(c, vec3(ton.y)) * gain;
  return c * m2.x * m2.y;
}
// light arriving at world point P from the projector: image × lens falloff × frame mask; uv for the transmission map
vec3 projector(vec3 P, out vec2 fuv){
  vec4 cp = uPVP * vec4(P, 1.);
  fuv = cp.xy / cp.w * .5 + .5;
  vec2 m2 = smoothstep(vec2(0.), vec2(.03), fuv) * smoothstep(vec2(0.), vec2(.03), 1. - fuv);      // its edge lies outside of what is seen; whoever leans far aside meets a soft one
  float frame = m2.x * m2.y * step(0., cp.w);
  vec2 q = fuv - .5; float fall = 1. - .35 * dot(q, q);
  vec3 a = img(uImgA, fuv, uFitA, uCrA, uGainA, uTexA, uFeaA, uTonA);
  vec3 col = a;
  if (uMix < 1.) col = mix(img(uImgB, fuv, uFitB, uCrB, uGainB, uTexB, uFeaB, uTonB), a, uMix) * (1. - .55 * sin(3.14159 * uMix));
  return (col + .010) * frame * fall * uPower;                       // .010: a projector's black is never quite black
}`;

const FS_PANEL = HEAD + PLEAT + SAMPLE + `
in vec3 vP; in vec3 vN; in vec3 vT; in float vC; in vec2 vUV;
uniform vec3 uEye, uPJ; uniform float uCatch, uLayer; uniform sampler2D uWeave;
out vec4 o;
void main(){
  vec3 V = normalize(uEye - vP), L = normalize(uPJ - vP);
  vec3 n0 = normalize(vN); if (dot(n0, V) < 0.) n0 = -n0;
  vec3 n = pleat(n0, normalize(vT), vUV, vC);
  float nv = max(abs(dot(n, V)), .12), nl = max(abs(dot(n, L)), .12);

  // fabric: the threads of a voile, uneven as woven yarn is (a picture with mipmaps: never a raster, never a shimmer), selvedge and doubled hem
  float weave = 1. + 1.1 * (texture(uWeave, vUV / .56 + vec2(.37, .61) * uLayer).r - .5);
  float sEdge = min(vUV.x, uWid - vUV.x), hemD = uLen - vUV.y;
  float fs = fwidth(vUV.x) + 1e-5, ft = fwidth(vUV.y) + 1e-5;
  float selv = 1. - smoothstep(.0035, .0035 + fs, sEdge);
  float hem = 1. - smoothstep(.034, .034 + ft, hemD);
  float hemLine = 1. - smoothstep(0., ft * 1.2, abs(hemD - .034));
  // pleats: the steep sides show more fabric per pixel (denser, brighter); crests facing you are thinnest;
  // the side turned toward the projector (it hangs up and to the right) catches more than the side turned away
  float side = clamp(gSl, -1.2, 1.2);
  float c = uCatch * weave * (1. + .4 * abs(side)) * (1. + .9 * hem + .7 * selv + .6 * hemLine);
  c = min(c, .92);
  float facing = 1. + .2 * side;

  float aV = 1. - pow(1. - c, 1. / nv);                             // how much of what is behind it this cloth hides
  float aL = 1. - pow(1. - c, 1. / nl);                             // how much projector light it catches
  vec2 fuv;
  vec3 Lp = projector(vP, fuv);
  float T = texture(uTrans, vec3(fuv, uLayer)).r;                  // light the strips in front let through
  float rad = aL * (.42 + .58 * nl) / (.7 + .3 * nv) * facing;
  float dPJ = length(uPJ - vP);
  vec3 col = Lp * T * rad * .86 * (56. / (dPJ * dPJ));           // inverse square: the deeper lines get less of the lamp

  o = vec4(col, aV) * cut(vUV);
}`;

const VS_FULL = HEAD + `
out vec2 vN;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vN = p; gl_Position = vec4(p, 0., 1.); }`;

const FS_WALL = HEAD + SAMPLE + `
in vec2 vN;
uniform vec3 uEye, uCF, uCR, uCU, uPJ; uniform float uTanH, uAsp, uWallZ, uLayer;
out vec4 o;
void main(){
  vec3 d = normalize(uCF + (uCR * vN.x * uAsp + uCU * vN.y) * uTanH);
  float t = (uWallZ - uEye.z) / d.z;
  vec3 P = uEye + d * t;
  vec2 fuv;
  vec3 Lp = projector(P, fuv);
  float T = texture(uTrans, vec3(fuv, uLayer)).r;
  float dPJ = length(uPJ - P);
  o = vec4(Lp * T * .055 * (56. / (dPJ * dPJ)), 1.);                                       // matte black wall: only a ghost of the image survives
}`;

const FS_COMP = HEAD + `
in vec2 vN;
uniform sampler2D uHDR; uniform vec2 uRes; uniform float uTime, uExpo;
out vec4 o;
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec3 c = texelFetch(uHDR, ivec2(fc), 0).rgb * uExpo;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);          // filmic shoulder: hot spots roll off, never clip flat
  vec2 q = fc / uRes - .5;
  c *= (1. - .42 * dot(q, q)) * smoothstep(0., .17, .5 - q.y) * smoothstep(0., .08, .5 + q.y);      // the strips come down out of the dark and end above a dark floor
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  uint h = pcg(uint(fc.x) + pcg(uint(fc.y) + pcg(uint(uTime * 60.))));
  c += (float(h) / 4294967295. - .5) / 255.;
  o = vec4(c, 1.);
}`;

// ---------------------------------------------------------------- GL setup
const UNI = {
  panel: ["uVP", "uPos", "uK", "uDs", "uWeave", "uFoldK", "uFoldPh", "uFoldA", "uImgA", "uImgB", "uFitA", "uFitB", "uCrA", "uCrB", "uGainA", "uGainB", "uFeaA", "uFeaB", "uTonA", "uTonB", "uTexA", "uTexB", "uMix", "uPower", "uPVP", "uTrans", "uEye", "uPJ", "uCatch", "uLayer", "uLen", "uWid"],
  trans: ["uVP", "uPos", "uK", "uDs", "uFoldK", "uFoldPh", "uFoldA", "uPJ", "uCatch", "uLen", "uWid"],
  wall: ["uImgA", "uImgB", "uFitA", "uFitB", "uCrA", "uCrB", "uGainA", "uGainB", "uFeaA", "uFeaB", "uTonA", "uTonB", "uTexA", "uTexB", "uMix", "uPower", "uPVP", "uTrans", "uEye", "uCF", "uCR", "uCU", "uPJ", "uTanH", "uAsp", "uWallZ", "uLayer"],
  comp: ["uHDR", "uRes", "uTime", "uExpo"],
};
const TW = coarse ? 1024 : 1280, TH = coarse ? 640 : 800;   // transmission map size (projector space)

// the graphics card compiles on its own time: all programs are handed over at once, and nobody asks for the result before it is there
function program(vs, fs){
  const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); return { p, sh };
}
async function linked(q, names){
  const x = gl.getExtension("KHR_parallel_shader_compile");
  while (x && !gl.isContextLost() && !gl.getProgramParameter(q.p, x.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16));
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(q.sh.map(s => gl.getShaderInfoLog(s)).join("") + gl.getProgramInfoLog(q.p));
  const u = {}; names.forEach(n => u[n] = gl.getUniformLocation(q.p, n));
  return { p: q.p, u };
}
// a breath between two portions of work: while the scene is on screen one portion a frame, before that whenever the browser has nothing else to do
const breath = () => new Promise(r => visible ? requestAnimationFrame(() => r()) : window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 150 }) : setTimeout(r, 12));

async function setup(){
  const me = life;
  hasHDR = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  const q = { panel: program(VS_PANEL, FS_PANEL), trans: program(VS_PANEL, FS_TRANS), wall: program(VS_FULL, FS_WALL), comp: program(VS_FULL, FS_COMP) }, done = {};
  await breath();
  for (const k in q) { if (me !== life) return; done[k] = await linked(q[k], UNI[k]); await breath(); }
  await spin(); if (me !== life) return;
  // geometry: the points as a picture of numbers, and one net of triangles that every strip shares
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const idx = new Uint16Array(MX * MY * 6);
  for (let r = 0, q = 0; r < MY; r++) for (let c = 0; c < MX; c++) { const i = r * (MX + 1) + c, d = i + MX + 1; idx[q++] = i; idx[q++] = d; idx[q++] = i + 1; idx[q++] = i + 1; idx[q++] = d; idx[q++] = d + 1; }
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const vaoFull = gl.createVertexArray(); gl.bindVertexArray(vaoFull);
  const pt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, GW, GH * NP);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  bufs = { vao, vaoFull, pt, per: idx.length, weave: weave() };

  // transmission maps: layer k = light left after every strip in front of strip k (layer NP = the back wall)
  const tt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tt);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, TW, TH, NP + 1);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // the light that is left, carried from strip to strip: one strip is drawn per layer instead of all the strips before it
  const rt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, TW, TH);
  const run = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, run); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  trans = { tex: tt, run };
  hdr = null; progs = done;
}

// the threads: every one of uneven thickness along its way, 512 of them on 56 cm in both directions
const YN = 512; let yarn = null;
async function spin(){
  if (yarn) return; const N = YN, M = 32, S = N / M, Y = new Uint8Array(N * N);
  let h = 7; const rnd = () => (h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((h ^ h >>> 13) >>> 0) / 4294967296);
  const warp = Float32Array.from({ length: N * M }, rnd), weft = Float32Array.from({ length: N * M }, rnd);
  for (let y = 0, q = 0; y < N; y++) {
    const j = y / S | 0, f = y / S - j, j1 = (j + 1) % M;
    for (let x = 0; x < N; x++, q++) { const i = x / S | 0, g = x / S - i, a = warp[j * N + x], c = weft[i * N + y];
      Y[q] = 127.5 * (a + (warp[j1 * N + x] - a) * f + c + (weft[(i + 1) % M * N + y] - c) * g); }
    if (y % 64 === 63) await breath();
  }
  yarn = Y;
}
function weave(){
  const N = YN;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, yarn); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}

function makeHDR(){
  if (hdr) { gl.deleteTexture(hdr.tex); gl.deleteFramebuffer(hdr.fb); }
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, hasHDR ? gl.RGBA16F : gl.RGBA8, W, H);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && hasHDR) {
    hasHDR = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(tex); gl.deleteFramebuffer(fb); hdr = null; return makeHDR();
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  hdr = { tex, fb };
}

// a picture is unpacked beside the page and goes to the graphics card in slices, one a frame, so that nothing on screen waits for it
const blobs = [], coming = [];
const RAW = { colorSpaceConversion: "none", premultiplyAlpha: "none" };
function fetchSource(i){ const me0 = life; return texs[i] ? Promise.resolve() : coming[i] || (coming[i] = (async () => {
  const S = SOURCES[i], me = life;
  if (!blobs[i]) { const r = await fetch(urlOf(S)); if (!r.ok) throw new Error(urlOf(S)); blobs[i] = await r.blob(); }
  const im = await createImageBitmap(blobs[i], RAW), w = im.width, h = im.height, sl = SMALL ? 150 : 256;
  if (me !== life) return;
  const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.SRGB8_ALPHA8, w, h);                       // sRGB → linear on fetch
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  for (let y = 0; y < h; y += sl) {
    const part = await createImageBitmap(im, 0, y, w, Math.min(sl, h - y), RAW); await breath(); if (me !== life) return;
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, part); part.close();
  }
  await breath(); if (me !== life) return;
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D); im.close();
  srcInfo[i] = { w: w * (S.crop[2] - S.crop[0]), h: h * (S.crop[3] - S.crop[1]), tw: w, th: h, S }; texs[i] = tex;
})().finally(() => { if (me0 === life) coming[i] = null; })); }

// ---------------------------------------------------------------- cameras (eye drifts a little; the projector never moves)
function cameras(){
  const e = [EYE0[0] + eyeOff.x, EYE0[1] + eyeOff.y, EYE0[2]];
  cam = lookAt(e, [LOOK[0] + eyeOff.x * .4, LOOK[1] + eyeOff.y * .4, LOOK[2]]);
  VP = mul(persp(tanH, asp, .5, 30), cam.m);
  cam.e = e;
}
let shift = [1, 1, 0, 0];                              // the picture inside the projector's frame: scale and place
function projectorSetup(){
  // the picture keeps the measure of what the eye sees on the front curtain line (+4%); the projector's frame itself reaches over everything
  // that is seen between the front line and the wall, wherever the visitor leans, so its edge never shows
  const pv = lookAt(PJ, PJ_LOOK), m = pv.m; let tx = 0, ty = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const [ex, ey, z] of [[0, 0, .15], [-.3, -.1, .15], [.3, .1, .15], [-.3, -.1, WALL_Z], [.3, .1, WALL_Z]]) {
    const E = [EYE0[0] + ex, EYE0[1] + ey, EYE0[2]], b = lookAt(E, [LOOK[0] + ex * .4, LOOK[1] + ey * .4, LOOK[2]]);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const d = [0, 1, 2].map(i => b.f[i] + (b.s[i] * sx * asp + b.u[i] * sy) * tanH), t = (z - E[2]) / d[2], P = E.map((e, i) => e + d[i] * t);
      const w = -(m[2] * P[0] + m[6] * P[1] + m[10] * P[2] + m[14]), x = (m[0] * P[0] + m[4] * P[1] + m[8] * P[2] + m[12]) / w, y = (m[1] * P[0] + m[5] * P[1] + m[9] * P[2] + m[13]) / w;
      if (!ex && z > 0) { tx = Math.max(tx, Math.abs(x)); ty = Math.max(ty, Math.abs(y)); }
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  tx *= 1.04; ty *= 1.04; pAsp = tx / ty;
  const px = (x1 - x0) * .035, py = (y1 - y0) * .035; x0 -= px; x1 += px; y0 -= py; y1 += py;
  shift = [(x1 - x0) / (2 * tx), (y1 - y0) / (2 * ty), (x1 + x0) / (4 * tx), (y1 + y0) / (4 * ty)];
  const n = .5, f = 40;                                 // a frustum of its own for every side (lens shift)
  PVP = mul([2 / (x1 - x0), 0, 0, 0, 0, 2 / (y1 - y0), 0, 0, (x1 + x0) / (x1 - x0), (y1 + y0) / (y1 - y0), (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0], m);
}

function fitFor(i){
  const s = srcInfo[i]; if (!s) return [1, 1, .5, .5];
  const a = s.w / s.h, A = pAsp, S = s.S;
  const cover = a > A ? [A / a, 1] : [1, a / A];
  const contain = a > A ? [1, a / A] : [A / a, 1];
  const sc = [0, 1].map(j => Math.pow(contain[j], 1 - S.fit) * Math.pow(cover[j], S.fit) / S.zoom);
  const ctr = [0, 1].map(j => sc[j] <= 1 ? Math.min(Math.max(S.focus[j], sc[j] / 2), 1 - sc[j] / 2) : .5);
  return [sc[0] * shift[0], sc[1] * shift[1], ctr[0] + sc[0] * shift[2], ctr[1] - sc[1] * shift[3]];
}

// ---------------------------------------------------------------- sizing (section-relative, DPR ≤ 2)
function sizeCanvas(force){
  if (!progs || lost) return;
  const w = section.clientWidth || 1, h = section.clientHeight || 1;
  const d = Math.min(devicePixelRatio || 1, 2) * quality;
  if (!force && w === cw && h === ch && d === dpr) return;
  cw = w; ch = h; dpr = d;
  W = Math.max(1, Math.round(w * dpr)); H = Math.max(1, Math.round(h * dpr));
  canvas.width = W; canvas.height = H;
  asp = W / H;
  // frame the curtain field: the hang fills the height on landscape; on portrait keep ~1.9 m of width in view
  const half = Math.max(1.08, .95 / asp);
  tanH = half / EYE0[2];
  const cy = half - 1.08;
  EYE0[1] = BASE_Y[0] + cy; LOOK[1] = BASE_Y[1] + cy; PJ[1] = BASE_Y[2] + cy; PJ_LOOK[1] = BASE_Y[3] + cy;
  projectorSetup();
  cameras();
  makeHDR();
  drawOnce();                                                       // a resized canvas is empty: fill it in the same frame
}
new ResizeObserver(() => sizeCanvas(false)).observe(section);

// ---------------------------------------------------------------- input: the hand
let hover = false, downAt = null, lastX = 0, lastY = 0, touched = 0, soft = 0;      // soft: how much the viewpoint still takes its time (somebody has just come in)
function setHand(e){
  const r = section.getBoundingClientRect();
  lastX = e.clientX; lastY = e.clientY;
  hand.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
  hand.ty = 1 - ((e.clientY - r.top) / r.height) * 2;
  touched = performance.now();
  if (guest.t && !coarse) { guest.t = 0; guest.on = false; hand.amt = 0; hand.seen = false; }     // the guest leaves, the visitor's own hand is where the pointer is
  if (!hand.seen) { hand.x = hand.tx; hand.y = hand.ty; hand.seen = true; hand.was = false; soft = 1; }
}
section.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hover = true; hand.on = true; if (hand.amt < .05) hand.seen = false; setHand(e); soft = 1; } }, { passive:true });
section.addEventListener("pointermove", e => { if (downAt ? e.pointerId === downAt.id : e.pointerType === "mouse") { hand.on = true; setHand(e); } }, { passive:true });
section.addEventListener("pointerdown", e => {
  if (downAt && e.pointerId !== downAt.id && !e.isPrimary) return;                   // one hand; a second finger changes nothing
  downAt = { id: e.pointerId };
  if (e.pointerType !== "mouse" && hand.amt < .05) hand.seen = false;                // otherwise the hand travels to the finger instead of jumping
  hand.on = true; setHand(e);
}, { passive:true });
const release = e => {
  if (downAt && e.pointerId !== downAt.id) return;
  if (e.type === "pointercancel" || e.pointerType !== "mouse") hand.on = false;
  downAt = null; touched = performance.now();
};
section.addEventListener("pointerup", release, { passive:true });
section.addEventListener("pointercancel", release, { passive:true });
section.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { hover = false; hand.on = false; } }, { passive:true });
// scrolling with a still mouse moves the curtains under the hand
addEventListener("scroll", () => { if (hover && visible) setHand({ clientX: lastX, clientY: lastY }); }, { passive:true });

// click / tap: the projector switches source
function advance(){
  const nx = (cur + 1) % SOURCES.length;
  if (!texs[nx]) { if (progs && !lost) fetchSource(nx).then(() => { if (texs[nx] && nx === (cur + 1) % SOURCES.length) advance(); }).catch(() => {}); return; }
  from = cur; cur = nx; mixT = 0; setCount();
  if (!hint.classList.contains("dim")) hint.classList.add("dim");
  if (!running) drawOnce();
  more();
}
// the pictures that follow come once somebody is here, one after the other
let asked = false;
function more(){ if (asked || lost) return; asked = true; (async () => { for (let i = 1; i < SOURCES.length; i++) { await fetchSource((cur + i) % SOURCES.length); setCount(); } })().catch(e => { asked = false; console.warn("[fx] sheer layers:", e); }); }
section.addEventListener("click", () => { touched = shownAt = performance.now(); advance(); });
// the same with the keyboard: left and right lead the hand, Enter changes the picture (up, down and the space bar keep scrolling the page)
section.tabIndex = 0; section.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight Enter");
section.addEventListener("keydown", e => {
  const d = { ArrowLeft: -1, ArrowRight: 1, Enter: 0 }[e.key];
  if (d === undefined || e.target !== section || !progs || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); touched = performance.now();
  if (!d) { if (!e.repeat) { shownAt = touched; advance(); } return; }
  guest.t = 0; guest.on = false;
  if (!hand.on && hand.amt < .05) { hand.x = hand.tx = -.5 * d; hand.y = hand.ty = 0; hand.seen = true; hand.was = false; soft = 1; }
  hand.on = true; hand.tx = Math.max(-.95, Math.min(.95, hand.tx + .14 * d));
});
section.addEventListener("blur", () => { if (!hover && !downAt) hand.on = false; });

// while nobody moves the piece shows itself: a hand walks slowly through the curtains, rests, comes back, and now and then
// the projector changes its picture. The first touch or movement takes over; it returns some seconds after the last one
const guest = { t: 0, on: false }, WAIT = coarse ? [2200, 5000] : [3200, 8000];
let shownAt = 0;
function selfRun(now, dt){
  if (reduce || introStart < 0) return;
  if (downAt || now - Math.max(touched, introStart) < WAIT[touched ? 1 : 0]) { if (guest.on && !downAt) hand.on = false; guest.on = false; guest.t = 0; return; }
  if (!guest.t && hand.amt > .02) { hand.on = false; return; }                       // a hand that has been resting here goes first
  const LAP = 11, WALK = 7.5, was = Math.floor(guest.t / LAP); guest.t += dt;
  const lap = Math.floor(guest.t / LAP), t = guest.t - lap * LAP, k = Math.min(t / WALK, 1), dir = lap % 2 ? -1 : 1;
  const walk = k * k * (3 - 2 * k);
  hand.tx = dir * (walk * 2 - 1) * .88; hand.ty = -.08 + .24 * Math.sin(walk * 4.2 + lap * 1.7);
  guest.on = hand.on = k > .04 && k < .94;
  if (hand.amt < .02) { hand.x = hand.tx; hand.y = hand.ty; hand.seen = true; hand.was = false; }
  if (lap !== was && now - shownAt > 16000) { shownAt = now; advance(); }
}

// ---------------------------------------------------------------- render
const CATCH = .30;                    // fraction of light a single voile layer intercepts
function bindSources(u){
  const a = cur, b = texs[from] ? from : cur;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[a]); gl.uniform1i(u.uImgA, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[b]); gl.uniform1i(u.uImgB, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, trans.tex); gl.uniform1i(u.uTrans, 2);
  gl.uniform4fv(u.uFitA, fitFor(a)); gl.uniform4fv(u.uFitB, fitFor(b));
  const crop = i => { const c = srcInfo[i].S.crop; return [c[2] - c[0], c[3] - c[1], c[0], c[1]]; };
  gl.uniform4fv(u.uCrA, crop(a)); gl.uniform4fv(u.uCrB, crop(b)); gl.uniform1f(u.uGainA, srcInfo[a].S.gain); gl.uniform1f(u.uGainB, srcInfo[b].S.gain);
  gl.uniform1f(u.uFeaA, srcInfo[a].S.feather); gl.uniform1f(u.uFeaB, srcInfo[b].S.feather);
  gl.uniform2f(u.uTonA, srcInfo[a].S.mono, srcInfo[a].S.contrast); gl.uniform2f(u.uTonB, srcInfo[b].S.mono, srcInfo[b].S.contrast);
  gl.uniform2f(u.uTexA, 1 / srcInfo[a].tw, 1 / srcInfo[a].th); gl.uniform2f(u.uTexB, 1 / srcInfo[b].tw, 1 / srcInfo[b].th);
  gl.uniform1f(u.uMix, ease(mixT));
  gl.uniformMatrix4fv(u.uPVP, false, PVP);
}
function panelUniforms(u, k){
  gl.uniform1f(u.uFoldK, 2 * Math.PI / (.105 + .045 * ((k * 7) % 5) / 4));
  gl.uniform1f(u.uFoldPh, k * 1.37);
  gl.uniform1f(u.uFoldA, .85 + .15 * (k % 3));
  gl.uniform1f(u.uCatch, CATCH * (1 - .04 * (k % 4)));
  gl.uniform1f(u.uLen, panelLen[k]); gl.uniform1f(u.uWid, PANELS[k][1]); gl.uniform1f(u.uDs, restDx[k]); gl.uniform1i(u.uK, k);
}
const ease = t => { t = Math.min(Math.max(t, 0), 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

function render(time, power){
  if (!texs[cur] || !hdr) return;
  writeGrid();
  gl.bindVertexArray(bufs.vao);
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, bufs.pt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH * NP, gl.RGBA, gl.FLOAT, grid);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, bufs.weave);

  // 1 · projector pass: transmission maps, front to back
  gl.useProgram(progs.trans.p);
  const ut = progs.trans.u;
  gl.uniformMatrix4fv(ut.uVP, false, PVP);
  gl.uniform3fv(ut.uPJ, PJ); gl.uniform1i(ut.uPos, 4);
  gl.viewport(0, 0, TW, TH);
  gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO);
  gl.bindFramebuffer(gl.FRAMEBUFFER, trans.run); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, trans.tex);
  for (let k = 0; k <= NP; k++) {
    if (k) { panelUniforms(ut, k - 1); gl.drawElements(gl.TRIANGLES, bufs.per, gl.UNSIGNED_SHORT, 0); }
    gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, 0, 0, TW, TH);
  }

  // 2 · eye pass into the linear target: wall, then strips back to front
  gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.fb);
  gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND);
  gl.useProgram(progs.wall.p);
  const uw = progs.wall.u;
  bindSources(uw);
  gl.uniform1f(uw.uPower, power);
  gl.uniform3fv(uw.uEye, cam.e); gl.uniform3fv(uw.uPJ, PJ); gl.uniform3fv(uw.uCF, cam.f); gl.uniform3fv(uw.uCR, cam.s); gl.uniform3fv(uw.uCU, cam.u);
  gl.uniform1f(uw.uTanH, tanH); gl.uniform1f(uw.uAsp, asp); gl.uniform1f(uw.uWallZ, WALL_Z); gl.uniform1f(uw.uLayer, NP);
  gl.bindVertexArray(bufs.vaoFull);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindVertexArray(bufs.vao);
  gl.useProgram(progs.panel.p);
  const up = progs.panel.u;
  bindSources(up);
  gl.uniform1f(up.uPower, power);
  gl.uniformMatrix4fv(up.uVP, false, VP);
  gl.uniform3fv(up.uEye, cam.e); gl.uniform3fv(up.uPJ, PJ); gl.uniform1i(up.uPos, 4); gl.uniform1i(up.uWeave, 5);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (let k = NP - 1; k >= 0; k--) {
    panelUniforms(up, k);
    gl.uniform1f(up.uLayer, k);
    gl.drawElements(gl.TRIANGLES, bufs.per, gl.UNSIGNED_SHORT, 0);
  }
  gl.disable(gl.BLEND);

  // 3 · composite to the screen
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(progs.comp.p);
  const uc = progs.comp.u;
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, hdr.tex); gl.uniform1i(uc.uHDR, 3);
  gl.uniform2f(uc.uRes, W, H); gl.uniform1f(uc.uTime, time); gl.uniform1f(uc.uExpo, 2.0);
  gl.bindVertexArray(bufs.vaoFull);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

const powerAt = () => 1;                                              // the projector is already on: the flower is there first
// if the browser takes the context away, the still picture stands in until it is given back
let still = null;
function cover(v){
  canvas.style.visibility = v ? "hidden" : "";
  if (still) { still.remove(); still = null; }
  if (v) { still = el("img", "fx-img"); still.alt = ""; still.src = STAND; section.insertBefore(still, canvas); }
}
function drawOnce(){
  if (lost || !texs[cur] || !cam) return;
  const now = performance.now();
  render((now - t0) / 1000, powerAt(now));
}

// ---------------------------------------------------------------- loop (only while on screen)
let acc = 0, STEP = 1 / 60, frameAvg = 1 / 60;
// the display's own pace, measured before anything is drawn (30 a second in low power mode is not a slow machine)
{ let last = 0; const gaps = []; requestAnimationFrame(function pace(t){ if (last) gaps.push((t - last) / 1000); last = t;
  if (gaps.length < 40) return requestAnimationFrame(pace); gaps.sort((a, b) => a - b); limit = Math.max(.0215, Math.min(gaps[10], .034) * 1.35); }); }
function frame(now){
  if (!running) return;
  const raw = (now - prev) / 1000, dt = Math.min(raw, .1); prev = now;
  if (introStart < 0 && inView >= .25) introStart = now;
  // a machine that cannot keep up gets fewer pixels, never fewer frames
  if (raw < .1) { slow = slow * .97 + (raw > limit ? .03 : 0); if (slow > .8 && quality > .6 && Math.min(devicePixelRatio || 1, 2) * quality * .8 >= 1) { quality *= .8; slow = 0; sizeCanvas(true); } }
  selfRun(now, dt);
  // the hand stays with the pointer; it only grows and fades instead of popping in and out
  const k = 1 - Math.exp(-dt / (reduce ? .1 : HAND)), hx0 = hand.x, hy0 = hand.y;
  const hx = (hand.tx - hand.x) * k, hy = (hand.ty - hand.y) * k, far = coarse && !downAt ? Math.max(1, Math.hypot(hx, hy) / (4.5 * dt + 1e-5)) : 1;
  hand.x += hx / far; hand.y += hy / far;
  hand.amt += ((hand.on ? guest.on ? .85 : 1 : 0) - hand.amt) * (1 - Math.exp(-dt * (hand.on ? guest.on ? 2 : 16 : guest.t ? 1.6 : 3)));
  // the eye goes with the visitor in the same moment (critically damped, nothing swings past), so the layers slide apart:
  // with the pointer, or, once the camera is on, with the visitor's own head (eye.js already answers in real time)
  const E = window.Eye, qx = E ? E.x : 0, qy = E ? E.y : 0, lim = v => v / Math.sqrt(1 + v * v / .36);
  head.x = qx; head.y = qy;
  soft *= Math.exp(-dt / .45);
  const here = hand.on ? 1 : 0, w = 2 / (guest.on || !hand.on ? .5 : VIEW + .4 * soft), ee = Math.exp(-w * dt);
  for (const [a, v, to] of [["x", "vx", (reduce ? 0 : .24) * hand.tx * here], ["y", "vy", (reduce ? 0 : .09) * hand.ty * here]]) {
    const d = eyePt[a] - to, q = (eyePt[v] + w * d) * dt; eyePt[a] = to + (d + q) * ee; eyePt[v] = (eyePt[v] - w * q) * ee; }
  eyeOff.x = eyePt.x + (reduce ? 0 : .05 * Math.sin((now - t0) / 1000 * .21)) + lim(head.x * 2.2);
  eyeOff.y = eyePt.y + lim(head.y * 1.1) * .5;
  cameras();
  // fixed-step cloth at the display's own cadence (60 or 120 Hz), so high-refresh screens never judder
  frameAvg += (dt - frameAvg) * .05;
  const want = frameAvg < .0115 ? 1 / 120 : 1 / 60;
  if (want !== STEP) {
    const r = want / STEP;
    for (let i = 0; i < pos.length; i++) prv[i] = pos[i] - (pos[i] - prv[i]) * r;
    STEP = want; acc = 0;
  }
  acc = Math.min(acc + dt, STEP * 4);
  const hx1 = hand.x, hy1 = hand.y, steps = Math.floor(acc / STEP);
  for (let n = 1; n <= steps; n++) { hand.x = hx0 + (hx1 - hx0) * n / steps; hand.y = hy0 + (hy1 - hy0) * n / steps; simulate(STEP); acc -= STEP; }       // the whole way of the hand, not only where it arrives
  hand.x = hx1; hand.y = hy1;
  if (mixT < 1) mixT = Math.min(1, mixT + dt / (reduce ? .45 : 1.1));
  render((now - t0) / 1000, powerAt(now));
  raf = requestAnimationFrame(frame);
}
function start(){
  if (running || lost || !texs[cur] || !visible) return;
  running = true; prev = performance.now();
  raf = requestAnimationFrame(frame);
}
function stop(){ running = false; cancelAnimationFrame(raf); }

let inView = 0;
new IntersectionObserver(entries => {
  for (const e of entries) { visible = e.isIntersecting; inView = e.intersectionRatio; if (visible) { start(); if (running) more(); } else stop(); }
}, { threshold: [0, .25, .6] }).observe(section);

canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; life++; stop();
  setTimeout(() => { if (lost) cover(true); }, 600);
});
canvas.addEventListener("webglcontextrestored", () => {
  lost = false;
  progs = null; texs.length = coming.length = 0; asked = false; prepare().then(() => { if (!lost) cover(false); });
});

if (window.Eye && window.Eye.attach && !reduce) window.Eye.attach(section);

// ---------------------------------------------------------------- beginning
// nothing on the page waits for this scene: the programs compile beside it, everything else is done in small portions
async function prepare(){
  const me = life;
  try {
    await Promise.all([setup(), fetchSource(cur), settled = settled || settle()]);
    if (me !== life || !progs || !texs[cur]) return;
    sizeCanvas(true);                                                 // the first picture is drawn before anybody sees it
    if (!visible) canvas.style.transition = "none";
    canvas.classList.add("on"); start(); if (running) more();
  } catch (e) { if (me === life) { console.error("[fx] sheer layers:", e); fallback(); } }
}
let settled = null;
async function settle(){ for (let i = 0; i < 90; i++) { simulate(STEP); if (i % 6 === 5) await breath(); } }      // the cloth finds its hang before anyone sees it
function begin(){
  gl = canvas.getContext("webgl2", { antialias:false, alpha:false, depth:false, stencil:false, premultipliedAlpha:false, powerPreference:"high-performance" });
  if (!gl) { fallback(); return; }
  setCount(); return prepare();
}
// when to begin is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "250% 0px", begin);
})();
