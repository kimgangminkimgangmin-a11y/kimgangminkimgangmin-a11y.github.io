/*
  The letter. One of the page's own hairlines warms up where a key strikes.
  The light was drawn and tuned in TouchDesigner (td/letter-light.tox, GLSL TOP "light"); the same code runs here.
  The native fields are never touched, only measured. Nothing is drawn while nothing moves.
*/
(() => {
  "use strict";
  const box = document.querySelector(".letter"), form = box && box.querySelector(".letter-form"); if (!form) return;
  const fields = [...form.querySelectorAll("label:not(.trap) > input, label:not(.trap) > textarea")], btn = form.querySelector("button"), say = form.querySelector('[role="status"]');
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── asked from a work's page: the kind of work is already filled in, the address stays clean
  const q = new URLSearchParams(location.search), ask = q.get("ask"), kind = form.elements.project;
  if (ask) { if (!kind.value) kind.value = ask.slice(0, 60); q.delete("ask"); history.replaceState(history.state, "", location.pathname + (q.size ? "?" + q : "") + location.hash); }

  // ── at a desk the address is copied (a mail link does nothing without a mail program); on a phone it opens the mail app
  const at = box.querySelector('.letter-side a[href^="mailto:"]');
  if (at && matchMedia("(hover: hover) and (pointer: fine)").matches && navigator.clipboard) {
    const address = at.textContent; let back = 0; at.setAttribute("aria-live", "polite");
    at.addEventListener("click", e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); navigator.clipboard.writeText(address).then(() => { at.textContent = tr("복사했습니다"); clearTimeout(back); back = setTimeout(() => { at.textContent = address; }, 1600); }, () => { location.href = at.href; }); });
  }

  // ── the status line is struck letter by letter; screen readers get it whole
  const typed = document.createElement("span"); typed.className = "lt-say"; typed.setAttribute("aria-hidden", "true"); say.after(typed);
  let strikeT = 0; const struck = document.createTextNode(""), ahead = document.createElement("span"); ahead.style.visibility = "hidden";      // the whole sentence takes its place at once: no line moves while it is written
  const type = t => {
    clearTimeout(strikeT); typed.classList.toggle("bad", say.classList.contains("bad"));
    if (calm) { typed.textContent = t; return; }
    struck.data = ""; ahead.textContent = t; typed.replaceChildren(struck, ahead); const pace = Math.min(1, 26 / (t.length || 1));
    let i = 0; const step = () => { if (i >= t.length) return; struck.data = t.slice(0, ++i); ahead.textContent = t.slice(i); if (t[i - 1] !== " ") strike(.5 * pace); strikeT = setTimeout(step, (46 + 38 * Math.abs(Math.sin(i * 12.9898))) * pace); };
    strikeT = setTimeout(step, 160);
  };
  new MutationObserver(() => type(say.textContent)).observe(say, { childList: true, characterData: true, subtree: true });

  // ── light
  const cv = document.createElement("canvas"); cv.className = "lt-light"; cv.setAttribute("aria-hidden", "true"); form.prepend(cv);      // inside the form: it arrives, fades and moves with the lines it lights
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  const FS = `#version 300 es
precision highp float;
uniform vec4 uRes, uLine, uLamp; out vec4 o;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float seg(vec2 p,float a,float b,float d){ float s=sqrt(p.y*p.y+d*d); return (atan((b-p.x)/s)-atan((a-p.x)/s))*d*d/(s*s*3.1416); }
void main(){
  vec2 px=gl_FragCoord.xy/uRes.z; px.y=uRes.y-px.y;
  float x=uLine.w, r=uLamp.w, heat=uLamp.x, st=uLamp.y;
  vec2 p=vec2(px.x-x,px.y-uLine.z);
  float L=min(x-uLine.x,r), R=min(uLine.y-x,r);
  float e=seg(p,-L*.8,R*.8,r*.2)*.62+seg(p,-min(L,r*.2),min(R,r*.2),r*.09)*.38;
  e*=smoothstep(r*.72,0.,length(p*vec2(.5,1.)));
  e*=heat*(1.+.28*st);
  vec3 c=mix(vec3(1.,.84,.66),vec3(1.,.93,.84),clamp(e*1.4,0.,1.))*e*.021;
  float on=step(uLine.x,px.x)*step(px.x,uLine.y)*step(abs(p.y),.5);
  float t=smoothstep(r*1.25,0.,abs(p.x))*smoothstep(-2.,r*.5,min(px.x-uLine.x,uLine.y-px.x)+r*.18);
  c+=on*vec3(1.,.93,.84)*heat*t*t*(.62+.2*st);
  c=pow(max(c,0.),vec3(1./2.2));
  c+=(h12(gl_FragCoord.xy)-.5)/255.*step(.0004,e);
  c=max(c,0.); o=vec4(c,max(c.r,max(c.g,c.b)));
}`;
  let U = null;
  const make = () => {
    if (!gl) return;
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}")); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { U = null; return; }
    gl.useProgram(p); U = {}; for (const n of ["uRes", "uLine", "uLamp"]) U[n] = gl.getUniformLocation(p, n);
  };
  make();
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); U = null; });
  cv.addEventListener("webglcontextrestored", () => { make(); wake(); });

  const PAD = 150; let W = 0, H = 0, D = 1, rows = [], col = [0, 0];
  const layout = () => {                                            // everything in px of the canvas; read once, never inside a frame
    const b = form.getBoundingClientRect(), x0 = -Math.min(PAD, Math.max(0, b.left)), y0 = -PAD;      // it may reach the edges of the window, never beyond them
    W = b.width - x0 + Math.min(PAD, Math.max(0, document.documentElement.clientWidth - b.right)); H = b.height + PAD * 2; D = Math.min(2, devicePixelRatio || 1);
    cv.style.cssText = `left:${x0}px;top:${y0}px;width:${W}px;height:${H}px`;
    const w = Math.round(W * D), h = Math.round(H * D); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const at = r => ({ l: r.left - b.left - x0, r: r.right - b.left - x0, t: r.top - b.top - y0, b: r.bottom - b.top - y0 });
    const F = at(b); col = [F.l, F.r];
    rows = fields.map(i => { const a = at(i.closest("label").getBoundingClientRect()), q = at(i.getBoundingClientRect()); return { i, t: a.t, b: a.b, x: q.l, y: q.t }; });
  };

  // where the next letter will land
  const twin = document.createElement("div"); twin.className = "lt-twin"; twin.setAttribute("aria-hidden", "true"); form.append(twin);
  const mark = document.createElement("span"); mark.textContent = "\u200b";
  const caret = r => {
    const i = r.i, s = getComputedStyle(i), area = i.tagName === "TEXTAREA";
    twin.style.cssText = `font:${s.font};letter-spacing:${s.letterSpacing};line-height:${s.lineHeight};word-break:${s.wordBreak};padding:${s.padding};width:${area ? i.clientWidth + "px" : "max-content"};white-space:${area ? "pre-wrap" : "pre"};overflow-wrap:break-word`;
    let n = null; try { n = i.selectionEnd; } catch (e) {}
    twin.textContent = i.value.slice(0, n == null ? i.value.length : n); twin.append(mark);
    const x = Math.min(r.x + mark.offsetLeft - i.scrollLeft, col[1] - 2);
    return [x, area ? Math.min(r.b - .5, r.y + mark.offsetTop + mark.offsetHeight - i.scrollTop + 5) : r.b - .5];
  };

  // ── motion: springs without overshoot, started and ended at rest
  const S = { x: 0, vx: 0, y: 0, vy: 0, h: 0, vh: 0, s: 0 }, T = { x: 0, y: 0, h: 0, s: 0 }; let raf = 0, last = 0, born = false, seen = false, hand = null, sent = false, stage = false;
  const damp = (p, v, t, tau, dt) => { const w = 2 / tau, e = Math.exp(-w * dt), d = p - t, q = (v + w * d) * dt; return [t + (d + q) * e, (v - w * q) * e]; };
  const paint = () => {
    if (!U) return;
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (S.h < .002) return;
    gl.uniform4f(U.uRes, W, H, D, 0); gl.uniform4f(U.uLine, col[0], col[1], S.y, Math.max(col[0], Math.min(col[1], S.x)));
    gl.uniform4f(U.uLamp, S.h, S.s, 0, Math.min(210, (col[1] - col[0]) * .42)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = now => {
    raf = 0; const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
    if (calm) { S.x = T.x; S.y = T.y; S.h = T.h; S.s = 0; paint(); return; }
    [S.x, S.vx] = damp(S.x, S.vx, T.x, hand === "key" ? .2 : .55, dt); [S.y, S.vy] = damp(S.y, S.vy, T.y, .42, dt); [S.h, S.vh] = damp(S.h, S.vh, T.h, stage && !T.h ? .45 : 1.1, dt);
    T.s *= Math.exp(-dt / .2); S.s += (T.s - S.s) * (1 - Math.exp(-dt / .05));
    paint();
    if (Math.abs(S.x - T.x) > .05 || Math.abs(S.y - T.y) > .05 || Math.abs(S.h - T.h) > .002 || Math.abs(S.vx) > .5 || S.s > .003) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function strike(k) { T.s = Math.min(1, T.s + k); wake(); }
  const go = (x, y, h) => { if (stage) return; T.x = x; T.y = y; T.h = h; if (!born) { born = true; S.x = x; S.y = y; } wake(); };
  const active = () => rows.find(r => r.i === document.activeElement);
  const rest = () => { const r = rows.find(q => !q.i.value) || rows[rows.length - 1]; go(r.x, r.b - .5, sent ? 0 : .62); };   // waits at the first empty line
  const follow = () => { const r = active(); if (r) { hand = "key"; go(...caret(r), 1); } else { hand = null; rest(); } };

  form.addEventListener("input", e => { sent = false; layout(); follow(); strike(.8); });
  form.addEventListener("focusin", e => { if (fields.includes(e.target)) { sent = false; layout(); hand = null; const r = active(); if (r) go(...caret(r), 1); } });
  form.addEventListener("focusout", () => setTimeout(() => { if (!active()) { hand = null; rest(); } }, 0));
  document.addEventListener("selectionchange", () => { if (active()) follow(); });
  fields.forEach(i => i.addEventListener("scroll", () => active() && follow(), { passive: true }));
  if (matchMedia("(hover: hover)").matches) {                       // before anything is written the light goes along with the hand
    form.addEventListener("pointermove", e => {
      if (active() || sent) return; const b = cv.getBoundingClientRect(), y = e.clientY - b.top, r = rows.find(q => y < q.b) || rows[rows.length - 1];
      hand = "pointer"; go(Math.max(col[0], Math.min(col[1], e.clientX - b.left)), r.b - .5, .85);
    }, { passive: true });
    form.addEventListener("pointerleave", () => { if (!active()) { hand = null; rest(); } });
  }
  // sending: the light runs off the end of the line and goes out; if the letter does not leave, it comes back
  new MutationObserver(() => { form.classList.toggle("lt-busy", btn.disabled && !stage); if (btn.disabled) { hand = null; const r = rows[rows.length - 1]; go(col[1], r.b - .5, .7); } else if (!sent) follow(); }).observe(btn, { attributes: true, attributeFilter: ["disabled"] });
  form.addEventListener("reset", () => { sent = true; if (document.activeElement && form.contains(document.activeElement)) document.activeElement.blur(); T.h = 0; wake(); });

  // sending: it begins the moment the letter is posted, while it travels. A warm line passes under every written line and takes
  // the words with it, the lines fold down into the last one and the light waits on it; once the letter has arrived the light runs
  // along that line and goes out, and the empty letter opens again. If it cannot leave, the lines open at once with every word in place.
  form.addEventListener("sending", e => {
    if (calm || !e.detail || !e.detail.job) return; e.preventDefault();
    const { job, say } = e.detail, labels = fields.map(i => i.closest("label")), last = labels[labels.length - 1], n = labels.length, E = "cubic-bezier(.45, 0, .12, 1)";
    let end; e.detail.settled = new Promise(y => { end = y; });
    const bed = form.querySelector(".letter-end"), eb = bed.getBoundingClientRect(); if (eb.bottom > innerHeight - 24) scrollTo({ top: scrollY + eb.bottom - innerHeight + 24, behavior: "smooth" });      // what is said at the end is said in sight
    sent = stage = true; hand = null; T.x = S.x; T.y = S.y; T.h = 0; wake(); say(""); if (document.activeElement && form.contains(document.activeElement)) document.activeElement.blur();
    const lb = last.getBoundingClientRect().bottom, A = [], fold = 380 + n * 110 + 260, run = fold + 1100 + (n - 2) * 55, r = rows[n - 1];
    labels.forEach((l, k) => {
      const d = 380 + k * 110, g = document.createElement("span"); g.className = "lt-pass"; l.append(g);
      A.push(g.animate([{ transform: "scaleX(0)", opacity: 1 }, { transform: "scaleX(1)", opacity: 1, offset: .5 }, { transform: "scaleX(1)", opacity: 0 }], { duration: 1300, delay: d, easing: "cubic-bezier(.3, 0, .2, 1)", fill: "both" }));
      for (const x of [l.querySelector("input, textarea"), l.querySelector(".k")]) A.push(x.animate([{ opacity: 0 }], { duration: 700, delay: d + 120, easing: "ease-in-out", fill: "forwards" }));
      if (l !== last) A.push(l.animate([{ transform: "none" }, { transform: `translateY(${lb - l.getBoundingClientRect().bottom}px)` }], { duration: 1100, delay: fold + (n - 2 - k) * 55, easing: E, fill: "forwards" }));
    });
    let opened = false, folded = false;
    const open = empty => {                                             // the lines spread back to their places first, then the names (and the words, if they stay) appear
      if (opened) return; opened = true; T.h = 0; wake();
      const from = labels.map(l => [getComputedStyle(l).transform, ...[l.querySelector("input, textarea"), l.querySelector(".k")].map(x => +getComputedStyle(x).opacity)]);
      if (empty) form.reset(); form.querySelectorAll(".lt-pass").forEach(g => g.remove()); A.forEach(a => a.cancel());
      const B = labels.flatMap((l, k) => [l.animate([{ transform: from[k][0] }, { transform: "none" }], { duration: 1200, delay: k * 45, easing: E, fill: "both" }),
        ...[l.querySelector("input, textarea"), l.querySelector(".k")].map((x, j) => x.animate([{ opacity: from[k][1 + j] }, { opacity: 1 }], { duration: 800, delay: (folded ? 700 : 200) + k * 70, easing: "ease-in-out", fill: "both" }))]);
      Promise.all(B.map(b => b.finished)).then(() => { B.forEach(b => b.cancel()); layout(); stage = false; if (!empty) sent = false; end(); }, () => { stage = false; end(); });
    };
    const wait = new Promise(y => setTimeout(() => { folded = true; if (!opened) { layout(); S.x = T.x = col[0]; S.vx = 0; S.y = T.y = r.b - .5; S.h = 0; T.h = .45; hand = null; born = true; T.x = col[0] + (col[1] - col[0]) * .1; wake(); } y(); }, run - 200));
    job.then(() => wait.then(() => {                                    // arrived: the light runs along the one line and goes out
      T.h = 1; T.x = col[1]; wake();
      setTimeout(() => { T.h = 0; wake(); say(tr("보냈습니다. 고맙습니다.")); }, 850);
      setTimeout(() => open(true), 2800);
    }), () => open(false));
  });

  form.addEventListener("transitionend", e => { if (e.target === form) { layout(); if (seen && !active()) rest(); } });
  new ResizeObserver(() => { layout(); if (sent) wake(); else if (seen) { const r = active(); if (r) go(...caret(r), T.h); else rest(); S.x = T.x; S.y = T.y; wake(); } }).observe(form);      // while a letter travels the light keeps to its way
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { layout(); active() ? follow() : rest(); } else { cancelAnimationFrame(raf); raf = 0; } }, { rootMargin: "0px 0px -18% 0px" }).observe(form);
  addEventListener("resize", () => { layout(); wake(); });
  const post = form.querySelector(".letter-mail"); if (post) new MutationObserver(() => { if (!post.hidden) requestAnimationFrame(() => { const b = post.getBoundingClientRect().bottom - innerHeight + 24; if (b > 0) scrollTo({ top: scrollY + b, behavior: calm ? "auto" : "smooth" }); }); }).observe(post, { attributes: true, attributeFilter: ["hidden"] });      // the other way out is never below the edge of the window
  // Enter goes on to the next line, it never posts a letter that is still being written (while a syllable is being composed it belongs to the keyboard)
  form.addEventListener("keydown", e => { const i = fields.indexOf(e.target); if (e.key !== "Enter" || e.isComposing || e.keyCode === 229 || i < 0 || e.target.tagName === "TEXTAREA") return; e.preventDefault(); fields[i + 1].focus(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); if (seen && !active()) rest(); });
})();
