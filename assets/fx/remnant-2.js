/*
  Remnant — section fx2: "Gates"

  Four gates of the game on one endless road, played the way the game is played: Rito walks, carries, rolls and pulls; the ship follows.
    1 radio tower   the receiver: one dial moves the needle, one turns the aerial. Nine lamps run along the wire, the counterweighted arm swings up
    2 ship lift     one heavy thing into the counterweight basket, then the red lever: platform, ship and Rito rise 7 m
    3 gear door     gears are rolled to the two empty shafts; one pull of the lever and the drum winds the steel door up
      snow pass
    4 scale door    two crates into the pan on the crane in front of the smelter
  Sprites, measures, answers and order come from the game itself: content/fx/remnant/_src/game (gates.json, REVIEW.md, REVIEW2.md, REVIEW3.md, REVIEW4.md, parts/, rito/, far/, ref/).

  Hand: press the ground and Rito goes there; press a thing that glows and he does it. Keys: A D / arrows, E / Space, W jumps; at the receiver A D and W S.
  Played large, and in landscape on a phone: _stage.js. Sound: remnant/sound.js, where every hook called here by snd.hit / snd.loop is listed.
  No text, no library. Drawing: raw WebGL2, one sprite batch. World in units of 1/63.2 m, y down.

  Markup: <section class="fx" id="fx2" data-img="…" aria-label="…">    Assets: "<this script's folder>/remnant/gates/" (or data-fx-base)
*/
(() => {
"use strict";
const section = document.getElementById("fx2");
if (!section || section.dataset.fxReady) return;
section.dataset.fxReady = "1";
const SCRIPT = document.currentScript && document.currentScript.src;
const BASE = section.dataset.fxBase || (SCRIPT ? new URL("remnant/gates/", SCRIPT).href : "");
const ASSET_V = "5";
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DEBUG = /[?&]gfx\b/.test(location.search);
const HAND = matchMedia("(pointer: coarse)").matches, SMALL = HAND && Math.min(screen.width, screen.height, innerWidth, innerHeight) < 560;      // a finger; a phone, upright or on its side

const ATLAS = /*ATLAS2*/{"bell_body":[3757,886,72,79,2.7778],"bell_tongue":[3757,973,22,79,2.7273],"cog_drive":[2838,3578,164,164,1.0],"cog_drum":[2488,1174,212,212,1.0],"cog_idle":[3520,2054,140,140,1.0],"cog_l":[2606,3354,224,224,1.0],"cog_m":[2606,3586,169,169,1.0],"cog_s":[1796,3626,121,121,1.0],"crate":[3684,3354,151,135,3.1192],"ctrl_brake_arm":[2712,1246,40,152,4.5],"ctrl_brake_base":[1826,2118,90,65,4.5222],"gate_basket":[2937,2830,383,436,2.3812],"gate_bellpost":[1532,2222,220,560,1.0],"gate_cliff":[1559,1408,259,720,1.39],"gate_deck":[2312,2116,621,75,1.3333],"gate_door":[0,1408,260,806,1.6154],"gate_hopper":[3447,915,214,440,1.0],"gate_mast":[2886,0,99,945,1.3333],"gate_portal":[2993,0,446,907,1.3901],"gate_pulley":[3909,1838,130,130,1.0],"gate_rim":[979,2164,330,46,1.0],"gate_shaft":[2886,1276,80,80,1.0],"gate_shutter":[3847,0,238,727,1.3866],"gate_tower":[3447,0,302,907,1.3907],"gate_works":[1046,2830,864,470,1.0],"gw_bolt":[3847,1339,176,40,1.0],"gw_pawl":[3447,1363,100,36,1.0],"gw_plate":[3909,1408,132,422,1.8182],"lamp":[268,2195,17,17,1.0],"p_crane":[591,1408,380,772,1.3895],"radio_cabinet":[1566,3354,222,289,2.3784],"radio_flap":[2488,0,216,1166,1.3889],"radio_gatetower":[2712,0,166,1022,1.3855],"radio_glow":[3909,1976,128,128,1.0],"radio_knob":[3757,1144,68,68,1.0],"radio_lamp":[2886,1180,56,88,1.0],"radio_mast":[0,0,210,1400,1.4286],"radio_needle":[3757,1220,16,68,1.0],"radio_pole":[3757,0,82,878,1.3415],"rui_eye":[2068,3602,140,140,1.0],"rui_face":[2312,1408,1200,700,1.0],"rui_knob":[3476,3354,200,200,1.0],"rui_needle":[218,1218,24,170,1.0],"rui_shutter":[3476,3562,140,140,1.0],"station":[218,0,2262,1210,1.3333],"ext":[2138,2222,1575,540,1.3333],"plate":[2068,3354,530,240,1.0],"s_wheelR":[0,3354,405,405,1.3333],"s_hub":[413,3354,405,405,1.3333],"s_wheelF":[1796,3354,264,264,1.3333],"s_bell":[3757,1296,63,57,1.3333],"s_fork":[2138,2770,273,51,1.3333],"s_cross":[3757,1361,54,25,1.3333],"s_clap":[3847,1387,12,12,1.3333],"cabwin":[3909,2112,104,64,1.3333],"cabbars":[3721,2746,104,64,1.3333],"s_rod":[826,3660,350,62,1.0],"s_gRoof":[3757,1060,76,76,1.0],"tuft0":[2564,3282,84,64,1.0],"tuft1":[2937,3274,84,64,1.0],"tuft2":[3328,3262,84,64,1.0],"tuft3":[3641,3249,84,64,1.0],"stone0":[1760,2778,74,40,1.0],"stone1":[2886,1364,46,28,1.0],"drum":[2886,953,83,116,2.0],"can":[2886,1077,73,95,2.0],"box":[1559,2136,104,77,2.0],"glow":[2838,3354,630,216,3.3333],"furnace":[3520,1408,381,638,1.2493],"mill":[1204,2222,320,578,1.0],"mount":[0,2830,800,516,1.0],"peak":[979,1408,572,748,1.0],"sphere":[3328,2830,305,424,1.4295],"stacks":[268,1408,315,779,1.054],"tank":[908,2222,288,579,1.25],"loco":[826,3354,732,298,1.0],"pump":[2564,2830,365,444,1.3151],"pylon":[3847,735,224,596,1.0],"cable":[1826,1408,478,702,1.0],"conveyor":[1918,2830,638,462,1.0],"pines":[2993,915,304,483,1.5132],"chimney":[1760,2222,370,548,1.0],"tree":[808,2830,230,494,1.3304],"heap":[3721,2222,361,516,1.2493],"hut":[3641,2830,418,411,1.2488],"sign":[2712,1030,100,208,2.0],"sky":[0,2222,900,600,0.6667],"_":[4096,3768]}/*END*/;

// Rito, baked frame by frame from the game's own puppet (_src/game/rito): clip → [x, y, w, h, corner from the feet]; k = pixels per metre
const RITO = /*RITO*/{"jump":[[1542,1263,149,147,-75.62,-143.75],[0,193,150,153,-80.62,-148.12],[1874,0,167,154,-103.75,-148.75],[316,3046,180,139,-118.75,-149.38],[838,3046,175,137,-112.5,-148.75],[930,0,141,170,-78.12,-183.12],[1394,0,142,166,-78.12,-180.0],[149,960,166,148,-100.62,-162.5],[1331,3046,188,134,-121.25,-148.12],[1523,3046,186,134,-118.12,-148.12],[1540,0,154,160,-85.0,-175.0],[1075,0,146,170,-76.25,-185.0],[1713,3046,184,134,-112.5,-146.88],[500,3046,179,139,-106.88,-148.75],[1698,0,172,158,-99.38,-158.75],[1225,0,165,167,-90.62,-168.12],[769,0,157,174,-81.25,-175.0],[615,0,150,182,-73.75,-180.0],[461,0,150,185,-72.5,-181.88],[307,0,150,188,-71.88,-183.75],[0,0,150,189,-71.25,-183.75],[154,0,149,189,-70.0,-183.75],[1529,1864,183,145,-103.12,-137.5],[683,3046,151,139,-73.75,-135.62]],"carry_crate":[[750,350,215,149,-76.25,-145.62],[969,350,214,149,-75.62,-145.62],[0,656,214,148,-75.62,-145.0],[1621,960,214,147,-75.62,-144.38],[0,1112,214,147,-75.62,-144.38],[218,656,214,148,-75.62,-145.0],[154,193,215,151,-76.25,-145.62],[218,1112,215,147,-76.25,-145.62],[1187,350,215,149,-76.25,-145.62],[1406,350,214,149,-75.62,-145.62],[436,656,214,148,-75.62,-145.0],[437,1112,214,147,-75.62,-144.38],[655,1112,214,147,-75.62,-144.38],[654,656,214,148,-75.62,-145.0],[373,193,215,151,-76.25,-145.62],[873,1112,215,147,-76.25,-145.62]],"carry_drum":[[1624,350,167,149,-76.25,-145.62],[1795,350,167,149,-75.62,-145.62],[1043,656,167,148,-75.62,-145.0],[1092,1112,167,147,-75.62,-144.38],[1263,1112,167,147,-75.62,-144.38],[1214,656,167,148,-75.62,-145.0],[592,193,167,151,-76.25,-145.62],[1434,1112,167,147,-76.25,-145.62],[0,503,167,149,-76.25,-145.62],[171,503,167,149,-75.62,-145.62],[1385,656,167,148,-75.62,-145.0],[1605,1112,167,147,-75.62,-144.38],[1776,1112,167,147,-75.62,-144.38],[1556,656,167,148,-75.62,-145.0],[763,193,167,151,-76.25,-145.62],[0,1263,167,147,-76.25,-145.62]],"idle":[[719,960,145,147,-76.25,-144.38],[872,503,145,148,-76.25,-145.0],[1021,503,145,148,-76.25,-145.0],[1408,193,145,149,-76.25,-145.62],[1557,193,144,149,-75.62,-146.25],[1705,193,144,149,-75.62,-146.25],[934,193,144,150,-75.62,-146.88],[1082,193,144,150,-75.62,-146.88],[1853,193,144,149,-75.62,-146.25],[0,350,144,149,-75.62,-146.25],[148,350,145,149,-76.25,-145.62],[297,350,145,149,-76.25,-145.62],[1170,503,145,148,-76.25,-145.0],[868,960,145,147,-76.25,-144.38],[1017,960,145,147,-76.25,-144.38],[1166,960,145,147,-76.25,-144.38]],"turn":[[777,808,145,148,-76.25,-145.0],[926,808,133,148,-70.0,-145.0],[342,503,102,149,-58.12,-146.25],[448,503,102,149,-58.12,-146.25],[1230,193,85,150,-43.12,-147.5],[1319,193,85,150,-41.88,-147.5],[554,503,102,149,-43.12,-146.25],[660,503,102,149,-43.12,-146.25],[766,503,102,149,-43.12,-146.25],[1063,808,138,148,-65.0,-145.0],[1205,808,145,148,-68.12,-145.0],[1354,808,145,148,-68.12,-145.0],[1503,808,145,148,-68.12,-145.0],[1652,808,145,148,-68.12,-145.0],[1801,808,145,148,-68.12,-145.0],[0,960,145,148,-68.12,-145.0]],"walk":[[1319,503,149,148,-75.62,-144.38],[1315,960,149,147,-75.62,-143.75],[1581,1414,150,146,-75.62,-143.12],[0,1715,149,145,-75.62,-142.5],[153,1715,149,145,-75.62,-142.5],[1735,1414,147,146,-75.62,-143.12],[446,350,148,149,-76.25,-143.75],[1886,1414,148,146,-76.25,-144.38],[1472,503,149,148,-75.62,-144.38],[1468,960,149,147,-75.62,-143.75],[0,1565,150,146,-75.62,-143.12],[306,1715,149,145,-75.62,-142.5],[459,1715,149,145,-75.62,-142.5],[154,1565,147,146,-75.62,-143.12],[598,350,148,149,-76.25,-143.75],[305,1565,148,146,-76.25,-144.38]],"hold_crate":[[1625,503,214,148,-76.25,-145.0]],"hold_drum":[[872,656,167,148,-76.25,-145.0]],"lever":[[457,1565,148,146,-76.25,-143.12],[626,1864,148,145,-76.25,-142.5],[778,1864,147,145,-76.25,-142.5],[929,1864,146,145,-76.25,-142.5],[1079,1864,146,145,-76.25,-142.5],[1229,1864,145,145,-76.25,-142.5],[609,1565,146,146,-76.25,-143.12],[759,1565,145,146,-75.62,-143.12],[481,1263,145,147,-75.62,-143.75],[630,1263,147,147,-75.62,-144.38],[781,1263,150,147,-75.62,-144.38],[935,1263,153,147,-75.62,-144.38],[1727,656,155,148,-75.62,-145.0],[1886,656,158,148,-75.62,-145.0],[0,808,160,148,-75.62,-145.0],[164,808,162,148,-75.62,-145.0]],"reach":[[330,808,145,148,-76.25,-145.0],[479,808,145,148,-76.25,-145.0],[628,808,145,148,-76.25,-145.0],[1092,1263,145,147,-76.25,-144.38],[1241,1263,146,147,-76.25,-144.38],[1391,1263,147,147,-76.25,-143.75],[908,1565,147,146,-76.25,-143.12],[1378,1864,147,145,-76.25,-142.5]],"lift_crate":[[319,960,222,148,-76.25,-145.0],[1695,1263,222,147,-76.25,-143.75],[0,1414,222,147,-76.25,-143.75],[226,1414,222,147,-76.25,-143.75],[1059,1565,222,146,-76.25,-143.12],[1716,1864,222,145,-76.25,-142.5],[0,2013,222,145,-76.25,-142.5],[226,2013,221,145,-75.62,-141.88],[472,2311,221,144,-75.62,-141.25],[697,2311,220,144,-75.62,-141.25],[921,2311,220,144,-75.62,-141.25],[1145,2311,219,144,-75.62,-141.25],[1368,2311,218,144,-75.0,-141.25],[451,2013,217,145,-75.0,-141.88],[672,2013,217,145,-75.0,-141.88],[893,2013,217,145,-75.0,-141.88],[1114,2013,217,145,-75.62,-141.88],[1335,2013,217,145,-75.62,-141.88],[1556,2013,217,145,-75.62,-141.88],[1777,2013,217,145,-75.62,-142.5],[0,2162,216,145,-75.62,-142.5],[1285,1565,216,146,-75.62,-143.12],[452,1414,215,147,-75.62,-143.75],[671,1414,215,147,-75.62,-143.75]],"lift_drum":[[545,960,170,148,-76.25,-145.0],[890,1414,170,147,-76.25,-143.75],[1064,1414,170,147,-76.25,-143.75],[1505,1565,170,146,-76.25,-143.12],[1679,1565,170,146,-76.25,-143.12],[220,2162,170,145,-76.25,-142.5],[394,2162,169,145,-75.62,-141.88],[1590,2311,170,144,-75.62,-141.25],[1764,2311,171,144,-75.62,-140.62],[0,2459,170,144,-75.0,-140.62],[174,2459,170,144,-75.0,-140.62],[348,2459,170,144,-75.0,-140.62],[522,2459,170,144,-75.0,-141.25],[696,2459,170,144,-75.0,-141.25],[870,2459,170,144,-75.0,-141.25],[1044,2459,170,144,-75.0,-141.25],[567,2162,169,145,-75.0,-141.88],[740,2162,169,145,-75.0,-141.88],[913,2162,169,145,-75.0,-141.88],[1086,2162,169,145,-75.62,-142.5],[1259,2162,169,145,-75.62,-142.5],[1853,1565,169,146,-75.62,-143.12],[1238,1414,168,147,-75.62,-143.75],[1410,1414,167,147,-75.62,-143.75]],"roll_s":[[1397,1715,152,145,-75.0,-141.25],[1432,2162,153,144,-75.0,-140.62],[1534,2459,154,143,-75.0,-140.0],[1692,2459,153,143,-75.0,-140.0],[1849,2459,152,143,-75.0,-140.0],[1589,2162,152,144,-75.0,-140.62],[171,1263,151,147,-75.0,-141.25],[0,2607,152,143,-75.0,-141.25],[1553,1715,152,145,-75.0,-141.25],[1745,2162,153,144,-75.0,-140.62],[156,2607,154,143,-75.0,-140.0],[314,2607,153,143,-75.0,-140.0],[471,2607,152,143,-75.0,-140.0],[0,2311,152,144,-75.0,-140.62],[326,1263,151,147,-75.0,-141.25],[627,2607,152,143,-75.0,-141.25]],"run":[[612,1715,154,145,-71.25,-141.25],[1218,2459,154,143,-70.62,-140.0],[1097,2607,155,142,-70.62,-138.75],[317,2900,155,141,-70.62,-138.12],[1256,2607,154,142,-70.62,-138.75],[770,1715,154,145,-71.25,-140.0],[1017,3046,153,136,-71.25,-141.25],[1414,2607,153,142,-71.25,-141.88],[928,1715,154,145,-71.25,-141.25],[1376,2459,154,143,-70.62,-140.0],[1571,2607,155,142,-70.62,-138.75],[476,2900,155,141,-70.62,-138.12],[1730,2607,154,142,-70.62,-138.75],[1086,1715,154,145,-71.25,-140.0],[1174,3046,153,136,-71.25,-141.25],[1888,2607,153,142,-71.25,-141.88]],"rollstand_s":[[1244,1715,149,145,-75.62,-142.5]],"rollstand_m":[[1709,1715,153,145,-75.62,-142.5]],"roll_m":[[156,2311,154,144,-75.0,-140.0],[0,2754,154,142,-75.0,-139.38],[158,2754,155,142,-75.0,-138.75],[317,2754,154,142,-75.0,-138.75],[475,2754,154,142,-75.0,-139.38],[633,2754,153,142,-75.0,-139.38],[1866,1715,153,145,-75.0,-140.0],[783,2607,153,143,-75.0,-140.62],[314,2311,154,144,-75.0,-140.0],[790,2754,154,142,-75.0,-139.38],[948,2754,155,142,-75.0,-138.75],[1107,2754,154,142,-75.0,-138.75],[1265,2754,154,142,-75.0,-139.38],[1423,2754,153,142,-75.0,-139.38],[0,1864,153,145,-75.0,-140.0],[940,2607,153,143,-75.0,-140.62]],"rollstand_l":[[157,1864,149,145,-75.62,-142.5]],"roll_l":[[1580,2754,154,142,-74.38,-138.75],[1738,2754,155,142,-74.38,-138.75],[635,2900,155,141,-74.38,-138.12],[794,2900,155,141,-74.38,-138.12],[953,2900,154,141,-74.38,-138.12],[1111,2900,154,141,-74.38,-138.12],[310,1864,154,145,-74.38,-138.75],[1269,2900,154,141,-74.38,-139.38],[0,2900,154,142,-74.38,-138.75],[158,2900,155,142,-74.38,-138.75],[1427,2900,155,141,-74.38,-138.12],[1586,2900,155,141,-74.38,-138.12],[1745,2900,154,141,-74.38,-138.12],[0,3046,154,141,-74.38,-138.12],[468,1864,154,145,-74.38,-138.75],[158,3046,154,141,-74.38,-139.38]],"lid":[[1901,3046,27,34,16.25,-122.5]],"k":100.0,"W":2048,"H":3192,"eye":[[0.0,0.0],[0.0,0.0],[0.0,-0.62],[0.0,-0.62],[0.0,-1.25],[0.0,-1.25],[0.0,-1.88],[0.0,-1.88],[0.0,-1.25],[0.0,-1.25],[0.0,-1.25],[0.0,-0.62],[0.0,0.0],[0.0,0.0],[0.0,0.0],[0.0,0.0]]}/*END*/;

// ------------------------------------------------------------------ markup + scoped style
const style = document.createElement("style");
style.textContent = `
#fx2{height:auto;min-height:0;overflow:visible;background:transparent;padding:0 0 calc(var(--sec,120px)*.2);box-sizing:border-box}
#fx2 .rg-hold{position:relative;width:var(--col,84vw);margin:0 auto;aspect-ratio:16/9;max-height:82vh}
#fx2 .rg-box:not(.big){position:absolute;inset:0}
#fx2 .rg-stage{position:relative;width:100%;height:100%;overflow:hidden;background:linear-gradient(#5e5f69,#70747d 45%,#787c85 80%,#17181b 80.2%,#0e0e11);
  cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;outline:none}
#fx2 .rg-stage.near{cursor:grab}#fx2 .rg-stage.held{cursor:grabbing}#fx2 .rg-stage.busy{cursor:default}
#fx2 .rg-stage:focus-visible:not(.by-hand){outline:1px solid #8F877B;outline-offset:6px}
#fx2 .rg-stage canvas,#fx2 .rg-stage img{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;-webkit-user-drag:none}
#fx2 .rg-stage img{object-fit:cover}
#fx2 .rg-stage canvas{opacity:0;transition:opacity 1.4s ease}
#fx2 .rg-stage.on canvas{opacity:1}
@media (max-width:1000px){#fx2 .rg-hold{aspect-ratio:3/2}}
@media (max-width:620px){#fx2 .rg-hold{aspect-ratio:4/5;max-height:none}}
@media (max-width:1000px){#fx2 .rg-hold.still{aspect-ratio:16/9}}      /* the picture that stands in is never cropped */
`;
section.appendChild(style);
const stage = document.createElement("div");
stage.className = "rg-stage"; stage.tabIndex = 0; stage.setAttribute("role", "application");
stage.setAttribute("aria-label", section.getAttribute("aria-label") || "Remnant");
const hold = document.createElement("div"), box = document.createElement("div"); hold.className = "rg-hold"; box.className = "rg-box"; box.appendChild(stage); hold.appendChild(box); section.appendChild(hold);
const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); stage.appendChild(canvas);
// the large stage and the sound come as files of their own; without them the scene is simply as it stands in the page
const plain = p => { const r = stage.getBoundingClientRect(); return { x: p.clientX - r.left, y: p.clientY - r.top, w: r.width || 1, h: r.height || 1 }; };
let big = { on: false, turn: false, local: plain }, covered = false, mark = null, meant = null, snd = { hit(){}, loop(){}, zones(){}, ear(){}, tick(){}, want(){}, state(){}, touch(){} };
if (SCRIPT) import(new URL("_stage.js" + new URL(SCRIPT).search, SCRIPT).href).then(async M => {
  if (hold.classList.contains("still")) return; mark = M.mark; meant = M.meant;
  big = M.bigStage({ hold, box, el: stage, cover(v){ covered = v; if (v) { calm(); stop(); } else start(); }, change(b){ calm(); quality = 1; fixed = false; slow = was = 0; if (b.on) { sharpen(); snd.touch(); } snd.state({ big: b.on }); view.cw = 0; layout(); if (ready) draw(); start(); } });
  const A = await import(new URL("../sound.js" + new URL(SCRIPT).search, BASE).href); await A.ready; snd = A.scene(section, box); snd.button(big.bar, M.svg); snd.state({ live: !!raf });
}).catch(e => { if (DEBUG) console.error(e); });
function fallback(){
  stop(); canvas.style.display = "none"; hold.classList.add("still"); if (big.hide) big.hide(); if (stage.querySelector("img")) return;
  const i = new Image(); i.alt = ""; i.decoding = "async"; i.draggable = false; i.src = BASE + "still.webp?v=" + ASSET_V;
  i.onerror = () => { if (section.dataset.img && i.src !== section.dataset.img) { i.onerror = null; i.src = section.dataset.img; } }; stage.appendChild(i);
}

// ------------------------------------------------------------------ small maths
const PI = Math.PI, TAU = PI * 2, abs = Math.abs, sin = Math.sin, cos = Math.cos, hypot = Math.hypot, exp = Math.exp;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, tau, dt) => a + (b - a) * (1 - exp(-dt / tau));
const mod = (a, n) => ((a % n) + n) % n;
const wrapPi = a => mod(a + PI, TAU) - PI;
const rr = (a, b) => a + Math.random() * (b - a);
const h1 = n => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const n1 = x => sin(x) * .6 + sin(x * 2.3 + 1.7) * .3 + sin(x * 5.1 + .4) * .1;
const I = () => [1, 0, 0, 1, 0, 0];
const tr = (m, x, y) => [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const ro = (m, a) => { const c = cos(a), s = sin(a); return [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; };
const sc = (m, x, y = x) => [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]];
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const at = (x, y) => [1, 0, 0, 1, x, y];
const inv = m => { const d = 1 / (m[0] * m[3] - m[1] * m[2]); return [m[3] * d, -m[1] * d, -m[2] * d, m[0] * d, (m[2] * m[5] - m[3] * m[4]) * d, (m[1] * m[4] - m[0] * m[5]) * d]; };
const col = (r, g, b, a = 1) => [r / 255, g / 255, b / 255, a];

// ------------------------------------------------------------------ GL
let gl, P1, vao, vbo, ibo, tex = null, texR = null, lost = false;
const NF = 16, MAXV = 16000, buf = new Float32Array(MAXV * NF), idx = new Uint16Array(MAXV * 3 / 2); let nv = 0;
for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) { idx[i] = v; idx[i + 1] = v + 1; idx[i + 2] = v + 2; idx[i + 3] = v; idx[i + 4] = v + 2; idx[i + 5] = v + 3; }
const VS = `#version 300 es
layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in vec4 a3;
uniform vec4 uView;out vec2 uv,scr;out vec4 mul,add;flat out vec4 mi;
void main(){vec2 p=a0.xy*uView.xy+uView.zw;gl_Position=vec4(p,0.,1.);scr=p*.5+.5;uv=a0.zw;mul=a1;add=a2;mi=a3;}`;
const FS = `#version 300 es
precision highp float;in vec2 uv,scr;in vec4 mul,add;flat in vec4 mi;out vec4 o;
uniform sampler2D A,B;uniform float uT;uniform vec3 uGm,uGa,uEm;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float edge(){vec2 q=(scr-.5)*vec2(1.04,1.12);return 1.-.34*dot(q,q);}      // the distance darkens towards the edges, as in the game
void main(){int mode=int(mi.x+.5);float a=1.;vec4 t;vec3 c;
  if(mode==0){t=texture(A,uv,-.5);c=t.rgb*mul.rgb+add.rgb*t.a;o=vec4(max(c,0.),t.a)*mul.a;}
  else if(mode==1){t=texture(A,uv,-.5);o=vec4(t.rgb*mul.rgb*mul.a,0.);}
  else if(mode==2){float d=length(uv),w=fwidth(d);a=smoothstep(1.,min(mi.y,1.-w),d)*mul.a;o=vec4(mul.rgb*a,a*(1.-mi.z));}
  else if(mode==3){a=mul.a;o=vec4(mul.rgb*a,a*(1.-mi.z));}
  else if(mode==4){float w=fwidth(uv.y);a=smoothstep(1.,1.-max(w*1.5,mi.y),abs(uv.y))*mul.a;o=vec4(mul.rgb*a,a*(1.-mi.z));}
  else if(mode==5){float w=abs(uv.y)/(.058+.504*uv.x);a=.9*pow(max(0.,1.-uv.x),1.2)*exp(-.693*w*w*w)*smoothstep(0.,.012,uv.x)*mul.a;o=vec4(mul.rgb*a,a);}       // the headlight, after the picture the game uses (far/fx_headbeam.png)
  else if(mode==6){c=texture(A,uv).rgb*uGm+uGa;c=mix(c,vec3(.70,.73,.775)*uEm,.5*smoothstep(.44,.26,scr.y))*edge();o=vec4(c+(h21(gl_FragCoord.xy+fract(uT))-.5)/160.,1.);}
  else if(mode==7){float d=uv.y*add.x*2.5,x=uv.x*2.4,ea=smoothstep(0.,fwidth(uv.y)*1.5,uv.y);                 // the black earth of the frames: ink edge, a lower layer, a few pale stones
    float k0=6.2831853/61500.,b1=118.+26.*sin(x*k0*12.)+15.*sin(x*k0*28.+1.),b2=300.+34.*sin(x*k0*9.+2.)+18.*sin(x*k0*24.);
    c=mix(vec3(.112,.115,.132),vec3(.082,.084,.098),smoothstep(0.,b1,d));if(d>b1)c=vec3(.069,.071,.083);if(d>b2)c=vec3(.053,.054,.064);
    c*=1.-.35*exp(-pow((d-b1)/2.6,2.));c*=1.-.3*exp(-pow((d-b2)/2.6,2.));float dp=1.-smoothstep(b2,b2+160.,d),g=vn(vec2(x*.013,uv.y*.02));c*=1.+(.12*g-.06)*dp;
    vec2 k=floor(vec2(x,d)/vec2(250.,130.));float h=h21(k+7.);if(h>.55&&d>70.&&add.x<1.05){vec2 q=(vec2(x,d)-(k+vec2(.3+.4*h21(k+2.),.3+.4*h21(k+4.)))*vec2(250.,130.))/vec2(15.+20.*h21(k+9.),9.+7.*h);float s=max(abs(q.y),abs(q.x)*.8+q.y*.22);c+=vec3(.030,.031,.036)*smoothstep(1.,.86,s)*dp;}
    c=mix(vec3(.05,.05,.06),c,smoothstep(0.,4.5,d));c*=mul.rgb;o=vec4(c*ea,ea);}
  else if(mode==9){float d=length(uv),w=fwidth(d)*1.2;a=smoothstep(1.,1.-w,d)*smoothstep(mi.y-w,mi.y,d)*mul.a;o=vec4(mul.rgb*a,a*(1.-mi.z));}
  else if(mode==10){vec2 q=(scr-vec2(.5,.47))*vec2(1.04,1.12);float e=smoothstep(.36,.86,length(q));a=e*.46*mul.a;o=vec4(vec3(.05,.052,.066)*a,a);}
  else if(mode==11){t=texture(A,uv,-.4);c=(t.rgb*mul.rgb+add.rgb*t.a)*uEm*edge();o=vec4(max(c,0.),t.a)*mul.a;}
  else if(mode==13){float y=uv.y,w=fwidth(y)*.8;c=vec3(.969,.973,.992);c=mix(c,vec3(.922,.925,.945),smoothstep(-w,w,y-add.y));c=mix(c,vec3(.875,.878,.898),smoothstep(-w,w,y-add.z));c=mix(c,vec3(.843,.847,.867),smoothstep(-w,w,y-add.w));a=smoothstep(-w,w,y-add.x);o=vec4(c*mul.rgb*uEm*edge()*a,a);}
  else if(mode==14){a=smoothstep(1.,0.,abs(uv.y))*mul.a;c=mul.rgb*uEm*edge()+(h21(gl_FragCoord.xy+fract(uT)+3.)-.5)/160.;o=vec4(c*a,a);}
  else if(mode==12){t=texture(B,uv,-.5);o=vec4(t.rgb*mul.rgb,t.a)*mul.a;}
  else o=vec4(1.,0.,1.,1.);}`;
