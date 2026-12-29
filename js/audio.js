// Tiny synthesised music box and sound effects (no audio files needed).
(function () {
  'use strict';
  let ctx = null, master = null, timer = null, beat = 0, nextTime = 0, muted = false;
  const N = (semi) => 261.63 * Math.pow(2, semi / 12);
  // A gentle pentatonic tune; null is a rest.
  const TUNE = [12, null, 16, 19, 21, null, 19, null, 16, 19, 16, 14, 12, null, null, null,
    14, null, 16, 14, 12, null, 9, null, 12, 14, 16, 19, 16, null, null, null];
  const BASS = [0, 7, -3, 4, -7, 0, -5, 2];

  function tone(freq, at, dur, type, vol, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(master);
    o.start(at); o.stop(at + dur + 0.05);
  }
  function schedule() {
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.3) {
      const n = TUNE[beat % TUNE.length];
      if (n !== null) tone(N(n), nextTime, 0.5, 'triangle', 0.09);
      if (beat % 4 === 0) tone(N(BASS[(beat / 4) % BASS.length] - 12), nextTime, 0.9, 'sine', 0.11);
      nextTime += 0.24; beat++;
    }
  }
  function start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
      timer = setInterval(schedule, 100);
    }
    ctx.resume();
  }
  function toggle() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.7;
    return muted;
  }
  const fx = (f) => () => { if (ctx && !muted) f(ctx.currentTime); };

  window.Sound = {
    start, toggle,
    coin: (streak = 0) => fx((t) => { // climbs higher for quick pickups in a row
      const k = Math.pow(2, Math.min(streak, 9) / 12);
      tone(988 * k, t, 0.09, 'square', 0.08); tone(1319 * k, t + 0.07, 0.25, 'square', 0.08);
    })(),
    boost: fx((t) => { tone(220, t, 0.45, 'sawtooth', 0.09, 1400); tone(440, t + 0.05, 0.4, 'triangle', 0.14, 1760); }),
    jump: fx((t) => tone(300, t, 0.2, 'sine', 0.22, 700)),
    splash: fx((t) => tone(500, t, 0.25, 'triangle', 0.15, 120)),
    neigh: fx((t) => { for (let i = 0; i < 6; i++) tone(900 - i * 80, t + i * 0.07, 0.09, 'sawtooth', 0.06, 700 - i * 80); }),
    hoof: fx((t) => tone(160, t, 0.07, 'triangle', 0.2, 60)),
    win: fx((t) => [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(N(n + 12), t + i * 0.12, 0.6, 'triangle', 0.16))),
  };
})();
