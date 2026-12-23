/* The watch runs, three laps are won.
   The orange hand goes round in small ticks, five a second, and leaves an orange cell on the dial with every one of them. At each lap the pusher on the side is clicked, a flag stays on the dial, and one
   medal after the other answers: orange spreads from its middle, its pattern comes to life (dots stream outward, squares wind up and open like an iris, rings run outward like waves) and it swings on its
   ribbon. After the third lap the crown stops the hand, and all three medals celebrate once more. Pressed again it sends the hand back to zero, and everything is wound back with it: cells, flags, and the
   medals one by one as the hand passes their laps. A breath, a last click, and a new run starts.                                                                                                       */
export default {
  pad: [.4, .3, .9, .4],

  play(s) {
    const { c, marks, mix, clamp } = s, { PI, sin, cos, abs, exp, log, floor, min, max } = Math, TAU = 2 * PI, RAD = PI / 180, Q = marks.q, EDGE = Q - .006, THIN = .0185, TICK = .2, START = 131;
    const [CX, CY] = marks.dial, clock = a => PI / 2 + marks.tilt - a * RAD, at = (r, a) => [CX + r * marks.k * cos(a), CY + r * marks.k * sin(a)];      // the angle of a place on the dial, a in degrees clockwise from twelve; a point r cm from its middle

    /* ---------- the watch ---------- */
    const TICKING = [7000, 64], hand = s.spring(START, ...TICKING), knock = [s.spring(0, 1500, 46), s.spring(0, 1500, 46)];                              // the hand in degrees clockwise from twelve; how far the case is knocked aside
    const side = { x: 0, a: 45 * RAD + marks.tilt, top: 5.15, fan: [[-.36, -26], [0, 0], [.36, 26]], long: .46 }, crown = { x: 0, a: 90 * RAD + marks.tilt, top: 6.40, fan: [[-.50, -48], [-.20, -14], [.20, 14], [.50, 48]], long: .30 };      // the pushers: how far in, their direction, their outer end, the strokes of a click (place, slant)
    const trail = [], flags = [], clicks = []; let n = Math.ceil(START / 6), speed = 0;                                                                  // cells the hand has passed: { t: its tick, lap }; laps: { t, k: how big }; the tick it stands on; how fast it flies back
    const cells = Array.from({ length: 60 }, (_, i) => {             // from tick i to tick i + 1, clear of the lines and of the dark marks
      const r0 = 3.177, r1 = 3.413, near = t => t % 60 === 0 ? [.135 / 3.17, .205 / 3.42] : t % 5 === 0 ? [.056 / 3.17, .056 / 3.42] : [.007 / 3.17, .007 / 3.42], [a0, a1] = near(i), [b0, b1] = near(i + 1), p = new Path2D(), k = marks.k;
      p.arc(CX, CY, r0 * k, clock(6 * i) - a0, clock(6 * i + 6) + b0, true); p.arc(CX, CY, r1 * k, clock(6 * i + 6) + b1, clock(6 * i) - a1); p.closePath(); return p;
    });
    function* press(p, deep) {
      yield* s.tween(.045, k => p.x = deep * k, s.out); knock[0].v -= 3.2 * cos(p.a); knock[1].v -= 3.2 * sin(p.a); const q = { p, k: 0 }; clicks.push(q); s.run(function* () { yield* s.tween(.26, k => q.k = k, s.out); clicks.splice(clicks.indexOf(q), 1); });
      yield* s.wait(.075); yield* s.tween(.17, k => p.x = deep * (1 - k), s.back); p.x = 0;
    }

    /* ---------- the medals ---------- */
    const medals = marks.medals.map((m, i) => ({ ...m, i, swing: s.spring(0, 34, 2.3), lit: 0, waves: [], spin: 0, flow: 0, wind: 0, vs: 0, vf: 0 })), CALM = [[-9, .5], [-7, 0], [0, .32]], BURST = [[-230, 19], [-120, 0], [0, 9]];      // lit: how far the orange reaches; waves: blue rings on their way through it; speeds of turning and of flowing

    /* nine arms of dots; u counts them along an arm, so u + 1 is the place of the next one */
    const A = .066 / 2.45, B = .078 / 2.45 / Q, rad = u => (.20 + A / B) * (1 + B) ** u - A / B, OUT = floor(log((Q - .10 + A / B) / (.20 + A / B)) / log(1 + B)) + 1;
    function spiral(m) {
      const [x, y] = m.at, p = new Path2D(), f = m.flow - floor(m.flow), twist = 128 * cos(m.wind); if (m.lit > 0) s.inside(won(m), () => s.put('gold'));
      for (let i = -1; i < OUT; i++) {
        const u = i + f, r = rad(u); let size = (.020 + .044 * r / Q) * min(1, u + 1, OUT - u); for (const w of m.waves) size *= 1 + .7 * exp(-(((r - w) / .26) ** 2)); if (size < .002) continue;
        for (let j = 0; j < 9; j++) { const a = m.turn + (m.spin + 40 * j + twist * log(r / .20)) * RAD, X = x + r * m.k * cos(a), Y = y + r * m.k * sin(a); p.moveTo(X + size, Y); p.arc(X, Y, size, 0, TAU); }
      }
      c.fillStyle = s.tint('white'); c.fill(p);
    }

    /* seventeen squares, each one standing with its corners on the sides of the one before */
    function iris(m) {
      const [x, y] = m.at, d = 8 * cos(m.wind) * RAD, q = 1 / (cos(d) + sin(abs(d))), p = new Path2D(); let h = (Q - .06) * m.k, a = m.turn + (45 + m.spin) * RAD;
      for (let i = 0; i < 17; i++) { for (let j = 0; j < 4; j++) { const X = x + h * cos(a + j * PI / 2), Y = y + h * sin(a + j * PI / 2); j ? p.lineTo(X, Y) : p.moveTo(X, Y); } p.closePath(); h *= q; a += d; }
      if (m.lit > 0) s.inside(won(m), () => { c.fillStyle = s.tint('accent'); c.fill(p, 'evenodd'); }); c.lineJoin = 'miter'; s.line(p, mix(.013, .024, m.lit / Q)); c.lineJoin = 'round';
    }

    /* rings that are born in the middle and grow; every second gap is filled */
    const ring = u => .05 + .05 * 1.135 / .135 * (1.135 ** u - 1);
    function rings(m) {
      const [x, y] = m.at, k = m.k, f = m.flow - 2 * floor(m.flow / 2), p = new Path2D(), fill = new Path2D();
      for (let i = -3; i < 15; i++) {
        const u = i + f, r = u > -1 ? ring(u) : 0; if (r < .004 || r > EDGE) continue; p.moveTo(x + r * k, y); p.arc(x, y, r * k, 0, TAU);
        if (i & 1 && u > 1) { const e = min(EDGE, r + (ring(u + 1) - r) * min(1, (u - 1) / 2)); fill.moveTo(x + e * k, y); fill.arc(x, y, e * k, 0, TAU); fill.moveTo(x + r * k, y); fill.arc(x, y, r * k, 0, TAU, true); }
      }
      c.fillStyle = s.tint('light'); c.fill(fill); if (m.lit > 0) s.inside(won(m), () => { c.fillStyle = s.tint('accent'); c.fill(fill); }); s.line(p, mix(THIN, .024, m.lit / Q)); if (m.lit) s.line(s.circle(x, y, Q * k), THIN);
    }
    const art = [spiral, iris, rings];

    /* where a medal is orange, and the edges of that */
    const strip = (m, w) => [clamp(w - .21, 0, m.lit), clamp(w + .21, 0, m.lit)];
    function won(m) { const [x, y] = m.at, k = m.k, p = s.circle(x, y, min(m.lit, EDGE) * k); for (const w of m.waves) { const [a, b] = strip(m, w); if (b > a) { p.moveTo(x + b * k, y); p.arc(x, y, b * k, 0, TAU, true); p.moveTo(x + a * k, y); p.arc(x, y, a * k, 0, TAU); } } return p; }
    function edges(m) { if (!m.lit) return; const l = [m.lit]; for (const w of m.waves) l.push(...strip(m, w)); for (const r of l) if (r > .02 && r < EDGE) s.line(s.circle(...m.at, r * m.k)); }

    const burst = (m, k = 1) => { [m.vs, m.vf] = BURST[m.i].map(v => v * k); }, nudge = (i, v) => medals.forEach((m, j) => { m.swing.v += v * [1, .22, .06][abs(i - j)]; });      // neighbours that touch swing a little, too
    function* wind(m, half, d, ease = s.out) { const w = m.wind; yield* s.tween(d, k => m.wind = w + PI * half * k, ease); }
    function* wave(m, d) { const i = m.waves.push(-.3) - 1, w = [-.3]; m.waves[i] = w[0]; yield* s.tween(d, k => { m.waves[i] = mix(-.3, Q + .3, k); }, s.linear); }
    function* win(m) { burst(m); nudge(m.i, .36); if (m.i === 1) s.run(wind(m, 3, 2.4)); yield* s.tween(.55, k => m.lit = Q * k, s.out); }
    function* cheer(m) { yield* s.wait(.10 + .13 * m.i); burst(m, .9); nudge(m.i, .24); s.run(m.i ? wind(m, 2, 1.7) : wind(m, 1, 1.1, s.inout)); yield* s.all(wave(m, .85), function* () { yield* s.wait(.30); yield* wave(m, .85); }); m.waves.length = 0; }
    function* lose(m) { burst(m, -1.1); if (m.i < 2) s.run(wind(m, -1, .6)); const l = m.lit; yield* s.tween(.26, k => m.lit = l * (1 - k), s.inout); m.lit = 0; }

    /* ---------- one run after the other ---------- */
    function* go(laps, stop) {                                       // laps: after how many ticks the side is clicked
      let next = s.t, l = 0; const t0 = n; [hand.k, hand.d] = TICKING;
      while (n < t0 + stop) {
        hand.to = 6 * (n + 1); trail.push({ t: n++, lap: l }); if (n - t0 === laps[l]) { const f = { t: n, k: 0, m: medals[l++] }; flags.push(f); s.run(press(side, .26)); s.run(win(f.m)); s.run(s.tween(.3, k => f.k = k, s.back)); }
        next += TICK; while (s.t < next) yield;
      }
    }
    function* rewind() {
      const from = hand.x; let old = from;
      yield* s.tween(.56, k => { hand.set(from * (1 - k)); speed = old - hand.x; old = hand.x; while (trail.length && 6 * trail.at(-1).t + 3 > hand.x) trail.pop(); for (const f of flags) if (f.m && 6 * f.t > hand.x) { s.run(lose(f.m)); f.m = null; s.run(function* () { yield* s.tween(.12, k => f.k = 1 - k); flags.splice(flags.indexOf(f), 1); }); } }, x => x * x * (1.75 - .75 * x));
      trail.length = n = speed = 0; hand.set(0); hand.k = 1500; hand.d = 21; hand.v = -780;
    }
    s.run(function* () {
      yield* s.wait(.5); let laps = [3, 18, 33];
      for (;;) {
        yield* go(laps, laps[2] + 6); s.run(press(crown, .30)); for (const m of medals) s.run(cheer(m)); yield* s.wait(1.9);
        s.run(press(crown, .30)); yield* s.wait(.05); yield* rewind(); yield* s.wait(.95); s.run(press(crown, .30)); yield* s.wait(.05);
        laps = [15, 30, 45].map(v => v + floor(s.rnd(-1, 3)));
      }
    });

    /* ---------- one picture ---------- */
    return () => {
      const dt = s.dt, X = knock[0].x, Y = knock[1].x, turn = -(hand.x - START) * RAD, e = exp(-1.15 * dt);
      for (const m of medals) { const [vs, vf] = CALM[m.i]; m.vs = vs + (m.vs - vs) * e; m.vf = vf + (m.vf - vf) * e; m.spin += m.vs * dt; m.flow += m.vf * dt; }

      s.put('cord'); for (const [name, p] of [['side', side], ['button', crown]]) s.put(name, X - p.x * cos(p.a), Y - p.x * sin(p.a)); s.put('watch', X, Y);
      c.save(); c.translate(X, Y); for (const q of trail) if (6 * q.t + 3 < hand.x) { c.fillStyle = s.tint('accent', q.lap % 2); c.fill(cells[q.t % 60]); }
      for (const f of flags) if (f.k > .02) { const a = clock(6 * f.t), [x, y] = at(2.66, a), p = new Path2D(), d = .17 * f.k; for (const [u, v] of [[1.1, 0], [-.9, .95], [-.9, -.95]]) p.lineTo(x + d * (u * cos(a) - v * sin(a)), y + d * (u * sin(a) + v * cos(a))); p.closePath(); s.shape(p, 'accent', .028); }
      if (speed > 3) for (const [r, k] of [[3.0, 1], [2.45, .8], [1.9, .6], [1.35, .45]]) { const a = clock(hand.x), p = new Path2D(); p.arc(CX, CY, r, a - .05, a - .05 - min(1.3, speed * k * .09), true); s.line(p, .034, '#ff8a45'); }
      s.put('minute', 0, 0, .4 * turn); s.put('minutehub'); s.put('second', 0, 0, turn); s.put('hub'); c.restore();
      for (const { p, k } of clicks) { const q = new Path2D(), [x, y] = at(p.top - .26, p.a); for (const [u, f] of p.fan) { const a = p.a - f * RAD, r0 = .20 + p.long * k * .9, r1 = r0 + p.long * (1 - k), X = x + u * sin(p.a), Y = y - u * cos(p.a); q.moveTo(X + r0 * cos(a), Y + r0 * sin(a)); q.lineTo(X + r1 * cos(a), Y + r1 * sin(a)); } s.line(q, .05 * min(1, 3 * (1 - k))); }

      for (const m of medals) { s.put('medal' + m.i, 0, 0, m.swing.x); c.save(); c.translate(...m.fold); c.rotate(m.swing.x); c.translate(-m.fold[0], -m.fold[1]); art[m.i](m); edges(m); c.restore(); }
    };
  },
};
