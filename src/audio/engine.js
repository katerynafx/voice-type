import { buildGraph } from './graph.js';
import { VOICES } from './voices.js';
import { quantize, rootFreq, scaleFreq } from './music.js';

const DRONE = { gain: (g) => g.droneGain.gain, cutoff: (g) => g.filter.frequency, pan: (g) => g.panner.pan };

/**
 * Sound lifecycle and the per-frame mapping from the voice to sound.
 * Live: plays on an AudioContext started by the first click.
 * Record: logs every note and drone change with its time; `renderOffline` replays the log.
 * The pad follows the pitch of the voice, snapped to the scale; each new word rings a bell.
 */
export function createAudio(params, { record = false } = {}) {
  let graph = null;
  const log = { t: 0, events: [], auto: [] };
  const snd = { lastPluck: 0, padHz: 0 };

  const setPad = (hz, tc, when) => {
    // the pad plays an octave below the voice, in the scale
    const f = hz > 0 ? hz / 2 : rootFreq(params.root, 2),
      t = when ?? graph.ac.currentTime;
    for (const o of graph.oscs) o.frequency.setTargetAtTime(f * o.mul, t, tc);
  };

  const play = (kind, f, pan, vel, delay = 0) => {
    if (record) log.events.push({ kind, f, pan, vel, t: log.t + delay });
    else if (!graph || !params.sound) return;
    else if (delay) setTimeout(() => VOICES[kind](graph, params, f, pan, vel), delay * 1000);
    else VOICES[kind](graph, params, f, pan, vel);
  };

  const setDrone = (name, value, tc) => {
    if (record) log.auto.push([name, value, log.t, tc]);
    else DRONE[name](graph).setTargetAtTime(value, graph.ac.currentTime, tc);
  };

  const audio = {
    get running() {
      return !!graph;
    },

    /** Live mode: create (or resume) the AudioContext. Needs a user gesture. */
    start() {
      if (record) return;
      if (graph) graph.ac.resume();
      else {
        graph = buildGraph(new AudioContext(), params);
        setPad(0, 0.1);
      }
    },

    /** Call after sound settings change. */
    update() {
      if (!graph) return;
      const t = graph.ac.currentTime;
      graph.master.gain.setTargetAtTime(params.sound ? params.volume : 0, t, 0.05);
      graph.wet.gain.setTargetAtTime(params.reverb, t, 0.05);
      if (!snd.padHz) setPad(0, 0.1);
    },

    /** Click: three quick bell notes from the scale, pitch from height, pan from x. */
    chord(px, py, W, H) {
      const f = scaleFreq(params.scale, params.root, 1 - py / H),
        pan = (px / W) * 2 - 1;
      [1, 1.5, 2].forEach((m, k) => play('bell', f * m, pan, 0.7, k * 0.06));
    },

    /** A new word appeared: one bell, higher for a higher voice. */
    word(voice, index) {
      if (!params.sound) return;
      const t = voice.voiced ? voice.pitchN : 0.3 + ((index * 0.37) % 0.4);
      play('bell', scaleFreq(params.scale, params.root, t, 3), ((index % 5) - 2) / 4, 0.8);
    },

    /** Per frame: loudness drives the pad volume, brightness its filter, pitch its note; the cursor plucks. */
    drive(voice, stats, pointer, W, H, now) {
      if ((!record && !graph) || !params.sound) return;
      setDrone('gain', params.droneVol * 0.1 * voice.level, 0.12);
      setDrone('cutoff', 180 + voice.level * 1200 + voice.bright * 3500, 0.1);
      const hz = voice.voiced ? quantize(params.scale, params.root, voice.pitch) : 0;
      if (hz && hz !== snd.padHz) {
        snd.padHz = hz;
        if (record) log.auto.push(['pad', hz, log.t, 0.18]);
        else setPad(hz, 0.18);
      }
      if (stats.mouseHits > 0 && stats.mouseSpeed > 3 && now - snd.lastPluck > 55) {
        snd.lastPluck = now;
        const f = scaleFreq(params.scale, params.root, 1 - pointer.y / H, 4);
        play('pluck', f, (pointer.x / W) * 2 - 1, Math.min(1, stats.mouseSpeed / 40));
      }
    },

    // ----- record mode -----
    get time() {
      return log.t;
    },
    set time(t) {
      log.t = t;
    },
    clearLog() {
      log.events.length = 0;
      log.auto.length = 0;
      snd.padHz = 0;
    },

    /** Replay the log on an OfflineAudioContext; resolves to an AudioBuffer (+2.5 s reverb tail). */
    async renderOffline(duration, sampleRate = 48000) {
      const oc = new OfflineAudioContext(2, Math.ceil((duration + 2.5) * sampleRate), sampleRate);
      graph = buildGraph(oc, { ...params, sound: true });
      setPad(0, 0.1, 0);
      for (const [name, value, t, tc] of log.auto) {
        if (name === 'pad') setPad(value, tc, t);
        else DRONE[name](graph).setTargetAtTime(value, t, tc);
      }
      for (const e of log.events) VOICES[e.kind](graph, params, e.f, e.pan, e.vel, e.t);
      return oc.startRendering();
    },
  };
  return audio;
}
