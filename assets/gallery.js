/*
  KIM KANGMIN — home: the gallery wall.

  A dark wall with equal square openings. Behind every opening is a room with the diorama of one work, made out of the
  artist's own material and standing there at its true proportions. All rooms are seen by one eye through a long lens: the
  pointer is the visitor's head, every opening is drawn with an off-axis (asymmetric) frustum through its own square.

    · always      every room on the screen is lit and plays: films run, scenes change, things move
    · hover/focus a little more light, the eye comes nearer; the others give way only slightly
    · click       the visitor is drawn in: everything else goes dark, and the one thing one looked at grows from the size it has
                  on the wall to the size it has at rest on its page, never beyond. The last frame is the picture the page
                  opens with, at its place there (see "the flight"), so nothing changes when the pages change.
                  Esc or a press elsewhere turns it back; the browser's Back flies the whole way out again; modified
                  clicks and reduced motion are left to the browser

  One WebGL2 context, one canvas that lies inside the section and scrolls with it. Per room: a mirrored pass for the polished
  floor, then the room itself (HDR, 4x MSAA), then tone curve and dither into the rect of its .cell-win.
  The <img> in every opening stays as the fallback and fades only when its room is ready.

  Markup  .rooms > .rooms-grid > li > a.cell[data-slug] > .cell-win > img
  Assets  <this script's folder>/fx/home/   (built by content/fx/home/_src/)
  Unknown slugs get a plain room with their poster hung as a framed work.
  ?rooms-debug exposes window.__rooms (set exact time, eye, light) for looking at single states.
*/
(() => {
"use strict";
const section = document.getElementById("rooms") || document.querySelector(".rooms");
if (!section || section.dataset.ready) return;
section.dataset.ready = "1";
const SRC = (document.currentScript && document.currentScript.src) || "";
const BASE = section.dataset.base || (SRC ? new URL("fx/home/", SRC).href : "assets/fx/home/");
const V = "6";
const DEBUG = /[?&]rooms-debug/.test(location.search);
const mqReduce = DEBUG && /rooms-still/.test(location.search) ? { matches: true } : matchMedia("(prefers-reduced-motion: reduce)");
const coarse = matchMedia("(hover: none), (pointer: coarse)").matches;
const cells = [...section.querySelectorAll(".cell")].map((a, i) => ({ a, i, slug: a.dataset.slug || "", win: a.querySelector(".cell-win") || a, img: a.querySelector("img") }));
if (!cells.length || /[?&]nogl/.test(location.search)) return;
const avif = c => /\.avif$/.test(c.img && c.img.currentSrc || "");      // a browser that shows the wall's pictures as AVIF reads the others too

// ------------------------------------------------------------------------------------------------ small things
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a, k) => a.map(v => v * k);
// 3 x 3, row by row
const m3 = (a, b) => [0, 3, 6].flatMap(i => [0, 1, 2].map(j => a[i] * b[j] + a[i + 1] * b[3 + j] + a[i + 2] * b[6 + j])), v3 = (m, x, y, z = 1) => [0, 3, 6].map(i => m[i] * x + m[i + 1] * y + m[i + 2] * z), at3 = (m, x, y) => { const v = v3(m, x, y); return [v[0] / v[2], v[1] / v[2]]; };
const i3 = ([a, b, c, d, e, f, g, h, i]) => { const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = 1 / (a * A + b * B + c * C); return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v * D); };
const cols = (a, b, c) => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
// the unit square, 0 0 · 1 0 · 1 1 · 0 1, onto four points
const square = ([a, b, c, d]) => { const x1 = b[0] - c[0], x2 = d[0] - c[0], y1 = b[1] - c[1], y2 = d[1] - c[1], x = a[0] - b[0] + c[0] - d[0], y = a[1] - b[1] + c[1] - d[1], q = x1 * y2 - x2 * y1, g = (x * y2 - y * x2) / q, h = (x1 * y - y1 * x) / q; return [b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1], a[1], g, h, 1]; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TAU = Math.PI * 2;
// critically damped spring, exact for any step: o[p] goes to g without overshoot, o[v] keeps its velocity when g changes
const spring = (o, p, v, g, w, dt) => { const d = o[p] - g, q = (o[v] + w * d) * dt, f = Math.exp(-w * dt); o[v] = (o[v] - w * q) * f; o[p] = g + (d + q) * f; };

const style = document.createElement("style");
style.textContent = `
.rooms{position:relative}
.rooms .cell{-webkit-tap-highlight-color:transparent}
.rooms .cell.lit .cell-win img{opacity:0;transition:opacity 0s linear 1.25s}
.rooms-cv{position:absolute;left:0;top:0;pointer-events:none;display:block}
.rooms-cv.go{position:fixed;left:0;top:0;z-index:15}`;                    // under the header, which stays where it is on both pages
document.head.appendChild(style);

const canvas = document.createElement("canvas");
canvas.className = "rooms-cv"; canvas.setAttribute("aria-hidden", "true");
const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !DEBUG });
if (!gl) return;

// ------------------------------------------------------------------------------------------------ the room, in openings
const HW = .53, FY = -.53, LIP = .075, D0 = 3.2;           // half width and floor of the room, thickness of the wall, distance of the eye
const NL = 5;

// ------------------------------------------------------------------------------------------------ shaders
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 uVP; uniform vec3 uE; uniform float uT, uA, uB, uMir;
uniform vec3 uLP[${NL}], uLC[${NL}], uLS[${NL}];           // position · colour · (size², how much it only shines down, half width of a strip)
const float HW = ${HW}, FY = ${FY}, LIP = ${LIP};
float sat(float x){ return clamp(x, 0., 1.); }
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 irr(vec3 P, vec3 N){
  vec3 s = vec3(0.);
  for (int i = 0; i < ${NL}; i++){
    vec3 l = uLP[i]; l.x += clamp(P.x - l.x, -uLS[i].z, uLS[i].z);
    vec3 d = l - P; float r2 = dot(d, d), r = sqrt(r2) + 1e-4;
    float c = max(dot(N, d) / r * .88 + .12, 0.);
    s += uLC[i] * c / (r2 + uLS[i].x) * mix(1., sat(d.y / r * 1.15), uLS[i].y);
  }
  return s;
}
// light that comes off a picture: up to two lit rectangles, sampled coarsely from the small mip levels
uniform int uEm; uniform sampler2D uPic; uniform vec3 uEO[2], uEU[2], uEV[2]; uniform vec4 uER[2]; uniform float uEG, uELod;
vec3 spill(vec3 P, vec3 N){
  vec3 s = vec3(0.);
  for (int k = 0; k < uEm; k++){
    vec3 n = normalize(cross(uEU[k], uEV[k])); float ar = length(uEU[k]) * length(uEV[k]) / 8.;
    for (int i = 0; i < 4; i++) for (int j = 0; j < 2; j++){
      vec2 q = vec2((float(i) + .5) / 4., (float(j) + .5) / 2.);
      vec3 d = uEO[k] + uEU[k] * q.x + uEV[k] * q.y - P; float r2 = dot(d, d) + .016, r = sqrt(r2);
      float c = max(dot(N, d) / r, 0.) * max(-dot(n, d) / r * .9 + .1, 0.);
      s += textureLod(uPic, uER[k].xy + uER[k].zw * q, uELod).rgb * c * ar / r2;
    }
  }
  return s * uEG * .32;
}
`;
// the photograph a page opens with, thrown from the place of its camera back onto the thing it shows: while one flies in, the room takes its colours and its moment.
// x y z: its light there · w: how much of it there is (nothing beyond its edges)
const FOTO = `uniform sampler2D uPh; uniform vec4 uPr[3]; uniform float uPk;
vec4 foto(vec3 P){ if (uPk <= 0.) return vec4(0.); vec4 p = vec4(P, 1.); vec3 q = vec3(dot(uPr[0], p), dot(uPr[1], p), dot(uPr[2], p)); vec2 u = q.xy / q.z, e = smoothstep(vec2(-.02), vec2(.12), min(u, 1. - u)); return vec4(pow(texture(uPh, u).rgb, vec3(2.2)), q.z > 0. ? e.x * e.y : 0.); }
`;
const VS_STD = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aK; uniform float uOpen;
out vec3 vP, vN; flat out int vK;
void main(){ vP = aP; vN = aN; vK = int(aK); if (vK == 3) vP.xy *= uOpen; if (vK == 1 && aP.z > -LIP - .001) vP.z += (uOpen - 1.) * 1.2; gl_Position = uVP * vec4(vP, 1.); }`;

// ---- the shell: lip, walls, floor, ceiling
const FS_ROOM = HEAD + `in vec3 vP, vN; flat in int vK; out vec4 o;
uniform vec3 uAlb, uFl; uniform float uZB, uGloss, uRough, uWave; uniform int uStyle; uniform vec4 uSh[2]; uniform vec2 uShK[2];
uniform sampler2D uRefl, uTex; uniform vec2 uRes; uniform vec4 uRb; uniform vec2 uRs; uniform float uLip, uHW;      // uHW: half the width of the room, where it is wider than its opening
float ao(vec3 P, vec3 N){
  float k = 7.5, a = .42, r = 1.;
  if (abs(N.x) < .5) r *= (1. - a * exp(-(uHW - abs(P.x)) * k));
  if (abs(N.y) < .5) r *= (1. - a * exp(-(P.y - FY) * k)) * (1. - a * exp(-(-FY - P.y) * k));
  if (abs(N.z) < .5) r *= (1. - a * exp(-(P.z - uZB) * k));
  return r;
}
// castle stone: courses of uneven blocks, rounded at the joints
float stone(vec2 p, out float id){
  float hgt = .118, row = floor(p.y / hgt); float y = fract(p.y / hgt); float w = .15 + .05 * h11(row + 3.); float x = p.x / w + h11(row * 1.7) * 5.; float c = floor(x);
  float jl = (h21(vec2(c, row)) - .5) * .42, jr = (h21(vec2(c + 1., row)) - .5) * .42; float f = fract(x);
  if (f < jl) { c -= 1.; jr = jl; jl = (h21(vec2(c, row)) - .5) * .42; f += 1.; } else if (f > 1. + jr) { c += 1.; jl = jr; jr = (h21(vec2(c + 1., row)) - .5) * .42; f -= 1.; }
  id = h21(vec2(c, row) + 7.);
  float dx = min(f - jl, 1. + jr - f) * w, dy = min(y, 1. - y) * hgt; float q = 1. / (1. / max(dx, 1e-4) + 1. / max(dy, 1e-4)) ;
  q += (vn(p * 60.) - .5) * .0035;
  return smoothstep(.0015, .0125, q) * (.75 + .25 * id) + .16 * fbm(p * 34. + id * 9.) ;
}
void main(){
  vec3 N = normalize(vN), P = vP, V = normalize(uE - P); float a = ao(P, N);
  if (vK == 3){                                                                       // the cut through the wall
    float f = -P.z / LIP; vec3 l = irr(P + N * .02, N);
    vec3 c = vec3(.17, .165, .16) * (l * .5 + spill(P, N)) * (.25 + .75 * f) + vec3(.0135, .0130, .0124) * (1. - .6 * f) * (N.y > .5 ? 1.5 : N.y < -.5 ? .5 : 1.);
    c += vec3(.085, .080, .074) * smoothstep(.0052, .0012, -P.z) * (.35 + .65 * uB);
    o = vec4(c * uLip, 1.); return;
  }
  vec3 alb = uAlb; vec2 q = abs(N.x) > .5 ? P.zy : abs(N.y) > .5 ? P.xz : P.xy; float rough = 1.;
  if (uStyle == 1 && vK != 2){                                                        // stone
    float id, i2; vec2 e = vec2(.0016, 0.); vec2 s = q + (abs(N.x) > .5 ? vec2(N.x * 3.7, 0.) : vec2(0.));
    if (vK == 1) s = s * .62 + 4.;
    float h = stone(s, id), hx = stone(s + e, i2), hy = stone(s + e.yx, i2); vec2 g = clamp(vec2(hx - h, hy - h) / e.x * .010, -1.1, 1.1);
    vec3 U = abs(N.x) > .5 ? vec3(0, 0, 1) : vec3(1, 0, 0), W = abs(N.y) > .5 ? vec3(0, 0, 1) : vec3(0, 1, 0);
    N = normalize(N - U * g.x - W * g.y); alb *= mix(vec3(.30, .28, .26), mix(vec3(1.02, .96, .84), vec3(.84, .86, .80), id) * (.72 + .5 * id), smoothstep(.0, .55, h)) * (.75 + .5 * fbm(s * 22.));
    if (vK == 1) rough = .15 + .85 * smoothstep(.2, .8, h);
  } else {                                                                            // plaster / polished concrete: hardly there, but never flat
    float g = fbm(q * 5. + 40.) * .6 + fbm(q * 23. + 40.) * .4; alb *= .90 + .20 * g; alb *= .985 + .03 * vn(q * 420.);
  }
  vec3 L = irr(P, N) + spill(P, N); vec3 c;
  c = (vK == 1 ? uFl / max(uAlb, .01) * alb : alb) * L * a;
  if (vK == 1){
    float sh = 1.; for (int i = 0; i < 2; i++) if (uShK[i].y > 0.){ vec2 d = max(abs(P.xz - uSh[i].xy) - uSh[i].zw, 0.); sh *= 1. - uShK[i].y * exp(-dot(d, d) / (uShK[i].x * uShK[i].x)); }
    c *= sh;
    if (uGloss > 0.){
      vec2 uv = gl_FragCoord.xy / uRes; float F = .05 + .95 * pow(1. - max(V.y, 0.), 4.); vec3 r = vec3(0.);
      if (uWave > 0.){                                                                // still water
        float dz = -P.z, ux = uv.x; vec2 w = vec2(sin(P.z * 95. + uT * .9 + sin(P.x * 9. + uT * .4) * 1.4) , sin(P.z * 41. - uT * .6 + P.x * 5.)); float k = uWave * (.35 + dz);
        uv += vec2(w.x * .0035 + w.y * .0030, w.y * .0020) * k; uv.y = clamp(uv.y, uRb.y, uRb.w); uv.x = clamp(ux > uRb.z ? max(uv.x, uRb.z) : ux < uRb.x ? min(uv.x, uRb.x) : clamp(uv.x, uRb.x, uRb.z), uRs.x, uRs.y); r = textureLod(uRefl, uv, .3).rgb; F = mix(.74, .96, F); r *= vec3(.86, .93, 1.);
      } else {
        float sm = uRough * (.7 + .6 * fbm(P.xz * 7.));
        for (int i = -2; i <= 2; i++){ float f = float(i); r += textureLod(uRefl, uv + vec2(f * .0022, f * .0090) * sm, 1.2 + 1.8 * sm).rgb * (i == 0 ? .3 : abs(i) == 1 ? .22 : .13); }
        F = mix(.10, 1., F) * (.82 + .36 * fbm(P.xz * 17.));
      }
      c += r * F * uGloss * rough;
    }
  }
  o = vec4(c, 1.);
}`;

// ---- simple solids (plinth, posts, light slot)
const VS_BOX = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform vec3 uO, uS; uniform vec3 uRY; out vec3 vP, vN, vL, vM;
void main(){ vec3 p = aP * uS; vL = p; vM = aN; float c = cos(uRY.x), s = sin(uRY.x); mat3 R = mat3(c, 0, -s, 0, 1, 0, s, 0, c); float c2 = cos(uRY.y), s2 = sin(uRY.y); R = R * mat3(c2, s2, 0, -s2, c2, 0, 0, 0, 1); vP = uO + R * p; vN = R * aN; gl_Position = uVP * vec4(vP, 1.); }`;
const FS_BOX = HEAD + `in vec3 vP, vN, vL, vM; out vec4 o; uniform vec3 uCol, uGlow, uHaloC; uniform vec4 uHalo; uniform vec2 uMat; uniform float uSpec, uAl;
void main(){ vec3 N = normalize(vN), V = normalize(uE - vP); float occ = 1. - .5 * exp(-(vP.y - FY) * 9.); vec3 alb = uCol;
  if (uMat.x > .5){                                                                    // oak veneer: fine grain, upright or lying
    vec2 g = uMat.y < .5 ? vec2(vL.x + vL.z * 1.31, vL.y) : abs(vM.y) > .5 ? vL.zx : vec2(vL.y, vL.x + vL.z); float far = smoothstep(.02, .004, fwidth(g.x));
    float a = fbm(vec2(g.x * 62., g.y * 2.6)), b = fbm(vec2(g.x * 190., g.y * 11.) + 9.); alb *= .89 + .22 * a; alb *= mix(1., .84 + .32 * b, far); }
  else alb *= .9 + .2 * fbm(vP.xy * 31. + vP.z * 17.);
  vec3 c = alb * (irr(vP, N) + spill(vP, N)) * occ + uGlow;
  if (uHalo.z > 0.){ vec2 q = abs(vL.xy - uHalo.xy) - uHalo.zw; float d = length(max(q, 0.)); c += alb * uHaloC * (exp(-d * 22.) * .75 + exp(-d * 7.) * .25); }
  if (uSpec > 0.) c += irr(vP, reflect(-V, N)) * uSpec * pow(1. - max(dot(N, V), 0.), 3.);
  o = vec4(c * uAl, uAl); }`;

// ---- flat things that stand, hang or shine in a room
const VS_SPR = HEAD + `layout(location=0) in vec2 aQ; uniform vec3 uO, uU, uV; uniform vec4 uR; out vec2 vQ, vT; out vec3 vP;
void main(){ vQ = aQ; vT = uR.xy + uR.zw * aQ; vP = uO + uU * aQ.x + uV * aQ.y; gl_Position = uVP * vec4(vP, 1.); }`;
const FS_SPR = HEAD + `uniform sampler2D uPh; uniform float uPk; in vec2 vQ, vT; in vec3 vP; out vec4 o; uniform sampler2D uTex, uTex2; uniform vec4 uC, uPar; uniform vec3 uGlow; uniform float uMixT, uLitK; uniform int uMode; uniform vec4 uR2, uHz;
void main(){
  if (uMode == 0){                                           // cut-out, lit by the room as much as uLitK says
    vec4 t = texture(uTex, vT); if (uMixT > 0.) t = mix(t, texture(uTex, vT + uR2.xy), uMixT); t.a = sat((t.a - .06) / .94);
    float l = lum(t.rgb), w = smoothstep(.10, .45, l) * smoothstep(.02, .22, t.r - t.b);
    vec3 c = t.rgb * mix(vec3(1.), irr(vP, vec3(0, 0, 1)) + spill(vP, vec3(0, 0, 1)), uLitK) * uC.rgb + t.rgb * w * uGlow;
    c = mix(c, uHz.rgb, uHz.a); o = vec4(c, t.a * uC.a); if (o.a < .004) discard; o.rgb *= o.a; return; }
  if (uMode == 1){                                           // picture made of light (premultiplied, adds)
    vec3 c = texture(uTex, vT).rgb; if (uMixT > 0.) c = mix(c, texture(uTex2, vT).rgb, uMixT); if (uPk > 0.) c = mix(c, pow(texture(uPh, vT).rgb, vec3(2.2)), uPk);
    c *= smoothstep(0., uPar.x, vQ.x) * smoothstep(1., 1. - uPar.x, vQ.x) * smoothstep(0., uPar.y, vQ.y) * smoothstep(1., 1. - uPar.y, vQ.y);
    float scan = 1. - uPar.z * step(.5, fract(vQ.y * uPar.w)); o = vec4(c * uC.rgb * scan, smoothstep(.03, .22, lum(c)) * uC.a); return; }
  if (uMode == 2){                                           // a beam: bright at u = 0, opening with u
    float w = mix(uPar.x, 1., vQ.x), d = abs(vQ.y - .5) * 2. / w; float f = exp(-d * d * uPar.y) * smoothstep(1., .75, d) / w * uPar.x; f *= mix(1., smoothstep(1., .2, vQ.x), uPar.z) * smoothstep(0., .01, vQ.x);
    o = vec4(uC.rgb * f, 0.); return; }
  if (uMode == 3){                                           // soft round thing: steam, a glow
    float d = length(vQ - .5) * 2.; float f = pow(sat(1. - d), uPar.x); f *= mix(1., .55 + .9 * vn(vQ * 3.5 + uPar.zw), uPar.y); o = vec4(uC.rgb * f, f * uC.a); return; }
  if (uMode == 5){ vec3 c = texture(uTex, vT).rgb; if (uMixT > 0.) c = mix(c, texture(uTex2, vT).rgb, uMixT); if (uPk > 0.) c = mix(c, pow(texture(uPh, vT).rgb, vec3(2.2)), uPk); o = vec4(c * uC.rgb, 1.) * uC.a; return; }      // a lit screen
  if (uMode == 6){                                           // a pine against the light
    vec2 p = vec2(vQ.x - .5, vQ.y); float a = smoothstep(.022, .012, abs(p.x + .03 * sin(p.y * 6. + uPar.x * 9.))) * step(p.y, .8); for (int i = 0; i < 5; i++){ float f = float(i); vec2 q = p - vec2((h11(f * 1.7 + uPar.x) - .5) * .52, .50 + f * .085); a = max(a, smoothstep(1.08, .92, length(q / vec2(.30 - f * .028, .105)) + (vn(vQ * 34. + uPar.x * 9.) - .5) * .75)); }
    o = vec4(uC.rgb, 1.) * a * uC.a; return; }
  if (uMode == 7){                                           // the night behind a building
    vec2 p = vP.xy; vec3 c = mix(vec3(.0075, .0105, .021), vec3(.0016, .0022, .0052), smoothstep(-.5, .45, p.y)); c += uGlow * exp(-(p.y - FY) * 3.4) * exp(-p.x * p.x * 1.2) * (.55 + .9 * fbm(p * vec2(2.2, 3.4) + uT * .02));
    vec2 g = p * 44., ig = floor(g); float r = h21(ig + 3.); vec2 h = h22(ig); float d = length(g - ig - .2 - .6 * h); c += vec3(.8, .88, 1.) * smoothstep(.055, .0, d) * step(.94, r) * (.10 + .22 * h.x) * smoothstep(-.1, .3, p.y); c *= .45 + .55 * smoothstep(.0, .10, p.y - FY + .02 * vn(vec2(p.x * 9., 3.)) - .012); o = vec4(c * uC.rgb, 1.); return; }
  vec3 c = texture(uTex, vT).rgb; o = vec4(c * (irr(vP, vec3(0, 0, 1)) * uC.rgb), 1.);       // 4: a framed picture
}`;

// ---- 1  the provincial office
const FS_FAC = HEAD + FOTO + `in vec3 vP, vN, vNL; in vec3 vE; in vec2 vT; flat in ivec2 vK; out vec4 o; uniform sampler2D uTex; uniform vec4 uShow; uniform float uWin;
vec3 scene(float s, vec2 e){ vec2 u = vec2(e.x / 2000., clamp(e.y / 424., .005, .995));
  if (s < .5){ vec2 w = vec2(fbm(e * .011 + vec2(0., uT * .12)), fbm(e * .011 + vec2(9., -uT * .10))) - .47; float st = smoothstep(.12, .5, abs(fract(e.x / 140.) - .5)); u += w * vec2(.009, .03) * st; }
  vec3 c = texture(uTex, vec2(u.x, (s + clamp(u.y, .004, .996)) / 3.), -.35).rgb;
  if (s < .5) c *= .85 + .75 * pow(.5 + .5 * sin(e.x * .0075 - uT * 1.2 + e.y * .006), 7.);
  else if (s < 1.5){ float sx = 1000. + 1050. * sin(uT * .45), d = (e.x - sx) / 300.; c *= .75 + 1.3 * exp(-d * d); }
  else { vec2 g = e / 52., id = floor(g), h = h22(id + 3.); c *= .8 + .5 * vn(vec2(e.x * .006 - uT * .5, uT * .2)); vec2 p = (id + .5) * 52. + vec2(sin(uT * (.3 + h.x * .5) + h.y * 40.), cos(uT * (.25 + h.y * .5) + h.x * 40.)) * 18.; float d = length(e - p); c *= 1.5; c += mix(vec3(1., .62, .22), vec3(.3, 1., .3), step(285., p.y)) * (smoothstep(6., 2., d) * 1.8 + exp(-d * d / 90.) * .2) * pow(.5 + .5 * sin(uT * (1.1 + h.y) + h.x * 50.), 3.) * step(.35, h.x); }
  return c; }
