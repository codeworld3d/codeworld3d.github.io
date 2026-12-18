(function () {
  "use strict";

  const C = Object.assign({ ours: "#2f6db5", learned: "#8e969f", code: "#b8661f", ink: "#16191d", ink2: "#3d454e", muted: "#69737d", line: "#e3e6ea" },
    window.CW_CHART_COLORS || {});
  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    const t = el("text", Object.assign({ x: x, y: y }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }
  function rng(n) {
    let s = n >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function shuffle(a, r) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const fmt = (v) => v.toFixed(1);
  const STILL = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const QUIET = STILL || saveData;

  const tip = document.getElementById("tip");
  function bindTip(node, html) {
    node.addEventListener("mouseenter", () => { tip.innerHTML = html; tip.style.opacity = 1; });
    node.addEventListener("mousemove", (e) => {
      const w = tip.offsetWidth;
      tip.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 12) + "px";
      tip.style.top = e.clientY + 14 + "px";
    });
    node.addEventListener("mouseleave", () => { tip.style.opacity = 0; });
  }

  const topbar = document.getElementById("topbar");
  const hero = document.querySelector(".hero");
  if (hero && "IntersectionObserver" in window) {
    new IntersectionObserver((es) => es.forEach((e) => topbar.classList.toggle("solid", !e.isIntersecting)),
      { rootMargin: "-60px 0px 0px 0px" }).observe(hero);
  } else {
    topbar.classList.add("solid");
  }

  if (topbar) {
    const dim = () => topbar.classList.toggle("dim", window.scrollY > 24);
    addEventListener("scroll", dim, { passive: true }); dim();
  }

  const nav = topbar && topbar.querySelector("nav");
  if (nav) {
    const more = () => nav.classList.toggle("more", nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
    nav.addEventListener("scroll", more, { passive: true }); addEventListener("resize", more); more();
  }

  (function () {
    const strip = document.querySelector(".keynums");
    const tiles = strip ? [...strip.querySelectorAll(".kn[data-v]")] : [];
    if (!tiles.length) return;
    const parts = tiles.map((t) => {
      const cnt = t.querySelector(".cnt"), final = cnt.textContent, v = parseFloat(t.dataset.v);
      const sr = document.createElement("span");
      sr.className = "sr"; sr.textContent = final; cnt.after(sr); cnt.setAttribute("aria-hidden", "true");
      const bar = document.createElement("div");
      bar.className = "kn-bar"; bar.setAttribute("aria-hidden", "true");
      bar.innerHTML = '<i class="area"></i><i class="track"><i class="fill"></i></i>';
      t.prepend(bar);
      return { t, cnt, bar, final, v };
    });
    parts.forEach((p) => p.bar.style.setProperty("--p", p.v));
    if (STILL || !("IntersectionObserver" in window) || !window.requestAnimationFrame) return;
    const DUR = 800, STAGGER = 60, EASE = "cubic-bezier(0.33, 1, 0.68, 1)", ease = (x) => 1 - Math.pow(1 - x, 3);
    const size = () => parts.forEach((p) => {
      const now = p.cnt.textContent;
      p.cnt.style.minWidth = "";
      p.cnt.textContent = p.final;
      p.cnt.style.minWidth = (p.cnt.getBoundingClientRect().width / parseFloat(getComputedStyle(p.cnt).fontSize)).toFixed(3) + "em";
      p.cnt.textContent = now;
    });
    const start = (p, delay) => {
      p.t.style.setProperty("--d", (delay / 1000).toFixed(2) + "s");
      p.t.classList.add("kn-in");
      p.bar.querySelectorAll(".area, .fill").forEach((el) => {
        if (el.animate) el.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: DUR, delay, easing: EASE, fill: "backwards" });
      });
      const t0 = performance.now() + delay;
      const tick = (now) => {
        const x = Math.min(1, Math.max(0, (now - t0) / DUR));
        p.cnt.textContent = x < 1 ? fmt(p.v * ease(x)) : p.final;
        if (x < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    strip.classList.add("kn-wait");
    parts.forEach((p) => { p.cnt.textContent = fmt(0); });
    size();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    const io = new IntersectionObserver((es) => {
      es.filter((e) => e.isIntersecting).map((e) => parts.find((p) => p.t === e.target))
        .sort((a, b) => parts.indexOf(a) - parts.indexOf(b))
        .forEach((p, k) => { io.unobserve(p.t); start(p, k * STAGGER); });
    }, { threshold: 0.2 });
    parts.forEach((p) => io.observe(p.t));
  })();

  (function highlightsIn() {
    const sec = document.getElementById("highlights"), list = sec && sec.querySelector(".highlights");
    if (!list || STILL || !("IntersectionObserver" in window)) return;
    list.querySelectorAll("li").forEach((li, i) => li.style.setProperty("--i", i));
    sec.classList.add("pre");
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { sec.classList.add("go"); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(list);
  })();

  document.querySelectorAll('[role="tablist"]').forEach((tl) => tl.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const tabs = [...tl.querySelectorAll('[role="tab"]')], i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const j = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[j].focus(); tabs[j].click();
  }));

  const wv = document.getElementById("wallvid");
  if (wv && hero && !QUIET && window.innerWidth >= 700 && "IntersectionObserver" in window) {
    wv.addEventListener("playing", () => {
      wv.classList.add("on");
      document.getElementById("wall").classList.add("off");
    }, { once: true });
    new IntersectionObserver((es) => {
      if (es[0].isIntersecting) { if (!wv.getAttribute("src")) wv.src = wv.dataset.src; wv.play().catch(() => {}); }
      else if (!wv.paused) wv.pause();
    }).observe(hero);
  }

  fetch("static/data/wall.json").then((r) => r.json()).then((tiles) => {
    const wall = document.getElementById("wall");
    const r = rng(20261216);
    shuffle(tiles, r);
    for (let i = 1; i < tiles.length; i++) {
      if (tiles[i].cat === "noise" && tiles[i - 1].cat === "noise") {
        const j = (i + 3) % tiles.length;
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }
    }
    const small = window.innerWidth < 560;
    const tileH = small ? 130 : 178;
    const nRows = Math.max(3, Math.ceil((wall.offsetHeight || 900) / tileH));
    const perRow = Math.ceil(tiles.length / nRows) + 4;
    for (let k = 0; k < nRows; k++) {
      const row = document.createElement("div");
      row.className = "wall-row" + (k % 2 ? " rev" : "");
      const items = [];
      for (let i = 0; i < perRow; i++) items.push(tiles[(k * 7 + i * 3) % tiles.length]);
      const make = (t) => {
        const d = document.createElement("div");
        d.className = "tile";
        d.innerHTML = '<img class="a" alt="" decoding="async" src="' + t.a + '"><img class="b" alt="" decoding="async" src="' + t.b + '">';
        d.querySelector(".b").style.setProperty("--d", (-r() * 9).toFixed(2) + "s");
        return d;
      };
      items.concat(items).forEach((t) => row.appendChild(make(t)));
      row.style.animationDuration = (130 + 25 * (k % 3)) + "s";
      wall.appendChild(row);
    }
  }).catch(() => {});

  const LABELS = { camera: "Camera viewpoint", robot: "Robot initial state", language: "Language instruction", light: "Lighting", background: "Background", noise: "Sensor noise", layout: "Object layout", robotwin: "RoboTwin 2.0, randomized" };
  const TABS = { camera: "Camera", robot: "Robot", language: "Language", light: "Light", background: "Background", noise: "Noise", layout: "Layout", robotwin: "RoboTwin 2.0" };
  const SUITES = { libero_spatial: "LIBERO-Spatial", libero_object: "LIBERO-Object", libero_goal: "LIBERO-Goal", libero_10: "LIBERO-Long", robotwin2: "RoboTwin 2.0 (C2R)" };
  const vio = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) {
      if (!v.getAttribute("src")) v.src = v.dataset.src;
      if (!QUIET && !v.dataset.user) v.play().catch(() => {});
    } else if (!v.paused) v.pause();
  }), { threshold: 0.35 }) : null;

  function videoFrame(ep, label) {
    const fr = document.createElement("div");
    fr.className = "frame vid paused";
    fr.style.aspectRatio = ep.w + " / " + ep.h;
    fr.tabIndex = 0;
    fr.setAttribute("role", "button");
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.poster = ep.poster; v.dataset.src = ep.video; v.width = ep.w; v.height = ep.h;
    v.setAttribute("aria-label", label);
    const st = document.createElement("span"); st.className = "vstate"; st.setAttribute("aria-hidden", "true");
    fr.append(v, st);
    if (ep.sbs) {
      const l = document.createElement("span"); l.className = "half l"; l.textContent = "policy's camera input";
      const r = document.createElement("span"); r.className = "half r"; r.textContent = "same view without noise";
      fr.append(l, r);
    }
    const sync = () => {
      fr.classList.toggle("paused", v.paused);
      fr.setAttribute("aria-label", (v.paused ? "Play" : "Pause") + " video: " + label);
    };
    v.addEventListener("play", sync); v.addEventListener("pause", sync);
    const toggle = () => {
      if (!v.getAttribute("src")) v.src = v.dataset.src;
      if (v.paused) { delete v.dataset.user; v.play().catch(() => {}); } else { v.dataset.user = "1"; v.pause(); }
    };
    fr.addEventListener("click", toggle);
    fr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    sync();
    if (vio) vio.observe(v); else v.src = ep.video;
    return { fr: fr, v: v };
  }

  fetch("static/data/gallery.json").then((r) => r.json()).then((gal) => {
    const tabs = document.getElementById("galtabs");
    const grid = document.getElementById("gallery");
    const order = ["camera", "robot", "language", "light", "background", "noise", "layout", "robotwin"].filter((k) => gal[k]);
    let timers = [], vids = [];
    function show(key, fromClick) {
      if (fromClick && history.replaceState) history.replaceState(null, "", "#examples-" + key);
      timers.forEach(clearInterval); timers = [];
      vids.forEach((v) => { if (vio) vio.unobserve(v); v.pause(); v.removeAttribute("src"); v.load(); }); vids = [];
      tabs.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", b.dataset.k === key ? "true" : "false"));
      grid.innerHTML = "";
      grid.classList.toggle("wide", gal[key].some((ep) => ep.sbs));
      gal[key].forEach((ep) => {
        const card = document.createElement("div");
        card.className = "flip";
        const label = (key === "robotwin" ? "RoboTwin 2.0" : LABELS[key] + " perturbation") + ": " + ep.task;
        if (ep.video) {
          const o = videoFrame(ep, label);
          card.appendChild(o.fr); vids.push(o.v);
        } else {
          const fr = document.createElement("div"); fr.className = "frame";
          fr.innerHTML = '<img alt="" src="' + ep.frames[0] + '">';
          const range = document.createElement("input");
          range.type = "range"; range.min = 0; range.max = ep.frames.length - 1; range.value = 0;
          range.setAttribute("aria-label", "Step through the episode");
          card.append(fr, range);
          const img = fr.querySelector("img"); img.alt = label;
          ep.frames.forEach((f) => { const im = new Image(); im.src = f; });
          let auto = true;
          range.addEventListener("input", () => { auto = false; img.src = ep.frames[+range.value]; });
          timers.push(setInterval(() => {
            if (!auto || document.hidden) return;
            const v = (+range.value + 1) % ep.frames.length;
            range.value = v; img.src = ep.frames[v];
          }, 700));
        }
        const m1 = document.createElement("div"); m1.className = "meta";
        m1.innerHTML = "<span></span>"; m1.classList.add("q");
        m1.firstChild.textContent = ep.suite === "robotwin2" ? "Task: " + ep.task
          : (ep.original ? "Instruction given to the robot: “" + ep.task + "”" : "“" + ep.task + "”");
        if (ep.original) {
          const m0 = document.createElement("div"); m0.className = "meta orig";
          m0.innerHTML = "<span></span>";
          m0.firstChild.textContent = "Original instruction: “" + ep.original + "”";
          card.append(m1, m0); m1.dataset.done = "1";
        }
        const m2 = document.createElement("div"); m2.className = "meta"; m2.style.paddingTop = "0";
        m2.innerHTML = '<span></span><span class="badge-ok">solved</span>';
        m2.firstChild.textContent = (SUITES[ep.suite] || ep.suite) + (key === "robotwin" ? "" : " · " + LABELS[key]);
        if (m1.dataset.done) card.append(m2); else card.append(m1, m2);
        grid.appendChild(card);
      });
    }
    const want = (location.hash.match(/^#examples-(\w+)$/) || [])[1];
    const first = order.includes(want) ? want : order[0];
    order.forEach((k) => {
      const b = document.createElement("button");
      b.className = "tab"; b.dataset.k = k; b.setAttribute("role", "tab"); b.textContent = TABS[k]; b.title = LABELS[k];
      b.addEventListener("click", () => show(k, true));
      tabs.appendChild(b);
    });
    show(first);
    addEventListener("hashchange", () => {
      const k = (location.hash.match(/^#examples-(\w+)$/) || [])[1];
      if (k && order.includes(k)) { show(k); document.getElementById("examples").scrollIntoView({ block: "start" }); }
    });
    if (want === first) {
      const go = () => document.getElementById("examples").scrollIntoView({ behavior: "instant", block: "start" });
      if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
    }
  }).catch(() => {});

  const copy = document.getElementById("copybib");
  if (copy) copy.addEventListener("click", () => {
    const t = document.getElementById("bibtex").textContent;
    const say = (m) => { copy.textContent = m; setTimeout(() => (copy.textContent = "Copy"), 1800); };
    const fallback = () => {
      const r = document.createRange(); r.selectNodeContents(document.getElementById("bibtex"));
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      say("Press Ctrl+C");
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(() => say("Copied"), fallback); else fallback();
  });
})();
