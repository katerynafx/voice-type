// Which words are on screen, and (for videos) when each word is spoken. Pure logic, no browser APIs.

/** Split text into words (any whitespace). */
export const splitWords = (text) => String(text).split(/\s+/).filter(Boolean);

/**
 * The words currently shown. Newest `max` words of the current sentence; after `hold` seconds
 * without a new word the sentence is dropped and the idle text comes back.
 */
export class Phrase {
  constructor() {
    this.words = [];
    this.at = -Infinity;
  }

  /** Replace the sentence (live speech recognition sends the whole sentence so far). */
  set(words, t) {
    if (words.join(' ') === this.words.join(' ')) return;
    this.words = words;
    this.at = t;
  }

  /** Add one word (video timeline); starts a new sentence if the last one has expired. */
  push(word, t, hold) {
    if (this.expired(t, hold)) this.words = [];
    this.words.push(word);
    this.at = t;
  }

  expired(t, hold) {
    return t - this.at > hold;
  }

  /** Text to show at time t, or '' for the idle text. */
  text(t, hold, max) {
    if (!this.words.length || this.expired(t, hold)) return '';
    return this.words.slice(-Math.max(1, max)).join(' ');
  }
}

/** Place words one after another inside voiced segments [[startFrame, endFrame], ...], by character share. */
function placeWords(words, seg, fps) {
  const total = seg.reduce((a, [s, e]) => a + (e - s + 1), 0),
    chars = words.reduce((a, w) => a + w.length + 1, 0);
  const out = [];
  let used = 0; // frames of speech consumed so far
  for (const w of words) {
    let k = used, // frame index inside the concatenated speech
      placed = false;
    for (const [s, e] of seg) {
      const len = e - s + 1;
      if (k < len) {
        out.push({ t: (s + k) / fps, text: w });
        placed = true;
        break;
      }
      k -= len;
    }
    if (!placed) out.push({ t: seg[seg.length - 1][1] / fps, text: w });
    used += ((w.length + 1) / chars) * total;
  }
  return out;
}

/**
 * Spread a transcript over the stretches where someone is actually talking.
 * levels: loudness per frame (0..1+); returns [{ t, text }] with one entry per word.
 * Words are timed by their share of the characters, so long words get more time.
 * If the voice has as many long pauses (sentenceGap seconds) as the transcript has sentences,
 * every sentence is placed in its own stretch, which keeps the timing exact over long pauses.
 */
export function alignTranscript(transcript, levels, fps, { threshold = 0.02, minGap = 0.25, sentenceGap = 0.9 } = {}) {
  const words = splitWords(transcript);
  if (!words.length) return [];
  // voiced segments: runs above the threshold, joined across gaps shorter than minGap
  const seg = [];
  let start = -1,
    last = -1;
  for (let i = 0; i < levels.length; i++) {
    if (levels[i] > threshold) {
      if (start < 0) start = i;
      else if (i - last > minGap * fps) {
        seg.push([start, last]);
        start = i;
      }
      last = i;
    }
  }
  if (start >= 0) seg.push([start, last]);
  if (!seg.length) return words.map((text, i) => ({ t: i * 0.4, text }));

  const groups = [[seg[0]]];
  for (let i = 1; i < seg.length; i++) {
    if (seg[i][0] - seg[i - 1][1] > sentenceGap * fps) groups.push([seg[i]]);
    else groups[groups.length - 1].push(seg[i]);
  }
  const sentences = String(transcript)
    .split(/(?<=[.!?])\s+/)
    .map(splitWords)
    .filter((w) => w.length);
  if (groups.length > 1 && groups.length === sentences.length) {
    return sentences.flatMap((list, i) => placeWords(list, groups[i], fps));
  }
  return placeWords(words, seg, fps);
}