// Nothing of the beginning may cost a frame of scrolling: the compiler works beside the page and is only asked when it is done, the pictures come unpacked and go over one a frame.
const turn = () => new Promise(requestAnimationFrame);
function prog(v, f){
  const p = gl.createProgram(), hs = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; });
  gl.linkProgram(p); return { p, hs, u: {} };
}
function linked({ p, hs, u }){
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(hs.map(h => gl.getShaderInfoLog(h)).join("") + gl.getProgramInfoLog(p));
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
}
let made = 0;
async function initGL(){      // false: the context went away meanwhile and begins again by itself
  const me = ++made;
  gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" }); if (!gl) throw new Error("no webgl2");
  const par = gl.getExtension("KHR_parallel_shader_compile");
  P1 = prog(VS, FS); vbo = gl.createBuffer(); ibo = gl.createBuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, NF * 4, i * 16); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const is = await Promise.all([SMALLED ? "atlas-s" : "atlas", SMALL ? "rito-s" : "rito"].map(n => get(BASE + n + ".webp?v=" + ASSET_V)));
  for (let i = 0; i < 2; i++) { await turn(); if (me !== made) return false; const t = mk(is[i]); if (i) texR = t; else tex = t; if (is[i].close) is[i].close(); }
  while (par && !gl.getProgramParameter(P1.p, par.COMPLETION_STATUS_KHR)) { await turn(); if (me !== made) return false; }
  linked(P1); return true;
}
function mk(img){ gl.activeTexture(gl.TEXTURE0); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
const W4 = [1, 1, 1, 1], Z4 = [0, 0, 0, 0];
function vert(x, y, u, v, mu, ad, mode, p1, p2, p3){
  const o = nv * NF; buf[o] = x; buf[o + 1] = y; buf[o + 2] = u; buf[o + 3] = v; buf[o + 4] = mu[0]; buf[o + 5] = mu[1]; buf[o + 6] = mu[2]; buf[o + 7] = mu[3];
  buf[o + 8] = ad[0]; buf[o + 9] = ad[1]; buf[o + 10] = ad[2]; buf[o + 11] = ad[3]; buf[o + 12] = mode; buf[o + 13] = p1; buf[o + 14] = p2; buf[o + 15] = p3; nv++;
}
// sprite; m maps its own units (the units it was drawn in) to the world. o: mode, p1..p3, crop [x,y,w,h]
function spr(name, m, mu = W4, ad = Z4, o = null){
  const a = ATLAS[name], T = ATLAS._; if (!a || nv > MAXV - 8) return; let ax = a[0], ay = a[1], w = a[2], h = a[3]; const k = a[4]; let x0 = 0, y0 = 0;
  if (o && o.crop) { const c = o.crop; x0 = c[0]; y0 = c[1]; ax += c[0] / k; ay += c[1] / k; w = Math.min(w, c[2] / k); h = Math.min(h, c[3] / k); }
  const W = w * k, H = h * k, u0 = ax / T[0], v0 = ay / T[1], u1 = (ax + w) / T[0], v1 = (ay + h) / T[1], mode = o && o.mode || 0, p1 = o && o.p1 || 0, p2 = o && o.p2 || 0, p3 = o && o.p3 || 0;
  for (let i = 0; i < 4; i++) { const r = i === 1 || i === 2, b = i > 1, x = x0 + (r ? W : 0), y = y0 + (b ? H : 0); vert(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], r ? u1 : u0, b ? v1 : v0, mu, ad, mode, p1, p2, p3); }
}
// one frame of Rito; m stands on his feet, in world units
function rspr(f, m, mu){ if (!f || nv > MAXV - 8) return; const q = U / RITO.k; for (let i = 0; i < 4; i++) { const e = i === 1 || i === 2, b = i > 1, x = (f[4] + (e ? f[2] : 0)) * q, y = (f[5] + (b ? f[3] : 0)) * q; vert(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], (f[0] + (e ? f[2] : 0)) / RITO.W, (f[1] + (b ? f[3] : 0)) / RITO.H, mu, Z4, 12, 0, 0, 0); } }
const size = n => { const a = ATLAS[n]; return [a[2] * a[4], a[3] * a[4]]; };
function sprC(name, x, y, a, mu = W4, ad = Z4, s = 1){ const z = size(name); spr(name, tr(sc(ro(at(x, y), a), s), -z[0] / 2, -z[1] / 2), mu, ad); }   // about its centre
function disc(x, y, rx, ry, mu, soft = 1, add = 0, mode = 2){ if (nv > MAXV - 8) return; for (let i = 0; i < 4; i++) { const ux = i === 1 || i === 2 ? 1 : -1, uy = i > 1 ? 1 : -1; vert(x + ux * rx, y + uy * ry, ux, uy, mu, Z4, mode, soft, add, 0); } }
function quad(p, mu, mode = 3, uv = null, add = 0, p1 = 0, k = null){ if (nv > MAXV - 8) return; for (let i = 0; i < 4; i++) vert(p[i][0], p[i][1], uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, mu, k ? [k[i], 0, 0, 0] : Z4, mode, p1, add, 0); }
const UVS = [[0, -1], [1, -1], [1, 1], [0, 1]], UVL = [[0, 1], [1, 1], [1, -1], [0, -1]];
function line(x0, y0, x1, y1, w0, w1, mu, add = 0){ const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; quad([[x0 + nx * w0, y0 + ny * w0], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w0, y0 - ny * w0]], mu, 4, UVL, add); }
function ribbon(pts, wf, mu, m = null, soft = 0){
  const n = pts.length; let pr = null;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, t = i / (n - 1), w = typeof wf === "number" ? wf : wf(t), nx = -dy / l * w, ny = dx / l * w; let L = [pts[i][0] + nx, pts[i][1] + ny], R = [pts[i][0] - nx, pts[i][1] - ny]; if (m) { L = ap(m, L[0], L[1]); R = ap(m, R[0], R[1]); } if (pr) quad([pr[0], L, R, pr[1]], typeof mu === "function" ? mu(t) : mu, 4, UVL, 0, soft); pr = [L, R]; }
}

// ------------------------------------------------------------------ the road, in metres of the game
const U = 63.2, PER = 25625, HH = 7 * U, KS = .72;
const RX = 15.83 * U, GA = 45 * U, PLA = 102.45 * U, PLB = 130 * U, HOP = 99.55 * U, MX = 186 * U, DX = 215 * U, PAN = 299 * U, STX = 308 * U, SD = 330 * U;
const STOP = [GA, PLB, DX, SD].map(x => x - 12.1 * U);
const roadL = x => x < PLB ? 0 : x < 341 * U ? -HH : -HH * (1 - ss(341 * U, 396 * U, x));
const road = x => roadL(mod(x, PER));
const lapX = i => i * PER;
const TX = (n, m, ppu, mu, ad, o) => spr(n, sc(m, U / ppu), mu, ad, o);                      // a game sprite drawn at its own pixels per metre

const S = { t: 0, x: STOP[0], v: 0, acc: 0, th: 0, y: 0, pitch: 0, gate: 0, mode: "at", from: STOP[0], to: STOP[0], lap: 0, wait: 0, lit: .5, beam: 0, steam: .2, bell: 0, bellv: 0, fade: 0, fading: 0, solved: 0, ui: 0, uiv: 0 };
const PT = { x: 0, y: 0, sx: 0, sy: 0, on: 0, id: null, type: "" };
let held = null;
const KEY = { l: 0, r: 0, u: 0, d: 0 };

// ------------------------------------------------------------------ light, sampled from the game screens: grey everywhere, snow a little colder, the smelter darker
const DAY = {      // gm, ga: how the game's picture shows its sky (c * gm + ga); dm: its distance; em: everything near
  grey:  { gm: [.975, 1.01, 1.045], ga: [-.090, -.106, -.094], dm: [1, 1, 1], fog: [172, 177, 190], em: [1, 1, 1], night: .25, snow: 0, vig: .29 },
  snow:  { gm: [.90, .93, .985], ga: [.02, .02, .03], dm: [1, .99, 1], fog: [188, 195, 212], em: [1.02, 1.03, 1.06], night: .4, snow: 1, vig: .29 },
  dim:   { gm: [.80, .795, .80], ga: [-.09, -.09, -.09], dm: [.89, .86, .82], fog: [134, 134, 139], em: [.90, .90, .91], night: .95, snow: 0, vig: .34 }
};
const KEYS = [[0, "grey"], [222, "grey"], [240, "snow"], [276, "snow"], [292, "dim"], [342, "dim"], [385, "grey"], [406, "grey"]].map(k => [k[0] * U, k[1]]);
const G = {};
function grade(x){
  x = mod(x, PER); let i = 0; while (i < KEYS.length - 2 && x >= KEYS[i + 1][0]) i++;
  const a = DAY[KEYS[i][1]], b = DAY[KEYS[i + 1][1]], t = ss(KEYS[i][0], KEYS[i + 1][0], x);
  for (const k in a) { const p = a[k], q = b[k]; if (typeof p === "number") G[k] = mix(p, q, t); else { const o = G[k] || (G[k] = [0, 0, 0]); for (let j = 0; j < 3; j++) o[j] = mix(p[j], q[j], t); } }
  G.mu = [...G.em, 1]; G.red = [mix(G.em[0], 1.02, .7), mix(G.em[1], 1, .7), mix(G.em[2], 1, .7), 1]; G.lever = [.95 * G.red[0], .235 * G.red[1], .19 * G.red[2], 1]; return G;
}

// ------------------------------------------------------------------ camera: follows Rito as the game does, steps back when something large moves
const view = { w: 1730, h: 865, l: 0, t: 0, as: 2, phone: false, ppu: .4 };
const C = { x: 0, y: 0, w: 1730, vx: 0, vy: 0, vw: 0, px: null, pv: 0 };
const wide = m => (view.low ? low(m[0]) : view.phone ? m[1] : m[0]) * U;
// low: a phone on its side, composed by height: ten metres while he works, so that he and what he uses stay large, and as many as a gate is tall when it opens
const low = m => Math.max(view.as * (9.8 + 4.4 * clamp((m - 27.4) / 3.6) + 2.6 * clamp((m - 31) / 7)), m > 31 ? m - 7 : 0);
function camTarget(){
  const g = GATES[S.gate], f = S.mode === "at" && g.focus && g.focus(); let x, w, gy, fr = .875;
  if (f) { x = f[0]; w = wide(f[1]); gy = f[2]; if (f[3]) fr = f[3]; }
  else if (S.mode === "go" || R.mode === "ride" && S.wait > 0) { x = S.x + (view.phone ? 2.4 : 1.6) * U; w = wide([33, 18]); gy = shipGround(S.x + S.v * 1.45); }
  else { w = wide([27.4, 11.5]); x = R.x + clamp(R.v / 240, -1, 1) * (view.phone ? 1.1 : 2.2) * U; gy = R.gy; if (view.low && S.mode === "at" && R.mode === "walk") x += clamp((g.next()[0] - R.x) * .3, -3.4 * U, 3.4 * U);      // the picture leans to where the cloth waits
    const X = lapX(S.lap); x = clamp(x, X + g.cx[0] + w * .5, Math.max(X + g.cx[0] + w * .5, X + g.cx[1])); }
  w = Math.max(w, view.phone ? 0 : 0); const h = w / view.as; if (view.phone) fr -= .075; return { x, y: gy + h * (.5 - fr), w };
}
function camera(dt, snap){
  const T = camTarget(); if (snap || C.px == null) { C.x = T.x; C.y = T.y; C.w = T.w; C.vx = C.vy = C.vw = 0; C.px = T.x; C.pv = 0; }
  // the target may jump (from Rito to the door); its speed is only trusted while it moves like a thing
  let tv = dt > 0 ? (T.x - C.px) / dt : 0; if (abs(tv) > 1500) tv = C.pv; C.px = T.x; C.pv = damp(C.pv, tv, .45, dt); const far = abs(T.x - C.x) / view.w, qk = view.phone && S.gate === 2 && (g3.pump || g3.done) ? 1.5 : 1, w = mix(1.9, 1.35, ss(.25, .8, far)) * qk, z = 1.35 * qk, tx = T.x + C.pv * (1.3 / w);
  C.vx += clamp((tx - C.x) * w * w - 2 * w * C.vx, -1500, 1500) * dt; C.x += C.vx * dt; C.vy += ((T.y - C.y) * z * z - 2 * z * C.vy) * dt; C.y += C.vy * dt; C.vw += ((T.w - C.w) * z * z - 2 * z * C.vw) * dt; C.w += C.vw * dt;
  view.w = C.w; view.h = C.w / view.as; view.l = C.x - view.w / 2; view.t = C.y - view.h / 2; view.ppu = view.cw / view.w;
}
const vis = (x, r) => x + r > view.l && x - r < view.l + view.w;

