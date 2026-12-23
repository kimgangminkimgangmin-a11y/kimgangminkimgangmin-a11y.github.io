/*
  Remnant — section fx: "The mirror field"

  The steam ship of the game runs on a sheet of still water while the day turns around it.
  One input: press and hold (pointer, finger, E as in the game, or Space) builds steam, letting go blows the whistle and the ship
  leaps. The closer the needle comes to the red the further it goes; in the red the safety valve opens.
  The way travelled is the clock: fog, silver morning, golden noon, dusk, stars, fog again.
  Over the ship, or while steam is building, the hull opens and shows the engine room and Rito at the furnace.

  Everything is cut from the game's own frames (see content/fx/remnant/_src/): hull, cutaway, wheels, hub, rods,
  gears, bell, Rito's parts, scenery and skies. Wheels, rods, gears, needle, fire, smoke, light, water are live.
  Raw WebGL2, one sprite batch into a half-frame buffer, one mirror pass. No library, no text.

  Played large, and in landscape on a phone: _stage.js. Sound: remnant/sound.js, where every hook called here by snd.hit / snd.loop is listed.

  Markup: <section class="fx" id="fx" data-img="…" data-imgs='["…"]' aria-label="…">
  Assets: "<this script's folder>/remnant/" (or data-fx-base).
*/
(() => {
"use strict";
const section = document.getElementById("fx");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";
const SCRIPT = document.currentScript && document.currentScript.src;
let imgs = []; try { imgs = JSON.parse(section.dataset.imgs || "[]"); } catch (e) { imgs = []; }
const FALLBACK = section.dataset.img || imgs[0] || "";
const BASE = section.dataset.fxBase || (SCRIPT ? new URL("remnant/", SCRIPT).href : "");
const ASSET_V = "4";
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DEBUG = /[?&]rfx\b/.test(location.search);
const HAND = matchMedia("(pointer: coarse)").matches, SMALL = HAND && Math.min(screen.width, screen.height, innerWidth, innerHeight) < 560;      // a phone, upright or on its side

// ------------------------------------------------------------------ atlas (written by _src/mirror-field/pack.py)
const ATLAS = /*ATLAS*/{"ext":[0,0,0,2100,720],"int":[0,0,728,2100,720],"wheelR":[0,2108,0,540,540],"hub":[0,2656,0,540,540],"glow":[0,2108,548,1050,360],"hot":[0,2108,916,1050,360],"wheelF":[0,3166,916,352,352],"gBig":[0,3526,916,248,248],"plate":[0,2108,1284,460,230],"gUp":[0,2576,1284,168,168],"gLow":[0,2752,1284,166,166],"gRoof":[0,2926,1284,152,152],"head":[0,3086,1284,201,128],"rod":[0,3295,1284,700,124],"can":[0,0,1522,104,124],"body":[0,112,1522,122,108],"cape":[0,242,1522,177,100],"cabwin":[0,427,1522,139,86],"cabbars":[0,574,1522,139,86],"bell":[0,721,1522,84,76],"fork":[0,813,1522,364,68],"slotA":[0,1185,1522,72,68],"slotB":[0,1265,1522,72,68],"tail":[0,1345,1522,80,58],"lid":[0,1433,1522,41,52],"tieL":[0,1482,1522,23,38],"tieR":[0,1513,1522,23,36],"cross":[0,1544,1522,72,33],"foot":[0,1624,1522,67,29],"pupil":[0,1699,1522,17,25],"knot":[0,1724,1522,22,23],"clap":[0,1754,1522,16,16],"_ship":[4096,1648],"gear":[1,0,0,1248,1248],"statue":[1,1256,0,520,1177],"ring":[1,1784,0,760,900],"planet":[1,2552,0,1335,670],"light":[1,0,1256,270,667],"pole":[1,278,1256,150,640],"air":[1,436,1256,930,567],"bridge":[1,1374,1256,574,492],"wreck":[1,1956,1256,730,427],"crane":[1,2694,1256,840,132],"cloud0":[1,0,1931,1500,130],"cloud1":[1,1508,1931,1500,130],"cloud2":[1,0,2069,1500,130],"_world":[4096,2200]}/*END*/;

// ------------------------------------------------------------------ markup + scoped style
const style = document.createElement("style");
style.textContent = `
#fx{height:auto;min-height:0;overflow:visible;background:transparent;padding:0 0 calc(var(--sec,120px)*.2);box-sizing:border-box}
#fx .rm-hold{position:relative;width:var(--col,84vw);margin:0 auto;aspect-ratio:2/1;max-height:82vh}
#fx .rm-box:not(.big){position:absolute;inset:0}
#fx .rm-stage{position:relative;width:100%;height:100%;overflow:hidden;background:linear-gradient(#58595d,#b9babc 42%,#e9e9ea 65.5%,#f4f4f4 66%,#c9cacd 68%,#5e5f64);
  cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;outline:none}
#fx .rm-stage:focus-visible:not(.by-hand){outline:1px solid #8F877B;outline-offset:6px}
#fx .rm-stage canvas,#fx .rm-stage img{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;-webkit-user-drag:none}
#fx .rm-stage img{object-fit:cover}
#fx .rm-stage canvas{opacity:0;transition:opacity 1.4s ease}
#fx .rm-stage.on canvas{opacity:1}
@media (max-width:1000px){#fx .rm-hold{aspect-ratio:3/2}}
@media (max-width:620px){#fx .rm-hold{aspect-ratio:1/1;max-height:none}}      /* the whole ship, its sky and its reflection */
@media (max-width:1000px){#fx .rm-hold.still{aspect-ratio:16/9}}      /* the picture that stands in is never cropped */
`;
section.appendChild(style);
const stage = document.createElement("div");
stage.className = "rm-stage"; stage.tabIndex = 0; stage.setAttribute("role", "button");
stage.setAttribute("aria-label", section.getAttribute("aria-label") || "Remnant");
const hold = document.createElement("div"), box = document.createElement("div"); hold.className = "rm-hold"; box.className = "rm-box"; box.appendChild(stage); hold.appendChild(box); section.appendChild(hold);
const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); stage.appendChild(canvas);
// the large stage and the sound come as files of their own; without them the scene is simply as it stands in the page
const plain = p => { const r = stage.getBoundingClientRect(); return { x: p.clientX - r.left, y: p.clientY - r.top, w: r.width || 1, h: r.height || 1 }; };
let big = { on: false, turn: false, local: plain }, covered = false, mark = null, meant = null, snd = { hit(){}, loop(){}, zones(){}, ear(){}, tick(){}, want(){}, state(){}, touch(){} };
if (SCRIPT) import(new URL("_stage.js" + new URL(SCRIPT).search, SCRIPT).href).then(async M => {
  if (hold.classList.contains("still")) return; mark = M.mark; meant = M.meant;
  big = M.bigStage({ hold, box, el: stage, cover(v){ covered = v; if (v) { letGo(); stop(); } else start(); }, change(b){ letGo(); quality = 1; fixed = false; slow = was = 0; if (b.on) { sharpen(); snd.touch(); } snd.state({ big: b.on }); layout(); if (ready) { place(); draw(0); } start(); } });
  const A = await import(new URL("sound.js" + new URL(SCRIPT).search, BASE).href); await A.ready; snd = A.scene(section, box); snd.button(big.bar, M.svg); snd.state({ live: !!raf });
}).catch(e => { if (DEBUG) console.error(e); });

function fallback(){
  stop(); canvas.style.display = "none"; hold.classList.add("still"); if (big.hide) big.hide();
  if (stage.querySelector("img") || !FALLBACK) return;
  const i = new Image(); i.alt = ""; i.decoding = "async"; i.draggable = false; i.src = FALLBACK; stage.appendChild(i);
}

// ------------------------------------------------------------------ small maths
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + Math.random() * (b - a);
const n1 = x => Math.sin(x) * .6 + Math.sin(x * 2.3 + 1.7) * .3 + Math.sin(x * 5.1 + .4) * .1;
const I = () => [1, 0, 0, 1, 0, 0];
const tr = (m, x, y) => [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const ro = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; };
const sc = (m, x, y = x) => [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]];
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const rgb = (r, g, b) => [r / 255, g / 255, b / 255];

// ------------------------------------------------------------------ GL
let gl, P1, P2, vao1, vao2, vbo, ibo, tex = {}, fbo = null, ftex = null, fw = 0, fh = 0, lost = false;
const NF = 24, MAXV = 24000;
const buf = new Float32Array(MAXV * NF); let nv = 0, ni = 0; const idx = new Uint16Array(MAXV * 2);

