// Pure voice analysis on a block of samples: loudness, pitch, "brightness". No browser APIs,
// so the same code runs live (AnalyserNode) and in scripts/render.mjs (decoded audio file).

export const PITCH_MIN = 70; // Hz, below a low male voice
export const PITCH_MAX = 500; // Hz, above most singing and speech

/** Samples needed for one analysis block at this sample rate (~25 ms window plus the longest lag). */
export function blockSize(sr) {
  return Math.round(sr * 0.025) + Math.ceil(sr / PITCH_MIN);
}

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, buf.length));
}

/** Zero crossings per sample (0..1). Sine of f Hz gives 2f/sr; hissy sounds (s, f, sh) are high. */
export function zeroCrossings(buf) {
  let n = 0;
  for (let i = 1; i < buf.length; i++) if (buf[i - 1] < 0 !== buf[i] < 0) n++;
  return n / Math.max(1, buf.length - 1);
}

/**
 * Pitch in Hz by normalised autocorrelation, or 0 when the block is unvoiced or too quiet.
 * Takes the shortest lag that is nearly as strong as the best one, so octave errors are rare.
 */
export function pitch(buf, sr, minRms = 0.008) {
  const win = Math.round(sr * 0.025),
    lagMin = Math.floor(sr / PITCH_MAX),
    lagMax = Math.min(Math.ceil(sr / PITCH_MIN), buf.length - win);
  if (lagMax <= lagMin || rms(buf) < minRms) return 0;
  let e0 = 0;
  for (let i = 0; i < win; i++) e0 += buf[i] * buf[i];
  if (e0 === 0) return 0;
  const corr = new Float32Array(lagMax + 2);
  let best = 0,
    eLag = 0;
  for (let i = 0; i < win; i++) eLag += buf[i + lagMin] * buf[i + lagMin];
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let c = 0;
    for (let i = 0; i < win; i++) c += buf[i] * buf[i + lag];
    corr[lag] = c / Math.sqrt(e0 * eLag + 1e-12);
    if (corr[lag] > best) best = corr[lag];
    eLag += buf[win + lag] * buf[win + lag] - buf[lag] * buf[lag]; // slide the energy window by one
  }
  if (best < 0.5) return 0;
  for (let lag = lagMin + 1; lag < lagMax; lag++) {
    if (corr[lag] >= best * 0.9 && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
      // parabolic refinement around the peak
      const a = corr[lag - 1],
        b = corr[lag],
        c = corr[lag + 1],
        d = a - 2 * b + c;
      const shift = d ? (0.5 * (a - c)) / d : 0;
      return sr / (lag + shift);
    }
  }
  return 0;
}

/** One block -> { rms, pitch, zcr }. */
export function analyzeBlock(buf, sr) {
  return { rms: rms(buf), pitch: pitch(buf, sr), zcr: zeroCrossings(buf) };
}

const db = (x) => 20 * Math.log10(Math.max(x, 1e-6));
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/**
 * Turns raw blocks into smooth, 0..1 controls for the visuals and the sound:
 *   level  loudness after gain and gate     pitchN  voice pitch on a log scale (0 low .. 1 high)
 *   bright hissy/bright sounds (s, f, sh)   voiced  true while a pitch is held     onset  0..1 spike on a new word/syllable
 */
export class Voice {
  constructor() {
    this.level = this.pitchN = this.bright = 0;
    this.pitch = 0;
    this.voiced = false;
    this._onset = 0;
    this._avg = 0;
    this._cool = 0;
    this._hold = 0;
  }

  /** raw: { rms, pitch, zcr }; dt in seconds; params: gain, gate, smoothing. */
  update(raw, dt, { gain = 1, gate = 0.1, smoothing = 0.5 } = {}) {
    // -60 dB .. -15 dB is the useful range of a speaking voice
    const target = clamp01((db(raw.rms * gain) + 60) / 45);
    const gated = target < gate ? 0 : (target - gate) / (1 - gate);
    const tauUp = 0.01 + smoothing * 0.05,
      tauDown = 0.05 + smoothing * 0.35;
    const k = 1 - Math.exp(-dt / (gated > this.level ? tauUp : tauDown));
    this.level += (gated - this.level) * k;

    // onset: a quick rise above the slow average
    this._avg += (gated - this._avg) * (1 - Math.exp(-dt / 0.25));
    this._cool -= dt;
    const rise = gated - this._avg;
    if (rise > 0.18 && this._cool <= 0 && gated > 0.15) {
      this._onset = Math.min(1, rise * 2.2);
      this._cool = 0.16;
    }

    // pitch: keep the last value for a moment so short dropouts do not flicker
    if (raw.pitch > 0 && gated > 0) {
      this._hold = 0.12;
      const n = clamp01(Math.log(raw.pitch / PITCH_MIN) / Math.log(PITCH_MAX / PITCH_MIN));
      this.pitch = this.pitch ? this.pitch + (raw.pitch - this.pitch) * (1 - Math.exp(-dt / 0.05)) : raw.pitch;
      this.pitchN += (n - this.pitchN) * (1 - Math.exp(-dt / 0.08));
    } else this._hold -= dt;
    this.voiced = this._hold > 0;
    if (!this.voiced) this.pitch = 0;

    // zero-crossing rate 0.05 (vowel) .. 0.35 (hiss) -> 0..1, only while there is sound
    const hiss = gated > 0 && raw.pitch === 0 ? clamp01((raw.zcr - 0.08) / 0.25) : 0;
    this.bright += (hiss - this.bright) * (1 - Math.exp(-dt / 0.06));
    return this;
  }

  /** Returns the pending onset (0..1) once, then 0. */
  takeOnset() {
    const o = this._onset;
    this._onset = 0;
    return o;
  }
}
