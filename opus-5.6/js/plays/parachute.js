/* A parachute that breathes, and the agents that come down its lines.
   The wind comes in gusts. Before each one the cloth goes slack: the canopy sinks in, its hem flutters, the lines hang loose. Then it fills from the crown down to the hem, the lines snap tight,
   and one after the other everything below is pulled along: upper comb, lower comb, links, risers, container, and last of all the leg loops, their loose ends and the orange handle. After that it swings out.
   Every gust shakes a handful of agents out of the vent. Each has a seam and a line of its own. At the upper comb they have to wait: it lets one go when nobody else is on that riser and a slot
   in the container is reserved for it, so no two ever meet. Down in the container the agent fills its slot; the slot empties while it works, and is free again for the next.             */
export default {
  pad: [1.6, 1.4, 1.6, 1],

  play(s) {
    const { c, marks, mix, clamp } = s, { sin, cos, atan2, hypot, abs, min, max, floor, ceil, sqrt, exp, PI } = Math, TAU = 2 * PI;
    const [CW, CH, YS, CB, N] = marks.dome, [X1, Y1, X2, Y2, ...fan] = marks.fan, LINK = fan.slice(0, 4), YL = fan[4], M = N + 1, HEM = 3.1, YOKE = -5.09, Z = 336 / (336 - .62);      // N gores, M lines; HEM: the point the canopy turns around, YOKE: the same for the container
    const soft = x => (x = clamp(x), x * x * (3 - 2 * x)), all = f => Array.from({ length: M }, (_, i) => f(i, -1 + 2 * i / N));
    const dome = (u, a) => { const r = sqrt(max(0, 1 - u * u)), q = sin(a), p = cos(a), k = 336 / (336 - .35 - 1.25 * (.90 * q * r + .42 * p)); return [CW * q * u * k, (YS + CH * p - (CB * q + .10 * exp(-((a / .35) ** 2))) * r) * k]; };      // a place on the canopy as it lies in the still picture: u = -1 .. 1 across, a = angle from the crown

    /* ---------- everything that swings ---------- */
    const spring = (k, d) => ({ x: 0, v: 0, to: 0, k, d }), go = (q, h) => { q.v += ((q.to - q.x) * q.k - q.v * q.d) * h; q.x += q.v * h; };
    const air = spring(64, 8.5), fill = [0, 1, 2, 3, 4, 5].map(() => spring(640, 33)), lift = spring(44, 7.5), push = spring(9, 3.4), lean = spring(60, 8), tilt = spring(50, 8), swing = { x: 0, v: 0 };      // how full; the same for six rings, crown to hem; canopy up, sideways, crown ahead of the hem; its tilt; the pendulum
    const bend = [spring(190, 17), spring(190, 16), spring(170, 13), spring(90, 7.5)], sink = [spring(170, 15), spring(160, 14), spring(150, 13), spring(120, 10)];      // the same angle and the same rise, arriving later and later further down
    const flap = [spring(130, 7), spring(130, 7), spring(110, 6)], loop = [spring(70, 5.5), spring(70, 5.5)], tail = [spring(46, 4), spring(46, 4)], grip = spring(52, 3.6), hem = Array.from({ length: N }, () => spring(330, 10));
    const front = { x: 99, way: 1, p: 0 }, hum = { t: 9, a: 0 };      // the gust, running along the hem; the lines, trembling after they have snapped tight

    function live(dt) {
      const n = max(1, ceil(dt * 240)), h = dt / n, slack = clamp(-air.x * .9);
      for (let j = 0; j < N; j++) { const q = (front.way > 0 ? j : N - 1 - j) - front.x; hem[j].to = (.026 + .075 * slack) * sin(s.t * 8.4 - j * .95 * front.way) + front.p * (.26 * exp(-((q / 1.8) ** 2)) - .13 * exp(-(((q + 3.8) / 2) ** 2))); } front.x += dt * 24; hum.t += dt;
      for (let i = 0; i < n; i++) {
        go(air, h); fill.forEach((q, j) => { q.to = j ? fill[j - 1].x : air.x; go(q, h); }); lift.to = .42 * air.x; go(lift, h); const v = push.v; go(push, h);
        swing.v += (-3.7 * sin(swing.x) - .34 * swing.v - .105 * (push.v - v) / h) * h; swing.x += swing.v * h; tilt.to = .85 * swing.x - .035 * push.x; go(tilt, h); lean.to = .16 * push.v; go(lean, h);
        bend.forEach((q, j) => { q.to = j ? bend[j - 1].x : swing.x; go(q, h); }); sink.forEach((q, j) => { q.to = j ? sink[j - 1].x : .62 * lift.x; go(q, h); });
        const up = sink[3].v, turn = bend[3].v; flap[0].to = -.11 * up + .10 * turn; flap[1].to = -.11 * up - .10 * turn; flap[2].to = -.16 * turn; for (const q of flap) go(q, h); loop[0].to = -.10 * up + .13 * turn; loop[1].to = -.10 * up - .13 * turn; for (const q of loop) go(q, h);
        tail[0].to = tail[1].to = -.75 * bend[3].x - .30 * turn; for (const q of tail) go(q, h); grip.to = -.9 * bend[3].x - .55 * up - .5 * turn; go(grip, h); for (const q of hem) go(q, h);
      }
    }

    /* ---------- the shape of the canopy ----------
       A place in the still picture -> where it is now. Rows first: each ring is as wide and as tall as it is full. Then the hem, which every gore moves by itself. */
    const TOP = 7.45, LOW = 2.55, ring = y => { const q = clamp((TOP - y) / (TOP - LOW)) * 5, i = min(4, floor(q)), t = q - i, b = fill[i].x, e = fill[i + 1].x, a = i ? fill[i - 1].x : 2 * b - e, d = i < 4 ? fill[i + 2].x : 2 * e - b; return b + .5 * t * (e - a + t * (2 * a - 5 * b + 4 * e - d + t * (3 * (b - e) + d - a))); };
    const HIGH = new Float64Array(26); function stretch() { HIGH[0] = 0; for (let i = 1; i < 26; i++) { const y = LOW + (i - .5) * .2; HIGH[i] = HIGH[i - 1] + .2 * .075 * ring(y); } const o = high(HEM); for (let i = 0; i < 26; i++) HIGH[i] -= o; }
    const high = y => { const q = clamp((y - LOW) / .2, 0, 24.999), i = floor(q); return HIGH[i] + (HIGH[i + 1] - HIGH[i]) * (q - i); };
    let tc = 1, ts = 0; const place = (x, y) => { const h = clamp((y - LOW) / (TOP - LOW)), X = x * (1 + .088 * ring(y) * (1 - .7 * h ** 1.4)) + lean.x * h ** 1.5, Y = y + high(y) - HEM; return [push.x + X * tc - Y * ts, HEM + lift.x + X * ts + Y * tc]; };
    const zone = deg => { const a = deg * PI / 180, y = YS + CH * cos(a), h = CB * sin(a), w = CW * sin(a) * Z; return { w, at: x => { const u = min(1, abs(x) / w); return y - h * sqrt(1 - u * u); }, wide: Y => Y >= y ? 9 : w * sqrt(max(0, 1 - ((y - Y) / h) ** 2)), low: y - h }; }, UPPER = zone(62.5), TIERS = [[UPPER, zone(70), 0, .13, 3], [zone(70), zone(78), .13, .40, 4], [zone(78), null, .40, 1, 5]];      // above UPPER (just under the seam over the orange panels) rows, below it columns, in three tiers: from, to, how much of the hem's movement arrives there, columns per gore
    const CX = q => CW * (-1 + 2 * q / N) * Z, foot = (x, t) => { const u = clamp(x / (CW * Z), -1, 1); return (YS - CB * sqrt(1 - u * u) + .175 * 4 * t * (1 - t)) * 1.0035; };      // the hem: x of a place on it, and its height
    const seam = i => .32 * ((hem[max(0, i - 1)].x + hem[min(N - 1, i)].x) / 2), puff = x => x > 0 ? .21 * Math.tanh(x / .21) : .13 * Math.tanh(x / .13), rise = (i, t) => mix(seam(i), seam(i + 1), t) + puff(hem[i].x) * (i && i < N - 1 ? 4 : 1.6) * t * (1 - t);      // how far the hem is up at a place t = 0 .. 1 across gore i

    /* ---------- laying pieces of a part down ---------- */
    let ex = 0, ey = 0;
    function lay(part, x0, x1, y0, y1, p, q) {                       // the rectangle x0..x1, y0..y1 of a part (still picture), so that the three points p come to lie on the three points q
      const [hx, hy, f] = s.home(part), kx = f[2] / f[6], ky = f[3] / f[7], ox = hx + f[4], oy = hy + f[5]; x0 = max(x0, ox); x1 = min(x1, ox + f[6]); y0 = max(y0, oy); y1 = min(y1, oy + f[7]); if (x1 <= x0 || y1 <= y0) return;
      const l = Math.round((x0 - ox) * kx), r = Math.round((x1 - ox) * kx), t = Math.round((oy + f[7] - y1) * ky), u = Math.round((oy + f[7] - y0) * ky); if (r <= l || u <= t) return; x0 = ox + l / kx; x1 = ox + r / kx; y1 = oy + f[7] - t / ky; y0 = oy + f[7] - u / ky;      // cut at whole pixels: Safari is many times slower with fractions
      const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], bx = p[2][0] - p[0][0], by = p[2][1] - p[0][1], d = ax * by - ay * bx, ux = q[1][0] - q[0][0], uy = q[1][1] - q[0][1], vx = q[2][0] - q[0][0], vy = q[2][1] - q[0][1], A = (ux * by - vx * ay) / d, C = (vx * ax - ux * bx) / d, B = (uy * by - vy * ay) / d, D = (vy * ax - uy * bx) / d, k = s.k;
      c.setTransform(k * A, -k * B, -k * C, k * D, ex + k * (q[0][0] - A * p[0][0] - C * p[0][1]), ey - k * (q[0][1] - B * p[0][0] - D * p[0][1])); c.drawImage(s.art, f[0] + l, f[1] + t, r - l, u - t, x0, -y1, x1 - x0, y1 - y0);
    }
    function canopy() {
      c.save(); let a = UPPER.low - .05; const mid = y => { const l = place(-1, y), r = place(1, y); return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (r[0] - l[0]) / 2, (r[1] - l[1]) / 2]; }; let m = mid(a), first = true;
      while (a < 7.6) {                                              // finer slices where the width changes quickly
        let d = .13, b = a + d, n = mid(b); const g = abs(hypot(n[2], n[3]) - hypot(m[2], m[3])) * 2.4 / .007; if (g > 1) { d = max(.026, d / g); b = a + d; n = mid(b); }
        const w = UPPER.wide(b + .05); lay('canopy', -w, w, a - (first ? 0 : .016), b, [[0, a], [1, a], [0, b]], [m, [m[0] + (m[2] + n[2]) / 2, m[1] + (m[3] + n[3]) / 2], n]); a = b; m = n; first = false;
      }
      const up = (x, y, q) => { const [X, Y] = place(x, y); return [X - q * ts, Y + q * tc]; };
      for (const [from, to, f0, f1, n] of TIERS) for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) {
        const t0 = j / n, t1 = (j + 1) / n, k = to ? to.w / (CW * Z) : 1, x0 = CX(i + t0) * k, x1 = CX(i + t1) * k, y0 = to ? to.at(x0) : foot(x0, t0), y1 = to ? to.at(x1) : foot(x1, t1), x = (x0 + x1) / 2, top = max(from.at(x0), from.at(x1)), first = !i && !j, last = i === N - 1 && j === n - 1;
        const p = [[x0, y0], [x1, y1], [x, top]], q = [up(x0, y0, f1 * rise(i, t0)), up(x1, y1, f1 * rise(i, t1)), up(x, top, f0 * rise(i, (t0 + t1) / 2))], low = min(y0, y1) - (to ? .07 : .05), high = top + (f0 ? .07 : .03), side = first ? x0 + .05 : x1 - .05;
        if (first || last) { lay('canopy', first ? -9 : side - .012, first ? side + .012 : 9, to ? max(y0, y1) - .02 : low, high, p, q); lay('canopy', first ? side : x0 - .012, first ? x1 + .012 : side, low, high, p, q); } else lay('canopy', x0 - .012, x1 + .012, low, high, p, q);
      }
      const edge = new Path2D(), h = (i, t) => { const x = CX(i + t), q = up(x, foot(x, t), rise(i, t)); return [q[0] + .040 * ts, q[1] - .040 * tc]; }; let o = h(0, 0); edge.moveTo(...o); for (let i = 0; i < N; i++) { const m = h(i, .5), e = h(i, 1); edge.quadraticCurveTo(2 * m[0] - (o[0] + e[0]) / 2, 2 * m[1] - (o[1] + e[1]) / 2, ...e); o = e; }
      c.restore(); s.line(edge, .043);
    }

    /* ---------- lines ---------- */
    const P = [0, 1, 2, 3].map(() => all(() => [0, 0])), Q = [0, 1, 2].map(() => all(() => [0, 0]));      // hem, upper comb, lower comb, link; and the points in between that let a line sag
    const knot = [[0, 0], [0, 0], [0, 0], [0, 0]], comb = [0, 0, 0], risers = LINK.map(() => null); let box = [0, YOKE, 0];
    const turn = (o, x, y, a) => { const q = cos(a), r = sin(a); return [o[0] + x * q - y * r, o[1] + x * r + y * q]; };
    function hang() {                                                // from the canopy down: where everything is
      const a = [swing.x, bend[0].x, bend[1].x, bend[2].x], f = [HEM - Y1, Y1 - Y2, Y2 - YL, YL - YOKE], e = [lift.x - sink[0].x, sink[0].x - sink[1].x, sink[1].x - sink[2].x, sink[2].x - sink[3].x]; let o = [push.x, HEM + lift.x];
      for (let j = 0; j < 4; j++) o = knot[j] = [o[0] + (f[j] + e[j]) * sin(a[j]), o[1] - (f[j] + e[j]) * cos(a[j])]; comb[0] = (a[0] + a[1] + tilt.x) / 3; comb[1] = (a[1] + a[2]) / 2; comb[2] = (a[2] + a[3]) / 2; box = [...knot[3], bend[3].x];
      const l1 = max(0, -e[0]) * 2.4 + .02 * clamp(-air.x), l2 = max(0, -e[1]) * 2.4 + l1 * .45, w1 = -.05 * push.v, w2 = -.12 * bend[0].v, z = hum.a * exp(-4.5 * hum.t) * (hum.t < 1.4 ? 1 : 0);
      for (let i = 0; i < M; i++) {
        const w = -1 + 2 * i / N, t = i === N ? 1 : 0, g = i === N ? N - 1 : i, x = CX(i), y = foot(x, 0), [X, Y] = place(x, y), q = rise(g, t); P[0][i] = [X - q * ts, Y + q * tc]; P[1][i] = turn(knot[0], X1 * w * Z, 0, comb[0]); P[2][i] = turn(knot[1], X2 * w * Z, 0, comb[1]);
        const n = floor(i / 5), k = turn(knot[2], LINK[n] * Z, 0, comb[2]); P[3][i] = turn(k, (i % 5 - 2) * .118, 0, comb[2]); for (const [j, l, v] of [[0, l1, w1], [1, l2, w2]]) { const A = P[j][i], B = P[j + 1][i]; Q[j][i] = [(A[0] + B[0]) / 2 + 2 * (l * w + v + .055 * z * sin(hum.t * 62 + i * 2.1 + j)), (A[1] + B[1]) / 2]; } Q[2][i] = [(P[2][i][0] + P[3][i][0]) / 2, (P[2][i][1] + P[3][i][1]) / 2];
      }
      LINK.forEach((x, n) => { const A = turn(turn(knot[2], x * Z, 0, comb[2]), 0, -.21, comb[2]), B = turn(box, x * Z, .04, box[2]); risers[n] = { A, B, a: comb[2], b: box[2], l: hypot(B[0] - A[0], B[1] - A[1]) }; });
    }
    const down = ({ A, B, a, b, l }, t) => { const u = 1 - t, g = l / 3, x1 = A[0] + g * sin(a), y1 = A[1] - g * cos(a), x2 = B[0] - g * sin(b), y2 = B[1] + g * cos(b), k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [k[0] * A[0] + k[1] * x1 + k[2] * x2 + k[3] * B[0], k[0] * A[1] + k[1] * y1 + k[2] * y2 + k[3] * B[1], mix(a, b, t)]; };      // a place on a riser
    const along = (j, i, t) => { const A = P[j][i], C = Q[j][i], B = P[j + 1][i], u = 1 - t; return [u * u * A[0] + 2 * u * t * C[0] + t * t * B[0], u * u * A[1] + 2 * u * t * C[1] + t * t * B[1]]; }, long = (j, i) => hypot(P[j + 1][i][0] - P[j][i][0], P[j + 1][i][1] - P[j][i][1]);

    /* ---------- the agents ---------- */
    const SIZE = .15, beads = [], slots = marks.slots.map(([x, y], i) => ({ x, y, side: i < 5 ? 0 : 1, full: 0, land: 1, taken: false, keep: 0, rate: 0 })), riding = [null, null, null, null]; let gate = 0;
    function roll(dt) {
      gate -= dt;
      const waiting = beads.filter(b => b.leg === 1 && !b.pass && b.wait > .1).sort((a, b) => b.wait - a.wait);
      if (gate <= 0) for (const b of waiting) { const n = floor(b.i / 5), q = slots.find(q => q.side === (n < 2 ? 0 : 1) && !q.taken); if (riding[n] || !q) continue; riding[n] = b; q.taken = true; b.slot = q; b.pass = true; gate = .19; break; }      // the comb: one at a time, never two on a riser, never without a free slot
      for (const b of beads) {
        b.age += dt;
        if (b.leg === 0) { b.a += (1.15 + .55 * sin(b.a)) * dt; if (b.a >= PI / 2) { b.leg = 1; b.d = (b.a - PI / 2) * CH; b.v = 6; } }
        else if (b.leg < 4) {
          const j = b.leg - 1, L = long(j, b.i), stop = L - .35, v = b.pass ? 7.5 : min(6.4, sqrt(2 * 34 * max(0, stop - b.d))); b.v += clamp(v - b.v, -70 * dt, 26 * dt); b.d = b.pass ? b.d + b.v * dt : min(stop, b.d + b.v * dt); if (!b.pass && stop - b.d < .03) b.wait += dt; if (b.d >= L) { b.d -= L; b.leg++; }
        } else if (b.leg === 4) { b.d += b.v * dt; if (b.d > 1.42) { b.leg = 5; b.d = 0; riding[floor(b.i / 5)] = null; } }
        else { b.v += 10 * dt; b.d += min(b.v, 7) * dt; if (b.d >= -5.2 - b.slot.y) { b.gone = true; b.slot.full = 1; b.slot.land = 0; b.slot.keep = s.rnd(.5, 1.2); b.slot.rate = 1 / s.rnd(2.6, 5.5); } }
      }
      for (let i = beads.length - 1; i >= 0; i--) if (beads[i].gone) beads.splice(i, 1);
      for (const q of slots) if (q.full) { if (q.keep > 0) { q.land = min(1, q.land + dt / .16); q.keep -= dt; } else { q.full -= dt * q.rate; if (q.full <= 0) { q.full = 0; q.taken = false; } } }
    }
    const spot = b => { if (b.leg === 0) { const p = dome(-1 + 2 * b.i / N, b.a); return place(p[0], p[1]); } if (b.leg < 4) return along(b.leg - 1, b.i, b.d / long(b.leg - 1, b.i)); if (b.leg === 4) { const n = floor(b.i / 5), A = P[3][b.i], t = b.d / 1.42; const [x, y] = down(risers[n], clamp((b.d - .21) / 1.22)); return t < .15 ? [mix(A[0], x, t / .15), mix(A[1], y, t / .15)] : [x, y]; } return turn(box, b.slot.x, -5.2 - b.d - YOKE, box[2]); };

    /* ---------- the weather ---------- */
    let last = 0; const crew = n => s.run(function* () {              // a handful of agents tumbles out of the vent, never two neighbours one after the other
      for (let k = 0; k < n; k++) { const free = Array.from({ length: M }, (_, i) => i).filter(i => abs(i - last) > 5 && !beads.some(b => abs(b.i - i) < 2 && b.leg < 2)); if (free.length) { last = s.pick(free); beads.push({ i: last, leg: 0, a: .02, d: 0, v: 0, wait: 0, age: 0 }); } yield* s.wait(s.rnd(.13, .24)); }
    });
    function* gust(way, p, calm = .17) {
      air.to = -1.05; yield* s.wait(calm); air.to = 1.35 * p; push.to = .85 * way * p; Object.assign(front, { x: -2, way, p }); crew(floor(s.rnd(5, 9))); yield* s.wait(.36); hum.t = 0; hum.a = p; air.to = .5 * p; yield* s.wait(.4); push.to = -.12 * way * p; yield* s.wait(.6); push.to = 0;
    }
    s.run(function* () {
      yield* s.wait(.45); let way = s.pick([-1, 1]); yield* gust(way, 1, .1);
      for (;;) {
        const T = s.rnd(2.6, 4.6), a = air.to; let late = s.rnd() < .7 ? T * s.rnd(.25, .6) : 9; for (let t = 0; t < T;) { if (t > late) { late = 9; crew(s.pick([1, 1, 2])); } air.to = mix(a, -.8, soft(t / T)) + .13 * sin(t * 2.3) * (1 - t / T); t += yield; }
        way = s.rnd() < .7 ? -way : way; yield* gust(way, s.rnd(.8, 1.1));
      }
    });

    /* ---------- drawing ---------- */
    function harness() {                                             // everything around the container. Each piece is laid down in the container's own place and turn
      const [X, Y, a] = box, q = cos(a), r = sin(a), put = (x, y) => [X + x * q - (y - YOKE) * r, Y + x * r + (y - YOKE) * q];
      for (const [k, sd, l, t] of [['L', -1, loop[0].x, tail[0]], ['R', 1, loop[1].x, tail[1]]]) {
        const ROOT = 1.35, wave = x => { const e = max(0, abs(x) - ROOT); return e * l * .55 + e * e * l * .22; }, slope = x => { const e = max(0, abs(x) - ROOT); return sd * (l * .55 + 2 * e * l * .22); }, n = 18, x0 = 1.1, x1 = 4.62; c.save();
        for (let i = 0; i < n; i++) { const u = sd * mix(x0, x1, i / n), v = sd * mix(x0, x1, (i + 1) / n), A = [u, -6], B = [v, -6], C = [(u + v) / 2, -5]; lay('leg' + k, min(u, v) - .012, max(u, v) + .012, -9, 0, [A, B, C], [put(u, -6 + wave(u)), put(v, -6 + wave(v)), put(C[0], -5 + wave(C[0]))]); }
        c.restore(); const e = put(sd * 4.28, -6 + wave(4.28)), g = put(sd * 4.27, -5.92 + wave(4.27)), m = a + slope(4.27) * .8; s.at('tail' + k, ...e, m + t.x); s.at('adapter' + k, ...g, m);
      }
      c.save(); c.translate(X, Y); c.rotate(a); c.translate(0, -YOKE); const hinge = (part, sx, sh, sy, up) => { const [x, y] = s.home(part); c.save(); c.transform(sx, up, sh, sy, x, y); c.translate(-x, -y); s.put(part); c.restore(); };
      hinge('flapB', 1, flap[2].x, 1 - .35 * abs(flap[2].x) + .5 * flap[0].x, 0); hinge('flapL', 1 - .5 * abs(flap[0].x), 0, 1, -flap[0].x); hinge('flapR', 1 - .5 * abs(flap[1].x), 0, 1, flap[1].x);
      const [B0, B1, B2] = marks.cable, w = (x, y) => { const h = s.home('flapR'), e = x - h[0]; return [h[0] + e * (1 - .5 * abs(flap[1].x)), y + e * flap[1].x]; }, o = w(...B0), g = 1.05 * Math.tanh(grip.x / 1.05), d = (p, k) => { const x = p[0] - B0[0], y = p[1] - B0[1]; return [o[0] + x * cos(g * k) - y * sin(g * k), o[1] + x * sin(g * k) + y * cos(g * k)]; }, e = d(B2, 1), m = d(B1, .45), p = new Path2D(); p.moveTo(...o); p.quadraticCurveTo(2 * m[0] - (o[0] + e[0]) / 2, 2 * m[1] - (o[1] + e[1]) / 2, ...e);
      s.line(p, .095); s.line(p, .052, s.tint('white')); s.at('handle', ...e, g * 1.35); s.put('tray');
      for (const q of slots) if (q.full) { const l = s.back(q.land), w = q.land < 1 ? mix(2 * SIZE, .38, l) : max(.11, .38 * q.full), h = mix(2 * SIZE, .11, l), z = min(1, q.full / .29), p = pill(q.x - (q.land < 1 ? w / 2 : .19 - .055 * (1 - z)), q.y - h / 2 * z, w * z, h * z, min(h / 2, mix(SIZE, .05, q.land)) * z); s.shape(p, 'accent', .026, 1); }
      c.restore();
    }
    const pill = (x, y, w, h, r) => { const p = new Path2D(); p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); return p; };
    const pearls = list => { if (!list.length) return; const p = new Path2D(); for (const b of list) { const [x, y] = spot(b), r = SIZE * (b.leg ? 1 : s.back(clamp(b.age / .22))); if (r <= 0) continue; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } s.line(p, .062); c.fillStyle = s.tint('accent', 1); c.fill(p); };

    return () => {
      if (s.dt && s.t > .45) live(s.dt); ex = (s.pl + s.w / 2) * s.k; ey = (s.pt + s.h / 2) * s.k; tc = cos(tilt.x); ts = sin(tilt.x); stretch(); hang(); if (s.dt) roll(s.dt);
      harness(); pearls(beads.filter(b => b.leg === 5)); canopy();
      s.at('rail0', ...knot[0], comb[0]); s.at('rail1', ...knot[1], comb[1]);
      const p = new Path2D(); for (let i = 0; i < M; i++) { p.moveTo(...P[0][i]); for (const j of [0, 1, 2]) p.quadraticCurveTo(...Q[j][i], ...P[j + 1][i]); } s.line(p, .0374);
      LINK.forEach((x, n) => { const o = turn(knot[2], x * Z, 0, comb[2]), q = risers[n], K = 8; s.at('link' + n, ...o, comb[2]); c.save(); const [hx, hy] = s.home('riser' + n), y1 = hy + .07, y0 = hy - 1.27, L = 1.22; for (let i = K - 1; i >= 0; i--) { const a = mix(y1, y0, i / K), b = mix(y1, y0, (i + 1) / K), A = down(q, (hy - a) / L), B = down(q, (hy - b) / L), m = (A[2] + B[2]) / 2; lay('riser' + n, -9, 9, b - .012, a, [[hx, b], [hx + 1, b], [hx, a]], [B, [B[0] + cos(m), B[1] + sin(m)], A]); } c.restore(); });
      for (let i = 0; i < M; i++) { const [x, y] = P[0][i], [u, v] = Q[0][i]; s.at('tab', x, y, atan2(v - y, u - x) + PI / 2); }
      pearls(beads.filter(b => b.leg < 5)); s.at('comb0', ...knot[0], comb[0]); s.at('comb1', ...knot[1], comb[1]); LINK.forEach((x, n) => s.at('buckle' + n, ...down(risers[n], .516))); s.at('yoke', ...box);
    };
  },
};