void main(){
  vec3 N = normalize(vN); vec2 e = vE.xy; int k = vK.x; float id = float(vK.y);
  vec2 c = vec2(e.x / 8., e.y / 2.6); c.x += step(1., mod(floor(c.y), 2.)) * .5; float br = h21(floor(c)); vec2 f = fract(c); float far = smoothstep(.9, .25, fwidth(e.y) / 2.6);
  float mor = mix(1., smoothstep(0., .12, f.x) * smoothstep(0., .24, f.y), far * .55);
  vec3 alb = k == 0 ? mix(vec3(.30, .135, .095), vec3(.40, .20, .13), br) * mor : k == 3 || k == 2 ? vec3(.42, .40, .37) * (.9 + .2 * br) : vec3(.03);
  float ao = mix(.45, 1., smoothstep(0., 26., e.y < 424. ? 424. - e.y : 0.)); if (k == 2) ao *= .7;
  vec3 col = alb * irr(vP, N) * ao;
  // the show: the next scene floods the wall brick by brick from the porch
  float d = length((e - vec2(1000., 360.)) * vec2(1., 1.25)) / 1100. + (br - .5) * .16; d = max(d, .025); float m = smoothstep(-.05, .05, uShow.z * 1.40 - .05 - d);
  vec2 ep = e + vec2(0., 0.) ; vec3 s = mix(scene(uShow.x, ep), scene(uShow.y, ep), m); s *= 1. + .7 * smoothstep(.09, .0, abs(uShow.z * 1.35 - d)) * step(.001, uShow.z) * step(uShow.z, .999);
  float face = max(vNL.z, 0.) + .30 * (1. - abs(vNL.z)); s *= face * uShow.w * (k == 0 ? .78 + .44 * br : 1.);
  if (k == 1){                                                                          // glass: a lit room with its bars
    vec2 w = vT; float on = smoothstep(-.1, .5, sin(uT * .23 + h11(id * 1.7) * 6.28) + .45); bool tall = h11(0.) < 2. && e.y < 290. && abs(e.x - 1000.) < 160.;
    vec2 g = tall ? vec2(w.x * 2., w.y * 9.) : vec2(w.x * 3., w.y * 3.); vec2 aw = fwidth(g) + .02; vec2 b = smoothstep(vec2(.05) + aw, vec2(.05) - aw * .2, abs(fract(g + .5) - .5)); float bar = max(b.x, b.y);
    vec3 warm = mix(vec3(1., .62, .22), vec3(1., .78, .42), h11(id + 4.)) * (.55 + .6 * smoothstep(1., .1, w.y)) * (tall ? .62 : 1.);
    col = warm * on * uWin * (1. - .86 * bar) + vec3(.004, .005, .008) + s * .55;
  } else col += s + (k == 2 ? vec3(1., .6, .25) * .05 * uWin : vec3(0.));
  if (k == 5) col = vec3(.002);
  vec4 h = foto(vP); o = vec4(mix(col, h.rgb, h.a * uPk), 1.);
}`;
const VS_FAC = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aK; layout(location=3) in vec2 aT; uniform vec4 uPl; uniform vec2 uYaw; out vec3 vP, vN, vNL, vE; out vec2 vT; flat out ivec2 vK;
vec3 turn(vec3 p){ return vec3(uYaw.x * p.x + uYaw.y * p.z, p.y, -uYaw.y * p.x + uYaw.x * p.z); }
void main(){ vE = vec3(aP.x + 1000., 424. - aP.y, aP.z); vP = uPl.xyz + turn(aP * uPl.w); vN = turn(aN); vNL = aN; vT = aT; vK = ivec2(aK); gl_Position = uVP * vec4(vP, 1.); }`;

// ---- 2  the hologram of the board game: geometry rebuilt from the render, seen only through its plate
// a real room of the project page (mesh, baked colour and light, see content/fx/hologram-boardgame/_src/export.py) seen through its plate
const VS_SHER = HEAD + `uniform mat3 uIn; uniform vec3 uO, uEy; uniform vec4 uPl; uniform float uK; uniform vec2 uZr;      // the lens of the picture and its place in the room of the mesh; origin and step of the mesh; plate: centre, size; depth
layout(location=0) in vec3 aP; layout(location=1) in vec2 aM; layout(location=2) in vec2 aN; layout(location=3) in vec2 aR; layout(location=4) in vec2 aT;
out vec3 vP, vN, vQ; out vec2 vT, vM, vR;
void main(){ vec3 p = uO + aP * uK, h = uIn * (p - uEy); vec2 q = h.xy / h.z;        // every point goes along its line of sight onto the plate, the plate stands in the gallery
  vP = p; vT = vec2(aT.x, 1. - aT.y); vM = aM; vR = aR; vQ = h; vec3 n = vec3(aN, 1. - abs(aN.x) - abs(aN.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); vN = normalize(n);
  vec4 c = uVP * vec4(uPl.xyz + vec3(q * uPl.w, 0.), 1.); gl_Position = vec4(c.xy * h.z, c.w * (uZr.x * h.z - uZr.y), c.w * h.z); }`;
const FS_SHER = GLASS => HEAD + (GLASS ? "#define GLASS\n" : "") + `in vec3 vP, vN, vQ; in vec2 vT, vM, vR; out vec4 o; uniform sampler2D uTex, uTex2; uniform vec3 uEy; uniform vec4 uGr, uKp[2]; uniform vec3 uKc[2]; uniform float uLm, uGain, uFire;
float pane(vec2 q, vec2 h, float b){ vec2 d = smoothstep(vec2(-b), vec2(b), h - abs(q)); return d.x * d.y; }
float studio(vec3 p, vec3 r, float b){                     // what polished parts mirror: a box as large as the room, soft lights at real places
  vec3 k = (mix(vec3(-1.05, -1.9, -.02), vec3(1.05, 1.15, 1.25), step(0., r)) - p) / (r + vec3(1e-4) * (step(0., r) * 2. - 1.)); float t = min(k.x, min(k.y, k.z)); vec3 q = p + r * t; b *= .35 + t; vec3 e = smoothstep(vec3(.16), vec3(0.), abs(k - t));
  float up = .42 + 2.3 * pane(q.xy - vec2(-.18, .30), vec2(.42, .13), b) + 1.1 * pane(q.xy - vec2(.35, -.75), vec2(.30, .16), b), si = .34 + 1.5 * pane(q.yz - vec2(.05, .66), vec2(.17, .34), b), fr = .40 + 2.5 * pane(q.xz - vec2(-.52, .95), vec2(.15, .30), b) + 1.3 * pane(q.xz - vec2(.58, .80), vec2(.07, .42), b);
  vec3 w = e / max(e.x + e.y + e.z, 1e-3); return w.x * si + w.y * (r.y > 0. ? .46 : fr) + w.z * (r.z > 0. ? up : .34); }
void main(){ vec2 d2 = .5 - abs(vQ.xy / vQ.z); float ed = min(d2.x, d2.y); if (ed < 0.) discard;
  vec3 alb = texture(uTex, vT, -.5).rgb, l = texture(uTex2, vT).rgb; l *= l * uLm; vec3 N = normalize(vN), V = normalize(uEy - vP), R = reflect(-V, N), dn = fwidth(N);
  float metal = smoothstep(.08, .68, vM.x), em = vM.y * 25.5, a = max(vR.x * vR.x, .03); a = sqrt(a * a + min(.5 * dot(dn, dn), .20)); float env = studio(vP, R, .05 + a * .9), nv = 1. - max(dot(N, V), 0.);
  vec3 base = max(alb * l, vec3(1e-5)), gk = uGr.rgb * pow(base / .18, vec3(uGr.w - 1.)), hot = mix(alb, sqrt(alb), .55 * clamp(env - .9, 0., 1.)) / max(alb, vec3(.004)), F0 = mix(vec3(.04), alb, metal); l *= gk;
  vec3 c = base * gk * mix(vec3(1.), env * hot, metal); float gl = clamp(1. - vR.x, 0., 1.); c += l * (1. - metal) * (.04 + .22 * pow(nv, 5.)) * clamp(env - .75, 0., 1.) * gl * gl * 7.;
  vec3 sp = vec3(0.); for (int i = 0; i < 2; i++){ vec3 d = normalize(uKp[i].xyz - vP); float h = max(dot(N, normalize(d + V)), 0.), a2 = (a + .12) * (a + .12), k = h * h * (a2 - 1.) + 1.; sp += uKc[i] * uKp[i].w * min(a2 / (k * k), 6.) * smoothstep(-.1, .3, dot(N, d)); }
  c += F0 * sp * l * mix(.16, .20, metal); if (em > 0.) c = alb * min(em, 1.6) * .9 * uFire + c * .1;
  float g = uGain * smoothstep(0., .022, ed);
#ifdef GLASS
  float al = clamp(vR.y + pow(nv, 4.) * .55, 0., 1.); o = vec4((c * al + max(env - .5, 0.) * .06) * g, al);
#else
  o = vec4(c * g, 1.);
#endif
}`;
// the glass in front of a hologram: cut edge, a trace of sheen
const FS_GLASS = HEAD + `in vec2 vQ, vT; in vec3 vP; out vec4 o; uniform vec3 uC; uniform vec2 uSz; uniform float uSheen;
void main(){ vec2 e = (.5 - abs(vQ - .5)) * uSz; float d = min(e.x, e.y), w = fwidth(d) * 1.1 + .0012; float rim = smoothstep(w, 0., d), in2 = smoothstep(.011, .0, d);
  float top = smoothstep(.2, 1., vQ.y); vec3 V = normalize(vP - uE); float g = exp(-pow((vQ.x + vQ.y * .5 - .75 - V.x * 2.2) * 5., 2.)) ;
  o = vec4(uC * (rim * (.30 + .75 * top) + in2 * .07) + vec3(.8, .95, 1.) * g * uSheen, 0.); }`;

// ---- 4  the membrane
const VS_DOME = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; out vec3 vP, vN; out vec4 vU; void main(){ vP = aP; vN = aN; vU = aU; gl_Position = uVP * vec4(aP, 1.); }`;
const FS_DOME = HEAD + FOTO + `in vec3 vP, vN; in vec4 vU; out vec4 o; uniform sampler2D uTex, uTex2; uniform float uMixT, uGain;
vec3 pic(vec2 u){ vec3 a = texture(uTex, u).rgb; return uMixT > 0. ? mix(a, texture(uTex2, u).rgb, uMixT) : a; }
void main(){ vec3 N = normalize(vN), V = normalize(uE - vP); if (dot(N, V) < 0.) N = -N; float k = vU.w;
  if (k > 1.5){ float u = vU.x * 46., f = abs(fract(u) - .5) * 2., v = vU.y; float tr = max(max(smoothstep(.16, .08, v), smoothstep(.84, .92, v)), smoothstep(.17, .07, abs(v - f))); if (tr < .35) discard; o = vec4(vec3(.16, .16, .165) * (irr(vP, N) + spill(vP, N)) + .004, 1.); return; }
  float seam = smoothstep(.0, 1., abs(fract(vU.z) - .5) * 2.), aw = fwidth(vU.z); float line = smoothstep(1. - .022 - aw * 1.8, 1. - .008, seam);
  vec3 alb = vec3(.74, .73, .72) * (1. - .75 * line); vec3 p = pic(vU.xy) * uGain * smoothstep(0., .02, vU.x) * smoothstep(1., .98, vU.x); float c = .55 + .45 * max(dot(N, normalize(vec3(0., -.35, 0.) + vec3(0., 0., .2) - vP)), 0.);
  vec3 l = irr(vP, N); vec3 r = alb * l * .55 + p * c * alb * 1.5; vec4 h = foto(vP); if (uPk > 0.) r = mix(r, mix(r * vec3(.26, .02, .15), h.rgb, h.a), uPk); o = vec4(r, 1.); }`;

// ---- 5  a flower made of points · hanging cloth
const VS_PTS = HEAD + `uniform sampler2D uFa, uFb, uFw;      // flowers (from one to the next; the one a flight ends on): the photograph in the colour, its relief in the alpha; the points lie in it like the seeds of a sunflower
uniform float uM, uOpen, uSize, uGain, uW, uPale, uN; uniform vec4 uPl; uniform vec2 uYaw; out vec3 vC; out float vA;
float sn(vec3 p){ return sin(p.x * 1.7 + sin(p.y * 2.3 + p.z)) * cos(p.y * 1.9 + sin(p.z * 1.3 + p.x * 1.1)); }
void main(){ float id = float(gl_VertexID), r = fract(sin(id * 12.9898) * 43758.5453), r2 = fract(sin(id * 78.233 + 1.7) * 24634.6345);
  float sr = .56 * sqrt((id + .5) / uN), sa = mod(id * 2.399963, 6.2831853); vec2 p0 = sr * vec2(cos(sa), sin(sa)), p1 = p0; vec4 ca = textureLod(uFa, vec2(.5 + p0.x, .5 - p0.y), 0.), cb = textureLod(uFb, vec2(.5 + p0.x, .5 - p0.y), 0.); ca.a = (ca.a - .37) / .75 - .36; cb.a = (cb.a - .37) / .75 - .36; float d = min(length(p0) / .7, 1.), e = sat((uM - d * .40 - r * .06) / .54); e = e * e * e * (e * (e * 6. - 15.) + 10.); float fly = sin(3.14159 * e);
  float there = mix(step(-.36, ca.a), step(-.36, cb.a), e); vec4 cw = uW > 0. ? textureLod(uFw, vec2(.5 + p0.x, .5 - p0.y), 0.) : vec4(0.); cw.a = (cw.a - .37) / .75 - .36; float own = uW > 0. ? smoothstep(r * .5, .5 + r * .5, uW) : 0., is = step(-.36, cw.a); there = mix(there, is, own); if (there < .01){ gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec3(0.); vA = 0.; return; }
  ca = ca.a < -.36 ? vec4(cb.rgb, cb.a - .2) : ca; cb = cb.a < -.36 ? vec4(ca.rgb, ca.a - .2) : cb; vec3 p = vec3(mix(p0, p1, e), mix(ca.a, cb.a, e) * .50); vec3 c = mix(ca.rgb, cb.rgb, e); if (is > 0.){ p.z = mix(p.z, cw.a * .50, own); c = mix(c, cw.rgb, own); } c = mix(c, vec3(2.0, 1.8, 1.05) * dot(c, vec3(.3, .6, .1)), .42 * uPale);
  vec3 w = vec3(p.xy * 3.1, uT * .5); vec3 n = vec3(sn(w), sn(w + 11.3), sn(w + 23.1));
  p += n * (.007 + .012 * uA) * vec3(1., 1., 1.6); p += (n * .22 + vec3(0., 0., .16 * (r2 + .3))) * fly;
  float br = .5 + .5 * sin(uT * .55 - length(p.xy) * 5.); p.z += br * .035 * (.4 + uA); p.xy *= 1. + .035 * br * uA;
  float op = uOpen; float q = sat(op * 1.6 - length(mix(p0, p1, e)) * 1.1 + .1); q = q * q * (3. - 2. * q); p.xy *= mix(.05, 1., q); p.z = mix(-.12 + .25 * r2, p.z, q); p += (vec3(r, r2, fract(r * 7.3)) - .5) * .5 * (1. - q) * q * 2.;
  float cy = cos(uYaw.x), sy = sin(uYaw.x), cx = cos(uYaw.y), sx = sin(uYaw.y); p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z); p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
  vec3 P = uPl.xyz + p * uPl.w; gl_Position = uVP * vec4(P, 1.); gl_PointSize = max(min(uSize / gl_Position.w * (1. + fly * .25), uSize * 1.7), 1.1) * smoothstep(.0, .5, there);
  vC = c * uGain * (.72 + .7 * smoothstep(-.12, .20, p.z)) * (1. + .5 * fly); vA = q; }`;
const FS_PTS = `#version 300 es
precision highp float; in vec3 vC; in float vA; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = (1. - smoothstep(.80, 1.05, r)) * vA; if (a < .1) discard; o = vec4(vC, a); }`;
const VS_CLOTH = HEAD + `layout(location=0) in vec2 aQ; uniform vec4 uCl, uCw; out vec3 vP, vN; out vec2 vQ;      // centre x, z, width, phase · turn, fold, sway
vec3 at(vec2 q){ float x = (q.x - .5) * uCl.z, f = sin(q.x * uCl.z * 88. + uCl.w * 7. + sin(q.y * 3. + uCl.w) * .6) * .5 + sin(q.x * uCl.z * 37. + uCl.w * 3.) * .7; float z = f * .010 * uCw.y + sin(uT * .5 + uCl.w * 5. + q.y * 2.4) * .012 * (1. - q.y) * uCw.z; float s = sin(uCw.x), c = cos(uCw.x); return vec3(uCl.x + c * x + s * z + sin(uT * .37 + uCl.w * 3.) * .010 * (1. - q.y) * uCw.z, mix(FY + .035, -FY, q.y), uCl.y - s * x + c * z); }
void main(){ vec2 e = vec2(.004, 0.); vP = at(aQ); vec3 a = at(aQ + e) - vP, b = at(aQ + e.yx) - vP; vN = normalize(cross(a, b)); vQ = aQ; gl_Position = uVP * vec4(vP, 1.); }`;
const FS_CLOTH = HEAD + `in vec3 vP, vN; in vec2 vQ; out vec4 o; uniform sampler2D uTex, uTex2; uniform float uGain, uAl, uMixT; uniform vec3 uPj;
void main(){ vec3 N = normalize(vN), d = vP - uPj; vec2 s = d.xy / abs(d.z); vec2 u = vec2(.5 + s.x * .60, .5 - s.y * .60 * 16. / 9.);      // the projector stands behind: its picture hangs in space, not on the cloth
  vec3 p = texture(uTex, u).rgb; if (uMixT > 0.) p = mix(p, texture(uTex2, u).rgb, uMixT); float th = .65 + .35 * abs(N.z); float e = smoothstep(0., .02, vQ.x) * smoothstep(1., .98, vQ.x); float weave = .93 + .07 * sin(vQ.x * 900.);
  vec3 c = vec3(.50, .49, .52) * irr(vP, N * sign(N.z)) * .42 * (.55 + .6 * abs(N.z) + .5 * N.x) + p * uGain * th * (.7 + .9 * pow(abs(N.z), 4.));
  float hem = 1. - .35 * smoothstep(.02, .0, min(vQ.x, 1. - vQ.x)); o = vec4(c * weave * hem, 1.) * uAl * e; }`;

// ---- 6  two walls that meet
const VS_WALL = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; layout(location=3) in float aK; out vec3 vP, vN; out vec4 vU; flat out int vK; void main(){ vP = aP; vN = aN; vU = aU; vK = int(aK); gl_Position = uVP * vec4(aP, 1.); }`;
const FS_WALL = HEAD + FOTO + `in vec3 vP, vN; in vec4 vU; flat in int vK; out vec4 o; uniform sampler2D uTex, uTex2, uAlbT; uniform float uMixT, uGain;
void main(){ vec3 N = normalize(vN); vec3 alb = vec3(.62); float v = vU.w;                           // vU: video uv · distance from the corner, height (sheet units)
  float q = vU.z; if (vK == 0 && q > 1.88) q = .82 + abs(mod(q - 1.88 + 1.06, 2.12) - 1.06); if (vK == 1 && q > 2.28) q = 1.05 - (q - 2.28) * .8;      // the photograph shows the walls up to here, the rest is laid on from it
  if (v < 2.){ vec2 t = vK == 0 ? vec2((1.88 - q) * 440. / 1715., 0.) : vec2((704. + q * 440.) / 1715., 0.); t.y = 1. - v / 2.; if (vK == 0 && vU.z < .3) alb = vec3(.55); else alb = textureGrad(uAlbT, vec2(t.x, clamp(t.y, .004, .996)), vec2(dFdx(vU.z) * .2566, dFdx(t.y)) * .75, vec2(dFdy(vU.z) * .2566, dFdy(t.y)) * .75).rgb; }
  if (vK == 1 && v > 1.985) alb = mix(vec3(.45), vec3(.60), smoothstep(1.985, 2.06, v)); if (vK == 0 && v > 1.86) alb = vec3(.35);
  if (vK == 0) alb *= vec3(.72, .72, .74);
  vec3 p = texture(uTex, vU.xy).rgb; if (uMixT > 0.) p = mix(p, texture(uTex2, vU.xy).rgb, uMixT);
  float m = step(0., vU.x) * step(vU.x, 1.) * smoothstep(-.004, .004, vU.y) * smoothstep(1.004, .996, vU.y) * (vK == 0 ? step(.28, vU.z) : 1.);
  float ao = (1. - .35 * exp(-vU.z * 5.)) * (1. - .35 * exp(-v * 4.));
  vec3 c = alb * ((irr(vP, N) + spill(vP, N) * .5) * ao + p * m * uGain * (vK == 0 ? 1.25 : 1.)); vec4 h = foto(vP); o = vec4(mix(c, h.rgb, h.a * uPk), 1.); }`;

