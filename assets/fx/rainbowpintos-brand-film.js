/*
  RainbowPintos Media Brand Film "ILLUSION" — section fx: a rainbow (Benton) hologram of a real still life

  Made the way such holograms are made. A still life modelled in full (bottle with glass walls and spirit, cupcake, roses,
  blocks, glass ball, cloths; content/fx/rainbowpintos-brand-film/_src/lf) was "exposed" from 96 eye positions along a
  horizontal slit with an off-axis camera, in Cycles, so that the plate never moves: a horizontal light field with true
  refraction and true highlights. Nothing is cut out or invented here; the browser only reconstructs the light.

    sideways   the ray from the eye through every column of the plate is followed back to the slit and gives the view;
               neighbouring views are registered by the rendered depth before they are mixed, so there is no ghosting
    up/down    the slit sends another wavelength to the eye: the picture keeps its perspective and travels through the
               spectrum; things off the plate drift and blur a little along the spectrum, as in the real thing
    distance   the rays through the plate converge differently: the perspective changes, the sheet stays where it is
  Checked against the film (seconds 49-59 of the original): a nearly square sheet of film, green at its upper and cyan to
  blue at its lower edge, grey-green haze where nothing is diffracted, the lit band leaving the sheet over a quarter of its
  height when it is turned out of the light, very fine grain; the colours follow the film camera, not a colour chart.
  The eye is window.Eye (camera, web/eye.js) while it sees somebody, otherwise pointer, tilt or a slow sway.

  Assets: views.mp4 (1152 x 1152, 96 frames, luminance, square-root curve), views-s.mp4 (the same at 832 x 832, for the plate
  of a phone), depth.mp4 (576 x 576, same frames, z / (D - z)), still.webp (without WebGL). Decoded once into texture arrays (WebCodecs; seeking a <video> otherwise).
  Raw WebGL2, no dependencies.   Markup: <section class="fx" id="fx">
*/
(() => {
"use strict";
const section = document.getElementById("fx") || document.querySelector("section.fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";
const SCRIPT = document.currentScript && document.currentScript.src;
const BASE = section.dataset.fxBase || (SCRIPT ? new URL("rainbowpintos-brand-film/", SCRIPT).href : "");
const V = "?v=7";

// ---- the light field (written by _src/lf/pack.py)
const N = 96, VW = 1152, VH = 1152, VS_ = 832, DW = 576;       // views, picture (and the small one) and depth size
const D = 2.3, E_MAX = .948, ASPECT = VH / VW;                // slit distance and half length in plate widths
const S_RANGE = [-.24, .14];                                  // z / (D - z) of depth.mp4, 0..1
const LAM0 = 503, KNM = 10;                                   // wavelength at the design height, nm per degree upwards
const V_UP = 12.5, V_DOWN = 4.8;                                // degrees of height that stay inside the spectrum
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer:coarse)").matches;
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

const style = document.createElement("style");
style.textContent = `
#fx.fx{touch-action:pan-y;-webkit-user-select:none;user-select:none}
#fx .fx-cv,#fx .fx-img{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx .fx-img{object-fit:contain;padding:4vmin;box-sizing:border-box}
#fx .fx-wait{padding:0;opacity:0;transition:opacity 1.2s ease;pointer-events:none}
@media (max-width:900px),(pointer:coarse) and (max-height:520px){#fx.fx{height:98vw;height:min(98vw,100svh - 56px);min-height:0}}
@media (pointer:coarse){#fx .eye-b::after{content:"";position:absolute;inset:-8px -10px}}
`;
section.appendChild(style);
let dead = false, waiting = null, still = null;
// a slow line: the still lies in the plate's place until the light field has come, then it gives way to the same picture, alive. It is fetched first, so that it is there when the plate comes into view
const first = () => still || (still = new Promise(r => { const i = new Image(); i.fetchPriority = "high"; i.onload = i.onerror = () => r(i); i.src = BASE + "still.webp" + V; }));
function wait() {
  if (waiting || ready || dead || lost) return; const i = waiting = document.createElement("img"); i.className = "fx-img fx-wait"; i.alt = ""; lay(i); canvas.after(i);
  first().then(p => { if (waiting !== i) return; i.onload = () => requestAnimationFrame(() => { if (waiting === i) i.style.opacity = 1; }); i.src = p.src; });
}
function lay(i) { const s = 1.0256;                             // still.webp is the view from the middle, with a little of the dark around the plate
  Object.assign(i.style, { inset: "auto", width: 2 * plate.hw / dpr * s + "px", height: 2 * plate.hh / dpr * s + "px", left: (plate.x - plate.hw * s) / dpr + "px", top: ch - (plate.y + plate.hh * s) / dpr + "px" }); }
function fallback() {
  dead = true; section.querySelectorAll(".fx-cv,.fx-wait,.eye-b").forEach(n => n.remove());
  if (section.querySelector(".fx-img")) return;
  const i = document.createElement("img"); i.className = "fx-img"; i.alt = ""; i.decoding = "async"; i.loading = "lazy"; i.src = BASE + "still.webp" + V; section.appendChild(i);
}
const canvas = document.createElement("canvas"); canvas.className = "fx-cv"; canvas.setAttribute("aria-hidden", "true"); section.appendChild(canvas);
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
if (!gl) { fallback(); return; }

// ------------------------------------------------------------------------------------------------ shaders
const VS = `#version 300 es
in vec2 p; out vec2 q; void main(){ q = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FS_COPY = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D uT; uniform vec2 uW;       // uW: one texel of the layer, for depth only: near things are laid down one texel wider, so that their soft rim goes with them and not with the ground
void main(){
  if (uW.x == 0.) { o = vec4(texture(uT, q).r, 0., 0., 1.); return; }
  ivec2 z = textureSize(uT, 0); float a = 0.; for (int i = 0; i < 9; i++) a = max(a, texelFetch(uT, clamp(ivec2((q + (vec2(i % 3, i / 3) - 1.) * uW) * vec2(z)), ivec2(0), z - 1), 0).r);
  o = vec4(a, 0., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
out vec4 o;
uniform vec4 uPlate;                    // centre and half size of the plate, device px
uniform vec3 uEye;                      // x in plate widths, height in degrees, D / distance
uniform vec4 uP;                        // px ratio, light, time, texels across a view
uniform sampler2DArray uV, uS;
const float D = ${D.toFixed(3)}, EM = ${E_MAX.toFixed(4)}, N = ${N}., AS = ${ASPECT.toFixed(6)};
const vec2 SR = vec2(${S_RANGE.map(v => v.toFixed(4)).join(",")});
const float LAM0 = ${LAM0.toFixed(1)}, KNM = ${KNM.toFixed(2)};

uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h21(vec2 c, uint seed){ uvec2 u = uvec2(ivec2(c) + 65536); return float(pcg(u.x + pcg(u.y + pcg(seed)))) * (1. / 4294967295.); }

// wavelength → linear sRGB as the camera of the film records it (fitted to its frames): three broad, overlapping sensitivities
float g(float x, float mu, float a){ float t = (x - mu) / a; return exp(-.5 * t * t); }
vec3 spectral(float l){ vec3 c = vec3(g(l, 605., 29.) + .10 * g(l, 415., 16.), g(l, 532., 38.), g(l, 458., 32.)); return c / max(c.r, max(c.g, c.b)); }
float eff(float l){ return smoothstep(424., 458., l) * (1. - smoothstep(634., 668., l)); }      // where the lamp and the emulsion have light to give

vec2 uv(vec2 p){ return vec2(p.x + .5, .5 - p.y / AS); }                       // plate widths → texture, first row on top
float S(vec2 p, float v){ return mix(SR.x, SR.y, textureLod(uS, vec3(uv(p), v), 0.).r); }
float P(vec2 p, float v){ ivec2 z = textureSize(uS, 0).xy; return mix(SR.x, SR.y, texelFetch(uS, ivec3(clamp(ivec2(floor(uv(p) * vec2(z))), ivec2(0), z - 1), int(v)), 0).r); }      // without a slope between a thing and what lies behind it
// view v along the ray p + d * depth, from the front to the back: the first thing that is met. x where to look, y its depth, z 1 met … 0 the ray slips behind an edge that hides this place from the view (the ground beside the edge stands in)
vec3 find(vec2 p, vec2 d, float v){
  float R = SR.y - SR.x, n = clamp(ceil(length(d) * R * float(textureSize(uS, 0).x) / 1.5), 1., 8.), st = R / n, a = SR.y + 1e-4, ga = min(P(p + d * a, v), a - 1e-5), b = a, gb = ga;
  for (int i = 0; i < 8; i++) { if (float(i) >= n) break; b = a - st; gb = P(p + d * b, v); if (gb >= b - 1e-5) break; a = b; ga = gb; }
  for (int i = 0; i < 3; i++) { float m = .5 * (a + b), g = P(p + d * m, v); if (g >= m) { b = m; gb = g; } else { a = m; ga = g; } }
  float c = 1. - smoothstep(.03, .06, gb - ga), l = S(p + d * gb, v); return c > .5 ? vec3(vec2(abs(l - gb) < .02 ? l : gb), c) : vec3(a, ga, c);
}
float L(vec2 p, float v, float lod){ float a = textureLod(uV, vec3(uv(p), v), lod).r; return a * a; }

void main(){
  vec2 fc = gl_FragCoord.xy, p = (fc - uPlate.xy) / (2. * uPlate.z), hs = vec2(.5, .5 * AS);
  float px = 1. / (2. * uPlate.z);                                             // one device px in plate widths
  vec2 qd = abs(p) - hs; float sd = max(qd.x, qd.y), inside = smoothstep(.5 * px, -.5 * px, sd);
  vec3 col = vec3(0.);
  if (inside > 0.) {
    // ---- the ray from the eye through this point of the plate meets the slit at e
    float e = mix(p.x, uEye.x, uEye.z), f = clamp((e / EM * .5 + .5) * (N - 1.), 0., N - 1.001), v0 = floor(f), v1 = v0 + 1.; f -= v0;
    float da = e - (v0 / (N - 1.) * 2. - 1.) * EM, db = e - (v1 / (N - 1.) * 2. - 1.) * EM;
    // ---- colour: the slit sends one narrow band to this height; the band runs a little over the plate, and what lies off the plate drifts along it
    float lam = LAM0 + KNM * uEye.y * mix(.78, 1., smoothstep(-2., 2., uEye.y)) * (1. - .022 * max(uEye.y, 0.)) + (29. + 1.3 * max(uEye.y, 0.) + 200. * (1. - uEye.z)) * p.y + 52. * p.x * p.x + 5. * sin(p.x * 3.1 + p.y * 2.3 + .6), dy = .26 * (lam - LAM0) / LAM0;
    // ---- register the two neighbouring views on the depth seen from here
    f = smoothstep(.2, .8, f);                                                  // a narrow blend: opaque things are registered anyway, and inside glass two refractions never stand side by side for long
    vec3 A = find(p, vec2(da, dy), v0), B = find(p, vec2(db, dy), v1); vec2 pa = p + vec2(da, dy) * A.x, pb = p + vec2(db, dy) * B.x;
    float wa = (1. - f) * (A.z + .02) * (1. - smoothstep(.012, .04, B.y - A.y) * B.z * .98), wb = f * (B.z + .02) * (1. - smoothstep(.012, .04, A.y - B.y) * A.z * .98);      // the view that really sees the place speaks; where both see something, the nearer thing
    f = wb / max(wa + wb, 1e-6); float s = mix(A.y, B.y, f);
    vec2 m = hs - .009 - abs(p); float edge = smoothstep(0., .009, m.x + .0012 * sin(p.y * 9. + 1.)) * smoothstep(0., .009, m.y + .0012 * sin(p.x * 7. + 2.));     // the exposed field ends softly before the edge of the film
    float slit = 1. - smoothstep(EM * .985, EM * 1.10, abs(e));
    float I = 0.; vec3 c = vec3(0.);
    // the lamp is not a point: what is off the plate is drawn out along the bend of the film, further with its distance from it; the plate itself stays sharp
    float ta = .55 + 1.1 * p.x + .5 * sin(p.y * 3.4 + 1.); vec2 dr = vec2(cos(ta), sin(ta)), dn = vec2(-dr.y, dr.x); float rad = .024 * max(abs(s) - .025, 0.), lod = max(0., log2(rad * uP.w * .38 + 1e-4));
    for (int k = 0; k < 7; k++) {
      float a = float(k) * .8976 + .3; vec2 t = k == 6 ? vec2(0.) : vec2(cos(a * 1.1667), sin(a * 1.1667));
      float l = lam + 9. * t.y, w = k == 6 ? .19 : .135; t = (dr * t.x + dn * t.y * .42) * rad;
      float i = mix(L(pa + t, v0, lod), L(pb + t, v1, lod), f) * w;
      I += i * eff(l); c += spectral(l) * i * eff(l);
    }
    // ---- the sheet is held bent: the lamp fills only a part of it, in an arch that comes down from the top as the eye rises and up from the lower corner as it sinks
    float st = .5 * sin(dot(p, vec2(5.1, 11.3)) + 1.9 * sin(p.x * 3.7 + 1.) + uEye.x * .9) + .3 * sin(dot(p, vec2(-7.9, 19.1)) + 1.6 * sin(p.x * 5.9 + 2.2) - uEye.x * 1.4) + .2 * sin(dot(p, vec2(17.3, 31.7)) + 2.1 * sin(p.x * 7.1));
    float up = max(uEye.y, 0.), dn2 = max(-uEye.y, 0.);
    float yt = .66 - .043 * up + (.35 + .085 * up) * p.x * p.x + .02 * p.x + .075 * st, yb = -.68 + .072 * dn2 - .030 * dn2 * p.x * 2. - (.30 + .05 * dn2) * p.x * p.x - .10 * p.x + .055 * st;
    float lit = (1. - smoothstep(-.30, .17, p.y - yt)) * (1. - smoothstep(-.28, .20, yb - p.y)); lit = mix(.016, 1., lit * lit * (3. - 2. * lit) * .4 + lit * .6) * (1. + .09 * st);
    // ---- subjective laser speckle: lives in the eye, changes as the eye moves
    float kk = uEye.x * 26. + uEye.y * 1.9, kf = fract(kk); uint ka = uint(int(floor(kk)) + 4096); vec2 cell = floor(fc / uP.x);
    float sp = mix(-log(max(h21(cell, ka), 1e-4)), -log(max(h21(cell, ka + 1u), 1e-4)), smoothstep(0., 1., kf)), speck = mix(1., sp, .032);
    float k = edge * slit * speck * lit * uP.y;
    col = (mix(c, max(c, I * vec3(.42, .96, .92)), (.018 + .15 * smoothstep(.40, 1., I)) * (1. - .7 * smoothstep(560., 620., lam))) * 1.02 + vec3(I * I * I) * .035) * k;

    // ---- the film itself: haze where nothing is diffracted, dust, and the lamp in its surface
    float hz = .75 + .25 * sin(p.x * 2.7 + 1.1 + uEye.x * .8) * sin(p.y * 2.1 + .4) + .35 * smoothstep(-.3, .5, p.y);
    col += vec3(.0046, .0112, .0080) * hz * (.35 + .65 * uP.y) * (1. - .55 * min(I * k * 2., 1.));
    vec2 gc = p * 210., gi = floor(gc), cp = vec2(h21(gi, 13u), h21(gi, 29u)) * .6 + .2; float r = .035 + .06 * h21(gi, 47u), dd = length(fract(gc) - cp) - r, dw = 210. * px;
    col += step(.988, h21(gi, 91u)) * smoothstep(dw, -dw, dd) * vec3(.030, .034, .031) * (.4 + uP.y * .6);
    vec3 Vd = normalize(vec3(uEye.x, .10 + uEye.y * .012, D / uEye.z) - vec3(p, 0.)), Rl = reflect(-Vd, vec3(0., 0., 1.)), Ld = normalize(vec3(-.95, 1.9, 1.7) - vec3(p, 0.));
    float gs = max(dot(Rl, Ld), 0.); col += (pow(gs, 420.) * .10 + pow(gs, 34.) * .0025) * vec3(1., .97, .92);
    col *= inside;
  }
  // ---- ground edge of the glass: the front rim, and the rear rim seen through the thickness
  float w = max(uP.x, 1.) * px, rim = smoothstep(1.2 * w, .2 * w, abs(sd));
  vec2 b = abs(p + vec2(uEye.x * .0032, .0010)) - hs; float sb2 = max(b.x, b.y), rim2 = smoothstep(1.4 * w, .1 * w, abs(sb2)) * inside;
  col += vec3(.20, .235, .215) * (rim * (.20 + .80 * smoothstep(-.35, .42, p.y)) + rim2 * .22) * (.45 + .55 * uP.y);
  col = pow(max(col, 0.), vec3(1. / 2.2)); col += (h21(fc, uint(uP.z * 60.) + 3u) - .5) / 255.;
  o = vec4(max(col, 0.), 1.);
}`;

let lost = false, main = null, copy = null, U = {}, tex = {}, fbo = null, stage = null, ready = false, LW = VW, built = null;
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
  gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p); return p;
}
// the driver builds the programs beside the page; a question asked too early would hold the page until it is done
function build() {
  main = copy = null; const m = program(VS, FS), c = program(VS, FS_COPY), k = gl.getExtension("KHR_parallel_shader_compile");
  return built = new Promise((res, rej) => { const look = () => {
    if (lost) return; if (k && !(gl.getProgramParameter(m, k.COMPLETION_STATUS_KHR) && gl.getProgramParameter(c, k.COMPLETION_STATUS_KHR))) { setTimeout(look, 25); return; }
    for (const p of [m, c]) if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { rej(new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(h => gl.getShaderInfoLog(h)).join(" "))); return; }
    if (!gl.isContextLost()) { setup(m, c); res(); } }; setTimeout(look, 25); });
}
function setup(m, c) {
  main = m; copy = c; U = {}; for (const n of ["uPlate", "uEye", "uP", "uV", "uS"]) U[n] = gl.getUniformLocation(main, n);
  gl.useProgram(main); gl.uniform1i(U.uV, 0); gl.uniform1i(U.uS, 1); gl.useProgram(copy); gl.uniform1i(gl.getUniformLocation(copy, "uT"), 2); U.uW = gl.getUniformLocation(copy, "uW");
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  fbo = gl.createFramebuffer(); tex = {}; ready = false;
  stage = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, stage); par(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}
