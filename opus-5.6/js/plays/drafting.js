/* The tools draw. The compass gets up, closes its legs, draws a circle and the six arcs of a flower; the eraser wipes it off; then a circle, a tail and three dots: let's talk.
   Both figures stand on the free paper between the set square and the place where the compass lies, so nothing covers them once they are done.
   With a mouse the visitor can draw too: the pen follows, and the eraser tidies up later.                                                                                        */
export default {
  pad: [0, .8, 1.6, 1.4],

  play(s) {
    const { c, marks, mix, clamp } = s, TAU = 2 * Math.PI, N = marks.needle, HOME = { x: N[0], y: N[1], turn: marks.tilt, up: 0, span: marks.radius, lift: 0 }, LEAN = marks.rise.at(-1), RAD = Math.PI / 180;
    const compass = { ...HOME }, pen = { x: marks.nib[0], y: marks.nib[1], turn: 0, lift: 0 }, rubber = { x: s.home('eraser')[0], y: s.home('eraser')[1], turn: 0, lift: 0 }, RUB = { ...rubber }, PEN = { ...pen };
    const old = s.sheet(-6, -6.6, 15, 10), fig = s.sheet(-4.2, -4.2, 8, 7.4), crumbs = [], washes = [], dots = []; let live = null, busy = '';      // what was drawn before; what is drawn now, and can be wiped off; the line that is just being drawn; the tool in use lies on top

    /* what the drawing already shows: the great arc, the pen's line, the centre */
    { const q = old.c, [x, y] = N, R = marks.radius, a = marks.tilt; q.lineWidth = s.LINE; q.beginPath(); q.arc(x, y, R, a + .07 / R, 205 * RAD); q.stroke(); q.lineWidth = s.LINE * .6; for (const b of [a, a + Math.PI / 2]) { q.beginPath(); q.moveTo(x - .32 * Math.cos(b), y - .32 * Math.sin(b)); q.lineTo(x + .32 * Math.cos(b), y + .32 * Math.sin(b)); q.stroke(); } }
    const under = s.sheet(-10.4, -6.5, 12.4, 2.6); { const q = under.c; q.beginPath(); q.moveTo(...marks.line[0]); q.lineTo(...marks.line[1]); q.stroke(); }

    /* ---------- the compass ---------- */
    const near = (from, to) => from + ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;                    // the short way round
    function* go(o, to, d, hop = .05, ease = s.inout) { const f = { ...o }, t = { ...o, ...to }; if (to.turn !== undefined) t.turn = near(f.turn, to.turn); yield* s.tween(d, k => { const e = ease(k); for (const n of ['x', 'y', 'turn', 'span', 'up']) if (n in o) o[n] = mix(f[n], t[n], e); o.lift = hop * Math.sin(Math.PI * k); }, s.linear); o.lift = 0; }
    function* sweep(x, y, r, a, b, d, ease = s.inout) {                                                        // the arc from angle a to b
      live = { x, y, r, a, b: a }; yield* s.tween(d, k => { compass.turn = mix(a, b, k); if (live) live.b = compass.turn; }, ease); commit();
    }
    const arc = (q, l) => { q.beginPath(); q.arc(l.x, l.y, l.r, l.a, l.b, l.b < l.a); };
    function commit() { if (!live) return; if (live.path) fig.c.stroke(live.path()); else { arc(fig.c, live); fig.c.stroke(); } live = null; }
    function* home() { yield* go(compass, { x: N[0], y: N[1], turn: marks.tilt, span: marks.radius }, .62, .06, s.slow); yield* s.tween(.42, k => compass.up = LEAN * (1 - k), s.in); compass.up = 0; }

    /* ---------- the flower ---------- */
    const R = 2.62, F = [N[0] + (marks.radius - R) * Math.cos(125 * RAD), N[1] + (marks.radius - R) * Math.sin(125 * RAD)], Q = i => [F[0] + R * Math.cos((-90 + 60 * i) * RAD), F[1] + R * Math.sin((-90 + 60 * i) * RAD)];      // it touches the great arc from inside
    const leaf = i => { const p = new Path2D(), a = (-90 + 60 * i) * RAD, l = Q(i + 1), r = Q(i - 1); p.moveTo(...F); p.arc(l[0], l[1], R, a + Math.PI + 60 * RAD, a + Math.PI + 120 * RAD); p.arc(r[0], r[1], R, a + Math.PI - 120 * RAD, a + Math.PI - 60 * RAD); return p; };
    function* flower() {
      busy = 'compass'; yield* s.tween(.50, k => compass.up = LEAN * k, s.out); yield* go(compass, { x: F[0], y: F[1], span: R, turn: 60 * RAD }, .72, .07, s.slow); yield* s.wait(.06);
      yield* sweep(F[0], F[1], R, 60 * RAD, 60 * RAD - TAU, 1.45, s.slow);
      for (let i = 0; i < 6; i++) { const [x, y] = Q(i), m = (90 + 60 * i) * RAD, d = 1 - .07 * i; yield* go(compass, { x, y, turn: m + 60 * RAD }, .30 * d, .05); yield* sweep(x, y, R, m + 60 * RAD, m - 60 * RAD, .52 * d); }
      s.run(home());
      for (const [n, i] of [3, 4, 5, 0, 1, 2].entries()) { s.run(wash(leaf(i), F, ['accent', 'light', 'pale', 'light', 'pale', 'light'][n], .45)); yield* s.wait(.10); }
      yield* s.wait(2.0);
    }

    function* wash(path, at, tone, d) { const p = { path, at, tone, k: 0 }; washes.push(p); yield* s.tween(d, k => p.k = k, s.back); }      // colour spreads from the middle

    /* ---------- let's talk ---------- */
    const B = [-.42, .18], r = 2.3, a0 = -52 * RAD, a1 = 278 * RAD, tip = [B[0] + 3.3 * Math.cos(-66 * RAD), B[1] + 3.3 * Math.sin(-66 * RAD)], on = a => [B[0] + r * Math.cos(a), B[1] + r * Math.sin(a)];
    const balloon = new Path2D(); balloon.arc(B[0], B[1], r, a0, a1); balloon.lineTo(...tip); balloon.closePath();
    function* stroke(pts, d) {                                                                                 // the pen along straight lines
      const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len.at(-1) + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); let end = 0;
      const to = u => { const q = u * len.at(-1), l = [pts[0]]; for (let i = 1; i < pts.length; i++) { if (len[i] < q) l.push(pts[i]); else { const t = (q - len[i - 1]) / (len[i] - len[i - 1]); l.push([mix(pts[i - 1][0], pts[i][0], t), mix(pts[i - 1][1], pts[i][1], t)]); break; } } return l; };
      live = { path: () => { const p = new Path2D(); to(end).forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); return p; } }; yield* s.tween(d, k => { end = k; const q = to(k).at(-1); pen.x = q[0]; pen.y = q[1]; pen.turn = .05 * Math.sin(k * 5); }, s.inout); commit();
    }
    function* bubble() {
      busy = 'compass'; yield* s.tween(.46, k => compass.up = LEAN * k, s.out); yield* go(compass, { x: B[0], y: B[1], span: r, turn: a0 }, .66, .07, s.slow); yield* sweep(B[0], B[1], r, a0, a1, 1.35, s.slow); s.run(home()); yield* s.wait(.34);
      while (hand.on) yield; writing = true; busy = 'pen'; yield* go(pen, { x: on(a1)[0], y: on(a1)[1], turn: .05 }, .42, .06); yield* stroke([on(a1), tip, on(a0)], .62);
      for (let i = 0; i < 3; i++) { const x = B[0] - .82 + .82 * i, y = B[1]; yield* go(pen, { x, y }, .20, .08); const d = { x, y, k: 0, t: 0 }; dots.push(d); yield* s.tween(.13, k => d.k = k, s.back); }
      s.run(function* () { yield* go(pen, PEN, .60, .07, s.slow); writing = false; }); s.run(wash(balloon, B, 'accent', .55)); yield* s.wait(.25); for (const [i, d] of dots.entries()) d.t = -.16 * i + 1e-9; yield* s.wait(3.1);
    }

    /* ---------- off with it ---------- */
    function* wipe(w, h, x, y) {
      for (const d of dots) { fig.c.beginPath(); fig.c.arc(d.x, d.y, .21, 0, TAU); fig.c.fill(); } dots.length = 0; { const q = fig.c; q.globalCompositeOperation = 'destination-over'; for (const p of washes) { q.fillStyle = s.tint(p.tone); q.fill(p.path); } q.globalCompositeOperation = 'source-over'; q.fillStyle = s.INK; washes.length = 0; }
      const n = 7, pts = []; for (let i = 0; i <= n; i++) pts.push([x + (i % 2 ? 1 : -1) * w * Math.sqrt(1 - Math.min(.92, ((i / n - .5) * 1.72) ** 2)), y + h - 2 * h * i / n]);
      busy = 'eraser'; yield* go(rubber, { x: pts[0][0], y: pts[0][1], turn: -72 * RAD + .35 }, .52, .08, s.slow); const q = fig.c; let last = [rubber.x, rubber.y];
      for (let i = 1; i <= n; i++) yield* s.tween(.20, k => {
        rubber.x = mix(pts[i - 1][0], pts[i][0], k); rubber.y = mix(pts[i - 1][1], pts[i][1], k); rubber.turn = -72 * RAD + .35 * (i % 2 ? 1 : -1) * Math.cos(k * Math.PI) ; q.globalCompositeOperation = 'destination-out'; q.lineWidth = 2.1; q.beginPath(); q.moveTo(...last); q.lineTo(rubber.x, rubber.y); q.stroke(); q.globalCompositeOperation = 'source-over'; q.lineWidth = s.LINE; last = [rubber.x, rubber.y];
        if (s.rnd() < .55) { const a = s.rnd(TAU), v = s.rnd(.8, 3.2); crumbs.push({ x: rubber.x, y: rubber.y - .3, vx: v * Math.cos(a), vy: v * Math.sin(a) - .5, a, w: s.rnd(-8, 8), l: s.rnd(.06, .17), t: 0 }); }
      }, s.inout);
      fig.clear(); if (hand.dots.length && !hand.on) yield* tidy(); yield* go(rubber, RUB, .55, .08, s.slow);
    }

    /* ---------- the visitor draws ---------- */
    const hand = { on: false, rest: 0, last: null, dots: [], sheet: s.sheet(-10.4, -6.5, 20.8, 13) }; let writing = false;      // writing: the pen is busy with the bubble
    s.on(s.box, 'dragstart', e => e.preventDefault(), { passive: false });
    function guest() {
      const m = s.mouse, there = m.in && m.real !== false; s.cursor(there ? 'crosshair' : ''); if (there && m.down && !hand.on && !writing) { hand.on = true; hand.rest = 0; hand.last = null; } if (!hand.on) return;
      const e = s.ease(m.down ? 38 : 18, s.dt), dx = (m.x - pen.x) * e, dy = (m.y - pen.y) * e; if (m.in) { pen.x += dx; pen.y += dy; } pen.lift += ((m.down ? 0 : .05) - pen.lift) * s.ease(22, s.dt); pen.turn += (clamp(-dy * .9 - dx * .5, -.16, .16) - pen.turn) * s.ease(9, s.dt);
      if (m.down && m.in) {
        hand.rest = 0; const l = hand.last; if (!l) { if (Math.hypot(m.x - pen.x, m.y - pen.y) < .5) hand.last = [pen.x, pen.y]; } else if (Math.hypot(pen.x - l[0], pen.y - l[1]) > .015) { const q = hand.sheet.c; q.beginPath(); q.moveTo(...l); q.lineTo(pen.x, pen.y); q.stroke(); hand.last = [pen.x, pen.y]; if (hand.dots.length < 4000) hand.dots.push(hand.last); }
      } else { hand.last = null; hand.rest += s.dt; if (hand.rest > (m.in ? 2.4 : .7)) { hand.on = false; s.run(go(pen, PEN, .60, .07, s.slow)); } }
    }
    function* tidy() {                                               // from one line to the nearest next one, until everything is gone
      const left = hand.dots.splice(0), q = hand.sheet.c, rub = (a, b) => { q.globalCompositeOperation = 'destination-out'; q.lineWidth = 2.1; q.beginPath(); q.moveTo(...a); q.lineTo(...b); q.stroke(); q.globalCompositeOperation = 'source-over'; q.lineWidth = s.LINE; };
      while (left.length) {
        let j = 0, d = 1e9; for (let i = 0; i < left.length; i++) { const u = Math.hypot(left[i][0] - rubber.x, left[i][1] - rubber.y); if (u < d) { d = u; j = i; } } const from = [rubber.x, rubber.y], to = left[j], far = d > 1.6; let last = from;
        yield* s.tween(far ? .22 + d * .025 : Math.max(.03, d / 17), k => { rubber.x = mix(from[0], to[0], k); rubber.y = mix(from[1], to[1], k); rubber.lift = far ? .05 * Math.sin(Math.PI * k) : 0; const now = [rubber.x, rubber.y]; if (!far || k === 1) rub(far ? now : last, now); last = now; }, far ? s.inout : s.linear);
        for (let i = left.length - 1; i >= 0; i--) if (Math.hypot(left[i][0] - to[0], left[i][1] - to[1]) < .78) left.splice(i, 1);
      }
      hand.sheet.clear();
    }

    s.run(function* () { yield* s.wait(.55); for (;;) { yield* flower(); yield* wipe(2.5, 2.7, ...F); yield* s.wait(.25); yield* bubble(); yield* wipe(2.2, 2.7, B[0], B[1] - .35); yield* s.wait(.35); } });

    /* ---------- one picture ---------- */
    const tool = { compass: lying, pen: () => s.at('pen', pen.x, pen.y, pen.turn, 1 + pen.lift, 1 + pen.lift), eraser: () => s.at('eraser', rubber.x, rubber.y, rubber.turn, 1 + rubber.lift, 1 + rubber.lift) };
    const pick = (l, v) => l.reduce((b, q, i) => Math.abs(q - v) < Math.abs(l[b] - v) ? i : b, 0);
    return () => {
      guest(); s.lay(old); s.lay(under); s.lay(hand.sheet);
      for (const p of washes) { c.save(); if (p.k < 1) { c.clip(p.path); c.translate(...p.at); c.scale(p.k, p.k); c.translate(-p.at[0], -p.at[1]); } c.fillStyle = s.tint(p.tone); c.fill(p.path); c.restore(); } c.fillStyle = s.INK;
      s.lay(fig); if (live) { if (live.path) s.line(live.path()); else { arc(c, live); s.line(); } }
      for (const d of dots) { if (d.t) d.t += s.dt; const h = d.t > 0 ? .30 * Math.max(0, Math.sin(d.t * 6.2)) : 0; c.beginPath(); c.arc(d.x, d.y + h, .21 * d.k, 0, TAU); c.fill(); }
      for (let i = crumbs.length - 1; i >= 0; i--) { const q = crumbs[i], e = Math.exp(-3.2 * s.dt); q.t += s.dt; q.vx *= e; q.vy *= e; q.x += q.vx * s.dt; q.y += q.vy * s.dt; q.a += q.w * s.dt; q.w *= e; const k = clamp((1.5 - q.t) / .4); if (!k) { crumbs.splice(i, 1); continue; } c.beginPath(); c.moveTo(q.x - q.l * Math.cos(q.a), q.y - q.l * Math.sin(q.a)); c.lineTo(q.x + q.l * Math.cos(q.a), q.y + q.l * Math.sin(q.a)); c.globalAlpha = k; s.line(null, .05, '#8b97fa'); c.globalAlpha = 1; }
      s.put('tools'); const top = hand.on ? 'pen' : busy; for (const n of ['pen', 'eraser', 'compass']) if (n !== top) tool[n](); if (top) tool[top]();
    };
    function lying() {
      const q = compass, z = 1 + q.lift; if (q.up < LEAN - .01) { const i = pick(marks.rise, q.up); s.at('rise', q.x, q.y, q.turn, z, z * Math.cos(q.up * RAD) / Math.cos(marks.rise[i] * RAD), i); } else { const i = pick(marks.spans.map(Math.log), Math.log(q.span)); s.at('stand', q.x, q.y, q.turn, z * q.span / marks.spans[i], z, i); }
    };
  },
};
