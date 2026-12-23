/*
  충주본색 x 청춘만발 — section fx2: the interactive booth, rebuilt from the artist's own TouchDesigner project (FlowerPrj.5.toe)

    flower pictures ─ switch_current / switch_next ─ cross ─ fit ─┬─ Color ────────────┐
                                                                  └─ noise1 (simplex 4D, │ topto: every pixel a point,
                                                                     looked up BY COLOUR)│ z = 0.1 · Height
    visitor ─ blur ─ opticalFlow (GLSL) ─ analyze ─ gain ─ lag ─┐                        ▼
                                          noise2: amplitude, ◄──┘   connectivity: line strips along the rows
                                          period, translate         line MAT ─ cam1 (45°, looking up 6.1°) ─ render
    curtain, pipes, floor, projector: Cycles (content/fx/…/_src/flow/booth.py), as 16 light passes that the living flower mixes

  Every strip carries its slice of the full resolution picture. While nobody moves the strips lie edge to edge and the flower is the
  picture itself, to the pixel; where somebody moves the strips part, thin out to threads, ride on the air and find their way back.
  The visitor is the pointer, a finger, or (window.Eye) the visitor's own head. Raw WebGL2, no libraries.
*/
(() => {
"use strict";
const ME = document.currentScript;
const root = document.getElementById("fx2");
if (!root || root.dataset.fxReady) return;
root.dataset.fxReady = "1";

const BASE = new URL("chungju-flower-blossom/", ME && ME.src ? ME.src : location.href).href, FLOW = BASE + "flow/";
// ---- THE FLOWERS. One line for each, in the order they appear. Files lie in content/fx/chungju-flower-blossom/
//   file   square picture, 2048 px, a complete flower on pure black (#000), ordinary sRGB
//   large  the same picture at 3072 px, or null. Taken only where the screen has the pixels to show it
//   light  the same picture at 1200 px, or null. Taken where a flower is shown on fewer than 1000 pixels (phones, ordinary screens)
//   size   how large the whole square stands on the curtain, in metres (the cloth is 2.1 wide)
//   gain   brightness: 1 = the picture exactly as it is
const FLOWERS = [
  { file: "flowers/petunia.webp", large: "flowers/petunia-3k.webp", light: "flowers/petunia-s.webp", size: 1.95, gain: 1 },
  { file: "flowers/ranunculus.webp", large: "flowers/ranunculus-3k.webp", light: "flowers/ranunculus-s.webp", size: 1.95, gain: 1 },
  { file: "flowers/anemone-white.webp", large: "flowers/anemone-white-3k.webp", light: "flowers/anemone-white-s.webp", size: 1.95, gain: 1 },
  { file: "flowers/rose.webp", large: "flowers/rose-3k.webp", light: "flowers/rose-s.webp", size: 1.95, gain: 1 },
  { file: "flowers/poppy.webp", large: "flowers/poppy-3k.webp", light: "flowers/poppy-s.webp", size: 1.95, gain: 1 },
  { file: "flowers/anemone-blue.webp", large: "flowers/anemone-blue-3k.webp", light: "flowers/anemone-blue-s.webp", size: 1.95, gain: 1 },
];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer:coarse)").matches;
const small = Math.min(innerWidth, innerHeight) < 560 || (matchMedia("(pointer:coarse)").matches && Math.min(screen.width, screen.height) < 900);

// ---- time (seconds)
const HOLD_FIRST = 12, HOLD = 8, CROSS = 3.4;      // the first flower stays longest; a change waits until the visitor is still
const FOLLOW = .018, SPEED = .03;                  // the hand behind the pointer, and its measured speed
const VIEW = .065;                                 // the viewpoint, critically damped
const LAG_UP = .07, LAG_DOWN = .9;                 // lag1: at once up, softly down (project: 1.5 / 3)
const AIR = .42, HOLDON = .85, HEAL = 2.5;         // the air comes to rest, the petals hold on again, the pull back home (1/s; half way back after 1 s, nine tenths after 2.2 s)
// ---- the booth (metres, shared with booth.py)
const FW = 3.6, FH = 2.9, CAMZ = 1.30, CAMD = 4.2, FC = [-.335, 1.33], FS = 1.70, LENS = [2.72, 3.60, 1.16];
const SLIDE = .13;                        // the window hangs a little in front of the cloth, so the cloth slides behind it
const DOM = .68;                          // half side of the projected picture, in flower heights (petals may leave the square)
const FDOM = .85, FG = 96;                // the air: half side, cells
let NX = small ? 256 : 480, NY = small ? 420 : 860;    // points along a strip, strips: 107 520 / 412 800

const css = document.createElement("style");
css.textContent = `
#fx2.fx{position:relative;overflow:hidden;background:#000;width:var(--col);height:auto;min-height:0;aspect-ratio:3/2;margin-left:auto;margin-right:auto;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
#fx2 canvas,#fx2 .fb2-still{position:absolute;inset:0;width:100%;height:100%;display:block}
#fx2 .fb2-still{overflow:hidden}
#fx2 .fb2-still img{position:absolute;display:block;max-width:none}
#fx2 .fb2-still img+img{mix-blend-mode:screen}
#fx2 .fb2-still::after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 2.6em 1.4em #000}
#fx2 canvas{opacity:0;z-index:1;transition:opacity .35s linear}
#fx2.on canvas{opacity:1}
@media (max-width:900px) and (orientation:portrait){#fx2.fx{aspect-ratio:5/6}}
@media (max-height:560px) and (orientation:landscape){#fx2.fx{width:min(var(--col),144vh);width:min(var(--col),144svh)}}      /* a phone on its side: the booth stays whole */
`;
document.head.appendChild(css);
root.textContent = "";

// the still picture: the dark booth and, exactly where it hangs, the first flower. It is there before anything else is
let W = 1, Hh = 1, win = [0, 1, 1, 1];
function frameWindow() {
  W = Math.max(1, root.clientWidth); Hh = Math.max(1, root.clientHeight); const ar = W / Hh;
  if (ar >= 1.2) { const vh = Math.min(2.3, FW / ar); win = [0, .02 + vh / 2, vh * ar, vh]; }                    // the film A018: curtain, beam, projector, a little floor
  else { const vw = Math.min(2.3, FH * ar); win = [-.34, Math.min(1.24, -.15 + vw / ar / 2), vw, vw / ar]; }    // phones: the whole curtain
}
let under = null;
function place() {
  if (!under) return; const [a, b] = under.children, put = (e, x, y, w, h) => { const k = W / win[2], p = v => (v * k).toFixed(2) + "px";
    e.style.cssText = `left:${p(x - win[0] + win[2] / 2)};top:${p(win[1] + win[3] / 2 - y)};width:${p(w)};height:${p(h)}`; };
  put(a, -FW / 2, CAMZ + FH / 2, FW, FH); if (b) { const s = FLOWERS[cur].size; put(b, FC[0] - s / 2 + .014, FC[1] + s / 2, s, s); }      // the folds carry the picture a finger's width to the right
}
function cover(v) {
  if (v && !under) { under = document.createElement("div"); under.className = "fb2-still"; under.setAttribute("aria-hidden", "true");
    for (let k = 0; k < 2; k++) { const im = new Image(); im.alt = ""; im.decoding = "async"; im.loading = "lazy"; under.appendChild(im); }
    under.firstChild.src = FLOW + "still.jpg"; hang(); root.prepend(under); frameWindow(); place(); }
  else if (!v && under) { const u = under; under = null; setTimeout(() => u.remove(), 700); }
}
const hang = () => { const u = under; if (u && bits.flower[cur]) bits.flower[cur].then(b => { const im = u.lastChild; if (im.src) return; im.src = URL.createObjectURL(b); im.onload = () => URL.revokeObjectURL(im.src); }, () => {}); };
const need = () => { frameWindow(); return Math.max(...FLOWERS.map(f => f.size)) / win[2] * W * Math.min(devicePixelRatio || 1, 2); };       // device pixels across a flower
const px = small ? 0 : need(), source = i => BASE + (px > 1500 && FLOWERS[i].large || px < 1000 && FLOWERS[i].light || FLOWERS[i].file);
function still() { ready = made = false; root.textContent = ""; under = null; blob(cur).catch(() => {}); cover(true); }                    // no WebGL: the picture stays, and nothing is taken away from it
const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); root.appendChild(canvas);
let gl = null;
const floats = () => gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

