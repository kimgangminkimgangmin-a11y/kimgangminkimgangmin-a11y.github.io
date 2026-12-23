/*
  Arcana — Konkuk University Gymnasium media facade — second section (#fx2): the building.

  The artist's mapping drawing stands in the window, line for line, as wide as the photograph above it, with its measures (pixels of the
  3840 × 1020 canvas the film was made on). Scrolling lifts the lines into space, and the hall rises from the ground inside them: a model of
  the gymnasium made in Blender from the drawing (columns, louvres, the panelled canopy, the emblem, the hall behind),
  lit by a low sun and baked in Cycles. Then one stands behind the projector, night falls, and the light carries the artist's scenes
  (59–108 s of the show) over the forecourt onto the face of the building; one follows it there.
  Drag (or the arrow keys) walks around the front; the pointer, or the visitor's head (camera), shifts the viewpoint.

  Model: assets gym.bin / gym.json (from _src/gym.py) — positions in canvas px × 2, z toward the viewer, the wall at
  z = 0. Every x and y is read from the drawing; depths and the hall's length are not on it, so no measure is given.
  The film is placed on the building by its canvas position, as the mapping did.
  World units here: 1 = 1000 px. Canvas x → X, canvas y (down) → Y = 1.02 − y, Z = z.
*/
(() => {
"use strict";
const section = document.getElementById("fx2");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

const SRC = (document.currentScript && document.currentScript.src) || "";
const BASE = SRC ? new URL("konkuk-gymnasium-media-facade/", SRC).href : "../../assets/fx/konkuk-gymnasium-media-facade/";
const FILM = new URL("../../img/konkuk-gymnasium-media-facade/film-original.mp4", SRC || location.href).href;
const FILM_IN = 58.6, FILM_OUT = 106.4, FILM_AGAIN = 57.2;        // the artist's part; it ends and begins in black, so the loop is not seen
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer:coarse)").matches;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const st = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- markup
// A wide window is filled by the scene; an upright one gives it two thirds of its height, between the texts. The course begins while the picture comes in and ends while it
// leaves: the drawing is lifted beneath the photograph, the lit hall is reached above the next chapter, the window is never empty. --way: how long the picture stands still
const style = document.createElement("style");
style.textContent = `
#fx2{--way:200svh;--h:100vh;--h:100svh;height:${reduce ? "auto" : "calc(var(--h) + var(--way))"};min-height:0;margin:0 0 calc(var(--sec)*-.6);overflow:visible;background:#000}
#fx2 .k2-pin{--line:calc(var(--t-body)*2.1);--foot:calc(100vh - 100svh + var(--corner)*.4);position:${reduce ? "relative" : "sticky"};top:0;height:100vh;height:100lvh;overflow:hidden}
#fx2 .k2-stage{position:absolute;inset:0 0 calc(var(--foot) + var(--line));touch-action:pan-y;background:#000;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;outline-offset:-4px}
@media (max-aspect-ratio:4/5){
  #fx2{--way:84svh;--h:66svh;margin:calc(var(--sec)*.3) 0 calc(var(--sec)*-.4)}
  #fx2 .k2-pin{--foot:0px;top:15svh;height:66svh}
}
${reduce ? "#fx2 .k2-pin{top:0;height:76vh}\n@media (max-aspect-ratio:4/5){ #fx2 .k2-pin{height:44svh} }" : ""}
#fx2 .k2-stage.up{cursor:grab}#fx2 .k2-stage.up.drag{cursor:grabbing}      /* the flat drawing lies still: the hand is offered once the model stands */
#fx2 .k2-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx2 .k2-w{position:absolute;left:0;top:0;width:var(--col,84vw);height:0;visibility:hidden}
#fx2 .k2-l{position:absolute;left:0;top:0;font-family:inherit;font-size:var(--t-cap,12px);font-weight:400;line-height:1;letter-spacing:.05em;white-space:nowrap;
  color:var(--ash,#8f877b);opacity:0;pointer-events:none;font-variant-numeric:tabular-nums lining-nums;will-change:transform,opacity}
#fx2 .eye-b{bottom:var(--foot);padding:0;line-height:var(--line);opacity:0;visibility:hidden;transition:opacity .8s,visibility .8s,color .5s}
#fx2 .eye-b.on{opacity:1;visibility:visible}
#fx2.still{height:auto;margin:calc(var(--sec)*.7) 0 0}
#fx2.still .k2-pin{position:relative;top:0;height:auto}
#fx2.still .k2-stage{position:relative;inset:auto;width:var(--col,84vw);margin:0 auto;aspect-ratio:3840/1020;cursor:default}
#fx2.still .k2-img{display:block;width:100%;height:100%}`;
section.appendChild(style);
const pin = document.createElement("div"); pin.className = "k2-pin";
const stage = document.createElement("div"); stage.className = "k2-stage"; stage.tabIndex = 0;
stage.setAttribute("role", "img"); stage.setAttribute("aria-label", section.getAttribute("aria-label") || "Arcana");
const guide = document.createElement("div"); guide.className = "k2-w";
pin.append(stage, guide); section.appendChild(pin);
const cv = document.createElement("canvas"); cv.className = "k2-cv";
const gl = cv.getContext("webgl2", { antialias: true, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" });
function fallback() {
  if (section.classList.contains("still")) return;
  cv.remove(); stage.querySelectorAll(".k2-l").forEach(e => e.remove()); stage.removeAttribute("tabindex"); section.classList.add("still");
  const im = new Image(); im.className = "k2-img"; im.alt = ""; im.src = BASE + "drawing.webp"; stage.appendChild(im);
}
if (!gl) { fallback(); return; }
stage.appendChild(cv);

// ---------------------------------------------------------------- math
const V3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
};
function mul(a, b) {
  const o = new Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; }
  return o;
}
function project(m, p) {
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return w > .05 ? [x / w, y / w, w] : null;
}
// critically damped, exact for any step: arrives without overshoot, the same at 60 and at 120 pictures a second
const pull = (s, to, w, dt) => { const e = Math.exp(-w * dt), d = s.x - to, q = (s.v + w * d) * dt; s.x = to + (d + q) * e; s.v = (s.v - w * q) * e; };

// ---------------------------------------------------------------- the place
const CW = 3.84, CH = 1.02;
const W3 = (x, y, z) => [x / 1000, CH - y / 1000, z / 1000];     // canvas px → world
const LENS = [1.92, .51, 5.0];                                    // the projector: one, in front of the middle

// ---------------------------------------------------------------- shaders
const HEAD = `#version 300 es
precision highp float;
vec3 enc(vec3 c){ return pow(max(c, 0.), vec3(1. / 2.2)); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float dust(){ return (ign(gl_FragCoord.xy) - .5) / 255.; }          // one step of grey shared out over the pixels: no bands in the dark
`;
// the air behind the hall: a little light left along the horizon, by day and at dusk; the ground fades into the same light
const AIR = `
uniform vec3 uEye; uniform vec2 uHead; uniform float uDay, uNight;      // uHead: where the picture ends within the window, its sky ends softly
vec3 air(vec3 d){
  float side = smoothstep(.35, 1., dot(normalize(d.xz), normalize(vec2(1.92, -1.2) - uEye.xz)));
  return mix(vec3(.0205, .0208, .0220), vec3(.0040, .0056, .0108), uNight) * uDay * side * exp(-abs(d.y) * (d.y > 0. ? 8. : 10.)) * smoothstep(uHead.x, uHead.y, gl_FragCoord.y);
}`;
const FULL = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vQ;
void main(){ vQ = aQ; gl_Position = vec4(aQ, 1., 1.); }`;

const SHADERS = {
  sky: [FULL, HEAD + AIR + `
in vec2 vQ; out vec4 o; uniform mat4 uInv;
void main(){ vec4 w = uInv * vec4(vQ, 1., 1.); vec3 c = air(normalize(w.xyz / w.w - uEye)); o = vec4(enc(c) + dust() * smoothstep(0., 4e-5, c.g), 1.); }`],

  // the building: baked light × material, the film by canvas position, risen from the ground
  solid: [`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in float aPart; layout(location=2) in vec3 aN; layout(location=3) in vec2 aUv;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec2 vC; flat out int vK;
void main(){
  vec3 c = aP * .5;
  vW = vec3(c.x / 1000., ${CH} - c.y / 1000., c.z / 1000.);
  vN = vec3(aN.x, -aN.y, aN.z); vUv = vec2(aUv.x, 1. - aUv.y); vC = c.xy / vec2(3840., 1020.); vK = int(aPart + .5);
  gl_Position = uVP * vec4(vW, 1.);
}`, HEAD + AIR + `
in vec3 vW; in vec3 vN; in vec2 vUv; in vec2 vC; flat in int vK; out vec4 o;
uniform sampler2D tLM, tFilm; uniform int uObj;
uniform float uBuild, uFilm, uFoot;
uniform vec3 uLens;
// stone louvre column soffit fascia roof dark ground seal beam plank joint
const float A[12] = float[12](.80, .70, .84, .78, .26, .58, .10, .40, .86, .82, .74, .42);
void main(){
  float e = uBuild * 1.36 - vW.y;
  if (uObj != 2 && e < 0.) discard;
  vec3 N = normalize(vN), L = 2. * lin(texture(tLM, vUv).rgb);
  float a = A[clamp(vK, 0, 11)], m = min(a / .8, 1.);
  if (vK == 11 || (vK == 6 && vW.z > -.03)) { a = .46; m = .76; L = max(L, vec3(.8)); }   // the joints between the panels and stones: fine lines, not black ones
  else if (vK != 1 && vK != 6) L = max(L, vec3(.3));
  float eaves = 1.;                                                 // the louvres run up into the shade of the beam
  if (vK == 1) { float x = vC.x * 3840. - 1920.; eaves = smoothstep(2., 44., vC.y * 1020. - 337. - 6.84e-5 * x * x); }
  vec3 c = a * L * .5 * eaves * mix(vec3(1.), vec3(.016, .019, .029), uNight);
  if (uObj == 2) {                                                  // the ground: a pool of day around the hall; at night what the facade gives back
    float r = length((vW.xz - vec2(1.92, -1.)) / vec2(4.1, 3.7));
    c *= .62 * pow(smoothstep(1., .08, r), 1.7) * smoothstep(0., .5, uBuild);
    vec3 d = normalize(vW - uEye);
    if (uFilm > .002 && vW.z > 0. && d.z < 0.) {                    // spread close to the wall; seen at a low angle, the paving shines a little
      float z = vW.z, w = 0.; vec3 s = vec3(0.), g = vec3(0.);
      for (int i = -3; i <= 3; i++) {
        float k = exp(-float(i * i) * .22), u = (vW.x + float(i) * (.09 + .42 * z)) / ${CW};
        s += k * smoothstep(-.02, .02, u) * smoothstep(1.02, .98, u) * (lin(textureLod(tFilm, vec2(u, .32), 6.).rgb) + lin(textureLod(tFilm, vec2(u, .74), 6.).rgb)); w += 2. * k;
      }
      c += .30 * s / w * (1. - z / sqrt(z * z + .8)) * exp(-z * .5) * uFilm;
      float t = -z / d.z, u = (vW.x + d.x * t) / ${CW}, up = -d.y * t / ${CH};
      for (int i = 0; i < 6; i++) { float v = up * (.45 + .22 * float(i)); g += lin(textureLod(tFilm, vec2(u, 1. - v), 4. + log2(1. + 2.5 * t)).rgb) * smoothstep(1.05, .8, v); }
      c += g / 6. * smoothstep(-.03, .05, u) * smoothstep(1.03, .95, u) * .28 * (.04 + .96 * pow(1. + d.y, 5.)) * uFilm;
    }
    c = (c + air(d)) * smoothstep(0., uFoot, gl_FragCoord.y);
  } else {
    if (uObj == 0 && vK != 5) {                                     // the projection, placed by canvas position; stone shows the film as it is
      float face = mix(.4, 1., clamp(dot(N, normalize(uLens - vW)) * 2.4 + .1, 0., 1.));
      c += lin(texture(tFilm, vC).rgb) * m * face * mix(.3, 1., eaves) * uFilm;
    }
    c = mix(air(normalize(vW - uEye)), c, smoothstep(0., .3, e));  // daylight comes up with the walls
  }
  o = vec4(enc(c) + dust(), 1.);
}`],

  // lines: the drawing, the measures, the ground, the projector — screen-space strokes of even width
  stroke: [`#version 300 es
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB;
uniform mat4 uVP; uniform vec2 uRes; uniform float uW, uZs;
out float vS; out float vA;
void main(){
  vec4 ca = uVP * vec4(aA.xy, aA.z * uZs, 1.), cb = uVP * vec4(aB.xy, aB.z * uZs, 1.);
  const float N = .06;                                              // what lies behind the eye is cut off, not folded over
  if (ca.w < N && cb.w < N) { vS = vA = 0.; gl_Position = vec4(2., 2., 2., 1.); return; }
  if (ca.w < N) ca = mix(ca, cb, (N - ca.w) / (cb.w - ca.w)); else if (cb.w < N) cb = mix(cb, ca, (N - cb.w) / (ca.w - cb.w));
  vec2 sa = ca.xy / ca.w * uRes * .5, sb = cb.xy / cb.w * uRes * .5;
  vec2 d = sb - sa; d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.); vec2 n = vec2(-d.y, d.x);
  float hw = uW * .5 + 1.;
  vec4 c = aQ.x < .5 ? ca : cb;
  c.xy += n * aQ.y * hw / (uRes * .5) * c.w;
  c.z -= .0015 * c.w;
  vS = aQ.y * hw; vA = aQ.x < .5 ? aA.w : aB.w;
  gl_Position = c;
}`, `#version 300 es
precision highp float; in float vS; in float vA; uniform float uW, uFoot; uniform vec4 uC; out vec4 o;
void main(){ float a = clamp(uW * .5 + .5 - abs(vS), 0., 1.) * min(uW, 1.) * smoothstep(0., uFoot, gl_FragCoord.y + .01); o = vec4(uC.rgb, uC.a * vA * a); }`],

  // the throw: the projected light in the air, marched through the projector's pyramid; each step carries the film. Soft, so it is drawn small
  beam: [FULL, HEAD + `
