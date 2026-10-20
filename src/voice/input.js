import { analyzeBlock, blockSize } from './analysis.js';

/** Live microphone: an AnalyserNode read once per frame. */
export class MicInput {
  constructor() {
    this.ready = false;
  }

  /** Ask for the microphone. Throws if it is denied or missing. */
  async open() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    });
    this.ac = new AudioContext();
    this.analyser = this.ac.createAnalyser();
    this.analyser.fftSize = 2048;
    this.ac.createMediaStreamSource(stream).connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
    this.need = blockSize(this.ac.sampleRate);
    this.ready = true;
    return this;
  }

  resume() {
    this.ac?.resume();
  }

  /** The latest block as { rms, pitch, zcr }. */
  read() {
    if (!this.ready) return { rms: 0, pitch: 0, zcr: 0 };
    this.analyser.getFloatTimeDomainData(this.buf);
    return analyzeBlock(this.buf.subarray(this.buf.length - Math.min(this.buf.length, this.need)), this.ac.sampleRate);
  }
}

/**
 * Video mode: features computed ahead of time by scripts/render.mjs, one { rms, pitch, zcr } per video
 * frame, plus the timed words. Loaded from JSON.
 */
export class TimelineInput {
  constructor() {
    this.frames = [];
    this.words = [];
    this.ready = false;
  }

  async open({ features, words }) {
    this.frames = (await (await fetch(features)).json()).frames;
    this.words = words ? await (await fetch(words)).json() : [];
    this.ready = true;
    return this;
  }

  /** Block of video frame `i`. */
  read(i) {
    const f = this.frames[Math.min(this.frames.length - 1, Math.max(0, i))];
    return f ? { rms: f[0], pitch: f[1], zcr: f[2] } : { rms: 0, pitch: 0, zcr: 0 };
  }
}
