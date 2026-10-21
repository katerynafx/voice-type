import { describe, expect, it } from 'vitest';
import { fitText, wrapWords } from '../src/text/layout.js';
import { alignTranscript, Phrase, splitWords } from '../src/voice/words.js';
import { quantize } from '../src/audio/music.js';

const measure = (t, px = 100) => t.length * px * 0.6; // every character is 0.6 em wide

describe('layout', () => {
  it('wraps words greedily', () => {
    expect(wrapWords(['aa', 'bb', 'cc'], 70, (t) => t.length * 10)).toEqual(['aa bb', 'cc']);
    expect(wrapWords(['loooong'], 10, (t) => t.length * 10)).toEqual(['loooong']);
    expect(wrapWords([], 100, () => 0)).toEqual([]);
  });

  it('a short phrase stays on one line, a long one is split to keep the letters big', () => {
    const box = { w: 1000, h: 600 };
    expect(fitText(['hi'], box, 1, measure).lines).toEqual(['hi']);
    const long = fitText(['one', 'two', 'three', 'four'], box, 1, measure);
    expect(long.lines.length).toBeGreaterThan(1);
    expect(long.size).toBeGreaterThan(fitText(['one', 'two', 'three', 'four'], box, 1, measure, 1).size);
  });

  it('the block always fits the box', () => {
    const box = { w: 800, h: 300 };
    const { lines, size } = fitText(['hello', 'there', 'friend'], box, 0.95, measure);
    expect(Math.max(...lines.map((l) => measure(l, size)))).toBeLessThanOrEqual(box.w + 1);
    expect(lines.length * size * 0.95).toBeLessThanOrEqual(box.h + 1);
  });
});

describe('words', () => {
  it('splitWords ignores extra whitespace', () => {
    expect(splitWords('  hello   big\nworld ')).toEqual(['hello', 'big', 'world']);
  });

  it('Phrase shows the newest words and expires', () => {
    const p = new Phrase();
    expect(p.text(0, 3, 3)).toBe('');
    p.set(['a', 'b', 'c', 'd'], 1);
    expect(p.text(2, 3, 3)).toBe('b c d');
    expect(p.text(2, 3, 1)).toBe('d');
    expect(p.text(5, 3, 3)).toBe(''); // 4 s later: back to the idle text
  });

  it('Phrase.push starts a new sentence after the hold time', () => {
    const p = new Phrase();
    p.push('one', 0, 2);
    p.push('two', 1, 2);
    expect(p.text(1, 2, 5)).toBe('one two');
    p.push('three', 10, 2);
    expect(p.text(10, 2, 5)).toBe('three');
  });

  it('alignTranscript places words inside the loud parts, in order', () => {
    const fps = 10;
    // silence 1 s, speech 2 s, silence 2 s, speech 1 s
    const levels = [...Array(10).fill(0), ...Array(20).fill(0.5), ...Array(20).fill(0), ...Array(10).fill(0.5)];
    const out = alignTranscript('hello big world today', levels, fps);
    expect(out.map((w) => w.text)).toEqual(['hello', 'big', 'world', 'today']);
    expect(out[0].t).toBeGreaterThanOrEqual(1);
    expect(out.every((w, i) => i === 0 || w.t >= out[i - 1].t)).toBe(true);
    for (const w of out) expect(w.t < 3 || (w.t >= 5 && w.t < 6)).toBe(true); // never in the silence
  });

  it('alignTranscript puts each sentence in its own stretch when the pauses match', () => {
    const fps = 10;
    // two sentences, 2 s of speech each, a 3 s pause between them
    const levels = [...Array(20).fill(0.5), ...Array(30).fill(0), ...Array(20).fill(0.5)];
    const out = alignTranscript('one two. three four five six.', levels, fps);
    expect(out.map((w) => w.text)).toEqual(['one', 'two.', 'three', 'four', 'five', 'six.']);
    expect(out[1].t).toBeLessThan(2); // first sentence stays inside 0..2 s
    expect(out[2].t).toBeGreaterThanOrEqual(5); // second sentence starts after the pause
  });

  it('alignTranscript without any speech still returns every word', () => {
    expect(alignTranscript('a b c', [0, 0, 0], 10)).toHaveLength(3);
    expect(alignTranscript('', [1, 1], 10)).toEqual([]);
  });
});

describe('quantize', () => {
  it('snaps to the nearest note of the scale', () => {
    expect(quantize('major pentatonic', 'C', 440)).toBeCloseTo(440, 5); // A is in C pentatonic
    expect(quantize('major pentatonic', 'C', 466)).toBeCloseTo(440, 0); // A# -> A
    expect(quantize('major pentatonic', 'C', 0)).toBe(0);
  });
});
