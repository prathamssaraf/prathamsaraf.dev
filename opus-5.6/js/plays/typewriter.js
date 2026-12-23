/* The typewriter writes one résumé after another. Every letter has its key, its typebar and its place on the sheet; the carriage steps on, comes back at the end of the line,
   and a finished page goes on the pile behind. Whoever clicks its keys, or simply types, gets their own words on the paper.                                                 */
import { letter, has } from '../lettering.js';

const PAGES = [
  ['Pratham Saraf', 'New York', '', 'Founding engineer,', 'Soxton AI', '', 'M.S. Computer Science,', 'New York University', '', 'Dichoptic Foveation,', 'ACM SIGGRAPH 2026'],
  ['Pratham Saraf', 'Computer vision and VR', '', 'I build models that see,', 'and make them run on', 'real hardware.', '', 'Potential for about', '50% less compute', 'in foveated rendering'],
  ['Pratham Saraf', 'Software and AI', '', 'Python, C++, Java, SQL', 'PyTorch, TensorFlow', 'Docker, Kubernetes, AWS', '', 'First place,', 'NYC Spark Hack'],
];
const PITCH = .228, UNIT = PITCH / 6, LEFT = -3.05, LEAD = .41;       // width of a letter, its unit, left margin on the sheet, distance of the lines, cm
const PRINT = .27, TOP = 1.02;                                       // where on the platen letters are struck (cm along the sheet), how far the first line is from the top edge
const STRIKE = 2.37, UP = .072, DOWN = .12;                          // how far a typebar swings (rad), and how long up and down, s

