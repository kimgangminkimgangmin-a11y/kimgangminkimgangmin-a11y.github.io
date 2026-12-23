/*
  Osupet Pet Memorial Park — section fx: "무지개 문턱" (Rainbow Threshold)

  The installation lit its dark corridor with rainbows from gobo lights. Here the section is that dark wall:
  one prism band hangs across it and follows the visitor's hand; left alone it wanders slowly, with weight.
  It stays on the wall as a whole: both of its edges keep a margin to the section's top and bottom at every size.

  The band is computed, not drawn: a slit of white light dispersed by a glass prism (Cauchy dispersion,
  40 wavelengths, CIE 1931 fit → linear sRGB). Every wavelength lands as its own copy of the slit,
  shifted by its deviation, with the soft edge a gobo throws; where they all overlap the light is white,
  at the two edges only the extreme wavelengths remain (red–orange–yellow outside, violet–blue–cyan inside).
  Whatever of the light is white is not wall any more: it is a window onto the signage film,
  the meadow where the pets play. So there is no line between the two: the colours give way to the meadow.
  Stay still for a while and the slit opens — the window widens and
  the meadow comes a little closer. Move again and it narrows back to a thin threshold.

  Contract:  <section class="fx" id="fx">  →  this script fills it. Its film and still are its own (assets/fx/osupet/pets*):
  58–65 s and then 49.5–58 s of the signage film, one closed loop that begins with all four animals in the middle.
*/
(() => {
"use strict";
const section = document.querySelector("section.fx[data-video]") || document.querySelector("section.fx[data-imgs]") || document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";

// a phone, upright or on its side, gets the same film and its first frame in the size it can show (3 MB instead of 11)
const SMALL = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height, innerWidth, innerHeight) < 560;
const SRC = (document.currentScript && document.currentScript.src) || "", own = f => SRC ? new URL("osupet/" + f, SRC).href : "../../assets/fx/osupet/" + f;
const VIDEO = own(SMALL ? "pets576.mp4" : "pets1080.mp4"), IMG = own(SMALL ? "pets576.webp" : "pets1080.webp");      // the still is the film's first frame: until it plays, without WebGL, and with reduced motion
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const NL = 40;                                   // wavelength samples across 400–700 nm
const SOFT = .36, OUT = .19, IN = .325;          // × spread: half the soft edge of the light; how far inside the slit's image the light is half white, outside and inside the bow

// state
let dpr = 1, W = 1, H = 1, cw = 1, ch = 1;
let visible = false, running = false, raf = 0, prev = 0, lost = false, lostT = 0, introStart = -1;
let prog = null, uni = {}, tex = null, old = null, texW = 1, texH = 1, texSrc = null, cut = -1e9;   // texSrc: the image or the video; cut: when the film took over from the still
let image = null, video = null, videoOK = false, videoFrame = false, videoRequested = false;
const t0 = performance.now();
const band = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lean: 0, turn: 1, src: 0, slow: { x: 0, v: 0 }, bx: { x: 0, v: 0 }, by: { x: 0, v: 0 }, ox: { x: 0, v: 0 }, oy: { x: 0, v: 0 } };
let hover = false, lastInput = -1, cxp = 0, cyp = 0, still = 0, linger = 0;
let ptx = 0, pty = 0;

// ---------------------------------------------------------------- markup + scoped style
const css = `
.fx{cursor:default;touch-action:pan-y;-webkit-user-select:none;user-select:none;
    font-family:inherit;-webkit-font-smoothing:antialiased}
.fx .fx-cv,.fx .fx-img{position:absolute;inset:0;width:100%;height:100%;display:block}
.fx .fx-img{object-fit:cover;object-position:50% 62%}
.fx .fx-vid{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
#fx.fx{height:min(100vh - 88px,48vw)}
@media (max-width:900px){#fx.fx{height:84vw;height:min(84vw,100svh);min-height:0}#fx .fx-img{object-fit:contain}}
@media (max-height:480px){#fx.fx{height:calc(100svh - 84px);min-height:0}}`;      // a wall as high as the band needs, and never higher than what the page's head leaves free: there is always a place where the whole bow is seen
const style = document.createElement("style");
style.textContent = css;
section.appendChild(style);

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

