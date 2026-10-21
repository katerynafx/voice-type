const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// Five colour blobs on a soft inverse-distance blend, warped a little so the shapes look like smoke.
// Each blob drifts on its own slow orbit; `pulse` makes the middle blob swell with the voice.
const FRAG = `
precision highp float;
varying vec2 uv;
uniform vec2 res;
uniform float t, gt, drift, warp, breath, soft, grain, angle, pulse, seed;
uniform vec3 c0, c1, c2, c3, c4;

const vec2 HOME0 = vec2(0.14, 0.14), HOME1 = vec2(0.86, 0.18), HOME2 = vec2(0.52, 0.5),
           HOME3 = vec2(0.18, 0.88), HOME4 = vec2(0.86, 0.86);

float blob(float pw, float ph) { return pw * (1.0 + breath * 0.3 * sin(t * 0.45 + ph)); }

vec2 orbit(vec2 home, float a, float b, float ph) {
  return home + drift * 0.22 * vec2(sin(t * a + ph), cos(t * b + ph * 1.7));
}
float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  float asp = res.x / res.y;
  vec2 q = uv - 0.5;
  float ca = cos(angle), sa = sin(angle);
  q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y) + 0.5;
  q += 0.2 * warp * vec2(sin(q.y * 3.1 + t * 0.7), cos(q.x * 2.7 - t * 0.5));

  float pw = mix(5.0, 1.4, soft);
  vec2 s = vec2(asp, 1.0);
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  float d, w;
  d = distance(q * s, orbit(HOME0, 0.31, 0.23, 0.0 + seed) * s); w = 1.0 / (pow(d, blob(pw, 0.0)) + 0.02); sum += c0 * w; wsum += w;
  d = distance(q * s, orbit(HOME1, 0.27, 0.35, 1.3 + seed) * s); w = 1.0 / (pow(d, blob(pw, 1.3)) + 0.02); sum += c1 * w; wsum += w;
  d = distance(q * s, orbit(HOME2, 0.19, 0.29, 2.6 + seed) * s); w = (1.0 + pulse * 2.5) / (pow(d, blob(pw, 2.6)) + 0.02); sum += c2 * w; wsum += w;
  d = distance(q * s, orbit(HOME3, 0.33, 0.21, 3.9 + seed) * s); w = 1.0 / (pow(d, blob(pw, 3.9)) + 0.02); sum += c3 * w; wsum += w;
  d = distance(q * s, orbit(HOME4, 0.23, 0.31, 5.2 + seed) * s); w = 1.0 / (pow(d, blob(pw, 5.2)) + 0.02); sum += c4 * w; wsum += w;
  vec3 col = sum / wsum;
  col += (hash(gl_FragCoord.xy + floor(gt)) - 0.5) * grain;
  gl_FragColor = vec4(col, 1.0);
}`;

const rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
};

/**
 * Animated gradient background on its own WebGL canvas (behind the word and the dots).
 * `render(dt, level)` advances the animation and draws; `drawTo(ctx, w, h)` copies the last
 * picture into a 2D canvas (for the saved image). `available` is false without WebGL.
 */
export function createGradient(canvas, params) {
  const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  const g = { available: !!gl, time: 0, grainTime: 0 };
  if (!gl) return g;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(prog, n);
  const U = Object.fromEntries(
    [
      'res',
      't',
      'gt',
      'drift',
      'warp',
      'breath',
      'soft',
      'grain',
      'angle',
      'pulse',
      'seed',
      'c0',
      'c1',
      'c2',
      'c3',
      'c4',
    ].map((n) => [n, u(n)]),
  );

  g.resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  g.render = (dt, level = 0) => {
    // the animation runs faster while you speak
    g.time += dt * params.gradSpeed * (1 + level * params.gradVoice * 4);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    g.grainTime += dt * params.gradGrainSpeed; // its own clock: grain flicker does not follow the drift speed or the voice
    gl.uniform1f(U.t, g.time);
    gl.uniform1f(U.gt, g.grainTime);
    gl.uniform1f(U.warp, params.gradWarp);
    gl.uniform1f(U.breath, params.gradBreath);
    gl.uniform1f(U.drift, params.gradDrift);
    gl.uniform1f(U.soft, params.gradSoft);
    gl.uniform1f(U.grain, params.gradGrain);
    gl.uniform1f(U.angle, (params.gradAngle * Math.PI) / 180);
    gl.uniform1f(U.pulse, level * params.gradVoice);
    gl.uniform1f(U.seed, 0);
    [params.g1, params.g2, params.g3, params.g4, params.g5].forEach((h, i) => gl.uniform3fv(U['c' + i], rgb(h)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  g.drawTo = (ctx, w, h) => ctx.drawImage(canvas, 0, 0, w, h);
  return g;
}