const VS = `#version 300 es
layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in vec4 a3;layout(location=4) in vec4 a4;layout(location=5) in vec4 a5;
uniform vec4 uView;out vec2 uv;out vec4 mul,add,cl,ex;out vec2 scr;flat out int mode;out vec2 m;
void main(){vec2 p=a0.xy*uView.xy+uView.zw;gl_Position=vec4(p,0.,1.);scr=p*.5+.5;uv=a0.zw;mul=a1;add=a2;cl=a4;m=a3.xy;mode=int(a3.z+.5);ex=vec4(a3.w,a5.xyz);}`;
const FS = `#version 300 es
precision highp float;
in vec2 uv;in vec4 mul,add,cl,ex;in vec2 scr,m;flat in int mode;out vec4 o;
uniform sampler2D A,B,S0,S1,S2;uniform float uT,uOpen,uPx;uniform vec4 uIris;
uniform vec4 uW;uniform float uW4;uniform vec4 uSk;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 sky(vec2 s){                                    // s.y: 0 at the horizon, 1 at the top of the frame
  vec2 q=vec2(uSk.x+(s.x-.5)*uSk.y,1.-s.y*uSk.z);q=clamp(q,vec2(.004),vec2(.996));
  vec3 c=vec3(0.);
  vec3 mo=texture(S1,q).rgb;
  if(uW.x>0.){c+=uW.x*mix(mo,vec3(.775,.785,.80)*(1.-.16*s.y*s.y),.72);}
  if(uW.y>0.){float a=atan(s.x-.50,1.42-s.y)*9.;float r=smoothstep(.52,.6,vn(vec2(a*1.6+3.,2.)))*.6+smoothstep(.5,.7,vn(vec2(a*3.1+9.,5.)))*.4;
    c+=uW.y*(mo+r*.045*smoothstep(.02,.45,s.y)*smoothstep(1.,.62,s.y)*smoothstep(3.4,1.2,abs(a)));}
  if(uW.z>0.)c+=uW.z*texture(S0,q).rgb;
  if(uW.w>0.){vec3 n=texture(S0,q).rgb;float l=dot(n,vec3(.333));vec3 d=mix(vec3(.93,.50,.30),vec3(.42,.30,.40),smoothstep(.0,.55,s.y));d=mix(d,vec3(.17,.155,.25),smoothstep(.45,1.,s.y));
    c+=uW.w*mix(d*(.45+.62*l),n*vec3(1.02,.70,.50),.28);}
  if(uW4>0.)c+=uW4*texture(S2,q).rgb;
  return c;}
void main(){
  float a=1.;vec4 t;vec3 c;
  if(mode==0||mode==8)t=texture(A,uv,-.6);else if(mode==1||mode==4||mode==7)t=texture(B,uv,-.6);
  if(mode<=2||mode==4||mode==5||mode==8||mode>=10){
    if(cl.x<0.)a*=smoothstep(cl.w-1.,cl.w+1.,distance(m,cl.yz));
    else if(cl.z>cl.x){vec2 e=max(fwidth(m),vec2(1e-4));vec2 l=clamp((m-cl.xy)/e+.5,0.,1.)*clamp((cl.zw-m)/e+.5,0.,1.);a*=l.x*l.y;}
  }
  if(ex.x>.5&&ex.x<2.5){float d=distance(m,uIris.xy)+(vn(m*.02+uT*.4)-.5)*70.;float k=1.-smoothstep(uIris.z-60.,uIris.z+14.,d);a*=ex.x<1.5?1.-k:clamp(k*5.,0.,1.);if(a<=0.)discard;}
  if(mode==0){o=vec4(t.rgb*mul.rgb+add.rgb*t.a,t.a)*mul.a*a;o.rgb=max(o.rgb,0.);}
  else if(mode==1||mode==4){
    if(t.a<.002)discard;vec3 s=t.rgb/t.a;
    c=mode==1?mul.rgb*(1.+(s.r-.5)*add.a):s*mul.rgb+add.rgb;
    float f=clamp(ex.y+ex.z*exp(-max(m.y,0.)/ex.w),0.,1.);c=mix(c,sky(scr),f);a*=t.a*mul.a;o=vec4(c*a,a);}
  else if(mode==2){float d=length(uv);float w=fwidth(d);a*=smoothstep(1.,min(cl.x*0.+ex.y,1.-w),d)*mul.a;o=vec4(mul.rgb*a,a*(1.-add.a));}
  else if(mode==3){o=vec4(mul.rgb*mul.a,mul.a*(1.-add.a));}
  else if(mode==5){float e=1.-uv.y*uv.y;float b=pow(max(0.,1.-uv.x),1.5)*smoothstep(0.,.95,e)*mix(.8,1.,e);b*=.82+.36*vn(vec2(uv.x*7.-uT*.5,uv.y*1.6+3.));b*=smoothstep(0.,.012,uv.x);o=vec4(mul.rgb*mul.a*b*a,0.);}
  else if(mode==6){c=sky(scr);o=vec4(c+(h21(gl_FragCoord.xy+fract(uT))-.5)/200.,1.);}
  else if(mode==7){if(t.a<.002)discard;vec3 s=t.rgb/t.a;c=mix(sky(scr),mul.rgb,.55);c=mix(c,c*.74,s.r*add.a);c=mix(c,add.rgb,s.g*.9);a=t.a*mul.a;o=vec4(c*a,a);}
  else if(mode==8){o=vec4(t.rgb*mul.rgb*mul.a*a,0.);}
  else if(mode==9){vec2 q=abs(uv);float d=length(uv);float s=smoothstep(.16,.06,d)+pow(max(0.,1.-d),3.)*(smoothstep(.045,.0,q.x)+smoothstep(.045,0.,q.y))*.9;o=vec4(mul.rgb*s*mul.a,0.);}
  else if(mode==10){float w=fwidth(uv.y);a*=smoothstep(1.,1.-max(w*1.5,ex.y),abs(uv.y))*mul.a;o=vec4(mul.rgb*a,a*(1.-add.a));}
  else if(mode==11){                                  // furnace door: flat tongues of fire
    vec2 q=uv;float T=uT*2.6;float w=(vn(vec2(q.x*3.+T*.35,T))*.6+vn(vec2(q.x*7.-T*.3,T*1.9))*.4);float h=ex.y*(.45+w*1.05)*(1.-.5*pow(abs(q.x-.5)*2.,2.));
    float y=1.-q.y;c=mix(vec3(.13,.05,.05),vec3(.42,.10,.06),ex.y);c=mix(c,vec3(.93,.29,.13),step(y,h));c=mix(c,vec3(1.,.55,.20),step(y,h*.68));c=mix(c,vec3(1.,.86,.50),step(y,h*.36));o=vec4(c,1.)*a*mul.a;}
  else if(mode==12){vec2 q=abs(uv);a=smoothstep(1.,.86,q.y)*smoothstep(1.,.55,q.x)*mul.a;o=vec4(mul.rgb*a,a*(1.-add.a));}
  else o=vec4(1.,0.,1.,1.);
}`;
const VS2 = `#version 300 es
layout(location=0) in vec2 p;out vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS2 = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D F;uniform vec4 uR;uniform vec4 uV;uniform vec4 uTint;uniform vec4 uLine;uniform vec4 uShip;uniform float uT;uniform vec3 uDeep;
// uR: canvas px w,h, horizon (0..1 from the top), units per canvas height · uV: way travelled, ripple, zoom offset x, vignette
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
void main(){
  float y=1.-q.y,hz=uR.z;vec3 c;float x=q.x;
  if(y<=hz){c=texture(F,vec2(x,1.-y/hz)).rgb;}
  else{
    float d=(y-hz)*uR.w;float asp=uR.x/uR.y;float X=x*asp*uR.w;float W=X+uV.x;
    float near=exp(-pow((X-uShip.x)/(uShip.y*.62),2.));
    float am=(1.4+d*.0115)*uV.y*(1.+near*(.55+uShip.z*1.3));
    float s=sin(d*.062+uT*1.5+sin(W*.0021)*2.2)+.42*sin(d*.131-uT*2.1+W*.0043)+.16*sin(d*.33+uT*3.2+W*.011);
    float sx=s*am;
    float sy=(sin(d*.19-uT*2.1+W*.006)+sin(d*.083+uT*1.2-W*.003))*(.6+d*.007)*uV.y*(1.+near);
    float h=max(d/.78+sy,0.)/uR.w;float v=1.-(hz-h)/hz;
    float u=x+sx/(asp*uR.w);u=u<0.?-u:u>1.?2.-u:u;v=v>1.?2.-v:v;
    c=texture(F,vec2(u,clamp(v,0.,1.))).rgb;
    float dep=d/(uR.w*(1.-hz));
    c*=mix(vec3(1.),uTint.rgb,smoothstep(0.,.12,dep));c=mix(c,uDeep,uTint.a*(.25+.75*dep));
    c*=1.-.42*uV.w*dep*dep;
    float band=smoothstep(.55,1.,sin(d*.36-uT*.9+sin(W*.0013)*3.)*sin(W*.0031+d*.02));c+=c*band*.06*(1.-dep);
  }
  float l=(y-hz)*uR.y;                                 // a thin line of light where sky and water meet
  float g=exp(-l*l/(1.2*uR.y/900.*uR.y/900.+.6))*.50+exp(-abs(l)/(uR.y*.006))*.22;
  float k=exp(-pow((x-uLine.a)/.34,2.));c+=uLine.rgb*g*mix(.35,1.,k);
  float e=smoothstep(.35,1.05,length((q-vec2(.5,.46))*vec2(1.05,1.2)));c*=1.-.30*uV.w*e;
  o=vec4(c+(h21(gl_FragCoord.xy+fract(uT)*7.)-.5)/180.,1.);
}`;

// Nothing of the beginning may cost a frame of scrolling: the compiler works beside the page and is only asked when it is done,
// the pictures are unpacked beside it too (27 and 36 MB for the two large ones) and handed over one a frame.
const turn = () => new Promise(requestAnimationFrame);
function prog(v, f){
  const p = gl.createProgram(), hs = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; });
  gl.linkProgram(p); return { p, hs, u: {} };
}
function linked({ p, hs, u }){
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(hs.map(h => gl.getShaderInfoLog(h)).join("") + gl.getProgramInfoLog(p));
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
}
const get = url => { const img = () => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = setTimeout(ok, 900, i); (i.decode ? i.decode() : Promise.resolve()).then(() => { clearTimeout(t); ok(i); }, () => ok(i)); }; i.onerror = no; i.src = url; });
  return window.createImageBitmap ? fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" })).catch(img) : img(); };
function picture(k, i){
  const big = k === "ship" || k === "world", old = tex[k], t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); if (big) gl.generateMipmap(gl.TEXTURE_2D); if (i.close) i.close();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, big ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  tex[k] = t; if (old) gl.deleteTexture(old);
}
// the ship is drawn at a third of its picture on a phone: half of it is plenty, a quarter of the memory and less than a third of the way
const PICS = { ship: SMALL ? "ship-s" : "ship", world: SMALL ? "world-s" : "world", noon: "sky-noon", morn: "sky-morn", night: "sky-night" };
let made = 0;
async function initGL(){      // false: the context went away meanwhile and begins again by itself
  const me = ++made;
  gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no webgl2");
  const par = gl.getExtension("KHR_parallel_shader_compile"); P1 = prog(VS, FS); P2 = prog(VS2, FS2); tex = {};
  vbo = gl.createBuffer(); ibo = gl.createBuffer(); vao1 = gl.createVertexArray(); gl.bindVertexArray(vao1);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, NF * 4, i * 16); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx.byteLength, gl.DYNAMIC_DRAW);
  vao2 = gl.createVertexArray(); gl.bindVertexArray(vao2); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const ks = Object.keys(PICS), file = n => get(BASE + n + ".webp?v=" + ASSET_V), is = await Promise.all(ks.map(k => file(PICS[k]).catch(e => { if (PICS[k] !== k + "-s") throw e; return file(k); })));
  for (let i = 0; i < ks.length; i++) { await turn(); if (me !== made) return false; picture(ks[i], is[i]); }
  while (par && [P1, P2].some(x => !gl.getProgramParameter(x.p, par.COMPLETION_STATUS_KHR))) { await turn(); if (me !== made) return false; }
  linked(P1); linked(P2); fbo = gl.createFramebuffer(); ftex = null; fw = fh = 0;
  return true;
}
function sizeFbo(w, h){
  if (w === fw && h === fh) return; fw = w; fh = h;
  if (ftex) gl.deleteTexture(ftex); ftex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ftex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
}

// ---- batch
const W4 = [1, 1, 1, 1], Z4 = [0, 0, 0, 0];
function vert(x, y, u, v, mu, ad, mx, my, mode, dis, c, e1, e2, e3){
  const o = nv * NF; buf[o] = x; buf[o + 1] = y; buf[o + 2] = u; buf[o + 3] = v;
  buf[o + 4] = mu[0]; buf[o + 5] = mu[1]; buf[o + 6] = mu[2]; buf[o + 7] = mu[3]; buf[o + 8] = ad[0]; buf[o + 9] = ad[1]; buf[o + 10] = ad[2]; buf[o + 11] = ad[3];
  buf[o + 12] = mx; buf[o + 13] = my; buf[o + 14] = mode; buf[o + 15] = dis; buf[o + 16] = c[0]; buf[o + 17] = c[1]; buf[o + 18] = c[2]; buf[o + 19] = c[3];
  buf[o + 20] = e1; buf[o + 21] = e2; buf[o + 22] = e3; nv++;
}
function qi(){ const a = nv - 4; idx[ni++] = a; idx[ni++] = a + 1; idx[ni++] = a + 2; idx[ni++] = a; idx[ni++] = a + 2; idx[ni++] = a + 3; }
// ship-space state shared by the calls below: SM maps ship pixels -> world units
let SM = I(), SI = null;
const inv = m => { const d = 1 / (m[0] * m[3] - m[1] * m[2]); return [m[3] * d, -m[1] * d, -m[2] * d, m[0] * d, (m[2] * m[5] - m[3] * m[4]) * d, (m[1] * m[4] - m[0] * m[5]) * d]; };
const CLIP0 = [0, 0, 0, 0];
// textured quad. m: local px -> world units, local rect is (0,0,w,h) of the sprite
function spr(name, m, mu = W4, ad = Z4, o = {}){
  const a = ATLAS[name], pg = a[0] ? ATLAS._world : ATLAS._ship; let [, ax, ay, w, h] = a; const s = o.s || 1;
  if (o.frame != null) { w = o.fw; ax += o.frame * w; } if (o.cw) { ax += o.cx; w = o.cw; }
  const mode = o.mode != null ? o.mode : a[0] ? 1 : 0, dis = o.dis || 0, c = o.clip || CLIP0;
  const u0 = ax / pg[0], v0 = ay / pg[1], u1 = (ax + w) / pg[0], v1 = (ay + h) / pg[1], W = w * s, H = h * s;
  for (let k = 0; k < 4; k++) {
    const lx = k === 1 || k === 2 ? W : 0, ly = k > 1 ? H : 0, p = ap(m, lx, ly);
    let mx, my; if (a[0]) { mx = p[0]; my = -p[1]; } else { const q = ap(SI, p[0], p[1]); mx = q[0]; my = q[1]; }
    vert(p[0], p[1], k === 1 || k === 2 ? u1 : u0, k > 1 ? v1 : v0, o.fade ? [mu[0], mu[1], mu[2], mu[3] * o.fade[k === 1 || k === 2 ? 1 : 0]] : mu, ad, mx, my, mode, dis, c, o.h0 || 0, o.h1 || 0, o.h2 || 1);
  }
  qi();
}
// procedural quad centred on x,y (world units), half size rx,ry
function disc(x, y, rx, ry, mu, o = {}){
  const m = o.m, ad = o.add ? [0, 0, 0, 1] : Z4, c = Z4;
  for (let k = 0; k < 4; k++) {
    const ux = k === 1 || k === 2 ? 1 : -1, uy = k > 1 ? 1 : -1; let p = [x + ux * rx, y + uy * ry]; let q = p;
    if (m) p = ap(m, p[0], p[1]); else if (o.dis) q = ap(SI, p[0], p[1]);
    vert(p[0], p[1], ux, uy, mu, ad, q[0], q[1], o.mode || 2, o.dis || 0, o.clip || c, o.soft || 0, 0, 1);
  }
  qi();
}
function quad(pts, mu, o = {}){                         // four corners in ship px (m given) or world
  const m = o.m, uv = o.uv || [[0, 0], [1, 0], [1, 1], [0, 1]], ad = o.add ? [0, 0, 0, 1] : Z4;
  for (let k = 0; k < 4; k++) { const p = m ? ap(m, pts[k][0], pts[k][1]) : pts[k], q = m && !o.local ? pts[k] : m ? ap(SI, p[0], p[1]) : p; vert(p[0], p[1], uv[k][0], uv[k][1], mu, ad, q[0], q[1], o.mode || 3, o.dis || 0, o.clip || CLIP0, o.p || 0, 0, 1); }
  qi();
}
function line(x0, y0, x1, y1, w0, w1, mu, o = {}){
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  quad([[x0 + nx * w0, y0 + ny * w0], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w0, y0 - ny * w0]], mu, { ...o, mode: 10, uv: [[0, 1], [1, 1], [1, -1], [0, -1]] });
}
function ribbon(pts, wf, mu, o = {}){                   // pts [[x,y]…], wf(t) half width
  const n = pts.length; let prev = null;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = wf(i / (n - 1)), nx = -dy / l * w, ny = dx / l * w;
    const L = [pts[i][0] + nx, pts[i][1] + ny], R = [pts[i][0] - nx, pts[i][1] - ny];
    if (prev) quad([prev[0], L, R, prev[1]], typeof mu === "function" ? mu(i / (n - 1)) : mu, { ...o, mode: 10, uv: [[0, 1], [1, 1], [1, -1], [0, -1]] });
    prev = [L, R];
  }
}

