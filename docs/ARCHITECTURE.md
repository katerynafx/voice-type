# Architecture

## Frame pipeline

`app.js → step(now)` runs once per animation frame:

1. `MicInput.read` (voice/input.js) copies the last block of microphone samples from an `AnalyserNode` and `analyzeBlock` (voice/analysis.js) measures it: rms, pitch (normalised autocorrelation), zero-crossing rate.
2. `Voice.update` turns those into smooth 0..1 controls: `level` (dB scale, gain, gate, attack/release), `pitchN` (log scale), `bright` (hiss: no pitch but a high zero-crossing rate), `onset` (a rise above the slow average, at most one per 160 ms).
3. `Phrase.text` (voice/words.js) gives the words to show. When the text differs from what is shown, `textTargets` (text/targets.js) fits it to the screen and returns the dot positions, and `Particles.retarget` (sim/particles.js) hands them to the dots.
4. `stepDots` (render/dots.js) loops over every dot once: eases its radius (swelling with `level`), applies the spring to its target plus the voice forces (ripple, tremble, scatter, kick) and the cursor force, then draws it. All dots go into one path (one `fill` or `stroke`).
5. `audio.drive` turns the voice into sound.

Speech to text (voice/speech.js) runs on its own and calls `app.say(words)` with the sentence so far; typing calls the same function.

## Dots and retargeting

The dots are typed arrays (position, velocity, radius, target, seed, `on` flag) in a pool of 30000. `retarget` keeps the living dots in left to right order and pairs them with the new targets in the same order, so text flows into text. Targets without a dot take a dead dot that starts at a random place with radius 0 (it grows while it flies in); dots without a target shrink where they are. `high` marks the end of the used part of the pool.

## Settings

`config/defaults.json` is a flat `{ key: value }` map. Flat keys keep `localStorage` and `?key=value` URLs simple.
`config/controls.json` describes the panel: folders, labels, ranges, option lists (by name, from `src/config/constants.js`) and the names of handlers (`onChange`, `action`) that `app.js` supplies to `ui/panel.js`.
`config/presets.json` holds named looks as differences from the defaults.
Precedence at startup: defaults (+ `?preset=`) < localStorage < URL query (`src/config/settings.js`). Record mode skips localStorage so videos only depend on the URL.

## Audio

`audio/graph.js` builds the node graph once: voices → master + convolution reverb → compressor, plus the pad (two detuned saws and a sub through a resonant low-pass and a panner). `voices.js` are the one-shot instruments, `music.js` maps screen height to scale notes and snaps a voice pitch to the scale, and `engine.js` owns the lifecycle and the per-frame mapping. In record mode the engine logs every note and pad change with its time instead of playing it; `renderOffline` replays the log on an `OfflineAudioContext`.

## Record mode

See [RECORDING.md](RECORDING.md). The voice is analysed in Node with the same `analysis.js`, so the video reacts exactly like the live page would.
