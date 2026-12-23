/*
  OSUPET Pet Memorial Park — second section (#fx2): the room.

  The floor plan of the exhibition is drawn in thin lines. Scrolling stands the walls up, the wood, the carpet and the
  white entrance get their surface, then the curtain on the window-like media walls opens and the film lights the room.
  Going on, one walks in as a visitor does, up to the letter box on the cabinet, a letter goes in and its band of light glows,
  then up to the glass and the hologram behind it. Drag turns the view at any time, a tap on the letter box posts another letter.

  The exhibition program (from its developers): four wide monitors, side by side on the same meadow, whose curtains open and close together; four monitors for
  the hologram that all show the same flat picture on black, one per side; walls and hologram were recorded at the same moment (content/fx/osupet/_src/rec); the drum is a letter box; the rainbow on floor and wall is a gobo light.

  Space: modelled in Blender (content/fx/osupet/_src/room.py). Sizes were solved from site photographs 37 and 38 (one lens,
  two camera positions), the entrance and the carpet line come from the plan picture.
  Unit: 1 = height of a media wall picture (600 of 3840 × 600). x east, y up, z south, origin in the north-east corner.
  Light: Cycles, one bake per source — the media walls in 6 × 2 tiles, the ring in three sectors, the lamps of the cabinet, the
  house lamps, the rainbow — mixed here with what the films show at this moment.

  Assets (assets/fx/osupet/): room.bin mesh · l0…l6.webp light · grain.webp wood · turf.webp grass · wall.mp4 / wall960.mp4
  one film: the four media walls, one per row, and the hologram picture below them (wall960.webp: its frame at 27 s) · light.bin the light the walls give.
*/
(() => {
"use strict";
const section = document.getElementById("fx2");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";
const SRC = (document.currentScript && document.currentScript.src) || "";
const url = f => SRC ? new URL("osupet/" + f, SRC).href : "../../assets/fx/osupet/" + f;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const SMALL = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height, innerWidth, innerHeight) < 560;      // a phone, upright or on its side

// ---------------------------------------------------------------- markup
const style = document.createElement("style");
style.textContent = `
#fx2.fx{--w:var(--col,86vw);--h:min(calc(100svh - 88px),calc(var(--w) * .5625));box-sizing:border-box;padding:0 0 44px;height:calc(${reduce ? "0px" : "240svh"} + var(--h) + 44px);min-height:0;overflow:visible;background:#000}
#fx2 .os-stage{position:${reduce ? "relative" : "sticky"};top:calc((100svh - var(--h)) / 2);width:var(--w);height:var(--h);margin:0 auto;cursor:grab;touch-action:pan-y;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;outline-offset:-4px}
#fx2 .os-stage.box{cursor:pointer}
#fx2 .os-stage.drag{cursor:grabbing}
#fx2 .os-stage canvas,#fx2 .os-stage img{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx2 .os-stage img{object-fit:contain}
#fx2 .os-v{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
#fx2 .eye-b{right:0;top:100%;bottom:auto;opacity:0;visibility:hidden;transition:color .5s,opacity 1.2s,visibility 1.2s}
#fx2 .lit .eye-b,#fx2 .eye-b[data-on=true]{opacity:1;visibility:visible}
@media (max-width:900px) and (orientation:portrait){#fx2.fx{--h:min(86svh,calc(var(--w) * 1.46))}}
@media (max-width:900px){#fx2 .eye-b{padding:13px 0}}
`;
section.appendChild(style);
const stage = document.createElement("div"); stage.className = "os-stage"; stage.tabIndex = 0; stage.setAttribute("role", "group");
stage.setAttribute("aria-label", section.getAttribute("aria-label") || "OSUPET");
const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true");
const film = () => { const v = document.createElement("video"); v.className = "os-v"; v.muted = v.defaultMuted = v.loop = v.playsInline = true; for (const a of ["muted", "playsinline", "webkit-playsinline"]) v.setAttribute(a, ""); v.preload = "none"; v.disablePictureInPicture = true; v.tabIndex = -1; v.setAttribute("aria-hidden", "true"); return v; };
const wall = { v: film(), t: null, w: 0, ok: false, fresh: false, small: false, pic: null, asked: false, wait: 0, row: 300 / 1776, cell: [0, 1224 / 1776, .5, 540 / 1776] };
stage.append(canvas, wall.v); section.appendChild(stage);

let dead = false, lost = false, raf = 0, running = false;
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
function fallback() {
  if (dead) return; dead = true; running = false; cancelAnimationFrame(raf);
  section.style.height = "var(--h)"; section.style.padding = "0"; { const b = stage.querySelector(".eye-b"); if (b) b.remove(); } stage.style.position = "relative"; stage.style.top = "0"; stage.style.cursor = "default";
  canvas.remove(); wall.v.remove(); const im = document.createElement("img"); im.alt = ""; im.src = url("still.webp"); stage.appendChild(im);
}
if (!gl) { fallback(); return; }

// ---------------------------------------------------------------- the room (same numbers as room.py)
const RX = 8.72, RZ = 8.95, WH = 7.09, PX1 = -1.19, PY = 3.523, CX = -3.863, CZ = 4.477, S = 1.669, C = .175, ST = 2.238, CT = .108;
const YT = 1.192, TT = .088, YB = 1.485, YP = 2.27, YL = 2.559, RF = 2.829, TF = .14, R = .971, YSM = 3.158, YR0 = 3.246, YR1 = 3.382, YC = 3.477, RR = .924, GA = 1.52, GH = .78, G = YB - .02;
const WX = -17.446, NZ = 1.518, PZ = 2.024, PXW = -9.72, EX = -10.476, WZ1 = 13.618, EZ1 = 17.5, CAP = .3;
const EDGE = /*EDGE*/[[-9.754,2.024],[-9.873,2.034],[-10.045,2.046],[-10.236,2.072],[-10.414,2.126],[-10.578,2.212],[-10.744,2.324],[-10.899,2.453],[-11.032,2.591],[-11.142,2.74],[-11.234,2.904],[-11.307,3.073],[-11.362,3.239],[-11.4,3.399],[-11.42,3.559],[-11.422,3.72],[-11.404,3.887],[-11.364,4.059],[-11.304,4.236],[-11.227,4.415],[-11.136,4.595],[-11.023,4.775],[-10.889,4.957],[-10.75,5.14],[-10.62,5.324],[-10.496,5.511],[-10.373,5.701],[-10.259,5.889],[-10.166,6.073],[-10.092,6.252],[-10.034,6.428],[-9.995,6.599],[-9.981,6.761],[-9.998,6.914],[-10.043,7.058],[-10.103,7.196],[-10.166,7.328],[-10.239,7.45],[-10.324,7.565],[-10.407,7.677],[-10.476,7.794],[-10.531,7.918],[-10.579,8.047],[-10.611,8.175],[-10.62,8.3],[-10.604,8.424],[-10.566,8.548],[-10.509,8.664],[-10.434,8.765],[-10.325,8.851],[-10.186,8.926],[-10.052,8.986],[-9.96,9.028],[-9.96,9.028]]/*EDGE*/;
const PIC = [ // corner at film (0, bottom), direction of the film, normal
  { o: [PX1 - 6.4, PY, .066], u: [6.4, 0, 0], n: [0, 0, 1] }, { o: [PX1, PY, RZ - .066 + .132], u: [-6.4, 0, 0], n: [0, 0, -1] },
  { o: [WX - .066, PY, NZ + 9.24], u: [0, 0, -6.4], n: [1, 0, 0] }, { o: [EX + .066, PY, RZ + .6], u: [0, 0, 6.4], n: [-1, 0, 0] }];
PIC[0].o[2] = -.066;

// ---------------------------------------------------------------- lines    a xyz  b xyz  alpha  group  r0 r1     groups: 0 plan  1 heads and uprights  2 cabinet  3 glass
const L = []; const ln = (g, a, b, al, r0 = 0, r1 = 1) => L.push(...a, ...b, al, g, r0, r1);
const poly = (g, P, y, al, r0, r1, close = true) => { const n = P.length - (close ? 0 : 1); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length], f = r1 - r0; ln(g, [a[0], y, a[1]], [b[0], y, b[1]], al, r0 + f * i / n, r0 + f * (i + 1) / n); } };
const oct = (s, c) => [[-s, -s + c], [-s, s - c], [-s + c, s], [s - c, s], [s, s - c], [s, -s + c], [s - c, -s], [-s + c, -s]].map(p => [CX + p[0], CZ + p[1]]);
const circ = (r, n = 72) => Array.from({ length: n }, (_, i) => [CX + r * Math.cos(i / n * 6.28319), CZ + r * Math.sin(i / n * 6.28319)]);
{ // outer and inner faces of the walls, as in a plan
  const run = (P, r0, r1, al) => { poly(0, P, 0, al, r0, r1, false); poly(1, P, WH, al * .9, 0, 1, false); for (const p of P) ln(1, [p[0], 0, p[1]], [p[0], WH, p[1]], al * .9); };
  run([[WX, WZ1], [WX, NZ], [PXW, NZ], [PXW, PZ], [-RX, PZ], [-RX, 0], [0, 0], [0, RZ], [EX, RZ], [EX, EZ1]], .0, .62, .85);
  run([[WX - CAP, WZ1], [WX - CAP, NZ - CAP], [PXW, NZ - CAP], [PXW, -CAP], [CAP, -CAP], [CAP, RZ + CAP], [EX + CAP, RZ + CAP], [EX + CAP, EZ1]], .1, .7, .42);
  for (const [a, b] of [[[WX, WZ1], [WX - CAP, WZ1]], [[EX, EZ1], [EX + CAP, EZ1]]]) { ln(0, [a[0], 0, a[1]], [b[0], 0, b[1]], .7, .5, .7); ln(1, [a[0], WH, a[1]], [b[0], WH, b[1]], .6); }
  poly(0, EDGE, .021, .62, .45, .95, false);
  for (let x = WX + 3.32; x < PXW - .4; x += 3.32) ln(0, [x, 0, NZ], [x, 0, EZ1], .10, .5, .95);
  for (let z = NZ + 1.66, i = 0; z < EZ1; z += 1.66, i++) { let e = EX; if (z < RZ) { e = PXW; for (let k = 1; k < EDGE.length; k++) if (EDGE[k][1] >= z && EDGE[k - 1][1] <= z) { e = EDGE[k][0]; break; } } ln(0, [WX, 0, z], [e, 0, z], .10, .5 + i * .02, .7 + i * .02); }
  for (let i = 0; i <= 4; i++) { const x = WX + i * (PXW - WX) / 4; ln(1, [x, 0, NZ + .1], [x, 5.35, NZ + .1], .5); } ln(1, [WX, 5.35, NZ + .1], [PXW, 5.35, NZ + .1], .5); ln(0, [WX, 0, NZ + .1], [PXW, 0, NZ + .1], .4, .3, .6);
  PIC.forEach((p, i) => { const e = .032, u = p.u.map(v => v / 6.4), A = (s, y) => [p.o[0] + u[0] * s + p.n[0] * .07, y, p.o[2] + u[2] * s + p.n[2] * .07]; const q = [A(-e, PY - e), A(6.4 + e, PY - e), A(6.4 + e, PY + 1 + e), A(-e, PY + 1 + e)]; ln(0, [q[0][0], 0, q[0][2]], [q[1][0], 0, q[1][2]], .95, .62, .92); for (let k = 0; k < 4; k++) ln(1, q[k], q[(k + 1) % 4], .85); });
}
{ const O = oct(ST, CT), B = oct(S, C); poly(2, O, YT, .85, .55, .9); poly(2, O, YT - TT, .6, .55, .9); for (const p of O) ln(2, [p[0], YT - TT, p[1]], [p[0], YT, p[1]], .6);
  const q = Math.SQRT1_2, h = TF / 2; for (const [dx, dz] of [[q, q], [q, -q]]) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [CX + dx * a * RF - dz * b * h, CZ + dz * a * RF + dx * b * h]); poly(2, P, 0, .34, .6, .95); poly(2, P, YT - TT, .3, .6, .95); for (const p of P) ln(2, [p[0], 0, p[1]], [p[0], YT - TT, p[1]], .5); }
  poly(2, B, YT, .5, .6, .92); poly(2, B, YB, .6, .6, .92); poly(2, B, YP, .6, .6, .92); poly(2, B, YL, .7, .6, .92); for (const p of B) { ln(2, [p[0], YT, p[1]], [p[0], YL, p[1]], .5); }
  for (const [y, a] of [[YL, .5], [YSM, .4], [YR0, .5], [YR1, .5], [YC, .85]]) poly(2, circ(R), y, a, .7, 1); poly(2, circ(RR), YR1, .3, .7, 1);
  const lo = [[-GA, -GA], [-GA, GA], [GA, GA], [GA, -GA]], k = (GA - GH) / GA; for (let i = 0; i < 4; i++) { const a = lo[i], b = lo[(i + 1) % 4]; ln(3, [CX + a[0], YB, CZ + a[1]], [CX + a[0] * k, YB + GH, CZ + a[1] * k], .5, .7, 1); ln(3, [CX + a[0], YB, CZ + a[1]], [CX + b[0], YB, CZ + b[1]], .16, .7, 1); }
}
const LINES = new Float32Array(L), NL = LINES.length / 10;