// ------------------------------------------------------------------ the day
// way travelled → light. Colours sampled from the frames (dusk lies between noon and night and is mine)
const DAY = 30000;
const G = {
  fog:  { w: [1, 0, 0, 0, 0], obj: [168, 172, 178], k: .5, haze: .36, gh: .95, gs: 260, em: [1.26, 1.27, 1.30], ea: [40, 41, 44], im: [.96, .96, .97], ia: [22, 23, 25], tint: [.93, .94, .95, .10], deep: [172, 176, 182], line: [.20, .20, .21], cloud: [186, 188, 192], crest: [226, 227, 230], ca: 0, night: .12, sun: 0, star: 0, smoke: [236, 237, 240], rip: .8, gl: 0, red: [.97, .97, .98], ra: [8, 9, 10], vig: .5 },
  morn: { w: [0, 1, 0, 0, 0], obj: [143, 152, 162], k: .8, haze: .16, gh: .70, gs: 130, em: [1.36, 1.37, 1.41], ea: [12, 13, 15], im: [1, 1, 1], ia: [0, 0, 0], tint: [.88, .89, .91, .08], deep: [120, 123, 130], line: [.20, .20, .21], cloud: [150, 151, 154], crest: [214, 215, 218], ca: 1, night: .18, sun: 0, star: 0, smoke: [240, 241, 244], rip: 1, gl: .08, red: [1, 1, 1], ra: [0, 0, 0], vig: .9 },
  noon: { w: [0, 0, 1, 0, 0], obj: [142, 134, 121], k: .8, haze: .10, gh: .72, gs: 110, em: [1, 1, 1], ea: [0, 0, 0], im: [.76, .75, .745], ia: [-9, -9, -9], tint: [.86, .82, .75, .10], deep: [104, 94, 78], line: [.30, .26, .18], cloud: [186, 178, 168], crest: [250, 230, 188], ca: .9, night: .10, sun: 1, star: 0, smoke: [244, 243, 242], rip: 1, gl: 1, red: [.98, .96, .95], ra: [0, 0, 0], vig: 1 },
  dusk: { w: [0, 0, 0, 1, 0], obj: [104, 74, 76], k: .9, haze: .10, gh: .55, gs: 120, em: [1.03, .90, .90], ea: [8, 1, 2], im: [.74, .68, .69], ia: [-6, -10, -8], tint: [.84, .78, .80, .12], deep: [62, 44, 56], line: [.40, .20, .10], cloud: [112, 76, 88], crest: [246, 156, 104], ca: .85, night: .62, sun: 1, star: .1, smoke: [214, 192, 192], rip: 1, gl: .7, red: [.95, .86, .86], ra: [0, 0, 0], vig: 1 },
  night:{ w: [0, 0, 0, 0, 1], obj: [42, 46, 59], k: 1.1, haze: .10, gh: .30, gs: 80, em: [.90, .92, .97], ea: [-3, -2, 0], im: [.70, .70, .735], ia: [-10, -10, -8], tint: [.78, .84, 1.0, .16], deep: [22, 32, 62], line: [.10, .12, .18], cloud: [58, 66, 88], crest: [86, 96, 120], ca: .0, night: 1, sun: 0, star: 1, smoke: [176, 180, 196], rip: .9, gl: 0, red: [.92, .88, .92], ra: [0, 0, 2], vig: .8 }
};
const KEYS = [[0, "fog"], [.035, "fog"], [.13, "morn"], [.27, "morn"], [.36, "noon"], [.55, "noon"], [.635, "dusk"], [.685, "dusk"], [.765, "night"], [.93, "night"], [1, "fog"]];
const cur = {};
function grade(ph){
  let i = 0; while (i < KEYS.length - 2 && ph >= KEYS[i + 1][0]) i++;
  const a = G[KEYS[i][1]], b = G[KEYS[i + 1][1]], t = ss(KEYS[i][0], KEYS[i + 1][0], ph);
  for (const k in a) { const x = a[k], y = b[k]; if (typeof x === "number") cur[k] = mix(x, y, t); else { const o = cur[k] || (cur[k] = []); for (let j = 0; j < x.length; j++) o[j] = mix(x[j], y[j], t); } }
  return cur;
}

// what stands on the water. d: place on the round trip, p: how far away (1 = beside the ship)
const WORLD = [
  { n: "bridge", d: 2700, p: .46, tiles: 5, s: .94 },
  { n: "ring",   d: 6500, p: .60, s: 1.12 },
  { n: "gear",   d: 11000, p: .54, s: 1 },
  { n: "light",  d: 14100, p: .62, s: 1 },
  { n: "statue", d: 17000, p: .54, s: .95 },
  { n: "wreck",  d: 20000, p: .70, s: 1.06 },
  { n: "air",    d: 25700, p: .60, s: 1 },
  { n: "light",  d: 28900, p: .44, s: .72 }
].sort((a, b) => a.p - b.p);
const POLES = [21900, 22650, 23400, 27700].map((d, i) => ({ d, p: .86, lit: 0, on: [], i }));
const AIRP = [{ off: -139.3, y: 0, on: [], lit: 0 }, { off: -521, y: 22, on: [], lit: 0 }];
const LAMPS = [[17.1,129.3],[94.3,140],[124.3,181.4],[42.1,199.3],[15.7,231.4],[97.1,242.1],[130,287.1],[45.7,306.4],[22.1,349.3],[100.7,380],[135.7,427.9],[40,449.3],[10.7,490],[98.6,495.7],[127.1,531.4],[39.3,560]];
const CLOUDS = []; for (let i = 0; i < 9; i++) CLOUDS.push({ n: "cloud" + (i % 3), x: rnd() * 9000, y: 330 + (i * 397 % 760), s: .55 + rnd() * .75, p: .035 + rnd() * .04, f: rnd() > .5 ? -1 : 1 });
const STARS = []; for (let i = 0; i < 210; i++) STARS.push([rnd(), Math.pow(rnd(), .8), .9 + Math.pow(rnd(), 4) * 3.4, rnd() * TAU, .35 + rnd() * .65]);
const CROSS = [[.066, .83, 17], [.305, .927, 15], [.57, .895, 20], [.435, .61, 13], [.66, .69, 11], [.977, .874, 14], [.185, .447, 10], [.80, .95, 9]];

// ------------------------------------------------------------------ state
const K = .8189, WL = 697;                              // ship pixels → world units, waterline
const S = {
  t: 0, dist: 900, v: 400, p: .2, hold: false, src: "", holdT: 0, hot: 0, over: 0, sag: 0, surge: 0, off: 0, offv: 0, pitch: 0, pv: 0, bob: 0, shake: 0,
  open: 0, iris: 0, hover: false, whistle: 0, blow: 0, lastInput: -99, auto: { next: 2.6, until: 0, goal: 0, show: 0 }, th: 0, fire: .25, bell: 0, bellv: 0, zoom: 0, fuel: 9, needle: .2, nv: 0, kick: 0, frames: 0, scat: 0, beam: 0
};
let view = { w: 1, h: 1, vw: 3500, vh: 1750, hz: .66, ax: .37, am: 1050, u: 1, phone: false }, dpr = 1, base = 1, quality = 1;
const CRUISE = CALM ? 150 : 430;

// ---- particles
const parts = [];
function puff(x, y, vx, vy, r0, r1, life, a, o = {}){ if (parts.length < 420) parts.push({ x, y, vx, vy, r0, r1, life, t: 0, a, ...o }); }
const shipPt = (x, y) => ap(SM, x, y);
let acc = { s: 0, w: 0, m: 0, f: 0, j: 0, d: 0 };

// ---- cranes
const FLOCKS = [
  { n: 9, s: 1, x: 2260, y: 690, sp: 116, dy: 46, al: 1, ph: 0, on: [.14, .66] },
  { n: 11, s: .42, x: 760, y: 800, sp: 62, dy: 25, al: .85, ph: 2, on: [.33, .72] },
  { n: 8, s: .62, x: 1900, y: 720, sp: 82, dy: 30, al: .9, ph: 4, on: [.76, .99] }
];
for (const f of FLOCKS) { f.b = []; for (let i = 0; i < f.n; i++) { const a = i === 0 ? 0 : (i % 2 ? 1 : -1.15), r = Math.ceil(i / 2); f.b.push({ hx: -r * f.sp * (1 + rnd() * .16), hy: a * r * f.dy + rnd() * 10, x: 0, y: 0, vx: 0, vy: 0, ph: rnd() * 5 - r * .35, w: 1 + rnd() * .16, e: 0, hold: 0 }); } }
function scatter(k){ for (const f of FLOCKS) for (const b of f.b) { const a = rr(-2.6, .5), q = k * rr(.5, 1.15) * 620 * (.35 + .65 * f.s); b.vx += Math.cos(a) * q; b.vy -= Math.abs(Math.sin(a)) * q * .8 - rr(0, .3) * q; b.e = 1; } }

