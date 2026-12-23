/*
  Remnant — the sound of the two scenes (web/fx/remnant.js, web/fx/remnant-2.js).

  Nothing is made here: every sound is a file of the game, and what sounds together, how loud, how high and how much later, is the
  game's own order of things. All of it stands in content/fx/remnant/_src/mix.json; scripts/sound.py measures the files, packs them
  and writes content/fx/remnant/audio/audio.json, which is what is read here:

    { "packs":  { "gates.bin": [["lever_1", 11042], …] },            the files one after the other, in the order they are needed: name, bytes
      "loops":  { "radio_jazz": { "loop": [0.1, 64.22], "seam": 0.12 } },
      "sounds": { "bell": "bell",
                  "lever.pull": { "play": [[["lever_1", "lever_2"], [0.6, 0.5]]] },
                  "lift.start": { "play": [["lever_1", 0.6], ["steam_puff", 0.5, 1, 0.26]] } } }

  A sound is a file, a list (one is chosen at random, never the same twice in a row) or an object:
    play   layers that sound together: [file or list, level (or one for each file), rate, seconds later]
    pitch  ± part of the pitch, at random     vary   ± part of the level, at random         level  0…1, how loud in all
    gap    least seconds between two          max    how many may sound at once
    reach  how far it carries, in half pictures (1: to the edge of the picture and a little beyond)
    rate   loops: [slowest, fastest] playing rate; the scene moves between them             bus    another bus
  Of a file that goes round:
    loop   [start, end] in seconds, if it has set points; otherwise the silence that AAC adds is cut off
    seam   seconds its end is laid over its beginning, at constant power
  A name without a file falls back to its shorter form: "rito.step.snow" → "rito.step" → "rito". A file that two places of the road
  name is one voice and plays on through the change.
*/