// ---- 7  grass on a turned square: centre x y z, half size · height, turn
const VS_BLADE = HEAD + `layout(location=0) in vec2 aQ; uniform vec4 uAr; uniform vec3 uBl; out vec3 vC;
void main(){ float i = float(gl_InstanceID); vec2 r = vec2(h11(i * .731 + 1.), h11(i * 1.317 + 5.)) * 2. - 1.; float h = uBl.x * (.45 + .75 * h11(i * 2.1 + 2.)); float an = h11(i + 9.) * 6.28, le = (.3 + .7 * h11(i * 3.3)) * h; vec3 B = uAr.xyz + vec3(uBl.y * r.x + uBl.z * r.y, 0., -uBl.z * r.x + uBl.y * r.y) * uAr.w;
  float w = .0013 * (1. - aQ.y * .85); vec2 dr = vec2(cos(an), sin(an)); float wd = sin(uT * .9 + B.x * 17. + B.z * 15.) * .0016; vec3 P = B + vec3(dr.x * le * aQ.y * aQ.y + wd * aQ.y, h * aQ.y, dr.y * le * aQ.y * aQ.y); P.x += (aQ.x - .5) * 2. * w; vec3 N = normalize(vec3(dr.x * .5, .8, dr.y * .5 + .35));
  vec3 l = irr(P, N); vec3 g = mix(vec3(.16, .20, .020), vec3(.46, .46, .075), h11(i * 5.1) * .7 + .3 * aQ.y); vC = g * l * mix(.30, 1.15, aQ.y); gl_Position = uVP * vec4(P, 1.); }`;
const FS_COL = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }`;

const VS_FULL = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
const FS_OUT = `#version 300 es
precision highp float; uniform sampler2D uHdr; uniform vec2 uAt, uTo; uniform float uAlpha, uExp, uSeed; out vec4 o;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec2 f = gl_FragCoord.xy - uAt; vec3 c = textureLod(uHdr, f / uTo, 0.).rgb * uExp; float m = max(c.r, max(c.g, c.b)); c *= (m < .6 ? 1. : (.6 + .4 * (1. - exp(-(m - .6) / .4))) / m); c = mix(c, vec3(max(max(c.r, c.g), c.b)), .12 * smoothstep(1.2, 5., m));
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (h21(gl_FragCoord.xy + uSeed) - .5) / 255.; o = vec4(max(c, 0.) * uAlpha, uAlpha); }`;

// ---- the flight: wall and room seen by one eye; at the end the picture the page opens with lies on what it shows, and everything around it is dark
const FS_END = `#version 300 es
precision highp float; uniform sampler2D uHdr, uWall, uPhoto; out vec4 o;
uniform mat3 uToWall, uToPic; uniform vec4 uOp0, uTo2; uniform vec3 uLand; uniform vec2 uSc; uniform float uExp, uDim, uSeed, uIn, uOpen;      // uLand: how much the picture is there, how soft its edge, how dark it is around it
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 tone(vec3 c){ float m = max(c.r, max(c.g, c.b)); c *= (m < .6 ? 1. : (.6 + .4 * (1. - exp(-(m - .6) / .4))) / m); return mix(c, vec3(max(max(c.r, c.g), c.b)), .12 * smoothstep(1.2, 5., m)); }
void main(){ vec2 p = gl_FragCoord.xy / uTo2.xy; vec3 n = vec3(p * 2. - 1., 1.), h = uToWall * n, g = uToPic * n; vec2 q = h.xy / h.z, e = (uOpen - abs(q)) / max(fwidth(q), 1e-6), t = g.xy / g.z, f = min(t, 1. - t);
  float k = uIn > .5 ? 1. : h.z > 0. ? clamp(min(e.x, e.y) + .5, 0., 1.) : 0.; vec4 c = vec4(0.);
  if (k < 1.){ vec2 u = (uOp0.xy + uOp0.zw * q) * .5 + .5; if (h.z > 0. && u == clamp(u, 0., 1.)) c = texture(uWall, u) * uDim; }                       // the wall one flies through, as it was
  if (k > 0.) c = mix(c, vec4(srgb(tone(min(textureLod(uHdr, p * uSc, 0.).rgb * uExp, vec3(14.)))), 1.), k);
  vec2 w = max(vec2(uLand.y), fwidth(t)), s = smoothstep(-.5 * w, w, f); float m = g.z > 0. ? s.x * s.y : 0.; vec2 d = smoothstep(-w, vec2(0.), f); c.rgb *= 1. - uLand.z * (1. - (g.z > 0. ? d.x * d.y : 0.));
  if (uLand.x > 0.) c.rgb = mix(c.rgb, texture(uPhoto, clamp(t, 0., 1.)).rgb, uLand.x * m);
  float a = mix(c.a, 1., uTo2.z); o = vec4(max(c.rgb + (h21(gl_FragCoord.xy + uSeed) - .5) / 255., 0.) * (c.a > 0. ? a / max(c.a, a) : 1.), a); }`;
// what is written under the openings, as part of the wall
const FS_LAY = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec4 uTo2; out vec4 o; void main(){ vec2 p = gl_FragCoord.xy / uTo2.xy; o = texture(uTex, vec2(p.x, 1. - p.y)); }`;

// ------------------------------------------------------------------------------------------------ GL helpers
let P = {}, G = {}, lost = false, black = null, hf = true, aniso = null, maxS = 4;
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); p["s" + t] = x; }
  gl.linkProgram(p); return { p, u: null };
}
function ready(q) {
  if (q.u) return true;
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { if (gl.isContextLost()) return false; throw new Error(gl.getShaderInfoLog(q.p["s" + gl.VERTEX_SHADER]) + "\n" + gl.getShaderInfoLog(q.p["s" + gl.FRAGMENT_SHADER]) + "\n" + gl.getProgramInfoLog(q.p)); }
  q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i), k = a.name.replace("[0]", ""); q.u[k] = { l: gl.getUniformLocation(q.p, a.name), t: a.type, arr: a.size > 1 }; }
  gl.useProgram(q.p); [["uTex", 0], ["uTex2", 1], ["uRefl", 2], ["uPic", 3], ["uAlbT", 4], ["uHdr", 0], ["uWall", 1], ["uPhoto", 2], ["uFa", 5], ["uFb", 6], ["uFw", 4], ["uPh", 2]].forEach(([k, i]) => q.u[k] && gl.uniform1i(q.u[k].l, i));
  return true;
}
let cur = null;
function set(o) {
  for (const k in o) { const u = cur.u[k]; if (!u) continue; const v = o[k];
    switch (u.t) {
      case gl.FLOAT: u.arr ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, true, v); break; default: gl.uniform1i(u.l, v);
    } }
}
function use(q, c) { ready(q); cur = q; gl.useProgram(q.p); if (c) set(c.u); return q; }
const unit = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t || black); };
function vao(data, sizes, idx, types) {       // float attributes, tightly packed
  const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const st = sizes.reduce((a, n) => a + n, 0) * 4; let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; });
  let n = data.length * 4 / st; if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); n = idx.length; }
  gl.bindVertexArray(null); return { v, n, i: idx ? (idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT) : 0 };
}
function draw(m, mode) { gl.bindVertexArray(m.v); m.i ? gl.drawElements(mode || gl.TRIANGLES, m.n, m.i, 0) : gl.drawArrays(mode || gl.TRIANGLES, 0, m.n); }
const param = (t, mip, rep) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
const bitmaps = {};
function bitmap(url) {
  return bitmaps[url] || (bitmaps[url] = (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); const b = await r.blob();
    try { return await createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }
    catch (e) { const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); return im; }
  })());
}
const asset = n => BASE + n + "?v=" + V;
async function tex(url, rep, fmt) {
  const bm = await bitmap(url); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, fmt || gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bm); gl.generateMipmap(gl.TEXTURE_2D); param(t, true, rep); t.w = bm.width; t.h = bm.height; return t;
}
// a film: its first frame is the still, so the picture simply starts to move; if the browser refuses, the still stays until the first touch
const films = []; const kick = () => { for (const f of films) if (f.on && f.el && f.el.paused) { f.no = false; f.play(); } }; for (const e of ["pointerdown", "touchend", "keydown"]) addEventListener(e, kick, { passive: true, capture: true });
class Film {
  constructor(name, src, still) { this.name = name; this.src = src; this.stillSrc = still; this.el = null; this.tex = null; this.mix = 0; this.fresh = false; this.still = null; this.on = false; this.no = false; this.wait = films.length * .22; films.push(this); }
  async load() { this.still = await tex(this.stillSrc || asset(this.name + ".jpg")); this.mix = 0; this.tex = null; }
  play() { const v = this.el; if (this.asked) return; this.asked = true; const p = v.play(); if (p) p.catch(e => { if (e && e.name === "NotAllowedError") this.no = true; }).then(() => { this.asked = false; }); else this.asked = false; }
  want(on, dt) {
    if (on && this.wait > 0) { this.wait -= dt; return; } this.on = on;
    if (on && !this.el && !hush) {
      const v = this.el = document.createElement("video"); v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.preload = "auto"; v.disablePictureInPicture = true; v.src = (this.src || asset(this.name + ".mp4")) + (this.from ? "#t=" + this.from : "");      // from: the second of the picture its page opens with; the still is that frame
      const cb = () => { this.fresh = true; v.requestVideoFrameCallback(cb); }; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(cb);
      v.addEventListener("error", () => { this.bad = true; });
    }
    const v = this.el; if (!v || this.bad) return;
    if (on && v.paused && !this.no && !this.held) this.play();
    if (!on && !v.paused && !this.asked) v.pause(); if (this.off) return;
    if (!v.requestVideoFrameCallback) this.fresh = !v.paused && v.currentTime !== this.at;
    if (this.fresh && v.readyState >= 2 && v.videoWidth) {
      this.fresh = false; this.at = v.currentTime; const first = !this.tex; if (first) this.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      if (first) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, v); param(this.tex, true); } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, v);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    if (this.tex) this.mix = Math.min(1, this.mix + dt * (this.held ? 2.6 : 1.6));
  }
  // softly to another moment, and there it waits: what is on now stays while the other comes up
  jump(t) { const v = this.el; if (!v || v.readyState < 2 || !this.tex || !(t >= 0)) return; if (this.still) gl.deleteTexture(this.still); this.still = this.tex; this.tex = null; this.mix = 0; this.fresh = false; this.off = this.held = true; v.pause(); v.addEventListener("seeked", () => { this.off = false; this.fresh = true; }, { once: true }); v.currentTime = t; }
  free() { this.held = this.off = false; }
  bind() { unit(0, this.mix >= 1 ? this.tex : this.still); unit(1, this.tex); return this.mix >= 1 ? 0 : ss(0, 1, this.mix); }
  get pic() { return this.mix > .5 ? this.tex : this.still; }
}

// ------------------------------------------------------------------------------------------------ meshes every room uses
function shell(zb, hw) {                 // with hw the room is open: only the cut through the wall and a floor
  const d = [], q = (a, b, c, e, n, k) => { for (const p of [a, b, c, a, c, e]) d.push(...p, ...n, k); }, o = .5, w = HW, f = FY, z1 = -LIP;
  for (const s of [-1, 1]) { q([s * o, -o, 0], [s * o, -o, z1], [s * o, o, z1], [s * o, o, 0], [-s, 0, 0], 3); q([-o, s * o, 0], [o, s * o, 0], [o, s * o, z1], [-o, s * o, z1], [0, -s, 0], 3); }
  const W2 = hw || w; if (!hw) for (const s of [-1, 1]) q([s * w, f, z1], [s * w, f, zb], [s * w, -f, zb], [s * w, -f, z1], [-s, 0, 0], 0);
  if (!hw) q([-w, f, zb], [w, f, zb], [w, -f, zb], [-w, -f, zb], [0, 0, 1], 0); if (!hw) q([-w, -f, zb], [w, -f, zb], [w, -f, z1], [-w, -f, z1], [0, -1, 0], 2);
  const nf = d.length / 7; q([-W2, f, z1], [W2, f, z1], [W2, f, zb], [-W2, f, zb], [0, 1, 0], 1);
  const m = vao(new Float32Array(d), [3, 3, 1]); m.nf = nf; return m;
}
function common() {
  const b = [], F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const n of F) { const u = [n[1], n[2], n[0]], v = [n[2], n[0], n[1]]; const c = (s, t) => [0, 1, 2].map(i => (n[i] + u[i] * s + v[i] * t) * .5); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) b.push(...c(s, t), ...n); }
  const prism = (pts, smooth) => { const d = [], n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], e = [q[1] - p[1], p[0] - q[0]], l = Math.hypot(...e) || 1, N = r => smooth ? [r[0] * 2, 0, r[1] * 2] : [e[0] / l, 0, e[1] / l], v = (r, y, m) => d.push(r[0], y, r[1], ...m);
    v(p, -.5, N(p)); v(q, -.5, N(q)); v(q, .5, N(q)); v(p, -.5, N(p)); v(q, .5, N(q)); v(p, .5, N(p)); for (const y of [-.5, .5]) { const m = [0, y * 2, 0]; v([0, 0], y, m); v(p, y, m); v(q, y, m); } } return vao(new Float32Array(d), [3, 3]); };
  const round = (n, e) => [...Array(n).keys()].map(i => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); return [.5 * Math.sign(c) * Math.pow(Math.abs(c), e), .5 * Math.sign(s) * Math.pow(Math.abs(s), e)]; });
  const fr = [], tp = .50; for (let k = 0; k < 4; k++) { const ro = (x, z) => k === 0 ? [x, z] : k === 1 ? [z, -x] : k === 2 ? [-x, -z] : [-z, x], v = (x, y, z) => { const p = ro(x, z), n = ro(0, .9); fr.push(p[0], y, p[1], n[0], .43, n[1]); }, a = .5, b = .5 * tp; v(-a, -.5, a); v(a, -.5, a); v(b, .5, b); v(-a, -.5, a); v(b, .5, b); v(-b, .5, b); }
  G = { cyl: prism(round(72, 1), true), slab: prism(round(128, .13), false), frus: vao(new Float32Array(fr), [3, 3]), box: vao(new Float32Array(b), [3, 3]), quad: vao(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), [2]), none: { v: gl.createVertexArray(), n: 3, i: 0 }, shells: {} };
}
const blend = on => { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } };
// c: what a room is drawn with
function box(c, O, S, col, o = {}) { use(P.box, c); set({ uO: O, uS: S, uRY: [o.ry || 0, o.rz || 0, 0], uCol: col, uGlow: o.glow || [0, 0, 0], uSpec: o.spec || 0, uMat: o.mat || [0, 0], uAl: o.al || 1, uHalo: o.halo || [0, 0, 0, 0], uHaloC: o.haloC || [0, 0, 0] }); draw(o.mesh || G.box); }
function sprite(c, t, O, U, Vv, R, o) { use(P.spr, c); if (t) unit(0, t); set(Object.assign({ uO: O, uU: U, uV: Vv, uR: R, uC: [1, 1, 1, 1], uPar: [.02, .02, 0, 0], uGlow: [0, 0, 0], uMixT: 0, uLitK: 0, uMode: 0, uPk: 0, uR2: [0, 0, 0, 0], uHz: [0, 0, 0, 0] }, o)); draw(G.quad); }
const WARM = [1, .915, .80], COOL = [.80, .90, 1];
const slot = (c, k = 1) => { if (!c.mir) box(c, [0, .5265, -.34], [.74, .008, .010], [.02, .02, .02], { glow: mul(WARM, (.35 + .9 * c.b) * k) }); };
const house = (c, k = 1, col = WARM) => ({ p: [0, .50, -.36], c: mul(col, .120 * c.b * k), s: [.03, .25, .34] });

// ------------------------------------------------------------------------------------------------ the rooms
// every work stands in its opening at its own proportions; ey: how high the eye is held in front of it
const ROOMS = {}, h1 = p => { p = (p * .1031) % 1; p *= p + 33.33; p *= p + p; return p % 1; }, r2 = Math.SQRT1_2;
const lift = c => .45 + .75 * c.a;             // 1 at rest, 1.2 under the pointer

