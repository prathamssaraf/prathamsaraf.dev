/* A mouse in an open field, and the line she leaves.
   She lives in bursts: off she goes along the wall, stops, listens and sniffs to both sides, turns and runs on; now and then she dares to cross the middle, and once in a while she sits down and washes her face.
   Her head decides, the shoulders follow, the back bends after them, and the feet step whenever the body has moved on over them: diagonal pairs, planted on the floor until they are needed again.
   The tracker never lets go: five orange points ride on her, the line grows behind the base of her tail while its oldest end is taken in, and the camera in the corner turns after her.
   A pointer that rests in the box makes her curious.                                                                                                                                 */
export default {
  pad: [0, 0, 0, 0],

  play(s) {
    const { c, marks, mix, clamp } = s, { sin, cos, atan2, hypot, abs, min, max, sign, floor, sqrt, exp, PI } = Math, TAU = 2 * PI, RAD = PI / 180;
    const B = marks.big, [CX, CY, ROOM] = marks.box, ORANGE = '#ff8a45', RUST = s.TONES.accent[2], LW = .017;      // size of the mouse; middle of the box and half its inside; the two oranges of the drawing; its pen
    const wrap = a => a - TAU * Math.round(a / TAU), soft = x => (x = clamp(x), x * x * (3 - 2 * x)), toward = (a, b, rate) => a + (b - a) * (1 - exp(-rate * s.dt));

    /* ---------- her spine: 44 little bones from the base of the tail (u = 0) to the nose (u = 4.4) ---------- */
    const K = 44, DU = .1, KS = 26, A = new Float64Array(K), X = new Float64Array(K + 1), Y = new Float64Array(K + 1), NA = new Float64Array(K + 1), NX = new Float64Array(K + 1), NY = new Float64Array(K + 1);
    const TRUNK = Array.from(A, (_, i) => soft(((i + .5) * DU - .4) / 2.5)), NECK = Array.from(A, (_, i) => soft(((i + .5) * DU - 2.35) / .95)), T0 = marks.turn.map(a => a * RAD);      // how much of the bend in the back, and of the turn of the head, each bone has
    const me = { x: 0, y: 0, rear: T0[0], front: T0[KS], head: T0[43] - T0[KS], headV: 0, v: 0, w: 0, len: 1, lenV: 0, lenTo: 1, wide: 1, poke: 0, gait: 0, sway: 0, old: 1, whisk: 0 };      // shoulders; where the rump, the shoulders and (seen from them) the head point; speed; ...
    const OLD = T0.map((a, i) => a - (me.rear + (me.front - me.rear) * TRUNK[i] + me.head * NECK[i]));      // what is special about her pose in the still picture; it fades as she starts
    { [me.x, me.y] = marks.rump; for (let i = 0; i < KS; i++) { me.x += DU * B * cos(T0[i]); me.y += DU * B * sin(T0[i]); } }

    function pose() {
      const bend = me.front - me.rear; for (let i = 0; i < K; i++) A[i] = me.rear + bend * TRUNK[i] + me.head * NECK[i] + me.old * OLD[i] + me.sway * sin(me.gait - i * .075);
      const d = i => DU * B * (i >= 23 && i < 32 ? me.len * (1 + me.poke / .9) : me.len); X[KS] = me.x; Y[KS] = me.y;
      for (let i = KS; i < K; i++) { X[i + 1] = X[i] + d(i) * cos(A[i]); Y[i + 1] = Y[i] + d(i) * sin(A[i]); } for (let i = KS - 1; i >= 0; i--) { X[i] = X[i + 1] - d(i) * cos(A[i]); Y[i] = Y[i + 1] - d(i) * sin(A[i]); }
      for (let i = 0; i <= K; i++) { NA[i] = i ? i < K ? (A[i - 1] + A[i]) / 2 : A[K - 1] : A[0]; NX[i] = -sin(NA[i]) * B * me.wide; NY[i] = cos(NA[i]) * B * me.wide; }
    }
    const on = (u, v = 0) => { const q = clamp(u / DU, 0, K - 1e-6), i = floor(q), t = q - i; return [X[i] + (X[i + 1] - X[i]) * t + v * (NX[i] + (NX[i + 1] - NX[i]) * t), Y[i] + (Y[i + 1] - Y[i]) * t + v * (NY[i] + (NY[i + 1] - NY[i]) * t)]; };      // a point on her: u along the back, v to her left
    const lean = u => { const q = clamp(u / DU, 0, K - 1e-6), i = floor(q); return NA[i] + (NA[i + 1] - NA[i]) * (q - i); };
    const EAR = (sd, r = .36, w = ears[sd > 0 ? 0 : 1].x) => { const [x, y] = on(3.17, sd * .40), a = lean(3.17) + sd * 98 * RAD + w; return [x + r * B * cos(a), y + r * B * sin(a)]; };
    const ears = [{ x: 0, v: 0, to: 0 }, { x: 0, v: 0, to: 0 }];
    function walls() {                                               // the wall is harder than she is: whatever sticks out pushes all of her back
      let l = 0, r = 0, b = 0, t = 0; const near = ([x, y], q) => { r = max(r, x + q - CX - ROOM); l = max(l, CX - ROOM - x + q); t = max(t, y + q - CY - ROOM); b = max(b, CY - ROOM - y + q); };
      near(on(4.4), .12); for (const sd of [1, -1]) near(EAR(sd), .52); for (const u of [.5, 1, 1.5, 2.1]) near(on(u), .93 * B * me.wide * (u < .8 ? .75 : 1) + .03); near(on(0), .2); if (l || r || b || t) { me.x += l - r; me.y += b - t; for (let i = 0; i <= K; i++) { X[i] += l - r; Y[i] += b - t; } }
    }

    /* ---------- her feet ---------- */
    const FEET = [['front_l', 3.02, .66, 3.50, .56, 20], ['front_r', 3.02, -.66, 2.55, -.74, -10], ['hind_l', 1.27, .97, .92, .98, 14], ['hind_r', 1.27, -.97, 1.62, -.97, -12]].map(([n, u, v, u0, v0, a], i) => ({ n, u, v, u0, v0, a: a * RAD, pair: i === 0 || i === 3 ? 0 : 1, t: 1, d: .1 }));      // where each one belongs, and where it stands in the still picture
    const home = f => { if (f.u < 2) return on(f.u, f.v); const q = cos(me.front), r = sin(me.front), a = (f.u - 2.6) * B * me.len, b = f.v * B; return [me.x + a * q - b * r, me.y + a * r + b * q]; };      // the front feet belong to the shoulders, whatever the head does
    pose(); for (const f of FEET) { [f.x, f.y] = on(f.u0, f.v0); f.turn = lean(f.u0); [f.hx, f.hy] = home(f); f.vx = f.vy = 0; }
    function step(dt) {
      let turn = null; const busy = [0, 1].map(p => FEET.some(f => f.pair === p && f.t < .82));
      for (const f of FEET) {
        const [x, y] = home(f); f.vx = toward(f.vx, dt ? (x - f.hx) / dt : 0, 30); f.vy = toward(f.vy, dt ? (y - f.hy) / dt : 0, 30); f.hx = x; f.hy = y; const v = hypot(f.vx, f.vy), D = f.D = .56 + .058 * min(v, 14), dx = x - f.x, dy = y - f.y; f.speed = v;
        if (f.t >= 1) { const behind = v > .8 ? (dx * f.vx + dy * f.vy) / v : 0, off = hypot(dx, dy), out = v > .8 ? abs(dx * f.vy - dy * f.vx) / v : off; if ((behind > D / 2 || out > .27) && !busy[1 - f.pair]) turn = f.pair; f.late = off > .5 + .012 * v; }
      }
      for (const f of FEET) if ((f.pair === turn || f.late) && f.t >= 1) { f.late = false; f.t = 0; f.fx = f.x; f.fy = f.y; f.ft = f.turn; f.d = clamp(.86 * f.D / max(f.speed, .1), .075, .15); }
      for (const f of FEET) if (f.t < 1) {
        f.t = min(1, f.t + dt / f.d); const k = soft(f.t), v = max(f.speed, .01), lead = f.D / 2 * min(1, v / 2.5), left = (1 - f.t) * f.d, x = clamp(f.hx + f.vx * left + f.vx / v * lead, CX - ROOM + .3, CX + ROOM - .3), y = clamp(f.hy + f.vy * left + f.vy / v * lead, CY - ROOM + .3, CY + ROOM - .3);
        f.x = mix(f.fx, x, k); f.y = mix(f.fy, y, k); f.turn = f.ft + wrap((f.u < 2 ? lean(f.u) : me.front) - f.ft) * k;
      }
    }

    /* ---------- her tail: a soft whip that is dragged along ----------
       Pieces of one length, held together. Its muscles want a lazy S that wanders towards the tip, the floor slows it down and in the end holds it. The steps are always equally small, so that it swings alike on every screen. */
    const TN = marks.tail.length - 1, SEG = hypot(marks.tail[1][0] - marks.tail[0][0], marks.tail[1][1] - marks.tail[0][1]), BEND = 2 * SEG * cos(.14), tail = marks.tail.map(([x, y]) => ({ x, y, vx: 0, vy: 0, ox: x, oy: y, r: 0 })), curl = { at: 0, v: 0, t: 1, d: 1, a: 0 };
    const way0 = i => atan2(marks.tail[i + 1][1] - marks.tail[i][1], marks.tail[i + 1][0] - marks.tail[i][0]), LAID = tail.map((_, i) => i && i < TN ? wrap(way0(i) - way0(i - 1)) : 0);      // how it lies in the still picture
    const pull = (p, q, l, a, b) => { const x = q.x - p.x, y = q.y - p.y, d = hypot(x, y) || 1e-6, e = (d - l) / d / (a + b); p.x += x * e * a; p.y += y * e * a; q.x -= x * e * b; q.y -= y * e * b; };      // two points come to be l apart; a and b: how easily each of them gives way
    function drag(dt) {
      const [x1, y1] = on(0), p0 = tail[0], x0 = p0.x, y0 = p0.y, a = A[0] + me.sway * 2.2 * sin(me.gait + 1.1), n = max(1, Math.round(dt * 240)), h = dt / n, m = ROOM - .10, root = { x: 0, y: 0 };
      curl.v = toward(curl.v, .5 + .55 * me.v, 6); curl.at += curl.v * dt; let f = 0; if (curl.t < 1) { curl.t = min(1, curl.t + dt / curl.d); f = curl.a * sin(PI * soft(curl.t)); }
      for (let i = 1; i < TN; i++) { const u = i / TN; tail[i].r = mix((.22 + .08 * u) * sin(curl.at - u * 6.4) + f * .075 * u, LAID[i], me.old); }
      for (let j = 1; j <= n; j++) {
        p0.x = mix(x0, x1, j / n); p0.y = mix(y0, y1, j / n); root.x = p0.x + SEG * cos(a); root.y = p0.y + SEG * sin(a);
        for (let i = 1; i <= TN; i++) { const p = tail[i], v = hypot(p.vx, p.vy), k = v ? exp(-7 * h) * max(0, 1 - 40 * h / v) * min(1, 50 / v) : 0; p.ox = p.x; p.oy = p.y; p.x += p.vx * k * h; p.y += p.vy * k * h; }
        for (let r = 0; r < 4; r++) {
          for (let i = 0; i < TN; i++) {
            const p = i ? tail[i - 1] : root, o = tail[i], q = tail[i + 1], x = q.x - p.x, y = q.y - p.y, d = hypot(x, y) || 1e-6, l = 2 * SEG * sin(o.r / 2) / d, X = p.x - 2 * o.x + q.x + y * l, Y = p.y - 2 * o.y + q.y - x * l, A = i > 1 ? 1 / 6 : 0, B = i > 1 ? 1 / 3 : i ? .4 : 0, C = i > 1 ? 1 / 6 : i ? .2 : 1;
            p.x -= X * A; p.y -= Y * A; o.x += X * B; o.y += Y * B; q.x -= X * C; q.y -= Y * C; if (d < BEND) pull(p, q, BEND, i > 1 ? 1 : 0, 1);
          }
          for (let i = 1; i <= TN; i++) { const p = tail[i]; pull(tail[i - 1], p, SEG, i > 1 ? 1 : 0, 1); p.x = clamp(p.x, CX - m, CX + m); p.y = clamp(p.y, CY - m, CY + m); }
        }
        for (let i = 1; i <= TN; i++) { const p = tail[i]; if (hypot(p.x - p.ox, p.y - p.oy) < 40 * h * h) { p.x = p.ox; p.y = p.oy; } p.vx = (p.x - p.ox) / h; p.vy = (p.y - p.oy) / h; }
      }
    }

    /* ---------- the line behind her ---------- */
    const line = { p: [], ticks: [], len: 0, end: 0, x: 0, y: 0, x1: 0, y1: 0 }, RUNG = 24, SOFT = 14; let ropes = [];      // p: x, y, how far along; ropes: finished pieces of it
    { const t = s.track(marks.trail); for (let d = 0; d < t.len; d += .13) { const [x, y] = t.at(d); line.p.push([x, y, d]); } line.len = line.p.at(-1)[2]; for (const q of marks.ticks) { const d = q * t.len, [x, y, a] = t.at(d); line.ticks.push([x, y, a, d]); } [line.x, line.y] = [line.x1, line.y1] = line.p.at(-1); }
    const LONG = line.len; let first = 0, lit = 1;
    function draw_on() {                                             // the line grows at the base of her tail; what is too old goes
      const [rx, ry] = on(.10); line.x1 = toward(line.x1, rx, 20); line.y1 = toward(line.y1, ry, 20); const x = line.x = toward(line.x, line.x1, 20), y = line.y = toward(line.y, line.y1, 20), P = line.p, e = P.at(-1), d = hypot(x - e[0], y - e[1]);
      if (d > (me.v > 1 ? .13 : .7) && !mood.wash) for (let j = 1, m = Math.ceil(d / .21); j <= m; j++) {
        line.len += d / m; P.push([mix(e[0], x, j / m), mix(e[1], y, j / m), line.len]); let [a, b] = P[P.length - SOFT - 1]; for (let i = P.length - SOFT; i < P.length - 1; i++) { const q = P[i], n = P[i + 1], u = q[0], v = q[1]; q[0] = (a + 2 * u + n[0]) / 4; q[1] = (b + 2 * v + n[1]) / 4; a = u; b = v; }      // under her tail, the newest piece still settles into a smooth curve
        const o = P[P.length - SOFT - 1]; if (o[2] - line.ticks.at(-1)[3] > 1.27) { const q = P[P.length - SOFT]; line.ticks.push([o[0], o[1], atan2(q[1] - o[1], q[0] - o[0]), o[2]]); lit = 0; }
      }
      line.end = toward(line.end, line.len - LONG, 5); while (line.ticks[0][3] < line.end + .1) line.ticks.shift(); let n = 0; while (P[n + 1][2] < line.end) n++; if (n) { P.splice(0, n); first += n; }
    }

    /* ---------- what she has in mind ---------- */
    const to = { x: 0, y: 0, pace: 0, on: false, stop: false }, mood = { gaze: null, whisk: .25, sniff: 0, wash: 0, wide: 0, reach: 0, guest: false }; let rub = 0, far = 0;
    const lane = () => 1.52 + min(1.2, abs(s.rnd(-1, 1) + s.rnd(-1, 1)) * .6), spot = (w, t, d) => { const q = ROOM - d, r = t * ROOM; return [[CX + q, CY + r], [CX - r, CY + q], [CX - q, CY - r], [CX + r, CY - q]][w]; };      // a place d cm from wall w (right, top, left, bottom), t = -1 .. 1 along it
    let side = 1, way = 1, mile = 0, legs = 3, washed = 8, seen = null;      // the wall she follows, which way round, how far along it
    const next = () => { if (++mile > 2) { mile = 0; side = (side + way + 4) % 4; } return spot(side, way * [-.50, s.rnd(-.15, .15), .50][mile], lane()); };
    const seenWell = () => hypot(me.x + 1.4 * cos(me.front) - s.home('cam')[0], me.y + 1.4 * sin(me.front) - s.home('cam')[1]) > 2.9;      // not under the camera
    const called = () => { const m = s.mouse; return m.in && m.idle > .4 && m.idle < 25 && abs(m.x - CX) < ROOM - .1 && abs(m.y - CY) < ROOM - .1 && !(seen && s.t < seen.until && hypot(m.x - seen.x, m.y - seen.y) < 1.2) ? m : null; };
    function* rest(d) { while (d > 0) { if (called() && !mood.guest) return true; d -= yield; } }
    function* go(x, y, pace, stop) {                                 // she runs there; true if something else has caught her eye
      Object.assign(to, { x, y, pace, stop, on: true }); for (let t = 0; t < 3.5;) { const d = hypot(to.x - me.x, to.y - me.y), e = abs(wrap(atan2(to.y - me.y, to.x - me.x) - me.front)); if (d < (stop ? .3 : 1.5) || (d < 2 && e > 1.2)) break; if (called() && !mood.guest) return true; t += yield; } if (stop) to.on = false;
    }
    function* look(d) {                                              // she stops, listens and sniffs
      to.on = false; mood.whisk = 1; let q = s.pick([-1, 1]), k = 0; while (d > 0) { mood.gaze = q * s.rnd(.25, .95); q = s.rnd() < .8 ? -q : q; mood.sniff = s.rnd() < .7 ? 1 : 0; if (s.rnd() < .5) ears[floor(s.rnd(2))].to = s.rnd(-.35, .35); const h = min(d, s.rnd(.2, .48)); if (yield* rest(h)) { k = 1; break; } d -= h; } mood.gaze = null; mood.sniff = 0; mood.whisk = .25; ears[0].to = ears[1].to = 0; return !!k;
    }
    function* burst() { const n = s.pick([1, 2, 2, 3]), pace = s.rnd(7.5, 12); for (let i = 0; i < n; i++) { const [x, y] = next(); if (yield* go(x, y, pace, i === n - 1)) return; } yield* look(seenWell() ? s.rnd(.35, 1.2) : .3); }
    function* cross() {                                              // over the open middle, quickly
      const a = s.rnd(TAU), r = s.rnd(.3, 2.2), pace = s.rnd(8, 12), halt = s.rnd() < .4; if (yield* go(CX + r * cos(a), CY + r * sin(a), pace, halt)) return; if (halt && (yield* look(s.rnd(.4, .9)))) return;
      const dx = cos(me.front), dy = sin(me.front), kx = (sign(dx) * ROOM + CX - me.x) / (dx || 1e-6), ky = (sign(dy) * ROOM + CY - me.y) / (dy || 1e-6); side = kx < ky ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3; const k = min(kx, ky), hx = me.x + dx * k - CX, hy = me.y + dy * k - CY, t = [hy, -hx, -hy, hx][side] / ROOM, along = [dy, -dx, -dy, dx][side]; way = along > 0 ? 1 : -1;
      if (yield* go(...spot(side, clamp(t, -.6, .6), 2.9), pace, false)) return; mile = t * way > .2 ? 2 : t * way > -.3 ? 1 : 0; yield* go(...spot(side, clamp(t + .42 * way, -.62, .62), 1.6), pace, s.rnd() < .5); if (!to.on) yield* look(s.rnd(.4, 1.2));
    }
    function* back() { const q = [me.x - CX, me.y - CY], n = [[-1, 0], [0, -1], [1, 0], [0, 1]][side], l = [[0, 1], [-1, 0], [0, -1], [1, 0]][side]; way = -way; mile = 2 - mile; if (yield* go(me.x + n[0] * 2.4 + l[0] * way * .6, me.y + n[1] * 2.4 + l[1] * way * .6, 6, false)) return; yield* burst(); }      // she turns round, away from the wall
    function* wash() { to.on = false; washed = s.t; mood.wash = 1; mood.whisk = .1; for (const [i, d] of [.8, 1.1, .7, 1.2].entries()) { mood.gaze = s.rnd(-.3, .3); mood.wide = i % 2; if (yield* rest(d)) break; } mood.wash = 0; mood.gaze = null; yield* rest(.25); yield* look(s.rnd(.4, .8)); }
    function* visit() {                                              // somebody is there: she comes and sniffs
      mood.guest = true; const m = s.mouse, far = () => hypot(m.x - me.x, m.y - me.y), here = () => m.in; mood.whisk = .6; if (far() < 2.3) { const e = wrap(atan2(m.y - me.y, m.x - me.x) - me.front); if (abs(e) > .9 || far() < 1.3) yield* go(clamp(me.x + 3.4 * cos(me.front + (e > 0 ? -.5 : .5)), CX - 4.4, CX + 4.4), clamp(me.y + 3.4 * sin(me.front + (e > 0 ? -.5 : .5)), CY - 4.4, CY + 4.4), 11, false); }
      for (let t = 0; t < 3.2 && here();) { const d = far(); if (d < 2.72) break; Object.assign(to, { x: m.x + (me.x - m.x) / d * 2.35, y: m.y + (me.y - m.y) / d * 2.35, pace: d > 5 ? 10 : 6, stop: true, on: true }); t += yield; }
      seen = { x: m.x, y: m.y, until: s.t + 16 }; to.on = false; mood.whisk = 1; const there = () => here() && hypot(m.x - seen.x, m.y - seen.y) < 1.5, nosing = function* (d) { for (let t = 0; t < d && there();) { const e = wrap(atan2(m.y - me.y, m.x - me.x) - me.front); mood.gaze = clamp(e + .36 * sin(t * 4.6), -1.1, 1.1); mood.sniff = 1; mood.reach = .5 - .5 * cos(t * 3.4); t += yield; } };
      yield* nosing(s.rnd(.9, 1.3)); if (there() && far() > 2.1) { const d = far(); Object.assign(to, { x: m.x + (me.x - m.x) / d * 1.9, y: m.y + (me.y - m.y) / d * 1.9, pace: 3, stop: true, on: true }); yield* s.wait(.22); to.on = false; } yield* nosing(s.rnd(.7, 1.2));      // one step closer
      mood.reach = 0; seen.until = s.t + 14; mood.gaze = null; mood.sniff = 0; mood.whisk = .25; mood.guest = false; legs = 4;
      const w = [CX + ROOM - me.x, CY + ROOM - me.y, me.x - CX + ROOM, me.y - CY + ROOM]; side = w.indexOf(min(...w)); const l = [[0, 1], [-1, 0], [0, -1], [1, 0]][side], a = l[0] * cos(me.front) + l[1] * sin(me.front); way = a > 0 ? 1 : -1; mile = 1; yield* go(...spot(side, clamp(([me.y - CY, CX - me.x, CY - me.y, me.x - CX][side]) / ROOM + .4 * way, -.6, .6), 2), 9, false);
    }
    s.run(function* () {
      yield* s.wait(.45); mood.gaze = .5; mood.whisk = 1; yield* s.wait(.16); side = 1; way = 1; mile = 1; yield* go(CX + 2.3, CY + 3.3, 11, false); yield* go(...spot(1, .02, 1.7), 11, false); yield* go(...spot(1, .46, 1.6), 11, true); mile = 2; yield* look(.8);
      for (;;) {
        if (called()) yield* visit(); else if (--legs < 0) { legs = s.pick([3, 4, 5, 6]); yield* cross(); } else if (s.t - washed > 26 && seenWell() && s.rnd() < .5) yield* wash(); else if (s.rnd() < .16) yield* back(); else yield* burst(); yield;
      }
    });

    /* ---------- how she moves ---------- */
    function live(dt) {
      let bend = wrap(me.front - me.rear), aim = 0, speed = 0, turn = 0; me.old = max(0, me.old - (me.v > .5 ? dt / .5 : 0));
      if (to.on) {
        const d = hypot(to.x - me.x, to.y - me.y), e = wrap(atan2(to.y - me.y, to.x - me.x) - me.front), q = abs(e); aim = clamp(e * 1.15, -1.0, 1.0); speed = to.pace * (q < .35 ? 1 : mix(1, .5, clamp((q - .35) / .9))); if (to.stop) speed = min(speed, sqrt(2 * 34 * max(0, d - .22))); turn = clamp(e * 6, -6, 6) + .5 * sin(s.t * 2.3) + .35 * sin(s.t * 3.7 + 1); if (me.v < 1 && q > .5) speed = max(speed, 4);
      } else turn = clamp(wrap(me.front + me.head - me.front) - .75 * sign(me.head), 0, 9) * 0;
      me.v += clamp(speed - me.v, -46 * dt, 40 * dt); if (bend * turn > 0) turn *= clamp((1.40 - abs(bend)) / .25); me.w = toward(me.w, turn, 16); me.front += me.w * dt;
      me.rear += (me.v * sin(bend) / 1.85 + .30 * me.w * clamp(1.3 - me.v / 9) + bend * (me.v < 1.5 ? 1.1 : .3)) * dt; me.x += me.v * cos(me.front) * dt; me.y += me.v * sin(me.front) * dt;
      const look = mood.gaze ?? aim, hk = to.on ? 150 : 260; me.headV += ((clamp(look, -1.1, 1.1) - me.head) * hk - me.headV * (to.on ? 22 : 27)) * dt; me.head += me.headV * dt;
      me.gait += me.v * dt * TAU / 2.3; me.sway = toward(me.sway, .055 * clamp(me.v / 4), 8); me.whisk = toward(me.whisk, mood.whisk, 14); me.lenTo = mood.wash ? .86 : me.v > 2 ? 1.03 + .0022 * me.v : .985; me.lenV += ((me.lenTo - me.len) * 220 - me.lenV * 21) * dt; me.len += me.lenV * dt; me.wide = (1 + (1 - me.len) * .75) * (1 + .010 * sin(s.t * 15) * clamp(1 - me.v));
      me.poke = toward(me.poke, (mood.wash ? .07 * sin(rub) - .04 : 0) + (mood.sniff ? .055 * sin(s.t * 26) + .03 : 0) + mood.reach * .24, 24); for (const e of ears) { e.v += ((e.to - e.x) * 420 - e.v * 24) * dt; e.x += e.v * dt; }
      if (curl.t >= 1 && s.rnd() < dt * (me.v < 1 ? .9 : .15)) Object.assign(curl, { t: 0, d: s.rnd(.6, 1.2), a: s.rnd(.5, 1.5) * s.pick([-1, 1]) });
      pose(); walls(); step(dt); drag(dt); draw_on(); if (abs(me.front) > 20) { const k = TAU * Math.round(me.front / TAU); me.front -= k; me.rear -= k; }
    }

    /* ---------- the camera that never takes its eye off her ---------- */
    const [MX, MY] = s.home('cam'), EYE = 225 * RAD, pan = s.spring(0, 90, 15), curve = pts => { const p = [pts[0].map((v, i) => 2 * v - pts[1][i]), ...pts, pts.at(-1).map((v, i) => 2 * v - pts.at(-2)[i])], o = new Path2D(); o.moveTo(...pts[0]); for (let i = 1; i < p.length - 2; i++) for (let j = 1; j <= 10; j++) { const t = j / 10, q = k => .5 * (2 * p[i][k] + (p[i + 1][k] - p[i - 1][k]) * t + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t + (3 * p[i][k] - p[i - 1][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t ** 3); o.lineTo(q(0), q(1)); } return o; };
    function camera() {
      const a = pan.x, end = r => [MX + r * cos(EYE + a), MY + r * sin(EYE + a)], g = end(-1.0), g0 = [MX - cos(EYE), MY - sin(EYE)], dx = g[0] - g0[0], dy = g[1] - g0[1], [p, q, ...rest] = marks.cable, l = curve([g, end(-1.35), [p[0] + dx * .55, p[1] + dy * .55], [q[0] + dx * .2, q[1] + dy * .2], ...rest]);
      s.line(l, .242); s.line(l, .172, s.tint('mid', 2)); c.save(); c.translate(-.028, .028); s.line(l, .07, s.tint('mid', 1)); c.restore(); s.put('clips'); s.put('arm'); s.put('cam', 0, 0, a);
    }

    /* ---------- drawing her ---------- */
    const SKIN = s.home('skin').slice(2), SIDES = marks.sides, WIDE = marks.wide, [LX, LY, LZ] = marks.light;
    function pelt() {                                                // the straight skin, laid strip by strip along her spine; each strip is lit as it lies
      const k = s.k, ex = (s.pl + s.w / 2) * k, ey = (s.pt + s.h / 2) * k, piece = (f, a, b) => { const q = f[2] / f[6], l = Math.round((max(f[4], a) - f[4]) * q), r = Math.round((min(f[4] + f[6], b) - f[4]) * q); if (r > l) c.drawImage(s.art, f[0] + l, f[1], r - l, f[3], f[4] + l / q - a, -f[5] - f[7], (r - l) / q, f[7]); }; c.save();      // cut at whole pixels: Safari is many times slower with fractions
      for (let i = 0; i < K;) {
        let j = i + 1; while (j < K && j - i < 5 && abs(NA[j + 1] - NA[i]) < .05) j++; const a = i * DU * B, d = (j - i) * DU * B, ax = (X[j] - X[i]) / d, ay = (Y[j] - Y[i]) / d, m = (NA[i] + NA[j]) / 2, nx = -sin(m) * me.wide, ny = cos(m) * me.wide, z = j < K ? .05 + abs(NA[j] - NA[i]) * 1.1 : .2, w = 0; let q = m / TAU * SIDES; q -= floor(q / SIDES) * SIDES; const f = floor(q), r = q - f;
        c.setTransform(k * ax, -k * ay, -k * nx, k * ny, ex + k * (X[i] - w * ax), ey - k * (Y[i] - w * ay)); if (r < .92) piece(SKIN[f % SIDES], a - w, a + d + z); if (r > .08) { c.globalAlpha = r < .92 ? r : 1; piece(SKIN[(f + 1) % SIDES], a - w, a + d + z); c.globalAlpha = 1; } i = j;
      }
      c.restore(); const p = new Path2D(), e = .017 / B; for (let i = 0; i < WIDE.length; i++) { const [u, w] = WIDE[i]; p[i ? 'lineTo' : 'moveTo'](...on(u, w + e)); } for (let i = WIDE.length - 1; i >= 0; i--) { const [u, w] = WIDE[i]; p.lineTo(...on(u, -w - e)); } s.line(p, .026);
    }
    const hair = (p, l, w0, w1, w2) => { const [ax, ay, bx, by, cx, cy, dx, dy] = l, a = hypot(dx - ax, dy - ay) || 1, nx = -(dy - ay) / a, ny = (dx - ax) / a, u = w1 * LW * .86, v = w2 * LW * .86, o = w0 * LW; p.moveTo(ax + nx * o, ay + ny * o); p.lineTo(bx + nx * u, by + ny * u); p.lineTo(cx + nx * v, cy + ny * v); p.lineTo(dx, dy); p.lineTo(cx - nx * v, cy - ny * v); p.lineTo(bx - nx * u, by - ny * u); p.lineTo(ax - nx * o, ay - ny * o); };
    function coat() {                                                // strokes of fur, stronger where the back turns away from the light
      const p = new Path2D(); for (const q of marks.fur) { const a = lean(q[2]), x = LX * cos(a) + LY * sin(a), y = -LX * sin(a) + LY * cos(a), k = max(q[11], clamp((.90 - q[8] * x - q[9] * y - q[10] * LZ) * 1.25)); if (k < .1) continue; const w = .22 + .62 * k; hair(p, [...on(q[0], q[1]), ...on(q[2], q[3]), ...on(q[4], q[5]), ...on(q[6], q[7])], .1, w, .1 + (w - .1) * .64); }
      for (const q of marks.brow) hair(p, [...on(q[0], q[1]), ...on(q[2], q[3]), ...on(q[4], q[5]), ...on(q[6], q[7])], .1, q[8] * .9, q[8] * .9); c.fill(p);
    }
    const BEARD = [[4.10, 58, .92, 22], [4.06, 76, 1.08, 20], [4.02, 94, 1.10, 16], [3.97, 112, .98, 12], [3.92, 130, .80, 8]];
    function whiskers() {
      const thick = new Path2D(), thin = new Path2D(); for (const sd of [1, -1]) BEARD.forEach(([u, a, l, b], i) => {
        const w = me.whisk, f = -.16 * w - .20 * w * sin(s.t * 47 + i * .22 + (sd > 0 ? 0 : .5)), n = 6; let [x, y] = on(u, sd * .17), t = lean(u) + sd * (a * RAD + f), q = (l * B - .15) / n; x += .15 * cos(t); y += .15 * sin(t);
        for (let j = 0; j <= n; j++) { const g = t + sd * b * RAD * j / n; if (j) for (const [p, m] of [[thick, 3], [thin, n]]) if (j <= m) p.lineTo(x, y); if (!j) { thick.moveTo(x, y); thin.moveTo(x, y); } x += q * cos(g); y += q * sin(g); }
      }); s.line(thin, max(.009, .5 / s.k)); s.line(thick, max(.011, .6 / s.k));
    }
    function whip() {
      const L = [], R = [], S = [], rad = d => (.125 * (1 - (d / TN) ** 1.15) + .030) * B * (d > TN - .9 ? .75 : 1), n = tail.map((p, i) => { const a = tail[max(0, i - 1)], b = tail[min(TN, i + 1)], l = hypot(b.x - a.x, b.y - a.y) || 1; return [-(b.y - a.y) / l, (b.x - a.x) / l]; });
      const flow = (p, l, start) => { start ? p.moveTo(...l[0]) : p.lineTo(...l[0]); for (let i = 1; i < l.length - 1; i++) p.quadraticCurveTo(...l[i], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); p.lineTo(...l.at(-1)); };
      const dark = [[], []]; tail.forEach((p, i) => { const r = rad(i), [x, y] = n[i], g = x * LX + y * LY, e = clamp((abs(g) - .12) / .45); L.push([p.x + x * r, p.y + y * r]); R.push([p.x - x * r, p.y - y * r]); for (const q of [0, 1]) { const o = q ? -1 : 1, on = g * o < 0 ? e : 0; dark[q].push([p.x + o * x * r, p.y + o * y * r, p.x + o * x * r * (1 - 1.05 * on), p.y + o * y * r * (1 - 1.05 * on)]); } });
      const p = new Path2D(); flow(p, L, true); flow(p, R.reverse(), false); p.closePath(); s.shape(p, 'pale', s.EDGE, 1); const h = new Path2D(); for (const l of dark) { flow(h, l.map(q => [q[0], q[1]]), true); flow(h, l.map(q => [q[2], q[3]]).reverse(), false); h.closePath(); } c.fillStyle = s.tint('pale', 2); c.fill(h); c.fillStyle = s.INK;
      const g = new Path2D(); for (let d = .28 / SEG; d < TN - .8; d += .146 / SEG) { const i = floor(d), t = d - i, r = rad(d) + .004, x = mix(tail[i].x, tail[i + 1].x, t), y = mix(tail[i].y, tail[i + 1].y, t), nx = mix(n[i][0], n[i + 1][0], t), ny = mix(n[i][1], n[i + 1][1], t); g.moveTo(x + nx * r, y + ny * r); g.quadraticCurveTo(x - ny * .067, y + nx * .067, x - nx * r, y - ny * r); } s.line(g, .0145);
    }
    function trace() {
      const P = line.p, n = P.length, last = first + n - 2 - SOFT; ropes = ropes.filter(r => r.a >= first); let a = Math.ceil(first / RUNG) * RUNG, d = clamp((line.end - P[0][2]) / (P[1][2] - P[0][2])); const start = [mix(P[0][0], P[1][0], d), mix(P[0][1], P[1][1], d)], p = new Path2D(); p.moveTo(...start); for (let i = 1; i <= a - first && i < n; i++) p.lineTo(P[i][0], P[i][1]);
      for (; a + RUNG <= last; a += RUNG) if (!ropes.some(r => r.a === a)) { const q = new Path2D(); for (let i = a - first; i <= a - first + RUNG; i++) q[i === a - first ? 'moveTo' : 'lineTo'](P[i][0], P[i][1]); ropes.push({ a, q }); }
      p.moveTo(P[a - first][0], P[a - first][1]); for (let i = a - first; i < n; i++) p.lineTo(P[i][0], P[i][1]); p.lineTo(line.x, line.y); p.quadraticCurveTo(line.x1, line.y1, ...on(.10)); s.line(p, .0425, ORANGE); for (const r of ropes) s.line(r.q, .0425, ORANGE);
      const t = new Path2D(); for (const [x, y, a] of line.ticks) { const nx = -sin(a) * .085, ny = cos(a) * .085; t.moveTo(x - nx, y - ny); t.lineTo(x + nx, y + ny); } c.lineCap = 'butt'; s.line(t, .034, RUST); c.lineCap = 'round'; c.fillStyle = s.tint('white'); c.fill(s.circle(...start, .17)); s.line(s.circle(...start, .17), .0425, RUST); s.line(s.circle(...start, .07), .0425, RUST);
    }
    const inside = new Path2D(); inside.rect(CX - ROOM - .02, CY - ROOM - .02, 2 * ROOM + .04, 2 * ROOM + .04);

    return () => {
      if (s.dt && s.t > .45) live(s.dt); else pose(); const back = on(1.95); if (s.t > .45) pan.to = clamp(wrap(atan2(back[1] - MY, back[0] - MX) - EYE), -.9, .9); lit = min(1, lit + s.dt / .16);
      s.put('base'); c.save(); c.clip(inside); trace(); whip();
      { const p = new Path2D(); for (const f of FEET) { const a = f.u < 2 ? on(1.25, f.v * .5) : (([x, y]) => [mix(me.x, x, .45), mix(me.y, y, .45)])(home(f)); p.moveTo(...a); p.lineTo(mix(a[0], f.x, .86), mix(a[1], f.y, .86)); } s.line(p, .33); s.line(p, .26, s.tint('pale', 1)); }
      if (!mood.wash) for (const f of FEET) s.at(f.n, f.x, f.y, f.turn); else for (const f of FEET) if (f.u < 2) s.at(f.n, f.x, f.y, f.turn);
      pelt(); coat(); whiskers(); s.at('nose', ...on(4.34), lean(4.3)); for (const sd of [1, -1]) { const [x, y] = on(3.72, sd * .40); s.at('eye', x, y, lean(3.7)); c.fillStyle = '#fff'; c.fill(s.circle(x - .042, y + .004, .038)); } s.at('earL', ...on(3.17, .40), lean(3.17) + ears[0].x); s.at('earR', ...on(3.17, -.40), lean(3.17) + ears[1].x);
      if (mood.wash) { rub += s.dt * mix(25, 13, far); far = toward(far, mood.wide, 9); for (const f of FEET) if (f.u > 2) { const sd = sign(f.v), q = sin(rub), [x, y] = on(3.98 - .30 * far + (.20 + .34 * far) * q, sd * (.30 + .10 * cos(rub) + .20 * far * (1 - q) / 2)); s.at(f.n, x, y, lean(4.1) - sd * (.8 + .3 * q) - f.a); } }
      { const p = new Path2D(), nose = on(4.20), l = EAR(1), r = EAR(-1), root = on(.10); p.moveTo(...l); p.lineTo(...nose); p.lineTo(...r); p.lineTo(...back); p.closePath(); p.moveTo(...back); p.lineTo(...root); s.line(p, .0374, RUST); const q = new Path2D(); for (const [x, y] of [nose, l, r, back, root]) { q.moveTo(x + .112, y); q.arc(x, y, .112, 0, TAU); } c.fillStyle = s.tint('accent'); c.fill(q); s.line(q, .031); }
      c.restore(); camera(); if (lit < 1) { const [x, y] = marks.lamp; c.fillStyle = s.tint('deep', 1); c.fillRect(x - .045, y - .135, .09, .27); }
    };
  },
};