// ------------------------------------------------------------------ shaders
const NOISE = `
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
float permute(float x){return floor(mod(((x*34.0)+1.0)*x,289.0));}
vec4 tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float tis(float r){return 1.79284291400159-0.85373472095314*r;}
vec4 grad4(float j,vec4 ip){const vec4 ones=vec4(1.0,1.0,1.0,-1.0);vec4 p,s;
  p.xyz=floor(fract(vec3(j)*ip.xyz)*7.0)*ip.z-1.0;p.w=1.5-dot(abs(p.xyz),ones.xyz);
  s=vec4(lessThan(p,vec4(0.0)));p.xyz=p.xyz+(s.xyz*2.0-1.0)*s.www;return p;}
float snoise(vec4 v){
  const vec2 C=vec2(0.138196601125010504,0.309016994374947451);
  vec4 i=floor(v+dot(v,C.yyyy));vec4 x0=v-i+dot(i,C.xxxx);
  vec4 i0;vec3 isX=step(x0.yzw,x0.xxx);vec3 isYZ=step(x0.zww,x0.yyz);
  i0.x=isX.x+isX.y+isX.z;i0.yzw=1.0-isX;i0.y+=isYZ.x+isYZ.y;i0.zw+=1.0-isYZ.xy;i0.z+=isYZ.z;i0.w+=1.0-isYZ.z;
  vec4 i3=clamp(i0,0.0,1.0);vec4 i2=clamp(i0-1.0,0.0,1.0);vec4 i1=clamp(i0-2.0,0.0,1.0);
  vec4 x1=x0-i1+C.xxxx;vec4 x2=x0-i2+2.0*C.xxxx;vec4 x3=x0-i3+3.0*C.xxxx;vec4 x4=x0-1.0+4.0*C.xxxx;
  i=mod(i,289.0);
  float j0=permute(permute(permute(permute(i.w)+i.z)+i.y)+i.x);
  vec4 j1=permute(permute(permute(permute(i.w+vec4(i1.w,i2.w,i3.w,1.0))+i.z+vec4(i1.z,i2.z,i3.z,1.0))+i.y+vec4(i1.y,i2.y,i3.y,1.0))+i.x+vec4(i1.x,i2.x,i3.x,1.0));
  vec4 ip=vec4(1.0/294.0,1.0/49.0,1.0/7.0,0.0);
  vec4 p0=grad4(j0,ip);vec4 p1=grad4(j1.x,ip);vec4 p2=grad4(j1.y,ip);vec4 p3=grad4(j1.z,ip);vec4 p4=grad4(j1.w,ip);
  vec4 norm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;p4*=tis(dot(p4,p4));
  vec3 m0=max(0.6-vec3(dot(x0,x0),dot(x1,x1),dot(x2,x2)),0.0);vec2 m1=max(0.6-vec2(dot(x3,x3),dot(x4,x4)),0.0);
  m0=m0*m0;m1=m1*m1;
  return 49.0*(dot(m0*m0,vec3(dot(p0,x0),dot(p1,x1),dot(p2,x2)))+dot(m1*m1,vec2(dot(p3,x3),dot(p4,x4))));
}`;
const H = "#version 300 es\nprecision highp float;\n";
const VS_TRI = H + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

// opticalFlow: the project's shader (after ofxFlowTools, Matthias Oostrik, MIT), reading the visitor now and 1/30 s ago.
// The air takes the visitor's speed at once, along the whole way covered since the last frame
const FS_FLOW = H + `
in vec2 v; out vec4 o; uniform sampler2D uVel; uniform vec4 uHand,uOn; uniform vec2 uWas; uniform float uDt;
const float uForce=2.5,uOffset=3.,uLambda=.1,uThreshold=.05;
float bell(float r){ return smoothstep(uOn.y,uOn.y*.12,r); }
float visitor(vec2 p,vec2 c){ return bell(length((p-c)*vec2(1.,.82))); }
void main(){
  vec2 p=(v*2.-1.)*${FDOM}, px=vec2(uOffset*${(2 * FDOM / 160).toFixed(5)});
  vec2 c1=uHand.xy, c0=uHand.xy-uHand.zw/30.;                       // [0] = now, [1] = the cached frame
  float texDiff=visitor(p,c0)-visitor(p,c1);
  float gx=visitor(p+vec2(px.x,0.),c0)-visitor(p-vec2(px.x,0.),c0)+visitor(p+vec2(px.x,0.),c1)-visitor(p-vec2(px.x,0.),c1);
  float gy=visitor(p+vec2(0.,px.y),c0)-visitor(p-vec2(0.,px.y),c0)+visitor(p+vec2(0.,px.y),c1)-visitor(p-vec2(0.,px.y),c1);
  float gm=sqrt(gx*gx+gy*gy+uLambda);
  vec2 flow=texDiff*vec2(gx,gy)/gm;
  float s=length(flow);
  flow=s<uThreshold*.2?vec2(0.):flow/s*(s-uThreshold*.2)/(1.-uThreshold*.2);
  flow*=uForce;
  vec2 way=uHand.xy-uWas, d=p-uWas; float w=bell(length((d-way*clamp(dot(d,way)/max(dot(way,way),1e-8),0.,1.))*vec2(1.,.82)));
  float sp=length(uHand.zw), go=1.-exp(-sp*2.6);
  vec4 a=texture(uVel,v);
  a.xy+=flow*uOn.x*uDt*7.;
  a.xy=mix(a.xy,uHand.zw,(1.-exp(-uDt*34.*w*uOn.x))*go);
  vec2 q=p-uHand.xy; float puff=uOn.z*w;                             // a touch: the air springs outward from the fingertip
  a.xy+=q/(length(q)+.03)*puff*uDt*30.;
  a.z+=(1.-a.z)*(1.-exp(-uDt*(44.*w*w*go*uOn.x+26.*puff)));               // how far the petals have let go
  o=a;
}`;
const FS_ADV = H + `
in vec2 v; out vec4 o; uniform sampler2D uVel; uniform float uDt,uTau,uRel;
void main(){
  vec2 q=v-texture(uVel,v).xy*uDt/${(2 * FDOM).toFixed(4)};
  vec4 a=texture(uVel,q);
  float sp=length(a.xy); a.xy/=1.+sp*sp*.55;                                               // never a gust
  vec2 e=smoothstep(vec2(0.),vec2(.07),v)*smoothstep(vec2(0.),vec2(.07),1.-v);
  a.xy*=exp(-uDt/uTau)*e.x*e.y; a.z*=exp(-uDt/uRel); o=a;
}`;
const FS_DIV = H + `
in vec2 v; out vec4 o; uniform sampler2D uVel;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=ivec2(${FG - 1});
  #define V(d) texelFetch(uVel,clamp(p+d,ivec2(0),m),0).xy
  o=vec4(.5*(V(ivec2(1,0)).x-V(ivec2(-1,0)).x+V(ivec2(0,1)).y-V(ivec2(0,-1)).y),0.,0.,1.); }`;