// 1 — Light and Night: the main building of the provincial office, whole (elevation and depths as in web/fx/chungbuk-media-facade.js)
ROOMS["chungbuk-media-facade"] = () => {
  const S = .00057, AT = [-.004, -.80], YAW = .40, cy = Math.cos(YAW), sy = Math.sin(YAW); let m, t, ppl, sc = 0, nx = 1, pr = 0, hold = 0;
  const at = (x, Y, z) => { const a = (x - 1000) * S, b = z * S; return [AT[0] + cy * a + sy * b, FY + (424 - Y) * S, AT[1] - sy * a + cy * b]; };
  const mesh = () => {
    const V = [], px = (x, Y, z) => [x - 1000, 424 - Y, z]; let id = 0;
    const quad = (a, b, c, d, n, k, i, uv) => { const T = uv || [[0, 0], [0, 0], [0, 0], [0, 0]], Q = [a, b, c, d]; for (const j of [0, 2, 1, 0, 3, 2]) V.push(...Q[j], ...n, k, i || 0, ...T[j]); };
    const front = (x0, x1, Y0, Y1, z, k, holes = []) => { const X = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].sort((p, q) => p - q), Y = [...new Set([Y0, Y1, ...holes.flatMap(h => [h[2], h[3]])])].sort((p, q) => p - q);
      for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2; if (holes.some(h => cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3])) continue; quad(px(X[i], Y[j], z), px(X[i + 1], Y[j], z), px(X[i + 1], Y[j + 1], z), px(X[i], Y[j + 1], z), [0, 0, 1], k); } };
    const block = (x0, x1, Y0, Y1, z0, z1, k, holes) => { front(x0, x1, Y0, Y1, z1, k, holes); quad(px(x0, Y0, z0), px(x0, Y0, z1), px(x0, Y1, z1), px(x0, Y1, z0), [-1, 0, 0], k); quad(px(x1, Y0, z1), px(x1, Y0, z0), px(x1, Y1, z0), px(x1, Y1, z1), [1, 0, 0], k);
      quad(px(x0, Y0, z0), px(x1, Y0, z0), px(x1, Y0, z1), px(x0, Y0, z1), [0, 1, 0], k === 0 ? 5 : k); quad(px(x0, Y1, z1), px(x1, Y1, z1), px(x1, Y1, z0), px(x0, Y1, z0), [0, -1, 0], k); };
    const opening = (x0, x1, Y0, Y1, z, r) => { const b = z - r; id++;
      quad(px(x0, Y0, z), px(x0, Y0, b), px(x0, Y1, b), px(x0, Y1, z), [1, 0, 0], 2, id); quad(px(x1, Y0, b), px(x1, Y0, z), px(x1, Y1, z), px(x1, Y1, b), [-1, 0, 0], 2, id); quad(px(x0, Y0, z), px(x1, Y0, z), px(x1, Y0, b), px(x0, Y0, b), [0, -1, 0], 2, id); quad(px(x0, Y1, b), px(x1, Y1, b), px(x1, Y1, z), px(x0, Y1, z), [0, 1, 0], 2, id);
      quad(px(x0, Y0, b), px(x1, Y0, b), px(x1, Y1, b), px(x0, Y1, b), [0, 0, 1], 1, id, [[0, 0], [1, 0], [1, 1], [0, 1]]); };
    const winX = [55.5, 140, 225, 310, 396, 496, 611.5, 722.3], rows = [[104.6, 170.5], [230.8, 297], [335.3, 401]];
    for (const s of [0, 1]) { const mr = r => s ? [2000 - r[1], 2000 - r[0], r[2], r[3]] : r, holes = []; rows.forEach(r => winX.forEach(x => holes.push(mr([x, x + 46.3, r[0], r[1]]))));
      const w = mr([0, 813, 52.5, 401]); block(...w, -190, 0, 0, holes); holes.forEach(h => { opening(...h, 0, 19); if (h[3] < 400) block(h[0], h[1], h[3], h[3] + 3, 0, 4.5, 3); });
      const c0 = mr([-6, 813, 39.5, 46.5]), c1 = mr([-3, 813, 46.5, 52.5]), c2 = mr([-3, 813, 401, 424]); block(...c0, -200, 17, 3); block(...c1, -190, 10, 3); block(...c2, -190, 5, 3); }
    const tall = [[848, 879], [914.2, 946], [981, 1018.6], [1053.8, 1085.4], [1120.8, 1152]].map(q => [q[0], q[1], 48.5, 289.6]), lw = [[848, 879, 335.3, 401], [1120.8, 1152, 335.3, 401]];
    block(813, 1187, 5, 424, -190, 66, 0, [...tall, ...lw]); tall.forEach(h => opening(...h, 66, 22)); lw.forEach(h => opening(...h, 66, 19)); block(809.5, 1190.5, 0, 5, -195, 75, 3);
    const zb = 100; block(905, 1095, 300, 424, 66, 200, 3, [[946, 1053.8, 331.5, 424]]);
    quad(px(946, 331.5, 200), px(946, 331.5, zb), px(946, 424, zb), px(946, 424, 200), [1, 0, 0], 3); quad(px(1053.8, 331.5, zb), px(1053.8, 331.5, 200), px(1053.8, 424, 200), px(1053.8, 424, zb), [-1, 0, 0], 3); quad(px(946, 331.5, 200), px(1053.8, 331.5, 200), px(1053.8, 331.5, zb), px(946, 331.5, zb), [0, -1, 0], 3);
    const doors = [[946, 962.3], [978.3, 1021.6], [1037.5, 1053.8]].map(q => [q[0], q[1], 343.5, 424]); front(946, 1053.8, 331.5, 424, zb, 3, doors); doors.forEach(h => opening(...h, zb, 10));
    block(897.5, 1102.5, 290, 292.6, 66, 208, 3); block(901.5, 1098.5, 292.6, 300, 66, 204, 3);
    return vao(new Float32Array(V), [3, 3, 2, 2]);
  };
  const L1 = [[cy * S, 0, -sy * S], [0, S, 0], [sy * S, 0, cy * S], at(0, 424, 0)], SHOT = 0, TINT = [[.20, .34, .62], [.72, .26, .09], [.30, .36, .12]],      // SHOT: the scene of the photo the page opens with; a flight goes in while it plays
  TREE = [[-120, 170, 1.1], [150, 210, .92], [430, 190, 1.05], [640, 250, .8], [1330, 240, .85], [1560, 190, 1], [1800, 220, .95], [2060, 160, 1.1]];
  return { zb: -1.7, hw: 1.3, ey: .40, land: { map: L1, plane: [at(0, 424, 40), [cy * S, 0, -sy * S], [0, S, 0]] }, ground: 1, alb: [.05, .05, .055], fl: [.050, .050, .055], gloss: .85, rough: .8, style: 4, focus: -.16,
    async load() { const r = await Promise.all([tex(asset("facade.webp")), tex(asset("ppl.webp"))]); t = r[0]; ppl = r[1]; m = mesh(); },
    step(c, dt) { if (fly && fly.c === c && fly.dir > 0) { if (!fly.sk) { fly.sk = 1; if (pr > .5) sc = nx; if (sc !== SHOT) { nx = SHOT; pr = 1e-3; } else pr = 0; } if (pr) pr = Math.min(.999, pr + dt / 1.2); return; } hold += dt; if (pr > 0 || hold > 5.2) { hold = 0; pr = Math.min(1, pr + dt / 2.8); if (pr >= 1) { sc = nx; nx = (nx + 1) % 3; pr = 0; } } },
    gain(c) { return 1.15 * lift(c); }, tint() { const k = ss(.1, .9, pr); return TINT[sc].map((v, i) => mix(v, TINT[nx][i], k)); },
    lights(c) { return [{ p: [-.3, .5, .2], c: mul([.55, .70, 1], .040 * c.b), s: [.05, 0, .5] }]; },
    em(c) { const o = at(0, 0, 70), u = add(at(2000, 0, 70), o, -1); return { t, g: [1.5, 2.0, 2.6][sc] * this.gain(c), lod: 5, r: [{ o, u, v: [0, -424 * S, 0], uv: [0, (sc + .02) / 3, 1, .31] }] }; },
    draw(c) { const g = this.gain(c), ti = this.tint(), go = 1 - ss(.10, .55, c.k);
      sprite(c, null, [-1.3, FY - .05, -1.65], [2.6, 0, 0], [0, 1.95, 0], [0, 0, 1, 1], { uMode: 7, uC: [1, 1, 1, 1], uGlow: mul(ti, .075 * g) });
      use(P.fac, c); unit(0, t); set(Object.assign({ uPl: [AT[0], FY, AT[1], S], uYaw: [cy, sy], uShow: [sc, nx, pr > 0 ? mix(pr, ss(0, 1, pr), .7) : 0, g], uWin: .34 * c.b * go }, thrown(c, ss(.25, .65, c.k), at(1000, 200, 0), L1))); draw(m);
      blend(true);                                                          // the search lights of the opening night: thin, straight up
      for (const [x, Y, r, w, k] of [[120, 40, .62, .010, 1], [300, 40, .78, .009, .8], [1080, 0, -.10, .007, .7], [1420, 40, -.05, .008, .9], [1660, 40, .10, .008, .8], [1900, 40, .22, .008, .7]]) { const L = 1.5, q = r * .5 + Math.sin(c.t * .13 + x) * .05, dx = Math.sin(q), dy = Math.cos(q), O = at(x, Y, -120), e = k * c.b * 1.15 * go;
        for (const [W2, a, sh] of [[w, .9, 2.2], [w * 6, .055, 2.0]]) sprite(c, null, add(O, [dy * W2 / 2, -dx * W2 / 2, 0]), [dx * L, dy * L, 0], [-dy * W2, dx * W2, 0], [0, 0, 1, 1], { uMode: 2, uC: [.20 * e * a, .34 * e * a, .80 * e * a, 0], uPar: [.8, sh, 1, 0] }); }
      for (const [x, z, s] of TREE) { const p = at(x, 424, z), h = 175 * S * s; sprite(c, null, [p[0] - h * .55, FY, p[2]], [h * 1.1, 0, 0], [0, h, 0], [0, 0, 1, 1], { uMode: 6, uC: [.0035, .0045, .004, go], uPar: [x * .01, 0, 0, 0] }); }
      const man = (u0, u1, x, z, f) => { const h = 46 * S, w = h * (u1 - u0) * 480 / 390, p = at(x, 424, z); sprite(c, ppl, [p[0] - w / 2, FY, p[2]], [w, 0, 0], [0, h, 0], f ? [u1, 1, u0 - u1, -1] : [u0, 1, u1 - u0, -1], { uC: [.003, .003, .004, go] }); };
      if (go > .01) { man(0, .27, 790, 330); man(.34, .62, 905, 400, 1); man(.82, 1, 960, 405); man(0, .27, 1230, 360, 1); man(.34, .62, 1275, 372); man(0, .27, 420, 420); man(.82, 1, 470, 425); man(.34, .62, 1640, 330, 1); }
      blend(false); } };
};

// 2 — Sherlock Holo: a real room of the board game (the scroll study, room 06 of its page, the picture its page opens with) behind a small square window in a castle room
ROOMS["hologram-boardgame"] = cell => {
  let t, l, f, m, k; const SZ = .56, C = [0, -.095, -.56];
  // the room behind the glass is seen as in the picture its page opens with: from where that camera stood (data-lens, in the units of the mesh: right, away, up), a little
  // nearer on the wall (CUT: left, top, size of that part of the picture), the whole of it at the end of the flight. Round that place the eye goes with the visitor's, the middle of the room stays
  const L = cell.el.dataset.lens.split(" ").map(Number), A = [0, 1, 2, 4, 5, 6, 8, 9, 10].map(i => L[i]), a4 = [L[3], L[7], L[11]], unit3 = v => mul(v, 1 / Math.hypot(...v)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const E1 = mul(v3(i3(A), ...a4), -1), n = unit3(A.slice(6)), rt = unit3([n[1], -n[0], 0]), up = [rt[1] * n[2] - rt[2] * n[1], rt[2] * n[0] - rt[0] * n[2], rt[0] * n[1] - rt[1] * n[0]], CUT = [.22, .07, .765], part = k => { const b = ss(.12, .82, k); return [mix(CUT[0], 0, b), mix(CUT[1], 0, b), mix(CUT[2], 1, b)]; };
  function inner(c) {
    const free = 1 - ss(0, .7, c.k), still = mqReduce.matches ? 0 : 1, dx = free * (.62 * (c.E[0] - C[0]) / SZ + still * Math.sin(c.t * .42) * .13), dz = free * (.5 * (c.E[1] - .10) / SZ + still * Math.sin(c.t * .29 + 1) * .03), e = add(add(E1, rt, dx), up, dz), d = dot(n, add([0, .42, .42], e, -1)), [x, y, z] = part(c.k), Ae = add(v3(A, ...e), a4);
    const M = [0, 3, 6].flatMap((i, r) => [0, 1, 2].map(j => Ae[r] * n[j] + d * A[i + j])), w = M.slice(6), g = 1 / Math.hypot(...w), M3 = [0, 1, 2].map(j => ((M[j] - x * w[j]) / z - .5 * w[j]) * g).concat([0, 1, 2].map(j => (.5 * w[j] - (M[3 + j] - y * w[j]) / z) * g), mul(w, g));
    let lo = 1e9, hi = 0; for (let i = 0; i < 8; i++) { const q = dot(M3.slice(6), add([0, 1, 2].map(a => k.box[i >> a & 1][a]), e, -1)); lo = Math.min(lo, q); hi = Math.max(hi, q); } lo = Math.max(lo * .98, .05); hi *= 1.02;
    const V = c.u.uVP, zp = (V[2] * C[0] + V[6] * C[1] + V[10] * C[2] + V[14]) / (V[3] * C[0] + V[7] * C[1] + V[11] * C[2] + V[15]) - .002, b = (zp + 1) / (1 / lo - 1 / hi);      // its whole depth stands before the black behind the glass, from whatever distance
    return { uIn: M3, uEy: e, uZr: [zp + b / hi, b] };
  }
  const geometry = async url => { let u = new Uint8Array(await (await fetch(url)).arrayBuffer()); if (u[0] === 31 && u[1] === 139) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());      // format: see export.py
    const hl = u[0] | u[1] << 8 | u[2] << 16, h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))), n = h.nv, v = new Uint8Array(n * 16), v16 = new Uint16Array(v.buffer); let o = 4 + hl;
    const top = [], w16 = k => { let a = 0, m = 0; for (let i = 0; i < n; i++) { const z = u[o + i] | u[o + n + i] << 8; a = (a + ((z >> 1) ^ -(z & 1))) & 65535; if (a > m) m = a; v16[i * 8 + k] = a; } top.push(m); o += 2 * n; }, w8 = k => { let a = 0; for (let i = 0; i < n; i++) { a = (a + u[o + i]) & 255; v[i * 16 + k] = a; } o += n; };
    w16(0); w16(1); w16(2); for (let k = 6; k < 12; k++) w8(k); w16(6); w16(7); const q = h.r.reduce((a, b) => a + b, 0), I = n < 65536 ? new Uint16Array(q) : new Uint32Array(q); let hw = 0; for (let i = 0; i < q; i++) { const c = u[o + i] | u[o + q + i] << 8 | u[o + 2 * q + i] << 16; I[i] = hw - c; if (!c) hw++; }
    const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); [[3, gl.UNSIGNED_SHORT, false, 0], [2, gl.UNSIGNED_BYTE, true, 6], [2, gl.BYTE, true, 8], [2, gl.UNSIGNED_BYTE, true, 10], [2, gl.UNSIGNED_SHORT, true, 12]].forEach((q, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, q[0], q[1], q[2], 16, q[3]); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const L = h.lamps.slice(0, 2).map(l => { const q = [l.p[0], l.p[1] - .5, l.p[2] - .4], x = Math.max(...l.c); return { p: l.p, c: l.c.map(v => v / x), e: x / (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]) }; }), sum = L.reduce((s, l) => s + l.e, 1e-6); k = { box: [h.o, h.o.map((v, i) => v + h.k * top[i])], uO: h.o, uK: h.k, uLm: h.lm, uGr: h.g, uKp: L.flatMap(l => [...l.p, l.e / sum]), uKc: L.flatMap(l => l.c) };
    return { v: a, i: I.BYTES_PER_ELEMENT, y: n < 65536 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, s: h.r[0] + h.r[1] + h.r[2] + h.r[3], g: h.r[4] + h.r[5] }; };
  return { zb: -1.20, ey: .10, land: { plane: [[-SZ / 2, C[1] - SZ / 2, C[2]], [SZ, 0, 0], [0, SZ, 0]], part }, alb: [.30, .28, .245], fl: [.22, .205, .18], gloss: .35, rough: 1.1, style: 1, focus: -.08, sh: [[0, C[2], .31, .075, .10, .75]],
    async load() { [t, l, f, m] = await Promise.all([tex(asset("sherlock-a.webp")), tex(asset("sherlock-l.webp"), false, gl.RGBA8), tex(asset("sherlock-f.webp")), geometry(asset("sherlock.bin"))]); },
    lights(c) { const fl = 1 + .05 * Math.sin(c.t * 1.7) + .04 * Math.sin(c.t * 2.63 + 1), g = lift(c); return [house(c, .75), { p: [-.36, .20, -.40], c: mul([1, .60, .26], .024 * g * fl), s: [.012, 0, 0] }, { p: [.36, .20, -.40], c: mul([1, .60, .26], .024 * g * (2 - fl)), s: [.012, 0, 0] }, { p: [0, -.10, -.40], c: mul([1, .74, .42], .012 * g), s: [.03, 0, .18] }]; },
    em(c) { return { t: f, g: 1.3 * lift(c), lod: 5, r: [{ o: [-SZ / 2, C[1] + SZ / 2, C[2] + .01], u: [SZ, 0, 0], v: [0, -SZ, 0], uv: [0, 0, 1, 1] }] }; },
    draw(c) { const g = .84 * lift(c);
      box(c, [0, FY + .070, C[2]], [.62, .14, .15], [.30, .28, .25]); box(c, [0, FY + .149, C[2]], [.66, .020, .18], [.36, .335, .30]);
      for (const s of [-1, 1]) box(c, [s * (SZ / 2 + .006), C[1] - SZ / 2 + .045, C[2]], [.013, .10, .028], [.24, .17, .08], { spec: .4 });
      const q = Object.assign(inner(c), { uPl: [...C, SZ], uGain: g, uFire: 1 + .10 * Math.sin(c.t * 1.7) + .07 * Math.sin(c.t * 2.63 + 1) }, k);
      sprite(c, null, [-SZ / 2, C[1] - SZ / 2, C[2]], [SZ, 0, 0], [0, SZ, 0], [0, 0, 1, 1], { uC: [0, 0, 0, 1] });
      use(P.sher, c); unit(0, t); unit(1, l); set(q); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.s, m.y, 0);
      blend(true); if (m.g && !c.mir) { use(P.sherG, c); set(q); gl.drawElements(gl.TRIANGLES, m.g, m.y, m.s * m.i); } unit(1, black);
      use(P.glass, c); set({ uO: [C[0] - SZ / 2 - .004, C[1] - SZ / 2 - .004, C[2] + .001], uU: [SZ + .008, 0, 0], uV: [0, SZ + .008, 0], uR: [0, 0, 1, 1], uC: mul([.75, .95, .90], .30 * c.b), uSz: [SZ, SZ], uSheen: .010 * c.b }); gl.disable(gl.DEPTH_TEST); draw(G.quad);
      // flying in, the page's picture dissolves in over the model, in the same part and place: nearer than this the eye would see past the ends of the library
      const s = shown(c, ss(.20, .46, c.k)), [x, y, z] = part(c.k), b = mix(g, 1, ss(.2, .7, c.k)); if (s) sprite(c, null, [-SZ / 2, C[1] - SZ / 2, C[2]], [SZ, 0, 0], [0, SZ, 0], [x, y + z, z, -z], { uMode: 5, uPk: 1, uC: [b, b, b, s] });
      gl.enable(gl.DEPTH_TEST); blend(false); slot(c, .7); } };
};

// 3 — Remnant: the steam ship on the mirror field, put together from the parts of the game (2100 x 720 units, wheels and rod turn)
ROOMS["remnant"] = () => {
  const A = { ext: [0, 0, 1050, 360, 2100, 720], glow: [0, 364, 1050, 360, 2100, 720], wheelR: [1054, 0, 270, 270, 540, 540], hub: [1054, 274, 270, 270, 540, 540], wheelF: [1328, 0, 176, 176, 352, 352], rod: [1328, 180, 350, 62, 350, 62], plate: [1328, 246, 230, 115, 460, 230], cross: [1328, 364, 72, 33, 72, 33], cabwin: [1510, 0, 70, 43, 139, 86], fork: [1510, 48, 182, 34, 364, 68], gRoof: [1510, 86, 76, 76, 76, 76], planet: [1054, 548, 828, 415, 1335, 670], light: [0, 728, 189, 467, 270, 667], air: [200, 728, 651, 397, 930, 567], gear: [860, 968, 374, 374, 1248, 1248] };
  let at, sky, ph = 0, tr = 0, kk = 0; const Z = -.72, W = 1.0, K = W / 2100, LX = -W / 2 - .012, PLANET = [.789, .298], WRECK = [.764, .663], puffs = [...Array(16).keys()].map(i => i / 16);
  const ZERO = [0, 0, 0, 0], piece = (c, n, P, k, px, py, a, o) => { const q = A[n], w = q[4] * k, h = q[5] * k, ca = Math.cos(a), sa = Math.sin(a), U = [w * ca, -w * sa, 0], Vv = [h * sa, h * ca, 0], O = add(add(P, U, -px / q[4]), Vv, -(q[5] - py) / q[5]); sprite(c, at, O, U, Vv, [(q[0] + .5) / 1900, (q[1] + q[3] - .5) / 1348, (q[2] - 1) / 1900, -(q[3] - 1) / 1348], Object.assign({ uHz: ZERO }, o)); };
  return { zb: -1.55, hw: 2.5, ey: .16, land: { plane: [[LX, FY - 3 * K, Z], [W, 0, 0], [0, 720 * K, 0]] }, alb: [.3, .3, .3], fl: [.012, .014, .018], gloss: 1, wave: 1, style: 4, focus: -.18,
    async load() { [at, sky] = await Promise.all([tex(asset("remnant.webp")), tex(asset("sky.webp"))]); },
    step(c, dt) { tr += dt; const goal = Math.floor(tr / 9); if (ph < goal) ph = Math.min(goal, ph + dt / 3.4); },
    w() { const f = ph % 3, i = Math.floor(f), k = ss(0, 1, f - i), w = [0, 0, 0]; w[i] = 1 - k; w[(i + 1) % 3] += k; const q = ss(.02, .35, kk); return q ? w.map((v, i) => mix(v, i === 0 ? 1 : 0, q)) : w; },
    lights(c) { return [{ p: [0, .46, -.4], c: mul([.7, .8, 1], .06 * c.b), s: [.05, 0, .36] }]; },
    draw(c) { kk = c.k; const w = this.w(), n = w[0], day = 1 - n, b = 1.12 * c.b * mix(.92, 1, c.a), run = c.t, L = [0, 1, 2], pal = q => [0, 1, 2].map(i => (q[0][i] * w[0] + q[1][i] * w[1] + q[2][i] * w[2]) * b);
      use(P.sky, c); unit(0, sky); set({ uO: [-2.5, FY - .05, -1.5], uU: [5, 0, 0], uV: [0, 1.41, 0], uR: [0, 0, 1, 1], uW: w, uGain: b }); draw(G.quad);
      const hz = pal([[.040, .052, .082], [.72, .61, .42], [.62, .64, .67]]), ob = pal([[.10, .12, .17], [.42, .38, .33], [.44, .45, .48]]);
      blend(true);
      const to = c.k > 0 ? ss(.05, .85, c.k) : 0, by = 1 - ss(.04, .40, c.k), PL = [.27, .235 + .02 * Math.sin(c.t * .05), -1.42], [pl, pw] = to ? meet(...PLANET, -1.42) : [PL, 0];
      if (n > .02) piece(c, "planet", PL.map((v, i) => mix(v, pl[i], to)), mix(.74, .349 * pw, to) / 1335, 663, 338, 0, { uC: [1.15 * b, 1.15 * b, 1.2 * b, n] });
      // what stands far out in the water goes by
      const go = (nm, k, px, y, z, s0, v, haze, a = 0) => { if (by < .01) return; const span = 3.4, x = ((s0 - run * v) % span + span) % span - span / 2; piece(c, nm, [x, FY + y, z], k, px, y ? A[nm][5] / 2 : A[nm][5], a, { uC: [...ob, by], uHz: [...hz, haze] }); };
      go("gear", .00040, 624, .02, -1.40, .6, .016, .62, c.t * .05); go("light", .00060, 135, 0, -1.30, 2.5, .022, .50); go("air", .00052, 465, 0, -1.18, 1.5, .030, .36);
      if (to) { const [p, w] = meet(...WRECK, Z - .02), a = ss(.25, .70, c.k); if (a > .01) piece(c, "air", [p[0], FY, p[2]], .2445 * w / 930, 465, 567, 0, { uC: [...ob, a], uHz: [...hz, .12] }); }
      const Y = y => FY + (717 - y) * K, X = x => LX + x * K, th = c.t * 1.15, bob = Math.sin(c.t * .8) * .0013, lit = [...pal([[.50, .56, .70], [1.12, 1.04, .94], [1.10, 1.10, 1.12]]), 1], P0 = (x, y) => [X(x), Y(y) + bob, Z], E = { uC: lit };
      // smoke of the chimney, drawn back by the way the ship makes
      for (const q of puffs) { const l = (q + c.t * .070) % 1, s = .024 + .15 * l, x = X(790) - l * .46, y = Y(70) + l * .15 + Math.sin(q * 40 + l * 5) * .012, al = Math.sin(Math.PI * Math.min(1, l * 1.15)) * .26 * (1 - l * .55), g = pal([[.16, .17, .21], [.80, .76, .70], [.80, .81, .83]]); sprite(c, null, [x - s / 2, y - s / 2, Z - .012 - .02 * q], [s, 0, 0], [0, s, 0], [0, 0, 1, 1], { uMode: 3, uC: [...mul(g, al), al], uPar: [1.2, 1, q * 7, c.t * .2] }); }
      gl.disable(gl.DEPTH_TEST);
      piece(c, "plate", P0(290, 460), K, 0, 0, 0, E); piece(c, "wheelR", [X(450.14), Y(447.27), Z], K, 270, 270, th + 1.745, E); piece(c, "ext", P0(0, 0), K, 0, 0, 0, E);
      piece(c, "cabwin", P0(1553, 198), K, 0, 0, 0, { uC: [1.3 * b * (.35 + .65 * n), 1.2 * b * (.35 + .65 * n), b * (.35 + .65 * n), .35 + .65 * n] });
      if (n > .02) piece(c, "glow", P0(0, 0), K, 0, 0, 0, { uMode: 1, uC: [2.3 * n * b, 2.0 * n * b, 1.7 * n * b, 0], uPar: [.001, .001, 0, 0] });
      piece(c, "hub", [X(450.14), Y(447.27), Z], K, 270, 270, th + 1.745, E);
      const qx = 450.14 + 82.8 * Math.cos(th), qy = 447.27 + 82.8 * Math.sin(th), Xx = qx + Math.sqrt(282 * 282 - (qy - 447.27) ** 2); piece(c, "cross", P0(Xx - 35.5, 431), K, 0, 0, 0, E); piece(c, "rod", P0(qx, qy), K, 31, 33, Math.atan2(447.27 - qy, Xx - qx) + .007, E);
      piece(c, "wheelF", [X(1797), Y(541.7), Z], K, 176, 176, th * 1.494, E); piece(c, "fork", P0(1616, 508), K, 0, 0, 0, E); piece(c, "gRoof", P0(1145.2, 225), K, 38, 38, th * 1.6, E);
      const hx = X(1755), hy = Y(235.6) + bob, gk = (n * 1.1 + day * .12) * b, gs = .16; sprite(c, null, [hx, hy - .16, Z + .004], [.75, -.05, .05], [0, .30, 0], [0, 0, 1, 1], { uMode: 2, uC: [1.0 * gk, .74 * gk, .38 * gk, 0], uPar: [.10, 2.4, 1, 0] });
      sprite(c, null, [hx - gs / 2 + .012, hy - gs / 2, Z + .006], [gs, 0, 0], [0, gs, 0], [0, 0, 1, 1], { uMode: 3, uC: [1.0 * gk, .76 * gk, .42 * gk, 0], uPar: [2.4, 0, 0, 0] });
      gl.enable(gl.DEPTH_TEST); blend(false); } };
};

