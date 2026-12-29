(function () {
  'use strict';
  const { dot, normalize } = World;
  const $ = (id) => document.getElementById(id);
  const glCanvas = $('planet'), canvas = $('sprites'), g = canvas.getContext('2d');
  const SAVE_KEY = 'eva-jane-planet-v3';
  const GRAVITY = 700;
  const BEST_KEY = 'eva-jane-best';
  const BOOST_SECONDS = 4, BOOST_RESPAWN = 20;
  let runTime = 0, boostLeft = 0, streak = 0, streakLeft = 0, paused = false;
  const puffs = []; // dust and dash trail, pinned to the ground
  const HERO = 1.25; // she and her mount are drawn a little larger than the scenery

  let W = 0, H = 0, R = 500, U = 1, DPR = 1; // view size, planet radius (px), sprite unit
  let sharp = 1; // planet resolution, lowered automatically on slow devices
  let world, frame; // frame: p = where she is, up = screen-up tangent, right = screen-right tangent
  let playing = false, time = 0, winShown = false;
  const girl = { dir: 'down', facing: 1, step: 0, moving: false, z: 0, vz: 0, mount: null, swimming: false };
  const sparkles = [];
  const clouds = Array.from({ length: 7 }, () => ({ p: World.randomPoint(), size: 0.7 + Math.random() * 0.8, speed: 0.008 + Math.random() * 0.012 }));

  // ---------- vector helpers ----------
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  function orient(p, up) { // make an orthonormal frame at p, keeping 'up' as close as possible
    p = normalize(p);
    up = normalize(add(up, p, -dot(up, p)));
    return { p, up, right: cross(up, p) };
  }

  // Tileable crayon texture: R and G are strokes in two directions, B is soft wobble, A is paper grain.
  function waxData(n) {
    const data = new Uint8Array(n * n * 4);
    const tile = (x, y, px, py) => { // value noise that repeats every px by py cells
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
      const at = (i, j) => Art.noise(((i % px) + px) % px, ((j % py) + py) % py);
      const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        const a = (x + y) / n, b = (x - y) / n;
        data[i] = 255 * (tile(a * 12, b * 72, 12, 72) * 0.75 + tile(x / 4, y / 4, 64, 64) * 0.25);
        data[i + 1] = 255 * (tile(b * 12, a * 72, 12, 72) * 0.75 + tile(x / 4, y / 4, 64, 64) * 0.25);
        data[i + 2] = 255 * tile(x / 32, y / 32, 8, 8);
        data[i + 3] = 255 * tile(x / 2, y / 2, 128, 128);
      }
    }
    return data;
  }
  // The same wax grain for the page and its buttons.
  function paperTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'), img = x.createImageData(128, 128), w = waxData(128);
    for (let i = 0; i < w.length; i += 4) {
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.max(0, w[i] - 120) * 0.9;
    }
    x.putImageData(img, 0, 0);
    document.documentElement.style.setProperty('--wax', `url(${c.toDataURL()})`);
  }

  // ---------- planet (WebGL) ----------
  function makePlanet() {
    const gl = glCanvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    if (!gl || !gl.getExtension('OES_standard_derivatives')) return null;
    const vs = 'attribute vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }';
    const fs = `#extension GL_OES_standard_derivatives : enable
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform sampler2D map, wax; uniform vec2 center; uniform float radius, t;
      uniform vec3 P, Up, Rt;
      vec4 crayon(vec3 d, float s){ // wax strokes wrapped onto the globe
        vec3 w = d*d; w *= w; w /= (w.x+w.y+w.z);
        return texture2D(wax, d.yz*s)*w.x + texture2D(wax, d.zx*s)*w.y + texture2D(wax, d.xy*s)*w.z;
      }
      void main(){
        vec2 q = (gl_FragCoord.xy - center) / radius;
        float r = length(q), px = 1.0 / radius;
        if (r > 1.09) discard;
        vec3 ink = vec3(.29,.18,.15);
        float z = sqrt(max(0.0, 1.0 - r*r));
        vec3 d = normalize(Rt*q.x + Up*q.y + P*z);
        vec2 jg = vec2(crayon(d, 2.3).b, crayon(d.yzx, 2.3).b) - .5;
        vec3 jig = vec3(jg, jg.x - jg.y);
        vec3 flat_d = d;
        d = normalize(d + jig*.022); // hand-drawn, wobbly edges
        vec2 uv = vec2(atan(d.z, d.x)/6.2831853 + .5, asin(clamp(d.y,-1.,1.))/3.14159265 + .5);
        vec3 s = texture2D(map, uv).rgb;
        float h = s.r - .5 + sin(d.x*61.)*sin(d.y*57.)*sin(d.z*67.)*.008;
        float fw = clamp(length(vec2(dFdx(h), dFdy(h))), .0004, .02);
        // water
        vec3 col = mix(vec3(.45,.78,.93), vec3(.30,.60,.85), smoothstep(.08,.085,-h));
        col = mix(col, vec3(.62,.89,.96), smoothstep(-.035,-.033,h));
        float foam = smoothstep(fw*2., 0., abs(h + .018 + sin(t*1.6 + d.x*40. + d.z*31.)*.005) - fw*1.2);
        col = mix(col, vec3(1.), foam*.8);
        float wave = sin(d.y*130. + sin(d.x*75. + t)*1.6 + sin(d.z*66.)*1.3);
        float patch = sin(d.x*24.+1.)*sin(d.y*31.)*sin(d.z*27.+2.);
        col = mix(col, vec3(.85,.96,1.), smoothstep(.95,.98,wave) * smoothstep(.12,.16,patch) * step(h,-.05));
        // land
        vec3 land = mix(vec3(.62,.85,.43), vec3(.42,.73,.40), smoothstep(.615,.625,s.g));
        land = mix(land, vec3(.97,.82,.52), 1.0 - smoothstep(.295,.305,s.g));
        land = mix(land, vec3(.71,.90,.46), smoothstep(.14,.143,h) * step(.3,s.g));
        land = mix(vec3(1.,.90,.64), land, smoothstep(.033,.037,h));
        land = mix(land, vec3(.95,.97,1.), smoothstep(.49,.51,s.b));
        float blot = sin(d.x*19.+d.y*7.)*sin(d.y*23.+d.z*5.)*sin(d.z*17.);
        land *= 1.0 + .06*smoothstep(.1,.12,blot);
        col = mix(col, land, smoothstep(-fw, fw, h));
        col = mix(col, ink, (1.0 - smoothstep(fw*1.6, fw*3.4, abs(h))) * .85);
        // crayon grain, soft shading, inked rim and halo
        vec4 wx = crayon(flat_d, 1.9);
        float press = mix(wx.r, wx.g, smoothstep(-.15,.15, jg.x));  // strokes change direction in patches
        col *= 1.0 - smoothstep(.5,.2,press)*.11;
        col = mix(col, vec3(1.,.975,.91), smoothstep(.56,.82,press)*.55 + smoothstep(.66,.9,wx.a)*.3);
        col *= mix(.72, 1.04, smoothstep(0., .75, z));
        col = mix(col, ink, smoothstep(1. - px*7., 1. - px*5., r));
        float a = 1.0 - smoothstep(1. - px, 1. + px, r);
        float halo = (1.0 - smoothstep(1.0, 1.09, r)) * .5;
        vec4 planet = vec4(col, 1.) * a;
        gl_FragColor = planet + vec4(vec3(.8,.93,1.)*halo, halo) * (1.0 - a);
      }`;
    const shader = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, World.textureData(1024, 512));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, waxData(256));
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'REPEAT'], ['WRAP_T', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    gl.uniform1i(gl.getUniformLocation(prog, 'map'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'wax'), 1);
    const u = {};
    for (const n of ['center', 'radius', 't', 'P', 'Up', 'Rt']) u[n] = gl.getUniformLocation(prog, n);
    return () => {
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.center, glCanvas.width / 2, glCanvas.height / 2);
      gl.uniform1f(u.radius, R * glCanvas.width / W);
      gl.uniform1f(u.t, time % 600);
      gl.uniform3fv(u.P, frame.p); gl.uniform3fv(u.Up, frame.up); gl.uniform3fv(u.Rt, frame.right);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // ---------- saving ----------
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        coins: world.coins.flatMap((c, i) => c.got ? [i] : []),
        horses: world.horses.flatMap((h, i) => h.met ? [i] : []),
        time: runTime, done: winShown,
        p: frame.p, up: frame.up,
      }));
    } catch (e) { /* storage unavailable: progress just isn't kept */ }
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!s) return false;
      s.coins.forEach((i) => world.coins[i] && (world.coins[i].got = true));
      s.horses.forEach((i) => world.horses[i] && (world.horses[i].met = true));
      frame = orient(s.p, s.up);
      runTime = s.time || 0;
      winShown = !!s.done;
      return true;
    } catch (e) { return false; }
  }
  function newStory() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    world = World.build();
    frame = orient(world.start, [0, 1, 0]);
    Object.assign(girl, { dir: 'down', z: 0, vz: 0, mount: null });
    winShown = false;
    runTime = boostLeft = streak = streakLeft = 0;
    puffs.length = sparkles.length = 0;
    updateHud(); save();
  }

  // ---------- UI ----------
  let toastTimer;
  function toast(text) {
    const el = $('toast');
    el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  const clock = (s) => {
    const tenths = Math.floor(s * 10);
    return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
  };
  function bestTime() {
    try { return parseFloat(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function showClock() {
    $('time').textContent = clock(runTime);
    $('boostBar').hidden = boostLeft <= 0;
    $('boostFill').style.width = `${Math.max(0, boostLeft / BOOST_SECONDS) * 100}%`;
  }
  function finish() {
    winShown = true; playing = false; keys.clear(); Sound.win();
    const old = bestTime(), record = !old || runTime < old;
    if (record) { try { localStorage.setItem(BEST_KEY, runTime); } catch (e) { /* not kept */ } }
    $('winTime').textContent = clock(runTime);
    $('winBest').textContent = record ? (old ? `New best! You beat ${clock(old)}.` : 'That is your first best time!') : `Your best is ${clock(old)}. Try again!`;
    $('win').hidden = false;
    updateHud(); save();
  }
  function setPaused(on) {
    if (on ? !playing : !paused) return;
    paused = on; playing = !on; keys.clear();
    $('pauseMenu').hidden = !on;
    if (on) save();
  }
  function updateHud() {
    const best = bestTime();
    $('best').textContent = best ? `best ${clock(best)}` : '';
    showClock();
    $('coins').textContent = world.coins.filter((c) => c.got).length;
    $('coinTotal').textContent = world.coins.length;
    $('horses').textContent = world.horses.filter((h) => h.met).length;
    $('horseTotal').textContent = world.horses.length;
    $('winCoins').textContent = world.coins.length;
  }

  // ---------- input ----------
  const keys = new Set();
  const stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
  const touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  addEventListener('keydown', (e) => {
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { setPaused(!paused); return; }
    if (!playing) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Space') jump();
    if (e.code === 'KeyE' || e.code === 'Enter') ride();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing || stick.id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    const el = $('stick');
    el.style.left = `${e.clientX - 64}px`; el.style.top = `${e.clientY - 64}px`; el.style.bottom = 'auto';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    let x = (e.clientX - stick.ox) / 46, y = (e.clientY - stick.oy) / 46;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y;
    $('knob').style.transform = `translate(${x * 34}px,${y * 34}px)`;
  });
  const resetStick = () => {
    stick.id = null; stick.x = stick.y = 0;
    $('knob').style.transform = '';
    $('stick').removeAttribute('style');
  };
  const endStick = (e) => { if (e.pointerId === stick.id) resetStick(); };
  canvas.addEventListener('pointerup', endStick);
  canvas.addEventListener('pointercancel', endStick);
  canvas.addEventListener('lostpointercapture', endStick);
  addEventListener('blur', resetStick);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); resetStick(); setPaused(true); } });
  addEventListener('contextmenu', (e) => e.preventDefault()); // no long-press menu on phones
  $('btnJump').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  $('btnRide').addEventListener('pointerdown', (e) => { e.preventDefault(); ride(); });

  function jump() {
    if (!playing || girl.z > 0) return;
    girl.vz = girl.mount ? 310 : 260;
    girl.z = 0.01;
    Sound.jump();
  }
  function nearestHorse(range) {
    let best = null, bd = Math.cos(range);
    for (const h of world.horses) {
      const d = dot(h.p, frame.p);
      if (h !== girl.mount && d > bd) { bd = d; best = h; }
    }
    return best;
  }
  function ride() {
    if (!playing) return;
    if (girl.mount) {
      if (girl.z > 0) return;
      const h = girl.mount;
      girl.mount = null;
      h.p = frame.p.slice(); h.wait = 4; h.moving = false;
      girl.vz = 180; girl.z = 0.01;
      toast(`Bye for now, ${h.name}!`);
      return;
    }
    const h = nearestHorse(0.085);
    if (!h) return;
    girl.mount = h; girl.facing = h.facing;
    Sound.neigh();
    if (!h.met) {
      h.met = true;
      toast(`You made a new friend: ${h.name}!`);
      updateHud(); save();
    } else toast(`Giddy up, ${h.name}!`);
  }

  // ---------- simulation ----------
  function walk(dx, dy, angle) { // rotate the frame so she moves by (dx,dy) on screen
    const t = add([0, 0, 0], frame.right, dx);
    const dir = normalize(add(t, frame.up, dy));
    const np = add(add([0, 0, 0], frame.p, Math.cos(angle)), dir, Math.sin(angle));
    frame = orient(np, frame.up);
  }
  let hoofClock = 0, saveClock = 0, dustClock = 0;
  function update(dt) {
    let dx = 0, dy = 0;
    const down = (...c) => c.some((k) => keys.has(k));
    if (down('ArrowLeft', 'KeyA')) dx -= 1;
    if (down('ArrowRight', 'KeyD')) dx += 1;
    if (down('ArrowUp', 'KeyW')) dy += 1;
    if (down('ArrowDown', 'KeyS')) dy -= 1;
    if (stick.id !== null) { dx = stick.x; dy = -stick.y; }
    const mag = Math.min(1, Math.hypot(dx, dy));
    girl.moving = mag > 0.12;

    girl.swimming = !girl.mount && girl.z === 0 && !World.isLand(frame.p);
    let speed = girl.mount ? 0.6 : girl.swimming ? 0.27 : 0.34;
    if (boostLeft > 0) { boostLeft -= dt; speed *= 1.8; }
    if (down('ShiftLeft', 'ShiftRight')) speed *= 0.45;

    if (girl.moving) {
      if (Math.abs(dx) > 0.3) { girl.facing = dx > 0 ? 1 : -1; girl.dir = 'side'; }
      if (Math.abs(dy) > Math.abs(dx)) girl.dir = dy > 0 ? 'up' : 'down';
      walk(dx, dy, speed * mag * dt);
      dustClock -= dt;
      if (girl.z === 0 && dustClock < 0 && mag > 0.5) {
        dustClock = boostLeft > 0 ? 0.035 : 0.14;
        puffs.push({ p: frame.p.slice(), life: 0.5, fast: boostLeft > 0, water: !World.isLand(frame.p) });
      }
      girl.step += dt * (girl.mount ? 15 : 13) * mag;
      if (girl.mount && girl.z === 0 && (hoofClock -= dt) < 0) { Sound.hoof(); hoofClock = 0.19; }
    }

    if (girl.z > 0) {
      girl.vz -= GRAVITY * dt;
      girl.z += girl.vz * dt;
      if (girl.z <= 0) {
        girl.z = 0; girl.vz = 0;
        if (!World.isLand(frame.p)) Sound.splash();
      }
    }
    if (girl.mount) { girl.mount.p = frame.p.slice(); girl.mount.facing = girl.facing; }

    // wandering horses
    for (const h of world.horses) {
      if (h === girl.mount) continue;
      h.wait -= dt;
      if (h.wait <= 0) {
        h.moving = !h.moving;
        h.wait = h.moving ? 1 + Math.random() * 2 : 2 + Math.random() * 5;
        const q = World.randomPoint();
        h.dir = normalize(add(q, h.p, -dot(q, h.p)));
      }
      if (!h.moving || dot(h.p, frame.p) > Math.cos(0.11)) { h.moving = false; continue; } // wait politely for her
      const next = normalize(add(h.p, h.dir, 0.045 * dt));
      const blocked = !World.isLand(next);
      if (blocked) { h.moving = false; continue; }
      h.p = next;
      const sx = dot(h.dir, frame.right);
      if (Math.abs(sx) > 0.15) h.facing = sx > 0 ? 1 : -1;
    }

    // dash boosts
    for (const b of world.boosts) {
      if (b.wait > 0) { b.wait -= dt; continue; }
      if (dot(b.p, frame.p) < Math.cos(0.055)) continue;
      b.wait = BOOST_RESPAWN; boostLeft = BOOST_SECONDS;
      Sound.boost(); toast('Zoom! Dash boost!');
    }

    // coins
    const reach = Math.cos(girl.mount ? 0.052 : 0.038);
    const height = girl.z + (girl.mount ? 8 : 0);
    streakLeft -= dt;
    for (const c of world.coins) {
      if (c.got || dot(c.p, frame.p) < reach || (c.high && height < 22)) continue;
      c.got = true;
      streak = streakLeft > 0 ? streak + 1 : 0; streakLeft = 1.5;
      Sound.coin(streak);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 100;
        sparkles.push({ x: 0, y: -40 - girl.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 });
      }
      updateHud(); save();
      if (!winShown && world.coins.every((o) => o.got)) finish();
    }
    for (const q of puffs) q.life -= dt;
    while (puffs.length && puffs[0].life <= 0) puffs.shift();

    for (const s of sparkles) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 200 * dt; s.life -= dt; }
    while (sparkles.length && sparkles[0].life <= 0) sparkles.shift();
    if ((saveClock += dt) > 3) { saveClock = 0; save(); }
    $('btnRide').hidden = !(girl.mount || nearestHorse(0.085));
    $('btnRide').textContent = girl.mount ? 'Hop off' : 'Ride';
  }

  // ---------- drawing ----------
  function project(p, lift = 1) {
    const z = dot(p, frame.p);
    return { x: W / 2 + dot(p, frame.right) * R * lift, y: H / 2 - dot(p, frame.up) * R * lift, z };
  }
  const onScreen = (s, m) => s.x > -m && s.x < W + m && s.y > -m && s.y < H + m * 1.5;
  const shrink = (z) => 0.4 + 0.6 * z; // things get smaller toward the horizon

  const bakeScale = () => Math.round(U * DPR * 10) / 10;
  const heroScale = () => Math.round(U * HERO * DPR * 10) / 10;

  function shadow(x, y, rx) { Art.ell(g, x, y, rx, rx * 0.36, 'rgba(50,30,60,.22)', 0); }

  function draw() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    const items = [];
    const push = (s, fn) => items.push({ y: s.y, fn });

    for (const o of world.props) {
      const s = project(o.p);
      if (s.z < 0.18 || !onScreen(s, 130 * U)) continue;
      const k = U * o.size * shrink(s.z);
      const water = o.type === 'duck';
      const flat = o.type === 'flower' || o.type === 'tuft' || o.type === 'shell';
      push(s, () => {
        const y = s.y + (water ? Math.sin(time * 2 + o.variant * 2 + o.size * 9) * 2.5 * k : 0);
        if (!flat && !water) shadow(s.x, s.y, (o.type === 'mountain' ? 70 : o.type === 'house' ? 48 : 24) * k);
        // Tall things turn see-through when they would hide her.
        const hides = !flat && s.y > H / 2 && s.y - H / 2 < 110 * k && Math.abs(s.x - W / 2) < 60 * k;
        g.globalAlpha = hides ? 0.45 : 1;
        Art.blit(g, Art.prop(o.type, o.variant, bakeScale()), s.x, y, k);
        if (o.type === 'windmill') { g.save(); g.translate(s.x, y); g.scale(k, k); Art.sails(g, time, bakeScale()); g.restore(); }
        g.globalAlpha = 1;
      });
    }

    for (const q of puffs) { // drawn first, so it lies on the ground
      const s = project(q.p);
      const k = U * (1.4 - q.life);
      g.globalAlpha = Math.max(0, q.life * 1.6);
      Art.ell(g, s.x, s.y - 4 * U, (q.fast ? 15 : 9) * k, (q.fast ? 9 : 6) * k, q.fast ? '#ffe14d' : q.water ? '#e8f8ff' : '#fff3d6', 1.5);
    }
    g.globalAlpha = 1;

    for (const b of world.boosts) {
      if (b.wait > 0) continue;
      const s = project(b.p);
      if (s.z < 0.18 || !onScreen(s, 60)) continue;
      const k = U * shrink(s.z);
      push(s, () => {
        shadow(s.x, s.y, 18 * k);
        g.save(); g.translate(s.x, s.y - (6 + Math.sin(time * 4) * 5) * k); g.scale(k, k); Art.drawBoost(g, time, bakeScale()); g.restore();
      });
    }

    for (const c of world.coins) {
      if (c.got) continue;
      const s = project(c.p);
      if (s.z < 0.18 || !onScreen(s, 40)) continue;
      const k = U * shrink(s.z);
      push(s, () => {
        const up = (c.high ? 52 : 4) + Math.sin(time * 3 + c.p[0] * 30) * (c.high ? 7 : 3);
        shadow(s.x, s.y, (c.high ? 8 : 11) * k);
        g.save(); g.translate(s.x, s.y - up * k); g.scale(k, k);
        if (c.high) Art.drawWings(g, time * 11 + c.p[2] * 20, bakeScale());
        Art.drawCoin(g, time * 3 + c.p[1] * 20, bakeScale()); g.restore();
      });
    }

    const near = nearestHorse(0.085);
    for (const h of world.horses) {
      if (h === girl.mount) continue;
      const s = project(h.p);
      if (s.z < 0.18 || !onScreen(s, 120 * U)) continue;
      const k = U * shrink(s.z);
      push(s, () => {
        shadow(s.x, s.y, 38 * k);
        g.save(); g.translate(s.x, s.y); g.scale(k, k);
        Art.drawHorse(g, { coat: h.coat, facing: h.facing, step: time * 6, moving: h.moving }, bakeScale());
        g.restore();
        label(s.x, s.y - 118 * k, h === near && !girl.mount ? (touchCapable ? `Ride ${h.name}?` : `E: ride ${h.name}`) : h.met ? h.name : '♥');
      });
    }

    const me = { x: W / 2, y: H / 2 };
    push(me, () => {
      const lift = girl.z * U;
      const pose = { dir: girl.dir, facing: girl.facing, step: girl.step, moving: girl.moving, air: girl.z > 0, swimming: girl.swimming };
      const wading = girl.z === 0 && !World.isLand(frame.p);
      if (wading) {
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.8)';
        const r = (time * 1.2) % 1;
        const size = (girl.mount ? 1.8 : 1) * U;
        g.beginPath(); g.ellipse(me.x, me.y - 6 * U, (28 + r * 24) * size, (10 + r * 9) * size, 0, 0, Math.PI * 2); g.stroke();
      } else shadow(me.x, me.y, (girl.mount ? 40 : 20) * U * Math.max(0.5, 1 - girl.z / 150));
      g.save(); g.translate(me.x, me.y - lift + (girl.swimming ? (8 + Math.sin(time * 4) * 2) * U : 0)); g.scale(U * HERO, U * HERO);
      if (girl.mount) {
        Art.drawHorse(g, { coat: girl.mount.coat, facing: girl.facing, step: girl.step, moving: girl.moving, air: girl.z > 0 }, heroScale(), true);
      } else Art.drawGirl(g, pose, heroScale());
      g.restore();
    });

    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.fn();

    for (const s of sparkles) {
      g.globalAlpha = Math.max(0, s.life / 0.6);
      Art.ell(g, me.x + s.x * U, me.y + s.y * U, 4.5 * U, 4.5 * U, '#fff3a0', 1.5);
    }
    g.globalAlpha = 1;

    for (const c of clouds) {
      const s = project(c.p, 1.1);
      if (s.z < 0.1 || !onScreen(s, 120)) continue;
      // Clouds turn see-through near the middle so they never hide her.
      const d = Math.hypot(s.x - me.x, s.y - me.y) / R;
      g.globalAlpha = 0.16 + Math.min(0.66, Math.max(0, d - 0.15));
      const k = U * c.size * shrink(s.z);
      Art.blit(g, Art.cloudImage(bakeScale()), s.x, s.y, k);
    }
    g.globalAlpha = 1;
    if (playing) pointer(me);
  }

  function label(x, y, text) {
    g.font = `${Math.max(13, 17 * U)}px 'Patrick Hand', cursive`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + 16, h = Math.max(20, 24 * U);
    g.fillStyle = '#fff6e0'; g.strokeStyle = '#4a2f27'; g.lineWidth = 2.5;
    g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : g.rect(x - w / 2, y - h / 2, w, h);
    g.fill(); g.stroke();
    g.fillStyle = '#4a2f27'; g.fillText(text, x, y + 1);
  }

  // A golden arrow toward the closest coin when none is in sight.
  function pointer(me) {
    let best = null, bd = -2;
    for (const c of world.coins) {
      if (c.got) continue;
      const d = dot(c.p, frame.p);
      if (d > bd) { bd = d; best = c; }
    }
    if (!best) return;
    const s = project(best.p);
    if (s.z > 0.5 && s.x > 20 && s.x < W - 20 && s.y > 80 && s.y < H - 20) return;
    const a = Math.atan2(-dot(best.p, frame.up), dot(best.p, frame.right));
    const r = Math.min(W, H) * 0.3;
    g.save(); g.translate(me.x + Math.cos(a) * r, me.y - 30 * U + Math.sin(a) * r);
    g.rotate(a);
    const b = 1 + Math.sin(time * 5) * 0.08;
    g.scale(b, b); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(20, 0); g.lineTo(-4, -15); g.lineTo(-4, -6); g.lineTo(-18, -6); g.lineTo(-18, 6); g.lineTo(-4, 6); g.lineTo(-4, 15); g.closePath();
    g.fillStyle = '#ffd34d'; g.strokeStyle = '#4a2f27'; g.lineWidth = 4; g.fill(); g.stroke();
    g.restore();
  }

  // ---------- main ----------
  let renderPlanet, last = 0;
  function resize() {
    W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    sizePlanet();
    R = Math.max(Math.min(W, H) * 0.85, Math.max(W, H) * 0.5);
    U = Math.max(0.72, Math.min(1.35, R / 620));
  }
  function sizePlanet() {
    const k = Math.min(DPR, 1.5) * sharp;
    glCanvas.width = Math.round(W * k); glCanvas.height = Math.round(H * k);
  }
  let frames = 0, spent = 0;
  function tune(seconds) { // every 40 frames, trade sharpness for smoothness if needed
    if (document.hidden || seconds > 0.5) return;
    spent += seconds;
    if (++frames < 40) return;
    if (spent / frames > 1 / 40 && sharp > 0.5) { sharp = Math.max(0.5, sharp * 0.8); sizePlanet(); }
    frames = 0; spent = 0;
  }
  function loop(now) {
    const elapsed = Math.max(0, (now - last) / 1000 || 0);
    tune(elapsed);
    // The stopwatch uses real time, so slow devices get no advantage.
    if (playing && !winShown && !document.hidden && last) runTime += Math.min(elapsed, 0.5);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now; time += dt;
    for (const c of clouds) { // drift around the planet's axis
      const a = c.speed * dt, [x, y, z] = c.p;
      c.p = [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];
    }
    if (playing) update(dt);
    showClock();
    renderPlanet(); draw();
    requestAnimationFrame(loop);
  }

  function begin() {
    last = 0;
    $('title').hidden = true; $('hud').hidden = false; $('touch').hidden = !touchCapable;
    playing = true;
    document.activeElement && document.activeElement.blur();
    Sound.start();
  }

  function init() {
    paperTexture();
    if (touchCapable) document.body.classList.add('touch');
    world = World.build();
    frame = orient(world.start, [0, 1, 0]);
    const returning = load();
    resize();
    addEventListener('resize', resize);
    try { renderPlanet = makePlanet(); } catch (e) { console.error(e); }
    if (!renderPlanet) { $('play').textContent = 'Sorry, this browser can’t draw the planet'; return; }
    updateHud();
    $('play').disabled = false;
    $('play').textContent = returning ? 'Continue the story' : 'Open the book!';
    $('reset').hidden = !returning;
    if (bestTime()) { $('titleBest').hidden = false; $('titleBest').textContent = `Best time to beat: ${clock(bestTime())}`; }
    $('play').onclick = begin;
    $('reset').onclick = () => { newStory(); begin(); };
    $('keep').onclick = () => { $('win').hidden = true; playing = true; };
    $('again').onclick = () => { $('win').hidden = true; newStory(); playing = true; };
    $('pause').onclick = (e) => { e.currentTarget.blur(); setPaused(true); };
    $('resume').onclick = (e) => { e.currentTarget.blur(); setPaused(false); };
    $('restart').onclick = (e) => { e.currentTarget.blur(); newStory(); setPaused(false); };
    $('mute').onclick = (e) => { e.currentTarget.textContent = Sound.toggle() ? '🔇' : '🔊'; e.currentTarget.blur(); };
    addEventListener('pagehide', save);
    // Small hook used for automated testing.
    window.__game = { world: () => world, girl, frame: () => frame, teleport: (p) => { frame = orient(p, frame.up); } };
    requestAnimationFrame(loop);
  }
  setTimeout(init, 60); // let the title page appear before painting the world
})();
