
const COL = { exec: "#c7000b", kept: "#9aa3ad", rej: "#4b535c", ink: "#16191d" };
const FEAS_OP = 0.5;
const PERT_TEXT = { camera: "Camera viewpoint", layout: "Object layout", robot: "Robot initial state", lighting: "Lighting" };
const NOTE = {
  camera: "The front camera was turned by 66°; the code re-estimates its pose and rebuilds the scene in 3D.",
  layout: "The objects were rearranged; the code ranks the grasps of the bowl in the new layout.",
  robot: "The arm starts from a different pose; after opening the drawer, the code ranks the grasps of the bowl.",
};

let THREE = null, OrbitControls = null;
let renderer, scene, camera, controls, root, clock;
let ep = null, sel = -1, play = null, running = false, visible = false, userMoved = false;
const cache = {};
const $ = (id) => document.getElementById(id);

function bytes(s) {
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function points(s) {
  const q = new Int16Array(bytes(s).buffer), f = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) f[i] = q[i] / 1000;
  return f;
}
const LUT = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
function colours(s, wash) {
  const u = bytes(s), f = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) { const v = LUT[u[i]]; f[i] = wash ? v + (0.78 - v) * wash : v; }
  return f;
}
const M4 = (a) => new THREE.Matrix4().set(...a);

async function loadEpisode(id) {
  if (!cache[id]) cache[id] = fetch(EPS[id].json).then((r) => r.json());
  return cache[id];
}

const EPS = {
  camera: { json: "static/data/scenes/camera.json", video: "static/video/cap_008.mp4", sync: { tries: [{ opt: 14, from: 0, grasp: 31, to: 37 }], exec: { from: 37, grasp: 77, release: 145, to: 157 } } },
  layout: { json: "static/data/scenes/layout.json", video: "static/video/cap3_006.mp4", sync: { exec: { from: 0, grasp: 60, release: 147, to: 169 } } },
  robot: { json: "static/data/scenes/robot.json", video: "static/video/cap4_002.mp4", sync: { exec: { from: 130, grasp: 165, release: 236, to: 238 } } },
  lighting: { json: "assets/scenes/lighting.json", video: "static/video/cap_021.mp4", sync: { exec: { from: 146, grasp: 176, release: 250, to: 280 } } },
};
const VFPS = 20;
const SYNC = Object.fromEntries(Object.entries(EPS).map(([k, e]) => [k, e.sync]));
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator.connection && navigator.connection.saveData);
const SIDE_BY_SIDE = matchMedia("(min-width: 901px)");
let sideOn = false, holdVid = !STILL && SIDE_BY_SIDE.matches;
function vidPlay(v, force) {
  if (holdVid && !force) return;
  if (!v.getAttribute("src")) v.src = v.dataset.src;
  v.play().catch(() => {});
}
function sidePanel(d) {
  if ($("ep-pert")) $("ep-pert").textContent = d.perturbation;
  $("ep-task").textContent = "“" + d.task + "”";
  if ($("ep-note")) $("ep-note").textContent = NOTE[d.id] || d.note;
  const v = $("ep-vid"), box = v.parentNode, cap = $("ep-obs-cap");
  const strip = $("ep-strip");
  const id = d.id || current;
  if (v.dataset.ep !== id) {
    v.pause(); v.removeAttribute("src"); v.load();
    v.dataset.ep = id; v.dataset.src = EPS[id].video; v.poster = d.input;
    delete v.dataset.user;
    cap.textContent = "what the robot sees, step 0";
    v.setAttribute("aria-label", "Video of the whole episode from the front camera: " + d.task);
    if (sideOn && !STILL) vidPlay(v);
  }
  strip.innerHTML = "";
  d.frames.forEach((f) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-label", "Show step " + f.step);
    const im = document.createElement("img");
    im.src = f.src; im.alt = ""; im.loading = "lazy"; im.title = "step " + f.step;
    b.appendChild(im);
    b.addEventListener("click", () => {
      if (!v.getAttribute("src")) v.src = v.dataset.src;
      v.dataset.user = "1"; v.pause();
      introOff(false);
      follow = true;
      const ep0 = v.dataset.ep;
      const go = () => { if (v.dataset.ep === ep0) v.currentTime = Math.min((f.step + 0.5) / VFPS, Math.max(0, v.duration - 0.02)); };
      if (v.readyState >= 1) go();
      else { v.addEventListener("loadedmetadata", go, { once: true }); v.preload = "auto"; v.load(); }
      cap.textContent = "front camera, step " + f.step;
      strip.querySelectorAll("img").forEach((x) => x.classList.toggle("on", x === im));
    });
    strip.appendChild(b);
  });
}
(function sideVideo() {
  const v = $("ep-vid"), box = v.parentNode, cap = $("ep-obs-cap");
  const sync = () => {
    box.classList.toggle("paused", v.paused);
    box.setAttribute("aria-label", (v.paused ? "Play" : "Pause") + " the episode video");
    if (!v.paused) { cap.textContent = "front camera, whole episode"; $("ep-strip").querySelectorAll("img.on").forEach((x) => x.classList.remove("on")); }
  };
  v.addEventListener("play", sync); v.addEventListener("pause", sync);
  const toggle = () => { if (v.paused) { delete v.dataset.user; introOff(false); vidPlay(v, true); } else { v.dataset.user = "1"; v.pause(); } };
  box.addEventListener("click", toggle);
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  new IntersectionObserver((es) => {
    sideOn = es[0].isIntersecting;
    if (sideOn && !STILL && !v.dataset.user && v.dataset.src) vidPlay(v);
    else if (!sideOn && !v.paused) v.pause();
  }, { threshold: 0.3 }).observe(box);
  sync();
})();