// ---------------------------------------------------------------- shaders
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 uVP; uniform vec3 uEye;
#define CX (${CX})
#define CZ (${CZ})
#define G (${G.toFixed(4)})
`;
const LIGHT = `
uniform sampler2D uL0, uL1, uL2, uL3, uL4, uL5, uL6; uniform mat3 uT[4], uRing; uniform vec3 uHouse, uBow, uLamp;
vec3 sq(vec3 v){ return v * v; }
vec3 lit(vec2 uv, float lod){                    // light arriving at this point, from every source
  #define S2(t) sq(textureLod(t, uv, lod).rgb)
  vec3 r = uT[0] * S2(uL0) + uT[1] * S2(uL1) + uT[2] * S2(uL2) + uT[3] * S2(uL3); vec3 m = S2(uL5);
  r += uHouse * m.x; r *= textureLod(uL6, uv, lod).rgb * 2.; return r + uRing * S2(uL4) + uBow * m.y + uLamp * m.z; }`;
const NOISE = `
float h21(vec2 c){ vec3 p = fract(vec3(c.xyx) * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float vn3(vec3 p){ return mix(vn(p.xy + floor(p.z) * 17.3), vn(p.xy + (floor(p.z) + 1.) * 17.3), smoothstep(0., 1., fract(p.z))); }`;
const BOW = `
uniform float uBowSway;
vec3 spectrum(float t){                          // measured by eye on photograph 40: maroon, cream yellow, a little green, sky blue, pink violet
  vec3 c = vec3(.42, .06, .07) * exp(-pow((t - .06) / .085, 2.)) + vec3(1.02, .80, .36) * exp(-pow((t - .27) / .13, 2.)) + vec3(.16, .52, .34) * exp(-pow((t - .45) / .09, 2.));
  return c + vec3(.24, .56, .96) * exp(-pow((t - .60) / .13, 2.)) + vec3(.58, .36, .60) * exp(-pow((t - .80) / .12, 2.)) + vec3(.16, .03, .22) * exp(-pow((t - .97) / .07, 2.)); }
vec3 bowFloor(vec3 P){ float t = (P.x - (${WX})) / ${(EX - WX).toFixed(3)}, z = 9.35 + uBowSway - 1.5 * sin(t * 1.75), sl = 1.5 * 1.75 * cos(t * 1.75) / ${(EX - WX).toFixed(3)}, w = mix(.40, .25, t);
  float s = (P.z - z) / sqrt(1. + sl * sl) / w * .5 + .5; return spectrum(s) * step(-.4, s) * step(s, 1.4) * smoothstep(1.13, .82, t) * smoothstep(-.02, .01, t); }
vec3 bowWall(vec3 P){ float a = P.y / 3.1; if (a > 1.) return vec3(0.); float w = .36 * sqrt(1. - a) + .004, s = (P.z - 9.35 - uBowSway + .55 * a * a) / w * .5 + .5; return spectrum(s) * smoothstep(1., .72, a); }`;
const V_SURF = HEAD + `layout(location=0) in vec4 p; layout(location=1) in vec4 n; layout(location=2) in vec2 uv; uniform float uRise[3]; uniform mat4 uM;
out vec3 vW, vN; out vec2 vU; flat out int vK;
void main(){ int g = int(n.w * 127. + .5); vec3 q = p.xyz / 1600.; q.y *= uRise[g]; vW = p.xyz / 1600.; vN = n.xyz; vU = uv; vK = int(p.w + .5); gl_Position = uVP * uM * vec4(q, 1.); }`;
const F_SURF = HEAD + LIGHT + NOISE + BOW + `in vec3 vW, vN; in vec2 vU; flat in int vK; out vec4 o;
uniform sampler2D uGrain, uTurf, uFilm; uniform float uFill, uOn, uAlpha, uHalo, uRow; uniform vec3 uKeyP, uKeyR;
const float KG = 1.;
float grain(vec2 g){ // photographed grain, and finer fibres than the photograph resolves when one stands close
  vec2 q = g * vec2(4.3, 2.73); float w = max(length(dFdx(q)), length(dFdy(q))), a = smoothstep(.0055, .0015, w), b = smoothstep(.016, .005, w); q.x += .012 * vn(q * vec2(3., 1.1));
  float f = a * (vn(q * vec2(230., 5.)) - .5) * .20 + b * (vn(q * vec2(88., 2.2) + 7.) - .5) * .16 + b * (vn(q * vec2(21., .7) + 3.) - .5) * .10;
  return (texture(uGrain, g).r - .5) * mix(1., .55, b) + .55 * (textureLod(uGrain, g * vec2(.37, .11) + .3, 4.).r - .5) + f; }
vec3 filmAt(vec2 q, float k, float lod){ float e = min(.02 * exp2(lod * .7), .3); return pow(textureLod(uFilm, vec2(clamp(q.x, .004, .996), (k + clamp(1. - q.y, e, 1. - e)) * uRow), lod).rgb, vec3(2.2)); }
vec3 halo(vec2 q, float k){ vec2 h = vec2(q.x * 6.4, q.y), d = max(max(-h, h - vec2(6.4, 1.)), 0.); float r = length(d); vec3 c = filmAt(q, k, 5.5) * .28; for (int i = 1; i < 4; i++) c += (filmAt(q + vec2(float(i) * .045, 0.), k, 5.5) + filmAt(q - vec2(float(i) * .045, 0.), k, 5.5)) * (.21 - .045 * float(i)); return c * (1.1 * exp(-r * 7.5) + .30 * exp(-r * 1.9)); }
void main(){
  vec3 P = vW, N = normalize(vN), NG = normalize(cross(dFdx(vW), dFdy(vW))), al, em = vec3(0.); int k = vK; vec3 E = lit(vU, 0.);
  if (k <= 1){                                   // oak veneer, the grain taken from the photographs
    vec2 t = normalize(vec2(NG.z, -NG.x) + 1e-5), g; t *= t.x + t.y < 0. ? -1. : 1.; vec2 c = P.xz - vec2(CX, CZ); bool drum = P.y > 2.565 && dot(c, c) < .97;
    if (abs(NG.y) > .7) g = vec2(P.z / 4.3, P.x / 2.73);
    else if (drum) g = vec2(atan(c.y - c.x, c.x + c.y) * .971 / 4.3, P.y / 2.73);
    else if (k == 0) g = vec2(dot(P.xz, t) / 4.3 + floor(NG.x * 2. + .5) * .155 + floor(NG.z * 2. + .5) * .065, P.y / 2.73);
    else g = vec2(P.y / 4.3 + .4, dot(P.xz, t) / 2.73);
    al = vec3(.345, .228, .173) * (1. + 1.15 * grain(g));
  } else if (k == 2) al = vec3(.66, .645, .625) * (.985 + .03 * vn(P.xz * 9. + P.y * 7.));
  else if (k == 3){ float f = max(length(fwidth(P.xz)), 1e-5), a = smoothstep(.02, .004, f), b = smoothstep(.12, .03, f); al = vec3(.090, .112, .015) * (1. + a * (vn(P.xz * 95.) - .5) * 1.1 + b * (vn(P.xz * 21.) - .5) * .35); }
  else if (k == 4){
    vec2 q = vec2((P.x - (${WX})) / 3.32, (P.z - ${NZ}) / 1.66), f = abs(fract(q - .5) - .5) * vec2(3.32, 1.66), w = fwidth(P.xz) + .004; vec2 id = floor(q);
    float gr = 1. - min(smoothstep(0., w.x, f.x - .003), smoothstep(0., w.y, f.y - .003)) ; al = vec3(.40, .375, .345) * (.94 + .1 * h21(id) + .07 * (vn(P.xz * 3.1) - .5)) * (1. - .45 * gr);
    em += al * bowFloor(P) * uBow * 4.2;
  }
  else if (k == 5) al = vec3(.085, .046, .028) * (1. + .8 * grain(vec2(P.y / 4.3, P.x / 2.73)));
  else if (k == 7){ al = pow(texture(uTurf, P.xz * 1.15).rgb, vec3(2.2)) * vec3(1.0, 1.15, 1.0) * 1.2; }
  else if (k == 8){ al = vec3(.012); em = vec3(.0025, .005, .022) * uOn; }
  else if (k == 9){ float s = vn3(P * vec3(24., 60., 24.)), s2 = vn3(P * vec3(90., 30., 90.)); al = mix(vec3(.13, .045, .013), vec3(.44, .20, .065), s * .7 + s2 * .3); }
  else if (k == 10 || k == 11){ float a = atan(N.z, N.x), w = abs(N.y - .42 * sin(a * 2.)); al = mix(vec3(.75, .70, .62), k == 10 ? vec3(.62, .022, .03) : vec3(.60, .50, .07), smoothstep(.05, .13, w)); al *= .8 + .4 * vn3(P * 160.); }
  else if (k == 12) al = vec3(.035, .042, .012) * (.4 + 1.4 * vn3(P * 70.));
  else if (k == 13){ o = vec4(vec3(.030, .026, .022) * uFill * uAlpha, uAlpha); return; }
  else al = vec3(.013);
  // contrast of photographs 37 and 38: the picture and the ring reach the cabinet more strongly than the bake has it, the far corner and the floor under the table less
  if (k <= 1 && max(abs(P.x - (${CX})), abs(P.z - ${CZ})) < 2.3){ vec3 l = vec3(-7.4, 4.1, .2) - P; float d = length(l), h = smoothstep(1.85, 3.05, P.y), dr = length(vec2(length(P.xz - vec2(${CX}, ${CZ})) - ${RR}, P.y - 3.31));
    E += uKeyP * max(dot(NG, l) / d, 0.) * P.z / d * mix(.16, 1., h) * step(1.1, P.y) / (1. + d * d * .03) + uKeyR * exp(-dr * 1.9) * mix(.45, 1., abs(NG.y)); if (P.y < 1.1) E *= 1. - uOn * .62 * smoothstep(-.3, 1.2, P.x - (${CX})); }
  else if (k == 0 && P.x > -.02 && NG.x < -.7) E *= 1. - uOn * .46 * smoothstep(5.2, 8.4, P.z + (3.4 - P.y) * .55);
  else if (k == 3){ vec2 q = abs(P.xz - vec2(${CX}, ${CZ})); E *= mix(vec3(1.), vec3(.30), uOn * smoothstep(2.9, 1.7, max(q.x, q.y))) * (1. + uOn * .55 * smoothstep(-6.2, -7.4, P.x) * smoothstep(5.5, 3., P.z)); }
  if (uHalo > 0. && (k == 0 || k == 2)){
    vec3 w = vec3(0.); if (abs(P.z) < .02) w = halo(vec2((P.x + ${(6.4 - PX1).toFixed(3)}) / 6.4, P.y - ${PY}), 0.); else if (abs(P.z - ${RZ}) < .02 && P.x > ${EX}) w = halo(vec2((${PX1} - P.x) / 6.4, P.y - ${PY}), 1.);
    else if (abs(P.x - (${WX})) < .02) w = halo(vec2((${(NZ + 9.24).toFixed(3)} - P.z) / 6.4, P.y - ${PY}), 2.) * .55; else if (abs(P.x - (${EX})) < .02 && P.z > ${RZ}) w = halo(vec2((P.z - ${(RZ + .6).toFixed(3)}) / 6.4, P.y - ${PY}), 3.) * .55;
    E += w * uHalo; if (k == 2 && P.x < ${WX + .1}) em += al * bowWall(P) * uBow * 6.5;
  }
  o = vec4((al * E + em) * uAlpha, uAlpha); }`;
// media walls, ring, lamps:  position, kind-uv
const V_EM = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 t; out vec3 vT; uniform float uRise[3]; void main(){ vT = t; gl_Position = uVP * vec4(p.x, p.y * uRise[t.z < .5 ? 0 : 1], p.z, 1.); }`;
const F_EM = HEAD + `in vec3 vT; uniform sampler2D uFilm; uniform float uOn, uRingOn, uLampOn, uTime, uSide, uRow; out vec4 o;
vec3 inv(vec3 y){ y = min(y, .965); vec3 a = 2.51 - 2.43 * y, b = .59 * y - .03; vec3 x = (b + sqrt(b * b + 4. * a * .14 * y)) / (2. * a); return .18 * pow(x / .18, vec3(1. / 1.16)); }     // what the tone curve turns back into the film
void main(){ vec3 c;
  if (vT.z < .5) c = inv(pow(texture(uFilm, vT.xy * vec2(1., uRow)).rgb, vec3(2.2)) * .96) * uOn;
  else if (vT.z < 1.5){ float g = smoothstep(.15, .85, .5 + .5 * sin(2. * vT.x - uTime * .16)); c = mix(vec3(3.6, 3.35, 2.9), vec3(1.15, 3.1, 1.0), g) * uRingOn * (.8 + .2 * smoothstep(0., .5, vT.y)); }
  else { float r = length(vT.xy); if (r > 1.) discard; c = vec3(5., 3.9, 2.2) * uLampOn * smoothstep(1., .72, r); }
  o = vec4(c * uSide, uSide); }`;
// blades of the artificial turf
const V_BL = HEAD + LIGHT + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 uGA; uniform vec2 uGO; uniform float uLen, uRise; out vec3 vC;
void main(){ int i = gl_VertexID; float s = i == 0 ? -1. : i == 1 ? 1. : 0., t = i == 2 ? 1. : 0.; vec3 g = vec3(a.x, G, a.y); vec2 w = vec2(cos(a.z), sin(a.z)) * .0052;
  vec3 p = g + vec3(w.x * s + b.x * t, a.w * t * uLen, w.y * s + b.y * t); p.y *= uRise; gl_Position = uVP * vec4(p, 1.);
  vec2 uv = uGO + vec2(dot(uGA.xy, a.xy), dot(uGA.zw, a.xy)); vec3 E = lit(uv, 1.);
  vC = mix(vec3(.022, .032, .003), mix(vec3(.125, .185, .012), vec3(.38, .33, .038), b.z * b.z), t) * E * (.55 + .9 * b.w); }`;
const F_COL = HEAD + `in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }`;
// small cream flowers lying in the grass
const V_FLO = HEAD + LIGHT + `layout(location=0) in vec4 a; uniform vec4 uGA; uniform vec2 uGO, uSz; uniform mat4 uM; out vec2 vQ; out vec3 vC;
void main(){ vQ = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vec4 c = uVP * uM * vec4(a.x, G + .022 + a.w * .02, a.y, 1.); c.xy += vQ * a.z * uSz; gl_Position = c; vec2 uv = uGO + vec2(dot(uGA.xy, a.xy), dot(uGA.zw, a.xy)); vC = mix(vec3(.62, .52, .30), vec3(.62, .30, .10), step(.62, fract(a.w * 7.3))) * lit(uv, 1.); }`;
const F_FLO = HEAD + `in vec2 vQ; in vec3 vC; uniform float uAlpha; out vec4 o; void main(){ float r = length(vQ), a = atan(vQ.y, vQ.x); float m = smoothstep(1., .8, r / (.80 + .13 * cos(a * 5.))); if (m < .02) discard; o = vec4(vC * (1. - .35 * smoothstep(.3, 0., r)) * uAlpha * m, m * uAlpha); }`;
// the slanted panes: the far ones give the meadow back as if it stood upright (photographs 34, 35, 37)
const V_GL = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 vP; flat out vec3 vN; uniform float uRise; void main(){ vP = p; vN = n; gl_Position = uVP * vec4(p.x, p.y * uRise, p.z, 1.); }`;
const F_GL = HEAD + LIGHT + `in vec3 vP; flat in vec3 vN; uniform sampler2D uTurf; uniform vec4 uGA; uniform vec2 uGO; uniform float uK; out vec4 o;
void main(){ vec3 d = normalize(vP - uEye); if (dot(d, vN) > 0.){ o = vec4(0., 0., 0., .5 * uK); return; }     // the pane one looks through takes light away, as a half mirror does
  vec3 r = reflect(d, vN); float t = (G - vP.y) / min(r.y, -1e-4); vec2 q = (vP + r * t).xz, e = abs(q - vec2(CX, CZ)); float m = r.y < 0. ? smoothstep(1.56, 1.52, max(e.x, e.y)) : 0.;
  vec3 c = pow(texture(uTurf, q * 2.3).rgb, vec3(2.2)) * vec3(1.0, 1.15, 1.0) * 1.2 * (lit(uGO + vec2(dot(uGA.xy, q), dot(uGA.zw, q)), 1.)) * m;
  o = vec4(c * .20, .80) * uK; }`;
// the hologram: one flat picture (16:9, on black) per side. The slanted pane turns the monitor under the lid into an upright picture behind the glass
// uO: lower left corner, uX: right, uY: up (whole picture)   uR: its place in the film
const V_PET = HEAD + `uniform vec3 uO, uX, uY; uniform vec4 uR; out vec2 vU; void main(){ float s = float(gl_VertexID & 1), t = float(gl_VertexID >> 1); vU = uR.xy + uR.zw * vec2(s, t); gl_Position = uVP * vec4(uO + uX * s + uY * (1. - t), 1.); }`;
const F_PET = HEAD + `in vec2 vU; uniform sampler2D uPets; uniform vec3 uC; out vec4 o; void main(){ vec3 y = min(pow(max(texture(uPets, vU).rgb - .016, 0.) * 1.016, vec3(2.2)), .93), a = 2.51 - 2.43 * y, b = .59 * y - .03; o = vec4(max((b + sqrt(b * b + .56 * a * y)) / (2. * a) - .0005, 0.) * uC, 0.); }`;
// the letter: paper, folded and closed
const V_LT = HEAD + `uniform vec3 uO, uX, uY; out vec2 vQ; void main(){ vQ = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = uVP * vec4(uO + uX * (vQ.x - .5) + uY * vQ.y, 1.); }`;
const F_LT = HEAD + `in vec2 vQ; uniform vec3 uC; uniform vec2 uSz; out vec4 o; void main(){ vec2 q = vec2(abs(vQ.x - .5) * uSz.x, vQ.y * uSz.y); float h = uSz.y * .60 - q.x * (uSz.y * .60) / (uSz.x * .5), d = q.y - h, w = fwidth(d); vec2 e = vec2(uSz.x * .5 - q.x, min(q.y, uSz.y - q.y));
  float s = d > 0. ? 1. - .34 * exp(-d * 60.) : 1.03; s *= mix(.93, 1., smoothstep(0., .004, min(e.x, e.y))); o = vec4(uC * s, 1.); }`;
const V_LN = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec4 k; uniform vec2 uRes; uniform float uW, uRise[3], uRev[4]; uniform vec4 uCol[4]; out float vD; out vec3 vC;
void main(){ int g = int(k.y); float r = uRise[g >= 2 ? 1 : 0], t = clamp((uRev[g] - k.z) / max(k.w - k.z, 1e-3), 0., 1.); t = t * t * (3. - 2. * t); vec3 A = a, B = mix(a, b, t); A.y *= r; B.y *= r;
  vec4 ca = uVP * vec4(A, 1.), cb = uVP * vec4(B, 1.); float n = .06; if (ca.w < n && cb.w < n){ gl_Position = vec4(2., 2., 2., 1.); return; } if (ca.w < n) ca = mix(ca, cb, (n - ca.w) / (cb.w - ca.w)); if (cb.w < n) cb = mix(cb, ca, (n - cb.w) / (ca.w - cb.w));
  vec2 sa = ca.xy / ca.w * uRes * .5, sb = cb.xy / cb.w * uRes * .5, d = sb - sa; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.); float hw = uW * .5 + 1.; vec2 s = mix(sa, sb, q.x) + vec2(-d.y, d.x) * q.y * hw; vec4 c = mix(ca, cb, q.x);
  vD = q.y * hw; vC = uCol[g].rgb * uCol[g].a * k.x * step(1e-4, t); gl_Position = vec4(s / (uRes * .5) * c.w, c.z - .0009 * c.w, c.w); }`;
const F_LN = HEAD + `in float vD; in vec3 vC; uniform float uW; out vec4 o; void main(){ o = vec4(vC * clamp(uW * .5 + .5 - abs(vD), 0., 1.), 0.); }`;
const V_Q = `#version 300 es
out vec2 v; void main(){ v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
const F_BLUR = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uA; uniform vec2 uD; uniform float uCut; out vec4 o; vec3 f(vec2 p){ return min(texture(uA, p).rgb, vec3(6.)) ; }
void main(){ if (uCut > 0.){ o = vec4((f(v + uD * vec2(-1, -1)) + f(v + uD * vec2(1, -1)) + f(v + uD * vec2(-1, 1)) + f(v + uD * vec2(1, 1))) * .25, 1.); return; }
  o = vec4(f(v) * .227 + (f(v + uD * 1.385) + f(v - uD * 1.385)) * .316 + (f(v + uD * 3.231) + f(v - uD * 3.231)) * .0703, 1.); }`;
const F_OUT = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uA, uB, uC; uniform vec2 uBl, uRim; uniform float uSeed; out vec4 o;
float h(vec2 c){ vec3 p = fract(vec3(c.xyx) * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
void main(){ vec3 c = texture(uA, v).rgb + texture(uB, v).rgb * uBl.x + texture(uC, v).rgb * uBl.y; vec2 q = v - .5, r = smoothstep(vec2(0.), uRim, .5 - abs(q)); c *= (1. - .30 * dot(q, q)) * r.x * r.y; c = .18 * pow(max(c - .0008, 0.) / .18, vec3(1.16)); c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); o = vec4(c + (h(gl_FragCoord.xy + uSeed) - h(gl_FragCoord.yx + 71.7 + uSeed)) / 255., 1.); }`;

// ---------------------------------------------------------------- gl
let P = null, V = {}, T = {}, tg = null, mesh = null, MAXS = 4, unitTex = {};
function program(vs, fs) {
  const p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }); gl.linkProgram(p); return { p, u: null };
}
function ready(q) {
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(q.p) + gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join(" | "));
  q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name.replace("[0]", "")] = { l: gl.getUniformLocation(q.p, a.name), t: a.type }; } return q;
}
const buf = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
function vao(data, attrs, stride, div) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v); let l0 = 0;
  if (div === 2) { buf(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); l0 = 1; }
  buf(data); let o = 0; attrs.forEach((n, i) => { gl.enableVertexAttribArray(i + l0); gl.vertexAttribPointer(i + l0, n, gl.FLOAT, false, stride * 4, o * 4); if (div) gl.vertexAttribDivisor(i + l0, 1); o += n; }); gl.bindVertexArray(null); return v;
}
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const NB = 64000, NF = 64;
const GEO = (() => {        // everything that is not in room.bin
  const e = []; const q = (a, b, c, d, z, ua, ub, uc, ud) => { for (const [p, t] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) e.push(...p, ...t, z); };
  for (const [k, p] of PIC.entries()) { const o = p.o, o2 = [o[0] + p.u[0], PY, o[2] + p.u[2]]; q(o, o2, [o2[0], PY + 1, o2[2]], [o[0], PY + 1, o[2]], 0, [0, k + .995], [1, k + .995], [1, k + .005], [0, k + .005]); }
  const n = 96; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, A = y => [CX + RR * Math.cos(a), y, CZ + RR * Math.sin(a)], B = y => [CX + RR * Math.cos(b), y, CZ + RR * Math.sin(b)]; q(B(YR0), A(YR0), A(YR1), B(YR1), 1, [b, 0], [a, 0], [a, 1], [b, 1]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const r = .085, x = CX + a * .37, z = CZ + b * .37, y = YP - .016; q([x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r], 2, [-1, -1], [1, -1], [1, 1], [-1, 1]); }
  const g = [], h = GA - GH; [[-1, 0], [0, 1], [1, 0], [0, -1]].forEach(([x, z]) => { const t = [z, -x], w = (s, a, y) => [CX + x * a + t[0] * s * a, y, CZ + z * a + t[1] * s * a], N = [-x * Math.SQRT1_2, -Math.SQRT1_2, -z * Math.SQRT1_2]; const a = w(-1, GA, YB), b = w(1, GA, YB), c = w(1, h, YB + GH), d = w(-1, h, YB + GH); for (const p of [a, b, c, a, c, d]) g.push(...p, ...N); });
  const r = rng(7), bl = new Float32Array(NB * 8), lim = S - .118; for (let i = 0; i < NB; i++) { const c = r() * 6.28, m = .008 + .026 * r(); bl.set([CX + (r() * 2 - 1) * lim, CZ + (r() * 2 - 1) * lim, r() * 6.28, .020 + .022 * r(), Math.cos(c) * m, Math.sin(c) * m, r(), r()], i * 8); }
  const fl = []; while (fl.length < NF * 4) { const x = (r() * 2 - 1) * 1.42, z = (r() * 2 - 1) * 1.42; if (Math.hypot(x, z) < .55 + r() * .7) continue; fl.push(CX + x, CZ + z, .006 + .008 * r(), r()); }
  return { em: new Float32Array(e), gl: new Float32Array(g), bl, fl: new Float32Array(fl) };
})();
function texture(img, o = {}) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  if (o.maxLod != null) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, o.maxLod); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an && o.an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.generateMipmap(gl.TEXTURE_2D); return t;
}
function setup() {
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float target"); gl.getExtension("OES_texture_float_linear");
  { const n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES); MAXS = Math.min(4, n && n.length ? n[0] : 0); } tg = null;
  P = { surf: program(V_SURF, F_SURF), em: program(V_EM, F_EM), bl: program(V_BL, F_COL), flo: program(V_FLO, F_FLO), gl: program(V_GL, F_GL), pet: program(V_PET, F_PET), lt: program(V_LT, F_LT), ln: program(V_LN, F_LN), blur: program(V_Q, F_BLUR), out: program(V_Q, F_OUT) };
  for (const k in P) ready(P[k]);
  V = { em: vao(GEO.em, [3, 3], 6), gl: vao(GEO.gl, [3, 3], 6), bl: vao(GEO.bl, [4, 4], 8, 1), flo: vao(GEO.fl, [4], 4, 1), ln: vao(LINES, [3, 3, 4], 10, 2), none: gl.createVertexArray() };
  T = { black: texture(null) }; { wall.t = texture(null, { an: 1 }); wall.w = 0; wall.fresh = wall.ok || !!wall.pic; }
  if (data) upload();
}
let data = null;                                 // decoded assets, kept for a restored context
function upload() {
  const b = data.bin, dv = new DataView(b), nv = dv.getUint32(0, true), ni = dv.getUint32(4, true), vb = new Uint8Array(b.slice(8, 8 + nv * 16)), sh = new Int16Array(vb.buffer), I = new Uint16Array(b.slice(8 + nv * 16, 8 + nv * 16 + ni * 2)), uv = new Uint16Array(vb.buffer);
  // (the black reveal of the south picture is left out: from outside it would hang in the air)  parts: 0 building, 1 table and cabinet, 2 the entrance wall that stands between the visitor's way and the room, and the heads of the walls
  const set = [[], [], [], []]; for (let i = 0; i < ni; i += 3) { let p = 0; const m = sh[I[i] * 8 + 3], c = [0, 1, 2].map(k => (sh[I[i] * 8 + k] + sh[I[i + 1] * 8 + k] + sh[I[i + 2] * 8 + k]) / 4800); if (m === 6 && c[2] > RZ - .01 && c[0] > EX + .2) continue; if (m !== 3 && m !== 4 && Math.abs(c[0] - CX) < 2.6 && Math.abs(c[2] - CZ) < 2.6 && c[1] < 3.6) p = 1; else if (m === 13 || (c[0] > EX - .1 && c[0] < EX + CAP + .02 && c[2] > RZ + .05 && m !== 4)) p = 2; for (let k = 0; k < 3; k++) vb[I[i + k] * 16 + 11] = p; (p === 1 && m >= 9 && m <= 12 ? set[3] : set[p]).push(I[i], I[i + 1], I[i + 2]); }
  const v = gl.createVertexArray(); gl.bindVertexArray(v); buf(vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 16, 12);
  buf(new Uint16Array(set.flat()), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); const n = set.map(s => s.length); mesh = { v, all: n[0] + n[1], c0: n[0] + n[1], c: n[2], o0: n[0] + n[1] + n[2], o: n[3] };
  // where the grass lies in the light map
  const q = []; for (let i = 0; i < nv; i++) if (sh[i * 8 + 3] === 7) q.push([sh[i * 8] / 1600, sh[i * 8 + 2] / 1600, uv[i * 8 + 6] / 65535, uv[i * 8 + 7] / 65535]);
  const o = q[0], a = q.find(p => Math.abs(p[0] - o[0]) > 1 && Math.abs(p[1] - o[1]) < .1), c = q.find(p => Math.abs(p[1] - o[1]) > 1 && Math.abs(p[0] - o[0]) < .1), dx = a[0] - o[0], dz = c[1] - o[1]; const m = [(a[2] - o[2]) / dx, (c[2] - o[2]) / dz, (a[3] - o[3]) / dx, (c[3] - o[3]) / dz]; mesh.ga = m; mesh.go = [o[2] - m[0] * o[0] - m[1] * o[1], o[3] - m[2] * o[0] - m[3] * o[1]];
  data.maps.forEach((im, i) => T["l" + i] = texture(im, { maxLod: 1, flip: false })); T.grain = texture(data.grain, { repeat: 1, an: 1 }); T.turf = texture(data.turf, { repeat: 1, an: 1 });
}
function targets(w, h) {
  if (tg && tg.w === w && tg.h === h) return; if (tg) tg.del.forEach(f => f()); const del = []; tg = { w, h, del };
  const rb = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, MAXS, f, w, h); del.push(() => gl.deleteRenderbuffer(r)); return r; };
  const fb = () => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); del.push(() => gl.deleteFramebuffer(f)); return f; };
  const tx = (W, H) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); del.push(() => gl.deleteTexture(t)); const f = fb(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w: W, h: H }; };
  tg.ms = fb(); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA16F)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH24_STENCIL8));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error("target");
  tg.res = tx(w, h); const q = [Math.ceil(w / 4), Math.ceil(h / 4)], s = [Math.ceil(w / 16), Math.ceil(h / 16)]; tg.a = tx(...q); tg.a2 = tx(...q); tg.b = tx(...s); tg.b2 = tx(...s);
}
let cur = null, un = 0;
function use(q) { cur = q; un = 0; gl.useProgram(q.p); set({ uVP: cam.vp, uEye: cam.eye }); }
function set(o) { for (const k in o) { const u = cur.u[k]; if (!u) continue; const v = o[k]; switch (u.t) { case gl.FLOAT: v.length ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break; case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, un++); } } }
const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

