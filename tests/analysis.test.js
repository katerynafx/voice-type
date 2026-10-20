import { describe, expect, it } from 'vitest';
import { analyzeBlock, blockSize, pitch, rms, Voice, zeroCrossings } from '../src/voice/analysis.js';

const SR = 22050;
const sine = (hz, amp = 0.3, n = blockSize(SR)) =>
  Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));
// a buzzy, voice-like wave: fundamental plus harmonics
const buzz = (hz, n = blockSize(SR)) =>
  Float32Array.from(
    { length: n },
    (_, i) => [1, 2, 3, 4].reduce((a, h) => a + Math.sin((2 * Math.PI * hz * h * i) / SR) / h, 0) * 0.15,
  );
let seed = 7;
const noise = (amp = 0.3, n = blockSize(SR)) =>
  Float32Array.from({ length: n }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * amp);

describe('analysis', () => {
  it('rms of a sine is amp / sqrt(2)', () => {
    expect(rms(sine(200, 0.5))).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });

  it('finds the pitch of tones and voice-like buzz', () => {
    for (const hz of [110, 180, 220, 330]) {
      expect(pitch(sine(hz), SR)).toBeGreaterThan(hz * 0.97);
      expect(pitch(sine(hz), SR)).toBeLessThan(hz * 1.03);
    }
    expect(pitch(buzz(150), SR)).toBeGreaterThan(145);
    expect(pitch(buzz(150), SR)).toBeLessThan(155);
  });

  it('reports no pitch for noise and for silence', () => {
    expect(pitch(noise(), SR)).toBe(0);
    expect(pitch(new Float32Array(blockSize(SR)), SR)).toBe(0);
    expect(pitch(sine(200, 0.001), SR)).toBe(0); // below the quiet threshold
  });

  it('zero crossings tell hiss from vowels', () => {
    expect(zeroCrossings(sine(220))).toBeCloseTo((2 * 220) / SR, 2);
    expect(zeroCrossings(noise())).toBeGreaterThan(0.3);
  });

  it('analyzeBlock combines them', () => {
    const a = analyzeBlock(sine(200), SR);
    expect(a.rms).toBeGreaterThan(0.2);
    expect(a.pitch).toBeGreaterThan(190);
  });
});

describe('Voice', () => {
  const loud = { rms: 0.1, pitch: 200, zcr: 0.02 };
  const quiet = { rms: 0, pitch: 0, zcr: 0 };
  const run = (v, raw, seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds; t += dt) v.update(raw, dt);
    return v;
  };

  it('level rises with the voice and falls back to zero', () => {
    const v = run(new Voice(), loud, 0.5);
    expect(v.level).toBeGreaterThan(0.5);
    expect(v.voiced).toBe(true);
    run(v, quiet, 2);
    expect(v.level).toBeLessThan(0.02);
    expect(v.voiced).toBe(false);
  });

  it('the gate removes quiet noise', () => {
    const v = new Voice();
    for (let i = 0; i < 60; i++) v.update({ rms: 0.002, pitch: 0, zcr: 0.3 }, 1 / 60, { gate: 0.3 });
    expect(v.level).toBe(0);
  });

  it('a sudden start gives one onset', () => {
    const v = run(new Voice(), quiet, 0.5);
    run(v, loud, 0.1);
    expect(v.takeOnset()).toBeGreaterThan(0.2);
    expect(v.takeOnset()).toBe(0);
  });

  it('hiss without pitch raises brightness, vowels keep it low', () => {
    const hiss = run(new Voice(), { rms: 0.05, pitch: 0, zcr: 0.4 }, 0.6);
    const vowel = run(new Voice(), loud, 0.6);
    expect(hiss.bright).toBeGreaterThan(0.7);
    expect(vowel.bright).toBeLessThan(0.05);
  });

  it('higher pitch gives a higher pitchN', () => {
    const lo = run(new Voice(), { rms: 0.1, pitch: 100, zcr: 0.02 }, 0.6);
    const hi = run(new Voice(), { rms: 0.1, pitch: 400, zcr: 0.02 }, 0.6);
    expect(hi.pitchN).toBeGreaterThan(lo.pitchN + 0.4);
  });
});
