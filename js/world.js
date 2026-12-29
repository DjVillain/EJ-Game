// The planet: a unit sphere with noise-based land, plus everything standing on it.
// Deterministic (seeded), so saved coin indices stay valid between visits.
(function () {
  'use strict';
  const SEA = 0.5;
  const LEVEL = 0.350; // lower = less water

  let seed = 20240;
  const rand = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const hash = (x, y, z) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  function noise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let fx = x - xi, fy = y - yi, fz = z - zi;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); fz *= fz * (3 - 2 * fz);
    return lerp(
      lerp(lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), fx), lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), fx), fy),
      lerp(lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), fx), lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), fx), fy),
      fz);
  }
  function fbm(v, freq, oct, off) {
    let s = 0, a = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * noise(v[0] * freq + off, v[1] * freq + off, v[2] * freq + off);
      n += a; a *= 0.5; freq *= 2.05;
    }
    return s / n;
  }
  const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;

  const height = (v) => clamp01(SEA + (fbm(v, 1.7, 5, 11.3) - LEVEL) * 2.2);
  const moisture = (v) => clamp01(0.5 + (fbm(v, 2.6, 3, 47.1) - 0.5) * 2.4);
  const cold = (v) => clamp01((Math.abs(v[1]) - 0.83) * 5 + 0.5 + (fbm(v, 5, 3, 91.7) - 0.5) * 0.8);
  const isLand = (v) => height(v) > SEA;

  function biome(v) {
    const h = height(v);
    if (h <= SEA) return 'water';
    if (cold(v) > 0.5) return 'snow';
    if (h < SEA + 0.035) return 'beach';
    const m = moisture(v);
    if (m < 0.3) return 'desert';
    if (m > 0.62) return 'forest';
    return 'meadow';
  }

  function textureData(w, h) {
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const lat = ((y + 0.5) / h - 0.5) * Math.PI;
      for (let x = 0; x < w; x++) {
        const lon = ((x + 0.5) / w - 0.5) * Math.PI * 2;
        const v = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
        const i = (y * w + x) * 4;
        data[i] = height(v) * 255;
        data[i + 1] = moisture(v) * 255;
        data[i + 2] = cold(v) * 255;
        data[i + 3] = 255;
      }
    }
    return data;
  }

  function randomPoint() {
    const y = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const normalize = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const near = (v, list, ang) => { const c = Math.cos(ang); return list.some((o) => dot(v, o.p) > c); };

  function build() {
    let start = [0.6, 0.25, 0.76];
    start = normalize(start);
    // Open the story in a wide, dry meadow.
    const dry = (p) => biome(p) === 'meadow' && [0.1, 0.22].every((r) => [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]
      .every((d) => isLand(normalize([p[0] + d[0], p[1] + d[1], p[2] + d[2]]))));
    for (let i = 0; i < 4000 && !dry(start); i++) start = randomPoint();

    const props = [];
    const place = (type, p, extra) => props.push(Object.assign(
      { type, p, size: 0.85 + rand() * 0.3, variant: Math.floor(rand() * 4) }, extra));

    const scatter = (count, gap, pick) => {
      for (let n = 0, tries = 0; n < count && tries < count * 60; tries++) {
        const p = randomPoint();
        if (near(p, [{ p: start }], 0.2)) continue;
        const type = pick(biome(p), p);
        if (!type || near(p, props, gap)) continue;
        place(type, p); n++;
      }
    };
    scatter(5, 0.4, (b) => b === 'meadow' && 'house');
    scatter(3, 0.4, (b) => b === 'meadow' && 'windmill');
    scatter(9, 0.35, (b, p) => (b === 'snow' || height(p) > 0.93) && 'mountain');
    scatter(90, 0.17, (b) => ({
      forest: rand() < 0.6 ? 'tree' : 'pine', meadow: rand() < 0.4 ? 'tree' : null,
      snow: 'snowpine', beach: rand() < 0.4 ? 'palm' : null, desert: rand() < 0.4 ? 'cactus' : null,
    })[b]);
    scatter(24, 0.16, (b) => b === 'water' ? null : b === 'meadow' || b === 'forest' ? ['rock', 'bush', 'log'][Math.floor(rand() * 3)] : 'rock');
    scatter(130, 0.09, (b) => b === 'meadow' ? (rand() < 0.7 ? 'flower' : 'tuft') : b === 'forest' ? (rand() < 0.4 ? 'mushroom' : 'tuft') : b === 'beach' ? (rand() < 0.3 ? 'shell' : null) : null);
    scatter(6, 0.3, (b) => b === 'water' && 'duck');

    // Coins: little trails, some floating high enough that she has to jump.
    const coins = [];
    const free = (p) => biome(p) !== 'water' && !near(p, props, 0.05);
    const addCoin = (p, high) => coins.push({ p, high, got: false });
    for (let i = 0; i < 5; i++) { // a welcoming trail by the start
      const t = normalize([start[2], 0, -start[0]]); // to her right
      const p = normalize(start.map((c, k) => c + t[k] * (0.09 + i * 0.055)));
      if (free(p)) addCoin(p, i === 4);
    }
    for (let tries = 0; coins.length < 50 && tries < 3000; tries++) {
      const a = randomPoint();
      if (!free(a)) continue;
      const b = randomPoint();
      const k = dot(a, b);
      const t = normalize(b.map((c, i) => c - a[i] * k));
      const high = rand() < 0.25;
      for (let j = 0; j < 4 && coins.length < 50; j++) {
        const p = normalize(a.map((c, i) => c + t[i] * j * 0.05));
        if (free(p) && !near(p, coins, 0.04)) addCoin(p, high);
      }
    }

    const names = ['Biscuit', 'Clover', 'Marmalade', 'Pudding', 'Thistle', 'Waffle', 'Moonbeam', 'Pickle'];
    const horses = [];
    for (let tries = 0; horses.length < names.length && tries < 3000; tries++) {
      // The first horse waits near the start so she is easy to find.
      const p = horses.length ? randomPoint() : normalize([start[0] - 0.16 * -start[2], start[1] + 0.12, start[2] - 0.16 * start[0]]);
      if (horses.length && (!free(p) || near(p, horses, 0.6))) continue;
      horses.push({ p, name: names[horses.length], coat: horses.length, facing: 1, met: false, dir: [0, 0, 0], wait: rand() * 3 });
    }
    // Dash boosts are rare. They come back in the same place, so every race is fair.
    const boosts = [];
    for (let tries = 0; boosts.length < 4 && tries < 3000; tries++) {
      const p = boosts.length ? randomPoint() : normalize([start[0] + start[2] * 0.12, start[1] - 0.22, start[2] - start[0] * 0.12]);
      if (boosts.length && (!free(p) || near(p, boosts, 1.1) || near(p, coins, 0.1))) continue;
      boosts.push({ p, wait: 0 });
    }
    return { start, props, coins, horses, boosts };
  }

  window.World = { SEA, height, isLand, biome, textureData, build, dot, normalize, randomPoint };
})();