// ---------------------------------------------------------------- camera
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
const cu = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const basis = (az, el) => { const sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el); return { f: [-sa * ce, -se, -ca * ce], r: [ca, 0, -sa], u: [-sa * se, ce, -ca * se] }; };
// critically damped: starts and ends at rest, keeps its velocity when the target moves
const spring = (s, x, tau, dt) => { const w = 2 / tau, e = w * dt, k = 1 / (1 + e + .48 * e * e + .235 * e * e * e), c = s.x - x, t = (s.v + w * c) * dt; s.v = (s.v - w * t) * k; s.x = x + (c + t) * k; };
function fit(pts, az, el, fx, fy, ty, oy = 0) {
  const b = basis(az, el), tx = ty * cw / ch * fx, tY = ty * fy; let c = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / pts.length), d = 10;
  for (let it = 0; it < 14; it++) { d = 0; const Q = pts.map(p => { const q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return [dot(q, b.r), dot(q, b.u), dot(q, b.f)]; }); for (const q of Q) d = Math.max(d, Math.abs(q[0]) / tx - q[2], Math.abs(q[1]) / tY - q[2]);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of Q) { const w = d + q[2]; x0 = Math.min(x0, q[0] / w); x1 = Math.max(x1, q[0] / w); y0 = Math.min(y0, q[1] / w); y1 = Math.max(y1, q[1] / w); } const mx = (x0 + x1) / 2 * d, my = (y0 + y1) / 2 * d; c = c.map((v, i) => v + b.r[i] * mx + b.u[i] * my); }
  c = c.map((v, i) => v - b.u[i] * oy * ty * 2 * d); return { c, d, az, el, ty };
}
// the outer corners of the space: x, z, and whether a wall stands on it
const SPACE = [[WX - CAP, EZ1, 0], [WX - CAP, WZ1, 1], [WX - CAP, NZ - CAP, 1], [PXW, -CAP, 1], [CAP, -CAP, 1], [CAP, RZ + CAP, 1], [EX + CAP, RZ + CAP, 1], [EX + CAP, EZ1, 1]];
let turn = null, cw = 1, ch = 1, dpr = 1, quality = 1, slow = 0, pace = .012, cut = 0, fixed = false, W = 1, H = 1, tall = false, pose = null, cam = { vp: I4, eye: [0, 0, 0], lim: [-1.15, 1.15] };
function layout() {
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 2) * quality; if (w === cw && h === ch && d === dpr && pose) return; cw = w; ch = h; dpr = d; W = Math.max(2, Math.round(w * d)); H = Math.max(2, Math.round(h * d)); canvas.width = W; canvas.height = H; tall = h > w * 1.05;
  const t = a => Math.tan(a * D2R / 2), hf = a => t(a) * h / w, X0 = WX - CAP, X1 = CAP, Z0 = -CAP, Z1 = EZ1;                    // fields of view: vertical, or horizontal on an upright stage
  const plan = [[X0, 0, Z0], [X1, 0, Z0], [X0, 0, Z1], [X1, 0, Z1]], room = [[X0, 0, WZ1], [X0, WH, WZ1], [X0, WH, NZ], [X1, WH, Z0], [X1, WH, RZ], [X1, 0, RZ + CAP], [EX, WH, EZ1], [EX, 0, EZ1], [X0, 0, EZ1], [PXW, WH, Z0]];
  const tab = oct(ST, CT).map(p => [p[0], YT, p[1]]), cap = circ(R, 8).map(p => [p[0], YC, p[1]]), glass = [-1, 1].flatMap(z => [YB - .22, YP + .13].map(y => [CX - S, y, CZ + z * (tall ? .98 : 1.16)])), pic = [[PX1 - (tall ? 4.3 : 6.4), PY, 0], [PX1, PY + 1, 0], [PX1 - (tall ? 4.3 : 6.4), PY + 1, 0]];
  pose = [fit(plan, 0, 90 * D2R, .90, .92, tall ? hf(24) : t(22)), fit(room, 7 * D2R, (tall ? 38 : 31) * D2R, .97, .95, tall ? hf(24) : t(24)), fit([...tab, ...cap, ...pic, [CX, .25, CZ]], -56 * D2R, 6 * D2R, .97, .93, tall ? hf(52) : t(40)), fit(glass, -78 * D2R, 6.5 * D2R, .97, .95, tall ? hf(38) : t(32), 0)];
  // the whole space stays framed however it is turned: fitted for three directions and two heights, smooth in between
  turn = [-50, 7, 58].map(a => [31, 66].map(e => { const f = fit(room, a * D2R, (tall ? e + 7 * (e < 40) : e) * D2R, a === 7 ? .97 : tall ? .84 : .92, .95, tall ? hf(24) : t(24)); return [...f.c, Math.log(f.d)]; }));
  dirty = true; measure();
}

