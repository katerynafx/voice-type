/** Stereo noise burst with a power-curve decay: a cheap generated reverb impulse. */
export function makeImpulse(ac, seconds, decay) {
  const len = ac.sampleRate * seconds,
    buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

/**
 * The whole sound graph, built on a live AudioContext or an OfflineAudioContext (videos).
 * voices -> master + reverb -> compressor; body drone: detuned saws + sub -> resonant low-pass -> panner.
 */
export function buildGraph(ac, params) {
  const master = ac.createGain();
  const comp = ac.createDynamicsCompressor();
  master.gain.value = params.sound ? params.volume : 0;
  master.connect(comp).connect(ac.destination);

  const reverb = ac.createConvolver();
  reverb.buffer = makeImpulse(ac, 3.5, 2.5);
  const wet = ac.createGain();
  wet.gain.value = params.reverb;
  reverb.connect(wet).connect(master);

  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 200;
  filter.Q.value = 6;
  const droneGain = ac.createGain();
  droneGain.gain.value = 0;
  const panner = ac.createStereoPanner();
  filter.connect(droneGain).connect(panner);
  panner.connect(master);
  panner.connect(reverb);
  const oscs = [
    ['sawtooth', 1],
    ['sawtooth', 1.006],
    ['sine', 0.5],
  ].map(([type, mul]) => {
    const o = ac.createOscillator();
    o.type = type;
    o.mul = mul;
    o.connect(filter);
    o.start();
    return o;
  });

  return { ac, master, reverb, wet, filter, droneGain, panner, oscs };
}