in vec2 vQ; out vec4 o;
uniform mat4 uInv; uniform vec3 uEye, uLens; uniform vec4 uPl[5];
uniform sampler2D tFilm; uniform float uFilm, uTime;
float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  o = vec4(0., 0., 0., 1.);
  vec4 w = uInv * vec4(vQ, 1., 1.); vec3 d = normalize(w.xyz / w.w - uEye);
  float t0 = 0., t1 = 60.;
  for (int i = 0; i < 5; i++) {
    float dn = dot(uPl[i].xyz, d), ds = dot(uPl[i].xyz, uEye) + uPl[i].w;
    if (abs(dn) < 1e-6) { if (ds < 0.) return; continue; }
    float t = -ds / dn; if (dn > 0.) t0 = max(t0, t); else t1 = min(t1, t);
  }
  if (t1 <= t0) return;
  const int N = 30; float dt = (t1 - t0) / float(N), j = ign(gl_FragCoord.xy);
  vec3 acc = vec3(0.);
  for (int i = 0; i < N; i++) {
    vec3 x = uEye + d * (t0 + (float(i) + j) * dt);
    float s = (uLens.z - x.z) / uLens.z;                         // 0 at the lens, 1 at the wall
    vec3 q = uLens + (x - uLens) / max(s, .02);
    vec2 uv = vec2(q.x / ${CW}, 1. - q.y / ${CH});
    vec3 F = mix(vec3(.42, .41, .38), lin(textureLod(tFilm, uv, 3.5).rgb), uFilm);
    acc += F * (.55 + .9 * vn(x * 3.2 + vec3(0., uTime * .05, uTime * .12))) / (.12 + s * s * 3.);
  }
  o.rgb = acc * dt;
}`],
  veil: [FULL, HEAD + `