let GEO = null, DOT = null;
function sharedGeometry() {
  if (GEO) return;
  const open = 0.06;
  GEO = [
    [new THREE.BoxGeometry(0.018, 0.008, 0.046), 0, open / 2 + 0.004, -0.012],
    [new THREE.BoxGeometry(0.018, 0.008, 0.046), 0, -(open / 2 + 0.004), -0.012],
    [new THREE.BoxGeometry(0.026, open + 0.016, 0.012), 0, 0, -0.041],
    [new THREE.BoxGeometry(0.022, 0.022, 0.030), 0, 0, -0.062],
  ];
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"); g.beginPath(); g.arc(32, 32, 29, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
  DOT = new THREE.CanvasTexture(c);
}
function gripper(colour, opacity) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: colour, transparent: opacity < 1, opacity: opacity, depthWrite: opacity >= 1 });
  GEO.forEach(([geo, x, y, z]) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); grp.add(m); });
  grp.matrixAutoUpdate = false;
  grp.userData.mat = mat;
  return grp;
}
function cloud(pos, col, size, opts) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const o = opts || {};
  let mat;
  if (col) {
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    mat = new THREE.PointsMaterial({ size: size, vertexColors: true, map: DOT, alphaTest: 0.5 });
  } else {
    mat = new THREE.PointsMaterial({ size: size, color: o.color, map: DOT, alphaTest: 0.5, transparent: !!o.opacity, opacity: o.opacity || 1, depthWrite: !o.opacity });
  }
  const p = new THREE.Points(g, mat);
  return p;
}
function tube(vs, colour, radius, opacity) {
  const pts = vs.filter((v, i) => i === 0 || v.distanceTo(vs[i - 1]) > 1e-4);
  if (pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const mat = new THREE.MeshLambertMaterial({ color: colour, transparent: opacity < 1, opacity: opacity });
  return new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, pts.length * 10), radius, 8, false), mat);
}
function frustum(T, K, W, H, depth) {
  const fx = K[0], fy = K[4], cx = K[2], cy = K[5];
  const M = M4(T), o = new THREE.Vector3().setFromMatrixPosition(M), cs = [];
  [[0, 0], [W, 0], [W, H], [0, H]].forEach(([u, v]) => {
    cs.push(new THREE.Vector3((u - cx) / fx * depth, -(v - cy) / fy * depth, -depth).applyMatrix4(M));
  });
  const v = [];
  cs.forEach((c, i) => { v.push(o, c, c, cs[(i + 1) % 4]); });
  const g = new THREE.BufferGeometry().setFromPoints(v);
  const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: COL.ink }));
  ls.userData.origin = o;
  return ls;
}
function status(o) { return o.executed ? "exec" : o.kept ? "kept" : "rej"; }