const FS_PRE = H + `
in vec2 v; out vec4 o; uniform sampler2D uP,uD;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=ivec2(${FG - 1});
  #define Q(d) texelFetch(uP,clamp(p+d,ivec2(0),m),0).x
  o=vec4((Q(ivec2(1,0))+Q(ivec2(-1,0))+Q(ivec2(0,1))+Q(ivec2(0,-1))-texelFetch(uD,p,0).x)*.25,0.,0.,1.); }`;
const FS_SUB = H + `
in vec2 v; out vec4 o; uniform sampler2D uP,uVel;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=ivec2(${FG - 1});
  #define Q(d) texelFetch(uP,clamp(p+d,ivec2(0),m),0).x
  vec4 a=texelFetch(uVel,p,0); a.xy-=.5*vec2(Q(ivec2(1,0))-Q(ivec2(-1,0)),Q(ivec2(0,1))-Q(ivec2(0,-1))); o=a; }`;

// the network, one point at a time (transform feedback)
const VS_SIM = H + `
layout(location=0) in vec3 aD; layout(location=1) in vec3 aV;
uniform sampler2D uA,uB,uVel; uniform ivec2 uN; uniform float uT,uTz,uM,uMorph,uDt,uSeed,uCalm; uniform vec3 uSc; uniform vec2 uLod;
out vec3 oP; flat out uint oC; out vec3 oD; out vec3 oV;
${NOISE}
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}
float inside(vec2 q){vec2 a=abs(q-.5);return 1.-smoothstep(.492,.5,max(a.x,a.y));}
float hash(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){
  int ix=gl_VertexID%uN.x, iy=gl_VertexID/uN.x;
  vec2 uv=(vec2(ix,iy)+.5)/vec2(uN), g=(uv-.5)*uSc.z, ta=g*vec2(1.,-1.)/uSc.x+.5, tb=g*vec2(1.,-1.)/uSc.y+.5;
  // cross1: one picture becomes the next; here every part of the flower takes its own soft moment
  float ea=inside(ta), eb=0., fly=0., e=0.;
  if(uMorph>0.){
    float w=.5+.5*snoise(vec4(g*1.7,uSeed,uT*.1));
    e=clamp((uMorph-w*.42)/.58,0.,1.); e=e*e*e*(e*(e*6.-15.)+10.);
    ea*=1.-smoothstep(0.,.78,e); eb=inside(tb)*smoothstep(.22,1.,e); fly=sin(3.14159265*e); fly*=fly*(1.-uCalm);
  }
  vec3 ca=textureLod(uA,ta,2.6+uLod.x).rgb, cb=textureLod(uB,tb,2.6+uLod.y).rgb;                // the colour of the petal, not of its veins
  vec4 air=texture(uVel,(g+aD.xy)/${(2 * FDOM).toFixed(4)}+.5);
  float L=air.z*air.z*(3.-2.*air.z), r=hash(float(iy)+3.);                 // r: every row is one thread
  float m=uM*.30+.11*L+.055*fly, lit=max(max(ca.r,max(ca.g,ca.b))*step(.001,ea),max(cb.r,max(cb.g,cb.b))*step(.001,eb));
  vec3 p=vec3(g,0.), D=aD, V=aV;
  if(lit>.0008){
    // noise1 -> Height: simplex 4D at the place of the colour, period 6, amplitude 1.28, offset .5; topto: z = .1 Height
    vec3 k=srgb(ca)*(1.-e)+srgb(cb)*e;
    float h=.5+1.28*snoise(vec4(k,uT)), up=1.-exp(-m*22.);
    vec3 P0=vec3(g,h*.155*uSc.z);
    // noise2: period .5 + 2 lag, amplitude .7 lag, translate = lag, added to x, y and z alike. All of it is nothing while nobody moves
    float per=.5+m*2.;
    vec4 q=vec4(P0*.625/per+vec3(m,m,0.)+uTz*vec3(.0,.0,1.),0.);
    float n=snoise(q)+.7*snoise(q*2.+vec4(7.,3.,1.,0.));
    float mv=n*m*(1.+.22*(r-.5)*L); p+=mv/(1.+3.*abs(mv)); p.z+=P0.z*up;             // softly held on the curtain
    // the visitor: petals let go, ride on the air, and find their way back (critically damped)
    float light=mix(.55,1.25,smoothstep(-.4,1.4,h))*(.87+.26*r);
    vec3 u=vec3(air.xy,length(air.xy)*(.25+.45*(h-.5)))*light;
    V+=(u-V)*(1.-exp(-32.*L*uDt));                                    // the thread has the speed of the air within a frame or two
    float om=mix(TUNE_HEAL,1.5,L), k2=om*om*(1.+150.*dot(D,D)), cr=2.*sqrt(k2);       // the further out, the firmer the way back
    V=(V-k2*D*uDt)/(1.+cr*uDt+k2*uDt*uDt); D+=V*uDt;                  // implicit: stays calm at any frame rate
  } else { D=vec3(0.); V=vec3(0.); }
  oD=D; oV=V; oP=p+D;
  uvec4 b=uvec4(vec4(ea,eb,0.,lit>.0008?1.:0.)*255.+.5); oC=b.x|(b.y<<8)|(b.z<<16)|(b.w<<24);
  gl_Position=vec4(0.);
}`;
const FS_NONE = `#version 300 es
precision mediump float;out vec4 o;void main(){o=vec4(0.);}`;