// ------------------------------------------------------------------ Rito
// way through the ship, ship pixels: cab → stairs → ladder → workshop → ladder → engine room
const WAY = [[1625, 345, "w"], [1452, 345, "w"], [1352, 280, "w"], [1233, 280, "w"], [1233, 465, "l"], [731, 465, "w"], [731, 660, "l"], [800, 660, "w"]];
const R = { mode: "cab", i: 0, x: 1625, y: 345, dir: 1, walk: 0, v: 0, can: 0, act: 0, t: 0, blink: 2, lid: 0, look: 0, slot: [1, 1], slotT: [0, 0], cans: [], lean: 0, leg: "w", idle: 0, wave: 0, tgt: 0, hop: 0 };
const SLOTX = [485, 674], STOVE = 1046;
const inside = x => ({ x: shipPt(x, 400)[0], level: S.iris });      // what goes on in the ship is heard as far as the hull is open
function tread(d, ladder){ const o = Math.floor(R.walk); R.walk += d; if (Math.floor(R.walk) !== o && S.iris > .1) snd.hit(ladder ? "rito.ladder" : "rito.step.metal", inside(R.x)); }
function walkTo(x, sp, dt){ const d = x - R.x, s = Math.sign(d) * Math.min(Math.abs(d), sp * dt); R.x += s; R.v = damp(R.v, s / Math.max(dt, 1e-3), 14, dt); if (Math.abs(d) > 2) R.dir = Math.sign(d); tread(Math.abs(s) / 25); return Math.abs(d) < 1.5; }
function rito(dt, open){
  R.t += dt; R.blink -= dt; if (R.blink < 0) { R.blink = rr(1.8, 5); R.lid = 1; } R.lid = Math.max(0, R.lid - dt * 6.5);
  for (let i = 0; i < 2; i++) if (!R.slot[i] && (open < .02 || (R.slotT[i] -= dt) < 0)) R.slot[i] = 1;
  if (open < .01 && R.mode !== "cab") { R.mode = "cab"; R.can = 0; R.x = WAY[0][0]; R.y = WAY[0][1]; R.dir = 1; R.v = 0; R.leg = "w"; R.act = 0; R.hop = 0; }
  const fast = S.hold ? 1.25 : 1;
  if (R.mode === "cab") {
    R.v = damp(R.v, 0, 10, dt); R.x = 1625 + (S.hold ? 4 : 0); R.y = WAY[0][1]; R.lean = damp(R.lean, S.hold ? .06 : 0, 5, dt);
    if (open > .25) { R.mode = "way"; R.i = 1; }
  } else if (R.mode === "way") {
    const q = WAY[R.i], sp = 620 * dt; const dx = q[0] - R.x, dy = q[1] - R.y, l = Math.hypot(dx, dy); R.leg = q[2];
    if (l <= sp) { R.x = q[0]; R.y = q[1]; if (++R.i >= WAY.length) { R.mode = "fetch"; R.leg = "w"; R.y = 660; R.tgt = 1; } }
    else { R.x += dx / l * sp; R.y += dy / l * sp; tread(sp / 30, R.leg === "l"); R.v = damp(R.v, dx / l * 620, 12, dt); if (Math.abs(dx) > 4) R.dir = Math.sign(dx); }
    R.lean = damp(R.lean, R.leg === "l" ? 0 : .12, 8, dt);
  } else if (R.mode === "fetch") {
    if (R.tgt !== 0 && !R.slot[1] && R.slot[0]) R.tgt = 0; else if (!R.slot[0] && R.slot[1]) R.tgt = 1;
    R.lean = damp(R.lean, .12, 8, dt);
    if (walkTo(SLOTX[R.tgt] + 34, 330 * fast, dt)) { R.mode = "grab"; R.act = 0; R.dir = -1; }
  } else if (R.mode === "grab") {
    R.act += dt * 3.2 * fast; R.v = damp(R.v, 0, 14, dt); R.lean = damp(R.lean, .2, 10, dt);
    if (R.act > .6 && !R.can) { R.can = 1; R.slot[R.tgt] = 0; R.slotT[R.tgt] = 2.6; snd.hit("rito.pick.can", inside(R.x)); }
    if (R.act > 1) R.mode = "carry";
  } else if (R.mode === "carry") {
    R.lean = damp(R.lean, -.10, 8, dt); if (walkTo(STOVE, 290 * fast, dt)) { R.mode = "throw"; R.act = 0; R.dir = 1; }
  } else if (R.mode === "throw") {
    R.act += dt * 2.5 * fast; R.v = damp(R.v, 0, 14, dt); R.lean = damp(R.lean, R.act < .4 ? -.22 : .24, 14, dt);
    if (R.act > .45 && R.can) { R.can = 0; snd.hit("rito.throw", inside(R.x)); R.cans.push({ t: 0, x: R.x + 24, y: R.y - 76 }); }
    if (R.act > 1.1) { R.mode = "fetch"; R.act = 0; R.tgt = 1 - R.tgt; }
  }
  for (const c of R.cans) { c.t += dt * 3.1; if (c.t >= 1 && !c.done) { c.done = 1; snd.hit("ship.stoke", inside(1112)); S.fuel = Math.min(13, S.fuel + 2.6); S.fire = Math.min(1.5, S.fire + .75); for (let i = 0; i < 9; i++) sparks(1112, 606); } }
  R.cans = R.cans.filter(c => !c.done); R.wave += dt * (5 + Math.abs(S.v) * .004 + Math.abs(R.v) * .01);
  R.hop = damp(R.hop, 0, 6, dt);
}
function sparks(x, y){ const p = shipPt(x, y); puff(p[0], p[1], S.v + rr(-180, 140), rr(-260, -40), 2.6, .6, rr(.35, .8), 1, { c: [1, .62, .26], add: 1, g: 420, spark: 1, dis: 2 }); }

// ------------------------------------------------------------------ input
let pid = null;
function press(src){ if (S.hold && S.src === "user") return; S.hold = true; S.src = src; S.holdT = 0; }
function release(ok){
  if (!S.hold) return; const u = S.src; S.hold = false; S.src = "";
  if (S.over > 0) return; if (!ok) return;
  const p = S.p, q = Math.pow(clamp((p - .16) / .84), 1.35), perfect = ss(.80, .93, p);
  const dv = (240 + 1650 * q + 900 * perfect) * (CALM ? .35 : 1); S.surge += dv; S.whistle = .35 + .75 * q + .35 * perfect; S.pv -= .55 * (q + .2) * (CALM ? .2 : 1); S.bellv += 4 + 7 * q; R.hop = 1;
  { const x = shipPt(1282, 48)[0]; snd.hit("ship.whistle", { x, level: .45 + .55 * q, rate: .97 + .05 * q }); snd.hit("ship.start", { x: shipPt(900, 400)[0], level: .3 + .7 * q }); if (q > .25 && !CALM) snd.hit("amb.cranes", { level: .3 + .7 * q }); }
  if (q > .25 && !CALM) scatter(.45 + q * .75);
  const a = [shipPt(330, 690), shipPt(1797, 700)]; if (!CALM) for (let i = 0; i < 16 + 46 * q; i++) { const s = a[i & 1]; puff(s[0] + rr(-60, 40), -2, rr(-520, 120) * (.4 + q) + S.v * .6, rr(-420, -60) * (.35 + q * .9), rr(2, 5.5), rr(1, 2.5), rr(.45, .95), .85, { g: 980, drop: 1 }); }
  for (let i = 0; i < 10; i++) { const s = a[i & 1]; puff(s[0] + rr(-70, 40), -8, S.v * .4 + rr(-120, 40), rr(-40, -5), rr(14, 26), rr(60, 120) * (.5 + q), rr(.8, 1.6), .42); }
  S.p *= .22; S.nv = -2.5; void u;
}
let near = false, played = false, typed = 0;      // near: the scene fills the window; played: somebody has taken over; typed: the key is still shown while it is their own
const touchInput = (sure = true) => { if (sure) played = true; S.lastInput = S.t; S.auto.until = 0; S.auto.show = 0; S.auto.next = S.t + 9; if (S.hold && S.src === "auto") { S.hold = false; S.src = ""; } };
function overShip(e){
  if (!SI) return false; const l = big.local(e), x = (l.x / l.w - view.sx) * view.vw2, y = (l.y / l.h - view.hz) * view.vh2, q = ap(SI, x, y);
  return q[0] > 130 && q[0] < 1990 && q[1] > 30 && q[1] < 712 && !(q[0] < 420 && q[1] < 180) && !(q[0] > 1775 && q[1] < 330);
}
const byHand = () => stage.classList.add("by-hand"); stage.addEventListener("pointerdown", byHand, true); document.addEventListener("keydown", e => { if (e.key === "Tab") stage.classList.remove("by-hand"); }, true);      // the line round the scene is there for whoever comes to it with the Tab key, not for a click, a tap or a key of the game
stage.addEventListener("pointerdown", e => {
  if (e.button > 0 || pid !== null) return; touchInput(e.pointerType !== "touch"); pid = e.pointerId;
  if (e.pointerType === "mouse") { try { stage.setPointerCapture(pid); } catch (_) {} }
  if (e.pointerType !== "touch") S.hover = overShip(e);
  press("user"); stage.classList.add("held");
});
addEventListener("pointerup", e => { if (e.pointerId !== pid) return; pid = null; touchInput(); release(true); stage.classList.remove("held"); });
addEventListener("pointercancel", e => { if (e.pointerId !== pid) return; pid = null; release(false); stage.classList.remove("held"); if (played) S.auto.next = Math.min(S.auto.next, S.t + 5); else { S.lastInput = -99; S.auto.next = S.t + 1.6; } });      // only the page was scrolled
// a thumb that rests on the valve keeps it when it slips a little; one that moves at once scrolls the page
stage.addEventListener("touchmove", e => { if (pid !== null && S.hold && S.src === "user" && S.holdT > .25 && e.cancelable) e.preventDefault(); }, { passive: false });
stage.addEventListener("lostpointercapture", e => { if (e.pointerId === pid) { pid = null; release(false); } });
stage.addEventListener("pointermove", e => { if (e.pointerType === "touch") return; const h = overShip(e); if (h !== S.hover) { S.hover = h; } if (h && (e.movementX || e.movementY)) { S.lastInput = S.t; S.auto.next = Math.max(S.auto.next, S.t + 5); } });
stage.addEventListener("pointerleave", () => { S.hover = false; });
stage.addEventListener("contextmenu", e => e.preventDefault());
stage.addEventListener("dragstart", e => e.preventDefault());
const isKey = e => e.code === "Space" || e.code === "KeyE" || e.key === "Enter", onKey = e => { if (!isKey(e) || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; if (!played) typed = 1; touchInput(); press("user"); };
stage.addEventListener("keydown", onKey);
stage.addEventListener("keyup", e => { if (!isKey(e)) return; e.preventDefault(); touchInput(); release(true); });
document.addEventListener("keydown", e => { if (e.code === "KeyE" && ready && meant && !stage.contains(e.target) && meant(e, stage)) { byHand(); stage.focus({ preventScroll: true }); onKey(e); } });
const letGo = () => { pid = null; S.hover = false; if (S.hold && S.src === "user") release(false); };
stage.addEventListener("blur", () => { if (pid === null) letGo(); }); addEventListener("blur", letGo);
document.addEventListener("visibilitychange", () => { if (document.hidden) { letGo(); stop(); } else start(); });

// ------------------------------------------------------------------ step
function step(dt){
  S.t += dt; const t = S.t;
  // nobody at the valve: the ship looks after itself
  if (!CALM) {
    if (near && !S.hold && t - S.lastInput > 8.5 && t > S.auto.next && S.over <= 0) { const n = S.auto.n = (S.auto.n || 0) + 1, first = n === 1 && !played; S.auto.show = first || n % 3 === 0; S.auto.goal = S.auto.show ? .9 : rr(.46, .66); S.auto.min = first ? 0 : 4.2; press("auto"); }
    if (S.hold && S.src === "auto" && S.p > S.auto.goal && (!S.auto.show || S.holdT > S.auto.min)) { release(true); S.auto.last = t; S.auto.next = t + (played ? rr(5.5, 9) : 4.2); }
  }
  if (S.hold && S.src === "user") { if (S.holdT > .3) played = true; } else typed = Math.max(0, typed - dt * 1.6);
  // steam
  if (S.over > 0) { S.over -= dt; S.p = damp(S.p, .04, 1.7, dt); S.blow = damp(S.blow, S.over > .9 ? 1 : 0, 6, dt); }
  else {
    S.blow = damp(S.blow, 0, 5, dt);
    if (S.hold) {
      S.holdT += dt; const stay = S.src === "auto" && S.p > S.auto.goal; if (!stay) S.p += dt * (.40 - .10 * S.p) * (.75 + .25 * Math.min(1, S.holdT * 2));
      S.fuel = Math.max(1.5, S.fuel - dt * 1.1);
      if (S.p >= 1.06) { S.over = 3.3; snd.hit("ship.valve", { x: shipPt(1363, 66)[0] }); S.surge = 0; S.hold = false; S.src = ""; S.pv += CALM ? .1 : .5; S.sag = 1; }
    } else { S.p = damp(S.p, .2 + .02 * Math.sin(t * .7), .55, dt); S.fuel = damp(S.fuel, 9, .12, dt); }
  }
  const strain = S.hold ? ss(.3, 1, S.p) : 0; S.shake = damp(S.shake, strain, 8, dt);
  S.fire = damp(S.fire, .32 + .72 * S.p + (S.hold ? .25 : 0), 2.4, dt);
  S.hot = damp(S.hot, ss(.28, .95, S.p), S.hold ? 3 : .8, dt);
  // needle: a light spring with a nervous hand in it
  S.nv += ((S.p - S.needle) * 130 - S.nv * 13) * dt; S.needle += S.nv * dt; 
  // speed and way
  S.surge *= Math.exp(-dt * 1.02); const base = CRUISE * (S.over > 0 ? .28 : S.hold ? .72 : 1); S.vb = damp(S.vb == null ? CRUISE : S.vb, base, 1.5, dt);
  const v0 = S.v; S.v = S.vb + S.surge; const ac = (S.v - v0) / Math.max(dt, 1e-3);
  S.dist = (S.dist + S.v * dt) % DAY; S.way = (S.way || 0) + S.v * dt;
  const goal = clamp(S.surge * .24, 0, view.vw * (view.phone ? .085 : .13)); S.offv += ((goal - S.off) * 9 - S.offv * 5.2) * dt; S.off += S.offv * dt;
  const o = Math.floor(S.th / PI); S.th += S.v * dt / (248 * K) + (CALM ? 0 : S.shake * Math.sin(t * 47) * .0016); if (Math.floor(S.th / PI) > o) snd.hit("ship.puff", { x: shipPt(774, 94)[0], level: clamp(.35 + .25 * S.p + S.surge / 2200), rate: 1 + S.surge / 9000 });
  S.sag = damp(S.sag, S.over > .2 ? 1 : 0, S.over > 0 ? 7 : 1.4, dt);
  const tp = clamp(-ac * .000012, -.02, .02) + S.sag * .010; S.pv += ((tp - S.pitch) * 70 - S.pv * 6) * dt; S.pitch += S.pv * dt * .05 + (tp - S.pitch) * dt * 2; S.pitch = clamp(S.pitch, -.02, .022);
  S.bob = (CALM ? .3 : 1) * (Math.sin(t * 2.1) * 1.3 + Math.sin(t * 3.7 + 1) * .7 + Math.sin(S.th * 2) * .8) + S.sag * 10 + S.shake * Math.sin(t * 61) * 1.1;
  S.bellv += (-S.bell * 46 - S.bellv * .9 - ac * .0009 + Math.sin(t * 2.3) * .35) * dt; { const b = S.bell; S.bell = clamp(S.bell + S.bellv * dt, -.7, .7); if (b * S.bell <= 0 && Math.abs(S.bellv) > 1.6) snd.hit("ship.bell", { x: shipPt(1555, 47)[0], level: clamp(Math.abs(S.bellv) / 7) }); }
  const want = S.hover || (S.hold && (S.src === "user" || S.auto.show)); S.open = clamp(S.open + (want ? dt * 1.55 : -dt * 1.25)); S.iris = S.open * S.open * (3 - 2 * S.open);
  S.zoom = damp(S.zoom, (S.hold && S.src === "user" ? .62 + .38 * S.p : S.hover ? .5 : S.auto.show && S.hold ? .8 : 0) * (CALM ? .4 : 1), want ? 1.5 : 1.0, dt);
  S.whistle = Math.max(0, S.whistle - dt); S.kick = damp(S.kick, 0, 4, dt);
  rito(dt, S.open); place(); emit(dt);
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t > p.life || (p.drop && p.y > 2)) { parts.splice(i, 1); continue; } if (p.g) p.vy += p.g * dt; else { p.vy *= 1 - .9 * dt; p.vx = damp(p.vx, (p.wind || 0), p.drag || 1.1, dt); } p.x += (p.vx - S.v * 1) * dt; p.y += p.vy * dt; }
  // cranes
  for (const f of FLOCKS) for (const b of f.b) {
    b.e = damp(b.e, 0, .7, dt); const kx = 1.5, d = 1.5; b.vx += (-b.x * kx - b.vx * d) * dt; b.vy += (-b.y * kx - b.vy * d) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const rate = (1.25 + b.e * 1.7) * b.w; b.ph += dt * rate;
  }
  // pole lamps answer the ship as it comes by
  const front = S.off + (2000 - view.am) * K;
  for (const q of POLES) { const x = wrap(q.d) * q.p; q.x = x; lampRow(q, x < front + 260, dt, x); if (x > 5000 || x < -6000) q.on.length = 0; }
  const ax = wrap(25700) * .60; for (const q of AIRP) lampRow(q, ax + q.off < front + 160, dt, ax + q.off);
}
function lampRow(q, near, dt, x){ for (let i = 0; i < 16; i++) { const g = near && cur.night > .4 ? 1 : 0; if (q.on[i] == null) q.on[i] = 0; q.lit = damp(q.lit, g, .5, dt / 16); const go = q.lit > (i * 7 % 16) / 17 + .02 ? 1 : 0; if (go && !(q.g & 1 << i)) snd.hit("ship.lamp", { x }); q.g = go ? q.g | 1 << i : q.g & ~(1 << i); q.on[i] = damp(q.on[i], go, go ? 9 : 2, dt); } }
const wrap = d => { let x = (d - S.dist) % DAY; if (x > DAY / 2) x -= DAY; if (x < -DAY / 2) x += DAY; return x; };

