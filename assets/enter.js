/*
  KIM KANGMIN — the way into a work, from work to work, and out again.

    project   the work is there from the first paint (inline script and style.css); here: its film takes over from the still, a small window throws its light
              into the dark around it, and the page knows whether one is still at the work
    next      the picture under "Next" grows into the one the next page opens with, to its place and its size there
    out       "Work" and the name: all but the work's own picture goes dark, then it goes back into its square on the wall
              (with the home page still in memory, web/gallery.js flies the whole way back)

    order     nothing competes with the picture one came for: the still stands first (window.__still, set in the page), then its film begins (web/app.js), then
              the scenes further down (window.__near) and the pictures that stand before the films

  Every way ends or begins with the picture a page opens with, where it stands there: window.__place asks the style sheet, web/gallery.js does so too.
  Hand-over between pages (sessionStorage):  way {to, at, pic, h, home}  into a work · out {slug, at, pic, box, h}  back to the wall. pic: the whole window, as data.
  ?rooms-debug exposes window.__enter.seek(0…1) for looking at single moments.
*/
(() => {
"use strict";
const H = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches, intro = document.querySelector(".p-intro");
const slugOf = p => p.split("/").slice(-2)[0], plain = (e, a) => e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== "_self") || still;
const keep = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
// where the picture of a work stands when its page opens in this window: a hidden opening of the same kind tells, so the style sheet is the only truth. [x, y, w, h]
window.__place = (kind, wr) => {
  const p = document.createElement("section"); p.className = "p-intro " + (kind || ""); p.style.cssText = `--wr:${wr};position:absolute;left:0;top:0;width:100%;visibility:hidden;pointer-events:none`; p.innerHTML = '<div class="w" style="animation:none"><div class="w-in"><figure class="p-frame"></figure></div></div>';
  document.body.appendChild(p); const a = p.getBoundingClientRect(), b = p.querySelector(".p-frame").getBoundingClientRect(); p.remove(); return [b.left - a.left, b.top - a.top, b.width, b.height];
};
const laid = ([x, y, w, h], ar, fx, fy) => { const W = Math.max(w, h * ar), Hh = W / ar; return [x + (w - W) * fx, y + (h - Hh) * fy, W, Hh]; };      // the whole picture in such a place, also what the place cuts off
// the window as it stands when that page has opened: the picture at its place, black around it. As data, so the next page has it before it asks for anything
const shot = (im, F, b, w, h) => new Promise(y => { try {
  const k = Math.min(devicePixelRatio || 1, 2400 / Math.max(w, h)), c = document.createElement("canvas"); c.width = w * k; c.height = h * k; const x = c.getContext("2d", { alpha: false }); x.scale(k, k); x.beginPath(); x.rect(...F); x.clip(); x.imageSmoothingQuality = "high"; x.drawImage(im, ...b);
  c.toBlob(d => { const r = new FileReader(); r.onload = () => y(r.result); r.onerror = () => y(""); r.readAsDataURL(d); }, "image/jpeg", .9); } catch (e) { y(""); } });
const div = (c, p) => { const d = document.createElement("div"); d.className = c; d.setAttribute("aria-hidden", "true"); p.appendChild(d); return d; };
const pic = (src, c, p) => { const i = new Image(); i.alt = ""; i.decoding = "sync"; if (c) i.className = c; i.src = src; p.appendChild(i); return i; };
const quiet = p => { if (p && p.catch) p.catch(() => {}); return p; };

/* ───────── the wall: a work goes back into its square ───────── */
const out = document.querySelector(".way-out");
if (out) (async () => {
  const cell = document.querySelector(`.cell[data-slug="${out.dataset.slug}"]`), win = cell && cell.querySelector(".cell-win"), im = win && win.querySelector("img"), light = out.firstChild;
  const done = () => { out.remove(); H.classList.remove("let-out"); };
  if (!win) return done();
  let r = win.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 20) { scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: "instant" }); r = win.getBoundingClientRect(); }
  const W = H.clientWidth, h = innerHeight, room = pic(im.currentSrc || im.src, "", out); out.insertBefore(room, light); try { await Promise.race([room.decode(), new Promise(y => setTimeout(y, 400))]); } catch (e) {}
  // the picture (F) and the room it hangs in (its place there: data-in, in per cent of the square) shrink as one
  const F = (out.dataset.at || "").split(" ").map(Number), [ix, iy, iw] = (cell.dataset.in || "15 25 70").split(" ").map(v => v / 100), S = iw * r.width / F[2], x = r.left + ix * r.width, y = r.top + iy * r.height, T = 1100, o = { duration: T, easing: "cubic-bezier(.45, 0, .12, 1)", fill: "both" };
  Object.assign(room.style, { width: r.width + "px", height: r.height + "px", objectPosition: "50% 50%" });
  light.animate([{ transform: "none" }, { transform: `translate(${x - S * F[0]}px, ${y - S * F[1]}px) scale(${S})` }], o);
  light.animate([{ opacity: 1 }, { opacity: 1, offset: .15 }, { opacity: 0, offset: .7 }, { opacity: 0 }], { duration: T, easing: "ease-in-out", fill: "both" });
  room.animate([{ transform: `translate(${F[0] - ix * r.width / S}px, ${F[1] - iy * r.height / S}px) scale(${1 / S})` }, { transform: `translate(${r.left}px, ${r.top}px)` }], o);
  const a = out.animate([{ clipPath: "inset(0px)" }, { clipPath: `inset(${r.top}px ${W - r.right}px ${h - r.bottom}px ${r.left}px)` }], o);
  const grid = cell.closest(".rooms-grid"); grid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T, easing: "ease-in", fill: "backwards" });
  if (/[?&]rooms-debug/.test(location.search)) { const an = document.getAnimations().filter(x => x.effect.target === out || out.contains(x.effect.target) || x.effect.target === grid); window.__out = k => an.forEach(x => { x.pause(); x.currentTime = k * T; }); if (/hold/.test(location.search)) __out(0); }
  a.finished.then(done, done);
})();

