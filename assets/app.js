/* What a page does as a whole: it scrolls smoothly, things arrive softly, links inside it glide; on the home page the letter, in a work the sound of its opening film.
   Elsewhere: pictures and films (view.js), the way into a work and out of it (enter.js), the rooms (gallery.js), the light on the letter (letter.js). */
(function () {
  const S = window.SITE || {}, tr = window.tr = t => (window.SAY || {})[t] || t;      // the words of the scripts: Korean, and on the English pages what scripts/english.py puts into SAY
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // long, even glide; touch keeps the phone's own. It keeps its own frames and sleeps while nothing scrolls (view.js holds it while something is looked at closely)
  const lenis = S.lenis = !reduce && window.Lenis ? new Lenis({ lerp: .075, wheelMultiplier: .9, smoothWheel: true, autoRaf: true }) : null;
  const calm = { duration: 1.8, easing: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 };         // links inside a page: from rest to rest

  // how a passage arrives, once: a picture and a text of its own come up softly; where there are lines, they are drawn first and the words follow (style.css)
  const arrive = (what, how) => {
    const io = new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting) return; const t = x.target, i = how === "soft" && t.querySelector("img"), go = () => { t.classList.add("in"); setTimeout(() => t.classList.remove(how, "in"), 2400); }; io.unobserve(t); i && !i.complete ? i.onload = i.onerror = go : go(); }), { rootMargin: "0px 0px -10% 0px" });      // a picture that is still on its way comes up when it is there
    document.querySelectorAll(what).forEach(x => { x.classList.add(how); io.observe(x); });
  };

  /* ───────── home ───────── */
  if (S.page === "index") {
    // quiet arrivals, and links inside the page glide; the name leads to its top
    if (!reduce) {
      arrive(".me-photo, .me-text", "soft"); arrive(".cv > section, .letter", "drawn");
    }
    const links = [...document.querySelectorAll('.bar a:not([hreflang])')], place = a => a.matches(".mark") ? "#rooms" : a.hash;
    links.forEach(a => a.addEventListener("click", x => {
      const t = document.querySelector(place(a)); if (!t || x.metaKey || x.ctrlKey || x.shiftKey || x.altKey) return;
      x.preventDefault(); history.replaceState(null, "", a.matches(".mark") ? location.pathname + location.search : a.hash);
      t.id === "rooms" ? (lenis ? lenis.scrollTo(0, calm) : scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }))
        : lenis ? lenis.scrollTo(t, calm) : t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      if (!x.detail) { t.tabIndex = -1; t.focus({ preventScroll: true }); }                                  // by keyboard: one goes on from there
    }));
    const io = new IntersectionObserver(es => es.forEach(e => links.forEach(a => { if (!a.matches(".mark") && a.hash === "#" + e.target.id) e.isIntersecting ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"); })), { rootMargin: "-50% 0px" });
    document.querySelectorAll("#rooms, #about, #contact").forEach(x => io.observe(x));

    // letter: sent by the form service when one is set, otherwise handed to the visitor's own mail app
    const f = document.querySelector(".letter-form"), say = f.querySelector('[role="status"]'), btn = f.querySelector("button");
    const tell = (t, bad) => { say.textContent = t; say.classList.toggle("bad", !!bad); };
    // what is written stays on the visitor's own device until the letter has surely arrived: a closed tab or a failed send loses nothing
    const DRAFT = "letter-draft", named = [...f.querySelectorAll("input[name]:not([name^=_]), textarea[name]")];
    const keepDraft = () => { try { const v = {}; named.forEach(i => { if (i.value) v[i.name] = i.value; }); Object.keys(v).length ? localStorage.setItem(DRAFT, JSON.stringify(v)) : localStorage.removeItem(DRAFT); } catch (e) {} };
    try { const v = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (v) named.forEach(i => { if (v[i.name] && !i.value) i.value = v[i.name]; }); } catch (e) {}
    let kt = 0; f.addEventListener("input", x => { x.target.closest("label").classList.remove("bad"); if (say.classList.contains("bad")) tell(""); clearTimeout(kt); kt = setTimeout(keepDraft, 300); });
    // two independent services: the second sets out when the first has not answered within a few seconds or has failed; the first that confirms wins
    // FormSubmit answers only after it has mailed the letter, sometimes after half a minute: a slow answer is not a failure.
    // Nothing is ever sent twice for being slow; only a refusal or a broken connection tries again or hands over to the other service.
    const ask = url => body => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) })
      .then(async r => { const a = await r.json().catch(() => ({})); if (!r.ok || String(a.success) === "false") { const e = new Error(a.message || `status ${r.status}`); e.refused = r.status < 500 && r.status !== 429; throw e; } return true; });
    const deliver = (v, asked, subject) => {
      const fields = { name: v.name, email: v.email, ...Object.fromEntries(asked.map(q => [q[0].toLowerCase(), q[1].trim()])), message: v.message }, routes = [];
      if (f.dataset.endpoint) routes.push(() => ask(f.dataset.endpoint)({ ...fields, _subject: subject, _template: "box", _replyto: v.email }));
      if (f.dataset.backup) routes[f.dataset.first === "backup" ? "unshift" : "push"](() => ask("https://api.web3forms.com/submit")({ access_key: f.dataset.backup, subject, from_name: "Portfolio", replyto: v.email, botcheck: "", ...fields }));
      // final: settles when a service has confirmed, or when every way has really failed
      const final = new Promise((ok, no) => {
        if (!routes.length) return no(new Error("no route"));
        const errs = []; let k = 0, again = false;
        const go = () => routes[k]().then(ok, e => { errs.push(e.message);
          if (!e.refused && !again) { again = true; return setTimeout(go, 1500); }   // a broken connection: once more, the same way
          if (++k < routes.length) { again = false; return go(); }                     // the other service
          no(new Error(errs.join(" / "))); });
        go();
      });
      // quick: what the visitor waits for. Confirmed, or on its way for 3 s without any error: the letter has left this page
      const quick = new Promise((ok, no) => { let over = false; final.then(() => { over = true; ok(true); }, e => { if (!over) { over = true; no(e); } }); setTimeout(() => { if (!over) { over = true; ok(true); } }, 3000); });
      return { quick, final };
    };
    f.addEventListener("submit", async x => {
      x.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (v._honey) return;
      const wrong = [...f.querySelectorAll("[required]")].filter(i => !i.value.trim() || !i.checkValidity());
      f.querySelectorAll("label").forEach(l => l.classList.toggle("bad", wrong.some(i => l.contains(i))));
      if (wrong.length) { wrong[0].focus(); tell(wrong[0].value.trim() ? tr("이메일 주소를 확인해 주세요.") : tr("빈칸을 채워 주세요."), true); return; }
      const asked = [["Project", v.project], ["Place", v.place], ["Schedule", v.schedule], ["Phone", v.phone]].filter(q => (q[1] || "").trim());
      const subject = `[Portfolio] ${v.name}${(v.project || "").trim() ? ` — ${v.project.trim()}` : ""}`;
      const mail = `mailto:${f.dataset.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${asked.map(q => q.join(": ") + "\n").join("")}${asked.length ? "\n" : ""}${v.message}\n\n${v.name}\n${v.email}`)}`;
      if (!f.dataset.endpoint && !f.dataset.backup) { location.href = mail; tell(tr("메일 앱에서 보내기를 눌러 주세요.")); return; }
      btn.disabled = true; f.querySelector(".letter-mail").hidden = true; keepDraft();
      const { quick: job, final } = deliver(v, asked, subject), ev = new CustomEvent("sending", { cancelable: true, detail: { job, say: t => tell(t) } });
      const staged = !f.dispatchEvent(ev);                               // the letter seals itself while it travels (web/letter.js)
      if (!staged) tell(tr("보내는 중"));
      try {
        await job;
        if (!staged) { f.reset(); tell(tr("보냈습니다. 고맙습니다.")); }
        // the draft is let go only when the letter is confirmed; should it still fail later, every word comes back
        final.then(() => { try { localStorage.removeItem(DRAFT); } catch (e) {} }, async err => {
          console.warn("letter:", err.message); if (staged && ev.detail.settled) await ev.detail.settled;
          try { const d = JSON.parse(localStorage.getItem(DRAFT) || "null"); if (d) named.forEach(i => { if (d[i.name]) i.value = d[i.name]; }); } catch (e) {}
          tell(tr("편지가 전해지지 않았습니다. 쓰신 내용을 다시 채워 두었습니다. 아래를 눌러 메일 앱으로 보내 주세요."), true);
          const l = f.querySelector(".letter-mail"); l.href = mail; l.hidden = false; });
      } catch (err) {                                      // nothing written is lost: the same letter, ready in the visitor's own mail app
        console.warn("letter:", err.message);
        tell(tr("지금은 보내지 못했습니다. 쓰신 내용은 그대로 있습니다. 아래를 눌러 메일 앱으로 보내 주세요."), true);
        const l = f.querySelector(".letter-mail"); l.href = mail; l.hidden = false;
      }
      if (staged && ev.detail.settled) await ev.detail.settled;
      btn.disabled = false;
    });
  }

  /* ───────── project ───────── */
  if (S.page === "project") {
    const intro = document.querySelector(".p-intro"), reel = intro.querySelector(".reel"), rs = reduce ? null : intro.querySelector(".reel-sound");      // how one arrives in it: style.css and enter.js
    if (reduce && reel) {      // nothing starts by itself: the picture stands still with a mark on it, and plays when it is opened (view.js)
      reel.removeAttribute("autoplay"); reel.pause(); reel.addEventListener("play", () => { if (intro.contains(reel)) reel.pause(); });
      intro.querySelectorAll(".reel-sound").forEach(x => { x.hidden = true; });
    }
    // the film of the opening is started here and nowhere else (when it is looked at closely: view.js). It begins to load when its still stands: until then nothing competes with that
    const stands = window.__still || Promise.resolve(); let seen = true, go = () => reel.play().catch(() => {}), rest = () => reel.pause();
    if (reel && !reduce) {
      stands.then(() => new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; seen ? go() : rest(); }, { threshold: [0, .3] }).observe(reel));
      addEventListener("pageshow", e => { if (e.persisted && seen) reel.play().catch(() => {}); });      // the page as it was left
    }
    if (reel && rs) {
      // sound comes and goes softly; one thing is heard at a time (a scene that starts to sound sends "sound:claim")
      let vol = 0, to = 0, raf = 0, last = 0;
      const label = () => { const on = !reel.muted; rs.textContent = on ? tr("소리 끄기") : tr("소리 켜기"); rs.dataset.on = on; };
      const step = t => {
        const d = Math.min(.05, Math.max(0, t - last) / 1000 || .016); last = t;      // never backwards: the volume would leave its range and the fade would stop
        vol += Math.sign(to - vol) * Math.min(Math.abs(to - vol), d / (to ? 1.1 : .45)); reel.volume = vol * vol;
        if (vol !== to) { raf = requestAnimationFrame(step); return; }
        raf = 0; if (!to) { reel.muted = true; if (!seen) reel.pause(); label(); }
      };
      const fade = v => { to = v; last = performance.now(); if (!raf) raf = requestAnimationFrame(step); };
      const heard = () => !reel.muted && to > 0;
      const on = () => { if (reel.muted) { vol = 0; reel.volume = 0; reel.muted = false; } label(); fade(1);
        document.dispatchEvent(new CustomEvent("sound:claim", { detail: reel })); return reel.play(); };
      let want = reel.hasAttribute("data-sound") && sessionStorage.getItem("sound") !== "off";
      rs.addEventListener("click", () => {
        want = !heard(); try { sessionStorage.setItem("sound", want ? "on" : "off"); } catch (e) {}
        if (want) on().catch(() => {}); else { fade(0); rs.textContent = tr("소리 켜기"); rs.dataset.on = false; }
      });
      document.addEventListener("sound:claim", e => { if (e.detail !== reel && heard()) fade(0); });
      go = () => { if (want && !blocked) on().catch(quiet); else reel.play().catch(() => {}); }; rest = () => { if (heard()) fade(0); else reel.pause(); };
      // a film whose sound matters starts with it; where the browser wants a touch first, the first touch brings it in
      let blocked = want;
      const quiet = () => { blocked = true; cancelAnimationFrame(raf); raf = 0; vol = to = 0; reel.muted = true; label(); reel.play().catch(() => {}); };
      if (want) {
        const first = e => { if (e.target.closest && e.target.closest(".reel-sound")) { blocked = false; off(); return; }
          if (!want || !blocked) { off(); return; }
          if (!seen) return;
          on().then(() => { blocked = false; off(); }).catch(quiet); };
        const evs = ["pointerup", "touchend", "keydown"], off = () => evs.forEach(k => removeEventListener(k, first, true));
        evs.forEach(k => addEventListener(k, first, true));
        stands.then(() => { if (!want || !blocked) return; const p = on(); if (p) p.then(() => { blocked = false; off(); }).catch(quiet); });
      }
    }

    // by keyboard: left the work before, right the next one, Esc all of them. Only while nothing else on the page listens to the keys: a scene, the game, a film, the viewer
    const more = document.querySelectorAll(".p-more a"), next = document.querySelector(".p-next"), H = document.documentElement, all = document.querySelector('.bar a[href$="#rooms"]');
    if (more[1] && all) more[1].addEventListener("click", x => { if (x.metaKey || x.ctrlKey || x.shiftKey || x.altKey) return; x.preventDefault(); all.click(); });      // the same way out as from the header (enter.js)
    addEventListener("keydown", x => {
      const k = ["ArrowLeft", "ArrowRight", "Escape"].indexOf(x.key), a = document.activeElement; if (k < 0 || x.defaultPrevented || x.repeat || x.metaKey || x.ctrlKey || x.altKey || x.shiftKey) return;
      if (S.busy && S.busy() || /in-flight|bs-lock|viewing/.test(H.className) || a && a.closest(".fx, .pl.on, input, textarea, select")) return;
      if ([...document.querySelectorAll(".fx")].some(f => { const r = f.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > innerHeight * .35; })) return;      // a scene on the screen may be in use
      const to = [more[0], next, all][k]; if (!to) return; const r = to.getBoundingClientRect();
      k === 2 || k === 1 && r.top < innerHeight * .8 && r.bottom > innerHeight * .2 ? to.click() : location.href = to.href;      // the next work opens from its picture, when that can be seen
    });

    // a slow unveiling as each picture enters
    if (!reduce) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
        { rootMargin: "0px 0px -10% 0px" });
      document.querySelectorAll(".grp .t").forEach(f => { f.classList.add("rv"); f.style.setProperty("--n", [...f.parentElement.children].indexOf(f)); io.observe(f); });
      arrive(".p-words", "soft"); arrive(".p-facts, .ch, .grp > .k, .tb, .p-ask", "drawn"); document.documentElement.classList.add("set");
    }
  }
})();