// ---------------------------------------------------------------- the way through, as parts of the scroll: the walls stand up, the curtains open, one walks in, one looks into the glass
const PRE = .4, RISE = [.02, .30], LIT = .27, WALK = [.42, .80], GLASS = [.77, .97], STILL = .805;      // PRE: it begins while the stage is this part of its height below the place where it stands still
const walk = q => mix(...WALK, q);
// ---------------------------------------------------------------- state
let visible = false, dirty = true, near = false, seen = reduce, drawT = reduce ? 1 : 0, clock = 0, lastT = 0, pT = reduce ? STILL : 0, warm = 0, drag = null, lit = false;
const p = { x: pT, v: 0 }, on = { x: 0, v: 0 }, az = { x: 0, v: 0 }, el = { x: 0, v: 0 }, calm = { x: reduce ? 0 : 1, v: 0 }, load01 = { x: 0, v: 0 }, hx = { x: 0, v: 0 }, hy = { x: 0, v: 0 }, hz = { x: 0, v: 0 }, h0 = [0, 0, 0].map(() => ({ x: 0, v: 0 })); let saw = false, turnT = .06, azT = 0, elT = 0, vA = 0, vE = 0;
let topAt = null;                                // where the stage stands still, from its own style: the bar of a phone's browser comes and goes without moving it
function measure() { if (reduce) return; const r = section.getBoundingClientRect(); if (topAt === null) topAt = parseFloat(getComputedStyle(stage).top) || (innerHeight - ch) / 2; const pre = PRE * ch; pT = clamp((topAt - r.top + pre) / Math.max(r.height - 44 - ch + pre, 1), 0, 1); }
const ringCol = a => { const x = clamp((.5 + .5 * Math.sin(2 * a - clock * .16) - .15) / .7, 0, 1), g = x * x * (3 - 2 * x); return [mix(1, .32, g), mix(.93, .86, g), mix(.80, .28, g)]; };
const M3 = new Float32Array(36), RG = new Float32Array(9), KP = [0, 0, 0], KR = [0, 0, 0];
// the flat picture of the hologram, 16:9. Its width was measured on photograph 27: the rainbow is 75 % of it
const DIR = [[-1, 0], [0, 1], [1, 0], [0, -1]], RP = GA + YB - YP, WP = 1.78, HP = WP * 9 / 16, BP = YB - .17;          // the picture stands RP in front of the middle, from BP up; the pane cuts its black margin
// the letter box: a letter goes into the slot on the visitor's side, then the band of light glows
const post = { t: -1, side: 0, done: false }, band = { x: 0, v: 0 }; let bandT = 0;
let finger = false, free = 0;                    // the last hand was a finger; seconds since it left
function letter() { if (post.t >= 0 && post.t < 2.9) return; const e = cam.eye; let m = -9; DIR.forEach(([x, z], i) => { const q = (e[0] - CX) * x + (e[2] - CZ) * z; if (q > m) { m = q; post.side = i; } }); post.t = 0; post.done = true; dirty = true; }
function onBox(x, y, touch) {                           // is this point of the page on the letter box?
  if (p.x < WALK[0] || !data) return false; const r = stage.getBoundingClientRect(), pt = (X, Y, Z) => { const m = cam.vp, w = m[3] * X + m[7] * Y + m[11] * Z + m[15]; return [r.left + r.width * (.5 + .5 * (m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w), r.top + r.height * (.5 - .5 * (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w)]; };
  const b = cam.b.r, a = pt(CX - b[0] * R, 3, CZ - b[2] * R), c = pt(CX + b[0] * R, 3, CZ + b[2] * R), t = pt(CX, YC, CZ), u = pt(CX, YL, CZ); const mx = touch ? Math.max(6, 24 - Math.abs(c[0] - a[0]) / 2) : 0, my = touch ? Math.max(4, 24 - Math.abs(u[1] - t[1]) / 2) : 0; return x > Math.min(a[0], c[0]) - mx && x < Math.max(a[0], c[0]) + mx && y > t[1] - 6 - my && y < u[1] + 10 + my;
}
function step(dt) {
  // however fast one scrolls, the walk itself stays calm: the distance that pulls is limited
  clock += dt; spring(p, p.x + .115 * Math.tanh((pT - p.x) / .115), .42, dt); if (seen && drawT < 1 && !reduce) drawT = Math.min(1, drawT + dt / 2);
  const want = p.x > LIT || (lit && p.x > LIT - .04); if (want && !lit && wall.ok && !wall.pic && on.x < .02 && !reduce) { try { wall.v.currentTime = 0; } catch (e) {} } if (want !== lit) stage.classList.toggle("lit", want); lit = want;
  if (lit && !wall.ok && !wall.pic && (wall.wait += dt) > 4) picture(); if (wall.pic && wall.ok && !wall.v.paused && wall.v.currentTime > OPEN && wall.v.currentTime < 60) { wall.pic = null; size2(wall.small); wall.w = 0; wall.fresh = true; }
  spring(on, lit && (wall.ok || wall.pic) ? 1 : 0, 1.5, dt); spring(load01, data ? 1 : 0, 1.2, dt);
  if (post.t < 0 && !post.done && lit && p.x > walk(.78) && p.x < .885 && Math.abs(p.v) < .3) letter(); if (post.t >= 0) { post.t += dt; if (post.t > 12) post.t = -1; }
  bandT = post.t > 2.35 && post.t < 9 ? 1 : 0; spring(band, bandT, bandT ? .16 : 2.6, dt);
  if (!drag) { azT += vA * dt; elT += vE * dt; const k = Math.exp(-dt * 2.6); vA *= k; vE *= k; if (finger && (free += dt) > 2.5) { const q = Math.exp(-dt / 2.4 * Math.min(1, (free - 2.5) / 1.5)); azT *= q; elT *= q; } }      // after a finger the view comes back by itself
  // the camera's view of the visitor's head, if it is switched on (eye.js), moves the same view as the hand. It comes already steadied and is used as it is; only when it is switched on or off the change is eased
  const E = window.Eye, see = !!(E && E.live); const to = see ? [.62 * Math.tanh(E.x * 1.6 / .62), .40 * Math.tanh(E.y * 1.3 / .40), .28 * Math.tanh((E.z - 1) / .28)] : [0, 0, 0]; [hx, hy, hz].forEach((h, i) => { const o = h0[i], x = h.x; if (see !== saw) { o.x = h.x - to[i]; o.v = h.v; } spring(o, 0, see ? .22 : .5, dt); h.x = to[i] + o.x; h.v = (h.x - x) / Math.max(dt, .004); }); saw = see;
  azT = clamp(azT, ...cam.lim); elT = clamp(elT, -.12, .75); spring(az, azT, turnT, dt); spring(el, elT, turnT, dt); spring(calm, drag || see || reduce ? 0 : 1, 2.2, dt);
}
const soft = (x, a, b) => { const m = (a + b) / 2, h = (b - a) / 2; return m + h * Math.tanh((x - m) / h); };
let photo = null;                                // debug: the solved camera of a site photograph
function matrix(b, eye, ty, d) {
  const n = Math.max(d * .06, .12), f = d + 45, ax = ch / cw / ty, ay = 1 / ty, V_ = [b.r[0], b.u[0], -b.f[0], 0, b.r[1], b.u[1], -b.f[1], 0, b.r[2], b.u[2], -b.f[2], 0, -dot(b.r, eye), -dot(b.u, eye), dot(b.f, eye), 1], Pm = [ax, 0, 0, 0, 0, ay, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], m = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m[i * 4 + j] = Pm[j] * V_[i * 4] + Pm[4 + j] * V_[i * 4 + 1] + Pm[8 + j] * V_[i * 4 + 2] + Pm[12 + j] * V_[i * 4 + 3];
  return m;
}
function view() {
  if (photo) { const [x, y, z, yaw, pi, ro] = photo, f = [Math.sin(yaw) * Math.cos(pi), -Math.sin(pi), -Math.cos(yaw) * Math.cos(pi)], r = [Math.cos(yaw), 0, Math.sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], c = Math.cos(ro), q = Math.sin(ro), b = { f, r: r.map((v, i) => v * c + u[i] * q), u: u.map((v, i) => v * c - r[i] * q) }; return cam = { vp: matrix(b, [x, y, z], .3513, 6), eye: [x, y, z], b, d: 8, ty: .3513, k1: 1, k2: 1, k3: 1, A: 0, lim: cam.lim }; }
  const s = p.x, k1 = sm(...RISE, s), k2 = cu(...WALK, s), k3 = cu(...GLASS, s), Q = pose, q = (f, l) => { const a = l ? Math.log : x => x, v = mix(mix(mix(a(f(Q[0])), a(f(Q[1])), k1), a(f(Q[2])), k2), a(f(Q[3])), k3); return l ? Math.exp(v) : v; };
  let d = q(o => o.d, 1) * (1 + (tall ? 0 : .44) * k1 * (1 - k1)); const w = k1 * (1 - k2), ty = Math.exp(mix(Math.log(q(o => o.ty, 1)), Math.log(Q[1].ty), w)), c = [0, 1, 2].map(i => q(o => o.c[i])), hand = mix(.35, 1, k1), br = calm.x * k1;      // w: how much the view of the whole counts, for the lens as for the distance, so that nothing shrinks before one walks in
  let A = q(o => o.az) + (az.x + hx.x * mix(.7, 1, k3)) * hand * mix(.75, 1, k2) + (Math.sin(clock * .37) * .6 + Math.sin(clock * .233 + 1.3) * .5) * 1.1 * D2R * br, E = q(o => o.el) + (el.x + hy.x) * k1 * mix(1, .7, k2) + Math.sin(clock * .29 + .7) * .5 * D2R * br;
  const lo = mix(-50, -96, k2), hi = mix(58, -14, k2); if (k1 > 0) { A = mix(A, soft(A / D2R, lo, hi) * D2R, k1); E = mix(E, soft(E / D2R, mix(8, 1.2, k2), mix(mix(82, 40, k2), 15, k3)) * D2R, k1); } E = Math.min(E, 90 * D2R);
  { const x = A / D2R, y = clamp((E / D2R - (tall ? 38 : 31)) / (tall ? 28 : 35), -.6, 1), L = [(x - 7) * (x - 58) / 6156, (x + 50) * (x - 58) / -2907, (x + 50) * (x - 7) / 5508], v = [0, 1, 2, 3].map(i => L.reduce((n, l, j) => n + l * mix(turn[j][0][i], turn[j][1][i], y), 0)); for (let i = 0; i < 3; i++) c[i] = mix(c[i], v[i], w); { const f = clamp(x > 7 ? (x - 7) / 51 : (7 - x) / 57, 0, 1); d = Math.exp(mix(Math.log(d), v[3], w)) * (1 + (tall ? .36 : 0) * f * (1 - f) * w); }
    // however it is turned, the whole space stays in the picture until one walks in: the camera steps back as far as the outermost corner needs. A soft maximum: it never jerks from one corner to the next
    if (k2 < .35) { const B = basis(A, E), tx = ty * cw / ch * .985, tY = ty * .985, h = WH * sm(.04, .28, s); let n = 1; for (const [x, z, up] of SPACE) for (let j = 0; j <= up; j++) { const Q = [x - c[0], j * h - c[1], z - c[2]], f = dot(Q, B.f); n += Math.max(0, (Math.abs(dot(Q, B.r)) / tx - f) / d) ** 60 + Math.max(0, (Math.abs(dot(Q, B.u)) / tY - f) / d) ** 60; } d *= n ** ((1 - cu(0, .35, k2)) / 60); }
    const u = (A / D2R - q(o => o.az) / D2R) / 57.3, m = k2 * u * u / (u * u + .10), f0 = basis(q(o => o.az), q(o => o.el)).f; d = mix(d, Math.hypot(c[0] - f0[0] * d - CX, f0[1] * d, c[2] - f0[2] * d - CZ), m); c[0] = mix(c[0], CX, m); c[2] = mix(c[2], CZ, m); }      // close by, one turns around the cabinet
  d *= 1 + hz.x * mix(.35, .9, k3) * k1; const b = basis(A, E), eye = [0, 1, 2].map(i => c[i] - b.f[i] * d); eye[1] = Math.max(eye[1], .3);
  const m = matrix(b, eye, ty, d);
  cam = { vp: m, eye, b, d, ty, k1, k2, k3, A, lim: [-1.35, 1.35].map(x => ((lo + hi) / 2 + x * (hi - lo) / 2 - q(o => o.az) / D2R) * D2R / hand / mix(.75, 1, k2)) }; return cam;
}
const KNOB = { film: 7.4, ring: 2.3, lamp: .52, house: 1.75, bow: 1.0, halo: .85, keyP: 5.0, keyR: .22, holo: 1.4, paper: .34, bloom: [.045, .055] };
const bandK = () => mix(.34, 1.45, band.x);
function lightNow() {
  const D = data, n = D.light.length / 36, f = (wall.pic ? HOLD : wall.ok ? wall.v.currentTime : 0) * 10, a = Math.floor(f) % n, b = (a + 1) % n, t = f - Math.floor(f), o = on.x * KNOB.film, sc = D.scale;
  for (let i = 0; i < 12; i++) for (let c = 0; c < 3; c++) { const u = D.light[a * 36 + i * 3 + c] / 255, v = D.light[b * 36 + i * 3 + c] / 255; M3[i * 3 + c] = mix(u * u, v * v, t) * o * sc[i]; }
  { const q = [0, 0, 0]; for (const i of [0, 1, 2, 6, 7, 8]) for (let c = 0; c < 3; c++) q[c] += M3[i * 3 + c] / sc[i] / 6; const m = (q[0] + q[1] + q[2]) / 3; for (let c = 0; c < 3; c++) { KP[c] = mix(q[c], m, .75) * [1.12, .96, 1.0][c] / KNOB.film * KNOB.keyP; KR[c] = 0; } }
  for (let i = 0; i < 36; i += 3) { const m = (M3[i] + M3[i + 1] + M3[i + 2]) / 3; for (let c = 0; c < 3; c++) M3[i + c] = mix(M3[i + c], m * [1.06, 1, .94][c], .4); }
  for (let s = 0; s < 3; s++) { const c = [0, 0, 0]; for (let j = 0; j < 8; j++) { const q = ringCol(((s + (j + .5) / 8) / 3 - .25) * 6.28319); for (let i = 0; i < 3; i++) c[i] += q[i] / 8; } for (let i = 0; i < 3; i++) KR[i] += mix(c[i], (c[0] + c[1] + c[2]) / 3, .7) * [1.15, .95, .95][i] / 3 * KNOB.keyR * on.x * bandK(); for (let i = 0; i < 3; i++) RG[s * 3 + i] = c[i] * KNOB.ring * 3.4 * on.x * bandK() * sc[12 + s]; }
}
function render() {
  if (lost || dead || !P) return; if (wall.fresh) { push(wall); wall.fresh = false; }
  const v = view(), s = p.x, d0 = drawT * drawT * (3 - 2 * drawT), R0 = Math.max(sm(.04, .28, s), .0005), R1 = Math.max(sm(.09, .30, s), .0005), rise = [R0, R1, R0], has = !!mesh, fill = has ? sm(.10, .28, s) * load01.x * d0 : 0, o = on.x, inside = v.k2,
    rim = .17 * Math.min(cw, ch) * sm(0, .3, inside) * (1 - sm(.5, .95, inside));      // px: on the way in, floor and walls run out softly instead of being cut by the stage
  targets(W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, tg.ms); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clearStencil(0); gl.depthMask(true); gl.stencilMask(255); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  if (has) {
    lightNow(); const h = KNOB.house * mix(1.75, .16, o) * fill * mix(1, .5, inside), sc = data.scale, Lt = { uL0: T.l0, uL1: T.l1, uL2: T.l2, uL3: T.l3, uL4: T.l4, uL5: T.l5, uL6: T.l6, uT: M3, uRing: RG, uHouse: [h * .90 * sc[16], h * sc[16], h * .98 * sc[16]], uBow: [1, 1, 1].map(() => o * KNOB.bow * sc[17]), uLamp: [1, .70, .30].map(c => c * KNOB.lamp * o * sc[15]), uKeyP: KP, uKeyR: KR };
    const BW = { uBowSway: .10 * Math.sin(clock * .21) + .05 * Math.sin(clock * .137 + 2) };
    use(P.surf); set({ ...Lt, ...BW, uGrain: T.grain, uTurf: T.turf, uFilm: wall.t, uRow: wall.row, uRise: rise, uM: I4, uFill: fill, uOn: o, uAlpha: 1, uHalo: KNOB.halo * o }); gl.bindVertexArray(mesh.v); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    // while it is only drawn, surfaces hide what is behind them but stay black
    if (R0 > .01) { gl.drawElements(gl.TRIANGLES, mesh.all, gl.UNSIGNED_SHORT, 0); if (R1 > .5) gl.drawElements(gl.TRIANGLES, mesh.o, gl.UNSIGNED_SHORT, mesh.o0 * 2); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const cabin = R1 > .98 && fill > .02, wide = S * 2 / (v.d * v.ty * 2 * cw / ch) * W;
    use(P.em); set({ uFilm: wall.t, uRow: wall.row, uOn: o * fill, uRingOn: o * fill * bandK(), uLampOn: o * fill, uTime: clock, uRise: rise, uSide: 1 }); gl.bindVertexArray(V.em); if (R0 > .3) { gl.drawArrays(gl.TRIANGLES, 0, 18); gl.drawArrays(gl.TRIANGLES, 24, 96 * 6 + 24); }
    if (cabin && wide > 90) { const GR = { uGA: mesh.ga, uGO: mesh.go };
      gl.disable(gl.CULL_FACE); use(P.bl); set({ ...Lt, ...GR, uLen: 1, uRise: R1 }); gl.bindVertexArray(V.bl); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, Math.round(NB * clamp((wide - 60) / 500, .12, 1)));
      const fsz = [ch / cw / v.ty, 1 / v.ty]; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      // far panes with what they mirror
      gl.enable(gl.STENCIL_TEST); gl.bindVertexArray(V.gl);
      for (let i = 0; i < 4; i++) { const [x, z] = [[-1, 0], [0, 1], [1, 0], [0, -1]][i], front = (v.eye[0] - CX) * x + (v.eye[2] - CZ) * z + (v.eye[1] - YB) - GA > 0; if (front) continue;
        gl.stencilFunc(gl.ALWAYS, i + 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); use(P.gl); set({ ...Lt, ...GR, uTurf: T.turf, uK: fill, uRise: 1 }); gl.bindVertexArray(V.gl); gl.drawArrays(gl.TRIANGLES, i * 6, 6);
        const M = x ? (x > 0 ? [0, -1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, CX + GA + YB, CX + GA + YB, 0, 1] : [0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, CX - GA - YB, -(CX - GA - YB), 0, 1]) : (z > 0 ? [1, 0, 0, 0, 0, 0, -1, 0, 0, -1, 0, 0, 0, CZ + GA + YB, CZ + GA + YB, 1] : [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, -(CZ - GA - YB), CZ - GA - YB, 1]);
        gl.stencilFunc(gl.EQUAL, i + 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.blendColor(.36, .36, .36, .36); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR); use(P.surf); set({ ...Lt, ...BW, uGrain: T.grain, uTurf: T.turf, uFilm: wall.t, uRow: wall.row, uRise: rise, uM: M, uFill: fill, uOn: o, uAlpha: 1, uHalo: 0 }); gl.bindVertexArray(mesh.v); gl.drawElements(gl.TRIANGLES, mesh.o, gl.UNSIGNED_SHORT, mesh.o0 * 2);
        gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.flo); set({ ...Lt, ...GR, uSz: fsz, uM: M, uAlpha: .75 * fill }); gl.bindVertexArray(V.flo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NF); gl.enable(gl.DEPTH_TEST); }
      gl.disable(gl.STENCIL_TEST); use(P.flo); set({ ...Lt, ...GR, uSz: fsz, uM: I4, uAlpha: fill }); gl.bindVertexArray(V.flo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NF);
      // the hologram: what one sees in each pane is the monitor above it, light added to what is behind the glass
      const kp = o * fill * KNOB.holo * mix(.8, 1, v.k3); gl.enable(gl.STENCIL_TEST); gl.stencilMask(255);
      DIR.forEach(([x, z], i) => { if ((v.eye[0] - CX) * x + (v.eye[2] - CZ) * z + (v.eye[1] - YB) - GA <= 0) return;
        gl.stencilFunc(gl.ALWAYS, 9 + i, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.gl); set({ ...Lt, ...GR, uTurf: T.turf, uK: fill, uRise: 1 }); gl.bindVertexArray(V.gl); gl.drawArrays(gl.TRIANGLES, i * 6, 6);
        gl.stencilFunc(gl.EQUAL, 9 + i, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); const F = { uO: [CX + x * RP - z * WP / 2, BP, CZ + z * RP + x * WP / 2], uX: [z * WP, 0, -x * WP], uY: [0, HP, 0] };
        if (wall.ok || wall.pic) { use(P.pet); set({ ...F, uPets: wall.t, uC: [kp, kp, kp], uR: wall.cell }); gl.bindVertexArray(V.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.enable(gl.DEPTH_TEST); });
      gl.disable(gl.STENCIL_TEST);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    if (post.t >= 0 && post.t < 2.6 && R1 > .98) {
      // it comes from the visitor's hand, facing the visitor, and turns flat into the slot
      const t = post.t, [x, z] = DIR[post.side], a = sm(0, 1.55, t), g = sm(1.45, 2.5, t), w = .36, h = .25, e = KNOB.paper * fill * mix(.25, 1, o), S0 = [CX + x * R, 2.965, CZ + z * R], X1 = [z, 0, -x], Y1 = [-x, 0, -z], far = Math.hypot(v.eye[0] - S0[0], v.eye[1] - S0[1], v.eye[2] - S0[2]);
      const T1 = S0.map((q, i) => q - Y1[i] * (.012 - g * .30)), T0 = S0.map((q, i) => q - v.b.f[i] * far * .34 - v.b.u[i] * .30 * v.ty / .36), P1 = T0.map((q, i) => mix(q, T1[i], a)), nz = q => { const l = Math.hypot(...q) || 1; return q.map(c => c / l); }, k = sm(.25, 1.5, t);
      const uX = nz(v.b.r.map((q, i) => mix(q, X1[i], k))), uY = nz(v.b.u.map((q, i) => mix(q, Y1[i], k)));
      gl.disable(gl.CULL_FACE); if (t < .6) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, sm(0, .6, t)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } use(P.lt);
      set({ uO: P1.map((q, i) => q - uY[i] * h), uX: uX.map(q => q * w), uY: uY.map(q => q * h), uSz: [w, h], uC: [.92 * e, .86 * e, .78 * e] });
      gl.bindVertexArray(V.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    }
    // the entrance wall steps aside while one walks past it
    const al = 1 - sm(walk(.03), walk(.40), s); if (al > .004 && R0 > .01) { if (al < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } gl.enable(gl.POLYGON_OFFSET_FILL); use(P.surf); set({ ...Lt, ...BW, uGrain: T.grain, uTurf: T.turf, uFilm: wall.t, uRow: wall.row, uRise: rise, uM: I4, uFill: fill, uOn: o, uAlpha: al, uHalo: KNOB.halo * o }); gl.bindVertexArray(mesh.v); gl.drawElements(gl.TRIANGLES, mesh.c, gl.UNSIGNED_SHORT, mesh.c0 * 2); gl.disable(gl.POLYGON_OFFSET_FILL); use(P.em); set({ uFilm: wall.t, uRow: wall.row, uOn: o * fill, uRise: rise, uSide: al }); gl.bindVertexArray(V.em); gl.drawArrays(gl.TRIANGLES, 18, 6); gl.disable(gl.BLEND); }
  }
  // lines
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); const li = [.70, .655, .58], out = 1 - sm(walk(.06), walk(.6), s), up = sm(.03, .19, s) * d0, k = mix(1, .30, fill); use(P.ln);
  set({ uRes: [W, H], uW: Math.max(1, dpr * .85), uRise: rise, uRev: [d0, 1, d0, d0], uCol: [...li, .62 * k * out, ...li, .55 * k * up * out, ...li, .60 * (1 - fill), .30, .34, .10, mix(.30, .55 * o + .12, fill)] }); gl.bindVertexArray(V.ln); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NL);
  gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
  // resolve, a little light spreading in the lens, tone curve
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.res.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]);
  gl.bindVertexArray(V.none); const pass = (a, b, dx, dy, cut) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); un = 0; set({ uA: a.t, uD: [dx, dy], uCut: cut }); gl.drawArrays(gl.TRIANGLES, 0, 3); }; use(P.blur);
  pass(tg.res, tg.a, 1 / W, 1 / H, 1); pass(tg.a, tg.a2, 1.6 / tg.a.w, 0, 0); pass(tg.a2, tg.a, 0, 1.6 / tg.a.h, 0); pass(tg.a, tg.b, 1 / tg.a.w, 1 / tg.a.h, 1); pass(tg.b, tg.b2, 1.8 / tg.b.w, 0, 0); pass(tg.b2, tg.b, 0, 1.8 / tg.b.h, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); use(P.out); set({ uA: tg.res.t, uB: tg.a.t, uC: tg.b.t, uBl: KNOB.bloom, uRim: [cw, ch].map(q => 1e-4 + rim / q), uSeed: (clock * 61) % 97 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function push(f) {
  const v = f.pic || f.v, w = f.pic ? f.pic.width : v.videoWidth; if (!w) return; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, f.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (f.w !== w) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, v); f.w = w; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.generateMipmap(gl.TEXTURE_2D);
}

// ---------------------------------------------------------------- loop
const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
function frame(t) {
  if (!running) return; const raw = (t - lastT) / 1000, dt = clamp(raw, .001, 1 / 30); lastT = t; if (!RVFC && wall.ok && !wall.v.paused) wall.fresh = true;
  // fewer pixels when frames come late, but only if that is what helps: a busy machine must not blur the picture
  if (raw < .1 && !fixed) { pace = pace * .98 + raw * .02; slow = slow * .985 + (raw > .0215 ? .015 : 0); if (slow > .8) { slow = 0; if (cut && pace > cut * .86) { quality /= .8; fixed = true; } else if (quality > .6) { cut = pace; quality *= .8; } else fixed = true; layout(); } }
  step(dt); if (!reduce || drag || dirty || wall.fresh || on.x < .999 || load01.x < .999 || Math.abs(az.v) + Math.abs(el.v) + Math.abs(hx.v) + Math.abs(hy.v) + Math.abs(hz.v) > 1e-4) { render(); dirty = false; }
  raf = requestAnimationFrame(frame);
}
// asked for before the first frame is there: iOS loads a film only when it is to play. A phone that saves power refuses: then one frame of the film lights the room until a touch starts it
function play() { if (reduce || !visible || !wall.asked || !wall.v.paused || document.hidden) return; const q = wall.v.play(); if (q && q.catch) q.catch(e => { if (e && e.name === "NotAllowedError") picture(); }); }
const HOLD = 27, OPEN = 9;                       // seconds: the frame that stands in; the curtains are open
const size2 = small => { wall.row = small ? 150 / 1152 : 300 / 1776; wall.cell = small ? [0, 612 / 1152, 1, 540 / 1152] : [0, 1224 / 1776, .5, 540 / 1776]; };
let asking = false;
function picture() { if (asking || wall.pic || reduce && wall.ok) return; asking = true; img("wall960.webp").then(b => { asking = false; if (dead || wall.ok && !wall.v.paused) return; wall.pic = b; size2(true); wall.w = 0; wall.fresh = true; dirty = true; }).catch(() => { asking = false; }); }
for (const n of ["touchend", "pointerup", "click"]) document.addEventListener(n, play, { passive: true });
function start() { if (running || !visible || dead || !P || document.hidden) return; running = true; lastT = performance.now(); measure(); if (Math.abs(pT - p.x) > .5) { p.x = pT; p.v = 0; } play(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); if (!wall.v.paused) wall.v.pause(); }

// ---------------------------------------------------------------- hand
stage.addEventListener("pointerdown", e => { if (e.button || drag) return; finger = e.pointerType === "touch"; free = 0; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), x0: e.clientX, y0: e.clientY, t0: performance.now(), box: onBox(e.clientX, e.clientY, finger) }; vA = vE = 0; turnT = .06; azT = az.x; elT = el.x; try { stage.setPointerCapture(e.pointerId); } catch (_) {} stage.classList.add("drag"); });
stage.addEventListener("pointermove", e => { if (!drag && e.pointerType === "mouse") stage.classList.toggle("box", onBox(e.clientX, e.clientY)); if (!drag || e.pointerId !== drag.id) return; const now = performance.now(), dt = Math.max((now - drag.t) / 1000, .004), k = 1.7 / Math.min(cw, 1200), dx = -(e.clientX - drag.x) * k, dy = e.pointerType === "touch" ? 0 : (e.clientY - drag.y) * k * .7; azT = clamp(azT + dx, ...cam.lim); elT = clamp(elT + dy, -.12, .75); vA = mix(vA, dx / dt, .3); vE = mix(vE, dy / dt, .3); drag.x = e.clientX; drag.y = e.clientY; drag.t = now; });
const up = e => { if (!drag || e.pointerId !== drag.id) return; if (e.type === "pointerup" && drag.box && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (finger ? 12 : 7) && performance.now() - drag.t0 < 600) letter(); if (performance.now() - drag.t > 90) vA = vE = 0; vA = clamp(vA, -1.6, 1.6) * .7; vE = clamp(vE, -1, 1) * .7; drag = null; stage.classList.remove("drag"); };
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(n, up); stage.addEventListener("dragstart", e => e.preventDefault());
stage.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && p.x > WALK[0]) { e.preventDefault(); letter(); return; } const s = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; if (!s) return; e.preventDefault(); turnT = .35; vA = vE = 0; azT = clamp(azT + s * .2, ...cam.lim); dirty = true; });