// the second weight of the Korean face (360 KB) is there for a name and a few words in large type: it is fetched when one of them comes near
{ const five = () => { const go = () => H.classList.add("read-5"); document.fonts ? document.fonts.load('500 1em "Dream W"', "가").then(go, go) : go(); },
  io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); five(); } }, { rootMargin: intro ? "150% 0px" : "50% 0px" }), large = H.lang === "en" ? [] : [...document.querySelectorAll(".p-name, .me-name, .p-next-t")].filter(e => /[가-힣]/.test(e.textContent));
  (window.__still || new Promise(y => addEventListener("load", y, { once: true }))).then(() => large.forEach(e => io.observe(e))); }

// the portrait comes after the rooms of the wall (web/gallery.js), or when one is on the way to it
{ const p = document.querySelector(".me-photo"); if (p) new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); p.querySelector("img").fetchPriority = "high"; H.classList.add("rooms-in"); } }, { rootMargin: "50% 0px" }).observe(p); }

if (!intro || !document.body) return;

/* ───────── the work ───────── */
const reel = intro.querySelector(".reel"), W = intro.querySelector(".w-light"), frame = intro.querySelector(".p-frame"), base = intro.querySelector(".w-still"), soft = intro.querySelector(".w-first");
const stands = window.__still || Promise.resolve(), avif = () => /\.avif$/.test(base.currentSrc);      // a browser that took the still as AVIF reads the others too
if (reel) { const on = () => reel.classList.add("on"), wake = () => reel.requestVideoFrameCallback ? reel.requestVideoFrameCallback(on) : on(); reel.paused || reel.readyState < 3 ? reel.addEventListener("playing", wake, { once: true }) : wake(); }
let here = true, line = null; const bar = document.querySelector(".bar"), meta = intro.querySelector(".p-frame-meta"), under = () => {      // the bar has its own ground again before the title at the foot of the opening comes up to it
  const reach = Math.round(bar.getBoundingClientRect().bottom + intro.getBoundingClientRect().bottom - meta.getBoundingClientRect().top + 26); if (line) line.disconnect();
  line = new IntersectionObserver(es => { here = es[es.length - 1].isIntersecting; H.classList.toggle("at-work", here); }, { rootMargin: `-${reach}px 0px 0px` }); line.observe(intro);
}; under(); addEventListener("resize", under);
// around the one small window: its own light, mirrored outward from its edges and falling off
if (W) { const g = W.getContext("2d", { alpha: false }); let first = true, lit = 0;
(function light(now) {
  if (here && !document.hidden && now - lit > 90 && getComputedStyle(W).display !== "none") {
    lit = now; const bw = intro.clientWidth, bh = intro.clientHeight, w = Math.max(8, Math.round(bw / 12)), h = Math.max(8, Math.round(bh / 12)); if (W.width !== w || W.height !== h) { W.width = w; W.height = h; first = true; }
    const f = reel && reel.classList.contains("on") && reel.readyState >= 2 ? reel : base.complete && base.naturalWidth ? base : soft, ar = f.videoWidth ? f.videoWidth / f.videoHeight : f.naturalWidth / f.naturalHeight;
    if (ar) { const pw = Math.min(w, h * ar, w * frame.offsetWidth / bw), ph = pw / ar, x = (w - pw) / 2, y = (h - ph) / 2;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = first ? 1 : .22; first = false; try {
        const X = x > .5 ? [0, -1, 1] : [0], Y = y > .5 ? [0, -1, 1] : [0], at = (k, a, b) => k ? 2 * (k < 0 ? a : a + b) : 0;
        for (const i of X) for (const j of Y) { g.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, at(i, x, pw), at(j, y, ph)); g.drawImage(f, x, y, pw, ph); } } catch (e) {}
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; }
  }
  setTimeout(() => requestAnimationFrame(light), 80);
})(1e3); }
if (!/[?&]rooms-debug/.test(location.search)) stands.then(() => setTimeout(() => { H.classList.add("arrived"); const r = intro.querySelector(".w-rush"); if (r) r.remove(); }, 1200));