function build(d) {
  if (root) { scene.remove(root); root.traverse((x) => { if (x.geometry && !GEO.some((g) => g[0] === x.geometry)) x.geometry.dispose(); }); }
  root = new THREE.Group();
  scene.add(root);
  const S = { d: d, grippers: [], paths: [], labels: [] };

  root.add(cloud(points(d.scene.pts), colours(d.scene.cols, 0.2), 0.0095));
  if (d.robot) root.add(cloud(points(d.robot.pts), null, 0.004, { color: 0xb3bac2, opacity: 0.55 }));
  S.objects = d.objects.map((o) => {
    const p = points(o.pts), c = cloud(p, colours(o.cols, 0), 0.011);
    c.matrixAutoUpdate = false;
    root.add(c);
    const box = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(p, 3));
    const top = new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.max.z + 0.025);
    S.labels.push({ text: o.name, at: top });
    return c;
  });
  d.options.forEach((o, i) => {
    if (!o.grip_T) { S.grippers.push(null); return; }
    const st = status(o);
    const g = gripper(COL[st], st === "exec" ? 0.95 : FEAS_OP);
    g.matrix.copy(M4(o.grip_T));
    g.userData.i = i; g.userData.st = st;
    g.visible = st !== "rej";
    root.add(g);
    S.grippers.push(g);
  });
  S.marks = [];
  if (d.camera) {
    S.cam = frustum(d.camera.T, d.camera.K, d.camera.W, d.camera.H, 0.13);
    S.cam.visible = $("showcam").checked;
    root.add(S.cam);
    S.labels.push({ text: "estimated front camera", at: S.cam.userData.origin.clone().add(new THREE.Vector3(0, 0, 0.03)), cam: true });
  }
  const viewer = $("viewer");
  viewer.querySelectorAll(".olabel, .xmark").forEach((x) => x.remove());
  S.labels.forEach((l) => { l.el = document.createElement("span"); l.el.className = "olabel"; l.el.textContent = l.text; viewer.appendChild(l.el); });

  const ex = d.options.find((o) => o.executed);
  const bb = new THREE.Box3();
  S.objects.forEach((c) => { c.geometry.computeBoundingBox(); bb.union(c.geometry.boundingBox); });
  if (ex) pathPoses(ex).forEach((p) => bb.expandByPoint(new THREE.Vector3().setFromMatrixPosition(p.M)));
  const target = bb.isEmpty() ? new THREE.Vector3(0, 0, 0.07) : bb.getCenter(new THREE.Vector3());
  target.z = Math.max(0.05, target.z - 0.04);
  const radius = bb.isEmpty() ? 0.3 : bb.getSize(new THREE.Vector3()).length() / 2;
  let az = 0.6, elv = 0.58;
  if (d.camera) { const c = S.cam.userData.origin; az = Math.atan2(c.y - target.y, c.x - target.x) + 0.55; }
  const r = Math.max(0.6, radius / Math.sin(38 / 2 * Math.PI / 180) * 0.95);
  camera.position.set(target.x + r * Math.cos(elv) * Math.cos(az), target.y + r * Math.cos(elv) * Math.sin(az), target.z + r * Math.sin(elv));
  controls.target.copy(target);
  controls.update();
  userMoved = false;
  controls.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  return S;
}

function pathPoses(o) {
  const out = [];
  (o.path || []).forEach((seg) => seg.T.forEach((T) => out.push({ M: M4(T), held: seg.held, what: seg.what })));
  return out;
}

function select(i) {
  if (!ep) return;
  stopReplay();
  clearMarks();
  sel = i;
  const o = ep.d.options[i];
  ep.grippers.forEach((g, k) => {
    if (!g) return;
    const st = g.userData.st, on = k === i, m = g.userData.mat;
    g.visible = st !== "rej" || on;
    m.color.set(COL[st]);
    m.opacity = on ? 1 : st === "exec" ? 0.95 : FEAS_OP;
    m.transparent = m.opacity < 1; m.depthWrite = m.opacity >= 1;
  });
  ep.paths.forEach((p) => root.remove(p)); ep.paths = [];
  if (ep.ghost) { root.remove(ep.ghost); ep.ghost = null; }
  const showPath = (opt, rad, op) => {
    const vs = pathPoses(opt).map((p) => new THREE.Vector3().setFromMatrixPosition(p.M));
    const t = tube(vs, COL[status(opt)], rad, op);
    if (t) { root.add(t); ep.paths.push(t); }
  };
  ep.d.options.forEach((opt, k) => { if (opt.executed && k !== i) showPath(opt, 0.0022, 0.55); });
  showPath(o, 0.0034, 1);
  if (!o.kept && ep.grippers[i]) {
    const ps = pathPoses(o);
    addMark(new THREE.Vector3().setFromMatrixPosition(ps.length ? ps[ps.length - 1].M : ep.grippers[i].matrix));
  }
  if (o.kept && o.moved) {
    ep.ghost = cloud(points(o.moved), null, 0.0062, { color: COL[status(o)], opacity: 0.55 });
    root.add(ep.ghost);
  }
  ep.objects.forEach((c) => c.matrix.identity());
  document.querySelectorAll("#opts .opt").forEach((b, k) => { b.classList.toggle("sel", k === i); b.setAttribute("aria-pressed", String(k === i)); });
  $("optinfo").textContent = sentence(i);
  $("replay").disabled = !(o.path && o.path.length && o.kept);
  $("replay").style.opacity = $("replay").disabled ? 0.45 : 1;
}