// ------------------------------------------------------------------ particles
const parts = [];
function puff(x, y, vx, vy, r0, r1, life, a, c = null, back = false){ if (parts.length < 240) parts.push({ x, y, vx, vy, r0, r1, life, a, c, back, t: 0 }); }
function dust(x, y, k, w = 24){ if (CALM) k *= .4; const n = Math.round(4 + 6 * k); for (let i = 0; i < n; i++) puff(x + rr(-w, w), y - rr(0, 5), rr(-50, 50) * k, -rr(4, 26) * k, rr(4, 9), rr(18, 40) * (.6 + .5 * k), rr(.9, 1.9), .18 * k, [.55, .55, .58]); }
function steam(x, y, vx, vy, k){ for (let i = 0; i < Math.round(3 + 8 * k); i++) puff(x + rr(-14, 14), y + rr(-10, 10), vx * rr(.5, 1.3) + rr(-14, 14), vy * rr(.6, 1.3), rr(7, 13), rr(32, 64), rr(1.4, 2.6), .22 * k); }
function drawParts(back){ for (const p of parts) if (p.back === back) { const u = p.t / p.life, r = p.r0 + (p.r1 - p.r0) * Math.sqrt(u), a = p.a * Math.min(1, u * 6) * Math.pow(1 - u, 1.3), c = p.c || [.90 * G.em[0], .90 * G.em[1], .92 * G.em[2]]; if (a > .004 && vis(p.x, r)) disc(p.x, p.y, r, r * .92, [c[0], c[1], c[2], a], .1); } }

// ------------------------------------------------------------------ small things every gate shares
const ink = () => col(24, 23, 27);
function glowAt(x, y, k = 1, r = 46){ if (k > .01) { const p = k * (CALM ? 1 : .88 + .12 * sin(S.t * 2.1 + x * .01)); disc(x, y - 4, r * 1.25, r * .82, [.95, .20, .13, .42 * p], 0, 1); } }      // red light under what Rito can use
function pulley(x, y, a){ TX("gate_pulley", tr(sc(ro(at(x, y), a), 1), -65 * U / 120, -65 * U / 120), 120, G.mu); }
function knots(P, L, n, off){ // red marks tied to a running rope; P(s) → point at length s
  for (let i = 0; i < n; i++) { const s = (i + .5) * L / n + off; if (s < 0 || s > L) continue; const p = P(s), q = P(s + 4), a = Math.atan2(q[1] - p[1], q[0] - p[0]), m = ro(at(p[0], p[1]), a), hw = 9, hh = 5; const Q = (e, c) => quad([[-hw - e, -hh - e], [hw + e, -hh - e], [hw + e, hh + e], [-hw - e, hh + e]].map(v => ap(m, v[0], v[1])), c); Q(1, col(40, 14, 14)); Q(0, G.lever); }
}
const sagLine = (x0, y0, x1, y1, sag) => s => { const u = clamp(s / (x1 - x0)); return [mix(x0, x1, u), mix(y0, y1, u) + 4 * sag * u * (1 - u)]; };
function wire(P, L, w = 1.9){ const Q = []; for (let i = 0; i <= 28; i++) Q.push(P(L * i / 28)); ribbon(Q, w, ink()); }
class Bell { constructor(){ this.a = 0; this.v = 0; } ring(k = 1, x){ this.v += 5.2 * k; snd.hit("bell", { x }); } step(dt){ this.v += (-this.a * 40 - this.v * .75 + (CALM ? 0 : sin(S.t * 1.3 + 1) * .10)) * dt; this.a = clamp(this.a + this.v * dt, -.75, .75); this.t = (this.t || 0) + (this.a * 1.35 - (this.t || 0)) * 7 * dt; }
  draw(x, y, flip = 1){ const m = sc(at(x, y), flip, 1); TX("gate_bellpost", tr(m, -71 * U / 120, -556 * U / 120), 120, G.mu); const h = ap(m, 85 * U / 120, (-556 + 99) * U / 120), k = U / 330; let b = ro(at(h[0], h[1]), this.t); TX("bell_tongue", tr(b, -30 * k, 14 * k), 330, G.mu); b = ro(at(h[0], h[1]), this.a); TX("bell_body", tr(b, -100 * k, -6 * k), 330, G.mu); } }
// the lock beside every gate: weight in its slot, two gears, a bolt that draws back
function works(x, y, k){
  if (!vis(x, 200)) return; const s = U / 160, m = at(x - 120 * s, y - 768 * s); TX("gw_plate", m, 160, G.mu); const wy = mix(300, 600, k); line(x + (-120 + 70) * s, y - (768 - 280) * s, x + (-120 + 70) * s, y - (768 - wy) * s, .9, .9, col(20, 20, 24)); for (let i = 0; i < 4; i++) { const Y = y - (768 - wy - i * 27) * s, X = x - 50 * s; quad([[X - 17 * s, Y], [X + 17 * s, Y], [X + 17 * s, Y + 24 * s], [X - 17 * s, Y + 24 * s]], [.27 * G.em[0], .27 * G.em[1], .30 * G.em[2], 1]); line(X - 15 * s, Y + 2, X + 15 * s, Y + 2, .7, .7, col(120, 120, 126)); }
  sprC("s_gRoof", x + 1 * s, y - 562 * s, k * 5, G.mu, Z4, .98); sprC("s_gRoof", x + 76 * s, y - 676 * s, -k * 9, G.mu, Z4, .5); spr("gw_bolt", sc(at(x + (-60 + 70 * k) * s, y - 160 * s), s * .95), G.mu); spr("gw_pawl", sc(ro(at(x + 60 * s, y - 520 * s), .5 - k * .9), s * .9), G.mu);
}
function lever(x, y, a){ const s = U / 650; spr("ctrl_brake_base", sc(at(x - 203 * s, y - 294 * s), s), [.62 * G.red[0], .42 * G.red[1], .42 * G.red[2], 1]); const m = ro(at(x, y - 150 * s), a); spr("ctrl_brake_arm", sc(tr(m, -96 * s, -640 * s), s), [1.12 * G.lever[0], 1.05 * G.lever[1], 1.05 * G.lever[2], 1]); }
function drawCrate(x, y, a = 0, kind = "crate", al = 1, fl = 1){ const mu = [G.mu[0], G.mu[1], G.mu[2], al]; if (kind === "drum") { const s = .9 * U / 218; spr("drum", tr(sc(ro(at(x, y), a), s * fl, s), -83, -222), [G.red[0], G.red[1], G.red[2], al]); } else { const s = U / 420.5; spr("crate", tr(sc(ro(at(x, y), a), s * fl, s), -235, -422), mu); } }
const LIFT = { crate: { b: .892, h: [.805, .069], f: [[0.892,0.0],[0.892,0.0],[0.892,0.0],[0.892,0.0],[0.892,0.0],[0.891,0.002],[0.889,0.014],[0.885,0.027],[0.879,0.044],[0.874,0.058],[0.868,0.067],[0.862,0.068],[0.855,0.063],[0.85,0.056],[0.846,0.049],[0.842,0.044],[0.841,0.043],[0.84,0.043],[0.838,0.043],[0.835,0.045],[0.833,0.049],[0.829,0.052],[0.825,0.056],[0.822,0.061]] }, drum: { b: .642, h: [.591, .105], f: [[0.642,0.0],[0.642,0.0],[0.642,0.0],[0.642,0.0],[0.642,0.0],[0.642,0.002],[0.641,0.013],[0.641,0.03],[0.641,0.05],[0.64,0.069],[0.64,0.082],[0.64,0.087],[0.638,0.086],[0.636,0.081],[0.633,0.076],[0.63,0.073],[0.628,0.073],[0.627,0.074],[0.626,0.075],[0.623,0.078],[0.62,0.082],[0.616,0.086],[0.613,0.089],[0.608,0.093]] } };      // lifting, 24 pictures at 60 a second: where the thing is in his arms (metres from his feet), b: on the ground, h: held
const CW = 1.12 * U;
// what is underfoot
const under = x => { const u = mod(x, PER); return R.mode !== "walk" && x > ap(SM, 72, 664)[0] - 1.55 * U || u > PLA && u < PLB && S.gate === 1 ? "metal" : SN(x) > .5 ? "snow" : "earth"; };
// a loose thing that Rito can carry
class Thing { constructor(kind, x, y){ this.kind = kind; this.x = x; this.y = y; this.w = kind === "drum" ? .62 * U : CW; this.h = kind === "drum" ? .9 * U : U; this.a = 0; this.vy = 0; this.vx = 0; this.in = null; this.held = false; this.fly = null; }
  step(dt, floor){ if (this.held) { const L = LIFT[this.kind]; this.a = 0; if (!this.lt && (R.tk || R.face !== R.dir)) return;          // he turns to it first; it is lifted 0.07 s after his hands go out
      const t = this.lt += dt, p = t < .4 ? L.f[Math.floor(t * 60)] : L.h, k = t < .4 ? 1 : 1 - exp(-dt / .05); this.up = Math.min(1, t / .26); if (t < .07) R.x = damp(R.x, this.gx - R.face * L.b * U, .02, dt);
      this.ox += (p[0] - this.ox) * k; this.oy += (p[1] - this.oy) * k; if (t < .07) { this.x = this.gx; this.y = this.gy; } else { this.x = R.x + R.face * cos(PI * R.tk) * this.ox * U; this.y = R.y - this.oy * U; } this.q = t < .1 ? this.q0 : R.face < 0 ? 1 - R.tk : R.tk; return; }
    if (this.fly) { const f = this.fly; f.u = Math.min(1, f.u + dt / .62); const e = f.u * f.u * (3 - 2 * f.u), to = f.to(); this.x = mix(f.x, to[0], e); this.y = mix(f.y, to[1], e) - 4 * f.h * e * (1 - e); this.a = damp(this.a, 0, .1, dt); if (f.u >= 1) { this.fly = null; f.end(); } return; }
    if (this.in) { const p = this.in(); this.x = p[0]; this.y = p[1]; return; } this.a = damp(this.a, 0, .08, dt); const f = floor(this.x); this.vy += 1100 * dt; this.y += this.vy * dt; if (this.y >= f) { if (this.vy > 110) { dust(this.x, f, clamp(this.vy / 400) * .8); snd.hit("rito.put." + this.kind, { x: this.x, level: clamp(.4 + this.vy / 500) }); } this.y = f; this.vy = 0; } }
  throwTo(to, h, end){ snd.hit("rito.throw", { x: this.x }); this.held = false; R.carry = null; this.fly = { x: this.x, y: this.y, u: 0, h, to, end }; }
  draw(){ const q = this.q || 0; if (q < 1) drawCrate(this.x, this.y, this.a, this.kind); if (q > 0) drawCrate(this.x, this.y, this.a, this.kind, q, -1); }         // q: how far its picture is mirrored, as in his hands when he looks left
}
const pick1 = b => ({ b, x: b.x, y: b.y - b.h / 2, r: b.w * .62, hw: b.w / 2, at: () => b.x - (Math.sign(b.x - R.x) || 1) * (b.w * .5 + 21), face: () => Math.sign(b.x - R.x) || 1, act(){ b.held = true; b.vy = 0; b.up = b.lt = b.oy = 0; b.ox = LIFT[b.kind].b; b.q0 = b.q || 0; b.gx = b.x; b.gy = b.y; R.carry = b; snd.hit("rito.pick." + b.kind, { x: b.x }); }, glow: 1 });
function putDown(){ const b = R.carry; if (!b) return; b.held = false; b.vy = 0; R.carry = null; }

// ------------------------------------------------------------------ gate 1: the receiver, the lamps, the arm
const WAVE = [2.9,2.9,2.1,0.1,-2.1,-4.4,-5.6,-5.6,-6.3,-5.0,-5.0,-5.3,-5.6,-5.9,-5.7,-4.6,-3.4,-1.5,-1.3,-3.6,-7.4,-10.8,-11.8,-8.1,-1.6,7.6,16.1,22.3,28.5,31.8,34.2,36.5,41.3,44.6,47.1,44.2,38.4,25.9,15.1,4.6,-2.9,-4.4,-2.9,-0.3,0.1,-1.8,-5.2,-10.2,-11.5,-10.7,-7.9,-6.4,-8.9,-15.5,-24.1,-34.2,-41.7,-45.8,-41.4,-37.0,-27.1,-19.5,-13.1,-8.9,-3.9,2.9,11.2,19.2,28.0,33.7,32.8,28.8,23.1,17.2,12.8,12.3,13.4,15.5,15.4,15.5,13.0,11.7,10.6,10.4,11.4,12.4,11.6,9.1,5.2,2.8,-0.1,-1.0,-2.0,-1.3,0.4,1.3,2.5];
const TWX = 13.73 * U, WL = [14.69 * U, -10.5 * U], WR = [GA + 2.29 * U, -9.5 * U], RAD = sagLine(WL[0], WL[1], WR[0], WR[1], .7 * U), RL = WR[0] - WL[0];
const FREQ = .71, AER = .30;
const g1 = { cx: [6 * U, GA],
  reset(lap){ this.lap = lap; this.f = this.tf = .12; this.a = this.ta = .86; this.hold = 0; this.caught = 0; this.tow = 0; this.arm = 0; this.ad = .6; this.av = 3; this.rest = 0; this.q1 = this.q2 = 0; this.bell = new Bell(); this.rung = 0; S.ui = 0; this.open = false; this.kf = this.ka = 0; },
  floor(){ return 0; },
  things(){ return this.caught ? [] : [{ x: lapX(this.lap) + RX, y: -1.4 * U, r: 1.5 * U, hw: .8 * U, at: () => lapX(this.lap) + RX + (R.x < lapX(this.lap) + RX ? -1.42 : 1.42) * U, face: () => R.x < lapX(this.lap) + RX ? 1 : -1, act: () => { this.open = true; }, glow: 1, gy: 0 }]; },
  next(){ return [lapX(this.lap) + RX + .57 * U, -1.28 * U]; },
  step(dt){
    this.bell.step(dt);
    if (this.open && !this.caught) { const kx = KEY.r - KEY.l, ky = KEY.u - KEY.d; this.kf = kx ? Math.min(1, this.kf + dt * 1.6) : 0; this.ka = ky ? Math.min(1, this.ka + dt * 1.6) : 0; this.tf = clamp(this.tf + kx * (.02 + .13 * this.kf) * dt); this.ta = clamp(this.ta + ky * (.03 + .2 * this.ka) * dt); }
    if (this.caught) { this.tf = damp(this.tf, FREQ, .3, dt); this.ta = damp(this.ta, AER, .3, dt); }
    const f0 = this.f, a0 = this.a; this.f = damp(this.f, this.tf, .07, dt); this.a = damp(this.a, this.ta, .07, dt); const e1 = this.f - FREQ, e2 = this.a - AER, q1 = exp(-e1 * e1 / (.06 * .06)), q2 = exp(-e2 * e2 / .01); this.q1 = damp(this.q1, q1, .12, dt); this.q2 = damp(this.q2, q2, .12, dt); this.sp = damp(this.sp || 0, (abs(this.f - f0) + abs(this.a - a0)) / dt, .1, dt);
    if (!this.caught) { if (abs(e1) < .017 && abs(e2) < .03 && this.open && this.sp < .06) this.hold += dt; else this.hold = 0; if (this.hold > .65) { this.caught = 1; snd.hit("radio.lock", { x: lapX(this.lap) + RX }); held = null; stage.classList.remove("held"); } } else { const o = this.tow, X = lapX(this.lap); this.tow += dt; for (let i = 0; i < 9; i++) { const a = LAMP0 + i * .17; if (o < a && this.tow >= a) snd.hit("radio.lamp", { x: X + RAD((i + 1) * RL / 10)[0], rate: 1.2 + i * .04 }); } if (o < RELAY && this.tow >= RELAY) { snd.hit("radio.relay", { x: X + GA }); snd.hit("gate.bolt", { x: X + GA + 4.7 * U }); } }
    if (this.caught && this.tow > .5) this.open = false;
    if (this.caught && this.tow > RELAY && !this.rest) { this.av += (165 * sin(Math.min(.13 + this.ad * .01606, 1.57)) - .55 * this.av) * dt; this.ad += this.av * dt;          // the game's own fall: slow, then heavy, then it knocks against its stop
      if (this.ad >= 90) { this.ad = 90; snd.hit("arm.stop", { x: lapX(this.lap) + GA, level: clamp(this.av / 150) }); if (!this.rung) { this.rung = 1; this.bell.ring(1, lapX(this.lap) + GA + 7.4 * U); steam(lapX(this.lap) + GA, -11 * U, 30, -10, .5); } if (this.av < 14) { this.av = 0; this.rest = 1; } else this.av *= -.22; } this.arm = this.ad * PI / 180; }
    if (this.rest && !S.solved && S.gate === 0 && S.lap === this.lap && S.mode === "at") solve();
  },
  focus(){ if (S.ui > .02 && this.tow < .6) return [lapX(this.lap) + RX + (view.phone ? .5 : 2) * U, [24, 11.5], 0]; if (!this.caught) return null; const X = lapX(this.lap), t = clamp((this.tow - .6) / 1.5); return [X + mix(RX + 3 * U, GA - (view.phone ? 1 : 4.5) * U, ss(0, 1, t)), [mix(27, 36, t), mix(12, 19, t)], 0, .885]; },
  back(X){
    const mu = G.mu;
    TX("radio_gatetower", at(X + GA - 115 * U / 120, -1419 * U / 120), 120, mu); works(X + GA + 4.7 * U, 0, ss(RELAY, RELAY + .7, this.tow));
    TX("radio_pole", at(X + GA + (2.6 - 55 / 120) * U, -1169 * U / 120), 120, mu); const rl = ss(RELAY - .05, RELAY + .1, this.tow), px = X + GA + 2.6 * U, py = -(1169 - 960) * U / 120; if (rl > .01) { spr("radio_glow", sc(at(px - 64 * .46, py - 64 * .46), .46), [1, .85, .6, rl * .8], Z4, { mode: 1 }); disc(px, py, 5.4, 5.4, [1, .80, .42, rl], .7); }
    wire(s => { const p = RAD(s); return [p[0] + X, p[1]]; }, RL, 1.7);
    for (let i = 0; i < 9; i++) { const p = RAD((i + 1) * RL / 10), on = ss(0, .22, this.tow - LAMP0 - i * .17), x = X + p[0], y = p[1], sw = CALM ? 0 : sin(S.t * .9 + i) * .05, m = ro(at(x, y), sw); spr("radio_lamp", sc(tr(m, -28 * .263, -.6), .263), mu); if (on > .01) { const q = ap(m, 0, 16); disc(q[0], q[1], 3.5, 4.4, [1, .86, .56, on], .5); spr("radio_glow", sc(at(q[0] - 64 * .237, q[1] - 64 * .237), .237), [1, .98, .90, .8 * on * (.94 + .06 * sin(S.t * 3 + i * 2))]); } }
    TX("radio_mast", at(X + TWX - 1.5 * U, -19.88 * U), 100, mu); this.bell.draw(X + GA + 7.4 * U, 0);
    { const s = U / 120, m = ro(at(X + GA, -11 * U), -this.arm); TX("radio_flap", tr(m, -150 * s, -336 * s), 120, mu); }
  },
  front(X){ // the receiver stands on the ground, twice as tall as Rito
    const x = X + RX, y = .06 * U, s = U / 240, P = (n, dx, dy, a = 0, z = 1, mu = G.mu, o = null) => { const q = size(n); spr(n, tr(sc(ro(at(x + dx * U, y - dy * U), a), s * z), -q[0] / 2, -q[1] / 2), mu, Z4, o); };
    TX("radio_cabinet", at(x - 264 * s, y - 688 * s), 240, G.mu); P("radio_needle", mix(-.433, .433, this.f), 1.065); P("radio_knob", .383, .773, (this.f - FREQ) * 470 * PI / 180, 1, G.red); P("radio_knob", 0, .773, 2.7 + (this.a - AER) * 270 * PI / 180, .85, G.red);
    P("radio_glow", 0, 1.823, 0, 1.5, [1, .86, .62, .30 + .7 * (this.caught ? 1 : this.q1 * this.q2)], { mode: 1 });
  }
};
const LAMP0 = .8, RELAY = LAMP0 + 1.61;
// the receiver, close
const UI = { m: null, s: 1 };
function uiLayout(){ const e = S.ui * S.ui * (3 - 2 * S.ui), pw = (view.phone ? .955 * view.w : view.low ? Math.min(.86 * view.w, .93 * view.h * 12 / 7) : Math.min(.61 * view.w, .76 * view.h * 12 / 7)) * mix(.90, 1, e), s = pw / 1200; UI.s = s; UI.a = ss(.05, .8, S.ui); UI.m = sc(at(view.l + view.w / 2 - pw / 2, view.t + view.h * (view.phone ? .46 : view.low ? .5 : .48) - 350 * s + (1 - e) * view.h * .05), s); }
const DIAL = [{ x: 990, y: 590, r: 112, n: "f", z: .98, k: 470 * PI / 180, o: v => (v - FREQ) * 470 * PI / 180 + .05 }, { x: 620, y: 590, r: 84, n: "a", z: .66, k: 270 * PI / 180, o: v => 2.7 + (v - AER) * 270 * PI / 180 }];
function drawUI(){
  if (S.ui < .01) return; uiLayout(); const m = UI.m, s = UI.s, A = UI.a, L = view.l, T = view.t, W = view.w, H = view.h, g = g1, mu = a => [1, 1, 1, a], P = (x, y) => ap(m, x, y), lv = g.caught ? 1 : g.q1 * g.q2;
  quad([[L, T], [L + W, T], [L + W, T + H], [L, T + H]], [.05, .05, .07, .36 * S.ui]); spr("rui_face", m, mu(A));
  { const p = P(250, 360), b = .16 + .26 * lv + (CALM ? 0 : .03 * sin(S.t * 5.1) * lv); disc(p[0], p[1], 205 * s, 205 * s, [1, .72, .40, b * A], 0, 1); disc(p[0], p[1], 70 * s, 70 * s, [1, .80, .55, b * .5 * A], 0, 1); }
  { const x = 512 + 586 * g.f; spr("rui_needle", tr(m, x - 7, 78), [0, 0, 0, .28 * A]); spr("rui_needle", tr(m, x - 12, 75), mu(A)); }
  { // one line: ragged while anything is off, smooth when both are right
    const Q = [], N = WAVE.length, un = g.caught ? 0 : 1 - lv, t = S.t, w = u => { const p = clamp(u) * (N - 1), i = Math.min(N - 2, Math.floor(p)); return mix(WAVE[i], WAVE[i + 1], p - i); }, st = Math.floor(t * 14); g.nz = g.nz || []; if (st !== g.ns) { g.ns = st; for (let i = 0; i < 110; i++) g.nz[i] = (h1(i * 1.7 + st * 3.1) - .5) * 2 * Math.pow(h1(i * 2.9 + st * 1.3 + 5), 1.6); }
    for (let i = 0; i < 110; i++) { const u = i / 109, ed = Math.pow(sin(u * PI), .8), no = (g.nz[i] * 62 + sin(u * 41 + t * 6) * 9) * un, sm = w(u) * .78 * mix(.55, 1, lv) * (1 + .10 * sin(t * 3.1 + u * 5)); Q.push(P(504 + 293 * u, 380 + clamp((sm + no) * ed, -72, 72))); }
    ribbon(Q, 6.5 * s, [1, .62, .26, .15 * A], null, .9); ribbon(Q, 2.1 * s, [1, .80, .50, A]); }
  { const p = P(1000, 380), b = g.caught ? 1 : g.q2, z = .90; spr("rui_eye", tr(sc(tr(m, 1000, 380), z), -70, -70), [mix(.46, 1.05, b), mix(.34, .82, b), mix(.18, .42, b), A]); const wd = g.caught ? 0 : 1 - g.q1; g.wd = damp(g.wd == null ? 1 : g.wd, wd, .1, 1 / 60); if (g.wd > .015) spr("rui_shutter", tr(sc(tr(m, 1000, 380), z * .88 * g.wd * 1.05, z * .88), -70, -70), [1, 1, 1, A]); disc(p[0], p[1], 16 * s, 16 * s, [.05, .05, .06, A], .9); if (b > .05) disc(p[0], p[1], 150 * s, 150 * s, [1, .62, .25, .20 * b * A], 0, 1); }
  for (const d of DIAL) spr("rui_knob", tr(sc(ro(tr(m, d.x, d.y), d.o(g[d.n])), d.z), -100, -100), mu(A));
}
function uiHit(x, y, pad){ if (S.ui < .5 || g1.caught) return null; uiLayout(); let b = null, bd = 1e9; for (const d of DIAL) { const p = ap(UI.m, d.x, d.y), e = Math.max(0, hypot(x - p[0], y - p[1]) - d.r * UI.s); if (e < pad && e < bd) { bd = e; b = d; } } if (!b) return null; const an = (x, y) => { const p = ap(UI.m, b.x, b.y); return Math.atan2(y - p[1], x - p[0]); }; let pa = an(x, y); const n = "t" + b.n; if (PT.type === "touch") return thumb(b, n, x, y); return { dial: b, move: (x, y) => { const p = ap(UI.m, b.x, b.y), a = an(x, y); if (hypot(x - p[0], y - p[1]) > b.r * UI.s * .14) g1[n] = clamp(g1[n] + wrapPi(a - pa) / b.k); pa = a; }, end(){} }; }
// a thumb covers the whole dial: put down on its middle it holds the upper rim, and passing the middle never makes the dial jump
function thumb(b, n, x, y){
  const c = () => ap(UI.m, b.x, b.y), p = c(), r = b.r * UI.s, g = hypot(x - p[0], y - p[1]) < r * .45 ? -r * .8 : 0; let ox = x - p[0], oy = y - p[1] + g;
  return { dial: b, move: (x, y) => { const p = c(), r = b.r * UI.s, nx = x - p[0], ny = y - p[1] + g, k = ox * ny - oy * nx, m = r * .6; g1[n] = clamp(g1[n] + (Math.min(hypot(ox, oy), hypot(nx, ny)) < m ? clamp(k / (m * m), -.6, .6) : Math.atan2(k, ox * nx + oy * ny)) / b.k); ox = nx; oy = ny; }, end(){} };
}
const uiIn = (x, y) => { uiLayout(); const p = inv(UI.m), q = ap(p, x, y); return q[0] > -20 && q[0] < 1220 && q[1] > -20 && q[1] < 730; };