/* ───────── one after the other: the still, its film, then what lies further down ───────── */
// the work is open when its film shows its first picture, or when one scrolls on. Three seconds after the still where no film is on its way (there is none, none that
// this browser can play, or it may not play by itself); and a film that takes longer than twelve no longer keeps the line to itself
const wait = ms => new Promise(y => setTimeout(y, ms)), read = new Promise(y => addEventListener("DOMContentLoaded", y, { once: true })), coming = () => reel && !reel.paused && !reel.error && reel.networkState !== 3;
const open = new Promise(y => { stands.then(async () => { await wait(3000); for (let i = 0; i < 9 && coming(); i++) await wait(1000); y(); }); if (reel) reel.addEventListener("playing", y, { once: true }); addEventListener("scroll", y, { once: true, passive: true }); });
// a scene (web/fx) asks to be loaded: at once where one all but sees it, and within a window of the screen where there is no film to wait for, or for what weighs little (`light`:
// the picture that stands in for it on a slow line); from as far as it likes (`far`) once the work is open; and when the film has all it needs and nothing else happens, the scenes
// are made ready one by one, in the order of the page. A phone does not fetch the films of the scenes ahead ("film"): it waits until one is on the way to them
const scenes = []; if (avif()) document.querySelectorAll(".fx[data-avif]").forEach(e => { const d = e.dataset; if (d.imgs) d.imgs = d.avif; if (d.img) d.img = JSON.parse(d.avif)[0]; });      // their own pictures too, before they run
window.__near = (el, far, load, light) => {
  const s = { el, on: null, film: light === "film", go() { return s.on || (s.on = new Promise(y => y(load()))); } }, watch = m => { if (!s.on) new IntersectionObserver((es, o) => { if (s.on || es.some(e => e.isIntersecting)) { o.disconnect(); s.go(); } }, { rootMargin: m }).observe(el); };
  scenes.push(s); stands.then(() => watch(light === true || !reel ? "100% 0px" : "25% 0px")); open.then(() => watch(far));
};
Promise.all([open, read]).then(async () => {
  const c = navigator.connection; if (c && (c.saveData || /[23]g/.test(c.effectiveType))) return;
  const idle = () => new Promise(y => window.requestIdleCallback ? requestIdleCallback(y, { timeout: 4000 }) : setTimeout(y, 600));
  for (const s of scenes.sort((a, b) => a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1)) {
    if (s.on || s.film && matchMedia("(pointer: coarse)").matches) continue; do { await wait(900); await idle(); } while (document.hidden || reel && !reel.paused && reel.readyState < 4);
    await Promise.race([s.go(), wait(9000)]).catch(() => {});
  }
});
// the pictures before the films are hung up as the films come near, in the width that fits (`poster` knows one file and loads it with the page)
stands.then(() => {
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const v = e.target, i = new Image(); io.unobserve(v); if (avif()) { i.sizes = Math.ceil(v.clientWidth) + "px"; i.srcset = v.dataset.posters; } else i.src = v.dataset.poster; i.decode().then(() => { v.poster = i.currentSrc || i.src; if (v.muted && v.readyState < 2) v.style.background = `url("${v.poster}") 50% / cover`; }, () => {}); }), { rootMargin: "1400px 60%" });      // 60 %: also those that wait beside the screen in the viewer
  document.querySelectorAll("video[data-poster]").forEach(v => io.observe(v)); if (!avif()) document.querySelectorAll("img[data-full]").forEach(i => i.removeAttribute("data-full"));
});

