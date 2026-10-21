/* global window, document -- used inside page.evaluate() callbacks, which run in the browser */
// Render reels from a voice recording: the voice is analysed ahead of time (loudness, pitch,
// hiss per video frame), the words are timed onto the loud parts, and the page plays the result
// frame by frame (?record=1). A scripted cursor pushes the dots; the sound is rendered offline
// and mixed with the original voice.
//
//   node scripts/render.mjs <voice file> --say "what is said" [--words words.json]
//        [--hq "spacing=6"] [--vq "spacing=8"] [--fps 30] [--tail 1.5] [--voicevol 1] [--musicvol 0.5]
//        [--out <dir>] [--name <name>] [--formats h,v] [--dur 20] [--keep]
//
// <voice file>: any audio or video file ffmpeg can read.
// --say: the transcript. Words are spread over the stretches where the voice is loud (by length).
// --align: a dry copy of the voice (no echo) used only to time the words, when --voice has reverb on it.
// --words: a JSON file [{ "t": 0.8, "text": "hello" }, ...] with your own timings instead.
//
// Writes <name>-horizontal.mp4, -horizontal-cursor.mp4, -vertical.mp4, -vertical-cursor.mp4.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { basename, extname, join, resolve, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { analyzeBlock, blockSize, Voice } from '../src/voice/analysis.js';
import { alignTranscript } from '../src/voice/words.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 8125;

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
};
const voiceFile = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
if (!voiceFile || (!opt('say') && !opt('words'))) {
  console.error('usage: node scripts/render.mjs <voice file> --say "transcript" [--words file.json] [--fps 30]');
  process.exit(1);
}
const fps = +opt('fps', 30);
const tail = +opt('tail', 1.5);
const name = opt('name', basename(voiceFile, extname(voiceFile)));
const outDir = resolve(opt('out', join(homedir(), 'knowledgebase/videos/voice-type')));
const formats = opt('formats', 'h,v').split(',');
const work = join(ROOT, '.render');
const FORMATS = { h: { tag: 'horizontal', w: 1920, h: 1080 }, v: { tag: 'vertical', w: 1080, h: 1920 } };

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(outDir, { recursive: true });

// 1. decode the voice to mono floats and analyse it once per video frame
const SR = 22050;
const need = blockSize(SR);
const decode = (file) => {
  const pcm = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      resolve(file),
      ...(opt('dur') ? ['-t', opt('dur')] : []),
      '-ac',
      '1',
      '-ar',
      String(SR),
      '-f',
      'f32le',
      '-',
    ],
    { maxBuffer: 1 << 30 },
  );
  return new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 4));
};
const analyse = (samples, frames) => {
  const out = [];
  for (let i = 0; i < frames; i++) {
    const end = Math.min(samples.length, Math.round((i / fps + 0.02) * SR));
    const block = new Float32Array(need);
    const from = Math.max(0, end - need);
    block.set(samples.subarray(from, end), need - (end - from));
    const a = analyzeBlock(block, SR);
    out.push([+a.rms.toFixed(5), +a.pitch.toFixed(1), +a.zcr.toFixed(4)]);
  }
  return out;
};
const samples = decode(voiceFile);
const seconds = samples.length / SR + tail;
const frames = Math.ceil(seconds * fps);
const features = analyse(samples, frames);
writeFileSync(join(work, 'features.json'), JSON.stringify({ fps, frames: features }));
console.log(`voice ${basename(voiceFile)}: ${seconds.toFixed(1)} s, ${frames} frames at ${fps} fps`);

// 2. when each word is said
let words;
if (opt('words')) words = JSON.parse(readFileSync(resolve(opt('words')), 'utf8'));
else {
  const v = new Voice(); // same loudness curve the page uses, so words start when the dots react
  const dry = opt('align') ? analyse(decode(opt('align')), frames) : features;
  const levels = dry.map(([r, p, z]) => v.update({ rms: r, pitch: p, zcr: z }, 1 / fps).level);
  words = alignTranscript(opt('say'), levels, fps, { threshold: 0.05 });
}
writeFileSync(join(work, 'words.json'), JSON.stringify(words));
console.log('words:', words.map((w) => `${w.t.toFixed(2)} ${w.text}`).join(' | '));

