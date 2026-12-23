/* One mouse, two computers.
   A hand that is not drawn works with the mouse: quick strokes, rests, clicks, a turn of the wheel. Every click sends an orange pulse through the cable; the Y-piece lets it through to one plug only,
   and that plug jumps forward. Then the mouse is swept across, up for the upper computer, down for the lower one: the plug that had it lets go, its orange light runs back through its cable, turns round
   in the Y-piece, whose channel switches over, and arrives in the other plug, which snaps in. The cable is a springy line that swings after everything.
   With a visitor's pointer over the drawing the mouse follows it: upper half, upper computer; lower half, lower computer; it clicks when the visitor does, or when the pointer comes to rest.                */
const { sin, cos, min, max, abs, hypot, floor, atan2, asin, acos, sqrt, PI, exp } = Math;
const EDGE = .036, R = .15, INK = '#2018a8', DEEP = ['#4d56da', '#343ab9'], SHINE = '#aeb8ff';
const PLUG = { A: { on: .28, off: -.95 }, C: { on: -.16, off: -.95 } };                 // where a plug stands while its computer has the mouse, and while it has not, cm from its place in the drawing

/* A cable is drawn, not photographed, because it bends: a rod that remembers the shape in which it lies, keeps its length, has some weight and rubs on the paper.
   d: how far each of its nodes has moved from its place. A step solves the whole rod at once (a band matrix), so nothing can start to shake.                      */
