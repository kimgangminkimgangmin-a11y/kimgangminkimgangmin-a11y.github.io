/*
  Ink 36th Graduate Exhibition — VVV — second section (#fx2): the room.

  The outline of the artist's mapping sheet, as wide as the page's column, is drawn with its own measures while it comes into the window;
  scrolling folds it at the corner. Seen as a whole, the two projectors and the edges of their throw are drawn in. Then the visitor walks
  in, until the room fills the window: the work light of the hall comes up and the drawing becomes the real room, its measures still on
  the walls; the light goes out and the content plays on the two walls.
  Drag (or the arrow keys) walks a few steps around the corner, the pointer shifts the viewpoint slightly.

  Measures: pixels of the mapping sheet (해상도_도면.png, 7378 x 1580; the pillar, printed there with its half-size value 105, is 210).
  Projectors: lens at 1.93 under the beams, each opposite the middle of its wall, as in the first model of the room; throw: film().

  Nothing here is drawn by hand: the cameras of the photographs and of the archive film were solved, the room was rebuilt from
  them in Blender, the wall and floor material was projected back from forty 4K frames and freed of its light, and Cycles
  baked how each sixteenth of the two pictures, and the work light, spreads through the room (content/fx/ink-vvv/_src/).
  In the browser the living film is laid on the walls and mixes that light, so that everything in the room is lit by it.

  Units: door width = .862 (1 ≈ 1.88 m). Corner of the room at the origin, wall A along +z, wall B along +x, y up.
  Assets, content/fx/ink-vvv/room/: room.bin (geometry), atlas(-m).webp (material), l0–l5.webp (light), film(-m).mp4.
*/
(() => {
"use strict";
const section = document.getElementById("fx2");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

const SRC = (document.currentScript && document.currentScript.src) || "";
const url = f => SRC ? new URL("ink-vvv/room/" + f, SRC).href : "../../assets/fx/ink-vvv/room/" + f;
const POSTER = section.dataset.img || "";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer:coarse)").matches, phone = coarse && Math.min(screen.width, screen.height) < 560;

// ---------------------------------------------------------------- markup
// the course 0…1 begins while the picture comes in: beneath the photograph the camera rises and the sheet folds, the whole room comes into the frame, projectors,
// throw and measures are drawn; then one walks in, the two projectors warm up, the work light goes out, the content plays
const COURSE = {
  wide: { rise: [.02, .26], fold: [.03, .25], whole: [.09, .27], hang: [.16, .29], edge: [.21, .34], plan: [.22, .34], walk: [.36, .56], warm: [.60, .73], out: [.67, .79], film: [.71, .82] },
  tall: { rise: [.04, .24], fold: [.05, .23], whole: [.08, .25], hang: [.12, .25], edge: [.16, .28], plan: [.17, .28], walk: [.37, .58], warm: [.63, .75], out: [.69, .80], film: [.73, .83] },
};
let WHEN = COURSE.wide;
const BRIGHT = 6.35;                                             // the film enters where its room lights up, not in its dark beginning
const style = document.createElement("style");
style.textContent = `
#fx2{--way:165svh;--h:100vh;--h:100svh;height:${reduce ? "auto" : "calc(var(--h) + var(--way))"};min-height:0;margin:0 0 calc(var(--sec)*-.6);overflow:visible;background:#000}
#fx2 .v2-pin{--line:calc(var(--t-body)*2.1);--foot:calc(100vh - 100svh + var(--corner)*.4);position:${reduce ? "relative" : "sticky"};top:0;height:100vh;height:100lvh;overflow:hidden}
#fx2 .v2-stage{position:absolute;inset:0 0 calc(var(--foot) + var(--line));cursor:grab;touch-action:pan-y;background:#000;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;outline-offset:-4px}
@media (max-aspect-ratio:4/5){
  #fx2{--way:122svh;--h:88svh;margin:calc(var(--sec)*.3) 0 calc(var(--sec)*-.4)}
  #fx2 .v2-pin{--foot:0px;height:88svh}
}
#fx2 .v2-stage.drag{cursor:grabbing}
#fx2 .v2-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx2 .v2-w{position:absolute;left:0;top:0;width:var(--col,84vw);height:0;visibility:hidden}
#fx2 .v2-vid{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
#fx2 .v2-l{position:absolute;left:0;top:0;font-family:inherit;font-size:var(--t-cap,12px);font-weight:400;line-height:1;letter-spacing:.05em;white-space:nowrap;padding:2px 3px;margin:-2px -3px;
  color:var(--ash,#8f877b);opacity:0;pointer-events:none;font-variant-numeric:tabular-nums lining-nums}
#fx2 .eye-b{bottom:var(--foot);padding:0;line-height:var(--line);opacity:0;visibility:hidden;transition:opacity .8s,visibility .8s,color .5s}
#fx2 .eye-b.on{opacity:1;visibility:visible}
${reduce ? "#fx2{margin-top:calc(var(--sec)*.7)}\n" : ""}#fx2.still{height:auto;margin:calc(var(--sec)*.7) 0 0}
#fx2.still .v2-pin{position:relative;height:auto;overflow:visible}
#fx2.still .v2-stage{position:relative;inset:auto;width:var(--col,84vw);margin:0 auto;cursor:default}
#fx2.still svg{display:block;width:100%}
#fx2.still .v2-l{opacity:1}
@media (max-width:559px){#fx2.still .fine{display:none}}
#fx2 .v2-img.up{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}`;
section.appendChild(style);
const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
const pin = el("div", "v2-pin"), stage = el("div", "v2-stage");
stage.tabIndex = 0; stage.setAttribute("role", "img");
stage.setAttribute("aria-label", section.getAttribute("aria-label") || "VVV");
const canvas = el("canvas", "v2-cv"); canvas.setAttribute("aria-hidden", "true");
const video = el("video", "v2-vid");
video.muted = video.defaultMuted = video.loop = video.playsInline = true;
video.setAttribute("muted", ""); video.setAttribute("playsinline", ""); video.setAttribute("webkit-playsinline", "");
video.preload = "none"; video.disablePictureInPicture = true; video.setAttribute("aria-hidden", "true"); video.tabIndex = -1;
const guide = el("div", "v2-w");
stage.append(canvas, video); pin.append(stage, guide); section.appendChild(pin);

const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
let dead = false; const LABELS = [];
function fallback(){                                             // without WebGL: the sheet itself, lines and figures
  if (dead) return; dead = true; stop(); canvas.remove(); video.remove(); LABELS.forEach(l => l.e.remove()); stage.removeAttribute("tabindex"); section.classList.add("still");
  const at = (g, x, y, z) => [((g === G_A ? X0 - z : x) + Z1 - X0) * 100, (HA - y) * 100], S = [];
  for (let i = 0; i < L.length; i += 12) { const g = L[i + 8], k = L[i + 11]; if (g === G_R || k > K_ALL && k !== K_FINE) continue; const a = at(g, L[i], L[i + 1], L[i + 2]), b = at(g, L[i + 4], L[i + 5], L[i + 6]); S.push(`<path d="M${a}L${b}" opacity="${L[i + 3]}"/>`); }
  const w = (Z1 - X0 + X1) * 100 + 4, h = (HA - AY) * 100 + 14, put = { on: "-50%,calc(-100% - 5px)", in: "-50%,-50%", side: "9px,-50%", under: "-50%,7px", at: "0,-50%" };
  for (const l of LABELS) if (l.g !== G_R && l.k !== K_SIDE && put[l.at]) { const a = at(l.g, ...l.a), b = l.b ? at(l.g, ...l.b) : a;
    S.push(`<span class="v2-l${l.m && l.at !== "in" ? "" : " fine"}" style="left:${((l.at === "side" ? Math.max(a[0], b[0]) : (a[0] + b[0]) / 2) + 2) / w * 100}%;top:${((a[1] + b[1]) / 2 + 2) / h * 100}%;transform:translate(${put[l.at]})" aria-hidden="true">${l.e.textContent}</span>`); }
  const n = S.findIndex(x => x[1] === "s"); stage.innerHTML = `<svg viewBox="-2 -2 ${w} ${h}" fill="none" stroke="var(--paper)">${S.slice(0, n).join("")}</svg>` + S.slice(n).join("");
}

// ---------------------------------------------------------------- the room as measured
const EXT = 4096 / 960, UA = 2624 / 5042;                       // walls are known for 4.27 units; wall A is the first 2624 px of the film
const LW = 1024, LH = 720;                                      // light map
const CH = { A: [0.406738, 0.542361, 0.399414, 0.298611], B: [0.002441, 0.542361, 0.399414, 0.298611], C: [0.439941, 0.003472, 0.292969, 0.416667], G: [0.860840, 0.542361, 0.096680, 0.173611] };
const SCALE = [0.050521, 0.2398, 0.70555, 0.35462, 0.19244, 0.26632, 0.19889, 0.057622, 0.11887, 0.22555, 0.64917, 0.39002, 0.3307, 0.23706, 0.3658, 0.38337, 18.799, 1e-09];

// the sheet: A turns with the fold, B stays, R belongs to the room
// kinds: outline, measures on the walls, of the whole sheet, of the standing walls, architecture, projectors, throw; the last three only where there is room for them
const L = [], G_A = 0, G_B = 1, G_R = 2, K_OUT = 0, K_DIM = 1, K_ALL = 2, K_FIG = 3, K_ROOM = 4, K_PRJ = 5, K_THR = 6, K_FINE = 7, K_HIGH = 8, K_SIDE = 9;
const ln = (g, a, b, al, r0, r1, k = g === G_R ? K_ROOM : K_OUT, bl = al) => L.push(...a, al, ...b, bl, g, r0, r1, k);
const HA = 1.573, HB = 1.552, X0 = .148, X1 = 3.885, Z1 = 4.445, P0 = 2.107, P1 = 2.267, D0 = 1.352, D1 = 2.185, DB = .079, DT = 1.292;
for (const y of [0, HA]) { ln(G_A, [0, y, Z1], [0, y, P1], .8, 0, .25); ln(G_A, [0, y, P0], [0, y, 0], .8, .28, .52); ln(G_A, [.127, y, P1], [.127, y, P0], .8, .22, .34); for (const z of [P0, P1]) ln(G_A, [0, y, z], [.127, y, z], .8, .22, .34); }
for (const z of [Z1, 0]) ln(G_A, [0, 0, z], [0, HA, z], .8, z ? 0 : .45, z ? .2 : .65);
for (const z of [P0, P1]) ln(G_A, [.127, 0, z], [.127, HA, z], .8, .2, .45);
for (const y of [0, HB]) ln(G_B, [X0, y, 0], [X1, y, 0], .8, .5, .95);
for (const x of [X0, X1]) ln(G_B, [x, 0, 0], [x, HB, 0], .8, x > 1 ? .8 : .45, x > 1 ? 1 : .65);
for (const y of [DB, DT]) ln(G_B, [D0, y, 0], [D1, y, 0], .8, .65, .9);
for (const x of [D0, D1]) ln(G_B, [x, DB, 0], [x, DT, 0], .8, .62, .9);
for (const y of [1.592, 1.928, 2.25]) ln(G_R, [0, y, 0], [EXT, y, 0], .4, 0, 1);
for (let i = 0; i < 8; i++) { const x = [.16, .592, .616, 1.068, 1.146, 1.578, 1.602, 2.054][i % 8]; for (const k of [0, .9863 * 2]) if (x + k < EXT) ln(G_R, [x + k, 1.592, 0], [x + k, 1.928, 0], .34, .2, 1); }
for (const [x, y] of [[.29, 1.845], [.29, 1.978], [.09, 1.845]]) ln(G_R, [x, y, .02], [x, y, EXT], .4, 0, 1);
for (const [y, z] of [[2.04, 1.965], [2.04, 2.17], [2.25, 2.17]]) ln(G_R, [.2, y, z], [EXT, y, z], .3, .1, 1);
for (const [x, y] of [[1.93, 2.05], [2.15, 2.05], [2.15, 2.25]]) ln(G_R, [x, y, 0], [x, y, EXT], .3, .1, 1);
// measures, as on the sheet: a hairline, a slash at each end, the figure in the middle of what is visible of the line
const label = (t, g, a, b, k, at, m) => { const e = el("span", "v2-l"); e.textContent = t; e.setAttribute("aria-hidden", "true"); LABELS.push({ e, g, a, b, k, at, m, w: 0, o: 0 }); };
const dim = (t, g, k, a, b, m, at = "on", ends = [a, b]) => {
  ln(g, a, b, .5, 0, .8, k); label(t, g, a, b, k, at, m); const T = .028, d = a[1] === b[1] ? (a[0] === b[0] ? [0, T, -T] : [T, T, 0]) : (a[0] ? [T, T, 0] : [0, T, -T]);
  for (const p of ends) ln(g, p.map((v, i) => v - d[i]), p.map((v, i) => v + d[i]), .9, .7, 1, k);
};
const DY = .754, DM = (D0 + D1) / 2, OY = 2.47, AY = -.29, SX = X1 + .30, SZ = Z1 + .32, PX = .127;
dim("1816", G_A, K_DIM, [0, DY, Z1], [0, DY, P1], 1); dim("1816", G_A, K_DIM, [0, DY, P0], [0, DY, 0], 1); dim("210", G_A, K_FINE, [PX, .39, P1], [PX, .39, P0], 0, "side", []);
dim("1112", G_B, K_DIM, [X0, DY, 0], [D0, DY, 0], 1); dim("1564", G_B, K_DIM, [D1, DY, 0], [X1, DY, 0], 1); dim("254", G_B, K_FINE, [DM, HB, 0], [DM, DT, 0], 0, "side", []);
label("862 × 1256", G_B, [D0, DY, 0], [D1, DY, 0], K_DIM, "in", 1); label("862 × 1256", G_B, [D1, .27, 0], [D1, .43, 0], K_FINE, "beside", 0); ln(G_B, [DM, DB, 0], [DM, 0, 0], .5, .6, 1, K_FINE);
ln(G_A, [0, AY, Z1], [0, AY, 0], .5, 0, .5, K_ALL); ln(G_B, [X0, AY, 0], [X1, AY, 0], .5, .5, 1, K_ALL); label("7378", G_A, [0, AY, .355], 0, K_ALL, "under", 1);
ln(G_A, [0, AY - .028, Z1 + .028], [0, AY + .028, Z1 - .028], .9, 0, .3, K_ALL); ln(G_B, [X1 - .028, AY - .028, 0], [X1 + .028, AY + .028, 0], .9, .8, 1, K_ALL);
dim("1580", G_B, K_SIDE, [SX, 0, 0], [SX, HB, 0], 0, "side");
dim("3840", G_R, K_FIG, [0, OY, Z1], [0, OY, 0], 1); dim("3538", G_R, K_FIG, [X0, OY, 0], [X1, OY, 0], 1); dim("1580", G_R, K_HIGH, [0, 0, SZ], [0, HA, SZ], 1, "before");
label("Wall A", G_A, [0, HA - .17, Z1 - .13], 0, K_ALL, "at", 0); label("Wall B", G_B, [X0 + .13, HB - .17, 0], 0, K_ALL, "at", 0);
// the projectors, hung from the beams, and their throw to the corners of the two pictures
const PJ = [[4.55, 1.93, 2.222], [2.017, 1.93, 4.75]], TO = [[[0, 1.58, 0], [0, 1.567, Z1], [0, .005, 0], [0, 0, Z1]], [[X0, 1.539, 0], [X1, 1.563, 0], [X0, .028, 0], [X1, 0, 0]]], BODY = [];
PJ.forEach(([x, y, z], i) => {
  const at = (s, t, u) => i ? [x + s, y + t, z + u] : [x + u, y + t, z - s], a = .15, b = .052, d0 = .05, d1 = .31, RL = .037;   // across, up, away from the wall; the lens is the origin
  const c = [-1, 1].flatMap(s => [-1, 1].flatMap(t => [d0, d1].map(u => at(s * a, t * b, u))));
  for (const [p, q] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) ln(G_R, c[p], c[q], .85, 0, .5, K_PRJ);
  for (const f of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) for (const j of [0, 1, 2, 0, 2, 3]) BODY.push(...c[f[j]]);
  const o = (n, r, u) => at(Math.cos(n * Math.PI / 10) * r, Math.sin(n * Math.PI / 10) * r, u);
  for (let n = 0; n < 20; n++) { ln(G_R, o(n, RL, 0), o(n + 1, RL, 0), .85, .2, .6, K_PRJ); if (n % 5 === 0) ln(G_R, o(n, RL, 0), o(n, RL, d0), .6, .2, .6, K_PRJ); BODY.push(...at(0, 0, 0), ...o(n, RL, 0), ...o(n + 1, RL, 0)); }
  const m = (d0 + d1) / 2; ln(G_R, at(0, b, m), at(0, 2.25 - y, m), .5, .4, .9, K_PRJ);
  const q = [[-.05, -.05], [.05, -.05], [.05, .05], [-.05, .05]].map(([s, u]) => at(s, 2.25 - y, m + u)); q.forEach((p, n) => ln(G_R, p, q[(n + 1) % 4], .5, .7, 1, K_PRJ));
  for (const e of TO[i]) ln(G_R, [x, y, z], e, .62, 0, 1, K_THR, .2);
  label("Projector " + "AB"[i], G_R, at(0, 0, m), 0, K_PRJ, i ? "left" : "right", 1);
});
const LINES = new Float32Array(L), SOLID = new Float32Array(BODY);
LABELS.forEach(l => stage.appendChild(l.e));
LABELS[0].aside = .24; LABELS[4].aside = .36;                    // two figures leave the middle of their line while a projector hangs in front of it
const ORDER = [...LABELS].sort((a, b) => (b.k === K_PRJ) - (a.k === K_PRJ));

// ---------------------------------------------------------------- shaders
const V300 = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n";
const QUAD = V300 + `out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
const r4 = a => `vec4(${a.map(x => x.toFixed(7)).join(",")})`;
const COMMON = () => `
const float EXT = ${EXT.toFixed(6)}, UA = ${UA.toFixed(6)};
const vec4 CA = ${r4(CH.A)}, CB = ${r4(CH.B)}, CC = ${r4(CH.C)}, CG = ${r4(CH.G)};      // light map charts: origin, size
uniform sampler2D uAtlas, uLight, uFilm; uniform float uOn, uBlack;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
// what a projector makes of a film colour, k: 0 = A, 1 = B, x along the wall. Second term: its black, which is not quite dark
vec3 beam(vec3 c, float k, float x){
  c = lin(c) * uOn; vec3 l = k < .5 ? GAIN_A * c : GAIN_B * c * (.66 + .98 * (1. - smoothstep(.31, .76, x)));
  l.b = max(l.b, l.g * 1.08); return max(l, 0.) + uBlack * (k < .5 ? vec3(.055, .044, .052) : vec3(.026, .020, .027));
}
// where the two projectors put their picture; walls 1 = A, 2 = B
vec3 film(float wall, vec3 p, float lod){
  float t, b, x, w;
  if (wall < 1.5) { t = 1.580 - .003 * p.z; b = .005 - .0146 * p.z; x = 1. - p.z / 4.445; w = 0.; }
  else { x = (p.x - .148) / 3.737; t = 1.539 + .0240 * x; b = .028 - .0440 * x; w = 1.; }
  float y = (p.y - b) / (t - b);
  vec2 e = smoothstep(vec2(-.0012, -.003), vec2(.0012, .003), vec2(x, y)) * smoothstep(vec2(-.0012, -.003), vec2(.0012, .003), 1. - vec2(x, y));
  float m = e.x * e.y; if (m < .001) return vec3(0.);
  vec2 q = vec2(wall < 1.5 ? min(x, .9985) * UA : UA + max(x, .0015) * (1. - UA), 1. - y);
  vec3 c = lod < 0. ? texture(uFilm, q).rgb : textureLod(uFilm, q, lod).rgb;
  return beam(c, w, x) * m;
}`;
// light and colour of the two projectors as the archive camera recorded them: fitted, row by row, to five stills of the film
let GA = [5.568, -0.057, 0.091, -1.226, 7.575, 1.198, 11.891, -19.1, 18.104],
    GB = [3.205, 0.194, 0.142, -1.526, 5.797, -0.467, 7.809, -11.199, 10.64];
const m3 = m => `mat3(${[0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => m[i].toFixed(4))})`;
const withGain = s => s.replace(/GAIN_A/g, m3(GA)).replace(/GAIN_B/g, m3(GB));
// mean colour of every sixteenth of the picture
const F_TILES = () => V300 + COMMON() + `out vec4 o; void main(){ ivec2 t = ivec2(gl_FragCoord.xy); vec3 s = vec3(0.); float a = t.x < 4 ? 0. : 1.;
  for (int i = 0; i < 10; i++) for (int j = 0; j < 8; j++) { vec2 q = (vec2(i, j) + .5) / vec2(10., 8.); float x = (float(t.x % 4) + q.x) / 4., y = (float(t.y) + q.y) / 2.;
    s += beam(textureLod(uFilm, vec2(a < .5 ? x * UA : UA + x * (1. - UA), y), 4.).rgb, a, x); }
  o = vec4(s / 80., 1.); }`;
// all indirect light of this moment
const F_LIGHT = () => V300 + `uniform sampler2D uL0, uL1, uL2, uL3, uL4, uL5, uTiles; uniform float uS[18], uWork; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec3 s = vec3(0.), a[6];
  a[0] = texelFetch(uL0, p, 0).rgb; a[1] = texelFetch(uL1, p, 0).rgb; a[2] = texelFetch(uL2, p, 0).rgb; a[3] = texelFetch(uL3, p, 0).rgb; a[4] = texelFetch(uL4, p, 0).rgb; a[5] = texelFetch(uL5, p, 0).rgb;
  for (int i = 0; i < 16; i++) { float v = a[i / 3][i % 3]; s += v * v * uS[i] * texelFetch(uTiles, ivec2(i % 8, i / 8), 0).rgb; }
  float w = a[5][1]; s += w * w * uS[16] * uWork * WORKTINT; o = vec4(s, 1.); }`;
// both walls unrolled, as bright as they are now: what floor and glass mirror
const F_PANO = () => V300 + COMMON() + `in vec2 v; out vec4 o; void main(){
  vec3 al = lin(textureLod(uAtlas, vec2(v.x, v.y * 1080. / 2112.), 1.).rgb); float w = v.x < .5 ? 1. : 2., s = fract(v.x * 2.);
  vec3 p = w < 1.5 ? vec3(0., 2.25 * (1. - v.y), EXT * (1. - s)) : vec3(EXT * s, 2.25 * (1. - v.y), 0.);
  vec4 c = w < 1.5 ? CA : CB; o = vec4(al * (texture(uLight, c.xy + c.zw * vec2(s, v.y)).rgb + film(w, p, 1.)), 1.); }`;
const V_ROOM = V300 + `layout(location=0) in vec3 p; layout(location=1) in vec4 t; layout(location=2) in vec4 c; uniform mat4 uVP; out vec3 vP; out vec4 vT; out vec3 vC; flat out ivec2 vK;
void main(){ vP = p; vT = t; vC = c.rgb; int k = int(c.a * 255. + .5); vK = ivec2(k & 15, k >> 4); gl_Position = uVP * vec4(p, 1.); }`;
const F_ROOM = n => V300 + COMMON() + `in vec3 vP; in vec4 vT; in vec3 vC; flat in ivec2 vK; uniform sampler2D uPano, uWave; uniform vec3 uEye, uLamp; uniform float uExp, uWork, uPan, uFoot; uniform vec2 uRes; out vec4 o;
const int N = ${n};
vec3 pano(vec3 h, float a, float lod){ float s = clamp((a > .5 ? h.z : h.x) / EXT, 0., .995); return textureLod(uPano, vec2(a > .5 ? .5 - .5 * s : .5 + .5 * s, clamp(1. - h.y / 2.25, .003, .997)), lod).rgb; }
vec3 ceiling(vec3 h){ return .70 * texture(uLight, CC.xy + CC.zw * clamp(h.xz / 4.7, 0., 1.)).rgb; }
// one ray through the room; where the wall ends the ceiling takes over without an edge
vec3 trace(vec3 p, vec3 r, float spread, float base){
  float tA = r.x < -1e-4 ? -p.x / r.x : 1e4, tB = r.z < -1e-4 ? -p.z / r.z : 1e4, t = min(tA, tB), y = p.y + r.y * t, a = .04 + (base + t) * spread * 1.5, k = smoothstep(2.25 - a, 2.25 + a, y);
  vec3 h = p + r * t, c = k < .999 ? pano(h, step(tA, tB), max(0., log2(1. + (base + t) * spread * uPan))) : vec3(0.);
  return k > .001 ? mix(c, ceiling(p + r * max((2.25 - p.y) / max(r.y, 1e-3), 0.)), k) : c;
}
vec3 tone(vec3 c);
void main(){
  vec3 al = lin(texture(uAtlas, vT.xy).rgb) * vC, L = texture(uLight, vT.zw).rgb, c;
  if (vK.x == 0) { c = L; if (vK.y > 0) c += film(float(vK.y), vP, -1.); c *= al; }
  else {
    vec3 v = vP - uEye; float d = length(v); v /= d;
    if (vK.x == 1) {                                                     // the painted concrete floor
      vec2 w = (texture(uWave, vP.xz * .43).rg - .5) * WAVE1 + (texture(uWave, vP.zx * 1.37 + .3).rg - .5) * WAVE2;
      vec2 hz = normalize(v.xz); vec3 s = vec3(0.); float ws = 0.;
      for (int i = 0; i < N; i++) {
        float q = (float(i) + .5) / float(N) * 2. - 1., k = ALPHA * q / sqrt(1.02 - q * q);
        vec3 h = normalize(vec3(w.x - hz.x * k, 1., w.y - hz.y * k)), r = reflect(v, h);
        float g = smoothstep(0., .05, r.y), f = 1. - max(dot(-v, h), 0.), F = .028 + .972 * f * f * f * f * f; r.y = max(r.y, .002);
        s += trace(vP, r, max(ALPHA * 1.1 * -v.y, ALPHA * 1.3 / float(N)), 0.) * F * g; ws += g;
      }
      c = al * L * mix(vec3(.60, .64, .53), vec3(.57, .58, .60), 1. - uOn) + s / max(ws, .5) * SHEEN * mix(vec3(1., 1.03, .92), vec3(1.), 1. - uOn);
    } else if (vK.x == 4) c = vec3(uWork * 30.) + al * L;                // the lamp itself
    else {
      vec3 r = vec3(v.x, v.y, -v.z); float f = 1. - abs(v.z), F = .04 + .96 * f * f * f * f * f; F = 2. * F / (1. + F);
      vec3 m = trace(vP, r, .0016, d);
      if (vK.x == 3) c = al * L + m * F * .8;
      else {                                                             // the pane; behind it the three V
        vec3 g = vP + v * ((-.24 - vP.z) / v.z); vec2 q = (vec2(g.x - 1.2, 1.4 - g.y)) / vec2(1.1, 1.4); vec3 b = vec3(0.);
        if (q.x > .11 && q.x < .885 && q.y > 0. && q.y < .955) b = lin(texture(uAtlas, vec2(2056. + 616. * q.x, 1084. + 784. * q.y) / vec2(4096., 2112.)).rgb) * texture(uLight, CG.xy + CG.zw * q).rgb;
        c = b * (1. - F) * .86 + m * F;
      }
    }
  }
  vec2 g = (gl_FragCoord.xy - uLamp.xy) / uRes.x; float r2 = dot(g, g);
  c += uLamp.z * (.0000060 / (r2 + .00006) + .03 * exp(-r2 * 260.));     // glare of the bare lamp in the lens
  c = tone(c * uExp) * smoothstep(0., uFoot, gl_FragCoord.y);
  o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.);
}
vec3 tone(vec3 c){ TONE }`;
const P_LINE = [V300 + `layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 k;
uniform mat4 uVP; uniform vec4 uFold; uniform vec3 uEye; uniform vec2 uRes; uniform float uW, uInk, uRev[10], uAl[10]; out float vD, vA, vI;
vec3 mv(vec3 p, int g){ return g == 0 ? vec3(-uFold.y * p.z + uFold.x * p.x - uFold.z, p.y, uFold.x * p.z + uFold.y * p.x) : p; }
void main(){
  int g = int(k.x), kd = int(k.w); float t = clamp((uRev[kd] - k.y) / max(k.z - k.y, 1e-3), 0., 1.); t = t * t * (3. - 2. * t);
  vec3 A = mv(a.xyz, g), B = mv(mix(a.xyz, b.xyz, t), g); A += (uEye - A) * .002; B += (uEye - B) * .002;      // just before the surface it is drawn on
  vec4 ca = uVP * vec4(A, 1.), cb = uVP * vec4(B, 1.); float n = .05;
  if (ca.w < n && cb.w < n) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (ca.w < n) ca = mix(cb, ca, (cb.w - n) / (cb.w - ca.w)); if (cb.w < n) cb = mix(ca, cb, (ca.w - n) / (ca.w - cb.w));
  vec2 sa = ca.xy / ca.w * uRes * .5, sb = cb.xy / cb.w * uRes * .5, d = sb - sa; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.);
  float hw = uW * .5 + 1.; vec2 s = mix(sa, sb, q.x) + vec2(-d.y, d.x) * q.y * hw; vD = q.y * hw; vA = mix(a.w, mix(a.w, b.w, t), q.x) * uAl[kd] * step(1e-4, t); vI = kd == 1 || kd == 7 ? uInk : 0.;
  vec4 c = mix(ca, cb, q.x); gl_Position = vec4(s / (uRes * .5) * c.w, c.zw);
}`, V300 + `in float vD, vA, vI; uniform float uW, uFoot; out vec4 o; void main(){ o = vec4(mix(vec3(.925, .902, .863), vec3(.07, .066, .062), vI), 1.) * vA * clamp(uW * .5 + .5 - abs(vD), 0., 1.) * smoothstep(0., uFoot, gl_FragCoord.y); }`];
const P_BODY = [V300 + `layout(location=0) in vec3 p; uniform mat4 uVP; void main(){ gl_Position = uVP * vec4(p, 1.); }`, V300 + `out vec4 o; void main(){ o = vec4(0., 0., 0., 1.); }`];   // what stands behind a projector is hidden by it

// ---------------------------------------------------------------- numbers of the photographic look
const LOOK = { ALPHA: ".045", WAVE1: ".022", WAVE2: ".012", SHEEN: ".55", WORKTINT: "vec3(2.3, 2.27, 2.21)", TONE: "return pow(1. - exp(-max(c, 0.)), vec3(.709));" };
const look = s => { for (const k in LOOK) s = s.replace(new RegExp("\\b" + k + "\\b", "g"), LOOK[k]); return withGain(s); };
let EXPO = 1;

// ---------------------------------------------------------------- GL
let R = null, half = true, small = false, quality = 1, inked = false, built = false;      // inked: the sheet can be drawn; built: the room as well
const pause = () => new Promise(r => visible || !window.requestIdleCallback ? setTimeout(r, 8) : requestIdleCallback(r, { timeout: 160 }));
async function programs(g, list){                                 // all sent off together, then asked for one by one: the page never waits for the compiler
  const far = gl.getExtension("KHR_parallel_shader_compile"), P = {};
  for (const k in list) {
    const q = P[k] = { p: gl.createProgram(), u: {} };
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((t, i) => { const s = gl.createShader(t); gl.shaderSource(s, list[k][i]); gl.compileShader(s); gl.attachShader(q.p, s); });
    gl.linkProgram(q.p); if (!far) await pause();
  }
  for (const k in P) {
    const q = P[k]; if (far) while (!gl.isContextLost() && !gl.getProgramParameter(q.p, far.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 12));
    if (g !== R || gl.isContextLost()) throw 0;
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw k + ": " + gl.getProgramInfoLog(q.p) + gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join(" ");
    for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name.replace("[0]", "")] = gl.getUniformLocation(q.p, a.name); }
    gl.useProgram(q.p); for (const n in UNIT) if (q.u[n]) gl.uniform1i(q.u[n], UNIT[n]);
    await pause(); if (g !== R) throw 0;
  }
  Object.assign(g.p, P);
}
const UNIT = { uAtlas: 0, uFilm: 1, uLight: 2, uPano: 3, uWave: 4, uTiles: 5, uL0: 6, uL1: 7, uL2: 8, uL3: 9, uL4: 10, uL5: 11 };
function texture(unit, min, mag, wrap){
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
  return t;
}
function target(unit, w, h, mips){
  const n = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, t = texture(unit, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR);
  gl.texStorage2D(gl.TEXTURE_2D, n, half ? gl.RGBA16F : gl.SRGB8_ALPHA8, w, h);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { t, f, w, h, unit, mips, ok };
}
const aniso = n => { const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(n, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
async function wave(g){                                          // slopes of the hand-trowelled floor: calm, tileable
  const n = 256, h = new Float32Array(n * n), T = 2 * Math.PI / n, wavesAt = 8; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, S = new Float32Array(n), C = new Float32Array(n);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.283, f = 2 + rnd() * rnd() * 15, kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f), ph = rnd() * 6.283, am = 1 / Math.max(1, Math.hypot(kx, ky)) ** 1.15;
    for (let x = 0; x < n; x++) { S[x] = Math.sin(kx * x * T); C[x] = Math.cos(kx * x * T); }
    for (let y = 0, k = 0; y < n; y++) { const c = am * Math.cos(ky * y * T + ph), d = am * Math.sin(ky * y * T + ph); for (let x = 0; x < n; x++) h[k++] += S[x] * c + C[x] * d; }
    if (i % wavesAt === wavesAt - 1) { await pause(); if (g !== R) throw 0; }
  }
  const o = new Uint8Array(n * n * 4), G = new Float32Array(n * n * 2); let m = 0;
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; G[k++] = a; G[k++] = b; m = Math.max(m, Math.abs(a), Math.abs(b)); }
  for (let i = 0; i < n * n; i++) { o[i * 4] = 127.5 + G[i * 2] / m * 127; o[i * 4 + 1] = 127.5 + G[i * 2 + 1] / m * 127; }
  const t = texture(UNIT.uWave, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D); aniso(4); return t;
}
const get = f => fetch(url(f)).then(r => { if (!r.ok) throw f + " " + r.status; return r; });
async function picture(g, f, unit, mips){                          // a strip at a time
  const im = await createImageBitmap(await (await get(f)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }); if (g !== R) throw 0; await pause();
  const w = im.width, h = im.height, step = 384, t = texture(unit, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST, mips ? gl.LINEAR : gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
  for (let y = 0; y < h; y += step) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(step, h - y), gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    await pause(); if (g !== R || gl.isContextLost()) throw 0;
  }
  im.close(); if (mips) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); aniso(8); } return t;
}
async function build(){
  const g = R = { p: {} }; inked = built = false; shown = 0;
  half = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.clearColor(0, 0, 0, 1); gl.disable(gl.CULL_FACE);
  const bytes = get("room.bin").then(r => r.arrayBuffer()); bytes.catch(() => {});
  // the sheet first
  await programs(g, { line: P_LINE, body: P_BODY });
  g.line = gl.createVertexArray(); gl.bindVertexArray(g.line);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, LINES, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
  g.body = gl.createVertexArray(); gl.bindVertexArray(g.body); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, SOLID, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  g.empty = gl.createVertexArray(); gl.bindVertexArray(null); inked = dirty = true; measure(); kick();
  // then the room
  await programs(g, { tiles: [QUAD, look(F_TILES())], light: [QUAD, look(F_LIGHT())], pano: [QUAD, look(F_PANO())], room: [V_ROOM, look(F_ROOM(small ? 9 : 15))] });
  gl.useProgram(g.p.light.p); gl.uniform1fv(g.p.light.u.uS, new Float32Array(SCALE));
  g.light = target(UNIT.uLight, LW, LH); if (!g.light.ok && half) { half = false; g.light = target(UNIT.uLight, LW, LH); }
  g.tiles = target(UNIT.uTiles, 8, 2); g.pano = target(UNIT.uPano, small ? 1024 : 2048, small ? 272 : 544, true);
  g.film = texture(UNIT.uFilm, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); gl.generateMipmap(gl.TEXTURE_2D); aniso(4); g.fw = g.fh = 0;
  await pause(); g.wave = await wave(g);
  const bin = await bytes; if (g !== R) throw 0;
  const n = bin.byteLength / 128, ix = new Uint16Array(n * 6); for (let i = 0; i < n; i++) ix.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6);
  g.room = gl.createVertexArray(); gl.bindVertexArray(g.room); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, bin, gl.STATIC_DRAW); g.count = n * 6;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, 28);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
  g.atlas = await picture(g, small ? "atlas-m.webp" : "atlas.webp", UNIT.uAtlas, true);
  for (let i = 0; i < 6; i++) await picture(g, `l${i}.webp`, UNIT.uL0 + i);
  built = mixDirty = dirty = true; newFrame = hasFrame; kick(); if (close) fetchFilm();
}
function upload(src, w, h){
  gl.activeTexture(gl.TEXTURE0 + UNIT.uFilm); gl.bindTexture(gl.TEXTURE_2D, R.film);
  if (w !== R.fw || h !== R.fh) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); R.fw = w; R.fh = h; }
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.generateMipmap(gl.TEXTURE_2D); mixDirty = true;
}
let mixDirty = true;
function mixLight(){                                             // film -> 16 colours -> light of the room -> walls as the floor sees them
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(R.empty);
  const pass = (q, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); gl.useProgram(q.p); if (q.u.uOn) gl.uniform1f(q.u.uOn, on); if (q.u.uBlack) gl.uniform1f(q.u.uBlack, proj); if (q.u.uWork) gl.uniform1f(q.u.uWork, work); gl.drawArrays(gl.TRIANGLES, 0, 3); if (t.mips) { gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); } };
  pass(R.p.tiles, R.tiles); pass(R.p.light, R.light); pass(R.p.pano, R.pano); mixDirty = false;
}

// ---------------------------------------------------------------- camera
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };   // rests at both ends
// exact critically damped spring; tau: time constant
const spring = (tau, x = 0) => ({ x, v: 0, to(t, dt, tc = tau){ const w = 2 / tc, e = Math.exp(-w * dt), d = this.x - t, j = (this.v + w * d) * dt; this.v = (this.v - w * j) * e; this.x = t + (d + j) * e; return this.x; } });
const D2R = Math.PI / 180, PIV = [1, 1];
// where one stands at the end: in a wide window the photographer's place and lens; in a tall one nearer to the corner, the door beside it
const WIDE = { e: [3.80, .73, 4.45], y: 39.2, x: -1.7, lens: 1.62, reach: 21 }, TALL = { e: [2.45, .80, 2.75], y: 34, x: -1.5, lens: 2.2, reach: 28 };
const upright = matchMedia("(max-aspect-ratio: 4/5)");
let cw = 0, ch = 0, W = 1, H = 1, dpr = 1, pinH = 1, lead = 0, tall = false, narrow = false, edge = 0, ST = WIDE;
// the whole room from outside, a longer lens; distance and centre are found so that room, projectors, measures and names stand in the column
const OV = { y: 41 * D2R, e: -16 * D2R, fx: 4, c: [1.6, 1, 1.6], d: 13 };
const axes = (y, e) => { const sy = Math.sin(y), cy = Math.cos(y), se = Math.sin(e), ce = Math.cos(e); return { f: [-sy * ce, se, -cy * ce], r: [cy, 0, -sy], u: [sy * se, ce, cy * se] }; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ALL = [[0, 0, Z1], [0, OY, Z1], [0, OY + .1, 0], [X1, OY, 0], [X1, 0, 0], [0, 0, SZ], [0, HA, SZ], ...PJ.map(([x, y, z], i) => i ? [x, y - .05, z + .31] : [x + .31, y - .05, z])];
function fit(pts, y, e, fx, mx, my){                             // centre and distance that hold these points inside the margins (px)
  const b = axes(y, e), tx = (1 - 2 * mx / cw) / fx, ty = (1 - 2 * my / ch) / fx * ch / cw; let c = [1, 1, 1], d = 9;
  for (let n = 0; n < 12; n++) {
    d = 0; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const Q = pts.map(p => { const q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return [dot(q, b.r), dot(q, b.u), dot(q, b.f)]; });
    for (const q of Q) d = Math.max(d, Math.abs(q[0]) / tx - q[2], Math.abs(q[1]) / ty - q[2]);
    for (const q of Q) { const w = d + q[2], x = q[0] / w, h = q[1] / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, h); y1 = Math.max(y1, h); }
    const X = (x0 + x1) / 2 * d, Y = (y0 + y1) / 2 * d; c = c.map((v, i) => v + b.r[i] * X + b.u[i] * Y);
  }
  return { c, d };
}
function layout(){
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1, col = guide.clientWidth || w, own = devicePixelRatio || 1, most = coarse ? 1.3e6 : 5.2e6;   // smoothed on coarse screens, within what the machine can paint
  const d = Math.min(own < 1.5 ? 1.5 : Math.min(own, 2), Math.sqrt(most / (w * h))) * quality;
  pinH = pin.clientHeight || 1; tall = upright.matches; WHEN = tall ? COURSE.tall : COURSE.wide; lead = pinH * (tall ? .80 : .45);
  if (w === cw && h === ch && d === dpr) return;
  cw = w; ch = h; dpr = d; W = Math.round(w * d); H = Math.round(h * d); canvas.width = W; canvas.height = H; dirty = true;
  const a = cw / ch, t = clamp((1.3 - a) / .8, 0, 1), m = (p, q) => mix(p, q, t * t * (3 - 2 * t)); edge = (cw - col) / 2;
  ST = { e: WIDE.e.map((v, i) => m(v, TALL.e[i])), y: m(WIDE.y, TALL.y) * D2R, x: m(WIDE.x, TALL.x) * D2R, lens: Math.min(m(WIDE.lens, TALL.lens), 3.4 / a), reach: m(WIDE.reach, TALL.reach) * D2R };
  narrow = cw < 560; const o = smooth(1.2, .8, a); OV.e = mix(-16, -57, o) * D2R; OV.y = mix(41, 44, o) * D2R;      // in an upright window one looks from higher up: the projectors stand clear of the walls
  Object.assign(OV, fit(narrow ? ALL : [...ALL, [5.42, 1.88, 1.74]], OV.y, OV.e, OV.fx, edge, ch * .13)); LABELS.forEach(l => { l.w = l.e.offsetWidth - 6; });
}
const high = () => tall ? .16 : .30;
const span = ([a, b], x) => smooth(a, b, x), walked = () => clamp((p - WHEN.walk[0]) / (WHEN.walk[1] - WHEN.walk[0]), 0, 1);
function view(){
  const k1 = span(WHEN.rise, p), k2 = span(WHEN.walk, p), a = cw / ch, fold = 1 - span(WHEN.fold, p);
  // flat: the whole sheet from the front; standing: the room as a whole; then where the photographer stood, some steps to either side
  const mv = k1, th = turn.x * ST.reach, c = Math.cos(th), s = Math.sin(th), dx = ST.e[0] - PIV[0] + side.x * .24 + near.x * .62, dz = ST.e[2] - PIV[1] - side.x * .19 + near.x * .78;
  const R3 = [PIV[0] + c * dx + s * dz, ST.e[1] + rise.x, PIV[1] - s * dx + c * dz], yaw = ST.y + th * .8, pi = ST.x - rise.x * .13;
  const y = mix(OV.y * k1 + (th * .7 + side.x * 5 * D2R) * mv, yaw, k2), e = mix(OV.e * k1 - rise.x * .7 * mv, pi, k2), b = axes(y, e), S = axes(yaw, pi);
  // one movement: while it folds the camera holds the sheet at the width of the column, then the whole room; from there it goes in at an even pace
  let C = OV; const lens = mix(1.62, OV.fx, k1), k = span(WHEN.whole, p);
  if (k < 1) { const cf = Math.cos(fold * Math.PI / 2), sf = Math.sin(fold * Math.PI / 2), A = z => [X0 * fold - sf * z, cf * z], q = fit([...[0, Z1].flatMap(z => [0, HA].map(h => [A(z)[0], h, A(z)[1]])), [X1, 0, 0], [X1, HB, 0]], OV.y * k1, OV.e * k1, lens, edge, 20);
    C = { d: Math.exp(mix(Math.log(q.d), Math.log(OV.d), k)), c: q.c.map((v, i) => mix(v, OV.c[i], k)) }; }
  const d3 = Math.hypot(ST.e[0], ST.e[2]) * .72, d = Math.exp(mix(Math.log(C.d * (1 + near.x * .35)), Math.log(d3), k2)), at = i => mix(C.c[i], R3[i] + S.f[i] * d3, k2);
  const eye = [0, 1, 2].map(i => at(i) - b.f[i] * d), { r, u, f } = b, fx = mix(lens, ST.lens, k2), fy = fx * a, n = .05, z = 40;
  const A = (z + n) / (n - z), B = 2 * z * n / (n - z), q = [-dot(r, eye), -dot(u, eye), dot(f, eye)];
  const up = 1 - 2 * mix(mix(high(), .5, span(WHEN.whole, p)), .5, k2);      // the flat sheet stands higher, nearer to what is above it
  return { eye, fold, vp: new Float32Array([fx * r[0], fy * u[0] + up * f[0], -A * f[0], f[0], fx * r[1], fy * u[1] + up * f[1], -A * f[1], f[1], fx * r[2], fy * u[2] + up * f[2], -A * f[2], f[2], fx * q[0], fy * q[1] - up * q[2], A * q[2] + B, -q[2]]) };
}

// ---------------------------------------------------------------- state
let raf = 0, visible = false, lost = false, dirty = true, hasFrame = false, newFrame = false, asked = false, playing = false, limit = .0215, eyeB = null;
let p = reduce ? 1 : 0, on = 0, work = 0, proj = 0, drawn = reduce ? 1 : 0, seen = reduce, shown = 0, clock = 0, lastT = 0, slow = 0, drag = null, alive = false;
const sP = spring(.16), sOn = spring(.5), sWork = spring(.4), sRoom = spring(.35), idle = spring(3, reduce ? 0 : 1);
// the viewpoint follows hand and head at once (70 ms); only when they come or go it is taken over softly
const QUICK = .07, SOFT = .30, turn = spring(QUICK), side = spring(QUICK), rise = spring(QUICK), near = spring(QUICK), drift = spring(.55);
let tTurn = 0, tSide = 0, tRise = 0, letGo = -1, grip = 1, glide = 0, wasLive = false;
function progress(){ if (reduce) return 1; const r = section.getBoundingClientRect(); return clamp((lead - r.top) / Math.max(lead + r.height - pinH, 1), 0, 1); }
function step(dt, pT){                                           // true while anything moves
  clock += dt; p = reduce ? 1 : clamp(sP.to(pT, dt), 0, 1);
  if (seen && inked && drawn < 1) drawn = Math.min(1, Math.max(drawn + dt / 1.9, smooth(0, WHEN.fold[1], p)));
  const w0 = work, o0 = on, j0 = proj, want = p > WHEN.film[0] - .02 || (playing && p > WHEN.film[0] - .06);
  if (want !== playing) { playing = want; if (playing && hasFrame && !reduce) { try { if (on < .02 && !refused) video.currentTime = BRIGHT; } catch (e) {} play(); } else if (!playing && !video.paused) video.pause(); }
  const film = hasFrame ? 1 : 0, w = walked(), there = sRoom.to(built ? 1 : 0, dt);             // the work light stays on until there is a film to replace it
  work = clamp(sWork.to(reduce ? 1 - film : smooth(.26, .9, w) * (1 - span(WHEN.out, p) * film), dt), 0, 1);
  on = clamp(sOn.to(hasFrame ? (reduce ? 1 : span(WHEN.film, p)) : 0, dt), 0, 1); if (reduce) on = hasFrame ? 1 : 0;
  proj = reduce ? 1 : span(WHEN.warm, p);
  const roof = (reduce ? 1 : w < .1 ? 0 : 1 - smooth(1.75, 2.2, view().eye[1])) * there; work = Math.min(work, roof); on = Math.min(on, roof); proj = Math.min(proj, there);      // from outside the room is a drawing, however fast one scrolls back
  const light = Math.abs(w0 - work) + Math.abs(o0 - on) + Math.abs(j0 - proj) > 2e-5; if (light) mixDirty = true;
  // slower than a breath, never the same twice; it rests while the hand is there
  if (letGo >= 0 && !drag && (letGo += dt) > 3) tTurn *= Math.exp(-dt / 2.2 * Math.min(1, (letGo - 3) / 2));      // after a finger the visitor strolls back to where the photographer stood
  if (glide) { tTurn = clamp(tTurn + glide * dt, -1, 1); glide *= Math.exp(-dt / .28); if (Math.abs(glide) < .002) glide = 0; }
  const E = window.Eye, live = !!(E && E.live);                   // the visitor's own head, if the camera was switched on, moves the same viewpoint
  if (live !== wasLive) { wasLive = live; grip = 0; }
  const tc = mix(SOFT, QUICK, grip = Math.min(1, grip + dt / .45)), i = idle.to(reduce || drag ? 0 : 1, dt) * smooth(WHEN.plan[0], WHEN.plan[1] + .06, p), was = [turn.x, near.x, side.x, rise.x];
  drift.to(i * (coarse ? 2 : 1) * (.10 * Math.sin(clock * .231) + .05 * Math.sin(clock * .143 + 1.3)), dt);
  turn.to(clamp(tTurn, -1, 1) + drift.x, dt, tc);
  near.to(live ? clamp(E.z - 1, -.4, .4) * .8 : 0, dt, tc);
  side.to(live ? clamp(E.x * 3.2, -1.6, 1.6) : tSide, dt, tc); rise.to((live ? clamp(E.y * .34, -.16, .16) : tRise) + i * .012 * Math.sin(clock * .187 + .6), dt, tc);
  const seenMove = span(WHEN.rise, p) > 0 && Math.abs(turn.x - was[0]) + Math.abs(near.x - was[1]) + Math.abs(side.x - was[2]) + Math.abs(rise.x - was[3]) > 1e-6;
  return light || seenMove || (seen && drawn < 1) || Math.abs(sP.x - pT) + Math.abs(sP.v) > 1e-5 || (built && there < .999);
}
function draw3d(v){
  const room = Math.max(work, proj), foot = H * .17;
  if (built && (room > .0005 || !shown)) {
    const q = R.p.room; gl.viewport(0, 0, shown ? W : 1, shown ? H : 1);        // the first time out of sight, one pixel wide: the machine makes its preparations before the light comes
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.useProgram(q.p); gl.bindVertexArray(R.room);
    gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform3fv(q.u.uEye, v.eye); gl.uniform1f(q.u.uOn, on); gl.uniform1f(q.u.uBlack, proj); gl.uniform1f(q.u.uWork, work); gl.uniform1f(q.u.uExp, EXPO); gl.uniform2f(q.u.uRes, W, H); gl.uniform1f(q.u.uPan, R.pano.w / 2 / EXT); gl.uniform1f(q.u.uFoot, foot);
    const m = v.vp, x = .20, y = 1.79, z = .83, w = m[3] * x + m[7] * y + m[11] * z + m[15]; gl.uniform3f(q.u.uLamp, ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * W, ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5 + .5) * H, work);
    gl.drawElements(gl.TRIANGLES, R.count, gl.UNSIGNED_SHORT, 0); if (!shown) { shown = 1; gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
  } else gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.viewport(0, 0, W, H);
  // the drawing: lies over everything, its measures stay on the lit walls in dark ink and step back when the film plays
  const w = walked(), back = 1 - smooth(0, .9, on), dims = clamp((drawn - .5) * 2, 0, 1), flat = 1 - smooth(WHEN.fold[0], WHEN.fold[0] + .08, p), plan = 1 - smooth(.02, .4, w), lines = 1 - smooth(.5, .95, w) * sRoom.x;
  REV.set([drawn, dims, dims, span(WHEN.plan, p), smooth(WHEN.fold[1] - .13, WHEN.fold[1] + .02, p), span(WHEN.hang, p), span(WHEN.edge, p), dims, span(WHEN.plan, p), dims]);
  AL.set([lines, narrow ? Math.max(flat, smooth(.72, 1, w)) * back : back, flat, plan, 1 - smooth(.27, .8, w), 1 - smooth(.36, .77, w), (1 - work) * mix(mix(1, .8, smooth(.27, .8, w)), .22, on), narrow ? 0 : back, narrow ? 0 : plan, edge < 84 ? 0 : flat]);
  ink = smooth(.12, .5, work);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  if (AL[K_PRJ] > .004 && REV[K_PRJ] > .02) { const q = R.p.body; gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.useProgram(q.p); gl.bindVertexArray(R.body); gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.drawArrays(gl.TRIANGLES, 0, SOLID.length / 3); gl.disable(gl.POLYGON_OFFSET_FILL); }
  if (Math.max(...AL) > .002) {
    const q = R.p.line, f = v.fold * Math.PI / 2; gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(q.p); gl.bindVertexArray(R.line);
    gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform3fv(q.u.uEye, v.eye); gl.uniform4f(q.u.uFold, Math.cos(f), Math.sin(f), -X0 * v.fold, 0); gl.uniform2f(q.u.uRes, W, H); gl.uniform1f(q.u.uW, Math.max(1, dpr * .95)); gl.uniform1f(q.u.uInk, ink); gl.uniform1f(q.u.uFoot, foot);
    gl.uniform1fv(q.u.uRev, REV); gl.uniform1fv(q.u.uAl, AL); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LINES.length / 12); gl.depthMask(true);
  }
}
const REV = new Float32Array(10), AL = new Float32Array(10); let ink = 0;
function figures(v){                                             // the numbers and names, set by the page itself so that they stay sharp
  const f = v.fold * Math.PI / 2, cf = Math.cos(f), sf = Math.sin(f), m = v.vp, col = `rgb(${[143, 135, 123].map((c, i) => Math.round(mix(c, [24, 22, 20][i], ink))).join()})`;
  const pr = (g, p) => { const x = g === G_A ? -sf * p[2] + cf * p[0] + X0 * v.fold : p[0], z = g === G_A ? cf * p[2] + sf * p[0] : p[2], y = p[1]; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15]]; };
  const H2 = 6, G = narrow ? 5 : 10, busy = [], w = walked(), aside = smooth(WHEN.hang[0], WHEN.hang[1], p) * (1 - smooth(0, .55, w));
  for (const l of ORDER) {
    let o = (l.m || !narrow) ? (l.k === K_PRJ ? smooth(WHEN.hang[1] - .02, WHEN.hang[1] + .04, p) * (1 - smooth(.04, .4, w)) : AL[l.k] * smooth(.55, 1, REV[l.k])) : 0, x = 0, y = 0;
    if (o > .004) {
      let a = pr(l.g, l.a), b = l.b ? pr(l.g, l.b) : a;
      if (a[2] < .06 && b[2] < .06) o = 0;
      else {
        if (a[2] < .06) a = a.map((c, i) => mix(b[i], c, (b[2] - .06) / (b[2] - a[2]))); if (b[2] < .06) b = b.map((c, i) => mix(a[i], c, (a[2] - .06) / (a[2] - b[2])));
        const X = q => (q[0] / q[2] * .5 + .5) * cw, Y = q => (.5 - q[1] / q[2] * .5) * ch, x0 = X(a), y0 = Y(a), ex = X(b) - x0, ey = Y(b) - y0; let t0 = 0, t1 = 1;
        if (l.b) for (const [p, d, hi] of [[x0, ex, cw], [y0, ey, ch]]) { if (Math.abs(d) < 1e-3) { if (p < 0 || p > hi) t1 = -1; } else { const u = -p / d, w = (hi - p) / d; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); } }
        const t = mix(t0, t1, l.aside ? mix(.5, l.aside, aside) : .5), len = Math.max(0, t1 - t0) * Math.hypot(ex, ey), hw = l.w / 2; x = x0 + ex * t; y = y0 + ey * t;
        if (l.at === "on") { o *= smooth(l.w + 6, l.w + 22, len); y -= H2 + 5 + Math.min(Math.abs(ey / (Math.abs(ex) + 1e-3)), .7) * hw; }
        else if (l.at === "in") o *= smooth(l.w + 4, l.w + 14, len) * (1 - smooth(0, .12, work));          // in the lit room there is a pane behind it: the figure steps beside the door
        else if (l.at === "beside") { o *= smooth(.35, .8, work); x += hw + 10; }
        else if (l.at === "side") { o *= smooth(9, 15, len + (l.w < 22 ? 4 : 0)); x += hw + 8 + Math.abs(ex) * (t1 - t0) / 2; }
        else if (l.at === "before") { o *= smooth(9, 15, len); x -= hw + 8 + Math.abs(ex) / 2; }
        else if (l.at === "under") y += H2 + 7;
        else if (l.at === "at") x += hw;
        else if (narrow) y += H2 + 6 + m[5] * .19 / a[2] * ch * .5;
        else { const s = l.at === "left" ? -1 : 1, r = Math.abs(m[0] * .22 / a[2]) * cw * .5; x += s * (hw + 9 + r); }
        if (l.k === K_PRJ) { x = clamp(x, G + hw, cw - G - hw); if (y < G || y > ch - G) o = 0; busy.push([x, y, hw, H2, o], [x0, y0, Math.abs(m[0] * .24 / a[2]) * cw * .5, m[5] * .12 / a[2] * ch * .5, o]); }
        else if (l.k === K_DIM || l.k === K_FINE) for (const q of busy) o *= 1 - q[4] * (1 - smooth(1, 9, Math.max(Math.abs(x - q[0]) - hw - q[2], Math.abs(y - q[1]) - H2 - q[3])));      // a projector passing in front has the word
        const out = Math.max(G + hw - x, x - (cw - G - hw), G + H2 - y, y - (ch - G - H2));       // never cut by the edge of the picture
        if (l.k !== K_PRJ) o *= 1 - smooth(-2, 8, out);
      }
    }
    if (o < .004) o = 0; if (o !== l.o) { l.e.style.opacity = o.toFixed(3); l.o = o; } if (!o) continue;
    const c = (l.k === K_DIM || l.k === K_FINE ? col : "") + (work + proj < .002 ? "|#000" : "|"); if (c !== l.c) { [l.e.style.color, l.e.style.background] = c.split("|"); l.c = c; }
    const sn = Math.min(devicePixelRatio || 1, 3), T = `translate(${Math.round((x - l.w / 2) * sn) / sn}px,${Math.round((y - H2) * sn) / sn}px)`; if (T !== l.T) { l.e.style.transform = T; l.T = T; }
  }
}
function render(){
  if (lost || dead || !inked) return;
  if (built) { if (newFrame) { upload(video, video.videoWidth, video.videoHeight); newFrame = false; } if (mixDirty) mixLight(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); const v = view(); draw3d(v); figures(v); dirty = false;
}

// ---------------------------------------------------------------- loop
const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
let pT = 0;                                                      // read once per scroll event, not in the loop
const measure = () => { pinH = pin.clientHeight || 1; pT = progress(); if (!seen && inked) { const r = section.getBoundingClientRect(); seen = innerHeight - r.top > ch * high() + 30; } };
function frame(t){
  raf = 0; if (!visible || dead) return;
  const raw = (t - lastT) / 1000, dt = clamp(raw, 0, 1 / 30); lastT = t;
  // some browsers keep quiet about the frames of a film that is itself not visible: then its clock is asked instead
  if (hasFrame && !video.paused && (!RVFC || t - told > 300) && video.currentTime !== asOf) { asOf = video.currentTime; newFrame = true; }
  const moves = step(dt, pT), film = newFrame && on > .0005; alive = moves || dirty || film || !!drag || (built && !shown);
  if (alive) {
    render();
    // a machine that cannot keep up gets fewer pixels, never fewer frames
    if (raw < .1) { slow = slow * .97 + (raw > limit ? .03 : 0); if (slow > .8 && quality > .55) { quality *= .88; slow = .3; layout(); } }
  }
  const on_ = p > WHEN.plan[0] - .04 && inked; if (eyeB && on_ !== eyeB.on) { eyeB.on = on_; eyeB.classList.toggle("on", on_); }
  if (alive || playing || !settled()) raf = requestAnimationFrame(frame);
}
const settled = () => reduce || p < WHEN.plan[0];                     // beyond that the picture breathes: the loop goes on
function kick(){ if (raf || !visible || dead || lost) return; lastT = performance.now(); raf = requestAnimationFrame(frame); }
// the display's own pace, measured before anything is drawn (30 a second in low power mode is not a slow machine)
{ let last = 0; const gaps = []; requestAnimationFrame(function pace(t){ if (last) gaps.push((t - last) / 1000); last = t;
  if (gaps.length < 40) return requestAnimationFrame(pace); gaps.sort((a, b) => a - b); limit = Math.max(.0215, Math.min(gaps[10], .034) * 1.35); }); }
function start(){ if (!visible || dead) return; measure(); if (Math.abs(pT - p) > .5) { sP.x = pT; sP.v = 0; } if (playing && hasFrame && !reduce) play(); dirty = true; kick(); }
function stop(){ cancelAnimationFrame(raf); raf = 0; if (!video.paused) video.pause(); }
addEventListener("scroll", () => { if (!visible) return; measure(); kick(); }, { passive: true });

// ---------------------------------------------------------------- hand
stage.addEventListener("pointerdown", e => { if (e.button || (e.pointerType !== "mouse" && !e.isPrimary)) return; letGo = -1; glide = 0; drag = { id: e.pointerId, x: e.clientX, t: tTurn, vx: 0, at: performance.now() }; try { stage.setPointerCapture(e.pointerId); } catch (_) {} stage.classList.add("drag"); });
stage.addEventListener("pointermove", e => {
  if (drag && e.pointerId === drag.id) {
    const q = drag.t - (e.clientX - drag.x) / Math.min(cw, 1100) * 2.4, n = performance.now(), was = tTurn;
    tTurn = Math.abs(q) > .8 ? Math.sign(q) * (.8 + .2 * Math.tanh((Math.abs(q) - .8) / .2)) : q;       // the walk softens at its ends
    drag.vx = mix(drag.vx, (tTurn - was) / Math.max((n - drag.at) / 1000, .008), .3); drag.at = n;
  } else if (e.pointerType === "mouse" && !reduce) { tSide = clamp(e.offsetX / cw * 2 - 1, -1, 1); tRise = clamp(.5 - e.offsetY / ch, -.5, .5) * .13; }
  kick();
});
const up = e => { if (!drag || e.pointerId !== drag.id) return; if (e.type === "pointerup" && performance.now() - drag.at < 90) glide = clamp(drag.vx, -1.6, 1.6); drag = null; if (e.pointerType !== "mouse") letGo = 0; stage.classList.remove("drag"); };
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(n, up);
stage.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && !drag) grip = 0; });
stage.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { tSide = 0; tRise = 0; grip = 0; kick(); } });
stage.addEventListener("dragstart", e => e.preventDefault());
stage.addEventListener("keydown", e => { const s = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (!s) return; e.preventDefault(); grip = glide = 0; tTurn = clamp(tTurn + s * .22, -1, 1); kick(); });

// ---------------------------------------------------------------- assets
function onFrame(){ newFrame = true; told = performance.now(); video.requestVideoFrameCallback(onFrame); kick(); }
// a phone may refuse to start a film by itself (low power mode): the first touch anywhere starts it, a still frame stands in until then
let refused = false, told = 0, asOf = -1;
function play(){
  const q = video.play();
  if (q && q.catch) q.catch(e => {
    if (!e || e.name !== "NotAllowedError" || refused) return;
    refused = true;
    if (!hasFrame) { const f = () => { if (!hasFrame) video.currentTime = 23.3; }; video.readyState ? f() : video.addEventListener("loadedmetadata", f, { once: true }); }
    const again = () => { ["touchend", "click"].forEach(n => removeEventListener(n, again, true)); refused = false; if (playing && visible) play(); };
    ["touchend", "click"].forEach(n => addEventListener(n, again, { capture: true, passive: true }));
  });
}
async function load(){
  if (asked || dead) return; asked = true; layout();
  small = phone || cw * dpr < 1200; await build();
}
let close = false;                                                // one is on the way here: now the film, too
function fetchFilm(){                                            // once; the first picture is the one the room lights up with
  if (video.src || reduce && hasFrame) return; video.src = url(small ? "film-m.mp4" : "film.mp4"); video.preload = "auto";
  const first = reduce ? 23.3 : BRIGHT; let there = false;
  const go = () => {
    if (hasFrame || video.readyState < 2) return; if (!there) { there = true; if (Math.abs(video.currentTime - first) > .5) { video.currentTime = first; return; } }
    if (video.seeking) return;
    hasFrame = true; newFrame = mixDirty = dirty = true; if (playing && visible && !reduce) play(); else video.pause(); kick();
  };
  if (RVFC) video.requestVideoFrameCallback(onFrame);
  video.addEventListener("loadedmetadata", () => { video.currentTime = first; }, { once: true });
  ["loadeddata", "playing", "seeked"].forEach(n => video.addEventListener(n, go));
  video.load(); if (!reduce) play();                             // iOS fetches no picture before a film is asked to play
}
const fail = e => { if (lost || gl.isContextLost()) return; if (e) console.warn("VVV:", e); R = null; fallback(); };

// ---------------------------------------------------------------- boot
let under = null;                                                // the photograph stands in while the browser keeps the context away
function cover(v){ canvas.style.visibility = v ? "hidden" : ""; if (under) under.remove(); under = null; if (v && POSTER) { under = el("img", "v2-img"); under.alt = ""; under.src = POSTER; stage.prepend(under); } }
if (!gl) { fallback(); return; }
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; R = null; inked = built = false; sRoom.x = sRoom.v = 0; setTimeout(() => { if (lost) cover(true); }, 600); });
canvas.addEventListener("webglcontextrestored", () => { lost = false; cover(false); if (asked) build().catch(fail); });
new ResizeObserver(() => { if (dead) return; layout(); measure(); if (visible) { step(0, pT); render(); kick(); } }).observe(stage);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "1400px 0px", () => load().catch(fail)); ahead(section, "900px 0px", () => { close = true; if (built) fetchFilm(); }, "film");
new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; visible ? start() : stop(); }).observe(stage);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { LABELS.forEach(l => { l.w = l.e.offsetWidth - 6; }); dirty = true; kick(); });
if (window.Eye && window.Eye.attach) { window.Eye.attach(section); eyeB = section.querySelector(".eye-b"); if (eyeB && eyeB.parentElement === section) pin.appendChild(eyeB); }      // the switch: the first line under the picture, at the column's edge
})();