// ------------------------------------------------------------------ the hooks: name → bus, level, and what else is usual for it. "~" marks a loop
const HOOKS = {
  // music and places: constant-power crossfade along the road (gates); one piece may serve them all as "music"
  "music.field":     ["music", .6, "~"],      // the ship on the mirror field
  "music.radio":     ["music", .6, "~"],      // gate 1, radio tower
  "music.lift":      ["music", .6, "~"],      // gate 2, ship lift
  "music.gear":      ["music", .6, "~"],      // gate 3, gear door
  "music.snow":      ["music", .6, "~"],      // snow pass
  "music.scale":     ["music", .6, "~"],      // gate 4, scale door at the smelter
  "cruise.2":        ["music", 1, "~"],       // under way three more layers open above the one that is always there, one after the other with the speed
  "cruise.3":        ["music", 1, "~"],
  "cruise.4":        ["music", 1, "~"],
  "amb.day":         ["ambience", .5, "~"],   // mirror field by day …
  "amb.night":       ["ambience", .5, "~"],   // … and by night
  "amb.water":       ["ambience", .4, "~", { rate: [.9, 1.2] }],      // wheels cutting the water; level and rate follow the speed
  "amb.radio":       ["ambience", .5, "~"],   // the place around each gate, crossfading as the music does
  "amb.lift":        ["ambience", .5, "~"],
  "amb.gear":        ["ambience", .5, "~"],
  "amb.snow":        ["ambience", .5, "~"],   // snowfall
  "amb.scale":       ["ambience", .5, "~"],
  "amb.wind":        ["ambience", .35, "~"],  // wind where the ship stands, swells slowly
  "amb.drive":       ["ambience", .35, "~"],  // … and the wind of its way
  "amb.fire":        ["ambience", .5, "~"],   // the smelter behind gate 4, from its place
  "amb.cranes":      ["ambience", .5],        // the flock starts up at the whistle (field)
  // the ship
  "ship.engine":     ["ship", .55, "~", { rate: [.8, 1.3] }],    // running; rate and level follow speed and steam
  "ship.wheels":     ["ship", .4, "~", { rate: [.85, 1.2] }],    // its iron wheels on the road (gates)
  "ship.steam":      ["ship", .45, "~", { rate: [.9, 1.25] }],   // pressure while steam is being held (field)
  "ship.fire":       ["ship", .4, "~"],       // the furnace, when the hull is open (field)
  "ship.puff":       ["ship", .4, { pitch: .04, vary: .12, gap: .09, max: 4 }],      // one stroke of the piston
  "ship.start":      ["ship", .8, { gap: .5 }],      // it moves off; on the field: the leap when the steam is let go
  "ship.whistle":    ["ship", .8, { gap: .6, max: 2 }],
  "ship.valve":      ["ship", .8, { gap: 1 }],       // the safety valve opens (field)
  "ship.brake":      ["ship", .6, { gap: 2 }],       // it slows down for the next gate
  "ship.stop":       ["ship", .6, { gap: 2 }],       // it stands
  "ship.bell":       ["ship", .3, { gap: .35 }],     // the small bell on the roof
  "ship.ramp":       ["ship", .5, { gap: .4 }],      // the ramp at the back goes down or up
  "ship.lamp":       ["ship", .25, { pitch: .05, gap: .06, max: 6 }],      // the lamps of the poles light up as it comes by (field, at night)
  "ship.stoke":      ["ship", .5],                   // a can falls into the furnace (field)
  // Rito
  "rito.step.earth": ["rito", .32, { pitch: .06, vary: .2, gap: .1 }],
  "rito.step.snow":  ["rito", .32, { pitch: .06, vary: .2, gap: .1 }],
  "rito.step.metal": ["rito", .32, { pitch: .05, vary: .2, gap: .1 }],      // platform, ramp, inside the ship
  "rito.ladder":     ["rito", .3, { pitch: .04, vary: .2, gap: .1 }],       // inside the ship (field)
  "rito.jump":       ["rito", .4, { pitch: .04 }],
  "rito.land.earth": ["rito", .45, { pitch: .05, vary: .1 }],
  "rito.land.snow":  ["rito", .45, { pitch: .05, vary: .1 }],
  "rito.land.metal": ["rito", .45, { pitch: .05, vary: .1 }],
  "rito.pick.crate": ["rito", .5, { pitch: .04 }],
  "rito.pick.drum":  ["rito", .5, { pitch: .04 }],
  "rito.pick.can":   ["rito", .35, { pitch: .05 }],      // fuel from the shelf (field)
  "rito.put.crate":  ["rito", .55, { pitch: .04 }],      // it stands on the ground again
  "rito.put.drum":   ["rito", .55, { pitch: .04 }],
  "rito.throw":      ["rito", .45, { pitch: .05 }],      // into the basket, the pan, the furnace
  "lever.pull":      ["gates", .7],                      // a red lever goes over
  "lever.back":      ["gates", .5],                      // … and springs back by itself
  // gate 1
  "radio.open":      ["gates", .5],                      // the receiver comes close …
  "radio.close":     ["gates", .5],                      // … and goes away
  "radio.dial":      ["gates", .3, "~", { rate: [.9, 1.15] }],              // a dial being turned; level follows how fast
  "radio.tick":      ["gates", .3, { pitch: .03, vary: .15, gap: .035 }],   // one notch of a dial, the large one higher than the small one
  "radio.static":    ["gates", .5, "~"],                 // noise: cos of the tuning q1 × q2
  "radio.station":   ["gates", .6, "~"],                 // the station: sin of the same, so the sum stays even
  "radio.lock":      ["gates", .7],                      // caught
  "radio.lamp":      ["gates", .5, { gap: .05, max: 9 }],                   // nine lamps, 0.17 s apart, each from its place
  "radio.relay":     ["gates", .7],                      // the arm is let go
  "arm.swing":       ["gates", .6, "~", { rate: [.85, 1.2] }],              // the counterweighted arm on its way up
  "arm.stop":        ["gates", .9, { gap: .1 }],         // it knocks against its stop, more than once, softer each time
  // gate 2
  "lift.load":       ["gates", .8],                      // the weight sits in the basket
  "lift.slip":       ["gates", .6],                      // lever without a weight: a little way up and down again
  "lift.start":      ["gates", .7],
  "lift.stop":       ["gates", .8],
  "lift.run":        ["gates", .6, "~", { rate: [.85, 1.15] }],             // platform rising
  "lift.cable":      ["gates", .4, "~", { rate: [.85, 1.15] }],             // cable over the pulleys, from the basket
  // gate 3
  "cog.pick":        ["gates", .4, { pitch: .04 }],      // his hands on a gear
  "cog.roll":        ["gates", .5, "~", { rate: [.8, 1.25] }],              // a gear rolled over the ground (small ones run quicker)
  "cog.tooth":       ["gates", .5, { pitch: .06, vary: .25, gap: .05, max: 6 }],    // … each tooth that comes down
  "cog.drop":        ["gates", .6, { pitch: .04 }],      // a gear falls to the ground
  "cog.in":          ["gates", .7],                      // onto its shaft, meshing
  "cog.wrong":       ["gates", .6],                      // it does not fit and shakes itself out
  "cog.out":         ["gates", .5],                      // taken off again
  "cog.start":       ["gates", .7],                      // the row begins to turn
  "cog.jam":         ["gates", .7],                      // … and cannot, because a gear is missing
  "cog.run":         ["gates", .5, "~", { rate: [.7, 1.1] }],               // the row turning
  // gate 4
  "scale.load":      ["gates", .8],                      // a crate lands in the pan
  "scale.swing":     ["gates", .4, "~"],                 // the pan gives and comes back
  "crane.run":       ["gates", .5, "~", { rate: [.85, 1.15] }],             // the crane at work while the door rises
  // doors and locks
  "door.run":        ["gates", .6, "~", { rate: [.85, 1.15] }],             // the steel doors of gates 3 and 4
  "door.stop":       ["gates", .9],                      // up
  "gate.bolt":       ["gates", .6],                      // the lock beside each gate draws its bolt
  "bell":            ["gates", .7, { gap: .5, max: 2 }]  // the bell of an opened gate
};
const BUS = { music: .7, ambience: .8, ship: .9, rito: .7, gates: .9 };