const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
function sentence(i) {
  const opts = ep.d.options, o = opts[i], ex = opts.find((x) => x.executed), n = i + 1;
  const failed = (x) => x.kept && !x.executed && ex && ex.rank > 1 && x.rank < ex.rank && ep.d.decision.fallbacks > 0;
  if (!o.kept) return "Grasp " + n + " was rejected: " + o.reason + ".";
  if (failed(o)) return "Grasp " + n + " was ranked first and tried first, but it failed.";
  if (o.executed) {
    const t = opts.findIndex(failed);
    return t >= 0 ? "Grasp " + n + " was executed after the top-ranked grasp " + (t + 1) + " failed."
                  : "Grasp " + n + " was ranked first and executed.";
  }
  return "Grasp " + n + " is feasible and ranked " + (ORD[o.rank] || o.rank + "th") + "; it was kept as a fallback.";
}
function optionButtons() {
  const box = $("opts");
  box.innerHTML = "";
  const lab = document.createElement("span");
  lab.className = "optlab";
  lab.innerHTML = ep.d.options.length + ' <span class="w">imagined </span>grasps';
  box.appendChild(lab);
  ep.d.options.forEach((o, i) => {
    const b = document.createElement("button");
    const st = status(o);
    b.className = "opt " + (st === "exec" ? "exec" : st === "kept" ? "kept" : "rej");
    b.type = "button";
    b.textContent = i + 1;
    b.title = st === "exec" ? "executed (rank " + o.rank + ")" : st === "kept" ? "feasible, rank " + o.rank + " (" + o.steps + " control steps)" : "rejected: " + o.reason;
    b.setAttribute("aria-label", "Candidate " + (i + 1) + ", " + b.title);
    b.addEventListener("click", () => { introOff(true); followOff(); select(i); });
    box.appendChild(b);
  });
}

function addMark(at) {
  const el = document.createElement("span");
  el.className = "xmark"; el.textContent = "\u2717"; el.setAttribute("aria-hidden", "true");
  $("viewer").appendChild(el);
  const mk = { at: at, el: el };
  ep.marks.push(mk);
  return mk;
}
function dropMark(mk) { mk.el.remove(); ep.marks = ep.marks.filter((x) => x !== mk); }
function clearMarks() { if (!ep) return; ep.marks.forEach((mk) => mk.el.remove()); ep.marks = []; }

