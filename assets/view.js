/*
  KIM KANGMIN — looking at one picture, or one film, closely.

    viewer   every picture and film of a page, in page order, in a dark room of its own. The tile itself grows from its place to its large size and goes back
             into the page where it is shown then; what the page crops opens while it grows, nothing jumps.
    player   one quiet row of words for every film: complete films in the page, loops and the film of the opening in the viewer.

  Only transform and opacity move. Every movement is worked out beforehand and handed to the compositor as keyframes, so nothing the page does can make it stutter;
  one that is interrupted goes on from where it is with the speed it has (critically damped). Films are moved, not copied: the same <video>, with its time, its sound
  and what it has loaded, is in the page or in the viewer.
  From app.js: SITE.lenis (the smooth scrolling). On document: "sound:claim" — one thing is heard at a time.
  From the page: data-full on an <img> = its best file · data-full on a <video> = a complete film · data-len on a <video> = its length ("2:44" or seconds) · data-silent = nothing can be heard in it
  · data-m on a complete film = its light file
*/
(() => {
"use strict";
const S = window.SITE || {}, D = document, H = D.documentElement, main = D.querySelector("main"), intro = D.querySelector(".p-intro");
if (!main || !intro) return;
// every word is in the language of the page: one sees what a screen reader hears. Single words come through tr (app.js, scripts/english.py), what is made of numbers stands here
const tr = window.tr, en = /^en/.test(H.lang), film = tr("영상"), span = t => (t >= 60 ? `${t / 60 | 0}${en ? " min" : "분"} ` : "") + `${t % 60 | 0}${en ? " s" : "초"}`, of = (t, d) => `${span(t)}${en ? " of " : ", 전체 "}${span(d)}`, nth = (i, n) => en ? `${i} of ${n}` : `${n}개 중 ${i}번째`;

const still = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)");
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), n3 = x => +x.toFixed(3), quiet = p => { if (p && p.catch) p.catch(() => {}); return p; }, wait = ms => new Promise(y => setTimeout(y, ms));
const el = (tag, cls, up, html) => { const e = D.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (up) up.appendChild(e); return e; };
const put = (n, up, next = null) => { if (up.moveBefore && n.isConnected && up.isConnected) try { return up.moveBefore(n, next); } catch (e) {} up.insertBefore(n, next); };      // within one task a film does not notice that it was moved
const fs = () => D.fullscreenElement || D.webkitFullscreenElement || null;
// the place one comes back to is marked only for those who set out from it by keyboard (an Escape after a click does not count)
let keyed = false; const rest = e => { if (!keyed) { e.classList.add("unmarked"); e.addEventListener("blur", () => e.classList.remove("unmarked"), { once: true }); } e.focus({ preventScroll: true, focusVisible: keyed }); };
const claim = v => D.dispatchEvent(new CustomEvent("sound:claim", { detail: v }));

/* ───────── movement ───────── */
const calm = (() => { const X = [.36, .16], Y = [.02, 1], b = (p, u) => 3 * u * (1 - u) * (1 - u) * p[0] + 3 * u * u * (1 - u) * p[1] + u * u * u;      // --calm of style.css: leaves rest softly, settles for a long time
  return t => { let a = 0, c = 1; for (let i = 0; i < 22; i++) { const u = (a + c) / 2; b(X, u) < t ? a = u : c = u; } return b(Y, (a + c) / 2); }; })();
// one movement of several numbers, drawn by paint(numbers) → [[element, style], …]. From rest it follows the site's easing; with a speed (o.v, per ms) it is a critically damped spring
function motion(from, to, paint, o) {
  const T = o.T, w = (o.w || 9) / 1000, n = Math.round(T / 16), K = new Map();
  const f = o.v ? t => to.map((b, i) => { const a = from[i] - b; return b + (a + (o.v[i] + w * a) * t) * Math.exp(-w * t); }) : t => { const p = calm(t / T); return to.map((b, i) => from[i] + (b - from[i]) * p); };
  for (let i = 0; i <= n; i++) for (const [e, st] of paint(i < n ? f(i * T / n) : to)) { K.has(e) || K.set(e, []); K.get(e).push(st); }
  const A = [...K].map(([e, k]) => e.animate(k, { duration: T, fill: "both" })), lay = q => { for (const [e, st] of paint(q)) Object.assign(e.style, st); A.forEach(a => a.cancel()); };
  const me = { over: false,
    now() { const t = clamp(+A[0].currentTime || 0, 0, T), q = f(t), r = f(t + 4); return [q, r.map((x, i) => t >= T ? 0 : (x - q[i]) / 4)]; },
    stop() { const q = me.now(); if (!me.over) { me.over = true; lay(q[0]); } return q; },
    end() { if (me.over) return; me.over = true; lay(to); if (o.done) o.done(); } };
  A[0].finished.then(me.end, () => {});
  return me;
}

/* ───────── what there is to see ───────── */
const items = [...D.querySelectorAll(".p-frame, .grp .g, .grp .t-loop, .grp .t-film")].map(fig => ({ fig, vid: fig.querySelector("video"), im: fig.querySelector("img:not(.w-first)"), hero: fig.matches(".p-frame"), whole: fig.matches(".t-film") })).filter(it => it.vid || it.im);
const place = it => { for (let g = it.fig.closest(".grp"); g; g = g.previousElementSibling) { const h = g.matches(".grp") && g.querySelector("h2"); if (h) return h.textContent.trim(); } return D.querySelector("h1").textContent.trim(); };      // the chapter it stands in, else the work
const said = it => { const a = it.vid && it.vid.getAttribute("aria-label"); return it.vid ? a && /[^\w-]/.test(a) ? a : `${place(it)} ${film}` : it.im.alt || place(it); };      // a bare file name says nothing
const and = (a, b) => a + (/[.!?]$/.test(a) ? " " : ", ") + b;
const held = it => it.at || (it.at = getComputedStyle(it.im || it.vid).objectPosition.split(" ").map(x => (parseFloat(x) || 0) / 100));      // which part a cropped tile keeps in view
const size = it => {      // in its own pixels
  const v = it.vid, m = v || it.im; if (v ? v.videoWidth : m.naturalWidth && !m.getAttribute("width")) return v ? [v.videoWidth, v.videoHeight] : [m.naturalWidth, m.naturalHeight];
  if (!v && m.getAttribute("width")) return [+m.getAttribute("width"), +m.getAttribute("height")];
  const [a, b] = (it.hero ? intro.style.getPropertyValue("--wr") : it.fig.style.getPropertyValue("--r")).split("/").map(Number); return [1920, 1920 * (b || 1) / (a || 16 / 9)]; };