// ------------------------------------------------------------------ engine
const HERE = new URL("audio/", import.meta.url).href, Q = new URL(import.meta.url).search, KEY = "sound";      // the visitor's choice, shared with the films of the page
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, list = x => x == null ? [] : Array.isArray(x) ? x : [x];
let cfg = null, defs = new Map(), ctx = null, out = null, films = null, on = true, asked = false, sleepT = 0, lead = null;
const chosen = () => { try { return sessionStorage.getItem(KEY) !== "off"; } catch (_) { return on; } }; on = chosen();
const bufs = new Map(), left = new Map(), scenes = [], tell = new Set();      // left: where a piece of music was when it was heard last

const ready = fetch(HERE + "audio.json" + Q).then(r => r.ok ? r.json() : null).catch(() => null).then(c => use(c));
function use(c, base = HERE){
  cfg = c && c.sounds && Object.keys(c.sounds).length ? { ...c, base, at: new Map(), size: {} } : null; defs = new Map();
  if (cfg) for (const p in cfg.packs || {}) { let o = 0; for (const [n, l] of cfg.packs[p]) { cfg.at.set(n, [p, o, l]); o += l; } cfg.size[p] = o; }
  for (const s of scenes) s.tune(); tell.forEach(f => f()); return cfg;
}
// a hook, its layers and how it is played; null while it has none
function def(name){
  let d = defs.get(name); if (d !== undefined) return d; d = null;
  for (let n = name; n && cfg && !d; n = n.slice(0, Math.max(0, n.lastIndexOf(".")))) {
    const raw = cfg.sounds[n]; if (raw == null) continue; const o = typeof raw === "string" || Array.isArray(raw) ? { file: raw } : raw, h = HOOKS[name] || ["gates", .6], bus = o.bus || h[0], name_ = x => cfg.at.has(x) ? x : new URL(x, cfg.base).href + (/^(blob|data):/.test(x) ? "" : Q);
    const play = (o.play || [[o.file]]).map(([f, level = 1, rate = 1, after = 0]) => { const q = list(f).map(name_); return { file: q, level: q.map((_, i) => Array.isArray(level) ? level[i] : level), rate, after, last: -1, key: bus + "|" + q.join() }; }).filter(y => y.file.length); if (!play.length) break;
    d = { pitch: 0, vary: 0, gap: .04, max: 3, reach: 1, seam: .35, ...h.slice(2).find(x => typeof x === "object"), level: h[1], ...o, bus, play, file: play.flatMap(y => y.file), cyclic: h.includes("~"), at: -9, n: 0 };
  }
  defs.set(name, d); return d;
}
let woke = -1e9, off = null;
const Quiet = window.OfflineAudioContext || window.webkitOfflineAudioContext, POCKET = matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches; let low;
const desk = long => { if (long && POCKET) { if (low === undefined) try { low = new Quiet(1, 1, 32000); } catch (_) { low = null; } if (low) return low; } return ctx || off || (off = new Quiet(1, 1, 48000)); };      // files can be made ready before the page may sound; what goes round takes a third less memory on a phone
const go = (p, v, tau = .06) => { const t = ctx.currentTime; if (t < .02) { p.value = v; return; } p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
function build(){
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; try { ctx = new A({ latencyHint: "interactive" }); } catch (_) { return false; }
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 7; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .22;      // a soft ceiling: many things at once never tear
  films = ctx.createGain(); out = ctx.createGain(); out.gain.value = 0; films.connect(lim); lim.connect(out); out.connect(ctx.destination); for (const s of scenes) s.wire(); films_(); ctx.onstatechange = () => { if (ctx.state === "running") { level(); weigh(); } }; return true;
}
const level = () => { if (ctx) go(out.gain, on && !document.hidden ? cfg && cfg.master != null ? cfg.master : .9 : 0, on ? .25 : .12); };
// from a touch, a click or a key in a scene: only then may a page sound
function wake(){
  if (!on || !cfg || !ctx && !build()) return; clearTimeout(sleepT);
  try { if (navigator.audioSession) navigator.audioSession.type = asked ? "playback" : "ambient"; } catch (_) {}      // asked for with the control it also sounds on a muted iPhone; until then the switch at its side decides
  if (ctx.state !== "running") { woke = performance.now(); const p = ctx.resume(); if (p) p.catch(() => {}); } level();
}
function sleep(){ level(); clearTimeout(sleepT); sleepT = setTimeout(() => { if (ctx && (!on || document.hidden)) ctx.suspend().catch(() => {}); }, 700); }
function set(v, s){ on = v; asked = v; try { sessionStorage.setItem(KEY, v ? "on" : "off"); } catch (_) {} if (v) { if (s) s.touch(); } else if (ctx) sleep(); weigh(); tell.forEach(f => f()); }
document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) sleep(); else if (on) { clearTimeout(sleepT); ctx.resume().catch(() => {}); level(); } });
addEventListener("pagehide", () => { if (ctx) sleep(); });
// one thing is heard at a time: whoever starts to sound says so; the scenes give way to a film, and to each other through weigh()
document.addEventListener("sound:claim", e => { if (scenes.some(s => s.el === e.detail)) return; for (const s of scenes) s.gave = true; weigh(); });
function films_(){ if (!films) return; const v = [...document.querySelectorAll("video,audio")].some(v => !v.paused && !v.ended && !v.muted && v.volume > 0); go(films.gain, v ? 0 : 1, v ? .13 : .4); }
for (const t of ["play", "playing", "pause", "ended", "volumechange", "emptied"]) document.addEventListener(t, films_, true);

