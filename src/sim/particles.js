export const POOL = 30000;

/** How dots are paired with the new letters; the key puts both lists in the same order. */
export const ORDERS = ['left to right', 'right to left', 'top to bottom', 'bottom to top', 'center out', 'random'];

function orderKey(order, W, H) {
  switch (order) {
    case 'right to left':
      return (x) => -x;
    case 'top to bottom':
      return (x, y) => y;
    case 'bottom to top':
      return (x, y) => -y;
    case 'center out':
      return (x, y) => Math.hypot(x - W / 2, y - H / 2);
    case 'random':
      return () => Math.random();
    default:
      return (x) => x;
  }
}

/**
 * Dots as typed arrays. Every dot has a position, velocity, drawn radius `r` and a target
 * (tx, ty). `on[i]` = 1 while the dot belongs to the current text; 0 dots shrink away and
 * are reused when the next text needs more dots.
 */
export class Particles {
  constructor() {
    const f = () => new Float32Array(POOL);
    this.x = f();
    this.y = f();
    this.vx = f();
    this.vy = f();
    this.r = f();
    this.tx = f();
    this.ty = f();
    this.nx = f(); // new target, applied when `wait` runs out (staggered change)
    this.ny = f();
    this.wait = f(); // steps until the dot starts moving to its new target
    this.seed = f(); // fixed random 0..1 per dot: size variety, tremble phase
    this.on = new Uint8Array(POOL);
    for (let i = 0; i < POOL; i++) this.seed[i] = Math.random();
    this.high = 0; // dots at index >= high are dead and untouched
    this.W = this.H = 0;
  }

  resize(W, H) {
    this.W = W;
    this.H = H;
  }

  /**
   * Give the dots a new set of target positions.
   * Living dots and targets are put in the same order (`order`), so the old text flows into the
   * new one; extra targets pick up dead dots that appear at random places; extra dots shrink away.
   * `stagger` (seconds) spreads the moment each dot starts moving along that order.
   */
  retarget({ xs, ys, count }, { order = 'left to right', stagger = 0 } = {}) {
    const { x, y, vx, vy, r, tx, ty, nx, ny, wait, on, W, H } = this;
    const key = orderKey(order, W, H);
    const ord = Array.from({ length: count }, (_, j) => j);
    const tk = Float32Array.from(ord, (j) => key(xs[j], ys[j]));
    ord.sort((a, b) => tk[a] - tk[b]);
    const live = [];
    for (let i = 0; i < this.high; i++) if (on[i] || r[i] > 0.3) live.push(i);
    const lk = new Map(live.map((i) => [i, key(x[i], y[i])]));
    live.sort((a, b) => lk.get(a) - lk.get(b));
    const taken = new Uint8Array(count);
    const L = live.length;
    on.fill(0, 0, this.high);
    const steps = stagger * 60;
    const give = (i, j, frac) => {
      nx[i] = xs[ord[j]];
      ny[i] = ys[ord[j]];
      wait[i] = frac * steps + 1;
      on[i] = 1;
      taken[j] = 1;
    };

    if (L) {
      if (L >= count) {
        // more dots than targets: spread the targets over the dots, the rest fade out
        live.forEach((i, rank) => {
          const j = Math.floor((rank * count) / L);
          if (rank === 0 || Math.floor(((rank - 1) * count) / L) !== j) give(i, j, rank / L);
        });
      } else {
        for (let k = 0; k < L; k++) give(live[k], Math.floor((k * count) / L), k / L);
      }
    }
    // unassigned targets: reuse a dead dot, start it somewhere random with radius 0
    let free = 0;
    const isDead = (i) => !on[i] && r[i] <= 0.3;
    for (let j = 0; j < count; j++) {
      if (taken[j]) continue;
      while (free < POOL && !isDead(free)) free++;
      if (free >= POOL) break;
      const i = free++;
      x[i] = Math.random() * W;
      y[i] = Math.random() * H;
      vx[i] = vy[i] = r[i] = 0;
      tx[i] = x[i];
      ty[i] = y[i];
      give(i, j, j / count);
      if (i >= this.high) this.high = i + 1;
    }
    // dots that lost their target drift away while they shrink
    for (let i = 0; i < this.high; i++) {
      if (!on[i] && r[i] > 0.3) {
        tx[i] = x[i] + (Math.random() - 0.5) * 80;
        ty[i] = y[i] + (Math.random() - 0.5) * 80;
        wait[i] = 0;
      }
    }
  }

  /** Shrink `high` past dead dots at the end of the pool so the loops stay short. */
  trim() {
    while (this.high > 0 && !this.on[this.high - 1] && this.r[this.high - 1] <= 0.3) this.high--;
  }
}