in vec2 vQ; out vec4 o; uniform sampler2D tB; uniform float uA, uFoot;
void main(){                                                        // the grain of the march is spread over its nine neighbours
  vec2 t = 1. / vec2(textureSize(tB, 0)), u = vQ * .5 + .5; vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) c += texture(tB, u + t * vec2(i % 2 == 0 ? -.75 : .75, i < 2 ? -.75 : .75)).rgb;
  c *= .25 * uA * smoothstep(0., uFoot, gl_FragCoord.y); o = vec4(enc(c) + dust() * step(1e-6, c.g), 1.); }`],
};

// ---------------------------------------------------------------- strokes
const LABELS = [];
// a figure stands beside its point by so many pixels, never on a line: at = place, (dx, dy) = pixels, side = which edge of the figure stands there (−1 left, 0 middle, 1 right)
const label = (t, g, at, dx, dy, side = 0) => { const e = document.createElement("span"); e.className = "k2-l"; e.textContent = t; e.setAttribute("aria-hidden", "true"); stage.appendChild(e); LABELS.push({ e, g, at, dx, dy, side, o: -1, x: 0, y: 0 }); };
const S = { dim: [], fine: [], grid: [], prj: [], throw: [] };
const seg = (g, a, b, al = 1, bl = al) => S[g].push(a[0], a[1], a[2], al, b[0], b[1], b[2], bl);
const PX = v => v / 1000, Yc = y => CH - y / 1000;
const measure = (g, a, b, off) => {
  seg(g, a, b);
  for (const p of [a, b]) seg(g, [p[0] - off[0], p[1] - off[1], 0], [p[0] + off[0], p[1] + off[1], 0]);
};
// measures of the canvas, read from the drawing
measure("dim", [0, CH + .085, 0], [CW, CH + .085, 0], [0, .02]);          label("3840", "dim", [CW / 2, CH + .085, 0], 0, -14);
measure("dim", [PX(232), -.085, 0], [PX(3608), -.085, 0], [0, .02]);      label("3383", "dim", [CW / 2, -.085, 0], 0, 15);
measure("dim", [-.075, 0, 0], [-.075, CH, 0], [.02, 0]);                  label("1020", "wide", [-.075, CH / 2, 0], -10, 0, 1);  label("1020", "slim", [-.075, -.085, 0], -2, 15, -1);
measure("dim", [CW + .075, 0, 0], [CW + .075, Yc(337), 0], [.02, 0]);     label("675", "wide", [CW + .075, Yc(675), 0], 10, 0, -1);  label("675", "slim", [CW + .075, -.085, 0], 2, 15, 1);
// the two small ones: the figure stands in a gap of its line; the width of a window above it, clear of its louvers
for (const [a, b] of [[1403, 1403 + 150], [1890 - 150, 1890]]) seg("fine", [PX(a), Yc(770), 0], [PX(b), Yc(770), 0]); for (const x of [1403, 1890]) seg("fine", [PX(x), Yc(758), 0], [PX(x), Yc(782), 0]); label("487", "fine", [PX(1646.5), Yc(770), 0], 0, 0);
seg("fine", [PX(1790), Yc(530), 0], [PX(1790 + 42), Yc(530), 0]); seg("fine", [PX(2050 - 42), Yc(530), 0], [PX(2050), Yc(530), 0]); label("Ø 260", "fine", [PX(1920), Yc(530), 0], 0, 0);
{ // the ground, thinning out with the distance
  const al = (x, z) => { const r = Math.hypot((x - 1.92) / 6.4, (z - 1.6) / 7.4); return r > 1 ? 0 : (1 - r * r) ** 2; };
  for (let x = -4.5; x <= 8.5; x += .5) for (let z = -6; z < 9; z += .5) { const a = al(x, z), b = al(x, z + .5); if (a + b > .004) seg("grid", [x, 0, z], [x, 0, z + .5], a, b); }
  for (let z = -6; z <= 9; z += .5) for (let x = -4.5; x < 8.5; x += .5) { const a = al(x, z), b = al(x + .5, z); if (a + b > .004) seg("grid", [x, 0, z], [x + .5, 0, z], a, b); }
}
{
  // the projector on its tower, lens toward the wall; the edges of its throw
  const [x, y, z] = LENS, w = .05, h = .028, d = .07, ty = y - h;
  const f = [[x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z]], b = f.map(p => [p[0], p[1], p[2] + d]);
  for (let i = 0; i < 4; i++) { seg("prj", f[i], f[(i + 1) % 4]); seg("prj", b[i], b[(i + 1) % 4]); seg("prj", f[i], b[i]); }
  for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2, r = .014;
    seg("prj", [x + r * Math.cos(a0), y + r * Math.sin(a0), z - .002], [x + r * Math.cos(a1), y + r * Math.sin(a1), z - .002]); }
  const T = .07, legs = [[-T, -T], [T, -T], [T, T], [-T, T]].map(([dx, dz]) => [x + dx, z + d / 2 + dz]);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = legs[i], [bx, bz] = legs[(i + 1) % 4];
    seg("prj", [ax, 0, az], [ax, ty, az], .8);
    for (let k = 0; k < 4; k++) { const y0 = ty * k / 4, y1 = ty * (k + 1) / 4;
      seg("prj", [ax, y0, az], [bx, y1, bz], .45); seg("prj", [ax, y1, az], [bx, y1, bz], .6); }
  }
  label("Projector", "prj", [x + w, y + h, z + d], 12, -6, -1); label("Projector", "prjw", [x - w, y + h, z + d], -12, 4, 1);      // on the side the light does not pass, where there is room for it
  const C = [[0, CH, 0], [CW, CH, 0], [CW, 0, 0], [0, 0, 0]];
  for (const c of C) seg("throw", [x, y, z], c, .9, .5);
}
// the throw's pyramid: four sides from the lens to the canvas edges, and the wall (inward normals)
const PL = new Float32Array(20);
{
  const C = [[0, 0, 0], [CW, 0, 0], [CW, CH, 0], [0, CH, 0]], mid = [CW / 2, CH / 2, LENS[2] / 2];
  for (let i = 0; i < 4; i++) {
    let n = V3.norm(V3.cross(V3.sub(C[i], LENS), V3.sub(C[(i + 1) % 4], LENS))), w = -V3.dot(n, LENS);
    if (V3.dot(n, mid) + w < 0) { n = n.map(x => -x); w = -w; }
    PL.set([...n, w], i * 4);
  }
  PL.set([0, 0, 1, 0], 16);
}
function invert(m) {
  const a = m, o = new Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5],
    b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12],
    b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
  return o;
}

// ---------------------------------------------------------------- onto the graphics card, in small portions: nothing holds the page up
let G = null, lost = false, inked = false, built = false;         // inked: the lines can be drawn; built: the hall as well
const pause = () => new Promise(r => visible || !window.requestIdleCallback ? setTimeout(r, 8) : requestIdleCallback(r, { timeout: 160 }));
async function programs(g) {
  const px = gl.getExtension("KHR_parallel_shader_compile"), P = {};
  for (const k in SHADERS) {
    const p = P[k] = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((t, i) => { const s = gl.createShader(t); gl.shaderSource(s, SHADERS[k][i]); gl.compileShader(s); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!px) await pause();
  }
  for (const k in P) {
    const p = P[k]; if (px) while (!gl.isContextLost() && !gl.getProgramParameter(p, px.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 12));
    if (gl.isContextLost() || g !== G) throw 0;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw k + ": " + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(" ");
    p.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); p.u[a.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, a.name); }
    await pause();
  }
  return P;
}
function texture(unit) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function makeLines(g, k, arr) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, g.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
  gl.bindVertexArray(null); g.lines[k] = { vao, n: arr.length / 8 };
}
const picture = file => fetch(BASE + file).then(r => { if (!r.ok) throw file; return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }));
async function lightMap(g, o, file) {
  const im = await picture(file); if (g !== G) return; await pause();
  const w = im.width, h = im.height, t = texture(0), step = 512;
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
  for (let y = 0; y < h; y += step) {                             // a strip at a time
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(step, h - y), gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    await pause(); if (g !== G || gl.isContextLost()) return;
  }
  im.close(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  o.lm = t;
}
async function build() {
  const g = G = { lines: {}, obj: {} };
  const packed = async () => { if ("DecompressionStream" in window) try { const r = await fetch(BASE + "gym.z"); if (r.ok) return await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); } catch (e) {} return (await fetch(BASE + "gym.bin")).arrayBuffer(); };      // the same numbers, less than half as heavy (scripts/build.py)
  const model = fetch(BASE + "gym.json").then(r => r.json()), bytes = packed();
  bytes.catch(() => {});
  const P = await programs(g), meta = await model; if (g !== G) return;
  g.P = P; g.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  g.tri = gl.createVertexArray(); gl.bindVertexArray(g.tri);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  for (const k in S) makeLines(g, k, S[k]);
  const arr = [];                                                   // the drawing's own lines, placed on the model; the boards of the doors are drawn finer, as in the original
  for (const L of meta.lines) {
    if (L.g === "col" && (L.p[0][0] === 232 || L.p[0][0] === 3602)) continue;    // in the drawing these two are the ends of the wall, which has its line
    const al = L.g === "panel" && L.p.length === 2 ? .5 : 1; for (let i = 0; i < L.p.length - 1; i++) arr.push(...W3(...L.p[i]), al, ...W3(...L.p[i + 1]), al);
  }
  makeLines(g, "draw", arr);
  g.film = texture(3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  // the light in the air is soft: a small picture of its own, in fine steps where the machine can
  const fine = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  g.air = { t: texture(2), f: gl.createFramebuffer(), w: 0, h: 0, fine };
  inked = true; filmSeen = -1; kick();
  await pause(); const buf = await bytes; if (g !== G) return;
  for (const o of meta.objects) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, o.voff, o.vcount * 16), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_BYTE, false, 16, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 8);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, true, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(buf, o.ioff, o.icount), gl.STATIC_DRAW);
    gl.bindVertexArray(null); g.obj[o.name] = { vao, n: o.icount, lm: null };
    await pause(); if (g !== G) return;
    await lightMap(g, g.obj[o.name], o.name === "front" && coarse ? "lm-front-2k.webp" : o.lm); if (g !== G) return;
  }
  built = true; kick();
}
const failed = e => { if (lost || gl.isContextLost()) return; if (e) console.warn("Arcana:", e); G = null; fallback(); };
cv.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; G = null; inked = built = false; hall.x = hall.v = 0; });
cv.addEventListener("webglcontextrestored", () => { lost = false; build().catch(failed); });

const video = document.createElement("video");
video.muted = true; video.playsInline = true; video.preload = "auto"; video.crossOrigin = "anonymous"; video.setAttribute("muted", ""); video.setAttribute("playsinline", "");
let filmNow = 0, filmSeen = -1, wanted = false, refused = false;   // filmNow counts the pictures of the film that arrived, filmSeen the last one on the building
const RVFC = "requestVideoFrameCallback" in video;
function arrived() { if (video.currentTime > FILM_OUT && !video.seeking) video.currentTime = FILM_AGAIN; filmNow++; kick(); if (RVFC) video.requestVideoFrameCallback(arrived); }
function fetchFilm() {                                              // ahead of dusk: the first picture of the artist's part lies ready
  if (video.src) return; video.src = FILM;
  video.addEventListener("loadedmetadata", () => { video.currentTime = FILM_IN; }, { once: true });
  if (RVFC) video.requestVideoFrameCallback(arrived); else video.addEventListener("timeupdate", arrived);
  play();
}
function play() {
  video.play().then(() => { refused = false; if (!wanted) video.pause(); }).catch(e => {   // refused (a phone saving power): one still of the finished palace; the next touch may start it
    if (e && e.name === "NotAllowedError" && !refused) { refused = true; const still = () => { video.currentTime = 64; }; video.readyState ? still() : video.addEventListener("loadedmetadata", still, { once: true }); video.addEventListener("seeked", arrived); }
  });
}

// ---------------------------------------------------------------- views along the scroll
// [moment, azimuth and elevation in degrees, distance, what is looked at x y z, width of the hall in columns, its middle beside the window's middle (in columns), height of the facade's middle in the picture]
const WIDE = [
  [0.00,   0,  0, 4.95, 1.92, .51,   0, 1.00,   0, .44],
  [0.06,   0,  0, 4.95, 1.92, .51,   0, 1.00,   0, .44],
  [0.26, -36, 10, 4.60, 1.62, .40, -.4, 1.02,   0, .53],
  [0.42, -26,  4, 4.10, 1.80, .48, -.1, 1.08,   0, .52],
  [0.57,  11, 14, 4.00, 2.30, .42, 3.6,  .82, .06, .30],
  [0.64,   9, 13, 4.00, 2.25, .42, 3.4,  .82, .05, .30],
  [0.97, -19, -2, 3.60, 1.93, .50,   0, 1.14,   0, .62],
  [1.00, -19, -2, 3.60, 1.93, .50,   0, 1.14,   0, .62],
];
const FLAT = WIDE.map(v => v[0] === .57 ? [.57, 10, 9, 4.3, 2.22, .42, 3.2, .66, .05, .38] : v[0] === .64 ? [.64, 8, 9, 4.3, 2.18, .42, 3.1, .66, .04, .38] : [...v.slice(0, 7), v[7] * .94, v[8], Math.min(v[9], .56) + .02]);      // a phone held sideways
const TALL = [
  [0.00,   0,  0, 4.95, 1.92, .51,   0,  .96,   0, .21],
  [0.07,   0,  0, 4.95, 1.92, .51,   0,  .96,   0, .21],
  [0.29, -24, 20, 5.00, 1.85, .30, 1.6, 1.06,   0, .35],
  [0.41,   4, 20, 5.50, 2.00, .30, 2.5, 1.04,   0, .31],
  [0.53,   9, 19, 5.60, 2.05, .30, 2.6, 1.04,   0, .30],
  [0.62,   5, 19, 5.70, 2.00, .30, 2.6, 1.04,   0, .30],
  [0.95, -30, -2, 2.60, 1.60, .50,   0, 1.06,   0, .56],
  [1.00, -30, -2, 2.60, 1.60, .50,   0, 1.06,   0, .56],
];
// when things happen, from … to: the lines are lifted, the hall rises, the measures leave, the ground, the lines go over into the model, projector, edges of its light (come, go), night, light in the air (comes, goes)
const COURSE = {
  wide: { lift: [.06, .25], rise: [.21, .42], dims: [.05, .12], ground: [.05, .2], draw: [.31, .44], prj: [.41, .50], edge: [.45, .54], edged: [.57, .66], night: [.55, .66], beam: [.57, .64], beamed: [.76, .90] },
  tall: { lift: [.07, .28], rise: [.21, .40], dims: [.06, .14], ground: [.08, .28], draw: [.31, .42], prj: [.32, .41], edge: [.36, .45], edged: [.55, .64], night: [.52, .63], beam: [.54, .61], beamed: [.74, .90] },
};
// one smooth path through the views, never past one of them: slopes are the harmonic means of their neighbours, nought where the course turns
function view(K, p) {
  const n = K.length; let i = 0; while (i < n - 2 && p > K[i + 1][0]) i++;
  const A = K[i], B = K[i + 1], dt = B[0] - A[0], t = clamp((p - A[0]) / dt, 0, 1), t2 = t * t, t3 = t2 * t, o = [];
  const slope = (j, c) => { if (j <= 0 || j >= n - 1) return 0; const a = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  for (let c = 1; c < A.length; c++) o.push((2 * t3 - 3 * t2 + 1) * A[c] + (t3 - 2 * t2 + t) * dt * slope(i, c) + (3 * t2 - 2 * t3) * B[c] + (t3 - t2) * dt * slope(i + 1, c));
  return o;
}
// the hall's outermost points: the picture is always as wide as the view asks for, on every window and from every side, and never cut
const ENDS = [[0, .764, .42, 1], [CW, .764, .42, 1], [.232, 0, .01, 1], [3.608, 0, .01, 1], [0, .764, -2.82, 0], [CW, .764, -2.82, 0], [.232, 0, -2.41, 0], [3.608, 0, -2.41, 0]];
function camera(v, turn, rise, f) {
  const az = v[0] * Math.PI / 180 + turn, el = v[1] * Math.PI / 180 + rise, D = v[2], T = [v[3], v[4], v[5]];
  const eye = [T[0] + D * Math.sin(az) * Math.cos(el), Math.max(T[1] + D * Math.sin(el), .08), T[2] + D * Math.cos(az) * Math.cos(el)];
  const z = V3.norm(V3.sub(eye, T)), x = V3.norm(V3.cross([0, 1, 0], z)), y = V3.cross(z, x);
  const at = p => { const q = V3.sub(p, eye), w = Math.max(-V3.dot(q, z), .05); return [V3.dot(q, x) / w, V3.dot(q, y) / w]; };
  const xs = ENDS.map(p => at([p[0], p[1], p[2] * (p[3] ? f : 1)])[0]), hi = Math.max(...xs), lo = Math.min(...xs), B = 40;
  const h = hi + f * Math.log(xs.reduce((s, a) => s + Math.exp(B * (a - hi)), 0)) / B, l = lo - f * Math.log(xs.reduce((s, a) => s + Math.exp(-B * (a - lo)), 0)) / B;   // rounded off, so the frame does not jerk when another corner becomes the outermost
  const F = v[6] * size.col / (h - l), ox = size.w / 2 + v[7] * size.col - F * (h + l) / 2, oy = v[8] * size.h + F * at([1.92, .51, 0])[1], n = .05, far = 60, r = 1 / (n - far);
  return [mul([2 * F / size.w, 0, 0, 0, 0, 2 * F / size.h, 0, 0, 1 - 2 * ox / size.w, 2 * oy / size.h - 1, (n + far) * r, -1, 0, 0, 2 * n * far * r, 0],
    [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, eye), -V3.dot(y, eye), -V3.dot(z, eye), 1]), eye];
}

// ---------------------------------------------------------------- state & input
let visible = false, raf = 0, last = 0, drawn = 0, slow = 0, q01 = 1;
const course = { x: reduce ? 1 : 0, v: 0 }, yaw = { x: 0, v: 0 }, look = { x: 0, v: 0 }, tilt = { x: 0, v: 0 }, hall = { x: 0, v: 0 }, light = { x: 0, v: 0 }, ink = { x: 0, v: 0 };
let yawT = 0, lookT = 0, tiltT = 0, lifted = 0, standing = false, drag = null;
const size = { w: 1, h: 1, col: 1, top: 0, lead: 0, tail: 0, tall: false, flat: false }, upright = matchMedia("(max-aspect-ratio: 4/5)");
const t0 = performance.now(), REACH = 1.05;                         // as far as one can walk round, to either side of the front
// 0…1 over lead (the picture comes in), --way (it stands) and tail (it leaves)
function progress() { if (reduce) return 1; const top = section.getBoundingClientRect().top - size.top; return clamp((size.lead - top) / Math.max(size.lead + section.offsetHeight - pin.offsetHeight + size.tail, 1), 0, 1); }
function fit() {
  size.w = stage.clientWidth || 1; size.h = stage.clientHeight || 1; size.col = guide.clientWidth || size.w; size.tall = upright.matches; size.flat = size.w / size.h > 2.05;
  size.lead = pin.offsetHeight * (size.tall ? .74 : .1); size.tail = pin.offsetHeight * (size.tall ? .5 : size.flat ? .12 : .35); size.top = parseFloat(getComputedStyle(pin).top) || 0;
  const dpr = devicePixelRatio || 1, most = coarse ? 2.3e6 : 6.2e6;      // sharp on fine screens, smoothed on coarse ones, within what the machine can paint
  const s = Math.min(dpr < 1.5 ? 1.5 : Math.min(dpr, 3), Math.sqrt(most / (size.w * size.h))) * q01, W = Math.round(size.w * s), H = Math.round(size.h * s);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; drawn = 0; }
}
stage.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX }; stage.classList.add("drag"); try { stage.setPointerCapture(e.pointerId); } catch (_) {} if (refused) play(); kick(); });
stage.addEventListener("pointermove", e => {
  if (e.pointerType === "mouse") { lookT = (e.clientX / size.w - .5) * 2; tiltT = ((e.clientY - stage.getBoundingClientRect().top) / size.h - .5) * 2; }
  if (drag) { yawT = clamp(yawT - (e.clientX - drag.x) / Math.min(size.w, 1100) * 1.7 * lifted, -1.7, 1.7); drag.x = e.clientX; }     // what one takes hold of follows the hand; the flat drawing lies still
  kick();
}, { passive: true });
const up = () => { drag = null; stage.classList.remove("drag"); };
stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
stage.addEventListener("pointerleave", () => { lookT = tiltT = 0; kick(); });
stage.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") { yawT = clamp(yawT + (e.key === "ArrowRight" ? .14 : -.14) * lifted, -1.7, 1.7); kick(); e.preventDefault(); }
});
addEventListener("scroll", kick, { passive: true });
addEventListener("resize", () => { fit(); kick(); }, { passive: true });
function kick() { if (visible && !raf && !lost && inked) { last = performance.now(); raf = requestAnimationFrame(frame); } }

// ---------------------------------------------------------------- frame
function frame(now) {
  raf = 0; const g = G; if (!g || !inked) return;
  const gap = now - last, dt = clamp(gap / 1000, .001, .05); last = now;
  const pT = progress();
  pull(course, pT, 7, dt); pull(yaw, yawT, 8, dt); pull(look, lookT, 11, dt); pull(tilt, tiltT, 11, dt); pull(ink, 1, 4, dt); pull(hall, built ? 1 : 0, 3.2, dt);
  const q = clamp(course.x, 0, 1), T = size.tall ? COURSE.tall : COURSE.wide, at = k => st(T[k][0], T[k][1], q);
  const f = lifted = at("lift"), high = f > .5; if (high !== standing) stage.classList.toggle("up", standing = high); const rise = at("rise") * hall.x, kDim = (1 - at("dims")) * ink.x,
    kGrid = at("ground") * (1 - .5 * at("night")), kDraw = (1 - .92 * at("draw") * hall.x) * ink.x,
    kPrj = at("prj"), kThrow = at("edge") * (1 - at("edged")),
    kNight = at("night"), kBeam = at("beam") * (1 - at("beamed"));

  if (q > .24) fetchFilm();
  wanted = kNight > .1 && visible;
  if (video.src && !refused) { if (wanted && video.paused) play(); else if (!wanted && !video.paused && filmNow) video.pause(); }
  pull(light, filmNow ? kNight : 0, 5, dt);
  if (filmNow !== filmSeen && filmNow && video.readyState >= 2) {
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, g.film);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); filmSeen = filmNow; drawn = 0;
  }

  // the view of the scroll, turned by the drag, shifted by the pointer or the visitor's head; the drawing itself is always seen straight on
  const E = window.Eye, live = !!(E && E.live), v = view(size.tall ? TALL : size.flat ? FLAT : WIDE, q), az = v[0] * Math.PI / 180;
  if (size.tall) v[1] *= 1 - .75 * clamp(size.w / size.h - .73, 0, .5);      // a tablet's picture is less tall: one looks from lower down, and hall and projector are both in it
  const turn = clamp(az + yaw.x, -REACH, REACH) - az + (live ? E.x * .16 : look.x * .05), lift = live ? E.y * .06 : -tilt.x * .02;
  const [VP, eye] = camera(v, turn * f, lift * f, f);

  const still = Math.abs(course.x - pT) < 1e-5 && Math.abs(course.v) < 1e-5 && Math.abs(yaw.x - yawT) + Math.abs(yaw.v) < 1e-5 && Math.abs(look.x - lookT) + Math.abs(tilt.x - tiltT) + Math.abs(look.v) + Math.abs(tilt.v) < 1e-5 &&
    ink.x > .999 && (hall.x > .999 || !built) && Math.abs(light.x - (filmNow ? kNight : 0)) < 1e-4 && !live && kBeam < .004;
  if (!still || !drawn) paint(g, VP, eye, { f, rise, kDim, kGrid, kDraw, kPrj, kThrow, kNight, kBeam, day: st(T.rise[0] + .03, T.rise[1] + .04, q) * hall.x, time: (now - t0) / 1000 });
  drawn = 1;
  if (eyeB) { const on = q > T.lift[1] - .05 && inked; if (on !== eyeB.on) { eyeB.on = on; eyeB.classList.toggle("on", on); } }

  // a slow machine paints fewer pixels rather than fewer pictures
  if (!still && gap > 2) { slow += (gap > 24 ? 1 : -.7); if (slow < 0) slow = 0; if (slow > 26 && q01 > .55) { q01 *= .85; slow = 0; fit(); } }
  if (visible && !still) raf = requestAnimationFrame(frame);
}

function paint(g, VP, eye, k) {
  const P = g.P, W = cv.width, H = cv.height, dpr = W / size.w, inv = invert(VP);
  const use = p => { gl.useProgram(p); return p.u; };
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (k.kBeam > .004) {                                             // the light in the air, a third of the size
    const a = g.air, w = Math.max(2, Math.ceil(size.w / 1.6)), h = Math.max(2, Math.ceil(size.h / 1.6));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, a.t);
    if (a.w !== w || a.h !== h) {
      a.w = w; a.h = h; a.fine ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.t, 0);
    }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, g.film);
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const u = use(P.beam); gl.uniformMatrix4fv(u.uInv, false, inv); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLens, LENS); gl.uniform4fv(u.uPl, PL);
    gl.uniform1f(u.uFilm, light.x); gl.uniform1f(u.uTime, k.time); gl.uniform1i(u.tFilm, 3); gl.bindVertexArray(g.tri); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  gl.viewport(0, 0, W, H); gl.depthMask(true); gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (k.day > .002) {
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); const u = use(P.sky);
    gl.uniformMatrix4fv(u.uInv, false, inv); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uDay, k.day); gl.uniform1f(u.uNight, k.kNight); gl.uniform2f(u.uHead, H, H * (size.tall ? .66 : .999));
    gl.bindVertexArray(g.tri); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
  }
  gl.enable(gl.DEPTH_TEST);
  if (k.rise > .001 && built) {
    const u = use(P.solid);
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uBuild, k.rise); gl.uniform1f(u.uNight, k.kNight); gl.uniform1f(u.uFilm, light.x);
    gl.uniform3fv(u.uLens, LENS); gl.uniform3fv(u.uEye, eye); gl.uniform1f(u.uDay, k.day); gl.uniform1f(u.uFoot, H * .2); gl.uniform2f(u.uHead, H, H * (size.tall ? .66 : .999)); gl.uniform1i(u.tLM, 0); gl.uniform1i(u.tFilm, 3);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, g.film); gl.activeTexture(gl.TEXTURE0);
    [["front", 0], ["body", 1], ["ground", 2]].forEach(([name, i]) => { const o = g.obj[name]; gl.bindTexture(gl.TEXTURE_2D, o.lm); gl.uniform1i(u.uObj, i); gl.bindVertexArray(o.vao); gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0); });
  }
  gl.enable(gl.BLEND); gl.depthMask(false);
  if (k.kBeam > .004) {
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE);
    const u = use(P.veil); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, g.air.t); gl.uniform1i(u.tB, 2); gl.uniform1f(u.uA, .05 * k.kBeam); gl.uniform1f(u.uFoot, H * .22);
    gl.bindVertexArray(g.tri); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  }
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const u = use(P.stroke), wide = size.col * .92 > 860, thin = size.col > 600 ? 1.35 : 1;
  gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform2f(u.uRes, W, H);
  const draw = (n, c, al, w, zs = 1) => {
    if (al < .004) return;
    gl.uniform1f(u.uFoot, n === "grid" ? H * .2 : n === "prj" || n === "throw" ? H * .1 : .01);
    gl.uniform4f(u.uC, c[0], c[1], c[2], al); gl.uniform1f(u.uW, w * dpr); gl.uniform1f(u.uZs, zs);
    gl.bindVertexArray(g.lines[n].vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.lines[n].n);
  };
  draw("grid", [.55, .52, .48], .34 * k.kGrid, .8);
  draw("dim", [.56, .53, .48], .9 * k.kDim, 1); if (wide) draw("fine", [.56, .53, .48], .9 * k.kDim, 1);
  draw("draw", [.95, .93, .89], k.kDraw * (1 - k.kNight), thin, k.f);
  draw("throw", [.85, .82, .76], .5 * k.kThrow, 1);
  draw("prj", [.82, .79, .74], .9 * k.kPrj, 1);
  gl.depthMask(true); gl.bindVertexArray(null);

  // the figures follow their points
  const slim = size.w < 700, al = { dim: k.kDim, wide: slim ? 0 : k.kDim, slim: slim ? k.kDim : 0, fine: wide ? k.kDim : 0, prj: size.w < 560 ? k.kPrj * (1 - k.kNight) : 0, prjw: size.w < 560 ? 0 : k.kPrj * (1 - k.kNight) };
  for (const L of LABELS) {
    const pr = al[L.g] > .004 && project(VP, L.at), o = pr ? al[L.g] : 0;
    if (pr) {
      const x = (pr[0] * .5 + .5) * size.w + L.dx, y = (.5 - pr[1] * .5) * size.h + L.dy;
      if (Math.abs(x - L.x) + Math.abs(y - L.y) > .1) { L.x = x; L.y = y; L.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${-50 - 50 * L.side}%,-50%)`; }
    }
    if (Math.abs(o - L.o) > .01 || (o === 0 && L.o !== 0)) { L.o = o; L.e.style.opacity = o.toFixed(2); }
  }
}

new IntersectionObserver(es => {
  visible = es[0].isIntersecting;
  if (visible) { fit(); kick(); } else if (!video.paused) video.pause();
}, { rootMargin: "120px 0px" }).observe(section);
let eyeB = null;
if (window.Eye && window.Eye.attach) { window.Eye.attach(section); eyeB = section.querySelector(".eye-b"); if (eyeB && eyeB.parentElement === section) pin.appendChild(eyeB); }   // the switch: the first line under the picture, at the column's edge
fit();
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "200% 0px", () => build().catch(failed));
})();
