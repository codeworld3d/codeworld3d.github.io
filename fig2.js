(function () {
  "use strict";
  const svg = document.getElementById("f2anim"), stage = document.querySelector(".f2-stage");
  if (!svg || !stage) return;
  const NS = "http://www.w3.org/2000/svg";
  const C = {
    ink: "#16191d", ink2: "#3d454e", muted: "#69737d", grey: "#8a939c", line: "#dde1e6", line2: "#c3c9d0",
    band: "#eef0f3", soft2: "#f8f9fa", red: "#c7000b", redT: "#fdf2f2", redT2: "#f6d4d6",
    cabTop: "#c9d1da", cabFront: "#a7b2be", cabSide: "#8d99a6", obj: "#e4e7eb", occl: "#c3c9d0",
  };
  const SANS = "Inter, Helvetica Neue, Arial, sans-serif", MONO = "JetBrains Mono, ui-monospace, Menlo, monospace";
  const f1 = (v) => String(Math.round(v * 10) / 10);

  function el(tag, a, p) {
    const e = document.createElementNS(NS, tag);
    if (a) for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]);
    (p || svg).appendChild(e);
    return e;
  }
  const G = (p, a) => el("g", a, p);
  const R = (p, x, y, w, h, r, a) => el("rect", Object.assign({ x, y, width: w, height: h, rx: r || 0 }, a), p);
  const Ln = (p, x1, y1, x2, y2, a) => el("line", Object.assign({ x1, y1, x2, y2 }, a), p);
  const Pa = (p, d, a) => el("path", Object.assign({ d }, a), p);
  const Ci = (p, cx, cy, r, a) => el("circle", Object.assign({ cx, cy, r }, a), p);
  const El = (p, cx, cy, rx, ry, a) => el("ellipse", Object.assign({ cx, cy, rx, ry }, a), p);
  function Tx(p, x, y, s, a) { const t = el("text", Object.assign({ x, y, "font-family": SANS }, a), p); t.textContent = s; return t; }
  const attr = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
  const S = (c, w, extra) => Object.assign({ fill: "none", stroke: c, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }, extra);
  const poly = (pts) => "M" + pts.map((v) => f1(v[0]) + " " + f1(v[1])).join(" L") + " Z";
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",") + ")"; };
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const ramp = (t, a, b) => easeIO(clamp01((t - a) / (b - a)));
  const win = (t, a, b, f) => Math.min(ramp(t, a, a + f), 1 - ramp(t, b - f, b));

  const defs = el("defs");
  let clipN = 0;
  function clip(x, y, w, h, r) { const id = "f2c" + clipN++; R(el("clipPath", { id }, defs), x, y, w, h, r); return "url(#" + id + ")"; }
  const dg = el("linearGradient", { id: "f2depth", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el("stop", { offset: "0", "stop-color": "#eef0f3" }, dg);
  el("stop", { offset: "1", "stop-color": "#a3adb7" }, dg);

  function head(p, x, y, ang, len) {
    const L = len || 15, s = 0.5;
    return Pa(p, "M" + f1(x - L * Math.cos(ang - s)) + " " + f1(y - L * Math.sin(ang - s)) + " L" + f1(x) + " " + f1(y) +
      " L" + f1(x - L * Math.cos(ang + s)) + " " + f1(y - L * Math.sin(ang + s)));
  }
  function arrow(p, pts, col, w) {
    const g = G(p, S(col || C.ink2, w || 3.4));
    Pa(g, "M" + pts.map((q) => q.join(" ")).join(" L"));
    const n = pts.length;
    head(g, pts[n - 1][0], pts[n - 1][1], Math.atan2(pts[n - 1][1] - pts[n - 2][1], pts[n - 1][0] - pts[n - 2][0]));
    g._base = col || C.ink2; g._w = w || 3.4;
    return g;
  }
  function pulse(g, v) { attr(g, { stroke: v > 0.001 ? mix(g._base, C.red, v) : g._base, "stroke-width": f1(g._w + 1.6 * v) }); }

  function makeArm(p, o) {
    const g = G(p, S(o.col || C.ink2, o.w || 3, o.dash ? { "stroke-dasharray": o.dash } : null));
    const plate = Pa(g, "", o.tube ? { "stroke-width": 6 } : null), links = [0, 1, 2].map(() => Ln(g, 0, 0, 0, 0));
    const inner = o.tube ? [0, 1, 2].map(() => Ln(g, 0, 0, 0, 0, { stroke: "#fff", "stroke-width": o.w - 6 })) : [];
    const grip = Pa(g, "", o.tube ? { "stroke-width": 4.5 } : null);
    const joints = [0, 1, 2].map(() => Ci(g, 0, 0, o.r || 5, { fill: o.jfill || "#fff", "stroke-width": o.tube ? 3.5 : null }));
    function draw(q, open) {
      let x = o.x, y = o.y, a = o.base;
      const P = [[x, y]];
      for (let i = 0; i < 3; i++) { a += q[i]; x += o.L[i] * Math.cos(a); y += o.L[i] * Math.sin(a); P.push([x, y]); }
      const nx = -Math.sin(o.base), ny = Math.cos(o.base), bw = o.bw || 14;
      plate.setAttribute("d", "M" + f1(o.x - nx * bw) + " " + f1(o.y - ny * bw) + " L" + f1(o.x + nx * bw) + " " + f1(o.y + ny * bw));
      for (let i = 0; i < 3; i++) {
        const seg = { x1: f1(P[i][0]), y1: f1(P[i][1]), x2: f1(P[i + 1][0]), y2: f1(P[i + 1][1]) };
        attr(links[i], seg); if (inner[i]) attr(inner[i], seg);
      }
      for (let i = 0; i < 3; i++) attr(joints[i], { cx: f1(P[i][0]), cy: f1(P[i][1]) });
      const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, fl = o.fl || 10;
      const hw = (o.gw || 8) * (0.5 + 0.5 * (open == null ? 1 : open));
      const ex = P[3][0], ey = P[3][1];
      grip.setAttribute("d", "M" + f1(ex + px * hw + ux * fl) + " " + f1(ey + py * hw + uy * fl) + " L" + f1(ex + px * hw) + " " + f1(ey + py * hw) +
        " L" + f1(ex - px * hw) + " " + f1(ey - py * hw) + " L" + f1(ex - px * hw + ux * fl) + " " + f1(ey - py * hw + uy * fl));
    }
    function ik(tx, ty, phi, elbow) {
      const k = (o.fl || 10) + o.L[2], wx = tx - k * Math.cos(phi), wy = ty - k * Math.sin(phi);
      const dx = wx - o.x, dy = wy - o.y, l1 = o.L[0], l2 = o.L[1];
      const c = Math.max(-1, Math.min(1, (dx * dx + dy * dy - l1 * l1 - l2 * l2) / (2 * l1 * l2)));
      const e = (elbow || 1) * Math.acos(c), a1 = Math.atan2(dy, dx) - Math.atan2(l2 * Math.sin(e), l1 + l2 * Math.cos(e));
      return [a1 - o.base, e, phi - a1 - e];
    }
    return { g, pose: (tx, ty, phi, open, elbow) => draw(ik(tx, ty, phi, elbow || o.elbow), open) };
  }

  function bottlePath(cx, by, h, w) {
    return "M" + f1(cx - w) + " " + f1(by) + " V" + f1(by - 0.56 * h) + " Q" + f1(cx - w) + " " + f1(by - 0.7 * h) + " " + f1(cx - 0.38 * w) + " " + f1(by - 0.76 * h) +
      " V" + f1(by - h) + " H" + f1(cx + 0.38 * w) + " V" + f1(by - 0.76 * h) + " Q" + f1(cx + w) + " " + f1(by - 0.7 * h) + " " + f1(cx + w) + " " + f1(by - 0.56 * h) +
      " V" + f1(by) + " Z";
  }
  function bowl(p, cx, cy, rx, ry, depth, a) {
    Pa(p, "M" + f1(cx - rx) + " " + f1(cy) + " Q" + f1(cx) + " " + f1(cy + depth * 2) + " " + f1(cx + rx) + " " + f1(cy) + " Z", a);
    El(p, cx, cy, rx, ry, a);
  }
  function frameScene(p, X, Y, W, H) {
    const u = (a) => X + a * W, v = (b) => Y + b * H, g = G(p, S(C.ink2, 2.6));
    Ln(g, u(0), v(0.6), u(1), v(0.52), { stroke: C.line2 });
    Pa(g, poly([[u(0.03), v(0.42)], [u(0.28), v(0.42)], [u(0.28), v(1.02)], [u(0.03), v(1.02)]]), { fill: "#fff" });
    Pa(g, poly([[u(0.03), v(0.42)], [u(0.09), v(0.35)], [u(0.34), v(0.35)], [u(0.28), v(0.42)]]), { fill: "#fff" });
    Pa(g, poly([[u(0.28), v(0.42)], [u(0.34), v(0.35)], [u(0.34), v(0.95)], [u(0.28), v(1.02)]]), { fill: "#fff" });
    for (const b of [0.58, 0.74, 0.9]) Ln(g, u(0.03), v(b), u(0.28), v(b));
    for (const b of [0.5, 0.66, 0.82]) Ln(g, u(0.12), v(b), u(0.19), v(b));
    const bottle = Pa(g, bottlePath(u(0.45), v(0.8), 0.32 * H, 0.032 * W), { fill: "#fff" });
    bowl(g, u(0.62), v(0.85), 0.085 * W, 0.028 * H, 0.05 * H, { fill: "#fff" });
    El(g, u(0.86), v(0.9), 0.1 * W, 0.04 * H, { fill: "#fff" });
    El(g, u(0.86), v(0.9), 0.055 * W, 0.022 * H);
    return { bottle };
  }
  function isoScene(p, X, Y, W, H, sem) {
    const g = G(p, S(sem ? C.line2 : C.ink2, 2.6));
    const BL = [0.15, 0.42], BR = [0.97, 0.26], FR = [0.93, 0.78], FL = [0.03, 0.95];
    const q = (a, b, h) => {
      const x = (1 - a) * (1 - b) * BL[0] + a * (1 - b) * BR[0] + a * b * FR[0] + (1 - a) * b * FL[0];
      const y = (1 - a) * (1 - b) * BL[1] + a * (1 - b) * BR[1] + a * b * FR[1] + (1 - a) * b * FL[1];
      return [X + x * W, Y + (y - (h || 0)) * H];
    };
    const dn = (v) => [v[0], v[1] + 0.05 * H];
    Pa(g, poly([q(0, 0), q(1, 0), q(1, 1), q(0, 1)]), { fill: sem ? "#f1f3f5" : "#f7f2ea" });
    Pa(g, poly([q(0, 1), q(1, 1), dn(q(1, 1)), dn(q(0, 1))]), { fill: sem ? "#e2e6ea" : "#ece3d5" });
    Pa(g, poly([q(1, 0), q(1, 1), dn(q(1, 1)), dn(q(1, 0))]), { fill: sem ? "#d6dbe1" : "#e3d8c7" });
    if (!sem) for (const b of [0.16, 0.36, 0.58, 0.8]) Pa(g, "M" + q(0.02, b).map(f1).join(" ") + " L" + q(0.98, b + 0.02).map(f1).join(" "), { stroke: "#e6dccb", "stroke-width": 2 });
    function box(a0, a1, b0, b1, h, fills) {
      const side = Pa(g, poly([q(a1, b0), q(a1, b1), q(a1, b1, h), q(a1, b0, h)]), { fill: fills[2] });
      const front = Pa(g, poly([q(a0, b1), q(a1, b1), q(a1, b1, h), q(a0, b1, h)]), { fill: fills[1] });
      const top = Pa(g, poly([q(a0, b0, h), q(a1, b0, h), q(a1, b1, h), q(a0, b1, h)]), { fill: fills[0] });
      return { side, front, top, q0: q(a0, b1), q1: q(a1, b1), q2: q(a1, b1, h), q3: q(a0, b1, h) };
    }
    const lerp = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
    const white = ["#fff", "#fff", "#fff"], grey = [C.obj, C.obj, C.obj];
    const sticks = sem ? grey : ["#f1e2c8", "#e8d3b0", "#e8d3b0"];
    box(0.36, 0.5, 0.05, 0.09, 0.012, sticks); box(0.38, 0.52, 0.11, 0.15, 0.012, sticks);
    const cab = box(0.05, 0.3, 0.08, 0.42, 0.3, sem ? grey : white);
    const over = sem ? box(0.05, 0.3, 0.08, 0.42, 0.3, [C.cabTop, C.cabFront, C.cabSide]) : null;
    for (const f of [0.25, 0.5, 0.75]) {
      const A = lerp(cab.q0, cab.q3, f), B = lerp(cab.q1, cab.q2, f);
      Pa(g, "M" + A.map(f1).join(" ") + " L" + B.map(f1).join(" "), { stroke: sem ? C.line2 : C.ink2 });
      const m = lerp(lerp(cab.q0, cab.q3, f + 0.12), lerp(cab.q1, cab.q2, f + 0.12), 0.5);
      if (!sem) Pa(g, "M" + f1(m[0] - 9) + " " + f1(m[1] + 1) + " L" + f1(m[0] + 9) + " " + f1(m[1] - 1));
    }
    if (over) for (const k of ["side", "front", "top"]) attr(over[k], { stroke: "none", opacity: 0 });
    const b0 = q(0.4, 0.3);
    const bot = Pa(g, bottlePath(b0[0], b0[1], 0.24 * H, 0.016 * W), { fill: sem ? C.obj : "#fff" });
    const botOver = sem ? Pa(g, bottlePath(b0[0], b0[1], 0.24 * H, 0.016 * W), { fill: C.red, stroke: "none", opacity: 0 }) : null;
    box(0.68, 0.87, 0.3, 0.56, 0.035, sem ? grey : white);
    const sc = q(0.775, 0.43, 0.035);
    El(g, sc[0], sc[1], 0.05 * W, 0.022 * H, { fill: sem ? C.obj : "#fff" });
    if (!sem) El(g, sc[0], sc[1], 0.028 * W, 0.012 * H);
    const bw = q(0.5, 0.56);
    bowl(g, bw[0], bw[1] - 0.045 * H, 0.055 * W, 0.022 * H, 0.032 * H, { fill: sem ? C.obj : "#fff" });
    box(0.6, 0.65, 0.7, 0.77, 0.045, sem ? grey : white);
    const pl = q(0.33, 0.78);
    El(g, pl[0], pl[1], 0.06 * W, 0.024 * H, { fill: sem ? C.obj : "#fff" });
    El(g, pl[0], pl[1], 0.035 * W, 0.014 * H);
    return { cab: over ? [over.side, over.front, over.top] : [], bot: botOver };
  }
  function frontThumb(p, X, Y, W, H, depth) {
    const g = G(p, { "clip-path": clip(X, Y, W, H, 6) });
    R(g, X, Y, W, H, 0, { fill: depth ? "url(#f2depth)" : "#fff" });
    const u = (a) => X + a * W, v = (b) => Y + b * H;
    const line = depth ? { fill: "none", stroke: "none" } : S(C.ink2, 2.4);
    const fillOf = (c) => (depth ? { fill: c, stroke: "none" } : { fill: "#fff" });
    const s = G(g, line);
    if (!depth) Ln(s, u(0), v(0.44), u(1), v(0.4), { stroke: C.line2 });
    const arm = makeArm(g, { x: u(0.5), y: v(0.42), base: -Math.PI / 2, L: [0.15 * H, 0.14 * H, 0.05 * H], fl: 0.045 * H, gw: 0.03 * W, r: depth ? 0 : 3.6,
      w: depth ? 7 : 2.4, col: depth ? "#b9c1c9" : C.ink2, elbow: -1 });
    arm.pose(u(0.62), v(0.28), Math.PI / 2, 1);
    Pa(s, poly([[u(-0.02), v(0.56)], [u(0.3), v(0.56)], [u(0.3), v(1.02)], [u(-0.02), v(1.02)]]), fillOf("#7e8995"));
    if (!depth) for (const b of [0.7, 0.85]) Ln(s, u(0), v(b), u(0.3), v(b));
    Pa(s, bottlePath(u(0.47), v(0.74), 0.22 * H, 0.03 * W), fillOf("#8c96a0"));
    bowl(s, u(0.6), v(0.76), 0.075 * W, 0.022 * H, 0.04 * H, fillOf("#9aa3ad"));
    El(s, u(0.42), v(0.9), 0.09 * W, 0.026 * H, fillOf("#a6afb8"));
    Pa(s, poly([[u(0.7), v(0.56)], [u(0.95), v(0.56)], [u(0.95), v(0.7)], [u(0.7), v(0.7)]]), fillOf("#949ea8"));
    if (!depth) { El(s, u(0.825), v(0.63), 0.07 * W, 0.03 * H); El(s, u(0.825), v(0.63), 0.035 * W, 0.015 * H); }
    R(p, X, Y, W, H, 6, S(C.line2, 2.5));
  }
  function wristThumb(p, X, Y, W, H, depth) {
    const g = G(p, { "clip-path": clip(X, Y, W, H, 6) });
    R(g, X, Y, W, H, 0, { fill: depth ? "url(#f2depth)" : "#fff" });
    const u = (a) => X + a * W, v = (b) => Y + b * H;
    const s = G(g, depth ? { stroke: "none" } : S(C.ink2, 2.4));
    const f = (c) => (depth ? { fill: c } : { fill: "#fff" });
    Pa(s, poly([[u(0.84), v(-0.02)], [u(1.02), v(-0.02)], [u(1.02), v(0.56)], [u(0.84), v(0.56)]]), f("#7e8995"));
    Ci(s, u(0.55), v(0.1), 0.13 * W, f("#a6afb8"));
    R(s, u(0.22), v(0.16), 0.08 * W, 0.12 * H, 3, f("#9aa3ad"));
    Ci(s, u(0.45), v(0.42), 0.13 * W, f("#9aa3ad")); if (!depth) Ci(s, u(0.45), v(0.42), 0.07 * W);
    Ci(s, u(0.72), v(0.5), 0.045 * W, depth ? { fill: "#7e8995" } : { fill: C.ink2 });
    for (const r of [0.2, 0.13, 0.06]) Ci(s, u(0.18), v(0.76), r * W, r === 0.2 ? f("#949ea8") : depth ? { fill: "none" } : {});
    R(g, u(0.3), v(0.88), 0.1 * W, 0.16 * H, 3, depth ? { fill: "#6f7a86" } : { fill: C.ink2 });
    R(g, u(0.6), v(0.88), 0.1 * W, 0.16 * H, 3, depth ? { fill: "#6f7a86" } : { fill: C.ink2 });
    R(p, X, Y, W, H, 6, S(C.line2, 2.5));
  }
  function icon(p, kind, x, y, col) {
    const g = G(p, S(col || C.ink2, 3));
    if (kind === "traces") { R(g, x, y, 34, 30, 5); Pa(g, "M" + (x + 5) + " " + (y + 23) + " L" + (x + 13) + " " + (y + 13) + " L" + (x + 20) + " " + (y + 19) + " L" + (x + 29) + " " + (y + 7)); }
    if (kind === "code") {
      Pa(g, "M" + x + " " + y + " H" + (x + 20) + " L" + (x + 28) + " " + (y + 8) + " V" + (y + 36) + " H" + x + " Z");
      for (const k of [12, 19, 26]) Ln(g, x + 6, y + k, x + (k === 26 ? 16 : 22), y + k);
    }
    if (kind === "branch") {
      Ci(g, x + 6, y + 18, 5.5); Ci(g, x + 28, y + 6, 5.5); Ci(g, x + 28, y + 30, 5.5);
      Ln(g, x + 11, y + 15, x + 23, y + 9); Ln(g, x + 11, y + 21, x + 23, y + 27);
    }
    if (kind === "chat") { Pa(g, "M" + x + " " + (y + 4) + " Q" + x + " " + y + " " + (x + 4) + " " + y + " H" + (x + 28) + " Q" + (x + 32) + " " + y + " " + (x + 32) + " " + (y + 4) + " V" + (y + 19) + " Q" + (x + 32) + " " + (y + 23) + " " + (x + 28) + " " + (y + 23) + " H" + (x + 12) + " L" + (x + 5) + " " + (y + 29) + " V" + (y + 23) + " Q" + x + " " + (y + 23) + " " + x + " " + (y + 19) + " Z"); Ln(g, x + 8, y + 9, x + 24, y + 9); Ln(g, x + 8, y + 15, x + 19, y + 15); }
    return g;
  }
  function badge(p, cx, cy, kind, fill) {
    const g = G(p, { opacity: 0 });
    Ci(g, cx, cy, 16, { fill });
    const s = S("#fff", 3.6);
    if (kind === "ok") Pa(g, "M" + (cx - 7) + " " + (cy + 0.5) + " L" + (cx - 2) + " " + (cy + 5.5) + " L" + (cx + 7.5) + " " + (cy - 5.5), s);
    if (kind === "no") Pa(g, "M" + (cx - 6) + " " + (cy - 6) + " L" + (cx + 6) + " " + (cy + 6) + " M" + (cx + 6) + " " + (cy - 6) + " L" + (cx - 6) + " " + (cy + 6), s);
    if (kind === "cost") Pa(g, "M" + cx + " " + (cy - 8) + " V" + (cy + 7) + " M" + (cx - 6) + " " + (cy + 1.5) + " L" + cx + " " + (cy + 7.5) + " L" + (cx + 6) + " " + (cy + 1.5), s);
    g._c = [cx, cy];
    return g;
  }
  function pop(g, v) { g.style.opacity = v; g.setAttribute("transform", v > 0.999 ? "" : "translate(" + f1(g._c[0] * (1 - (0.6 + 0.4 * v))) + " " + f1(g._c[1] * (1 - (0.6 + 0.4 * v))) + ") scale(" + (0.6 + 0.4 * v).toFixed(3) + ")"); }
  function panel(x, y, w, h, n, title, opt) {
    const o = opt || {}, g = G(svg);
    R(g, x, y, w, h, 18, { fill: o.fill || "#fff" });
    const bd = "M" + x + " " + (y + 64) + " V" + (y + 18) + " Q" + x + " " + y + " " + (x + 18) + " " + y + " H" + (x + w - 18) + " Q" + (x + w) + " " + y + " " + (x + w) + " " + (y + 18) + " V" + (y + 64) + " Z";
    Pa(g, bd, { fill: C.band });
    const bandHi = Pa(g, bd, { fill: C.redT, opacity: 0 });
    R(g, x, y, w, h, 18, S(C.line2, 3, o.dash ? { "stroke-dasharray": o.dash } : null));
    Ci(g, x + 32, y + 33, 18, { fill: C.ink2 });
    const badgeHi = Ci(g, x + 32, y + 33, 18, { fill: C.red, opacity: 0 });
    Tx(g, x + 32, y + 42.5, String(n), { "text-anchor": "middle", "font-size": 25, "font-weight": 700, fill: "#fff" });
    Tx(g, x + 65, y + 44, title, { "font-size": 32, "font-weight": 600, fill: C.ink });
    const hi = R(g, x, y, w, h, 18, S(C.red, 4.5, { opacity: 0 }));
    return { g, bandHi, badgeHi, hi };
  }
  function lightPanel(pn, border, band) {
    pn.hi.style.opacity = border; pn.badgeHi.style.opacity = Math.max(border, band); pn.bandHi.style.opacity = Math.max(border * 0.85, band);
  }
  function pill(p, x, y, w, h, s, a) {
    const g = G(p);
    const bg = R(g, x, y, w, h, h / 2, Object.assign({ fill: C.band }, a));
    const hi = R(g, x, y, w, h, h / 2, { fill: C.redT, stroke: C.red, "stroke-width": 3, opacity: 0 });
    const t = Tx(g, x + w / 2, y + h / 2 + 10, s, { "text-anchor": "middle", "font-size": 30, "font-weight": 600, fill: C.ink });
    return { g, bg, hi, t };
  }

  const inputsPill = pill(svg, 25, 18, 363, 44, "Inputs", {});
  attr(inputsPill.t, { fill: C.ink2 });
  Tx(svg, 206, 100, "Front", { "text-anchor": "middle", "font-size": 28, "font-weight": 600, fill: C.ink });
  frontThumb(svg, 22, 115, 178, 180, false); frontThumb(svg, 212, 115, 178, 180, true);
  Tx(svg, 111, 324, "RGB", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  Tx(svg, 301, 324, "Depth", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  const jointArm = makeArm(svg, { x: 168, y: 520, base: -Math.PI / 2, L: [74, 66, 30], fl: 17, gw: 11, r: 8.5, w: 12, bw: 24, elbow: 1, tube: true });
  R(svg, 146, 520, 44, 12, 3, { fill: C.ink2 });
  Tx(svg, 206, 567, "Joint angles", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  Tx(svg, 206, 625, "Wrist", { "text-anchor": "middle", "font-size": 28, "font-weight": 600, fill: C.ink });
  wristThumb(svg, 22, 640, 178, 180, false); wristThumb(svg, 212, 640, 178, 180, true);
  Tx(svg, 111, 849, "RGB", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  Tx(svg, 301, 849, "Depth", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  const scans = [[22, 115], [212, 115], [22, 640], [212, 640]].map(([x, y]) => ({ y, el: Ln(svg, x + 3, y, x + 175, y, S(C.red, 3.5, { opacity: 0 })) }));

  R(svg, 410, 22, 1980, 858, 22, S(C.line2, 3));
  R(svg, 432, 6, 356, 34, 0, { fill: "#fff" });
  const ttTitle = Tx(svg, 444, 33, "Test time · frozen code", { "font-size": 30, "font-weight": 600, fill: C.ink2 });

  const p1 = panel(430, 80, 455, 728, 1, "Perception & grounding");
  Tx(svg, 657, 183, "Textured view", { "text-anchor": "middle", "font-size": 28, "font-weight": 500, fill: C.muted });
  isoScene(svg, 445, 196, 415, 262, false);
  Tx(svg, 657, 494, "Semantic colors", { "text-anchor": "middle", "font-size": 28, "font-weight": 500, fill: C.muted });
  const sem = isoScene(svg, 445, 506, 415, 255, true);
  const legCab = R(svg, 533, 776, 19, 19, 3, { fill: C.cabFront }), legBot = R(svg, 682, 776, 19, 19, 3, { fill: C.red });
  const legCabT = Tx(svg, 559, 794, "Cabinet", { "font-size": 27, fill: C.ink2 }), legBotT = Tx(svg, 708, 794, "Bottle", { "font-size": 27, fill: C.ink2 });

  const p2 = panel(922, 80, 350, 728, 2, "3D code policy");
  R(svg, 955, 168, 285, 30, 12, { fill: "#fff", stroke: C.line2, "stroke-width": 2.5 });
  R(svg, 945, 175, 305, 30, 12, { fill: "#fff", stroke: C.line2, "stroke-width": 2.5 });
  R(svg, 935, 182, 325, 283, 14, { fill: C.soft2, stroke: C.line2, "stroke-width": 2.5 });
  Tx(svg, 952, 227, "Per-task programs", { "font-size": 30, "font-weight": 600, fill: C.ink });
  const stepBar = R(svg, 946, 255, 303, 44, 9, { fill: C.redT, opacity: 0 });
  Ln(svg, 966, 270, 966, 430, S(C.line2, 2.5));
  const steps = [["find cabinet", 0], ["find bottle", 0], ["grasp", 1], ["place", 1]].map(([s, choice], i) => {
    const y = 277 + 51 * i;
    const mk = choice ? Pa(svg, "M966 " + (y - 10) + " L976 " + y + " L966 " + (y + 10) + " L956 " + y + " Z", { fill: C.ink2 })
      : Ci(svg, 966, y, 7, { fill: "#fff", stroke: C.ink2, "stroke-width": 2.6 });
    return { y, mk, choice, t: Tx(svg, 990, y + 10, s, { "font-size": 30, fill: C.ink2 }) };
  });
  const callsA = arrow(svg, [[1078, 476], [1078, 531]], C.ink2, 3.4);
  Tx(svg, 1097, 513, "calls", { "font-size": 28, fill: C.muted });
  R(svg, 935, 542, 325, 222, 14, { fill: C.soft2, stroke: C.line2, "stroke-width": 2.5 });
  icon(svg, "code", 952, 556, C.ink2);
  Tx(svg, 994, 583, "Shared library", { "font-size": 30, "font-weight": 600, fill: C.ink });
  const cells = {};
  [["grasp", 948, 609], ["place", 1103, 609], ["move", 948, 656], ["lift", 1103, 656], ["displace", 948, 703], ["release", 1103, 703]].forEach(([s, x, y]) => {
    R(svg, x, y, 145, 40, 6, { fill: "#fff", stroke: C.line, "stroke-width": 2 });
    const hi = R(svg, x, y, 145, 40, 6, { fill: C.redT2, stroke: C.red, "stroke-width": 2.5, opacity: 0 });
    const t = Tx(svg, x + 72.5, y + 29, s, { "text-anchor": "middle", "font-family": MONO, "font-size": 27, fill: C.ink2 });
    cells[s] = { hi, t };
  });

  const p3 = panel(1310, 80, 1068, 728, 3, "Code-based explicit 3D world modeling");
  R(svg, 1326, 160, 1036, 325, 12, { fill: C.soft2, stroke: C.line, "stroke-width": 2.5 });
  Tx(svg, 1342, 195, "3D imagination", { "font-size": 30, "font-weight": 600, fill: C.ink });
  Tx(svg, 2346, 195, "Paths shown schematically", { "text-anchor": "end", "font-size": 26, fill: C.muted });
  const T0 = [0.7, 0.5];
  const cands = [
    { x: 1337, w: 331, label: "Selected", col: C.red, kind: "ok", phiG: Math.PI, hold: 0.28, grabSeg: 2,
      path: [T0, [0.72, 0.6], [0.66, 0.71], [0.58, 0.71], [0.53, 0.71], [0.49, 0.71], [0.45, 0.71],
        [0.45, 0.45], [0.3, 0.2], [0.22, 0.22], [0.21, 0.26], [0.2, 0.29], [0.2, 0.31]] },
    { x: 1680, w: 329, label: "Higher cost", col: C.grey, kind: "cost", phiG: Math.PI / 2, hold: 0.875, grabSeg: 2,
      path: [T0, [0.68, 0.2], [0.5, 0.18], [0.45, 0.3], [0.45, 0.38], [0.45, 0.46], [0.45, 0.52],
        [0.45, 0.3], [0.42, 0.04], [0.3, 0.04], [0.24, 0.04], [0.2, 0.08], [0.2, 0.12]] },
    { x: 2020, w: 331, label: "Bowl collision", col: C.grey, kind: "no", phiG: Math.PI, grabSeg: 0, hit: [0.585, 0.85],
      path: [T0, [0.8, 0.62], [0.78, 0.78], [0.68, 0.79], [0.64, 0.79], [0.6, 0.79], [0.57, 0.79]] },
  ].map((c) => {
    const Y = 210, H = 222, X = c.x, W = c.w, u = (a) => X + a * W, v = (b) => Y + b * H;
    const band = R(svg, X, Y, W, 268, 10, { fill: "#fff", stroke: C.line2, "stroke-width": 2.5 });
    const bandTint = R(svg, X + 1.5, Y + 222, W - 3, 44.5, 0, { fill: C.redT, opacity: 0 });
    const g = G(svg, { "clip-path": clip(X + 1.5, Y + 1.5, W - 3, H - 2, 9) });
    const real = frameScene(g, X, Y, W, H).bottle;
    const armOpt = { x: u(0.6), y: v(-0.05), base: Math.PI / 2, L: [0.46 * H, 0.46 * H, 0.1 * H], fl: 0.06 * H, gw: 0.05 * W, r: 5, w: 3, elbow: 1 };
    makeArm(g, Object.assign({}, armOpt, { col: C.line2 })).pose(u(T0[0]), v(T0[1]), Math.PI / 2, 1);
    const pt = (q) => f1(u(q[0])) + " " + f1(v(q[1]));
    const curve = (n) => { let d = "M" + pt(c.path[0]); for (let k = 1; k <= 3 * n; k += 3) d += " C" + pt(c.path[k]) + " " + pt(c.path[k + 1]) + " " + pt(c.path[k + 2]); return d; };
    const nseg = (c.path.length - 1) / 3, d = curve(nseg);
    const geo = Pa(defs, d);
    const grab = c.grabSeg ? Pa(defs, curve(c.grabSeg)).getTotalLength() : 0;
    const bh = 0.32 * H;
    const held = c.grabSeg ? Pa(g, bottlePath(0, 0, bh, 0.032 * W), S(c.col, 2.6, { fill: "#fff", opacity: 0 })) : null;
    const trail = Pa(g, d, S(c.col, 2.6, { pathLength: 1, "stroke-dasharray": "1 1", "stroke-dashoffset": 1, opacity: 0 }));
    const ghost = makeArm(g, Object.assign({}, armOpt, { col: c.col }));
    ghost.g.style.opacity = 0;
    let burst = null;
    if (c.hit) {
      const bx = u(c.hit[0]), by = v(c.hit[1]);
      burst = G(g, S(C.ink2, 3, { opacity: 0 }));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; Ln(burst, bx + 9 * Math.cos(a), by + 9 * Math.sin(a), bx + 17 * Math.cos(a), by + 17 * Math.sin(a)); }
    }
    const hi = R(svg, X, Y, W, 268, 10, S(C.red, 4.5, { opacity: 0 }));
    const mark = badge(svg, X + 27, Y + 27, c.kind, c.kind === "ok" ? C.red : C.grey);
    const t = Tx(svg, X + W / 2, Y + 256, c.label, { "text-anchor": "middle", "font-size": 29, "font-weight": 600, fill: C.muted });
    return Object.assign(c, { geo, len: 0, grab, held, bh, real, trail, ghost, burst, hi, mark, t, bandTint, band });
  });
  cands.forEach((c) => { c.len = c.geo.getTotalLength(); c.gf = c.grab / c.len; });
  const toAct = arrow(svg, [[1555, 489], [1555, 529]], C.ink2, 3.4);
  const actPill = pill(svg, 1465, 532, 180, 40, "Act", {});
  const dvPill = pill(svg, 1948, 532, 400, 40, "Depth verification", {});
  function actFrame(X) {
    const Y = 593, W = 195, H = 147, u = (a) => X + a * W, v = (b) => Y + b * H;
    R(svg, X, Y, W, H, 6, { fill: "#fff" });
    const g = G(svg, { "clip-path": clip(X, Y, W, H, 6) });
    const bottle = frameScene(g, X, Y, W, H).bottle;
    const arm = makeArm(g, { x: u(0.7), y: v(-0.05), base: Math.PI / 2, L: [0.45 * H, 0.45 * H, 0.11 * H], fl: 0.065 * H, gw: 0.06 * W, r: 4.2, w: 2.8, elbow: 1 });
    R(svg, X, Y, W, H, 6, S(C.line2, 2.5));
    return { arm, bottle, u, v };
  }
  const before = actFrame(1340), after = actFrame(1576);
  before.arm.pose(before.u(T0[0]), before.v(T0[1]), Math.PI / 2, 1);
  const AU = after.u, AV = after.v, apt = (q) => f1(AU(q[0])) + " " + f1(AV(q[1]));
  const GRA = [0.45, 0.71], PLA = [0.2, 0.31], RET = [0.36, 0.24];
  const graspGeo = Pa(defs, "M" + apt(T0) + " C" + apt([0.72, 0.6]) + " " + apt([0.66, 0.71]) + " " + apt([0.58, 0.71]) +
    " C" + apt([0.53, 0.71]) + " " + apt([0.49, 0.71]) + " " + apt(GRA));
  const placeGeo = Pa(defs, "M" + apt(GRA) + " C" + apt([0.45, 0.45]) + " " + apt([0.3, 0.2]) + " " + apt([0.22, 0.22]) +
    " C" + apt([0.21, 0.26]) + " " + apt([0.2, 0.29]) + " " + apt(PLA));
  const graspLen = graspGeo.getTotalLength(), placeLen = placeGeo.getTotalLength();
  const actBox = R(svg, AU(0.33), AV(0.5), 0.3 * 195, 0.36 * 147, 4, S(C.red, 3, { opacity: 0 }));
  const baArrow = arrow(svg, [[1541, 666], [1570, 666]], C.ink2, 3.4);
  Tx(svg, 1437, 776, "before", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  Tx(svg, 1673, 776, "after", { "text-anchor": "middle", "font-size": 27, fill: C.muted });
  Tx(svg, 1867, 646, "New depth", { "text-anchor": "middle", "font-size": 28, fill: C.ink2 });
  const ndArrow = arrow(svg, [[1787, 667], [1946, 667]], C.ink2, 3.4);
  R(svg, 1960, 582, 178, 205, 6, { fill: C.soft2, stroke: C.line2, "stroke-width": 2.5 });
  Pa(svg, "M2112 662 V732 M2112 668 H2047 M2112 726 H2047", S(C.line2, 7));
  const dots = [];
  (function () {
    const cx = 2030, top = 604, sh = 640, body = 666, bot = 770;
    for (let y = top; y <= bot; y += 8.6) for (let x = cx - 30; x <= cx + 30; x += 8.6) {
      const half = y < sh ? 9 : y < body ? 9 + (25 - 9) * ((y - sh) / (body - sh)) : 25;
      if (Math.abs(x - cx) > half) continue;
      const cat = y > 748 ? C.red : x > cx + 12 && y < 748 && y > 650 ? C.occl : C.ink2;
      dots.push({ e: Ci(svg, f1(x), f1(y), 2.9, { fill: cat, opacity: 0 }), k: (y - top) / (bot - top) });
    }
  })();
  const dvMark = badge(svg, 2117, 602, "ok", C.red);
  [["Verified", C.ink2], ["Contradicted", C.red], ["Occluded", C.occl]].forEach(([s, c], i) => {
    Ci(svg, 2163, 632 + 44 * i, 7.5, { fill: c });
    Tx(svg, 2181, 641 + 44 * i, s, { "font-size": 27, fill: C.ink2 });
  });

  const aIn = arrow(svg, [[394, 442], [424, 442]]), a12 = arrow(svg, [[889, 442], [917, 442]]), a23 = arrow(svg, [[1277, 442], [1305, 442]]);
  function loop(pts, label, lx, lw) {
    const d = "M" + pts.map((q) => q.join(" ")).join(" L");
    const a = arrow(svg, pts, C.grey, 3.2);
    const geo = Pa(defs, d);
    const trail = Pa(svg, d, S(C.red, 4.4, { pathLength: 1, "stroke-dasharray": "1 1", "stroke-dashoffset": 1, opacity: 0 }));
    const lab = pill(svg, lx - lw / 2, pts[1][1] - 21, lw, 42, label, { fill: "#fff", stroke: C.line2, "stroke-width": 2.5 });
    attr(lab.t, { "font-size": 28, fill: C.ink2 });
    const dot = Ci(svg, pts[0][0], pts[0][1], 9.5, { fill: C.red, opacity: 0 });
    return { a, geo, len: geo.getTotalLength(), trail, dot, lab };
  }
  const reground = loop([[2226, 160], [2226, 52], [657, 52], [657, 75]], "Re-ground", 1442, 176);
  const cont = loop([[2148, 809], [2148, 848], [1098, 848], [1098, 813]], "Continue / retry", 1622, 244);

  const offA = G(svg, S(C.grey, 3.2));
  const offLine = Pa(offA, "M836 930 V888", { "stroke-dasharray": "9 8" });
  head(offA, 836, 885, -Math.PI / 2);
  const offT = Tx(svg, 858, 917, "Offline code refinement", { "font-size": 28, "font-weight": 600, fill: C.muted });
  const p4 = panel(22, 935, 2356, 188, 4, "Offline improvement", { fill: C.soft2, dash: "12 9" });
  icon(svg, "chat", 458, 955, C.muted);
  Tx(svg, 500, 980, "LLM agents · development", { "font-size": 28, fill: C.muted });
  const trIcon = icon(svg, "traces", 64, 1041, C.ink2);
  const trT = Tx(svg, 114, 1067, "3D traces", { "font-size": 30, "font-weight": 600, fill: C.ink });
  const oa1 = arrow(svg, [[297, 1056], [381, 1056]]), oa2 = arrow(svg, [[1070, 1056], [1209, 1056]]), oa3 = arrow(svg, [[1900, 1056], [2089, 1056]]);
  function stageBox(x, kind, t1, t2) {
    R(svg, x, 1010, 662, 95, 10, { fill: "#fff", stroke: C.line2, "stroke-width": 2.5 });
    const hi = R(svg, x, 1010, 662, 95, 10, { fill: C.redT, stroke: C.red, "stroke-width": 3.5, opacity: 0 });
    icon(svg, kind, x + 18, 1037, C.ink2);
    Tx(svg, x + 73, 1045, t1, { "font-size": 30, "font-weight": 600, fill: C.ink });
    Tx(svg, x + 73, 1083, t2, { "font-size": 28, fill: C.ink2 });
    return hi;
  }
  const s1 = stageBox(393, "code", "Stage 1 · Master", "Solve development tasks");
  const s2 = stageBox(1222, "branch", "Stage 2 · Generalize", "General changes only");
  const lockG = G(svg, S(C.ink2, 3.4));
  R(lockG, 2112, 1052, 32, 25, 5, { fill: "#fff" });
  const shackle = Pa(lockG, "M2119 1052 V1043 A9 9 0 0 1 2137 1043 V1052");
  Tx(svg, 2160, 1067, "Freeze", { "font-size": 30, "font-weight": 600, fill: C.ink });

  const INTRO = 3.9, PER = 15.4;
  function at(geo, len, p) { const q = geo.getPointAtLength(len * p), q2 = geo.getPointAtLength(Math.min(len, len * p + 1)), q1 = geo.getPointAtLength(Math.max(0, len * p - 1)); return [q.x, q.y, Math.atan2(q2.y - q1.y, q2.x - q1.x)]; }
  function render(T, still) {
    const Lt = still ? 9.9 : T < INTRO ? -1 : (T - INTRO) % PER;
    const Ti = still ? 99 : T;
    const hl = (v) => (still ? 0 : v);
    const r = (a, b) => ramp(Lt, a, b), w = (a, b, f) => win(Lt, a, b, f);
    const rs = 1 - r(14.6, 15.3);

    lightPanel(p4, hl(win(Ti, 0, 3.7, 0.35)), 0);
    attr(trIcon, { stroke: mix(C.ink2, C.red, hl(win(Ti, 0.1, 0.9, 0.2))) });
    pulse(oa1, hl(win(Ti, 0.5, 1.05, 0.15)));
    s1.style.opacity = hl(win(Ti, 0.85, 1.85, 0.25));
    pulse(oa2, hl(win(Ti, 1.55, 2.1, 0.15)));
    s2.style.opacity = hl(win(Ti, 1.9, 2.9, 0.25));
    pulse(oa3, hl(win(Ti, 2.6, 3.1, 0.15)));
    const closed = still ? 1 : ramp(Ti, 2.95, 3.25);
    shackle.setAttribute("transform", "translate(0 " + f1(-9 * (1 - closed)) + ")");
    attr(lockG, { stroke: mix(C.ink2, C.red, closed) });
    const flow = hl(win(Ti, 3.1, 3.9, 0.2));
    attr(offA, { stroke: mix(C.grey, C.red, flow) });
    offLine.setAttribute("stroke-dashoffset", f1(flow > 0 ? Ti * 60 : 0));
    attr(offT, { fill: mix(C.muted, C.red, flow) });
    attr(ttTitle, { fill: mix(C.ink2, C.red, hl(win(Ti, 3.4, 4.4, 0.3))) });

    const inOn = hl(w(0, 1.05, 0.2)), sp = clamp01(Lt / 1.0);
    scans.forEach((s) => { const y = f1(s.y + 3 + 174 * sp); attr(s.el, { y1: y, y2: y }); s.el.style.opacity = inOn; });
    inputsPill.hi.style.opacity = inOn;
    pulse(aIn, hl(w(0.65, 1.2, 0.18)));
    const ph = 2 * Math.PI * T / 5.5;
    jointArm.pose(262 + 10 * Math.sin(ph), 452 + 8 * Math.sin(ph + 1.3), Math.PI / 2 + 0.1 * Math.sin(ph + 0.6), 0.7 + 0.3 * Math.sin(ph));

    lightPanel(p1, hl(w(0.85, 2.6, 0.3)), 0);
    const cabOn = still ? 1 : r(1.15, 1.6) * rs, botOn = still ? 1 : r(1.85, 2.3) * rs;
    sem.cab.forEach((f) => { f.style.opacity = cabOn; });
    sem.bot.style.opacity = botOn;
    legCab.style.opacity = 0.25 + 0.75 * cabOn; legBot.style.opacity = 0.25 + 0.75 * botOn;
    attr(legCabT, { fill: mix(C.muted, C.ink, cabOn) }); attr(legBotT, { fill: mix(C.muted, C.ink, botOn) });

    const idx = r(1.62, 1.88) + r(2.32, 2.58) + r(11.0, 11.3);
    const barOn = hl(w(0.95, 14.4, 0.25));
    attr(stepBar, { y: f1(255 + 51 * idx) }); stepBar.style.opacity = barOn;
    steps.forEach((s, i) => {
      const a = barOn * Math.max(0, 1 - Math.abs(idx - i));
      attr(s.t, { fill: mix(C.ink2, C.red, a), "font-weight": a > 0.5 ? 600 : 400 });
      if (s.choice) attr(s.mk, { fill: mix(C.ink2, C.red, a) });
      else attr(s.mk, { stroke: mix(C.ink2, C.red, a) });
    });
    pulse(callsA, hl(w(2.45, 2.95, 0.15) + w(11.1, 11.6, 0.15)));
    const cg = hl(w(2.55, 8.6, 0.3)), cp = hl(w(11.25, 13.6, 0.3));
    cells.grasp.hi.style.opacity = cg; cells.place.hi.style.opacity = cp;
    attr(cells.grasp.t, { fill: mix(C.ink2, C.red, cg) }); attr(cells.place.t, { fill: mix(C.ink2, C.red, cp) });
    pulse(a12, hl(w(2.2, 2.75, 0.15)));
    pulse(a23, hl(w(2.85, 3.35, 0.15)));

    lightPanel(p3, hl(Math.max(w(3.05, 10.3, 0.3), w(11.3, 13.6, 0.3))), 0);
    const prog = [r(3.35, 5.15), r(3.75, 6.05), r(4.15, 5.05)];
    const ends = [6.15, 6.15, 5.05];
    const sel = still ? 1 : r(6.3, 6.6) * (1 - 0.65 * r(8.5, 8.9)) * rs;
    cands.forEach((c, i) => {
      const p = still ? 1 : prog[i];
      const vis = still ? 1 : (p > 0.001 ? 1 : 0) * rs;
      c.trail.setAttribute("stroke-dashoffset", (1 - p).toFixed(4));
      c.trail.style.opacity = vis * (i ? 0.9 : 1);
      const [x, y] = at(c.geo, c.len, Math.max(0.0001, p));
      const phi = Math.PI / 2 + (c.phiG - Math.PI / 2) * easeIO(clamp01(p / (0.85 * (c.gf || 1))));
      const shut = c.gf ? clamp01((p - c.gf) / 0.04) : 0;
      const dim = i ? 1 - 0.45 * (still ? 1 : r(6.6, 7.0)) : 1;
      c.ghost.g.style.opacity = vis * dim;
      if (vis > 0) c.ghost.pose(x, y, phi, 1 - 0.6 * shut);
      if (c.held) {
        c.held.style.opacity = vis * dim * shut;
        c.held.setAttribute("transform", "translate(" + f1(x) + " " + f1(y + c.hold * c.bh) + ")");
        c.real.style.opacity = 1 - 0.85 * shut * vis;
      }
      const done = still ? 1 : r(ends[i], ends[i] + 0.3) * rs;
      pop(c.mark, done);
      if (c.burst) c.burst.style.opacity = (still ? 1 : r(5.0, 5.2) * rs) * dim;
      if (i === 0) {
        c.hi.style.opacity = sel; c.bandTint.style.opacity = sel;
        attr(c.t, { fill: mix(C.muted, C.red, still ? 1 : r(6.3, 6.6) * rs) });
      } else attr(c.t, { fill: mix(C.muted, C.ink2, done) });
    });

    pulse(toAct, hl(w(6.9, 7.45, 0.15)));
    actPill.hi.style.opacity = hl(Math.max(w(7.0, 8.8, 0.25), w(11.3, 13.4, 0.25)));
    pulse(baArrow, hl(w(7.15, 7.7, 0.15)));
    const pg = still ? 1 : r(7.3, 8.3), shA = still ? 1 : r(8.15, 8.45);
    const pp = still ? 0 : r(11.4, 12.9), rel = still ? 0 : r(12.9, 13.1), ret = still ? 0 : r(13.1, 13.6);
    let ax, ay, aphi = Math.PI, aopen;
    if (pp <= 0) {
      const q = graspGeo.getPointAtLength(graspLen * pg); ax = q.x; ay = q.y;
      aphi = Math.PI / 2 + (Math.PI / 2) * easeIO(clamp01(pg / 0.85)); aopen = 1 - 0.6 * shA;
    } else if (ret <= 0) {
      const q = placeGeo.getPointAtLength(placeLen * pp); ax = q.x; ay = q.y; aopen = 1 - 0.6 * (1 - rel);
    } else {
      ax = AU(PLA[0] + (RET[0] - PLA[0]) * ret); ay = AV(PLA[1] + (RET[1] - PLA[1]) * ret); aopen = 1;
    }
    after.arm.pose(ax, ay, aphi, aopen);
    const bx = ret > 0 ? AU(PLA[0]) : pp > 0 ? ax : AU(GRA[0]), by = ret > 0 ? AV(PLA[1]) : pp > 0 ? ay : AV(GRA[1]);
    after.bottle.setAttribute("transform", "translate(" + f1(bx - AU(GRA[0])) + " " + f1(by - AV(GRA[1])) + ")");
    const actVis = still ? 1 : Math.min(rs, T < INTRO + PER ? 1 : r(0, 0.35));
    after.arm.g.style.opacity = actVis; after.bottle.style.opacity = actVis;
    actBox.style.opacity = still ? 0 : w(8.35, 10.4, 0.25) * rs;
    pulse(ndArrow, hl(w(8.55, 9.1, 0.15)));
    dvPill.hi.style.opacity = hl(w(8.7, 10.3, 0.25));
    const pd = still ? 1 : r(8.9, 9.7), dr = still ? 1 : rs;
    dots.forEach((d) => { d.e.style.opacity = clamp01((pd * 1.25 - d.k) * 6) * dr; });
    pop(dvMark, still ? 1 : r(9.7, 9.95) * rs);

    function travel(lp, a, b) {
      const p = clamp01((Lt - a) / (b - a)), e = easeIO(p);
      const on = hl(w(a, b + 0.12, 0.12));
      const pt = lp.geo.getPointAtLength(lp.len * e);
      attr(lp.dot, { cx: f1(pt.x), cy: f1(pt.y) }); lp.dot.style.opacity = on;
      lp.trail.setAttribute("stroke-dashoffset", (1 - e).toFixed(4)); lp.trail.style.opacity = hl(w(a, b + 0.55, 0.3));
      lp.lab.hi.style.opacity = hl(w(a + 0.2, b + 0.3, 0.25));
    }
    travel(cont, 10.0, 10.9);
    lightPanel(p2, 0, hl(w(10.9, 11.55, 0.22)));
    if (focusK) [p1, p2, p3, p4].forEach((pn, i) => lightPanel(pn, i + 1 === focusK ? 1 : 0, i + 1 === focusK ? 1 : 0));
  }

  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let T = 0, last = 0, raf = 0, visible = false, mode = "anim", held = false, focusK = 0;
  function tick(now) {
    raf = 0;
    if (held || !visible || mode !== "anim" || document.hidden) { last = 0; return; }
    if (last) T += Math.min(0.1, (now - last) / 1000);
    last = now;
    render(T, false);
    raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf && !still && visible && mode === "anim" && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  render(0, still);
  if (!still && "IntersectionObserver" in window) {
    new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; kick(); }, { threshold: 0.25 }).observe(stage);
    document.addEventListener("visibilitychange", kick);
  }
  const PANEL = { 1: [430, 80, 455, 728], 2: [922, 80, 350, 728], 3: [1310, 80, 1068, 728], 4: [22, 935, 2356, 188] };
  const rr = (x, y, w, h, q) => "M" + (x + q) + " " + y + " H" + (x + w - q) + " Q" + (x + w) + " " + y + " " + (x + w) + " " + (y + q) +
    " V" + (y + h - q) + " Q" + (x + w) + " " + (y + h) + " " + (x + w - q) + " " + (y + h) + " H" + (x + q) + " Q" + x + " " + (y + h) + " " + x + " " + (y + h - q) +
    " V" + (y + q) + " Q" + x + " " + y + " " + (x + q) + " " + y + " Z";
  const fov = el("svg", { class: "f2-focus", viewBox: "0 0 2400 1142", "aria-hidden": "true", focusable: "false" });
  const veil = Pa(fov, "", { fill: "#fff", "fill-rule": "evenodd", opacity: 0.62 });
  const ring = Pa(fov, "", S(C.red, 5));
  stage.appendChild(fov);
  const scroller = stage.parentElement;
  function setFocus(k) {
    if (k === focusK) return;
    focusK = k;
    if (k) {
      const P = PANEL[k], hole = rr(P[0], P[1], P[2], P[3], 18);
      veil.setAttribute("d", "M0 0 H2400 V1142 H0 Z " + hole); ring.setAttribute("d", hole);
      if (scroller && scroller.scrollWidth > scroller.clientWidth + 2) {
        const sc = stage.clientWidth / 2400, mid = (P[0] + P[2] / 2) * sc;
        scroller.scrollTo({ left: Math.max(0, mid - scroller.clientWidth / 2), behavior: still ? "auto" : "smooth" });
      }
    }
    fov.classList.toggle("on", !!k);
    render(T, still);
  }
  const parts = document.querySelectorAll("#parts .part");
  let hoverK = 0, pinK = 0, touch = false;
  const upd = () => { const k = hoverK || pinK; parts.forEach((p) => p.classList.toggle("on", +p.dataset.k === k)); setFocus(k); };
  parts.forEach((p) => {
    const k = +p.dataset.k;
    p.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hoverK = k; upd(); } });
    p.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && hoverK === k) { hoverK = 0; upd(); } });
    p.addEventListener("pointerdown", (e) => { touch = e.pointerType !== "mouse"; });
    p.addEventListener("click", () => { if (touch) { pinK = pinK === k ? 0 : k; upd(); } });
    p.addEventListener("focus", () => { if (p.matches(":focus-visible")) { pinK = k; upd(); } });
    p.addEventListener("blur", () => { if (pinK === k && !touch) { pinK = 0; upd(); } });
  });
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" && pinK && !(e.target.closest && e.target.closest("#parts .part"))) { pinK = 0; upd(); }
  });

  svg.__seek = (t, s) => { held = true; render(t, !!s); };
  svg.__play = () => { held = false; kick(); };

  const fig = stage.closest("figure"), paper = stage.querySelector(".f2-paper");
  const tabs = document.querySelectorAll(".f2tabs .tab");
  let wp = 0, wr = 0;
  function setWipe(p) {
    paper.style.setProperty("--wa", ((p * 1.1 - 0.1) * 100).toFixed(2) + "%");
    paper.style.setProperty("--wb", (p * 1.1 * 100).toFixed(2) + "%");
  }
  function show(m) {
    if (m === mode) return;
    mode = m;
    tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.v === m)));
    if (fig) fig.classList.toggle("paper", m === "paper");
    paper.style.pointerEvents = m === "paper" ? "auto" : "none";
    paper.tabIndex = m === "paper" ? 0 : -1;
    paper.setAttribute("aria-hidden", String(m !== "paper")); svg.setAttribute("aria-hidden", String(m === "paper"));
    kick();
    cancelAnimationFrame(wr);
    const from = wp, to = m === "paper" ? 1 : 0;
    if (still) { wp = to; setWipe(wp); return; }
    const t0 = performance.now(), dur = 1000;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      wp = from + (to - from) * easeIO(k); setWipe(wp);
      if (k < 1) wr = requestAnimationFrame(step);
    })(t0);
  }
  if (paper) { setWipe(0); paper.setAttribute("aria-hidden", "true"); tabs.forEach((b) => b.addEventListener("click", () => { b.parentNode.classList.remove("glow"); show(b.dataset.v); })); }
})();

(function () {
  "use strict";
  const list = document.getElementById("parts");
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!list || still || !("IntersectionObserver" in window)) return;
  list.classList.add("pre");
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { list.classList.add("go"); io.disconnect(); }
  }, { threshold: 0.3 });
  io.observe(list);
})();