// ------------------------------------------------------------------ gate 2: the ship lift
const PUL = -9.95 * U, PR_ = .54 * U, HREST = -(438 / 120 + .26) * U;
const LIFTW = (() => { const a = sagLine(0, 0, PLA + .45 * U - HOP, 0, 3), b = sagLine(0, 0, PLB + .3 * U - PLA - .45 * U, 0, .42 * U), l = PLA + .45 * U - HOP; return s => s < l ? [HOP + a(s)[0], PUL - PR_ + a(s)[1]] : [HOP + l + b(s - l)[0], PUL - PR_ + b(s - l)[1]]; })(), LIFTL = PLB + .3 * U - HOP;
const LV0 = -.42, LV1 = .46;                                     // the red levers: away from Rito, over to him
const g2 = { cx: [82 * U, PLA + 6 * U], y: 0,
  reset(lap){ const X = lapX(lap); this.lap = lap; this.y = this.v = 0; this.done = 0; this.go = 0; this.t = 0; this.arm = LV0; this.pull = 0; this.load = null; this.bell = new Bell(); this.items = [["crate", 86.6], ["drum", 91.2], ["crate", 94.9]].map(e => new Thing(e[0], X + e[1] * U, 0)); this.x0 = 83 * U; this.x1 = PLB - 2 * U; },
  floor(x){ x -= lapX(this.lap); return x > PLA && x < PLB ? -this.y : 0; },
  lockX(){ return this.go ? [PLA + .7 * U, PLA + 4.6 * U] : null; },                       // while it moves Rito stays aboard
  things(){ const X = lapX(this.lap), L = []; if (this.go || this.done) return L; if (R.carry) { if (!this.load) L.push({ x: X + HOP, y: -1.2 * U, r: 1.7 * U, hw: .9 * U, at: () => X + HOP - (Math.sign(X + HOP - R.x) || 1) * 1.45 * U, face: () => Math.sign(X + HOP - R.x) || 1, act: () => { const b = R.carry; this.load = b; b.throwTo(() => this.seat(), 34, () => { b.in = () => this.seat(); this.hv = 60; dust(X + HOP, 0, .5); snd.hit("lift.load", { x: X + HOP }); }); }, glow: 1.2, gy: 0 }); }
    else for (const b of this.items) if (b !== this.load && !b.fly) L.push(pick1(b)); L.push({ x: X + PLA + 1.2 * U, y: -.6 * U - this.y, r: .75 * U, hw: .4 * U, at: () => X + PLA + 1.82 * U, face: () => -1, act: () => this.tug(), glow: this.load && !this.load.fly ? 1.2 : .7, gy: -this.y, lever: 1 }); return L; },
  seat(){ return [lapX(this.lap) + HOP, this.hopY() + 405 * U / 120]; }, hopY(){ return HREST + this.y + (this.hs || 0); },
  tug(){ if (this.pull) return; putDown(); this.lv = 0; this.pull = .001; R.pull = 1; },
  next(){ const X = lapX(this.lap); if (this.load) return [X + PLA + .72 * U, -1.05 * U - this.y]; if (R.carry) return [X + HOP + .7 * U, this.hopY() + 2.1 * U]; const b = this.items[2]; return [b.x - .1 * U, b.y - b.h - 5]; },
  step(dt){
    this.bell.step(dt); this.hv = ((this.hv || 0) + (-(this.hs || 0) * 160 - (this.hv || 0) * 9) * dt); this.hs = (this.hs || 0) + this.hv * dt;
    if (this.pull) { this.pull += dt; const t = this.pull, x = lapX(this.lap) + PLA; this.arm = mix(LV0, LV1, ss(.2, .62, t)); if (t > .22 && !this.lv) { this.lv = 1; snd.hit("lever.pull", { x: x + 1.2 * U }); } if (t > .6 && !this.go) { this.go = this.load && !this.load.fly ? 2 : 1; snd.hit(this.go === 2 ? "lift.start" : "lift.slip", { x }); } }
    if (this.go) { this.t += dt; const o = this.y; if (this.go === 1) { const t = this.t; this.y = .42 * U * ss(0, .9, t) * (1 - ss(1.0, 2.0, t)); if (t > .9) { R.pull = 0; if (this.lv === 1) { this.lv = 2; snd.hit("lever.back", { x: lapX(this.lap) + PLA + 1.2 * U }); } this.arm = mix(LV1, LV0, ss(1, 1.9, t)); } if (t > 2.05) { this.y = 0; this.go = 0; this.t = 0; this.pull = 0; dust(lapX(this.lap) + PLA + 60, 0, .5, 80); } }
      else { const u = clamp(this.t / 6.4), e = u * u * u * (u * (6 * u - 15) + 10); this.y = HH * e; if (u >= 1 && !this.done) { this.done = 1; { const x = lapX(this.lap); snd.hit("lift.stop", { x: x + PLB }); snd.hit("gate.bolt", { x: x + PLB + 1.6 * U }); this.bell.ring(1, x + PLA); } S.bellv += 1.6; steam(lapX(this.lap) + PLB, -HH + 12, 30, -16, .7); this.end = 0; } if (this.done) { this.end += dt; if (this.end > .9 && !S.solved && S.mode === "at") solve(); } } this.v = dt ? (this.y - o) / dt : 0; }
    for (const b of this.items) b.step(dt, x => this.floor(x));
  },
  focus(){ if (this.go !== 2) return null; const X = lapX(this.lap), k = ss(0, 2, this.t); return view.phone ? [X + PLA + mix(3, 6, k) * U, [40, mix(11.5, 17.5, k)], -this.y * .62] : [X + 114.6 * U, [38.5, 17], 0, .90]; },
  back(X){
    const mu = G.mu, y = this.y, ra = y / PR_; TX("gate_tower", at(X + HOP - 210 * U / 120, -1259 * U / 120), 120, mu); for (const x of [PLA + .45 * U, PLB + .3 * U]) TX("gate_mast", at(X + x - 66 * U / 120, -1259 * U / 120 + .15 * U), 120, mu);
    const P = s => { const p = LIFTW(s); return [p[0] + X, p[1]]; }; wire(P, PLA + .45 * U - HOP); wire(s => P(s + PLA + .45 * U - HOP), LIFTL - (PLA + .45 * U - HOP)); knots(P, LIFTL, 6, -y * .55); for (const x of [PLA + .45 * U, PLB + .3 * U]) line(X + x, PUL, X + x, -y, 1.5, 1.5, ink());
    line(X + HOP, PUL, X + HOP, this.hopY() + 8, 1.9, 1.9, ink()); for (const x of [HOP, PLA + .45 * U, PLB + .3 * U]) pulley(X + x, PUL, -ra);
    TX("gate_hopper", at(X + HOP - 107 * U / 120, this.hopY()), 120, G.red); if (this.load && this.load.in) this.load.draw();
    this.bell.draw(X + PLA - .02 * U, -y, -1); { const s = (PLB - PLA) / 4 / 828, m = sc(at(X + PLA, -y - 1), s); for (let i = 0; i < 4; i++) spr("gate_deck", tr(m, 828 * i, 0), mu); }
    works(X + PLB + 1.6 * U, -HH, this.done ? ss(0, .8, this.end) : 0);
  },
  front(X){ const s = U / 120; TX("gate_rim", at(X + HOP - 165 * s, -44 * s + 2), 120, G.mu); if (vis(X + PLB, 300)) TX("gate_cliff", at(X + PLB, -HH - 1), 1000 / 8.3, G.mu); lever(X + PLA + 1.2 * U, -this.y, this.arm); for (const b of this.items) if (!b.in && !b.held && !b.fly) b.draw(); },
  over(){ for (const b of this.items) if (b.fly) b.draw(); }
};

// ------------------------------------------------------------------ gate 3: the row of gears and the steel door
const ROW = -1.64 * U, TEETH = { cog_drive: 14, cog_l: 20, cog_idle: 12, cog_s: 10, cog_drum: 19, cog_m: 15 }, RAD_ = { cog_l: .85, cog_m: .62, cog_s: .42 }, REACH = { cog_l: 1.15 * U, cog_m: .92 * U, cog_s: .72 * U };      // REACH: from his feet to the middle of the gear he rolls
const SLOT = [{ x: MX - 1.10 * U, fits: "cog_l" }, { x: MX + 1.17 * U, fits: "cog_s" }];
const GW = sagLine(MX + 2.39 * U, PUL - PR_, DX, -10.27 * U - PR_ * .9, 1.0 * U), GWL = DX - MX - 2.39 * U;
class Cog { constructor(n, x){ this.n = n; this.r = RAD_[n] * U; this.x = x; this.y = -HH - this.r - 4; this.a = rr(0, 6); this.w = 0; this.v = 0; this.slot = -1; this.fly = null; this.held = false; this.off = 0; } }
const g3 = { cx: [168 * U, DX - 8 * U],
  reset(lap){ const X = lapX(lap); this.lap = lap; this.door = 0; this.done = 0; this.pump = 0; this.arm = LV0; this.dr = 0; this.dw = 0; this.bell = new Bell(); this.cogs = [new Cog("cog_l", X + MX - 12.4 * U), new Cog("cog_s", X + MX - 9.7 * U), new Cog("cog_m", X + MX - 7.4 * U)]; this.x0 = MX - 17 * U; this.x1 = DX - 2 * U; this.idle = 0; this.drum = 0; this.end = 0; },
  floor(){ return -HH; },
  inSlot(i){ return this.cogs.find(c => c.slot === i && !c.fly); },
  things(){ const X = lapX(this.lap), L = []; if (this.pump || this.done) return L;
    if (R.roll) { SLOT.forEach((s, i) => { if (!this.cogs.some(c => c.slot === i)) L.push({ x: X + s.x, y: -HH + ROW, r: (i ? .55 : .95) * U, hw: .4 * U, at: () => X + s.x - (Math.sign(X + s.x - R.x) || 1) * (R.roll ? REACH[R.roll.n] : 0), face: () => Math.sign(X + s.x - R.x) || 1, act: () => this.put(i), glow: 0, ring: i ? .42 : .85, gy: -HH }); }); }
    else for (const c of this.cogs) if (!c.fly) { if (c.slot < 0) L.push({ c, x: c.x, y: c.y, r: c.r + 8, hw: c.r, at: () => c.x - (Math.sign(c.x - R.x) || 1) * REACH[c.n], face: () => Math.sign(c.x - R.x) || 1, act: () => { c.held = true; R.roll = c; c.off = c.x - R.x; snd.hit("cog.pick", { x: c.x }); }, glow: 1, gy: -HH }); else if (SLOT[c.slot].fits !== c.n) L.push({ c, x: c.x, y: c.y, r: c.r + 4, hw: c.r, at: () => c.x + 10, face: () => -1, act: () => this.take(c), glow: 0, gy: -HH }); }
    L.push({ x: X + MX - 4.1 * U, y: -HH - .62 * U, r: .78 * U, hw: .4 * U, at: () => X + MX - 3.48 * U, face: () => -1, act: () => { this.drop(); this.pump = .001; this.lv = 0; R.pull = 1; }, glow: this.ok() ? 1.2 : .8, gy: -HH, lever: 1 }); return L; },
  ok(){ const a = this.inSlot(0), b = this.inSlot(1); return !!(a && b && a.n === "cog_l" && b.n === "cog_s"); },
  drop(){ if (R.roll) { R.roll.held = false; R.roll.v = 0; R.roll = null; } },
  put(i){ const c = R.roll; if (!c) return; R.roll = null; c.held = false; c.slot = i; const X = lapX(this.lap), s = SLOT[i]; c.fly = { x: c.x, y: c.y, u: 0, T: .55, to: [X + s.x, -HH + ROW], end: () => { dust(c.x, c.y + c.r * .4, .2, 10); snd.hit("cog.in", { x: c.x, rate: c.n === "cog_l" ? .94 : 1.06 }); if (c.r > (i ? .42 : .85) * U + 1) { c.shake = .7; snd.hit("cog.wrong", { x: c.x }); } } }; },
  take(c){ snd.hit("cog.out", { x: c.x }); c.shake = 0; c.slot = -1; c.fly = { x: c.x, y: c.y, u: 0, T: .55, to: [c.x, -HH - c.r - 4], end: () => { dust(c.x, -HH, .4, 14); snd.hit("cog.drop", { x: c.x, level: .7 }); } }; },
  next(){ const X = lapX(this.lap); if (this.ok()) return [X + MX - 4.5 * U, -HH - 1.5 * U]; if (R.roll) { const i = R.roll.n === "cog_s" ? 1 : 0; return [X + SLOT[i].x, -HH + ROW - (i ? .5 : .95) * U]; } const c = this.cogs.find(c => c.slot < 0 && c.n !== "cog_m") || this.cogs[0]; return [c.x, c.y - c.r - 12]; },
  step(dt){
    this.bell.step(dt); const X = lapX(this.lap), L = this.inSlot(0), s = this.inSlot(1), ok = this.ok(); let w = 0;
    if (this.pump) { this.pump += dt; const t = this.pump; this.arm = mix(LV0, LV1, ss(.2, .62, t)); if (t > .85) R.pull = 0; { const l = t > 2.5 && !ok ? 3 : t > .55 ? 2 : t > .22 ? 1 : 0, x = X + MX; if (l > this.lv) { if (this.lv < 1) snd.hit("lever.pull", { x: x - 4.1 * U }); if (l === 2) snd.hit(ok ? "cog.start" : "cog.jam", { x }); if (l === 3) snd.hit("lever.back", { x: x - 4.1 * U }); this.lv = l; } }           // pulled once; the machine does the rest
      if (ok) { w = 5.03 * ss(.55, .9, t); if (this.door >= 8.4 * U) { this.pump = 0; this.done = 1; snd.hit("door.stop", { x: X + DX }); snd.hit("gate.bolt", { x: X + DX - 3.7 * U }); this.bell.ring(1, X + DX + 4.6 * U); this.end = 0; w = 0; } } else { w = 2.4 * ss(.55, .8, t) * (1 - ss(2.4, 2.7, t)); this.arm = mix(this.arm, LV0, ss(2.5, 3.1, t)); if (t > 3.1) this.pump = 0; } }
    this.dw = damp(this.dw, w, .16, dt); this.dr += this.dw * dt; const a = this.dr; this.ang = a;
    const big = L && L.n === "cog_l"; if (big) { L.a = PI - PI / 20 - a * 14 / 20; const li = this.idleA(L.a); this.idle = li; if (s && s.n === "cog_s") { s.a = PI - PI / 10 - li * 12 / 10; this.drum = PI - PI / 19 - s.a * 10 / 19; } }
    if (ok && (this.pump || this.dw > .02)) { this.door = Math.min(8.4 * U, this.door + this.dw * dt * .497 * U); if (this.pump && Math.random() < dt * 9) puff(X + DX + rr(-70, 70), -HH - this.door + 3, rr(-6, 6), rr(20, 60), 3, 14, 1.1, .2, [.45, .45, .48]); }
    if (this.done) { this.door = 8.4 * U; this.end += dt; if (this.end > .7 && !S.solved && S.mode === "at") solve(); }
    for (const c of this.cogs) {
      if (c.shake > 0 && !c.fly && c.slot >= 0) { c.shake -= dt; const p = SLOT[c.slot]; c.x = X + p.x + sin(S.t * 62) * 2.6; c.y = -HH + ROW + cos(S.t * 71) * 1.8; if (c.shake <= 0) { c.slot = -1; const k = R.x < c.x ? 1 : -1; c.fly = { x: c.x, y: c.y, u: 0, T: .6, h: 34, to: [c.x - k * 1.5 * U, -HH - c.r - 4], end: () => { dust(c.x, -HH, .6, 16); snd.hit("cog.drop", { x: c.x }); c.v = -k * 60; } }; } continue; }
      if (c.fly) { const f = c.fly; f.u = Math.min(1, f.u + dt / f.T); const e = f.u * f.u * (3 - 2 * f.u); c.x = mix(f.x, f.to[0], e); c.y = mix(f.y, f.to[1], e) - 4 * (f.h || 8) * e * (1 - e); c.a += dt * 1.2 * (1 - f.u); if (f.u >= 1) { c.fly = null; f.end(); } continue; }
      if (c.slot >= 0) { if (SLOT[c.slot].fits !== c.n) c.a += (c.slot === 0 && this.pump ? 5 * this.dw * .3 : .25 * (CALM ? 0 : sin(S.t * .8))) * dt; continue; }           // too small for its place: it only spins
      const x0 = c.x; if (c.held) { const want = R.dir * REACH[c.n]; c.off = damp(c.off, want, .11, dt); c.x = R.x + c.off; } else { c.x += c.v * dt; c.v *= exp(-dt * 2.4); } c.x = clamp(c.x, X + this.x0 - .5 * U, X + this.x1); c.y = damp(c.y, -HH - c.r - 4, .04, dt); c.a += (c.x - x0) / (c.r + 4);
      { const n = Math.floor(c.a * TEETH[c.n] / TAU), v = abs(c.x - x0) / dt; if (c.tooth != null && n !== c.tooth && v > 6) snd.hit("cog.tooth", { x: c.x, level: clamp(.4 + v / (4 * U)), rate: c.n === "cog_l" ? .92 : c.n === "cog_m" ? 1.04 : 1.2 }); c.tooth = n; }
    }
    const F = this.cogs.filter(c => c.slot < 0 && !c.held && !c.fly); for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const p = F[i], q = F[j], o = p.r + q.r + 10 - abs(p.x - q.x); if (o > 0) { const k = (Math.sign(q.x - p.x) || 1) * o * (1 - exp(-dt / .12)) * .5; p.x -= k; q.x += k; } }
  },
  idleA(la){ return PI - PI / 12 - la * 20 / 12; },
  focus(){ if (!this.pump && !this.done) return null; const X = lapX(this.lap); if (!this.ok()) return null; const ph = view.phone, k = ph ? ss(.05, 1, this.done ? 9 : this.pump) : ss(.35, 1.5, this.done ? 9 : this.pump); return [X + mix(MX - (ph ? 3.4 : 1) * U, DX - (ph ? 4 : 5) * U, k), [mix(27.4, 31, k), mix(11.5, 21, k)], -HH]; },
  back(X){
    const mu = G.mu, y = -HH, s = U / 120; TX("gate_tower", at(X + MX + 2.39 * U - 210 * s, y - 1259 * s), 120, mu); TX("gate_works", at(X + MX - 432 * s, y - 468 * s), 120, mu);
    const P = q => { const p = GW(q); return [p[0] + X, p[1] + y]; };
    if (this.door < 8.4 * U) { const sh = 8.45 * U / 1010, top = -8.45 * U - this.door, lim = -9.9 * U, c = Math.max(0, (lim - top) / sh); spr("gate_shutter", sc(at(X + DX - 165 * sh, y + top), sh), mu, Z4, { crop: [0, c, 330, 1010 - c] }); } else { const sh = 8.45 * U / 1010, c = (-9.9 * U + 16.85 * U) / sh; spr("gate_shutter", sc(at(X + DX - 165 * sh, y - 16.85 * U), sh), mu, Z4, { crop: [0, c, 330, 1010 - c] }); }
    TX("gate_portal", at(X + DX - 310 * s, y - 1259 * s), 120, mu); works(X + DX - 3.7 * U, y, this.done ? ss(0, .8, this.end) : 0); wire(P, GWL); knots(P, GWL, 7, -this.door * .5); pulley(X + DX, y - 10.27 * U, this.door / PR_); this.bell.draw(X + DX + 4.6 * U, y);
    // the row
    const put = (n, x, a, k = 1) => TX(n, tr(ro(at(X + x, y + ROW), a), -size(n)[0] / 2 * s, -size(n)[1] / 2 * s), 120, mu); for (const q of SLOT) put("gate_shaft", q.x, 0);
    { const x0 = X + MX - 4.1 * U + sin(this.arm) * 20, y0 = y - 16 - cos(this.arm) * 12, x1 = X + MX - 2.75 * U, y1 = y + ROW + 8; line(x0, y0, x1, y1, 4.2, 4.2, col(18, 18, 22)); line(x0, y0, x1, y1, 2.9, 2.9, [.30 * mu[0], .30 * mu[1], .33 * mu[2], 1]); }
    put("cog_drive", MX - 2.55 * U, this.ang || 0); put("cog_idle", MX + .25 * U, this.idle || 0); line(X + MX + 2.39 * U, y + PUL, X + MX + 2.39 * U, y + ROW, 1.9, 1.9, ink()); put("cog_drum", MX + 2.39 * U, this.drum || 0); pulley(X + MX + 2.39 * U, y + PUL, this.door / PR_);
    for (const c of this.cogs) if (c.slot >= 0) this.cog(c);
      },
  cog(c){ const s = U / 120, z = size(c.n)[0] / 2 * s; TX(c.n, tr(ro(at(c.x, c.y), c.a), -z, -z), 120, G.red); },
  front(X){ lever(X + MX - 4.1 * U, -HH, this.arm); for (const c of this.cogs) if (c.slot < 0) this.cog(c); if (R.roll) SLOT.forEach((q, i) => { if (this.cogs.some(c => c.slot === i)) return; const x = X + q.x, r = (i ? .42 : .85) * U; disc(x, -HH + ROW, r * 1.5, r * 1.5, [.95, .22, .14, .16 * (CALM ? 1 : .8 + .2 * sin(S.t * 2.6))], 0, 1); }); }
};

