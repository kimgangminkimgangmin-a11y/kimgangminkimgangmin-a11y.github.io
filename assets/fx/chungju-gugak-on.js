/*
  2026 충주본색 국악ON천 — section fx: under the canopy of Tangeum Park.

  A visitor stands on the stone plaza. Around and above him the membrane, on it two original films of the piece.
  The pointer moves the gaze a little, a drag turns it (to both sides and up into the crown), arrow keys do the same.
  A press sends one beat of light from that point over the membrane, bay by bay, and the next film follows behind it.
  Left alone it goes on by itself: every film hands over to the next one before it ends. No still picture, no text.

  The shape is not drawn by hand: canopy, ring, legs and cameras were solved from five frames of the site films; where the
  films lie on the bays was measured against the same frames; Cycles baked how each sixteenth of the picture lights the
  plaza, the steel and the membrane itself (content/fx/chungju-gugak-on/_src/). Here the running film mixes that light.

  Units: metres, x right, y away from the visitor, z up; the centre of the canopy is the origin.
  Assets, content/fx/chungju-gugak-on/: dome.z (dome.bin packed), l0–l5.webp, people.webp, flower|fire(-m).mp4, still(-m|-t).webp
*/
(() => {
"use strict";
const section = document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";
const SRC = (document.currentScript && document.currentScript.src) || "";
const url = f => SRC ? new URL("chungju-gugak-on/" + f, SRC).href : "../../assets/fx/chungju-gugak-on/" + f;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FILMS = [{ f: "flower", g: 0, gain: 1.0 }, { f: "fire", g: 0, gain: 1.35 }];

// ---------------------------------------------------------------- markup
const style = document.createElement("style");
style.textContent = `
#fx{height:auto;min-height:0;overflow:visible;background:none}
#fx .gk-stage{position:relative;width:var(--col,84vw);margin:0 auto;aspect-ratio:2/1;overflow:hidden;cursor:grab;touch-action:pan-y;background:#050508;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;outline-offset:4px}
#fx .gk-stage.drag{cursor:grabbing}
#fx .gk-cv,#fx .gk-img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
#fx .gk-cv{opacity:0;transition:opacity .9s ease}
#fx .gk-cv.on{opacity:1}
#fx .gk-img{object-fit:contain;opacity:0;transition:opacity .9s ease}#fx .gk-img.on{opacity:1}
#fx .eye-b{right:calc(var(--side,8vw) + var(--corner,24px));bottom:calc(var(--corner,24px) - .6em)}
#fx .gk-vid{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
@media (max-width:900px) and (orientation:portrait){#fx .gk-stage{aspect-ratio:4/5}}
@media (min-width:601px) and (max-width:900px) and (orientation:portrait){#fx .gk-stage{aspect-ratio:5/4}}
@media (max-height:500px) and (orientation:landscape){#fx .gk-stage{max-height:86vh;max-height:86svh}}
`;
section.appendChild(style);
const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
const stage = el("div", "gk-stage"); stage.tabIndex = 0; stage.setAttribute("role", "img");
stage.setAttribute("aria-label", section.getAttribute("aria-label") || "Gugak ON-cheon");
const canvas = el("canvas", "gk-cv"); canvas.setAttribute("aria-hidden", "true"); stage.appendChild(canvas); section.appendChild(stage);
const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
let dead = false;
const vids = FILMS.map(() => { const v = el("video", "gk-vid"); v.muted = v.defaultMuted = v.playsInline = v.loop = true;
  v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.preload = "none"; v.disablePictureInPicture = true; v.tabIndex = -1; v.setAttribute("aria-hidden", "true"); return v; });
function fallback(){
  if (dead) return; dead = true; stop(); canvas.remove(); vids.forEach(v => { v.removeAttribute("src"); v.remove(); });
  const eye = section.querySelector(".eye-b"); if (eye) { if (window.Eye.state !== "off") window.Eye.stop(); eye.remove(); }      // a picture that stands still needs no camera
  photo(); stage.style.cursor = "default";                         // the still has the shape of the window: nothing of it is cut on a phone
}
// the still: for good when there is no WebGL, or underneath until the first film picture has arrived
let still = null;
function photo(){
  if (!still) { still = el("img", "gk-img"); still.alt = ""; still.decoding = "async"; still.onload = () => still.classList.add("on"); const a = stage.clientWidth / (stage.clientHeight || 1); still.src = url(a < 1 ? "still-m.webp" : a < 1.5 ? "still-t.webp" : "still.webp"); stage.insertBefore(still, stage.firstChild); }
  return still;
}

// ---------------------------------------------------------------- shaders
const V300 = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n";
const WAVE = `
uniform sampler2D uA, uB; uniform vec4 uMode; uniform vec4 uHit; uniform vec3 uWv;      // mode: film a glass?, b glass?, gain a, gain b · hit: point, bay pull · front, beat, flat mix
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float dist(vec3 p, vec3 c){ float a = length(p - uHit.xyz), b = length(c - uHit.xyz); return b + (a - b) * uHit.w; }
float after(float d){ return uWv.z >= 0. ? uWv.z : 1. - smoothstep(uWv.x - 6., uWv.x, d); }
float beat(float d){ float q = (d - uWv.x - 1.2) / 2.6; return uWv.y * exp(-q * q); }
const float DARK = .0075;                                                                // a projector never gives black
`;
const V_TILE = V300 + `out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
const F_TILE = V300 + WAVE + `uniform sampler2D uSmp; uniform float uEase; out vec4 o;
void main(){ int t = int(gl_FragCoord.x); vec3 s = vec3(0.);
  for (int i = 0; i < 12; i++) { vec4 q = texelFetch(uSmp, ivec2(i * 2, t), 0), p = texelFetch(uSmp, ivec2(i * 2 + 1, t), 0); float d = length(p.xyz - uHit.xyz), m = after(d);
    vec3 c = m < 1. ? (1. - m) * uMode.z * lin(textureLod(uA, uMode.x > .5 ? q.zw : q.xy, 6.).rgb) : vec3(0.); if (m > 0.) c += m * uMode.w * lin(textureLod(uB, uMode.y > .5 ? q.zw : q.xy, 6.).rgb);
    float b = beat(d); s += c * (1. + b) + DARK + b * .07 * vec3(1., .88, .74); }
  o = vec4(s / 12., uEase); }`;
const V_DOME = V300 + `layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 uv; layout(location=3) in vec4 pc; layout(location=4) in vec4 w0; layout(location=5) in vec4 w1; layout(location=6) in vec4 w2; layout(location=7) in vec4 w3; layout(location=8) in vec4 w4;
uniform mat4 uVP; uniform float uS[18], uFlip; uniform sampler2D uTiles; uniform vec3 uSky, uPark; out vec3 vP, vL, vC, vN; out vec4 vUV; flat out int vK;
void main(){ vP = p; vN = n.xyz / 127.; vK = int(n.w + .5); vUV = uv; vC = pc.xyz / 500.; vec3 l = vec3(0.);
#define T(i) texelFetch(uTiles, ivec2(i, 0), 0).rgb * uS[i]
#define Q(j, W) { vec4 a = W * W; l += a.x * T(j) + a.y * T(j + 1) + a.z * T(j + 2) + a.w * T(j + 3); }
  Q(0, w0) Q(4, w1) Q(8, w2) Q(12, w3)
  vL = l + w4.x * w4.x * uS[16] * uSky + w4.y * w4.y * uS[17] * uPark; gl_Position = uVP * vec4(p.xy, p.z * uFlip, 1.); }`;
const TONE = `vec3 tone(vec3 c){ c = 1. - exp(-max(c * uExp, 0.)); return pow(c, vec3(.4545)) + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }`;
const F_DOME = V300 + WAVE + `uniform float uExp, uLin; in vec3 vP, vL, vC, vN; in vec4 vUV; flat in int vK; out vec4 o; ${TONE}
float hz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main(){ vec3 c;
  if (vK < 2) {
    float d = dist(vP, vC), m = after(d); vec3 f = vec3(0.);
    vec2 g = vUV.zw, a = vUV.xy; if (vK == 1) { vec2 q = vP.xy / vec2(13.1, 23.); g = vec2(.592 + q.x * .115, (.148 - .03 * q.x * q.x) * (.06 + .94 * abs(fract(q.y * 1.5 - .5) * 2. - 1.))); }       // of the glass only the lower edge of the crown was drawn: it is folded on
    vec3 fa = lin(texture(uA, uMode.x > .5 ? g : a).rgb) * uMode.z, fb = lin(texture(uB, uMode.y > .5 ? g : a).rgb) * uMode.w; f = mix(fa, fb, m);
    float al = .64 * (.955 + .09 * hz(vP.xy * .7 + vP.z)), b = beat(d);
    if (vK == 0) { float s = vUV.y / (vUV.x > .3333 && vUV.x < .6667 ? .79 : .85) * 8., w = fwidth(s); al *= 1. - .09 * (1. - smoothstep(.012, .012 + w * 1.4, abs(fract(s + .5) - .5))) * min(1., .05 / w); }
    else { vec2 q = vP.xy / vec2(6.2, 9.); vec2 w = fwidth(q), e = abs(fract(q + .5) - .5); al *= 1. - .30 * (1. - smoothstep(.0, 1., (min(e.x / w.x, e.y / w.y) - .4))) * min(1., .02 / max(w.x, w.y) + .5); }
    c = al * (mix(vL, vec3(dot(vL, vec3(.3, .5, .2))) * vec3(.98, .97, 1.08), .45) * .36 + f * 1.55 * (1. + b) + DARK + b * .07 * vec3(1., .88, .74));
  } else {
    float al = vK == 2 ? .82 : vK == 3 ? .035 : vK == 4 ? .50 : vK == 5 ? .30 : .40, g = dot(vL, vec3(.3, .5, .2)); c = al * mix(vL, vec3(g) * vec3(1., .98, 1.06), vK == 2 || vK == 4 ? .42 : .15);      // white paint
    if (vK == 3) c += beat(length(vP - uHit.xyz)) * .05 * vec3(1., .9, .78);              // the ribs answer
  }
  o = vec4(uLin > .5 ? c : tone(c), 1.); }`;
const V_FLOOR = V300 + `uniform mat4 uVP; out vec3 vP; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = vec3(q * 190., 0.); gl_Position = uVP * vec4(vP, 1.); }`;
const LIGHT = `uniform sampler2D uL0, uL1, uL2, uL3, uL4, uL5, uTiles; uniform float uF[18]; uniform vec3 uFl, uSky, uPark;
vec3 plaza(vec2 p){ vec2 q = (p - uFl.xy) / uFl.z; q = clamp(q, .004, .996); vec3 a[6]; a[0] = textureLod(uL0, q, 0.).rgb; a[1] = textureLod(uL1, q, 0.).rgb; a[2] = textureLod(uL2, q, 0.).rgb; a[3] = textureLod(uL3, q, 0.).rgb; a[4] = textureLod(uL4, q, 0.).rgb; a[5] = textureLod(uL5, q, 0.).rgb;
  vec3 s = vec3(0.); for (int i = 0; i < 16; i++) { float v = a[i / 3][i % 3]; s += v * v * uF[i] * texelFetch(uTiles, ivec2(i, 0), 0).rgb; }
  return s + a[5].g * a[5].g * uF[16] * uSky + a[5].b * a[5].b * uF[17] * uPark; }`;
const F_FLOOR = V300 + LIGHT + `uniform sampler2D uMir; uniform vec3 uEye, uFeet[7]; uniform vec2 uRes; uniform float uExp; in vec3 vP; out vec4 o; ${TONE}
float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float joint(vec2 q, vec2 sz, float w, vec2 fw){ vec2 e = (.5 - abs(fract(q) - .5)) * sz, a = 1. - smoothstep(vec2(w), vec2(w) + fw * 1.3, e); a *= min(vec2(1.), w * 2.2 / fw); return max(a.x, a.y); }
void main(){
  vec3 v = uEye - vP; float d = length(v), cs = v.z / d; vec2 p = mat2(.9945, -.1045, .1045, .9945) * vP.xy, fw = fwidth(p) + 1e-4;
  float in_ = 1. - smoothstep(0., .5, length(vP.xy / vec2(27.6, 32.2)) * 30. - 30.), band = smoothstep(-.05, .05, p.y + 9.2) * in_;
  vec2 s1 = vec2(1.8, .9), q1 = p / s1; q1.x += .5 * mod(floor(q1.y), 2.); vec2 s2 = vec2(.9, .9), q2 = p / s2;
  float a1 = .078 * (.86 + .28 * h1(floor(q1))) * (1. - .55 * joint(q1, s1, .010, fw)), a2 = .235 * (.95 + .10 * h1(floor(q2))) * (1. - .35 * joint(q2, s2, .006, fw));
  float al = mix(a1, a2, band); al = mix(.030, al, in_);
  vec2 far = smoothstep(vec2(34.), vec2(70.), abs(vP.xy)); vec3 L = plaza(vP.xy) * (1. - max(far.x, far.y)); L = mix(L, vec3(dot(L, vec3(.3, .5, .2))) * vec3(1., .97, 1.05), .38);
  float sh = 1.; for (int i = 0; i < 7; i++) { vec2 e = vP.xy - uFeet[i].xy; float r = dot(e, e) / (uFeet[i].z * uFeet[i].z); sh *= 1. - .62 * exp(-r * 9.) - .26 / (1. + r * 1.6) * exp(-r * .12); }      // whoever stands there takes the light of the membrane from the stone around the feet
  // polished stone: the canopy stands in it upside down, drawn long and soft
  vec2 sc = gl_FragCoord.xy / uRes; float ro = mix(.10, .055, band); vec3 m = vec3(0.); float hgt = .5 * ro / max(cs, .03) * .16;
  for (int i = 0; i < 7; i++) { float k = (float(i) - 3.) / 3.; m += textureLod(uMir, sc + vec2((h1(gl_FragCoord.xy + float(i)) - .5) * .003, k * hgt), 2.6 + abs(k)).rgb * (1. - .55 * abs(k)); } m /= 7. - .55 * 4.;
  float f = pow(1. - cs, 5.), F = (.02 + .5 * f) * mix(.09, .80, band) * in_;
  o = vec4(tone((al * L + m * F) * sh), 1.); }`;
const V_TREE = V300 + `layout(location=0) in vec3 p; layout(location=1) in vec4 c; uniform mat4 uVP; uniform float uFlip; out vec3 v; void main(){ v = c.rgb * c.rgb; gl_Position = uVP * vec4(p.xy, p.z * uFlip, 1.); }`;
const F_TREE = V300 + `in vec3 v; uniform float uExp, uLin; out vec4 o; ${TONE} void main(){ vec3 c = v * .34; o = vec4(uLin > .5 ? c : tone(c), 1.); }`;
const V_LAMP = V300 + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; uniform vec2 uRes; uniform float uFlip; out vec2 q; out vec3 c;
void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec4 h = uVP * vec4(a.xy, a.z * uFlip, 1.); float px = max(a.w * 7. / h.w * uRes.x * .5, 5.); h.xy += q * px * 2. / uRes * h.w; gl_Position = h; c = b.yzw * b.x; }`;
const F_LAMP = V300 + `in vec2 q; in vec3 c; out vec4 o; void main(){ float r = dot(q, q); if (r > 1.) discard; float k = exp(-r * 60.) * 1.3 + .10 * exp(-r * 9.) * (1. - r); o = vec4(c * k * .42, 0.); }`;
const V_PPL = V300 + LIGHT + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; uniform vec3 uEye; uniform float uT; out vec2 u; out vec3 vL; out float vH;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 d = normalize(a.xy - uEye.xy), r = vec2(d.y, -d.x); float sway = sin(uT * .43 + a.x * 5.) * .010 * q.y * q.y; vec2 p = a.xy + r * ((q.x - .5) * a.z + sway); u = vec2(mix(b.x, b.y, q.x), 1. - q.y); vH = q.y;
  vL = plaza(a.xy - d * 1.2) * mix(.9, 1.35, q.y); gl_Position = uVP * vec4(p, q.y * a.w - .02, 1.); }`;
const F_PPL = V300 + `uniform sampler2D uPpl; uniform float uExp; in vec2 u; in vec3 vL; in float vH; out vec4 o; ${TONE} void main(){ vec4 t = texture(uPpl, u); if (t.a < .01) discard; o = vec4(tone(pow(t.rgb, vec3(2.2)) * vL), t.a); }`;

// ---------------------------------------------------------------- GL
const D = {}; let R = null, quality = 1, small = false;
function program(vs, fs){                                       // only handed over here; finish() asks for the result once it is there
  const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); return { p, s, u: {} };
}
function finish(q){
  const p = q.p, u = q.u, h = D.h; if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(q.s.map(s => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(p));
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace("[0]", ""); u[k] = gl.getUniformLocation(p, a.name); }
  gl.useProgram(p); for (const n in UNIT) if (u[n]) gl.uniform1i(u[n], UNIT[n]); if (u.uS) gl.uniform1fv(u.uS, h.sv); if (u.uF) gl.uniform1fv(u.uF, h.sf); if (u.uFl) gl.uniform3fv(u.uFl, h.fl); if (u.uSky) gl.uniform3f(u.uSky, .010, .0105, .0135); if (u.uPark) gl.uniform3f(u.uPark, .020, .014, .008); if (u.uFlip) gl.uniform1f(u.uFlip, 1); if (u.uFeet) gl.uniform3fv(u.uFeet, R.feet);
}
const UNIT = { uL0: 2, uL1: 3, uL2: 4, uL3: 5, uL4: 6, uL5: 7, uTiles: 8, uMir: 9, uPpl: 10, uSmp: 11, uA: 0, uB: 1 };
function texture(unit, min, mag){ const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
const fbo = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
let made = 0;
async function setup(){                                           // in small steps, one per picture of the page: nothing here holds up the scrolling
  const my = ++made, gone = () => my !== made || dead || gl.isContextLost(); ready = false; const h = D.h, step = async () => { gl.flush(); await tick(); return gone(); };
  const fl = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"); if (!fl) throw new Error("no float target"); const r = R = {};
  const ksp = gl.getExtension("KHR_parallel_shader_compile"); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.disable(gl.CULL_FACE);
  R.film = FILMS.map(() => { const t = texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); return { t, w: 1, h: 1, has: false }; });
  R.p = { tile: program(V_TILE, F_TILE), dome: program(V_DOME, F_DOME), floor: program(V_FLOOR, F_FLOOR), tree: program(V_TREE, F_TREE), lamp: program(V_LAMP, F_LAMP), ppl: program(V_PPL, F_PPL) }; if (await step()) return;
  R.tiles = texture(UNIT.uTiles, gl.NEAREST, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 16, 1); R.tilesF = fbo(R.tiles); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); R.first = true;
  texture(UNIT.uSmp, gl.NEAREST, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 24, 16, 0, gl.RGBA, gl.FLOAT, new Float32Array(h.smp));
  R.mw = small ? 384 : 768; R.mh = small ? 384 : 384; R.mir = texture(UNIT.uMir, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA16F, R.mw, R.mh); R.mirF = fbo(R.mir); const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, R.mw, R.mh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error("mirror"); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  D.l.forEach((im, i) => { texture(UNIT.uL0 + i, gl.LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); }); if (await step()) return;
  texture(UNIT.uPpl, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, D.ppl); gl.generateMipmap(gl.TEXTURE_2D); if (await step()) return;
  const vao = (buf, st, at, ix, div) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); at.forEach(([n, t, norm, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, st, o); if (div) gl.vertexAttribDivisor(i, 1); }); if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); } gl.bindVertexArray(null); return v; };
  const ub = gl.UNSIGNED_BYTE; R.dome = vao(D.v, 52, [[3, gl.FLOAT, false, 0], [4, gl.BYTE, false, 12], [4, gl.UNSIGNED_SHORT, true, 16], [4, gl.SHORT, false, 24], [4, ub, true, 32], [4, ub, true, 36], [4, ub, true, 40], [4, ub, true, 44], [4, ub, true, 48]], D.ix); if (await step()) return;
  const nq = h.nt / 4, ti = new Uint16Array(nq * 6); for (let i = 0; i < nq; i++) ti.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6); R.tree = vao(D.tv, 16, [[3, gl.FLOAT, false, 0], [4, ub, true, 12]], ti); R.nt = nq * 6;
  R.lamp = vao(new Float32Array(h.lamps.flat()), 32, [[4, gl.FLOAT, false, 0], [4, gl.FLOAT, false, 16]], null, true); R.nl = h.lamps.length;
  const pp = [...h.people].sort((a, b) => b.pos[1] - a.pos[1]); R.ppl = vao(new Float32Array(pp.flatMap(p => [...p.pos, p.w, p.h, p.u0, p.u1, 0, 0])), 32, [[4, gl.FLOAT, false, 0], [4, gl.FLOAT, false, 16]], null, true); R.np = pp.length; R.empty = gl.createVertexArray();
  const ft = []; for (const p of pp) { const dx = p.pos[0] - E0[0], dy = p.pos[1] - E0[1], l = Math.hypot(dx, dy); for (const q of p.w > .9 ? [.29, .76] : [.5]) ft.push(p.pos[0] + dy / l * (q - .5) * p.w, p.pos[1] - dx / l * (q - .5) * p.w, p.h * .30); } while (ft.length < 21) ft.push(0, 0, .01); R.feet = new Float32Array(ft.slice(0, 21));      // where somebody stands: x, y, reach of the shadow
  if (ksp) for (let t0 = performance.now(); performance.now() - t0 < 8000 && !Object.values(R.p).every(q => gl.getProgramParameter(q.p, ksp.COMPLETION_STATUS_KHR));) if (await step()) return;
  for (const k in R.p) { finish(R.p[k]); if (await step()) return; }
  vids.forEach((v, i) => { if (v.readyState >= 2) upload(i); }); for (let k = 0; k < 9; k++) { draw(view(), k); if (await step()) return; }                   // every part drawn once before it is seen
  if (r === R) { ready = true; dirty = true; }
}
function upload(i){
  const v = vids[i], f = R.film[i], w = v.videoWidth, h = v.videoHeight; if (!w) return;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.t);
  if (w !== f.w || h !== f.h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, v); f.w = w; f.h = h; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, v);
  gl.generateMipmap(gl.TEXTURE_2D); f.has = true; fresh[i] = false;
}

// ---------------------------------------------------------------- the visitor's eye
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const spring = (tau, x = 0) => ({ x, v: 0, to(t, dt, u = tau){ const w = 2 / u, e = Math.exp(-w * dt), d = this.x - t, j = (this.v + w * d) * dt; this.v = (this.v - w * j) * e; this.x = t + (d + j) * e; return this.x; } });
// the gaze goes with the hand and the head at once; only the change from one to the other is eased (src 0: nobody, it comes to rest slowly)
const gaze = () => { const b = spring(1), o = spring(1); let src = 0, was = 0; return { x: 0, v: 0, to(t, dt, s, tau){
  if (s !== src) { if (s) { o.x = this.x - t; o.v = this.v; b.x = t; b.v = 0; } else { b.x = this.x; b.v = this.v; o.x = o.v = 0; } src = s; was = t; }
  if (tau) b.to(t, dt, tau); else { b.v = (t - was) / Math.max(dt, .004); b.x = t; } was = t; o.to(0, dt, .22); this.v = b.v + o.v; return this.x = b.x + o.x; } }; };
const E0 = [1.9, -25.6, 1.5], HOME = [-.03, .118], YMAX = .86, PMIN = -.20, PMAX = .62;
let cw = 0, ch = 0, W = 1, H = 1, dpr = 1, foc = 1.1;
function layout(){
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 2) * quality; if (w === cw && h === ch && d === dpr) return;
  cw = w; ch = h; dpr = d; W = Math.max(1, Math.round(w * d)); H = Math.max(1, Math.round(h * d)); canvas.width = W; canvas.height = H; dirty = true;
  const a = w / h; foc = a > 2 ? 2.071 / a : 1 / Math.tan((a > 1.5 ? 88 : 80) * Math.PI / 360);      // wider than the still: more to the sides, the same height
}
const sYaw = spring(.5), sPit = spring(.5), sPx = gaze(), sPy = gaze(), sX = gaze(), sY = gaze(), sZ = gaze(), idle = spring(2.6, reduce ? 0 : 1);
let tYaw = 0, tPit = 0, tPx = 0, tPy = 0, gYaw = 0, gPit = 0, turnT = .06, over = 0, away = false, clock = 0, home = -1;       // home: seconds since a finger let go
function view(){
  const tall = cw / ch < 1 ? .137 : cw / ch < 1.5 ? .03 : 0, i = idle.x, ya = HOME[0] + clamp(sYaw.x + sPx.x * .085 + i * (.075 * Math.sin(clock * .121) + .045 * Math.sin(clock * .0737)), -1.3, 1.3), pi = HOME[1] + tall + clamp(sPit.x + sPy.x * .055 + i * .028 * Math.sin(clock * .0971), -.3, .7);
  const c = Math.cos(ya), s = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi), eye = [E0[0] + sX.x * c + sZ.x * s + i * .05 * Math.sin(clock * .19), E0[1] - sX.x * s + sZ.x * c, E0[2] + sY.x];
  const f = [s * cp, c * cp, sp], r = [c, -s, 0], u = [-s * sp, -c * sp, cp], fx = foc, fy = foc * cw / ch, dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], n = .3, z = 400, A = (z + n) / (n - z), B = 2 * z * n / (n - z), e = [-dt(r, eye), -dt(u, eye), dt(f, eye)];
  return { eye, f, r, u, fx, fy, vp: new Float32Array([fx * r[0], fy * u[0], -A * f[0], f[0], fx * r[1], fy * u[1], -A * f[1], f[1], fx * r[2], fy * u[2], -A * f[2], f[2], fx * e[0], fy * e[1], A * e[2] + B, -e[2]]) };
}

// ---------------------------------------------------------------- the films and the beat
let cur = 0, nxt = -1, wave = null, queued = null, autoN = 0, exposure = 1; const fresh = FILMS.map(() => false), asked = FILMS.map(() => false), RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
const hit = new Float32Array([0, 29, 10, .3]), AUTO = [[0, 27, 12], [-24, -4, 8], [24, -4, 8], [0, 4, 19]];
function want(i){
  if (asked[i]) return; asked[i] = true; const v = vids[i]; stage.appendChild(v); v.src = url(FILMS[i].f + (small ? "-m" : "") + ".mp4"); v.preload = "auto";
  const f = () => { fresh[i] = true; dirty = true; v._cb = performance.now(); v.requestVideoFrameCallback(f); }; if (RVFC) v.requestVideoFrameCallback(f);
  v.addEventListener("loadeddata", () => { fresh[i] = true; dirty = true; if (reduce || refused) pose(i); if (i === cur) play(i); });
  v.addEventListener("seeked", () => { fresh[i] = true; dirty = true; });
  v.addEventListener("error", () => { v._bad = true; if (i === cur && !(R && R.film[i].has)) { const n = (i + 1) % FILMS.length; if (!vids[n]._bad) { cur = n; want(n); play(n); } else photo(); } }); v.load(); i === cur ? play(i) : prime(i);
}
// a phone fetches a film only once it plays, and in low power mode it plays none before a touch: then the films stand still at a full picture, and the first touch lets them run
const POSE = [9.5, 6]; let refused = false, held = 0;
const pose = i => { const v = vids[i]; if (!v._s && v.readyState >= 1 && v.currentTime < .2) { v._s = 1; try { v.currentTime = POSE[i]; } catch (e) {} } };
const no = i => e => { if (!e || e.name !== "NotAllowedError") return; refused = true; pose(i); if (!R || !R.film[cur].has) photo(); };
const play = i => { if (visible && running && !reduce && !vids[i]._bad) { const p = vids[i].play(); if (p) p.then(() => { refused = false; if (i !== cur && i !== nxt) vids[i].pause(); }, no(i)); } };
function prime(i){                                              // played for a moment, unseen, so that it is there when it is called
  if (reduce || refused || vids[i]._bad) return; const v = vids[i], p = v.play();
  if (p) p.then(() => { if (running && (i === cur || i === nxt)) return; v.pause(); if (i !== cur && i !== nxt) try { v.currentTime = 0; } catch (e) {} }, no(i));
}
for (const n of ["pointerup", "touchend", "click", "keydown"]) addEventListener(n, () => { if (!refused || dead) return; refused = false; FILMS.forEach((_, i) => { if (asked[i]) prime(i); }); }, { passive: true, capture: true });
function beat(p){
  if (!R || !R.film[cur].has) return;
  if (wave) { if (wave.t > wave.T * .5) queued = p; return; }
  const n = (cur + 1) % FILMS.length, ok = vids[n].readyState >= 2 && !vids[n]._bad; want(n);
  let far = 0; const V = D.pos; for (let i = 0; i < V.length; i += 33) far = Math.max(far, Math.hypot(V[i] - p[0], V[i + 1] - p[1], V[i + 2] - p[2]));
  hit.set(p, 0); wave = { t: 0, T: reduce ? 1.2 : 1.6 + far / 24, far: far + 8, change: ok };
  if (ok) { nxt = n; if (!reduce) { try { if (vids[n].currentTime > .1 && !refused) vids[n].currentTime = 0; } catch (e) {} play(n); } }
}
function stepFilms(dt){
  if (wave) { wave.t += dt; if (wave.t >= wave.T) { if (wave.change) { vids[cur].pause(); cur = nxt; if (!reduce) want((cur + 1) % FILMS.length); } nxt = -1; wave = null; if (queued) { const q = queued; queued = null; beat(q); } } }
  else if (refused) { if ((held += dt) > 9) { held = 0; beat(AUTO[autoN++ % 4]); } }                // standing pictures still take turns
  else if (!reduce) { const v = vids[cur]; if (v.duration && v.currentTime > v.duration - 3.9 && vids[(cur + 1) % FILMS.length].readyState >= 3) beat(AUTO[autoN++ % 4]); }
}
function waveU(u){
  const n = nxt >= 0 ? nxt : cur, a = FILMS[cur], b = FILMS[n]; gl.uniform4f(u.uMode, a.g, b.g, a.gain, b.gain); gl.uniform4fv(u.uHit, hit);
  if (!wave) { gl.uniform3f(u.uWv, -99, 0, -1); return; }
  const x = wave.t / wave.T, e = x < .5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x), F = -5 + (wave.far + 5) * mix(x, e, .55);
  gl.uniform3f(u.uWv, wave.change || !reduce ? F : -99, reduce ? 0 : .62 * smooth(0, .14, x) * (1 - .6 * smooth(.3, 1, x)), reduce ? smooth(0, 1, x) : wave.change ? -1 : 0);
}

// ---------------------------------------------------------------- draw
function draw(v, only){                                           // only: one part of it, for the preparation
  const P = R.p, n = nxt >= 0 ? nxt : cur, on = k => only === undefined || only === k; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.film[cur].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.film[n].t);
  // sixteen mean colours; they follow the film softly, so that fireworks never flash the plaza
  if (on(0)) { gl.bindFramebuffer(gl.FRAMEBUFFER, R.tilesF); gl.viewport(0, 0, 16, 1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.tile.p); gl.bindVertexArray(R.empty); waveU(P.tile.u); gl.uniform1f(P.tile.u.uEase, R.first ? 1 : ease); gl.drawArrays(gl.TRIANGLES, 0, 3); if (R.film[cur].has) R.first = false; gl.disable(gl.BLEND); }
  const scene = (flip, w, h, lin, k) => {
    gl.viewport(0, 0, w, h); gl.clearColor(lin ? .0006 : .012, lin ? .0006 : .012, lin ? .0009 : .017, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); let q;
    if (on(k)) { q = P.tree; gl.useProgram(q.p); gl.bindVertexArray(R.tree); gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform1f(q.u.uFlip, flip); gl.uniform1f(q.u.uExp, exposure); gl.uniform1f(q.u.uLin, lin); gl.drawElements(gl.TRIANGLES, R.nt, gl.UNSIGNED_SHORT, 0); }
    if (on(k + 1)) { q = P.dome; gl.useProgram(q.p); gl.bindVertexArray(R.dome); gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform1f(q.u.uFlip, flip); gl.uniform1f(q.u.uExp, exposure); gl.uniform1f(q.u.uLin, lin); waveU(q.u); gl.drawElements(gl.TRIANGLES, D.h.ni, gl.UNSIGNED_SHORT, 0); }
  };
  const lamps = (flip, w, h) => { const q = P.lamp; gl.useProgram(q.p); gl.bindVertexArray(R.lamp); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform1f(q.u.uFlip, flip); gl.uniform2f(q.u.uRes, w, h); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R.nl); gl.depthMask(true); gl.disable(gl.BLEND); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.mirF); scene(-1, R.mw, R.mh, 1, 1); if (on(3)) { lamps(-1, R.mw, R.mh); gl.activeTexture(gl.TEXTURE0 + UNIT.uMir); gl.bindTexture(gl.TEXTURE_2D, R.mir); gl.generateMipmap(gl.TEXTURE_2D); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); scene(1, W, H, 0, 4); let q;
  if (on(6)) { q = P.floor; gl.useProgram(q.p); gl.bindVertexArray(R.empty); gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform3fv(q.u.uEye, v.eye); gl.uniform2f(q.u.uRes, W, H); gl.uniform1f(q.u.uExp, exposure); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  if (on(7)) lamps(1, W, H);
  if (on(8)) { q = P.ppl; gl.useProgram(q.p); gl.bindVertexArray(R.ppl); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(q.u.uVP, false, v.vp); gl.uniform3fv(q.u.uEye, v.eye); gl.uniform1f(q.u.uT, clock); gl.uniform1f(q.u.uExp, exposure); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R.np); gl.disable(gl.BLEND); }
}

// ---------------------------------------------------------------- loop
let raf = 0, running = false, visible = false, lost = false, ready = false, dirty = true, lastT = 0, slow = 0, drag = null, ease = 1, avg = .0167, gov = 0;
function step(dt){
  if (canvas.classList.contains("on")) clock += dt;               // it sets out from the view of the still
  ease = 1 - Math.exp(-dt / .16); idle.to(reduce || drag ? 0 : 1, dt);
  if (home >= 0 && !drag) { home += dt; const k = Math.exp(-dt * .55 * smooth(3, 7, home)); tYaw *= k; tPit *= k; if (home > 22) home = -1; }      // after a touch the gaze wanders back to the middle by itself
  if (!drag && Math.abs(gYaw) + Math.abs(gPit) > 1e-3) { tYaw = soft(tYaw + gYaw * dt, -YMAX, YMAX); tPit = soft(tPit + gPit * dt, PMIN, PMAX); const k = Math.exp(-dt / .3); gYaw *= k; gPit *= k; }      // let go in motion, the gaze runs out by itself
  sYaw.to(tYaw, dt, turnT); sPit.to(tPit, dt, turnT);
  const E = window.Eye, live = E && E.live;                       // the visitor's own head, once the camera is on, moves the same viewpoint
  const s = live ? -1 : over, tau = live ? 0 : over ? .06 : .55;      // the head comes already steadied from eye.js
  sPx.to(live ? clamp(E.x * 2.4, -1.6, 1.6) : tPx, dt, s, tau); sPy.to(live ? clamp(E.y * 2.4, -1.4, 1.4) : tPy, dt, s, tau);
  sX.to(live ? clamp(E.x * 3.2, -1.6, 1.6) : tPx * .22, dt, s, tau); sY.to(live ? clamp(E.y * 1.4, -.5, .7) : tPy * .06, dt, s, tau); sZ.to(live ? clamp((1 - E.z) * 4, -1.5, 1.8) : 0, dt, s, tau);
  stepFilms(dt);
}
function render(){ if (lost || dead || !ready) return; for (const i of [cur, nxt]) if (i >= 0 && fresh[i] && vids[i].readyState >= 2) upload(i); draw(view()); dirty = false; if (R.film[cur].has) { canvas.classList.add("on"); want((cur + 1) % FILMS.length); } if (still && !dead && R.film[cur].has) { const s = still; still = null; setTimeout(() => s.remove(), 1000); } }
const moving = () => wave || drag || Math.abs(sYaw.v) + Math.abs(sPit.v) + Math.abs(sPx.v) + Math.abs(sPy.v) + Math.abs(sX.v) > 2e-4;
function frame(t){
  if (!running) return; const raw = (t - lastT) / 1000, dt = clamp(raw, 0, 1 / 30); lastT = t;
  for (const i of [cur, nxt]) if (i >= 0 && !vids[i].paused && (!RVFC || t - (vids[i]._cb || 0) > 300) && vids[i].currentTime !== vids[i]._ct) { vids[i]._ct = vids[i].currentTime; fresh[i] = true; }
  // a machine that cannot keep up gets fewer pixels; if that does not help (a screen or a battery saver that runs at 30), it gets them back
  if (raw < .1 && ready && gov >= 0) { avg += (raw - avg) * .03; slow = slow * .97 + (raw > .0215 ? .03 : 0); if (slow > .8 && quality > .55) { if (gov && avg > gov * .92) { quality = 1; gov = -1; } else { gov = avg; quality *= .8; } slow = 0; layout(); } }
  step(dt); if (!reduce || dirty || moving()) render(); raf = requestAnimationFrame(frame);
}
function start(){ if (running || !visible || dead || document.hidden) return; running = true; lastT = performance.now(); if (asked[cur]) play(cur); if (nxt >= 0) play(nxt); raf = requestAnimationFrame(frame); }
function stop(){ running = false; cancelAnimationFrame(raf); vids.forEach(v => { if (!v.paused) v.pause(); }); }

// ---------------------------------------------------------------- hand
const soft = (x, a, b) => { const m = .16; return x > b - m ? b - m + m * Math.tanh((x - b + m) / m) : x < a + m ? a + m + m * Math.tanh((x - a - m) / m) : x; };
function aim(x, y){                                              // which point of the membrane lies under the hand; next to it, the nearest one
  const v = view(), a = (x / cw * 2 - 1) / v.fx, b = (1 - y / ch * 2) / v.fy, d = [0, 1, 2].map(i => v.f[i] + v.r[i] * a + v.u[i] * b), l = Math.hypot(...d); let best = -2, p = AUTO[0]; const V = D.pos;
  for (let i = 0; i < V.length; i += 3) { const X = V[i] - v.eye[0], Y = V[i + 1] - v.eye[1], Z = V[i + 2] - v.eye[2], c = (X * d[0] + Y * d[1] + Z * d[2]) / l / Math.hypot(X, Y, Z); if (c > best) { best = c; p = [V[i], V[i + 1], V[i + 2]]; } }
  return p;
}
stage.addEventListener("pointerdown", e => { if (e.button || !e.isPrimary) return; home = -1; gYaw = gPit = 0; turnT = .06; tYaw = sYaw.x; tPit = sPit.x; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.offsetX, y0: e.offsetY, yw: tYaw, pt: tPit, vx: 0, vy: 0, at: performance.now(), t0: performance.now(), far: 0, touch: e.pointerType === "touch" }; try { stage.setPointerCapture(e.pointerId); } catch (_) {} });
stage.addEventListener("pointermove", e => {
  if (drag && e.pointerId === drag.id) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 2 * Math.atan(1 / foc) / cw * 1.15, n = performance.now(), wy = tYaw, wp = tPit; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (drag.far < (drag.touch ? 8 : 5)) return; stage.classList.add("drag");
    if (drag.touch && !drag.turn) { if (Math.abs(dx) < Math.abs(dy)) return; drag.turn = true; drag.x = e.clientX; drag.y = e.clientY; drag.at = n; return; }      // up and down belongs to the page; a finger that has set out sideways owns the whole view
    tYaw = soft(drag.yw - dx * k, -YMAX, YMAX); tPit = soft(drag.pt + dy * k * (drag.touch ? .8 : 1), PMIN, PMAX);
    const q = Math.max((n - drag.at) / 1000, .008); drag.vx = mix(drag.vx, (tYaw - wy) / q, .3); drag.vy = mix(drag.vy, (tPit - wp) / q, .3); drag.at = n;
  } else if (e.pointerType === "mouse" && !reduce) { if (!over || away) { over++; away = false; } tPx = clamp(e.offsetX / cw * 2 - 1, -1, 1); tPy = clamp(1 - e.offsetY / ch * 2, -1, 1); }
  dirty = true;
});
const up = e => {
  if (!drag || e.pointerId !== drag.id) return; const g = drag, n = performance.now(); drag = null; away = true; stage.classList.remove("drag");
  if (g.touch) home = 0;
  if (e.type === "pointerup" && g.far < (g.touch ? 10 : 7) && n - g.t0 < 500 && ready) { play(cur); beat(aim(g.x0, g.y0)); }
  else if (e.type === "pointerup" && n - g.at < 90 && (!g.touch || g.turn)) { gYaw = clamp(g.vx, -2, 2) * .73; gPit = clamp(g.vy, -2, 2) * .73; }
};
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(n, up);
stage.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { tPx = tPy = 0; over = 0; } });
stage.addEventListener("dragstart", e => e.preventDefault());
stage.addEventListener("keydown", e => { const q = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (q) { e.preventDefault(); home = -1; gYaw = gPit = 0; turnT = .35; tYaw = clamp(tYaw + q[0] * .22, -YMAX, YMAX); tPit = clamp(tPit + q[1] * .14, PMIN, PMAX); dirty = true; } else if ((e.key === "Enter" || e.key === " ") && ready) { e.preventDefault(); beat(aim(cw / 2, ch * .35)); } });

// ---------------------------------------------------------------- assets
let loading = false;
async function geometry(get){                                    // packed by _src/zip.py; a browser that cannot unpack takes the plain file
  if (!("DecompressionStream" in window)) return (await get("dome.bin")).arrayBuffer();
  try {
    const z = await (await get("dome.z")).arrayBuffer(), m = new Uint8Array(z, 0, 2), b = m[0] === 31 && m[1] === 139 ? await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : z;
    const a = new Uint8Array(b), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    const turn = (o, c, w) => { const t = a.slice(o, o + c * w); for (let k = 0, p = 0; k < w; k++) for (let i = 0, q = o + k; i < c; i++, q += w) a[q] = t[p++]; };
    turn(4 + n, h.n, 52); turn(4 + n + h.n * 52 + Math.ceil(h.ni / 2) * 4, h.nt, 16); return b;
  } catch (e) { return (await get("dome.bin")).arrayBuffer(); }
}
async function load(){
  if (loading || dead) return; loading = true; layout(); small = cw * Math.min(devicePixelRatio || 1, 2) < 1300 || Math.min(screen.width, screen.height) < 600; photo();
  const get = async f => { const r = await fetch(url(f)); if (!r.ok) throw new Error(f + " " + r.status); return r; }, img = async f => createImageBitmap(await (await get(f)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const [b, ppl, ...l] = await Promise.all([geometry(get), img("people.webp"), ...[0, 1, 2, 3, 4, 5].map(i => img(`l${i}.webp`))]);
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const v = new Uint8Array(b, o, h.n * 52); o += h.n * 52; const ix = new Uint16Array(b, o, h.ni); o += Math.ceil(h.ni / 2) * 4; const tv = new Uint8Array(b, o, h.nt * 16);
  const all = new Float32Array(b.slice(4 + n, 4 + n + h.n * 52)), kd = new Int8Array(b, 4 + n, h.n * 52), pos = []; for (let i = 0; i < h.n; i++) if (kd[i * 52 + 15] < 2) pos.push(all[i * 13], all[i * 13 + 1], all[i * 13 + 2]);
  Object.assign(D, { h, v, ix, tv, l, ppl, pos: new Float32Array(pos) }); want(0); await setup();
}
const fail = e => { console.error("[fx] chungju-gugak-on:", e); fallback(); };

// ---------------------------------------------------------------- boot
if (!gl) { fallback(); return; }
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; canvas.classList.remove("on"); if (R) photo(); giveUp(); });
function giveUp(){ setTimeout(() => { if (lost && !dead) document.hidden ? giveUp() : fallback(); }, 6000); }                     // the still stands in; if the picture does not come back, it stays
canvas.addEventListener("webglcontextrestored", () => { lost = false; if (!D.h || dead) return; fresh.fill(true); setup().catch(fail); });
new ResizeObserver(() => { if (dead) return; layout(); if (visible && ready) render(); }).observe(stage);
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(section, "1200px 0px", photo, true); ahead(section, "1200px 0px", () => load().catch(fail));      // its still first: it weighs little
new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; visible ? start() : stop(); }).observe(stage);
document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
if (window.Eye && window.Eye.attach) window.Eye.attach(section);
})();
