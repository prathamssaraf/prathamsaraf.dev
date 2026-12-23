/* Somebody uses it, with one thumb: the ring is where it touches the glass.
   The reply that is being written in the still picture is finished and sent: the words lift out of the input line, wrapped in orange, and settle in the chat, and the older messages move up and
   out under the edge of the sheet. Then feed and chat take turns. The feed is flicked upward, runs on by its own momentum and comes to rest at a new picture; the pictures live a little once it is
   calm. A friend's dots work and turn into words, a voice message or a picture; the voice is played, a picture is liked, another one is dragged from the feed into the chat. In between the chat
   is pushed down out of the way and the feed has the whole screen, until a message arrives: the phone buzzes, the camera pill opens and shows who it is, and a tap on it brings the chat back.
   Places on the screen are given as (u, v): u from its middle to the right, v from its upper edge down, in cm.                                                                                */
const ORANGE = '#ff8a45', BLUE = '#8b97fa';
const LARGE = 2.28, SMALL = 1.36, GAP = .14, HEAD = 1.255, SHEET = 5.98, BASE = 9.02, DOWN = 3.0;      // heights of the two kinds of card, the space between; where the feed begins, where the chat begins, where its last message ends; how far the chat goes down
const BIG = ['hills', 'waves', 'chart', 'city'], LITTLE = ['twist', 'rings', 'spiral', 'tiles', 'heights', 'flower'];