// line1 + cam1: strips along the rows. The project's own camera sees only what has left its place, so a flower at rest is never tilted or resampled
const VS_LINE = H + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec3 bP; layout(location=3) in vec4 bC; layout(location=4) in vec3 cP; layout(location=5) in vec3 dP;
uniform ivec2 uN; uniform vec2 uCell,uEyeF; uniform vec3 uSc; out vec4 vT; out vec2 vE;
const mat3 R=mat3(.9998859,-.0000029,.0151076, -.0016016,.9943444,.1061917, -.0150225,-.1062038,.9942309);   // cam1, camera to world
const float Z=2.0372832;
vec2 cam(vec3 p){ vec3 q=transpose(R)*(p-vec3(.0065464,-.2458266,Z)); return q.xy/max(-q.z,.3)*Z; }
vec2 at(vec3 P,vec2 g){ return (g+cam(P)-cam(vec3(g,0.))-uEyeF*P.z)/${DOM}; }
void main(){
  int ix=gl_InstanceID%uN.x, iy=gl_InstanceID/uN.x;
  if(ix==uN.x-1||max(aC.a,bC.a)<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  bool s=(gl_VertexID&1)==1; float side=float(gl_VertexID>>1)*2.-1.;
  vec2 st=uSc.z/vec2(uN), ga=((vec2(ix,iy)+.5)/vec2(uN)-.5)*uSc.z, gb=ga+vec2(st.x,0.);
  vec2 A=at(aP,ga), B=at(bP,gb), hf=vec2(0.,uCell.y*.5), hA=hf, hB=hf;                              // half the way to the next strip
  if(iy<uN.y-1){ hA=.5*(at(cP,ga+vec2(0.,st.y))-A); hB=.5*(at(dP,gb+vec2(0.,st.y))-B); }
  // a sheet that is bent stays a sheet, one that is torn becomes threads
  vec2 d=B-A; float l=length(d); vec2 t=l>1e-6?d/l:vec2(1.,0.), nn=vec2(-t.y,t.x);
  float wide=max(length(hA),length(hB))/hf.y, torn=smoothstep(1.8,4.4,max(wide,l/uCell.x*.5)), w=hf.y*mix(1.25,.62,smoothstep(1.8,6.,wide));
  vec2 h=s?hB:hA; h=mix(h*1.06,nn*w*(dot(nn,h)<0.?-1.:1.),torn);
  gl_Position=vec4((s?B:A)+h*side+t*(s?1.:-1.)*uCell.x*.03,-(s?bP.z:aP.z)*.5,1.);
  vec2 g=s?gb:ga; g.y+=side*st.y*.53; g.x+=(s?1.:-1.)*st.x*.03; vT=vec4(g*vec2(1.,-1.)/uSc.x+.5,g*vec2(1.,-1.)/uSc.y+.5); vE=s?bC.rg:aC.rg;
}`;
const FS_LINE = H + `in vec4 vT; in vec2 vE; out vec4 o; uniform sampler2D uA,uB; uniform vec3 uMix;
void main(){ vec3 c=texture(uA,vT.xy,-.45).rgb*uMix.x*vE.x; if(uMix.z>0.)c+=texture(uB,vT.zw,-.45).rgb*uMix.y*vE.y;
  if(max(c.r,max(c.g,c.b))<.0022)discard; o=vec4(min(c,1.),1.);}`;                   // black is no light: it hides nothing

// the light the picture sends into the room, gathered in the same 4 x 4 overlapping fields that Cycles rendered
const FS_SUM = H + `
in vec2 v; out vec4 o; uniform sampler2D uF;
void main(){ vec2 c=floor(gl_FragCoord.xy); vec3 s=vec3(0.);
  for(int j=0;j<20;j++)for(int i=0;i<20;i++){
    vec2 q=(vec2(i,j)+.5)/20., f=(q*2.-1.)*${DOM}+.5, t=clamp(f*4.-.5,0.,3.);
    vec2 h=max(1.-abs(t-c),0.); s+=textureLod(uF,q,5.).rgb*h.x*h.y; }
  o=vec4(s*${(4 * DOM * DOM / 400 * 16).toFixed(6)},1.); }`;

const BOOTH = `
uniform vec4 uWin; uniform vec2 uEye;                   // window on the curtain plane: centre, size (m); the visitor's eye
const vec3 L=vec3(${LENS.join(",")}); const vec2 FCn=vec2(${FC.join(",")});
vec2 rest(vec2 X){ return vec2(X.x/${FW}+.5,(${CAMZ}-X.y)/${FH.toFixed(1)}+.5); }
`;
// the room, lit by the flower (pass by pass) and by nothing else
const FS_ROOM = H + BOOTH + `
in vec2 v; out vec4 o; uniform sampler2D uS; uniform sampler2D uB0,uB1,uB2,uB3,uB4,uB5;
vec3 dec(sampler2D t,vec2 u){ vec3 c=texture(t,u).rgb; return c*c; }
#define C(i,j) texelFetch(uS,ivec2(i,j),0).rgb
// the steel frame stands in the plane of the cloth: whoever moves sees the room shift behind it, never the frame itself
vec2 frame(vec2 q){ return vec2(q.x<-.34?q.x+1.465:q.x-.785,q.y<1.3?q.y-.109:q.y-2.57); }
float onFrame(vec2 q){ vec2 a=abs(frame(q)); return 1.-smoothstep(.0165,.0235,min(q.y<2.6?a.x:1.,abs(q.x+.34)<1.14?a.y:1.)); }
vec2 beside(vec2 q){ vec2 f=frame(q); if(q.y<2.6&&abs(f.x)<.028)q.x+=(f.x<0.?-.028:.028)-f.x; if(abs(q.x+.34)<1.14&&abs(f.y)<.028)q.y+=(f.y<0.?-.028:.028)-f.y; return q; }
vec3 shade(vec2 q,float iz){
  vec2 u=rest(q); vec3 a,s;
  a=dec(uB0,u); s =a.r*C(0,0)+a.g*C(1,0)+a.b*C(2,0);
  a=dec(uB1,u); s+=a.r*C(3,0)+a.g*C(0,1)+a.b*C(1,1);
  a=dec(uB2,u); s+=a.r*C(2,1)+a.g*C(3,1)+a.b*C(0,2);
  a=dec(uB3,u); s+=a.r*C(1,2)+a.g*C(2,2)+a.b*C(3,2);
  a=dec(uB4,u); s+=a.r*C(0,3)+a.g*C(1,3)+a.b*C(2,3);
  a=dec(uB5,u); s+=a.r*C(3,3);
  return s/6.*BASIS_GAIN+pow(a.g,1.5)*vec3(.108,.100,.168)*mix(1.-smoothstep(1.2,2.2,q.y),1.,smoothstep(.17,.22,iz));           // + a trace of light from the other booths
}
void main(){
  vec2 X=uWin.xy+(v-.5)*uWin.zw, Q=X; float iz=.1, m=onFrame(X);
  for(int i=0;i<3;i++){ iz=texture(uB5,rest(beside(Q))).b/3.5; Q=X+uEye*(${CAMD}*iz-1.); }
  vec3 c=m<1.?shade(beside(Q),iz):vec3(0.);
  if(m>0.)c=mix(c,shade(X,.238),m);
  o=vec4(c,1.);
}`;
// the beam: single scattering of the living picture in the haze between lens and curtain
const FS_BEAM = H + BOOTH + `
in vec2 v; out vec4 o; uniform sampler2D uF; uniform float uClock;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  vec2 X=uWin.xy+(v-.5)*uWin.zw; vec3 E=vec3(uEye.x,-${CAMD},${CAMZ}+uEye.y), d=vec3(X.x,0.,X.y)-E;     // y = -D + D s
  vec3 s=vec3(0.); float jit=h13(vec3(gl_FragCoord.xy,7.));
  const int K=44;
  for(int i=0;i<K;i++){
    float t=(float(i)+.25+.5*jit)/float(K), y=L.y*(1.-pow(1.-t,1.7))*.999, k=1.+y/${CAMD}; vec3 p=E+d*k;
    float f=L.y/(L.y-y); vec2 I=L.xz+(p.xz-L.xz)*f;                  // where this ray of the projector meets the curtain
    vec2 q=(I-FCn)/${(FS * 2 * DOM).toFixed(4)}+.5;
    vec2 e=smoothstep(vec2(0.),vec2(.03),q)*smoothstep(vec2(0.),vec2(.03),1.-q);
    float r=length(p-L);
    vec3 c=textureLod(uF,q,LODB).rgb*e.x*e.y;
    float haze=.62+.76*vn(p*1.7+vec3(uClock*.045,uClock*.02,-uClock*.03));
    s+=c*haze*pow(1.-t,.7)*1.7/(.06+r*r);
  }
  o=vec4(s/float(K),1.);
}`;
const FS_OUT = H + BOOTH + `
in vec2 v; out vec4 o; uniform sampler2D uF,uC,uRoom,uBeam,uS; uniform vec4 uLit; uniform vec2 uRes; uniform float uT;
// Catmull-Rom in nine bilinear taps: the picture passes onto the cloth without going soft
vec3 crisp(sampler2D t,vec2 uv){
  vec2 R=vec2(textureSize(t,0)), P=uv*R, a=floor(P-.5)+.5, f=P-a;
  vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2;
  vec2 p0=(a-1.)/R, p3=(a+2.)/R, p=(a+w2/w)/R;
  vec3 s=textureLod(t,vec2(p.x,p.y),0.).rgb*w.x*w.y;
  s+=textureLod(t,vec2(p0.x,p.y),0.).rgb*w0.x*w.y+textureLod(t,vec2(p3.x,p.y),0.).rgb*w3.x*w.y+textureLod(t,vec2(p.x,p0.y),0.).rgb*w.x*w0.y+textureLod(t,vec2(p.x,p3.y),0.).rgb*w.x*w3.y;
  s+=textureLod(t,vec2(p0.x,p0.y),0.).rgb*w0.x*w0.y+textureLod(t,vec2(p3.x,p0.y),0.).rgb*w3.x*w0.y+textureLod(t,vec2(p0.x,p3.y),0.).rgb*w0.x*w3.y+textureLod(t,vec2(p3.x,p3.y),0.).rgb*w3.x*w3.y;
  return max(s,0.);
}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 X=uWin.xy+(v-.5)*uWin.zw; vec4 c=texture(uC,rest(X));
  c=texture(uC,rest(X+uEye*(c.b-.5)*.06*c.g));                       // the folds stand out of the cloth
  float side=smoothstep(0.,.11,1.05-abs(X.x-FCn.x));                 // the cloth is 2.1 wide: a petal carried to its side fades there and is not cut
  float cov=smoothstep(.15,.85,c.g), resp=mix(1.,min(c.r*c.r*2.,1.25),.55), fold=(c.b-.5)*.08;
  X+=vec2(sin(X.y*2.1+uT*.31)+.6*sin(X.x*3.3-uT*.23),.35*sin(X.x*2.6+uT*.27))*.0016;              // the cloth breathes
  // the picture lies on the folds, not on a flat plane
  vec2 I=X+(X-L.xz)*fold/(L.y-fold), q=(I-FCn)/${(FS * 2 * DOM).toFixed(4)}+.5;
  vec2 e=smoothstep(vec2(0.),vec2(.02),q)*smoothstep(vec2(0.),vec2(.02),1.-q); float in_=e.x*e.y;
  vec3 f=(crisp(uF,q)*.965+textureLod(uF,q,3.6).rgb*.02+textureLod(uF,q,5.4).rgb*.015)*in_;
  vec3 avg=vec3(0.); for(int j=0;j<4;j++)for(int i=0;i<4;i++)avg+=texelFetch(uS,ivec2(i,j),0).rgb; avg/=16.;
  vec3 veil=vec3(.0052,.0043,.0034)+avg*.010;                        // a projector's black is not black
  // the weave: a grain that belongs to the cloth and never moves
  float wf=min(430.,.72*uRes.x/uWin.z); vec2 wv=X*vec2(wf,wf*.91); float gr=.6*(vn2(wv)-.5)+.4*(vn2(wv*.53+9.)-.5);
  vec3 cloth=f*side*uLit.x*resp*(1.+gr*.09*sqrt(wf/430.))+veil*resp*(1.+gr*.42*sqrt(wf/430.));
  vec3 room=texture(uRoom,v).rgb, beam=vec3(0.);
  vec2 bp=1./vec2(textureSize(uBeam,0));                             // soften the sampling of the haze
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)beam+=texture(uBeam,v+vec2(i,j)*bp*1.15).rgb*((i==0?2.:1.)*(j==0?2.:1.)/16.); beam*=uLit.y;
  vec3 P=vec3(L.x,L.y,L.z); float dz=(P.y+${CAMD})/${CAMD}; vec2 S=(P.xz-vec2(uEye.x,${CAMZ}+uEye.y))/dz+vec2(uEye.x,${CAMZ}+uEye.y);
  float r=length(X-S), lum=dot(avg,vec3(.3,.5,.2));
  vec3 lamp=(avg*2.2+vec3(.03)+lum*.8)*(smoothstep(.0105,.0055,r)*7.+.00016/(r*r+.00016)*1.1+.045*exp(-r*r*260.)+.010*exp(-r*9.));
  vec3 back=room+beam+lamp*uLit.z;
  vec3 col=mix(back,cloth+back*.045,cov);
  vec2 b=min(v,1.-v)*uWin.zw; col*=smoothstep(0.,.16,b.x)*smoothstep(0.,.10,b.y);
  col=col*uLit.w; col=mix(col,1.-exp(-(col-.8)/.2)*.2,step(.8,col));
  col=mix(col*12.92,1.055*pow(max(col,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,col));
  o=vec4(col+(h12(gl_FragCoord.xy)+h12(gl_FragCoord.xy+17.3)-1.)/255.,1.);
}`;
const TUNE = { basis: 1.5, lodb: 4.2, flower: 1., beam: .42, lamp: .8, exp: 1.0 };

// ------------------------------------------------------------------ gl
let P = null, lost = false, made = false, ready = false, life = 0;      // life: how often the context was taken away; work begun before that is dropped
// a breath between two portions of work: while the scene is on screen one portion a frame, before that whenever the browser has nothing else to do
const breath = () => new Promise(r => visible ? requestAnimationFrame(() => r()) : window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 150 }) : setTimeout(r, 12));
function program(vs, fs, vary) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram(), a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b);
  if (vary) gl.transformFeedbackVaryings(p, vary, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p); return { p, a, b, u: null };
}
function finish(q) {
  if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error((gl.getShaderInfoLog(q.a) || "") + (gl.getShaderInfoLog(q.b) || "") + (gl.getProgramInfoLog(q.p) || ""));
  q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = gl.getUniformLocation(q.p, a.name); }
}
function tex(w, h, ifmt, fmt, type, filt, data) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
function target(w, h, ifmt, fmt, type, filt) {
  const t = tex(w, h, ifmt, fmt, type, filt || gl.LINEAR), f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  return { t, f, w, h };
}
const drop = r => { if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } };

let air, airB, div, pre, preB, sum, room, beam, emptyV, pic = null, buf = [], simV = [], lineV = [], tf = null, side = 0;
const images = { booth: [], flower: FLOWERS.map(() => null) };      // { t, w } of the pictures that are on the graphics card: the one shown and the next
const REC = 40;                                               // P 12, C 4, D 12, V 12
function points() {
  for (const b of buf) gl.deleteBuffer(b); buf = []; for (const a of simV.concat(lineV)) gl.deleteVertexArray(a); simV = []; lineV = [];
  for (let i = 0; i < 2; i++) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, (NX * (NY + 1) + 1) * REC, gl.DYNAMIC_COPY); buf.push(b); }
  for (let i = 0; i < 2; i++) {
    let a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, buf[i]);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, REC, 16); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, REC, 28); simV.push(a);
    a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, buf[i]);
    for (let k = 0; k < 2; k++) {
      gl.enableVertexAttribArray(k * 2); gl.vertexAttribPointer(k * 2, 3, gl.FLOAT, false, REC, k * REC); gl.vertexAttribDivisor(k * 2, 1);
      gl.enableVertexAttribArray(k * 2 + 1); gl.vertexAttribPointer(k * 2 + 1, 4, gl.UNSIGNED_BYTE, true, REC, k * REC + 12); gl.vertexAttribDivisor(k * 2 + 1, 1);
    }
    for (let k = 0; k < 2; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 3, gl.FLOAT, false, REC, (NX + k) * REC); gl.vertexAttribDivisor(4 + k, 1); }      // the same two points one row on
    lineV.push(a);
  }
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
}
// the graphics card compiles on its own time: all programs are handed over at once, and nobody asks for the result before it is there
async function setup() {
  floats();                                                   // a restored context starts without its extensions
  const me = life, x = gl.getExtension("KHR_parallel_shader_compile"), Q = { flow: program(VS_TRI, FS_FLOW), adv: program(VS_TRI, FS_ADV), div: program(VS_TRI, FS_DIV), pre: program(VS_TRI, FS_PRE), sub: program(VS_TRI, FS_SUB),
    sim: program(VS_SIM.replace("TUNE_HEAL", HEAL.toFixed(3)), FS_NONE, ["oP", "oC", "oD", "oV"]), line: program(VS_LINE, FS_LINE), sum: program(VS_TRI, FS_SUM),
    room: program(VS_TRI, FS_ROOM.replace("BASIS_GAIN", TUNE.basis.toFixed(3))), beam: program(VS_TRI, FS_BEAM.replace("LODB", TUNE.lodb.toFixed(2))), out: program(VS_TRI, FS_OUT) };
  await breath();
  for (const k in Q) {
    while (x && me === life && !gl.isContextLost() && !gl.getProgramParameter(Q[k].p, x.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16));
    if (me !== life) return; finish(Q[k]); await breath(); if (me !== life) return;
  }
  const F = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
  air = target(FG, FG, ...F); airB = target(FG, FG, ...F); div = target(FG, FG, ...F); pre = target(FG, FG, ...F); preB = target(FG, FG, ...F);
  sum = target(4, 4, ...F, gl.NEAREST); emptyV = gl.createVertexArray();
  tf = gl.createTransformFeedback(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); points(); P = Q;
}

// ------------------------------------------------------------------ pictures
const file = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.blob(); };
const RAW = { colorSpaceConversion: "none", premultiplyAlpha: "none" }, bitmap = b => createImageBitmap(b, RAW);
function wrap(filter) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
function put(im, mip) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  wrap(mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t;
}
const bits = { booth: [], flower: [] };                       // the files, asked for once (a promise each)
const blob = i => bits.flower[i] || (bits.flower[i] = file(source(i)));
// a flower goes to the graphics card in slices, one a frame, so that nothing on screen waits for it
let coming = {};
function fetchFlower(i) { const me = life; return coming[i] || (coming[i] = (async () => {
  const im = await bitmap(await blob(i)), w = im.width, h = im.height, sl = small ? 150 : 256;
  if (me !== life) return;
  const t = gl.createTexture(), on = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); };
  on(); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.SRGB8_ALPHA8, w, h); wrap(gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 4);
  for (let y = 0; y < h; y += sl) {
    const part = await createImageBitmap(im, 0, y, w, Math.min(sl, h - y), RAW); await breath(); if (me !== life) return;
    on(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, part); part.close();
  }
  await breath(); if (me !== life) return;
  on(); gl.generateMipmap(gl.TEXTURE_2D); im.close(); images.flower[i] = { t, w };
})().catch(e => { if (me === life) { FLOWERS[i].gone = true; console.warn("fx2:", e); } }).finally(() => { if (me === life) delete coming[i]; })); }
const after = i => { for (let k = 1; k <= FLOWERS.length; k++) { const j = (i + k) % FLOWERS.length; if (!FLOWERS[j].gone) return j; } return i; };
// keep the flower that is shown and the one that follows, let the others go
function upkeep() {
  const n = after(cur); images.flower.forEach((f, i) => { if (f && i !== cur && i !== n && i !== to) { gl.deleteTexture(f.t); images.flower[i] = null; } });
  if (n !== cur && !images.flower[n]) fetchFlower(n);
}
let loading = false, near = false;
async function load() {
  if (loading) return; loading = true;
  gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl || !floats()) return still();
  return build();
}
// everything that lives on the graphics card, in small portions; once more when the context comes back
async function build() {
  const me = life, names = ["cloth", "room0", "room1", "room2", "room3", "room4", "room5"];
  try {
    const one = fetchFlower(cur), rooms = Promise.all(bits.booth = bits.booth.length ? bits.booth : names.map(n => file(FLOW + n + ".jpg"))); rooms.catch(() => {}); hang();
    await setup();
    for (const [i, f] of (await rooms).entries()) { const im = await bitmap(f); await breath(); if (me !== life) return; images.booth[i] = put(im, !i); im.close(); }
    await one; if (me === life && !images.flower[cur]) { const n = after(cur); if (n === cur) throw new Error("no flower"); cur = n; await fetchFlower(n); }
    // the first picture is finished before the section is on screen
    for (const f of [() => { made = true; RS = 0; pic = room = beam = null; resize(); }, () => wind(.001), () => network(0), picture, () => booth()]) { await breath(); if (me !== life) return; f(); }
    ready = true; shown(); kick(); if (near) upkeep();
  } catch (e) { if (me === life) { console.warn("fx2:", e); still(); } }
}
const shown = () => { if (root.classList.contains("on")) return; canvas.style.transition = visible ? "" : "none"; root.classList.add("on"); cover(false); };      // unseen, it is simply there
// the flower that follows is fetched once somebody is near
function rest() { near = true; if (ready) upkeep(); }

// ------------------------------------------------------------------ the window on the booth
let visible = false, raf = 0, prev = 0, dirty = true, seen = 0, slow = 0, limit = .0215, dpr = 1, cap = small ? 2.5 : 2, RS = 0;
function resize() {
  frameWindow(); place(); if (!made || lost) return; dpr = Math.min(devicePixelRatio || 1, cap);
  const w = Math.round(W * dpr), h = Math.round(Hh * dpr), ar = W / Hh;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const s = Math.min(small ? 1280 : 2560, Math.max(420, Math.round(FS * 2 * DOM / win[2] * w * 1.12 / 16) * 16));      // a little denser than the screen
  if (s !== RS) {
    RS = s; if (pic) { gl.deleteTexture(pic.t); gl.deleteFramebuffer(pic.f); gl.deleteFramebuffer(pic.ms); gl.deleteRenderbuffer(pic.rc); gl.deleteRenderbuffer(pic.rd); }
    pic = target(s, s, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR); pic.ms = gl.createFramebuffer(); pic.rc = gl.createRenderbuffer(); pic.rd = gl.createRenderbuffer();
    const n = Math.min(s > 2048 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindFramebuffer(gl.FRAMEBUFFER, pic.ms);
    gl.bindRenderbuffer(gl.RENDERBUFFER, pic.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.SRGB8_ALPHA8, s, s); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, pic.rc);
    gl.bindRenderbuffer(gl.RENDERBUFFER, pic.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, s, s); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pic.rd);
  }
  const rw = Math.min(900, Math.round(W * .8)), rh = Math.round(rw / ar), F = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
  if (!room || room.w !== rw || room.h !== rh) { drop(room); drop(beam); room = target(rw, rh, ...F); beam = target(Math.round(rw * .5), Math.round(rh * .5), ...F); }
  dirty = true; fresh = true; if (ready && !lost) draw(0); kick();                  // a resized canvas is empty: fill it in the same frame
}

// ------------------------------------------------------------------ the visitor: a hand on springs
const hand = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: 0, want: 0, idle: 0, puff: 0 }, eye = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
const head = { x: 0, y: 0, ox: 0, oy: 0, on: false }, view = { x: 0, y: 0 };                 // the visitor's own head (eye.js); the viewpoint in metres
function spring(o, x, v, t, w, dt) {                         // exact critically damped step
  const e = Math.exp(-w * dt), a = o[x] - t, b = (o[v] + w * a) * dt; o[x] = t + (a + b) * e; o[v] = (o[v] - w * b) * e;
}
let soft = 0;                                                // how much the viewpoint still takes its time: somebody has just come in
const land = () => { hand.x = hand.px = hand.tx; hand.y = hand.py = hand.ty; hand.vx = hand.vy = 0; soft = 1; };
let finger = false;
function moved(e) {
  if (e.pointerType !== "mouse" && !e.isPrimary) return;                     // one hand; a second finger changes nothing
  const r = root.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - .5, ny = .5 - (e.clientY - r.top) / r.height;
  hand.tx = (win[0] - view.x * SLIDE + nx * win[2] - FC[0]) / FS; hand.ty = (win[1] - view.y * SLIDE + ny * win[3] - FC[1]) / FS;
  if (!hand.want || guest.t || head.on) land();
  guest.t = 0; head.on = false; hand.want = 1; hand.idle = 0; eye.tx = nx; eye.ty = ny; kick();
}
const gone = () => { hand.want = 0; hand.idle = 0; eye.tx = eye.ty = 0; };
const left = e => { if (e.pointerType === "mouse") gone(); else if (e.isPrimary && finger) { finger = false; gone(); } };
if (!reduce) {
  root.addEventListener("pointermove", moved, { passive: true });
  root.addEventListener("pointerdown", e => { if (!e.isPrimary) return; if (e.pointerType !== "mouse") { finger = true; hand.want = 0; } moved(e); hand.puff = 1; }, { passive: true });
  root.addEventListener("pointerleave", left); root.addEventListener("pointercancel", left);
  root.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") left(e); });
  // the same with the keyboard: left and right lead the hand, Enter is a touch
  root.tabIndex = 0; root.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight Enter");
  root.addEventListener("keydown", e => {
    const d = { ArrowLeft: -1, ArrowRight: 1, Enter: 0 }[e.key]; if (d === undefined || e.target !== root || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault(); if (!hand.want || guest.t || head.on) { hand.tx = -.5 * d; hand.ty = .04; land(); }
    guest.t = 0; head.on = false; hand.want = 1; hand.idle = 0; hand.tx = Math.max(-.6, Math.min(.6, hand.tx + .1 * d)); if (!d) hand.puff = 1; kick();
  });
  root.addEventListener("blur", gone);
}

// ------------------------------------------------------------------ time
let cur = 0, to = -1, morph = 0, hold = HOLD - HOLD_FIRST, seed = 1.7, clock = 0, T4 = 2.2, tz = 0, lag = 0, quiet = 0, fresh = true;
const grid = { s: FLOWERS[0].size / FS, v: 0 };
// while nobody moves the piece shows itself: now and then a hand passes slowly through the flower. The visitor takes over at once
const guest = { t: 0, n: 0 };
function selfRun(dt) {
  if (finger || head.on || (!guest.t && (hand.idle < 7 || to >= 0))) return;
  if (!guest.t && hand.on > .02) { hand.want = 0; return; }                   // a hand that has been resting here goes first
  const PASS = 4.2, REST = 5;
  guest.t += dt;
  if (guest.t > PASS + REST) { hand.idle = 7; guest.t = 0; guest.n++; return; }
  const k = Math.min(1, guest.t / PASS), e = k * k * (3 - 2 * k), a = .35 + guest.n * 2.4, c = Math.cos(a), s = Math.sin(a), u = (e * 2 - 1) * .5, w = .12 * Math.sin(e * 5 + guest.n);
  hand.tx = c * u - s * w; hand.ty = s * u * .8 + c * w;
  if (!hand.want && k < .1) land(); hand.want = k < .9 ? 1 : 0;
}
function step(dt) {
  clock += dt; hand.idle += dt;
  // the visitor's own head, once the camera is on: it moves the viewpoint, and as the visitor of the booth it moves the flower (while the pointer lies still)
  const E = window.Eye, ex = E ? E.x : 0, ey = E ? E.y : 0;
  head.x = ex; head.y = ey;                                       // eye.js answers in real time by itself
  const live = !!(E && E.live);
  if (live && !finger && (head.on || hand.idle > .8)) { hand.tx = Math.max(-.6, Math.min(.6, head.x * 3)); hand.ty = Math.max(-.6, Math.min(.6, head.y * 3)); if (!head.on) land(); head.on = true; hand.want = 1; }
  if (head.on && !live) { head.on = false; hand.want = 0; }
  selfRun(dt);
  hand.px = hand.x; hand.py = hand.y;
  const f = 1 - Math.exp(-dt / FOLLOW), g = 1 - Math.exp(-dt / SPEED); hand.x += (hand.tx - hand.x) * f; hand.y += (hand.ty - hand.y) * f;
  hand.vx += ((hand.x - hand.px) / dt - hand.vx) * g; hand.vy += ((hand.y - hand.py) / dt - hand.vy) * g;
  hand.on += (hand.want - hand.on) * (1 - Math.exp(-dt / (hand.want ? .02 : .12))); hand.puff *= Math.exp(-dt / .11); if (hand.puff < .01) hand.puff = 0;
  soft *= Math.exp(-dt / .45); const calm = 2 / (hand.want && !guest.t ? VIEW + .4 * soft : .5);
  spring(eye, "x", "vx", eye.tx, calm, dt); spring(eye, "y", "vy", eye.ty, calm, dt);
  const lim = (v, m) => v / Math.sqrt(1 + v * v / m / m);
  view.x = lim(eye.x * .56 + head.x * CAMD * .5, .7); view.y = lim(eye.y * .16 + head.y * CAMD * .2, .16);
  // the grid of points opens to hold both flowers while one becomes the other (the pictures themselves stay where they are)
  spring(grid, "s", "v", Math.max(FLOWERS[cur].size, to >= 0 ? FLOWERS[to].size : 0) / FS, 3.2, dt);
  // analyze -> gain 110 -> lag
  const speed = Math.hypot(hand.vx, hand.vy), inside = Math.exp(-Math.pow(Math.max(0, Math.hypot(hand.x, hand.y) - .5) / .18, 2));
  const mean = Math.min(1, speed * .55) * hand.on * inside * .16;
  lag += (mean - lag) * (1 - Math.exp(-dt / (mean > lag ? LAG_UP : LAG_DOWN)));
  T4 += dt * (.05 + lag * 2.4); tz += dt * (.018 + lag * .5);
  quiet = speed * hand.on > .02 || hand.puff || to >= 0 ? 0 : quiet + dt;
  if (to >= 0) { morph += dt / CROSS; if (morph >= 1) { cur = to; to = -1; morph = 0; hold = 0; hand.idle = Math.min(hand.idle, 3.5); upkeep(); } }
  else if ((hold += dt) >= HOLD && quiet > 2.5) { const n = after(cur); if (n !== cur) { if (images.flower[n]) { to = n; morph = 1e-4; seed = (seed * 1.618 + 2.31) % 17; } else fetchFlower(n); } }
}

// ------------------------------------------------------------------ passes
let U = null;
const use = q => { gl.useProgram(q.p); U = q.u; };
const bind = (n, t, name) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U[name], n); };
const into = r => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null); gl.viewport(0, 0, r ? r.w : canvas.width, r ? r.h : canvas.height); };
const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
const f1 = (n, x) => gl.uniform1f(U[n], x);
function wind(dt) {
  const sp = Math.hypot(hand.vx, hand.vy), k = 1 / (1 + sp / 2.6);           // never a gust
  gl.bindVertexArray(emptyV);
  use(P.flow); into(airB); bind(0, air.t, "uVel"); gl.uniform4f(U.uHand, hand.x, hand.y, hand.vx * k, hand.vy * k); gl.uniform2f(U.uWas, hand.px, hand.py); gl.uniform4f(U.uOn, hand.on, head.on ? .34 : .27, hand.puff, 0); f1("uDt", dt); tri();
  use(P.div); into(div); bind(0, airB.t, "uVel"); tri();
  use(P.pre); bind(1, div.t, "uD"); for (let i = 0; i < 12; i++) { into(preB); bind(0, pre.t, "uP"); tri(); [pre, preB] = [preB, pre]; }
  use(P.sub); into(air); bind(0, pre.t, "uP"); bind(1, airB.t, "uVel"); tri();
  use(P.adv); into(airB); bind(0, air.t, "uVel"); f1("uDt", dt); f1("uTau", AIR); f1("uRel", HOLDON); tri(); [air, airB] = [airB, air];
}
const sizes = () => gl.uniform3f(U.uSc, FLOWERS[cur].size / FS, FLOWERS[to >= 0 ? to : cur].size / FS, grid.s);
function network(dt) {
  const A = images.flower[cur], B = to >= 0 ? images.flower[to] : A;
  into(null); use(P.sim); bind(0, A.t, "uA"); bind(1, B.t, "uB"); bind(2, air.t, "uVel"); gl.uniform2i(U.uN, NX, NY); gl.uniform2f(U.uLod, Math.log2(A.w / 1024), Math.log2(B.w / 1024));
  f1("uT", T4); f1("uTz", tz); f1("uM", lag); f1("uMorph", to >= 0 ? morph : 0); f1("uDt", dt); f1("uSeed", seed); f1("uCalm", reduce ? 1 : 0); sizes();
  gl.bindVertexArray(simV[side]); gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf[1 - side]); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, NX * NY); gl.endTransformFeedback();
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); side = 1 - side;
}
function picture() {
  const A = images.flower[cur], B = to >= 0 ? images.flower[to] : A;
  gl.bindFramebuffer(gl.FRAMEBUFFER, pic.ms); gl.viewport(0, 0, RS, RS); gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  use(P.line); gl.uniform2i(U.uN, NX, NY); gl.uniform2f(U.uCell, grid.s / NX / DOM, grid.s / NY / DOM); gl.uniform2f(U.uEyeF, view.x * .35, view.y * .35); sizes();
  bind(0, A.t, "uA"); bind(1, B.t, "uB"); gl.uniform3f(U.uMix, FLOWERS[cur].gain, FLOWERS[to >= 0 ? to : cur].gain, to >= 0 ? 1 : 0);
  gl.bindVertexArray(lineV[side]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NX * NY); gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pic.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pic.f); gl.blitFramebuffer(0, 0, RS, RS, 0, 0, RS, RS, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pic.t); gl.generateMipmap(gl.TEXTURE_2D);
}
function booth() {
  gl.bindVertexArray(emptyV); const eyes = () => { gl.uniform4f(U.uWin, win[0] - view.x * SLIDE, win[1] - view.y * SLIDE, win[2], win[3]); gl.uniform2f(U.uEye, view.x, view.y); };
  use(P.sum); into(sum); bind(0, pic.t, "uF"); tri();
  use(P.room); into(room); bind(0, sum.t, "uS"); for (let i = 0; i < 6; i++) bind(1 + i, images.booth[1 + i], "uB" + i); eyes(); tri();
  use(P.beam); into(beam); bind(0, pic.t, "uF"); eyes(); f1("uClock", clock); tri();
  use(P.out); into(null); bind(0, pic.t, "uF"); bind(1, images.booth[0], "uC"); bind(2, room.t, "uRoom"); bind(3, beam.t, "uBeam"); bind(4, sum.t, "uS"); eyes(); f1("uT", reduce ? 0 : clock);
  gl.uniform4f(U.uLit, TUNE.flower, TUNE.beam, TUNE.lamp, TUNE.exp); gl.uniform2f(U.uRes, canvas.width, canvas.height); tri();
}
// a flower that has come to rest is not drawn again until somebody moves
function draw(dt) {
  if (fresh || reduce || quiet < 9) { if (!reduce && dt) wind(dt); network(dt); picture(); fresh = false; }
  booth();
}

// ------------------------------------------------------------------ loop: only while on screen
function frame(now) {
  raf = 0; if (!visible || lost || !ready) return;
  const real = (now - prev) / 1000 || .016, dt = Math.min(1 / 30, Math.max(.001, real)); prev = now;
  if (reduce) {                                               // a still flower; only the slow change of picture remains
    grid.s = Math.max(FLOWERS[cur].size, to >= 0 ? FLOWERS[to].size : 0) / FS;
    const was = to; if (to >= 0) { morph += dt / 4; if (morph >= 1) { cur = to; to = -1; morph = 0; hold = 0; upkeep(); } dirty = true; } else if ((hold += dt) > 9) { const n = after(cur); if (n !== cur && images.flower[n]) { to = n; morph = 1e-4; dirty = true; } else { hold = 0; upkeep(); } }
    lag = 0; if (dirty || was !== to) { dirty = false; draw(0); }
  } else {
    step(dt); draw(dt);
    if (++seen > 40 && real < .2) { slow += real > limit ? 1 : -Math.min(slow, .5); if (slow > 60) { slow = 0; seen = 0; if (NY > 400) { NX = 256; NY = 400; points(); fresh = true; } else if (cap > 1.25) { cap = Math.max(1.25, cap - .35); resize(); } } }
  }
  shown();
  raf = requestAnimationFrame(frame);
}
// the display's own pace, measured before anything is drawn (30 a second in low power mode is not a slow machine)
{ let last = 0; const gaps = []; requestAnimationFrame(function pace(t) { if (last) gaps.push((t - last) / 1000); last = t;
  if (gaps.length < 40) return requestAnimationFrame(pace); gaps.sort((a, b) => a - b); limit = Math.max(.0215, Math.min(gaps[10], .034) * 1.35); }); }
function kick() { if (visible && ready && !raf && !lost) { prev = performance.now() - 16; raf = requestAnimationFrame(frame); } }

canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; made = ready = false; life++; coming = {}; root.classList.remove("on"); setTimeout(() => { if (lost) cover(true); }, 400); });
canvas.addEventListener("webglcontextrestored", () => { lost = false; buf = []; simV = []; lineV = []; side = 0; to = -1; morph = 0; images.flower.fill(null); build(); });
cover(true); new ResizeObserver(resize).observe(root); resize();
// the first flower and the booth come as soon as the opening of the page is done (web/enter.js), long before anybody arrives here; the others when one is near
const watch = (e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e);
(window.__near || watch)(root, "160% 0px", () => { watch(root, "160% 0px", rest); return load(); });
new IntersectionObserver(es => { for (const e of es) { visible = e.isIntersecting; if (visible) kick(); else { if (raf) cancelAnimationFrame(raf); raf = 0; finger = false; guest.t = 0; gone(); } } }).observe(root);
if (window.Eye && window.Eye.attach && !reduce) window.Eye.attach(root);
})();
