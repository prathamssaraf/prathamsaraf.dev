/* The cameras watch the traffic. Cars come in at the edge of the frame, drive on their lanes, each as fast as it likes, and leave under the mast.
   Both heads turn to a car as soon as it comes in, their fields of view sweep across the street with them and the cables follow. The orange frame opens wide, flies over and snaps shut around the car;
   what the cameras see runs through the cables into the box, its slots light up, and the car gets its orange mark: seen. When it reaches the mast the next one is due.
   Mostly both look at the same car. Now and then each takes one of its own and the frame splits in two, until they meet again. And once in a while a fast scooter makes both of them whip round.      */
export default {
  pad: [0, 0, 0, 0], fill: true,                                      // a frame that is higher than the drawing gets a longer street

  play(s) {
    const { c, marks, mix, clamp } = s, { min, max, abs, sin, cos, floor, ceil, hypot, atan2, PI } = Math, TAU = 2 * PI, RAD = PI / 180, ORANGE = '#ff8a45', PALE = '#98a3fb';
    const END = () => 5.2 + s.pb, AY = 2.70, PIVOT = [[-5.10, AY], [4.85, AY]], REST = [-42 * RAD, -118.5 * RAD], LIMIT = [[-70 * RAD, -13 * RAD], [-160 * RAD, -89 * RAD]], HALF = 17 * RAD, NEAR = 1.72;

    /* ---------- the street ---------- */
    const KIND = { car: [.82, 1.38, -.11], blue: [.82, 1.38, -.11], cab: [.82, 1.38, .08], truck: [.90, 2.12, -.9], moto: [.52, .92, -.46] };      // half the size of its frame; where its mark goes
    const LANES = [{ x: -1.86, up: 1, v: 2.1, top: .85 }, { x: 1.42, up: 1, v: 1.85, top: 1.15 }, { x: 4.66, up: -1, v: 1.65 }], BETWEEN = { x: -.2, up: 1, v: 4.6, top: 1.4 }, cars = [];      // top: where a car that drives up gets under the cameras
    const add = (lane, kind, d, v = 0) => { const [w, h, m] = KIND[kind], q = { lane, kind, d, v, w, h, m, len: h - .28, want: lane.v * s.rnd(.88, 1.14) * (kind === 'truck' ? .84 : 1), seen: false, mark: 0, x: lane.x, y: lane.up * d }; cars.push(q); return q; };
    const start = [add(LANES[1], 'car', -3.07), add(LANES[0], 'car', -3.67), add(LANES[2], 'car', 2.95)]; start[0].seen = true; start[0].want = 2.1;
    const gate = kind => -END() - KIND[kind][1] - .1, free = (lane, kind) => cars.every(q => q.lane !== lane || q.d - q.len - (gate(kind) + KIND[kind][1]) > .55), bring = (lane, kind) => add(lane, kind, gate(kind), lane.v);
    function drive(dt) {
      for (const q of cars) {
        let a = 4 * (1 - (q.v / q.want) ** 4); for (const o of cars) if (o !== q && o.lane === q.lane && o.d > q.d) { const gap = o.d - q.d - o.len - q.len, w = .5 + max(0, q.v * .3 + q.v * (q.v - o.v) / 9); a = min(a, 4 * (1 - (q.v / q.want) ** 4 - (w / max(gap, .05)) ** 2)); }
        q.v = max(0, q.v + max(a, -14) * dt); q.d += q.v * dt; q.y = q.lane.up * q.d;
      }
      for (let i = cars.length - 1; i >= 0; i--) if (cars[i].d > END() + cars[i].len + .2) cars.splice(i, 1);
    }
    let last = ['cab', 'blue']; const kind = () => { let k; do k = s.pick(['car', 'car', 'car', 'blue', 'blue', 'cab', 'cab', 'truck']); while (k !== 'car' && last.includes(k)); last = [last[1], k]; return k; };
    [[1.0, 'blue'], [2.8, 'truck'], [.5, 'cab']].forEach(([t, k], i) => s.run(function* () { yield* s.wait(t); for (;; k = kind()) { while (!free(LANES[i], k)) yield; bring(LANES[i], k); yield* s.wait(s.rnd() < .45 ? s.rnd(3, 5) : s.rnd(1.3, 2.1)); } }));

    /* ---------- two eyes ---------- */
    const chase = (q, to, v, k, d, dt) => { for (let n = max(1, ceil(dt / .004)), h = dt / n; n; n--) { q.v += ((to - q.x) * k + (v - q.v) * d) * h; q.x += q.v * h; } }, at = x => ({ x, v: 0 });
    const TOP = 1.58, bottom = () => .16 - END(), box = q => { const b = q.y - q.h, t = q.y + q.h, v = q.lane.up * q.v, B = bottom(); return [[q.x - q.w, 0], [q.x + q.w, 0], b < B ? [B, 0] : b > TOP - .9 ? [TOP - .9, 0] : [b, v], t > TOP ? [TOP, 0] : t < B + .9 ? [B + .9, 0] : [t, v]]; };      // it stays inside the frame, however far the car has come in
    const aim = (k, q) => clamp(atan2(q.y - AY, q.x - PIVOT[k][0]), ...LIMIT[k]), lens = (k, a) => [PIVOT[k][0] + 2.067 * cos(a), PIVOT[k][1] + 2.067 * sin(a)], reach = (k, q) => { const [x, y] = lens(k, aim(k, q)); return hypot(q.x - x, q.y - y) + 1.7; };
    const eyes = [0, 1].map(k => ({ k, car: start[0], from: start[0], t: 9, shut: 9, open: 0, a: at(REST[k]), lag: at(REST[k]), far: at([8.3, 6.4][k]), half: at(HALF), e: box(start[0]).map((q, i) => at(q[0] + (i > 1 ? .02 : 0))), grip: at(1), da: REST[k] - aim(k, start[0]), df: [8.3, 6.4][k] - reach(k, start[0]) }));
    const look = (o, q) => { o.from = o.car; o.car = q; o.t = 0; o.shut = -1; q.seen = true; };

    const left = q => (q.lane.up > 0 ? q.lane.top - q.h - q.y : q.y - q.h - bottom() + .9) / max(1, q.v), gone = q => left(q) < 0;      // seconds until it has to let go
    const worth = q => q.seen || q.kind === 'truck' && q.lane.up < 0 ? -9 : q.lane === LANES[2] ? (q.d < .9 || q.d > 2.3 ? -9 : 1.1 - abs(q.d - 1.4)) : q.d < -1.7 - END() || q.d > -2.2 ? -9 : 1.2 - .5 * abs(q.d + 4.3), best = l => cars.map(q => [worth(q) + (q.lane === l ? -.8 : 0) + (q.kind === 'truck' || q.kind === 'cab' ? .4 : 0), q]).filter(p => p[0] > -4).sort((a, b) => b[0] - a[0]).map(p => p[1]);
    let together = 0; function direct() {
      const [A, B] = eyes, a = gone(A.car), b = gone(B.car); if (!a && !b) return;
      if (a && b) {
        let l = best(A.car.lane); if (!l.length) { if ([0, 1].some(i => free(LANES[i], 'car') && bring(LANES[i], s.pick(['car', 'blue'])))) return; l = cars.filter(q => q.kind !== 'truck' && left(q) > 1.4 && q.d > (q.lane.up > 0 ? -.4 - END() : 1)); if (!l.length) return; }      // nobody new: one more comes in, or somebody is looked at twice
        const m = together > 1 && l.find(q => q.lane !== l[0].lane && left(q) > 1.2); if (m) { together = 0; const p = [l[0], m].sort((a, b) => a.x - b.x); if (s.rnd() < .35) p.reverse(); look(A, p[0]); look(B, p[1]); } else { together++; look(A, l[0]); look(B, l[0]); }
      } else { const [o, z] = a ? [A, B] : [B, A]; if (left(z.car) > 1.4) look(o, z.car); else { const q = best(o.car.lane)[0] || left(z.car) > .5 && z.car; if (q) look(o, q); } }
    }

    s.run(function* () { for (yield* s.wait(13); ; yield* s.wait(s.rnd(15, 22))) { const q = bring(BETWEEN, 'moto'); while (q.d < -.5 - END()) yield; for (const o of eyes) { if (o.shut < 0) o.car.seen = false; look(o, q); } together++; } });      // the scooter: too fast for everybody else, both have to be quick

    const pulses = [], slots = Array(7).fill(-9); let awake = false;
    function watch(o, dt) {
      const { k, car } = o, w = car.lane.up * car.v, r = hypot(car.x - PIVOT[k][0], car.y - AY), to = aim(k, car), free = to > LIMIT[k][0] && to < LIMIT[k][1]; o.t += dt; o.da *= 1 - min(1, 2 * dt); o.df *= 1 - min(1, 2 * dt);
      chase(o.a, to + o.da, free ? w * (car.x - PIVOT[k][0]) / r / r : 0, 62, 11.5, dt); chase(o.lag, o.a.x, o.a.v, 75, 7, dt); chase(o.far, clamp(reach(k, car) + o.df, 5.6, 11.5), 0, 60, 12, dt); chase(o.half, o.shut < 0 ? 24 * RAD : HALF, 0, 90, 13, dt);
      const b = box(o.t < .12 ? o.from : car), mid = (o.e[0].x + o.e[1].x) / 2, mie = (o.e[2].x + o.e[3].x) / 2, dx = (b[0][0] + b[1][0]) / 2 - mid, dy = (b[2][0] + b[3][0]) / 2 - mie;
      if (o.shut < 0 && o.t > .2 && (hypot(dx, dy) < .4 || o.t > .7)) { o.shut = 0; o.grip.v = 14; for (let i = 0; i < 3; i++) pulses.push({ k, t: -.12 * i - .1, car, last: i === 2 }); } if (o.shut >= 0) o.shut += dt;
      o.e.forEach((e, i) => {
        const out = i & 1 ? 1 : -1, lead = (i < 2 ? dx : dy) * out > 0, open = o.t < .12 ? .32 : o.shut < .03 * i ? .42 : 0, [p, q] = b[i];
        const [K, D] = o.t < .12 ? [420, 30] : o.shut < 0 ? (lead ? [230, 25] : [110, 17]) : o.shut < .5 ? [420, 20] : [600, 44]; chase(e, p + out * open, q, K, D, dt);
      });
      chase(o.grip, 1, 0, 260, 17, dt);
    }

    /* ---------- how it all looks ---------- */
    const STEP = Math.SQRT1_2 / 11.46, BANDS = 20, OX = -14.4106 + STEP, OY = -9.2106; let screens = null, grain = 0;
    const screen = i => {                                            // halftone dots that get smaller from band to band
      if (grain !== s.k) { grain = s.k; screens = []; } if (screens[i]) return screens[i];
      const n = max(8, Math.round(STEP * 8 * s.k)), t = document.createElement('canvas'), q = t.getContext('2d'), r = .04363 * (1 - ((i + .5) / BANDS) ** .8) / STEP * n / 8; t.width = t.height = n; q.fillStyle = '#b9c2ff';
      for (let a = 0; a <= 8; a++) for (let b = a & 1; b <= 8; b += 2) { q.beginPath(); q.arc(a * n / 8, b * n / 8, r, 0, TAU); q.fill(); }
      const p = c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().translate(OX, OY).scale(STEP * 8 / n)); return screens[i] = p;
    };
    let low = 0; const ends = (o, y) => t => min(o.far.x, sin(o.a.x + t) < 0 ? (y - low) / -sin(o.a.x + t) : 99);      // low: how far down the fields of view reach
    function field(o) {
      const a = o.a.x, half = o.half.x, [x, y] = lens(o.k, a), e = ends(o, y)(0);
      for (let i = BANDS - 1; i >= 0; i--) { const r0 = NEAR + (e - NEAR) * max(0, i - 1) / BANDS, r1 = NEAR + (e - NEAR) * (i + 1) / BANDS; c.beginPath(); c.arc(x, y, r1, a - half, a + half); c.arc(x, y, r0, a + half, a - half, true); c.closePath(); c.fillStyle = screen(i); c.fill(); }      // each reaches under the one before it, so that no seam shows
    }
    function sides(o, run) {                                         // the dashes run towards the lens
      const a = o.a.x, [x, y] = lens(o.k, a), end = ends(o, y), d = [6.58 / 18, .36][o.k], p = new Path2D(), f = run % d;
      for (const q of [-o.half.x, o.half.x]) { const e = end(q), u = cos(a + q), v = sin(a + q); for (let r = NEAR - f; r < e; r += d) { const r0 = max(NEAR, r), r1 = min(e, r + d * .62); if (r1 > r0 && (run || r1 === r + d * .62)) { p.moveTo(x + r0 * u, y + r0 * v); p.lineTo(x + r1 * u, y + r1 * v); } } }
      s.line(p, .0323);
    }
    const curve = (k, a, b) => {                                     // its ends go with the head (a), its middle comes after (b)
      const [a0, da, rows] = marks[`cable${k}`], at = (a, j) => { const f = clamp((a - a0) / da, 0, rows.length - 1.001), i = floor(f); return mix(rows[i][j], rows[i + 1][j], f - i); }, n = rows[0].length / 2; return Array.from({ length: (n + 1) / 2 }, (_, i) => { const q = mix(a, b, sin(PI * 2 * i / (n - 1)) ** 2); return [at(q, 4 * i), at(q, 4 * i + 1)]; });
    };
    function cable(o) {
      const l = s.track(curve(o.k, o.a.x, o.a.x + .17 * Math.tanh((o.lag.x - o.a.x) / .17))), p = l.path(), lit = [new Path2D(), new Path2D()]; for (let i = 0; i <= 40; i++) { const [x, y, t] = l.at(l.len * i / 40), u = sin(t), v = -cos(t), q = u * -.63 + v * .77; [.045, .038].forEach((d, j) => lit[j][i ? 'lineTo' : 'moveTo'](x + u * q * d, y + v * q * d)); }
      c.lineCap = 'butt'; s.line(p, .272); s.line(p, .2, '#343ab9'); s.line(lit[0], .11, s.tint('deep', 1)); s.line(lit[1], .0238, '#aeb8ff'); c.lineCap = 'round'; for (const q of pulses) if (q.k === o.k && q.t > 0) { const d = l.len * q.t / .5; s.line(l.path(max(0, d - .16), min(l.len, d + .16)), .15, ORANGE); }
    }
    const F = 336 / 335, frame = ({ e: [l, r, b, t], grip, shut }) => {
      const x0 = l.x * F, x1 = r.x * F, y0 = b.x * F, y1 = t.x * F, g = .105 * grip.x; c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); s.line(null, .048, ORANGE); c.fillStyle = ORANGE; for (const x of [x0, x1]) for (const y of [y0, y1]) c.fillRect(x - g, y - g, 2 * g, 2 * g);
      const k = (shut - .1) / .42; if (k > 0 && k < 1) { const y = mix(y1, y0, s.inout(k)); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); s.line(null, .048, ORANGE); }
    };
    const lanes = new Path2D(), dash = (p, i, k = 1) => { for (const x of [-.2, 3.04]) { p.moveTo(x, -4.67 + .84 * i); p.lineTo(x, -4.67 + .84 * i + .42 * k); } }; for (let i = 0; i < 5; i++) dash(lanes, i);
    return () => {
      const dt = s.dt, t = max(0, s.t - .45); if (t > 0) {
        if (!awake) { awake = true; for (const o of eyes) look(o, start[0]); }      // the car in the still picture is the first one: the frame opens and snaps shut around it
        for (let n = ceil(dt / .02), i = 0; i < n; i++) drive(dt / n); direct(); for (const o of eyes) watch(o, dt);
        for (let i = pulses.length - 1; i >= 0; i--) { const q = pulses[i]; if ((q.t += dt) < .5) continue; pulses.splice(i, 1); if (q.last) { slots.forEach((_, j) => { slots[j] = s.t + .05 * (q.k ? 6 - j : j); }); s.run(function* () { yield* s.wait(.3); if (!q.car.mark) yield* s.tween(.3, k => { q.car.mark = k; }, s.back); }); } }
      }
      low = .32 - 5.2 - s.pb * s.inout(clamp(t / .5)); for (const o of eyes) field(o); c.lineCap = 'butt'; for (const o of eyes) sides(o, 1.1 * max(0, t - .1));
      const more = new Path2D(), rows = s.pb > .3 ? 1 + ceil(s.pb / .84) : 0; for (let i = -rows; i < 8 + 2 * rows; i++) { const k = i < 0 ? clamp((t + .1 * i - .1) / .16) : i > 4 ? clamp((t - .1 * i + .3) / .16) : 0; if (k > 0) dash(more, i, k); } s.line(lanes, .09, PALE); s.line(more, .09, PALE); c.lineCap = 'round';
      for (const q of cars) { s.at(q.kind, q.x, q.y, q.lane.up > 0 ? 0 : PI); if (q.mark) { c.fillStyle = ORANGE; c.beginPath(); c.arc(q.x, q.y + q.lane.up * q.m, .115 * q.mark, 0, TAU); c.fill(); } }
      const [A, B] = eyes; frame(A); if (A.e.some((e, i) => abs(e.x - B.e[i].x) > .003)) frame(B);
      cable(A); cable(B); s.put('mast'); slots.forEach((t0, i) => { const u = s.t - t0; if (u > 0 && u < .42) { const x = .15 + .19 * (i - 3); c.beginPath(); c.moveTo(x, 2.815); c.lineTo(x, 3.19); s.line(null, .088, ORANGE); } }); s.put('glands'); for (const o of eyes) s.put('head' + o.k, 0, 0, o.a.x - REST[o.k]);
    };
  },
};
