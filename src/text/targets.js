import { FONTS } from '../config/constants.js';
import { fitText } from './layout.js';

export const MAX_TARGETS = 26000;

const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

/**
 * Draw `text` as big letters on a hidden canvas and return the dot positions that fill them:
 * a regular grid of `spacing` px, so the dots keep the halftone look. Sorted left to right.
 * Returns { xs, ys, count, lines, size, cx, cy }.
 */
export function textTargets(text, params, W, H) {
  const c = canvas.getContext('2d', { willReadFrequently: true });
  const family = FONTS[params.font] || FONTS['Arial Black'];
  const font = (px) => `${params.italic ? 'italic ' : ''}${params.weight} ${px}px ${family}`;
  const shown = params.uppercase ? text.toUpperCase() : text;
  const words = shown.split(/\s+/).filter(Boolean);
  if (!words.length) return { xs: new Float32Array(0), ys: new Float32Array(0), count: 0, cx: W / 2, cy: H / 2 };

  const portrait = H > W;
  const box = { w: W * (portrait ? 0.88 : 0.84) * params.textScale, h: H * 0.62 * params.textScale };
  c.font = font(100);
  c.letterSpacing = params.tracking * 100 + 'px';
  const measure = (t, px) => c.measureText(t).width * (px / 100);
  const { lines, size } = fitText(words, box, params.lineHeight, measure, portrait ? 5 : 3);

  canvas.width = W;
  canvas.height = H;
  c.clearRect(0, 0, W, H);
  c.font = font(size);
  c.letterSpacing = params.tracking * size + 'px';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#000';
  const lh = size * params.lineHeight,
    top = H / 2 - (lines.length * lh) / 2 + lh / 2;
  // the text is centred; letter-spacing adds a trailing gap, so nudge back by half of it
  const nudge = (params.tracking * size) / 2;
  lines.forEach((line, i) => c.fillText(line, W / 2 + nudge, top + i * lh + size * 0.04));
  const data = c.getImageData(0, 0, W, H).data;

  let step = Math.max(2, params.spacing),
    xs,
    ys,
    count;
  for (let attempt = 0; attempt < 6; attempt++) {
    xs = [];
    ys = [];
    for (let x = step / 2; x < W; x += step) {
      for (let y = step / 2; y < H; y += step) {
        if (data[(((y | 0) * W + (x | 0)) << 2) + 3] > 127) {
          xs.push(x);
          ys.push(y);
        }
      }
    }
    count = xs.length;
    if (count <= MAX_TARGETS) break;
    step *= Math.sqrt(count / MAX_TARGETS) * 1.03;
  }
  // x was the outer loop, so the points already come out sorted left to right
  return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), count, cx: W / 2, cy: H / 2, lines, size };
}
