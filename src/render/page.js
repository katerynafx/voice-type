import { FONTS, PALETTES } from '../config/constants.js';

const hexRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Colour that shows as `ink` on `bg` under "difference" blending: |bg - ink| per channel. */
export function differenceColor(bg, ink) {
  const a = hexRgb(bg),
    b = hexRgb(ink);
  return `rgb(${a.map((c, i) => Math.abs(c - b[i])).join(',')})`;
}

/** "Realtime / Camera" -> "Realtime<br>Camera" (tags stripped). */
export function captionHtml(text) {
  return text
    .split('/')
    .map((x) => x.trim().replace(/[<>&]/g, ''))
    .filter(Boolean)
    .join('<br>');
}

/**
 * Everything around the dots: the giant word, labels, colours, blob filter and the
 * "invert over the word" blend. `drawColor` is the colour the dots are drawn in.
 */
export function createPage(params, els) {
  const measure = document.createElement('canvas').getContext('2d');
  const page = { drawColor: params.ink, wordSize: 100 };

  page.wordText = () => (params.uppercase ? params.word.toUpperCase() : params.word) || ' ';
  page.wordFont = (px) =>
    `${params.italic ? 'italic ' : ''}${params.weight} ${px}px ${FONTS[params.font] || FONTS['Arial Black']}`;

  // ~62% of the width (86% on narrow or portrait screens), never taller than ~42% of the height, times "size"
  page.fitWord = () => {
    const txt = page.wordText();
    els.word.textContent = txt;
    measure.font = page.wordFont(600);
    measure.letterSpacing = params.tracking * 600 + 'px';
    const share = innerWidth < 640 || innerHeight > innerWidth ? 0.86 : 0.62;
    let size = (600 * innerWidth * share) / Math.max(1, measure.measureText(txt).width);
    size = Math.min(size, (innerHeight * 0.42) / 0.72) * params.wordScale;
    const st = els.word.style;
    st.font = page.wordFont(size);
    st.lineHeight = params.lineHeight;
    st.letterSpacing = params.tracking + 'em';
    st.transform = `translateY(${params.offsetY * innerHeight}px)`;
    const col = params.wordOwnColor ? params.wordColor : params.ink;
    st.color = params.outline ? 'transparent' : col;
    st.webkitTextStroke = params.outline ? `${params.outlineWidth}px ${col}` : '0';
    st.opacity = params.wordOpacity;
    page.wordSize = size;
  };

  page.loadFont = () => document.fonts?.load(page.wordFont(100), page.wordText()).then(page.fitWord);

  page.labels = () => {
    els.capL.innerHTML = captionHtml(params.capLeft);
    els.capR.innerHTML = captionHtml(params.capRight);
    els.num.textContent = params.num;
    els.title.textContent = params.title;
  };

  // dots invert where they cross the word: |bg - ink| under "difference" reads as ink on the background
  page.blend = () => {
    const on = params.wordInvert && params.showWord;
    els.canvas.style.mixBlendMode = on ? 'difference' : 'normal';
    page.drawColor = on ? differenceColor(params.bg, params.ink) : params.ink;
  };

  page.colors = () => {
    const root = document.documentElement.style;
    root.setProperty('--bg', params.bg);
    root.setProperty('--ink', params.ink);
    document.querySelector('meta[name="theme-color"]').content = params.bg;
    page.blend();
    page.fitWord();
  };

  page.palette = () => {
    Object.assign(params, PALETTES[params.palette]);
    page.colors();
  };

  page.mode = () => {
    els.canvas.classList.toggle('goo', params.mode === 'blob');
    els.gooBlur.setAttribute('stdDeviation', params.gooBlur);
  };

  page.page = () => {
    document.body.classList.toggle('no-word', !params.showWord);
    document.body.classList.toggle('no-labels', !params.showLabels);
    page.fitWord();
    page.blend();
    page.labels();
  };

  page.applyAll = () => {
    page.colors();
    page.mode();
    page.page();
  };

  /** PNG of what is on screen: background, word, then the dots blended the same way. */
  page.screenshot = () => {
    const c = els.canvas,
      dpr = c.width / innerWidth;
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    const o = out.getContext('2d');
    if (page.drawBackground) page.drawBackground(o, out.width, out.height);
    else {
      o.fillStyle = params.bg;
      o.fillRect(0, 0, out.width, out.height);
    }
    if (params.showWord) {
      const b = els.word.getBoundingClientRect();
      const col = params.wordOwnColor ? params.wordColor : params.ink;
      o.save();
      o.font = page.wordFont(page.wordSize * dpr);
      o.letterSpacing = params.tracking * page.wordSize * dpr + 'px';
      o.globalAlpha = params.wordOpacity;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      const cx = (b.left + b.width / 2) * dpr,
        cy = (b.top + b.height / 2) * dpr;
      if (params.outline) {
        o.strokeStyle = col;
        o.lineWidth = params.outlineWidth * dpr;
        o.strokeText(page.wordText(), cx, cy);
      } else {
        o.fillStyle = col;
        o.fillText(page.wordText(), cx, cy);
      }
      o.restore();
    }
    if (params.mode === 'blob') o.filter = 'url(#goo)';
    o.globalCompositeOperation = c.style.mixBlendMode === 'difference' ? 'difference' : 'source-over';
    o.drawImage(c, 0, 0);
    const a = document.createElement('a');
    a.download = `voice-type-${Date.now()}.png`;
    a.href = out.toDataURL('image/png');
    a.click();
  };

  document.fonts?.ready.then(page.fitWord); // web fonts change the measured width
  return page;
}