// 4 — Gugak ON-cheon: the wide, low membrane over the plaza, the ring overhead, the original content on both
ROOMS["chungju-gugak-on"] = () => {
  const film = new Film("dome"); let m, ppl; const CZ = -.66, W = .625, TL = .60, RY = FY + .405;
  const ring = (a, r = 1) => [Math.sin(a) * .335 * r, RY - Math.cos(a) * .30 * r * Math.sin(TL), CZ + .03 - Math.cos(a) * .30 * r * Math.cos(TL)], root = a => [Math.sin(a) * W, FY + .030, CZ - Math.cos(a) * .46];
  const KN = [], DOOR = .42, END = 1.95; for (let i = 0; i <= 8; i++) KN.push(-END + (END - DOOR) * i / 8); KN.push(-DOOR / 3, DOOR / 3); for (let i = 0; i <= 8; i++) KN.push(DOOR + (END - DOOR) * i / 8);
  const shellAt = (a, t) => { const A = root(a), B = ring(a), b = Math.sin(Math.PI * Math.pow(t, .8)); return [mix(A[0], B[0], t) + Math.sin(a) * b * .070, mix(A[1], B[1], t) + b * .062, mix(A[2], B[2], t) - Math.cos(a) * b * .055]; };
  const mesh = () => {
    const V = [], I = [], grid = (nu, nv, f, uv, k) => { const b = V.length / 10, p = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(f(i / nu, j / nv)); const at = (i, j) => p[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = at(i, j), a = add(at(i + 1, j), at(i - 1, j), -1), e = add(at(i, j + 1), at(i, j - 1), -1); let n = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]]; const l = Math.hypot(...n) || 1; V.push(...q, ...mul(n, 1 / l), ...uv(i / nu, j / nv), k); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } };
    for (let k = 0; k < KN.length - 1; k++) { const a0 = KN[k], a1 = KN[k + 1], door = Math.abs(a0 + a1) / 2 < DOOR, lo = f => door ? .40 + .10 * Math.sin(Math.PI * f) : .13 + .12 * Math.pow(Math.sin(Math.PI * f), .7), ta = (f, v) => mix(lo(f), 1, v);
      grid(12, 20, (f, v) => { const a = mix(a0, a1, f), t = ta(f, v), p = shellAt(a, t), s = .010 * Math.sin(Math.PI * f) * Math.sin(Math.PI * t); return [p[0] + Math.sin(a) * s, p[1] + s, p[2] - Math.cos(a) * s]; }, (f, v) => [.5 + mix(a0, a1, f) / (2 * END), .97 - .86 * ta(f, v), k + f], 0); }
    grid(96, 14, (u, v) => { const a = u * TAU, r = 1 - v * .999, q = ring(a, r * .985), d = (1 - r * r) * .085; return [q[0], q[1] - d * Math.cos(TL), q[2] + d * Math.sin(TL)]; }, (u, v) => { const r = 1 - v; return [.5 + Math.sin(u * TAU) * r * .165, .5 + Math.cos(u * TAU) * r * .46, u * 12]; }, 1);
    grid(160, 3, (u, v) => { const a = u * TAU, q = ring(a, 1.0 + .030 * v); return [q[0], q[1] + .022 * (v - .5), q[2]]; }, (u, v) => [u, v, 0], 2);
    for (const [w, h, z, th] of [[.665, .575, -.30, .030], [.655, .60, -.52, .024]]) grid(120, 3, (u, v) => { const a = Math.PI * u; return [-Math.cos(a) * (w + th * v), FY + Math.pow(Math.sin(a), .8) * (h + th * v), z]; }, (u, v) => [u * .8, v, 0], 2);
    return vao(new Float32Array(V), [3, 3, 4], new Uint32Array(I));
  };
  const CROWD = [...Array(15).keys()].map(i => [-.56 + i * .078 + h1(i) * .05, -.98 + h1(i + 30) * .42, Math.floor(h1(i + 7) * 3), h1(i + 3) > .5]);
  return { zb: -1.6, hw: 1.3, ey: .40, land: { plane: [[-.5, FY, CZ + .03], [1, 0, 0], [0, 1, 0]] }, ground: 1, alb: [.13, .13, .15], fl: [.20, .20, .205], gloss: .62, rough: 1.2, style: 4, focus: -.16,
    async load() { const r = await Promise.all([film.load(), tex(asset("ppl.webp"))]); ppl = r[1]; m = mesh(); },
    film, step(c, dt) { film.want(c.play, dt); }, g(c) { return 1.08 * lift(c); },
    lights(c) { return [{ p: [0, .45, .1], c: mul([.72, .84, 1], .060 * c.b), s: [.05, 0, .5] }, { p: [0, -.46, -1.3], c: mul([1, .60, .32], .006 * c.b), s: [.01, 0, .5] }]; },
    em(c) { const g = 1.5 * this.g(c); return { t: film.pic, g, lod: 5, r: [{ o: [-.55, FY + .10, -1.10], u: [1.10, 0, 0], v: [0, .26, .12], uv: [0, .96, 1, -.8] }, { o: [-.30, RY - .16, -.86], u: [.60, 0, 0], v: [0, .30, .44], uv: [.33, .05, .34, .9] }] }; },
    draw(c) { const go = 1 - ss(.10, .55, c.k); sprite(c, null, [-1.3, FY - .05, -1.58], [2.6, 0, 0], [0, 1.95, 0], [0, 0, 1, 1], { uMode: 7, uC: [go, go, go, 1], uGlow: [.050, .040, .062] });
      for (const a of KN) { if (Math.abs(a) > 1.9) continue; const e = Math.abs(a) < DOOR + .01, p = shellAt(a, e ? .40 : .13), h = p[1] - FY; box(c, [p[0], FY + h / 2, p[2]], [.0055, h, .0055], mul([.42, .42, .44], go)); }
      blend(true); for (let i = 0; i < 17; i++) { const x = -.68 + i * .085 + h1(i) * .03, s = .016 + .010 * h1(i + 9); sprite(c, null, [x, FY + .014 + .022 * h1(i + 4), -1.5], [s, 0, 0], [0, s, 0], [0, 0, 1, 1], { uMode: 3, uC: [...mul(h1(i + 20) > .3 ? [1, .58, .24] : [.9, .95, 1], .60 * c.b * go), 0], uPar: [2, 0, 0, 0] }); } blend(false);
      use(P.dome, c); set(Object.assign({ uMixT: film.bind(), uGain: this.g(c) }, thrown(c, ss(.05, .50, c.k), [0, RY, CZ]))); draw(m);
      blend(true); const U = [[0, .27], [.34, .62], [.82, 1]]; for (const [x, z, k, f] of CROWD) { const [u0, u1] = U[k], h = .044 * (k === 2 ? .8 : 1), w = h * (u1 - u0) * 480 / 390; sprite(c, ppl, [x - w / 2, FY, z], [w, 0, 0], [0, h, 0], f ? [u1, 1, u0 - u1, -1] : [u0, 1, u1 - u0, -1], { uC: [.004, .004, .005, go] }); } blend(false); } };
};

// 5 — Flower Blossom: long strips of cloth with the film of the night on them, the flower of points in front
ROOMS["chungju-flower-blossom"] = () => {
  const film = new Film("bloom"), OWN = 5, AT = [.404, .506, .235]; let grid, pics = [], none, cu = OWN, nx = 0, mo = 0, hold = 0, ow = 0, next = 0, open = 1, req = false; const M = 6, C = [.0, -.075, -.50];
  const STR = [[-.40, -1.16, .20, 1, .05], [-.21, -1.20, .15, 2, -.04], [-.04, -1.15, .22, 3, .04], [.19, -1.19, .17, 4, -.05], [.40, -1.16, .22, 5, .04], [-.31, -1.00, .13, 6, -.10], [.075, -1.02, .10, 7, .08], [.30, -.98, .14, 8, .10], [-.475, -.80, .10, 9, -.22], [.48, -.78, .09, 10, .24]];
  const load = async i => { if (!pics[i]) pics[i] = await tex(asset("bloom-" + (i + 1) + ".webp")); };
  return { zb: -1.34, ey: .10, land: { plane: [[-1.013, -.591, -1.16], [2.067, 0, 0], [0, 1.1625, 0]] }, alb: [.13, .125, .15], fl: [.10, .10, .11], gloss: .85, rough: .9, focus: -.06,
    async load() { pics = []; none = gl.createVertexArray(); req = false; mo = hold = 0; await Promise.all([film.load(), load(cu)]); const d = [], X = 56, Y = 10; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) d.push((i + a) / X, (j + b) / Y); grid = vao(new Float32Array(d), [2]); },
    film, step(c, dt) { film.want(c.play, dt); if (dt && !req && hung) { req = true; [0, 1, 2, 3, 4].reduce((p, i) => p.then(() => load(i)), Promise.resolve()).catch(() => {}); }
      const near = c === hover || c === focus || c === press || (fly && fly.dir > 0);
      if (ow > 0 || (near && (cu !== OWN || mo > 0) && pics[OWN])) { ow = Math.min(1, ow + dt / .75); if (ow >= 1) { cu = OWN; mo = hold = ow = 0; } return; } if (fly || near) return;
      if (mo > 0) { mo = Math.min(1, mo + dt / 2.4); if (mo >= 1) { cu = nx; mo = hold = 0; } } else if ((hold += dt) > (cu === OWN ? 12 : 4) && pics[nx = cu === OWN ? next : OWN]) { mo = 1e-4; if (cu === OWN) next = (next + 1) % OWN; } },
    lights(c) { const k = [[.72, .52, 1], [1, .42, .16], [.86, .86, 1], [1, .34, .78], [.50, .60, 1], [1, .70, .16]], q = k[cu].map((v, i) => mix(v, k[nx][i], ss(.2, .8, mo))); return [house(c, .85 - .55 * ss(.15, .70, c.k), [.92, .92, 1]), { p: [0, -.08, -.40], c: mul(q, .022 * lift(c)), s: [.05, 0, .12] }]; },
    em(c) { return { t: film.pic, g: .55 * lift(c), lod: 4, r: [{ o: [-.5, .5, -1.12], u: [1, 0, 0], v: [0, -1, 0], uv: [.22, 0, .56, 1] }] }; },
    draw(c) { const mx = film.bind(); blend(true); use(P.cloth, c); for (const s of STR) { set({ uCl: s.slice(0, 4), uCw: [s[4], 1, 1, 0], uGain: 1.25 * lift(c), uAl: .86, uPj: [.02, -.01, -2.4], uMixT: mx }); draw(grid); } blend(false);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); use(P.pts, c); unit(5, pics[cu]); unit(6, pics[mo > 0 ? nx : cu]); if (ow > 0) unit(4, pics[OWN]); gl.bindVertexArray(none);
      // drawn in: it becomes the yellow flower of the picture and goes to where that one lies on the cloth
      const to = c.k > 0 ? ss(.05, .85, c.k) : 0, [e, w] = to ? meet(AT[0], AT[1], -.97) : [C, 0], P1 = C.map((v, i) => mix(v, e[i], to)), S = mix(.74, AT[2] * w, to), N = c.h > 520 ? 130000 : 76000;
      set({ uN: N, uM: mo, uOpen: open, uSize: c.h * 5.9 / Math.sqrt(N) * S / .74, uW: ow, uPale: ss(.30, .90, to), uGain: 1.1 * lift(c), uPl: [...P1, S], uYaw: [Math.sin(c.t * .45) * .42 * (1 - to), Math.sin(c.t * .27) * .07 * (1 - to)] }); gl.drawArrays(gl.POINTS, 0, N); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      slot(c, .7); } };
};

// two walls that meet in a corner: s along the wall from the corner, y up, n off the wall, in the units of the room
const corner = (K, C) => ({ K, C, A: (s, y, n = 0) => [C[0] - s * K * r2 + n * K * r2, FY + y * K, C[1] + s * K * r2 + n * K * r2], B: (s, y, n = 0) => [C[0] + s * K * r2 - n * K * r2, FY + y * K, C[1] + s * K * r2 + n * K * r2],
  rod(c, f, s0, s1, y0, y1, n0, n1, col, o = {}) { box(c, f((s0 + s1) / 2, (y0 + y1) / 2, (n0 + n1) / 2), [(s1 - s0) * K, (y1 - y0) * K, (n1 - n0) * K], col, Object.assign({ ry: f === this.A ? Math.PI / 4 : -Math.PI / 4 }, o)); } });

// 6 — VVV: the walls are the work: both of them whole, 3.84 and 3.54 long, 1.58 high (the mapping sheet), pillar and door where they are
ROOMS["ink-vvv"] = () => {
  const film = new Film("vvv"); let m, albT; const LA = 3.84, LB = 3.538, H = 1.58, GAP = .28, P0 = GAP + 1.816, P1 = GAP + 2.024, PD = .10, TOP = 2.26, R = corner(.200, [.038, -1.20]), { A, B, K } = R, EA = GAP + LA, L1 = [[K, 0, 0], [0, K, 0], [0, 0, K], [R.C[0], FY, R.C[1]]];
  const uA = q => (LA - (q - GAP)) / 7.378, uB = q => (LA + q) / 7.378, no = () => -9;
  const mesh = () => { const d = [], q4 = (f, s0, s1, y0, y1, n, N, k, u) => { const v = (s, y) => d.push(...f(s, y, n), ...N, u(s), 1 - y / H, s, y, k); v(s0, y0); v(s1, y0); v(s1, y1); v(s0, y0); v(s1, y1); v(s0, y1); }, nA = [r2, 0, r2], nB = [-r2, 0, r2];
    const side = (f, s, y0, y1, n0, n1, N, k) => { const v = (y, n) => d.push(...f(s, y, n), ...N, -9, .5, s, y, k); v(y0, n0); v(y0, n1); v(y1, n1); v(y0, n0); v(y1, n1); v(y1, n0); };
    q4(A, 0, P0, 0, TOP, 0, nA, 0, uA); q4(A, P1, EA, 0, TOP, 0, nA, 0, uA); q4(A, P0, P1, 0, TOP, PD, nA, 0, uA); side(A, P0, 0, TOP, 0, PD, [r2, 0, -r2], 0); side(A, P1, 0, TOP, 0, PD, [-r2, 0, r2], 0);
    const D0 = 1.112, D1 = 1.974, b = .07, t = 1.326, DP = -.10; q4(B, 0, D0, 0, TOP, 0, nB, 1, uB); q4(B, D1, LB, 0, TOP, 0, nB, 1, uB); q4(B, D0, D1, 0, b, 0, nB, 1, uB); q4(B, D0, D1, t, TOP, 0, nB, 1, uB); q4(B, D0, D1, b, t, DP, nB, 1, no);
    side(B, D0, b, t, 0, DP, [r2, 0, r2], 1); side(B, D1, b, t, 0, DP, [-r2, 0, -r2], 1); const v = (s, n) => d.push(...B(s, t, n), 0, -1, 0, -9, .5, s, t, 1); v(D0, 0); v(D1, 0); v(D1, DP); v(D0, 0); v(D1, DP); v(D0, DP);
    return vao(new Float32Array(d), [3, 3, 4, 1]); };
  return { zb: -1.5, hw: 1.2, ey: .82, land: { map: L1, plane: [[R.C[0], FY, R.C[1] + .16], [1, 0, 0], [0, 1, 0]] }, alb: [.36, .355, .35], fl: [.13, .13, .135], gloss: 1.05, rough: .7, style: 4, focus: -.12,
    async load() { const r = await Promise.all([film.load(), tex(asset("vvvwall.webp"))]); albT = r[1]; m = mesh(); },
    film, step(c, dt) { film.want(c.play, dt); }, g(c) { return 2.4 * lift(c); },
    lights(c) { return [{ p: [0, .42, -.20], c: mul(WARM, .125 * c.b), s: [.05, .1, .40] }]; },
    em(c) { const g = 1.5 * this.g(c), a = A(EA, 0), b = A(GAP, 0), d = B(0, 0), h = B(LB, 0); return { t: film.pic, g, lod: 5, r: [{ o: a, u: add(b, a, -1), v: [0, H * K, 0], uv: [0, 1, uA(GAP), -1] }, { o: d, u: add(h, d, -1), v: [0, H * K, 0], uv: [uB(0), 1, uB(LB) - uB(0), -1] }] }; },
    draw(c) { use(P.wall, c); set(Object.assign({ uMixT: film.bind(), uGain: this.g(c) }, thrown(c, ss(.05, .50, c.k), B(0, .8), L1))); unit(4, albT); draw(m); const w = [.50, .495, .48], q = mul(w, .7);
      R.rod(c, A, .01, .22, 0, TOP, -.05, .10, w); R.rod(c, A, 0, EA, 1.88, 1.91, 0, .20, w); R.rod(c, A, 0, EA, 1.99, 2.02, 0, .20, w); R.rod(c, A, 0, EA, 1.9, 2.0, .08, .12, q);
      R.rod(c, B, 0, LB, 1.615, 1.635, 0, .03, w); R.rod(c, A, -.12, EA, TOP, TOP + .05, -.12, .03, w); R.rod(c, B, -.12, LB, TOP, TOP + .05, -.12, .03, w); R.rod(c, A, EA, EA + .05, 0, TOP + .05, -.12, .0, q); R.rod(c, B, LB, LB + .05, 0, TOP + .05, -.12, .0, q); } };
};