// ------------------------------------------------------------------ gate 4: the pan on the crane
const g4 = { cx: [286 * U, SD - 8 * U],
  reset(lap){ const X = lapX(lap); this.lap = lap; this.n = 0; this.L = 0; this.door = 0; this.dv = 0; this.done = 0; this.full = 0; this.sink = 0; this.sv = 0; this.bell = new Bell(); this.items = [-8.7, -7.2, -5.7, -4.1].map(d => new Thing("crate", X + PAN + d * U, -HH)); this.in = []; this.x0 = PAN - 11.5 * U; this.x1 = SD - 2 * U; this.end = 0; },
  floor(){ return -HH; },
  things(){ const X = lapX(this.lap), L = []; if (this.full) return L; if (R.carry) L.push({ x: X + PAN, y: -HH - 1.3 * U, r: 2.0 * U, hw: 1.6 * U, at: () => X + PAN - (Math.sign(X + PAN - R.x) || 1) * 2.35 * U, face: () => Math.sign(X + PAN - R.x) || 1, act: () => { const b = R.carry, i = this.in.length; this.in.push(b); b.throwTo(() => this.seat(i), 40, () => { b.in = () => this.seat(i); this.n++; this.sv += 46; dust(X + PAN, -HH, .5, 60); snd.hit("scale.load", { x: X + PAN }); }); }, glow: 1.3, gy: -HH }); else for (const b of this.items) if (!b.in && !b.fly) L.push(pick1(b)); return L; },
  seat(i){ return [lapX(this.lap) + PAN + (i ? .52 : -.66) * U, -HH - .17 * U + this.sink]; },
  next(){ const X = lapX(this.lap); if (R.carry || this.in.length > 1) return [X + PAN - 1.85 * U, -HH - 1.25 * U]; const b = this.items.filter(b => !b.in && !b.fly).pop() || this.items[0]; return [b.x, b.y - b.h - 5]; },
  step(dt){
    this.bell.step(dt); this.L = damp(this.L, this.n * 2.3, .25, dt); const goal = this.n ? clamp(this.L / 4.4) * .12 * U : 0; this.sv += ((goal - this.sink) * 90 - this.sv * 9) * dt; this.sink += this.sv * dt; for (const b of this.items) b.step(dt, () => -HH);
    if (this.n * 2.3 >= 4.4) this.full += dt; let g = Math.min(.6, this.L / 4.4 * .6) * 8.4 * U; if (this.full > .6) g = 8.4 * U; const w = this.full > .6 ? 1.05 : 2.0; this.dv += ((g - this.door) * w * w - 2 * w * this.dv) * dt; this.door += this.dv * dt; if (abs(this.dv) > 20 && Math.random() < dt * 8) puff(lapX(this.lap) + SD + rr(-60, 60), -HH - this.door + 3, rr(-6, 6), rr(20, 60), 3, 14, 1.1, .2, [.4, .4, .43]);
    if (this.full > .6 && this.door > 8.28 * U) { if (!this.done) { this.done = 1; { const x = lapX(this.lap) + SD; snd.hit("door.stop", { x }); snd.hit("gate.bolt", { x: x - 2.9 * U }); this.bell.ring(1, x + 5 * U); } steam(lapX(this.lap) + SD - 90, -HH - 10, -30, -16, .6); } this.end += dt; if (this.end > .7 && !S.solved && S.mode === "at") solve(); }
  },
  focus(){ const X = lapX(this.lap); if (this.n && this.dv > 14 && !this.full) { this.peek = 1; } if (!this.full) return null; const k = ss(.5, 2.4, this.full); return [X + mix(PAN + 1.5 * U, SD - (view.phone ? 2.8 : 9) * U, k), [mix(27.4, 38, k), mix(11.5, 17, k)], -HH, .885]; },
  back(X){
    const mu = G.mu, y = -HH; if (vis(X + STX, 1300)) { const s = 20 * U / 1614; spr("station", sc(at(X + STX - 1508 * s, y - 1606 * s), s), [mu[0] * .92, mu[1] * .92, mu[2] * .94, 1]); }
    { const s = 19 * U / 1300, d = [mu[0] * .52, mu[1] * .52, mu[2] * .56, 1]; spr("gate_door", sc(at(X + SD + .9 * U - 210 * s, y - 1296 * s), s), d); }
    { const s = 8.5 * U / 1300; spr("gate_door", sc(at(X + SD - 210 * s, y - 1298 * s - this.door), s), [mu[0] * 1.12, mu[1] * 1.12, mu[2] * 1.12, 1]); } works(X + SD - 2.9 * U, y - .5 * U, this.done ? ss(0, .8, this.end) : 0); this.bell.draw(X + SD + 5 * U, y);
  },
  front(X){
    const y = -HH, s = 8.8 * U / 1072, k = 4.5 * U / 1038; spr("p_crane", sc(at(X + PAN - 2 * U - 264 * s, y - 1070 * s), s), [G.mu[0] * .78, G.mu[1] * .78, G.mu[2] * .8, 1]); spr("gate_basket", sc(at(X + PAN - 456 * k, y - 1036 * k + this.sink), k), G.mu);
    for (const b of this.items) if (b.in) b.draw(); const on = clamp(this.L / 4.4), lx = X + PAN, ly = y - .62 * U + this.sink; disc(lx, ly, 34 + 44 * on, 34 + 44 * on, [1, .16, .10, .20 + .5 * on], 0, 1); disc(lx, ly, 6.6, 6.6, col(36, 14, 14)); disc(lx, ly, 5.2, 5.2, [mix(.62, 1, on), mix(.10, .24, on), mix(.08, .18, on), 1], .5); disc(lx - 1.5, ly - 1.8, 1.6, 1.4, [1, .75, .7, .5 + .4 * on], .4);
    for (const b of this.items) if (!b.in && !b.held && !b.fly) b.draw();
  },
  over(){ for (const b of this.items) if (b.fly) b.draw(); }
};
const GATES = [g1, g2, g3, g4];
const GX = k => [30 * U, 114 * U, 200 * U, 312 * U][k] + lapX(GATES[k].lap);
function solve(){ S.solved = 1; S.wait = 0; held = null; putDown(); g3.drop(); R.pull = 0; board(); }

// ------------------------------------------------------------------ the ship
let SM = I();
const DOOR = [185, 662];                                       // the arched door at the back
function shipGround(x){ const l = Math.floor(x / PER), u = x - l * PER; if (l === g2.lap && u > PLA && u < PLB + 4) return -g2.y; return road(x); }
function ship(dt){
  const d = S.to - S.x, go = S.mode === "go"; let vt = 0; if (go) vt = Math.min(1120, Math.sqrt(2 * 165 * Math.max(0, d)), Math.max(0, d) * .85);
  const at_ = clamp((vt - S.v) * 5, -280, 200); S.acc = damp(S.acc, go ? at_ : clamp(-S.v * 2, -260, 260), .18, dt); S.v = Math.max(0, S.v + S.acc * dt); if (!go) S.v = damp(S.v, 0, .25, dt);
  const ph = Math.floor(S.th / PI); S.x += S.v * dt; S.th += S.v * dt / (248 * KS); if (Math.floor(S.th / PI) > ph) snd.hit("ship.puff", { x: S.x - 200, level: clamp(.35 + .5 * S.v / 1120 + S.acc / 700) }); if (go && !S.brk && S.v > 200 && d < S.v * S.v / 330 * 1.04) { S.brk = 1; snd.hit("ship.brake", { x: S.x }); }
  const xr = S.x + (450 - 1050) * KS, xf = S.x + (1797 - 1050) * KS, yr = shipGround(xr), yf = shipGround(xf), y = mix(yr, yf, (S.x - xr) / (xf - xr)), p = Math.atan2(yf - yr, xf - xr), lift_ = S.mode === "at" && S.gate === 1;
  S.road = lift_ ? y : damp(S.road == null ? y : S.road, y, .10, dt); S.y = y; S.pitch = damp(S.pitch, p - clamp(S.acc * .00003, -.008, .008), .12, dt); S.bob = (CALM ? .2 : 1) * (sin(S.t * 2.0) * .9 + sin(S.t * 3.3 + 1) * .5) * (.4 + S.lit * .4);
  S.lit = damp(S.lit, S.solved || go ? 1 : .8, .9, dt); { const w = go || S.solved && R.mode === "ride" ? 1 : 0; S.beam += clamp(w - S.beam, -.8 * dt, .8 * dt); } S.steam = damp(S.steam, go ? .6 + S.v / 1400 : S.solved ? .7 : .25, .6, dt);
  let m = at(S.x, S.y); m = ro(m, S.pitch); m = sc(m, KS); SM = tr(m, -1050, -697 + S.bob);
  S.bellv += (-S.bell * 34 - S.bellv * .8 - S.acc * .0008 + (CALM ? 0 : sin(S.t * 1.9) * .16)) * dt; { const b = S.bell; S.bell = clamp(S.bell + S.bellv * dt, -.7, .7); if (b * S.bell <= 0 && abs(S.bellv) > .8) snd.hit("ship.bell", { x: S.x + 360, level: clamp(abs(S.bellv) / 3) }); }
  if (go && d < 4 && S.v < 12) { S.mode = "at"; S.wait = 0; S.x = S.to; snd.hit("ship.stop", { x: S.x }); snd.hit("ship.ramp", { x: S.x - 700 }); alight(); }
}
function drawShip(){
  const em = G.mu, B = SM, a = (x, y) => tr(B, x, y), th = S.th, cx = 450.14, cy = 447.27, lit = S.lit, nt = lit * ss(.22, .95, G.night);
  quad([[467, 78], [726, 78], [726, 189], [467, 189]].map(p => ap(B, p[0], p[1])), [.80, .83, .88, .26 * (1 - nt)]); quad([[467, 78], [726, 78], [726, 189], [467, 189]].map(p => ap(B, p[0], p[1])), [.80, .57, .28, nt * .92]); quad([[467, 128], [726, 118], [726, 152], [467, 160]].map(p => ap(B, p[0], p[1])), [.88, .66, .36, nt * .55]);
  spr("plate", a(290, 460), em); spr("s_wheelR", tr(ro(a(cx, cy), th + 100 * PI / 180), -270, -270), em); spr("ext", B, em); if (nt > .02) spr("glow", B, [1, 1, 1, nt], Z4, { mode: 1 });
  spr("cabwin", a(1553, 198), [mix(.50, 1, nt), mix(.56, 1, nt), mix(.95, 1, nt), .35 + .65 * nt]); spr("cabbars", a(1553, 198), W4); spr("s_hub", tr(ro(a(cx, cy), th + 100 * PI / 180), -270, -270), em);
  const qx = cx + 82.8 * cos(th), qy = cy + 82.8 * sin(th), X = qx + Math.sqrt(282 * 282 - (qy - cy) * (qy - cy)), st = em.map(v => v * .46); st[3] = 1; const x1 = X + 34, st2 = st.map(v => v * .62); st2[3] = 1;
  if (x1 < 826) { quad([[x1, 443.5], [826, 443.5], [826, 451.5], [x1, 451.5]].map(p => ap(B, p[0], p[1])), st2); quad([[x1, 444.6], [826, 444.6], [826, 447.6], [x1, 447.6]].map(p => ap(B, p[0], p[1])), st); }
  spr("s_cross", a(X - 35.5, cy - 16.3), em); spr("s_rod", tr(ro(a(qx, qy), Math.atan2(cy - qy, X - qx) + .007), -15.5, -16.5), em);
  spr("s_wheelF", tr(ro(a(1797, 541.7), th * 248 / 166), -176, -176), em); spr("s_fork", a(1616, 508), em); spr("s_bell", tr(ro(a(1555.5, 47), S.bell), -37.5, -3), em); spr("s_clap", tr(ro(a(1555.5, 47), S.bell * .5), -8, 57), em); spr("s_gRoof", tr(ro(a(1145.2, 225), th * 1.6), -38, -38), em);
  { const P = []; for (let i = 0; i <= 14; i++) { const u = i / 14; P.push([mix(812, 1180, u), mix(157, 140, u) + 176 * u * (1 - u) * (1 + .05 * sin(S.t * 1.3 + u * 3))]); } ribbon(P, 1.3, col(36, 36, 40), B); }
  const lp = ap(B, 1755, 235.6), l2 = ap(B, 1741, 299), hb = ap(B, 182, 366), pl = ap(B, 1993, 400); disc(lp[0] + 6, lp[1], 58, 58, [1, .90, .66, .5 * lit], 0, .15); disc(lp[0], lp[1], 6, 17, [1, .93, .78, .2 + .55 * lit], .55); disc(l2[0], l2[1], 20, 20, [1, .93, .78, .3 * lit], 0, .15);
  disc(pl[0], pl[1], 34, 34, [.9, .94, 1, .45 * nt], 0, 1); quad([[1986, 391], [2000, 391], [2002, 412], [1984, 412]].map(p => ap(B, p[0], p[1])), [.86, .90, .97, .9 * nt]); disc(hb[0], hb[1], 58, 58, [1, .72, .32, .42 * nt], 0, 1);
}
// as in the game: 17.5 m long, 8.75 m wide at the end, 7 degrees down, and a flat pool of light on the ground; only while the engine runs
function beam(){
  const b = S.beam * (1 + .04 * sin(S.t * 1.7) * sin(S.t * .6 + 1)); if (b < .01) return; const lp = ap(SM, 1755, 235.6), a = S.pitch + .122, L = 17.5 * U, H = L / 4, c = cos(a), s = sin(a), P = (x, y) => [lp[0] + x * c - y * s, lp[1] + x * s + y * c], C = [1.1, .92, .66];
  quad([P(0, -H), P(L, -H), P(L, H), P(0, H)], [...C, .62 * b], 5, [[0, -1], [1, -1], [1, 1], [0, 1]]);
}
function pool(){ const b = S.beam; if (b < .01) return; const x = ap(SM, 1755, 235.6)[0] + 10.5 * U, w = 7.5 * U, h = .75 * U, y0 = road(x - w), y1 = road(x + w); quad([[x - w, y0 - h], [x + w, y1 - h], [x + w, y1 + h], [x - w, y0 + h]], [1, .868, .633, .42 * b], 2, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); }
const acc = { s: 0, w: 0, m: 0 };
function emit(dt){
  const q = CALM ? .35 : 1; let p; acc.s += dt * (2.2 + 13 * S.steam) * q; while (acc.s > 1) { acc.s--; p = ap(SM, 774 + rr(-14, 14), 94); const k = .4 + S.steam * .6; puff(p[0], p[1], S.v * .72 + rr(-10, 26), -rr(48, 92) * (.5 + k), rr(9, 14), rr(44, 92) * (.5 + k * .7), rr(2.4, 4.2), .16 + .22 * k, null, 0, true); }
  acc.w += dt * (2 + 4 * S.lit) * q; while (acc.w > 1) { acc.w--; p = ap(SM, 1363, 68); puff(p[0] + rr(-4, 4), p[1], S.v * .8, -rr(24, 46), rr(5, 8), rr(22, 40), rr(1.5, 2.6), .2, null, 0, true); }
  if (S.v > 60) { acc.m += dt * S.v * .012 * q; while (acc.m > 1) { acc.m--; p = ap(SM, Math.random() < .6 ? rr(360, 500) : rr(1740, 1830), 694); puff(p[0], p[1], S.v * .35, -rr(6, 30), rr(8, 14), rr(36, 76), rr(1, 2), .11, G.snow > .5 ? [.86, .88, .93] : [.55, .55, .58]); } }
}
function ramp(){ const k = S.mode === "at" ? 1 : 0; S.ramp = damp(S.ramp == null ? 1 : S.ramp, k, .3, 1 / 60); const a = ap(SM, 72, 664), up = 1 - S.ramp, x1 = a[0] - mix(1.55 * U, 3, up), y1 = mix(S.y - 1, a[1] - 1.5 * U, up); line(a[0], a[1], x1, y1, 3.4, 3, col(20, 20, 24)); line(a[0], a[1], x1, y1, 2.1, 1.8, [.46 * G.em[0], .46 * G.em[1], .49 * G.em[2], 1]); }

