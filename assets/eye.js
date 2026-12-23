/*
  The viewer's eye, for windows that are meant to be looked through.
  A port of the artist's own anamorphic display for TouchDesigner (3dmonitorPRJ, "head_track"): the middle between the two irises gives
  where the head is, their distance apart gives how far away it is, the first quiet moment is taken as the neutral seat.
  Scenes read  Eye.live, Eye.x, Eye.y (in viewing distances, right and up), Eye.z (1 = neutral distance)  and project off-axis from there.
  From the head to these numbers: a steady filter that lets go as soon as the head moves, a short look ahead (at most 45 ms) that makes good
  part of the time the camera itself needs, and 25 ms that join thirty camera pictures a second to the frames of the screen. That is all the
  smoothing there is and all that is needed: scenes use the numbers as they are.
  The camera runs only after its switch has been pressed, only while such a scene is on screen; the pictures never leave the device.
*/
(() => {
  "use strict";
  const base = ((document.currentScript && document.currentScript.src) || "").replace(/eye\.js.*$/, "eye/");
  const can = window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.Worker && window.WebAssembly && window.createImageBitmap;
  const Eye = window.Eye = { live: false, x: 0, y: 0, z: 1, state: "off", attach, start, stop };
  const IPD = 63, FOV = 62 * Math.PI / 180;                    // mm between the pupils; a usual laptop camera
  let worker = null, ready = null, stream = null, video = null, raf = 0, busy = false, missed = false, seen = 0, prev = 0, run = 0;
  let zero = null, calm = [], filt = null, was = false;
  const K = ["x", "y", "z"], REST = [0, 0, 1], JOIN = [.025, .025, .04], LEAD = .045;
  const near = REST.map(x => ({ x, v: 0 })), hand = REST.map(() => ({ x: 0, v: 0 }));             // what follows the head; what fades when it is found or lost
  const heads = new Set();
  const say = s => { Eye.state = s; heads.forEach(f => f(s)); };

  const pull = (s, to, tau, dt) => { const w = 2 / tau, e = Math.exp(-w * dt), d = s.x - to, q = (s.v + w * d) * dt; s.x = to + (d + q) * e; s.v = (s.v - w * q) * e; };       // critically damped, exact for any step
  // one-euro filter: still when the head is still, quick when it moves. at(t) looks t seconds ahead: not while it is nearly still (the trembling of a dim picture is no movement),
  // less when the head slows down, so that it never shoots past, and not at all for a jump no head can make
  const euro = (min, beta, cut, ahead) => {
    let x = null, p = 0, v = 0, a = 0; const k = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    return { set(n) { x = p = n; v = a = 0; }, put(n, dt) { if (x === null) return this.set(n); const o = v; v += ((n - p) / dt - v) * k(cut, dt); a = (v - o) / dt; p = n; x += (n - x) * k(min + beta * Math.abs(v) * v * v / (v * v + .0225), dt); },
      at(t) { if (!ahead) return x; const s = Math.abs(v), g = s ** 4 / (s ** 4 + .0081) / (1 + (s / 2) ** 4), b = Math.min(0, a * Math.sign(v)) * 3; t = Math.max(0, Math.min(t, LEAD)); if (b < 0) t = Math.min(t, -s / b); return x + Math.sign(v) * g * Math.max(0, s * t + b * t * t / 2); } };
  };

  function measure([mx, my, iod, w, h], t) {
    if (iod < 4) return;
    const f = w / (2 * Math.tan(FOV / 2)), D = IPD * f / iod, X = -(mx - .5) * w / f * D, Y = -(my - .5) * h / f * D;
    if (seen && t - seen > 4000) { zero = null; calm = []; }   // somebody else sat down
    const dt = Math.min(.7, Math.max(.008, (t - seen) / 1000 || .033)); seen = t;
    if (!zero) {
      calm.push([X, Y, D]); if (calm.length > 12) calm.shift();
      const s = i => { const q = calm.map(c => c[i]); return Math.max(...q) - Math.min(...q); };
      if (calm.length < 12 || (Math.max(s(0), s(1)) > D * .06 && t - run < 4000)) return;
      zero = [0, 1, 2].map(i => calm.reduce((a, c) => a + c[i], 0) / calm.length); filt = [euro(1, 25, 8, true), euro(1, 25, 8, true), euro(.7, 12, 3, false)];
    }
    [(X - zero[0]) / zero[2], (Y - zero[1]) / zero[2], D / zero[2]].forEach((n, i) => Eye.live ? filt[i].put(n, dt) : filt[i].set(n));
    if (!Eye.live) { Eye.live = true; say("on"); }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(1 / 30, (now - prev) / 1000 || 1 / 60); prev = now;
    if (Eye.live && now - seen > 700) Eye.live = false;
    if (Eye.live !== was) { was = Eye.live; near.forEach((n, i) => { const to = was ? filt[i].at(0) : REST[i]; hand[i].x += n.x - to; hand[i].v += n.v; n.x = to; n.v = 0; }); }       // found or lost: no jump, the difference fades
    near.forEach((n, i) => { pull(n, was ? filt[i].at((now - seen) / 1000 + JOIN[i]) : REST[i], JOIN[i], dt); pull(hand[i], 0, .3, dt); Eye[K[i]] = n.x + hand[i].x; });
    if (now - heard > 300 && video && video.readyState >= 2 && video.currentTime !== video._t) { video._t = video.currentTime; grab(performance.now()); }
  }
  // every new picture goes to the worker at once, with the moment it was taken; one that comes while the worker is busy is fetched as soon as it is free
  const RVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype; let heard = -1e9;                  // a browser that does not tell is asked every frame
  function watch(el) { const f = (now, m) => { if (el !== video) return; heard = performance.now(); const c = m && m.captureTime; grab(c > now - 250 && c <= now ? c : now); el.requestVideoFrameCallback(f); }; el.requestVideoFrameCallback(f); }
  function grab(t) {
    if (busy) { missed = t; return; } if (!video || video.readyState < 2) return; busy = true; missed = false;
    createImageBitmap(video).then(frame => worker && stream ? worker.postMessage({ frame, t }, [frame]) : (frame.close(), busy = false)).catch(() => { busy = false; });
  }
  function load() {
    return ready || (ready = new Promise((ok, no) => {
      worker = new Worker(base + "worker.js");
      worker.onmessage = ({ data }) => { if (data.ready) ok(); else if (data.error) no(data.error); else { busy = false; if (missed) grab(missed); if (data.eye && stream) measure(data.eye, data.t); } };
      worker.onerror = e => no(e.message);
    }).catch(e => { ready = null; if (worker) worker.terminate(); worker = null; throw e; }));
  }
  async function start() {
    if (!can || stream || Eye.state === "wait") return; say("wait"); const me = ++run;
    try {
      const [s] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 30 } } }), load()]);
      if (me !== run) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; video = document.createElement("video"); video.muted = video.playsInline = true; video.srcObject = s; await video.play();
      s.getVideoTracks()[0].addEventListener("ended", stop);
      zero = null; calm = []; seen = 0; busy = missed = false; run = performance.now(); prev = run; raf = requestAnimationFrame(loop); if (RVFC) watch(video);
    } catch (e) { console.warn("Eye:", e); stop(); say(e && e.name === "NotAllowedError" ? "off" : "fail"); }
  }
  function stop() {
    run++; cancelAnimationFrame(raf); raf = 0; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (video) video.srcObject = null; video = null;
    Eye.live = was = false; Eye.x = Eye.y = 0; Eye.z = 1; near.forEach((n, i) => { n.x = REST[i]; n.v = 0; hand[i].x = hand[i].v = 0; }); if (Eye.state !== "off") say("off");
  }
  addEventListener("visibilitychange", () => { if (document.hidden) stop(); }); addEventListener("pagehide", stop);

  // The switch is the first line under the picture one looks into, in every scene alike: at the right edge of the column, in a line as high as the one
  // under a room on the wall. A pinned scene keeps it with the pin; where the page goes on right below the picture, the line gets its own room.
  function seat(b, section) {
    const css = getComputedStyle, size = c => c.offsetWidth * c.offsetHeight, pic = [...section.querySelectorAll("canvas")].sort((p, q) => size(q) - size(p))[0] || section, LINE = "calc(var(--t-body) * 2.1)";
    let host = pic; while (host !== section && css(host).position !== "sticky") host = host.parentElement;
    if (host === section && css(section).overflowY !== "visible") section.style.overflow = "clip visible";      // what fills the section to its edge is cut at the sides only
    b.style.cssText = `bottom:auto;padding:0;line-height:${LINE}`; host.append(b);
    const rule = document.createElement("i"); rule.style.cssText = `position:absolute;left:0;top:0;width:var(--col);height:${LINE};visibility:hidden;pointer-events:none`; section.append(rule);
    const place = () => {
      const h = host.getBoundingClientRect(), p = pic.getBoundingClientRect(), line = rule.offsetHeight; if (!p.width) return;
      b.style.top = p.bottom - h.top + "px"; b.style.right = h.right - (document.documentElement.clientWidth + rule.offsetWidth) / 2 + "px";
      section.style.marginBottom = ""; const n = section.nextElementSibling, t = n && n.querySelector("h2, h3, p, img, video, canvas"); if (t && t.getBoundingClientRect().top - p.bottom < line * 1.5) section.style.marginBottom = line + "px";
    };
    let next = 0; const see = new ResizeObserver(() => { cancelAnimationFrame(next); next = requestAnimationFrame(place); }); see.observe(pic); see.observe(host); see.observe(rule); place();      // in the next frame: place() changes sizes that are observed here
  }

  function attach(section) {
    if (!can || !section || section.querySelector(".eye-b")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "eye-b"; b.title = tr("얼굴의 위치만 이 기기 안에서 계산합니다. 영상은 저장하거나 보내지 않습니다."); seat(b, section);
    const put = s => { b.textContent = s === "on" ? tr("카메라 끄기") : s === "wait" ? tr("카메라 켜는 중") : s === "fail" ? tr("카메라를 쓸 수 없습니다") : tr("카메라로 둘러보기"); b.dataset.on = s === "on"; };
    put(Eye.state); heads.add(put); b.addEventListener("click", e => { e.stopPropagation(); Eye.state === "on" || Eye.state === "wait" ? stop() : start(); });
    ["pointerdown", "pointerup", "pointermove"].forEach(n => b.addEventListener(n, e => e.stopPropagation()));
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && (stream || Eye.state === "wait")) stop(); }, { rootMargin: "20%" }).observe(section);
  }
})();
