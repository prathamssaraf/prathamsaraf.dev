/* Twelve square pattern tiles that live quietly on the drawing sheet.

   <canvas class="tile" data-tile="spiral"></canvas>      CSS gives the size, the page draws the frame and its corner handles
   Tiles.mount(root)                                      starts every tile inside root (default: the whole document)
   Tiles.names                                            the twelve names

   Everything here is measured in paper centimetres: a tile is 5.2 cm wide, (0, 0) is its middle, y points down.
   speckle, spiral and nested repeat the three tiles of the first drawing dot by dot.                              */
(() => {
  'use strict';

  const { PI, sin, cos, abs, min, max, exp, sqrt, floor, round, sign, tanh, hypot } = Math, TAU = 2 * PI;
  const SIZE = 5.2, H = SIZE / 2;                   // cm
  const LINE = .0215, DOT = .95;                    // weight of lines (cm) and dots, matched to the first drawing
  const REACH = .9;                                 // how far outside a tile it still feels the pointer, cm
  const TEMPO = { speckle: 2.2, spiral: 3, nested: 3.2, foveate: 1.5, morph: 1.8, trace: 1.7, rack: 1.8, signal: 1.9, contour: 2.4, truchet: 2.6, weave: 2.6, rings: 2.6 };      // how much livelier a tile is by itself than under the pointer
  const CALM = 1 / 40;                              // while a tile settles after a touch, every second frame is enough, s
  const STEP = .2;                                  // a tile is drawn again when its marks have moved this far, in pixels of the screen

  const ORANGE = ['#ff9a5e', '#8c2f0c'], YELLOW = ['#ffe964', '#6d5e0c'], WHITE = ['#ffffff', '#2018a8'], PANEL = ['#dfe3ff', '#2018a8'], BLUE = ['#4d56da', '#e2e6ff'];

  const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = x => (x = clamp(x), x * x * (3 - 2 * x)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (rate, dt) => 1 - exp(-rate * dt);   // the share of the way to go in dt, the same at any frame rate
  const reals = n => new Float32Array(n);


  /* ---------- Chance ---------- */

  /* Python's random.Random(seed). The specks of the first drawing were thrown with it, so here they land in the same places. */
  function python(seed) {
    const m = new Uint32Array(624); let i = 624, a = 1;
    const stir = k => m[k - 1] ^ (m[k - 1] >>> 30), next = () => { if (++a > 623) { m[0] = m[623]; a = 1; } };
    m[0] = 19650218; for (let k = 1; k < 624; k++) m[k] = Math.imul(stir(k), 1812433253) + k;
    for (let k = 624; k; k--) { m[a] = (m[a] ^ Math.imul(stir(a), 1664525)) + seed; next(); }
    for (let k = 623; k; k--) { m[a] = (m[a] ^ Math.imul(stir(a), 1566083941)) - a; next(); }
    m[0] = 0x80000000;
    const word = () => {
      if (i > 623) { for (let k = 0; k < 624; k++) { const y = (m[k] & 0x80000000) | (m[(k + 1) % 624] & 0x7fffffff); m[k] = m[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0); } i = 0; }
      let y = m[i++]; y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; return (y ^ (y >>> 18)) >>> 0;
    };
    return { unit: () => ((word() >>> 5) * 67108864 + (word() >>> 6)) / 9007199254740992, four: () => { let r; do r = word() >>> 29; while (r > 3); return r; } };
  }

  const dice = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };


  /* ---------- Drawing and moving ---------- */

  const dot = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };

  /* A finger on the tile: its strength k swells and fades, its place follows the pointer. */
  const touch = (come = 6, go = 1.8, keep = 9) => {
    const f = { k: 0, x: 0, y: 0, move(p, dt) { if (p.k > .03) { const e = f.k < .02 ? 1 : ease(keep, dt); f.x += (p.x - f.x) * e; f.y += (p.y - f.y) * e; } f.k += (p.k - f.k) * ease(p.k > f.k ? come : go, dt); if (f.k < .004) f.k = 0; } };
    return f;
  };

  /* A closed curve through points, as m points at equal distances. */
  function outline(p, m) {
    const n = p.length, q = [], l = [0]; let o = [];
    for (let i = 0; i < n; i++) {                                                               // Catmull-Rom, with knots that suit uneven distances
      const P = [-1, 0, 1, 2].map(k => p[(i + k + n) % n]), T = [0]; for (let k = 0; k < 3; k++) T.push(T[k] + sqrt(hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1])));
      for (let j = 0; j < 16; j++) { const t = mix(T[1], T[2], j / 16); q.push([0, 1].map(d => { let v = P.map(w => w[d]); for (let k = 1; k < 4; k++) v = v.slice(1).map((b, h) => { const lo = k === 3 ? 1 : h, hi = k === 3 ? 2 : h + k; return mix(v[h], b, (t - T[lo]) / (T[hi] - T[lo])); }); return v[0]; })); }
    }
    const N = q.length; for (let i = 0; i < N; i++) l.push(l[i] + hypot(q[(i + 1) % N][0] - q[i][0], q[(i + 1) % N][1] - q[i][1]));
    for (let k = 0, i = 0; k < m; k++) { const s = k / m * l[N]; while (l[i + 1] < s) i++; const t = (s - l[i]) / (l[i + 1] - l[i]), a = q[i], b = q[(i + 1) % N]; o.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
    for (let k = 0; k < 2; k++) o = o.map((b, i) => { const a = o[(i + m - 1) % m], c = o[(i + 1) % m]; return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; });
    return o;
  }

  /* One smooth line through n points: at(i) gives them. */
  const V = [0, 0];
  const flow = (c, n, at, closed) => {
    let [x, y] = at(0); if (closed) { const [u, v] = at(1); c.moveTo((x + u) / 2, (y + v) / 2); } else c.moveTo(x, y);
    for (let i = 1; i < (closed ? n + 2 : n); i++) { const [u, v] = at(closed ? i % n : i); if (i > 1) c.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); else if (!closed) c.lineTo((x + u) / 2, (y + v) / 2); x = u; y = v; }
    closed ? c.closePath() : c.lineTo(x, y);
  };


  /* ---------- The tiles ----------
     Each one is [colours, make]. make() sets it up and returns frame(c, dt, p, lw, px): move on by dt seconds, draw,
     and say for how many seconds this picture is good. Under the pointer it is drawn on every frame anyway.
     c   2D context in cm, paper already filled, both colours set to the marks' colour
     p   the pointer: x, y in cm, k = how present it is (0..1), turn = how fast it circles the middle (rad/s)
     lw  line weight in cm
     px  the way after which a movement is worth a new picture, in cm                                              */

  /* The first round of the track in "trace", recorded: a to m are the thirteen ways to steer, a number repeats the letter before it. */
  const WALK = 'g2hcglg5fg3hfgfgfg14hg2hg2fhfg10hfg2fg20fhg2fhg4fhg9hgeig5fg11h2ifhcg3djg2eig3fhg3hg2fahfg7kig2hfg2djg4eh2gfjdfghfclghfg3hg2fheig5dgeh2gijag4jmhg2fhg4' +
    'aeg3hgeig6hg13fg3hgfghg2fg2hg2f2hfhg5hfghg2bgmhg2fg5fg14fhg2fhg29fg2fg6hg11hg36hfghgfg11heieg3hgfghgfg3hgfghflg4fghg4idg2jgbglag4fhgfhg5lgehgecg2hg2fh' +
    'g6hg23hg2fhfhg3dhg2hg2hg3hg4fghfhfg16fhfg7mgafg7hmg3fhg2deg4fg6fhfg3hfhfjdjgclg3hehg9fh2egfhfg16lg7cfg7lagakh2elbg2fhg4hg9hg3fghg18hgfg6fg9fig4heg3eig' +
    '4fhg13hg9fhg3egfigcig2hfghelcglg7fg4hejdfhghfg2hfgf2hg6hfg2hfhfghfghg2fg7hfhfg5hfg2hfhfglbgfghfghfiegfghg4ejhejg4fg9figfgfhamigehfifgfibikbg10hg7hg6fh' +
    'fejg2fgfh2fhfhfhfiefhfhg4fhg2fhgfhgfhg8fhejeifhg11heg5maiehfhg4fg8fghg2fhg8ehg6di2g2hbgmeghg2fhg2eig14hg4cjg5jckbg19hfdfig2lfg7fhfghfhf2ifhgfhehghg9cg' +
    '2hgihghg3bg5egkclg3fhghg18fhgfg2dgfheigejgdkhg5fhgheig2fg6cfg7khg4hg7hgif2giciaheg3lfg2ieg4fhg9mhgdgfhfghfeig3hfgfgh2gajdg3hg2hg2hghfhg2fieiefhlafgig5' +
    'hfhgfghfhg2fghg2djgd';

  const TILES = {

    /* Specks of four sizes, adrift like dust on water. They make way for the pointer. */
    speckle: [ORANGE, () => {
      const N = 560, rnd = python(7), R = [.03, .045, .06, .085], X = reals(N), Y = reals(N), r = reals(N), w = reals(N), ox = reals(N), oy = reals(N), vx = reals(N), vy = reals(N);
      const WAVES = [[1.5, .7, .19, .085], [-.6, 1.9, .15, .07], [2.3, -1.6, .23, .045]], C = reals(3 * N), S = reals(3 * N); let t = 0, awake = 0;      // kx, ky, speed and height of a stream function: the drift has no sources
      for (let i = 0; i < N; i++) {
        X[i] = -2.4 + 4.8 * rnd.unit(); Y[i] = 2.4 - 4.8 * rnd.unit(); const k = rnd.four(); r[i] = R[k] * DOT; w[i] = 15 - 2 * k;                        // the small ones are lighter
        WAVES.forEach(([kx, ky, , a], j) => { C[3 * i + j] = a * cos(kx * X[i] + ky * Y[i]); S[3 * i + j] = a * sin(kx * X[i] + ky * Y[i]); });
      }
      return (c, dt, p, lw, px) => {
        t += dt; awake = p.k ? 1.5 : awake - dt; const [[a1, b1, v1], [a2, b2, v2], [a3, b3, v3]] = WAVES, c1 = cos(v1 * t) - 1, c2 = cos(v2 * t) - 1, c3 = cos(v3 * t) - 1, s1 = sin(v1 * t), s2 = sin(v2 * t), s3 = sin(v3 * t);
        c.beginPath();
        for (let i = 0, q = 0; i < N; i++, q += 3) {
          const d1 = C[q] * c1 - S[q] * s1, d2 = C[q + 1] * c2 - S[q + 1] * s2, d3 = C[q + 2] * c3 - S[q + 2] * s3, e = 2.52 - r[i]; let x = b1 * d1 + b2 * d2 + b3 * d3, y = -a1 * d1 - a2 * d2 - a3 * d3;
          if (awake > 0) {
            if (p.k) { const dx = X[i] + x - p.x, dy = Y[i] + y - p.y, d2 = dx * dx + dy * dy + 1e-6; if (d2 < 6.25) { const d = sqrt(d2), push = (sqrt(d2 + .72 * p.k) - d) * smooth(1.25 - d / 2) / d; x += dx * push; y += dy * push; } }
            vx[i] += ((x - ox[i]) * w[i] - 1.5 * vx[i]) * w[i] * dt; vy[i] += ((y - oy[i]) * w[i] - 1.5 * vy[i]) * w[i] * dt; ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
          } else { ox[i] = x; oy[i] = y; vx[i] = vy[i] = 0; }
          dot(c, clamp(X[i] + ox[i], -e, e), clamp(Y[i] + oy[i], -e, e), r[i]);
        }
        c.fill(); return awake > 0 ? CALM : px / .04;
      };
    }],

    /* Five arms of dots on a turntable: one turn in twenty seconds, or along with the pointer. */
    spiral: [YELLOW, () => {
      const X = [], Y = [], R = [], on = [], disc = new Path2D(), FREE = TAU / 60; let a = 0, w = FREE;
      for (let arm = 0; arm < 5; arm++) for (let i = 0; i < 110; i++) {
        const b = arm * TAU / 5 + i * .082, r = .16 + i * .031, x = r * cos(b), y = -r * sin(b), s = (.026 + r * .014) * DOT;
        if (r < 2.42) dot(disc, x, y, s); else { X.push(x); Y.push(y); R.push(s); on.push(-1); }                        // these cross the margin as the table turns
      }
      return (c, dt, p, lw, px) => {
        const push = p.turn * p.k; w += (FREE + push - w) * ease(push ? 9 : 1.1, dt); a = (a + w * dt) % TAU; const C = cos(a), S = sin(a);
        c.beginPath();
        for (let i = 0; i < X.length; i++) {
          const x = X[i] * C - Y[i] * S, y = X[i] * S + Y[i] * C, inside = max(abs(x), abs(y)) < 2.44;
          on[i] = on[i] < 0 ? +inside : clamp(on[i] + (inside ? dt : -dt) * 4); if (on[i]) dot(c, x, y, R[i] * on[i]);
        }
        c.fill(); c.rotate(a); c.fill(disc); return px / (2.4 * abs(w));
      };
    }],

    /* Sixteen squares, each with its corners on the sides of the one around it. Turning one turns all inside it. */
    nested: [WHITE, () => {
      const q = reals(8), e = 2.05 * H / 2.3; let t = 0, wind = 0;
      return (c, dt, p, lw, px) => {
        t += dt; wind += (p.turn * p.k * .035 - wind * 1.1) * dt; q.set([-e, e, e, e, e, -e, -e, -e]);
        c.beginPath(); c.lineWidth = lw;
        for (let k = 0; k < 16; k++) {
          c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.lineTo(q[6], q[7]); c.closePath();
          const s = clamp(.10 + .034 * (sin(k * .4 - t * .17) - sin(k * .4)) - .055 * tanh(wind / .055), .035, .2), x = q[0], y = q[1];
          for (let i = 0; i < 6; i++) q[i] += (q[i + 2] - q[i]) * s; q[6] += (x - q[6]) * s; q[7] += (y - q[7]) * s;
        }
        c.stroke(); return abs(wind) > 4e-4 ? 0 : px / .06;
      };
    }],

    /* One dot per cell. Near the gaze a cell splits in four, and its parts in four again. */
    foveate: [PANEL, () => {
      const A = 4.8, N = 10, R = [.085, .058, .036, .0205], NEAR = [1.85, 1.12, .58], S = NEAR.map((_, l) => reals((N << l) ** 2)), rnd = dice(9); let gx = -.55, gy = .3, x = gx, y = gy, stay = 2.5, first = true;
      return (c, dt, p) => {
        stay -= dt; if (stay < 0) { stay = 3 + rnd() * 2.5; const a = rnd() * TAU, r = .5 + rnd() * .75; gx = r * cos(a); gy = r * sin(a); }      // it rests, looks elsewhere, rests
        const k = ease(p.k ? 7 : 3.2, dt), ox = x, oy = y; x += (mix(gx, p.x, p.k) - x) * k; y += (mix(gy, p.y, p.k) - y) * k; let busy = hypot(x - ox, y - oy) > 4e-4;
        for (let l = 0; l < 3; l++) {
          const n = N << l, a = A / n, s = S[l], d = first ? 1 : dt / .3, near = (NEAR[l] + .3 * a) ** 2;
          for (let j = 0, q = 0; j < n; j++) { const dy = (j + .5) * a - A / 2 - y; for (let i = 0; i < n; i++, q++) { const dx = (i + .5) * a - A / 2 - x, v = s[q]; if (dx * dx + dy * dy < near) { if (v < 1) { s[q] = min(1, v + d); busy = true; } } else if (v > 0) { s[q] = max(0, v - d); busy = true; } } }
        }
        first = false; c.beginPath();
        const put = (l, i, j, x, y, r) => {
          const s = l < 3 ? smooth(S[l][j * (N << l) + i]) : 0; if (!s) return dot(c, x, y, r);
          const e = A / (N << l) / 4 * s, q = mix(r, R[l + 1], s); for (let b = 0; b < 4; b++) put(l + 1, 2 * i + (b & 1), 2 * j + (b >> 1), x + (b & 1 ? e : -e), y + (b >> 1 ? e : -e), q);
        };
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) put(0, i, j, (i + .5) * A / N - A / 2, (j + .5) * A / N - A / 2, R[0]);
        c.fill(); return busy ? 0 : stay;
      };
    }],

    /* One face turning into another in eighteen steps. The steps travel inwards, the two faces stay. */
    morph: [WHITE, () => {
      const M = 216, STEPS = 17, lean = touch(4, 2.2, 6); let t = 0;
      const face = outline([[.08, -1], [-.18, -.97], [-.41, -.86], [-.56, -.67], [-.63, -.47], [-.655, -.33], [-.605, -.225], [-.67, -.10], [-.75, .01], [-.815, .09], [-.79, .15], [-.665, .165], [-.655, .215], [-.715, .28], [-.625, .325], [-.685, .39], [-.595, .455], [-.635, .56], [-.59, .68], [-.47, .75], [-.28, .755], [-.13, .79], [-.10, .90], [-.11, 1.01], [.2, 1.03], [.49, 1.01], [.48, .80], [.51, .60], [.62, .38], [.75, .10], [.785, -.2], [.72, -.52], [.53, -.80], [.31, -.95]], M);
      const A = face.map(([x, y]) => [x * 2.27 + .03, y * 2.27]); let B = face.map(([x, y]) => [.10 - x * .52, y * .52 - .26]).reverse(), far = 1e9, shift = 0;
      for (let k = 0; k < M; k++) { let d = 0; for (let i = 0; i < M; i += 4) d += hypot(A[i][0] - B[(i + k) % M][0], A[i][1] - B[(i + k) % M][1]); if (d < far) { far = d; shift = k; } }      // which point becomes which
      B = B.map((_, i) => B[(i + shift) % M]);
      return (c, dt, p, lw, px) => {
        t = (t + dt / 7) % 1; lean.move(p, dt); const lx = clamp(lean.x, -2, 2) * .16 * lean.k, ly = clamp(lean.y, -2, 2) * .16 * lean.k;
        c.beginPath(); c.lineWidth = lw; c.lineJoin = 'round';
        for (let k = -1; k <= STEPS; k++) {
          const u = k < 0 ? 0 : min(1, (k + t) / STEPS), v = 4 * u * (1 - u) + u;
          flow(c, M, i => { const a = A[i], b = B[i]; V[0] = a[0] + (b[0] - a[0]) * u + lx * v; V[1] = a[1] + (b[1] - a[1]) * u + ly * v; return V; }, true);
        }
        c.stroke(); return lean.k ? CALM : px / .03;
      };
    }],

    /* The track of something small that explores the tile. Its rules are those of animals grazing on the sea floor: keep off
       your own track, but keep close to it, and turn back before a dead end. Where it must cross an old track, it goes over. */
    trace: [ORANGE, () => {
      const G = 104, S = .045, N = 1450, LOOK = 12, near = new Int32Array(G * G).fill(-1e6), side = new Int32Array(G * G).fill(-1e6), way = new Uint8Array(G * G).fill(1), stack = new Int32Array(G * G);
      const X = reals(N), Y = reals(N), disc = []; let n = 1740, x = -0.5635, y = 1.6566, a = 1.34465, bend = 1.2, lately = -0.004, due = 0, sx = x, sy = y, hx = x, hy = y;
      const cell = v => clamp(((v + H) * (G / SIZE)) | 0, 0, G - 1), E0 = cell(-2.25), E1 = cell(2.25);
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j <= 25) disc.push([i, j, i * i + j * j <= 7.9]);

      function flood() {                                                                        // from which cells is there still a way to the end of the track?
        if (n < N) return; way.fill(0); let q = 0; const at = c => { if (!way[c] && n - near[c] > N - 30) { way[c] = 1; stack[q++] = c; } };
        const I = cell(X[n % N]), J = cell(Y[n % N]); for (let j = max(E0, J - 4); j <= min(E1, J + 4); j++) for (let i = max(E0, I - 4); i <= min(E1, I + 4); i++) at(j * G + i);
        while (q) { const c = stack[--q], i = c % G, j = (c / G) | 0; if (i > E0) at(c - 1); if (i < E1) at(c + 1); if (j > E0) at(c - G); if (j < E1) at(c + G); }
      }
      function step(p) {
        if (n % 6 === 0) flood();
        const roam = 2 * (sin(n * .019 + 6.29) + sin(n * .0071 + 4.69)); let best = 1e9, pick = 0;
        for (let q = -6; q <= 6; q++) {                                                         // thirteen ways to steer: which one costs least?
          const b = clamp(bend + q * 1.1, -6.5, 6.5); let u = x, v = y, d = a, cost = .012 * abs(q) + .03 * abs(b) + .05 * b * lately + .05 * abs(b - roam);
          for (let i = 1; i <= LOOK && cost < best + 6; i++) {
            d += b * .055; u += cos(d) * .055; v += sin(d) * .055; const w = 1.15 - i / LOOK, m = max(abs(u), abs(v)), k = cell(v) * G + cell(u), age = n - near[k], old = n - side[k];
            if (m > 2.25) cost += ((m - 2.25) * 10 + 1.2) * w; if (age > 9 && age < N) cost += 3 * w * (1.3 - age / N); else if (age >= N && !way[k]) cost += 1.6 * w; else if (old > 45 && old < N || m > 2.13) cost -= .4 * w;
          }
          if (p.k) { const dx = p.x - x, dy = p.y - y, l = sqrt(dx * dx + dy * dy) + .1; cost -= p.k * 1.5 * min(1, l) * (cos(d) * dx + sin(d) * dy) / l; }      // curious about the pointer
          if (cost < best) { best = cost; pick = q; }
        }
        go(pick);
      }
      function go(q) {
        bend = clamp(bend + q * 1.1, -6.5, 6.5); lately += (bend - lately) * S / .9; a += bend * S; x += cos(a) * S; y += sin(a) * S; sx += (x - sx) * .4; sy += (y - sy) * .4; hx += (sx - hx) * .4; hy += (sy - hy) * .4; X[n % N] = hx; Y[n % N] = hy; n++;      // the line follows the steps softly
        const I = cell(x), J = cell(y); for (const [i, j, close] of disc) if (I + i >= 0 && J + j >= 0 && I + i < G && J + j < G) { const k = (J + j) * G + I + i; side[k] = n; if (close) near[k] = n; }
      }
      for (const q of WALK.replace(/(.)(\d+)/g, (_, c, k) => c.repeat(k))) go(q.charCodeAt(0) - 103);        // the first round, as it once walked it

      /* The track from step i0 to i1 in short pieces, old ones first, each on a wider strip of paper, so that a later piece runs over an earlier one. */
      function ink(c, i0, i1, lw, tip) {
        const line = (a, b, last) => { c.beginPath(); a = max(i0, a - 1); flow(c, b - a + 1, i => { V[0] = X[(a + i) % N]; V[1] = Y[(a + i) % N]; return V; }); if (last) c.lineTo(tip[0], tip[1]); c.stroke(); };
        c.lineJoin = 'round'; for (let k = i0; k < i1; k += 58) { const e = min(i1, k + 58), last = tip && e === i1; c.strokeStyle = ORANGE[0]; c.lineWidth = .115; line(k, e, last); c.strokeStyle = ORANGE[1]; c.lineWidth = lw * 1.25; line(max(i0, k - 3), e, last); }
      }
      const film = document.createElement('canvas'), f = film.getContext('2d'); let from = 0, to = 0;      // the long middle of the track is kept as a picture
      return (c, dt, p, lw, px) => {
        due += dt * (.62 + .9 * p.k) / S; while (due > 1) { step(p); due--; } const w = c.canvas.width, i0 = max(0, n - N);
        if (film.width !== w || i0 > from) { film.width = film.height = w; f.setTransform(c.getTransform()); from = min(n - 1, i0 + 26); to = n - 1; ink(f, from, to, lw); }
        const l = (n - 2) % N, tip = [hx + (hx - X[l]) * due, hy + (hy - Y[l]) * due]; ink(c, i0, from + 1, lw); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(film, 0, 0); c.restore(); ink(c, max(i0, to - 2), n - 1, lw, tip);
        c.beginPath(); dot(c, tip[0], tip[1], .085); c.fillStyle = ORANGE[1]; c.fill(); return px / .62;
      };
    }],

    /* Rows of slots in a rack. They fill with light and drain again as work moves through, and under the pointer. */
    rack: [BLUE, () => {
      const NX = 14, NY = 10, PX = .29, PY = .46, W = .165, T = .30, N = NX * NY, lit = reals(N), goal = reals(N), rnd = dice(23), jobs = [], frame = new Path2D();
      const X = k => (k % NX - (NX - 1) / 2) * PX, Y = k => (floor(k / NX) - (NY - 1) / 2) * PY, slot = (c, k, h) => { const q = [X(k) - W / 2, Y(k) + T / 2 - h, W, h]; c.roundRect ? c.roundRect(...q, min(.05, h / 2)) : c.rect(...q); };
      for (let i = 0; i < 11; i++) { jobs.push({ at: floor(rnd() * N), left: .5 + rnd() * 6 }); lit[jobs[i].at] = 1; }
      for (let k = 0; k < N; k++) slot(frame, k, T); for (let j = 0; j < NY; j++) for (const s of [-1, 1]) dot(frame, s * 2.27, (j - (NY - 1) / 2) * PY, .045);
      return (c, dt, p, lw) => {
        let next = 9, busy = false; goal.fill(0); for (const j of jobs) { j.left -= dt; if (j.left < 0) { j.at = floor(rnd() * N); j.left = 2 + rnd() * 6; } goal[j.at] = 1; next = min(next, j.left); }
        c.beginPath();
        for (let k = 0; k < N; k++) {
          let g = goal[k]; if (p.k) { const dx = X(k) - p.x, dy = Y(k) - p.y, d = dx * dx + dy * dy; if (d < .8) g = max(g, p.k * smooth(1.6 - sqrt(d) / .55)); }
          if (g !== lit[k]) { lit[k] += (g - lit[k]) * ease(g > lit[k] ? 9 : 1.6, dt); if (abs(g - lit[k]) < .01) lit[k] = g; else busy = true; }
          if (lit[k]) slot(c, k, T * lit[k]);
        }
        c.fillStyle = '#ffe964'; c.fill(); c.lineWidth = lw; c.stroke(frame); return busy ? CALM : next;
      };
    }],

    /* Sensor waves, one with a burst. Its neighbours make room for it. */
    signal: [PANEL, () => {
      const N = 17, P = 120, GAP = 4.32 / (N - 1), WIDE = 4.72, HOME = 6, k = reals(N), at = reals(N), Q = 3 * P + 1, wave = [reals(Q), reals(Q), reals(Q), reals(Q)], bow = reals(Q), row = j => (j - (N - 1) / 2) * GAP; let t = 0; k[HOME] = 1; at[HOME] = .62;
      for (let i = 0; i < Q; i++) { const x = (i / (Q - 1) - .5) * WIDE; wave[0][i] = sin(4.6 * x); wave[1][i] = cos(4.6 * x); wave[2][i] = sin(11 * x); wave[3][i] = cos(11 * x); }
      const Z = Array.from({ length: N }, () => reals(Q));
      return (c, dt, p, lw, px) => {
        t += dt; const near = p.k > .15, mine = near ? clamp(round(p.y / GAP + (N - 1) / 2), 1, N - 2) : HOME; let swing = 0;
        for (let j = 0; j < N; j++) {                                                           // the burst jumps to the row under the pointer and rings out in the others
          if (j === mine) at[j] += ((near ? clamp(p.x, -2, 2) : .62 * cos(t * .07) + .3 * sin(t * .11)) - at[j]) * (k[j] < .05 ? 1 : ease(near ? 11 : 1.2, dt)); k[j] += ((j === mine) - k[j]) * ease(j === mine ? 5 : 2.6, dt); if (k[j] < .003) k[j] = 0; else if (j !== HOME) swing = 1;
          const a = j * .42 - t * .55, b = -j * 1.3 + t * .4, a1 = .06 * cos(a), a2 = .06 * sin(a), b1 = .02 * cos(b), b2 = .02 * sin(b), z = Z[j], y = row(j); for (let i = 0; i < Q; i += k[j] ? 1 : 3) z[i] = y + a1 * wave[0][i] + a2 * wave[1][i] + b1 * wave[2][i] + b2 * wave[3][i];
        }
        for (let q = 0; q < N; q++) if (k[q]) {
          for (let i = 0; i < Q; i++) { const x = (i / (Q - 1) - .5) * WIDE, u = (x - at[q]) / .72; bow[i] = u * u < 9 ? k[q] * exp(-u * u) : 0; if (bow[i]) Z[q][i] += .52 * bow[i] * sin(x * 24 - t * 1.3); }
          for (let j = 0; j < N; j++) if (j !== q) { const s = sign(j - q) * .46 * exp(-(abs(j - q) - 1) * GAP / .8), z = Z[j], e = k[j] ? 1 : 3; for (let i = 0; i < Q; i += e) z[i] += s * bow[i]; }
        }
        c.beginPath(); c.lineWidth = lw; c.lineJoin = 'round';
        for (let j = 0; j < N; j++) { const z = Z[j], e = k[j] ? 1 : 3; flow(c, (Q - 1) / e + 1, i => { V[0] = (i * e / (Q - 1) - .5) * WIDE; V[1] = z[i * e]; return V; }); }
        c.stroke(); return swing ? CALM : 1 / 32;
      };
    }],

    /* Height lines of a hilly country, every fourth one heavier. A new hill rises under the pointer. */
    contour: [YELLOW, () => {
      const E = 2.4, G = 56, n = G + 1, A = 2 * E / G, LEVELS = 18, LOW = -.38, RISE = .115, f = reals(n * n), ex = reals(n), X = reals(2 * n * n), Y = reals(2 * n * n), next = new Int16Array(2 * n * n).fill(-1), fed = new Uint8Array(2 * n * n), used = new Int16Array(2 * n * n), LX = reals(2 * n * n), LY = reals(2 * n * n), cells = Array.from({ length: LEVELS }, () => new Int16Array(G * G)), count = new Int16Array(LEVELS), hill = touch(4, 1.4, 6); let t = 0;
      const HILLS = [[-1.25, -1.05, 1, 1.25], [1.15, .55, 1.25, 1], [-.75, 1.55, .8, .85], [1.65, -1.65, .75, .72], [.1, -.3, -.55, .6], [-2.2, .7, .5, .8]];      // x, y, height, width
      const add = (x, y, h, s) => { for (let i = 0; i < n; i++) ex[i] = exp(-(((i * A - E - x) / s) ** 2)); for (let j = 0, q = 0; j < n; j++) { const v = h * exp(-(((j * A - E - y) / s) ** 2)); for (let i = 0; i < n; i++) f[q++] += ex[i] * v; } };
      const WAYS = ['', 'LT', 'TR', 'LR', 'RB', 'LTRB', 'TB', 'LB', 'BL', 'BT', 'TRBL', 'BR', 'RL', 'RT', 'TL', ''].map(s => [...s].map(e => 'TRBL'.indexOf(e))), OPEN = { 5: [1, 0, 3, 2], 10: [0, 3, 2, 1] };      // which edges of a cell a line joins, high ground on its left
      function sort() {                                                                         // through which cells does each line pass?
        count.fill(0);
        for (let j = 0, q = 0; j < G; j++, q++) for (let i = 0; i < G; i++, q++) {
          const a = f[q], b = f[q + 1], d = f[q + n], e = f[q + n + 1], lo = min(a, b, d, e), hi = max(a, b, d, e); for (let l = max(0, floor((lo - LOW) / RISE)); l < LEVELS && LOW + l * RISE < hi; l++) cells[l][count[l]++] = q;
        }
      }
      function level(l, light, heavy) {                                                         // marching squares, joined up into whole lines
        const v = LOW + l * RISE; let m = 0;
        for (let o = 0; o < count[l]; o++) {
          const q = cells[l][o], i = q % n, j = (q / n) | 0, a = f[q] - v, b = f[q + 1] - v, d = f[q + n] - v, e = f[q + n + 1] - v, k = (a > 0) | (b > 0) << 1 | (e > 0) << 2 | (d > 0) << 3; if (k === 0 || k === 15) continue;
          const w = (k === 5 || k === 10) && a + b + d + e > 0 ? OPEN[k] : WAYS[k];
          for (let s = 0; s < w.length; s += 2) {
            let u = 0; for (let z = s; z < s + 2; z++) {
              const g = w[z], h = g === 0 ? q : g === 2 ? q + n : n * n + q + (g === 1);
              if (g === 0) { X[h] = (i + a / (a - b)) * A - E; Y[h] = j * A - E; } else if (g === 2) { X[h] = (i + d / (d - e)) * A - E; Y[h] = (j + 1) * A - E; } else if (g === 3) { X[h] = i * A - E; Y[h] = (j + a / (a - d)) * A - E; } else { X[h] = (i + 1) * A - E; Y[h] = (j + b / (b - e)) * A - E; }
              if (z === s) used[m++] = u = h; else { next[u] = h; fed[h] = 1; }
            }
          }
        }
        for (let closed = 0; closed < 2; closed++) for (let i = 0; i < m; i++) {                // first the lines that end at the edge, then the rings
          const s = used[i]; if (next[s] < 0 || !closed && fed[s]) continue; let k = 0;
          for (let z = s; z >= 0;) { const u = next[z]; if (!k || u < 0 || (X[z] - LX[k - 1]) ** 2 + (Y[z] - LY[k - 1]) ** 2 > A * A / 5) { LX[k] = X[z]; LY[k++] = Y[z]; } next[z] = -1; z = u === s ? -1 : u; }      // points that lie too close would make corners
          if (k > 6 || !closed && k > 2) flow(closed && k < 22 ? light : heavy, k, i => { V[0] = LX[i]; V[1] = LY[i]; return V; }, closed);      // the smallest rings stay thin
        }
        fed.fill(0);
      }
      return (c, dt, p, lw, px) => {
        t += dt; hill.move(p, dt); f.fill(0); HILLS.forEach(([x, y, h, s], i) => add(x + .35 * (sin(t * .11 + i * 2) - sin(i * 2)), y + .35 * (cos(t * .09 + i * 3) - cos(i * 3)), h, s)); if (hill.k) add(hill.x, hill.y, 1.1 * hill.k, .62);
        const light = new Path2D(), heavy = new Path2D(); sort(); for (let l = 0; l < LEVELS; l++) level(l, light, l % 4 === 2 ? heavy : light);
        c.lineWidth = lw; c.stroke(light); c.lineWidth = lw * 2; c.stroke(heavy); return hill.k ? CALM : px / .06;
      };
    }],

    /* Quarter arcs on square cells. Now and then a cell makes a quarter turn, and all paths through it change. */
    truchet: [BLUE, () => {
      const N = 8, A = 4.8 / N, rnd = dice(3), a = reals(N * N), goal = reals(N * N), v = reals(N * N); let wait = 1.2, last = -1;
      for (let i = 0; i < N * N; i++) a[i] = goal[i] = rnd() < .5 ? 0 : PI / 2;
      return (c, dt, p, lw) => {
        wait -= dt; if (wait < 0) { goal[floor(rnd() * N * N)] += PI / 2; wait = 1.2 + rnd() * 1.8; }
        const i = floor((p.x + 2.4) / A), j = floor((p.y + 2.4) / A), under = p.k > .5 && i >= 0 && j >= 0 && i < N && j < N ? j * N + i : -1; if (under !== last && under >= 0) goal[under] += PI / 2; last = under;
        let busy = false; c.lineWidth = lw; c.beginPath();
        for (let q = 0; q < N * N; q++) {
          if (goal[q] !== a[q]) { v[q] += ((goal[q] - a[q]) * 70 - 12 * v[q]) * dt; a[q] += v[q] * dt; if (abs(goal[q] - a[q]) < .002 && abs(v[q]) < .02) { a[q] = goal[q] %= PI; v[q] = 0; } else busy = true; }
          const x = (q % N - (N - 1) / 2) * A, y = (floor(q / N) - (N - 1) / 2) * A, C = cos(a[q]), S = sin(a[q]);
          for (let s = -1; s < 2; s += 2) { const cx = x + s * (C - S) * A / 2, cy = y + s * (C + S) * A / 2, b = a[q] + (s > 0 ? PI : 0); for (let r = .32 * A; r < .7 * A; r += .18 * A) { c.moveTo(cx - s * C * r, cy - s * S * r); c.arc(cx, cy, r, b, b + PI / 2); } }
        }
        c.stroke(); return busy ? 0 : wait;
      };
    }],

    /* Bands going over and under each other. The cloth breathes, and gives way under the pointer. */
    weave: [ORANGE, () => {
      const N = 7, P = .672, W = .49, GAP = .035, END = (N - 1) / 2 * P + W / 2, finger = touch(5, 2, 8), SWAY = .045, band = i => (i - (N - 1) / 2) * P, runs = []; let t = 0;
      for (let i = 0; i < N; i++) for (let s = 0; s < 4; s++) for (let across = 0; across < 2; across++) for (let j = -1; j < N; j++) if ((i + j + across + 9) % 2) {                 // it dives under band j and comes up again before band j + 2
        const u = band(i) + (s / 3 - .5) * W, a = max(-END, band(j) + W / 2 + GAP), b = min(END, band(j + 2) - W / 2 - GAP); if (b - a > .1) runs.push(Array.from({ length: 7 }, (_, m) => { const v = a + (b - a) * m / 6; return across ? [v, u] : [u, v]; }));
      }
      return (c, dt, p, lw, px) => {
        t += dt; finger.move(p, dt); const push = finger.k * .48; c.beginPath(); c.lineWidth = lw;
        for (const run of runs) for (let m = 0; m < 7; m++) {
          const [x, y] = run[m]; let X = x + SWAY * (sin(y * 1.3 + t * .4) - sin(y * 1.3)), Y = y + SWAY * (sin(x * 1.2 - t * .33) - sin(x * 1.2));
          if (push) { const dx = X - finger.x, dy = Y - finger.y, d = dx * dx + dy * dy; if (d < 5) { const g = push * exp(-d / .8); X += dx * g; Y += dy * g; } }
          m ? c.lineTo(X, Y) : c.moveTo(X, Y);
        }
        c.stroke(); return finger.k ? CALM : px / .02;
      };
    }],

    /* Two sets of rings under a lens. Where they cross, a third pattern appears that nobody drew. */
    rings: [WHITE, () => {
      const finger = touch(5, 1.6, 5); let t = 0;
      return (c, dt, p, lw) => {
        t += dt; finger.move(p, dt); const x = mix(.36 * cos(t * .1), clamp(finger.x * .45, -.9, .9), finger.k), y = mix(.36 * sin(t * .1), clamp(finger.y * .45, -.9, .9), finger.k);
        c.save(); c.beginPath(); dot(c, 0, 0, 2.3); c.lineWidth = lw * 1.3; c.stroke(); c.clip(); c.lineWidth = lw; c.beginPath(); for (let i = 1; i <= 21; i++) { dot(c, -x, -y, i * .15); dot(c, x, y, i * .15); } c.stroke(); c.restore(); return finger.k ? CALM : 1 / 30;
      };
    }],
  };


  /* ---------- One clock for all ---------- */

  const live = new Set(), still = matchMedia('(prefers-reduced-motion: reduce)'), at = { x: 0, y: 0, on: false }; let raf = 0, last = 0, held = false;

  function loop(now) {
    raf = 0; const dt = last ? min(.05, (now - last) / 1000) : 0, start = performance.now(); last = now;
    for (const t of live) t.frame(dt, performance.now() - start > .8);
    wake();
  }
  function wake() {
    if (raf) return;
    if (live.size && !document.hidden && !still.matches && !held) raf = requestAnimationFrame(loop); else last = 0;
  }

  class Tile {
    constructor(canvas) {
      const [colours, make] = TILES[canvas.dataset.tile]; this.tempo = TEMPO[canvas.dataset.tile]; this.canvas = canvas; this.c = canvas.getContext('2d', { alpha: false }); [this.paper, this.marks] = colours; this.draw = make();
      this.p = { x: 0, y: 0, k: 0, turn: 0 }; this.old = null; this.scale = this.waited = this.good = 0;
      if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-hidden', 'true');
    }
    size(w) { if (w && w !== this.canvas.width) { this.canvas.width = this.canvas.height = w; this.scale = w / SIZE; this.paint(0); } }
    frame(dt, late) {                                 // late: this frame has already cost enough, so whoever nobody touches lets it pass
      this.waited += dt; if (at.on || this.spot?.on || this.p.k) this.feel(dt); const k = this.p.k, held = k > .15;
      if (held || this.waited >= min(this.good, k ? CALM : 9) + (late ? .03 : -.004)) { this.paint(min(this.waited, k ? .05 : 9)); this.waited = 0; return true; }
    }
    feel(dt) {
      const p = this.p; let near = 0;
      if (this.spot ? this.spot.on : at.on) { const r = this.spot ? 0 : this.canvas.getBoundingClientRect(), x = r ? (at.x - r.left) / r.width * SIZE - H : this.spot.x, y = r ? (at.y - r.top) / r.height * SIZE - H : this.spot.y; near = 1 - smooth(hypot(max(abs(x) - H, 0), max(abs(y) - H, 0)) / REACH); if (near) { p.x = x; p.y = y; } }
      const o = this.old, w = near && o && dt ? clamp((p.x * (p.y - o.y) - p.y * (p.x - o.x)) / dt / (p.x * p.x + p.y * p.y + .3), -14, 14) : 0;
      p.turn += (w - p.turn) * ease(18, dt); if (abs(p.turn) < .01) p.turn = 0; this.old = near ? { x: p.x, y: p.y } : null;
      p.k += (near - p.k) * ease(near > p.k ? 9 : 4, dt); if (p.k < .01) p.k = 0;
    }
    paint(dt) {
      const c = this.c, s = this.scale; if (!s) return;
      c.setTransform(s, 0, 0, s, H * s, H * s); c.fillStyle = this.paper; c.fillRect(-H, -H, SIZE, SIZE); c.fillStyle = c.strokeStyle = this.marks;
      const T = mix(this.tempo, 1, this.p.k); this.good = this.draw(c, dt * T, this.p, max(LINE, .75 / s), STEP / s) / T;
    }
  }

  const known = new Map();
  const sizes = new ResizeObserver(es => { for (const e of es) { const w = e.contentRect.width * devicePixelRatio, px = e.devicePixelContentBoxSize?.[0].inlineSize; known.get(e.target)?.size(abs(px - w) < 1 ? px : round(w)); } });      // the exact number of pixels, where the browser knows it
  const seen = new IntersectionObserver(es => { for (const e of es) { const t = known.get(e.target); if (t) e.isIntersecting ? live.add(t) : live.delete(t); } wake(); });

  const move = e => { at.x = e.clientX; at.y = e.clientY; at.on = true; };
  addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', move, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') at.on = false; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { at.on = false; });
  document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake); addEventListener('hold', e => { held = e.detail; wake(); });
  (function watch() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { for (const el of known.keys()) { sizes.unobserve(el); sizes.observe(el); } watch(); }, { once: true }); })();      // the window moves to another screen

  window.Tiles = {
    names: Object.keys(TILES),
    /* A tile without a place on the page: the opening lays it on its sheet of paper. Whoever asked for it moves it on, frame(dt), and says where the pointer is on it: spot = { x, y, on }, in cm from its middle. */
    loose(name) { const el = document.createElement('canvas'); el.dataset.tile = name; const t = new Tile(el); t.spot = { x: 0, y: 0, on: false }; return t; },
    mount(root = document) { for (const el of root.querySelectorAll('canvas[data-tile]')) if (TILES[el.dataset.tile] && !known.has(el)) { known.set(el, new Tile(el)); sizes.observe(el); seen.observe(el); } },
  };
})();
