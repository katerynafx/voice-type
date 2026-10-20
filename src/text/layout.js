/**
 * Break words into lines no wider than `maxWidth`. `measure(text)` returns the width in px.
 * A single word wider than the limit stays on its own line.
 */
export function wrapWords(words, maxWidth, measure) {
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && measure(next) > maxWidth) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Pick lines and a font size so the whole block fits the box.
 * Tries one line, then more lines, and takes the layout with the biggest letters.
 * `measure(text, px)` -> width. Returns { lines, size }.
 */
export function fitText(words, box, lineHeight, measure, maxLines = 4) {
  const probe = 100;
  let best = { lines: [words.join(' ')], size: 0 };
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    // find the narrowest width that wraps into n lines
    let lo = 0,
      hi = measure(words.join(' '), probe);
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      const lines = wrapWords(words, mid, (t) => measure(t, probe));
      if (lines.length <= n) hi = mid;
      else lo = mid;
    }
    const lines = wrapWords(words, hi, (t) => measure(t, probe));
    if (lines.length > n) continue;
    const widest = Math.max(...lines.map((l) => measure(l, probe)));
    const size = Math.min((probe * box.w) / widest, (box.h / (lines.length * lineHeight)) * 1.0);
    if (size > best.size) best = { lines, size };
  }
  return best;
}
