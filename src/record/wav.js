/** 16-bit PCM stereo WAV from two Float32 channels. */
export function encodeWav(left, right, sampleRate) {
  const n = left.length;
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  out.setUint32(4, 36 + n * 4, true);
  str(8, 'WAVEfmt ');
  out.setUint32(16, 16, true); // fmt chunk size
  out.setUint16(20, 1, true); // PCM
  out.setUint16(22, 2, true); // channels
  out.setUint32(24, sampleRate, true);
  out.setUint32(28, sampleRate * 4, true); // byte rate
  out.setUint16(32, 4, true); // block align
  out.setUint16(34, 16, true); // bits per sample
  str(36, 'data');
  out.setUint32(40, n * 4, true);
  const clip = (x) => Math.max(-1, Math.min(1, x)) * 32767;
  for (let i = 0; i < n; i++) {
    out.setInt16(44 + i * 4, clip(left[i]), true);
    out.setInt16(46 + i * 4, clip(right[i]), true);
  }
  return new Uint8Array(out.buffer);
}

export function toBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