// ---------------------------------------------------------------- assets
const img = f => fetch(url(f)).then(r => { if (!r.ok) throw new Error(f); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }));
function open(f, src, hold) {
  const v = f.v, go = () => { f.ok = true; f.fresh = true; dirty = true; if (visible) play(); }; if (RVFC) { const cb = () => { f.fresh = true; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
  v.addEventListener("loadeddata", () => { if (reduce) { v.addEventListener("seeked", go, { once: true }); v.currentTime = hold; } else go(); }, { once: true }); v.addEventListener("error", () => console.error("[fx2] osupet: film", v.currentSrc), { once: true }); v.src = url(src); v.preload = "auto"; v.load(); f.asked = true; play();
}
let close = false; const shine = () => { if (close && near && !dead && P && !wall.asked) open(wall, wall.small ? "wall960.mp4" : "wall.mp4", 27); };      // its film once the room stands and one is on the way to it
async function load() {
  if (near || dead) return; near = true;
  try { setup(); layout(); } catch (e) { console.error("[fx2] osupet:", e); fallback(); return; }
  if (visible) start(); { const small = wall.small = SMALL || cw * Math.min(devicePixelRatio || 1, 2) < 1000; size2(small); shine(); }
  try { const bin = f => fetch(url(f)).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }), packed = async () => { if ("DecompressionStream" in window) try { const r = await fetch(url("room.z")); if (r.ok) return await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); } catch (e) {} return bin("room.bin"); };      // the same numbers, half as heavy (scripts/build.py)
    const [b, l, m, g, t] = await Promise.all([packed(), bin("light.bin"), Promise.all([0, 1, 2, 3, 4, 5, 6].map(i => img(`l${i}.webp`))), img("grain.webp"), img("turf.webp")]); data = { bin: b, light: new Uint8Array(l), maps: m, grain: g, turf: t, scale: SCALE }; if (!lost) upload(); dirty = true; }
  catch (e) { console.error("[fx2] osupet:", e); if (!data) fallback(); }
}
const SCALE = /*SCALE*/[0.01865, 0.01549, 0.01576, 0.01577, 0.01552, 0.01683, 0.01868, 0.01227, 0.01279, 0.01264, 0.01224, 0.017, 0.3334, 0.3351, 0.3341, 2.676, 0.1678, 0.03098]/*SCALE*/;