// 7 — OSUPET: the room of the memorial park in metres: oak walls, green carpet, the glazed cabinet with the animals above the grass, the window
ROOMS["osupet"] = () => {
  const film = new Film("meadow"), pets = new Film("pets"); const R = corner(.56, [.10, -1.80]), { A, B, K } = R, T = [.02, -1.80 + 1.80 * K], YAW = -.42, cy = Math.cos(YAW), sy = Math.sin(YAW);
  const OAK = [.61, .360, .262], OAK2 = [.68, .410, .300], at = (x, y, z) => [T[0] + (cy * x + sy * z) * K, FY + y * K, T[1] + (-sy * x + cy * z) * K];      // metres on the table, turned with it
  const put = (c, x, y, z, w, h, d, col, o = {}) => box(c, at(x, y, z), [w * K, h * K, d * K], col, Object.assign({ ry: YAW }, o)), S0 = .38, SL = 2.10, SH = SL / 6.4, SY = 1.56;      // the window: 6.4 to 1
  const Y0 = .53, CW = 1.13, YB = Y0 + .135, YT = YB + .345, YD = YT + .12;
  // the film that plays in it, 1.32 m wide, its ground just above the grass: parts of it (left, top, right, bottom of the frame) that stand deeper or nearer, in metres
  const PW = 1.32 * K, PH = PW * 9 / 16, PO = [T[0] - PW / 2, FY + (YB + .03) * K - .19 * PH, T[1] + .06], PART = [[.30, .43, .73, .86, -.20], [0, .43, .30, 1, .22], [.73, .43, 1, 1, .10]], SKY = [0, 0, 1, .43, 0];
  return { zb: -2.2, hw: 1.6, ey: .13, land: { plane: [PO, [PW, 0, 0], [0, PH, 0]] }, alb: [.3, .3, .3], fl: [.050, .125, .028], gloss: 0, style: 4, focus: -.10, sh: [[T[0], T[1], .30, .30, .20, .82]],
    async load() { await Promise.all([film.load(), pets.load()]); },
    film: pets, step(c, dt) { film.want(c.play, dt); pets.want(c.play, dt); },
    lights(c) { const n = Math.pow(1 - ss(0, .50, c.k), 2), g = lift(c) * n, b = c.b * n; return [{ p: [T[0] - .24, .34, T[1] + .80], c: mul([1, .84, .68], .41 * b), s: [.14, 0, .15] }, { p: [.60, .30, -.30], c: mul([1, .86, .72], .118 * b), s: [.12, 0, 0] }, { p: at(0, YD + .30, 0), c: mul([.80, 1, .74], .028 * g), s: [.028, 0, 0] }, { p: at(0, YT - .06, .1), c: mul([1, .88, .46], .025 * g), s: [.007, 0, 0] }, { p: A(S0 + SL * .5, SY, .22), c: mul([.92, .98, 1], .026 * g), s: [.038, 0, .15] }]; },
    em(c) { return { t: film.pic, g: 3.2 * lift(c) * Math.pow(1 - ss(0, .50, c.k), 2), lod: 4, r: [{ o: A(S0 + SL, SY - SH / 2, .02), u: add(A(S0, 0), A(S0 + SL, 0), -1), v: [0, SH * K, 0], uv: [0, 1, 1, -1] }] }; },
    draw(c) { const nt = Math.pow(1 - ss(0, .50, c.k), 2), g = lift(c) * nt, to = ss(.05, .80, c.k);      // drawn in: night falls in the room, the animals and their light stay
      // walls, their light panels, the window with the light it throws on the wood around it
      const wall = (f, L, o) => { box(c, f(L / 2 - .02, 1.75, -.02), [L * K, 3.5 * K, .04 * K], OAK, Object.assign({ ry: f === A ? Math.PI / 4 : -Math.PI / 4, mat: [1, 0] }, o)); };
      wall(A, 3.6, { halo: [(1.8 - S0 - SL / 2 - .02) * K, (SY - 1.75) * K, SL / 2 * K, SH / 2 * K], haloC: mul([1, .97, .90], .62 * g) }); wall(B, 3.4);
      R.rod(c, A, S0 - .022, S0 + SL + .022, SY - SH / 2 - .022, SY + SH / 2 + .022, 0, .035, [.012, .012, .012]);
      const a = A(S0 + SL, SY - SH / 2, .040), u = add(A(S0, 0), A(S0 + SL, 0), -1); sprite(c, null, a, u, [0, SH * K, 0], [0, 1, 1, -1], { uMode: 5, uMixT: film.bind(), uC: [1.12 * g, 1.12 * g, 1.12 * g, 1] });
      // table on its four fins
      for (const s of [-1, 1]) put(c, 0, Y0 / 2 - .02, 0, 1.80, Y0 - .04, .036, OAK2, { ry: YAW + s * Math.PI / 4, mat: [1, 1] });
      box(c, at(0, Y0 - .0175, 0), [1.53 * K, .035 * K, 1.53 * K], OAK2, { ry: YAW, mat: [1, 1], mesh: G.slab });
      // cabinet: base, posts, top
      put(c, 0, Y0 + .0675, 0, CW, .135, CW, OAK2, { mat: [1, 1] }); put(c, 0, (YT + YD) / 2, 0, CW, YD - YT, CW, OAK2, { mat: [1, 1] });
      const q = CW / 2 - .05; for (const x of [-q, q]) for (const z of [-q, q]) put(c, x, (YB + YT) / 2, z, .10, YT - YB, .10, OAK2, { mat: [1, 0] });
      // the garden inside
      put(c, 0, YB + .006, 0, CW - .03, .012, CW - .03, [.16, .20, .025]); use(P.blade, c); gl.bindVertexArray(G.quad.v); set({ uAr: [T[0], FY + (YB + .01) * K, T[1], (CW / 2 - .03) * K], uBl: [.016, cy, sy] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 5200);
      // drum with the ring of light
      const cyl = (y0, y1, d, col, o = {}) => box(c, at(0, (y0 + y1) / 2, 0), [d * K, (y1 - y0) * K, d * K], col, Object.assign({ ry: YAW, mesh: G.cyl }, o));
      cyl(YD, YD + .205, .68, OAK2, { mat: [1, 0] }); cyl(YD + .205, YD + .285, .655, [.1, .1, .1], { glow: mul([.86, 1, .76], 1.55 * g) }); cyl(YD + .285, YD + .318, .70, OAK2, { mat: [1, 1] });
      for (const an of [-.35, .95, 2.4]) put(c, Math.sin(an) * .336, YD + .125, Math.cos(an) * .336, .15, .032, .016, [.004, .004, .006], { ry: YAW + an });
      blend(true);
      // the slanted panes that carry the picture
      box(c, at(0, (YB + YT) / 2, 0), [.86 * K, (YT - YB - .02) * K, .86 * K], [.030, .042, .012], { ry: YAW, mesh: G.frus, al: mix(1, .50, nt), glow: mul([.010, .013, .003], g) });
      const mx = pets.bind(), q1 = mix(1.5 * lift(c), 1, ss(.10, .60, c.k)), ph = shown(c, ss(.15, .45, c.k)), part = ([x0, y0, x1, y1, d], a, y = 0) => sprite(c, null, [PO[0] + PW * x0, PO[1] + PH * (1 - y1) + y, PO[2] + d * K * (1 - to)], [PW * (x1 - x0), 0, 0], [0, PH * (y1 - y0), 0], [x0, y1, x1 - x0, y0 - y1], { uMode: 1, uMixT: mx, uPk: ph, uC: [q1 * a, q1 * a, q1 * a, .92 * a], uPar: [.015, .012, 0, 0] });
      // the animals float in the glass; the rainbow above them comes out as the wood goes dark
      const b1 = Math.sin(c.t * .8) * .0022 * (1 - to), all = a => { part(PART[0], a, b1); part(PART[1], a, -b1); part(PART[2], a, b1 * .5); }, thru = ss(.10, .50, c.k);
      pets.bind(); all(1); if (thru > 0) { gl.depthFunc(gl.GREATER); all(thru); part(SKY, thru); gl.depthFunc(gl.LESS); part(SKY, thru); }      // what stands before them hides them, until it is dark
      for (let i = 0; i < 16; i++) { const l = (h1(i) + c.t * (.035 + .02 * h1(i + 5))) % 1, s = .0055, p = at((h1(i + 2) - .5) * .8 + Math.sin(c.t * .7 + i) * .03, YT - .02 - l * (YT - YB - .04), .15 + .3 * h1(i + 8)), k = g * Math.min(1, 6 * l, 6 - 6 * l); if (nt > .01) sprite(c, null, [p[0] - s / 2, p[1] - s / 2, p[2]], [s, 0, 0], [0, s, 0], [0, 0, 1, 1], { uMode: 3, uC: [.95 * k, .26 * k, .10 * k, .6 * k], uPar: [.6, 0, 0, 0] }); }
      // glass of the two faces one looks through
      const pane = (x, z, dx, dz, w, h, sh) => { const o = at(x, YB, z), e = at(x + dx * w, YB, z + dz * w); use(P.glass, c); set({ uO: o, uU: add(e, o, -1), uV: [0, h * K, 0], uR: [0, 0, 1, 1], uC: mul([.8, .9, .7], .10 * c.b * nt), uSz: [w * K, h * K], uSheen: sh * c.b * nt }); draw(G.quad); }; pane(-q + .05, CW / 2 - .01, 1, 0, CW - .20, YT - YB, .012); pane(CW / 2 - .01, q - .05, 0, -1, CW - .20, YT - YB, .008);
      blend(false); } };
};

// 8 — ILLUSION: the film itself at 16 : 9 on a plate of glass, and the laser and cube it is about
ROOMS["rainbowpintos-brand-film"] = () => {
  const film = new Film("film"); const SZ = .86, AR = 9 / 16, C = [0, -.02, -.66];
  return { zb: -1.20, ey: .08, land: { plane: [[-SZ / 2, C[1] - SZ * AR / 2, C[2]], [SZ, 0, 0], [0, SZ * AR, 0]] }, alb: [.145, .15, .145], fl: [.06, .062, .06], gloss: 1.05, rough: .8, focus: -.01,
    film, async load() { await film.load(); }, step(c, dt) { film.want(c.play, dt); },
    lights(c) { const g = [.10, 1, .22], k = .008 * lift(c); return [house(c, .62 * (1 - ss(.10, .55, c.k))), { p: [0, -.02, C[2] - .14], c: mul(g, k), s: [.03, 0, .30] }, { p: [.33, -.36, -.26], c: mul(g, .0026 * lift(c)), s: [.002, 0, 0] }]; },
    em(c) { return { t: film.pic, g: 2.3 * lift(c) * (1 - .9 * ss(.4, .95, c.k)), lod: 4, r: [{ o: [-SZ / 2, C[1] - SZ * AR / 2, C[2]], u: [SZ, 0, 0], v: [0, SZ * AR, 0], uv: [0, 1, 1, -1] }] }; },
    draw(c) { const go = 1 - ss(.06, .50, c.k), g = mix(1, 1.25 * lift(c), go), gr = [.12, 1, .24], cube = [.33, -.365, -.26], cs = .046, bk = [.10, .10, .10];
      for (const s of [-1, 1]) { const h = C[1] - SZ * AR / 2 - FY; box(c, [s * .34, FY + h / 2, C[2]], [.012, h, .012], bk, { spec: .6 }); box(c, [s * .34, FY + .006, C[2]], [.09, .012, .09], bk, { spec: .4 }); }
      box(c, [0, C[1] - SZ * AR / 2 - .008, C[2]], [SZ * .88, .010, .022], bk, { spec: .6 });
      sprite(c, null, [C[0] - SZ / 2, C[1] - SZ * AR / 2, C[2]], [SZ, 0, 0], [0, SZ * AR, 0], [0, 1, 1, -1], { uMode: 5, uMixT: film.bind(), uPk: shown(c, ss(.15, .45, c.k)), uC: [g, g, g, 1] });
      blend(true); use(P.glass, c); set({ uO: [C[0] - SZ / 2, C[1] - SZ * AR / 2, C[2] + .001], uU: [SZ, 0, 0], uV: [0, SZ * AR, 0], uR: [0, 0, 1, 1], uC: mul([.45, 1, .6], .34 * c.b * go), uSz: [SZ, SZ * AR], uSheen: .005 * c.b * go }); draw(G.quad);
      if (go > .01) { if (go > .99) blend(false); box(c, [cube[0], (FY + cube[1] - cs / 2) / 2, cube[2]], [.010, cube[1] - cs / 2 - FY, .010], bk, { spec: .6, al: go }); box(c, [cube[0], FY + .005, cube[2]], [.07, .010, .07], bk, { spec: .4, al: go }); box(c, [cube[0], cube[1] - cs / 2 - .003, cube[2]], [.054, .006, .054], bk, { spec: .4, al: go }); blend(true); }      // the post of the cube
      // the beam: in from the wall, through the cube, opening towards the plate
      const on = lift(c) * go; for (const [w, k, sh] of [[.0042, 2.4, 3], [.020, .14, 3]]) sprite(c, null, [HW, cube[1] - w / 2, cube[2]], [cube[0] - HW, 0, 0], [0, w, 0], [0, 0, 1, 1], { uMode: 2, uC: [...mul(gr, k * on), 0], uPar: [1, sh, 0, 0] });
      const q = [.02, C[1] - .06, C[2] + .02], u = add(q, cube, -1); sprite(c, null, add(cube, [0, -.15, 0]), u, [0, .30, 0], [0, 0, 1, 1], { uMode: 2, uC: [...mul(gr, .34 * on), 0], uPar: [.05, 1.6, .75, 0] });
      if (go > .99) blend(false); if (go > .01) box(c, cube, [cs, cs, cs], [.02, .06, .03], { glow: mul(gr, .34 * lift(c)), ry: .5, spec: .8, al: go }); blend(true); for (const s of [.9, .55]) { const r = cs * s; sprite(c, null, [cube[0] - r, cube[1] - r, cube[2] + .04], [2 * r, 0, 0], [0, 2 * r, 0], [0, 0, 1, 1], { uMode: 3, uC: [...add(mul(gr, .60 * on), [.25 * on, .25 * on, .25 * on], s === .55 ? 1 : 0), 0], uPar: [1.8, 0, 0, 0] }); } blend(false);
      slot(c, .6); } };
};

// 9 Arcana: the building at night, wide over wet ground, as it was filmed during the show from the spot of the photograph the page opens with (fx/home/arcana.mp4, e_open.py).
// The picture is light on the night: what is dark in it is the night of the room
ROOMS["konkuk-gymnasium-media-facade"] = () => {
  const film = new Film("arcana"), SZ = 1.16, H = SZ * 458 / 1280, C = [0, FY + H / 2 - .012, -.74], O = [-SZ / 2, C[1] - H / 2, C[2]];
  return { zb: -1.7, hw: 1.3, ey: .40, mid: -.15, land: { plane: [O, [SZ, 0, 0], [0, H, 0]] }, ground: 1, alb: [.05, .05, .055], fl: [.050, .050, .055], gloss: .85, rough: .8, style: 4, focus: -.10,
    async load() { await film.load(); }, film, step(c, dt) { film.want(c.play, dt); },
    lights(c) { return [{ p: [-.3, .5, .2], c: mul([.55, .70, 1], .040 * c.b), s: [.05, 0, .5] }]; },
    em(c) { return { t: film.pic, g: 2.0 * lift(c) * (1 - ss(.10, .60, c.k)), lod: 5, r: [{ o: O, u: [SZ, 0, 0], v: [0, H, 0], uv: [0, 1, 1, -1] }] }; },
    draw(c) {
      const go = 1 - ss(.10, .55, c.k), g = mix(1.15 * lift(c), 1, 1 - go), soft = .05 * go + .0001; sprite(c, null, [-1.3, FY - .05, -1.58], [2.6, 0, 0], [0, 1.95, 0], [0, 0, 1, 1], { uMode: 7, uC: [go, go, go, 1], uGlow: [.044, .044, .058] });
      blend(true); sprite(c, null, O, [SZ, 0, 0], [0, H, 0], [0, 1, 1, -1], { uMode: 1, uMixT: film.bind(), uPk: shown(c, ss(.15, .45, c.k)), uC: [g, g, g, 1], uPar: [soft, soft * .6, 0, 0] }); blend(false); } };
};

// any other work (a new one before it has a room of its own): its loop (img/<slug>/loop.mp4, from scripts/videos.py) on a screen in a dark
// room, its still before the film comes; without a loop, its poster, framed, under one light
const FRAMED = cell => {
  const loop = cell.el.dataset.loop, still = cell.img && (cell.img.dataset.poster || cell.img.currentSrc || cell.img.src);
  const wide = avif(cell) && (cell.el.dataset.stills || "").split(", ").map(x => x.split(" ")).find(x => parseInt(x[1]) >= 1600), full = wide && wide[0] || cell.el.dataset.still || still;
  if (loop) {
    const film = new Film(cell.slug, loop, full), SZ = .80;
    let AR = 9 / 16;
    return { zb: -1.1, ey: .06, alb: [.05, .05, .055], fl: [.04, .04, .045], gloss: 1, rough: .8, focus: -.01,
      get land() { return { plane: [[-SZ / 2, .02 - SZ * AR / 2, -.72], [SZ, 0, 0], [0, SZ * AR, 0]] }; },
      async load() { await film.load(); if (film.still && film.still.w) AR = film.still.h / film.still.w; },
      step(c, dt) { film.want(c.play, dt); const v = film.el; if (v && v.videoWidth) AR = v.videoHeight / v.videoWidth; },     // the film's own proportions once it is known
      lights(c) { return [house(c, .4)]; },
      em(c) { const h = SZ * AR; return { t: film.pic, g: 2 * lift(c) * (1 - .9 * ss(.4, .95, c.k)), lod: 4, r: [{ o: [-SZ / 2, .02 - h / 2, -.72], u: [SZ, 0, 0], v: [0, h, 0], uv: [0, 1, 1, -1] }] }; },
      draw(c) { const g = 1.2 * lift(c) * (1 - .85 * ss(.4, .95, c.k)), h = SZ * AR;
        box(c, [0, .02, -.735], [SZ + .02, h + .02, .02], [.02, .02, .022], { spec: .5 });
        sprite(c, null, [-SZ / 2, .02 - h / 2, -.72], [SZ, 0, 0], [0, h, 0], [0, 1, 1, -1], { uMode: 5, uMixT: film.bind(), uC: [g, g, g, 1] });
        slot(c, .6); } };
  }
  let t; return { zb: -.92, alb: [.30, .295, .29], fl: [.10, .10, .10], gloss: .7, rough: .9, focus: 0,
    async load() { t = still ? await tex(still) : black; },
    lights(c) { return [house(c, .8), { p: [0, .46, -.45], c: mul(WARM, .05 * (.3 + c.a)), s: [.02, .3, .18] }]; },
    draw(c) { const a = t.w ? t.w / t.h : 1.5, w = a > 1 ? .76 : .70 * a, h = w / a, z = -.915; box(c, [0, .01, z + .012], [w + .034, h + .034, .03], [.035, .033, .03]); sprite(c, t, [-w / 2, .01 - h / 2, z + .029], [w, 0, 0], [0, h, 0], [0, 1, 1, -1], { uMode: 4, uC: [3.4, 3.4, 3.4, 1] }); slot(c, 1); } };
};

// ------------------------------------------------------------------------------------------------ set up
const FS_SKY = HEAD + `in vec3 vP; in vec2 vQ, vT; out vec4 o; uniform sampler2D uTex; uniform vec3 uW; uniform float uGain;
void main(){ float u = .575 + vP.x * .2115, v = clamp(1. - vQ.y, .006, .994); vec3 c = vec3(0.);                          // three skies of the game, one above the other in the texture
  for (int i = 0; i < 3; i++) if (uW[i] > .001) c += uW[i] * textureLod(uTex, vec2(u, (float(i) + v) / 3.), 0.).rgb;
  vec2 g = vP.xy * 26., ig = floor(g), h = h22(ig + 5.); float r = h21(ig), d = length(g - ig - .15 - .7 * h), y = smoothstep(-.35, .1, vP.y); vec2 q = abs(g - ig - .15 - .7 * h);
  float st = smoothstep(.06, .015, d) * step(.80, r) * (.35 + .65 * h.x); if (r > .985) st += (smoothstep(.035, .0, q.x) * smoothstep(.30, .0, q.y) + smoothstep(.035, .0, q.y) * smoothstep(.30, .0, q.x)) * 1.2; c += uW.x * vec3(.62, .66, .74) * st * y * (.8 + .2 * sin(uT * (1. + h.y) + h.x * 40.));
  o = vec4((c + lum(c) * vec3(1., 1.04, 1.1) * .45 * exp(-max(vP.y - FY, 0.) * 14.)) * uGain, 1.); }`;
function build() {
  hf = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float"); gl.getExtension("OES_texture_half_float_linear"); aniso = gl.getExtension("EXT_texture_filter_anisotropic"); maxS = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  P = { room: program(VS_STD, FS_ROOM), box: program(VS_BOX, FS_BOX), spr: program(VS_SPR, FS_SPR), fac: program(VS_FAC, FS_FAC), sher: program(VS_SHER, FS_SHER(false)), sherG: program(VS_SHER, FS_SHER(true)), glass: program(VS_SPR, FS_GLASS), sky: program(VS_SPR, FS_SKY), dome: program(VS_DOME, FS_DOME), pts: program(VS_PTS, FS_PTS), cloth: program(VS_CLOTH, FS_CLOTH), wall: program(VS_WALL, FS_WALL), blade: program(VS_BLADE, FS_COL), out: program(VS_FULL, FS_OUT), end: program(VS_FULL, FS_END), lay: program(VS_FULL, FS_LAY) };
  black = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, black); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); param(black, false);
  common(); T.a = T.b = T.f = null;
}
// targets: multisampled room, its resolved picture, the mirrored room for the floor
const T = { a: null, b: null, f: null };
function target(key, w, h) {
  let t = T[key]; if (t && (key === "b" ? t.w >= w && t.h >= h : t.w === w && t.h === h)) return t;
  if (t) { t.del.forEach(f => f()); } t = T[key] = { w, h, del: [] }; const F = hf ? gl.RGBA16F : gl.RGBA8, ty = hf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const rb = (f, s, W, H) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, W, H) : gl.renderbufferStorage(gl.RENDERBUFFER, f, W, H); t.del.push(() => gl.deleteRenderbuffer(r)); return r; };
  const tx = (W, H, mip) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, F, W, H, 0, gl.RGBA, ty, null); param(x, mip); if (mip) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5); gl.generateMipmap(gl.TEXTURE_2D); } t.del.push(() => gl.deleteTexture(x)); return x; };
  const fb = () => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.del.push(() => gl.deleteFramebuffer(f)); return f; };
  t.ms = fb(); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(F, maxS, w, h)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24, maxS, w, h));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && hf) { hf = false; T[key] = null; t.del.forEach(f => f()); return target(key, w, h); }
  t.res = fb(); t.tex = tx(w, h, false); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  t.mw = Math.ceil(w / 2); t.mh = Math.ceil(h / 2); t.mir = fb(); t.mt = tx(t.mw, t.mh, true); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.mt, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24, 0, t.mw, t.mh));
  return t;
}
// M (3 x 3, row by row) takes what lies at X - E onto the picture: x and y from -1 to 1, both times the distance, then the distance itself
function lens(M, E, mir, n = .2) {
  const f = 9, A = (f + n) / (f - n), B = -2 * f * n / (f - n), V = new Float32Array(16);
  [[M[0], M[1], M[2], 0], [M[3], M[4], M[5], 0], [M[6] * A, M[7] * A, M[8] * A, B], [M[6], M[7], M[8], 0]].forEach((r, i) => { V[i] = r[0]; V[4 + i] = mir ? -r[1] : r[1]; V[8 + i] = r[2]; V[12 + i] = r[3] - r[0] * E[0] - r[1] * E[1] - r[2] * E[2] + (mir ? 2 * FY * r[1] : 0); }); return V;
}
// the eye looks through an opening in the wall (centre cx cy, half size hx hy, at z = 0): an off-axis frustum
const through = (E, [cx, cy, hx, hy]) => [E[2] / hx, 0, -(E[0] - cx) / hx, 0, E[2] / hy, -(E[1] - cy) / hy, 0, 0, -1];
const ARR = n => new Float32Array(n);
const own = (s, A) => { const P = m3([s[0], s[1], s[2], s[4], s[5], s[6], s[8], s[9], s[10]], i3(cols(A[0], A[1], A[2]))), t = add([s[3], s[7], s[11]], v3(P, ...A[3]), -1); return [0, 1, 2].flatMap(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], t[i]]); };
// the same picture on a plane that shows it whole
const shown = (c, k) => { if (!(k > 0) || !c.photo) return 0; unit(2, c.photo); return k; };
function thrown(c, k, at, map) {                // at: a point of the room that is in the picture · map: land.map, if the photograph was measured in other units
  if (!(k > 0) || !c.photo) return { uPk: 0 }; const s = map ? map.see || (map.see = own(c.see, map)) : c.see, z = s[8] * at[0] + s[9] * at[1] + s[10] * at[2] + s[11] < 0 ? -1 : 1; unit(2, c.photo); return { uPk: k, uPr: s.map(v => v * z) };
}
function paint(s, w, h, view, tg) {           // one room into the resolved texture of tg
  const r = s.room, { E, M, near } = view, k = view.k || 0, c = { t: s.t, a: s.a, b: s.b, k, play: s.play, w, h: view.ph || h, E, mir: 0, photo: k > 0 ? s.photo : null, see: s.see }; const li = r.lights(c), lp = ARR(NL * 3), lc = ARR(NL * 3), ls = ARR(NL * 3).fill(1);
  li.slice(0, NL).forEach((l, i) => { lp.set(l.p, i * 3); lc.set(l.c, i * 3); ls.set(l.s, i * 3); });
  const em = r.em ? r.em(c) : null; const eo = ARR(6), eu = ARR(6).fill(1), ev = ARR(6).fill(.5), er = ARR(8); if (em) em.r.forEach((q, i) => { eo.set(q.o, i * 3); eu.set(q.u, i * 3); ev.set(q.v, i * 3); er.set(q.uv, i * 4); });
  const sh = G.shells[r.zb + "/" + r.hw] || (G.shells[r.zb + "/" + r.hw] = shell(r.zb, r.hw)); const uni = (VP, e, mir) => ({ uVP: VP, uE: e, uT: s.t % 1000, uA: s.a, uB: s.b, uMir: mir, uLP: lp, uLC: lc, uLS: ls, uEm: em ? em.r.length : 0, uEO: eo, uEU: eu, uEV: ev, uER: er, uEG: em ? em.g : 0, uELod: em ? em.lod : 0 });
  // the part of the mirrored picture a wave may look into (uRb): within the opening (uRs), and not from the water onto the cut of the wall beside it
  const rb = view.sc ? [view.sc[0], view.sc[1], view.sc[0] + view.sc[2], view.sc[1] + view.sc[3]] : [0, 0, w, h], rs = [(rb[0] + 3) / tg.mw / 2, (rb[2] - 3) / tg.mw / 2]; if (r.wave) { const V = lens(M, E, false, near), at = X => { const q = i => V[i] * X + V[4 + i] * FY - V[8 + i] * LIP + V[12 + i]; return q(3) > .01 ? (q(0) / q(3) * .5 + .5) * w : null; }, o = .5 * (view.open || 1), a = at(-o), b = at(o); if (a !== null) rb[0] = Math.max(rb[0], a); if (b !== null) rb[2] = Math.min(rb[2], b); }
  const shellDraw = floor => { use(P.room, c); const sd = r.sh || [], gd = r.ground ? 1 - .92 * ss(.12, .60, k) : 1; set({ uAlb: r.alb, uFl: mul(r.fl, gd), uZB: r.zb, uGloss: floor ? r.gloss * gd : 0, uRough: r.rough || 1, uWave: r.wave || 0, uStyle: r.style || 0, uSh: new Float32Array([0, 1].flatMap(i => sd[i] ? sd[i].slice(0, 4) : [0, 0, 0, 0])), uShK: new Float32Array([0, 1].flatMap(i => sd[i] ? sd[i].slice(4) : [1, 0])), uRes: [tg.mw * 2, tg.mh * 2], uRs: rs, uRb: rb.map((v, i) => (v + (i < 2 ? 3 : -3)) / (i % 2 ? tg.mh : tg.mw) / 2), uHW: r.hw || HW, uOpen: view.open || 1, uLip: 1 - ss(.08, .45, k) }); gl.bindVertexArray(sh.v); gl.drawArrays(gl.TRIANGLES, 0, floor ? sh.n : sh.nf); };
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); for (let i = 0; i < 5; i++) unit(i, black); if (em) unit(3, em.t);
  const cut = f => { if (!view.sc) return; const q = view.sc; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(q[0] * f), Math.floor(q[1] * f), Math.ceil(q[2] * f) + 1, Math.ceil(q[3] * f) + 1); };
  if (r.gloss > 0) { c.mir = 1; c.u = uni(lens(M, E, true, near), [E[0], 2 * FY - E[1], E[2]], 1); gl.bindFramebuffer(gl.FRAMEBUFFER, tg.mir); gl.viewport(0, 0, tg.mw, tg.mh); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.viewport(0, 0, Math.round(w / 2), Math.round(h / 2)); cut(.5);
    shellDraw(false); r.draw(c); gl.disable(gl.SCISSOR_TEST); unit(2, tg.mt); gl.generateMipmap(gl.TEXTURE_2D); }
  c.mir = 0; c.u = uni(lens(M, E, false, near), E, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, tg.ms); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  cut(1); shellDraw(true); r.draw(c); gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.res); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
}
function show(x, y, w, h, tg, alpha, exp, k = 1, fb = null) {     // device px, origin bottom left
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  use(P.out); unit(0, tg.tex); set({ uAt: [x, y], uTo: [tg.w / k, tg.h / k], uAlpha: alpha, uExp: exp, uSeed: Math.random() * 100 }); draw(G.none); gl.disable(gl.SCISSOR_TEST);
}