class Cable {
  constructor(p, gaps, { gap = .34, stiff = 16000, drag = 4, end = null, ends = [.2, .32] } = {}) {
    const l = this.l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = this.len = l.at(-1), n = this.n = Math.round(L / gap) + 1, g = L / (n - 1), N = 2 * n; this.p = p;
    const at = d => { let i = 0; while (i < l.length - 2 && l[i + 1] < d) i++; const k = (d - l[i]) / (l[i + 1] - l[i]); return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k]; }, q = this.q = Array.from({ length: n }, (_, i) => at(i * g));
    const K = this.K = new Float64Array(N * 6), add = (r, k) => r.forEach(([i, a]) => r.forEach(([j, b]) => { if (i >= j) K[i * 6 + i - j] += k * a * b; })), kb = stiff / g ** 4;
    for (let i = 1; i < n - 1; i++) { let x = q[i + 1][0] - q[i - 1][0], y = q[i + 1][1] - q[i - 1][1]; const h = hypot(x, y); x /= h; y /= h; add([-1, 0, 1].flatMap(j => [[2 * (i + j), (j ? 1 : -2) * -y], [2 * (i + j) + 1, (j ? 1 : -2) * x]]), kb); }          // bending
    for (let i = 0; i < n - 1; i++) { let x = q[i + 1][0] - q[i][0], y = q[i + 1][1] - q[i][1]; const h = hypot(x, y); x /= h; y /= h; add([[2 * i, -x], [2 * i + 1, -y], [2 * i + 2, x], [2 * i + 3, y]], 12 * kb); }                                              // stretching
    this.m = new Float64Array(N).fill(1); this.c = new Float64Array(N).fill(drag); this.free = [4, end ? N : N - 4]; if (end) { for (let i = N - 4; i < N; i++) { this.m[i] = end.mass; this.c[i] = end.mass * end.drag; } for (const i of [N - 4, N - 3]) { add([[i, 1], [i + 2, 1]], end.hold); add([[i, -1], [i + 2, 1]], end.keep); } }      // the Y-piece hangs on the end: heavy, and held by the paper, in its place and still more in its direction
    this.d = new Float64Array(N); this.v = new Float64Array(N); this.to = new Float64Array(N); this.b = new Float64Array(N); this.A = new Float64Array(N * 6); this.h = 0; this.lag = .0016; this.ends = ends;
    this.u = l.map(d => { const u = min(n - 1.0001, d / g), i = floor(u), f = u - i; return [i, (-f + 2 * f * f - f ** 3) / 2, (2 - 5 * f * f + 3 * f ** 3) / 2, (f + 4 * f * f - 3 * f ** 3) / 2, (f ** 3 - f * f) / 2]; });
    this.X = new Float64Array(p.length); this.Y = new Float64Array(p.length); this.tx = new Float64Array(p.length); this.ty = new Float64Array(p.length); this.r = new Float64Array(p.length).fill(R);
    this.shine = []; let run = []; l.forEach((d, i) => { if (gaps.some(([a, b]) => a < d && d < b)) { if (run.length > 3) this.shine.push(run); run = []; } else run.push(i); }); if (run.length > 3) this.shine.push(run); this.shape();
  }
  hold(i, f) { const [x, y] = this.q[i], [a, b] = f(x, y); this.to[2 * i] = a - x; this.to[2 * i + 1] = b - y; }
  step(h) {
    const { K, A, m, c, d, v, to, b } = this, N = d.length, [a, z] = this.free, e = this.lag / h;
    if (abs(h - this.h) > 1e-6) { this.h = h; this.factor(h, e); }
    const w = i => e * d[i] - (i < a || i >= z ? (1 + e) * to[i] : 0);
    for (let i = a; i < z; i++) { let s = m[i] / h / h * (d[i] + h * v[i]) + c[i] / h * d[i]; for (let j = max(0, i - 5); j <= min(N - 1, i + 5); j++) s += (j <= i ? K[i * 6 + i - j] : K[j * 6 + j - i]) * w(j); for (let j = max(a, i - 5); j < i; j++) s -= A[i * 6 + i - j] * b[j]; b[i] = s / A[i * 6]; }
    for (let i = z - 1; i >= a; i--) { let s = b[i]; for (let j = i + 1; j <= min(z - 1, i + 5); j++) s -= A[j * 6 + j - i] * b[j]; b[i] = s / A[i * 6]; }
    for (let i = 0; i < N; i++) { const x = i < a || i >= z ? to[i] : b[i]; v[i] = (x - d[i]) / h; d[i] = x; }
  }
  factor(h, e) { const { K, A, m, c } = this, [a, z] = this.free; for (let i = a; i < z; i++) { for (let j = max(a, i - 5); j <= i; j++) { let s = K[i * 6 + i - j] * (1 + e) + (i === j ? m[i] / h / h + c[i] / h : 0); for (let q = max(a, i - 5); q < j; q++) s -= A[i * 6 + i - q] * A[j * 6 + j - q]; A[i * 6 + i - j] = i === j ? sqrt(s) : s / A[j * 6]; } } }
  room(l) { return min(1, max(0, (min(l - this.ends[0], this.len - this.ends[1] - l)) / .4)); }        // how much a pulse may swell the cable there: nothing where a strain relief sits tight around it
  shape() {
    const { d, n, u, p, X, Y, tx, ty } = this, m = p.length, D = (i, k) => i < 0 ? 2 * d[k] - d[2 + k] : i >= n ? 2 * d[2 * n - 2 + k] - d[2 * n - 4 + k] : d[2 * i + k];
    for (let j = 0; j < m; j++) { const [i, a, b, c, e] = u[j]; X[j] = p[j][0] + a * D(i - 1, 0) + b * D(i, 0) + c * D(i + 1, 0) + e * D(i + 2, 0); Y[j] = p[j][1] + a * D(i - 1, 1) + b * D(i, 1) + c * D(i + 1, 1) + e * D(i + 2, 1); }
    for (let j = 0; j < m; j++) { const a = max(0, j - 1), b = min(m - 1, j + 1), x = X[b] - X[a], y = Y[b] - Y[a], h = hypot(x, y); tx[j] = x / h; ty[j] = y / h; }
  }
  at(s) { const { l, X, Y, tx, ty } = this; s = min(this.len - 1e-6, max(0, s)); let a = 0, b = l.length - 1; while (b - a > 1) { const c = (a + b) >> 1; l[c] <= s ? a = c : b = c; } const k = (s - l[a]) / (l[b] - l[a]); return [X[a] + (X[b] - X[a]) * k, Y[a] + (Y[b] - Y[a]) * k, tx[a] + (tx[b] - tx[a]) * k, ty[a] + (ty[b] - ty[a]) * k]; }
}