export default {
  pad: [0, 0, 0, 0],

  play(s) {
    const { c, marks, mix, clamp } = s, { min, max, floor, sin, cos, PI, exp, hypot, SQRT2 } = Math, TAU = 2 * PI, INK = s.INK, { cx: CX, top: TOP, half: HALF, high: HIGH, round: ROUND } = marks;
    const X = u => CX + u, Y = v => TOP - v, up = (z, f) => { const k = 336 / (336 - z); c.save(); c.scale(k, k); f(); c.restore(); };      // what lies higher is seen a little larger
    const after = (d, f) => s.run(function* () { yield* s.wait(d); f(); });

    /* ---------- shapes ---------- */
    const soft = (q, r, p = new Path2D()) => {                       // a polygon with rounded corners
      const n = q.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; p.moveTo(...mid(q[n - 1], q[0]));
      q.forEach((a, i) => { const z = q[(i + n - 1) % n], b = q[(i + 1) % n], x = [z[0] - a[0], z[1] - a[1]], y = [b[0] - a[0], b[1] - a[1]], lx = hypot(...x), ly = hypot(...y), t = Math.tan(Math.acos(clamp((x[0] * y[0] + x[1] * y[1]) / (lx * ly || 1), -1, 1)) / 2); p.arcTo(a[0], a[1], ...mid(a, b), min((r[i] ?? r) / t, lx * .49, ly * .49) * t); }); p.closePath(); return p;
    };
    const box = (x0, y0, x1, y1, r) => soft([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r), area = (u0, u1, v0, v1, r) => box(X(u0), Y(v1), X(u1), Y(v0), r);
    const bubble = (u0, u1, v0, v1, side, r = .21, tail = 1) => side < 0 ? soft([[X(u0 - .13), Y(v1)], [X(u1), Y(v1)], [X(u1), Y(v0)], [X(u0), Y(v0)], [X(u0), Y(v1 - .20)]], [.02, r, r, r, .10]) : soft([[X(u0), Y(v1)], [X(u1 + .13 * tail), Y(v1)], [X(u1), Y(v1 - mix((v1 - v0) * .52, .20, tail))], [X(u1), Y(v0)], [X(u0), Y(v0)]], [r, mix(r, .02, tail), .10, r, r]);
    const heart = (x, y, r) => { const p = new Path2D(); p.moveTo(x, y - r); p.bezierCurveTo(x - r * 1.7, y - r * .05, x - r * 1.05, y + r * 1.15, x, y + r * .45); p.bezierCurveTo(x + r * 1.05, y + r * 1.15, x + r * 1.7, y - r * .05, x, y - r); p.closePath(); return p; };
    const form = (p, tone, w = .027) => { c.fillStyle = s.tint(tone); c.fill(p); if (w) s.line(p, w); };      // a thing in a picture: filled, its outline on its edge
    const half = { k: 0 }, dusk = tone => {                          // on the chat sheet dots of the next darker tone cover half of everything
      if (half.k !== s.k) { for (const n in half) delete half[n]; half.k = s.k; } if (half[tone]) return half[tone]; const [, a, b] = s.TONES[tone], u = SQRT2 / 11.46, n = max(8, Math.round(u * s.k * 4)), q = document.createElement('canvas'); q.width = q.height = n; const x = q.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, n, n); x.fillStyle = b;
      for (let i = 0; i <= 8; i++) for (let j = i & 1; j <= 8; j += 2) { x.beginPath(); x.arc(i * n / 8, j * n / 8, .564 * n / 8, 0, TAU); x.fill(); } const p = c.createPattern(q, 'repeat'); p.setTransform(new DOMMatrix().scale(4 * u / n)); return half[tone] = p;
    };
    const solid = (p, tone, edge = s.EDGE) => { s.line(p, 2 * edge); c.fillStyle = dusk(tone); c.fill(p); };      // a bubble: its outline stands out all around
    const words = (p, tone, w = .072, low) => s.line(p, w, low ? dusk(tone) : s.tint(tone)), bar = (p, u0, u1, v) => { p.moveTo(X(u0), Y(v)); p.lineTo(X(max(u0, u1)), Y(v)); };
    const glass = area(-HALF, HALF, 0, HIGH, ROUND);

    /* ---------- the pictures in the feed: (0, 0) is the middle, 4.18 x 1.51 or 1.16 x 1.16 cm ---------- */
    const ground = tone => { c.fillStyle = s.tint(tone); c.fillRect(-2.15, -.8, 4.3, 1.6); }, SPIRAL = (() => { const p = new Path2D(); for (let i = 0; i <= 240; i++) { const a = i / 240 * 9 * PI, r = .0168 * a; p.lineTo(r * cos(a), r * sin(a)); } return p; })();
    const TILE = (() => { const p = new Path2D(), h = .145; p.moveTo(0, -h); p.arc(-h, -h, h, 0, PI / 2); p.moveTo(0, h); p.arc(h, h, h, PI, 1.5 * PI); return p; })(), SLIM = .847230, STEP = Math.atan2(.17, .83), FRAME = box(-.49, -.49, .49, .49, 0);
    const PETALS = [...Array.from({ length: 6 }, (_, k) => [k, 1, .43 * cos(k * PI / 3), .43 * sin(k * PI / 3), (k * 60 + 120) * PI / 180, TAU / 3]), [6, 2, 0, 0, 0, TAU]];
    const art = {
      hills() { s.at('hills', 0, 0); },
      twist({ t }) {                                                 // squares that turn as they shrink, one after the other
        ground('pale'); const p = new Path2D(), f = t * .45, q = j => { const r = .49 * SQRT2 * SLIM ** j; for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2 - j * STEP; k ? p.lineTo(r * cos(a), r * sin(a)) : p.moveTo(r * cos(a), r * sin(a)); } p.closePath(); };
        for (let i = -1; i < 9; i++) q(i + f % 1); s.inside(FRAME, () => s.line(p, .0145)); s.line(FRAME, .0145); const e = new Path2D(), r = .49 * SQRT2 * SLIM ** 9; for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2 - (9 + f) * STEP; e.lineTo(r * cos(a), r * sin(a)); } e.closePath(); form(e, 'deep', .016);
      },
      rings({ t }) { ground('light'); [.50, .36, .22].forEach((r, i) => form(s.circle(0, -.13, r * (1 + .11 * sin(2.2 * max(0, t - .16 * (2 - i))))), i % 2 ? 'mid' : 'white')); },
      spiral({ t }) { ground('pale'); c.save(); c.rotate(t * 1.3); s.line(SPIRAL, .036); c.restore(); form(s.circle(0, 0, .055), 'deep'); },
      tiles(a) { ground('light'); const p = new Path2D(); a.tiles.forEach((q, i) => p.addPath(TILE, new DOMMatrix().translate((i % 4 - 1.5) * .29, (floor(i / 4) - 1.5) * .29).rotate(q.a * 90))); s.line(p, .118); s.line(p, .058, '#fff'); },
      heights({ t }) { ground('white'); ['pale', 'light', 'light', 'mid', 'deep'].forEach((tone, i) => { const p = new Path2D(), R = .60 - .118 * i; for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, r = R * (1 + .22 * sin(2 * a + .55 * t + i * .3) + .10 * sin(3 * a - .8 * t + i * .5)); p.lineTo(-.06 + .035 * i + r * cos(a), .05 - .03 * i + r * sin(a)); } p.closePath(); form(p, tone, .0238); }); },
      flower({ t }) {                                                // drawn with a compass, and taken back
        ground('white'); const g = new Path2D(); for (const [, , x, y, w, d] of PETALS) { g.moveTo(x + .43 * cos(w), y + .43 * sin(w)); g.arc(x, y, .43, w, w + d); } s.line(g, .024, BLUE); const q = (t * 2.6 + 7) % 20, a = clamp(q - 10, 0, 8), b = clamp(q, 0, 8), p = new Path2D(); let e; for (const [at, n, x, y, w, d] of PETALS) { const k0 = clamp((a - at) / n), k1 = clamp((b - at) / n); if (k1 > k0) { p.moveTo(x + .43 * cos(w + d * k0), y + .43 * sin(w + d * k0)); p.arc(x, y, .43, w + d * k0, w + d * k1); e = [x + .43 * cos(w + d * k1), y + .43 * sin(w + d * k1)]; } }
        s.line(p, .034); if (e && b < 8) form(s.circle(...e, .045), 'deep');
      },
      waves({ t }) {
        ground('pale'); form(s.circle(.98, .14, .27), 'white'); const l = new Path2D(); for (const [x0, x1, y] of [[-1.9, -1.35, .52], [-1.6, -.95, .40], [1.4, 1.95, .55]]) { l.moveTo(x0, y); l.lineTo(x1, y); } s.line(l, .02);
        const sea = (y, h, k, w, tone) => { const p = new Path2D(); p.moveTo(-2.2, -.85); for (let x = -2.2; x < 2.25; x += .11) p.lineTo(x, y + h * sin(k * x + w * t)); p.lineTo(2.2, -.85); p.closePath(); form(p, tone); }; sea(-.06, .03, 4.4, -.9, 'light');
        const x = -.55 + .55 * sin(.28 * t), w = 3.1 * x + 1.3 * t; c.save(); c.translate(x, -.18 + .07 * sin(w)); c.rotate(.16 * cos(w)); const boat = (q, tone) => { const p = new Path2D(); q.forEach(e => p.lineTo(...e)); p.closePath(); form(p, tone); }; s.line(s.track([[0, .1], [0, .80]], { sharp: true }).path(), .034); boat([[.05, .20], [.05, .76], [.40, .20]], 'white'); boat([[-.05, .20], [-.05, .64], [-.30, .20]], 'mid'); boat([[-.40, .13], [.46, .13], [.30, -.12], [-.28, -.12]], 'white'); c.restore();
        sea(-.26, .06, 3.1, 1.3, 'mid'); sea(-.50, .06, 2.3, -1.6, 'deep');
      },
      chart(a) {                                                     // it grows, and grows
        ground('white'); const g = new Path2D(); for (const y of [-.22, .10, .42]) { g.moveTo(-1.95, y); g.lineTo(1.95, y); } s.line(g, .018, BLUE); const n = a.bars.length, k = s.inout(clamp(a.wait / .5)), e = s.back(clamp((a.wait - .3) / .5));
        a.bars.forEach((v, i) => { const x = 1.70 - .41 * (n - 1 - i) + .41 * (1 - k), h = 1.12 * v / a.top * s.out3(clamp((a.t - .07 * i) / .5)) * (i === n - 1 ? e : 1); if (h > .01 && x > -2.3) form(box(x, -.54, x + .29, -.54 + h, min(.05, h / 2)), i === n - 1 || (i === n - 2 && k < .6) ? 'accent' : 'mid'); }); s.line(s.track([[-1.98, -.54], [1.98, -.54]], { sharp: true }).path(), .034);
      },
      city(a) { ground('dark'); c.fillStyle = '#fff'; c.fill(STARS); form(s.circle(1.18, .38, .20), 'white'); for (const [x, w, h, tone] of HOUSES) form(box(x, -.85, x + w, -.62 + h, .02), tone); const p = new Path2D(); for (const q of a.panes) if (q.on) p.rect(q.x, q.y, .075, .10); c.fillStyle = '#fff'; c.fill(p); },
    };
    const HOUSES = [[-2.13, .55, .72, 'mid'], [-1.62, .50, .98, 'deep'], [-1.16, .66, .56, 'mid'], [-.54, .46, 1.14, 'deep'], [-.12, .72, .78, 'mid'], [.56, .46, .60, 'deep'], [.98, .60, .88, 'mid'], [1.54, .70, .52, 'deep']], STARS = (() => { const p = new Path2D(); for (const [x, y] of [[-1.9, .5], [-1.2, .62], [-.85, .3], [.25, .55], [.62, .3], [1.75, .5], [1.86, .14]]) { p.moveTo(x + .02, y); p.arc(x, y, .02, 0, TAU); } return p; })();
    const picture = kind => {                                        // what a picture has to remember
      const a = { kind, t: 0, big: BIG.includes(kind) };
      if (kind === 'tiles') a.tiles = Array.from({ length: 16 }, () => { const k = floor(s.rnd(2)); return { a: k, to: k }; });
      if (kind === 'chart') { a.bars = Array.from({ length: 10 }, (_, i) => 1.09 ** i * s.rnd(.82, 1.12)); a.top = max(...a.bars); a.wait = 9; }
      if (kind === 'city') { a.panes = []; for (const [x, w, h] of HOUSES) for (let i = 0; i * .15 + .10 < w - .12; i++) for (let j = 0; j * .19 < h - .22; j++) a.panes.push({ x: x + .10 + i * .15, y: -.62 + h - .20 - j * .19, on: s.rnd() < .5 }); }
      return a;
    };
    const live = (a, dt) => {                                        // they move only while the feed is calm
      a.t += dt; if (a.tiles) { if (s.rnd() < dt * 2.4) s.pick(a.tiles).to++; for (const q of a.tiles) q.a += (q.to - q.a) * s.ease(9, dt); }
      if (a.bars) { a.wait += dt; if (a.wait > 2.6 && a.t > 1.6) { a.wait = 0; a.bars.push(a.bars.at(-1) * s.rnd(1.02, 1.14)); if (a.bars.length > 11) a.bars.shift(); } a.top += (max(...a.bars) - a.top) * s.ease(3, dt); }
      if (a.panes && s.rnd() < dt * 9) { const q = s.pick(a.panes); q.on = !q.on; }
    };
    const show = (a, x, y, k = 1) => { const [w, h] = a.big ? [2.09, .755] : [.58, .58]; c.save(); c.translate(x, y); if (k !== 1) c.scale(k, k); c.clip(box(-w, -h, w, h, .10)); art[a.kind](a); c.restore(); };

    /* ---------- the feed ---------- */
    const cards = []; let scroll = 0, speed = 0, held = false, calm = 0; const recent = [];
    const add = (kind, head, text) => { const a = picture(kind), l = cards.at(-1), y = l ? l.y + l.h + GAP : 1.32; cards.push({ a, y, h: a.big ? LARGE : SMALL, head, text, love: 0, own: 0 }); recent.unshift(kind); recent.length = min(recent.length, 12); };
    add('hills', 2.55, [[3.55, .66], [2.95, .81]]); add('twist', 1.80, [[2.62, .24], [2.42, .40], [2.56, .56], [1.10, .72]]); add('rings', 1.42, [[2.50, .24], [2.36, .56], [1.30, .72]]);      // length of the headline; length and place of every line below it
    const fresh = l => { const n = l.length >> 1, r = recent.filter(k => l.includes(k)).slice(0, n); return s.pick(l.filter(k => !r.includes(k))); };      // one that has not been there for a while
    const more = () => {
      const big = !cards.at(-1).a.big && s.rnd() < .55, kind = fresh(big ? BIG : LITTLE);
      add(kind, s.rnd(1.1, big ? 2.6 : 1.85), big ? [[s.rnd(2.8, 3.5), .66], [s.rnd(1.6, 3.0), .81]] : [.24, .40, .56, .72].slice(0, s.rnd() < .3 ? 3 : 4).map((v, i, l) => [i === l.length - 1 ? s.rnd(.6, 1.7) : s.rnd(2.2, 2.62), v]));
    };
    for (const k of ['spiral', 'waves', 'tiles', 'chart', 'heights']) { const big = BIG.includes(k); add(k, big ? 2.2 : 1.6, big ? [[3.3, .66], [2.2, .81]] : [[2.5, .24], [2.3, .40], [2.6, .56], [1.2, .72]]); }
    const place = q => [q.a.big ? 0 : -1.51, q.y - scroll + (q.a.big ? .865 : .68)];      // the middle of its picture

    /* ---------- the chat ---------- */
    const BARS = [.05, .09, .15, .10, .17, .12, .06, .11, .16, .13, .07, .10, .14, .08, .05, .09, .12, .06], note = () => BARS.map((_, i) => clamp(.10 + .055 * sin(i * 1.7 + s.rnd(1)) + s.rnd(-.045, .045), .04, .18));
    const talk = [], message = o => { const m = { side: -1, tone: 'white', w: 1, h: .46, k: 1, room: 1, face: 1, dots: 0, lines: [], write: 1, voice: null, pic: null, heart: 0, ...o }; talk.at(-1)?.busy ? talk.splice(-1, 0, m) : talk.push(m); return m; };
    message({ w: 2.52, h: .66, lines: [2.08, 1.45] }); message({ side: 1, tone: 'accent', w: 2.48, h: .66, lines: [2.02, 1.32] }); message({ w: 2.78, h: .52, voice: { bars: BARS, at: 0, on: 0 } }); let mine = message({ side: 1, tone: 'pale', dots: 1 });
    const chat = s.spring(0, 210, 23), pill = s.spring(0, 230, 22), key = s.spring(0, 900, 30); let buzz = 0, arrow = 1, text = [1.17], ink = 'light', blink = 0, fly = null, busy = 0;
    const shared = []; const thumb = { u: 0, v: 0, k: 0, on: 0, small: s.spring(0, 600, 30) };

    /* ---------- what the thumb does ---------- */
    const touch = (u, v) => { thumb.at = u.call ? u : null; if (!thumb.at) { thumb.u = u; thumb.v = v; } thumb.on = 1; thumb.k = 0; }, lift = () => { thumb.on = 0; thumb.small.to = 0; };
    function* tap(u, v, f) { touch(u, v); yield* s.wait(.14); thumb.small.to = 1; yield* s.wait(.08); f(); yield* s.wait(.10); lift(); }
    const SLIDE = .42, DRAG = .20;                                   // how long the feed runs on, how long the thumb pushes it
    function* flick(d, v = 4.7) {                                    // pushed faster and faster, let go, and it runs on until it has gone d cm
      const u = s.rnd(.2, 1.4), n = d / (1 + 2 * SLIDE / DRAG), a = scroll; touch(u, v); yield* s.wait(.10); thumb.small.to = 1; held = true; speed = 0; const from = scroll; yield* s.tween(DRAG, k => { scroll = from + n * k; thumb.v = v - n * k; }, s.in); held = false; speed = 2 * n / DRAG; lift();
    }
    const rest = function* (v = .7) { while (speed > v) yield; };
    const ahead = (test, least = 3) => { const q = cards.find(q => q.y - scroll - 1.34 > least && test(q)); return q ? q.y - scroll - 1.34 : 6; };      // how far it is to the next card of this kind
    const seen = test => cards.filter(q => { const [, v] = place(q); return v > HEAD + (q.a.big ? .7 : .55) && v < SHEET + chat.x - (q.a.big ? .7 : .55) && test(q); });

    function* write(l) {                                             // word by word
      if (!mine) { mine = message({ side: 1, tone: 'pale', k: 0, room: 0, dots: 1 }); const m = mine; s.run(s.tween(.26, k => m.room = k, s.out3)); s.run(s.tween(.36, k => m.k = k, s.back)); text = []; } ink = 'deep'; busy = 1; let sum = text.reduce((a, b) => a + b + .10, 0);
      while (sum < l) { const w = min(s.rnd(.30, .75), max(.2, 2.72 - sum)); text.push(0); const n = max(2, floor(w / .085)); for (let i = 1; i <= n; i++) { text[text.length - 1] = w * i / n; yield* s.wait(.030); } yield* s.wait(.045); sum += w + .10; } busy = 0;
    }
    const become = (m, o) => {                                       // the dots turn into what they stood for
      const { w, h } = m, W = o.w, H = o.h; Object.assign(m, { ...o, w, h, write: 0 }); s.run(s.tween(.42, k => { m.w = mix(w, W, k); m.h = mix(h, H, k); }, s.back)); s.run(s.tween(.16, k => m.dots = 1 - k)); after(.14, () => s.run(s.tween(.40, k => m.write = k, s.out)));
    };
    const letter = n => ({ lines: Array.from({ length: n }, (_, i) => i === n - 1 && n > 1 ? s.rnd(.7, 1.6) : s.rnd(1.5, 2.1)), h: .26 + .20 * n }), wide = o => ({ ...o, w: max(...o.lines) + .44 });
    const GO = -1.72, wrap = l => { const r = [[]]; let n = 0; for (const w of l) { if (n && n + w > 2.06) { r.push([]); n = 0; } r.at(-1).push(w); n += w + .06; } return r; }, sum = (l, g) => l.reduce((a, b) => a + b + g, -g);
    function* send() {                                               // the words lift out of the input line, wrapped in orange, and become the lines of the message
      yield* tap(1.90, 9.50, () => {
        key.v = 26; s.run(s.tween(.42, k => arrow = k, s.linear)); const m = mine, rows = wrap(text), lines = rows.map(l => sum(l, .06)), w = max(...lines) + .44, h = .26 + .20 * rows.length; let x = GO, i = 0; m.trip = { k: 0, end: x + sum(text, .10), words: [] };
        rows.forEach((l, j) => { let u = .22; for (const w of l) { m.trip.words.push([w, x, u, (rows.length > 1 ? .22 : .23) + .20 * j]); x += w + .10; u += w + .06; } }); mine = null; text = []; ink = 'deep'; m.tone = 'accent'; m.w = w; const h0 = m.h;
        s.run(function* () { yield* s.tween(.50, k => { m.trip.k = k; m.h = mix(h0, h, min(1, k)); }, s.back); m.dots = 0; m.lines = lines; m.trip = null; });
      });
    }

    function* friend(kind = s.pick(['words', 'words', 'voice', 'picture'])) {      // dots first, then the message
      const m = message({ k: 0, room: 0, face: 0, dots: 1 }); m.busy = true; s.run(s.tween(.30, k => m.room = k, s.out3)); s.run(s.tween(.36, k => m.face = k, s.back)); yield* s.wait(.10); s.run(s.tween(.38, k => m.k = k, s.back)); yield* s.wait(s.rnd(1.1, 1.7)); m.busy = false;
      if (kind === 'voice') become(m, { w: 2.78, h: .52, voice: { bars: note(), at: 0, on: 0 } }); else if (kind === 'picture') become(m, { w: 1.36, h: 1.36, pic: picture(fresh(LITTLE)) }); else become(m, wide(letter(s.pick([1, 2, 2, 3])))); return m;
    }
    function* listen(m) {                                            // the voice message plays
      yield* tap(() => [-1.50, m.v1 - m.h / 2], 0, () => { m.voice.on = 1; }); s.run(function* () { yield* s.tween(2.5, k => m.voice.at = k, s.linear); m.voice.on = 0; yield* s.wait(.5); yield* s.tween(.3, k => m.voice.at = 1 - k, s.inout); m.voice.at = 0; });
    }
    function* like(q) {                                              // two quick taps on the picture, and a heart
      touch(() => { const [u, v] = place(q); return [u + (q.a.big ? .5 : 0), v]; }); for (let i = 0; i < 2; i++) { yield* s.wait(.09); thumb.small.to = 1; yield* s.wait(.08); thumb.small.to = 0; } lift(); s.run(function* () { yield* s.tween(.36, k => q.love = k, s.back); yield* s.wait(.55); yield* s.tween(.34, k => q.own = k, s.inout); }); yield* s.wait(.3);
    }
    function* share(q) {                                             // a picture is picked up and dropped into the chat
      shared.unshift(q.a.kind); shared.length = min(shared.length, 3);
      touch(() => place(q)); yield* s.wait(.12); thumb.small.to = 1; const [u, v] = place(q); thumb.at = null; fly = { a: { ...q.a }, u, v, k: 1 }; yield* s.tween(.30, k => fly.k = 1 + .16 * k, s.back); const m = message({ side: 1, tone: 'accent', w: 1.36, h: 1.36, k: 0, room: 0 });
      s.run(function* () { yield* s.wait(.18); yield* s.tween(.42, k => m.room = k, s.inout); }); yield* s.tween(.62, k => { const e = k + .10 * sin(PI * k); fly.u = thumb.u = mix(u, 1.38, e) - .5 * sin(PI * k); fly.v = thumb.v = mix(v, BASE - .68, k); fly.k = 1.16 - .16 * k; }, s.inout); m.pic = fly.a; m.drop = .001; m.k = 1; fly = null; lift(); yield* s.tween(.34, k => m.drop = k, s.linear); m.drop = 0; return m;
    }
    function* lower() { const u = .1; touch(u, SHEET + .16); yield* s.wait(.12); thumb.small.to = 1; yield* s.tween(.24, k => { chat.set(1.7 * k); thumb.v = SHEET + .16 + 1.7 * k; }, s.in); chat.v = 9; chat.to = DOWN; lift(); }
    function* arrive(kind) {                                         // a message comes while the chat is away
      buzz = 1; pill.to = 1; const m = message({ face: 1, ...(kind === 'picture' ? { w: 1.36, h: 1.36, pic: picture(fresh(LITTLE)) } : kind === 'voice' ? { w: 2.78, h: .52, voice: { bars: note(), at: 0, on: 0 } } : wide(letter(2))) }); yield* s.wait(1.25); yield* tap(-.6, .52, () => { pill.to = 0; chat.to = 0; m.k = .3; after(.12, () => s.run(s.tween(.45, k => m.k = .3 + .7 * k, s.back))); }); return m;
    }

    /* ---------- everything in its time ---------- */
    const unheard = () => talk.findLast(m => m.voice && !m.voice.on && !m.heard && m.v1 > SHEET + .8), big = q => q.a.big, little = q => !q.a.big, unsent = q => !q.a.big && !shared.includes(q.a.kind);
    s.run(function* () {
      yield* s.wait(.46); yield* write(2.3); yield* send(); yield* s.wait(.34); yield* flick(ahead(q => q.a.kind === 'spiral')); let answer = s.run(function* () { yield* s.wait(.25); yield* friend('words'); });
      yield* rest(2.4); yield* s.wait(.5); { const m = unheard(); if (m) { m.heard = true; yield* listen(m); } } yield* s.wait(.55); yield* flick(ahead(q => q.a.kind === 'tiles')); yield* rest(); yield* s.wait(.35);
      for (;;) {
        /* a picture goes from the feed into the chat */
        { const q = seen(unsent)[0]; if (q) { const m = yield* share(q); yield* s.wait(.5); after(.5, () => s.run(s.tween(.36, k => m.heart = k, s.back))); s.run(friend('words')); } } yield* s.wait(.35); yield* flick(ahead(big)); yield* rest(); yield* s.wait(.3); { const q = seen(big)[0]; if (q) yield* like(q); } yield* s.wait(1.1);
        /* the chat goes down, the feed has the whole screen */
        yield* lower(); yield* s.wait(.38); yield* flick(ahead(big, 6), 7.6); yield* s.wait(.62); yield* flick(ahead(big, 7), 7.4); yield* rest(); yield* s.wait(.25); { const q = s.pick(seen(q => !q.love)); if (q) yield* like(q); } yield* s.wait(.9);
        const kind = s.pick(['words', 'voice', 'picture']); const m = yield* arrive(kind); yield* s.wait(.7); if (m.voice) { m.heard = true; yield* listen(m); yield* s.wait(.9); yield* flick(ahead(little)); yield* rest(); }
        /* and is answered */
        yield* s.wait(.3); yield* write(s.rnd(1.6, 2.5)); yield* s.wait(.12); yield* send(); s.run(function* () { yield* s.wait(.5); yield* friend(); }); yield* s.wait(.4); yield* flick(ahead(unsent)); yield* rest(); yield* s.wait(.9);
        { const m = unheard(); if (m) { m.heard = true; yield* listen(m); yield* s.wait(1.2); } }
      }
    });

    /* ---------- one picture ---------- */
    return () => {
      const dt = s.dt, live0 = s.t > .45; if (!held) { const k = speed * SLIDE * (1 - exp(-dt / SLIDE)); scroll += k; speed *= exp(-dt / SLIDE); if (speed < .02) speed = 0; } calm += ((held || speed > 1.6 || !live0 ? 0 : 1) - calm) * s.ease(5, dt);
      while (cards.at(-1).y < scroll + 24) more(); while (cards[0].y + cards[0].h < scroll - 1) cards.shift(); while (talk.length > 4 && talk[0].v1 < SHEET - .4) talk.shift();
      c.save(); if (buzz > 0) { buzz -= dt * 2.4; const k = max(0, buzz); c.translate(CX, TOP - HIGH); c.rotate(.0055 * sin(s.t * 95) * min(1, k * 2)); c.translate(-CX, HIGH - TOP); } s.put('base');
      s.inside(glass, () => { feed(); sheet(); if (fly) flight(); island(); finger(); }); c.restore();
    };

    function feed() {
      const end = SHEET + chat.x, heads = new Path2D(), lines = new Path2D(), dt = s.dt * calm; c.save(); { const p = new Path2D(); p.rect(X(-HALF), Y(end + .32), 2 * HALF, end + .32 - HEAD); c.clip(p); }
      for (const q of cards) {
        const v = q.y - scroll; if (v > end + .3 || v + q.h < HEAD) continue; const big = q.a.big, [u, w] = place(q); live(q.a, q.a.bars ? s.dt : dt); up(.56, () => show(q.a, X(u), Y(w))); s.put(big ? 'large' : 'small', 0, (big ? 1.32 : 3.74) - v);
        const h = v + (big ? 1.80 : .28), l = big ? -2 : -.70; bar(heads, l, l + q.head, h); for (const [n, d] of q.text) bar(lines, l, l + n, v + (big ? 1.32 + d : .28 + d));
      }
      up(.82, () => { words(heads, 'deep', .10); words(lines, 'light'); for (const q of cards) if (q.love > 0) { const v = q.y - scroll; if (v > end || v + q.h < HEAD) continue; const [u, w] = place(q), k = q.own, x = mix(u, 1.86, k), y = mix(w, v + (q.a.big ? 1.80 : .28), k); s.shape(heart(X(x), Y(y), mix(.34, .115, k) * q.love), 'accent', mix(.036, .024, k)); } });
      c.restore(); if (scroll > .01) { const p = new Path2D(), k = HALF * clamp(scroll / .5); bar(p, -k, k, HEAD); c.lineCap = 'butt'; s.line(p, .024); c.lineCap = 'round'; }
    }

    function sheet() {
      const d = chat.x, top = SHEET + d; s.put('sheet', 0, -d); let v = BASE + d * 1.3; for (let i = talk.length - 1; i >= 0; i--) { const m = talk[i]; m.v1 = v; v -= (m.h + GAP) * m.room; }
      up(.96, () => { c.save(); c.clip(area(-HALF, HALF, top, HIGH + 1.5, .30)); if (d > .02) c.clip(area(-HALF, HALF, top - .1, min(9.26, top + 3 * max(0, DOWN - .4 - d)), .01)); for (const m of talk) if (!m.trip && m.v1 > top - .1 && m.v1 - m.h < HIGH) say(m); c.restore(); const g = new Path2D(); bar(g, -.26, .26, top + .14); words(g, 'deep', .07, true); });
      s.put('field'); key.x > .001 || key.v ? s.put('send', 0, 0, 0, 1 - .5 * key.x, 1 - .5 * key.x) : s.put('send');
      if (arrow < 1) { const k = arrow, y = k < .45 ? .5 * (k / .45) ** 2 : -.5 * (1 - (k - .45) / .55) ** 3; s.inside(s.circle(X(1.90) * 1.0028, Y(9.50) * 1.0028, .215), () => s.put('arrow', 0, y)); } else s.put('arrow');
      up(.96, () => { const p = new Path2D(); let u = -1.72; for (const w of text) { if (w > .01) bar(p, u, u + w, 9.50); u += w + .10; } words(p, ink); blink = busy || s.t < .46 ? 0 : (blink + s.dt) % 1.06; if (blink < .56) { const q = new Path2D(), x = X(text.length ? u + .03 : -1.72); q.moveTo(x, Y(9.60)); q.lineTo(x, Y(9.40)); s.line(q, .030); } const h = new Path2D(); bar(h, -.70, .70, HIGH - .20); words(h, 'deep', .07, true); for (const m of talk) if (m.trip) say(m); });
    }

    function say(m) {                                                // one message, growing out of its tail
      const r = m.side > 0, u0 = r ? 2.06 - m.w : -1.80, u1 = u0 + m.w, v1 = m.v1, v0 = v1 - m.h, x = X(r ? 2.19 : -1.93), y = Y(v1); if (!r && m.face > 0) s.at('friend', X(-2.14), Y(v1 - .16), 0, m.face, m.face); if (m.k <= .01) return;
      c.save(); if (m.k !== 1) { c.translate(x, y); c.scale(m.k, m.k); c.translate(-x, -y); } if (m.drop) { const a = X((u0 + u1) / 2), b = Y((v0 + v1) / 2), k = 1 + .11 * sin(PI * m.drop) * (1 - .5 * m.drop); c.translate(a, b); c.scale(k, k); c.translate(-a, -b); } if (m.trip) { trip(m, u0, u1, v0, v1); c.restore(); return; } solid(m.drop ? bubble(u0, u1, v0, v1, 1, .21, clamp(m.drop * 2)) : bubble(u0, u1, v0, v1, m.side), m.tone);
      if (m.dots > .01) { const p = new Path2D(); for (let i = 0; i < 3; i++) { const e = s.t > .46 ? max(0, sin(s.t * 7.5 - i * .95)) : 0; const a = X(u0 + .30 + i * .20), b = Y(v0 + .23) + .085 * e, q = .055 * m.dots * (1 + .2 * e); p.moveTo(a + q, b); p.arc(a, b, q, 0, TAU); } c.fillStyle = dusk('deep'); c.fill(p); }
      if (m.lines.length) { const p = new Path2D(), n = m.lines.length; m.lines.forEach((l, i) => { const k = clamp(m.write * n - i); if (k > 0) bar(p, u0 + (r ? .22 : .20), u0 + (r ? .22 : .20) + l * k, v0 + (n > 1 ? .22 : .23) + .20 * i); }); words(p, r ? 'white' : 'mid', r ? .08 : .072, true); }
      if (m.voice) voice(m, u0, v0 + m.h / 2);
      if (m.pic && m.write > 0) { const k = m.write, a = X((u0 + u1) / 2), b = Y((v0 + v1) / 2); live(m.pic, s.dt); show(m.pic, a, b, k); c.save(); c.translate(a, b); c.scale(k, k); s.line(box(-.58, -.58, .58, .58, .10), .034); c.restore(); }
      if (m.heart > 0) { const a = X(u0 + .02), b = Y(v1 - .04), k = m.heart; s.shape(s.circle(a, b, .19 * k), 'white'); c.fillStyle = s.tint('accent'); c.fill(heart(a, b - .005, .10 * k)); }
      c.restore();
    }

    function trip(m, u0, u1, v0, v1) {                               // on its way from the input line into the chat
      const { k, end, words: l } = m.trip, a = 1 - clamp(k / .22); if (a > 0) { const x = X(2.19), y = Y(v1); c.save(); c.translate(x, y); c.scale(a, a); c.translate(-x, -y); solid(bubble(1.06, 2.06, v1 - .46, v1, 1), 'pale'); c.restore(); }      // the dots have done their work
      const t = .20 * clamp(k / .10), b = [mix(GO - .20, u0, k), mix(end + .20, u1, k), mix(9.50 - t, v0, k), mix(9.50 + t, v1, k)]; solid(bubble(...b, 1, .21, clamp((k - .55) / .35)), 'accent'); const p = new Path2D(); for (const [w, x, u, v] of l) { const q = mix(x, u0 + u, k); bar(p, q, q + w, mix(9.50, v0 + v, k)); } words(p, 'white', .08, true);
    }

    function voice(m, u0, v) {
      const q = m.voice, n = q.bars.length, k = m.write, h = q.at * n, a = new Path2D(), b = new Path2D(), x = X(u0 + .28), y = Y(v); c.fillStyle = dusk('deep');
      if (q.on) { c.fillRect(x - .075, y - .10, .055, .20); c.fillRect(x + .035, y - .10, .055, .20); } else { const p = new Path2D(); p.moveTo(x - .07, y - .11); p.lineTo(x + .12, y); p.lineTo(x - .07, y + .11); p.closePath(); c.fill(p); }
      for (let i = 0; i < n; i++) { if (k * n < i) break; const near = q.on ? exp(-(((i + .5 - h) / 1.6) ** 2)) : 0, l = q.bars[i] * (1 + .75 * near * (.6 + .4 * sin(s.t * 23 + i))), p = i < h ? b : a; p.moveTo(X(u0 + .58 + i * .115), y - l); p.lineTo(X(u0 + .58 + i * .115), y + l); } s.line(a, .030); if (h > 0) s.line(b, .055, ORANGE);
    }

    function flight() { const { u, v, k, a } = fly; live(a, s.dt); up(.98, () => { c.save(); c.translate(X(u), Y(v)); c.scale(k, k); s.shape(box(-.66, -.66, .66, .66, .16), 'white'); c.restore(); show(a, X(u), Y(v), k); c.save(); c.translate(X(u), Y(v)); c.scale(k, k); s.line(box(-.58, -.58, .58, .58, .10), .034); c.restore(); }); }

    function island() {
      const k = pill.x, w = .625 + 1.58 * k, r = .175 + .108 * k, v = .185 + r, p = area(-w, w, v - r, v + r, r * .999); up(.60, () => form(p, 'dark', .032));
      if (k > .35) up(.61, () => s.inside(p, () => { const e = clamp((k - .35) / .5); s.at('friend', X(-1.86 + .3 * (1 - e)), Y(v), 0, 1.30 * e, 1.30 * e); const a = new Path2D(), b = new Path2D(); bar(a, -1.48, -1.48 + .74 * e, v - .09); bar(b, -1.48, -1.48 + 1.60 * e, v + .10); words(a, 'white', .08); words(b, 'mid', .072); c.translate(X(1.74), Y(v)); c.scale(.44 * e, .44 * e); c.translate(-X(0), -Y(0)); form(bubble(-.5, .5, -.36, .30, 1, .2), 'accent', .055); })); s.put('lens');
    }

    function finger() {
      thumb.k += (thumb.on - thumb.k) * s.ease(thumb.on ? 26 : 12, s.dt); if (thumb.k < .03) return; const k = thumb.k, at = thumb.at?.(); if (at) [thumb.u, thumb.v] = at; const r = (.29 - .06 * thumb.small.x) * (thumb.on ? .6 + .4 * k : 1.5 - .5 * k), p = s.circle(X(thumb.u), Y(thumb.v), r); c.save(); c.globalAlpha = k * .4; c.fillStyle = '#fff'; c.fill(p); c.globalAlpha = 1; s.line(p, .045 * k); c.restore();
    }
  },
};