export default {
  pad: [2.2, 3.8, 2.9, 0],

  play(s) {
    const { c, marks, clamp, mix } = s, { fan, path, keys } = marks, [PW, PH] = marks.sheet, TAU = 2 * Math.PI;
    const Y = v => { if (v <= 0) return path[0][1]; for (let i = 1; i < path.length; i++) if (v <= path[i][0]) return mix(path[i - 1][1], path[i][1], (v - path[i - 1][0]) / (path[i][0] - path[i - 1][0])); const [a, b] = path.slice(-2); return b[1] + (v - b[0]) * (b[1] - a[1]) / (b[0] - a[0]); };
    const END = path.at(-1)[0];

    /* ---------- how everything stands ---------- */
    const carriage = s.spring(0, 5200, 118), yoke = s.spring(0, 2600, 60), turnL = s.spring(0, 700, 40), turnR = s.spring(0, 700, 40), lever = s.spring(0, 900, 40);
    let feed = END, sheet = null, writing = false, ribbon = 0, way = 1, page = -1;      // feed: how far the sheet has come up, cm; sheet: what is written on it (null: the finished page of the drawing)
    const [R0, R1] = ['pack0', 'pack1'].map(n => s.home(n)[2][6] / 2), full = i => Math.sqrt(mix(i ? R1 ** 2 : R0 ** 2, i ? R0 ** 2 : R1 ** 2, ribbon));      // how much ribbon is on each spool
    const press = new Map(), bars = [], pile = [];                   // keys going down, typebars in the air, pages that are done
    const xs = marks.all.map((p, i) => [p[0], i]).sort((a, b) => a[0] - b[0]).map(q => q[1]), barOf = new Map(Object.entries(keys).map(([ch, p]) => { const i = marks.all.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < .05); return [ch, Math.round(xs.indexOf(i) / (xs.length - 1) * (fan.n - 1))]; }));
    const angle = i => (fan.a0 + (fan.a1 - fan.a0) * i / (fan.n - 1)) * Math.PI / 180;
    const base = { '!': '1', '&': '7', '%': '5', '?': '/', ':': ';', '@': '2' }, keyOf = ch => keys[ch] ? ch : keys[ch.toLowerCase()] ? ch.toLowerCase() : base[ch] || null;

    /* ---------- one letter ---------- */
    const at = i => -LEFT - (i + .5) * PITCH;                        // where the carriage stands for letter i
    const hit = name => press.set(name, 0);
    function* type(ch, i) {
      if (ch === ' ') { hit('space'); yield* s.wait(.03); }
      else {
        const key = keyOf(ch); if (ch !== key && ch !== '-') hit(keys[key][0] > 0 ? 'shift0' : 'shift1'); hit(key); bars.push({ i: barOf.get(key), t: 0 }); yoke.to = .075; yield* s.wait(UP);
        const p = letter(ch, LEFT + i * PITCH, PRINT - feed, UNIT); sheet.c.lineWidth = .032; sheet.c.stroke(p); yoke.to = 0;
        const step = .085 * way; turnL.to += step / full(0); turnR.to += step / full(1); ribbon += .0022 * way; if (ribbon > 1) way = -1; if (ribbon < 0) way = 1;
      }
      carriage.to = at(i + 1);
    }

    /* ---------- the end of a line, the end of a page ---------- */
    function* back(lines) {
      lever.to = .55; yield* s.wait(.05); for (let i = 0; i < lines; i++) { const f = feed; yield* s.tween(.085, k => feed = f + LEAD * k, s.out); }
      const from = carriage.x, way = at(0) - from; yield* s.tween(.13 + Math.abs(way) * .052, k => carriage.set(from + way * k), x => x < .72 ? s.inout(x / .72 * .62) / s.inout(.62) * .9 : .9 + .1 * s.out((x - .72) / .28)); carriage.v = 6; lever.to = 0;
    }
    function* away() {                                               // up and out, over the back, onto the pile
      const f = feed, side = pile.length % 2 ? -1 : 1, x0 = carriage.x; yield* s.tween(.30, k => feed = f + 3.3 * k, s.in);
      const done = { side, sheet, x: x0, y: Y(feed) - PH / 2, r: 0, k: 1.03 }, t = side > 0 ? [1.87 + s.rnd(-.25, .25), 1.45 + s.rnd(-.2, .25), -.209 + s.rnd(-.05, .04)] : [-1.94 + s.rnd(-.25, .25), 1.6 + s.rnd(-.2, .25), .157 + s.rnd(-.04, .05)], from = [done.x, done.y];
      pile.push(done); sheet = null; writing = true; feed = -1; yield* s.tween(.52, k => { const e = s.back(k); done.x = mix(from[0], t[0], e); done.y = mix(from[1], t[1], e); done.r = t[2] * e; done.k = mix(1.03, 1, k); }, s.linear);
      while (pile.length > 4) { const old = pile.shift(); if (old.sheet) { s.sheets.splice(s.sheets.indexOf(old.sheet), 1); old.sheet.cv.width = 0; } }
    }
    function* fresh() {                                              // a new sheet comes round the platen, click by click
      sheet = s.sheet(-PW / 2, -PH, PW, PH); feed = 0; const x = carriage.x, to = at(0), n = 6; yield* s.all(s.tween(.42, k => carriage.set(mix(x, to, k)), s.slow), function* () { for (let i = 0; i < n; i++) { const f = feed; yield* s.tween(.085, k => feed = f + (PRINT + TOP) / n * k, s.out); yield* s.wait(.02); } });
    }

    /* ---------- the visitor types: on a line of their own, as fast as they like ---------- */
    const guest = []; let col = 0, row = 0, last = -9;
    const letters = new Map(); for (const [ch, p] of Object.entries(keys)) { const k = p.join(); if (!letters.has(k) || /[a-z0-9]/.test(ch)) letters.set(k, [p, ch]); }
    s.on(window, 'keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !(s.manual || s.share > .3) || e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
      const own = s.t - last < 3, ch = e.key; if (ch.length === 1 && ch !== ' ' && has(ch) && keyOf(ch) || own && (ch === ' ' || ch === 'Enter')) { last = s.t; guest.push(ch === 'Enter' ? '\n' : ch); if (own) e.preventDefault(); }      // the space bar scrolls the page unless somebody is writing
    }, { passive: false });
    function under(x, y) {                                           // what the pointer would press
      if (Math.abs(x) < 4.6 && Math.abs(y + 6.48) < .34) return ' '; let best = .42, hit = null; for (const [p, ch] of letters.values()) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; hit = ch; } }
      if (!hit) { const [a, b] = s.home('lever'), u = x - a - carriage.x, v = y - b; if (u > -1.7 && u < .3 && v < .2 && v > -3.1) return '\n'; } return hit;
    }
    const panel = s.box.closest('.box'); if (panel) s.on(panel, 'click', e => { const r = s.box.getBoundingClientRect(); if (under((e.clientX - r.left) / s.css - s.w / 2, s.h / 2 - (e.clientY - r.top) / s.css)) e.preventDefault(); }, { passive: false });      // the panel is a link to the project, its keys are not
    let held = false; const pointed = () => { const m = s.mouse, k = m.in ? under(m.x, m.y) : null; s.cursor(k ? 'pointer' : ''); if (m.down && !held && k) { guest.push(k); last = s.t; } held = m.down; };
    function* visitor() {
      if (col) { yield* back(2); row += 2; } col = 0;
      for (let rest = 0; rest < 4;) {
        if (!guest.length) { rest += yield; continue; } rest = 0; const ch = guest.shift();
        if (ch === '\n' || col > 27) { yield* back(1); col = 0; if (++row > 19) { yield* away(); yield* fresh(); row = 0; } if (ch === '\n') continue; }
        s.run(type(ch, col++)); yield* s.wait(.062);
      }
    }

    s.run(function* () {
      yield* s.wait(.45);
      for (;;) {
        yield* away(); yield* fresh(); yield* s.wait(.18); page = (page + 1) % PAGES.length; const lines = PAGES[page]; col = row = 0;
        text: for (let l = 0; l < lines.length; l++) {
          col = 0; let quick = s.rnd(.85, 1.1); for (const ch of lines[l]) { if (guest.length) break text; s.run(type(ch, col++)); if (ch === ' ') quick = s.rnd(.8, 1.15); yield* s.wait((ch === ' ' ? .085 : .098) * quick + s.rnd(0, .028) + (/[,.]/.test(ch) ? .10 : 0)); }
          yield* s.wait(.20); if (l < lines.length - 1) { const empty = lines[l + 1] === ''; yield* back(empty ? 2 : 1); col = 0; row += empty ? 2 : 1; if (empty) l++; yield* s.wait(.10); }
        }
        for (let r = 0; r < .9 && !guest.length;) r += yield; if (guest.length) yield* visitor();
      }
    });

    /* ---------- one picture ---------- */
    const paper = new Path2D(); paper.rect(-PW / 2, -PH / 2, PW, PH);
    const slices = []; for (let v = 0; v < .78; v += .065) slices.push(v);
    const wrap = (v, n) => ((Math.floor(-v) % n) + n) % n;           // the knobs turn away from us at the top

    return () => {
      pointed(); const dt = s.dt; for (const [k, t] of press) if (t > .19) press.delete(k); else press.set(k, t + dt); for (let i = bars.length - 1; i >= 0; i--) if ((bars[i].t += dt) > UP + DOWN) bars.splice(i, 1);
      const down = k => { const t = press.get(k); return t === undefined ? 0 : t < .035 ? t / .035 : t < .085 ? 1 : clamp(1 - (t - .085) / .10); };

      s.put('sheet0'); s.put('sheet1');
      for (const p of pile) { if (p.sheet) { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(p.k, p.k); s.shape(paper, 'white'); c.restore(); s.lay(p.sheet, p.x - Math.sin(p.r) * PH / 2 * p.k, p.y + Math.cos(p.r) * PH / 2 * p.k, p.r, p.k, p.k); } else s.at('sheet1', p.x, p.y, p.r + .2094, p.k, p.k); }

      s.put('base'); { const k = down('space'); s.put('space', 0, -.05 * k, 0, 1 - .012 * k, 1 - .10 * k); }
      for (const p of marks.all) if (!pressed(p)) s.at('key', p[0], p[1]);
      for (const [k] of press) { const p = keys[k], d = down(k); if (p) s.at(d > .45 ? 'keydown' : 'key', p[0], p[1] - .02 * d, 0, 1 - .07 * d, 1 - .07 * d); }
      for (const n of ['shift0', 'shift1']) { const d = down(n); s.put(d > .45 ? n + 'down' : n, 0, -.02 * d, 0, 1 - .03 * d, 1 - .07 * d); }

      const air = new Set(bars.map(b => b.i)), bar = (i, w) => { const a = angle(i); s.at('bar', fan.x + fan.r * Math.cos(a), fan.y + fan.r * Math.sin(a), a + Math.PI / 2, 1, Math.cos(w)); };
      for (let i = 0; i < fan.n; i++) if (!air.has(i)) bar(i, 0); s.put('guide');

      const rL = full(0) / R0, rR = full(1) / R0, [lx, ly] = s.home('pack0'), [rx, ry] = s.home('pack1');
      s.at('pack0', lx, ly, turnL.x, rL, rL); s.at('pack0', rx, ry, turnR.x, rR, rR);
      const lift = yoke.x, run = new Path2D(); marks.ribbon.forEach(([x, y], i) => { const k = lift * s.inout(clamp(1.5 - Math.abs(x) / 1.3)); i ? run.lineTo(x, y + k) : run.moveTo(x, y + k); });
      c.lineCap = 'butt'; s.line(run, .225); s.line(run, .153, s.tint('accent', 2)); c.lineCap = 'round';
      s.put('spool0', 0, 0, turnL.x); s.put('spool1', 0, 0, turnR.x); s.put('posts'); s.put('yoke', 0, lift);
      for (const b of bars) bar(b.i, STRIKE * (b.t < UP ? s.in(b.t / UP) : 1 - s.inout((b.t - UP) / DOWN)));

      /* the carriage and the sheet in it */
      const x = carriage.x, a = Math.max(feed, 0) / .515 / Math.PI * 180; s.put('carriage', x); s.put('ratchet', x, 0, 0, 1, 1, wrap(a / 20 * 5, 5)); s.put('knob0', x, 0, 0, 1, 1, wrap(a / 18 * 6, 6)); s.put('knob1', x, 0, 0, 1, 1, wrap(a / 18 * 6, 6));
      if (!writing && feed <= END) s.put('page', x);
      else if (feed > 0) {
        const top = Y(feed); c.save(); c.beginPath(); c.rect(x - 5, .5, 10, top - .5); c.clip(); s.put('blank', x); if (feed > END) { c.fillStyle = s.tint('white'); c.fillRect(x - PW / 2 - .02, 6.6, PW + .04, top - 6.6); s.line(edges(x, 6.6, top), .05); } c.restore();
        c.beginPath(); c.moveTo(x - PW / 2 - .02, top); c.lineTo(x + PW / 2 + .02, top); s.line(null, .054);
        if (sheet) { for (const v of slices) if (v < feed) { const e = Math.min(v + .065, feed); s.slice(sheet, v - feed, e - feed, Y(v), Y(e), x); } const v = slices.at(-1) + .065; if (feed > v) s.slice(sheet, v - feed, 0, Y(v), top, x); }
        else { c.save(); c.beginPath(); c.rect(x - 5, 1.50 + top - Y(END), 10, 20); c.clip(); s.put('page', x, top - Y(END)); c.restore(); }
      }
      s.put('bail', x); s.put('lever', x, 0, lever.x); s.put('screws', x);
    };

    function pressed(p) { for (const [k] of press) { const q = keys[k]; if (q && q[0] === p[0] && q[1] === p[1]) return true; } return false; }
    function edges(x, a, b) { const p = new Path2D(); for (const u of [-1, 1]) { p.moveTo(x + u * PW / 2, a); p.lineTo(x + u * PW / 2, b); } return p; }
  },
};