export default {
  pad: [1.5, 1.8, 1.2, 1.3],

  play(s) {
    const { c, marks, clamp, mix } = s, [MX, MY] = marks.mouse, [JX, JY] = s.home('joint'), main = new Cable(marks.main, marks.gaps.main, { end: { mass: 9, drag: 12, hold: 4500, keep: 110000 }, ends: [.12, .22] }), arm = { A: new Cable(marks.A, marks.gaps.A, { gap: .3 }), C: new Cable(marks.C, marks.gaps.C, { gap: .3 }) }, all = [main, arm.A, arm.C];

    /* ---------- the hand ---------- */
    const hand = { x: s.spring(0, 700, 45), y: s.spring(0, 700, 45), turn: s.spring(0, 260, 24) }; let lean = 0, down = false, held = 1, rolled = 0, has = null;          // lean: what the wrist adds to the turn; has: which plug has the mouse, 'A' or 'C' (null: as in the drawing, both)
    const guest = () => s.t > .5 && s.mouse.in && s.mouse.idle < 2.4, zone = () => has || 'A';
    function* stroke(x, y, quick = 1, half) {                                                                      // one quick stroke along a slight arc: off fast, landing soft, then a tiny correction
      const a = hand.x.to, b = hand.y.to, l = hypot(x - a, y - b), bow = s.rnd(-.14, .14) * l, T = (.15 + .13 * l) * quick; lean = s.rnd(-.035, .035);
      for (let t = 0; t < T;) { t += yield; if (guest()) return; const k = min(1, t / T), e = k * k * k * (10 - 15 * k + 6 * k * k), h = bow * sin(PI * e) / (l || 1); hand.x.to = mix(a, x, e) - (y - b) * h; hand.y.to = mix(b, y, e) + (x - a) * h; if (half && e > .45) { half(); half = null; } }
    }
    function* click(n = 1) { for (let i = 0; i < n; i++) { press(); yield* s.wait(.13); down = false; yield* s.wait(.10); } }
    const press = () => { down = true; held = 0; rings.push({ t: 0 }); send(1); };
    function* scroll(way) { for (let i = 0, n = 4 + floor(s.rnd(3)); i < n; i++) { const a = rolled; if (i % 2 === 0) send(.5); yield* s.tween(.15, k => rolled = a + way * 2 * k); yield* s.wait(.05); } }
    function* wiggle() { const x = clamp(hand.x.to, -.75, .55), y = hand.y.to; for (const e of [.62, -.6, .55, -.5, .1]) { if (guest()) return; yield* stroke(x + e, y + .16 * e + s.rnd(-.06, .06), .50); } }      // where is the cursor?

    /* ---------- pulses ----------
       A pulse runs along a route: pieces of cable, the way through the Y-piece, the last bit inside a plug. */
    const pulses = [], rings = [], marksIn = [], fill = { A: 1, C: 1 }, plug = Object.fromEntries(['A', 'C'].map(k => [k, { x: s.spring(0, 620, 24), lamp: s.spring(0, 900, 34) }]));
    const upper = s.track(marks.way.map(([x, y]) => [x - JX, y - JY]), { sharp: true }), IN = 1.15, fork = marks.way.map(([x, y], i, l) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], h = hypot(b[0] - a[0], b[1] - a[1]); return [x - JX + (b[1] - a[1]) / h * .08, y - JY - (b[0] - a[0]) / h * .08]; }).find(q => q[1] > .004);           // the way from the white dot to the upper outlet; how far it is inside a plug to its thumb rest
    const via = k => [{ cable: main, len: main.len }, { way: k, len: upper.len + .3 }, { cable: arm[k], len: arm[k].len }, { len: IN }], over = (a, b) => [{ len: IN }, { cable: arm[a], len: arm[a].len, back: true }, { way: a, len: upper.len, back: true }, { way: b, len: upper.len }, { cable: arm[b], len: arm[b].len }, { len: IN }];
    const send = size => pulses.push({ route: null, d: 0, v: 18, size, to: null });                          // where it goes is decided in the Y-piece
    function reach(q) {                                                                                       // a pulse is where it was going
      const k = q.to, p = plug[k]; if (q.lamp) { p.x.to = PLUG[k].on; p.x.v += 7; p.lamp.to = 1; p.lamp.v = 9; marksIn.push({ k, t: -.07 }); } else if (has === k) { p.x.v += 9 * q.size; p.lamp.to = 1; p.lamp.v += 7 * q.size; if (q.size > .8) marksIn.push({ k, t: 0 }); }
    }
    function choose(k) {                                                                                      // the first pulse of all finds both ways open: one of them closes
      const o = k === 'A' ? 'C' : 'A'; has = k; plug[o].x.to = PLUG[o].off; plug[k].x.to = PLUG[k].on; s.run(s.tween(.22, e => fill[o] = 1 - e, s.inout));
    }
    function hand_over(k) {                                                                                   // the light of one plug goes over to the other. If it is still on its way, it turns round
      const o = has; if (!o || o === k) return; has = k; plug[o].x.to = PLUG[o].off; plug[o].x.v = -5; plug[o].lamp.to = 0; const route = over(o, k), q = pulses.find(p => p.lamp), way = { route, to: k, from: o };
      q ? Object.assign(q, way, { d: route.reduce((l, p) => l + p.len, 0) - q.d, v: 8 }) : pulses.push({ ...way, d: 0, v: 22, size: 1, lamp: true });
    }

    /* ---------- a day at the desk ---------- */
    s.run(function* () {
      const rest = function* (a, b) { yield* s.wait(s.rnd(a, b)); while (guest()) yield; }, spot = () => zone() === 'A' ? [s.rnd(-1.25, 1.0), s.rnd(.35, 1.4)] : [s.rnd(-1.25, 1.0), s.rnd(-.95, -.25)];
      const away = () => { let q, i = 0; do q = spot(); while (hypot(q[0] - hand.x.to, q[1] - hand.y.to) < .9 && i++ < 12); return q; };
      yield* s.wait(.46); yield* stroke(-1.1, 1.0); yield* s.wait(.10); if (!guest()) yield* click(); yield* rest(.62, .62); yield* stroke(.8, .75); yield* s.wait(.12); if (!guest()) yield* click(2); yield* rest(.8, .8);
      for (let first = true; ; first = false) {
        const to = zone() === 'A' ? 'C' : 'A'; yield* stroke(s.rnd(-.9, .6), to === 'A' ? 1.2 : -.9, 1.05, () => hand_over(to)); if (first || s.rnd() < .6) { yield* s.wait(.28); yield* wiggle(); yield* rest(.35, .6); } else yield* rest(.8, 1.1);
        for (let i = 0, n = first ? 2 : 2 + floor(s.rnd(2.2)); i < n; i++) {
          yield* stroke(...away()); for (let k = .65; s.rnd() < k; k -= .4) { yield* s.wait(s.rnd(.04, .22)); yield* stroke(...away(), .9); } yield* s.wait(s.rnd(.06, .2));
          if (guest()) { yield* rest(0, .4); continue; } if (i && s.rnd() < .4) yield* scroll(s.pick([-1, 1])); else yield* click(s.pick([1, 1, 2])); yield* rest(.45, 1.15);
        }
      }
    });

    /* ---------- the look of a cable ----------
       The render cuts its light into three steps with halftone dots between them. Here the same: bands of patterns whose dots shrink towards the light, laid where the side of the tube faces it. */
    const LX = -.4511, LY = .5514, LZ = .7018, STEPS = [[.262, .648], [.295, .568], [.33, .485], [.365, .402], [.398, .325], [.43, .262]], TURNS = 96, U = Math.SQRT2 / 11.46, [HX, HY] = marks.dots;
    const bands = STEPS.map(([lit]) => { const g = 2 * lit / .45 - 1, o = new Float32Array((TURNS + 1) * 2); for (let i = 0; i <= TURNS; i++) { const a = i / TURNS * 2 * PI, l = sin(a) * LX - cos(a) * LY, r = hypot(l, LZ), f = asin(l / r), w = g < r ? acos(max(-1, g / r)) : 0; o[2 * i] = g < r ? sin(max(-PI / 2, f - w)) : 0; o[2 * i + 1] = g < r ? sin(min(PI / 2, f + w)) : 0; } return o; });
    let dots = null, dotsAt = 0; const pattern = () => {                                                      // the dots lie exactly where the still picture has them
      const k = s.k, n = max(8, Math.round(U * k * 4)), frac = x => x - floor(x), a = .5 - frac((HX + HY) / 2 * .70710678), b = .5 - frac((HX - HY) / 2 * .70710678), q = 11.46 * .70710678, x = (a + b) / 2 / q, y = (a - b) / 2 / q;
      dots = STEPS.map(([, r]) => { const t = document.createElement('canvas'); t.width = t.height = n; const o = t.getContext('2d'); o.fillStyle = DEEP[0]; o.fillRect(0, 0, n, n); o.globalCompositeOperation = 'destination-out'; for (let i = 0; i <= 8; i++) for (let j = i & 1; j <= 8; j += 2) { o.beginPath(); o.arc(i * n / 8, j * n / 8, r * n / 8 * Math.SQRT2, 0, 2 * PI); o.fill(); } const p = c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().translate(x, y).scale(4 * U / n)); return p; }); dotsAt = k;
    };
    const band = (q, f) => { const { X, Y, tx, ty, r } = q, m = X.length; c.beginPath(); for (let i = 0; i < m; i++) { const w = f(i, 0, r[i]); c.lineTo(X[i] + ty[i] * w, Y[i] - tx[i] * w); } for (let i = m - 1; i >= 0; i--) { const w = f(i, 1, r[i]); c.lineTo(X[i] + ty[i] * w, Y[i] - tx[i] * w); } c.closePath(); c.fill(); };
    function tube(q) {
      const { X, Y, tx, ty, r } = q, m = X.length; if (dotsAt !== s.k) pattern(); c.fillStyle = INK; band(q, (i, b, r) => (b ? 1 : -1) * (r + EDGE)); c.fillStyle = DEEP[1]; band(q, (i, b, r) => (b ? 1 : -1) * r);
      const turn = q.turn ||= new Float32Array(m); for (let i = 0; i < m; i++) { const a = atan2(ty[i], tx[i]) / 2 / PI; turn[i] = (a - floor(a)) * TURNS; }
      bands.forEach((o, k) => { c.fillStyle = dots[k]; band(q, (i, b, r) => { const j = floor(turn[i]), f = turn[i] - j; return r * (o[2 * j + b] * (1 - f) + o[2 * j + 2 + b] * f); }); });
      c.beginPath(); for (const run of q.shine) run.forEach((i, n) => { const w = r[i] * .38 * (ty[i] * -.63 - tx[i] * .77), x = X[i] + ty[i] * w, y = Y[i] - tx[i] * w; n ? c.lineTo(x, y) : c.moveTo(x, y); }); c.lineCap = 'butt'; s.line(null, .0306, SHINE); c.lineCap = 'round';
    }
    const BODY = x => x > 0 ? sqrt(max(0, 1 - (x / .34) ** 2)) : clamp(1 + x / 1.5) ** .8;                      // a pulse: a round head, a tail that runs out, x cm from the middle of the head
    function bead(q, d, size, back) {                                                                          // the orange that fills the tube
      const o = [], e = []; for (let x = .34; x >= -1.5; x -= x > 0 ? .034 : .075) { const l = back ? d - x : d + x; if (l < 0 || l > q.len) continue; const [X, Y, tx, ty] = q.at(l), w = (R - .015 + (.015 + .085 * size) * q.room(l)) * BODY(x); o.push([X + ty * w, Y - tx * w]); e.push([X - ty * w, Y + tx * w]); }
      if (o.length < 2) return; const p = new Path2D(); [...o, ...e.reverse()].forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); s.line(p, .03); c.fillStyle = s.tint('accent'); c.fill(p);
    }

    /* ---------- one picture ---------- */
    const pose = (x, y, a, hx, hy) => { const q = cos(a), r = sin(a); return (X, Y) => [hx + x + (X - hx) * q - (Y - hy) * r, hy + y + (X - hx) * r + (Y - hy) * q]; };
    const mirror = k => k === 'A' ? 1 : -1; let dwell = 0, wasDown = false;

    return () => {
      const dt = s.dt, g = guest();

      /* a visitor's pointer leads the mouse */
      if (g) {
        const m = s.mouse; hand.x.to = clamp(m.x / 11.7, -1, 1) * 1.25 - .05; hand.y.to = clamp(m.y / 6.5, -1, 1) * 1.25 + .2; hand.x.k = hand.y.k = 260; hand.x.d = hand.y.d = 26;
        if (m.down && !wasDown) press(); if (!m.down && wasDown) down = false; if (m.y > .6 && has === 'C') hand_over('A'); if (m.y < -.6 && has === 'A') hand_over('C');
        const d = dwell; dwell = m.idle > .05 ? dwell + dt : 0; if (d < .55 && dwell >= .55 && !m.down) s.run(click());
      } else { dwell = 0; hand.x.k = hand.y.k = 700; hand.x.d = hand.y.d = 45; } wasDown = g && s.mouse.down;
      held += dt; hand.turn.to = clamp(-.05 * hand.x.x + lean - .0035 * hand.x.v, -.11, .11);

      /* cables: the mouse pulls at one end, the Y-piece hangs at the other */
      const x = hand.x.x, y = hand.y.x, a = hand.turn.x, body = pose(x, y, a, MX, MY); s.tells = { t: s.t, x, y, down, on: has };      // the two sheets of paper beside the plugs show its pointer (js/plots.js: upper, lower)
      if (dt) for (let i = 0; i < 2; i++) {
        const k = (i + 1) / 2; main.hold(0, body); main.hold(1, body); if (k < 1) for (let j = 0; j < 4; j++) main.to[j] = (main.d[j] + main.to[j]) / 2; main.step(dt / 2);
      }
      const e = 2 * main.n - 2, [ax, ay] = main.q.at(-2), [bx, by] = main.q.at(-1), jx = main.d[e], jy = main.d[e + 1], ja = atan2(by - ay + main.d[e + 1] - main.d[e - 1], bx - ax + main.d[e] - main.d[e - 2]) - atan2(by - ay, bx - ax), joint = pose(jx, jy, ja, bx, by);
      for (const k of ['A', 'C']) { const q = arm[k], n = q.n, px = plug[k].x.x, end = (X, Y) => [X + px, Y]; q.hold(0, joint); q.hold(1, joint); q.hold(n - 2, end); q.hold(n - 1, end); if (dt) q.step(dt); }

      /* pulses on their way */
      for (const q of all) q.r.fill(R); const beads = [], inWay = [];
      for (let i = pulses.length - 1; i >= 0; i--) {
        const q = pulses[i]; q.v += (q.gate ? 9 - q.v : 38 - q.v) * s.ease(q.gate ? 22 : 7, dt); q.d += q.v * dt; q.gate = false; if (!q.route && q.d > main.len - .2) { if (!has) choose(guest() && s.mouse.y < 0 ? 'C' : 'A'); q.to = has; q.route = via(has); }
        let d = q.d, gone = true; for (const p of q.route || [{ cable: main, len: main.len }]) {
          if (d < p.len + (p.cable ? 1.5 : 0) && d > -.5) { if (p.cable) { const at = p.back ? p.len - d : d; beads.push([p.cable, at, q.size, p.back]); const { l, r } = p.cable; for (let j = 0; j < l.length; j++) { const u = (l[j] - at) * (p.back ? -1 : 1), w = u > 0 ? .42 : .8; if (u < 1.2 && u > -2.2) r[j] = max(r[j], R + .115 * q.size * exp(-((u / w) ** 2)) * p.cable.room(l[j])); } } else if (p.way && d >= 0 && d < p.len) { q.gate = true; if (d < upper.len) inWay.push([p.way, p.back ? p.len - d : d, q]); } }
          d -= p.len; if (d < 0) { gone = false; break; }
        }
        if (q.lamp) { const a = IN + arm[q.from].len, w = upper.len; fill[q.from] = clamp((a + w - q.d) / w); fill[q.to] = clamp((q.d - a - w) / w); }          // the orange of the channel goes with it
        if (gone && q.route) { reach(q); if (q.lamp) { fill[q.from] = 0; fill[q.to] = 1; } pulses.splice(i, 1); }
      }

      for (const q of all) { q.shape(); tube(q); } for (const b of beads) bead(...b); c.fillStyle = INK;

      /* the Y-piece: white, with the channel and the dot on top */
      c.save(); c.translate(jx + bx, jy + by); c.rotate(ja); c.translate(-bx, -by); s.put('joint'); c.translate(JX, JY); c.lineCap = 'butt';
      const wedge = d => { c.beginPath(); c.moveTo(fork[0] - .16, 0); c.lineTo(fork[0] + d, fork[1] + d * .7); c.lineTo(fork[0] + d, -fork[1] - d * .7); c.closePath(); c.fill(); }; const half = (k, a, b, w, col) => { c.save(); c.scale(1, mirror(k)); s.line(upper.path(a, b), w, col); c.restore(); }, end = upper.len;
      for (const k of ['A', 'C']) { c.save(); c.scale(1, mirror(k)); const [x, y] = upper.at(end); c.beginPath(); c.moveTo(x - .02, y); c.lineTo(x + .012, y); s.line(null, .184); c.restore(); half(k, 0, end, .184); } wedge(.012);
      for (const k of ['A', 'C']) half(k, 0, end - .012, .136, s.tint('light')); c.fillStyle = s.tint(max(fill.A, fill.C) > .3 ? 'accent' : 'light'); wedge(-.012); c.fillStyle = INK; for (const k of ['A', 'C']) if (fill[k] > 0) half(k, 0, (end - .012) * fill[k], .136, s.tint('accent')); c.lineCap = 'round';
      for (const [k, d, q] of inWay) { const [x, y] = upper.at(d); s.shape(s.circle(x, y * mirror(k), .11 + .06 * q.size), 'accent', .02); } c.translate(-JX, -JY); s.put('dot'); c.restore();

      /* the plugs */
      for (const k of ['A', 'C']) { const p = plug[k], n = 'plug' + k, l = 'lamp' + k, z = p.lamp.x; s.put(n, p.x.x); if (z > .02) s.put(l, p.x.x, 0, 0, z, z); }
      for (let i = marksIn.length - 1; i >= 0; i--) {                                                          // and snap: short strokes fly off above and below, where it goes into its computer
        const q = marksIn[i]; if ((q.t += dt) > .22) { marksIn.splice(i, 1); continue; } if (q.t < 0) continue; const [, hy] = s.home('plug' + q.k), k = q.t / .22, X = 10.45, w = q.k === 'A' ? .66 : .50, r0 = mix(.10, .52, s.out(k)), r1 = mix(.30, .62, s.out(k)); c.beginPath();
        for (const u of [-1, 1]) for (const a of [78, 112, 146]) { const x = cos(a * PI / 180), y = sin(a * PI / 180) * u, f = a === 112 ? 1.15 : 1; c.moveTo(X + x * r0 * f, hy + u * w + y * r0 * f); c.lineTo(X + x * r1 * f, hy + u * w + y * r1 * f); } s.line(null, .055);
      }

      /* the mouse */
      s.at('boot', MX + x, MY + y, a); s.at('body', MX + x, MY + y, a); if (down || held < .06) s.at('press', MX + x, MY + y, a);
      for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; if ((q.t += dt) > .34) { rings.splice(i, 1); continue; } const k = s.out(q.t / .34), [X, Y] = body(MX - 1.32, MY + 3.05); c.globalAlpha = 1 - max(0, k - .6) / .4; s.line(s.circle(X, Y, mix(.12, .78, k)), mix(.13, .04, k), '#ff8a45'); c.globalAlpha = 1; }
      s.at('wheel', MX + x, MY + y, a, 1, 1, ((floor(rolled * 6) % 6) + 6) % 6);
    };
  },
};