function par(t) { gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
const MIPS = 3;
function layers(key, unit, w, h) {
  if (tex[key]) gl.deleteTexture(tex[key].t); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); const mip = key === "V" ? MIPS : 1; gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mip, gl.R8, w, h, N); par(gl.TEXTURE_2D_ARRAY); if (mip > 1) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); tex[key] = { t, w, h };
}
// one decoded frame → one layer (drawn, so that it is brought to the size that is needed and works with every kind of source)
function put(key, i, src) {
  if (lost) return; const a = tex[key]; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, stage); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);      // the smaller sizes come layer by layer as well, never all 96 at once
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.disable(gl.SCISSOR_TEST); gl.useProgram(copy); gl.uniform2f(U.uW, key === "S" ? 1 / a.w : 0, 1 / a.h);
  for (let k = 0; k < (key === "V" ? MIPS : 1); k++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, a.t, k, i); gl.viewport(0, 0, a.w >> k, a.h >> k); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// ------------------------------------------------------------------------------------------------ the light field: fetch, demux, decode once
function demux(buf) {
  const d = new DataView(buf), T = o => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3)), r = {};
  const walk = (a, z) => { for (let o = a; o + 8 <= z;) { let n = d.getUint32(o), h = 8; const t = T(o + 4); if (n === 1) { n = Number(d.getBigUint64(o + 8)); h = 16; } if (n < 8) break; const b = o + h, e = o + n;
    if (t === "moov" || t === "trak" || t === "mdia" || t === "minf" || t === "stbl") walk(b, e);
    else if (t === "stsd") { const s = b + 8; r.w = d.getUint16(s + 32); r.h = d.getUint16(s + 34); for (let q = s + 86; q + 8 < e;) { const m = d.getUint32(q); if (T(q + 4) === "avcC") r.cfg = new Uint8Array(buf, q + 8, m - 8); if (m < 8) break; q += m; } }
    else if (t === "stsz") { const u = d.getUint32(b + 4), c = d.getUint32(b + 8); r.size = Array.from({ length: c }, (_, i) => u || d.getUint32(b + 12 + 4 * i)); }
    else if (t === "stco") r.co = Array.from({ length: d.getUint32(b + 4) }, (_, i) => d.getUint32(b + 8 + 4 * i));
    else if (t === "co64") r.co = Array.from({ length: d.getUint32(b + 4) }, (_, i) => Number(d.getBigUint64(b + 8 + 8 * i)));
    else if (t === "stsc") r.sc = Array.from({ length: d.getUint32(b + 4) }, (_, i) => [d.getUint32(b + 8 + 12 * i), d.getUint32(b + 12 + 12 * i)]);
    else if (t === "stss") r.key = new Set(Array.from({ length: d.getUint32(b + 4) }, (_, i) => d.getUint32(b + 8 + 4 * i) - 1));
    o = e; } };
  walk(0, buf.byteLength); if (!r.cfg || !r.size || !r.co || !r.sc) throw new Error("mp4");
  r.at = []; let k = 0; for (let c = 0; c < r.co.length; c++) { let per = 1; for (const [f, n] of r.sc) if (f <= c + 1) per = n; let o = r.co[c]; for (let j = 0; j < per && k < r.size.length; j++) { r.at.push(o); o += r.size[k++]; } }
  r.codec = "avc1." + [1, 2, 3].map(i => r.cfg[i].toString(16).padStart(2, "0")).join(""); return r;
}
async function decode(key, buf, token) {
  if ("VideoDecoder" in window) try {
    const m = demux(buf), conf = { codec: m.codec, codedWidth: m.w, codedHeight: m.h, description: m.cfg };
    if ((await VideoDecoder.isConfigSupported(conf)).supported) return await new Promise((res, rej) => {
      const q = [], mc = new MessageChannel(); let n = 0, busy = false; const total = m.size.length;
      const pump = () => { busy = false; const t = performance.now(); while (q.length) { const f = q.shift(); if (token === run) put(key, n, f); f.close(); if (++n === total) { dec.close(); res(n); return; } if (performance.now() - t > 5) break; } if (q.length) kick(); };   // never holds the page for more than a few ms
      const kick = () => { if (!busy) { busy = true; mc.port2.postMessage(0); } }; mc.port1.onmessage = pump;
      const dec = new VideoDecoder({ output: f => { q.push(f); kick(); }, error: rej }); dec.configure(conf);
      for (let i = 0; i < total; i++) dec.decode(new EncodedVideoChunk({ type: !m.key || m.key.has(i) ? "key" : "delta", timestamp: Math.round(i * 1e6 / 24), duration: 41666, data: new Uint8Array(buf, m.at[i], m.size[i]) }));
      dec.flush().catch(rej);
    });
  } catch (e) { if (token !== run) return; console.warn("[fx] webcodecs:", e); }
  // without WebCodecs: step a <video> through its frames
  const v = document.createElement("video"), url = URL.createObjectURL(new Blob([buf], { type: "video/mp4" })); v.muted = true; for (const n of ["muted", "playsinline", "webkit-playsinline"]) v.setAttribute(n, ""); v.preload = "auto"; v.src = url;
  await new Promise((a, b) => {                    // iOS brings no frame before it has been asked to play; when it refuses (low power), the first touch asks again
    const ask = () => { const r = v.play(); if (r) r.then(() => v.pause(), () => {}); }, end = f => x => { removeEventListener("touchend", ask); f(x); }; v.onloadeddata = end(a); v.onerror = end(() => b(new Error("video"))); addEventListener("touchend", ask, { passive: true }); v.load(); ask();
  }); v.pause();
  for (let i = 0; i < N && token === run; i++) { await new Promise(a => { let d = false; const go = () => { if (!d) { d = true; a(); } }; v.onseeked = go; setTimeout(go, 900); v.currentTime = (i + .5) / 24; }); put(key, i, v); }
  URL.revokeObjectURL(url); v.removeAttribute("src"); v.load();
}
let files = null, run = 0, loading = false;
async function load() {
  if (loading || lost || dead) return; loading = true; const token = ++run;
  try {
    await Promise.race([first(), new Promise(r => setTimeout(r, 600))]); if (token !== run || lost) return;
    const get = f => fetch(BASE + f + V).then(r => { if (!r.ok) throw new Error(f + " " + r.status); return r.arrayBuffer(); });
    const big = !few(); if (!files || (big && !files.big)) { const f = await Promise.all([get(big ? "views.mp4" : "views-s.mp4"), files ? files[1] : get("depth.mp4")]); f.big = big; files = f; } await built; if (token !== run || lost) return;
    LW = want(); layers("V", 0, LW, Math.round(LW * ASPECT)); const dw = LW < 900 ? 416 : DW; layers("S", 1, dw, Math.round(dw * ASPECT));
    await decode("S", files[1], token); if (token !== run || lost) return; await decode("V", files[0], token); if (token !== run || lost) return;
    ready = true; if (waiting && !reduce) { born = -1e9; ex.x = ey.x = 0; ez.x = 1; ex.v = ey.v = ez.v = 0; }
    if (visible) start(); else draw();
    if (waiting) { const i = waiting; waiting = null; i.style.opacity = 0; setTimeout(() => i.remove(), 1400); }
  } catch (e) { if (token === run && !lost) { console.error("[fx] rainbow hologram:", e); fallback(); } }
  finally { if (token === run) loading = false; }
}
// as many pixels as the plate has on this screen, never more than the views hold. A plate no wider than a phone gets the small views: more than two of their pixels for every point
const few = () => 2 * plate.hw / dpr <= 400, want = () => { const w = 2 * plate.hw; return few() ? VS_ : w > VW * .86 ? VW : clamp(Math.ceil(w * 1.12 / 32) * 32, VS_, VW); };

