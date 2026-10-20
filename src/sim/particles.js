export const POOL = 30000;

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
   * Give the dots a new set of target positions (sorted left to right).
   * Living dots keep their left-to-right order, so the old text flows into the new one;
   * extra targets pick up dead dots that appear at random places; extra dots shrink away.
   */
  retarget({ xs, ys, count }) {
    const { x, y, vx, vy, r, tx, ty, on, W, H } = this;
    const live = [];
    for (let i = 0; i < this.high; i++) if (on[i] || r[i] > 0.3) live.push(i);
    live.sort((a, b) => x[a] - x[b]);
    const taken = new Uint8Array(count);
    const L = live.length;
    on.fill(0, 0, this.high);

    if (L) {
      if (L >= count) {
        // more dots than targets: spread the targets over the dots, the rest fade out
        live.forEach((i, rank) => {
          const j = Math.floor((rank * count) / L);
          if (rank === 0 || Math.floor(((rank - 1) * count) / L) !== j) {
            tx[i] = xs[j];
            ty[i] = ys[j];
            on[i] = 1;
            taken[j] = 1;
          }
        });
      } else {
        for (let k = 0; k < L; k++) {
          const j = Math.floor((k * count) / L);
          tx[live[k]] = xs[j];
          ty[live[k]] = ys[j];
          on[live[k]] = 1;
          taken[j] = 1;
        }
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
      tx[i] = xs[j];
      ty[i] = ys[j];
      on[i] = 1;
      if (i >= this.high) this.high = i + 1;
    }
    // dots that lost their target drift away while they shrink
    for (let i = 0; i < this.high; i++) {
      if (!on[i] && r[i] > 0.3) {
        tx[i] = x[i] + (Math.random() - 0.5) * 80;
        ty[i] = y[i] + (Math.random() - 0.5) * 80;
      }
    }
  }

  /** Shrink `high` past dead dots at the end of the pool so the loops stay short. */
  trim() {
    while (this.high > 0 && !this.on[this.high - 1] && this.r[this.high - 1] <= 0.3) this.high--;
  }
}
