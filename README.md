# Voice Type

An interactive voice experiment: you speak, and your words appear as big letters made of dots. The dots swell with your loudness, ripple with your pitch, scatter on hissy sounds like "s", and jump at the start of every word. Move the cursor through the text to push the dots away. A live settings panel tunes every part of the look and sound. Visual study 003, after [particle-blob](https://github.com/katerynafx/particle-blob) (FORM) and [camera-dots](https://github.com/katerynafx/camera-dots) (BODY).

![Voice Type screenshot](docs/screenshot.jpg)

Built with the browser's Web Audio and Web Speech APIs and [lil-gui](https://lil-gui.georgealways.com) (v0.19.2), bundled with [Vite](https://vite.dev). No audio files: all sound is synthesized live.

## Quick start

Requires Node 20+, a microphone and Chrome (or Edge, Safari) for speech to text.

```bash
npm install
npm run dev        # http://localhost:5175 (FORM uses 5173, BODY uses 5174)
```

Allow microphone access and talk. Click once to enable sound (use headphones, or the speakers feed back into the microphone). The microphone only works on `localhost` or HTTPS.

- **Speech to text** uses the browser's own recognizer. In Chrome the audio is sent to Google for transcription. Set the language in the panel (`Text > language`, for example `en-US` or `uk-UA`).
- **No speech recognition** (Firefox) or you prefer typing: press `T`, type, press Enter. The dots react to your voice either way.

| Command           | What it does                                                  |
| ----------------- | ------------------------------------------------------------- |
| `npm run dev`     | dev server with hot reload                                    |
| `npm run build`   | production build into `dist/` (relative paths, host anywhere) |
| `npm run preview` | serve the production build                                    |
| `npm test`        | unit tests (voice analysis, text layout, settings, WAV)       |
| `npm run lint`    | ESLint                                                        |
| `npm run format`  | Prettier                                                      |
| `npm run docs`    | regenerate the settings table below from `config/*.json`      |
| `npm run render`  | render video reels from a voice recording (see below)         |

## Project layout

```
config/
  defaults.json     every default value (the single source of truth)
  controls.json     how each value appears in the panel: group, label, range, step
  presets.json      named looks: Sunset dust (default), Classic blue (the first flat blue look), Fine rings, Streaks, Gooey, Wave change, Explode and gather, Falling dust
src/
  main.js           entry: build the app, then start the loop (or record mode)
  app.js            wires voice, speech, text, dots, page, sound and panel together
  config/           settings.js (defaults < preset < saved < URL), constants.js (palettes, scales, fonts)
  voice/            analysis.js (loudness, pitch, hiss), input.js (microphone, video timeline), speech.js, words.js
  text/             layout.js (line breaks, font size), targets.js (letters -> dot positions)
  sim/              particles.js (dot arrays, retargeting), pointer.js (cursor state)
  render/           dots.js (physics and drawing), page.js (word, labels, colours)
  audio/            graph.js, voices.js, music.js (scales, snapping), engine.js
  ui/               panel.js (settings panel from controls.json), keys.js (shortcuts)
  record/           ?record=1 mode: drawn cursor, offline audio, WAV encoder
  styles/main.css
scripts/            render.mjs (video reels), gen-settings-docs.js
tests/              vitest
docs/               ARCHITECTURE.md, RECORDING.md, screenshot
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.

## How it works

1. **Voice analysis:** every frame, the last ~40 ms of microphone audio gives a loudness (`level`), a pitch (autocorrelation, 70 to 500 Hz), a hissiness measure (zero crossings: "s", "f", "sh" are high, vowels low) and an onset (a quick rise, the start of a word).
2. **Words:** the browser's speech recognizer sends the sentence as you speak. The newest few words (`words on screen`) are shown; after a pause (`keep text`) the idle text returns.
3. **Text to dots:** the words are laid out in the biggest font size that fits and drawn on a hidden canvas. A grid of dots (`spacing`) is placed wherever there is ink. The existing dots keep their left to right order, so the old text flows into the new one; extra dots appear from random places or shrink away.
4. **Voice forces:** loudness swells the dots and shakes them, pitch sets a travelling wave (low voice = long slow wave, high voice = tight fast wave), hissy sounds push the dots outward, and each new word kicks them. Every dot sits on a spring at its place in the text.
5. **Cursor:** repels, attracts or swirls the dots, and fast swipes drag them along.
6. **Motion (panel group "Motion"):** how the text changes into the next one. `change order` (left to right, top to bottom, centre out, random ...) pairs old dots with new places, `change wave` makes the dots start moving one after another over a number of seconds, `burst` and `swirl` kick each dot when its turn comes, `pull to letters` and `friction` set the spring (low friction overshoots and wobbles), `air flow` and `gravity` move the dots all the time, `speed limit` caps how fast they can go. With the streaks shape, `streak length` and `streak width` set how the lines look.
7. **Background:** `background = gradient` swaps the flat colour for an animated gradient drawn by a small WebGL shader (no extra library): five colour blobs on a soft blend, warped like smoke, with film grain. Pick a palette (Lumina, Soft, Sunset, Ocean, Mono) or set the five colours yourself; `softness`, `drift distance`, `drift speed` (0 freezes it), `smoke warp` (the colours slowly bend), `breathing` (blobs grow and shrink), `rotate` and `grain` shape it. The grain has its own `grain speed` (0 = still, like paper; higher = film flicker) and does not follow the drift speed, and `reacts to voice` makes it move faster and the middle colour swell when you speak. Palettes live in `config/gradients.json`. The saved image and the reels include the gradient. Press `b` to switch.
8. **Page:** a giant word ("VOICE") with side captions sits behind the canvas, in the same layout as FORM and BODY.

## Sound

Everything is **synthesized live with the Web Audio API**: no samples, no files. Sound is off by default; press **Sound off/on** (browsers block audio before a click).

- **Voice pad:** detuned saws through a low-pass filter. Its volume follows how loud you are, its brightness follows how hissy you are, and its note follows your pitch, snapped to the chosen scale, an octave below your voice.
- **Word bells:** every new word rings a bell, higher for a higher voice.
- **Mouse plucks:** the cursor brushing through the dots plays short plucked notes.
- **Click chord:** three quick bell notes.
- Scales: major / minor pentatonic, dorian, lydian, whole tone, japanese; any root note.

All sound goes through a generated convolution reverb and a compressor.

## Settings

Press **Settings** (bottom right) or `g`.

- Every change is **saved automatically** in this browser (localStorage) and restored on the next visit. **Reset to default** clears it.
- **Presets** (top of the panel): Sunset dust (default), Fine rings, Streaks, Gooey, Wave change, Explode and gather, Falling dust, Gradient Lumina, Gradient Soft, Gradient Sunset. Add your own in `config/presets.json`.
- **Copy settings (JSON)** copies the current values. Paste them over `config/defaults.json` to make them the new defaults, then run `npm run docs`.
- Any value can also be set from the URL, e.g. `?spacing=5&shape=ring` or `?preset=Gooey`. URL values win over saved ones.

Keys: `T` or `Enter` type a phrase, `1` dots, `2` blob, `space` next palette, `b` gradient on/off, `w` word, `m` mute, `s` save image, `+`/`-` density, `g` settings.

To add or change a setting, edit `config/defaults.json` (value) and `config/controls.json` (panel entry), and read it from `params` in the code. A test checks that the two files stay in sync.

### Current default settings

<details>
<summary>Show values</summary>

<!-- prettier-ignore-start -->
<!-- settings:start -->

| Group | Setting | Value |
|---|---|---|
| **Dots** | spacing | 4 |
|  | dotSize (size) | 0.39 |
|  | shape | `circle` |
|  | response (grow / shrink speed) | 0.21 |
|  | trail (streak length (streaks shape)) | 2.8 |
|  | trailWidth (streak width) | 0.12 |
| **Voice** | gain (mic gain) | 4.1 |
|  | gate (noise gate) | 0.21 |
|  | smoothing | 0.34 |
|  | swell (swell (loudness)) | 1 |
|  | wave (ripple (pitch)) | 0 |
|  | burst (scatter (s, f, sh)) | 1 |
|  | kick (kick (each word)) | 0.4 |
|  | tremble | 0.95 |
| **Motion** | spring (pull to letters) | 0.285 |
|  | damping (friction (low = overshoot)) | 0.5 |
|  | order (change order) | `left to right` |
|  | stagger (change wave (seconds)) | 0.05 |
|  | morphScatter (burst when changing) | 6 |
|  | morphSwirl (swirl when changing) | -4.1 |
|  | turbulence (air flow) | 1.2 |
|  | gravity | -2 |
|  | speedLimit (speed limit) | 85 |
| **Text** | idleText (idle text) | `VOICE` |
|  | maxWords (words on screen) | 3 |
|  | hold (keep text (seconds)) | 4 |
|  | lang (language (en-US, uk-UA)) | `en-US` |
|  | textScale (size) | 0.8 |
|  | font | `Arial Black` |
|  | weight | 900 |
|  | italic | off |
|  | uppercase | on |
|  | tracking (letter spacing) | 0 |
|  | lineHeight (line height) | 1 |
| **Look** | mode | `dots` |
|  | gooBlur (blob softness) | 8 |
|  | palette | `night` |
|  | bg (background) | `#111111` |
|  | ink (dots) | `#ffffff` |
| **Background** | background | `gradient` |
|  | gradPalette (gradient colors) | `Sunset` |
|  | g1 (color 1 (top left)) | `#f4b33a` |
|  | g2 (color 2 (top right)) | `#c0402f` |
|  | g3 (color 3 (middle)) | `#e8742a` |
|  | g4 (color 4 (bottom left)) | `#0d0b10` |
|  | g5 (color 5 (bottom right)) | `#8a3aaa` |
|  | gradSoft (softness) | 0.55 |
|  | gradDrift (drift distance) | 0.6 |
|  | gradSpeed (drift speed (0 = frozen)) | 0.25 |
|  | gradBreath (breathing (blobs grow and shrink)) | 0.3 |
|  | gradWarp (smoke warp) | 0.3 |
|  | gradAngle (rotate) | 0 |
|  | gradGrain (grain) | 0.08 |
|  | gradGrainSpeed (grain speed (0 = still)) | 0 |
|  | gradVoice (reacts to voice) | 1 |
| **Page word** | word (big word) | `VOICE` |
|  | showWord (show word) | on |
|  | wordScale (size) | 1.1 |
|  | offsetY (move up / down) | 0 |
|  | wordOpacity (opacity) | 0 |
|  | outline (outline only) | off |
|  | outlineWidth (outline width) | 5.5 |
|  | wordOwnColor (own color) | on |
|  | wordColor (word color) | `#000000` |
|  | wordInvert (invert dots over word) | off |
| **Page** | showLabels (show labels) | on |
|  | num (number) | `03` |
|  | title | `Voice experiment` |
|  | capLeft (left caption ( / = new line)) | `Realtime / Voice / Web Audio` |
|  | capRight (right caption) | `Interactive / Visual study / 003` |
| **Mouse** | mouseMode (mode) | `repel` |
|  | mouseRadius (radius) | 272 |
|  | mouseForce (force) | 5.1 |
| **Sound** | sound (on (use headphones)) | on |
|  | volume | 0.09 |
|  | droneVol (voice pad) | 0 |
|  | notesVol (word bells) | 0 |
|  | plucksVol (mouse plucks) | 1 |
|  | reverb | 1 |
|  | root | `G` |
|  | scale | `major pentatonic` |

<!-- settings:end -->
<!-- prettier-ignore-end -->

</details>

## Recording reels

`npm run render` turns a voice recording into finished reels. The voice is analysed ahead of time, the transcript is timed onto the loud parts, and the page plays it frame by frame (`?record=1`) with a scripted cursor. The soundtrack is rendered offline and mixed with your original voice. Each run writes horizontal (1920x1080) and vertical (1080x1920) MP4s, with and without a drawn cursor. Needs `ffmpeg` and Google Chrome.

```bash
npm run render -- clips/my-voice.m4a --say "Hello. This is voice. Speak and the dots follow you." --name my-voice
```

See [docs/RECORDING.md](docs/RECORDING.md) for all options and recording tips.

## Notes

- `clips/` (source recordings) and `.render/` (temporary frames) are git-ignored.
- Lower the dot density (bigger `spacing`) if it runs slowly; fine rings are the heaviest.