// ------------------------------------------------------------------ Rito
const R = { x: 0, y: 0, gy: 0, hy: 0, v: 0, vy: 0, dir: 1, face: 1, tk: 0, mode: "walk", goal: null, carry: null, roll: null, a: 1, pull: 0, reach: 0, land: 0, cyc: 0, blink: 2, shut: 0, t: 0, pose: null, old: null, ft: 1 };
const SPEED = { cog_l: 2.08, cog_m: 2.9, cog_s: 3.6 }, STRIDE = { walk: 1.36, run: 2.35, carry_crate: 1.2167, carry_drum: 1.2167, roll_s: 1.2644, roll_m: 1.0956, roll_l: .9013 };          // m/s; metres in one round of steps
const doorX = () => ap(SM, DOOR[0], DOOR[1])[0];
function board(){ R.mode = "board"; R.goal = { x: doorX, face: () => 1 }; }
function alight(){ const g = GATES[S.gate]; if (g.lap !== S.lap) g.reset(S.lap); R.mode = "alight"; R.x = doorX(); R.goal = { x: () => doorX() - 2.6 * U }; R.dir = -1; R.v = 0; R.carry = R.roll = null; }
function ritoGround(x){ const g = GATES[S.gate], f = R.mode === "ride" ? S.y : g.floor(x), a = ap(SM, 72, 664), d = ap(SM, DOOR[0], DOOR[1]); if ((R.mode === "board" || R.mode === "alight") && x > a[0] - 1.55 * U) return x < a[0] ? mix(f, a[1], clamp((x - a[0] + 1.55 * U) / (1.55 * U))) : d[1]; return f; }
function rito(dt){
  const g = GATES[S.gate], X = lapX(S.lap); R.t += dt; R.blink -= dt; R.shut -= dt; if (R.blink < 0) { R.blink = rr(2, 5); R.shut = .1; }
  const sp = R.mode === "board" ? 6.2 : R.carry ? 3.4 : R.roll ? SPEED[R.roll.n] : 4, busy = R.pull || R.carry && R.carry.up < 1 || g1.open || S.mode !== "at"; let want = 0;
  if (R.mode === "ride") { R.x = doorX(); R.v = 0; }
  else if (R.mode === "board" || R.mode === "alight") { const d = R.goal.x() - R.x; want = clamp(d / 22, -1, 1); if (abs(d) < 3) { if (R.mode === "board") { R.mode = "ride"; R.goal = null; } else { R.mode = "walk"; R.goal = null; } want = 0; } }
  else if (!busy) { const k = KEY.r - KEY.l; if (k) { want = k; R.goal = null; } else if (held && held.walk) { const d = PT.x - R.x; want = abs(d) < 16 ? 0 : clamp(d / 60, -1, 1); } else if (R.goal) { const d = R.goal.x() - R.x; want = clamp(d / 26, -1, 1); if (abs(d) < 3.5) { const q = R.goal; R.goal = null; want = 0; if (q.face) R.dir = q.face(); if (q.act) q.act(); } } }
  else if (R.goal && g1.open) R.goal = null;
  R.v += clamp(want * sp * U - R.v, -1500 * dt, 1500 * dt); if (R.pull) R.v = damp(R.v, 0, .05, dt); R.x += R.v * dt;
  if (R.mode === "walk" && S.mode === "at") { let a = X + g.x0Of(), b = X + g.x1Of(); const l = g.lockX && g.lockX(); if (l) { a = X + l[0]; b = X + l[1]; } if (R.x < a) { R.x = l ? damp(R.x, a, .1, dt) : a; R.v = Math.max(0, R.v); } if (R.x > b) { R.x = l ? damp(R.x, b, .1, dt) : b; R.v = Math.min(0, R.v); } }
  if (abs(want) > .05) R.dir = Math.sign(want); if (R.dir !== R.face) { R.tk += dt / .19; if (R.tk >= 1) { R.tk = 0; R.face = R.dir; } } else R.tk = Math.max(0, R.tk - dt / .19);            // he turns through the front, not flat
  const f = ritoGround(R.x); R.gy = damp(R.gy, f, R.mode === "walk" && g === g2 && g2.go ? .001 : .06, dt); R.vy += (R.vy < 0 ? 26.5 : 41) * U * dt; R.hy += R.vy * dt; R.land -= dt; if (R.hy >= 0) { if (R.vy > 200) { dust(R.x, R.gy, .3, 10); R.land = .067; snd.hit("rito.land." + under(R.x), { x: R.x, level: clamp(R.vy / (11 * U)) }); } R.hy = 0; R.vy = 0; } R.y = R.gy + R.hy;
  R.a = damp(R.a, R.mode === "ride" ? 0 : 1, R.mode === "ride" ? .14 : .2, dt); R.reach = R.pull ? R.reach + dt : 0; if (R.pull && g === g2 && (g2.go === 0 && !g2.pull || g2.go === 2 && g2.t > .7)) R.pull = 0;
  // which picture of him: steps are counted by the ground he covers, so the standing foot stays where it is
  const q = R.pose, c = R.carry && R.carry.up >= 1 && !R.tk ? "_" + R.carry.kind : "", o = R.roll && !R.roll.fly ? "_" + R.roll.n.slice(4) : "", go = abs(R.v) > 14; let n, i = 0;
  if (R.hy < -1) { n = "jump"; i = clamp(Math.round((9.3 + R.vy / U) / .867), 0, 21); } else if (R.land > 0) { n = "jump"; i = R.land > .033 ? 22 : 23; }
  else if (R.tk) { n = "turn"; i = Math.min(15, Math.floor(R.tk * 16)); }
  else if (R.pull) { if (R.reach < .13) { n = "reach"; i = 1 + Math.min(3, Math.floor(R.reach * 30)); } else { n = "lever"; i = clamp(Math.round((34 - (g === g2 ? g2.arm : g3.arm) * 180 / PI) / 68 * 15), 0, 15); } }
  else if (R.carry && R.carry.lt > 0 && R.carry.lt < .4 && (R.carry.up < 1 || !go)) { n = "lift_" + R.carry.kind; i = Math.min(23, Math.floor(R.carry.lt * 60)); }
  else if (go) { n = c ? "carry" + c : o ? "roll" + o : R.mode === "board" && abs(R.v) > 4.9 * U ? "run" : "walk"; if (!q || !STRIDE[q.n]) R.cyc = .2; const st0 = Math.floor(R.cyc * 2 - .3); R.cyc += abs(R.v) * dt / U / STRIDE[n]; if (Math.floor(R.cyc * 2 - .3) > st0) snd.hit("rito.step." + under(R.x), { x: R.x, level: c || R.roll ? 1.1 : n === "run" ? 1 : .8 }); i = Math.floor(mod(R.cyc, 1) * 16); }
  else { n = c ? "hold" + c : o ? "rollstand" + o : "idle"; if (n === "idle") i = mod(R.t / 3.59, 1) * 16; }
  if (q && q.n !== n) { R.old = q; R.ft = R.tk && R.carry ? 1 : 0; R.fd = q.n === "turn" || n === "turn" ? .045 : .09; } R.ft = Math.min(1, R.ft + dt / (R.fd || .09)); R.pose = { n, i, f: R.face };
}
for (const g of GATES) { g.x0Of = () => g.x0 != null ? g.x0 : 8 * U; g.x1Of = () => g.x1 != null ? g.x1 : GA - 2 * U; }
function pose(p, al){
  const mu = [G.red[0], G.red[1], G.red[2], al], m = sc(at(R.x, R.y), p.f, 1), F = RITO[p.n], i = Math.floor(p.i); rspr(F[i], m, mu); if (p.n !== "idle") return;
  const u = p.i - i, j = (i + 1) % 16; if (u > .02) rspr(F[j], m, [mu[0], mu[1], mu[2], al * u]); if (R.shut > 0) { const e = RITO.eye[i], k = U / RITO.k; rspr(RITO.lid[0], tr(m, e[0] * k, e[1] * k), mu); }
}
function drawRito(){ if (R.a < .01 || !R.pose) return; const b = R.carry, f = R.ft < 1 && R.old, inHands = b && R.pose.n.endsWith(b.kind);
  if (f) pose(R.old, R.a * Math.min(1, 2 - 2 * R.ft)); if (b && f && inHands && !R.old.n.endsWith(b.kind)) b.draw(); pose(R.pose, f ? R.a * Math.min(1, 2 * R.ft) : R.a); if (b && !inHands) b.draw(); }           // once it is in his hands the picture itself holds it

// ------------------------------------------------------------------ the red strip of cloth waits beside the next thing to touch
const CN = 18, SEG = 5.4, CL = { p: [], rx: 0, ry: 0, vx: 0, vy: 0, free: 0, trail: [] };
// when the next thing is outside the picture the cloth waits at that edge, above Rito's head, and goes on ahead of him
function lead(p){ const a = view.l + view.w * .13, b = view.l + view.w * .87, d = Math.max(0, a - p[0], p[0] - b), k = ss(0, 90, d); return [clamp(p[0], a, b), mix(p[1], R.gy - 2.6 * U + sin(S.t * .8) * 12, k)]; }
function cloth(dt){
  const go = S.mode === "go" && S.to - S.x > 500 || S.solved, w = view.phone ? 300 : 520, goal = go ? [S.x + w + sin(S.t * .43) * 80 + 50 * sin(S.t * .71), S.road - 400 + sin(S.t * .61) * 50 + sin(S.t * .37 + 1) * 30] : lead(GATES[S.gate].next());
  const far = CL.p.length ? hypot(goal[0] - CL.rx, goal[1] - CL.ry) : 0; CL.free = damp(CL.free, go ? 1 : clamp((far - 12) / 100), .5, dt); const k = go ? 1.6 : mix(5.2, 1.8, ss(6, 140, far)); if (!CL.p.length) { CL.rx = goal[0]; CL.ry = goal[1]; for (let i = 0; i < CN; i++) CL.p.push({ x: goal[0] - i * SEG, y: goal[1] + i, ox: goal[0] - i * SEG, oy: goal[1] + i }); }
  CL.vx += ((goal[0] - CL.rx) * k * k - 2 * k * CL.vx) * dt; CL.vy += ((goal[1] - CL.ry) * k * k - 2 * k * CL.vy) * dt; CL.rx += CL.vx * dt; CL.ry += CL.vy * dt;
  const wx = -170 - 95 * n1(S.t * .53) - (go ? CL.vx * .4 : 0), gust = CALM ? .4 : 1, fr = exp(-dt * 2.2), P = CL.p; P[0].x = CL.rx; P[0].y = CL.ry;
  for (let i = 1; i < CN; i++) { const p = P[i], vx = (p.x - p.ox) * fr, vy = (p.y - p.oy) * fr; p.ox = p.x; p.oy = p.y; const u = i / CN; p.x += vx + wx * gust * (.7 + .3 * sin(S.t * 2.3 - i * .5)) * dt * dt * 2.2; p.y += vy + (62 * (1 - .6 * CL.free) + (1 + 1.6 * CL.free) * (gust * 185 * sin(S.t * 1.9 - i * .62) * (.4 + u) + 80 * gust * sin(S.t * 3.1 - i * .9))) * dt * dt * 2.2; }
  for (let it = 0; it < 7; it++) for (let i = 1; i < CN; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 1, e = (d - SEG) / d; if (i === 1) { b.x -= dx * e; b.y -= dy * e; } else { a.x += dx * e * .5; a.y += dy * e * .5; b.x -= dx * e * .5; b.y -= dy * e * .5; } }
  CL.tt = (CL.tt || 0) + dt; if (CL.tt > .05) { CL.tt = 0; CL.trail.unshift([CL.rx, CL.ry]); if (CL.trail.length > 22) CL.trail.pop(); }
}
function drawCloth(){
  const T = CL.trail, f = CL.free * ss(60, 260, hypot(CL.vx, CL.vy)); if (f > .02 && T.length > 8) for (let k = 0; k < 3; k++) { const P = T.map((p, i) => [p[0] - 24, p[1] + (k - 1) * 14 + sin(i * .35 + k * 2) * 5]); ribbon(P, t => .9 * sin(t * PI), t => [.93, .95, .99, .42 * f * sin(t * PI)]); }
  const Q = CL.p.map(p => [p.x, p.y]), wd = t => 5.2 * (.42 + .75 * sin(Math.min(1, t * 1.5) * PI * .5)) * (1 - .5 * ss(.86, 1, t)), r = G.red; ribbon(Q, t => wd(t) + 1, [.15, .065, .07, 1]); ribbon(Q, wd, t => { const i = Math.min(CN - 2, Math.floor(t * (CN - 1))), dy = Q[i + 1][1] - Q[i][1], s = clamp(.5 + dy / 9); return [mix(.93, .74, s) * r[0], mix(.25, .15, s) * r[1], mix(.18, .11, s) * r[2], 1]; });
}

