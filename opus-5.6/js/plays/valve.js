/* The sensor listens, and the valve is turned before anything breaks.
   The valve hums: every beat runs out along the pipe, into the clamped sensor, through the orange cable as a small swelling, and arrives on the logger as a wave on its screen. Then trouble builds up: the beats
   come faster and stronger, the whole pipe trembles, the needle of the gauge climbs towards its last quarter, one light after the other turns orange. When all four are on the logger calls, and the big handwheel
   turns: heavy to start, fast, a soft stop, a small correction back. The needle sinks, the waves calm down, the lights go out. Later the valve is opened again, slowly, in two pulls. In between there is
   now and then a smaller trouble: two lights, a short turn of the wheel, and it is over.                                                                                                                        */
export default {
  pad: [0, 0, 0, 0],

  play(s) {
    const { c, marks, mix, clamp } = s, { PI, sin, cos, abs, exp, asin, round, min, max } = Math, RAD = PI / 180, FIFTH = 72 * RAD, ORANGE = '#ff8a45';
    const way = marks.cable.map(p => [p[0], p[1]]), cable = s.track(way, { sharp: true }), LEN = cable.len, { gauge, screen, lights, aerial } = marks;

    /* ---------- how everything stands ---------- */
    const REST = .31, needle = s.spring(gauge.u, 90, 11), wheel = { a: 0, old: 0, speed: 0 }; let load = REST, level = .3, env = 0, hum = 0, red = false, rising = true;      // load: how much trouble there is, 0..1; level: what the logger makes of it; env: height of the wave right now
    const waves = [], lumps = [], calls = [], lamps = lights.map((_, i) => ({ on: !i, k: 1 }));
    const aim = v => mix(.28, .87, v);                               // where the needle stands for it: the still picture has .46

    /* the screen: one sample every 66th of a second, the newest on the right */
    const N = 90, W = 1.36, tape = Array.from({ length: N + 2 }, (_, i) => ({ y: .33 * sin(i * .55) * exp(-(((i - 38) / 20) ** 2)) + .05 * sin(i * .9), hot: 0 })); let count = N + 2, part = 0;
    function record(dt) { for (part += dt * 66; part >= 1; part--) { const n = count++, y = env * (sin(n * .55) + .30 * level * sin(n * 1.31 + 1)) + .04 * sin(n * .9); tape.push({ y: clamp(y, -.41, .41), hot: level > .62 }); tape.shift(); } }

    /* ---------- one beat: out along the pipe, into the sensor, through the cable, onto the screen ---------- */
    function beat(a) { hum = max(hum, a); waves.push({ x: 0, a }); }
    const interval = () => .165 + .95 * (1 - load) ** 1.7;

    /* where the cable runs over itself: what is on the lower strand passes underneath */
    let under = 0, over = 0; { const L = cable.l; for (let i = 0; i < way.length - 1 && !under; i++) for (let j = i + 12; j < way.length - 1; j++) { const [a, b, p, q] = [way[i], way[i + 1], way[j], way[j + 1]], r = [b[0] - a[0], b[1] - a[1]], v = [q[0] - p[0], q[1] - p[1]], n = r[0] * v[1] - r[1] * v[0], t = ((p[0] - a[0]) * v[1] - (p[1] - a[1]) * v[0]) / n, u = ((p[0] - a[0]) * r[1] - (p[1] - a[1]) * r[0]) / n; if (t >= 0 && t < 1 && u >= 0 && u < 1) { under = L[i]; over = L[j]; break; } } }
    const strip = tube(over - .5, over + .5, () => .128);
    function tube(a, b, w, n = 14) { const l = [], r = []; for (let i = 0; i <= n; i++) { const [x, y, t] = cable.at(mix(a, b, i / n)), k = w(i / n * 2 - 1); l.push([x - k * sin(t), y + k * cos(t)]); r.unshift([x + k * sin(t), y - k * cos(t)]); } const p = new Path2D(); for (const q of [...l, ...r]) p.lineTo(...q); p.closePath(); p.sides = [l, r]; return p; }
    function lump({ d, a }) {
      const L = .40 + .12 * a, h = .03 + .075 * a, w = e => q => .085 + e + h * (1 + cos(PI * q)) / 2, p = tube(d - L, d + L, w(.018)), edge = new Path2D(), lens = (l, w) => tube(d - l, d + l, q => w * (1 - q * q)); c.fillStyle = s.tint('accent', 2); c.fill(p); for (const l of p.sides) l.forEach((q, i) => i ? edge.lineTo(...q) : edge.moveTo(...q)); s.line(edge, .036);
      c.fillStyle = s.tint('accent'); c.fill(lens(L * .98, .085 + h * .9)); c.fillStyle = s.tint('white'); c.fill(lens(L * .56, .045 + .055 * a));
    }

    /* ---------- the wheel ---------- */
    const heavy = x => x ** 3 * (x * (6 * x - 15) + 10);
    function* pull(total, d, back = 5) {                             // degrees; a little the other way first, and a little too far at the end
      const q = Math.sign(total), a = wheel.a; yield* s.tween(.16, k => wheel.a = a - q * 3 * RAD * k, s.inout); const from = wheel.a, to = a + (total + q * back) * RAD; yield* s.tween(d, k => wheel.a = mix(from, to, k), heavy); yield* s.wait(.05); yield* s.tween(.34, k => wheel.a = to - q * back * RAD * k, s.inout); wheel.a = a + total * RAD;
    }
    function* ease(to, d, f = s.inout) { const a = load; rising = to > a; yield* s.tween(d, k => load = mix(a, to, k), f); }
    function* calm(to, late, d) { yield* s.wait(late); yield* ease(to, d); }
    function* call() { for (let i = 0; i < 3; i++) { calls.push(0); yield* s.wait(.17); } }
    function* great(d) {                                             // all four lights: the valve is closed, and opened again later
      yield* ease(1, d, x => x ** 1.5); while (level < .92) yield; s.run(call()); yield* s.wait(.04); s.run(calm(.03, .40, 1.5)); yield* pull(-288, 1.65);
      yield* s.wait(s.rnd(1.8, 2.6)); s.run(ease(REST, 2.4)); yield* pull(144, 1.15, 3); yield* s.wait(.12); yield* pull(144, 1.25, 4); yield* s.wait(s.rnd(1.2, 2));
    }
    function* small() {                                              // two lights: a fifth of a turn is enough
      yield* ease(.66, 1.2); while (level < .66) yield; yield* s.wait(.35); s.run(calm(.10, .25, .9)); yield* pull(-72, .8, 4); yield* s.wait(s.rnd(1.2, 1.9)); s.run(ease(REST, 1)); yield* pull(72, .95, 3); yield* s.wait(s.rnd(1.2, 2));
    }

    s.run(function* () { yield* s.wait(.46); for (let t = 1;; ) { if (t >= 1) { t = s.rnd(-.12, .12); beat(.3 + .7 * load); } t += (yield) / interval(); } });
    s.run(function* () {
      yield* s.wait(.45); load = .62;                                    // the drawing meets it in the middle of trouble
      for (let d = .4;; d = s.rnd(2.2, 2.9)) { yield* great(d); if (s.rnd() < .6) yield* small(); }
    });

    /* ---------- one picture ---------- */
    return () => {
      const dt = s.dt, t = s.t, haste = clamp(load * 1.4 - .1); hum *= exp(-5 * dt); const shake = .014 * hum + .048 * clamp((load - .45) / .5) * hum, X = t < .46 ? 0 : shake * (sin(t * 131) + .6 * sin(t * 83 + 1)), Y = t < .46 ? 0 : shake * (sin(t * 109 + 2) + .5 * sin(t * 157));
      for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.x += mix(4, 6, haste) * dt; if (w.x > 1.62 && !w.in) { w.in = true; lumps.push({ d: .1, a: w.a }); needle.v += .5 * w.a * (load > .5 ? 1 : .35); } if (w.x > 1.89) waves.splice(i, 1); }
      for (let i = lumps.length - 1; i >= 0; i--) { const l = lumps[i]; l.d += mix(12, 28, haste) * dt; if (l.d > LEN) { lumps.splice(i, 1); env = min(.40, env + .42 * l.a ** 1.6 + .02); } }
      env *= exp(-(3.4 + 1.4 * level) * dt); if (t > .46) { const v = clamp(env / .24); level += (v - level) * s.ease(v > level ? 13 : 1.7, dt); record(dt); } needle.to = t < .46 ? gauge.u : aim(load);
      lamps.forEach((l, i) => { const q = [-9, .5, .72, .9][i]; if (level > q && !l.on && rising && lamps[i - 1].k > .3) { l.on = true; l.k = 0; } if (level < q - .12) l.on = false; l.k = min(1, l.k + dt / .42); });

      c.save(); c.translate(X, Y); s.put('base');
      for (const w of waves) for (const [late, f] of [[0, 1], [.27, .72]]) { const x = w.x - late, g = clamp(min(x / .25, (1.62 - x) / .3)), h = (.30 + .62 * w.a) * f * mix(.75, 1, x / 1.6) * g, R = 1.5, b = asin(h / R), p = new Path2D(); if (x > 0 && x < 1.62) { for (const [q, m] of [[-1, PI], [1, 0]]) { const o = q * (4.93 + x - R); p.moveTo(o + R * cos(m - b), R * sin(m - b)); p.arc(o, 0, R, m - b, m + b); } s.line(p, max(.042, (.05 + .05 * w.a) * f * mix(.6, 1, g)), ORANGE); } }
      const turn = ((wheel.a % FIFTH) + FIFTH) % FIFTH, f = round(turn / FIFTH * marks.turns); s.put('wheel'); s.put('spokes', 0, 0, turn - f * FIFTH / marks.turns, 1, 1, f % marks.turns); s.put('nut', 0, 0, wheel.a);
      wheel.speed = dt ? (wheel.a - wheel.old) / dt : 0; wheel.old = wheel.a; const v = clamp((abs(wheel.speed) - .5) / 4.5), dir = Math.sign(wheel.speed); if (v > .12) { const p = new Path2D(); for (const m of [PI / 2, -PI / 2]) for (const [r, l, o] of [[3.17, .62, .10], [3.36, .40, .02]]) { const a = m + dir * (l * v / 2 + o), b = a - dir * l * v; p.moveTo(r * cos(b), r * sin(b)); p.arc(0, 0, r, b, a, dir < 0); } s.line(p, .05); }
      red = needle.x > (red ? .72 : .76); if (red) { const r = gauge.r - .31, a = u => (225 - 270 * u) * RAD, p = new Path2D(); p.arc(...gauge.at, r, a(.765), a(.997), true); c.lineCap = 'butt'; s.line(p, .088, s.tint('accent', 1)); c.lineCap = 'round'; }
      s.put('needle', 0, 0, -270 * RAD * (needle.x - gauge.u + .016 * hum * clamp((load - .4) / .4) * (sin(t * 61) + .7 * sin(t * 97)))); s.put('pivot'); c.restore();

      s.put('cable'); for (const l of lumps) if (l.d < (under + over) / 2) lump(l); s.inside(strip, () => s.put('cable')); for (const l of lumps) if (l.d >= (under + over) / 2) lump(l);
      s.put('plug', X, Y); s.put('logger');

      const [sx, sy] = screen.at, k = screen.k, x0 = sx - .68 * k, step = W * k / N, ink = new Path2D(), hot = new Path2D(); s.inside(rect(sx - .75, sy - .44, 1.5, .88), () => { for (let i = 1; i < tape.length; i++) { const p = tape[i].hot ? hot : ink, x = x0 + (i - part) * step; p.moveTo(x - step, sy + tape[i - 1].y); p.lineTo(x, sy + tape[i].y); } s.line(ink, .023); s.line(hot, .034, '#e8641f'); });
      lamps.forEach(({ on, k }, i) => { const e = k < 1 ? 1 - k : 0, p = s.circle(...lights[i], .072 + .05 * e); c.fillStyle = s.tint(on ? 'accent' : 'white'); c.fill(p); s.line(p, .021); if (e > .3) s.line(s.circle(...lights[i], .12 + .16 * s.out(k)), .07 * e, ORANGE); });
      for (let i = calls.length - 1; i >= 0; i--) { const q = calls[i] += dt / .75; if (q >= 1) { calls.splice(i, 1); continue; } const p = new Path2D(), a = 46 * RAD * min(1, 2.4 * (1 - q)); p.arc(aerial[0] - .12, aerial[1], .20 + .62 * s.out(q), -a, a); s.line(p, .062 - .02 * q, ORANGE); }
    };
    function rect(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
  },
};