let intro = null;
function say(text) {
  const el = $("vsay");
  if (!el) return;
  if (text) { el.textContent = text; el.classList.add("on"); } else el.classList.remove("on");
}
function startIntro(next) {
  if (!ep) return;
  introOff(false);
  stopReplay(); dropFollow(); clearMarks();
  ep.paths.forEach((p) => root.remove(p)); ep.paths = [];
  if (ep.ghost) { root.remove(ep.ghost); ep.ghost = null; }
  ep.objects.forEach((c) => c.matrix.identity());
  const opts = ep.d.options, ex = opts.findIndex((o) => o.executed);
  const all = [];
  opts.forEach((o, i) => { if (ep.grippers[i]) all.push(i); });
  const dc = Math.max(0.08, Math.min(0.2, 2.6 / all.length)), T0 = 0.6;
  const at = {};
  all.forEach((i, k) => { at[i] = T0 + k * dc; });
  const nr = all.filter((i) => !opts[i].kept).length;
  const Tk = T0 + all.length * dc + 0.7, Tx = Tk + 1.1, Tend = Tx + 1.7;
  ep.grippers.forEach((g) => {
    if (!g) return;
    g.visible = false;
    const m = g.userData.mat; m.color.set(COL.kept); m.transparent = true; m.opacity = 0; m.depthWrite = false;
  });
  document.querySelectorAll("#opts .opt").forEach((b) => b.classList.add("pending", "nosel"));
  $("optinfo").textContent = "";
  $("viewer").classList.add("intro");
  intro = { t: 0, next: next, ex: ex, at: at, order: all, marks: {}, gone: {}, seen: 0, n: all.length, nk: all.length - nr, nr: nr,
            Tk: Tk, Tx: Tx, Tend: Tend, path: null, end: null, stage: 0, home: null };
  controls.autoRotate = false;
  say("Imagining " + opts.length + " grasps");
  if (!userMoved && $("camview").getAttribute("aria-pressed") !== "true") {
    const oi = ex >= 0 ? ep.d.objects.findIndex((x) => x.id === opts[ex].obj) : 0, c = ep.objects[Math.max(0, oi)];
    c.geometry.computeBoundingBox();
    const tgt = c.geometry.boundingBox.getCenter(new THREE.Vector3());
    const off = camera.position.clone().sub(controls.target), dist = Math.min(0.62, 0.72 * off.length());
    intro.home = { pos: camera.position.clone(), tgt: controls.target.clone(), fov: camera.fov };
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, p1: tgt.clone().add(off.normalize().multiplyScalar(dist)),
            t1: tgt, f1: camera.fov, t: 0, dur: 0.8 };
  }
}
function stepIntro(dt) {
  const I = intro, t = (I.t += dt), cl = (x) => Math.max(0, Math.min(1, x));
  const chips = document.querySelectorAll("#opts .opt"), opts = ep.d.options;
  ep.grippers.forEach((g, i) => {
    if (!g || I.gone[i]) return;
    const m = g.userData.mat, st = g.userData.st, a = I.at[i];
    if (t < a) return;
    if (!g.visible) {
      g.visible = true; I.seen++;
      say("Imagining grasp " + I.seen + " of " + I.n);
    }
    let op = 0.95 * cl((t - a) / 0.1);
    if (st === "rej") {
      const r = a + 0.2;
      if (t >= r) {
        if (!I.marks[i]) {
          I.marks[i] = addMark(new THREE.Vector3().setFromMatrixPosition(g.matrix));
          m.color.set(COL.rej);
          if (chips[i]) chips[i].classList.remove("pending");
        }
        const f = cl((t - r - 0.2) / 0.4);
        op = 0.95 * (1 - f);
        I.marks[i].el.style.opacity = String(1 - f);
        if (f >= 1) { g.visible = false; dropMark(I.marks[i]); I.marks[i] = null; I.gone[i] = true; return; }
      }
    } else {
      if (t >= a + 0.2) {
        op = 0.95 + (0.62 - 0.95) * cl((t - a - 0.2) / 0.3);
        if (st !== "exec" && chips[i]) chips[i].classList.remove("pending");
      }
      if (t >= I.Tk) op = 0.62 + (FEAS_OP - 0.62) * cl((t - I.Tk) / 0.4);
      if (st === "exec" && t >= I.Tx) {
        const w = cl((t - I.Tx) / 0.35);
        m.color.set(COL.kept).lerp(new THREE.Color(COL.exec), w);
        op = FEAS_OP + (0.95 - FEAS_OP) * w;
      }
    }
    m.opacity = op; m.transparent = op < 1; m.depthWrite = op >= 1;
  });
  if (I.stage === 0 && t >= I.Tk) {
    I.stage = 1;
    say(I.nr + " rejected, " + I.nk + " feasible");
  }
  if (I.stage === 1 && t >= I.Tx && I.ex >= 0) {
    I.stage = 2;
    if (I.home && !userMoved) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, p1: I.home.pos, t1: I.home.tgt, f1: I.home.fov, t: 0, dur: 1.2 }; I.home = null; }
    say("Grasp " + (I.ex + 1) + " executed");
    if (chips[I.ex]) chips[I.ex].classList.remove("pending");
    const o = opts[I.ex];
    const vs = pathPoses(o).map((p) => new THREE.Vector3().setFromMatrixPosition(p.M));
    I.path = tube(vs, COL.exec, 0.0034, 1);
    if (I.path) { I.path.geometry.setDrawRange(0, 0); root.add(I.path); }
    if (o.moved) { I.end = cloud(points(o.moved), null, 0.0062, { color: COL.exec, opacity: 0.01 }); root.add(I.end); }
  }
  if (I.stage === 2) {
    const w = cl((t - I.Tx - 0.2) / 1.0);
    if (I.path) { const r = 8 * 6, n = I.path.geometry.index.count; I.path.geometry.setDrawRange(0, Math.floor(n * w / r) * r); }
    if (I.end) I.end.material.opacity = Math.max(0.01, 0.55 * cl((t - I.Tx - 1.0) / 0.4));
    if (t >= I.Tx + 1.3) say(null);
  }
  if (t >= I.Tend) { introOff(true); follow = true; }
}
function introOff(startVideo) {
  if (!intro) return;
  const I = intro;
  intro = null;
  if (I.path) root.remove(I.path);
  if (I.end) root.remove(I.end);
  say(null);
  $("viewer").classList.remove("intro");
  if (I.home && !userMoved) fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, p1: I.home.pos, t1: I.home.tgt, f1: I.home.fov, t: 0, dur: 0.6 };
  document.querySelectorAll("#opts .opt").forEach((b) => b.classList.remove("pending", "nosel"));
  select(I.ex >= 0 ? I.ex : 0);
  holdVid = false;
  if (!startVideo) return;
  const v = $("ep-vid");
  if (I.next === "replay") replayWithVideo();
  else if (sideOn && !STILL && !v.dataset.user) vidPlay(v);
}