// what goes on, said anew in every frame
function listen(){
  snd.ear((view.left + view.right) / 2, (view.right - view.left) / 2); const v = clamp(S.v / 1900), n = ss(.2, .8, cur.night), x = shipPt(1000, 400)[0];
  snd.loop("music.field", 1); snd.zones([["amb.day", 1 - n], ["amb.night", n]]); { const g = ss(.02, .5, v), k = .75 + .25 * n1(S.t * .23); snd.zones([["amb.wind", 1 - g], ["amb.drive", g]], k); } snd.loop("amb.water", .25 + .75 * v, { x, k: v });
  snd.loop("ship.engine", clamp(.45 + .35 * S.p + .5 * v), { x, k: v }); if (S.hold) snd.loop("ship.steam", ss(.1, .9, S.p), { x, k: S.p }); if (S.iris > .02) snd.loop("ship.fire", S.iris * clamp(.4 + .5 * S.fire), { x: shipPt(1112, 606)[0] }); snd.tick();
  if ((listen.n = (listen.n || 0) + 1) % 240 === 1) snd.want("ship.puff", "ship.start", "ship.whistle", "ship.valve", "ship.bell", "ship.lamp", "ship.stoke", "ship.engine", "ship.steam", "ship.fire", "music.field", "amb.day", "amb.night", "amb.water", "amb.wind", "amb.drive", "amb.cranes", "rito.step.metal", "rito.ladder", "rito.pick.can", "rito.throw");
}
function place(){                                       // ship pixels → world units; world x = 0 is the ship's anchor
  const c = [1050, 660]; let m = tr(I(), S.off - view.am * K, -WL * K); m = sc(m, K);
  m = tr(m, c[0], c[1] + S.bob); m = ro(m, S.pitch); m = tr(m, -c[0], -c[1]); SM = m; SI = inv(m);
  let a = tr(I(), S.off - view.am * K, -WL * K); S.axle = sc(a, K);
}
function emit(dt){
  const q = CALM ? .35 : 1, v = S.v; let p;
  const rate = (5 + 22 * S.p * (S.hold ? 1 : .5) + S.surge * .012) * q; acc.s += dt * rate;
  while (acc.s > 1) { acc.s--; p = shipPt(774 + rr(-16, 16), 94); const k = .45 + S.p * .8; puff(p[0], p[1], v * .82 + rr(-20, 30), -rr(60, 120) * (.6 + k), rr(11, 17), rr(46, 90) * (.55 + k * .75), rr(2.4, 4.2), .20 + .30 * k, { dark: S.hold ? .22 * S.p : 0, wind: rr(-10, 30), drag: .9 }); }
  acc.w += dt * 7 * q; while (acc.w > 1) { acc.w--; p = shipPt(1363, 68); puff(p[0] + rr(-6, 6), p[1], v * .86, -rr(30, 60), rr(6, 10), rr(26, 48), rr(1.5, 2.6), .26, { drag: .9 }); }
  if (S.whistle > 0) { acc.j += dt * 210 * q; while (acc.j > 1) { acc.j--; p = shipPt(1282, 48); puff(p[0] + rr(-4, 4), p[1], v * .95 + rr(-70, 50), -rr(700, 1250), rr(4, 7), rr(34, 92), rr(.6, 1.5), .5, { drag: 2.6, jet: 1 }); } }
  if (S.blow > .1) { acc.j += dt * 120 * q * S.blow; while (acc.j > 1) { acc.j--; const a = Math.random(); p = a < .6 ? shipPt(1363, 66) : shipPt(a < .8 ? 1390 : 900, a < .8 ? 560 : 410); const sd = rr(-1, 1); puff(p[0], p[1], v + sd * 260, a < .6 ? -rr(420, 900) : -rr(40, 220), rr(10, 18), rr(90, 170), rr(1, 2.3), .5, { drag: 2.2 }); } }
  // mist and foam where the wheels cut the water
  acc.m += dt * (7 + v * .011) * q; while (acc.m > 1) { acc.m--; const a = Math.random(); p = shipPt(a < .45 ? rr(330, 470) : a < .8 ? rr(1740, 1840) : rr(560, 1480), 690); puff(p[0], -rr(3, 12), v * .55 + rr(-40, 20), -rr(4, 26), rr(8, 16), rr(26, 60), rr(.9, 2.0), .20 + Math.min(.22, v * .00012), { drag: .7 }); }
  if (v > 700 && !CALM) { acc.d += dt * v * .04; while (acc.d > 1) { acc.d--; p = shipPt(Math.random() < .5 ? 520 : 1850, 694); puff(p[0], -3, v * rr(.5, 1.05), -rr(80, 340), rr(1.8, 4), 1, rr(.35, .7), .8, { g: 900, drop: 1 }); } }
  // working steam at the cylinder and the gear box
  acc.f += dt * (4 + 12 * S.shake) * q; while (acc.f > 1) { acc.f--; const a = Math.random() < .6; p = shipPt(a ? 905 : 1392, a ? 400 : 470); puff(p[0], p[1], v * .97 + rr(-10, 10), -rr(20, 60), rr(6, 10), rr(22, 40), rr(.8, 1.5), .24, { drag: .6 }); }
  if (S.fire > 1 && Math.random() < dt * 14) sparks(1112, 600);
}

