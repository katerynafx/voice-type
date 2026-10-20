import { ROOTS, SCALES } from '../config/constants.js';

/** Frequency of the root note in an octave (A4 = 440 Hz). */
export function rootFreq(root, octave) {
  return 440 * Math.pow(2, (ROOTS[root] - 9) / 12 + (octave - 4));
}

/** t: 0 (bottom of the screen) .. 1 (top) -> a note of the scale, across 3 octaves. */
export function scaleFreq(scale, root, t, baseOctave = 3) {
  const sc = SCALES[scale],
    steps = sc.length * 3;
  const idx = Math.max(0, Math.min(steps - 1, Math.round(t * (steps - 1))));
  const semis = sc[idx % sc.length] + 12 * Math.floor(idx / sc.length);
  return rootFreq(root, baseOctave) * Math.pow(2, semis / 12);
}

/** The scale note nearest to a frequency (any octave), as Hz. 0 stays 0. */
export function quantize(scale, root, hz) {
  if (hz <= 0) return 0;
  const sc = SCALES[scale],
    rootSemi = ROOTS[root];
  const midi = 69 + 12 * Math.log2(hz / 440);
  let best = midi,
    bestD = Infinity;
  const base = Math.floor(midi / 12) * 12;
  for (let oct = -12; oct <= 12; oct += 12) {
    for (const st of sc) {
      const m = base + oct + ((rootSemi + st) % 12);
      const d = Math.abs(m - midi);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
  }
  return 440 * Math.pow(2, (best - 69) / 12);
}
