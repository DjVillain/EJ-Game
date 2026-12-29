// Hand-drawn style artwork. Every drawing has its feet at (0,0) and grows upward.
(function () {
  'use strict';
  const INK = '#4a2f27';
  const TAU = Math.PI * 2;

  function paint(g, fill, w = 3) {
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) {
      g.lineWidth = w; g.strokeStyle = INK; g.stroke();
      // a second, looser pass so outlines look scribbled by hand
      g.save(); g.translate(1.1, -0.8); g.globalAlpha *= 0.45; g.lineWidth = w * 0.55; g.stroke(); g.restore();
    }
  }
  function ell(g, x, y, rx, ry, fill, w, rot = 0) {
    g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); paint(g, fill, w);
  }
  function poly(g, pts, fill, w) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); paint(g, fill, w);
  }
  function rect(g, x, y, w, h, r, fill, lw) {
    g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); paint(g, fill, lw);
  }
  function limb(g, x1, y1, x2, y2, color, w) {
    g.lineCap = 'round';
    for (const [c, lw] of [[INK, w + 5], [color, w]]) {
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = lw; g.stroke();
    }
  }
  function puff(g, blobs, fill) {
    for (const b of blobs) ell(g, b[0], b[1], b[2], b[2], null, 6);
    for (const b of blobs) ell(g, b[0], b[1], b[2], b[2], fill, 0);
  }

  // Scenery painters: type -> [width, height, draw(g, variant)]
  const PROPS = {
    tree: [70, 90, (g, v) => {
      rect(g, -7, -34, 14, 34, 5, '#a86b45');
      puff(g, [[-16, -46, 17], [16, -46, 17], [0, -64, 21], [0, -44, 18]], ['#5fbf63', '#7ccf5a', '#4fae6b', '#f59ab4'][v]);
      for (const [x, y] of [[-14, -50], [11, -66], [13, -42]]) ell(g, x, y, 4, 4, v === 3 ? '#fff' : '#ef5b4f', 2);
    }],
    pine: [60, 94, (g, v) => {
      rect(g, -6, -18, 12, 18, 3, '#8d5a3b');
      const c = v % 2 ? '#2f9466' : '#3aa36a';
      for (let i = 0; i < 3; i++) poly(g, [-28 + i * 5, -14 - i * 21, 0, -52 - i * 19, 28 - i * 5, -14 - i * 21], c);
    }],
    snowpine: [60, 94, (g) => {
      rect(g, -6, -18, 12, 18, 3, '#8d5a3b');
      for (let i = 0; i < 3; i++) {
        poly(g, [-28 + i * 5, -14 - i * 21, 0, -52 - i * 19, 28 - i * 5, -14 - i * 21], '#5c9c8c');
        poly(g, [-11 + i * 2, -37 - i * 19.5, 0, -52 - i * 19, 11 - i * 2, -37 - i * 19.5, 0, -41 - i * 20], '#fff', 2);
      }
    }],
    palm: [96, 92, (g) => {
      limb(g, 2, -3, 10, -30, '#c58b55', 10); limb(g, 10, -30, 4, -58, '#c58b55', 9);
      for (const a of [-2.9, -2.2, -1.2, -0.3, 0.3]) ell(g, 4 + Math.cos(a) * 21, -60 + Math.sin(a) * 15, 23, 7, '#59bf5c', 3, a);
      ell(g, 0, -55, 5, 5, '#8d5a3b'); ell(g, 9, -55, 5, 5, '#8d5a3b');
    }],
    cactus: [50, 66, (g) => {
      limb(g, -16, -40, -16, -27, '#55ad6c', 9); limb(g, -16, -27, 0, -24, '#55ad6c', 9);
      limb(g, 16, -48, 16, -36, '#55ad6c', 9); limb(g, 16, -36, 0, -33, '#55ad6c', 9);
      limb(g, 0, -6, 0, -52, '#55ad6c', 15);
      ell(g, 0, -59, 6, 5, '#f7819f', 2);
    }],
    house: [120, 112, (g, v) => {
      const wall = ['#fff0cc', '#ffd9c2', '#d9ecff', '#e9ffd6'][v], roof = ['#e8584f', '#7b6fd0', '#f08a3c', '#d9628f'][v];
      rect(g, 22, -90, 14, 30, 2, '#b9775a');
      rect(g, -40, -52, 80, 52, 4, wall);
      poly(g, [-54, -48, 0, -96, 54, -48], roof);
      rect(g, -10, -30, 20, 30, [10, 10, 0, 0], '#a86b45');
      for (const x of [-31, 17]) { rect(g, x, -36, 15, 15, 3, '#8fd3ff'); limb(g, x + 7.5, -35, x + 7.5, -22, INK, 0); }
      ell(g, 0, -66, 8, 8, '#8fd3ff'); ell(g, 5, -15, 2, 2, '#ffd34d', 1);
    }],
    windmill: [110, 130, (g) => {
      poly(g, [-28, 0, -18, -78, 18, -78, 28, 0], '#fff0cc');
      poly(g, [-24, -76, 0, -102, 24, -76], '#e8584f');
      rect(g, -8, -22, 16, 22, [8, 8, 0, 0], '#a86b45');
    }],
    mountain: [160, 118, (g, v) => {
      poly(g, [-76, 0, -22, -82, -4, -62, 20, -106, 76, 0], v % 2 ? '#a99bc4' : '#b3a08f', 4);
      poly(g, [20, -106, 37, -74, 26, -79, 18, -68, 9, -78, 2, -71], '#fff', 3);
      poly(g, [-22, -82, -10, -68, -20, -71, -27, -64, -34, -64], '#fff', 3);
    }],
    rock: [56, 36, (g) => {
      poly(g, [-24, 0, -20, -18, -6, -28, 14, -23, 24, -9, 22, 0], '#b9b4c2');
      limb(g, -10, -19, -2, -22, '#e4e1ea', 1);
    }],
    bush: [62, 40, (g, v) => {
      puff(g, [[-15, -13, 13], [15, -13, 13], [0, -21, 16]], '#4fae5d');
      if (v % 2) for (const [x, y] of [[-12, -15], [4, -26], [14, -12]]) ell(g, x, y, 3.5, 3.5, '#d9628f', 2);
    }],
    log: [78, 34, (g) => {
      rect(g, -34, -22, 62, 22, 10, '#a86b45');
      ell(g, 28, -11, 8, 11, '#e9c08a'); ell(g, 28, -11, 3, 5, null, 2);
    }],
    flower: [22, 26, (g, v) => {
      limb(g, 0, -2, 0, -11, '#4fae5d', 2);
      const c = ['#ff7f9f', '#fff', '#c79bff', '#ffa84d'][v];
      for (let i = 0; i < 5; i++) ell(g, Math.cos(i * TAU / 5) * 5, -15 + Math.sin(i * TAU / 5) * 5, 4, 4, c, 1.5);
      ell(g, 0, -15, 3.5, 3.5, '#ffd34d', 1.5);
    }],
    tuft: [26, 18, (g) => {
      g.lineCap = 'round'; g.strokeStyle = '#3e9b50'; g.lineWidth = 3;
      for (const [x, y] of [[-9, -10], [0, -14], [9, -10]]) { g.beginPath(); g.moveTo(x / 3, -1); g.quadraticCurveTo(x / 2, -8, x, y); g.stroke(); }
    }],
    mushroom: [30, 30, (g) => {
      rect(g, -5, -12, 10, 12, 3, '#fff0cc', 2.5);
      g.beginPath(); g.ellipse(0, -12, 13, 13, 0, Math.PI, TAU); g.closePath(); paint(g, '#ef5b4f', 2.5);
      ell(g, -5, -18, 2.5, 2.5, '#fff', 0); ell(g, 5, -16, 2, 2, '#fff', 0);
    }],
    shell: [24, 20, (g) => {
      g.beginPath(); g.moveTo(0, -2); g.arc(0, -6, 10, Math.PI, TAU); g.closePath(); paint(g, '#ffb9a8', 2);
      for (const x of [-5, 0, 5]) limb(g, 0, -3, x, -13, INK, 0);
    }],
    duck: [44, 36, (g) => {
      ell(g, 0, -9, 15, 9, '#ffe066'); ell(g, 9, -21, 8, 8, '#ffe066');
      poly(g, [15, -23, 24, -20, 15, -17], '#ff9a3c', 2); ell(g, 11, -23, 1.6, 1.6, INK, 0);
    }],
    boat: [70, 76, (g) => {
      limb(g, 0, -16, 0, -68, '#8d5a3b', 3);
      poly(g, [3, -66, 28, -24, 3, -24], '#fff6e0'); poly(g, [-3, -56, -22, -24, -3, -24], '#e8584f');
      poly(g, [-30, -18, 30, -18, 19, -2, -19, -2], '#a86b45');
    }],
    whale: [100, 62, (g) => {
      ell(g, -4, -14, 36, 20, '#6c8fd6'); poly(g, [28, -16, 46, -32, 40, -17, 48, -6], '#6c8fd6');
      ell(g, -22, -18, 2.5, 3, INK, 0);
      g.beginPath(); g.arc(-27, -10, 7, 0.2, 2.2); paint(g, null, 2.5);
      limb(g, -10, -36, -16, -49, '#cdeeff', 3); limb(g, -10, -36, -3, -50, '#cdeeff', 3);
    }],
  };

  // ---------- crayon treatment ----------
  const hash = (x, y) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  // Wobbles the lines and breaks the colour into waxy strokes with paper showing through.
  function crayonize(canvas, scale) {
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    const src = g.getImageData(0, 0, w, h), out = g.createImageData(w, h);
    const s = src.data, o = out.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / scale, v = y / scale; // texture size follows the drawing, not the screen
        const sx = Math.min(w - 1, Math.max(0, Math.round(x + (noise(u / 6, v / 6) - 0.5) * 3 * scale)));
        const sy = Math.min(h - 1, Math.max(0, Math.round(y + (noise(u / 6 + 31, v / 6 + 17) - 0.5) * 3 * scale)));
        const i = (y * w + x) * 4, k = (sy * w + sx) * 4;
        if (!s[k + 3]) continue;
        const stroke = noise((u + v) / 14, (u - v) / 1.8);
        const grain = noise(u / 1.3, v / 1.3);
        const dark = s[k] + s[k + 1] + s[k + 2] < 260;
        const wax = Math.max(0, stroke - 0.5) * (dark ? 0.45 : 1.15) + Math.max(0, grain - 0.68) * (dark ? 0.4 : 0.9);
        const press = 1 - Math.max(0, 0.38 - stroke) * 0.35; // heavier strokes are richer
        for (let c = 0; c < 3; c++) {
          const base = s[k + c] * press;
          o[i + c] = base + ([255, 249, 232][c] - base) * Math.min(0.75, wax);
        }
        o[i + 3] = s[k + 3] * (grain > 0.8 ? 0.8 : 1);
      }
    }
    g.putImageData(out, 0, 0);
  }

  const cache = new Map();
  // Draw once into an offscreen canvas, give it the crayon treatment, then reuse it.
  function bake(key, w, h, ax, ay, scale, draw, after) {
    const full = key + '@' + scale;
    let c = cache.get(full);
    if (!c) {
      if (cache.size > 320) cache.clear();
      c = document.createElement('canvas');
      c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.scale(scale, scale); g.translate(ax, ay); g.lineJoin = 'round';
      draw(g);
      crayonize(c, scale);
      if (after) after(g);
      c.ax = ax; c.ay = ay; c.w = c.width / scale; c.h = c.height / scale;
      cache.set(full, c);
    }
    return c;
  }
  const blit = (g, c, x = 0, y = 0, k = 1) => g.drawImage(c, x - c.ax * k, y - c.ay * k, c.w * k, c.h * k);

  function prop(type, variant, scale) {
    const [w, h, draw] = PROPS[type];
    return bake(type + variant, w + 16, h + 16, (w + 16) / 2, h + 6, scale, (g) => draw(g, variant));
  }

  // Running is eight drawings on a loop, like a flip book.
  const frameOf = (step, moving) => moving ? ((Math.round(step / (TAU / 8)) % 8) + 8) % 8 : 0;

  function drawGirl(g, pose, scale) {
    const f = frameOf(pose.step, pose.moving);
    const key = ['girl', pose.dir, pose.facing, +pose.moving, f, +!!pose.air, +!!pose.swimming].join();
    blit(g, bake(key, 120, 112, 60, 98, scale,
      (c) => { marks = []; girl(c, Object.assign({}, pose, { step: f * TAU / 8 })); }, (c) => studs(c, marks)));
  }

  function drawHorse(g, pose, scale, rider) {
    const f = frameOf(pose.step, pose.moving);
    const key = ['horse', pose.coat, pose.facing, +pose.moving, f, +!!pose.air, +!!rider].join();
    const step = f * TAU / 8;
    blit(g, bake(key, 150, 144, 75, 128, scale, (c) => {
      marks = [];
      horse(c, Object.assign({}, pose, { step }), rider && { dir: 'side', facing: 1, step, moving: pose.moving, riding: true, air: pose.air });
    }, (c) => studs(c, marks)));
  }

  function drawCoin(g, t, scale) {
    const f = ((Math.floor(t / (Math.PI / 8)) % 8) + 8) % 8;
    blit(g, bake('coin' + f, 36, 40, 18, 34, scale, (c) => coin(c, f * Math.PI / 8)));
  }

  function sails(g, t, scale) {
    const img = bake('sails', 100, 100, 50, 50, scale, (c) => {
      for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); limb(c, 0, 0, 0, -42, '#8d5a3b', 3); rect(c, 2, -44, 13, 30, 3, '#fff6e0', 2.5); }
      ell(c, 0, 0, 6, 6, '#ffd34d');
    });
    g.save(); g.translate(0, -74); g.rotate(t * 0.9); blit(g, img); g.restore();
  }

  function coin(g, t) {
    const sq = Math.max(0.18, Math.abs(Math.cos(t)));
    ell(g, 0, -14, 13 * sq, 13, '#ffd34d', 3);
    ell(g, 0, -14, 7 * sq, 7, '#ffbf2b', 0);
    ell(g, -4 * sq, -19, 2.5 * sq, 3, '#fff8cf', 0);
  }

  // Silver studs are painted after the crayon pass so they stay bright and crisp.
  let marks = [];
  function studs(g, list) {
    for (const [m, x, y] of list) {
      g.setTransform(m);
      ell(g, x, y, 1.8, 1.8, '#b9c6d6', 0.9);
      ell(g, x - 0.5, y - 0.6, 0.7, 0.7, '#fff', 0);
    }
  }
  function ear(g, x, y, side) {
    ell(g, x, y, 4.5, 6.5, '#ffcfa8', 2);
    const m = g.getTransform();
    for (const [dx, dy] of [[2.8, -5.5], [4.6, 0], [2.2, 6]]) marks.push([m, x + dx * side, y + dy]);
  }
  const HAIR = '#1c1822';
  function longHair(g, sway) { // falls to her waist
    g.beginPath();
    g.moveTo(-21, -58);
    g.bezierCurveTo(-22, -82, 22, -82, 21, -58);
    g.bezierCurveTo(27, -40, 22, -30, 27 + sway, -17);
    g.quadraticCurveTo(18 + sway, -12, 12 + sway, -18);
    g.quadraticCurveTo(4 + sway, -11, -3 + sway, -17);
    g.quadraticCurveTo(-12 + sway, -11, -16 + sway, -18);
    g.quadraticCurveTo(-24 + sway, -13, -27 + sway, -19);
    g.bezierCurveTo(-22, -30, -27, -40, -21, -58);
    paint(g, HAIR, 3);
  }

  // dir: 'down' | 'up' | 'side'. step drives the running legs.
  function girl(g, { dir, facing, step, moving, air, riding, swimming }) {
    g.save();
    g.scale(dir === 'side' ? facing : 1, 1);
    g.lineJoin = 'round';
    const swing = moving ? Math.sin(step) : 0;
    const bob = moving && !riding ? Math.abs(Math.cos(step)) * 3 : 0;
    g.translate(0, -bob);
    const skin = '#ffcfa8', dress = '#e5262f';
    const sway = moving ? Math.sin(step * 2) * 3 : 0, lift = air ? 7 : 0;

    if (dir === 'down') longHair(g, sway);
    if (dir === 'side') { // streaming out behind her
      const back = moving || air ? 10 : 0;
      g.beginPath();
      g.moveTo(4, -76);
      g.bezierCurveTo(-24, -78, -22, -50, -26 - back, -38 - lift + sway);
      g.quadraticCurveTo(-32 - back, -24 - lift, -36 - back, -20 - lift + sway);
      g.quadraticCurveTo(-24 - back, -18 - lift, -20 - back / 2, -23);
      g.quadraticCurveTo(-14, -16, -6, -24);
      g.lineTo(0, -54);
      g.closePath(); paint(g, HAIR, 3);
    }

    if (!riding && !swimming) {
      const spread = dir === 'side' ? 11 : 3, up = air ? 8 : 0;
      for (const s of [-1, 1]) {
        const x = s * 6 + swing * spread * s, y = -3 - up - Math.max(0, swing * s) * 5;
        limb(g, s * 5, -20, x, y, skin, 5);
        ell(g, x + (dir === 'side' ? 3 : 0), y + 1, 7, 5, '#c81e2c', 2.5);
      }
    }
    const armY = air ? -50 : -26;
    for (const s of [-1, 1]) limb(g, s * 9, -34, s * 18 - swing * 7 * s, armY + swing * 3 * s, skin, 5);
    poly(g, [-9, -40, 9, -40, 19, -14, 7, -11, -7, -11, -19, -14], dress);
    limb(g, -9, -28, 9, -28, '#a9121f', 2);

    if (dir === 'up') {
      ear(g, -20, -53, -1); ear(g, 20, -53, 1);
      longHair(g, sway);
    } else {
      ell(g, 0, -56, 20, 19, skin);
      const off = dir === 'side' ? 6 : 0;
      g.beginPath(); // parted fringe
      g.arc(0, -56, 20.5, Math.PI * 0.95, Math.PI * 2.05);
      g.quadraticCurveTo(10, -59, 4, -71); g.quadraticCurveTo(-6, -58, -20.5, -52);
      g.closePath(); paint(g, HAIR, 3);
      for (const x of [-7, 7]) { ell(g, x + off, -53, 2.6, 3.4, INK, 0); ell(g, x + off + 0.8, -54.3, 0.9, 0.9, '#fff', 0); }
      for (const x of [-12, 12]) ell(g, x + off * 0.8, -47, 3.5, 2.4, 'rgba(240,100,110,.55)', 0);
      g.beginPath(); g.arc(off, -48, 4.5, 0.25, Math.PI - 0.25); paint(g, null, 2.2);
      if (dir === 'down') { ear(g, -20, -52, -1); ear(g, 20, -52, 1); }
      else {
        ell(g, -11, -59, 11, 15, HAIR, 0, 0.35);
        ear(g, -8, -52, -1);
      }
    }
    if (swimming) { // swim ring
      g.beginPath(); g.ellipse(0, -18, 25, 11, 0, 0, TAU); g.ellipse(0, -20, 11, 4, 0, 0, TAU, true);
      paint(g, '#ff8fb0', 3);
      for (const x of [-18, 18]) ell(g, x, -17, 3, 6, '#fff', 0);
    }
    g.restore();
  }

  const COATS = [
    ['#c9773f', '#6e3b22'], ['#fff7ea', '#d9c6a5'], ['#5b4a52', '#2e242b'], ['#f2c14e', '#fff2c4'],
    ['#b9b4c2', '#77708a'], ['#e9a86a', '#8a4b2b'], ['#d8d2ff', '#ff9fd0'], ['#8b5a3c', '#2e1e18'],
    ['#ffd9e0', '#e8789a'], ['#d9a066', '#fff0d0'], ['#a65a44', '#3d211b'], ['#bfe6c0', '#5fae7a'],
  ];

  function horse(g, { coat, facing, step, moving, air }, rider) {
    const [body, mane] = COATS[coat % COATS.length];
    g.save();
    g.scale(facing, 1); g.lineJoin = 'round';
    g.translate(0, moving ? -Math.abs(Math.sin(step)) * 5 : 0);
    const leg = (x, phase, c) => {
      const s = air ? (x > 0 ? 1 : -1) : moving ? Math.sin(step + phase) : 0;
      const fx = x + s * 12, fy = -3 - (air ? 14 : Math.max(0, moving ? Math.cos(step + phase) : 0) * 8);
      limb(g, x, -32, fx, fy, c, 8); ell(g, fx, fy + 1, 6, 4.5, INK, 0);
    };
    leg(-22, 1.6, mane); leg(16, 4.7, mane);
    ell(g, -36, -36, 8, 19, mane, 3, 0.55);
    ell(g, -4, -38, 33, 19, body);
    leg(-14, 0, body); leg(24, 3.1, body);
    poly(g, [12, -48, 27, -78, 43, -70, 31, -34], body);
    ell(g, 39, -72, 18, 12, body, 3, 0.35);
    ell(g, -4, -38, 30, 16, body, 0);
    poly(g, [29, -80, 31, -97, 39, -83], body);
    if (coat % COATS.length === 6) poly(g, [38, -82, 52, -106, 45, -79], '#ffd34d', 2.5); // unicorn
    for (const [x, y, r] of [[28, -81, 8], [21, -71, 8], [17, -61, 8], [13, -52, 7]]) ell(g, x, y, r, r, mane, 2.5);
    ell(g, 42, -75, 2.8, 3.6, INK, 0); ell(g, 43, -76.5, 1, 1, '#fff', 0);
    ell(g, 53, -67, 1.6, 1.6, INK, 0);
    ell(g, 40, -68, 4, 2.6, 'rgba(240,100,110,.5)', 0);
    if (rider) {
      rect(g, -18, -58, 28, 16, 6, '#7b6fd0');
      g.save(); g.translate(-5, -34); g.scale(0.85, 0.85); girl(g, rider); g.restore();
      limb(g, -2, -50, 4, -32, '#ffcfa8', 5); ell(g, 6, -30, 7, 5, '#ffd34d', 2.5);
    }
    g.restore();
  }

  // Little feathered wings for coins that are out of reach without a jump.
  function drawWings(g, t, scale) {
    const f = ((Math.floor(t / (TAU / 6)) % 6) + 6) % 6;
    blit(g, bake('wings' + f, 90, 64, 45, 46, scale, (c) => {
      const flap = Math.sin(f * TAU / 6);
      for (const s of [-1, 1]) {
        c.save(); c.scale(s, 1); c.translate(10, -15); c.rotate(-0.15 - flap * 0.6);
        c.beginPath(); c.moveTo(0, 2);
        c.bezierCurveTo(6, -18, 24, -22, 31, -14);
        c.quadraticCurveTo(27, -8, 23, -8);
        c.quadraticCurveTo(25, -1, 17, -1);
        c.quadraticCurveTo(17, 6, 9, 4);
        c.quadraticCurveTo(5, 9, 0, 2);
        paint(c, '#fff', 2.5);
        c.restore();
      }
    }));
  }

  function drawBoost(g, t, scale) {
    g.save(); g.translate(0, -18);
    const k = 1 + Math.sin(t * 5) * 0.08; g.scale(k, k);
    blit(g, bake('boost', 56, 56, 28, 28, scale, (c) => {
      ell(c, 0, 0, 21, 21, '#48d6c8', 3.5);
      poly(c, [4, -17, -11, 3, -2, 3, -6, 17, 12, -5, 2, -5], '#ffe14d', 2.5);
    }));
    g.restore();
  }

  const cloudImage = (scale) => bake('cloud', 144, 92, 70, 52, scale,
    (g) => puff(g, [[-30, 0, 17], [-6, -12, 25], [24, -4, 20], [40, 4, 12]], '#fff'));

  window.Art = { drawWings, drawBoost, prop, sails, blit, drawCoin, drawGirl, drawHorse, cloudImage, noise, ell };
})();
