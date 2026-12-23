/* Papers get done. The press bites, slides back and leaves a relief in the paper; the finished sheet is pulled out and goes round the edge to the bottom of the pile; the pen signs
   the next one; a star leaves the strip, is stuck on beside the signature and lets its ribbons roll down; the press slides in and bites again.
   One thing after the other, and everything in its own way: the press heavy and hard, the paper soft, the pen quick, the star light. When the strip is empty, a full one comes from
   under the pile.                                                                                                                                                                  */
export default {
  pad: [1.3, .9, 2.8, .9],

  play(s) {
    const { marks, mix, clamp } = s, { sin, cos, PI, abs, hypot, atan2, max, min, ceil } = Math, TAU = 2 * PI, RAD = PI / 180, [W, H] = marks.size, A0 = marks.turn[2] * RAD, [PX, PY] = marks.press;
    const PALE = '#c0c8ff', SOFT = '#8b97fa', UP = 20, CAM = 33.486, CUT = .30;                       // how far the lever stands up at rest, how close it was photographed

    /* ---------- how everything stands ---------- */
    const pile = marks.pile.map(([x, y], i) => ({ x, y, a: marks.turn[i] * RAD, low: i < 2, shade: 0, ink: [], seal: null, relief: false })), DESK = { ...pile[2] };                  // the sheets from below; the last one is worked on
    const top = () => pile[pile.length - 1], on = (q, x, y) => [q.x + x * cos(q.a) - y * sin(q.a), q.y + x * sin(q.a) + y * cos(q.a)];                                               // a point of a sheet, on the paper
    const lever = s.spring(0, 420, 17), squash = s.spring(0, 900, 26), jolt = s.spring(0, 700, 17); let slid = 0, back = 2.9, above = 1, pulled = null, wheel = 0, speed = 0;        // above: how many sheets lie on the bed of the press
    const [nx, ny] = s.home('pen'), REST = { x: nx, y: ny, a: -23 * RAD, tip: 0, lift: 0 }, pen = { ...REST }, hand = [s.spring(0, 150, 21), s.spring(0, 150, 21)]; let last = 0;
    const [bx, by] = s.home('strip'), B = marks.stripturn * RAD, strip = { x: 0, y: 0, full: [false, true, true] }, tug = s.spring(0, 260, 12), place = i => [bx + strip.x + 1.75 * (i - 1) * cos(B + tug.x), by + strip.y + 1.75 * (i - 1) * sin(B + tug.x)];
    const sway = [s.spring(0, 130, 7), s.spring(0, 110, 6)]; let star = null;                          // the two ribbons; the star that is in the air

    /* the guilloche of a sheet: thin closed waves, each one a step further round. It is drawn once and then turns */
    const rosette = ([R, n, lobes, depth], colour, hole) => {
      const q = s.sheet(-R - .05, -R - .05, 2 * R + .1, 2 * R + .1), c = q.c; c.lineWidth = .0153; c.strokeStyle = colour;
      for (let j = 0; j < n; j++) { c.beginPath(); for (let i = 0; i <= 240; i++) { const t = TAU * i / 240, r = R * (1 - depth + depth * cos(lobes * t + TAU * j / n)); c.lineTo(r * cos(t), r * sin(t)); } c.stroke(); }
      if (hole) { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, hole, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; } return q;
    };
    const wheels = [...marks.water.map((q, i) => [rosette(q, PALE), q[4], q[5], [1, -1.5][i]]), [rosette(marks.crest, SOFT, .44), marks.crest[4], marks.crest[5], 2.2]];

    /* a stroke of the pen up to its nth point, as one shape: thin where it starts and where it ends */
    function stroke(P, n = P.length) {
      const p = new Path2D(), L = [], R = []; if (n < 2) return p;
      for (let i = 0; i < n; i++) { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (a[1] - b[1]) / l * P[i][2] / 2, v = (b[0] - a[0]) / l * P[i][2] / 2; L.push([P[i][0] + u, P[i][1] + v]); R.push([P[i][0] - u, P[i][1] - v]); }
      for (const q of [...L, ...R.reverse()]) p.lineTo(...q); p.closePath(); const [x, y, w] = P[n - 1]; p.moveTo(x + w / 2, y); p.arc(x, y, w / 2, 0, TAU); return p;
    }
    pile[2].ink = marks.signs[0].map(P => stroke(P)); pile[2].seal = { k: 1, roll: [1, 1] };

    /* ---------- the press ---------- */
    function* bite(from) {
      yield* s.tween(.10, k => lever.set(mix(from, -6, k)), s.in); squash.v = -7; jolt.v = 5; speed = .5; top().relief = true; for (const q of sway) q.v += s.rnd(-1.4, 1.4); yield* s.wait(.24);
    }
    function* squeeze(twice) {
      const a = lever.x; yield* s.tween(a > 5 ? .20 : .30, k => lever.set(mix(a, 28, k)), s.out); yield* s.wait(.08); yield* bite(28);
      if (twice) { yield* s.tween(.13, k => lever.set(mix(-6, 13, k)), s.out); yield* bite(13); } lever.to = UP; yield* s.wait(.26);
    }
    const room = () => clamp((document.documentElement.clientWidth - s.origin()[0]) / s.css - s.w / 2 + .7, 1.6, 2.9);      // how far it slides back: 2.9 cm, but on a phone its grip must not run off the screen
    const slide = (to, d) => { const a = slid, q = top(); s.run(s.tween(.30, k => { if (!pulled) q.x = DESK.x + Math.sign(to - a) * .10 * s.bump(k); })); return s.tween(d, k => slid = mix(a, to, k), s.slow); };      // it drags the sheet along a little

    /* ---------- the finished sheet: out to the left, round the edge, under the pile ---------- */
    const EDGE = [-7.46, .1, 1.2 * RAD];                                                             // the left edge of the whole pile, and its slope
    function* away() {
      const q = top(), n = pile[1], from = { ...n }, far = 1.5 + .15 * (2.9 - back), put = (u, a = 0) => { q.x = DESK.x - u * cos(A0); q.y = DESK.y - u * sin(A0); q.a = A0 + a; }; above = 2; n.low = false; n.shade = 1; pulled = { q, r: 9 };
      s.run(s.tween(.40, k => pen.lift = .05 * s.bump(k), s.linear)); yield* s.tween(.42, k => put(far * k), s.slow); yield* s.tween(.62, k => pulled.r = 1 / mix(1 / 9, 1 / 1.1, k), s.inout);      // what hangs over the edge begins to sag
      s.run(function* () { yield* s.wait(.30); s.run(s.tween(.25, k => n.shade = 1 - k)); yield* s.tween(.42, k => { n.x = mix(from.x, DESK.x, k); n.y = mix(from.y, DESK.y, k); n.a = mix(from.a, DESK.a, k); }, s.back); });
      const lean = s.rnd(4, 7) * RAD; yield* s.tween(.64, k => { pulled.r = mix(1.1, .16, clamp(k * 3)); put(mix(far, W + .85, k), lean * sin(PI * k)); }, x => x * x * (2.2 - 1.2 * x));
      pile.pop(); pile.unshift(q); pulled = null; above = 1; Object.assign(q, { ink: [], seal: null, relief: false, low: true });
      const [x, y, a] = s.pick([[-.02, -.10, 5.2], [.06, -.02, 2.4], [-.05, .02, -4.8], [.02, .04, 3.8]].filter(t => abs(t[2] - pile[1].a / RAD) > 1.8)), e = (a + s.rnd(-.5, .5)) * RAD;
      s.run(s.tween(.44, k => { q.x = mix(DESK.x - .5, DESK.x + x, k); q.y = DESK.y + y; q.a = mix(A0, e, k); }, s.back));
    }

    /* ---------- the pen. The hand glides along, the nib does the loops: that is what makes the pen swing ---------- */
    const go = (to, d, hop, ease = s.slow) => { const f = { ...pen }; return s.tween(d, k => { const e = ease(k); for (const n in to) pen[n] = mix(f[n], to[n], e); pen.lift = mix(f.lift, 0, e) + hop * s.bump(k); }, s.linear); };
    const hold = (x, y) => { const dx = hand[0].x - x, dy = hand[1].x - y; Object.assign(pen, { x, y, a: atan2(dy, dx), tip: 34 + 9 * (3.1 - hypot(dx, dy)) }); };      // the nib is here, the hand where it has got to
    function* sign() {
      const q = top(), GRIP = [3.1 * cos(-33 * RAD), 3.1 * sin(-33 * RAD)]; let n; do n = Math.floor(s.rnd(marks.signs.length)); while (n === last); last = n;
      for (const [i, P] of marks.signs[n].entries()) {
        const [x, y] = on(q, P[0][0], P[0][1]), len = [0], id = q.ink.length; if (!i) { hand[0].set(x + GRIP[0]); hand[1].set(y + GRIP[1]); yield* go({ x, y, a: atan2(GRIP[1], GRIP[0]), tip: 34 }, .60, .10); }
        else { const { x: x0, y: y0 } = pen; hand[0].to = x + GRIP[0]; hand[1].to = y + GRIP[1]; yield* s.tween(.24, k => { const e = s.inout(k); hold(mix(x0, x, e), mix(y0, y, e)); pen.lift = .05 * s.bump(k); }, s.linear); }
        for (let j = 1; j < P.length; j++) len.push(len[j - 1] + hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); const L = len.at(-1); let j = 0;
        yield* s.tween(.35 + .16 * L, k => { while (j < P.length - 1 && len[j] < k * L) j++; const [x, y] = on(q, P[j][0], P[j][1]); hand[0].to = x + GRIP[0]; hand[1].to = y + GRIP[1]; hold(x, y); q.ink[id] = stroke(P, j + 1); }, x => .55 * x + .45 * s.inout(x)); q.ink[id] = stroke(P);
      }
      yield* s.wait(.05); s.run(go(REST, .60, .10)); yield* s.wait(.34);
    }

    /* ---------- the star and its ribbons ---------- */
    function* stick() {
      const q = top(), i = strip.full.indexOf(true), [x0, y0] = place(i), h = s.home('seal'), o = s.home('sheet'), x1 = q.x + h[0] - o[0], y1 = q.y + h[1] - o[1], K = .556, a0 = B + i * 90 / 7 * RAD - A0, a1 = s.pick([-1, 1]) * TAU, arc = s.rnd(.7, 1.5);
      strip.full[i] = false; star = { x: x0, y: y0, k: K, a: a0 }; tug.v = 1; yield* s.tween(.16, k => star.k = K * (1 + .18 * k), s.out);
      yield* s.tween(.66, k => { const e = s.inout(k); star.x = mix(x0, x1, e); star.y = mix(y0, y1, e) + arc * 4 * k * (1 - k); star.a = mix(a0, a1, e); star.k = mix(K * 1.18, 1.34, s.out(k)); }, s.linear);
      yield* s.tween(.11, k => star.k = mix(1.34, 1, k), s.in); star = null; const g = q.seal = { k: 1, roll: [0, 0] }; s.run(s.tween(.36, k => g.k = 1 - .085 * sin(3 * PI * k) * (1 - k) * (1 - k) * 1.6, s.linear));
      for (const j of [0, 1]) s.run(function* () { yield* s.wait(.04 + .10 * j); sway[j].set((j ? 1 : -1) * .12); sway[j].to = 0; yield* s.tween(.46, k => g.roll[j] = k, s.inout); sway[j].v = (j ? 1 : -1) * 1.4; }); yield* s.wait(.95);
    }
    function* refill() {                                                                            // the empty strip goes under the pile, a full one comes out
      const put = k => { strip.x = -6.8 * k; strip.y = -1.7 * k; }; yield* s.tween(.46, put, s.in3); strip.full = [true, true, true]; yield* s.wait(.15); yield* s.tween(.60, k => put(1 - k), s.back);
    }

    s.run(function* () {
      yield* s.wait(.45);
      for (let n = 0; ; n++) {
        yield* squeeze(n && s.rnd() < .35); back = room(); s.run(slide(back, .60)); yield* s.wait(.32); yield* away(); const dry = !strip.full.includes(true); if (dry) s.run(refill()); yield* s.wait(.40);
        for (const f of n && !dry && s.rnd() < .4 ? [stick, sign] : [sign, stick]) yield* f(); yield* slide(0, .52); yield* s.wait(.06);
      }
    });

    /* ---------- one picture ---------- */
    const { lift: LIFT, tip: TIP } = marks, near = (l, v) => l.reduce((b, q, i) => abs(q - v) < abs(l[b] - v) ? i : b, 0), paper = new Path2D(); paper.rect(-W / 2 - .02, -H / 2 - .02, W + .04, H + .04);
    const ahead = (q, a) => 8.36 + (q * cos(a * RAD) - 8.36) * CAM / (CAM - q * sin(a * RAD));      // how far from its hinge a point q cm along the raised lever is seen: the camera stood 8.36 cm from the hinge
    const part = (q, n, turn = 0, k = 1) => { const h = s.home(n), o = s.home('sheet'), r = q.a - A0, u = h[0] - o[0], v = h[1] - o[1]; s.at(n, q.x + u * cos(r) - v * sin(r), q.y + u * sin(r) + v * cos(r), r + turn, k, k); };

    const under = s.sheet(-W / 2 - .02, -H / 2 - .02, W + .04, H + .04); let dotted = 0;               // the shade of a sheet that lies under another one, printed once: Safari takes long to fill in dots
    const dim = () => { if (dotted !== under.k) { dotted = under.k; under.clear(); under.c.fillStyle = s.tint('white', 1); under.c.fill(paper); } return under; };
    function sheet(q) {
      const c = s.c; if (q.low) return s.at('rim', q.x, q.y, q.a - marks.turn[1] * RAD); s.at('sheet', q.x, q.y, q.a - A0); c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.globalCompositeOperation = 'multiply';
      for (const [w, x, y, v] of wheels) s.lay(w, x, y, wheel * v); if (q.shade > 0) s.lay(dim(), 0, 0, 0, 1, 1, q.shade);
      c.globalCompositeOperation = 'source-over'; c.fillStyle = s.INK; for (const p of q.ink) c.fill(p); c.restore(); if (q.relief) part(q, 'relief'); if (q.seal) { ribbon(q, 0); ribbon(q, 1); part(q, 'seal', 0, q.seal.k); }
    }
    function ribbon(q, i) {
      const u = q.seal.roll[i], n = 'tail' + i; if (u <= 0) return; if (u >= 1) return part(q, n, sway[i].x);
      const c = s.c, h = s.home(n), o = s.home('sheet'), r = q.a - A0, x = h[0] - o[0], y = h[1] - o[1], a = [-14, 12][i] * RAD + A0, l = [2.15, 2.30][i] * u, R = .05 + .13 * Math.sqrt(1 - u), p = new Path2D();
      c.save(); c.translate(q.x + x * cos(r) - y * sin(r), q.y + x * sin(r) + y * cos(r)); c.rotate(r + sway[i].x + a); c.save(); c.beginPath(); c.rect(-.5, -l, 1, l + .5); c.clip(); s.at(n, 0, 0, -a); c.restore();
      const gap = .32 * clamp((l - [2.15, 2.30][i] + CUT) / CUT); for (const [a, b] of gap > 0 ? [[-.32, -gap], [gap, .32]] : [[-.32, .32]]) if (b - a > .03) p.roundRect(a, -l - R, b - a, 2 * R, min(R, .05, (b - a) / 2)); s.shape(p, 'accent', s.EDGE, 1);
      if (R > .07 && !gap) { c.beginPath(); c.moveTo(-.32, -l + R * .25); c.lineTo(.32, -l + R * .25); s.line(null, .02); } c.restore();      // what is still rolled up
    }
    function leaving({ q, r }) {                                                                    // flat up to the edge of the pile, then bent round it
      const c = s.c, [fx, fy, fa] = EDGE, face = () => { c.save(); c.rotate(-fa); c.translate(-fx, -fy); sheet(q); c.restore(); }, end = r * PI / 2, g = q.a - fa, X = (q.x - fx) * cos(fa) + (q.y - fy) * sin(fa), Y = (q.y - fy) * cos(fa) - (q.x - fx) * sin(fa), far = clamp(W / 2 * cos(g) + H / 2 * abs(sin(g)) - X, .01, end), n = ceil(far / r / .53); c.save(); c.translate(fx, fy); c.rotate(fa); c.save(); c.beginPath(); c.rect(0, -9, 14, 18); c.clip(); face(); c.restore();
      for (let i = 0; i < n; i++) { const p0 = far * i / n, p1 = far * (i + 1) / n, x0 = -r * sin(p0 / r), x1 = -r * sin(p1 / r), k = (x0 - x1) / (p1 - p0); c.save(); c.beginPath(); c.rect(x1 - .01, -9, x0 - x1 + .02, 18); c.clip(); c.transform(k, 0, 0, 1, k * p0 + x0, 0); face(); c.restore(); }
      c.beginPath();                                                                                // the edge that goes under, or the bend where it has gone
      for (let i = 0; i <= 10; i++) { const y = H * (i / 10 - .5), x = max(-W / 2, (y * sin(g) - end - X) / cos(g)), u = X + x * cos(g) - y * sin(g); c.lineTo(u > 0 ? u : -r * sin(min(-u / r, PI / 2)), Y + x * sin(g) + y * cos(g)); } s.line(null, .054); c.restore();
    }

    return () => {
      const c = s.c, dt = s.dt, J = jolt.x; if (s.t > .45) speed += (.035 - speed) * s.ease(1.1, dt); wheel += speed * dt;
      s.at('strip', bx + strip.x, by + strip.y + .5 * J, tug.x + .10 * J, 1 + .10 * J, 1 + .10 * J); strip.full.forEach((f, i) => { const [x, y] = place(i); s.at(f ? 'wafer' : 'gone', x, y + .5 * J, tug.x + (f ? (i - 1) * 90 / 7 * RAD : 0)); });
      s.put('cap', .1 * J, .6 * J, -.22 * J, 1 + .16 * J, 1 + .16 * J); for (const q of pile.slice(0, -above)) sheet(q);
      const body = f => { const k = 1 + squash.x * .16; c.save(); c.translate(PX + slid, PY); c.scale(k, k); c.translate(-PX, -PY); f(); c.restore(); }; body(() => s.put('base')); for (const q of pile.slice(-above)) if (q !== pulled?.q) sheet(q); if (pulled) leaving(pulled);
      body(() => {
        const a = lever.x, i = near(LIFT, a), [px, py] = s.home('lever'), x1 = ahead(3.88, a), g = (ahead(6.64, a) - x1) / 2.76, w = CAM / (CAM - 5.2 * sin(a * RAD)), r = 1 - .07 * clamp(-a / 6), l = ahead(10.72, a);
        s.put('head'); s.put('ram', 0, 0, 0, r, r); s.at('guide', px + x1, py, 0, g, w); s.at('coil', px + x1, py, 0, g * clamp(a < 0 ? 1 + a / 6 * .36 : 1 + a / 20 * .12, .5, 1.2), w); if (abs(a) < 1.5) s.put('lever', 0, 0, 0, l / ahead(10.72, 0)); else s.put('lift', 0, 0, 0, l / ahead(10.72, LIFT[i]), 1, i);
      });
      { const z = 1 + pen.lift + .10 * J, i = near([0, ...TIP], pen.tip), len = v => cos(v * RAD) * 25 / (25 - 5.9 * sin(v * RAD)); c.save(); c.translate(pen.x, pen.y + .4 * J); c.rotate(pen.a); c.scale(z * len(pen.tip) / len(i ? TIP[i - 1] : 0), z); c.rotate(23 * RAD); i ? s.at('write', 0, 0, 0, 1, 1, i - 1) : s.at('pen', 0, 0); c.restore(); }
      if (star) s.at('seal', star.x, star.y, star.a, star.k, star.k);
    };
  },
};
