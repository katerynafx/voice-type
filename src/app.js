import {
  applyGradPalette,
  clearSaved,
  createDefaults,
  loadSettings,
  presetSettings,
  writeSaved,
} from './config/settings.js';
import { createGradient } from './render/gradient.js';
import { Voice } from './voice/analysis.js';
import { MicInput, TimelineInput } from './voice/input.js';
import { Speech } from './voice/speech.js';
import { Phrase, splitWords } from './voice/words.js';
import { Particles } from './sim/particles.js';
import { Pointer } from './sim/pointer.js';
import { textTargets } from './text/targets.js';
import { stepDots } from './render/dots.js';
import { createPage } from './render/page.js';
import { createAudio } from './audio/engine.js';
import { createPanel } from './ui/panel.js';
import { installKeys } from './ui/keys.js';

const $ = (id) => document.getElementById(id);

/** Wire microphone, speech, dots, page, sound and the settings panel together. */
export function createApp({ search = location.search } = {}) {
  const query = new URLSearchParams(search);
  const record = query.has('record');
  const params = loadSettings({ search, record });

  const els = {
    canvas: $('c'),
    bg: $('bg'),
    word: $('word'),
    gooBlur: $('gooBlur'),
    capL: $('capL'),
    capR: $('capR'),
    num: $('num'),
    title: $('title'),
    hint: $('hint'),
    live: $('live'),
    say: $('say'),
    soundBtn: $('soundBtn'),
    setBtn: $('setBtn'),
  };
  const ctx = els.canvas.getContext('2d');
  const p = new Particles();
  const pointer = new Pointer();
  const page = createPage(params, els);
  const gradient = createGradient(els.bg, params);
  page.drawBackground = (o, w, h) => {
    if (params.background === 'gradient' && gradient.available) gradient.drawTo(o, w, h);
    else {
      o.fillStyle = params.bg;
      o.fillRect(0, 0, w, h);
    }
  };
  const gradientOn = () => params.background === 'gradient' && gradient.available;

  const audio = createAudio(params, { record });
  const voice = new Voice();
  const phrase = new Phrase();
  let input = record ? new TimelineInput() : new MicInput();
  let speech = null,
    shown = null, // the text the dots currently spell ('' = idle text, null = nothing yet)
    saveTimer = 0,
    nextWord = 0, // record mode: next entry of the word timeline
    words = 0, // words in the current sentence, to ring a bell for each new one
    cx = 0,
    cy = 0;

  const app = { params, p, pointer, page, audio, voice, phrase, W: 0, H: 0 };

  // ----- text -> dots -----
  const layout = (text) => {
    if (!app.W) return;
    const t = textTargets(text || params.idleText, params, app.W, app.H);
    cx = t.cx;
    cy = t.cy;
    p.retarget(t, { order: params.order, stagger: params.stagger });
  };

  app.retarget = () => {
    shown = null;
  };

  /** Show `text` (or the idle text for ''). Lays the dots out again only when it changed. */
  const show = (text) => {
    if (text === shown) return;
    shown = text;
    layout(text);
  };

  /** A sentence from speech or typing: replace the shown words, ring a bell per new word. */
  app.say = (list, t) => {
    phrase.set(list, t);
    for (let i = words; i < list.length; i++) audio.word(voice, i);
    words = list.length;
  };

  app.rebuild = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    app.W = innerWidth;
    app.H = innerHeight;
    els.canvas.width = app.W * dpr;
    els.canvas.height = app.H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    p.resize(app.W, app.H);
    gradient.resize?.();
    page.fitWord();
    app.retarget();
  };

  // ----- one frame -----
  const frame = (t, dt, raw, onsetSteps) => {
    voice.update(raw, dt, params);
    if (gradientOn()) gradient.render(dt, voice.level);
    show(phrase.text(t, params.hold, params.maxWords));
    if (phrase.words.length && phrase.expired(t, params.hold)) words = 0;
    const onset = voice.takeOnset();
    let stats;
    for (let k = 0; k < onsetSteps; k++) {
      stats = stepDots(ctx, { p, pointer, params, color: page.drawColor, voice, onset: k ? 0 : onset, t, cx, cy });
    }
    return stats;
  };

  let last = 0;
  /** Real time: one step per animation frame. */
  app.step = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const stats = frame(now / 1000, dt, input.read(), 1);
    els.live.classList.toggle('on', voice.level > 0.05);
    audio.drive(voice, stats, pointer, app.W, app.H, now);
  };

  /** Video: one frame at time t (seconds); the words of the timeline that are due appear first. */
  app.stepFrame = (t, dt, i) => {
    const timeline = input.words;
    while (nextWord < timeline.length && timeline[nextWord].t <= t) {
      const w = timeline[nextWord++];
      phrase.push(w.text, t, params.hold);
      words = phrase.words.length;
      audio.word(voice, words - 1);
    }
    const stats = frame(t, dt, input.read(i), 2);
    audio.drive(voice, stats, pointer, app.W, app.H, t * 1000);
  };

  /** Open the microphone and speech recognition (live) or the video's voice file (record). */
  app.start = async () => {
    if (record) {
      await input.open({ features: query.get('features'), words: query.get('words') });
      await document.fonts.ready;
      app.rebuild();
      // settle the dots on the idle text so the video starts with the finished word
      for (let k = 0; k < 150; k++) frame(0, 1 / 30, { rms: 0, pitch: 0, zcr: 0 }, 1);
      return true;
    }
    try {
      await input.open();
    } catch (err) {
      els.hint.textContent = 'Microphone not available. Press T to type';
      console.error(err);
      return false;
    }
    speech = new Speech({
      onWords: (list) => app.say(list, performance.now() / 1000),
      onState: (s) => s === 'denied' && (els.hint.textContent = 'Speech to text blocked. Press T to type'),
    });
    if (speech.supported) {
      speech.start(params.lang);
      els.hint.textContent = 'Say something';
    } else els.hint.textContent = 'Speech to text needs Chrome. Press T to type';
    return true;
  };

  // ----- typing (also the fallback when speech recognition is missing) -----
  app.openTyping = () => {
    if (record) return;
    els.say.style.display = 'block';
    els.hint.style.visibility = 'hidden';
    els.say.focus();
  };
  const closeTyping = () => {
    els.say.value = '';
    els.say.style.display = 'none';
    els.hint.style.visibility = 'visible';
    els.say.blur();
  };
  els.say.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') closeTyping();
    if (e.key === 'Enter') {
      const list = splitWords(els.say.value);
      if (list.length) app.say(list, performance.now() / 1000);
      closeTyping();
    }
  });
  els.say.addEventListener('blur', closeTyping);

  // ----- settings changes -----
  app.changed = () => {
    if (record) return;
    panel?.refresh();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => writeSaved(params), 200);
  };

  const updateSoundButton = () => {
    const on = audio.running && params.sound;
    els.soundBtn.textContent = on ? 'Sound on' : 'Sound off';
    els.soundBtn.setAttribute('aria-pressed', on);
  };
  app.soundChanged = () => {
    audio.update();
    updateSoundButton();
  };

  const applyGradient = (app.applyGradient = () => document.body.classList.toggle('gradient', gradientOn()));

  const applyAll = () => {
    applyGradient();
    app.rebuild();
    page.applyAll();
    app.soundChanged();
  };

  let panel = null;
  if (!record) {
    panel = createPanel(
      params,
      {
        retarget: app.retarget,
        gradient: applyGradient,
        gradPalette: () => {
          applyGradPalette(params);
          panel.refresh();
        },
        mode: page.mode,
        palette: () => {
          page.palette();
          panel.refresh();
        },
        colors: page.colors,
        blend: page.blend,
        word: page.fitWord,
        font: () => {
          page.fitWord();
          page.loadFont();
          app.retarget();
          document.fonts?.load(page.wordFont(100), 'Ag').then(app.retarget);
        },
        language: () => speech?.setLang(params.lang),
        page: page.page,
        labels: page.labels,
        sound: app.soundChanged,
        preset: (name) => {
          Object.assign(params, presetSettings(name));
          panel.refresh();
          applyAll();
        },
        copy: (ctl) => {
          navigator.clipboard?.writeText(JSON.stringify(params, null, 2));
          ctl.name('Copied');
          setTimeout(() => ctl.name('copy settings (json)'), 1500);
        },
        reset: () => {
          Object.assign(params, createDefaults());
          clearSaved();
          panel.refresh();
          applyAll();
        },
        screenshot: page.screenshot,
      },
      { onAnyChange: app.changed },
    );
  }

  app.togglePanel = () => {
    if (panel) els.setBtn.setAttribute('aria-pressed', panel.toggle());
  };

  // ----- input -----
  if (record) {
    els.soundBtn.style.display = els.setBtn.style.display = els.hint.style.display = 'none';
  } else {
    addEventListener('pointermove', (e) => pointer.moveTo(e.clientX, e.clientY));
    addEventListener('pointerdown', (e) => {
      if (e.target === els.soundBtn) return; // the button handles sound itself
      audio.start();
      input.resume?.();
      updateSoundButton();
      if (e.target !== els.canvas) return;
      pointer.down = true;
      audio.chord(e.clientX, e.clientY, app.W, app.H); // click = small chord
    });
    addEventListener('pointerup', () => (pointer.down = false));
    document.addEventListener('pointerleave', () => pointer.leave());
    els.soundBtn.addEventListener('click', () => {
      if (!audio.running) {
        params.sound = true;
        audio.start();
      } else params.sound = !params.sound;
      app.soundChanged();
      app.changed();
    });
    els.setBtn.addEventListener('click', app.togglePanel);
    installKeys(app);
  }
  addEventListener('resize', app.rebuild);
  document.fonts?.ready.then(app.retarget);

  applyGradient();
  app.rebuild();
  page.applyAll();
  updateSoundButton();
  return app;
}

/** Real-time mode: open the microphone, then step every animation frame. */
export async function startLoop(app) {
  await app.start(); // without a microphone the dots still show the idle text and typed words
  const loop = (now) => {
    app.step(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