// ------------------------------------------------------------------ draw
const c255 = (a, al = 1) => [a[0] / 255, a[1] / 255, a[2] / 255, al];
function drawSky(g){
  const L = view.left, Rr = view.right, T = view.top, w = Rr - L;
  quad([[L, T], [Rr, T], [Rr, 0], [L, 0]], W4, { mode: 6 });
  if (g.star > .02) {
    for (const s of STARS) { const tw = .72 + .28 * Math.sin(S.t * 1.3 * s[4] + s[3]), y = -(70 + s[1] * 1500), x = L + ((s[0] * 4200 - S.dist * .006 + 8400) % 4200) * Math.max(1, w / 4200); if (x > Rr + 10 || y < T) continue; disc(x, y, s[2] * 2, s[2] * 2, [.82, .84, .90, g.star * tw * s[4] * ss(40, 260, -y)], { soft: .35 }); }
    for (const s of CROSS) { const r = s[2] * (3.0 + .5 * Math.sin(S.t * .9 + s[0] * 40)); disc(L + s[0] * w, T * s[1], r, r, [.86, .88, .95, g.star * .9], { mode: 9 }); }
    // ringed planet, climbing with the night
    const nt = S.dist / DAY, k = clamp((nt - .70) / .26), y = -mix(180, 770, ss(0, .62, k)), x = view.phone ? 120 : L + w * .755 - (k - .5) * 260, s = view.phone ? .74 : 1, m = sc(tr(I(), x, y), s);
    spr("planet", tr(m, -663.2, -338.2), [1, 1, 1, ss(.35, .95, g.star)], Z4, { mode: 4, h0: .04 + .3 * (1 - ss(0, .4, k)), h1: .85, h2: 170 });
  }
  if (g.sun > .02) {
    const nt = S.dist / DAY, k = clamp((nt - .30) / .40), x = view.phone ? 250 : L + w * mix(.72, .62, k), y = -mix(560, -170, Math.pow(ss(.2, 1, k), 1.7)), d = cur.w[3];
    const col = [1, mix(.985, .88, d), mix(.94, .64, d)];
    disc(x, y, 900, 900, [1, mix(.93, .55, d), mix(.76, .28, d), mix(.05, .16, d) * g.sun], { soft: 0, add: 1 });
    disc(x, y, 178, 178, [...col, g.sun * mix(.95, 1, d)], { soft: .985 }); S.sunx = x;
  }
}
function drawClouds(g){
  for (const c of CLOUDS) {
    const W = 9000; let x = ((c.x - S.way * c.p) % W + W) % W - W / 2; if (x + 1600 * c.s < view.left || x - 1600 * c.s > view.right) continue;
    const m = sc(tr(I(), x - c.f * 750 * 1.35 * c.s, -c.y), c.f * 1.35 * c.s, c.s * .85); if (g.ca > .02) spr(c.n, tr(m, 0, -130), [...rgb(...g.cloud), g.ca * .82], [...rgb(...g.crest), .8], { mode: 7 });
  }
}
function poleAt(x, y, s, p, q, g){
  const m = sc(tr(I(), x, y), s), b = tr(m, -75, -630), ob = g.obj.map(v => v * mix(.62, .42, g.night)); spr("pole", b, c255(ob), [0, 0, 0, 1.5], { h0: g.haze * .5, h1: g.gh * .3, h2: 50 });
  for (let i = 0; i < 16; i++) { const on = q.on[i] || 0; if (on < .02) continue; const l = LAMPS[i], w = ap(b, l[0], l[1]), f = on * (.9 + .1 * Math.sin(S.t * 9 + i * 2)); quad([[l[0] - 6, l[1] - 9], [l[0] + 6, l[1] - 9], [l[0] + 9.5, l[1] + 8], [l[0] - 9.5, l[1] + 8]], [1, .86, .56, on], { m: b, local: 1 }); disc(w[0], w[1], 52 * s, 52 * s, [1, .72, .32, .52 * f], { add: 1 }); }
}
function drawWorld(g){
  for (const o of WORLD) {
    const a = ATLAS[o.n], x = wrap(o.d) * o.p, far = 1 - o.p, s = o.s;
    const w = (o.tiles ? a[3] * o.tiles : o.n === "gear" ? 1560 : a[3]) * s; if (x + w < view.left || x - w > view.right) continue;
    const col = c255(g.obj.map(v => v * (1 + (far - .5) * .10))), ad = [0, 0, 0, g.k], h = { h0: clamp(g.haze * (.45 + far * 1.1)), h1: g.gh, h2: g.gs };
    if (o.tiles) { for (let i = 0; i < o.tiles; i++) { const m = sc(tr(I(), x - w / 2 + i * (a[3] - 4) * s, 0), s), c0 = i ? 2 : 190, c1 = a[3] - 2; spr("bridge", tr(m, c0, -492), col, ad, { ...h, cx: c0, cw: c1 - c0, fade: [i ? 1 : 0, i < o.tiles - 1 ? 1 : 0] }); } }
    else if (o.n === "gear") { let m = sc(tr(I(), x, 9), s * 1.25); m = ro(m, (S.way * .00009 + S.t * .012) * (o.p > .4 ? 1 : -1)); spr("gear", tr(m, -624, -624), col, ad, h); }
    else if (o.n === "air") {
      const c = [g.obj[0] * 1.2, g.obj[1] * 1.2, g.obj[2] * 1.22]; spr("air", tr(I(), x - 465, -567), c255(c), [0, 0, 0, 1.85], { h0: g.haze * .4 + .02, h1: g.gh * .5, h2: 60 });
      for (const q of AIRP) poleAt(x + q.off, q.y, 1, .52, q, g);
    } else {
      const ox = { ring: 380, light: 144.2, statue: 260, wreck: 365 }[o.n], m = sc(tr(I(), x, o.n === "ring" ? 3 : 0), o.flip ? -s : s, s);
      spr(o.n, tr(m, -ox, -a[4]), col, ad, h);
      if (o.n === "light" && g.night > .2) {                  // the light turns
        const e = ss(.3, .9, g.night), p = ap(m, 0, -667 + 102.5), an = S.t * .55 + o.d, c = Math.cos(an), f = Math.pow(Math.max(0, Math.sin(an)), 6);
        for (const sg of [1, -1]) { const len = 1500 * c * sg, wd = 120 * Math.abs(c) + 20; quad([[p[0], p[1] - 4], [p[0] + len, p[1] - wd], [p[0] + len, p[1] + wd], [p[0], p[1] + 4]], [1, .84, .54, .34 * e * Math.pow(Math.abs(c), .6)], { mode: 5, uv: [[.02, -1], [1, -1], [1, 1], [.02, 1]] }); }
        disc(p[0], p[1], 14 * s, 18 * s, [1, .9, .66, e], { soft: .6 }); disc(p[0], p[1], 90 + 240 * f, 90 + 240 * f, [1, .8, .46, e * (.45 + .5 * f)], { add: 1 });
      }
    }
  }
}
const BANK = []; for (let i = 0; i < 11; i++) BANK.push([rnd() * 6400, 40 + rnd() * 330, 700 + rnd() * 900, 60 + rnd() * 120, .3 + rnd() * .5]);
function drawBanks(g, near){
  const a = g.w[0] * .75 + g.w[1] * .26 + g.w[2] * .10 + g.w[3] * .06; if (a < .02) return; const c = rgb(...g.smoke);
  BANK.forEach((b, i) => { if ((i % 3 === 0) !== near) return; const x = ((b[0] - S.way * (near ? .9 : .4) - S.t * 12) % 6400 + 6400) % 6400 - 3200, y = -b[1] * (near ? .28 : 1); disc(x, y, b[2], b[3], [...c, a * b[4] * (near ? .55 : .8)], { soft: 0 }); });
}
function drawCranes(g, near){
  const CY = [0, 1, 2, 3, 4, 3, 2, 1];
  for (let i = FLOCKS.length - 1; i >= 0; i--) {
    const f = FLOCKS[i]; if ((f.s > .9) !== near) continue; const nt = S.dist / DAY, W = view.right - view.left, inn = ss(f.on[0] - .05, f.on[0] + .05, nt), out = ss(f.on[1] - .04, f.on[1] + .06, nt); if (inn <= 0 || out >= 1) continue; const fog = 1;
    const cx = view.phone ? view.left + W * (.62 + (i - 1) * .1) : view.left + f.x / 3500 * W, fx = cx - (1 - inn) * (W * .9) + out * W * .8 + Math.sin(S.t * .05 + f.ph) * 160 - S.off * .2 * f.s, fy = -(f.y + Math.sin(S.t * .11 + f.ph * 2) * 70);
    for (const b of f.b) {
      const q = ((b.ph % 2) + 2) % 2, fr = CY[Math.floor(q * 4) % 8], x = fx + b.hx + b.x + Math.sin(S.t * .6 + b.ph) * 7 * f.s, y = fy + b.hy + b.y + Math.sin(b.ph * PI + .6) * 7 * f.s, s = f.s;
      let m = ro(tr(I(), x, y), clamp(b.vy * .0007, -.5, .5)); m = sc(m, s * (b.vx < -420 ? -1 : 1), s);
      spr("crane", tr(m, -83, -70), [1.0 * mix(1, .6, g.night), mix(1, .62, g.night), mix(1, .72, g.night), f.al * fog], [0, 0, 0, 0], { mode: 4, frame: fr, fw: 168, h0: (1 - f.s) * .45 + g.haze * .4 });
    }
  }
}

function drawRito(g, o){                                // feet at o.x,o.y in ship px
  const q = .1193, mu = [...g.red, 1], ad = [...rgb(...g.ra), 0], op = { dis: o.dis, clip: o.clip, s: .5 / q };
  const bobY = -Math.abs(Math.sin(R.walk * PI)) * 34 * o.move - R.hop * 26 * (o.cab ? 1 : .4), br = Math.sin(S.t * 2.4) * 5;
  const base = sc(tr(SM, o.x, o.y), q * o.dir, q);      // picture units of frame 07/03, origin on the ground under the body
  const at = (m, x, y) => tr(m, x - 660, y - 1197);
  const dark = [...rgb(40 * g.red[0], 38 * g.red[1], 54 * g.red[2]), 1];
  // legs
  const leg = (k, hx, hy) => {
    const a = R.walk * PI + k * PI, st = o.move; let fx = hx + (o.ladder ? 10 : Math.cos(a) * 120 * st), fy = 1110 - Math.max(0, Math.sin(a)) * (o.ladder ? 150 : 95) * st; const kx = (hx + fx) / 2 + 34, ky = (hy + fy) / 2 - 8;
    const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6, u = 1 - t; P.push([hx * u * u + 2 * kx * u * t + fx * t * t - 660, hy * u * u + 2 * ky * u * t + fy * t * t - 1197]); }
    ribbon(P, () => 13, dark, { m: base, dis: o.dis, clip: o.clip, local: 1 });
    let m = at(base, fx, fy); m = ro(m, (fy < 1105 ? .35 : 0) * st); spr("foot", tr(m, -18.5 / (2 * q), -4.8 / (2 * q)), mu, ad, op);
  };
  if (!o.cab) { leg(0, 612, 905 + bobY); leg(1, 722, 900 + bobY); }
  let b = tr(base, -20, -300 + bobY); b = ro(b, R.lean * (o.cab ? 1 : 1)); b = tr(b, 20, 300);      // sway about the hips
  const S2 = 1 / (2 * q); const put = (n, x, y, px, py, a = 0, sx = 1, sy = 1) => { let m = at(b, x, y); if (a) m = ro(m, a); m = sc(m, sx, sy); spr(n, tr(m, -px * S2, -py * S2), mu, ad, op); };
  put("tail", 390, 895, 75.1, 13.7, Math.sin(R.wave * .9) * .07 + o.move * .06);
  put("body", 700, 800, 75.1, 56, 0, 1, 1 + br * .0012);
  // the long end of the red scarf flies behind
  if (!o.cab) {
    const n = 14, P = [], sp = clamp(Math.abs(R.v) / 330 + S.surge / 1500 + .12, .12, 1.3); for (let i = 0; i <= n; i++) { const t = i / n, len = 560 * (.35 + .65 * Math.min(1, sp)); P.push([830 - len * t * (.45 + .55 * sp) - 660, 655 + t * 300 * (1 - Math.min(1, sp)) + Math.sin(R.wave * 1.7 - t * 6.2) * 46 * t * (.4 + sp * .7) - 1197]); }
    ribbon(P, t => 15 + 12 * Math.sin(t * PI) + 8 * t, t => [...[.86, .17, .13].map((v, i) => v * g.red[i] * (1 - .2 * (.5 + .5 * Math.sin(R.wave * 1.7 - t * 6.2 + 1)))), 1], { m: b, dis: o.dis, clip: o.clip, local: 1 });
  }
  put("cape", 800, 630, 163.9, 31.6, Math.sin(R.wave) * .035 - o.move * .05 - clamp(S.surge / 9000, 0, .1), 1 + Math.sin(R.wave * 1.3) * .02);
  put("tieL", 866, 672, 16.9, 2.3, .12 + Math.sin(R.wave * 1.6) * .2); put("tieR", 884, 675, 5.1, 1.8, Math.sin(R.wave * 1.6 + 1) * .2);
  if (o.can) { const c = o.canAt; let m = at(b, c[0], c[1]); m = ro(m, c[2] || 0); const k = 40 / (104 * q); spr("can", tr(sc(m, k), -52, -20), [...g.red, 1], Z4, { dis: o.dis, clip: o.clip }); ribbon([[760 - 660, 790 - 1197], [(760 + c[0]) / 2 - 660, (790 + c[1]) / 2 + 26 - 1197], [c[0] - 660, c[1] + 14 - 1197]], () => 15, dark, { m: b, dis: o.dis, clip: o.clip, local: 1 }); }
  const hr = o.head || 0, hy = o.move * Math.sin(R.walk * TAU) * 5;
  { let m = ro(at(b, 760, 600 + hy), hr), m2 = (n, x, y, px, py, sx = 1, sy = 1) => { let k = sc(tr(m, x - 760, y - 600), sx, sy); spr(n, tr(k, -px * S2, -py * S2), mu, ad, op); };
    m2("head", 760, 600, 111.5, 119.2); m2("pupil", 855 + (o.look || 0) * 8, 392 + (o.looky || 0) * 10, 8.5, 12.5); if (R.lid > .02) m2("lid", 855, 290, 20.3, 1.8, 1, Math.sin(R.lid * PI)); }
  put("knot", 873, 645, 10.8, 11.3);
}

