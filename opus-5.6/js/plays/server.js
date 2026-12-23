/* The server runs, and watches itself.
   The pulled drive slides home, and that wakes the machine from left to right. From then on air and data go the same way: the fans turn, air runs through the heat sinks and under the clear
   cover, orange dashes leave a drive, follow its ribbon cable and the copper to the processors or out of the network ports, and the memory sticks show how busy they are, like bars of a chart.
   Every few seconds comes the check: an orange frame opens over the whole machine, and everything answers as its edge goes by. One part answers wrong. The frame closes in on it the way an
   Isolation Forest does: it cuts the machine in two at a chance place, keeps the piece with the odd one in it, and cuts again, until nothing else is left inside. That part is taken out and
   put back (a drive, a memory stick, a power supply, a fan) or cooled (a processor), the frame lets go, and a burst of data shows that it works again.                                     */
const ALL = [-17.74, -4.99, 17.86, 4.99];                            // the frame around everything: left, bottom, right, top
const ORANGE = '#ff8a45', BLUE = '#8b97fa';

export default {
  pad: [1.3, 0, 1.6, 0],

  play(s) {
    const { c, marks, mix, clamp } = s, { min, max, abs, floor, sqrt, sin, cos, PI, hypot } = Math, TAU = 2 * PI, INK = s.INK;
    const seen = (w, px = 1.1) => max(w, px / s.css);                // the lines of the check stay visible on a phone
    const after = (d, f) => s.run(function* () { yield* s.wait(d); f(); });

    /* ---------- the parts ---------- */
    const drives = marks.drives.map((_, i) => { const a = s.home('drive' + i), b = s.home('cap' + i), x = i === 7 ? -.75 : 0; return { i, X: a[0] - x, y: a[1], cx: b[0] - x, cy: b[1], x, cap: s.spring(0, 700, 26), lamp: 0, busy: 0, odd: false }; });      // x: how far it is pulled out
    const fans = marks.fans.map(([x, y], i) => ({ i, x, y, a: 0, v: 0, to: 0, own: s.rnd(7.6, 10.4), rush: 0, z: 0, dx: 0, dy: 0, r: 0, nod: s.spring(0, 900, 26), odd: false })), FAN = s.home('fan');
    const psus = marks.psus.map(([, y], k) => ({ k, x: 0, y, a: .3 * k, v: 0, to: 0, own: 1.15 + .2 * k, odd: false }));
    const sticks = marks.sticks.map(([x, y], j) => ({ j, k: x < -3 ? 0 : 1, X: x, y, x: 0, open: s.spring(0, 900, 34), up: 0, tilt: 84, look: -1, odd: false }));
    const banks = marks.banks.map((l, k) => l.map(([x, y]) => ({ x, y, k: s.spring(0, 90, 13), stick: sticks.find(q => hypot(q.X - x, q.y - y) < .03), end: 1.64 })));
    const tear = y => { const l = marks.tear; for (let i = 1; i < l.length; i++) if (y >= l[i][1]) return mix(l[i][0], l[i - 1][0], (y - l[i][1]) / (l[i - 1][1] - l[i][1])); return l.at(-1)[0]; };      // the torn edge of the cover at this height
    for (const q of banks[1]) if (q.y < 0) q.end = tear(q.y) - .09 - q.x;
    const chips = marks.chips.map(([x, y, w, h]) => ({ x, y, w, h, k: 0 })), [PCH, BMC, NIC] = chips, ports = marks.ports.map(([x, y]) => ({ x, y, k: 0 }));

    /* ---------- where data runs ---------- */
    const para = (p, d) => { const e = p.slice(1).map((q, i) => { const x = q[0] - p[i][0], y = q[1] - p[i][1], l = hypot(x, y) || 1; return [x / l, y / l]; }); return p.map((q, i) => { const a = e[max(i - 1, 0)], b = e[min(i, e.length - 1)], m = [-a[1] - b[1], a[0] + b[0]], k = d / (a[0] * m[1] - a[1] * m[0]); return [q[0] + m[0] * k, q[1] + m[1] * k]; }); };
    const short = (p, a, b) => { const t = s.track(p, { sharp: true }), n = t.len - b; return [t.at(a).slice(0, 2), ...p.filter((_, i) => t.l[i] > a + .001 && t.l[i] < n - .001), t.at(n).slice(0, 2)]; };
    const leg = (p, lanes = [0]) => { const t = lanes.map(d => s.track(typeof d === 'function' ? d(p) : d ? para(p, d) : p, { sharp: true })); return { t, len: t[t.length >> 1].len }; };
    const both = (p, lanes) => [leg(p, lanes), leg([...p].reverse(), lanes)], copper = (i, a, b, w = [-.16, -.08, 0, .08, .16]) => both(short(marks.runs[i][0], a, b), marks.runs[i][1] % 2 ? w : w.map(d => d + .04));
    const cable = marks.ribbons.map(({ x0, y0, x, top, end, y1 }) => { const f = v => [[x0, y0 + v], [x + v, y0 + v], [x + v, top + v], [end - v, top + v], [end - v, y1]], g = v => s.track(f(v), { sharp: true }), h = v => s.track(f(v).reverse(), { sharp: true }), l = [-.08, 0, .08]; return [{ t: l.map(g), len: g(0).len }, { t: l.map(h), len: g(0).len }]; });
    const plug = [copper(3, .34, .13), copper(4, .13, .34), copper(5, .34, .13), copper(6, .42, .13)], toCpu = copper(2, .15, .24)[1], bridge = [copper(7, .34, .34), copper(8, .34, .32)], net = [copper(10, .32, .13), copper(9, .32, .13)], arch = [copper(0, .06, .06), copper(1, .06, .06)];
    const wire = [.35, 1.43].map((_, j) => { const y = ports[j * 2].y; return both([[16.72, y], [19.5, y]], [-.10, .10]); }), slot = new Map();
    const bay = (i, k) => { const id = i * 4 + k; if (!slot.has(id)) { const [a, b, d] = marks.bar, y = drives[i].y, e = marks.ribbons[k].y0; slot.set(id, both([[a, y], [b, y], [b, e], [d, e]])); } return slot.get(id); };
    const route = (...l) => { let d = 0; const r = { legs: [], on: [] }; for (const q of l) if (typeof q === 'function') r.on.push([d, q]); else if (typeof q === 'number') d += q; else { r.legs.push([d, q]); d += q.len; } r.len = d; return r; };      // a number: that many cm out of sight; a function: what happens there
    const down = k => k === 0 || k === 2 ? 1 : k === 1 ? 0 : 1, up = k => 1 - down(k);
    const near = i => clamp(floor((9 - i) / 2.5), 0, 3);             // the ribbon cable closest to a drive
    const ring = q => () => { q.k = 1; }, work = k => () => { for (const q of banks[k]) if (s.rnd() < .7) after(s.rnd(.18), () => { q.k.to = s.rnd(.55, 1); q.k.v += 3; }); };
    const routes = {
      out: (i, k = near(i), p = s.rnd() < .5 ? 0 : 1) => route(() => { drives[i].busy = .5; }, bay(i, k)[0], .36, cable[k][0], .42, plug[k][down(k)], ...(k < 3 ? [ring(PCH), 1.1, bridge[0][0]] : []), ring(BMC), 1.1, bridge[1][0], ring(NIC), .9, net[p][0], ring(chips[3 + p * 2]), 1.2, () => { ports[p * 2].k = .5; }, 1.0, wire[p][0]),
      cpu: (i, k = min(2, near(i)), p = s.rnd() < .5 ? 0 : 1) => route(() => { drives[i].busy = .5; }, bay(i, k)[0], .36, cable[k][0], .42, plug[k][down(k)], ring(PCH), 1.3, toCpu, work(1), 3.4, arch[p][1], work(0)),
      in: (i, k = near(i), p = s.rnd() < .5 ? 0 : 1) => route(wire[p][1], () => { ports[p * 2].k = .5; }, 2.2, net[p][1], ring(NIC), .9, bridge[1][1], ring(BMC), 1.1, ...(k < 3 ? [bridge[0][1], ring(PCH), 1.1] : []), plug[k][up(k)], .42, cable[k][1], .36, bay(i, k)[1], () => { drives[i].busy = .7; }),
      arch: p => route(arch[p][0], work(1)), hcra: p => route(arch[p][1], work(0)),
    };
    const trains = []; let traffic = 0;                              // traffic: 0 none .. 1 much
    const send = (r, long = 3, v = 15, tone = 0) => { const q = []; for (let lane = 0; lane < 3; lane++) for (let d = s.rnd(.5); d < long;) { const l = s.pick([.09, .09, .20, .34, .55]); q.push([d, l, lane]); d += l + s.rnd(.09, .30) + (s.rnd() < .16 ? .5 : 0); } trains.push({ r, q, d: 0, v: v * s.rnd(.92, 1.08), tone, long: long + .6, next: 0 }); };      // a burst: dashes in three lanes, long cm from first to last

    /* ---------- air ---------- */
    const FIN = 3.24 / 30, sinks = marks.sinks.map(([x, y], k) => ({ i: k, x: 0, X: x, y, hot: 0, blow: 0, odd: false, rows: Array.from({ length: 30 }, (_, j) => { const v = -1.62 + (j + .5) * FIN, h = abs(v) < 1.12 ? 1.78 : 1.28; return { y: y + v * 1.0023, a: x - h, b: k && y + v < -.5 ? min(x + h, tear(y + v) - .06) : x + h, v, j, w: s.rnd(.90, 1.08), u: s.rnd(8, 13), late: s.rnd(.16) }; }) }));
    const puffs = sinks.map(q => Array.from({ length: 13 }, () => ({ j: floor(s.rnd(30)), x: q.X + s.rnd(-6, -2), l: s.rnd(.25, .9), v: s.rnd(6, 10) })));
    const arrows = [1.55, 2.45, 3.35].map(x => ({ x: x * 1.0026 })), ARROW = -2.58 * 1.0026; let wind = 0, power = 0, charge = 0;
    const loom = marks.loom.map(p => s.track(p));
    const GX = 10.53 * 1.0023, holes = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const r = hypot(i, j) * .17; if (r > .1) holes.push([i * .17, j * .17, 3 * (Math.atan2(j, i) + r * .8)]); }
    const grille = q => { const p = new Path2D(), k = min(1, q.v / q.own * (q.odd ? 9 : 1.2)); for (const [x, y, a] of holes) { const d = .046 + .030 * k * (.5 + .5 * cos(a - 3 * TAU * q.a)); if (d > .054) { p.moveTo(x + d, y); p.arc(x, y, d, 0, TAU); } } return p; };      // three blades behind the holes of a power supply: where one passes, the dots swell

    /* ---------- the check ---------- */
    const hunt = { on: false, box: [...ALL], cuts: [], k: 1, grip: s.spring(0, 700, 22) };      // on: true, or the part whose moves the frame follows
    function* isolate(t) {                                           // cut, keep the piece with t in it, cut again
      const r = [...ALL]; let pace = .27, free = 3;
      for (;;) {
        const gap = [t[0] - r[0], t[1] - r[1], r[2] - t[2], r[3] - t[3]], want = gap.map((g, j) => j % 2 ? g : g / 2.4), j = want.indexOf(max(...want)); if (max(...gap) < .02) break;
        const d = free-- > 0 && gap[j] > 1.6 ? gap[j] * s.rnd(.48, .76) : gap[j], at = j < 2 ? r[j] + d : r[j] - d, v = j % 2 === 0;
        const q = { v, at, a: v ? r[1] : r[0], b: v ? r[3] : r[2], from: 0, to: 0 }; if (s.rnd() < .5) [q.a, q.b] = [q.b, q.a]; hunt.cuts.push(q); yield* s.tween(pace * .62, k => q.to = k, s.out);
        const old = hunt.box[j]; r[j] = at; s.run(s.tween(pace * .8, k => hunt.box[j] = mix(old, at, k), s.out3)); yield* s.wait(pace * .5); pace = max(.14, pace * .90);
      }
      yield* s.wait(.10); hunt.box = [...t]; hunt.grip.to = 1; hunt.grip.v = 9;
    }
    function* sweep(answer) {                                        // the frame opens from left to right
      Object.assign(hunt, { on: true, box: [ALL[0], ALL[1], ALL[0], ALL[3]], cuts: [], k: 1 }); hunt.grip.set(.55); const todo = [...answer].sort((a, b) => a[0] - b[0]);
      yield* s.tween(.95, k => { hunt.box[2] = mix(ALL[0], ALL[2], k); while (todo.length && todo[0][0] < hunt.box[2]) todo.shift()[1](); }, s.slow);
    }
    function* letGo() {
      yield* s.tween(.30, k => { hunt.k = 1 - k; }, s.in); hunt.on = false; hunt.grip.set(0);
    }
    function* clear() { for (const q of [...hunt.cuts].reverse()) { s.run(s.tween(.34, k => q.from = k, s.inout)); yield* s.wait(.05); } }      // the cuts have done their work
    const answers = odd => [
      ...drives.map((q, i) => [-16.5, () => after((9 - i) * .045, () => { if (q === odd) q.odd = true; else q.lamp = .22; })]),
      ...fans.map((q, i) => [-9.6, () => after((7 - i) * .03, () => { if (q === odd) q.odd = true; else q.nod.v = 1.1; })]),
      ...banks.map((l, k) => [k ? 1.2 : -5.7, () => l.forEach((q, i) => after(i * .016, () => { q.k.to = 1; q.k.v = 6; after(.25, () => q.k.to = s.rnd(.1, .5)); }))]),
      ...sticks.map(q => [q.X, () => { if (q === odd) q.odd = true; }]), ...chips.slice(0, 3).map(q => [q.x, ring(q)]), ...psus.map(q => [12, () => { if (q === odd) q.odd = true; }]),
      ...sinks.map(q => [q.X, () => { if (q === odd) { q.odd = true; q.blow = 0; s.run(s.tween(1.5, k => q.hot = k, s.inout)); } }]),
    ];

    /* ---------- what is done about it ---------- */
    function* slide(q, d, wait) {                                    // out, a moment, and home with a click
      yield* s.tween(.16, k => q.x = d * .07 * k, s.out); yield* s.wait(.05); const a = q.x; yield* s.tween(.46, k => q.x = mix(a, d, k), s.back); yield* s.wait(wait);
      yield* s.tween(.12, k => q.x = d * (1 + .05 * k), s.out); yield* s.tween(.30, k => q.x = d * 1.05 * (1 - k), s.in); yield* s.tween(.16, k => q.x = -.02 * d * sin(PI * k), s.linear); q.x = 0;
    }
    const contact = i => { for (const k of [0, 1, 2, 3]) if (abs(k - near(i)) < 2) send(route(bay(i, k)[0]), .8, 16); };
    function* drive(q) {
      const { i } = q; for (const f of fans) if (abs(f.y - q.y) < 1.5) f.rush = 1; q.cap.to = 1; yield* s.wait(.18); hunt.on = q; yield* slide(q, -1.55, .62);
      q.cap.to = 0; q.cap.v = -9; q.odd = false; q.busy = 1.2; contact(i); return () => { send(routes.out(i), 6, 17); after(.15, () => send(routes.cpu(i), 5, 16)); };
    }

    const spread = (b, d, ease = s.out3) => { const a = [...hunt.box]; return s.tween(d, k => hunt.box = a.map((v, i) => mix(v, b[i], k)), ease); };
    function* memory(q) {                                            // up, over on its side, every chip looked at, and back
      const Y = q.y, X = q.X, tall = .76; q.open.to = 1; q.open.v = 12; yield* s.wait(.14); q.odd = false; q.up = .001; s.run(spread([X - 2.62, Y - tall, X + 2.62, Y + tall], .46, s.back));
      yield* s.all(s.tween(.30, k => q.up = k, s.out), s.tween(.52, k => q.tilt = 84 * (1 - k), s.inout)); yield* s.wait(.16); for (let i = 0; i < 9; i++) { q.look = i; yield* s.wait(.075); } q.look = -1; yield* s.wait(.16);
      s.run(spread([X - 2.12, Y - .20, X + 2.12, Y + .20], .42, s.inout)); yield* s.all(s.tween(.36, k => q.tilt = 84 * k, s.inout), function* () { yield* s.wait(.16); yield* s.tween(.26, k => q.up = 1 - k, s.in); }); q.up = 0; q.tilt = 84; q.open.to = 0; q.open.v = -14;
      for (const l of banks[q.k]) after(s.rnd(.2), () => { l.k.to = s.rnd(.6, 1); l.k.v += 5; }); return () => { send(routes.arch(q.k ? 0 : 1), 3, 10); send(routes.cpu(floor(s.rnd(10))), 5, 16); };
    }
    function* supply(q) {                                            // out to the right on its handle, and back
      yield* s.wait(.1); hunt.on = q; const go = s.run(s.tween(.6, k => power = 1 - .6 * k, s.out)); yield* slide(q, 1.62, .66); s.end(go); s.run(s.tween(.5, k => power = .4 + .6 * k, s.out)); q.odd = false; q.v = q.own * 1.6;
      return () => { send(routes.out(floor(s.rnd(10))), 6, 17); after(.2, () => send(routes.in(floor(s.rnd(10))), 5, 16)); };
    }
    function* blower(q) {                                            // up by its handle, and back into its bay
      for (const f of fans) if (f !== q) f.rush = 1; yield* s.wait(.12); const [x0, y0, x1, y1] = hunt.box; s.run(spread([x0 + .62, y0 - .22, x1 + 1.52, y1 + .60], .5, s.back));
      yield* s.tween(.50, k => { q.z = .36 * k; q.dx = 1.12 * k; q.dy = .16 * k; q.r = .10 * k; }, s.back); yield* s.wait(.18); q.odd = false; q.v = 9; yield* s.wait(.55);
      s.run(spread([x0, y0, x1, y1], .34, s.inout)); yield* s.tween(.30, k => { const e = 1 - k; q.z = .36 * e; q.dx = 1.12 * e; q.dy = .16 * e; q.r = .10 * e; }, s.in); q.z = q.dx = q.dy = q.r = 0; q.nod.v = -1.4; q.v = 16;
      return () => { for (const f of fans) f.nod.v = .9; send(routes.cpu(floor(s.rnd(10))), 5, 16); send(routes.out(floor(s.rnd(10)), 3), 5, 17); };
    }
    function* cool(q) {                                              // all fans together: the heat leaves on the right
      for (const f of fans) { f.rush = 1.25; f.nod.v = 1.4; } s.run(s.tween(.4, k => wind = 1 + 1.6 * k, s.out)); yield* s.wait(.55); yield* s.tween(1.25, k => q.blow = 1.25 * k, s.linear); q.hot = q.blow = 0; q.odd = false; s.run(s.tween(1.2, k => wind = 2.6 - 1.6 * k, s.inout));
      return () => { send(routes.cpu(floor(s.rnd(10)), 1), 6, 16); after(.2, () => send(routes.arch(floor(s.rnd(2))), 3, 10)); };
    }
    const cases = {
      drive: () => { const q = drives[floor(s.rnd(10))]; return [q, [q.X - .13, q.y - .43, -13.06, q.y + .43], drive]; }, memory: () => { const q = s.pick(sticks); return [q, [q.X - 2.12, q.y - .20, q.X + 2.12, q.y + .20], memory]; },
      supply: () => { const q = s.pick(psus); return [q, [9.28, q.y - 1.04, 17.56, q.y + 1.04], supply]; }, blower: () => { const q = fans[1 + floor(s.rnd(6))]; return [q, [q.x - 1.18, q.y - .47, q.x + 1.42, q.y + .47], blower]; }, cool: () => { const q = sinks[floor(s.rnd(2))]; return [q, [q.X - 1.98, q.y - 1.80, q.X + 1.98, q.y + 1.80], cool]; },
    };

    /* ---------- everything in its time ---------- */
    s.run(function* () {
      yield* s.wait(.46); const q = drives[7]; yield* s.tween(.24, k => q.x = -.75 - .50 * k, s.out); yield* s.tween(.20, k => q.x = -1.25 * (1 - k), s.in); q.x = 0; q.busy = 1.4; q.lamp = .3; s.run(s.tween(.18, k => q.x = -.05 * sin(PI * k), s.linear));
      for (const k of [0, 1, 2, 3]) { send(route(bay(7, k)[0]), .8, 18); after(.03 + .05 * k, () => send(route(cable[k][0]), 1.2, 17)); }
      for (const f of fans) after((7 - f.i) * .055 + .06, () => { f.to = 1; f.nod.v = 1.6; }); after(.35, () => psus.forEach(p => p.to = 1)); after(.25, () => { s.run(s.tween(1.5, k => power = k, s.inout)); }); after(.8, () => s.run(s.tween(.8, k => wind = k, s.in)));
      let bag = ['cool', 'drive', 'supply', 'memory', 'blower'], last;      // the click sets off the first check
      for (;;) {
        if (!bag.length) { bag = Object.keys(cases).sort(() => s.rnd() - .5); if (bag[0] === last) bag.reverse(); } const [odd, box, mend] = cases[last = bag.shift()]();
        traffic = .25; yield* sweep(answers(odd)); yield* s.wait(.08); yield* isolate(box); yield* s.wait(.42); s.run(clear());
        const done = yield* mend(odd); yield* s.wait(.22); done(); yield* letGo(); traffic = 1; for (const f of fans) f.rush = 0; yield* s.wait(s.rnd(2.6, 3.4));
      }
    });
    s.run(function* () {                                             // all the other traffic
      for (;;) { yield* s.wait(s.rnd(.35, .8) / max(.2, traffic)); if (!traffic) continue; const i = floor(s.rnd(10)); if (drives[i].odd || drives[i].x) continue; const w = s.rnd(); w < .34 ? send(routes.out(i)) : w < .62 ? send(routes.cpu(i)) : w < .8 ? send(routes.in(i), 3, 15) : send(routes[s.rnd() < .5 ? 'arch' : 'hcra'](floor(s.rnd(2))), 1.6, 9); }
    });
    s.run(function* () { for (;;) { yield* s.wait(s.rnd(.05, .16)); if (!traffic) continue; const l = banks[floor(s.rnd(2))]; s.pick(l).k.to = s.rnd(.08, .62); } });

    /* ---------- one picture ---------- */
    const wagons = tone => { const p = new Path2D(); let some = false; for (const t of trains) if (t.tone === tone) for (const [o, l, lane] of t.q) { const b = t.d - o, a = b - l; if (b <= 0) continue; for (const [d, g] of t.r.legs) if (b > d && a < d + g.len) { const q = g.t[lane % g.t.length], f = q.len / g.len; q.path(max(0, a - d) * f, min(g.len, b - d) * f, p); some = true; } } return some && p; };

    return () => {
      const dt = s.dt; for (let i = trains.length - 1; i >= 0; i--) { const t = trains[i]; t.d += t.v * dt; while (t.next < t.r.on.length && t.r.on[t.next][0] <= t.d) t.r.on[t.next++][1](); if (t.d - t.long > t.r.len) trains.splice(i, 1); }
      s.put('base');

      /* power in the loom, data in the cables and in the copper */
      c.lineCap = 'butt';
      if (power > 0) { charge = (charge + dt * 5.2) % 1.5; c.setLineDash([.36, .42, .14, .58]); loom.forEach((t, k) => { const a = t.len * (1 - power); c.lineDashOffset = charge + a + k * .37; s.line(t.path(a, t.len), .034, BLUE); }); c.setLineDash([]); }
      const p = wagons(0); if (p) s.line(p, seen(.056, .9), ORANGE); c.lineCap = 'round'; s.put('ties'); s.put('ribties');

      /* the memory: how much is in use */
      const m = new Path2D(); for (const l of banks) for (const q of l) { const k = clamp(q.k.x); if (k > .01 && !(q.stick && (q.stick.up || q.stick.odd))) m.rect(q.x - 1.65, q.y - .031, min(3.30 * k, q.end + 1.65), .062); }
      for (const q of sticks) if (!q.up) s.at('mem' + q.j, q.X, q.y); c.globalCompositeOperation = 'multiply'; c.fillStyle = BLUE; c.fill(m); c.globalCompositeOperation = 'source-over'; for (const q of sticks) for (const e of [-1, 1]) s.at('clip', q.X + e * (1.834 + .11 * q.open.x), q.y);

      /* air through the heat sinks */
      if (wind > 0) { const a = new Path2D(); sinks.forEach((k, n) => { for (const q of puffs[n]) { q.x += q.v * dt * wind; const r = k.rows[q.j], x0 = max(r.a, q.x - q.l), x1 = min(r.b, q.x); if (x1 > x0) { a.moveTo(x0, r.y); a.lineTo(x1, r.y); } if (q.x - q.l > k.X + 1.9) { q.x = k.X - s.rnd(1.8, 3.2); q.j = floor(s.rnd(30)); } } }); c.lineCap = 'butt'; s.line(a, .05, BLUE); c.lineCap = 'round'; }
      for (const q of sinks) if (q.hot > 0) { const a = new Path2D(); for (const r of q.rows) { const R = 1.74 * q.hot, w = R > abs(r.v) ? sqrt(R * R - r.v * r.v) * r.w * (1 + .07 * sin(s.t * 11 + r.j * 2.4)) : 0; if (!w) continue; const t = max(0, q.blow - r.late), x0 = max(r.a, q.X - w) + 7 * t * t + 1.2 * t, x1 = min(r.b, q.X + w) + min(r.u * t, 5); if (x1 > x0) { a.moveTo(x0, r.y); a.lineTo(x1, r.y); } } c.lineCap = 'butt'; s.line(a, .066, ORANGE); c.lineCap = 'round'; }

      /* chips and ports that data goes through */
      for (const q of chips) if (q.k > 0) { const e = .07 + .20 * (1 - q.k); c.strokeStyle = ORANGE; c.lineWidth = seen(.075) * min(1, q.k * 1.5); c.strokeRect(q.x - q.w / 2 - e, q.y - q.h / 2 - e, q.w + 2 * e, q.h + 2 * e); q.k -= dt * 2.8; }
      for (const q of ports) if (q.k > 0) { q.k -= dt; if (floor(s.t * 16) % 2) { c.fillStyle = ORANGE; for (const e of [-.10, .10]) c.fillRect(q.x - .17, q.y + e - .04, .34, .08); } }

      /* fans */
      for (const q of fans) {
        const want = q.odd ? 0 : q.to * (q.own + 6 * q.rush); q.v += (want - q.v) * s.ease(q.v < want ? 2.2 : 1.4, dt); q.a += q.v * dt; if (!q.z) fan(q);
      }

      /* drives, and the strap over them */
      const lit = new Path2D(), slots = new Path2D(), odd = new Path2D(); let some = 0;
      for (const q of drives) {
        const x = q.X + q.x; s.at('drive' + q.i, x, q.y); if (q.busy > 0 || q.odd) { q.busy -= dt; const n = floor(s.t * 15 + q.i * 1.7) % 4; for (let j = 0; j < 3; j++) if (j === n || q.odd) { slots.moveTo(x + .775 + .13 * j, q.y - .17); slots.lineTo(x + .775 + .13 * j, q.y + .17); } some |= 1; }
        s.at('cap' + q.i, q.cx + q.x - .09 * q.cap.x, q.cy, .20 * q.cap.x); const on = q.odd ? floor(s.t * 5.5) % 2 === 0 : q.lamp > 0; if (q.lamp > 0) q.lamp -= dt; if (on) { const l = q.odd ? odd : lit; l.moveTo(q.X + .26 + q.x - .10 * q.cap.x, q.y - .10); l.lineTo(q.X + .26 + q.x - .10 * q.cap.x, q.y + .10); some |= q.odd ? 4 : 2; }
      }
      if (some & 1) s.line(slots, .066, ORANGE); if (some & 2) s.line(lit, .26, BLUE); if (some & 4) s.line(odd, .26, ORANGE); s.put('strap');

      /* power supplies */
      for (const q of psus) { const n = 'psu' + q.k; q.v += (q.to * q.own * (q.odd ? .1 : 1) - q.v) * s.ease(1.6, dt); q.a += q.v * dt; if (abs(q.x) > .02) { c.save(); c.beginPath(); c.rect(9.42, q.y - 1.2, 5, 2.4); c.clip(); s.put('tongue' + q.k, q.x); c.restore(); } s.put(n, q.x); if (q.v > .02) { c.save(); c.translate(GX + q.x, q.y); c.fillStyle = q.odd ? ORANGE : INK; c.fill(grille(q)); c.restore(); } if (q.odd && floor(s.t * 5.5) % 2 === 0) { c.fillStyle = ORANGE; c.fillRect(12.28 + q.x - .265, q.y - .345, .53, .69); } }

      /* the arrows on the clear cover */
      if (wind > 0) { for (const q of arrows) q.x += 1.9 * wind * dt; const l = arrows.at(-1), f = arrows[0]; if (f.x > 1.45) arrows.unshift({ x: f.x - .9023 }); if (l.x > 4.4) arrows.pop(); }
      { const a = new Path2D(); for (const { x } of arrows) { a.moveTo(x, ARROW + .16); a.lineTo(x + .34, ARROW + .16); a.lineTo(x + .34, ARROW + .30); a.lineTo(x + .72, ARROW); a.lineTo(x + .34, ARROW - .30); a.lineTo(x + .34, ARROW - .16); a.lineTo(x, ARROW - .16); a.closePath(); } const w = new Path2D(); w.moveTo(tear(ARROW + .4) + .14, ARROW + .4); w.lineTo(tear(ARROW + .14) + .14, ARROW + .14); w.lineTo(tear(ARROW - .14) + .14, ARROW - .14); w.lineTo(tear(ARROW - .4) + .14, ARROW - .4); w.lineTo(4.28, ARROW - .4); w.lineTo(4.28, ARROW + .4); w.closePath(); s.inside(w, () => s.line(a, .020)); }

      /* what is lifted out lies on top */
      for (const q of fans) if (q.z) fan(q);
      for (const q of sticks) if (q.up) {
        const z = 1 + .42 * q.up, d = PI / 180, i = marks.tilts.reduce((b, a, i) => abs(a - q.tilt) < abs(marks.tilts[b] - q.tilt) ? i : b, 0), sy = i ? cos(q.tilt * d) / cos(marks.tilts[i] * d) : 1; s.at('stick', q.X, q.y, 0, z, z * sy, i);
        if (q.look >= 0) { c.fillStyle = ORANGE; c.fillRect(q.X + (-1.44 + (q.look > 3 ? .29 : 0) + .37 * min(q.look, 7) - .145) * z, q.y + (.08 - .23) * z, .29 * z, .46 * z); }
      }
      { const q = sticks.find(q => q.odd); if (q && floor(s.t * 5.5) % 2 === 0) { c.fillStyle = ORANGE; c.fillRect(q.X - 1.66, q.y - .035, 3.32, .07); } }

      if (hunt.on) frame();
    };

    function blades(f) {                                             // the blades of both rotors as they stand, inside their outlines
      const p = new Path2D(); for (const [x0, x1, turn] of [[-.962, -.322, 1], [-.202, .438, -1]]) for (let k = -3; k < 8; k++) {
        const l = []; for (let i = 0; i <= 10; i++) { const a = (12 + 15.6 * i) * PI / 180, m = (x0 + x1) / 2 + (k - 2 + f) * .165 + turn * .36 * (i / 10 - .5); l.push([clamp(m - .034, x0, x1), clamp(m + .034, x0, x1), .315 * cos(a)]); }
        if (l.every(q => q[1] - q[0] < .01)) continue; l.forEach((q, i) => i ? p.lineTo(q[0], q[2]) : p.moveTo(q[0], q[2])); for (const q of l.reverse()) p.lineTo(q[1], q[2]); p.closePath();
      }
      return p;
    }
    function fan(q) {
      const z = 1 + .035 * max(0, q.nod.x) + q.z, f = floor(q.a * marks.phases) % marks.phases; c.save(); c.translate(q.x + q.dx, q.y + q.dy); if (q.r) c.rotate(q.r); c.scale(z, z); for (const n of ['rotor0', 'rotor1']) { const h = s.home(n); s.at(n, h[0] - FAN[0], h[1] - FAN[1], 0, 1, 1, f); } if (q.odd && floor(s.t * 5.5) % 2 === 0) { c.fillStyle = ORANGE; c.fill(blades(q.a % 1)); } s.at('fan', 0, 0); c.restore();
    }
    function frame() {
      const h = hunt, [x0, y0, x1, y1] = h.box, g = seen(.26, 5) * h.grip.x, p = new Path2D(), w = new Path2D(), grow = .35 * (1 - h.k) ** 2; c.save(); c.lineJoin = 'miter'; c.lineCap = 'butt';
      for (const q of h.cuts) { const a = mix(q.a, q.b, q.from), b = mix(q.a, q.b, q.to); if (q.v) { p.moveTo(q.at, a); p.lineTo(q.at, b); } else { p.moveTo(a, q.at); p.lineTo(b, q.at); } } s.line(p, seen(.052, 1.2), ORANGE);
      if (h.k > 0) { c.globalAlpha = h.k; c.translate(h.on.x || 0, 0); w.rect(x0 - grow, y0 - grow, x1 - x0 + 2 * grow, y1 - y0 + 2 * grow); s.line(w, seen(.075, 1.6), ORANGE); c.fillStyle = ORANGE; for (const x of [x0 - grow, x1 + grow]) for (const y of [y0 - grow, y1 + grow]) c.fillRect(x - g / 2, y - g / 2, g, g); } c.restore();
    }
  },
};
