import * as T from "../node_modules/three/build/three.module.js";
import { RoundedBoxGeometry } from "./RoundedBoxGeometry.js";
export function boot() {
  const div = document.querySelector("#robot"),
    canvas = document.querySelector("#hud");
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(31, 1, 0.1, 60);
  cam.position.set(0, 0, 8.5);
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  div.append(renderer.domElement);
  const head = new T.Group(),
    body = new T.Group();
  scene.add(body);
  body.add(head);
  const mat = (color, metalness = 0.4, roughness = 0.35) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
  const pearl = mat(0xc9d6e3, 0.44, 0.26),
    snow = mat(0xffffff, 0.32, 0.27),
    metal = mat(0x60778e, 0.78, 0.28),
    dark = mat(0x121d29, 0.64, 0.38),
    black = mat(0x030611, 0.34, 0.23),
    glass = mat(0x020612, 0.6, 0.13);
  const neon = new T.MeshBasicMaterial({ color: 0x31eaff }),
    light = new T.MeshBasicMaterial({ color: 0xbaffff });
  scene.add(new T.HemisphereLight(0xe3f3ff, 0x53678d, 1.45));
  function lamp(x, y, z, col, intensity) {
    const l = new T.DirectionalLight(col, intensity);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }
  lamp(-4, 6, 4, 0xf4faff, 3.1);
  lamp(3, 1, 2, 0x8199c9, 1.15);
  const rim = lamp(3, 2, -3, 0x42eaff, 5),
    bounce = lamp(-3, -1, -2, 0x267aff, 3);
  const env = document.createElement("canvas");
  env.width = 1024;
  env.height = 512;
  const ec = env.getContext("2d");
  ec.fillStyle = "#0b1629";
  ec.fillRect(0, 0, 1024, 512);
  for (const [x, y, w, h, c] of [
    [0, 36, 1024, 36, "#d0e8ff"],
    [80, 130, 190, 44, "#eef6ff"],
    [660, 120, 230, 56, "#effaff"],
    [422, 140, 56, 240, "#56cfff"],
    [943, 40, 41, 342, "#cbeeff"],
    [0, 402, 1024, 14, "#4777a0"],
  ]) {
    ec.fillStyle = c;
    ec.fillRect(x, y, w, h);
  }
  const envtex = new T.CanvasTexture(env);
  envtex.mapping = T.EquirectangularReflectionMapping;
  envtex.colorSpace = T.SRGBColorSpace;
  scene.environment = envtex;
  function mesh(geo, m, x = 0, y = 0, z = 0, parent = head) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function egg(x, y, z, w, h, d, m, parent) {
    const o = mesh(new T.SphereGeometry(1, 56, 36), m, x, y, z, parent);
    o.scale.set(w, h, d);
    return o;
  }
  function box(x, y, z, w, h, d, r, m, parent) {
    return mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z, parent);
  }
  function cyl(x, y, z, r, h, m, side = false, parent = head) {
    const o = mesh(new T.CylinderGeometry(r, r, h, 64), m, x, y, z, parent);
    if (side) o.rotation.z = Math.PI / 2;
    return o;
  }
  function pipe(points, r, m, parent = head) {
    const curve = new T.CatmullRomCurve3(
      points.map((a) => new T.Vector3(...a)),
    );
    return mesh(
      new T.TubeGeometry(curve, Math.max(16, points.length * 2), r, 7, false),
      m,
      0,
      0,
      0,
      parent,
    );
  }
  function panel(fn, m, u = 56, v = 18) {
    const pts = [],
      idx = [];
    for (let j = 0; j <= v; j++)
      for (let i = 0; i <= u; i++) {
        pts.push(...fn(i / u, j / v));
        let a = j * (u + 1) + i;
        if (i && j) idx.push(a - u - 2, a - u - 1, a, a - u - 2, a, a - 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return mesh(g, m);
  }
  const pow = (x, b) => Math.sign(x) * Math.abs(x) ** b;
  const point = (a, y, w, d, shift = 0) => [
    w * pow(Math.sin(a), 0.79),
    y,
    shift + d * pow(Math.cos(a), 0.79),
  ];
  function cap(a, v, add = 0) {
    const t = v * 1.565,
      f = Math.cos(t);
    return point(
      a,
      0.49 + 1.035 * Math.sin(t) + 0.09 * Math.cos(a * 2) * f,
      (1.25 + add) * f,
      (1.075 + add) * f,
      -0.04,
    );
  }
  function strip(fn, m, r = 0.012) {
    pipe(
      Array.from({ length: 41 }, (_, i) => fn(i / 40)),
      r,
      m,
    );
  }
  egg(0, 0.19, -0.16, 1.235, 1.3, 1.04, dark);
  panel((u, v) => cap((u - 0.5) * 6.284, v), pearl, 104, 30);
  for (let k of [-1, 1]) {
    strip((t) => cap(k * (0.45 + 0.47 * t), t * 0.82, 0.004), dark, 0.009);
    strip((t) => cap(k * (1.05 - 0.1 * t), t * 0.52, 0.004), metal, 0.012);
  }
  function visor(a, v, offset = 0) {
    const f = 1 - 0.085 * (v - 0.54) ** 2 * 4;
    return point(
      a,
      -0.59 +
        0.22 * Math.sin(a) ** 2 +
        v * (1.1 + 0.09 * Math.cos(2 * a) - 0.22 * Math.sin(a) ** 2),
      (1.27 + offset) * f,
      (1.14 + offset) * f,
      0.013,
    );
  }
  panel((u, v) => visor((u - 0.5) * 3.32, v), glass, 84, 30);
  for (const v of [0, 1])
    strip((t) => visor((t - 0.5) * 3.28, v), metal, 0.027);
  strip((t) => visor((t - 0.5) * 2.6, 0.954, 0.006), black, 0.02);
  function jaw(a, v, offset = 0) {
    const f = 0.61 + 0.39 * Math.pow(v, 0.63);
    return point(
      a,
      -1.18 + 0.18 * Math.sin(a) ** 2 + v * (0.56 + 0.06 * Math.sin(a) ** 2),
      (1.19 + offset) * f,
      (0.61 + offset) * f,
      0.45 - 0.02 * v,
    );
  }
  panel((u, v) => jaw((u - 0.5) * 3.2, v), pearl);
  egg(0, -0.96, 0.23, 0.73, 0.285, 0.59, dark);
  box(0, -0.866, 1.004, 0.54, 0.065, 0.055, 0.027, dark);
  for (let i = -3; i <= 3; i++)
    box(0.058 * i, -0.865, 1.04, 0.034, 0.025, 0.014, 0.006, neon);
  const eyes = [];
  for (const k of [-1, 1]) {
    const side = new T.Group();
    head.add(side);
    side.position.set(k * 0.5, 0.018, 1.125);
    side.rotation.y = k * 0.285;
    side.rotation.z = -k * 0.09;
    const eye = box(0, 0, 0, 0.173, 0.424, 0.065, 0.083, neon, side);
    box(0, 0.012, 0.026, 0.102, 0.32, 0.045, 0.05, light, side);
    const glow = document.createElement("canvas");
    glow.width = 128;
    glow.height = 128;
    const ctx = glow.getContext("2d"),
      g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
    g.addColorStop(0, "#c9ffff");
    g.addColorStop(0.26, "#36dfff88");
    g.addColorStop(1, "#00aaff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: new T.CanvasTexture(glow),
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.position.z = 0.08;
    sprite.scale.set(0.68, 0.97, 1);
    side.add(sprite);
    eyes.push(side);
    for (let i = 0; i < 3; i++) {
      const a = k * (0.81 + 0.06 * i);
      const [x, y, z] = visor(a, 0.28, 0.002);
      box(x, y, z, 0.024, 0.068, 0.018, 0.007, metal).rotation.y = k * 0.76;
    }
    strip((t) => jaw(k * (0.32 + t * 0.33), t, 0.005), dark, 0.013);
    strip((t) => jaw(k * (0.95 - t * 0.16), t, 0.009), dark, 0.018);
    const cheek = box(k * 0.976, -0.644, 0.195, 0.304, 0.76, 0.52, 0.13, metal);
    cheek.rotation.z = -k * 0.52;
    cheek.rotation.x = -0.42;
    for (const [x, r, h, m] of [
      [1.175, 0.575, 0.24, dark],
      [1.292, 0.516, 0.16, metal],
      [1.36, 0.452, 0.119, black],
      [1.427, 0.395, 0.036, neon],
      [1.456, 0.354, 0.072, dark],
      [1.49, 0.295, 0.048, pearl],
      [1.52, 0.22, 0.018, metal],
      [1.535, 0.13, 0.022, black],
      [1.55, 0.077, 0.024, neon],
    ])
      cyl(k * x, 0.015, -0.09, r, h, m, true);
    box(k * 1.23, 0.47, -0.12, 0.21, 0.55, 0.34, 0.09, pearl).rotation.x = -0.3;
    box(k * 1.23, 0.69, -0.015, 0.13, 0.095, 0.09, 0.03, neon);
    for (let i = 0; i < 5; i++)
      cyl(k * 0.54, -1.36 - i * 0.075, 0.01, 0.057, 0.066, metal, false, body);
    pipe(
      [
        [k * 0.39, -1.14, 0],
        [k * 0.47, -1.43, 0.12],
        [k * 0.79, -1.79, 0.06],
      ],
      0.13,
      dark,
      body,
    );
    pipe(
      [
        [k * 0.31, -1.2, 0.33],
        [k * 0.38, -1.49, 0.37],
        [k * 0.62, -1.71, 0.38],
      ],
      0.041,
      metal,
      body,
    );
    const shoulder = egg(k * 1.44, -2.28, -0.18, 0.94, 0.59, 0.82, pearl, body);
    shoulder.rotation.z = -k * 0.25;
    box(k * 0.95, -2.06, 0.48, 0.85, 0.34, 0.44, 0.16, metal, body).rotation.z =
      -k * 0.26;
  }
  for (let i = 0; i < 9; i++)
    cyl(
      0,
      -1.06 - i * 0.086,
      0,
      0.45 + 0.048 * Math.sin(i * 2.4),
      0.081,
      i === 4 ? neon : i % 2 === 0 ? metal : black,
      false,
      body,
    );
  for (let i = 0; i < 4; i++)
    cyl(
      0,
      -1.66 - i * 0.097,
      0,
      0.73 + 0.108 * i,
      0.11,
      [dark, metal, neon, black][i],
      false,
      body,
    );
  egg(0, -2.47, 0.02, 1.64, 0.58, 0.875, pearl, body);
  body.position.y = 0.27;
  let dx = 0,
    dy = 0,
    mode = "idle",
    last = 0,
    w,
    h,
    tone;
  addEventListener("pointermove", (e) => {
    dx = e.clientX / innerWidth - 0.5;
    dy = e.clientY / innerHeight - 0.5;
  });
  const ctx = canvas.getContext("2d");
  const low = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function resize() {
    w = div.clientWidth;
    h = div.clientHeight;
    if (!w || !h) return;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    canvas.width = w * 1.5;
    canvas.height = h * 1.5;
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    draw(performance.now(), true);
  }
  new ResizeObserver(resize).observe(div);
  resize();
  function hud(t) {
    const c = ctx,
      r = Math.min(h * 0.427, w * 0.226);
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.46);
    c.strokeStyle = tone;
    c.fillStyle = tone;
    for (let n = 0; n < 110; n++) {
      const x = Math.sin(n * 371) * r * 1.55,
        y = Math.cos(n * 87) * r * 1.09;
      c.globalAlpha = 0.23 + 0.18 * Math.cos(t + n);
      c.fillRect(x, y, 1.65, 1.65);
    }
    for (const [rad, alpha, width, offset, count, gap] of [
      [1, 0.25, 0.9, 0, 1, 0],
      [0.94, 0.55, 1, t * 0.035, 92, 0.022],
      [0.88, 0.19, 1, 0, 1, 0],
      [1.08, 0.35, 2, -t * 0.035, 4, 0.8],
      [1.04, 0.68, 3, t * 0.085, 8, 0.67],
      [0.8, 0.27, 1.4, -0.1 * t, 6, 0.22],
    ]) {
      c.globalAlpha = alpha;
      c.lineWidth = width;
      for (let i = 0; i < count; i++) {
        c.beginPath();
        c.arc(
          0,
          0,
          r * rad,
          offset + (i * 6.283) / count,
          offset + ((i + 1) * 6.283) / count - gap,
        );
        c.stroke();
      }
    }
    c.rotate(t * (mode === "idle" ? 0.018 : 0.18));
    for (let i = 0; i < 180; i++) {
      c.globalAlpha = i % 5 ? 0.32 : 0.75;
      c.fillRect(0, -r * 1.006, i % 5 ? 1 : 2, i % 5 ? 4 : 9);
      c.rotate(Math.PI / 90);
    }
    c.restore();
  }
  function draw(now, force = false) {
    if (!force) requestAnimationFrame(draw);
    if (
      !force &&
      (document.hidden || !div.offsetWidth || now - last < (low ? 160 : 32))
    )
      return;
    last = now;
    const t = low ? 0 : now / 1000;
    tone = getComputedStyle(document.body).getPropertyValue("--accent").trim();
    neon.color.set(tone);
    rim.color.set(tone);
    hud(t);
    head.rotation.y +=
      ((low ? 0 : dx * 0.46) +
        Math.sin(t * 0.5) * 0.085 -
        0.12 -
        head.rotation.y) *
      0.085;
    head.rotation.x +=
      ((low ? 0 : dy * 0.24) +
        Math.cos(t * 0.75) * 0.035 +
        0.04 -
        head.rotation.x) *
      0.075;
    head.rotation.z = Math.sin(t * 0.67) * 0.025;
    head.position.y = Math.sin(t * 1.55) * 0.036;
    const blink = Math.max(0.08, Math.min(1, Math.abs((t % 4.8) - 4.5) * 10));
    for (const eye of eyes)
      eye.scale.y =
        blink * (mode === "thinking" ? 0.67 : mode === "listening" ? 1.18 : 1);
    renderer.render(scene, cam);
  }
  requestAnimationFrame(draw);
  return (value) => (mode = value);
}