// ------------------------------------------------------------------ files
const packs = new Map();
// the files lie in packages; each can be used as soon as its own bytes are there
function bring(f){
  const a = cfg.at.get(f); if (!a) return fetch(f).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
  let p = packs.get(a[0]); if (!p) { packs.set(a[0], p = { all: new Uint8Array(cfg.size[a[0]]), got: 0, wait: [] }); load(a[0], p); }
  const end = a[1] + a[2], cut = () => p.all.slice(a[1], end).buffer; return p.got >= end ? Promise.resolve(cut()) : new Promise((ok, no) => p.wait.push({ end, ok: () => ok(cut()), no }));
}
async function load(name, p){
  const put = u => { p.all.set(u, p.got); p.got += u.length; p.wait = p.wait.filter(w => { if (w.end > p.got) return true; w.ok(); return false; }); };
  try {
    const r = await fetch(new URL(name, cfg.base).href + Q); if (!r.ok) throw 0; const g = r.body && r.body.getReader && r.body.getReader();
    if (g) for (;;) { const q = await g.read(); if (q.done) break; put(q.value); } else put(new Uint8Array(await r.arrayBuffer())); if (p.got < p.all.length) throw 0;
  } catch (_) { packs.delete(name); for (const w of p.wait) w.no(); p.wait = []; }
}
function get(f, d){
  let b = bufs.get(f); if (b) return b; b = { buf: null, used: performance.now(), big: d.cyclic }; bufs.set(f, b);
  bring(f).then(a => new Promise((ok, no) => { const p = desk(d.cyclic).decodeAudioData(a, ok, no); if (p && p.then) p.then(ok, no); })).then(x => { if (d.cyclic) b.buf = round(x, { ...d, ...(cfg.loops || {})[f] }); else { b.from = stroke(x); b.buf = x; } }).catch(() => setTimeout(() => bufs.delete(f), 6000)); return b;      // a line that broke is tried again
}
// where the first stroke is: some browsers leave a little silence before it
function stroke(b){ const D = []; for (let c = 0; c < b.numberOfChannels; c++) D.push(b.getChannelData(c)); const n = Math.min(b.length, .1 * b.sampleRate); let i = 0; while (i < n && D.every(x => Math.abs(x[i]) < 5e-4)) i++; return i < n ? Math.max(0, i / b.sampleRate - .001) : 0; }
// a loop without a seam: cut off the silence an encoder leaves at both ends, then lay the end over the beginning at constant power
function round(b, d){
  const sr = b.sampleRate, n = b.length, D = []; for (let c = 0; c < b.numberOfChannels; c++) D.push(b.getChannelData(c)); let a = 0, z = n;
  if (Array.isArray(d.loop)) { a = clamp(Math.round(d.loop[0] * sr), 0, n - 2); z = clamp(Math.round(d.loop[1] * sr), a + 2, n); } else { const m = Math.min(n >> 2, .15 * sr), q = i => D.every(x => Math.abs(x[i]) < 6e-4); while (a < m && q(a)) a++; while (n - z < m && q(z - 1)) z--; }
  const X = Math.floor(Math.min(d.seam * sr, (z - a) / 3)), L = z - a - X, o = desk().createBuffer(D.length, L, sr);
  let p = 1e-9, q = 1e-9, r = 0; for (const x of D) for (let i = 0; i < X; i += 3) { const u = x[a + i], v = x[a + L + i]; p += u * u; q += v * v; r += u * v; } r = clamp(r / Math.sqrt(p * q));      // … or less, as far as both are the same tone
  D.forEach((x, c) => { const y = o.getChannelData(c); y.set(x.subarray(a, a + L)); for (let i = 0; i < X; i++) { const u = (i + .5) / X * Math.PI / 2, s = Math.sin(u), k = Math.cos(u); y[i] = (x[a + i] * s + x[a + L + i] * k) / Math.sqrt(1 + 2 * r * s * k); } }); return o;
}
// long loops that have not been heard for a while give their memory back
setInterval(() => { const t = performance.now(); for (const [k, b] of bufs) if (b.big && b.buf && t - b.used > 25000) bufs.delete(k); }, 8000);