// ---------------------------------------------------------------- boot
if (window.Eye && Eye.attach) { try { Eye.attach(stage); } catch (e) { console.warn(e); } }
let lostT = 0;
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; mesh = null; clearTimeout(lostT); lostT = setTimeout(() => { if (lost) fallback(); }, 5000); });
canvas.addEventListener("webglcontextrestored", () => { clearTimeout(lostT); if (dead) return; lost = false; try { setup(); dirty = true; } catch (e) { console.error("[fx2] osupet:", e); fallback(); } });
addEventListener("scroll", measure, { passive: true }); addEventListener("resize", () => { topAt = null; }); document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
new ResizeObserver(() => { if (dead || !P) return; topAt = null; layout(); if (visible) render(); }).observe(stage); new ResizeObserver(measure).observe(document.body);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "1600px 0px", load); ahead(section, "900px 0px", () => { close = true; shine(); }, "film");
new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; visible ? start() : stop(); }).observe(stage);
new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) seen = true; }, { threshold: .4 }).observe(stage);
if (/[?&]osdbg/.test(location.search)) window.__os = { at(q, sec = 0, a = 0, e = 0) { p.x = pT = q; p.v = 0; drawT = 1; clock = sec || clock; azT = az.x = a; elT = el.x = e; az.v = el.v = 0; lit = q > LIT; on.x = lit ? 1 : 0; load01.x = data ? 1 : 0; calm.x = 0; if (wall.ok) wall.fresh = true; render(); }, KNOB, wall, picture, onBox, measure, drag: () => drag, get az() { return az; }, letter, post, band, load, step, view, p, on, set target(v) { pT = v; }, set photo(v) { photo = v; }, get data() { return data; }, get cam() { return cam; }, get state() { return { drawT, seen, visible, running, quality, fixed, pT, x: p.x }; }, gl, stop, start, get pose() { return pose; }, frame() { const t = performance.now(); render(); const b = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return performance.now() - t; } };
})();
