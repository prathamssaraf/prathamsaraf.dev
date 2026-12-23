/* Somebody examines the passport.
   The loupe lifts, glides over to the portrait and visits it feature by feature; its glass shows live what lies under it, and through it one sees what the eye does not: the seam
   where two faces were joined. Every marker that rests under the glass is measured: a ring opens around it, a line runs to every marker measured before. With the nineteenth the
   net is complete and the loupe goes aside. Then comes the finding: a cut runs down the middle, and the picture comes apart into the two people it was made of; the net divides
   with them, and each half completes itself. They slide together again, melt into one face, the net runs off, and the next examination begins, in another order.
   Beside it: the rosette in the upper page turns, and the two rows for machines at the bottom fill up with what has been measured.
   A visitor's pointer takes the loupe along; what it finds on its way counts. After a moment of rest the loupe goes on by itself.                                              */
export default {
  pad: [1.5, 1.5, 1.5, 1.5],

  play(s) {
    const { c, marks, mix, clamp } = s, { min, max, abs, sin, cos, hypot, floor, ceil, PI } = Math, TAU = 2 * PI, ORANGE = '#ff8a45';
    const PH = marks.photo, P = marks.marks, HOME = s.home('foot'), [GX, GY, GS] = marks.ghost, ZOOM = marks.zoom * 1.0039, POWER = 2.4, WIDE = 6.92, TOP = 3.1, LOW = -3.95;      // the middle of the portrait's eyes; its 19 markers; the small second portrait; how much larger the glass shows things; how far the two people move apart

    /* ---------- the net ---------- */
    const MID = { 8: [.16, .16], 9: [-.78, -.73], 14: [-1.385, -1.33], 15: [-2.50, -2.36], 18: [1.66, 1.72] };      // markers on the midline: where he has them, where she has them
    const side = i => MID[i] ? 0 : P[i][0] < 0 ? -1 : 1, points = P.map(() => ({ on: false, k: 0 }));
    const edges = [[1, 0], [0, 8], [8, 2], [2, 3], [1, 5], [5, 4], [4, 8], [0, 4], [3, 7], [7, 6], [6, 8], [2, 6], [8, 9], [4, 10], [6, 11], [10, 9], [9, 11], [5, 10], [7, 11], [10, 12], [11, 13], [12, 14], [14, 13], [9, 14], [12, 15], [13, 15], [14, 15],
      [16, 5], [16, 1], [16, 12], [16, 15], [16, 10], [17, 7], [17, 3], [17, 13], [17, 15], [17, 11], [18, 1], [18, 0], [18, 2], [18, 3]].map(([a, b]) => ({ a, b, k: 0, on: false }));
    let done = 0, last = -1, free = true, shift = 0, melt = 1, twin = 0, cut = [0, 0];      // markers measured, when the last one was; how far she has moved away from him, how much the two are one, how complete their nets are, the cut from .. to
    function measure(i) {
      const p = points[i]; p.on = true; done++; last = s.t; s.run(s.tween(.40, k => p.k = k, s.back));
      for (const e of edges) if (!e.on && (e.a === i || e.b === i) && points[e.a].on && points[e.b].on) { e.on = true; if (e.b === i) [e.a, e.b] = [e.b, e.a]; s.run(s.tween(.32, k => e.k = k, s.out)); }
    }
    function* runOff() {
      done = 0; const all = [...points.map((p, i) => [p, P[i][1]]), ...edges.map(e => [e, (P[e.a][1] + P[e.b][1]) / 2])].map(([q, y]) => [q, .4 * (1.7 - y) / 4.2, q.k]);
      yield* s.tween(.8, k => { for (const [q, t, k0] of all) q.k = k0 * (1 - s.inout(clamp((k * .8 - t) / .3))); }, s.linear); for (const [q] of all) { q.k = 0; q.on = false; } free = true;
    }

    /* ---------- the loupe ---------- */
    const X = s.spring(HOME[0], 170, 22), Y = s.spring(HOME[1], 170, 22), lift = s.spring(0, 170, 20), ring = s.spring(0, 110, 17); let power = ZOOM / GS, fade = 1, pace = 1;
    const held = () => s.t > .5 && s.mouse.in && s.mouse.idle < 2.2, near = (i, x, y) => hypot(PH[0] + P[i][0] - x, PH[1] + P[i][1] - y), VIEW = 1.75 / POWER - .07;
    function* glide(x, y, slow = 1) {                                // along a slight bow; a visitor's pointer interrupts it
      for (;;) {
        while (held()) { if (done === P.length) return; yield; } const a = [X.x, Y.x], D = hypot(x - a[0], y - a[1]), T = slow * (.30 + .072 * D), bow = .11 * D * (s.rnd() < .5 ? -1 : 1), n = D > .01 ? [-(y - a[1]) / D, (x - a[0]) / D] : [0, 0]; let t = 0; lift.to = 1;
        while (t < T && !held()) { t += yield; const k = min(1, t / T), e = s.inout(k), b = bow * sin(PI * e); X.to = mix(a[0], x, e) + n[0] * b; Y.to = mix(a[1], y, e) + n[1] * b; if (k > .8) lift.to = 0; } if (t >= T) return;
      }
    }

    /* ---------- one examination after the other ---------- */
    const STOPS = { eyeR: [.78, .20], eyeL: [-.77, .18], nose: [-.01, -.38], hair: [.12, 1.62], earL: [-1.52, -.50], mouth: [-.03, -1.42], chin: [.04, -2.28], earR: [1.42, -.45] }, open = n => points.some((p, i) => !p.on && near(i, PH[0] + STOPS[n][0], PH[1] + STOPS[n][1]) < VIEW);
    function order() {                                               // by chance, but no two neighbours in a row
      const l = Object.keys(STOPS); let best = l, far = -1; for (let i = 0; i < 24; i++) { const q = [...l]; for (let j = q.length - 1; j; j--) { const k = floor(s.rnd(j + 1)); [q[j], q[k]] = [q[k], q[j]]; } let d = 9; for (let j = 1; j < q.length; j++) d = min(d, hypot(STOPS[q[j]][0] - STOPS[q[j - 1]][0], STOPS[q[j]][1] - STOPS[q[j - 1]][1])); if (d > far) { far = d; best = q; } } return best;
    }
    s.run(function* () {
      yield* s.wait(.45); s.run(s.tween(.16, k => fade = 1 - k, s.linear)); lift.to = 1; yield* s.wait(.06); s.run(s.tween(.62, k => power = mix(ZOOM / GS, POWER, k), s.inout)); yield* s.wait(.05);
      for (let list = Object.keys(STOPS), rest = .2; ; list = order(), rest = .3) {
        pace = 1; for (const n of list) if (!free || done < P.length && open(n)) { yield* glide(PH[0] + STOPS[n][0], PH[1] + STOPS[n][1], pace); ring.to += s.rnd(.4, .8) * (s.rnd() < .5 ? -1 : 1); for (let t = 0; t < 1.6 && open(n) && !held(); t += yield); yield* s.wait((rest + s.rnd(.16)) * pace); pace = max(.66, pace - .07); }      // it gets into its stride
        yield* finding();
      }
    });
    const aside = [[1.30, 5.05], [4.35, 4.72], [-4.15, 4.80]]; let tour = 0;      // where the loupe waits meanwhile: over the rosette, over one stamp, over the other
    function* finding() {
      free = false; s.run(glide(...aside[tour++ % 3], 1.05)); yield* s.wait(1.15);           // the net by itself, for the first time without the glass over it
      yield* s.tween(.42, k => cut = [0, k], s.inout); yield* s.wait(.05);
      yield* s.tween(.14, k => { shift = .26 * k; melt = 1 - k; }, s.out); yield* s.wait(.20);
      yield* s.tween(1.2, k => shift = mix(.26, WIDE, k), s.slow); s.run(s.tween(.30, k => cut = [k, 1], s.in));
      yield* s.tween(.85, k => twin = k, s.linear); yield* s.wait(1.5); yield* s.tween(.35, k => twin = .8 * (1 - k), s.in); twin = 0;
      s.run(function* () { yield* s.wait(.36); yield* s.tween(.30, k => cut = [1 - k, 1], s.out); }); yield* s.tween(1.05, k => shift = WIDE * (1 - k), s.slow); s.run(s.tween(.42, k => cut = [0, 1 - k], s.inout)); yield* s.tween(.30, k => melt = k, s.inout); yield* s.wait(.32); s.run(runOff()); yield* s.wait(.45);
    }

    /* ---------- printed on the pages ---------- */
    const path = l => { const p = new Path2D(); for (const q of l) { p.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) p.lineTo(q[i], q[i + 1]); } return p; }, [A0, A1, B0, B1] = marks.page, leaf = marks.leaf;
    const lines = Object.fromEntries(Object.entries(marks.lines).map(([n, l]) => [n, path(l)])), up = (x, t) => { const z = 336 / (336 - leaf.z - t * leaf.dz); return [x * z, (leaf.y + t * leaf.dy) * z]; };      // a place on the upper page, t cm from the fold, as it is seen
    function print(q, x0, x1, y0, y1) {                              // everything in this window
      const put = (p, w, colour) => { q.lineWidth = w; q.strokeStyle = colour; q.stroke(p); }; q.save(); q.lineCap = 'butt';
      const sweep = (a, b, step, f) => { const p = new Path2D(), n = ceil((b - a) / step); let on = false; for (let i = 0; i <= n; i++) { const r = f(a + (b - a) * i / n); if (r) on ? p.lineTo(...r) : p.moveTo(...r); on = !!r; } return p; };
      if (y0 < B1) { const lo = max(B0, y0), hi = min(B1, y1), a = max(A0, x0), b = min(A1, x1); if (a < b) for (let k = 0; k < 60; k++) { const m = -5.62 + .142 * k; if (m > lo - .15 && m < hi + .15) put(sweep(a, b, .07, x => { const y = m + .15 * sin(TAU * x / 2.25 + .28 * k); return y > B0 && y < B1 ? [x, y] : null; }), .0153, '#c0c8ff'); } put(lines.labels, .0306, '#8b97fa'); put(lines.values, .0578, s.INK); put(lines.sign, .0238, s.INK); put(lines.rows, .0782, s.INK); }
      if (y1 > 3.7) for (let k = 0; k < 21; k++) { const m = 1.95 + .36 * k, [, y] = up(0, m); if (y > y0 - .1 && y < y1 + .1) put(sweep(max(leaf.x[0], x0 / 1.03 - .1), min(leaf.x[1], x1 + .1), .08, x => { const t = m + .16 * sin(TAU * x / 2.25 + .28 * k); return t > 1.9 && t < leaf.long - .45 && hypot(x - leaf.mid[0], t - leaf.mid[1]) > 3.05 ? up(x, t) : null; }), .0153, '#aab3fb'); }
      q.restore();
    }
    const printed = s.sheet(-7.2, -7.2, 14, 15); let sharp = 0;

    /* the rosette: two rings of waves that turn against each other. It lies on a slope, so it is seen as an oval */
    const [, r0] = up(0, leaf.mid[1] - 1), [, r1] = up(0, leaf.mid[1] + 1), [rx, rm] = up(leaf.mid[0], leaf.mid[1]), flat = new DOMMatrix([rx / leaf.mid[0], 0, 0, (r1 - r0) / 2, rx, rm]);
    const rings = [[2.95, 8, 12, .15], [2.0, 7, 10, .20]].map(([R, n, lobes, d]) => path(Array.from({ length: n }, (_, j) => Array.from({ length: 241 }, (_, i) => { const t = TAU * i / 240, r = R * (1 - d + d * cos(lobes * t + TAU * j / n)); return [r * cos(t), r * sin(t)]; }).flat())));
    const rosette = () => { const p = new Path2D(), a = max(0, s.t - .45) * 6; rings.forEach((q, i) => p.addPath(q, flat.rotate(i ? -a * 1.4 : a))); s.line(p, .0153, '#8b97fa'); };

    /* the rows for machines: what has been measured is written into them */
    const cells = marks.lines.rows.filter((q, i) => i < 31 || i > 43 && i < 81); let read = 0, wiped = 0;
    function rows() {
      const to = cells.length * done / P.length; if (to > read) read = min(to, read + 34 * s.dt); else if (!done && read) { wiped += 130 * s.dt; if (wiped >= read) read = wiped = 0; }
      if (read > wiped) { const p = new Path2D(); for (let i = floor(wiped); i < read; i++) { const [a, y, b] = cells[i]; p.moveTo(a - .008, y); p.lineTo(mix(a, b + .008, clamp(read - i)), y); } c.lineCap = 'butt'; s.line(p, .098, ORANGE); c.lineCap = 'round'; }
    }

    /* ---------- the page, seen by eye (m = 1) or through the glass, m times as large ---------- */
    const paper = new Path2D(); for (let i = 0; i <= 12; i++) { const v = -7.8 + 1.3 * i; paper.moveTo(v, -7.8); paper.lineTo(v, 7.8); paper.moveTo(-7.8, v); paper.lineTo(7.8, v); }
    function page(m, x, y) {
      const close = m > 1, r = 1.9 / m; if (close) { c.fillStyle = '#fff'; c.fillRect(x - r, y - r, 2 * r, 2 * r); s.line(paper, .027, '#f0f2fe'); }
      s.put('base'); if (close) { print(c, x - r, x + r, y - r, y + r); if (x > 1.6 && y < .1) { s.at('close', GX, GY, 0, GS, GS); for (const p of P) mark(GX + p[0] * GS, GY + p[1] * GS, 0, m); } } else s.lay(printed);
      rows(); if (!close || y > 2.6) { rosette(); c.lineCap = 'butt'; s.line(lines.stamps, .0357, '#4d56da'); c.lineCap = 'round'; }
      const half = (a, b, f) => { const p = new Path2D(); p.rect(PH[0] + a, PH[1] - 5, b - a, 10); s.inside(p, f); }, [a, b] = cut.map(k => PH[1] + mix(TOP, LOW, k));
      if (melt === 1) s.put(close ? 'close' : 'photo');
      else {                                                         // his picture stays, hers comes out from under it
        const fuse = (u, d) => half(u + d, u + d + 3, () => s.put(close ? 'close' : 'photo', d, 0, 0, 1, 1, 0, melt)); s.put('him'); if (melt) fuse(-3, 0); net(0, m); half(max(0, shift - 2.8), 12, () => s.put('her', shift)); if (melt) fuse(0, shift);
      }
      if (melt === 1) net(0, m); if (a !== b) { const p = new Path2D(); p.moveTo(PH[0], a); p.lineTo(PH[0], b); c.lineCap = 'butt'; s.line(p, .06, ORANGE); c.lineCap = 'round'; } net(1, m);
    }
    function net(who, m) {                                           // his half of it or hers. On the midline both have their own
      const own = who ? 1 : -1, apart = clamp(shift / 1.2), at = (i, turn = 1) => [PH[0] + who * shift + turn * (MID[i] ? mix(P[i][0], 0, apart) : P[i][0]), PH[1] + (MID[i] ? mix(P[i][1], MID[i][who], apart) : P[i][1])], p = new Path2D(), dots = [];
      const to = (A, B, k) => { if (k > 0) { p.moveTo(A[0], A[1]); p.lineTo(mix(A[0], B[0], k), mix(A[1], B[1], k)); } }, when = i => .55 * abs(MID[i] ? 0 : P[i][0]) / 1.7;
      for (const e of edges) if (side(e.a) !== -own && side(e.b) !== -own) { to(at(e.a), at(e.b), e.k); if (twin && (side(e.a) || side(e.b))) { const [a, b] = when(e.a) < when(e.b) ? [e.a, e.b] : [e.b, e.a]; to(at(a, -1), at(b, -1), s.out(clamp((twin - when(a)) / .40))); } }
      s.line(p, m > 1 ? .055 / m : .032, ORANGE);
      for (let i = 0; i < P.length; i++) if (side(i) !== -own) { mark(...at(i), points[i].k, m); if (twin && side(i)) { const k = s.back(clamp((twin - when(i) - .18) / .27)); if (k > 0) mark(...at(i, -1), k, m, min(1, k * 2)); } }
    }
    function mark(x, y, k, m, z = 1) {
      if (m > 1) { if (k > 0) s.line(s.circle(x, y, .28 * k / m), .055 / m, ORANGE); const q = s.circle(x, y, .15 * z / m), d = s.circle(x, y, (.085 + .03 * k) * z / m); c.fillStyle = '#fff'; c.fill(q); s.line(q, .031 / m); c.fillStyle = s.tint('accent'); c.fill(d); s.line(d, .024 / m); }
      else { if (k > 0) s.line(s.circle(x, y, .15 * k), .034, ORANGE); const d = s.circle(x, y, .072 * z); c.fillStyle = s.tint('accent'); c.fill(d); s.line(d, .024); }
    }

    /* ---------- one picture ---------- */
    const lamp = (x, y) => Math.atan2(15 - y, -13 - x), lamp0 = lamp(...HOME);      // the light on the glass stays where the lamp is
    return () => {
      if (sharp !== printed.k) { sharp = printed.k; printed.clear(); print(printed.c, -8, 8, -8, 8); }
      if (held()) { X.to = clamp(s.mouse.x, -6.6, 6.6); Y.to = clamp(s.mouse.y, -6.6, 6.6); lift.to = s.mouse.idle < .3 ? 1 : 0; }
      const x = X.x, y = Y.x, z = 1 + .035 * lift.x, m = power * (1 + .06 * lift.x);
      if (free && hypot(X.v, Y.v) < 2.4 && s.t - last > .125 * pace) { let b = -1, d = VIEW; for (let i = 0; i < P.length; i++) if (!points[i].on) { const q = near(i, x, y); if (q < d) { d = q; b = i; } } if (b >= 0) measure(b); }
      page(1);
      const w = clamp((power - POWER) / (ZOOM / GS - POWER)), hx = .0205 * w, hy = -.016 * w;      // in the still the glass shows its picture a hair beside where the page has it
      s.inside(s.circle(x, y, 1.79 * z), () => { c.save(); c.translate(x + hx, y + hy); c.scale(m, m); c.translate(-x, -y); page(m, x, y); c.restore(); if (fade > 0) { const q = m * GS / ZOOM; s.at('first', x + m * (HOME[0] - x), y + m * (HOME[1] - y), 0, q, q, 0, fade); } });
      s.at('foot', x, y, 0, z, z); s.at('ring', x, y, ring.x, z, z); s.at('bezel', x, y, 0, z, z); s.at('glare', x, y, lamp(x, y) - lamp0, z, z);
    };
  },
};