/* ───────── from work to work, and out ───────── */
const pre = href => { if (pre[href]) return; pre[href] = 1; const l = document.createElement("link"); l.rel = "prefetch"; l.href = href; document.head.appendChild(l); };
let pass = null;
const clear = () => { if (pass) { clearTimeout(pass.late); pass.veil.remove(); pass.el.remove(); if (pass.win) pass.win.style.visibility = ""; pass = null; } H.classList.remove("in-flight"); window.__way = 0; };
addEventListener("pageshow", e => { if (e.persisted) { clear(); H.classList.remove("flown", "hold", "calm", "open"); H.classList.add("at-rest"); } });

const next = document.querySelector(".p-next"), point = e => ["--fx", "--fy"].map(k => parseFloat(getComputedStyle(e).getPropertyValue(k)) / 100);
if (next) {
  const win = next.querySelector(".p-next-w"), th = win.querySelector("img"), ready = () => { pre(next.href); th.loading = "eager"; };      // the picture of the link is the very file the next page begins with
  next.addEventListener("pointerenter", ready); next.addEventListener("focus", ready); new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { ready(); o.disconnect(); } }, { rootMargin: "30% 0px" }).observe(next);
  const enter = () => {
    ready(); H.classList.add("in-flight"); const r = win.getBoundingClientRect(), q = th.getBoundingClientRect(), w = H.clientWidth, h = innerHeight, veil = div("pass-veil", document.body), el = div("pass", document.body), T = 1100, into = "cubic-bezier(.6, 0, .18, 1)";      // leaves gently, comes to rest exactly where the next page begins
    const ar = th.getAttribute("width") / th.getAttribute("height") || 16 / 9, [fx, fy] = point(next), F = __place(next.dataset.frame, ar), b = laid(F, ar, fx, fy), a = laid([q.left, q.top, q.width, q.height], ar, fx, fy), p = pic(th.currentSrc || th.src, "", el), dark = win.matches(".edge") && div("edge", el), last = shot(th, F, b, w, h), o = { duration: T, easing: into, fill: "both" };
    el.style.height = h + "px"; p.style.width = b[2] + "px"; p.style.height = b[3] + "px"; if (dark) { dark.style.width = b[2] + 2 + "px"; dark.style.height = b[3] + "px"; }
    // the opening and the picture behind it go together: every edge in a straight line from here to there
    const go = [{ transform: `translate(${a[0]}px, ${a[1]}px) scale(${a[2] / b[2]})` }, { transform: `translate(${b[0]}px, ${b[1]}px) scale(1)` }], A = [p.animate(go, o), p.animate([{ opacity: getComputedStyle(th).opacity }, { opacity: 1 }], { duration: 260, fill: "both" }),
      el.animate([{ clipPath: `inset(${r.top}px ${w - r.right}px ${h - r.bottom}px ${r.left}px)` }, { clipPath: `inset(${F[1]}px ${w - F[0] - F[2]}px ${h - F[1] - F[3]}px ${F[0]}px)` }], o), veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: "ease-in-out", fill: "both" })];
    if (dark) A.push(dark.animate(go, o), dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, fill: "both" }));
    pass = { el, veil, A, T, win, dir: 1 }; win.style.visibility = "hidden"; const mine = pass;      // it is this picture that goes, none stays behind
    A[0].finished.then(async () => {
      if (pass !== mine || mine.dir < 0) return; mine.gone = true; const at = Date.now(), v = await Promise.race([last, new Promise(y => setTimeout(y, 600))]) || "";
      keep("way", { to: next.dataset.slug, at, pic: v, h }); window.__way = 1; location.href = next.href;
      mine.late = setTimeout(() => { if (pass === mine) clear(); }, 15000);
    }, () => {});
  };
  const turn = () => { if (!pass || pass.gone || pass.dir < 0 || !pass.A.length) return; const mine = pass; mine.dir = -1; H.classList.remove("in-flight"); mine.A.forEach(a => a.reverse()); mine.A[0].finished.then(() => { if (pass === mine && mine.dir < 0) clear(); }, () => {}); };
  next.addEventListener("click", e => { if (plain(e, next)) return; e.preventDefault(); if (!pass) enter(); else if (pass.dir < 0 && !pass.gone) { pass.dir = 1; H.classList.add("in-flight"); pass.A.forEach(a => a.reverse()); } });
  addEventListener("keydown", e => { if (e.key === "Escape") turn(); }); addEventListener("pointerdown", turn, true);
  if (/[?&]rooms-debug/.test(location.search)) window.__enter = { next(k) { if (!pass) enter(); pass.A.forEach(a => { a.pause(); a.currentTime = k * pass.T; }); }, clear };
}