function timeline(o) {
  const poses = pathPoses(o);
  if (poses.length < 2) return null;
  const seg = [];
  let total = 0;
  for (let k = 1; k < poses.length; k++) {
    const a = new THREE.Vector3().setFromMatrixPosition(poses[k - 1].M), b = new THREE.Vector3().setFromMatrixPosition(poses[k].M);
    const dt = Math.max(0.07, a.distanceTo(b) / 0.32);
    seg.push({ k: k, t0: total, dt: dt });
    total += dt;
  }
  let kG = null, kR = null;
  for (let k = 1; k < poses.length; k++) {
    if (kG === null && poses[k].held && !poses[k - 1].held) kG = k - 1;
    else if (kG !== null && poses[k - 1].held && !poses[k].held) { kR = k - 1; break; }
  }
  const tAt = (k) => (k <= 0 ? 0 : seg[k - 1].t0 + seg[k - 1].dt);
  return { poses: poses, seg: seg, total: total, tG: kG === null ? total : tAt(kG), tR: kR === null ? total : tAt(kR),
           inv: kG === null ? null : poses[kG].M.clone().invert() };
}
function poseAt(tl, t) {
  t = Math.max(0, Math.min(t, tl.total));
  const s = tl.seg.find((x) => t <= x.t0 + x.dt) || tl.seg[tl.seg.length - 1];
  const a = tl.poses[s.k - 1], b = tl.poses[s.k], u = Math.min(1, (t - s.t0) / s.dt);
  const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), pb = new THREE.Vector3(), qb = new THREE.Quaternion(), sc = new THREE.Vector3();
  a.M.decompose(pa, qa, sc); b.M.decompose(pb, qb, sc);
  return new THREE.Matrix4().compose(pa.lerp(pb, u), qa.slerp(qb, u), new THREE.Vector3(1, 1, 1));
}
function placeObject(obj, tl, t) {
  if (!obj) return;
  if (!tl.inv || t <= tl.tG) obj.matrix.identity();
  else obj.matrix.multiplyMatrices(poseAt(tl, Math.min(t, tl.tR)), tl.inv);
}
function canRotate() {
  return !userMoved && !fly && !play && !intro && $("camview").getAttribute("aria-pressed") !== "true" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function startReplay() {
  if (!ep || sel < 0) return;
  const o = ep.d.options[sel], tl = timeline(o);
  if (!tl) return;
  const ghost = gripper(COL[status(o)], 1);
  root.add(ghost);
  const obj = ep.objects[ep.d.objects.findIndex((x) => x.id === o.obj)];
  play = { tl: tl, t: 0, ghost: ghost, obj: obj, hold: 1.2 };
  controls.autoRotate = false;
}
function stopReplay() {
  if (!play) return;
  root.remove(play.ghost);
  if (play.obj) play.obj.matrix.identity();
  play = null;
  if (canRotate()) controls.autoRotate = true;
}
function stepReplay(dt) {
  play.t += dt;
  const t = Math.min(play.t, play.tl.total);
  play.ghost.matrix.copy(poseAt(play.tl, t));
  placeObject(play.obj, play.tl, t);
  if (play.t > play.tl.total + play.hold) stopReplay();
}

let follow = true, fol = null;
function followOff() { follow = false; dropFollow(); }
function dropFollow() {
  if (!fol) return;
  root.remove(fol.ghost);
  if (fol.obj) fol.obj.matrix.identity();
  fol = null;
}
function stepFollow() {
  const v = $("ep-vid"), S = SYNC[current];
  if (!follow || !ep || !S || ep.d.id !== current || v.dataset.ep !== current) return;
  const ex = ep.d.options.findIndex((o) => o.executed);
  const s = v.currentTime * VFPS, started = !(v.paused && v.currentTime === 0);
  let ph = null;
  if (started) {
    (S.tries || []).forEach((a) => { if (s >= a.from && s < a.to) ph = { key: "try" + a.opt, opt: a.opt, a: a, kind: "try" }; });
    if (!ph && s >= S.exec.from) ph = { key: "exec", opt: ex, a: S.exec, kind: "exec" };
  }
  const want = ph ? ph.opt : ex;
  if (sel !== want || (fol && !ph)) { dropFollow(); select(want); }
  controls.autoRotate = canRotate() && v.paused;
  if (!ph) return;
  if (!fol || fol.key !== ph.key) {
    dropFollow();
    const o = ep.d.options[ph.opt], tl = timeline(o);
    if (!tl) return;
    const ghost = gripper(COL[status(o)], 1);
    root.add(ghost);
    fol = { key: ph.key, tl: tl, ghost: ghost, obj: ph.kind === "exec" ? ep.objects[ep.d.objects.findIndex((x) => x.id === o.obj)] : null };
  }
  const a = ph.a, tl = fol.tl, f = (x, lo, hi) => Math.max(0, Math.min(1, (x - lo) / Math.max(1e-6, hi - lo)));
  let t, fade = 1;
  if (ph.kind === "try") {
    t = tl.tG * f(s, a.from, a.grasp);
    fade = 1 - f(s, a.grasp, a.to);
  } else if (s <= a.grasp) t = tl.tG * f(s, a.from, a.grasp);
  else if (s <= a.release) t = tl.tG + (tl.tR - tl.tG) * f(s, a.grasp, a.release);
  else t = tl.tR + (tl.total - tl.tR) * f(s, a.release, a.to);
  fol.ghost.matrix.copy(poseAt(tl, t));
  const m = fol.ghost.userData.mat;
  m.transparent = fade < 1; m.opacity = fade; m.depthWrite = fade >= 1;
  placeObject(fol.obj, tl, t);
}
function replayWithVideo() {
  const v = $("ep-vid"), S = SYNC[current];
  if (!S) return;
  const first = Math.min(S.exec.from, ...(S.tries || []).map((a) => a.from));
  const at = Math.max(0, first - 6) / VFPS, ep0 = v.dataset.ep;
  follow = true;
  delete v.dataset.user;
  if (!v.getAttribute("src")) v.src = v.dataset.src;
  const go = () => { if (v.dataset.ep !== ep0) return; v.currentTime = at; v.play().catch(() => {}); };
  if (v.readyState >= 1) go();
  else { v.addEventListener("loadedmetadata", go, { once: true }); v.preload = "auto"; v.load(); }
}

let fly = null;
function toggleCamView() {
  if (!ep || !ep.d.camera) return;
  const btn = $("camview");
  const on = btn.getAttribute("aria-pressed") !== "true";
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  controls.autoRotate = false;
  if (on) {
    const T = ep.d.camera.T, K = ep.d.camera.K;
    const pos = new THREE.Vector3(T[3], T[7], T[11]);
    const fwd = new THREE.Vector3(-T[2], -T[6], -T[10]).normalize();
    ep.home = { pos: camera.position.clone(), tgt: controls.target.clone(), fov: camera.fov };
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, p1: pos, t1: pos.clone().add(fwd.multiplyScalar(0.8)),
            f1: 2 * Math.atan(ep.d.camera.H / 2 / K[4]) * 180 / Math.PI, t: 0 };
    if (ep.cam) ep.cam.visible = false;
  } else if (ep.home) {
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, p1: ep.home.pos, t1: ep.home.tgt, f1: ep.home.fov, t: 0 };
    if (ep.cam) ep.cam.visible = $("showcam").checked;
  }
}
function stepFly(dt) {
  fly.t = Math.min(1, fly.t + dt / (fly.dur || 0.9));
  const u = fly.t < 0.5 ? 2 * fly.t * fly.t : 1 - Math.pow(-2 * fly.t + 2, 2) / 2;
  camera.position.lerpVectors(fly.p0, fly.p1, u);
  controls.target.lerpVectors(fly.t0, fly.t1, u);
  camera.fov = fly.f0 + (fly.f1 - fly.f0) * u; camera.updateProjectionMatrix();
  if (fly.t >= 1) fly = null;
}