function fallback(){
  section.querySelectorAll(".fx-cv,.fx-vid").forEach(n => n.remove());
  if (video) { try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {} }
  if (section.querySelector(".fx-img")) return;
  const img = el("img", "fx-img");
  img.src = IMG; img.alt = ""; img.decoding = "async"; img.loading = "lazy";
  section.appendChild(img);
}

const canvas = el("canvas", "fx-cv");
canvas.setAttribute("aria-hidden", "true");
section.appendChild(canvas);
const gl = canvas.getContext("webgl2", { antialias:false, alpha:false, premultipliedAlpha:false, powerPreference:"high-performance" });
if (!gl) { fallback(); return; }

// ---------------------------------------------------------------- spectrum tables (JS → uniforms)
// CIE 1931 multi-lobe fit (Wyman, Sloan, Shirley 2013) → XYZ → linear sRGB (may be negative: summed, clamped at the end)
const gg = (x, mu, s1, s2) => { const t = (x - mu) / (x < mu ? s1 : s2); return Math.exp(-.5 * t * t); };
function xyz2rgb(l){
  const X = 1.056 * gg(l, 599.8, 37.9, 31) + .362 * gg(l, 442, 16, 26.7) - .065 * gg(l, 501.1, 20.4, 26.2);
  const Y = .821 * gg(l, 568.8, 46.9, 40.5) + .286 * gg(l, 530.9, 16.3, 31.1);
  const Z = 1.217 * gg(l, 437, 11.8, 36) + .681 * gg(l, 459, 26, 13.8);
  return [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z];
}
// BK7 glass, Cauchy: n(λ) = A + B/λ² (λ in µm). Deviation ∝ n − 1 near minimum deviation → normalised offset.
const nBK7 = l => 1.5046 + .00420 / Math.pow(l / 1000, 2);
const SPEC = new Float32Array(NL * 4);
{
  const nR = nBK7(700), nV = nBK7(400);
  const sum = [0, 0, 0];
  const rows = [];
  for (let i = 0; i < NL; i++) {
    const l = 400 + 300 * (i + .5) / NL;
    const c = xyz2rgb(l);
    const d = (nBK7(l) - nR) / (nV - nR);            // 0 = red (least deviated) … 1 = violet
    rows.push([c[0], c[1], c[2], .5 - d]);           // + = outward (red outside, like the real band)
    sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
  }
  // normalise per channel so that full overlap is exactly white
  rows.forEach((r, i) => { SPEC[i * 4] = r[0] / sum[0]; SPEC[i * 4 + 1] = r[1] / sum[1]; SPEC[i * 4 + 2] = r[2] / sum[2]; SPEC[i * 4 + 3] = r[3]; });
}

// ---------------------------------------------------------------- shader
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes;            // device px
uniform vec2 uP;              // band anchor (device px, top-left origin)
uniform vec2 uC;              // arc centre
uniform float uR;             // arc radius
uniform float uS;             // dispersion spread (red → violet offset), device px
uniform float uWsl;           // slit image width (device px)
uniform float uSoft;          // half the width of its soft edge
uniform float uOpen;          // how far the white light has become the window
uniform float uLight;         // light level on the wall
uniform float uReach;         // along-arc reach of the light (device px)
uniform float uLift;          // the white light still faintly lifts the window
uniform vec4 uSpec[${NL}];    // rgb weight (normalised), offset (−.5 … .5, × uS)
uniform sampler2D uTex, uOld;  // the film; the still before it
uniform float uMix;           // 1 → 0: from the still to the film
uniform vec4 uVid;            // x0, y0, w, h of the media rect (device px, top-left origin)
uniform float uHasTex, uTime;
out vec4 o;

uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h21(vec2 c, uint seed){ uvec2 u = uvec2(ivec2(c) + 65536); return float(pcg(u.x + pcg(u.y + pcg(seed)))) * (1. / 4294967295.); }
float vnoise(vec2 x){
  vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i, 7u), h21(i + vec2(1, 0), 7u), f.x), mix(h21(i + vec2(0, 1), 7u), h21(i + vec2(1, 1), 7u), f.x), f.y);
}
vec3 lin(vec3 c){ return c * c * (c * .2 + .8); }
float box(float t, float a, float b){ return smoothstep(a - uSoft, a + uSoft, t) * (1. - smoothstep(b - uSoft, b + uSoft, t)); }      // the slit's image, soft at both sides