/* ───────── a film ───────── */
const clock = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, "0")}`, secs = s => String(s || "").split(":").reduce((a, x) => a * 60 + (parseFloat(x) || 0), 0);
const fades = new WeakMap(), sound = (v, on) => {      // it comes and goes softly (a phone keeps its own loudness: there it is simply on or off)
  cancelAnimationFrame(fades.get(v)); if (on) { if (v.muted) { v.volume = 0; v.muted = false; } claim(v); }
  const a = Math.sqrt(v.volume), b = on ? 1 : 0, t0 = performance.now(), T = on ? 900 : 400, step = t => { const k = clamp((t - t0) / T, 0, 1); v.volume = (a + (b - a) * k) ** 2; if (k < 1) fades.set(v, requestAnimationFrame(step)); else if (!on) v.muted = true; };
  fades.set(v, requestAnimationFrame(step)); };

function player(it) {      // the film, its still and its mark while it waits, one row of words: the time · the line · sound · full screen
  const v = it.vid, whole = it.whole, own = it.hero && !still && intro.querySelector(".reel-sound"), silent = v.hasAttribute("data-silent"), p = el("div", whole ? "pl" : "pl on"); p.tabIndex = -1; p.setAttribute("role", "group"); p.setAttribute("aria-label", film);
  let on = !whole, loud = whole, len = secs(v.dataset.len), to = null, drag = false, was = false, raf = 0, zz = 0, late = 0, tries = 0;
  const face = (b, t) => { if (b.textContent !== t) b.textContent = t; };
  const button = (c, fn) => { const b = el("button", c, row); b.type = "button"; b.addEventListener("click", () => { fn(); wake(); }); return b; };
  const go = whole ? el("button", "pl-go", p) : null, time = go && el("span", "pl-len", go); if (go) go.type = "button";
  const row = el("div", "pl-row", p), play = button("pl-b pl-play", () => toggle()), now = el("span", "pl-t", row), line = el("div", "pl-line", row, '<i></i><span class="pl-at"><b></b></span>'), snd = button("pl-b", () => hear()), big = button("pl-b", () => large()), at = line.querySelector("b");
  now.setAttribute("aria-hidden", "true"); line.tabIndex = 0; line.setAttribute("role", "slider"); line.setAttribute("aria-label", tr("재생 위치")); line.setAttribute("aria-valuemin", 0);

  const dur = () => isFinite(v.duration) && v.duration || len, running = () => drag ? was : !v.paused;
  const heard = () => own ? own.dataset.on === "true" : loud;
  const look = () => { face(play, running() ? tr("멈춤") : tr("재생")); face(snd, heard() ? tr("소리 끄기") : tr("소리 켜기")); face(big, fs() === p ? tr("전체 화면 끝내기") : tr("전체 화면"));
    p.classList.toggle("rest", !running()); };
  // does it sound? a film says so (data-silent) or it is known once some of it has been decoded; what cannot be heard has no button, and a loop gets it only once it is known to sound
  const voice = () => { if (silent || v.readyState < 1) return; const y = v.audioTracks ? v.audioTracks.length > 0 : "mozHasAudio" in v ? v.mozHasAudio : v.webkitAudioDecodedByteCount > 0 ? true : "webkitAudioDecodedByteCount" in v && v.readyState > 2 && v.currentTime > .4 ? false : null; if (y != null) snd.hidden = !y; };
  const draw = () => { const d = dur(), t = to != null ? to : v.currentTime, x = clock(t + .01) + (len ? ` / ${clock(len)}` : ""); line.style.setProperty("--p", d ? n3(clamp(t / d, 0, 1)) : 0); if (now.textContent !== x) now.textContent = x; };
  const tell = () => { const t = to != null ? to : v.currentTime; line.setAttribute("aria-valuemax", Math.round(dur())); line.setAttribute("aria-valuenow", Math.floor(t + .01)); line.setAttribute("aria-valuetext", of(t, Math.round(dur()))); };
  const beat = () => { raf = 0; draw(); if (!v.paused && p.isConnected && (p.matches(".awake") || innerWidth <= 600)) raf = requestAnimationFrame(beat); };
  const sleep = () => { if (!drag) p.classList.remove("awake"); }, wake = ms => { if (!on) return; p.classList.add("awake"); if (!raf) beat(); clearTimeout(zz); zz = setTimeout(sleep, ms || 1800); };
  const known = () => { len = Math.round(dur()); draw(); if (go) { time.textContent = len ? clock(len) : ""; go.setAttribute("aria-label", and(said(it), tr("재생") + (len ? `, ${span(len)}` : ""))); } if (it.known) it.known(); };
  const slow = y => { clearTimeout(late); if (y) late = setTimeout(() => p.classList.add("wait"), 300); else p.classList.remove("wait"); };

  function start() {
    if (on) return quiet(v.play()); on = true; const c = navigator.connection; if (v.dataset.m && !v.readyState && c && (c.saveData || /2g|3g/.test(c.effectiveType))) v.src = v.dataset.m;      // a slow line takes the light file
    if (v.poster && !p.querySelector(".pl-still")) { const i = new Image(); i.className = "pl-still in"; i.alt = ""; i.src = v.poster; p.insertBefore(i, go || row); }      // the still is a picture from the middle: it goes out softly over the beginning
    v.muted = !loud; v.volume = 1; p.classList.add("on"); if (D.activeElement === go) play.focus({ preventScroll: true });
    const r = v.play(); look(); wake(3000); if (v.readyState < 3) slow(true); if (r) r.catch(e => { if (e.name === "NotAllowedError") { on = false; p.classList.remove("on", "awake"); slow(false); } });
  }
  function toggle() { v.paused ? start() : v.pause(); }
  function hear() { if (own) { own.click(); setTimeout(look); } else { loud = !loud; if (on) sound(v, loud); look(); } }
  function large() {      // only the film and its row; an iPhone knows full screen only for the film itself, in the phone's own player
    if (fs()) return quiet((D.exitFullscreen || D.webkitExitFullscreen).call(D)); if (!on) start(); const ask = p.requestFullscreen || p.webkitRequestFullscreen;
    if (ask) { const r = ask.call(p, { navigationUI: "hide" }), [a, b] = size(it); if (r) r.then(() => { if (coarse.matches && a > b && screen.orientation && screen.orientation.lock) quiet(screen.orientation.lock("landscape")); }, () => {}); }
    else if (v.webkitEnterFullscreen && v.readyState) v.webkitEnterFullscreen();
  }
  if (!p.requestFullscreen && !p.webkitRequestFullscreen && !v.webkitEnterFullscreen) big.hidden = true;
  function seek(t) { to = clamp(t, 0, Math.max(0, dur() - .1)); draw(); tell(); if (!v.seeking) v.currentTime = to; }

  // the line: drawn as a hair, held by a whole thumb. The film follows while it is dragged
  const spot = e => { const r = line.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1); line.style.setProperty("--a", n3(x)); at.textContent = clock(x * dur()); return x * dur(); };
  // A thumb may only be on its way down the page: it takes the line once it moves sideways, or touches it and lets go, and never before the film has been started
  let thumb = null; const take = e => { thumb = null; line.setPointerCapture(e.pointerId); was = !v.paused; drag = true; v.pause(); p.classList.add("drag"); seek(spot(e)); };
  line.addEventListener("pointerdown", e => { if (e.button) return; if (e.pointerType === "touch") { thumb = on ? [e.clientX, e.clientY] : null; return; } e.preventDefault(); if (!on) start(); line.focus({ preventScroll: true }); take(e); });
  line.addEventListener("pointermove", e => { if (thumb && Math.abs(e.clientX - thumb[0]) > 7) take(e); if (e.pointerType === "touch" && !drag) return; const t = spot(e); if (drag) seek(t); });
  for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) line.addEventListener(k, e => { if (e.target !== line && k === "lostpointercapture") return; if (thumb && k === "pointerup") { thumb = null; seek(spot(e)); wake(); } else if (k !== "lostpointercapture") thumb = null; if (!drag) return; drag = false; if (!v.seeking) to = null; p.classList.remove("drag"); if (was) quiet(v.play()); look(); wake(); });
  line.addEventListener("focus", tell);

  p.addEventListener("pointermove", e => { if (e.pointerType !== "touch") wake(); }); p.addEventListener("pointerleave", e => { if (e.pointerType !== "touch" && !drag) { clearTimeout(zz); zz = setTimeout(sleep, 500); } }); p.addEventListener("focusin", () => wake());
  p.addEventListener("click", e => { if (!on || e.target.closest(".pl-row, .pl-go")) return; toggle(); wake(); });
  if (go) go.addEventListener("click", start);
  function keys(e, inside) {      // inside: in the viewer the arrows turn the page, unless the row itself has the focus
    if (!on || e.metaKey || e.ctrlKey || e.altKey) return false; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, onLine = e.target === line, mine = !inside || row.contains(e.target) || fs() === p;
    if (k === " " && e.target.closest("button")) return false;
    if (k === " " || k === "k") { if (!e.repeat) toggle(); } else if (k === "m") hear(); else if (k === "f") large();
    else if (mine && (k === "ArrowLeft" || k === "ArrowRight") || onLine && (k === "ArrowUp" || k === "ArrowDown")) seek((to != null ? to : v.currentTime) + (k === "ArrowRight" || k === "ArrowUp" ? 5 : -5));
    else if (onLine && (k === "Home" || k === "End")) seek(k === "Home" ? 0 : dur()); else return false;
    e.preventDefault(); look(); wake(); return true;
  }
  if (whole) p.addEventListener("keydown", e => { if (it.fig.contains(p) || fs() === p) keys(e); });

  v.addEventListener("seeked", () => { if (to != null && Math.abs(v.currentTime - to) > .15) v.currentTime = to; else if (!drag) to = null; draw(); });
  v.addEventListener("timeupdate", () => { if (!raf) draw(); if (D.activeElement !== line || v.currentTime % 10 < .3) tell(); voice(); });      // a reader is told the time now and then, not every second
  for (const k of ["loadedmetadata", "durationchange"]) v.addEventListener(k, known);
  v.addEventListener("play", () => { look(); if (whole && !v.muted) claim(v); wake(); }); v.addEventListener("pause", () => { if (!drag) look(); slow(false); }); v.addEventListener("volumechange", look);
  v.addEventListener("waiting", () => slow(true)); for (const k of ["playing", "canplay", "seeked", "ended"]) v.addEventListener(k, () => slow(false));
  D.addEventListener("fullscreenchange", look); D.addEventListener("webkitfullscreenchange", look);
  D.addEventListener("sound:claim", e => { if (own || e.detail === v || v.paused || v.muted) return; if (whole) v.pause(); else if (loud) { loud = false; sound(v, false); look(); } });
  // the still lies over the film while it rests: it comes back softly at the end, and lets the first moving frame through
  const cover = () => { if (p.querySelector(".pl-still") || !v.poster) return wait(0); const i = new Image(); i.className = "pl-still"; i.alt = ""; i.src = v.poster; p.insertBefore(i, go || row); return Promise.race([i.decode().catch(() => {}), wait(1500)]).then(() => { void i.offsetWidth; i.classList.add("in"); return wait(900); }); };
  v.addEventListener("playing", () => { const i = p.querySelector(".pl-still"); if (!i || !on) return; const off = () => { i.classList.remove("in"); setTimeout(() => i.remove(), 700); }; v.requestVideoFrameCallback ? v.requestVideoFrameCallback(off) : off(); });
  v.addEventListener("ended", () => { if (!whole) return; const here = row.contains(D.activeElement); on = false; p.classList.remove("on", "awake"); if (here) go.focus({ preventScroll: true }); cover().then(() => { if (!on) { v.currentTime = 0; draw(); } }); });
  // a film that cannot be had is tried once more, then it stays a still: nothing broken is offered
  const lost = () => { if (!v.error && v.networkState !== 3 || !on && whole) return; if (tries++ < 1) { const t = v.currentTime; setTimeout(() => { v.load(); if (t) v.currentTime = t; if (on) quiet(v.play()); }, 1200); return; } on = false; slow(false); p.classList.remove("on", "awake"); p.classList.add("out"); cover(); };
  v.addEventListener("error", () => setTimeout(lost, 60), true);      // with several files to choose from, one that fails only means that the next is tried
  if (whole) {
    new IntersectionObserver(es => { if (!es[es.length - 1].isIntersecting && !v.paused && fs() !== p) v.pause(); }).observe(v);
    const near = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; near.disconnect(); if (!len && v.preload === "none" && !v.readyState) v.preload = "metadata"; }, { rootMargin: "600px 0px" }); near.observe(v);
  }
  snd.hidden = silent || !(whole || own); look(); known(); voice(); draw(); tell();
  return { el: p, keys, start, wake, look, focus: () => rest(on ? play : go || play), hush() { if (own) claim(null); else if (loud && !whole) { loud = false; sound(v, false); look(); } } };
}

/* ───────── the viewer ───────── */
const v = el("div", "v"); v.hidden = true; v.tabIndex = -1; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", tr("크게 보기")); v.setAttribute("aria-describedby", "v-say");
const knob = (c, t, fn) => { const b = el("button", c + " v-u", v); b.type = "button"; b.textContent = t; b.addEventListener("click", fn); return b; };
const ground = el("div", "v-bg", v), bx = knob("v-x", tr("닫기"), () => close()), strip = el("div", "v-in", v), bp = knob("v-p", tr("이전"), () => step(-1)), num = el("span", "v-n v-u", v), bn = knob("v-q", tr("다음"), () => step(1)), say = el("p", "sr-only", v); say.id = "v-say"; say.setAttribute("aria-live", "polite"); num.setAttribute("aria-hidden", "true");
D.body.appendChild(v); if (items.length < 2) bp.hidden = bn.hidden = num.hidden = true;

let state = "", cur = 0, pos = 0, run = null, mode = "", first = 0, then = null, y0 = 0, parked = false, tapped = 0, single = 0, away = [], wish = null, t0 = 0, vw = 0, vh = 0, off = false;      // state: "" shut · in · on · out
const up = new Map(), sorted = () => [...up.values()], here = () => up.get(cur), pose0 = s => [s.L.x, s.L.y, s.L.w, s.L.x, s.L.y, s.L.x + s.L.w, s.L.y + s.L.h, 1, 0], deep = s => s.q[2] > s.L.w * 1.02;
const uncut = s => { s.cut = false; s.f.classList.remove("cut"); };
const free = (s, x, y, w, dark = 1) => [x, y, w, x, y, x + w, y + w * s.L.h / s.L.w, dark, 0];      // the uncut picture somewhere on the screen

// how a picture stands: q = [left, top, width of the whole picture; left, top, right, bottom of the part one sees; how dark the room is; the dusk over it].
// The cut is made by two boxes that move against what they hold, so that it, too, is only transforms
const pose = s => q => {
  const L = s.L, k = q[2] / L.w, l = (q[3] - q[0]) / k, t = (q[4] - q[1]) / k, r = L.w - (q[5] - q[0]) / k, b = L.h - (q[6] - q[1]) / k, m = (e, x, y) => [e, { transform: `translate(${n3(x)}px, ${n3(y)}px)` }];
  const o = [[s.f, { transform: `translate(${n3(q[0] - L.x)}px, ${n3(q[1] - L.y)}px) scale(${+k.toFixed(6)})` }], [ground, { opacity: n3(clamp(q[7], 0, 1) ** .8) }]];
  if (s.cut) o.push(m(s.c[0], l, t), m(s.c[1], -l, -t), m(s.c[2], -r, -b), m(s.c[3], r, b)); if (s.dusk) o.push([s.dusk, { opacity: n3(q[8]) }]); if (s.edge) o.push([s.edge, { opacity: n3(clamp(q[7], 0, 1)) }]); if (s.over) o.push([s.over, { opacity: n3(clamp(1 - q[7] * 3.2, 0, 1)) }]);
  return o; };
const stand = (s, q) => { s.q = q; for (const [e, st] of pose(s)(q)) Object.assign(e.style, st); };
const halt = s => { if (!s.m) return [s.q, s.q.map(() => 0)]; const r = s.m.stop(); s.m = null; s.q = r[0]; return r; };
const fly = (s, q, o) => { const from = halt(s)[0]; s.m = motion(from, q, pose(s), { ...o, done() { s.m = null; s.q = q; if (o.done) o.done(); } }); };

function measure(s) {      // as large as the window allows (its padding is the margin, style.css), up to 1242 px; never beyond its own pixels by more than a little, nor smaller than in the page
  const it = s.it, cs = getComputedStyle(v), m = k => parseFloat(cs["padding" + k]), aw = v.clientWidth - m("Left") - m("Right"), ah = v.clientHeight - m("Top") - m("Bottom"), [nw, nh] = size(it), r = nw / nh, f = it.fig;
  let w = Math.min(aw, vw > 600 ? 1242 : aw, (ah - (it.vid && vw <= 600 ? 44 : 0)) * r, Math.max(Math.min(nw, nw * (vw <= 600 ? 2 : it.vid ? 1.5 : 1.3) / (window.devicePixelRatio || 1)), f.offsetWidth, it.whole ? 0 : f.offsetHeight * r)); if (it.hero && intro.matches(".whole:not(.fit)")) w = Math.min(w, f.offsetWidth * 1.2);      // Sherlock Holo is a small window one looks into: it stays small
  w = Math.round(w); const h = Math.round(w / r); s.L = { x: Math.round(m("Left") + (aw - w) / 2), y: Math.round(m("Top") + (ah - h) / 2), w, h };
  Object.assign(s.f.style, { left: s.L.x + "px", top: s.L.y + "px", width: w + "px", height: h + "px" }); stand(s, pose0(s));
}
function there(s) {      // how the tile stands in the page at this moment
  const it = s.it, b = it.fig.getBoundingClientRect(), i = it.hero ? intro.getBoundingClientRect() : b, r = s.L.w / s.L.h, [ox, oy] = held(it);
  const w = it.whole ? Math.min(b.width, b.height * r) : Math.max(b.width, b.height * r), h = w / r, x = b.left + (b.width - w) * ox, y = b.top + (b.height - h) * oy;
  const q = [x, y, w, Math.max(b.left, x), Math.max(b.top, y, i.top), Math.min(b.right, x + w), Math.min(b.bottom, y + h, i.bottom), 0, it.hero && !still ? +getComputedStyle(intro.querySelector(".w"), "::after").opacity || 0 : 0];
  s.f.classList.toggle("cut", s.cut = q[3] - x > .4 || q[4] - y > .4 || x + w - q[5] > .4 || y + h - q[6] > .4); return q; }

function slide(i) {
  if (up.has(i)) return up.get(i); const it = items[i], s = { i, it, c: [], m: null }; up.set(i, s); held(it);
  s.el = el("div", "v-s", strip); s.f = el("div", "v-f", s.el); let b = s.f; for (const k of ["v-c", "v-i", "v-c", "v-i"]) s.c.push(b = el("div", k, b)); s.in = b;
  const shot = (src, c, alt) => { const x = new Image(); x.decoding = "sync"; x.className = c; x.alt = alt; x.src = src; b.appendChild(x); return x; };
  if (!it.vid) {      // what the page shows is there at once, the best file comes over it as soon as it is ready
    const m = it.im, near = m.complete && m.naturalWidth ? m.currentSrc || m.src : "", best = m.dataset.full ? new URL(m.dataset.full, D.baseURI).href : m.currentSrc || m.src;
    if (near) s.small = shot(near, "", near === best ? said(it) : ""); if (best !== near) { if (!near) s.f.classList.add("wait"); const x = shot(best, "v-big", said(it)), ok = () => { x.classList.add("on"); s.f.classList.remove("wait"); }, page = m.currentSrc || m.src;
      x.decode().then(ok, () => { if (near) { x.remove(); s.f.classList.remove("wait"); } else if (page && page !== best) { x.src = page; x.decode().then(ok, () => s.f.classList.remove("wait")); } else s.f.classList.remove("wait"); }); }
  } else if (it.hero && it.im) shot(it.im.currentSrc || it.im.src, "", "");      // under the film, should it have no frame yet
  if (it.hero) s.dusk = el("div", "v-d", b); if (it.fig.matches(".edge")) s.edge = el("div", "v-e", b);
  measure(s); return s;
}
function take(s) {      // the film leaves the page for the viewer
  const it = s.it; if (!it.vid || s.has) return; s.has = true; it.pl = it.pl || player(it); it.known = () => { if (s.has && !s.m && state !== "out") measure(s); };
  if (it.whole) put(it.pl.el, s.in, s.dusk || null); else { s.in.insertBefore(it.pl.el, s.dusk || null); it.next = it.vid.nextSibling; put(it.vid, it.pl.el, it.pl.el.firstChild); }
}
function give(s) { const it = s.it; it.fig.classList.remove("v-out"); if (!s.has) return; s.has = false; it.known = null; if (it.whole) put(it.pl.el, it.fig); else put(it.vid, it.fig, it.next); }
const drop = s => { halt(s); give(s); s.el.remove(); if (up.get(s.i) === s) up.delete(s.i); };

// behind: nothing can be reached and nothing moves. Once the room is dark the page is put aside, so that its scenes and films rest as if one had scrolled past them
const park = y => { if (y !== parked) { parked = y; main.style.transform = y ? "translateX(-400vw)" : ""; } };
let aside = 0; addEventListener("resize", () => {      // while the window changes the page is back on its place, unseen: its scripts measure where things stand
  if (!parked && !aside) return; park(false); clearTimeout(aside); aside = setTimeout(() => { aside = 0; if (state === "on" && !g) park(true); }, 900); });
const loops = items.filter(it => it.vid && it.vid.matches("[data-auto]")), rule = it => { if (still) return; if (!state || state === "out") it.seen ? quiet(it.vid.play()) : it.vid.pause(); };
function behind(y) {
  if (!y) { away.forEach(n => { n.inert = false; }); away = []; if (S.lenis) S.lenis.start(); return; }
  away = [...D.body.children].filter(n => n !== v && !n.inert && !/^(SCRIPT|STYLE|LINK)$/.test(n.tagName)); away.forEach(n => { n.inert = true; }); if (S.lenis) S.lenis.stop();
  const x = items[cur].vid; loops.forEach(l => { if (l.vid !== x) l.vid.pause(); }); if (!x || x.muted) claim(x);      // whatever sounds in the page falls silent
}
const scrollY_ = y => S.lenis ? S.lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo({ top: y, behavior: "instant" });
function aim(it) {      // the page follows unseen: the tile that is looked at now is there when one comes back
  const r = it.fig.getBoundingClientRect(), h = innerHeight, seen = Math.min(r.bottom, h) - Math.max(r.top, 0); it.fig.classList.remove("rv");
  if (seen < Math.min(r.height, h) * (it === items[first] ? .02 : .95)) scrollY_(it.hero ? 0 : Math.max(0, scrollY + r.top - (h - r.height) / 2)); }

// the back gesture leaves the viewer, not the page
let noted = false, going = false;
if (history.state && history.state.view) { const { view, ...rest } = history.state; history.replaceState(rest, ""); history.scrollRestoration = "auto"; }      // loaded again while something was large
const note = () => { if (noted || going) return; try { history.scrollRestoration = "manual"; history.pushState({ ...(history.state || {}), view: 1 }, ""); noted = true; } catch (e) {} };
const ours = () => setTimeout(() => { if (!noted && !going) history.scrollRestoration = "auto"; }, 600);      // not at once: the browser would take the page back to where it stood when the first picture was opened
addEventListener("popstate", e => { if (going) { going = noted = false; if (state === "in" || state === "on") note(); else ours(); } else if (noted) { noted = false; ours(); if (state === "in" || state === "on") close(null, e.hasUAVisualTransition); } });

function tellAll() { num.textContent = `${cur + 1} / ${items.length}`; say.textContent = and(said(items[cur]), nth(cur + 1, items.length)); bp.setAttribute("aria-disabled", String(!cur)); bn.setAttribute("aria-disabled", String(cur === items.length - 1)); }
function begin(s, asked) { const it = s.it; if (!it.vid) return; if (!it.whole && (!still || asked)) quiet(it.vid.play()); it.pl.look(); it.pl.wake(2600); }

function open(i, k) {
  if (state === "out") { if (i !== cur) { then = () => open(i, k); return; } then = null; }      // one that is on its way back arrives first; the same one turns round
  else if (state) return; keyed = !!k; const it = items[i], again = state === "out", s = again ? here() : (cur = pos = first = i, off = false, v.hidden = false, vw = v.clientWidth, vh = v.clientHeight, slide(i)); state = "in"; t0 = performance.now(); wish = null; v.inert = false; v.style.pointerEvents = ""; v.classList.add("fly");
  y0 = scrollY; strip.style.transform = ""; it.fig.classList.remove("rv"); mode = "drift"; s.el.inert = false;
  H.classList.add("viewing"); v.classList.add("on"); tellAll(); behind(true); note(); v.focus({ preventScroll: true });
  const landed = () => { if (state !== "in") return; state = "on"; v.classList.remove("fly"); uncut(s); park(true); if (wish != null && wish !== cur) { const n = wish; wish = null; return turn(n, "drift"); } setTimeout(() => { if (state === "on" && !run) around(); }, 60); }, large = pose0(s);
  if (again) { s.el.style.opacity = ""; const [q, u] = halt(s); s.q = q; return fly(s, large, { v: u, T: 1100, done: landed }); }
  if (still) { off = true; take(s); it.fig.classList.add("v-out"); begin(s, true); ground.style.opacity = 1; v.animate([{ opacity: 0 }, { opacity: 1 }], 260).finished.then(landed, () => {}); return; }
  const q = there(s); if (it.hero) over(s); s.el.style.visibility = "hidden"; ground.style.opacity = 0;
  const leave = () => { if (state !== "in" || s.m || up.get(i) !== s) return; off = true; s.el.style.visibility = ""; take(s); it.fig.classList.add("v-out"); begin(s); stand(s, q); fly(s, large, { T: 700, done: landed }); };
  s.small ? Promise.race([s.small.decode().catch(() => {}), wait(140)]).then(leave) : leave();
}
// what lies over the picture in the page (its name, the sound, the shade under them) goes with the light and comes back with it
function over(s) { const r = intro.getBoundingClientRect(), o = s.over = el("div", "v-o", s.el); o.setAttribute("aria-hidden", "true"); o.style.cssText = `top:${r.top}px;height:${r.height}px`; for (const n of intro.querySelectorAll(".p-frame-meta, .reel-sound")) { const c = o.appendChild(n.cloneNode(true)); c.tabIndex = -1; c.style.animation = "none"; c.style.opacity = 1; } }

const shut = () => { H.classList.remove("viewing"); v.classList.remove("on", "deep", "asked"); behind(false); if (noted && !going) { going = true; history.back(); } else if (!noted) ours(); };      // the page is reachable again, the back gesture leaves the page
function close(u, now) {
  if (!state || state === "out") return; const s = here(), it = s.it; if (!off) { state = ""; drop(s); shut(); v.hidden = true; rest(it.fig); return; }      // it had not even set out
  state = "out"; clearTimeout(single); then = null; v.classList.add("fly"); v.style.pointerEvents = "none"; const moving = !!s.m, [q, w] = halt(s), fast = moving || u;
  let shift = 0; if (run) { shift = new DOMMatrix(getComputedStyle(s.el).transform).m41; run.stop(); run = null; s.el.style.transform = ""; s.el.style.opacity = ""; }
  for (const o of sorted()) if (o !== s) drop(o);
  if (fs()) quiet((D.exitFullscreen || D.webkitExitFullscreen).call(D));
  park(false); aim(it); shut(); v.inert = true; if (!it.whole) rest(it.fig); if (it.pl) { if (!it.hero || still) it.pl.hush(); /* the opening film has its button in the page as well: what one hears goes on */ if (it.whole || still) it.vid.pause(); }
  const back = () => {      // it lies exactly on its place: the page's own picture takes over
    if (up.get(cur) !== s) return; up.delete(s.i); state = ""; const im = it.vid ? null : it.im; if (it.whole) { give(s); it.pl.focus(); } else if (it.vid) give(s);
    v.classList.remove("fly"); const gone = () => { it.fig.classList.remove("v-out"); const a = s.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: im ? 180 : 1, fill: "forwards" }); a.finished.then(() => { s.el.remove(); if (!state) { v.hidden = true; strip.style.transform = ""; } }, () => {}); };
    im && !(im.complete && im.naturalWidth) ? Promise.race([im.decode().catch(() => {}), wait(3000)]).then(gone) : gone();
    loops.forEach(rule); if (then) { const f = then; then = null; f(); } };
  y0 = scrollY; if (now) { stand(s, there(s)); return back(); }
  if (still) { v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" }).finished.then(a => { back(); s.el.remove(); v.hidden = !state; a.cancel(); }, back); return; }
  if (shift) { q[0] += shift; q[3] += shift; q[5] += shift; } stand(s, q); const to = there(s); if (it.hero) { if (!s.over) over(s); } s.f.style.willChange = "";
  // with a speed of its own (thrown, or turned round on the way) it goes on with it, but never past its place
  const sp = fast ? to.map((b, i) => { const a = b - q[i], x = u ? u[i] : w[i]; return a * x > 0 ? Math.sign(x) * Math.min(Math.abs(x), .009 * Math.abs(a)) : clamp(x, -1.2, 1.2); }) : null;
  fly(s, to, { T: sp ? 1100 : 500, v: sp, done: back });
}
addEventListener("scroll", () => { if (state === "out" || !state && !v.hidden) strip.style.transform = `translateY(${y0 - scrollY}px)`; }, { passive: true });      // one may scroll on at once: what is on its way back keeps to its place in the page

/* ───────── from one to the next ───────── */
const wide = () => v.clientWidth + 40, posNow = () => run ? run.now()[0][0] : pos;
// under the finger the pictures lie side by side; called by a key or a word, one dissolves into the next with a small step aside
const lay = s => p => { const d = s.i - p; return [s.el, mode === "strip" ? { transform: `translateX(${n3(d * wide())}px)`, opacity: 1 } : { transform: `translateX(${still ? 0 : n3(d * v.clientWidth * .035)}px)`, opacity: n3(clamp(1 - Math.abs(d), 0, 1)) }]; };
const show = p => { pos = p; for (const s of sorted()) { s.el.style.visibility = Math.abs(s.i - p) < 1 ? "" : "hidden"; Object.assign(s.el.style, lay(s)(p)[1]); } };
function around() {      // the neighbours are fetched and wait beside it
  for (const s of sorted()) if (Math.abs(s.i - cur) > 1) drop(s); for (const i of [cur + 1, cur - 1]) if (items[i]) { const s = slide(i); s.el.inert = true; take(s); if (s.it.whole && s.it.vid.preload === "none") s.it.vid.preload = "metadata"; } show(cur); }
function turn(n, how, speed) {
  n = clamp(n, 0, items.length - 1); const [[p], [w]] = run ? run.stop() : [[pos], [0]]; run = null; mode = how; if (n !== cur) { const o = here(); if (o.it.vid) { o.it.pl.hush(); const x = o.it.vid; if (o.it.hero && !x.muted) setTimeout(() => { if (cur !== o.i) x.pause(); }, 480); else x.pause(); } o.it.fig.classList.remove("v-out"); }
    const changed = n !== cur; cur = n; for (let i = Math.max(0, Math.floor(Math.min(p, n))); i <= Math.ceil(Math.max(p, n)); i++) if (items[i]) take(slide(i));
  for (const s of sorted()) { s.el.inert = s.i !== cur; s.el.style.visibility = ""; }
  if (changed) { tellAll(); begin(here()); v.classList.remove("deep", "asked"); if (D.activeElement !== v && !(D.activeElement && D.activeElement.closest(".v-u"))) v.focus({ preventScroll: true }); }
  const L = sorted(), to = [n]; run = motion([p], to, ([x]) => L.map(s => lay(s)(x)), { v: [speed != null ? speed : w], w: how === "strip" ? 11 : 9, T: 950, done() { run = null; pos = n; settle(); } });
}
const settle = () => { for (const s of sorted()) if (s.i !== cur && deep(s)) stand(s, pose0(s)); around(); aim(items[cur]); here().it.fig.classList.add("v-out"); };
const go = n => { n = clamp(n, 0, items.length - 1); if (state === "in") wish = n; else if (state === "on" && n !== cur) turn(n, "drift"); }, step = d => { const n = (wish != null && state === "in" ? wish : cur) + d; if (items[n]) go(n); };      // asked for while the first one is still on its way: it lands, then goes on

/* ───────── hands ───────── */
const most = s => Math.max(2.5, size(s.it)[0] * 1.5 / (s.L.w * (window.devicePixelRatio || 1))), near = s => clamp(v.clientHeight / s.L.h, 2, most(s));      // how far one may go in: until its own pixels are used up
const keepIn = (s, x, y, w) => { const h = w * s.L.h / s.L.w, f = (a, n, N) => n > N ? clamp(a, N - n, 0) : (N - n) / 2; return w <= s.L.w * 1.02 ? pose0(s) : free(s, f(x, w, v.clientWidth), f(y, h, v.clientHeight), w); };      // enlarged, it never leaves an edge empty it could fill
const depth = s => { v.classList.toggle("deep", deep(s)); if (!deep(s)) v.classList.remove("asked"); s.f.style.willChange = ""; };
function zoom(s, x, y, z) { const q = halt(s)[0], k = z * s.L.w / q[2], to = keepIn(s, x - (x - q[0]) * k, y - (y - q[1]) * k, z * s.L.w); s.f.style.willChange = "transform"; v.classList.toggle("deep", z > 1.02); fly(s, to, { v: q.map(() => 0), w: 9.5, T: 900, done: () => depth(s) }); }

const pts = new Map(); let g = null;      // what the hand is doing: ? undecided · x to the next · y away · pan · pinch
const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
const trail = (x, y) => { const t = performance.now(); g.tr.push([t, x, y]); while (g.tr.length > 2 && t - g.tr[0][0] > 90) g.tr.shift(); }, speed = () => { const a = g.tr[0], b = g.tr[g.tr.length - 1], t = b[0] - a[0]; return t > 8 && performance.now() - b[0] < 60 ? [(b[1] - a[1]) / t, (b[2] - a[2]) / t] : [0, 0]; };
v.addEventListener("pointerdown", e => {
  if (state !== "on" || e.pointerType === "mouse" || e.target.closest("button:not(.pl-go), .pl-row") || pts.size > 1) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const s = here(); if (pts.size === 2) { if (s.it.vid || g && (g.k === "x" || g.k === "y")) return; const m = mid(); halt(s); s.f.style.willChange = "transform"; g = { k: "pinch", m, q: s.q, tr: [] }; clearTimeout(single); return; }
  g = { k: "?", x: e.clientX, y: e.clientY, tr: [], q: null, p: 0 }; trail(e.clientX, e.clientY);
  if (run) { const caught = mode === "strip"; if (caught) { const p = run.stop()[0][0]; run = null; pos = p; g.k = "x"; g.p = p; } else run.end(); } else if (s.m) { halt(s); if (deep(s)) { g.k = "pan"; g.q = s.q; } }
});
v.addEventListener("pointermove", e => {
  const p = pts.get(e.pointerId); if (!p || !g) return; p.x = e.clientX; p.y = e.clientY; const s = here();
  if (g.k === "pinch") { if (pts.size < 2) return; const m = mid(), a = most(s) * 1.3, k0 = g.q[2] / s.L.w; let k = k0 * m.d / g.m.d; k = k > a ? a * (k / a) ** .3 : k < 1 ? k ** .6 : k; const f = k / k0; stand(s, free(s, m.x - (g.m.x - g.q[0]) * f, m.y - (g.m.y - g.q[1]) * f, k * s.L.w)); g.z = k; v.classList.toggle("deep", k > 1.02); return; }
  const dx = e.clientX - g.x, dy = e.clientY - g.y; trail(e.clientX, e.clientY);
  if (g.k === "?") { if (Math.hypot(dx, dy) < 8) return; clearTimeout(single); g.k = deep(s) ? "pan" : Math.abs(dx) > Math.abs(dy) * 1.1 ? "x" : "y"; g.x = e.clientX; g.y = e.clientY; g.q = halt(s)[0]; g.p = pos; if (g.k !== "x") s.f.style.willChange = "transform"; if (g.k === "x") { mode = "strip"; around(); } if (g.k === "y") { v.classList.remove("on"); park(false); aim(s.it); } return; }
  if (g.k === "x") { let q = g.p - dx / wide(); const a = 0, b = items.length - 1; if (q < a) q = a - (a - q) * .3; if (q > b) q = b + (q - b) * .3; show(clamp(q, cur - 1, cur + 1)); }
  else if (g.k === "y") { const d = dy > 0 ? dy : dy * .3, far = clamp(Math.abs(d) / v.clientHeight, 0, 1), k = 1 - far * .32, w = s.L.w * k; stand(s, free(s, e.clientX - (g.x - s.L.x) * k, g.y + d - (g.y - s.L.y) * k, w, 1 - clamp(far * 1.7, 0, .85))); }
  else if (g.k === "pan") { const t = keepIn(s, g.q[0] + dx, g.q[1] + dy, g.q[2]), soft = (a, b) => b + (a - b) * .3; stand(s, free(s, soft(g.q[0] + dx, t[0]), soft(g.q[1] + dy, t[1]), g.q[2])); }
});
const lift = e => {
  if (!pts.delete(e.pointerId) || !g) return; const s = here();
  if (g.k === "pinch") { if (pts.size) return; const z = s.q[2] / s.L.w; g = null; if (z < .8) return close(s.q.map(() => 0)); const k = clamp(z, 1, most(s)) / z, x = v.clientWidth / 2, y = v.clientHeight / 2; fly(s, keepIn(s, x - (x - s.q[0]) * k, y - (y - s.q[1]) * k, s.q[2] * k), { v: s.q.map(() => 0), T: 900, done: () => depth(s) }); return; }
  if (pts.size) return; const [vx, vy] = speed(), k = g.k, dy = e.clientY - g.y; g = null; if (k === "?" || e.type === "pointercancel" && k === "x") { if (k === "x") turn(cur, "strip", 0); return; }
  if (k === "x") { const d = pos - cur, fast = Math.abs(vx) > .3; turn(cur + (fast ? (vx < 0 ? (d > -.02 ? 1 : 0) : d < .02 ? -1 : 0) : Math.abs(d) * wide() > Math.min(140, wide() * .32) ? Math.sign(d) : 0), "strip", -vx / wide()); }
  else if (k === "y") { if (e.type === "pointerup" && (vy > .3 && dy > 20 || dy > v.clientHeight * .2 && vy > -.2)) return close([vx, vy, 0, vx, vy, vx, vy, 0, 0]); v.classList.add("on"); fly(s, pose0(s), { v: [0, vy, 0, 0, vy, 0, vy, 0, 0], T: 900, done() { if (state === "on") park(true); depth(s); } }); }
  else { const far = 260, to = keepIn(s, s.q[0] + vx * far, s.q[1] + vy * far, s.q[2]); fly(s, to, { v: [vx, vy, 0, vx, vy, vx, vy, 0, 0], w: 7, T: 1200, done: () => depth(s) }); }
};
for (const k of ["pointerup", "pointercancel"]) v.addEventListener(k, lift);
let finger = false; v.addEventListener("pointerdown", e => { finger = e.pointerType === "touch"; }, true);
v.addEventListener("click", e => {      // a mouse goes back with a click anywhere but on a film; a finger beside the picture. Twice on a picture: closer
  if (state !== "on" && state !== "in" || performance.now() - t0 < 350 || e.target.closest("button, .pl")) return; const s = here(); if (!finger) return close(); if (!e.target.closest(".v-f")) return close();
  const t = performance.now(); clearTimeout(single); if (t - tapped < 330 && state === "on") { tapped = 0; return zoom(s, e.clientX, e.clientY, deep(s) ? 1 : near(s)); } tapped = t; if (deep(s)) single = setTimeout(() => v.classList.toggle("asked"), 340); });
let wx = 0, wt = 0, w0 = 0, wd = 0, hold = false, zt = 0;
const closer = (s, x, y, f) => { const q = halt(s)[0], w = clamp(q[2] * f, s.L.w, s.L.w * most(s)), k = w / q[2]; s.f.style.willChange = "transform"; stand(s, keepIn(s, x - (x - q[0]) * k, y - (y - q[1]) * k, w)); v.classList.toggle("deep", deep(s)); clearTimeout(zt); zt = setTimeout(() => depth(s), 200); };
v.addEventListener("wheel", e => {      // two fingers on a trackpad: aside to the next, apart to come closer
  e.preventDefault(); if (state !== "on") return; const s = here(), t = e.timeStamp, a = Math.abs(e.deltaX);
  if (e.ctrlKey) { if (!s.it.vid) closer(s, e.clientX, e.clientY, Math.exp(-e.deltaY * .012)); return; } if (deep(s)) { const q = halt(s)[0]; stand(s, keepIn(s, q[0] - e.deltaX, q[1] - e.deltaY, q[2])); return; }
  if (t - wt > 160 || hold && t - w0 > 260 && a > wd * 1.6 + 8) { wx = 0; hold = false; } wt = t; wd = a; if (hold || a < Math.abs(e.deltaY)) return; wx += e.deltaX; if (Math.abs(wx) > 50) { hold = true; w0 = t; step(Math.sign(wx)); }
}, { passive: false });
v.addEventListener("touchmove", e => { if (e.cancelable && !e.target.closest(".pl-line")) e.preventDefault(); }, { passive: false });
let gz = 1; v.addEventListener("gesturestart", e => { e.preventDefault(); gz = 1; }); v.addEventListener("gesturechange", e => { e.preventDefault(); if (pts.size || state !== "on" || here().it.vid) return; closer(here(), e.clientX, e.clientY, e.scale / gz); gz = e.scale; });

D.addEventListener("keydown", e => {
  if (state !== "in" && state !== "on") return; e.stopPropagation(); const it = items[cur], s = here(), k = e.key; if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (k === "Tab") { keyed = true; const f = [...(fs() || v).querySelectorAll("button, [tabindex='0']")].filter(x => !x.hidden && !x.closest("[inert]") && x.offsetParent && getComputedStyle(x).visibility !== "hidden"), i = f.indexOf(D.activeElement); if (!f.length) return; e.preventDefault(); f[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + f.length) % f.length].focus(); return; }
  if (it.pl && it.pl.keys(e, true)) return; if (fs()) return;
  if (k === "Escape") { e.preventDefault(); if (deep(s)) zoom(s, v.clientWidth / 2, v.clientHeight / 2, 1); else close(); }
  else if (k === "ArrowRight" || k === "ArrowLeft") { e.preventDefault(); const d = k === "ArrowRight" ? 1 : -1; if (deep(s) && state === "on") { const q = halt(s)[0]; fly(s, keepIn(s, q[0] - d * v.clientWidth * .3, q[1], q[2]), { v: q.map(() => 0), T: 700 }); } else if (!e.repeat || Math.abs(cur - posNow()) < .5) step(d); }
  else if (k === "Home" || k === "End") { e.preventDefault(); go(k === "Home" ? 0 : items.length - 1); }
  else if (!it.vid && state === "on" && /^[+=0-]$/.test(k)) zoom(s, v.clientWidth / 2, v.clientHeight / 2, k === "+" || k === "=" ? near(s) : 1);
  else if (deep(s) && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); const q = halt(s)[0]; fly(s, keepIn(s, q[0], q[1] + (k === "ArrowUp" ? 1 : -1) * v.clientHeight * .3, q[2]), { v: q.map(() => 0), T: 700 }); }
  else if (/^( |PageUp|PageDown|ArrowUp|ArrowDown)$/.test(k) && !(k === " " && e.target.closest("button"))) e.preventDefault();
}, true);

// the window changes (a phone is turned): everything stands in its new place at once
new ResizeObserver(() => { const a = v.clientWidth, b = v.clientHeight; if (!state || !a || a === vw && b === vh) { vw = a; vh = b; return; } vw = a; vh = b;
  if (state === "out") { const s = here(); if (s && s.m) s.m.end(); return; } if (run) run.end(); const s = here(); if (s && s.m) { s.m.end(); } g = null; pts.clear(); v.classList.remove("deep", "asked"); v.classList.add("on"); for (const o of sorted()) measure(o); show(cur); }).observe(v);

/* ───────── the page ───────── */
S.busy = () => !!state || !!fs() || items.some(it => it.whole && !it.vid.paused);      // app.js: the keys belong to what is looked at
items.forEach((it, i) => {
  if (it.whole) { it.vid.removeAttribute("tabindex"); it.pl = player(it); it.fig.insertBefore(it.pl.el, it.vid); put(it.vid, it.pl.el, it.pl.el.firstChild); return; }
  const f = it.fig; f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-haspopup", "dialog"); f.setAttribute("aria-label", and(said(it), still && it.vid ? tr("재생") : tr("크게 보기"))); if (still && it.vid) el("span", "pl-go", f).setAttribute("aria-hidden", "true");
  f.addEventListener("click", e => open(i, !e.detail)); f.addEventListener("keydown", e => { if (e.target === f && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (!e.repeat) open(i, true); } });
});
// films inside the page play quietly while they are on screen. Each is fetched half a window before it comes into view, and begins with the picture that stands there:
// the still (hung up by enter.js as the film comes near) stays behind it until the film has drawn its first frame, so there is never a black one
if (!still) { const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); e.target.preload = "auto"; } }), { rootMargin: "50% 0px" });
  loops.forEach(it => { const x = it.vid; if (x.poster) x.style.background = `url("${x.poster}") 50% / cover`; x.addEventListener("playing", () => { x.style.background = ""; }, { once: true }); (window.__still || Promise.resolve()).then(() => near.observe(x));
    new IntersectionObserver(es => { it.seen = es[es.length - 1].isIntersecting; rule(it); }, { threshold: .2 }).observe(x); }); }
})();