const slug = slugOf(location.pathname);
document.querySelectorAll('.bar a.mark, .bar a[href$="#rooms"]').forEach(a => {
  a.addEventListener("click", async e => {
    if (plain(e, a) || pass) { if (pass) e.preventDefault(); return; }
    e.preventDefault(); H.classList.add("in-flight"); const w = H.clientWidth, h = innerHeight, im = base.naturalWidth ? base : soft, ar = im.naturalWidth / im.naturalHeight || 16 / 9, [fx, fy] = point(intro), F = __place(intro.className.replace("p-intro", ""), parseFloat(intro.style.getPropertyValue("--wr")) || ar), b = laid(F, ar, fx, fy);
    const veil = div("pass-veil", document.body), el = div("pass", document.body), i = pic(im.currentSrc || im.src, "", el); el.style.height = h + "px"; i.style.cssText = `left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px;clip-path:inset(${F[1] - b[1]}px ${b[0] + b[2] - F[0] - F[2]}px ${b[1] + b[3] - F[1] - F[3]}px ${F[0] - b[0]}px)`;
    const x = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-in-out", fill: "both" }); pass = { el, veil, A: [], gone: true };
    const [d] = await Promise.all([Promise.race([shot(im, F, b, w, h), new Promise(y => setTimeout(y, 600))]), x.finished]);
    keep("out", { slug, at: Date.now(), pic: d || "", box: F.join(" "), h }); window.__way = 1;
    if (history.state && history.state.home) { history.back(); pass.late = setTimeout(() => { location.href = a.href; }, 1500); } else location.href = a.href;
    setTimeout(() => { if (!document.hidden) clear(); }, 15000);
  });
});
if (/[?&]rooms-debug/.test(location.search)) window.__enter = Object.assign(window.__enter || {}, { seek(t) { document.getAnimations().forEach(a => { if (a.timeline === document.timeline && a.effect && a.animationName !== undefined && a.effect.target && a.effect.target.closest && a.effect.target.closest(".p-intro")) { a.pause(); a.currentTime = t * 1000; } }); } });
})();