// ------------------------------------------------------------------ distance, from the game's own list (_src/game/far): what stands where in front of each gate
// g: where the picture is meant to be met, in metres; c: middle of its hills, far / mid / near; it: [picture, layer, metres from the middle, foot, height, mirrored]
const LAYER = [{ p: .10, top: 2.7, tint: [.60, .63, .67], mist: .55 }, { p: .28, top: 2.0, tint: [.42, .44, .48], mist: .42 }, { p: .55, top: 1.25, tint: [.24, .25, .28], mist: .26 }];      // p: how much a layer moves when the picture moves
const ZONE = [
  { g: 45, c: [10.5,-7.32,-2.1], it: [["stacks",0,-41.2,0.8,7.76,-1],["mill",0,-22.65,0.8,7.72,1],["tank",0,-7.15,0.8,7.42,-1],["stacks",0,10.72,0.8,7.57,-1],["mill",0,29.3,0.8,6.6,-1],["tank",1,-29.4,0.1,8.26,-1],["pylon",1,-14.62,0.1,11.23,-1],["mill",1,5.05,0.1,9.74,-1],["pump",1,22.02,0.1,7.32,-1],["loco",1,36.38,0.1,5.09,1],["plate",2,-27.49,-0.65,4.07,1],["tree",2,-2.91,-0.65,7.18,1],["heap",2,24.63,-0.65,4.65,-1]] },
  { g: 102.45, c: [-13.2,-9.78,-4.65], it: [["tank",0,-30.85,0.8,7.42,-1],["stacks",0,-12.98,0.8,7.57,-1],["mill",0,5.6,0.8,6.6,-1],["tank",0,25.05,0.8,7.33,-1],["loco",1,-29.98,0.1,5.09,1],["tank",1,-10.22,0.1,9.39,-1],["pylon",1,6.09,0.1,9.8,1],["mill",1,24.47,0.1,10.12,-1],["tree",2,-31.75,-0.65,7.02,-1],["heap",2,-2.16,-0.65,4.96,-1],["chimney",2,27.01,-0.65,8.72,1]] },
  { g: 215, c: [14.4,16.38,-12.6], it: [["mill",0,-30.7,0.8,6.6,-1],["tank",0,-11.25,0.8,7.33,-1],["stacks",0,9.0,0.8,6.9,-1],["mill",0,23.66,0.8,6.37,-1],["tank",1,-24.92,0.1,9.18,-1],["pylon",1,-5.28,0.1,10.58,1],["mill",1,15.0,0.1,10.11,1],["pump",1,28.74,0.1,7.0,-1],["tree",2,-20.77,-0.65,7.52,-1],["heap",2,6.74,-0.65,4.81,1],["chimney",2,26.87,-0.65,8.84,-1]] },
  { g: 257, c: [-13.1,3.28,-4.1], it: [["peak",0,-34.6,0.8,11.47,-1],["mount",0,-24.91,0.8,8.14,-1],["peak",0,-16.28,0.8,11.0,-1],["mount",0,-6.43,0.8,10.66,1],["peak",0,2.3,0.8,12.73,1],["mount",0,11.74,0.8,9.63,-1],["peak",0,18.95,0.8,9.44,1],["mount",0,26.96,0.8,9.9,1],["peak",0,34.5,0.8,13.31,1],["cable",1,-22.83,0.1,10.12,-1],["pines",1,-4.37,0.1,7.61,-1],["mount",1,16.26,0.1,9.08,-1],["pines",1,32.44,0.1,6.6,1],["pines",2,-39.55,-0.65,5.6,-1],["cable",2,-12.16,-0.65,12.12,1],["tree",2,13.83,-0.65,6.93,1],["pines",2,41.48,-0.65,7.77,-1]] },
  { g: 330, c: [24.7,6.88,12.1], it: [["stacks",0,-39.9,0.8,8.97,1],["furnace",0,-29.74,0.8,7.98,1],["stacks",0,-20.23,0.8,8.75,1],["sphere",0,-11.1,0.8,5.45,1],["stacks",0,-0.93,0.8,9.02,1],["furnace",0,10.41,0.8,7.93,1],["furnace",1,-30.95,0.1,10.78,1],["stacks",1,-13.66,0.1,12.95,1],["conveyor",1,0.07,0.1,7.8,1],["sphere",1,19.52,0.1,7.09,1],["stacks",1,32.36,0.1,13.27,-1],["heap",2,-27.78,-0.65,5.15,1],["conveyor",2,0.5,-0.65,7.66,-1],["chimney",2,33.61,-0.65,9.54,-1]] }
];
const CUT = [[52, 88], [126, 170], [212, 240], [264, 294], [338, 405]];                   // between two gates one distance gives way to the next, while the ship travels
const HILL = [[3.65,3.84,3.94,3.97,3.94,3.84,3.71,3.57,3.43,3.32,3.25,3.25,3.31,3.45,3.63,3.86,4.12,4.39,4.64,4.84,4.98,5.05,5.03,4.91,4.7,4.42,4.06,3.66,3.24,2.83,2.45,2.11,1.84,1.65,1.53,1.5,1.55,1.64,1.77,1.92,2.06,2.17,2.22,2.22,2.17,2.05,1.86,1.62,1.37,1.1,0.85,0.65,0.5,0.44,0.47,0.58,0.78,1.07,1.42,1.83,2.24,2.66,3.04,3.38],[4.35,4.59,4.52,4.62,4.66,4.62,4.52,4.78,4.62,4.7,4.6,4.47,4.24,4.22,4.27,4.43,4.77,5.05,5.53,5.8,6.23,5.95,6.41,6.08,5.62,5.42,4.8,4.37,3.81,3.34,3.22,2.94,2.96,2.76,2.75,2.88,2.55,2.65,2.64,2.63,2.66,2.8,2.83,2.68,3.03,3.19,3.15,2.84,2.73,2.23,1.84,1.48,1.28,1.1,1.09,1.28,1.52,2.09,2.61,3.13,3.46,3.7,4.15,4.34],[7.28,7.28,7.34,7.49,7.67,7.81,7.83,7.66,7.35,6.99,6.73,6.64,6.8,7.14,7.57,7.97,8.23,8.34,8.34,8.34,8.37,8.51,8.68,8.81,8.79,8.53,8.05,7.41,6.76,6.23,5.88,5.74,5.72,5.72,5.66,5.52,5.33,5.19,5.18,5.34,5.65,6.01,6.28,6.36,6.2,5.86,5.43,5.03,4.77,4.66,4.66,4.69,4.63,4.49,4.32,4.19,4.21,4.47,4.96,5.59,6.24,6.78,7.12,7.27],[11.43,11.6,11.71,11.75,11.73,11.67,11.59,11.5,11.43,11.38,11.41,11.47,11.6,11.79,12.03,12.31,12.6,12.89,13.14,13.33,13.46,13.5,13.42,13.24,12.97,12.61,12.19,11.71,11.23,10.75,10.31,9.93,9.62,9.42,9.3,9.28,9.34,9.46,9.64,9.85,10.06,10.23,10.36,10.44,10.46,10.39,10.26,10.07,9.85,9.6,9.36,9.15,8.98,8.87,8.85,8.91,9.05,9.27,9.55,9.88,10.23,10.57,10.91,11.19]], HP = 63.9;       // land.png as four lines, metres below its upper edge, once around
const HAZE = {      // one picture serves two layers: colour * k + o
  far: [.300, .298, .291, .390, .414, .445], far_mount: [.368, .358, .347, .359, .385, .416], far_furnace: [.353, .306, .292, .368, .410, .445], far_peak: [1, 1, 1, 0, 0, 0],
  mid: [1, 1, 1, 0, 0, 0], mid_cable: [.629, .624, .614, .212, .222, .244], mid_conveyor: [.549, .538, .526, .236, .249, .273], mid_pines: [.580, .575, .564, .227, .238, .261], near: [1, 1, 1, 0, 0, 0]
}, LN = ["far", "mid", "near"];
const HI = LAYER.map(() => []);
function hill(u, h){ u = mod(u / HP + .5, 1) * 64; const i = Math.floor(u), f = u - i; for (let j = 0; j < 4; j++) { const p = HILL[j], a = p[(i + 63) % 64], b = p[i % 64], c = p[(i + 1) % 64], d = p[(i + 2) % 64]; h[j] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); } return h; }
const HA = [0, 0, 0, 0], HB = [0, 0, 0, 0];
function distance(gy){
  const L = view.l, W = view.w, Rr = L + W, lap = Math.floor(C.x / PER), u = mod(C.x, PER) / U; let k = 0; while (k < 4 && u >= CUT[k][1]) k++;
  const t = clamp((u - CUT[k][0]) / (CUT[k][1] - CUT[k][0])), Z = [[ZONE[k], lap * PER]]; if (t > 0) Z.push([ZONE[(k + 1) % 5], (lap + (k === 4 ? 1 : 0)) * PER]);
  const soft = Math.min(.45 * W, 14 * U), edge = W / 2 + soft + 9 * U, f = t > 0 ? mix(edge, -edge, t) : 1e6, fo = G.fog.map((v, j) => v / 255 / G.dm[j]);      // the border runs over the picture from right to left; on either side of it things come out of the haze
  { const p = view.phone, q = p ? (225 + (W / U - 11.5) * 6) / W : 1 / (.07 * U), cx = p ? 885 - .24 * W * q : 755, cy = p ? 548 + .33 * view.h * q : 644, a = ATLAS.sky, T = ATLAS._, X = x => (a[0] + clamp((x - 461) * 1.5, 1, a[2] - 1)) / T[0], Y = y => (a[1] + clamp((y - 440) * 1.5, 1, a[3] - 1)) / T[1], x0 = X(cx - W / 2 * q), x1 = X(cx + W / 2 * q), y0 = Y(cy - view.h / 2 * q), y1 = Y(cy + view.h / 2 * q);
    quad([[L, view.t], [Rr, view.t], [Rr, view.t + view.h], [L, view.t + view.h]], W4, 6, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }                      // the sky and its bright cloud hang on the picture and do not pass by
  for (let l = 0; l < 3; l++) {
    const Y = LAYER[l], ph = Z.map(z => Y.p * (C.x - z[0].g * U - z[1]) / U);
    for (let z = 0; z < Z.length; z++) for (const o of Z[z][0].it) { if (o[1] !== l) continue; const s = (o[2] - ph[z]) * U, n = o[0], q = size(n), h = o[4] * U / q[1]; if (abs(s) - q[0] * h / 2 > W / 2) continue;
      const e = (s - f) / soft, k = z ? clamp(e) : clamp(-e); if (k < .01) continue; const c = HAZE[LN[l] + "_" + n] || HAZE[LN[l]], a = ss(0, .5, k), v = ss(.1, 1, k);          // first a pale shape, then its own colours
      spr(n, tr(sc(at(C.x + s, gy - o[3] * U), h * o[5], h), -q[0] / 2, -q[1]), [c[0] * v, c[1] * v, c[2] * v, a], [mix(fo[0], c[3], v), mix(fo[1], c[4], v), mix(fo[2], c[5], v), 0], { mode: 11 }); }
    const st = .55 * U, n = Math.ceil(W / st), mu = [Y.tint[0], Y.tint[1], Y.tint[2], 1], by = Math.max(view.t + view.h, gy + 4), top = gy - Y.top * U, yb = (by - top) / U; let pv = null;
    for (let i = 0; i <= n; i++) { const x = L + W * i / n, s = x - C.x, w = Z.length > 1 ? ss(-1, 1, (s - f) / soft) : 0; hill(s / U + ph[0] - Z[0][0].c[l], HA); if (w > 0) { hill(s / U + ph[1] - Z[1][0].c[l], HB); for (let j = 0; j < 4; j++) HA[j] += (HB[j] - HA[j]) * w; }
      const v = [x, HA[0], HA[1], HA[2], HA[3]]; if (pv && nv < MAXV - 8) { const m = Math.min(v[1], pv[1]) - .1, A = [pv[1], pv[2], pv[3], pv[4]], B = [v[1], v[2], v[3], v[4]], ya = top + m * U; vert(pv[0], ya, 0, m, mu, A, 13, 0, 0, 0); vert(x, ya, 0, m, mu, B, 13, 0, 0, 0); vert(x, by, 0, yb, mu, B, 13, 0, 0, 0); vert(pv[0], by, 0, yb, mu, A, 13, 0, 0, 0); } pv = v; }
    const my = gy - (Y.top - .5) * U, mh = 2.3 * U; quad([[L, my - mh], [Rr, my - mh], [Rr, my + mh], [L, my + mh]], [.72, .75, .79, Y.mist], 14, [[0, -1], [1, -1], [1, 1], [0, 1]]);
  }
}
// on the ground itself, behind the ship: the house of the snow pass, bare signboards
const GROUND = [["sign", 83.95, .15, 2.5], ["hut", 257, .5, 5.6], ["sign", 261.2, .15, 2.5], ["sign", 288, .15, 2.5]];
function roadside(){
  for (let l = Math.floor((view.l - 300) / PER); l <= Math.floor((view.l + view.w + 300) / PER); l++) for (const [n, m, d, h] of GROUND) { const x = l * PER + m * U; if (!vis(x, 200)) continue; const q = size(n), k = h * U / q[1], y = road(x) + d * U; spr(n, tr(sc(at(x, y), k), -q[0] / 2, -q[1]), [.8 * G.em[0], .8 * G.em[1], .8 * G.em[2], 1], [.06, .06, .064, 0]); if (n === "hut") disc(x - 27 * k, y - 138 * k, 74, 74, [1, .68, .3, .3 * G.night], 0, 1); }
}

// ------------------------------------------------------------------ earth
const SN = x => { const u = mod(x, PER) / U; return ss(231, 241, u) * (1 - ss(276, 288, u)); };
const wob = x => 1.3 * sin(x * .027) + .9 * sin(x * .071 + 1);
function strip(a, b, yf, flat = false){
  const L = Math.max(a, view.l - 40), Rr = Math.min(b, view.l + view.w + 40); if (Rr <= L) return; const bot = view.t + view.h + 20, st = 22, mu = [mix(1, G.em[0], .5), mix(1, G.em[1], .5), mix(1, G.em[2], .6), 1]; let x = L, y = yf(x) + wob(x);
  while (x < Rr) { const x2 = Math.min(Rr, Math.floor(x / st) * st + st), y2 = yf(x2) + wob(x2), u = mod(x, PER), v = u + x2 - x; quad([[x, y], [x2, y2], [x2, bot], [x, bot]], mu, 7, [[u, 0], [v, 0], [v, bot - y2], [u, bot - y]], 0, 0, [1, 1, 1, 1]); x = x2 > x ? x2 : x + 1; y = y2; }
}
function turf(a, b, yf){
  const D = 41, i0 = Math.floor(Math.max(a, view.l - 40) / D), i1 = Math.floor(Math.min(b, view.l + view.w + 40) / D); for (let i = i0; i <= i1; i++) { const j = mod(i, 625), h = h1(j + 3), x = i * D + h1(j + 31) * 36; if (x < a + 10 || x > b - 10 || h < .42) continue; const y = yf(x) + wob(x) + 2.5, sn = SN(x), s = .24 + h1(j + 7) * .20;
    if (h > .93) spr("stone0", tr(sc(at(x, y), s * 1.2), -37, -38), G.mu); else if (h > .84) spr("stone1", tr(sc(at(x, y), s * 1.2), -23, -26), G.mu); else { const k = (CALM ? 0 : .10 * sin(S.t * 1.1 + x * .008) + .05 * sin(S.t * 1.9 + x * .02)) + .05, m = [s, 0, -k * s, s * (1 - sn * .45), x, y]; spr("tuft" + (j % 4), tr(m, -42, -62), G.mu); } }
}
const LITTER = [["can", 9.95], ["box", 14.45], ["can", 58], ["box", 70], ["can", 80.2], ["box", 82.4], ["can", 88.9], ["can", 150], ["can", 170.4], ["drum", 172.6], ["can", 350], ["box", 372]];
function litter(X){ for (const [n, m] of LITTER) { const x = X + m * U; if (!vis(x, 60)) continue; const z = size(n), s = (n === "box" ? .60 : n === "can" ? .54 : .84) * U / z[1]; spr(n, tr(sc(at(x, road(x) + wob(x) + 2), s), -z[0] / 2, -z[1]), G.red); } }
function snowCover(a, b, yf){
  const L = Math.max(a, view.l - 40), Rr = Math.min(b, view.l + view.w + 40); if (Rr <= L) return; const st = 9, P = []; let any = false; for (let x = Math.floor(L / st) * st; x <= Rr + st; x += st) { const s = SN(x); if (s > .01) any = true; P.push([x, yf(x) + wob(x), s]); }
  if (!any) return; for (const [d, amp, c] of [[26, 9, [.63, .645, .69]], [15, 7, [.845, .86, .90]]]) for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], bo = r => r[1] - 5 * r[2] + (d + amp * sin(r[0] * .045) + amp * .5 * sin(r[0] * .1 + 2)) * r[2], tp = r => r[1] - 5 * r[2] - 1.6 * r[2] * sin(r[0] * .045); quad([[p[0], tp(p)], [q[0], tp(q)], [q[0], bo(q)], [p[0], bo(p)]], [c[0] * mix(1, G.em[0], .7), c[1] * mix(1, G.em[1], .7), c[2] * mix(1, G.em[2], .7), 1], 4, UVS); }
}
const LOW = x => { const u = mod(x, PER); return .95 * U * ss(PLA - 4, PLA + .5 * U, u); };                 // the ground drops a little where the platform lies
function earth(){
  const l0 = Math.floor((view.l - 200) / PER), l1n = Math.floor((view.l + view.w + 200) / PER);
  for (let l = l0; l <= l1n; l++) { const X = l * PER, hi = x => road(Math.max(x, X + PLB + 1)); strip(X, X + PLB + 6, LOW); strip(X + PLB, X + PER, hi); turf(X, X + PLB - 6, LOW); turf(X + PLB + 3 * U, X + PER, hi); litter(X); snowCover(X + 228 * U, X + 290 * U, hi); }
}
function weather(){
  if (G.snow < .02) return; const W = view.w * 1.15, H = view.h * 1.1, u = view.w / 2000, n = Math.round((view.phone ? 60 : 120) * (CALM ? .4 : 1)); for (let i = 0; i < n; i++) { const d = .5 + h1(i) * .9, x = view.l - view.w * .05 + mod(h1(i + 200) * W - C.x * (d * .8 - .2) + S.t * 16 * d + sin(S.t * .5 * d + i) * 15, W), y = view.t - view.h * .05 + mod(h1(i + 400) * H + S.t * 38 * d - C.y * .5, H), r = (2.0 + 2.6 * h1(i + 600)) * d * u; disc(x, y, r * 1.3, r * 1.3, [.95, .96, 1, .85 * clamp(G.snow * 1.6 - h1(i + 800) * .6)], .35); }
}

// ------------------------------------------------------------------ what goes on, said anew in every frame; the places pass into each other as the ship travels
const PLACE = [["radio", 45, 88], ["lift", 130, 170], ["gear", 215, 240], ["snow", 264, 294], ["scale", 340, 400]];      // metres: from here … to here the next one takes over
function listen(){
  const X = lapX(S.lap), u = mod(C.x, PER) / U, H = snd.hit; snd.ear(C.x, view.w / 2); let k = 0; while (k < 4 && u >= PLACE[k][2]) k++; const t = clamp((u - PLACE[k][1]) / (PLACE[k][2] - PLACE[k][1])), a = PLACE[k][0], b = PLACE[(k + 1) % 5][0];
  // the receiver: noise until the station is found; then its song goes on over the plain until the ship is out of its reach, and the ship's own music steps aside for as long
  const v = clamp(S.v / 1120), rx = lapX(g1.lap) + RX, far = Math.max(0, abs(rx - C.x) / (view.w / 2) - .7), near = g1.caught ? far < 5 ? .9 : 0 : S.gate === 0 && S.mode === "at" ? Math.max(.18, S.ui) : 0, q = near && g1.caught ? 1 : g1.q1 * g1.q2, song = 1 - .9 * ss(.05, .5, near * sin(q * PI / 2) / (1 + 2.2 * far * far));
  snd.zones([["music." + a, 1 - t], ["music." + b, t]], song); snd.loop("cruise.2", song * ss(.08, .4, v)); snd.loop("cruise.3", song * ss(.3, .65, v)); snd.loop("cruise.4", song * ss(.5, .9, v)); snd.zones([["amb." + a, 1 - t], ["amb." + b, t]]);
  { const g = ss(.03, .5, v); snd.zones([["amb.wind", 1 - g], ["amb.drive", g]], clamp(.6 + .2 * G.snow + .3 * n1(S.t * .21))); } if (u > 270 && u < 345) snd.loop("amb.fire", 1, { x: C.x + (308 - u) * U });
  snd.loop("ship.engine", clamp(.16 + .3 * S.steam + .6 * v), { x: S.x, k: v }); snd.loop("ship.wheels", ss(.01, .6, v), { x: S.x, k: v });
  if (R.roll && !R.roll.fly) snd.loop("cog.roll", clamp(abs(R.v) / (3 * U)), { x: R.roll.x, k: abs(R.v) / (3.6 * U) });
  { const g = g1, x = rx, o = g.open ? 1 : 0; if (o !== g.was) { if (g.was != null && S.gate === 0) H(o ? "radio.open" : "radio.close", { x }); g.was = o; }
    if (near) { snd.loop("radio.static", near * cos(q * PI / 2), { x }); snd.loop("radio.station", near * sin(q * PI / 2), { x });
      if (g.open && !g.caught) { snd.loop("radio.dial", clamp(g.sp * 4), { x, k: g.sp * 3 }); const n = Math.floor(g.f * 60), m = Math.floor(g.a * 34); if (g.nf != null && n !== g.nf) H("radio.tick", { x, rate: 1.9 }); if (g.na != null && m !== g.na) H("radio.tick", { x, rate: 1.45 }); g.nf = n; g.na = m; } }
    if (g.caught && g.tow > RELAY && !g.rest) snd.loop("arm.swing", clamp(.15 + abs(g.av) / 130), { x: lapX(g.lap) + GA, k: abs(g.av) / 180 }); }
  { const g = g2, x = lapX(g.lap), v = clamp(abs(g.v || 0) / (1.9 * HH / 6.4)); if (g.go && !g.done && v > .01) { snd.loop("lift.run", v, { x: x + (PLA + PLB) / 2, k: v }); snd.loop("lift.cable", v, { x: x + HOP, k: v }); } }
  { const g = g3, x = lapX(g.lap); if (abs(g.dw) > .03) snd.loop("cog.run", clamp(abs(g.dw) / 5), { x: x + MX, k: abs(g.dw) / 5 }); if (g.pump && g.ok() && g.dw > .1) snd.loop("door.run", clamp(g.dw / 5), { x: x + DX, k: g.dw / 5 }); }
  { const g = g4, x = lapX(g.lap), v = clamp(abs(g.dv) / 150); if (v > .03) snd.loop("crane.run", v, { x: x + mix(PAN, SD, .6), k: v }); const w = clamp(abs(g.sv) / 50); if (w > .05) snd.loop("scale.swing", w, { x: x + PAN }); }
  snd.tick(); if ((listen.n = (listen.n || 0) + 1) % 240 === 1) want();
}
// files of the gate at hand and of the next one
const NEED = [["radio", "arm", "music.radio", "amb.radio"], ["lift", "music.lift", "amb.lift"], ["cog", "door", "music.gear", "amb.gear"], ["scale", "crane", "door", "amb.fire", "music.snow", "amb.snow", "music.scale", "amb.scale"]];
function want(){ snd.want("rito.step", "rito.pick.crate", "rito.pick.drum", "rito.put", "rito.throw", "lever", "gate", "bell", "ship.puff", "ship.start", "ship.whistle", "ship.brake", "ship.stop", "ship.bell", "ship.ramp", "ship.engine", "ship.wheels", "amb.wind", "amb.drive", "cruise", ...NEED[S.gate], ...(S.solved || S.mode === "go" ? NEED[(S.gate + 1) % 4] : [])); }

// ------------------------------------------------------------------ one frame
function step(dt){
  S.t += dt; alone(dt); camera(dt); PT.x = view.l + PT.sx * view.w; PT.y = view.t + PT.sy * view.h; PT.on = damp(PT.on, held || PT.hover ? 1 : 0, .3, dt); S.ui = clamp(S.ui + (g1.open && S.gate === 0 ? 1 : -1) * dt / .55);
  const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) { ship(h); rito(h); for (let k = 0; k < 4; k++) if (abs(GX(k) - C.x) < 45 * U) GATES[k].step(h); cloth(h); }
  if (R.pull && S.gate === 2 && !g3.pump) R.pull = 0; emit(dt);
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; } const k = exp(-dt * .9); p.vx *= k; p.vy *= k; p.x += (p.vx + 8) * dt; p.y += p.vy * dt; }
  if (S.solved) { if (R.mode === "ride") S.wait += dt; if (S.wait > .45) { S.solved = 0; S.wait = 0; S.from = S.x; S.gate = (S.gate + 1) % 4; if (S.gate === 0) S.lap++; if (GATES[S.gate].lap !== S.lap) GATES[S.gate].reset(S.lap); S.to = STOP[S.gate] + S.lap * PER; S.mode = "go"; S.brk = 0; snd.hit("ship.ramp", { x: S.x - 700 }); snd.hit("ship.whistle", { x: S.x, level: .6 }); snd.hit("ship.start", { x: S.x }); want(); if (CALM) S.fading = 1; } }
  if (CALM && S.fading) { S.fade = damp(S.fade, S.fading === 1 ? 1 : 0, .35, dt); if (S.fading === 1 && S.fade > .985) { S.x = S.to; S.v = S.acc = 0; S.road = null; ship(.001); CL.p.length = 0; CL.trail.length = 0; parts.length = 0; camera(0, true); S.fading = 2; } else if (S.fading === 2 && S.fade < .01) { S.fade = 0; S.fading = 0; } }
  grade(C.x); marks(dt);
}
function draw(){
  if (!gl || lost || canvas.width < 2) return; nv = 0; const L = view.l, T = view.t, W = view.w, H = view.h, gnd = camGround(), hot = S.mode === "at" && !S.solved && R.mode === "walk" && S.ui < .1;
  distance(gnd); const on = []; for (let k = 0; k < 4; k++) if (abs(GX(k) - C.x) < 48 * U) on.push(k);
  for (const k of on) GATES[k].back(lapX(GATES[k].lap));
  roadside();
  if (abs(S.x - C.x) < W / 2 + 900) { drawShip(); ramp(); drawParts(true); }
  if (R.mode === "ride" || R.mode === "board" && R.x > ap(SM, 72, 0)[0]) drawRito();
  beam(); earth(); pool(); for (const k of on) GATES[k].front(lapX(GATES[k].lap));
  if (hot) { S.gl = damp(S.gl || 0, 1, .4, 1 / 60); for (const q of GATES[S.gate].things()) glowAt(q.x, q.gy != null ? q.gy : q.b.y, q.glow * S.gl * .9, clamp(q.hw * 1.1, 26, 70)); } else S.gl = 0;
  if (!(R.mode === "ride" || R.mode === "board" && R.x > ap(SM, 72, 0)[0])) drawRito(); for (const k of on) if (GATES[k].over) GATES[k].over(lapX(GATES[k].lap));
  drawParts(false); drawCloth(); weather(); quad([[L, T], [L + W, T], [L + W, T + H], [L, T + H]], [1, 1, 1, G.vig], 10); drawUI(); if (S.fade > .003) quad([[L, T], [L + W, T], [L + W, T + H], [L, T + H]], col(G.fog[0], G.fog[1], G.fog[2], S.fade));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(P1.p); const u = P1.u;
  gl.uniform4f(u.uView, 2 / W, -2 / H, -1 - 2 * L / W, 1 + 2 * T / H); gl.uniform1f(u.uT, S.t % 1000); gl.uniform3fv(u.uGm, G.gm); gl.uniform3fv(u.uGa, G.ga); gl.uniform3fv(u.uEm, G.dm);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.A, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texR); gl.uniform1i(u.B, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, nv * NF); gl.drawElements(gl.TRIANGLES, nv / 4 * 6, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
}
// the line the distance stands on: the road around the middle of the picture; while the platform rises it stays down, as in the game
function camGround(){ const u = mod(C.x, PER); return -HH * ss(PLB - 11 * U, PLB + 11 * U, u) * (1 - ss(341 * U, 396 * U, u)); }

// ------------------------------------------------------------------ input
const pad = () => (PT.type === "mouse" ? 8 : 20) / view.ppu;
const free = () => S.mode === "at" && !S.solved && !S.fading && R.mode === "walk" && !R.pull;
function toWorld(e){ const l = big.local(e); PT.sx = l.x / l.w; PT.sy = l.y / l.h; PT.cx = l.x; PT.cy = l.y; PT.x = view.l + PT.sx * view.w; PT.y = view.t + PT.sy * view.h; }
function pick(){ if (!free() || g1.open && S.gate === 0) return null; let b = null, bd = 1e9; for (const q of GATES[S.gate].things()) { if (q.lever && PT.type === "touch" && (R.roll && !g3.ok() || R.carry && !g2.load)) continue;      // on the way to the machine with full hands a thumb often lands on the lever: he walks on
    const d = Math.max(0, hypot(PT.x - q.x, PT.y - q.y) - q.r); if (d < pad() && d < bd) { bd = d; b = q; } } return b; }