// ------------------------------------------------------------------------------------------------ size: the plate is a fixed window in the middle of the section
let vw0 = 0, vh0 = 0, cw = 0, ch = 0, W = 1, H = 1, dpr = 1, q = 1; const plate = { x: 0, y: 0, hw: 1, hh: 1 };
function size(force) {
  const w = section.clientWidth || 1, h = section.clientHeight || 1; if (innerWidth !== vw0) { vw0 = innerWidth; vh0 = innerHeight; }
  const small = w <= 900 || (coarse && vh0 < 520), grp = small && document.querySelector(".grp"), col = small ? (grp ? grp.clientWidth : w * .89) : w * .78, pw = Math.min(col, h * (small ? .94 : .82) / ASPECT);      // on a small screen as wide as the column of the page
  const d = Math.min(devicePixelRatio || 1, pw <= 400 ? 3 : 2) * q; if (!force && w === cw && h === ch && d === dpr) return;
  cw = w; ch = h; dpr = d; W = Math.max(1, Math.round(w * d)); H = Math.max(1, Math.round(h * d)); canvas.width = W; canvas.height = H;
  plate.hw = Math.round(pw * d / 2); plate.hh = Math.round(pw * ASPECT * d / 2); plate.x = Math.round(W / 2); plate.y = Math.round(h / 2 * d);
  if (ready && files && want() > LW * 1.3) { ready = false; loading = false; born = null; stop(); load(); if (visible) wait(); }
  if (waiting) lay(waiting); draw();                                            // a canvas that got a new size is empty until it is drawn
}
new ResizeObserver(() => size(false)).observe(section);

