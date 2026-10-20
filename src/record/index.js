import { createRecordCursor } from './cursor.js';
import { encodeWav, toBase64 } from './wav.js';

/**
 * `?record=1&features=<json>&words=<json>`: no real-time loop; scripts/render.mjs drives the page
 * through window.__warm / __tick / __cursor / __renderAudio. See docs/RECORDING.md.
 */
export function installRecordMode(app) {
  const { params, audio, pointer } = app;
  document.body.classList.add('rec');
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  params.sound = true;
  const cursor = createRecordCursor();

  window.__cursor = (on) => cursor.setVisible(on);

  // one video frame: the voice features of frame `frame`, the cursor (nx, ny 0..1 or null), physics twice
  window.__tick = (t, nx, ny, click, dt, frame) => {
    audio.time = t;
    const away = nx == null;
    if (away) pointer.leave();
    else pointer.moveTo(nx * app.W, ny * app.H);
    pointer.down = !!click;
    if (click && !away) audio.chord(pointer.x, pointer.y, app.W, app.H);
    app.stepFrame(t, dt, frame);
    cursor.show(away ? null : pointer.x, away ? null : pointer.y, dt, click);
  };

  // the logged sound rendered offline, as a base64 16-bit stereo WAV
  window.__renderAudio = async (duration) => {
    const buf = await audio.renderOffline(duration);
    return toBase64(encodeWav(buf.getChannelData(0), buf.getChannelData(1), buf.sampleRate));
  };

  app.start().then(() => {
    audio.clearLog();
    window.__ready = true;
  });
}
