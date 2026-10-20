/** One enveloped note (main oscillator + a quieter sine partial), optionally with a closing low-pass. */
function voice(g, freq, pan, vel, { type = 'sine', attack = 0.005, decay = 1.6, harm = 2, cutoff = 0 }, when) {
  const { ac, master, reverb } = g;
  if (vel <= 0) return;
  const t = when ?? ac.currentTime;
  const env = ac.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(vel, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  const p = ac.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  let out = env;
  if (cutoff) {
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(80, freq), t + decay * 0.6);
    env.connect(lp);
    out = lp;
  }
  out.connect(p);
  p.connect(master);
  p.connect(reverb);
  for (const [tp, mul, amp] of [
    [type, 1, 1],
    ['sine', harm, 0.3],
  ]) {
    const o = ac.createOscillator(),
      og = ac.createGain();
    o.type = tp;
    o.frequency.value = freq * mul;
    og.gain.value = amp;
    o.connect(og).connect(env);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }
}

/** The instruments, by name: (graph, params, freq, pan, velocity, when?) */
export const VOICES = {
  bell: (g, params, f, pan, vel, t) =>
    voice(g, f, pan, vel * params.notesVol * 0.25, { type: 'sine', decay: 2.2, harm: 2.76 }, t),
  pluck: (g, params, f, pan, vel, t) =>
    voice(g, f, pan, vel * params.plucksVol * 0.22, { type: 'triangle', decay: 0.5, harm: 2, cutoff: 4000 }, t),
};
