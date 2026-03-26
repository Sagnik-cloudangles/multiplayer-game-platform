/**
 * Satisfying but restrained sound design.
 * Uses WebAudio synthesis (no external audio assets).
 * - Paper/card: filtered noise bursts.
 * - Shamisen-like pluck: short triangle/karplus-ish.
 * - Taiko-ish cue: low sine with quick pitch drop.
 */
export function createSound() {
  /** @type {AudioContext | null} */
  let ctx = null;
  let enabled = false;
  let master = null;

  function isEnabled() {
    return enabled;
  }

  async function enable() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") await ctx.resume();
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    enabled = true;
  }

  function disable() {
    enabled = false;
  }

  function now() {
    return ctx?.currentTime ?? 0;
  }

  function play(fn) {
    if (!enabled) return;
    if (!ctx || !master) return;
    fn(ctx, master, now());
  }

  function uiToggle() {
    play((c, m, t) => pluck(c, m, t, 880, 0.06, 0.22));
  }

  function uiConfirm() {
    play((c, m, t) => {
      pluck(c, m, t, 660, 0.07, 0.22);
      pluck(c, m, t + 0.08, 990, 0.05, 0.18);
    });
  }

  function uiDeny() {
    play((c, m, t) => taiko(c, m, t, 140, 0.12));
  }

  function shuffle() {
    play((c, m, t) => paper(c, m, t, 0.18, 700));
  }

  function deal() {
    play((c, m, t) => paper(c, m, t, 0.08, 1200));
  }

  function chip() {
    play((c, m, t) => {
      // short wooden/lacquer click: filtered noise + tiny pluck
      paper(c, m, t, 0.035, 1800);
      pluck(c, m, t + 0.005, 760, 0.04, 0.10);
    });
  }

  function check() {
    play((c, m, t) => pluck(c, m, t, 520, 0.05, 0.14));
  }

  function call() {
    play((c, m, t) => pluck(c, m, t, 440, 0.06, 0.18));
  }

  function bet() {
    play((c, m, t) => {
      paper(c, m, t, 0.06, 1400);
      pluck(c, m, t + 0.02, 740, 0.05, 0.18);
    });
  }

  function fold() {
    play((c, m, t) => taiko(c, m, t, 110, 0.16));
  }

  // --- synth building blocks ---
  function paper(c, m, t, dur, cutoff) {
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.7;
    const src = c.createBufferSource();
    src.buffer = buf;

    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(cutoff, t);
    bp.Q.setValueAtTime(0.9, t);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0, t);
    g.gain.linearRampToValueAtTime(0.25, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(m);
    src.start(t);
    src.stop(t + dur);
  }

  function pluck(c, m, t, freq, dur, amp) {
    const o = c.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(freq, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(freq * 2.4, t);
    o.connect(lp);
    lp.connect(g);
    g.connect(m);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function taiko(c, m, t, freq, dur) {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(freq * 1.15, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
    o.frequency.exponentialRampToValueAtTime(freq * 0.72, t + dur);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const sat = c.createWaveShaper();
    sat.curve = makeSoftClipCurve(0.65);

    o.connect(sat);
    sat.connect(g);
    g.connect(m);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function makeSoftClipCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * (1 + amount * 8));
    }
    return curve;
  }

  return {
    isEnabled,
    enable,
    disable,
    uiToggle,
    uiConfirm,
    uiDeny,
    shuffle,
    deal,
    chip,
    check,
    call,
    bet,
    fold,
  };
}