// ------------------------------------------------------------------------------------------------ the eye: it follows the hand, the head and the tilt at once; only the change from one to the other is eased
const gaze = x => ({ x, v: 0, t: x, src: 0, b: { x, v: 0 }, o: { x: 0, v: 0 } }), ex = gaze(-.34), ey = gaze(0), ez = gaze(1);
function pull(s, t, tau, dt) { if (!tau) { s.v = (t - s.x) / Math.max(dt, .004); s.x = t; return; } const w = 2 / tau, d = s.x - t, k = (s.v + w * d) * dt, e = Math.exp(-w * dt); s.v = (s.v - w * k) * e; s.x = t + (d + k) * e; }      // critically damped, exact for any step
function follow(s, tau, src, dt) {               // src 0: nobody, the slow sway. Otherwise what is left of the old place fades while the new hand is already obeyed
  if (src !== s.src) { if (src) { s.o.x = s.x - s.t; s.o.v = s.v; s.b.x = s.t; s.b.v = 0; } else { s.b.x = s.x; s.b.v = s.v; s.o.x = s.o.v = 0; } s.src = src; }
  pull(s.b, s.t, tau, dt); pull(s.o, 0, .22, dt); s.x = s.b.x + s.o.x; s.v = s.b.v + s.o.v;
}
let hover = false, finger = null, held = -1e9, cx = 0, cy = 0, rect = null, lastTilt = -1e9, tilt0 = null; const tilt = { x: 0, y: 0 };
const X_MAX = .84;
function point(e) { cx = e.clientX; cy = e.clientY; hover = true; }
section.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { rect = section.getBoundingClientRect(); point(e); } }, { passive: true });
section.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || (finger && e.pointerId === finger.id)) { if (!rect) rect = section.getBoundingClientRect(); point(e); if (finger) finger.far = Math.max(finger.far, Math.abs(cx - finger.x)); } }, { passive: true });
section.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") { rect = section.getBoundingClientRect(); point(e); } else if (e.isPrimary) { rect = section.getBoundingClientRect(); finger = { id: e.pointerId, x: e.clientX, far: 0 }; cx = e.clientX; cy = e.clientY; } }, { passive: true });
const leave = e => {
  if (e.pointerType === "mouse") { if (e.type === "pointerleave") hover = false; return; } if (!finger || e.pointerId !== finger.id) return;
  held = e.type === "pointerup" ? performance.now() + (finger.far < 8 ? 1500 : 500) : -1e9; hover = false; finger = null;      // the eye stays a moment where the finger left it or tapped, then drifts on; a scrolled page takes it back at once
}; for (const n of ["pointerup", "pointercancel", "pointerleave"]) section.addEventListener(n, leave, { passive: true });
addEventListener("scroll", () => { rect = null; }, { passive: true });
const half = d => d - 180 * Math.round(d / 180);
function onTilt(e) {
  if (e.beta == null || !visible) return; const a = (screen.orientation ? screen.orientation.angle : window.orientation) || 0; if (!tilt0 || tilt0.a !== a) tilt0 = { b: e.beta, g: e.gamma, a };
  const db = half(e.beta - tilt0.b), dg = half(e.gamma - tilt0.g), c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); tilt0.b += db * .002; tilt0.g += dg * .002;      // however the phone is held, upright or on its side, becomes the middle
  tilt.x = clamp((dg * c + db * s) / 20, -1, 1); tilt.y = clamp((db * c - dg * s) / 20, -1, 1); lastTilt = performance.now();
}
if (coarse && "DeviceOrientationEvent" in window) {
  if (typeof DeviceOrientationEvent.requestPermission === "function") section.addEventListener("click", () => { DeviceOrientationEvent.requestPermission().then(s => { if (s === "granted") addEventListener("deviceorientation", onTilt); }).catch(() => {}); }, { once: true });
  else addEventListener("deviceorientation", onTilt);
}
let attached = false; const attach = () => { const E = window.Eye; if (!attached && !dead && E && E.attach) { attached = true; try { E.attach(section); } catch (e) { console.warn(e); } } };
function aim(now, t) {
  const E = window.Eye; let src = 0, x, y, z = 1;
  if (E && E.live) { x = E.x * D * 1.6; y = Math.atan(E.y * 1.6) * 57.3; z = clamp(E.z || 1, .72, 1.45); src = 1; }
  else if (hover || now < held) { if (!rect) rect = section.getBoundingClientRect(); x = clamp((cx - rect.left) / rect.width * 2 - 1, -1, 1) * X_MAX; y = -clamp((cy - rect.top) / rect.height * 2 - 1, -1, 1); y *= y > 0 ? V_UP : V_DOWN; src = 2; }
  else if (now - lastTilt < 1500) { x = tilt.x * X_MAX; y = tilt.y * (tilt.y > 0 ? V_UP : V_DOWN); src = 3; }
  else if (reduce) { x = -.34; y = 0; }
  else { x = Math.sin(t * .47) * .52 + Math.sin(t * .29 + 2.) * .14; y = Math.sin(t * .23 + 1.1) * 1.9 + Math.sin(t * .137) * 1.1 + .2; z = 1 + .04 * Math.sin(t * .19 + .6); }
  const k = 1 / z, room = Math.max(.2, (E_MAX * .985 - .5 * Math.abs(1 - k)) / k);                    // no column of the plate may look past the end of the slit
  ex.t = clamp(x, -room, room); ey.t = clamp(y, -V_DOWN, V_UP); ez.t = z; return src;
}