// ------------------------------------------------------------------------------------------------ the wall
const REST = .74;                                                                              // how awake a room is when nobody points at it: fully lit, playing
const st = cells.map((c, i) => Object.assign(c, { el: c.a, see: (c.a.dataset.see || "").split(" ").map(Number), room: null, ready: false, al: 0, a: REST, va: 0, b: 1, vb: 0, t: 20 + i * 7.3, play: false, x: 0, y: 0, w: 0, h: 0 }));
const W = { x: 0, y: 0, w: 0, h: 0, d: 1, top: 0, left: 0 }; let sx = scrollX, sy = scrollY; const place = () => ({ left: W.left - sx, top: W.top - sy });                                    // canvas in the section, css px
let sharp = 1, scale = 1, good = 0, wait = 6, running = false, raf = 0, last = 0, seen = true, built = false, started = false, slow = 0, half = false, dead = false;
let clockF = 0, ptr = null, ptrAt = -1e9, hover = null, focus = null, wander = 0, wanderAt = 0, clock = 0, tilt = [0, 0], tilt0 = null, fly = null, finger = false, press = null;
// css px in the section. The head is where the visitor's is, at once (a hand's trembling smoothed over 30 ms); only when the lead changes hands
// (pointer, finger, nobody) the distance between the two is walked softly: that remainder is o
const eye = { x: 0, y: 0, vx: 0, vy: 0, ox: 0, oy: 0, ux: 0, uy: 0, by: "", set: false }, FOLLOW = 36;
const BUDGET = 8.2e6;

function layout() {
  sx = scrollX; sy = scrollY; const s = section.getBoundingClientRect(); W.left = s.left + sx; W.top = s.top + sy; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const c of st) { const r = c.win.getBoundingClientRect(); c.x = r.left - s.left; c.y = r.top - s.top; c.w = r.width; c.h = r.height; if (!r.width) continue; x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x + c.w); y1 = Math.max(y1, c.y + c.h); }
  if (x1 <= x0) { W.w = 0; return; }
  W.x = Math.floor(x0); W.y = Math.floor(y0); W.w = Math.ceil(x1) - W.x; W.h = Math.ceil(y1) - W.y;
  if (!fly) fit();
}
function fit() {
  const max = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096; W.d = Math.min(devicePixelRatio || 1, 2) * scale; W.d = Math.min(W.d, Math.sqrt(BUDGET / (W.w * W.h)), max / W.w, max / W.h);
  const w = Math.max(1, Math.round(W.w * W.d)), h = Math.max(1, Math.round(W.h * W.d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  Object.assign(canvas.style, { left: W.x + "px", top: W.y + "px", width: W.w + "px", height: W.h + "px" });
}
const hole = c => [0, c.h < .8 * c.w && c.room && c.room.mid || 0, .5, .5 * c.h / c.w];      // the opening of a room, in its own units; mid: its middle, where a room is shown through a wide one
function eyeFor(c, s) {                       // the one head in front of the wall, as this opening sees it
  const rx = (eye.x - c.x - c.w / 2) / c.w, ry = -(eye.y - c.y - c.h / 2) / c.h, g = coarse ? .60 : .34, M = .24, My = .12;      // a long lens: uprights stay upright and lengths true, the depth shows in the parallax
  return [M * Math.tanh(rx * g / M), (c.room.ey || .1) + My * Math.tanh(ry * g * .7 / My), D0 - .34 * ss(.86, 1, c.a)];
}
function target2(now, s) {
  if (mqReduce.matches) return null;
  if (ptr && (finger || now - ptrAt < 30000)) return [ptr[0] - s.left, ptr[1] - s.top, finger ? "finger" : "pointer"];
  const cx = innerWidth / 2 - s.left, cy = clamp(innerHeight / 2 - s.top, W.y, W.y + W.h), q = st[0].w || 200, k = coarse ? .62 : 1.3;                       // nobody there: the head drifts, slower than breath and never the same way twice
  return [cx + ((Math.sin(clock * .31) * .7 + Math.sin(clock * .1337 + 2) * .4) * k + tilt[0] * 1.9) * q, cy + ((Math.sin(clock * .23 + 1) * .38 + Math.sin(clock * .0931) * .22) * k + tilt[1] * 1.6) * q, "nobody"];
}
function look(now, s, dt) {
  const t = target2(now, s); if (!t) return; if (!eye.set) { eye.gx = t[0]; eye.gy = t[1]; eye.by = t[2]; eye.set = true; }
  if (eye.by !== t[2]) { eye.ox += eye.gx - t[0]; eye.oy += eye.gy - t[1]; eye.by = t[2]; eye.gx = t[0]; eye.gy = t[1]; eye.ux += eye.vx; eye.uy += eye.vy; eye.vx = eye.vy = 0; }
  spring(eye, "gx", "vx", t[0], FOLLOW, dt); spring(eye, "gy", "vy", t[1], FOLLOW, dt); const w = t[2] === "nobody" ? 2.2 : 7; spring(eye, "ox", "ux", 0, w, dt); spring(eye, "oy", "uy", 0, w, dt); eye.x = eye.gx + eye.ox; eye.y = eye.gy + eye.oy;
}
function step(now, dt) {
  clock += dt; const s = place(), still = mqReduce.matches;
  if (!fly) look(now, s, dt);
  const H = innerHeight, vis = (c, m = 0) => c.w > 0 && s.top + c.y < H * (1 + m) && s.top + c.y + c.h > -H * m; let on = hover || focus, idle = false;
  if (!on && !still && (now - ptrAt > 3500 || coarse)) {                                              // nobody there: a little more light goes from room to room
    idle = true; const v = st.filter(c => c.ready && vis(c)); if (v.length) { const cur = st[wander]; if (clock > wanderAt || !vis(cur) || !cur.ready) { const o = v.filter(c => c !== cur); const n = (o.length ? o : v)[Math.floor(Math.random() * (o.length || 1))]; wander = n.i; wanderAt = clock + 5.5; } on = st[wander]; }
  }
  if (fly) on = fly.c;
  for (const c of st) { if (!c.ready || (fly && c !== fly.c)) continue;      // while one flies the others hold their breath: the wall one comes back to is the wall one left
    const me = c === on, ga = me ? (idle ? .90 : 1) : on && !idle ? .64 : REST, gb = me ? (idle ? 1.06 : 1.14 + (c === press ? .12 : 0)) : on && !idle ? .86 : 1, wa = me ? (idle ? 2 : 17) : 8;      // light answers a hand as fast as the view does
    if (still) { c.a = ga; c.b = gb; } else { spring(c, "a", "va", ga, wa, dt); spring(c, "b", "vb", gb, wa, dt); } c.al = Math.min(1, c.al + dt / 1.2); c.play = !still && vis(c, .3);
    if (!still) c.t += dt; try { if (c.room.step) c.room.step(c, still ? 0 : dt); } catch (e) { fail(c, e); } }
  return { s, vis };
}
function render(v) {
  if (!W.w || gl.isContextLost()) return; cur = null; if (fly) { flight(v); return; } const { s, vis } = v;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  for (const c of st) { if (!c.ready || !vis(c)) continue; const al = ss(0, 1, c.al); if (al > .002) hang(c, s, W.d, W.x, W.y, canvas.height, al, null, sharp); }
}
function hang(c, s, d, ox, oy, H, al, fb, res) {      // one room into its square on the wall
  const x = Math.round((c.x - ox) * d), x1 = Math.round((c.x + c.w - ox) * d), y = Math.round((c.y - oy) * d), y1 = Math.round((c.y + c.h - oy) * d), w = x1 - x, h = y1 - y; if (w < 4 || h < 4) return;
  try { const W2 = Math.round(w * res), H2 = Math.round(h * res), tg = target("a", (W2 + 3) & ~3, (H2 + 3) & ~3), E = eyeFor(c, s); paint(c, W2, H2, { E, M: through(E, hole(c)) }, tg); show(x, H - y1, w, h, tg, al, 1, W2 / w, fb); } catch (e) { fail(c, e); }
}

// ------------------------------------------------------------------------------------------------ the flight
// One eye for the wall and the room. What one looked at grows from the size it has on the wall to the size it has at rest on its page, never beyond, while
// everything else goes dark; in the last third the picture the page opens with comes to lie on it, so the change of pages only exchanges two equal pictures.
//   k = 0   exactly what hung on the wall a moment ago
//   k = 1   exactly the opening of the page: its picture, at its place and size there (measured with the page's own CSS: rest)
// Where the eye ends is known from the picture itself: data-see (content/openings.json) says what of the room is where in it - a photograph gives the place of
// its camera (3 x 4 numbers, from scripts/pose.py), any other picture the box in which the thing stands. A room says what is meant by that:
// land.plane (a rectangle: corner, to the right, up; it stands in that box, a photograph is laid on its plane), land.map (the units of the photograph's points).
// In between the eye goes in a straight line, and four points of that plane go in straight lines over the window: eye and plane together are one exact lens.
const FT = 1.5, BACK = 1.15;                                                                  // seconds, in and out
const pace = k => k * k * (6 - k * (8 - 3 * k));                                              // from rest, soonest fast, long and soft at the end
const BOX = [0, 0, 100, 100], PLAIN = { plane: [[-.4, -.3, -.9], [.8, 0, 0], [0, .6, 0]] };
// the opening picture on its page, whole, in css px of the window, and the frame that shows it (window.__place in web/enter.js asks the style sheet)
function rest(c) {
  const d = c.el.dataset, to = (d.to || "50 50").split(" ").map(v => v / 100), F = __place(d.frame, d.wr || 16 / 9), ar = c.ar || +d.wr || 16 / 9, w = Math.max(F[2], F[3] * ar), h = w / ar;
  return [F[0] + (F[2] - w) * to[0], F[1] + (F[3] - h) * to[1], w, h, F];
}
function course(c, z, E0, op) {      // the whole way of a flight
  const L = c.room.land || PLAIN, [O, U, V] = L.plane, see = c.see, photo = see.length === 12, Q = rest(c), hl = hole(c), n0 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], n = mul(n0, 1 / Math.hypot(...n0)), far = E => (E[0] - O[0]) * n[0] + (E[1] - O[1]) * n[1] + (E[2] - O[2]) * n[2];
  const N = [2 * Q[2] / z.w, 0, 2 * Q[0] / z.w - 1, 0, -2 * Q[3] / z.h, 1 - 2 * Q[1] / z.h, 0, 0, 1]; let S, E1, pts;      // N: picture (0 … 1, downwards) → window (-1 … 1, upwards); S: plane → picture
  if (photo) { const A = L.map || [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]], P3 = m3([see[0], see[1], see[2], see[4], see[5], see[6], see[8], see[9], see[10]], i3(cols(A[0], A[1], A[2]))), t = add([see[3], see[7], see[11]], v3(P3, ...A[3]), -1);
    S = cols(v3(P3, ...U), v3(P3, ...V), add(v3(P3, ...O), t)); E1 = mul(v3(i3(P3), ...t), -1); pts = [[.3, .7], [.7, .7], [.7, .3], [.3, .3]]; }
  else { const b = (see.length === 4 ? see : BOX).map(v => v / 100); S = [b[2] - b[0], 0, b[0], 0, b[1] - b[3], b[3], 0, 0, 1]; pts = [[b[0], b[3]], [b[2], b[3]], [b[2], b[1]], [b[0], b[1]]]; }
  const M0 = [2 * op[2] * E0[2] * .5 / hl[2], 0, -(op[0] + op[2] * (E0[0] - hl[0]) / hl[2]), 0, op[3] * E0[2] / hl[3], -(op[1] + op[3] * (E0[1] - hl[1]) / hl[3]), 0, 0, -1], K0 = m3(M0, cols(U, V, add(O, E0, -1))), iS = i3(S), on = pts.map(p => at3(iS, ...p));
  const q0 = on.map(p => at3(K0, ...p)), q1 = pts.map(p => at3(N, ...p)), area = q => Math.abs((q[2][0] - q[0][0]) * (q[3][1] - q[1][1]) - (q[3][0] - q[1][0]) * (q[2][1] - q[0][1])), g = Math.sqrt(area(q1) / area(q0)), mid = at3(iS, (pts[0][0] + pts[2][0]) / 2, (pts[0][1] + pts[2][1]) / 2), d0 = far(E0);
  if (!E1) {                         // no photograph: straight in front of the picture's middle, as far away as the growth asks for, but near enough for the opening not to cut into the page's picture
    const R = Q[4], X = (x, y) => { const q = at3(iS, (x - Q[0]) / Q[2], (y - Q[1]) / Q[3]); return add(add(O, U, q[0]), V, q[1]); }, F = [X(R[0], R[1] + R[3]), X(R[0] + R[2], R[1])], C = X(R[0] + R[2] / 2, R[1] + R[3] / 2); const hw = c.room.hw; E1 = [hw ? C[0] : clamp(C[0], hl[0] - .8 * hl[2], hl[0] + .8 * hl[2]), clamp(C[1], hl[1] - .84 * hl[3], hl[1] + .8 * hl[3]), 0];
    let r = hw ? .999 : 1; if (!hw) for (const [i, a, b] of [[0, hl[0] - hl[2], hl[0] + hl[2]], [1, hl[1] - hl[3], hl[1] + hl[3]]]) { const lo = E1[i] - F[0][i], hi = F[1][i] - E1[i]; if (lo > 0) r = Math.min(r, .98 * (E1[i] - a) / lo); if (hi > 0) r = Math.min(r, .98 * (b - E1[i]) / hi); }
    E1[2] = O[2] + (hw ? d0 / g : Math.min(d0 / g, (-O[2] - LIP) / Math.max(1 - r, .05))); }
  return { E0, E1, O, U, V, S, iS, B: i3(square(on)), q0, q1, g, mid, d0, d1: far(E1), hl, Q };
}
// where a thing stands at the depth z that the eye, at the end of the flight, sees at one place of the page's picture (u to the right, v downwards, 0 … 1); and how wide the whole picture is there
function meet(u, v, z) { const w = fly.way, X = (a, b) => { const q = at3(w.iS, a, b), p = add(add(w.O, w.U, q[0]), w.V, q[1]); return add(w.E1, add(p, w.E1, -1), (z - w.E1[2]) / (p[2] - w.E1[2])); }; return [X(u, v), X(1, v)[0] - X(0, v)[0]]; }
const wide = (c, k) => c.room.hw ? 1 + 5 * Math.pow(ss(.20, .80, k), 2) : 1;                         // how far the opening has given way, in rooms that go on beside it
const roomK = k => ss(.10, .92, k);                                                           // how far the room itself has come (c.k)
function cam(f, k) {
  const C = f.way, pt = f.c.room.land && f.c.room.land.part && f.c.room.land.part(roomK(k)), S = pt ? [pt[2], 0, pt[0], 0, -pt[2], pt[1] + pt[2], 0, 0, 1] : C.S, p = pace(k), u = Math.abs(C.g - 1) > .001 ? (Math.pow(C.g, p) - 1) / (C.g - 1) : p, D = C.d0 * Math.pow(C.d1 / C.d0, p), e = Math.abs(C.d0 - C.d1) > .001 ? (C.d0 - D) / (C.d0 - C.d1) : p, E = C.E0.map((v, i) => mix(v, C.E1[i], e));
  const K = m3(square(C.q0.map((a, i) => [mix(a[0], C.q1[i][0], u), mix(a[1], C.q1[i][1], u)])), C.B), M = m3(K, i3(cols(C.U, C.V, add(C.O, E, -1)))), n = Math.hypot(M[6], M[7], M[8]) * Math.sign(v3(K, ...C.mid)[2]), L = M.map(v => v / n), a = L[3] * L[6] + L[4] * L[7] + L[5] * L[8];
  return { E, M: L, f: Math.hypot(L[3] - a * L[6], L[4] - a * L[7], L[5] - a * L[8]), wall: m3(L, cols([C.hl[2], 0, 0], [0, C.hl[3], 0], [C.hl[0] - E[0], C.hl[1] - E[1], -E[2]])), toPic: m3(S, i3(K.map(v => v / n))) };
}
function flightTargets(w, h) {                        // the wall as it was
  const o = T.f; if (o && o.w === w && o.h === h) return o; if (o) o.del.forEach(f => f()); const t = T.f = { w, h, del: [] }, x = gl.createTexture(), f = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); param(x, false); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); t.del.push(() => { gl.deleteTexture(x); gl.deleteFramebuffer(f); }); t.wall = { x, f }; return t;
}
const full = (P0, fb, w, h, o) => { use(P0); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); set(Object.assign({ uTo2: [w, h, 0, 0] }, o)); draw(G.none); };
let pen = null, bare = false;                                                                 // bare: the room alone, to see how it lies under the picture (debug)
function wallShot(f, F, v) {                          // everything on the wall but the one room, once: from here on it is a wall one flies through
  gl.bindFramebuffer(gl.FRAMEBUFFER, F.wall.f); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const { s } = f, H = canvas.height, d = f.d;
  for (const c of st) if (c !== f.c && c.ready && v.vis(c)) hang(c, s, d, -s.left, -s.top, H, ss(0, 1, c.al), F.wall.f, Math.min(1, W.d * sharp / d));
  pen = pen || document.createElement("canvas"); if (pen.width !== canvas.width || pen.height !== H) { pen.width = canvas.width; pen.height = H; } const g = pen.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pen.width, H); g.setTransform(d, 0, 0, d, 0, 0); g.textBaseline = "alphabetic";
  section.querySelectorAll(".cell-t, .cell-k, .cell-y").forEach(e => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > f.h) return; const q = getComputedStyle(e); g.font = `${q.fontWeight} ${q.fontSize} ${q.fontFamily}`; if ("letterSpacing" in g) g.letterSpacing = q.letterSpacing === "normal" ? "0px" : q.letterSpacing; g.fillStyle = q.color; const m = g.measureText(e.textContent), a = m.fontBoundingBoxAscent || 12, b = m.fontBoundingBoxDescent || 4; g.fillText(e.textContent, r.left, r.top + (r.height - a - b) / 2 + a); });
  if (!f.lay) { f.lay = gl.createTexture(); } unit(0, f.lay); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pen); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); param(f.lay, false);
  gl.disable(gl.DEPTH_TEST); blend(true); full(P.lay, F.wall.f, canvas.width, H, {}); blend(false); f.wall = true;
}
function flight(v) {
  const f = fly, c = f.c, k = f.k, w = canvas.width, h = canvas.height, C = cam(f, k), E = C.E, inside = E[2] < .012, op = wide(c, k);
  try {
    const tg = target("b", w, h), F = flightTargets(w, h); if (!f.wall) wallShot(f, F, v);
    const res = Math.min(1, sharp * mix(1, .85, ss(.10, .55, k))), W2 = Math.min(w, (Math.round(w * res) + 3) & ~3), H2 = Math.min(h, (Math.round(h * res) + 3) & ~3); let sc = null;
    if (!inside) { const q = [[-op, -op], [op, -op], [op, op], [-op, op]].map(p => v3(C.wall, ...p)); if (q.every(p => p[2] > .01)) { const x = q.map(p => clamp(p[0] / p[2] * .5 + .5, 0, 1)), y = q.map(p => clamp(p[1] / p[2] * .5 + .5, 0, 1)), x0 = Math.min(...x), y0 = Math.min(...y); sc = [x0 * W2, y0 * H2, (Math.max(...x) - x0) * W2, (Math.max(...y) - y0) * H2]; } }
    paint(c, W2, H2, { E, M: C.M, near: E[2] > 1.5 ? .2 : .025, k: roomK(k), ph: H2 * C.f / 2 / D0, sc, open: op }, tg);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); unit(0, tg.tex); unit(1, F.wall.x); unit(2, c.photo);
    full(P.end, null, w, h, { uTo2: [w, h, ss(0, .22, k), 0], uToWall: inside ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : i3(C.wall), uToPic: C.toPic, uOp0: f.op0, uSc: [W2 / w, H2 / h], uExp: 1, uDim: 1 - ss(0, .38, k), uIn: inside ? 1 : 0, uOpen: op, uLand: bare ? [0, 0, 0] : [c.photo ? ss(.55, .88, k) * ss(0, 1, f.ph) : 0, .4 * (1 - ss(.55, .94, k)), ss(.42, .90, k)], uSeed: Math.random() * 100 });
  } catch (er) { fail(c, er); }
}
function fail(c, e) { c.ready = false; c.bad = true; c.el.classList.remove("lit"); if (!gl.isContextLost()) console.warn("room", c.slug, e && e.message || e); if (fly && fly.c === c) { fly.k = Math.min(fly.k, .99); go(fly.href); } }