void main(){
  vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 d = fc - uC;
  float rr = length(d);
  float t = rr - uR;                                  // signed distance across the band, + = outward

  // along-arc distance from the anchor → the light is brightest where the visitor is
  vec2 a0 = normalize(uP - uC), a1 = d / max(rr, 1e-3);
  float s = uR * acos(clamp(dot(a0, a1), -1., 1.));
  float reach = 1. - smoothstep(uReach * .18, uReach, s);
  float fall = .22 + .78 * reach * reach;

  // ---- prism band: sum the slit images of every wavelength (only where they do not all overlap) ----
  float hw = .5 * uWsl, rim = .5 * uS + uSoft;
  vec3 light = vec3(0.);
  if (abs(t) < hw + rim) {
    if (abs(t) < hw - rim) light = vec3(1.);
    else for (int i = 0; i < ${NL}; i++) { vec4 sp = uSpec[i]; float x = sp.w * uS; light += sp.rgb * box(t, x - hw, x + hw); }
  }
  // colours a screen cannot show have a channel below zero: it runs out softly instead of stopping (a stop is seen as a line between blue and violet)
  float k = .16 * max(max(light.r, max(light.g, light.b)), 1e-4);
  light = mix(k * exp(light / k - 1.), light, step(k, light)) * step(2e-4, k);
  float win = clamp(min(light.r, min(light.g, light.b)), 0., 1.);      // what of the light is white: the window. What is left is colour, and stays on the wall

  // plaster: the light shows a trace of the wall's grain (static, ~1.5 px)
  float grain = vnoise(fc / 1.6) * .55 + vnoise(fc / 5.3 + 17.) * .45;
  vec3 wall = (light - win) * uLight * fall * (.95 + .1 * grain);

  // ---- the meadow behind the wall ----
  vec3 med = vec3(0.);
  if (win > .001 && uHasTex > .5) {
    vec2 uv = (fc - uVid.xy) / uVid.zw;
    float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
    med = lin(texture(uTex, clamp(uv, 0., 1.)).rgb);
    if (uMix > 0.) med = mix(med, lin(texture(uOld, clamp(uv, 0., 1.)).rgb), uMix);
    med *= inside;
  }
  med = med * (.72 + .28 * fall) + uLift * fall;

  vec3 col = wall + win * mix(vec3(.6 * uLight * fall), med, uOpen);      // while it comes up, the white is still light on the wall
  col = pow(max(col, 0.), vec3(1. / 2.2));
  col += (h21(fc, uint(uTime * 60.) + 3u) - .5) * (1. + 1.6 * win) / 255.;      // a little more over the film: its sky is made of blocks one step apart
  o = vec4(max(col, 0.), 1.);
}`;

function setup(){
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  uni = {};
  ["uRes", "uP", "uC", "uR", "uS", "uWsl", "uSoft", "uOpen", "uLight", "uReach", "uLift", "uSpec", "uTex", "uOld", "uMix", "uVid", "uHasTex", "uTime"]
    .forEach(n => uni[n] = gl.getUniformLocation(prog, n));
  gl.uniform4fv(uni.uSpec, SPEC);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  [old, tex] = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; });
  gl.uniform1i(uni.uTex, 0); gl.uniform1i(uni.uOld, 1);
  texSrc = null; cut = -1e9;
  if (videoOK && videoFrame) uploadVideo(true); else if (image) uploadImage(image);
  sizeCanvas(true);
}
function uploadImage(img){
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  texW = img.naturalWidth; texH = img.naturalHeight; texSrc = img;
}
function uploadVideo(first){
  if (texSrc && texSrc !== video) { [tex, old] = [old, tex]; cut = performance.now(); first = true; }      // the film begins where the still is: the still only gives way
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  try {
    if (first || texSrc !== video) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, video);
      texW = video.videoWidth; texH = video.videoHeight; texSrc = video;
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, video);
  } catch (e) { console.error("[fx] osupet: video upload failed", e); videoOK = false; if (image) uploadImage(image); }
}

// ---------------------------------------------------------------- sizing
function sizeCanvas(force){
  const w = section.clientWidth || 1, h = section.clientHeight || 1;
  const d = Math.min(devicePixelRatio || 1, 2);
  if (!force && w === cw && h === ch && d === dpr) return;
  const first = cw === 1 && ch === 1;
  cw = w; ch = h; dpr = d;
  W = Math.max(1, Math.round(w * dpr)); H = Math.max(1, Math.round(h * dpr));
  canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H);
  if (first) { band.x = band.tx = band.bx.x = band.slow.x = .5 * cw; band.y = band.ty = band.by.x = WAY[0][1] * ch; }
  drawOnce();                                      // at once: a resized canvas is empty until it is drawn
}

// ---------------------------------------------------------------- the band: it goes with the hand at once; when a hand comes or goes, what is left of the old place fades
const pull = (s, to, tau, dt) => { const w = 2 / tau, e = Math.exp(-w * dt), d = s.x - to, q = (s.v + w * d) * dt; s.x = to + (d + q) * e; s.v = (s.v - w * q) * e; };      // critically damped, exact for any step
function follow(src, dt){                         // src 0: nobody, the slow walk
  const turned = src !== band.src; band.src = src;
  for (const [p, v, t, b, o] of [["x", "vx", "tx", band.bx, band.ox], ["y", "vy", "ty", band.by, band.oy]]) {
    if (turned) { if (src) { o.x = band[p] - band[t]; o.v = band[v]; b.x = band[t]; b.v = 0; } else { b.x = band[p]; b.v = band[v]; o.x = o.v = 0; } }
    pull(b, band[t], src ? .06 : .77, dt); pull(o, 0, .22, dt); band[p] = b.x + o.x; band[v] = b.v + o.v;
  }
  pull(band.slow, band.x, .45, dt); band.lean = .16 * (band.x - band.slow.x);       // the weight: the arc swings after its middle
}
function setFromClient(x, y){
  const r = section.getBoundingClientRect();
  band.tx = Math.min(Math.max(x - r.left, 0), r.width);
  band.ty = Math.min(Math.max(y - r.top, 0), r.height);
  lastInput = performance.now();
}
section.addEventListener("pointerenter", e => { if (!e.isPrimary) return; if (e.pointerType === "mouse") hover = true; band.turn++; cxp = e.clientX; cyp = e.clientY; setFromClient(cxp, cyp); }, { passive:true });
section.addEventListener("pointermove", e => { if (!e.isPrimary) return; if (e.pointerType === "mouse") hover = true; cxp = e.clientX; cyp = e.clientY; setFromClient(cxp, cyp); }, { passive:true });
section.addEventListener("pointerdown", e => { if (!e.isPrimary) return; cxp = e.clientX; cyp = e.clientY; setFromClient(cxp, cyp); tryPlay(); }, { passive:true });
section.addEventListener("pointercancel", () => { lastInput = Math.min(lastInput, performance.now() - 3500); }, { passive:true });      // it was a scroll: the light goes on wandering soon
section.addEventListener("pointerleave", () => { hover = false; }, { passive:true });
addEventListener("scroll", () => { if (hover && visible) setFromClient(cxp, cyp); }, { passive:true });

// with nobody steering, the light wanders between resting places (and opens there, as if someone lingered)
const WAY = [[.5, .4], [.3, .46], [.66, .36], [.44, .52], [.6, .44], [.36, .34]];
let wayI = 0, wayT = 0;

// ---------------------------------------------------------------- the bow (css px): how it bends, how wide it stands open, how far it may go
const more = (a, b, k) => .5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k)), less = (a, b, k) => -more(-a, -b, k);      // the larger, the smaller of two, without a corner
function bow(){
  const m = Math.min(Math.max(.035 * ch, 14), 36), room = ch - 2 * m;               // the wall that stays dark above and below it
  const sag = Math.min(.11 * cw, .24 * ch), R = .125 * cw * cw / sag + .5 * sag;     // it stands in the middle and falls by this much to either side
  const x = .5 * cw + .14 * (band.x - .5 * cw) - band.lean, dx = Math.max(cw - x, x);      // its top: a little toward the hand, leaning after it (weight)
  const S = Math.min(Math.max(.06 * Math.min(ch, cw * 1.4), 19), 58), fr = S * (1 - OUT - IN + 2 * SOFT + .5);       // the spread; what both soft fringes add to the window
  // open it takes four fifths of the wall's height; before that, and with the hand far to one side, no more than fits
  const open = Math.min(.8 * ch - sag - fr, .42 * cw), core = less(open * (.7 + .3 * linger), room - dx * dx / (2 * R - room) - fr, .02 * ch), T = core + fr;
  const lo = m + R + .5 * T, hi = ch - m + Math.sqrt((R - .5 * T) ** 2 - dx * dx), mid = .5 * (lo + hi), way = Math.max(.5 * (hi - lo), .01);
  const y = mid + way * Math.tanh((band.y + Math.sqrt(R * R - (band.x - x) ** 2) - mid) / way);      // through the hand while there is room, softly held before an edge would leave the wall
  return { R, x, y, S, core, rest: mid - R, top: y - R - .5 * core, low: y - Math.sqrt((R - .5 * core) ** 2 - dx * dx) };      // top, low: what of the meadow has to be there
}
// the film behind it (device px). The line where the pets play (60 % down the film) runs inside the window wherever that is, and the film always fills it
function mediaRect(b){
  if (!texSrc) return [0, 0, 1, 1];
  const asp = texW / texH, z = 1 + .06 * linger;                                     // the meadow comes a little closer while the visitor lingers
  const w = Math.max(cw * z * (1.36 + .24 * Math.min(Math.max((900 - cw) / 510, 0), 1)), asp * (b.low - b.top) * 1.02), h = w / asp;      // wider than the page, so that the pets read; most on a phone
  const line = b.y - b.R;
  let y = b.rest + .7 * (line - b.rest) - .6 * h;                                    // the window moves a little faster than what lies behind it
  y = more(y, line - .5 * b.core + 6 - .535 * h, 6); y = less(y, line + .5 * b.core - 6 - .66 * h, 6);       // their ears and their feet stay in it
  y = less(more(y, b.low - h, 12), b.top, 1);
  const x = Math.min(Math.max(.5 * cw - .45 * w + .06 * (.5 * cw - band.x), cw - w), 0);      // they walk around 45 % of the film's width: that is the middle of the page
  return [x, y, w, h].map(v => v * dpr);
}

// ---------------------------------------------------------------- draw
function draw(time, intro){
  const b = bow(), P = [band.x * dpr, (b.y - Math.sqrt(b.R * b.R - (band.x - b.x) ** 2)) * dpr], S = b.S * dpr;
  const Wsl = b.core * dpr * intro + (OUT + IN) * S, s1 = S * (.35 + .65 * intro);      // slit image width: between its two half-white lines lies the window
  const c = Math.min(Math.max((performance.now() - cut) / 500, 0), 1);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, old); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform2f(uni.uRes, W, H);
  gl.uniform2f(uni.uP, P[0], P[1]);
  gl.uniform2f(uni.uC, b.x * dpr, b.y * dpr);
  gl.uniform1f(uni.uR, b.R * dpr);
  gl.uniform1f(uni.uS, s1); gl.uniform1f(uni.uSoft, SOFT * s1); gl.uniform1f(uni.uOpen, Math.min(2.5 * intro, 1));
  gl.uniform1f(uni.uWsl, Math.max(Wsl * (.4 + .6 * intro), 1));
  gl.uniform1f(uni.uLight, .56 * intro);
  gl.uniform1f(uni.uReach, Math.max(cw, ch * 1.2) * .95 * dpr);
  gl.uniform1f(uni.uLift, .0008 * intro);
  gl.uniform1f(uni.uMix, 1 - c * c * (3 - 2 * c));
  gl.uniform4f(uni.uVid, ...mediaRect(b));
  gl.uniform1f(uni.uHasTex, texSrc ? 1 : 0);
  gl.uniform1f(uni.uTime, time);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
const ease = t => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
const introAmt = now => introStart < 0 ? 0 : reduce ? 1 : ease((now - introStart) / 1800);
function drawOnce(){ if (lost) return; const now = performance.now(); draw((now - t0) / 1000, introAmt(now)); }

function frame(now){
  if (!running) return;
  const dt = Math.min((now - prev) / 1000, 1 / 20); prev = now;
  const t = (now - t0) / 1000;
  const steering = hover || (now - lastInput) < 6000;
  if (!steering && !reduce) {
    wayT += dt;
    if (wayT > 9) { wayT = 0; wayI = (wayI + 1) % WAY.length; }
    band.tx = WAY[wayI][0] * cw; band.ty = WAY[wayI][1] * ch;
  }
  // stillness of the target (what the visitor does), not of the band
  const mv = Math.hypot(band.tx - ptx, band.ty - pty); ptx = band.tx; pty = band.ty;
  still = mv > .6 ? 0 : still + dt;
  const want = still > 1.2 ? 1 : 0;
  linger += (want - linger) * (1 - Math.exp(-dt * (want > linger ? (reduce ? 3 : .75) : 2.6)));
  follow(steering ? band.turn : 0, dt);
  if (videoOK && video && !video.paused && video.readyState >= 2 && (videoFrame === "new" || !("requestVideoFrameCallback" in HTMLVideoElement.prototype))) {
    uploadVideo(texSrc !== video); videoFrame = true;
  }
  draw(t, introAmt(now));
  raf = requestAnimationFrame(frame);
}
function start(){
  if (running || lost || !visible) return;
  running = true; prev = performance.now();
  raf = requestAnimationFrame(frame);
}
function stop(){ running = false; cancelAnimationFrame(raf); }

// ---------------------------------------------------------------- media: still first, then the reel when it can play
function tryPlay(){
  if (!video || !visible || reduce || document.hidden || !video.paused) return;      // asked for before the first frame is there: iOS loads a film only when it is to play
  const p = video.play();
  if (p && p.catch) p.catch(() => {});
}
// a phone that saves power plays nothing by itself: the still stays, and the first touch anywhere starts the film
for (const n of ["touchend", "pointerup", "click"]) document.addEventListener(n, tryPlay, { passive:true });
document.addEventListener("visibilitychange", tryPlay);
function requestVideo(){
  if (videoRequested || reduce) return;             // with reduced motion the still is all there is
  videoRequested = true;
  video = document.createElement("video");
  video.className = "fx-vid";
  video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
  video.setAttribute("muted", ""); video.setAttribute("playsinline", ""); video.setAttribute("webkit-playsinline", ""); video.setAttribute("aria-hidden", "true");
  video.preload = "auto"; video.crossOrigin = "anonymous";
  video.addEventListener("error", () => { videoOK = false; console.warn("[fx] osupet: reel unavailable, showing the still"); }, { once:true });
  video.addEventListener("loadeddata", () => {
    videoOK = true;
    if ("requestVideoFrameCallback" in video) {
      const cb = () => { videoFrame = "new"; video.requestVideoFrameCallback(cb); };
      video.requestVideoFrameCallback(cb);
    }
    tryPlay();
  }, { once:true });
  section.appendChild(video);
  video.src = VIDEO; tryPlay();
}

try { setup(); } catch (e) { console.error("[fx] osupet:", e); fallback(); return; }
new ResizeObserver(() => sizeCanvas(false)).observe(section);

new IntersectionObserver(entries => {
  for (const e of entries) {
    visible = e.isIntersecting;
    if (visible && introStart < 0 && e.intersectionRatio >= .3) introStart = performance.now();
    if (visible) { start(); tryPlay(); } else { stop(); if (video) video.pause(); }
  }
}, { threshold: [0, .3, .6] }).observe(section);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "250% 0px", loadStill); ahead(section, "600px 0px", requestVideo, "film");      // the still first, the reel shortly before the section arrives

canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; stop(); clearTimeout(lostT); lostT = setTimeout(() => { if (lost) fallback(); }, 5000); });
canvas.addEventListener("webglcontextrestored", () => {
  clearTimeout(lostT); if (!canvas.isConnected) return;
  lost = false;
  try { setup(); start(); } catch (err) { console.error("[fx] osupet:", err); fallback(); }
});

function loadStill(){
  const img = new Image();
  img.decoding = "async";
  img.onload = () => { image = img; if (!lost && !(video && texSrc === video)) { uploadImage(img); drawOnce(); } };      // the still is shown as soon as it is there, whether a film was asked for or not
  img.src = IMG;
}
})();
