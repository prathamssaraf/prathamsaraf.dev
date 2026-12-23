/* An app looks at a meal and recognizes it, while somebody keeps turning the plate.
   The three frames close in on what they hold: each food that is found comes up like a sticker, and on the rim of the plate its share of the ring turns orange. Then a hand gives the
   plate a push. It rolls out softly with everything that lies on it, and the frames hold on to their foods all the way, always upright, always as wide and as high as the food is just
   then. While it comes to rest they let go one after the other, open, stretch over to the next food and snap shut. When all seven are found the three become one frame around the
   whole plate: the ring is closed, the meal is logged, everything on it hops once around, the table shakes. A long push, the ring runs off, and the next meal begins, in another order.
   Beside it: every push stirs the glass, the two ice cubes drift, turn and touch, and the water draws rings.                                                                           */
export default {
  pad: [0, 0, 0, 0],

  play(s) {
    const { c, marks, mix, clamp } = s, { min, max, abs, sin, cos, hypot, atan2, sign, floor, ceil, exp, PI } = Math, TAU = 2 * PI, DEG = PI / 180, ORANGE = '#ff8a45', FINE = .024;
    const [PX, PY] = marks.plate, R = 4.99, turned = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
    let turn = 0, first = 1, crest = -9; const rise = s.spring(0, 240, 17);      // the plate: how far it is turned, how high it is lifted; the still picture's own version of the meal

    /* ---------- the meal ---------- */
    const FOOD = Object.fromEntries([['salmon', ['salmon'], 226, 312, .10], ['lemon', ['lemon'], 312, 356, .20], ['rice', ['rice'], -4, 66, .10], ['avocado', ['avocado'], 66, 116, .14],      // its pieces, its share of the ring, how much larger it gets when it is lifted
      ['cucumber', ['cuke0', 'cuke1', 'cuke2'], 116, 150, .19], ['broccoli', ['floret0', 'floret1', 'floret2'], 150, 192, .16], ['egg', ['egg1', 'egg2'], 192, 226, .18]].map(([name, pieces, a, b, more]) => {
      const list = pieces.map(n => { const [x, y] = s.home(n), rim = marks.outline[n].map(l => Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]])), path = new Path2D(); for (const l of rim) { l.forEach((q, i) => i ? path.lineTo(...q) : path.moveTo(...q)); path.closePath(); } return { n, x: x - PX, y: y - PY, rim: rim.flat(), path, up: s.spring(0, 420, 23) }; });
      const all = list.flatMap(p => p.rim.map(q => [p.x + q[0], p.y + q[1]])), mid = i => (min(...all.map(q => q[i])) + max(...all.map(q => q[i]))) / 2;
      return [name, { name, list, x: mid(0), y: mid(1), a: a * DEG, b: b * DEG, more, tilt: s.spring(0, 260, 13), lit: 0, gone: 0 }];
    })), ALL = Object.values(FOOD);
    const spot = (f, p) => { const k = 1 + f.more * p.up.x, a = turn + f.tilt.x, [x, y] = turned(f.x, f.y, turn), [u, v] = turned((p.x - f.x) * k, (p.y - f.y) * k, a); return [PX + x + u, PY + y + v, a, k]; };      // where a piece is now, how it is turned, how large
    function box(f) {                                                // the smallest upright box around it, at this very moment
      if (!f) { const r = R * (1 + .035 * rise.x); return [PX - r, PY - r, PX + r, PY + r]; } const b = [1e9, 1e9, -1e9, -1e9];
      for (const p of f.list) { const [x, y, a, k] = spot(f, p), u = cos(a) * k, v = sin(a) * k; for (const q of p.rim) { const X = x + q[0] * u - q[1] * v, Y = y + q[0] * v + q[1] * u; if (X < b[0]) b[0] = X; if (X > b[2]) b[2] = X; if (Y < b[1]) b[1] = Y; if (Y > b[3]) b[3] = Y; } } return b;
    }
    function* hop(p, wait, hold) { yield* s.wait(wait); p.up.to = 1; yield* s.wait(hold); p.up.to = 0; }
    function found(f, hold = .42) { f.list.forEach((p, i) => s.run(hop(p, .07 * i, hold))); f.tilt.v += s.rnd(1.1, 1.7) * (s.rnd() < .5 ? -1 : 1); if (!f.lit) s.run(s.tween(.55, k => f.lit = max(.001, k), s.out3)); }

    /* ---------- the frames ---------- */
    const GAP = .15, HOLD = ['salmon', 'broccoli', 'rice'], frames = marks.frames.map((still, i) => { const f = FOOD[HOLD[i]], b = box(f); return { on: f, next: null, k: [1, 1, 1, 1], e: [...still], v: [0, 0, 0, 0], was: [...still], off: still.map((v, j) => v - b[j] - (j < 2 ? -GAP : GAP)), open: 0, gap: s.spring(GAP, 620, 21), size: s.spring(1, 520, 17) }; });
    const goal = (q, f) => { const b = box(f), g = f ? q.gap.x : .46 * q.gap.x; return [b[0] - g, b[1] - g, b[2] + g, b[3] + g]; };
    function follow(q) {                                             // every edge hangs on its place by a small stiff spring. It is carried along, so it only swings when the speed changes
      const a = goal(q, q.on), b = q.flying && goal(q, q.next); for (let j = 0; j < 4; j++) {
        const to = (b ? mix(a[j], b[j], q.k[j]) : a[j]) + q.off[j], n = max(1, ceil(s.dt / .004)), h = s.dt / n || 0, vt = h ? (to - q.was[j]) / s.dt : 0; let t = q.was[j]; for (let i = 0; i < n && h; i++) { t += vt * h; q.v[j] += ((t - q.e[j]) * 640 + (vt - q.v[j]) * 27) * h; q.e[j] += q.v[j] * h; } q.was[j] = to;
      }
    }
    function* snap(q) { q.gap.to = GAP; q.size.to = 1; q.size.v = 15; found(q.on); const o = q.open; if (o) yield* s.tween(.12, k => q.open = o * (1 - k), s.in); }      // shut
    function* fly(q, f, T0 = 0) {                                    // lets go, stretches over to the next food, the leading edges first, and snaps shut there
      q.gap.to = GAP + .20; q.size.to = .72; yield* s.tween(.13, k => q.open = k, s.out); const [ax, ay] = [q.e[0] + q.e[2], q.e[1] + q.e[3]], b = box(f), dx = (b[0] + b[2] - ax) / 2, dy = (b[1] + b[3] - ay) / 2, D = hypot(dx, dy) + .01, T = T0 || .36 + .045 * D, late = [dx / D, dy / D, -dx / D, -dy / D].map(v => .16 + .16 * v);
      q.next = f; q.flying = true; yield* s.tween(T, u => { for (let j = 0; j < 4; j++) q.k[j] = s.slow(clamp((u - late[j]) / .68)); }, s.linear); q.on = f; q.next = null; q.flying = false; q.k.fill(1); if (f) yield* snap(q); else { q.gap.to = GAP; q.size.to = 1; q.size.v = 15; yield* s.tween(.12, k => q.open = 1 - k, s.in); }
    }
    function frame(q) {
      const [x0, y0, x1, y1] = q.e, l = .5 - .29 * q.open, u = (x1 - x0) * l, v = (y1 - y0) * l, p = new Path2D(), h = .105 * q.size.x; if (q.open < .01) p.rect(x0, y0, x1 - x0, y1 - y0); else for (const [x, y, a, b] of [[x0, y0, u, v], [x1, y0, -u, v], [x1, y1, -u, -v], [x0, y1, u, -v]]) { p.moveTo(x + a, y); p.lineTo(x, y); p.lineTo(x, y + b); }
      c.lineCap = 'butt'; c.lineJoin = 'miter'; s.line(p, .036, ORANGE); c.lineCap = c.lineJoin = 'round'; c.fillStyle = ORANGE; for (const x of [x0, x1]) for (const y of [y0, y1]) c.fillRect(x - h, y - h, 2 * h, 2 * h);
    }

    /* ---------- the hand ---------- */
    const A0 = .17, M = 1 / (A0 / 2.5 + (1 - A0) / 2.7), roll = u => u < A0 ? M * A0 / 2.5 * (u / A0) ** 2.5 : 1 - M * (1 - A0) / 2.7 * ((1 - u) / (1 - A0)) ** 2.7;      // a short push, a long soft end
    function* push(by, T) { const from = turn, back = -.055 * sign(by); yield* s.tween(.24, k => turn = from + back * k, s.inout); stir(by > 0 ? 1 : -1); yield* s.tween(T, k => turn = from + back + (by - back) * roll(k), s.linear); }
    let quarter = 0; function next(n) { quarter += n; return (quarter * 90 + s.rnd(-13, 13)) * DEG - turn; }                 // near a right angle the long foods lie straight in their frames

    /* ---------- one meal after the other ---------- */
    const WAY = [['salmon', 'lemon'], ['avocado', 'cucumber'], ['broccoli', 'cucumber'], ['avocado', 'broccoli']], names = Object.keys(FOOD);      // neighbours that would have their frames one over the other
    function order() { for (let n = 0; ; n++) { const l = [...names]; for (let j = 6; j; j--) { const k = floor(s.rnd(j + 1)); [l[j], l[k]] = [l[k], l[j]]; } if (n > 40 || ![l.slice(0, 3), l.slice(3, 6)].some(t => WAY.some(([a, b]) => t.includes(a) && t.includes(b)))) return l; } }
    function* go(list) {                                             // every frame takes the nearest one
      const free = [...frames], at = f => { const b = box(FOOD[f]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }, far = (q, f) => { const [x, y] = at(f); return hypot((q.e[0] + q.e[2]) / 2 - x, (q.e[1] + q.e[3]) / 2 - y); };
      for (const f of list) { free.sort((a, b) => far(a, f) - far(b, f)); s.run(fly(free.shift(), FOOD[f])); yield* s.wait(.27 + s.rnd(.12)); }
    }
    s.run(function* () {
      yield* s.wait(.45); s.run(s.tween(.18, k => first = 1 - k, s.linear)); for (const i of [0, 2, 1]) { const q = frames[i], o = [...q.off]; s.run(s.tween(.12, k => o.forEach((v, j) => q.off[j] = v * (1 - k)), s.out)); s.run(snap(q)); yield* s.wait(.17); } yield* s.wait(.42);
      for (let list = ['avocado', 'lemon', 'egg', 'cucumber']; ;) {
        while (list.length) { const T = s.rnd(1.6, 1.9); s.run(push(next(s.rnd() < .8 ? 1 : -1), T)); yield* s.wait(.24 + T * .66); yield* go(list.splice(0, 3)); yield* s.wait(1.15 + s.rnd(.5)); }
        yield* meal(); list = order(); yield* go(list.splice(0, 3)); yield* s.wait(.9);
      }
    });
    function* meal() {                                               // all seven are found
      for (const q of frames) s.run(fly(q, null, .62)); yield* s.wait(.13 + .62 + .02); rise.to = 1; yield* s.wait(.18);
      const ring = [...ALL].sort((a, b) => a.a - b.a); s.run(s.tween(.75, k => crest = mix(-.5, TAU + .5, k), s.linear)); for (const f of ring) { found(f, .16); yield* s.wait(.075); } yield* s.wait(.22); rise.to = 0; yield* s.wait(.13); knock(); yield* s.wait(.45);
      const T = 2.7; s.run(push(next(2), T)); yield* s.wait(.5); yield* s.tween(1.15, k => { for (const f of ALL) f.gone = clamp((k * TAU - (f.a + 4 * DEG)) / (f.b - f.a)); }, s.inout); for (const f of ALL) f.lit = f.gone = 0; yield* s.wait(.24);
    }

    /* ---------- the ring on the rim: whatever is found lights up its share, the band and the leaves beside it ---------- */
    const leaf = new Path2D(), LX = 4.345; { const l = marks.leaf; for (let i = 0; i < l.length; i += 2) i ? leaf.lineTo(l[i] - LX, l[i + 1]) : leaf.moveTo(l[i] - LX, l[i + 1]); leaf.closePath(); }
    const share = (p, a, b, r1, r0) => { p.moveTo(r1 * cos(a), r1 * sin(a)); p.arc(0, 0, r1, a, b); p.arc(0, 0, r0, b, a, true); p.closePath(); }, REST = 1.12, STEP = 6 * DEG;
    const leafAt = (i, k) => { const o = new Path2D(); o.addPath(leaf, new DOMMatrix().rotate(i * 6).translate(LX, 0).scale(k)); return o; };
    const whole = s.sheet(-4.8, -4.8, 9.6, 9.6); let inked = 0; function ink() {      // the whole ring in orange, printed once: filling in its dots anew for every picture takes Safari 8 ms
      const q = whole.c, p = new Path2D(); inked = whole.k; whole.clear(); share(p, 0, TAU, 4.76, 4.6); q.fillStyle = s.tint('accent', 1); q.fill(p); q.fillStyle = s.tint('accent'); q.lineWidth = .018; for (let i = 0; i < 60; i++) { const o = leafAt(i, REST); q.fill(o); q.stroke(o); }
    }
    function ring() {                                                // every share that is found shows its piece of it. Only leaves that are just moving are drawn by themselves
      const p = new Path2D(), seen = new Path2D(), live = []; let any = false; for (const f of ALL) if (f.lit && f.gone < 1) {
        const m = (f.a + f.b) / 2, w = (f.b - f.a) / 2 - .012, a = max(m - w * f.lit, mix(f.a, f.b, f.gone)), b = m + w * f.lit; if (b - a < .002) continue; any = true; share(p, a, b, 4.742, 4.616);
        for (let i = ceil(a / STEP - .2); i * STEP < b + .02; i++) { const t = i * STEP, k = REST + .9 * s.bump(clamp((t - crest) / .9 + .5)) + .75 * s.bump(clamp(((f.gone ? t - a : min(t - a, b - t)) + .02) / .16)) * min(1, 8 * (f.gone || 1 - f.lit)); k - REST < .004 ? share(seen, t - STEP / 2, t + STEP / 2, 4.6, 4.1) : live.push(leafAt(i, k)); }
      }
      if (!any) return; if (inked !== whole.k) ink(); seen.addPath(p); s.inside(seen, () => s.lay(whole)); s.line(p, FINE); c.fillStyle = s.tint('accent'); for (const o of live) { c.fill(o); s.line(o, .018); }
    }

    /* ---------- the glass ---------- */
    const [GX, GY] = marks.glass, POOL = 1.10, ice = [[24, .40], [-17, .37]].map(([a, h], i) => { const [x, y] = s.home('ice' + i); return { n: 'ice' + i, x: x - GX, y: y - GY, a: a * DEG, a0: a * DEG, h, vx: 0, vy: 0, va: 0, up: s.spring(0, 60, 3.2) }; }), waves = []; let flow = 0, still = true, calm = 0;
    const half = (q, t) => (q.h - .13) * (abs(cos(t - q.a)) + abs(sin(t - q.a))) + .13;                                       // how far a cube reaches in this direction
    function stir(d) { still = false; flow += 2.6 * d; for (const q of ice) { q.vx += s.rnd(-.5, .5); q.vy += s.rnd(-.5, .5); q.va += s.rnd(-1.2, 1.2); } }
    function touch(x, y, v) { if (s.t - calm < .22) return; calm = s.t; waves.push({ x, y, t: 0, v: min(1, .45 + v) }); for (const q of ice) q.up.v += s.rnd(-1, 1) * 5 * min(1, .4 + v); }
    function drift(dt) {
      if (still) return; flow *= exp(-.55 * dt); if (abs(flow) < .25) flow += .5 * dt * sin(s.t * .31);
      for (const q of ice) { q.vx += ((-flow * q.y - q.vx) * 1.7 - q.x * 1.5) * dt; q.vy += ((flow * q.x - q.vy) * 1.7 - q.y * 1.5) * dt; q.va += (flow * .55 - q.va) * 1.1 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; const r = hypot(q.x, q.y), t = atan2(q.y, q.x), o = r + half(q, t) - POOL; if (o > 0) { const n = q.vx * cos(t) + q.vy * sin(t); q.x -= o * cos(t); q.y -= o * sin(t); if (n > 0) { q.vx -= 1.4 * n * cos(t); q.vy -= 1.4 * n * sin(t); if (n > .25) touch(GX + POOL * cos(t), GY + POOL * sin(t), n); } } }
      const [a, b] = ice, dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || .01, t = atan2(dy, dx), o = half(a, t) + half(b, t) - d; if (o > 0) { const n = (b.vx - a.vx) * dx / d + (b.vy - a.vy) * dy / d; a.x -= o / 2 * dx / d; a.y -= o / 2 * dy / d; b.x += o / 2 * dx / d; b.y += o / 2 * dy / d; if (n < 0) { const j = .72 * n; a.vx += j * dx / d; a.vy += j * dy / d; b.vx -= j * dx / d; b.vy -= j * dy / d; if (n < -.12) { touch(GX + a.x + half(a, t) * dx / d, GY + a.y + half(a, t) * dy / d, -n); a.va += s.rnd(-.8, .8); b.va += s.rnd(-.8, .8); } } }
    }
    function glass() {
      drift(s.dt); if (waves.length) s.inside(s.circle(GX, GY, 1.115), () => { for (const w of waves) { w.t += s.dt; for (let i = 0; i < 3; i++) { const u = (w.t - i * .20) / 1.5; if (u > 0 && u < 1) s.line(s.circle(w.x, w.y, .10 + 1.25 * s.out(u) * (.6 + .4 * w.v)), .034 * (1 - u), i % 2 ? '#ffffff' : s.INK); } } }); for (let i = waves.length; i--;) if (waves[i].t > 2) waves.splice(i, 1);
      for (const q of ice) { const k = 1 + .045 * q.up.x; s.at(q.n, GX + q.x, GY + q.y, q.a - q.a0, k, k); }
    }

    /* ---------- fork and knife ---------- */
    const fork = s.spring(0, 900, 14), knife = s.spring(0, 1000, 14); function knock() { fork.v = 32; knife.v = -30; stir(s.rnd() < .5 ? -.6 : .6); }

    /* ---------- one picture ---------- */
    const LAID = ['salmon', 'lemon', 'egg', 'avocado', 'cucumber', 'broccoli', 'rice'].map(n => FOOD[n]);                    // what lies over what
    function serve(f) {
      const l = f.list.map(p => [p, spot(f, p)]), high = l.filter(([p]) => p.up.x > .02); for (const [white, e] of [[0, .036], [1, 0]]) for (const [p, [x, y, a, k]] of high) { const w = 2 * (.095 * clamp(p.up.x * 1.15) + e) / k; c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); s.line(p.path, w, white ? '#fff' : s.INK); if (white) { c.fillStyle = '#fff'; c.fill(p.path); } c.restore(); }
      for (const [p, [x, y, a, k]] of l) s.at(p.n, x, y, a, k, k);
    }
    return () => {
      s.put('base'); s.put('fork', 0, 0, .02 * fork.x); s.put('knife', 0, 0, .02 * knife.x); glass();
      const z = 1 + .035 * rise.x; c.save(); c.translate(PX, PY); c.scale(z, z); if (rise.x > .02) { const w = .10 * clamp(rise.x); s.line(s.circle(0, 0, R), 2 * (w + .036)); s.line(s.circle(0, 0, R), 2 * w, '#fff'); } c.translate(-PX, -PY);
      s.put('dish'); s.put('floor', 0, 0, turn); s.put('leaves', 0, 0, turn); c.save(); c.translate(PX, PY); c.rotate(turn); ring(); c.restore();
      if (first > 0) s.put('first', 0, 0, turn); if (first < 1) { c.globalAlpha = 1 - first; for (const f of LAID) serve(f); c.globalAlpha = 1; } c.restore();      // what lies on a food stays on it when it is lifted
      for (const q of frames) { follow(q); frame(q); }
    };
  },
};