function frame(now) {
  raf = 0; if (!running) return; const calm = !fly && now - ptrAt > 1200, gap = mqReduce.matches ? 60 : half ? 30 : calm ? 10.5 : 0; if (last && gap && now - last < gap) { raf = requestAnimationFrame(frame); return; }   // 60 (72, 90) Hz, and 120 only while the head moves
  let dt = last ? (now - last) / 1000 : .016; last = now;
  if (dt < .1 && clock > 4 && !document.hidden) { const d = Math.min(dt, .03); slow = slow ? mix(slow, d, .05) : d; clockF += dt; if (clockF > 1.2) {
    if (slow > .0188 && !half) { if (sharp > .58) { sharp = Math.max(.58, sharp * .84); wait = Math.min(30, wait * 1.5); } else if (slow > .026) half = true; clockF = 0; slow = 0; good = 0; }
    else if (sharp < 1 && slow < .0174 && (good += dt) > wait) { sharp = Math.min(1, sharp / .84); clockF = 0; good = 0; } } }
  const real = Math.min(dt, .12); dt = Math.min(dt, 1 / 30); tick(now, dt, real); if (running) raf = requestAnimationFrame(frame);
}
function tick(now, dt, real = dt) {
  if (!compiled()) return; const n = !fly && st.find(c => c.loaded && !c.ready && !c.bad); if (n) { lit(n); warm(n); } else if (!warmF && !fly && clock > 2.5 && now - ptrAt > 250 && st.every(c => c.ready || c.bad)) warmFlight();      // one new room per frame, drawn once unseen before it fades in
  const v = step(now, dt); if (fly) flyStep(real); render(v); if (fly && fly.shoot && fly.dir > 0 && !gone) { fly.pic = snap(); go(fly.href); }      // the last frame, exactly as it was seen, is where the page begins      // a flight keeps to its time, however few pictures a machine can make of it
}
let allc = false, par = null;
function compiled() { if (allc) return true; if (!P.out) return false; if (par) for (const k in P) if (!P[k].u && !gl.getProgramParameter(P[k].p, par.COMPLETION_STATUS_KHR)) return false; try { for (const k in P) if (!ready(P[k])) return false; } catch (e) { console.warn("rooms:", e.message); quit(); return false; } return allc = true; }
function warm(c) { const w = (Math.round(c.w * W.d * sharp) + 3) & ~3, h = (Math.round(c.h * W.d * sharp) + 3) & ~3; if (w < 8 || h < 8) return; cur = null; try { const E = eyeFor(c); paint(c, w, h, { E, M: through(E, hole(c)) }, target("a", w, h)); } catch (e) { fail(c, e); } }
function lit(c) { c.ready = true; c.al = 0; c.el.classList.add("lit"); }
function quit() { dead = true; stop(); st.forEach(c => { c.ready = false; c.el.classList.remove("lit"); }); canvas.remove(); }
function run() { if (running || dead || lost || document.hidden || !(seen || fly)) return; running = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); }
function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; st.forEach(c => { c.play = false; c.va = c.vb = 0; if (c.room && c.room.step && c.loaded) try { c.room.step(c, 0); } catch (e) {} }); }

// the Korean face of the captions (360 KB, head of scripts/build.py) comes with the first room, not with the page; and it comes whatever happens to the rooms
let hush = false, hung = false; const face = () => window.__read && window.__read(); removeEventListener("load", window.__read); addEventListener("load", () => setTimeout(face, 2500));
async function start() {
  if (started) return; started = true; build(); par = gl.getExtension("KHR_parallel_shader_compile"); section.appendChild(canvas); layout();
  const order = [...st].sort((a, b) => Math.abs(a.y + a.h / 2 - innerHeight / 2) - Math.abs(b.y + b.h / 2 - innerHeight / 2) || a.i - b.i);
  // the first room that is there lets the captions have their face; the films and the rooms further down come after it, and after all of them the other flowers and the portrait (style.css)
  let n = 0, f = null; const next = async () => { while (n < order.length) { await furnish(order[n++]); if (!f) { hush = true; f = Promise.race([face(), new Promise(y => setTimeout(y, 4000))]).then(() => { hush = false; }); } await f; } };
  run(); await Promise.all([next(), next(), next()]); hung = true; root.classList.add("rooms-in");
}
async function furnish(c) { try { c.room = c.room || (ROOMS[c.slug] || FRAMED)(c); if (c.room.film) c.room.film.from = +(c.el.dataset.sec || 0); await c.room.load(); if (lost) return; c.loaded = true; } catch (e) { if (!lost) console.warn("room", c.slug, e && e.message || e); } }

// ------------------------------------------------------------------------------------------------ going in
let gone = false, goT = 0, warmF = 0;
const root = document.documentElement, keep = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const slugOf = c => new URL(c.el.href).pathname.split("/").slice(-2)[0];
const snap = () => { try { const w = Math.min(1600, canvas.width), h = Math.round(canvas.height * w / canvas.width), q = document.createElement("canvas"); q.width = w; q.height = h; q.getContext("2d").drawImage(canvas, 0, 0, w, h); return q.toDataURL("image/jpeg", .86); } catch (e) { return ""; } };
const go = href => { if (gone) return; gone = true; const f = fly; if (DEBUG && /hold/.test(location.search)) { window.__pic = f && f.pic; return; } if (f && f.k >= 1) keep("way", { to: slugOf(f.c), at: Date.now() - f.hold * 1000, pic: f.pic || "", h: f.h, home: true }); window.__way = 1; location.href = href; clearTimeout(goT); goT = setTimeout(reset, 20000); };
// what the way in needs, fetched as soon as a hand comes near: the page, and the picture it opens with - in the very width it will ask for, so it is fetched once
function prep(c) {
  const d = c.el.dataset; if (c.prep || !d.still) return c.prep || Promise.resolve(); const l = document.createElement("link"), i = new Image(); l.rel = "prefetch"; l.href = c.el.href; document.head.appendChild(l);
  return c.prep = (async () => { try {
    await new Promise((y, n) => { i.onload = y; i.onerror = n; i.fetchPriority = "high"; if (avif(c) && d.stills) { i.sizes = d.sizes; i.srcset = d.stills; } else i.src = d.still; });
    c.ar = i.naturalWidth / i.naturalHeight; const w = Math.round(rest(c)[2] * flySize().d); let m = i; try { m = await createImageBitmap(await (await fetch(i.currentSrc || i.src)).blob(), { resizeWidth: w, resizeQuality: "high" }); } catch (e) { await i.decode(); }      // decoded beside the page, at the size it will stand in
    if (lost || dead) return; for (const o of st) if (o.photo && o !== c && !(fly && fly.c === o)) { gl.deleteTexture(o.photo); o.photo = o.prep = null; }      // one at a time
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, m); gl.generateMipmap(gl.TEXTURE_2D); param(t, true); if (m.close) m.close(); c.photo = t;
  } catch (e) { c.prep = null; } })();
}
const flySize = () => { const w = root.clientWidth, h = innerHeight, d = Math.min(Math.min(devicePixelRatio || 1, 2) * scale, Math.sqrt(2.4e6 / (w * h))); return { w, h, d, cw: Math.round(w * d), ch: Math.round(h * d) }; };
// once, while nothing moves: the targets of the flight stand ready and its programs have run, so the first frame of a flight costs what any other does
function warmFlight() { if (warmF || fly || dead || lost || !allc) return; warmF = 1; const z = flySize(); cur = null; try { target("b", z.cw, z.ch); const F = flightTargets(z.cw, z.ch), I = [1, 0, 0, 0, 1, 0, 0, 0, 1]; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); for (let i = 0; i < 3; i++) unit(i, black); full(P.lay, F.wall.f, 8, 8, {}); full(P.end, F.wall.f, 8, 8, { uToWall: I, uToPic: I, uOp0: [0, 0, 1, 1], uSc: [1, 1], uOpen: 1, uLand: [0, 0, 0] }); } catch (e) { T.f = null; } }
function begin(c, href) {
  for (const o of st) if (o !== c) { o.play = false; if (o.ready && o.room.film) o.room.step(o, 0); }
  const s = place(), z = flySize(), E0 = eyeFor(c, s), op0 = [(s.left + c.x + c.w / 2) / z.w * 2 - 1, 1 - (s.top + c.y + c.h / 2) / z.h * 2, c.w / z.w, c.h / z.h];
  fly = Object.assign(z, { c, href, k: 0, v: 0, dir: 1, t: 0, hold: 0, ph: 0, s, op0, way: course(c, z, E0, op0), wall: false, lay: null });
  document.body.append(canvas); canvas.classList.add("go"); root.classList.add("in-flight"); canvas.width = z.cw; canvas.height = z.ch; Object.assign(canvas.style, { left: "0", top: "0", width: z.w + "px", height: z.h + "px" });
}
function enter(c, href) {
  layout(); begin(c, href); const u = c.el.dataset.film;
  if (c.room.film) c.room.film.jump(+(c.el.dataset.sec || NaN));      // and the film of the room goes to the moment of that picture
  const mine = fly; prep(c).then(() => { if (!u || fly !== mine || gone) return; const v = mine.film = document.createElement("video"); v.muted = true; v.preload = "auto"; v.innerHTML = u; });      // then the film on the other side starts loading: the same list of files, so the browser makes the same choice as over there
  setTimeout(() => { if (fly === mine && mine.dir > 0 && !gone) go(href); }, 5000);                 // and nothing can hold one up on the way
  run();
}
function flyStep(dt) {
  if (fly.dir < 0 && fly.rest > 0) { fly.rest -= dt; return; }
  const f = fly, V = f.dir > 0 ? 1 / FT : -1 / (f.home ? BACK : .85); f.t += dt; if (f.c.photo) f.ph = Math.min(1, f.ph + dt / .35); f.v += (V - f.v) * (1 - Math.exp(-dt / (f.dir > 0 ? .05 : .14)));
  if (f.k >= 1 && f.dir > 0) { f.hold += dt; if (!gone && (!f.c.photo || f.ph >= 1)) f.shoot = true; return; } f.k = clamp(f.k + f.v * dt, 0, 1);
  if (f.k <= 0 && f.dir < 0) reset();
}
function turn() { if (fly && !gone && fly.dir > 0) fly.dir = -1; }
function unload() { if (fly && fly.film) { fly.film.textContent = ""; fly.film.load(); fly.film = null; } }
function reset() { clearTimeout(goT); gone = false; window.__way = 0; if (!fly) return; unload(); if (fly.c.room.film) fly.c.room.film.free(); if (fly.lay) gl.deleteTexture(fly.lay); fly = null; canvas.classList.remove("go"); root.classList.remove("in-flight"); section.appendChild(canvas); hover = press = null; ptrAt = -1e9; layout(); run(); }
// the browser's Back: the page was kept as it was left, at the far end of the flight, so one is let out the way one came
function home() { if (!fly) return; clearTimeout(goT); gone = false; window.__way = 0; unload(); if (fly.k < 1 || fly.w !== root.clientWidth || fly.h !== innerHeight || !fly.c.ready) { reset(); return; } Object.assign(fly, { dir: -1, home: true, v: -.9, hold: 0, rest: .22, shoot: false }); }      // rest: the page that goes out lies over it at first; moving at once, the picture would be seen twice
addEventListener("scroll", () => { sx = scrollX; sy = scrollY; }, { passive: true });

for (const c of st) {

  c.el.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") { hover = c; prep(c); run(); } });
  c.el.addEventListener("pointerdown", e => { if (!e.button) { press = c; prep(c); } });
  c.el.addEventListener("pointerleave", () => { if (hover === c) hover = null; });
  c.el.addEventListener("focus", () => { if (c.el.matches(":focus-visible")) { focus = c; prep(c); } }); c.el.addEventListener("blur", () => { if (focus === c) focus = null; });
  c.el.addEventListener("click", e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (c.el.target && c.el.target !== "_self") || c.el.hasAttribute("download") || mqReduce.matches || !c.ready || dead || lost || document.hidden) return;
    e.preventDefault(); if (fly) { if (fly.c === c && fly.dir < 0 && !fly.home) fly.dir = 1; return; } enter(c, c.el.href);
  });
}
addEventListener("pointermove", e => { if (e.pointerType === "touch") return; ptr = [e.clientX, e.clientY]; ptrAt = performance.now(); }, { passive: true });
// on a phone the finger is the head, also while it scrolls the page
for (const n of ["touchstart", "touchmove"]) addEventListener(n, e => { const t = e.touches[0]; if (!t) return; finger = true; ptr = [t.clientX, t.clientY]; ptrAt = performance.now(); }, { passive: true });
for (const n of ["touchend", "touchcancel"]) addEventListener(n, e => { if (e.touches.length) return; finger = false; ptr = null; }, { passive: true });
for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { press = null; }, { passive: true });
document.documentElement.addEventListener("pointerleave", () => { ptrAt = -1e9; ptr = null; hover = null; });
addEventListener("blur", () => { ptrAt = Math.min(ptrAt, performance.now() - 3000); });
addEventListener("keydown", e => { if (e.key === "Escape") turn(); }); addEventListener("pointerdown", turn, true);
if (coarse && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) addEventListener("deviceorientation", e => { if (e.gamma == null) return; tilt0 = tilt0 ? [mix(tilt0[0], e.gamma, .004), mix(tilt0[1], e.beta, .004)] : [e.gamma, e.beta]; tilt = [clamp((e.gamma - tilt0[0]) / 22, -1, 1), clamp((e.beta - tilt0[1]) / 22, -1, 1)]; });
addEventListener("pageshow", e => { if (e.persisted) { try { sessionStorage.removeItem("out"); } catch (x) {} } if (e.persisted || fly) { home(); run(); } });
addEventListener("pagehide", () => stop());
document.addEventListener("visibilitychange", () => document.hidden ? stop() : run());
new ResizeObserver(() => { if (started && !dead) layout(); }).observe(section); new ResizeObserver(() => { if (started && !dead && !fly) layout(); }).observe(document.body); addEventListener("resize", () => { warmF = 0; if (fly) { if (gone || (Math.abs(fly.w - root.clientWidth) < 2 && (coarse || fly.h === innerHeight))) return; const g = fly.dir > 0 && fly.k > .5 && fly.href; reset(); if (g) location.href = g; } else if (started && !dead) layout(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => started && !dead && layout());
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; stop(); allc = false; st.forEach(c => { c.ready = c.loaded = c.bad = false; c.el.classList.remove("lit"); }); T.f = null; warmF = 0; st.forEach(c => { c.photo = c.prep = null; }); if (fly) go(fly.href); });
canvas.addEventListener("webglcontextrestored", () => { lost = false; if (dead) return; build(); par = gl.getExtension("KHR_parallel_shader_compile"); layout(); run(); st.forEach(c => c.room && furnish(c)); });
new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) { document.documentElement.classList.contains("let-out") ? setTimeout(() => { start(); run(); }, 900) : (start(), run()); } else if (!fly) stop(); }, { rootMargin: "20% 0px" }).observe(section);

const TT = {}; if (DEBUG) { const t0 = performance.now(), f = () => { if (compiled() && !TT.c) TT.c = performance.now() | 0; st.forEach(c => { if (c.loaded && !TT[c.slug]) TT[c.slug] = performance.now() | 0; }); if (performance.now() - t0 < 15000) setTimeout(f, 20); }; f(); start(); } if (DEBUG) window.__rooms = { TT, st, W, gl, eye, stop, run, go(i) { enter(st[i], st[i].el.href); return this; }, prep: i => prep(st[i]), reset, cam, home, look, set ptr(v) { ptr = v; ptrAt = performance.now(); }, get fly() { return fly; }, set bare(v) { bare = v; }, rest: i => rest(st[i]), course: i => { begin(st[i], ""); const w = fly.way; reset(); stop(); return w; }, get scale() { return scale; }, get slow() { return slow; }, get sharp() { return sharp; }, set sharp(v) { sharp = v; }, spring,
  // one exact picture: eye in css px of the window (or per-cell when rel is set), awake room (index or -1), seconds
  shot(o = {}) { stop(); if (!compiled()) return "compiling"; layout(); for (const c of st) if (c.loaded && !c.ready && !c.bad) lit(c); const s = place(); eye.x = (o.x ?? innerWidth / 2) - s.left; eye.y = (o.y ?? innerHeight / 2) - s.top; eye.set = true; for (const c of st) { if (!c.ready) continue; c.al = 1; { const me = c.i === o.awake || o.awake === "all"; c.a = me ? 1 : o.awake >= 0 ? .64 : REST; c.b = me ? 1.12 : o.awake >= 0 ? .86 : 1; } if (o.t != null) c.t = o.t; } if (o.i != null) { if (fly) reset(); stop(); begin(st[o.i], ""); } if (fly && o.k != null) { fly.k = Math.min(1, o.k); fly.t = o.k * FT; fly.ph = 1; } const t0 = performance.now(); render({ s, vis: () => true }); gl.finish(); return st.map(c => c.slug + ":" + c.ready).join(" ") + " " + (performance.now() - t0).toFixed(1) + "ms"; },
  advance(sec, o = {}) { stop(); if (!compiled()) return; for (const c of st) c.play = true; for (let i = 0; i < sec * 30; i++) for (const c of st) if (c.ready) { c.t += 1 / 30; c.room.step && c.room.step(c, 1 / 30); } } };
})();
