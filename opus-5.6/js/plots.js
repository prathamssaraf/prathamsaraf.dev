/* Small diagrams at work on empty pieces of graph paper, each one about the project next to it.

   <div class="box blue" data-plot="descent"></div>       Plots.mount(document) starts them all
   Every one is [width, height, play] in cm: the size it is made for (it shrinks with its box) and a play like the ones in js/plays,
   only without parts: all of it is drawn by hand. (0, 0) is the middle, y points up. motion.js says what s can do.             */
window.Plots = (() => {
  'use strict';
  if (!window.Motion?.moving) return { names: [], mount() {} };

  const { PI, sin, cos, abs, min, max, hypot, floor, round, sqrt, exp } = Math, TAU = 2 * PI;
  const THIN = .022, LINE = .03, INK = Motion.INK, MID = '#8b97fa', BLUE = '#4d56da', ACCENT = '#ff8a45', PAPER = '#fdfdff';

  const square = (c, x, y, a = .13, colour = INK) => { c.fillStyle = colour; c.fillRect(x - a / 2, y - a / 2, a, a); };                          // a handle, like those of the boxes
  const dot = (c, x, y, r, colour = INK) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); c.fill(); };
  const ring = (c, x, y, r, fill, w = LINE) => { c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = INK; c.stroke(); };
  const fade = (c, a, f) => { if (a <= 0) return; c.save(); c.globalAlpha *= min(1, a); f(); c.restore(); };

  /* ---------- Two screens, one mouse ----------
     The sheets behind the two plugs of MouseShare. The drawing of the mouse tells where its hand is (stage.tells). Every click leaves a shape on the screen. The pointer leaves one screen
     at the bottom and enters the other at the top, takes a copy of the last shape along, and the next click pastes it there. */
  const desk = { items: [[{ x: .75, y: 1.45, look: 0, t: 9 }, { x: -.45, y: -.2, look: 2, t: 9 }], [{ x: .55, y: -.5, look: 1, t: 9 }]], carry: null, x: 0, y: 0, on: -1, look: 1, new: null, click: 9, held: false, at: -1 }, HEIGHT = [5.2, 3.9];
  const SHAPES = [(c, a) => c.rect(-a, -a, 2 * a, 2 * a), (c, a) => c.arc(0, 0, a * 1.12, 0, TAU), (c, a) => { c.moveTo(-a * 1.18, -a * .9); c.lineTo(a * 1.18, -a * .9); c.lineTo(0, a * 1.15); c.closePath(); }];
  const arrow = new Path2D(); [[0, 0], [0, -.66], [.155, -.52], [.255, -.75], [.36, -.70], [.262, -.475], [.47, -.46]].forEach(([x, y], i) => arrow[i ? 'lineTo' : 'moveTo'](x, y)); arrow.closePath();
  function together(o, s) {                                            // whoever comes first in a picture moves things on, for both screens
    const d = desk, dt = min(.05, max(0, o.t - d.at)); if (d.at === o.t) return; d.at = o.t;
    const top = o.on ? o.on === 'A' : o.y > .05, on = top ? 0 : 1, h = HEIGHT[on]; d.x = .3 + .95 * s.clamp(o.x / 1.25, -1.1, 1.1); d.y = top ? -h / 2 + (o.y - .05) / 1.35 * h * .86 : h / 2 - (.05 - o.y) * h * .8;
    if (on !== d.on) { if (d.on >= 0) { const q = d.items[d.on].at(-1); if (q) d.carry = { look: q.look, k: 0 }; } d.on = on; }
    const l = d.items[on]; d.click += dt; if (d.carry) d.carry.k = min(1, d.carry.k + dt * 6);
    if (o.down && !d.held && abs(d.y) < h / 2 - .2) { d.click = 0; if (d.carry) d.look = d.carry.look; else d.look = (d.look + 1) % 3; d.carry = null; l.push(d.new = { x: d.x, y: d.y, look: d.look, t: 0 }); l.slice(0, -1).forEach((q, i) => { if (hypot(q.x - d.x, q.y - d.y) < .72 || i < l.length - 3) q.end ??= .22; }); } d.held = o.down;
    for (const l of d.items) for (let i = l.length - 1; i >= 0; i--) { const q = l[i]; q.t += dt; if (q.end !== undefined && (q.end -= dt) < 0) l.splice(i, 1); }
  }
  const screen = i => s => {
    const { c } = s, item = (q, x, y, k, tone) => { if (k <= .02) return; c.save(); c.translate(x, y); c.beginPath(); SHAPES[q.look](c, .28 * k); s.shape(null, tone); c.restore(); };
    return () => {
      const o = Motion.stages.find(q => q.name === 'mouse' && q.state === 'awake')?.tells; if (!o) return; together(o, s); const d = desk;
      for (const q of d.items[i]) item(q, q.x, q.y, (q.t < .24 ? s.back(q.t / .24) : 1) * (q.end !== undefined ? q.end / .22 : 1), q === d.new ? 'accent' : 'white');
      if (d.on !== i) return; if (d.carry) item(d.carry, d.x + .52, d.y - .82, .8 * s.back(d.carry.k), 'accent');
      if (d.click < .4) fade(c, 1 - d.click / .4, () => s.line(s.circle(d.x, d.y, .34 + .42 * s.out(d.click / .4)), LINE, INK));
      c.save(); c.translate(d.x, d.y); const k = o.down ? .9 : 1; c.scale(k, k); c.lineWidth = .075; c.strokeStyle = INK; c.stroke(arrow); c.fillStyle = '#fff'; c.fill(arrow); c.restore();
    };
  };

  const PLOTS = {

    upper: [3.9, 5.2, screen(0)],
    lower: [3.9, 3.9, screen(1)],

    /* A ball looks for the lowest point. Started too low it gets stuck in the first valley, with more swing it finds the deeper one. */
    descent: [5.2, 2.6, s => {
      const { c } = s, R = .145, hill = s.track([[-2.42, 1.16], [-2.05, .62], [-1.62, .02], [-1.12, -.30], [-.62, -.10], [-.16, .20], [.24, .02], [.62, -.56], [1.02, -.90], [1.42, -.62], [1.78, .06], [2.08, .70], [2.42, 1.16]]), L = hill.len, line = hill.path();
      const ball = { d: 0, v: 0, x: 0, y: 0, a: 0, turn: 0, free: false }, trail = []; let frame = 0, touch = 0, found = 0, lowest = 0, rub = 0; for (let d = 0, lo = 9; d < L; d += .02) { const p = hill.at(d); if (p[1] < lo) { lo = p[1]; lowest = d; } }
      const on = d => { const [x, y, a] = hill.at(d); return [x - sin(a) * R, y + cos(a) * R, a]; }, seat = d => { ball.d = d; [ball.x, ball.y, ball.a] = on(d); };
      function* carry(d) {                                             // four handles take hold of the ball and put it somewhere else
        yield* s.tween(.22, k => frame = k, s.out); const from = [ball.x, ball.y], to = on(d); touch = 0;
        yield* s.tween(.75, k => { ball.x = s.mix(from[0], to[0], k); ball.y = s.mix(from[1], to[1], k) + .42 * sin(PI * k); }, s.slow); seat(d); ball.v = 0; yield* s.wait(.12); yield* s.tween(.16, k => frame = 1 - k, s.in);
      }
      s.run(function* () {
        seat(L * .2); for (let i = 0; ; i++) {
          if (i) yield* carry(L * [.2, .035, .965][i % 3]); else yield* s.wait(.3); ball.free = true; rub = 0; for (let still = 0; still < .3;) { const dt = yield; rub = min(1.5, rub + dt * .52); still = abs(ball.v) < .06 ? still + dt : 0; } ball.free = false;
          if (abs(ball.d - lowest) < .12) { yield* s.tween(1, k => found = k, s.linear); found = 0; yield* s.wait(.3); } else yield* s.wait(.55);
        }
      });
      let since = 0;
      return () => {
        const dt = s.dt; if (ball.free) { for (let n = 4, h = dt / n; n; n--) { const a = hill.at(ball.d)[2]; ball.v += (-10.5 * sin(a) - (.28 + 1.5 * rub * rub) * ball.v - (abs(ball.v) < .7 && abs(sin(a)) < .1 ? 4 * ball.v : 0)) * h; const d = min(L - .05, max(.05, ball.d + ball.v * h)); ball.turn -= (d - ball.d) / R; ball.d = d; } seat(ball.d); if ((since += dt) > .06 && abs(ball.v) > .12) { since = 0; trail.push([ball.x, ball.y, 0]); } }
        touch += ((ball.free || found ? 1 : 0) - touch) * s.ease(14, dt); for (const q of trail) q[2] += dt; while (trail[0]?.[2] > 1.6) trail.shift();
        for (const [x, y, t] of trail) dot(c, x, y, .032 * min(1, (1.6 - t) / .8), MID);
        if (found) fade(c, 1 - found, () => { s.line(s.circle(ball.x, ball.y, R + .55 * s.out(found)), LINE, INK); });
        s.line(line, .036);
        fade(c, touch, () => { const [x, y, a] = hill.at(ball.d), u = cos(a) * .62, v = sin(a) * .62; c.beginPath(); c.moveTo(x - u, y - v); c.lineTo(x + u, y + v); s.line(null, THIN); square(c, x - u, y - v, .1); square(c, x + u, y + v, .1); });
        ring(c, ball.x, ball.y, R, ACCENT); dot(c, ball.x + cos(ball.turn) * R * .5, ball.y + sin(ball.turn) * R * .5, .032);
        if (frame) fade(c, frame * 2, () => { const e = R + .07 + .12 * (1 - frame); c.beginPath(); c.rect(ball.x - e, ball.y - e, 2 * e, 2 * e); s.line(null, THIN); for (const i of [-1, 1]) for (const j of [-1, 1]) square(c, ball.x + i * e, ball.y + j * e, .085); });
      };
    }],

    /* Two choices, over and over, as in the studies of the paper: two right answers make the next one harder, a wrong one makes it easier, until it settles at the threshold. */
    staircase: [7.8, 2.6, s => {
      const { c } = s, N = 30, X = i => -3.42 + i * .236, Y = l => -.98 + 1.96 * l; let list = [], level, wipe = 0, line = 0, mean = 0, move = 0;
      s.run(function* () {
        for (;;) {
          list = []; level = .94; wipe = line = 0; let right = 0, step = .17, up = null, turns = [], last = 0; const at = s.rnd(.26, .42);
          for (let i = 0; i < N; i++) {
            const q = { x: X(i), y: Y(level), k: 0, ok: s.rnd() < .5 + .5 / (1 + exp((at - level) * 17)) || i < 3 }; list.push(q); s.run(s.tween(.24, k => q.k = k, s.back)); yield* s.wait(s.rnd(.15, .27));
            let go = 0; if (!q.ok) { go = 1; right = 0; } else if (++right === 2) { go = -1; right = 0; } if (go) { if (up !== null && (go > 0) !== up) { turns.push(level); step = max(.04, step * .62); } up = go > 0; level = s.clamp(level + go * step, .03, .97); }
          }
          turns = turns.slice(-6); mean = Y(turns.reduce((a, b) => a + b, 0) / turns.length); yield* s.wait(.2); yield* s.tween(.7, k => line = k, s.slow); yield* s.wait(1.9); yield* s.tween(.8, k => wipe = k, s.slow); yield* s.wait(.25);
        }
      });
      return () => {
        c.save(); c.beginPath(); c.rect(-3.9 + 7.8 * wipe, -1.3, 7.8, 2.6); c.clip();
        if (line) { c.save(); c.setLineDash([.12, .09]); c.beginPath(); c.moveTo(3.62, mean); c.lineTo(3.62 - 7.24 * line, mean); s.line(null, LINE, '#e8641f'); c.restore(); square(c, 3.62, mean, .12, ACCENT); square(c, 3.62 - 7.24 * line, mean, .12, ACCENT); }
        c.beginPath(); list.forEach((q, i) => { const p = list[i - 1], e = min(1, q.k); p ? c.lineTo(p.x + (q.x - p.x) * e, p.y + (q.y - p.y) * e) : c.moveTo(q.x, q.y); }); s.line(null, THIN, BLUE);
        for (const q of list) if (q.ok) dot(c, q.x, q.y, .062 * q.k); else ring(c, q.x, q.y, .066 * q.k, '#fff'); const q = list.at(-1); if (q && list.length < N) ring(c, q.x, q.y, .085 * q.k, ACCENT);
        c.restore();
      };
    }],

    /* A strip of paper under a pen: how fast something moves, and below it seven cells that fire the more the faster it goes. */
    spikes: [9.1, 3.9, s => {
      const { c } = s, V = 1.15, ROWS = 7, y0 = .12, pitch = .245, wave = t => .5 + .5 * sin(t * 1.31 + 1.7 * sin(t * .37)) * (.62 + .38 * sin(t * .53 + 1)) + .07 * sin(t * 5.3) + .05 * sin(t * 8.9 + 2), Y = t => .62 + .98 * s.clamp(wave(t), 0, 1.1);
      const cells = Array.from({ length: ROWS }, (_, i) => ({ on: (i + .5) / ROWS, rest: 0, hits: [] })); let T = 0;
      return () => {
        const dt = s.dt, half = s.wide / s.css / 2, X0 = .3 - half, X1 = half - .45; T += dt * (1 + 1.6 * s.clamp(1.15 * (1 - V * T / (X1 - X0)))); const x = min(X1, X0 + V * T), head = T, old = head - (x - X0) / V, at = t => x - (head - t) * V;      // the pen first crosses the paper, then the paper moves on
        const w = wave(T); for (const q of cells) { q.rest -= dt; const rate = .5 + 17 * s.clamp((w - q.on + .32) / .55) ** 2; if (q.rest < 0 && s.rnd() < rate * dt) { q.hits.push(T); q.rest = .055; } while (q.hits[0] < old - .1) q.hits.shift(); }
        c.beginPath(); cells.forEach((q, i) => { const y = y0 - i * pitch; for (const t of q.hits) { const u = at(t), k = min(1, (u - X0) / .3); if (k > 0) { const h = .078 * k * (1 + .7 * max(0, 1 - (head - t) / .12)); c.moveTo(u, y - h); c.lineTo(u, y + h); } } }); s.line(null, LINE);
        c.beginPath(); let first = true; for (let t = max(0, old); t < head; t += .03) { c[first ? 'moveTo' : 'lineTo'](at(t), Y(t)); first = false; } c.lineTo(x, Y(head)); s.line(null, .036);
        c.beginPath(); c.moveTo(x, Y(head)); c.lineTo(x, y0 - ROWS * pitch + .08); s.line(null, THIN, BLUE); square(c, x, y0 - ROWS * pitch + .08, .1); ring(c, x, Y(head), .1, ACCENT);
      };
    }],

    /* The rosette of a certificate: a toothed wheel rolls inside a ring, with a pen in one of its holes. */
    rosette: [5.2, 5.2, s => {
      const { c } = s, R = 2.12, TEETH = 96, P = TAU * R / TEETH, SETS = [[52, .80], [40, .74], [44, .88], [36, .66], [60, .82]], ring0 = s.circle(0, 0, R), outer = s.circle(0, 0, R + .2), gcd = (a, b) => b ? gcd(b, a % b) : a;
      let pts = [], turns = 1, r = 1, arm = 1, th = 0, a = 0, b = 0, wheel = 0, lift = 0, ink = 0, body = null;
      const place = t => { const f = -(R - r) / r * t; return [(R - r) * cos(t), (R - r) * sin(t), f, (R - r) * cos(t) + arm * cos(f), (R - r) * sin(t) + arm * sin(f)]; };
      function curve(i, j) { const p = new Path2D(); for (let k = i; k <= j; k++) p[k > i ? 'lineTo' : 'moveTo'](pts[k][0], pts[k][1]); return p; }
      s.run(function* () {
        for (let n = 0; ; n = (n + 1) % SETS.length) {
          const [z, h] = SETS[n]; r = R * z / TEETH; arm = r * h; turns = z / gcd(TEETH, z); const m = 88; pts = Array.from({ length: turns * m + 1 }, (_, i) => place(i / m * TAU).slice(3)); a = b = th = ink = 0; body = null;
          yield* s.tween(.35, k => { wheel = k; lift = 1 - k; }, s.out); yield* s.wait(.1);
          yield* s.tween(2.6 + .62 * turns, k => { th = k * turns * TAU; b = floor(k * turns * m); }, x => { const e = .09; return x < e ? x * x / (2 * e * (1 - e)) : x > 1 - e ? 1 - (1 - x) ** 2 / (2 * e * (1 - e)) : (x - e / 2) / (1 - e); });
          b = pts.length - 1; yield* s.wait(.12); body = curve(0, b); body.closePath(); yield* s.all(s.tween(.4, k => { wheel = 1 - k; lift = k; }, s.in), s.tween(.7, k => ink = k)); yield* s.wait(1.7);
          yield* s.all(s.tween(.5, k => ink = 1 - k), s.tween(1.1, k => a = floor(k * (pts.length - 1)), s.slow)); yield* s.wait(.2);
        }
      });
      return () => {
        const gear = c.lineDashOffset; c.lineCap = 'butt'; s.line(outer, THIN); s.line(ring0, THIN); c.setLineDash([P / 2, P / 2]); s.line(s.circle(0, 0, R + .035), .07); c.setLineDash([]); c.lineCap = 'round';
        if (ink && body) fade(c, ink, () => { c.fillStyle = s.tint('light', 1); c.fill(body, 'evenodd'); }); if (b > a) { const q = curve(a, b); if (!wheel) s.line(q, LINE); else { q.lineTo(...place(th).slice(3)); s.line(q, LINE); } }
        if (wheel) fade(c, wheel, () => {
          const [x, y, f, px, py] = place(th), k = 1 + .1 * lift; c.save(); c.translate(x, y); c.rotate(f); c.scale(k, k); c.fillStyle = 'rgba(255, 255, 255, .62)'; const w = s.circle(0, 0, r - .035); c.fill(w); s.line(w, THIN); c.lineCap = 'butt'; c.setLineDash([P / 2, P / 2]); s.line(s.circle(0, 0, r - .0), .07); c.setLineDash([]); c.lineCap = 'round';
          for (let i = 1; i < 7; i++) { const g = i * .95, d = r * (.2 + .1 * i); ring(c, d * cos(g), d * sin(g), .055, PAPER, THIN); } ring(c, 0, 0, .075, PAPER, THIN); c.restore(); ring(c, px, py, .1, ACCENT);
        });
        c.lineDashOffset = gear;
      };
    }],

    /* Three hands write in one file. Each locks the line it is on, so they never meet. */
    cursors: [10.4, 2.6, s => {
      const { c } = s, X0 = -4.45, X1 = 4.75, ROW = .43, SEEN = 5, inks = [INK, ACCENT, BLUE], text = () => { const l = []; let x = s.pick([0, 0, .45, .45, .9]); const end = s.rnd(4.2, X1 - X0 - .4); while (x < end) { const w = min(s.rnd(.28, 1.25), end - x + .2); l.push([x, w]); x += w + .15; } return l; };
      const rows = Array.from({ length: SEEN }, () => ({ words: text(), k: 0, by: null, done: false, all: 0 })), hands = inks.map((ink, i) => ({ ink, row: null, x: X0, y: 0, rest: i * .35, lift: 0 })); let roll = 0; const y = i => ROW * ((SEEN - 1) / 2 - i) + roll;
      const length = q => { const [x, w] = q.words.at(-1); return x + w; };
      function* hand(h) {
        yield* s.wait(.2 + h.rest);
        for (;;) {
          let free; while (!(free = rows.filter(q => !q.by && !q.done)).length) yield; const q = h.row = s.pick(free); q.by = h; const from = [h.x, h.y]; h.gone = true; yield* s.tween(.3, k => { h.x = s.mix(from[0], X0 + q.words[0][0], k); h.y = s.mix(from[1], y(rows.indexOf(q)), k); }, s.slow); h.gone = false; yield* s.wait(.1);
          for (const [x, w] of q.words) { for (let d = 0; d < w;) { d = min(w, d + .115); q.k = x + d; h.x = X0 + q.k; yield* s.wait(s.rnd(.022, .046)); } yield* s.wait(s.rnd(.03, .13)); }
          q.by = null; q.done = true; h.row = null; h.keep = q; yield* s.wait(s.rnd(.15, .5));
        }
      }
      for (const h of hands) s.run(hand(h));
      s.run(function* () { for (;;) { while (!(rows[0].done && !hands.some(h => h.gone))) yield; yield* s.wait(.25); yield* s.tween(.32, k => roll = ROW * k, s.slow); const gone = rows.shift(); for (const h of hands) if (h.keep === gone) h.keep = rows[0]; rows.push({ words: text(), k: 0, by: null, done: false }); roll = 0; } });
      return () => {
        rows.forEach((q, i) => {
          const v = y(i), a = i ? 1 : 1 - roll / ROW; fade(c, a, () => {
            if (q.by) square(c, -4.8, v, .15, q.by.ink); else { c.beginPath(); c.rect(-4.86, v - .06, .12, .12); s.line(null, THIN, q.done ? MID : INK); }
            c.lineCap = 'round'; for (const [x, w] of q.words) { if (q.k <= x) break; const e = min(q.k, x + w), hot = q.by && q.k <= x + w; c.beginPath(); c.moveTo(X0 + x + .07, v); c.lineTo(max(X0 + x + .071, X0 + e - .07), v); s.line(null, .14, hot ? q.by.ink : MID); }
          });
        });
        for (const h of hands) { const q = h.row || h.keep, i = rows.indexOf(q); if (!h.gone && i >= 0) h.y = y(i); const v = h.y, on = h.row || sin(s.t * 9) > -.2; if (!on && !h.gone) continue; c.fillStyle = h.ink; c.fillRect(h.x + .02, v - .17, .045, .34); c.fillRect(h.x + .02, v + .12, .17, .13); }
      };
    }],

    /* A day in the city as a clock: around it taxis, subway and heat, hour by hour. The hand brings the next day. */
    rhythm: [5.2, 5.2, s => {
      const { c } = s, N = 48, bars = [], dots = [], heat = []; let day = 0;
      const wave = (h, a, b, w) => exp(-(((h - a + 36) % 24 - 12) ** 2) / w) + .85 * exp(-(((h - b + 36) % 24 - 12) ** 2) / w);
      const taxi = (h, d) => .14 + (d % 7 > 4 ? .95 * exp(-(((h - 23 + 36) % 24 - 12) ** 2) / 14) + .35 * exp(-(((h - 14 + 36) % 24 - 12) ** 2) / 20) : .78 * wave(h, 8.5, 18.5, 6)) * s.rnd(.82, 1.05), sub = (h, d) => .12 + (d % 7 > 4 ? .5 : .9) * wave(h, 8, 17.5, 5) * s.rnd(.85, 1.05), warm = (h, d) => .5 + .34 * sin((h - 9) / 24 * TAU) + .16 * sin(d * 1.9) + .04 * s.rnd(-1, 1);
      for (let i = 0; i < N; i++) { const h = i / N * 24; bars.push(s.spring(0, 210, 15)); dots.push(s.spring(0, 210, 17)); heat.push(s.spring(.5, 120, 14)); bars[i].next = taxi(h, 0); dots[i].next = sub(h, 0); heat[i].next = warm(h, 0); }
      let a = 0, last = -1; const face = new Path2D(); for (let i = 0; i < 24; i++) { const q = PI / 2 - i / 24 * TAU, r = i % 6 ? .06 : .13; face.moveTo(1.36 * cos(q), 1.36 * sin(q)); face.lineTo((1.36 - r) * cos(q), (1.36 - r) * sin(q)); }
      return () => {
        a += s.dt * (s.t < 1.6 ? 3.6 : .62); const i = floor(a / TAU * N); while (last < i) { last++; const j = last % N, h = j / N * 24; day = floor(last / N); bars[j].to = taxi(h, day); dots[j].to = sub(h, day); heat[j].to = warm(h, day); }
        const soft = i => { let v = 0; for (let k = -3; k < 4; k++) v += heat[(i + k + N) % N].x * (4 - abs(k)); return .30 + .66 * v / 16; }, at = (i, r) => { const q = PI / 2 - (i + .5) / N * TAU; return [r * cos(q), r * sin(q)]; };
        c.beginPath(); for (let i = 0; i < N; i++) { c.moveTo(...at(i, 1.5)); c.lineTo(...at(i, 1.5 + .92 * max(0, bars[i].x))); } c.lineCap = 'butt'; s.line(null, .085, BLUE); c.lineCap = 'round'; s.line(s.circle(0, 0, 1.44), THIN);
        c.fillStyle = INK; c.beginPath(); for (let i = 0; i < N; i++) { const [x, y] = at(i, 1.14), r = .078 * sqrt(max(.02, dots[i].x)); c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill();
        c.beginPath(); for (let i = 0; i <= N; i++) { const p = at(i % N, soft(i)), q = at((i + 1) % N, soft(i + 1)), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? c.quadraticCurveTo(...p, ...m) : c.moveTo(...m); } c.fillStyle = s.tint('pale', 1); c.fill(); s.line(null, LINE);
        const q = PI / 2 - a, x = cos(q), y = sin(q); c.beginPath(); c.moveTo(-.22 * x, -.22 * y); c.lineTo(2.42 * x, 2.42 * y); s.line(null, .036, '#e8641f'); square(c, 2.42 * x, 2.42 * y, .13, ACCENT); ring(c, 0, 0, .1, ACCENT);
      };
    }],

    /* A team of fifteen: pendulums seen from above, each a little faster than the one before. They fall out of step, make waves, and after forty-eight seconds all are together again. */
    team: [5.2, 2.6, s => {
      const { c } = s, N = 15, ME = 5, T = 48, SLOW = 20; let t = -1, push = 0, bar = 0;
      s.run(function* () {
        yield* s.wait(.35); yield* s.tween(.25, k => bar = k); yield* s.tween(.8, k => push = k, s.inout); yield* s.wait(.3);      // a bar takes them all to one side and lets go
        for (;;) { s.run(s.tween(.3, k => bar = 1 - k)); for (t = 0; t < T;) { t = min(T, t + (yield)); if (t > T - .25) bar = 1 - (T - t) / .25; } bar = 1; yield* s.wait(.55); }
      });
      return () => {
        const W = s.wide / s.css, H = s.high / s.css, A = W / 2 - .62, gap = (H - .84) / (N - 1), top = H / 2 - .42, r = min(.125, gap * .43), at = i => t < 0 ? -A * push : -A * cos(TAU * (SLOW + i) * t / T);
        c.beginPath(); for (let i = 0; i < N; i++) { c.moveTo(0, top - i * gap); c.lineTo(at(i), top - i * gap); } s.line(null, THIN, MID); c.beginPath(); c.moveTo(0, top + .2); c.lineTo(0, top - (N - 1) * gap - .2); s.line(null, LINE);
        for (let i = 0; i < N; i++) dot(c, 0, top - i * gap, .035);
        fade(c, bar, () => { const x = -A * push - r - .045, a = top + .22, b = top - (N - 1) * gap - .22; c.beginPath(); c.moveTo(x, a); c.lineTo(x, b); s.line(null, LINE); square(c, x, a); square(c, x, b); });
        for (let i = 0; i < N; i++) if (i !== ME) dot(c, at(i), top - i * gap, r); ring(c, at(ME), top - ME * gap, r + .02, ACCENT);
      };
    }],

    /* Three laps around the track. The orange one starts slowly and wins. */
    track: [7.8, 2.6, s => {
      const { c } = s, A = 2.42, LANES = 4, lane = .19, r0 = .33, OFF = .24, oval = r => { const p = new Path2D(); p.moveTo(-A, -r); p.lineTo(A, -r); p.arc(A, 0, r, -PI / 2, PI / 2); p.lineTo(-A, r); p.arc(-A, 0, r, PI / 2, 1.5 * PI); p.closePath(); return p; }, lines = Array.from({ length: LANES + 1 }, (_, i) => oval(r0 + i * lane));
      const run = Array.from({ length: LANES }, (_, i) => { const r = r0 + (i + .5) * lane, pts = []; for (let k = 0; k <= 24; k++) pts.push([A + r * cos(-PI / 2 + k / 24 * PI), r * sin(-PI / 2 + k / 24 * PI)]); for (let k = 0; k <= 24; k++) pts.push([-A + r * cos(PI / 2 + k / 24 * PI), r * sin(PI / 2 + k / 24 * PI)]); return { way: s.track([[.9 - OFF, -r], ...pts], { closed: true, sharp: true }), u: 0, v: 0, r }; });
      const FIRST = 1, LAPS = 3.02; let lights = [0, 0, 0], laps = 0, go = 0, time = 0, won = 0;
      s.run(function* () {
        for (;;) {
          for (const q of run) { q.u = 0; q.v = 0; } laps = go = 0; lights = [0, 0, 0]; yield* s.wait(.5); for (let i = 0; i < 3; i++) { s.run(s.tween(.18, k => lights[i] = k, s.back)); yield* s.wait(.5); } go = 1; time = 0; s.run(s.tween(.3, k => lights = [1 - k, 1 - k, 1 - k], s.in)); yield* s.wait(.32);
          const plan = run.map((_, i) => i === FIRST ? [.205, .285, .315] : [s.rnd(.245, .268), s.rnd(.235, .262), s.rnd(.225, .25)]), beat = run.map(() => s.rnd(TAU)); lights = [0, 0, 0];
          for (; run.some(q => q.u < LAPS);) { const dt = yield; time += dt; run.forEach((q, i) => { const over = q.u >= LAPS, v = over ? 0 : plan[i][min(2, floor(q.u))] * 1.06 * (1 + .07 * sin(time * 2.1 + beat[i])); q.v += (v - q.v) * s.ease(over ? 2.2 : 3, dt); q.u += q.v * dt; }); const l = floor(run[FIRST].u - .018); if (l > laps) { const k = laps; laps = l; s.run(s.tween(.22, e => lights[k] = e, s.back)); if (l === 3) s.run(s.tween(.9, e => won = e, s.linear)); } }
          yield* s.tween(1.4, () => { for (const q of run) { q.v *= exp(-2.4 * s.dt); q.u += q.v * s.dt; } }); won = 0; yield* s.wait(.5); const from = run.map(q => q.u % 1); yield* s.tween(1.5, k => run.forEach((q, i) => { q.u = from[i] + (1 - from[i]) * k; q.v = .1; }), s.slow);
        }
      });
      return () => {
        c.fillStyle = PAPER; c.fill(lines[LANES]); c.fillStyle = s.tint('pale', 1); c.fill(lines[0]); lines.forEach((p, i) => s.line(p, i && i < LANES ? THIN : LINE, i && i < LANES ? MID : INK));
        const w = lane / 2; for (let i = 0; i < 2 * LANES; i++) for (let j = 0; j < 2; j++) if ((i + j) & 1) { c.fillStyle = INK; c.fillRect(.9 + (j - 1) * w, -r0 - (i + 1) * w, w, w); }
        for (let i = 0; i < 3; i++) { const x = (i - 1) * .36; c.beginPath(); c.rect(x - .1, -.1, .2, .2); c.fillStyle = PAPER; c.fill(); s.line(null, THIN); if (lights[i] > 0) square(c, x, 0, .2 * lights[i], go ? ACCENT : INK); }
        run.forEach((q, i) => { const d = (q.u % 1) * q.way.len, l = min(.75, q.v * 2.6), hot = i === FIRST; if (l > .03) { c.save(); c.lineCap = 'round'; for (let k = 3; k; k--) { const p = q.way.path(d - l * k / 3 + (d - l * k / 3 < 0 ? q.way.len : 0), (d - l * k / 3 < 0 ? q.way.len : 0) + d - l * (k - 1) / 3); s.line(p, .03 + .022 * (3 - k), hot ? '#ffb07c' : '#aeb8ff'); } c.restore(); } });
        run.forEach((q, i) => { const [x, y] = q.way.at((q.u % 1) * q.way.len); if (i === FIRST) ring(c, x, y, .088, ACCENT, .026); else dot(c, x, y, .072); if (i === FIRST && won) fade(c, 1 - won, () => s.line(s.circle(x, y, .1 + .6 * s.out(won)), LINE, '#e8641f')); });
      };
    }],
  };


  /* ---------- On the page ---------- */

  class Plot extends Motion.Stage {
    constructor(box, name, manual) { super(box, name, manual); this.light = true; [this.w, this.h, this.make] = PLOTS[name]; this.pl = this.pt = this.pr = this.pb = 0; }
    load() { return Promise.resolve(); }
    async start() {
      if (this.state !== 'asleep' || !this.room()) return; this.cv = document.createElement('canvas'); this.cv.className = 'plot'; this.cv.setAttribute('aria-hidden', 'true'); this.c = this.cv.getContext('2d'); this.sheets = []; this.springs = []; this.scripts = new Set(); this.t = this.dt = 0; this.seed = 7; this.mouse = { x: 0, y: 0, in: false, down: false, idle: 1e9 };
      this.fit(); this.draw = this.make(this); this.picture(); this.last = 0; this.state = 'awake'; this.box.append(this.cv);
    }
    room() {                                                         // the part of the box that lies on the page, and how large a centimetre can be in it
      const r = this.box.getBoundingClientRect(), a = max(0, -r.left), b = min(r.width, document.documentElement.clientWidth - r.left), w = b - a, css = min(w / this.w, r.height / this.h); return w > 0 && css > 13 ? { a, w, h: r.height, css } : null;
    }
    fit() {
      const q = this.room(); if (!q) return false; const dpr = min(devicePixelRatio || 1, 2.5), k = q.css * dpr, W = Math.ceil(q.w * dpr), H = Math.ceil(q.h * dpr); if (k === this.k && this.cv.width === W && this.cv.height === H) return false;
      this.k = k; this.css = q.css; this.at0 = q.a; this.wide = q.w; this.high = q.h; this.dots = {}; this.cv.width = W; this.cv.height = H; Object.assign(this.cv.style, { left: q.a + 'px', width: W / dpr + 'px', height: H / dpr + 'px' }); for (const l of this.sheets) l.fit(); return true;
    }
    origin() { const r = this.box.getBoundingClientRect(); return [r.left + this.at0 + this.wide / 2, r.top + this.high / 2]; }
    picture() {
      const c = this.c, k = this.k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(k, 0, 0, -k, this.cv.width / 2, this.cv.height / 2);
      c.globalAlpha = 1; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = INK; c.setLineDash([]); this.draw();
    }
  }

  return { names: Object.keys(PLOTS), Plot, mount(el = document) { for (const box of el.querySelectorAll('[data-plot]')) if (PLOTS[box.dataset.plot] && !Motion.known.has(box)) Motion.follow(new Plot(box, box.dataset.plot), 'grown', 450); } };
})();