function drawShip(g){
  const em = [...g.em, 1], ea = [...rgb(...g.ea), 0], im = [...g.im, 1], ia = [...rgb(...g.ia), 0], op = S.iris, cl = 1 - op;
  const E = { dis: 1 }, N = { dis: 2 }, nOn = op > .004, eOn = op < .996, red = [...g.red, 1], lit = ss(.1, .8, g.night);
  const at = (m, x, y) => tr(m, x, y), th = S.th, cx = 450.14, cy = 447.27;
  // glass house and cab glass, behind the frames
  const gm = mix(.30, .0, lit); quad([[467, 78], [726, 78], [726, 189], [467, 189]], [.80, .83, .88, gm], { m: SM });
  if (lit > .02) { quad([[467, 78], [726, 78], [726, 189], [467, 189]], [.80, .57, .28, lit * .92], { m: SM }); quad([[467, 128], [726, 118], [726, 152], [467, 160]], [.88, .66, .36, lit * .55], { m: SM }); }
  // the big wheel: whole when the hull is shut, its lugged rim and foot when it is open
  const ax = S.axle, wm = ro(tr(ax, cx, cy), th + 100 * PI / 180), hm = wm;
  const body = SM;
  if (nOn) {
    spr("wheelR", tr(wm, -270, -270), [...g.im.map(v => v * 1.18), 1], ia, { dis: 2, clip: [-1, cx, cy, 205] }); spr("int", body, im, ia, N);
    if (S.hot > .02) spr("hot", body, [1, 1, 1, S.hot * (.85 + .15 * Math.sin(S.t * 7))], Z4, { mode: 8, s: 2, dis: 2 });
    engineRoom(g, im, ia, red);
  }
  if (eOn) {
    spr("plate", tr(body, 290, 460), em, ea, E); spr("wheelR", tr(wm, -270, -270), em, ea, E); spr("ext", body, em, ea, E);
    if (g.night > .05) spr("glow", body, [1, 1, 1, ss(.1, .9, g.night) * .95 + .05], Z4, { mode: 8, s: 2, dis: 1 });
    // cab window with Rito at the wheel
    const wl = mix(.50, 1, lit); spr("cabwin", tr(body, 1553, 198), [1, 1, 1, wl], Z4, E);
    if (R.mode === "cab") drawRito(g, { x: R.x, y: R.y + 1, dir: 1, dis: 1, clip: [1561, 204.5, 1684.5, 277.5], move: 0, cab: 1, head: -S.pitch * 3 + Math.sin(S.t * .8) * .03 - clamp(S.surge / 12000, 0, .1), look: Math.sin(S.t * .37) > .75 ? -1.1 : .25 });
    spr("cabbars", tr(body, 1553, 198), W4, Z4, E);
    spr("hub", tr(hm, -270, -270), em, ea, E);
    // crank, rod, crosshead, piston
    const ca = th, qx = cx + 82.8 * Math.cos(ca), qy = cy + 82.8 * Math.sin(ca), X = qx + Math.sqrt(282 * 282 - (qy - cy) * (qy - cy)), st = g.em.map((v, i) => clamp((118 * v + g.ea[i]) / 255)), st2 = st.map(v => v * .62);
    const x1 = X + 34; if (x1 < 826) { quad([[x1, 443.5], [826, 443.5], [826, 451.5], [x1, 451.5]], [...st2, 1], { m: body, dis: 1 }); quad([[x1, 444.6], [826, 444.6], [826, 447.6], [x1, 447.6]], [...st, 1], { m: body, dis: 1 }); }
    spr("cross", tr(body, X - 35.5, cy - 16.3), em, ea, E);
    let rm = ro(tr(body, qx, qy), Math.atan2(cy - qy, X - qx) + .007); spr("rod", tr(rm, -31, -33), em, ea, { dis: 1, s: .5 });
  }
  // front truss wheel, fork, bell, roof gear, always there
  const fm = g.em.map((v, i) => mix(v, v * 1.0, op)), fA = [...fm, 1];
  spr("wheelF", tr(ro(tr(S.axle, 1797, 541.7), th * 248 / 166), -176, -176), fA, ea); spr("fork", tr(body, 1616, 508), fA, ea);
  spr("bell", tr(ro(tr(body, 1555.5, 47), S.bell), -37.5, -3), fA, ea); spr("clap", tr(ro(tr(body, 1555.5, 47), S.bell * .4 + Math.sin(S.t * 4) * S.bell * .3), -8, 57), fA, ea);
  spr("gRoof", tr(ro(tr(body, 1145.2, 225), th * 1.6), -38, -38), fA, ea, { s: .5 });
  { const P = []; for (let i = 0; i <= 22; i++) { const u = i / 22, x = mix(812, 1180, u); P.push([x, mix(157, 140, u) + 44 * 4 * u * (1 - u) * (1 + .06 * Math.sin(S.t * 2.2 + u * 3)) ]); } ribbon(P, () => 1.1, [...st0(g), 1], { m: body }); }
  // headlight
  const lp = ap(body, 1755, 235.6), l2 = ap(body, 1741, 299), hb = ap(body, 182, 366), b = .25 + .75 * g.night, pl = ap(body, 1993, 400);
  disc(lp[0], lp[1], 9.5, 27, [1, .95, .80, .55 + .45 * lit], { soft: .7 }); disc(lp[0] + 26, lp[1], 110 + 50 * lit, 110 + 50 * lit, [1, .84, .52, .15 + .34 * lit], { add: 1 });
  disc(l2[0], l2[1], 34 + 14 * lit, 34 + 14 * lit, [1, .86, .58, .18 + .14 * lit], { add: 1 });
  disc(pl[0], pl[1], 46, 46, [.9, .94, 1, .22 + .32 * lit], { add: 1 }); quad([[1986, 391], [2000, 391], [2002, 412], [1984, 412]], [.86, .90, .97, .5 + .4 * lit], { m: body });
  if (lit > .05) disc(hb[0], hb[1], 74, 74, [1, .72, .32, .42 * lit], { add: 1 });
  const bl = .10 * (1 - lit) * ss(0, .3, g.night - .05) + .62 * lit; if (bl > .01) { const a = S.pitch - .012, L = 1500; const ex = lp[0] + L * Math.cos(a), ey = lp[1] + L * Math.sin(a) + 46; quad([[lp[0], lp[1] - 24], [ex, ey - 250], [ex, ey + 270], [lp[0], lp[1] + 24]], [1, .80, .48, bl], { mode: 5, uv: [[0, -1], [1, -1], [1, 1], [0, 1]] }); }
  S.beam = bl;
}
const st0 = g => g.em.map((v, i) => clamp((36 * v + g.ea[i]) / 255));

function engineRoom(g, im, ia, red){
  const B = SM, N = { dis: 2 }, t = S.t, th = S.th, f = clamp(S.fire, 0, 1.5), em = [...g.im.map(v => v * .98), 1];
  const gr = (n, x, y, sz, a) => spr(n, tr(ro(tr(B, x, y), a), -sz / 4, -sz / 4), em, ia, { dis: 2, s: .5 });
  gr("gBig", 1235.9, 608.25, 248, -th * 1.15); gr("gUp", 1436.64, 438.95, 168, th * 1.9); gr("gLow", 1423, 553, 166, -th * 2.17);
  // light of the fire on the room
  const fp = ap(B, 1112, 606), fl = .86 + .14 * n1(t * 9);
  disc(fp[0], fp[1], 250 * K * (.8 + .35 * f), 170 * K * (.8 + .35 * f), [1, .42, .16, .40 * f * fl], { add: 1, dis: 2 }); disc(fp[0], fp[1], 95 * K, 70 * K, [1, .58, .26, .42 * f * fl], { add: 1, dis: 2 });
  quad([[1088, 594], [1137, 594], [1137, 623], [1088, 623]], [1, 1, 1, 1], { m: B, mode: 11, dis: 2, p: clamp(.30 + f * .55, 0, 1.05) });
  for (const x of [1104, 1120.5]) quad([[x - 1, 594], [x + 1, 594], [x + 1, 623], [x - 1, 623]], [.16, .07, .06, .9], { m: B, dis: 2 });
  // fuel cells
  for (let i = 0; i < 13; i++) { const on = clamp(S.fuel - i); if (on > .02) quad([[1081 + i * 8.5, 498.4], [1087.4 + i * 8.5, 498.4], [1087.4 + i * 8.5, 507.8], [1081 + i * 8.5, 507.8]], [.91 * g.red[0], .23, .18, on], { m: B, dis: 2 }); }
  // pedestal lamp, warns before the red
  const wr = S.p > .8 || S.over > 0 ? .5 + .5 * Math.sin(t * 22) : .25 + .2 * Math.sin(t * 2), lp = ap(B, 988.5, 621); disc(988.5, 621, 9, 9, [1, .42 + .35 * wr, .30 + .3 * wr, .35 + .65 * wr], { m: B, soft: .9, dis: 2 }); disc(lp[0], lp[1], 46, 46, [1, .42, .2, .5 * wr], { add: 1, dis: 2 });
  // gauge: the only readout of the game
  const p = clamp(S.needle, 0, 1.22), jit = S.hold || S.over > 0 ? (Math.sin(t * 53) + Math.sin(t * 37)) * .010 * (.4 + S.p) * (CALM ? 0 : 1) : 0, a = (150 + 160 * p) * PI / 180 + jit, gx = 1241.2, gy = 513.5, c = Math.cos(a), s = Math.sin(a), ink = [.17, .14, .14, 1];
  if (S.p > .86 || S.over > 0) { const w = ap(B, gx, gy); disc(w[0], w[1], 70, 70, [1, .25, .14, (S.over > 0 ? .6 : .35) * (.6 + .4 * Math.sin(t * 24))], { add: 1, dis: 2 }); }
  line(gx - c * 8, gy - s * 8, gx + c * 27, gy + s * 27, 2.5, 1.2, ink, { m: B, dis: 2 }); line(gx + c * 14, gy + s * 14, gx + c * 24, gy + s * 24, 2.1, 1.3, [.86, .20, .15, 1], { m: B, dis: 2 }); disc(gx, gy, 4.6, 4.6, ink, { m: B, soft: .85, dis: 2 });
  // what is left on the shelf
  if (R.slot[0]) spr("slotA", tr(B, 449, 486), im, ia, N); if (R.slot[1]) spr("slotB", tr(B, 638, 486), im, ia, N);
  for (const q of R.cans) { const u = q.t, x = mix(q.x, 1112, u), y = mix(q.y, 606, u) - 34 * Math.sin(u * PI); let m = ro(tr(B, x, y), u * 2.6); m = sc(m, .385 * (1 - u * .45)); spr("can", tr(m, -52, -62), red, Z4, N); }
  if (R.mode !== "cab" && R.mode !== "way" || R.mode === "way") {
    const mv = clamp(Math.abs(R.v) / 160) * (R.leg === "l" ? 1 : 1), lad = R.mode === "way" && R.leg === "l"; let can = R.can, cp = [905, 800, 0]; const u = R.act;
    if (R.mode === "grab") cp = [mix(1010, 905, ss(.6, 1, u)), mix(560, 800, ss(.6, 1, u)), 0]; if (R.mode === "throw") cp = u < .45 ? [mix(905, 720, ss(0, .4, u)), mix(800, 560, ss(0, .4, u)), -.7 * ss(0, .4, u)] : [1000, 640, .4];
    drawRito(g, { x: R.x, y: R.y, dir: R.dir, dis: 2, move: lad ? .9 : mv, ladder: lad, can, canAt: cp, head: -R.lean * .8 + (R.mode === "grab" ? -.18 : 0) + Math.sin(t * 1.7) * .02, look: .2, looky: lad ? .6 : 0 });
    if (Math.abs(R.x - 1060) < 260 && R.y > 600) { const w = ap(B, R.x + 18, R.y - 60), kq = clamp(1 - Math.abs(R.x - 1060) / 260); disc(w[0], w[1], 70, 84, [1, .42, .14, .20 * f * kq], { add: 1, dis: 2 }); }
  }
}

function drawParts(g, front){
  const sm = rgb(...g.smoke);
  for (const p of parts) {
    const u = p.t / p.life, r = p.r0 + (p.r1 - p.r0) * Math.sqrt(u);
    if (p.spark) { if (front) disc(p.x, p.y, r * 1.5, r * 1.5, [...p.c, 1 - u], { soft: .2, add: 1, dis: 2 }); continue; }
    if (p.drop) { if (front) disc(p.x, p.y, r, r * 1.25, [...sm, p.a * (1 - u * u)], { soft: .5 }); continue; }
    if (!front) continue; const a = p.a * Math.min(1, u * 9) * Math.pow(1 - u, 1.3); if (a < .004) continue;
    const k = 1 - (p.dark || 0); disc(p.x, p.y, r, r * .92, [sm[0] * k, sm[1] * k, sm[2] * k, a], { soft: .12 });
  }
}