// 3. Vite dev server for the page (serves .render/ from the project root too)
const server = spawn(join(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--strictPort'], {
  cwd: ROOT,
  stdio: 'ignore',
});
for (let i = 0; ; i++) {
  try {
    if ((await fetch(`http://localhost:${PORT}/`)).ok) break;
  } catch {
    /* not up yet */
  }
  if (i > 100) throw new Error('vite dev server did not start');
  await new Promise((ok) => setTimeout(ok, 200));
}

// cursor: wanders across the middle of the screen, with a click every ~4.5 s
function makeCursor(aspect) {
  let x = -0.1,
    y = 0.7;
  const ampX = aspect > 1 ? 0.3 : 0.32,
    ampY = aspect > 1 ? 0.2 : 0.14;
  return (t) => {
    if (t < 1.2) return { nx: null, ny: null, click: false };
    const tx = 0.5 + ampX * Math.sin(t * 0.8) + 0.06 * Math.sin(t * 2.1 + 1);
    const ty = 0.5 + ampY * Math.sin(t * 0.57 + 1) + 0.05 * Math.sin(t * 1.5);
    const k = t < 2.5 ? 0.05 : 0.12;
    x += (tx - x) * k;
    y += (ty - y) * k;
    const click = Math.abs((t - 3.2) % 4.5) < 0.5 / fps && t > 2.8;
    return { nx: Math.min(0.97, Math.max(0.03, x)), ny: Math.min(0.97, Math.max(0.03, y)), click };
  };
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--enable-unsafe-swiftshader'],
});
try {
  for (const f of formats) {
    const { tag, w, h } = FORMATS[f];
    const page = await browser.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('  page:', m.text());
    });
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    await page.goto(
      `http://localhost:${PORT}/?record=1&features=/.render/features.json&words=/.render/words.json&${opt(f + 'q', '')}`,
    );
    await page.waitForFunction('window.__ready === true', { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);

    const dirs = { cursor: join(work, `${tag}-cursor`), clean: join(work, `${tag}-clean`) };
    Object.values(dirs).forEach((d) => mkdirSync(d, { recursive: true }));
    const cursor = makeCursor(w / h);
    const t0 = Date.now();
    for (let i = 0; i < frames; i++) {
      const t = i / fps,
        c = cursor(t);
      await page.evaluate(
        (t, nx, ny, click, dt, i) => window.__tick(t, nx, ny, click, dt, i),
        t,
        c.nx,
        c.ny,
        c.click,
        1 / fps,
        i,
      );
      const file = String(i).padStart(5, '0') + '.jpg';
      await page.screenshot({ path: join(dirs.cursor, file), type: 'jpeg', quality: 94 });
      await page.evaluate(() => window.__cursor(false));
      await page.screenshot({ path: join(dirs.clean, file), type: 'jpeg', quality: 94 });
      await page.evaluate(() => window.__cursor(true));
      if (i % 30 === 0)
        process.stdout.write(`\r  ${tag}: frame ${i}/${frames}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    console.log(`\r  ${tag}: ${frames} frames done                     `);

    const music = join(work, `${tag}-music.wav`);
    writeFileSync(music, Buffer.from(await page.evaluate((d) => window.__renderAudio(d), frames / fps), 'base64'));
    await page.close();

    // the generated sound plus the original voice, mixed
    const mix = join(work, `${tag}-mix.wav`);
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      music,
      '-i',
      resolve(voiceFile),
      '-filter_complex',
      `[0:a]aformat=channel_layouts=stereo,volume=${opt('musicvol', '0.5')}[m];[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=${opt('voicevol', '1')}[v];[m][v]amix=inputs=2:duration=first:normalize=0[o]`,
      '-map',
      '[o]',
      '-ar',
      '48000',
      mix,
    ]);

    for (const [kind, dir] of Object.entries(dirs)) {
      const out = join(outDir, `${name}-${tag}${kind === 'cursor' ? '-cursor' : ''}.mp4`);
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-i',
        join(dir, '%05d.jpg'),
        '-i',
        mix,
        '-vf',
        'scale=in_range=pc:out_range=tv,format=yuv420p',
        '-color_range',
        'tv',
        '-c:v',
        'libx264',
        '-crf',
        '17',
        '-preset',
        'slow',
        '-movflags',
        '+faststart',
        '-af',
        'loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar',
        '48000',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        '-shortest',
        out,
      ]);
      console.log('  wrote', out);
    }
  }
} finally {
  await browser.close();
  server.kill();
  if (existsSync(work) && !args.includes('--keep')) rmSync(work, { recursive: true, force: true });
}
