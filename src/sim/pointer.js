const AWAY = -9999;

/** Cursor position, previous position (for speed) and button state. */
export class Pointer {
  constructor() {
    this.x = this.y = this.px = this.py = AWAY;
    this.down = false;
  }

  get away() {
    return this.x <= AWAY;
  }

  moveTo(x, y) {
    this.x = x;
    this.y = y;
  }

  leave() {
    this.x = this.y = this.px = this.py = AWAY;
  }

  /** Movement since the last call: { dx, dy, speed } in px per step. */
  delta() {
    const dx = this.x - this.px,
      dy = this.y - this.py;
    const speed = this.px <= AWAY || this.away ? 0 : Math.hypot(dx, dy);
    this.px = this.x;
    this.py = this.y;
    return { dx: speed ? dx : 0, dy: speed ? dy : 0, speed };
  }
}