function press(){ // what a click or a tap means here
  if (g1.open && S.gate === 0) { if (!g1.caught && !uiIn(PT.x, PT.y)) g1.open = false; return null; }
  if (!free()) return null; const q = pick(); if (q) { R.goal = { x: q.at, face: q.face, act: q.act }; return q; }
  if (R.carry && hypot(PT.x - R.carry.x, PT.y - (R.carry.y - R.carry.h / 2)) < R.carry.w * .7) { putDown(); return null; } if (R.roll && hypot(PT.x - R.roll.x, PT.y - R.roll.y) < R.roll.r) { g3.drop(); return null; }
  const x = PT.x; R.goal = { x: () => x }; return null;
}
function use(){ if (g1.open && S.gate === 0) { if (!g1.caught) g1.open = false; return; } if (!free()) return; let b = null, bd = 1.9 * U; for (const q of GATES[S.gate].things()) { const d = Math.max(0, abs(R.x - q.x) - q.hw) + (q.lever ? 6 : 0); if (d < bd) { bd = d; b = q; } } if (b) R.goal = { x: b.at, face: b.face, act: b.act }; else if (R.carry) putDown(); else if (R.roll) g3.drop(); }
function letGo(){ if (!held) return; held = null; PT.id = null; stage.classList.remove("held"); }
let tap = null;
const byHand = () => stage.classList.add("by-hand"); stage.addEventListener("pointerdown", byHand, true); document.addEventListener("keydown", e => { if (e.key === "Tab") stage.classList.remove("by-hand"); }, true);      // the line round the scene is there for whoever comes to it with the Tab key, not for a click, a tap or a key of the game
stage.addEventListener("pointerdown", e => {
  if (e.button > 0 || !ready) return; if (tap && e.pointerType === "touch" && e.pointerId !== tap.id) { tap = null; return; } if (held) return; rest(); if (e.pointerType !== "touch") mine(); PT.type = e.pointerType; toWorld(e); PT.hover = true; stage.focus({ preventScroll: true });
  const d = S.gate === 0 && uiHit(PT.x, PT.y, pad()); if (d) { held = d; PT.id = e.pointerId; stage.classList.add("held"); try { stage.setPointerCapture(e.pointerId); } catch (_) {} return; }
  tap = { id: e.pointerId, x: PT.cx, y: PT.cy, t: performance.now(), touch: e.pointerType === "touch" }; if (e.pointerType === "mouse") { if (press() || g1.open && S.gate === 0) tap = null; }
});
stage.addEventListener("pointermove", e => {
  if (held && e.pointerId !== PT.id) return; if (e.pointerType === "touch" && !held && !tap) return; toWorld(e); PT.type = e.pointerType; if (held) { if (held.move && !(grip && grip.page)) held.move(PT.x, PT.y); return; } PT.hover = true;
  if (tap && e.pointerId === tap.id && abs(PT.cx - tap.x) > 12 && (!tap.touch || big.on || abs(PT.cx - tap.x) > 1.3 * abs(PT.cy - tap.y)) && free() && !(g1.open && S.gate === 0)) { held = { walk: 1 }; PT.id = e.pointerId; R.goal = null; tap = null; try { stage.setPointerCapture(e.pointerId); } catch (_) {} return; }      // hold and draw: he follows the hand
  if (!tap) stage.classList.toggle("near", S.gate === 0 && !!uiHit(PT.x, PT.y, pad()));
});
const up = e => { if (tap && e.pointerId === tap.id) { const l = big.local(e); if (e.type === "pointerup" && e.pointerType !== "mouse" && performance.now() - tap.t < 1500 && hypot(l.x - tap.x, l.y - tap.y) < 24) { toWorld(e); mine(); press(); } else if (e.type === "pointercancel" && !self_.mine) { self_.wait = 1.2; self_.t = 0; } tap = null; } if (held && e.pointerId === PT.id) { if (e.type === "pointercancel" && grip && held.dial) { g1.tf = grip.f; g1.ta = grip.a; if (!self_.mine) { self_.wait = 1.2; self_.t = 0; } } else mine(); letGo(); } if (e.pointerType === "touch") PT.hover = false; };
addEventListener("pointerup", up); addEventListener("pointercancel", up); stage.addEventListener("lostpointercapture", up);
stage.addEventListener("pointerleave", () => { if (!held) { PT.hover = false; stage.classList.remove("near"); } });
// a dial keeps the finger that turns it, everything else scrolls. Only while nobody has played yet a quick swipe up or down that happens to begin on a dial is meant for the page: the dial then stands as before
let grip = null;
stage.addEventListener("touchstart", e => {
  grip = null; if (!ready || e.touches.length !== 1 || S.gate !== 0 || !g1.open) return; const q = e.touches[0]; if (!self_.mine && !big.on) { grip = { x: q.clientX, y: q.clientY, t: e.timeStamp, f: g1.tf, a: g1.ta, page: null }; return; }
  PT.type = "touch"; toWorld(q); if (uiHit(PT.x, PT.y, pad()) && e.cancelable) e.preventDefault();
}, { passive: false });
stage.addEventListener("touchmove", e => {
  if (!held) return; if (grip && grip.page == null) { const q = e.touches[0], dx = abs(q.clientX - grip.x), dy = abs(q.clientY - grip.y); if (dx < 6 && dy < 6) return; grip.page = dy > 1.2 * dx && e.timeStamp - grip.t < 120; }
  if (!(grip && grip.page) && e.cancelable) e.preventDefault();
}, { passive: false });
stage.addEventListener("contextmenu", e => e.preventDefault()); stage.addEventListener("dragstart", e => e.preventDefault());
// a finger that rests on the ground: he comes to it, as with a hand that draws
function resting(){ if (tap && tap.touch && performance.now() - tap.t > 300 && free() && !(g1.open && S.gate === 0) && !pick() && !(R.carry && abs(PT.x - R.carry.x) < R.carry.w) && !(R.roll && abs(PT.x - R.roll.x) < R.roll.r)) { held = { walk: 1 }; PT.id = tap.id; R.goal = null; tap = null; } }

// ------------------------------------------------------------------ left alone Rito goes on by himself, one thing after the other, and shows with what: the keys the game itself puts on the screen, or a finger where there is no keyboard. Any touch, click or key stops him at once
const self_ = { t: 0, wait: .4, pause: .05, mine: 0 };      // mine: the visitor has taken over, so time to think is left
let near = false, played = false, typed = false, eT = 0, wT = 0;      // near: the scene fills the window; typed: the last thing used was the keyboard
function mine(){ self_.mine = 1; played = true; typed = false; }
function rest(){ self_.t = 0; self_.wait = 60; self_.pause = 1.1; F.job = null; if (R.goal && R.goal.self) R.goal = null; }
function plan(){
  const L = GATES[S.gate].things(), of = b => L.find(q => q.b === b), to = x => L.find(q => abs(q.x - x) < 2), lev = L.find(q => q.lever), X = lapX(S.lap);
  if (S.gate === 1) return g2.load ? (g2.load.fly ? null : lev) : R.carry ? to(X + HOP) : of(g2.items[2]);
  if (S.gate === 2) {
    if (g3.cogs.some(c => c.fly || c.shake > 0)) return null; if (g3.ok()) return lev;
    if (R.roll) { const i = SLOT.findIndex(q => q.fits === R.roll.n); if (i < 0 || g3.inSlot(i)) { g3.drop(); return null; } return L.find(q => q.ring && abs(q.x - X - SLOT[i].x) < 2); }
    const c = g3.cogs.find(c => c.slot >= 0 && SLOT[c.slot].fits !== c.n) || g3.cogs.find(c => c.slot < 0 && c.n !== "cog_m"); return L.find(q => q.c === c);
  }
  if (S.gate === 3) return R.carry ? to(X + PAN) : of(g4.items.filter(b => !b.in && !b.fly).pop());
  return L[0];
}
function alone(dt){
  const A = self_, key = KEY.l || KEY.r || KEY.u || KEY.d; if (held && (held.walk || PT.type !== "touch")) mine(); A.dial = null;
  if (CALM) { if (HAND && mark && !played && near && !F.job && free() && !(S.gate === 0 && g1.open)) { const q = plan(); if (q) F.job = { still: 1, at: () => [clamp(q.x, view.l + .1 * view.w, view.l + .9 * view.w), q.y] }; } return; }
  if (held || tap || key || !near) { A.t = 0; return; } A.t += dt; if (A.t < A.wait) return; const hand = HAND && mark && !played;
  if (g1.open && S.gate === 0) {      // one dial after the other
    if (g1.caught || S.ui < 1) return; const d = abs(FREQ - g1.tf) < .003 ? DIAL[1] : DIAL[0], n = "t" + d.n, to = d.n === "f" ? FREQ : AER, off = to - g1[n]; if (abs(off) < .003) { g1[n] = to; A.v = 0; return; }
    if (hand && !(F.job && F.job.dial === d)) { const a = (d.n === "f" ? 2.3 : .5) - d.o(g1[d.n]); point({ dial: d, at: () => { uiLayout(); const q = a + d.o(g1[d.n]); return ap(UI.m, d.x + cos(q) * d.r * .7, d.y + sin(q) * d.r * .7); }, until: () => abs(to - g1[n]) < .003 }); } if (hand && (F.down !== 1 || F.t < F.at + .15)) return;
    const m = d.n === "f" ? .12 : .13; A.v = damp(A.v || 0, clamp(off * 2.2, -m, m), .35, dt); g1[n] += A.v * dt; A.dial = d.n; return;
  }
  if (!free() || R.goal || F.job || R.carry && R.carry.up < 1) { A.pause = 1.1; return; } if ((A.pause -= dt) > 0) return; A.pause = 1.1; A.v = 0;
  const q = plan(); if (!q) return; const go = () => { R.goal = { x: q.at, face: q.face, act: () => { eT = .3; q.act(); }, self: 1 }; };
  if (!hand) return go(); const sx = () => (q.x - view.l) / view.w, tip = { at: () => [q.x, q.y], act: go };
  if (sx() > .1 && sx() < .9) return point(tip);      // what lies outside the picture he is first drawn towards, with the finger resting on the ground
  const e = sx() < .5 ? .14 : .84; point({ at: () => [view.l + e * view.w, R.gy + .55 * U], act: () => { R.goal = { x: q.at, self: 1 }; }, until: () => !R.goal || sx() > .17 && sx() < .83, next: tip });
}
// where the marks stand, in every frame
const F = { job: null, down: 0, t: 0, at: 0, x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0, a: 0 }, MK = {}, sign = n => MK[n] || (MK[n] = mark(stage, n)), px = p => [(p[0] - view.l) * view.ppu, (p[1] - view.t) * view.ppu];
function point(job){ const p = px(job.at()), on = F.a > .2; F.ox = on ? F.x - p[0] : 24; F.oy = on ? F.y - p[1] : 38; F.vx = F.vy = 0; F.job = job; F.t = 0; F.down = 0; }      // it glides over from where it was
function reach(){ let b = null, bd = 1.9 * U; for (const q of GATES[S.gate].things()) { const d = Math.max(0, abs(R.x - q.x) - q.hw) + (q.lever ? 6 : 0); if (d < bd) { bd = d; b = q; } } return b; }
function marks(dt){
  if (!mark) return; eT = Math.max(0, eT - dt); wT = Math.max(0, wT - dt); const walks = S.mode === "at" && !S.solved && !S.fading && R.mode === "walk", face = S.gate === 0 && (g1.open || S.ui > .02), busy = !walks && !face;
  if (busy !== marks.busy) stage.classList.toggle("busy", marks.busy = busy);
  if (!HAND || typed || MK.E) {
    const k = clamp(view.cw * .028, 28, 40), A = self_, own = !played && R.goal && R.goal.self, v = R.v / U, wide = marks.w = damp(marks.w || .62, R.carry ? 1.25 : R.roll ? 2 * R.roll.r / U + .4 : .62, .12, dt), go = near && walks && !face && (!played || wT > 0);
    const put = (n, w, at, z, down) => { const m = sign(n); m.a = damp(m.a || 0, w ? 1 : 0, .1, dt); if (w || m.a > .02) m.at(at[0], at[1], z); m.on(w); m.down(down); };
    if (!HAND && S.gate === 0 && S.ui > .4) {      // at the receiver they stand where the game has them, until the station is found
      uiLayout(); const w = near && g1.open && !g1.caught, z = UI.s * view.ppu, q = (x, y) => px(ap(UI.m, x, y)), t = d => A.dial === d ? A.v : 0; put("A", w, q(864, 595), 74 * z, KEY.l || t("f") < -.008); put("D", w, q(1124, 595), 74 * z, KEY.r || t("f") > .008); put("W", w, q(760, 546), 58 * z, KEY.u || t("a") > .008); put("S", w, q(760, 632), 58 * z, KEY.d || t("a") < -.008);
    } else {
      const p = px([R.x, R.y - .72 * U]), o = d => (R.face === d ? wide : .62) * U * view.ppu + k * .62; put("A", go, [p[0] - o(-1), p[1]], k, KEY.l || own && v < -.4); put("D", go, [p[0] + o(1), p[1]], k, KEY.r || own && v > .4); for (const n of ["W", "S"]) if (MK[n]) MK[n].on(false);
    }
    { const p = px([R.x, R.y - 1.66 * U]); put("E", near && (eT > 0 || walks && !R.pull && !face && (!played || typed) && !!reach()), [p[0], p[1] - k * .5], k, eT > 0); }
  }
  if (HAND) {
    const m = sign("finger"), j = F.job; F.t += dt; if (!j || played || !near || tap || held) { F.job = null; F.down = 0; F.a = 0; m.on(false); m.down(false); return; }
    const w = 9, p = px(j.at()); F.vx += (-F.ox * w * w - 2 * w * F.vx) * dt; F.vy += (-F.oy * w * w - 2 * w * F.vy) * dt; F.ox += F.vx * dt; F.oy += F.vy * dt; F.x = p[0] + F.ox; F.y = p[1] + F.oy; m.at(F.x, F.y, clamp(view.cw * .15, 52, 66));
    if (j.still) { m.on(true); return; }
    if (!F.down && F.t > .5) { F.down = 1; F.at = F.t; if (j.act) j.act(); } else if (F.down === 1 && F.t > F.at + .24 && (!j.until || j.until())) { F.down = 2; F.at = F.t; if (j.next) { F.a = 1; m.down(false); return point(j.next); } } else if (F.down === 2 && F.t > F.at + .3) F.job = null;
    F.a = damp(F.a, F.down < 2 ? 1 : 0, .12, dt); m.on(F.down < 2); m.down(F.down === 1);
  }
}
const MAP = { ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r", ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d" };
const onKey = e => { if (e.metaKey || e.ctrlKey || e.altKey || !ready) return; const k = MAP[e.code]; if (k || e.code === "KeyE" || e.code === "Space" || e.code === "Enter") { if (!played) wT = 1.6; rest(); mine(); typed = true; } if (k) { e.preventDefault(); if (!KEY[k] && k === "u" && free() && !g1.open && R.hy > -1 && !R.carry && !R.roll) { R.vy = -9.3 * U; snd.hit("rito.jump", { x: R.x }); } KEY[k] = 1; } else if (e.code === "KeyE" || e.code === "Space" || e.code === "Enter") { e.preventDefault(); if (!e.repeat) { if (free() && !(g1.open && S.gate === 0) && reach()) eT = .16; use(); } } else if (e.code === "Escape" && g1.open && !g1.caught) { e.preventDefault(); g1.open = false; } };
stage.addEventListener("keydown", onKey); document.addEventListener("keydown", e => { if (/^(Key[ADEWS]|Arrow(Left|Right))$/.test(e.code) && ready && meant && !stage.contains(e.target) && meant(e, stage)) { byHand(); stage.focus({ preventScroll: true }); onKey(e); } });
const keyUp = e => { const k = MAP[e.code]; if (k) KEY[k] = 0; }; addEventListener("keyup", keyUp); const calm = () => { KEY.l = KEY.r = KEY.u = KEY.d = 0; tap = null; letGo(); };
stage.addEventListener("blur", calm); addEventListener("blur", calm);
document.addEventListener("visibilitychange", () => { if (document.hidden) { calm(); stop(); } else start(); });

// ------------------------------------------------------------------ layout and loop
let quality = 1, base = 1, raf = 0, last = 0, seen = false, ready = false, loading = false, slow = 0, avg = 16, was = 0, fixed = false;
const fine = (w, h) => Math.min(devicePixelRatio || 1, Math.max(2, Math.min(3, Math.sqrt(2.6e6 / (w * h)))));      // a phone's third pixel is drawn too: all of them together are still no more than a desktop's
function layout(){
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const dpr = (base = fine(w, h)) * quality, cw = Math.max(2, Math.round(w * dpr)), ch = Math.max(2, Math.round(h * dpr)); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } if (cw > 1500) sharpen();
  if (view.cw === w && view.ch === h) return; view.cw = w; view.ch = h; view.as = w / h; view.phone = w < 560 && !big.on; view.low = big.on && h < 560; if (g1.bell && ready) camera(0, true);
}
function frame(now){
  raf = 0; if (!seen || covered || document.hidden || lost) return; const ms = last ? now - last : 16; last = now; if (ms < 180) avg += (ms - avg) * .05;
  if (!fixed && ms > 23 && ms < 180) { if (++slow > 45) { slow = 0; if (was && avg > was * .93) { quality = 1; fixed = true; } else { const low = Math.min(.55, 1.1 / base); was = avg; quality = Math.max(low, quality - (1 - low) / 3); fixed = quality <= low; } layoutSoft(); } } else slow = Math.max(0, slow - .5);      // fewer pixels before fewer frames; if that does not help, the display itself is slow
  resting(); step(Math.min(1 / 30, Math.max(.001, ms / 1000))); draw(); listen(); raf = requestAnimationFrame(frame);
}
function layoutSoft(){ const dpr = base * quality; canvas.width = Math.round(view.cw * dpr); canvas.height = Math.round(view.ch * dpr); }
function start(){ if (!raf && ready && seen && !covered && !document.hidden && !lost) { last = 0; raf = requestAnimationFrame(frame); snd.state({ live: true }); } }
function stop(){ if (raf) { cancelAnimationFrame(raf); snd.state({ live: false }); } raf = 0; }
function init(){ for (const g of GATES) g.reset(0); layout(); S.road = 0; ship(.001); alight(); R.x = STOP[0] - 11.4 * U; R.mode = "walk"; R.goal = null; R.gy = 0; camera(0, true); grade(C.x); const n = near; near = false; for (let i = 0; i < 60; i++) step(1 / 30); near = n; }      // whoever lands right here sees him begin, too
const get = url => { const img = () => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok(i), () => ok(i)); i.onerror = no; i.src = url; });
  return window.createImageBitmap ? fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" })).catch(img) : img(); };
// played large, or on its side, a phone wants the large pictures too, and so does a small window; the small ones stay for a lost context
let SMALLED = false, sharp = false;
function sharpen(){
  if (!ready || sharp) return; sharp = true; (async () => { for (const [n, k] of [["atlas.webp", 0], ["rito.webp", 1]]) { if (k && !SMALL) break; const i = await get(BASE + n + "?v=" + ASSET_V); if (lost) throw 0; const o = k ? texR : tex, t = mk(i); if (k) texR = t; else tex = t; gl.deleteTexture(o); if (i.close) i.close(); await new Promise(requestAnimationFrame); } })().catch(() => { sharp = false; });
}
const begin = () => initGL().then(ok => {
  if (!ok) return; lost = false; sharp = !SMALLED;
  if (!ready) { init(); ready = true; } else layout();
  if (big.on || canvas.width > 1500) sharpen(); draw(); stage.classList.add("on"); start();
});
function load(){
  if (loading) return; loading = true; SMALLED = SMALL || stage.clientWidth * Math.min(2, devicePixelRatio || 1) < 1100;
  begin().catch(e => { if (DEBUG) console.error(e); fallback(); });
}
let lostT = 0;
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; made++; stop(); clearTimeout(lostT); lostT = setTimeout(() => { if (lost) fallback(); }, 5000); });
canvas.addEventListener("webglcontextrestored", () => { clearTimeout(lostT); begin().then(() => { if (lost) return; const i = stage.querySelector("img"); if (i) i.remove(); canvas.style.display = ""; hold.classList.remove("still"); if (big.show) big.show(); layout(); draw(); start(); }).catch(fallback); });
// when to load is decided by web/enter.js, so that the opening of the page comes first; where that is missing the scene looks for itself
const ahead = window.__near || ((e, m, f) => new IntersectionObserver((s, o) => { if (s.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(e));
ahead(stage, "110% 0px", load);
new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) start(); else { letGo(); stop(); } }, { threshold: .02 }).observe(stage);
new IntersectionObserver(es => { near = es[es.length - 1].intersectionRatio >= .6; }, { threshold: [.3, .6, .9] }).observe(stage);      // Rito only starts once somebody can see him
new ResizeObserver(() => { layout(); if (ready) draw(); }).observe(stage);
if (DEBUG) window.__gfx = {
  big: () => big, snd: () => snd, sharp: () => sharp, listen, uiLayout,
  S, C, R, CL, PT, KEY, self: self_, alone, plan, thumb, F, MK, played: () => played, near: () => near, UI, DIAL, ap, resting, tap: () => tap, view, G, U, GATES, g1, g2, g3, g4, parts, load, draw, step, start, stop, use, solve, ready: () => ready, held: () => held, q: () => quality, nv: () => nv,
  run(sec, f = 60){ stop(); for (let i = 0; i < Math.round(sec * f); i++) step(1 / f); draw(); },
  go(k){ stop(); S.gate = k; S.mode = "at"; S.solved = 0; S.wait = 0; S.ui = 0; held = null; for (const g of GATES) g.reset(S.lap); if (k > 1) { g2.done = 1; g2.go = 2; g2.t = 9; g2.y = HH; g2.end = 9; } S.x = S.to = STOP[k] + S.lap * PER; S.v = S.acc = 0; S.road = null; CL.p.length = 0; ship(.001); alight(); R.x = doorX() - 3 * U; R.mode = "walk"; R.goal = null; R.pull = 0; R.a = 1; R.tk = 0; R.face = R.dir; R.gy = GATES[k].floor(R.x); camera(0, true); grade(C.x); for (let i = 0; i < 30; i++) step(1 / 30); draw(); },
  act(i){ const q = GATES[S.gate].things()[i]; R.goal = { x: q.at, face: q.face, act: q.act }; },
  drive(x, v = 900){ stop(); S.mode = "go"; S.x = x * U; S.v = v; R.mode = "ride"; R.a = 0; S.solved = 0; ship(.001); camera(0, true); grade(C.x); for (let i = 0; i < 40; i++) step(1 / 60); draw(); },
  scr(x, y){ return [(x - view.l) / view.w * view.cw, (y - view.t) / view.h * view.ch]; }
};
})();