// light lying on the water (drawn over the mirror)
const GL = []; for (let i = 0; i < 74; i++) GL.push({ t: rnd() * 3, l: 1 + rnd() * 2, x: 0, y: 0, w: 0, h: 0, a: 0 });
const WAKE = []; for (let i = 0; i < 46; i++) WAKE.push({ x: rnd() * 5200 - 2600, y: rnd(), w: 50 + rnd() * 180, a: .3 + rnd() * .7 });
function drawWater(g, dt){
  const deep = view.vh2 * (1 - view.hz), W = view.right - view.left;
  if (g.gl > .02) for (const q of GL) {
    q.t += dt; if (q.t > q.l) { q.t = 0; q.l = rr(.5, 2.2); const y = Math.pow(Math.random(), .75); q.y = 14 + y * deep * .95; q.x = (S.sunx || 0) + (Math.random() + Math.random() + Math.random() - 1.5) * (420 + y * 950); q.w = rr(16, 30) * (.6 + y * .6); q.h = q.w * rr(.20, .30); q.a = rr(.4, 1); }
    q.x -= S.v * .12 * dt; const u = q.t / q.l, b = Math.sin(u * PI); disc(q.x, q.y, q.w, q.h, [1, mix(.95, .72, g.w[3]), mix(.72, .44, g.w[3]), .78 * q.a * b * g.gl], { mode: 12 });
  }
  const c = rgb(...g.smoke), bow = ap(SM, 1960, WL)[0], sx = ap(SM, 60, WL)[0], k = clamp(S.v / 1400, .15, 1);
  for (const q of WAKE) { q.x -= S.v * (.55 + q.y * .6) * dt; if (q.x < view.left - 400) { q.x = rr(sx, bow); } const y = 3 + q.y * q.y * 74, f = ss(view.left - 300, sx, q.x) * (1 - ss(bow - 40, bow + 160, q.x)); if (f < .02 || q.x > view.right + 300) continue; disc(q.x, y, q.w * (1 + k), 1.3 + q.y * 2.3, [...c, .34 * q.a * f * (.35 + .65 * k)], { soft: 0 }); }
}

function flush(target, w, h, g, v){
  if (!ni) return; gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h); gl.useProgram(P1.p);
  const u = P1.u; gl.uniform4f(u.uView, v[0], v[1], v[2], v[3]); gl.uniform1f(u.uT, S.t % 1000);
  gl.uniform4f(u.uIris, 1150, 560, S.iris * 1350 - 60, 0); gl.uniform4f(u.uW, g.w[0], g.w[1], g.w[2], g.w[3]); gl.uniform1f(u.uW4, g.w[4]);
  gl.uniform4f(u.uSk, view.skx, view.skw, 1, 0);
  ["ship", "world", "noon", "morn", "night"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.uniform1i(u[["A", "B", "S0", "S1", "S2"][i]], i); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(vao1); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, nv * NF)); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, idx.subarray(0, ni));
  gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); nv = ni = 0;
}
function draw(dt){
  if (!gl || lost) return; const cw = canvas.width, ch = canvas.height; if (cw < 2 || ch < 2) return;
  const g = grade(S.dist / DAY), z = 1 - (view.phone ? .07 : .15) * S.zoom, V = view;
  V.vw2 = V.vw * z; V.vh2 = V.vh * z; V.sx = V.ax + (V.zx - V.ax) * 0; V.left = -V.sx * V.vw2 + S.zoom * V.pan; V.right = V.left + V.vw2; V.top = -V.vh2 * V.hz; V.sx = -V.left / V.vw2;
  const hzp = Math.round(ch * V.hz); V.hzr = hzp / ch; sizeFbo(cw, hzp);
  nv = ni = 0; drawSky(g); drawClouds(g); drawCranes(g, false); drawWorld(g); drawBanks(g, false); for (const q of POLES) { if (q.x > V.left - 200 && q.x < V.right + 200) poleAt(q.x, 4, 1.04, q.p, q, g); } drawCranes(g, true); drawShip(g); drawParts(g, true); drawBanks(g, true);
  flush(fbo, cw, hzp, g, [2 / V.vw2, -2 / -V.top, -1 - 2 * V.left / V.vw2, -1]);
  // mirror
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.disable(gl.BLEND); gl.useProgram(P2.p); const u = P2.u;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ftex); gl.uniform1i(u.F, 0); gl.uniform4f(u.uR, cw, ch, V.hzr, V.vh2); gl.uniform1f(u.uT, S.t % 1000);
  gl.uniform4f(u.uV, S.way % 62831.85, g.rip * (CALM ? .55 : 1), 0, g.vig); gl.uniform4f(u.uTint, ...g.tint); gl.uniform3f(u.uDeep, ...rgb(...g.deep));
  const bx = (ap(SM, 1990, 0)[0] + 500 - V.left) / V.vw2; gl.uniform4f(u.uLine, g.line[0] + S.beam * .62, g.line[1] + S.beam * .48, g.line[2] + S.beam * .25, S.beam > .3 ? bx : .62);
  gl.uniform4f(u.uShip, ap(SM, 1050, 0)[0] - V.left, 900, clamp(S.v / 1500, 0, 1.3), 0);
  gl.bindVertexArray(vao2); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  drawWater(g, dt); flush(null, cw, ch, g, [2 / V.vw2, -2 / V.vh2, -1 - 2 * V.left / V.vw2, 1 - 2 * V.hzr]); marks(dt || 0);
}

// ------------------------------------------------------------------ what it is played with, for whoever has not played yet: the game's own key over Rito's head, or a finger on the hull where there is no keyboard. It goes down when the ship builds steam by itself, and the red line runs with the needle
const MK = {}, KP = { x: 1694, y: 8 };
function marks(dt){
  const n = HAND ? "finger" : "E", V = view, k = V.cw / V.vw2, own = S.hold && S.src === "user"; if (!mark || !(k > 0)) return;
  const on = near && ready && (!played && !(HAND && own) || typed > 0) && (!HAND || CALM || S.hold || S.t > S.auto.next - .75 || S.t < (S.auto.last || -9) + .7); if (!on && !MK[n]) return;
  const m = MK[n] || (MK[n] = mark(stage, n)), z = HAND ? clamp(V.cw * .15, 52, 66) : clamp(V.cw * .03, 30, 42), cab = R.mode === "cab" || R.mode === "way" && R.i < 2, tx = HAND ? 960 : cab ? 1694 : R.x, ty = HAND ? 728 : cab ? 8 : R.y - 172 - z / 2 / (K * k);
  KP.x = HAND ? tx : damp(KP.x, tx, 9, dt); KP.y = HAND ? ty : damp(KP.y, ty, 9, dt); const p = ap(SM, KP.x, KP.y); m.at((p[0] - V.left) * k, V.ch * V.hz + p[1] * k, z);
  m.on(on); m.down(S.hold && on); m.turn(S.hold && on ? S.p / .93 : 0);
}

// ------------------------------------------------------------------ layout and loop
const fine = (w, h) => Math.min(devicePixelRatio || 1, Math.max(2, Math.min(3, Math.sqrt(2.6e6 / (w * h)))));      // a phone's third pixel is drawn too: all of them together are still no more than a desktop's
function layout(){
  const r = { width: stage.clientWidth, height: stage.clientHeight }; if (!r.width || !r.height) return; dpr = (base = fine(r.width, r.height)) * quality;
  const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } if (w > 1500) sharpen();
  const V = view, as = r.width / r.height; V.cw = r.width; V.ch = r.height; V.phone = r.width < 560 && !big.on;
  if (big.on && r.height < 560) { V.vw = Math.max(2060, 1130 * as); V.ax = .425; V.am = 1050; V.pan = 0; }      // a phone on its side: the whole ship with its steam and its mirror
   else if (V.phone) { V.vw = 2080; V.ax = .475; V.am = 1050; V.pan = 0; }      // bow to stern in one look
   else if (r.width < 900) { V.vw = 2500; V.ax = .42; V.am = 1090; V.pan = -40; } else { V.vw = clamp(1620 * as, 2700, 3700); V.ax = .365; V.am = 1050; V.pan = 110; }
  V.vh = V.vw / as; V.hz = V.phone ? .67 : .665; V.zx = V.ax;
  const a = as / V.hz; V.skw = Math.min(1, a / 2.69); V.skx = V.phone ? .60 : .5; if (V.skx + V.skw / 2 > 1) V.skx = 1 - V.skw / 2;
}
// played large on a phone, or with the phone on its side, the pictures are wanted whole; the halves stay for a lost context
let sharp = 0;
function sharpen(){
  if (!SMALL || sharp || !ready) return; sharp = 1;
  (async () => { for (const k of ["ship", "world"]) { const i = await get(BASE + k + ".webp?v=" + ASSET_V); await turn(); if (lost || !tex[k]) throw 0; picture(k, i); } })().catch(() => { sharp = 0; });
}
let raf = 0, last = 0, seen = false, ready = false, loading = false, slow = 0, avg = 16, was = 0, fixed = false;
function frame(now){
  raf = 0; if (!seen || covered || document.hidden || lost) return; const ms = last ? now - last : 16; last = now; const dt = Math.min(.05, ms / 1000);
  if (ms < 200) avg += (ms - avg) * .05;      // fewer pixels before fewer frames; if that does not help, the display itself is slow (a phone saving power runs at 30) and keeps them all
  if (!fixed && ms > 24 && ms < 200) { if (++slow > 45) { slow = 0; if (was && avg > was * .93) { quality = 1; fixed = true; } else { const low = Math.min(.6, 1.2 / base); was = avg; quality = Math.max(low, quality - (1 - low) / 2.67); fixed = quality <= low; } layout(); } } else slow = Math.max(0, slow - .5);
  step(dt); draw(dt); listen(); raf = requestAnimationFrame(frame);
}
function start(){ if (!raf && ready && seen && !covered && !document.hidden && !lost) { last = 0; raf = requestAnimationFrame(frame); snd.state({ live: true }); } }
function stop(){ if (raf) { cancelAnimationFrame(raf); snd.state({ live: false }); } raf = 0; }
const begin = () => initGL().then(ok => {
  if (!ok) return; lost = false; layout();
  if (!ready) { grade(S.dist / DAY); place(); const n = near; near = false; for (let i = 0; i < 90; i++) step(1 / 30); near = n; S.auto.next = S.t + 1; ready = true; }      // whoever lands right here sees the first press from its beginning
  if (canvas.width > 1500) sharpen(); draw(0); stage.classList.add("on"); start();
});
function load(){ if (loading) return; loading = true; begin().catch(e => { if (DEBUG) console.error(e); fallback(); }); }
let lostT = 0;
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; made++; stop(); clearTimeout(lostT); lostT = setTimeout(() => { if (lost) fallback(); }, 5000); });
canvas.addEventListener("webglcontextrestored", () => { clearTimeout(lostT); sharp = 0; begin().then(() => { if (lost) return; const i = stage.querySelector("img"); if (i) i.remove(); canvas.style.display = ""; hold.classList.remove("still"); if (big.show) big.show(); layout(); draw(0); start(); }).catch(fallback); });
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(stage, "120% 0px", load);
new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) start(); else { letGo(); stop(); } }, { threshold: .02 }).observe(stage);
new IntersectionObserver(es => { const v = es[es.length - 1].intersectionRatio >= .6; if (v && !near && !played) S.auto.next = Math.max(S.auto.next, S.t + (HAND ? .8 : .5)); near = v; }, { threshold: [.3, .6, .9] }).observe(stage);      // the first press waits until somebody can see it
new ResizeObserver(() => { layout(); if (ready) { place(); draw(0); } }).observe(stage);
layout();
if (DEBUG) window.__rfx = { listen, S, R, big: () => big, snd: () => snd, layout, view, parts, load, near: () => near, played: () => played, MK, running: () => !!raf, run(sec, f = 60){ stop(); for (let i = 0; i < sec * f; i++) step(1 / f); draw(1 / f); }, go(ph){ S.dist = ((ph % 1 + 1) % 1) * DAY; grade(ph); }, press, release, draw, start, stop, q: () => quality };
})();