function placeLabels() {
  const v = $("viewer"), w = v.clientWidth, h = $("v3d").clientHeight;
  ep.labels.forEach((l) => {
    if (l.cam && !ep.cam.visible) { l.el.style.display = "none"; return; }
    const p = l.at.clone().project(camera);
    const off = p.z > 1 || p.x < -1.05 || p.x > 1.05 || p.y < -1.05 || p.y > 1.05;
    l.el.style.display = off ? "none" : "block";
    l.el.style.left = ((p.x + 1) / 2 * w) + "px";
    l.el.style.top = ((1 - p.y) / 2 * h) + "px";
  });
  ep.marks.forEach((mk) => {
    const p = mk.at.clone().project(camera);
    mk.el.style.display = p.z > 1 ? "none" : "block";
    mk.el.style.left = ((p.x + 1) / 2 * w) + "px";
    mk.el.style.top = ((1 - p.y) / 2 * h) + "px";
  });
}
function resize() {
  const c = $("v3d"), w = c.clientWidth, h = c.clientHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
function loop() {
  if (!visible) { running = false; return; }
  running = true;
  const dt = Math.min(0.05, clock.getDelta());
  if (ep && ep.introPending) { ep.introPending = false; startIntro("play"); }
  if (intro) stepIntro(dt);
  else if (play) stepReplay(dt);
  else stepFollow();
  if (fly) stepFly(dt);
  controls.update();
  renderer.render(scene, camera);
  if (ep) placeLabels();
  requestAnimationFrame(loop);
}

async function init() {
  try {
    THREE = await import("three");
    ({ OrbitControls } = await import("./static/vendor/three/OrbitControls.js"));
  } catch (e) { return fallback(); }
  const canvas = $("v3d");
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); } catch (e) { return fallback(); }
  renderer.setClearColor(0xf3f4f6, 1);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.01, 20);
  camera.up.set(0, 0, 1);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.autoRotateSpeed = 0.55;
  controls.enableZoom = false;
  if (matchMedia("(pointer: coarse)").matches) {
    controls.enableZoom = true;
    document.querySelector("#viewer .hint").textContent = "drag to rotate · tap a number below";
  }
  controls.minDistance = 0.25; controls.maxDistance = 3.0;
  canvas.addEventListener("pointerdown", () => { controls.enableZoom = true; controls.autoRotate = false; userMoved = true; fly = null; });
  canvas.addEventListener("pointerleave", () => { if (!matchMedia("(pointer: coarse)").matches) controls.enableZoom = false; });
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8bec6, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.6, -0.4, 1.2); scene.add(sun);
  clock = new THREE.Clock();
  sharedGeometry();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!ep || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.params.Line = { threshold: 0.006 };
    const pickables = ep.grippers.filter((g) => g && g.visible);
    const hits = ray.intersectObjects(pickables, true);
    if (hits.length) { let o = hits[0].object; while (o && o.userData.i === undefined) o = o.parent; if (o) { introOff(true); followOff(); select(o.userData.i); } }
  });
  window.addEventListener("resize", () => { resize(); });
  resize();
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && !running) { clock.getDelta(); loop(); } }, { threshold: 0.35 }).observe(canvas);
  $("replay").addEventListener("click", () => {
    if (!ep) return;
    const o = ep.d.options[sel], S = SYNC[current];
    const synced = S && (o.executed || (S.tries || []).some((a) => a.opt === sel));
    stopReplay();
    if (synced && !STILL) {
      const v = $("ep-vid");
      if (SIDE_BY_SIDE.matches && !v.paused) { v.pause(); }
      startIntro("replay");
      holdVid = SIDE_BY_SIDE.matches;
    } else if (synced) { dropFollow(); replayWithVideo(); }
    else { introOff(false); followOff(); startReplay(); }
  });
  $("showcam").addEventListener("change", (e) => { if (ep && ep.cam) ep.cam.visible = e.target.checked; });
  $("camview").addEventListener("click", () => { introOff(true); toggleCamView(); });
  return true;
}
function fallback() {
  const v = $("viewer");
  v.innerHTML = '<div class="fallback"><img src="static/img/fig/qualitative.webp" alt="3D scenes and imagined grasps of the three episodes (paper figure)"><p class="small muted">The interactive view needs WebGL. Shown instead: the same episodes as in the paper figure (blue: executed, red: rejected).</p></div>';
  document.querySelector(".vbar").style.display = "none";
  $("opts").style.display = "none"; $("optinfo").style.display = "none";
  return false;
}

