# Recording videos

```bash
npm run render -- <voice file> --say "what is said" [--words words.json] [--align dry.wav] [--name <name>]
                  [--hq "<settings>"] [--vq "<settings>"] [--fps 30] [--tail 1.5] [--dur 20]
                  [--voicevol 1] [--musicvol 0.5] [--out <dir>] [--formats h,v] [--keep]
```

- `<voice file>`: any audio or video file ffmpeg can read (m4a, wav, mp4 ...). `--dur` limits how much is used.
- `--say`: the transcript. The words are spread over the stretches where the voice is loud, in proportion to their length. Keep the punctuation: it is shown as spoken.
- `--words`: your own timings as JSON, `[{ "t": 0.8, "text": "hello" }, ...]`, if the automatic timing is off (the script prints the timing it used).
- `--hq` / `--vq`: page settings for the horizontal / vertical reels in URL-query form, e.g. `"preset=Fine%20rings&spacing=6&maxWords=2"`. Any key from `config/defaults.json` works, plus `preset`.
- `--voicevol` / `--musicvol`: loudness of your voice and of the generated pad and bells in the mix.
- `--tail`: seconds of idle word after the voice ends (default 1.5).
- Output: `<name>-horizontal.mp4`, `-horizontal-cursor.mp4`, `-vertical.mp4`, `-vertical-cursor.mp4` (H.264, AAC, loudness-normalised) in `--out` (default `~/knowledgebase/videos/voice-type/`).
- Needs `ffmpeg` on the PATH and Google Chrome in `/Applications`. `puppeteer-core` drives Chrome; no browser is downloaded.

## How it works

1. ffmpeg decodes the voice to mono samples. `src/voice/analysis.js` (the same code the live page uses) measures loudness, pitch and hissiness for every video frame and saves them to `.render/features.json`.
2. The transcript is timed onto the voice (`alignTranscript`) and saved to `.render/words.json`.
3. The script starts the Vite dev server and opens `/?record=1&features=...&words=...&<settings>` at 1920x1080 or 1080x1920.
4. For every frame, `window.__tick(t, nx, ny, click, dt, frame)` feeds that frame's voice values, adds the words that are due, moves the scripted cursor (it wanders across the middle and clicks every 4.5 s) and steps the page twice. The page is screenshotted twice: with the drawn cursor and, after `window.__cursor(false)`, without it.
5. `window.__renderAudio(duration)` renders the logged sound (pad, bells, plucks) offline and returns a base64 WAV. ffmpeg mixes it with the original voice.
6. ffmpeg muxes frames and sound.

## Recording tips

15 to 30 s, quiet room, microphone close, one clear sentence at a time with short pauses (each pause lets the text return to the idle word). Vary loudness and pitch on purpose, and say a few hissy words (sun, fish, sshh): those make the dots scatter.

## Reverb or echo on the voice

If the voice file has echo or reverb on it, the tails fill the pauses and the words get timed wrongly. Pass the dry recording with `--align <dry file>`: it is used only to time the words, while the processed voice is still what you hear and what the dots react to. Sentences (split at . ! ?) are matched to the long pauses of the voice, so keep a pause of about a second between sentences. For one sentence per screen, set `hold` below the pause length, e.g. `--hq "hold=1.3&maxWords=6"`.