// ------------------------------------------------------------------------------------------------ draw
let visible = false, running = false, raf = 0, prev = 0, born = null, lx = 9, ly = 9, lz = 9, lit = -1; const t0 = performance.now();
const light = () => { const a = !ready || born === null ? 0 : reduce ? 1 : clamp((performance.now() - born) / 2600, 0, 1); return a * a * a * (a * (a * 6 - 15) + 10); };
function draw() {
  if (lost || !main) return; const t = (performance.now() - t0) / 1000;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (!tex.V || !tex.S) return;
  const m = Math.ceil(4 * dpr); gl.enable(gl.SCISSOR_TEST); gl.scissor(plate.x - plate.hw - m, plate.y - plate.hh - m, 2 * (plate.hw + m), 2 * (plate.hh + m));
  const on = light(); lx = ex.x; ly = ey.x; lz = ez.x; lit = on;
  gl.useProgram(main); gl.uniform4f(U.uPlate, plate.x, plate.y, plate.hw, plate.hh); gl.uniform3f(U.uEye, ex.x, ey.x - (1 - on) * 4, 1 / ez.x); gl.uniform4f(U.uP, Math.max(1, dpr * .8), on, t % 100, LW); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function frame(now) {
  if (!running) return; const raw = (now - prev) / 1000; prev = now; const dt = clamp(raw, 0, 1 / 30);
  const src = aim(now, (now - t0) / 1000), tau = [1.8, 0, .06, .08][src]; follow(ex, tau, src, dt); follow(ey, tau, src, dt); follow(ez, tau, src, dt);      // the head comes already steadied from eye.js
  if (lit < 1 || Math.abs(ex.x - lx) > 2e-5 || Math.abs(ey.x - ly) > 2e-4 || Math.abs(ez.x - lz) > 2e-5) { draw(); pace(raw, lit < .15 ? .3 : 1.2); }      // an eye that rests sees the same picture: nothing is drawn
  raf = requestAnimationFrame(frame);
}
// too slow: fewer pixels, as long as that helps; if it does not, the pixels are not the reason and the last step is taken back. Settled, if possible, while the plate is still dark
const STEPS = devicePixelRatio > 2 ? [1, .67, .5] : devicePixelRatio > 1 ? [1, .75, .5] : [1, .75]; let step = 0, sum = 0, cnt = 0, was = 0;
function pace(raw, span) {
  if (step < 0 || raw > .25) return; sum += raw; if (++cnt < 8 || sum < span) return; const m = sum / cnt; sum = cnt = 0; if (m < 1 / 40) { was = 0; return; }
  if (was && m > was * .88) { q = STEPS[step - 1]; step = -1; } else if (step + 1 < STEPS.length) { was = m; q = STEPS[++step]; } else { step = -1; return; } size(true);
}
function start() { if (running || lost || !visible || document.hidden) return; if (ready && born === null) born = performance.now(); if (!ready) return; running = true; lx = 9; prev = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); }
new IntersectionObserver(es => { for (const e of es) { visible = e.isIntersecting; if (visible) { attach(); rect = null; if (!ready) setTimeout(() => { if (visible) wait(); }, 700); start(); } else { stop(); hover = false; held = -1e9; } } }, { threshold: [0, .25] }).observe(section);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
const gone = () => { if (!lost || dead) return; document.hidden ? setTimeout(gone, 4000) : fallback(); };       // a context that does not come back leaves the still
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; ready = loading = false; run++; stop(); setTimeout(gone, 4000); });
canvas.addEventListener("webglcontextrestored", () => { if (dead) return; lost = false; born = null; try { build().catch(() => {}); size(true); load(); } catch (e) { console.error("[fx] rainbow hologram:", e); fallback(); } });
size(true); ahead(section, "150% 0px", first, true); ahead(section, "150% 0px", () => { build().catch(() => {}); return load(); });      // what goes wrong is told where it is waited for

// for checking: section.fxProbe(eye x, height in degrees, distance) draws that eye position at once and returns the GPU + CPU time in ms
section.fxProbe = (x, y, z, hold) => { stop(); born = -1e9; ex.x = ex.t = x; ey.x = ey.t = y || 0; ez.x = ez.t = z || 1; ex.v = ey.v = ez.v = 0; ex.src = ey.src = ez.src = -1; const px = new Uint8Array(4), one = () => { const t = performance.now(); for (let i = 0; i < 10; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / 10; }; one(); const ms = one(); if (!hold) start(); return { ready, ms, layer: LW, canvas: [W, H], plate: { ...plate } }; };
})();