let ready = null, current = null;
async function show(id, fromClick) {
  current = id;
  introOff(false);
  holdVid = !STILL && SIDE_BY_SIDE.matches;
  if (holdVid) { const v = $("ep-vid"); if (!v.paused) v.pause(); }
  if (fromClick && history.replaceState) history.replaceState(null, "", "#imagination-" + id);
  document.querySelectorAll("#eptabs .tab").forEach((b) => b.setAttribute("aria-selected", b.dataset.ep === id ? "true" : "false"));
  const d = await loadEpisode(id);
  if (current !== id) return;
  sidePanel(d);
  if (!(await ready)) { holdVid = false; const v = $("ep-vid"); if (sideOn && !STILL && !v.dataset.user) vidPlay(v); return; }
  stopReplay();
  fly = null; $("camview").setAttribute("aria-pressed", "false"); camera.fov = 38; camera.updateProjectionMatrix();
  $("showcam").checked = id === "camera";
  dropFollow();
  ep = build(d);
  optionButtons();
  select(d.options.findIndex((o) => o.executed));
  resize();
  follow = true;
  ep.introPending = !STILL;
}

document.querySelectorAll("#eptabs .tab").forEach((b) => b.addEventListener("click", () => show(b.dataset.ep, true)));
const section = $("imagination");
const wantEp = (location.hash.match(/^#imagination-(camera|layout|robot|lighting)$/) || [])[1];
const firstEp = wantEp || "camera";
if (wantEp) {
  document.querySelectorAll("#eptabs .tab").forEach((b) => b.setAttribute("aria-selected", b.dataset.ep === wantEp ? "true" : "false"));
  const go = () => section.scrollIntoView({ behavior: "instant", block: "start" });
  if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
}
const io = new IntersectionObserver((es) => {
  if (!es[0].isIntersecting) return;
  io.disconnect();
  ready = init();
  show(current || firstEp);
}, { rootMargin: "600px 0px" });
io.observe(section);
addEventListener("hashchange", () => {
  const id = (location.hash.match(/^#imagination-(camera|layout|robot|lighting)$/) || [])[1];
  if (id) { show(id); section.scrollIntoView({ block: "start" }); }
});
loadEpisode(firstEp).then((d) => { if (!ep && current === null) sidePanel(d); });
