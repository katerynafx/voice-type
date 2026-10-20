import { describe, expect, it } from 'vitest';
import { encodeWav } from '../src/record/wav.js';

describe('encodeWav', () => {
  const L = new Float32Array([0, 0.5, -1, 2]);
  const R = new Float32Array([0, -0.5, 1, -2]);
  const bytes = encodeWav(L, R, 48000);
  const view = new DataView(bytes.buffer);
  const text = (o, n) => String.fromCharCode(...bytes.subarray(o, o + n));

  it('writes a valid 16-bit stereo PCM header', () => {
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 8)).toBe('WAVEfmt ');
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(text(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(L.length * 4);
    expect(bytes.length).toBe(44 + L.length * 4);
  });

  it('interleaves channels and clips to -1..1', () => {
    const s = (i, ch) => view.getInt16(44 + i * 4 + ch * 2, true);
    expect(s(1, 0)).toBe(16383);
    expect(s(1, 1)).toBe(-16383);
    expect(s(3, 0)).toBe(32767);
    expect(s(3, 1)).toBe(-32767);
  });
});
