/**
 * A visible cursor for videos: a pointer arrow plus a ripple ring on click, same look as the
 * particle-blob reels. Drawn per frame (no CSS timers) so the result is deterministic.
 */
export function createRecordCursor() {
  const big = Math.max(innerWidth, innerHeight),
    curPx = Math.round(0.026 * big);
  const cur = document.createElement('div');
  cur.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:5;display:none;transform-origin:0 0';
  cur.innerHTML = `<svg width="${curPx}" height="${curPx}" viewBox="0 0 24 24" style="display:block;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
    <path d="M5 3 L5 19 L9.5 14.8 L12.3 21 L15 19.8 L12.2 13.6 L18 13.2 Z" fill="#0a0a0a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const ring = document.createElement('div');
  ring.style.cssText =
    'position:fixed;left:0;top:0;pointer-events:none;z-index:4;display:none;border-radius:50%;box-sizing:border-box;border:3px solid var(--ink)';
  document.body.append(ring, cur);

  let clickAge = 99,
    clickX = 0,
    clickY = 0;

  return {
    setVisible(on) {
      cur.style.visibility = ring.style.visibility = on ? 'visible' : 'hidden';
    },
    /** x, y in px (null = cursor away), dt in seconds. */
    show(x, y, dt, click) {
      if (click && x != null) {
        clickAge = 0;
        clickX = x;
        clickY = y;
      }
      clickAge += dt;
      if (x == null) cur.style.display = 'none';
      else {
        const press = clickAge < 0.12 ? 0.8 : 0.8 + 0.2 * Math.min(1, (clickAge - 0.12) / 0.1);
        cur.style.display = 'block';
        cur.style.transform = `translate(${x}px,${y}px) scale(${press})`;
      }
      if (clickAge < 0.6) {
        const k = clickAge / 0.6,
          size = 0.02 * big + (1 - Math.pow(1 - k, 3)) * 0.1 * big;
        ring.style.display = 'block';
        ring.style.width = ring.style.height = size + 'px';
        ring.style.transform = `translate(${clickX - size / 2}px,${clickY - size / 2}px)`;
        ring.style.opacity = String(0.7 * (1 - k));
      } else ring.style.display = 'none';
    },
  };
}
