function shapePath(c, shape, px, py, rr, vx, vy, trail) {
  if (shape === 'square') c.rect(px - rr, py - rr, rr * 2, rr * 2);
  else if (shape === 'diamond') {
    c.moveTo(px, py - rr);
    c.lineTo(px + rr, py);
    c.lineTo(px, py + rr);
    c.lineTo(px - rr, py);
    c.closePath();
  } else if (shape === 'line') {
    // a short streak along the direction of travel
    c.moveTo(px, py);
    c.lineTo(px - vx * trail, py - vy * trail - 0.01);
  } else {
    c.moveTo(px + rr, py);
    c.arc(px, py, rr, 0, Math.PI * 2);
  }
}

/**
 * One step for every dot: voice forces, spring to its place in the text, cursor force; then
 * draw. `voice` is a Voice (level, pitchN, bright), `onset` the word kick for this step (0..1),
 * `t` the time in seconds. Returns what the sound needs to know about this step.
 */
export function stepDots(ctx, { p, pointer, params, color, voice, onset = 0, t, cx, cy }) {
  const { x, y, vx, vy, r, tx, ty, nx, ny, wait, seed, on, W, H } = p;
  const s = params.spacing,
    maxR = s * params.dotSize;
  const R = params.mouseRadius,
    R2 = R * R;
  const force = params.mouseForce * (pointer.down ? 2.5 : 1);
  const { dx: mdx, dy: mdy, speed: mouseSpeed } = pointer.delta();
  const sign = params.mouseMode === 'attract' ? -1 : 1;
  const swirl = params.mouseMode === 'swirl';
  const shape = params.shape,
    ring = shape === 'ring',
    line = shape === 'line';

  const L = voice.level;
  const waveAmp = params.wave * L * H * 0.05,
    waveK = (Math.PI * 2) / (W * (0.9 - 0.75 * voice.pitchN)),
    wavePhase = t * (3 + 9 * voice.pitchN);
  const shake = params.tremble * L * s * 0.3,
    scatter = voice.bright * L * params.burst * s * 0.9,
    kick = onset * params.kick * s * 1.4;

  const flow = params.turbulence * s * 0.12,
    flowK = 0.006,
    grav = params.gravity * 0.2,
    vmax = params.speedLimit;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.beginPath();

  let mouseHits = 0;
  for (let i = 0; i < p.high; i++) {
    const sd = seed[i];
    if (wait[i] > 0 && --wait[i] <= 0) {
      // this dot's turn to change: take the new target, with an optional burst and swirl
      tx[i] = nx[i];
      ty[i] = ny[i];
      const bx = x[i] - cx,
        by = y[i] - cy,
        bd = Math.hypot(bx, by) + 0.01;
      vx[i] += (Math.random() - 0.5) * params.morphScatter * s * 3 - (by / bd) * params.morphSwirl * s * 2;
      vy[i] += (Math.random() - 0.5) * params.morphScatter * s * 3 + (bx / bd) * params.morphSwirl * s * 2;
    }
    const target = on[i] ? maxR * (0.75 + 0.25 * sd) * (1 + params.swell * L * (0.3 + 0.7 * sd)) : 0;
    r[i] += (target - r[i]) * params.response;

    // spring to the place in the text (rippled by pitch), plus the voice forces
    const gx = tx[i],
      gy = ty[i] + (on[i] ? waveAmp * Math.sin(gx * waveK + wavePhase) : 0);
    let ax = (gx - x[i]) * params.spring,
      ay = (gy - y[i]) * params.spring + grav;
    if (flow) {
      // slow swirling air that moves every dot, independent of the voice
      ax += Math.sin(y[i] * flowK + t * 0.9 + sd * 6) * flow;
      ay += Math.cos(x[i] * flowK + t * 0.7 + sd * 6) * flow;
    }
    const ox = x[i] - cx,
      oy = y[i] - cy,
      od = Math.hypot(ox, oy) + 0.01;
    if (shake) {
      ax += (Math.random() - 0.5) * shake;
      ay += (Math.random() - 0.5) * shake;
    }
    if (scatter) {
      ax += (ox / od) * scatter * (0.4 + sd);
      ay += (oy / od) * scatter * (0.4 + sd);
    }
    if (kick) {
      vx[i] += (ox / od) * kick * (0.3 + sd);
      vy[i] += (oy / od) * kick * (0.3 + sd);
    }

    // cursor
    const dx = x[i] - pointer.x,
      dy = y[i] - pointer.y,
      d2 = dx * dx + dy * dy;
    if (d2 < R2 && d2 > 0.01) {
      const d = Math.sqrt(d2),
        f = (1 - d / R) * force;
      if (swirl) {
        ax += (-dy / d) * f * 4 + (dx / d) * f;
        ay += (dx / d) * f * 4 + (dy / d) * f;
      } else {
        ax += sign * (dx / d) * f * 4;
        ay += sign * (dy / d) * f * 4;
      }
      ax += mdx * f * 0.08;
      ay += mdy * f * 0.08;
      if (r[i] > 0.5) mouseHits++;
    }
    vx[i] = (vx[i] + ax) * params.damping;
    vy[i] = (vy[i] + ay) * params.damping;
    const sp = Math.hypot(vx[i], vy[i]);
    if (sp > vmax) {
      vx[i] *= vmax / sp;
      vy[i] *= vmax / sp;
    }
    x[i] += vx[i];
    y[i] += vy[i];

    const rr = r[i];
    if (rr < 0.4) continue;
    shapePath(ctx, shape, x[i], y[i], rr, vx[i], vy[i], params.trail);
  }
  if (ring || line) {
    ctx.lineWidth = line ? Math.max(0.5, maxR * params.trailWidth) : Math.max(0.6, maxR * 0.2);
    ctx.lineCap = 'round';
    ctx.stroke();
  } else ctx.fill();
  p.trim();

  return { mouseHits, mouseSpeed };
}