// ------------------------------------------------------------------ which scene is heard: the large one, else the one last touched, else the one most in the window
function weigh(){
  let best = null; for (const s of scenes) { if (!s.live || s.gave) continue; if (s.big) { best = s; break; } if (s.seen > .3 && (!best || s.touched > best.touched || s.touched === best.touched && s.seen > best.seen)) best = s; }
  for (const s of scenes) { const v = s === best ? s.big ? 1 : clamp((s.seen - .2) / .4) : 0; s.heard = v > 0; if (ctx && s.gain && (Math.abs(v - s.gv) > .02 || !v && s.gv)) { s.gv = v; go(s.gain.gain, v, s.gave ? .12 : .3); } }
  const L = best && on && cfg && ctx && ctx.state === "running" ? best : null; if (L && L !== lead) document.dispatchEvent(new CustomEvent("sound:claim", { detail: L.el })); lead = L;
}
/*
  A scene:  hit(name, { x, level, rate })          something happens, once
            loop(name, level, { x, k, rate })      something goes on: said anew every frame, it stops by itself when it is no longer said. k 0…1 moves along the loop's own [slowest, fastest]
            zones([[name, share], …], k)           places that pass into each other, shares adding up to 1 → constant power; k: how much of all of them
            ear(x, half)                           where the picture stands and half its width, in the scene's own measure
            tick()                                 once a frame, after the loops
            want("rito", "cog", …)                 files that will be needed soon
            state({ live, big })                   it runs / it is played large
*/
function scene(el, box){
  const s = { el, need: [], live: false, big: false, seen: 0, touched: 0, gave: false, gv: 0, heard: false, gain: null, bus: {}, hit, loop, zones, ear, tick, state, tune, wire, button, want, touch }, V = new Map(), W = new Map(); let ex = 0, eh = 1, last = 0, count = 0; scenes.push(s);
  for (const t of ["pointerup", "touchend", "click", "keydown"]) box.addEventListener(t, e => { if (!(e.target.closest && e.target.closest(".bs-bar"))) touch(); }, { capture: true, passive: true });
  box.addEventListener("pointerdown", () => { on = chosen(); want(); }, { capture: true, passive: true });      // the hand comes down: by the time it lifts, the files are there
  new IntersectionObserver(es => { s.seen = es[es.length - 1].intersectionRatio; weigh(); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(box); if (ctx) wire(); return s;

  function touch(){ if (on !== chosen()) { on = chosen(); tell.forEach(f => f()); } s.touched = performance.now(); if (on) s.gave = false; wake(); weigh(); want(); }
  function wire(){ s.gain = ctx.createGain(); s.gain.gain.value = 0; s.gain.connect(films); for (const k in BUS) { s.bus[k] = ctx.createGain(); s.bus[k].connect(s.gain); } tune(); }
  function tune(){ for (const k in s.bus) s.bus[k].gain.value = cfg && cfg.buses && cfg.buses[k] != null ? cfg.buses[k] : BUS[k]; }
  function state(o){ Object.assign(s, o); weigh(); if (!s.live) setTimeout(() => { if (!s.live) { for (const q of V.values()) end(q); V.clear(); } }, 1600); }
  function end(q){ if (q.song) left.set(q.song, (q.from + (ctx.currentTime - q.t) * q.r) % q.b.buf.duration); try { q.src.stop(); } catch (_) {} q.g.disconnect(); if (q.n) q.n.disconnect(); }
  function ear(x, half){ ex = x; eh = half || 1; }
  function where(d, x){ if (x == null) return [0, 1]; const q = (x - ex) / eh, f = Math.max(0, Math.abs(q) - .7) / d.reach; return [clamp(q * .6, -.8, .8), 1 / (1 + 2.2 * f * f)]; }
  function chain(d, p){ const g = ctx.createGain(); let e = g, n = null; if (ctx.createStereoPanner) { n = ctx.createStereoPanner(); n.pan.value = p; g.connect(n); e = n; } e.connect(s.bus[d.bus] || s.bus.gates); return [g, n]; }
  function hit(name, o = {}){
    if (self.__snd && s.live) self.__snd.push([Math.round(performance.now()), name, +(o.level == null ? 1 : o.level).toFixed(2)]);
    if (!cfg || !ctx || !on || !s.heard || ctx.state !== "running" && performance.now() - woke > 600) return; const d = def(name), t = ctx.currentTime; if (!d || t - d.at < d.gap || d.n >= d.max || count > 28) return;
    const [p, k] = where(d, o.x), v = d.level * (o.level == null ? 1 : o.level) * k * (1 + (Math.random() * 2 - 1) * d.vary), bend = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * d.pitch); if (v < .004) return; let left = 0;
    for (const y of d.play) {
      let i = 0; if (y.file.length > 1) { i = Math.floor(Math.random() * (y.file.length - (y.last < 0 ? 0 : 1))); if (y.last >= 0 && i >= y.last) i++; } const b = get(y.file[i], d); b.used = performance.now(); if (!b.buf) continue; y.last = i;      // still on its way: better silent than late
      const src = ctx.createBufferSource(), [g, n] = chain(d, p); src.buffer = b.buf; src.playbackRate.value = bend * y.rate; g.gain.value = v * y.level[i]; src.connect(g); left++; count++; src.onended = () => { count--; if (!--left) d.n--; g.disconnect(); if (n) n.disconnect(); }; src.start(y.after ? t + y.after : 0, b.from);
    }
    if (left) { d.at = t; d.n++; }
  }
  function loop(name, lv, o = {}){
    if (self.__sndl && s.live && lv > .01) self.__sndl[name] = Math.max(self.__sndl[name] || 0, lv); if (!cfg || !ctx || !(lv > .003)) return; const d = def(name); if (!d) return;
    const [p, k] = where(d, o.x), v = d.level * lv * k, r = Array.isArray(d.rate) && o.k != null ? d.rate[0] + (d.rate[1] - d.rate[0]) * clamp(o.k) : o.rate || 1;
    for (const y of d.play) { const w = W.get(y.key), u = v * y.level[0]; if (w) w.v = Math.hypot(w.v, u); else W.set(y.key, { d, f: y.file[0], v: u, p, r: r * y.rate }); }
  }
  function zones(z, k = 1){ for (const [n, w] of z) if (w > .001) loop(n, k * Math.sin(clamp(w) * Math.PI / 2)); }
  function tick(){
    if (!ctx || !cfg) return; const t = ctx.currentTime; if (t - last < .045) { W.clear(); return; } last = t;
    if (s.heard && on) for (const [key, w] of W) if (!V.has(key)) { const b = get(w.f, w.d); b.used = performance.now(); if (!b.buf) continue; const src = ctx.createBufferSource(), [g, n] = chain(w.d, w.p), song = w.d.bus === "music" ? w.f : "", from = song ? left.get(song) || 0 : Math.random() * b.buf.duration; src.buffer = b.buf; src.loop = true; src.playbackRate.value = w.r; g.gain.value = 0; src.connect(g); src.start(0, from); V.set(key, { src, g, n, b, song, from, t, v: 0, p: w.p, r: w.r, idle: 0 }); }
    for (const [key, q] of V) {
      const w = W.get(key), v = w ? w.v : 0; if (Math.abs(v - q.v) > .012 * Math.max(.1, q.v) || !v && q.v) { q.v = v; go(q.g.gain, v, .09); }
      if (w && s.heard && on) { q.idle = 0; q.b.used = performance.now(); if (Math.abs(w.r - q.r) > .004) { q.r = w.r; go(q.src.playbackRate, w.r, .12); } if (q.n && Math.abs(w.p - q.p) > .015) { q.p = w.p; go(q.n.pan, w.p, .08); } }
      else if (!q.idle) q.idle = t; else if (t - q.idle > 1.5) { end(q); V.delete(key); }
    }
    W.clear();
  }
  function want(...names){ if (names.length) s.need = names; if (!cfg || !on || !ctx && names.length) return; for (const h in HOOKS) if (s.need.some(n => h === n || h.startsWith(n + "."))) { const d = def(h); if (d) for (const f of d.file) get(f, d).used = performance.now(); } }
  // one quiet control; it is only there when there is something to hear
  function button(bar, svg){
    const b = document.createElement("button"); b.type = "button"; bar.appendChild(b); const face = () => { b.hidden = !cfg; b.innerHTML = svg(on ? "M3 8v4h2.8L10 15.5v-11L5.8 8zM13 7.6a3.4 3.4 0 010 4.8M15.2 5.4a6.5 6.5 0 010 9.2" : "M3 8v4h2.8L10 15.5v-11L5.8 8zM13.4 8l4 4M17.4 8l-4 4"); b.setAttribute("aria-label", (window.tr || (t => t))(on ? "소리 끄기" : "소리 켜기")); };
    b.addEventListener("click", () => set(!(on && !s.gave), s)); tell.add(face); face();
  }
}
export { scene, ready, HOOKS };
export const probe = { get ctx(){ return ctx; }, get out(){ return out; }, get films(){ return films; }, scenes, bufs, def, use, weigh, get on(){ return on; } };
