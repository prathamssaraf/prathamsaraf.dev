/* The drawings come alive.

   A drawing first draws itself as a still picture (site.js). Then its play takes over from exactly that picture and moves its parts.
     media/live/<name>.avif   the drawing taken apart: all its parts in one picture (.webp for old browsers)        media/live/<name>.json   where each part belongs
     js/plays/<name>.js       export default { pad: [left, top, right, bottom], play(s) { ...; return () => { ...draw one picture... }; } }

   Everything is in paper centimetres. (0, 0) is the middle of the drawing, x points right, y points up, angles are in radians and turn counter-clockwise,
   the same as in the Blender files. pad says how far, in cm, the play reaches over the edges of the drawing; with fill: true it goes on up to the upper and the lower line of its frame (s.pt, s.pb).

   What a play gets (s):
     s.put(part, dx, dy, turn, sx, sy, frame, alpha)     a part, moved away from the place where it belongs. It turns and grows around its own point (its home)
     s.at(part, x, y, turn, sx, sy, frame, alpha)        the same, with its point at (x, y)
     s.home(part)  s.marks  s.w  s.h                     [x, y] of that point; the numbers that came with the drawing; its size
     s.c                                                 the canvas context, already in cm, for everything that is drawn by hand
     s.line(path, width, colour)  s.shape(path, tone)    a stroke in the weight of the drawing; a part with ink outline, filled like the drawing: 'white' 'pale' 'light' 'mid' 'deep' 'dark' 'accent' 'yellow'
     s.tint(tone, shade)                                 only the fill, with its halftone dots; shade = 1: as on a side that faces away from the light, 2: deeper still, light dots on dark
     s.sheet(x0, y0, w, h)                               a sheet of its own to draw on: .c .clear(). s.lay(sheet, x, y, turn, sx, sy, alpha) puts it down, s.slice(sheet, a, b, A, B, dx) lays the strip from y = a to b at A to B
     s.track(points, { closed, sharp })                  a smooth line through points (sharp: straight pieces): .len, .at(d) = [x, y, angle] after d cm, .path(a, b) = the piece from a to b as a path
     s.bend(part, y => [dx, dy, sx], strips, frame)      a part that sways or swells: every row of it, y cm above its home, moves by dx, dy and gets sx times as wide
     (Cutting pieces out of s.art with drawImage by yourself: cut at whole pixels, Math.round. With fractions Safari is many times slower.)
     s.circle(x, y, r)  s.inside(path, () => { ... })    a round path; draws only within a path
     s.run(function* () { ... })                         something that happens in steps:  yield* s.wait(.5);  yield* s.tween(.6, k => x = 3 * k, s.inout);  a bare yield waits for the next picture and gives the seconds since the last
     s.spring(x, stiffness, damping)                     .to is where it wants to be, .x where it is, .v how fast; .set(x) puts it there at once
     s.on(target, 'keydown', f)  s.cursor('pointer')     an event the play listens to while it lives; the look of the visitor's cursor over the drawing
     s.t  s.dt  s.rnd(a, b)  s.pick(list)                seconds since the start, seconds since the last picture, chance
     s.mouse                                             { x, y, in, down, idle }: the visitor's pointer in cm, whether it is over the drawing, and for how many seconds it has not moved

   The first picture has to be the same as the still one, and nothing moves in the first .45 s: that is how long the still picture takes to fade under it.                                                    */
window.Motion = (() => {
  'use strict';

  const INK = '#2018a8', LINE = .034, EDGE = .036;                   // colour and weight of a stroke; how far an outline stands out, cm
  const TONES = { white: ['#ffffff', '#f7f8ff', '#d5daff'], pale: ['#f4f5ff', '#e2e6ff', '#b9c2ff'], light: ['#dde1ff', '#c3caff', '#98a3fb'], mid: ['#aeb8ff', '#8b97fa', '#626eea'], deep: ['#6c77ef', '#4d56da', '#343ab9'], dark: ['#454bc8', '#3034a8', '#22248a'], accent: ['#ffb07c', '#ff8a45', '#e8641f'], yellow: ['#fff6b0', '#ffe964', '#eccb35'] };
  const SHARP = 2.5, AWAKE = 6, STEP = 1 / 20;                       // most pixels per CSS pixel; how many plays run at once; longest step in time
  const { min, max, sin, cos, PI, exp, ceil, round, floor } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const root = new URL('..', document.currentScript.src).href, moving = document.documentElement.classList.contains('js') && !navigator.connection?.saveData;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, w); c.height = max(1, h); return c; };

  const pointer = { x: -1e6, y: -1e6, down: false, at: -1e9, mouse: false };
  if (moving) {
    const note = e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); pointer.mouse = e.pointerType !== 'touch'; };
    addEventListener('pointermove', note, { passive: true }); addEventListener('pointerdown', e => { note(e); pointer.down = true; }, { passive: true });
    for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { pointer.down = false; });
    document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e6; });
  }


  /* ---------- A sheet of its own ---------- */

  class Sheet {
    constructor(s, x0, y0, w, h) { Object.assign(this, { s, x0, y0, w, h }); this.fit(); }
    fit() {
      const old = this.cv, k = this.k = this.s.k; this.cv = canvas(ceil(this.w * k), ceil(this.h * k)); const c = this.c = this.cv.getContext('2d');
      if (old) c.drawImage(old, 0, 0, this.cv.width, this.cv.height); this.set();
    }
    set() { const k = this.k; this.c.setTransform(k, 0, 0, -k, -this.x0 * k, (this.y0 + this.h) * k); this.c.lineCap = this.c.lineJoin = 'round'; this.c.strokeStyle = this.c.fillStyle = INK; this.c.lineWidth = LINE; }
    clear() { const c = this.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.restore(); }
  }


  class Spring {
    constructor(x, k, d) { this.x = this.to = x; this.v = 0; this.k = k; this.d = d; }
    set(x) { this.x = this.to = x; this.v = 0; return this; }
    step(dt) { for (let n = max(1, ceil(dt / .004)), h = dt / n; n; n--) { this.v += ((this.to - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } }
  }


  /* ---------- A line to travel along ---------- */

  class Track {
    constructor(p, { closed = false, sharp = false } = {}) {
      const n = p.length, l = this.l = [0], o = this.o = [], m = closed ? n : n - 1, q = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]; this.closed = closed;
      for (let i = 0; i < m; i++) {
        const P = [q(i - 1), q(i), q(i + 1), q(i + 2)], d = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]); if (sharp || d < 1e-6) { o.push([P[1][0], P[1][1]]); continue; }
        const T = [0]; for (let k = 0; k < 3; k++) T.push(T[k] + Math.sqrt(max(1e-6, Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1])))); const e = max(2, ceil(d / .05));      // knots that suit uneven distances
        for (let j = 0; j < e; j++) { const t = T[1] + (T[2] - T[1]) * j / e; o.push([0, 1].map(c => { const a = k => (T[k + 1] - T[k]) < 1e-9 ? P[k][c] : P[k][c] + (P[k + 1][c] - P[k][c]) * (t - T[k]) / (T[k + 1] - T[k]), A = a(0), B = a(1), C = a(2), D = A + (B - A) * (t - T[0]) / (T[2] - T[0]), E = B + (C - B) * (t - T[1]) / (T[3] - T[1]); return D + (E - D) * (t - T[1]) / (T[2] - T[1]); })); }
      }
      o.push(closed ? [...o[0]] : [...p[n - 1]]); for (let i = 1; i < o.length; i++) l.push(l[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); this.len = l[l.length - 1];
    }
    find(d) { const l = this.l; let a = 0, b = l.length - 1; while (b - a > 1) { const m = (a + b) >> 1; l[m] <= d ? a = m : b = m; } return a; }
    at(d) {
      d = this.closed ? ((d % this.len) + this.len) % this.len : clamp(d, 0, this.len); const i = this.find(d), A = this.o[i], B = this.o[i + 1], k = (d - this.l[i]) / max(1e-9, this.l[i + 1] - this.l[i]);
      return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, Math.atan2(B[1] - A[1], B[0] - A[0])];
    }
    path(a = 0, b = this.len, p = new Path2D()) {                    // a closed track may run on past its end
      if (this.closed && b > this.len) { const n = floor(a / this.len) * this.len; a -= n; b -= n; if (b > this.len) { this.path(a, this.len, p); this.path(0, min(b - this.len, this.len), p); return p; } }
      const i = this.find(a = clamp(a, 0, this.len)), j = this.find(b = clamp(b, 0, this.len)); p.moveTo(...this.at(a).slice(0, 2)); for (let k = i + 1; k <= j; k++) p.lineTo(this.o[k][0], this.o[k][1]); if (b < this.len || !this.closed) { const e = this.l[j] === b ? this.o[j] : null; e ? p.lineTo(e[0], e[1]) : p.lineTo(this.o[j][0] + (this.o[j + 1][0] - this.o[j][0]) * (b - this.l[j]) / max(1e-9, this.l[j + 1] - this.l[j]), this.o[j][1] + (this.o[j + 1][1] - this.o[j][1]) * (b - this.l[j]) / max(1e-9, this.l[j + 1] - this.l[j])); } else p.lineTo(this.o[j + 1][0], this.o[j + 1][1]);
      return p;
    }
  }


  /* ---------- One drawing that moves ---------- */

  class Stage {
    constructor(box, name, manual) { this.box = box; this.name = name; this.manual = manual; this.img = box.querySelector('img'); this.state = 'asleep'; this.near = true; this.drawn = !box.isConnected || box.classList.contains('done') || !!manual; this.share = 0; }

    load() {                                                         // its parts, once it is a window away
      this.files ||= Promise.all([fetch(`${root}media/live/${this.name}.json`).then(r => r.ok ? r.json() : Promise.reject()), this.art1('avif'), import(`${root}js/plays/${this.name}.js`)]);
      return this.files;
    }

    art1(kind) { return fetch(`${root}media/live/${this.name}.${kind}`).then(r => r.ok ? r.blob() : Promise.reject()); }

    async start() {
      if (this.state !== 'asleep') return; this.state = 'waking';
      try {
        const [data, blob, mod] = await this.load(), art = await createImageBitmap(blob).catch(async () => createImageBitmap(await this.art1('webp'))); if (this.state !== 'waking') return art.close(); if (!this.near) { this.state = 'asleep'; return art.close(); }      // gone again while it was loading
        this.art = art; this.parts = data.parts; this.marks = data.marks; this.w = data.w; this.h = data.h; this.show = mod.default; [this.pl, this.pt, this.pr, this.pb] = this.show.pad || [0, 0, 0, 0];
        if (this.show.fill && !this.frame && (this.frame = this.box.closest('.panel'))) { known.set(this.frame, this); size.observe(this.frame); }      // its frame can get higher or lower by itself
        this.cv = canvas(1, 1); this.cv.className = 'moving'; this.cv.setAttribute('aria-hidden', 'true'); this.c = this.cv.getContext('2d'); this.sheets = []; this.springs = []; this.scripts = new Set(); this.t = this.dt = 0; this.seed = 11; this.mouse = { x: 0, y: 0, in: false, down: false, idle: 1e9 };
        this.fit(); this.draw = this.show.play(this); this.picture(); this.last = 0; this.state = 'awake';
        this.box.append(this.cv); this.box.classList.add('alive');      // in one go: the still picture leaves as the first moving one appears
      } catch (e) { console.warn('play', this.name, e); this.stop(); this.state = 'broken'; }
    }

    stop() {                                                         // the still picture comes back, everything else is freed
      this.box.classList.remove('alive'); for (const [t, k, f] of this.ears || []) t.removeEventListener(k, f); this.ears = null; this.box.style.cursor = this.look = ''; this.art?.close(); this.cv?.remove(); for (const q of [this.cv, ...(this.sheets || []).map(q => q.cv)]) if (q) q.width = q.height = 0;
      this.art = this.cv = this.c = this.draw = this.sheets = this.springs = this.scripts = this.dots = null; if (this.state !== 'broken') this.state = 'asleep';
    }

    fit() {
      const r = this.box.getBoundingClientRect(), dpr = min(devicePixelRatio || 1, SHARP), css = r.width / this.w; if (!css) return false; const k = css * dpr, f = this.frame?.getBoundingClientRect(), pt = f ? max(0, (r.top - f.top) / css - EDGE) : this.pt, pb = f ? max(0, (f.bottom - r.bottom) / css) : this.pb;
      if (k === this.k && Math.abs(pt - this.pt) + Math.abs(pb - this.pb) < .01 && this.cv.width > 1) return false; this.pt = pt; this.pb = pb;
      this.k = k; this.css = css; this.dots = {}; const w = this.w + this.pl + this.pr, h = this.h + this.pt + this.pb, cv = this.cv; cv.width = ceil(w * k); cv.height = ceil(h * k);
      Object.assign(cv.style, { inset: 'auto', left: -this.pl * css + 'px', top: -this.pt * css + 'px', width: cv.width / dpr + 'px', height: cv.height / dpr + 'px' }); for (const q of this.sheets) q.fit(); return true;
    }

    picture() {                                                      // one picture, from scratch
      const c = this.c, k = this.k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(k, 0, 0, -k, (this.pl + this.w / 2) * k, (this.pt + this.h / 2) * k);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = INK; c.lineWidth = LINE; c.setLineDash([]); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; this.draw();
    }

    origin() { const r = this.box.getBoundingClientRect(); return [r.left + this.w / 2 * this.css, r.top + this.h / 2 * this.css]; }      // where (0, 0) is in the window

    move(dt) {
      dt = min(dt, STEP); this.dt = dt; this.t += dt; const m = this.mouse;
      if (this.manual) { m.in = false; m.idle = 1e9; if (this.fake) Object.assign(m, { idle: 0, down: false }, this.fake); } else { const [x, y] = this.origin(); m.x = (pointer.x - x) / this.css; m.y = (y - pointer.y) / this.css; m.in = Math.abs(m.x) < this.w / 2 && Math.abs(m.y) < this.h / 2; m.down = m.in && pointer.down; m.idle = (performance.now() - pointer.at) / 1000; m.real = pointer.mouse; }
      for (const q of this.scripts) if (q.next(dt).done) this.scripts.delete(q); for (const q of this.springs) q.step(dt); this.picture();
    }

    /* ---------- what a play uses ---------- */

    home(n) { const p = this.parts[n]; if (!p) throw new Error(`${this.name} has no part "${n}"`); return p; }
    at(n, x, y, turn = 0, sx = 1, sy = 1, frame = 0, alpha = 1) {
      const p = this.home(n), f = p[2 + frame]; if (!f || alpha <= 0) return; const c = this.c, q = cos(turn), r = sin(turn); c.save(); if (alpha < 1) c.globalAlpha *= alpha;
      c.transform(q * sx, r * sx, r * sy, -q * sy, x, y); c.drawImage(this.art, f[0], f[1], f[2], f[3], f[4], -f[5] - f[7], f[6], f[7]); c.restore();
    }
    put(n, dx = 0, dy = 0, turn, sx, sy, frame, alpha) { const p = this.home(n); this.at(n, p[0] + dx, p[1] + dy, turn, sx, sy, frame, alpha); }
    bend(n, f, strips = 40, frame = 0) {
      const p = this.home(n), q = p[2 + frame], c = this.c; if (!q) return; const [X, Y, w, h, ox, oy, W, H] = q, row = i => Math.round(h * i / strips), px = H / h; strips = min(strips, h); let lo = f(oy);
      for (let i = 0; i < strips; i++) {                             // from below; every strip reaches a little under the one before it, so that no seam shows
        const m = row(i), n = row(i + 1), e = i ? 1 : 0, a = oy + m * px, b = oy + n * px, d = b - a, hi = f(b), kx = (hi[0] - lo[0]) / d, ky = 1 + (hi[1] - lo[1]) / d, sx = ((lo[2] ?? 1) + (hi[2] ?? 1)) / 2;
        c.save(); c.transform(sx, 0, kx, ky, p[0] + lo[0] - a * kx, p[1] + a + lo[1] - a * ky); c.scale(1, -1); c.drawImage(this.art, X, Y + h - n, w, n - m + e, ox, -b, W, d + e * px); c.restore(); lo = hi;
      }
    }
    circle(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, 2 * PI); return p; }
    inside(path, f) { const c = this.c; c.save(); c.clip(path); f(); c.restore(); }
    track(points, o) { return new Track(points, o); }
    line(path, w = LINE, colour = INK) { const c = this.c; c.lineWidth = w; c.strokeStyle = colour; path ? c.stroke(path) : c.stroke(); }
    shape(path, tone = 'white', edge = EDGE, shade) { const c = this.c; c.lineWidth = 2 * edge; c.strokeStyle = INK; path ? c.stroke(path) : c.stroke(); c.fillStyle = this.tint(tone, shade); path ? c.fill(path) : c.fill(); }
    tint(tone, shade) {
      const key = tone + (+shade || 0); if (this.dots[key]) return this.dots[key]; const l = TONES[tone], [lit, base] = shade > 1 ? [l[2], l[1]] : shade ? [l[1], l[2]] : l, u = Math.SQRT2 / 11.46, n = max(8, round(u * this.k * 4)), t = canvas(n, n), c = t.getContext('2d'); c.fillStyle = lit; c.fillRect(0, 0, n, n); c.fillStyle = base;
      for (let i = 0; i <= 8; i++) for (let j = i & 1; j <= 8; j += 2) { c.beginPath(); c.arc(i * n / 8, j * n / 8, .2386 * n / 8 * Math.SQRT2, 0, 2 * PI); c.fill(); }
      const p = this.c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(4 * u / n)); return this.dots[key] = p;
    }
    sheet(x0, y0, w, h) { const q = new Sheet(this, x0, y0, w, h); this.sheets.push(q); return q; }
    lay(q, x = 0, y = 0, turn = 0, sx = 1, sy = 1, alpha = 1) { const c = this.c; c.save(); if (alpha < 1) c.globalAlpha *= alpha; c.translate(x, y); c.rotate(turn); c.scale(sx, -sy); c.drawImage(q.cv, q.x0, -q.y0 - q.h, q.cv.width / q.k, q.cv.height / q.k); c.restore(); }
    slice(q, a, b, A, B, dx = 0) { const c = this.c, k = q.k; c.save(); c.scale(1, -1); c.drawImage(q.cv, 0, (q.y0 + q.h - b) * k, q.cv.width, (b - a) * k, q.x0 + dx, -B, q.cv.width / k, B - A); c.restore(); }
    on(t, k, f, o = { passive: true }) { (this.ears ||= []).push([t, k, f]); t.addEventListener(k, f, o); }
    cursor(c = '') { if (c !== this.look) this.box.style.cursor = this.look = c; }
    run(g) { const q = typeof g === 'function' ? g.call(this) : g; if (!q.next().done) this.scripts.add(q); return q; }
    end(q) { this.scripts.delete(q); }
    *wait(d) { while (d > 0) d -= yield; }
    *tween(d, f, ease = Stage.prototype.inout) { for (let t = 0; t < d;) { t += yield; f(ease(min(1, t / d))); } }
    *all(...g) { const q = g.map(x => typeof x === 'function' ? x.call(this) : x).filter(x => !x.next().done); while (q.length) { const dt = yield; for (let i = q.length - 1; i >= 0; i--) if (q[i].next(dt).done) q.splice(i, 1); } }
    spring(x = 0, k = 300, d = 26) { const q = new Spring(x, k, d); this.springs.push(q); return q; }
    rnd(a = 1, b) { if (b === undefined) { b = a; a = 0; } let s = this.seed = (this.seed + 0x6d2b79f5) | 0; s = Math.imul(s ^ (s >>> 15), 1 | s); s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s; return a + (b - a) * (((s ^ (s >>> 14)) >>> 0) / 4294967296); }
    pick(l) { return l[floor(this.rnd(l.length))]; }
  }
  Object.assign(Stage.prototype, {
    INK, LINE, EDGE, TONES, clamp, mix: (a, b, k) => a + (b - a) * k,
    linear: x => x, inout: x => x * x * (3 - 2 * x), in: x => x * x, out: x => 1 - (1 - x) * (1 - x), slow: x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, out3: x => 1 - (1 - x) ** 3, in3: x => x ** 3,
    back: x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2,              // arrives a little too far and settles
    bump: x => sin(PI * x), ease: (rate, dt) => 1 - exp(-rate * dt),
  });


  /* ---------- Who moves when ----------
     A play starts once its drawing has finished drawing itself, runs while a good part of it is in the window, and rests otherwise. Light ones (plots.js) always run. */

  const stages = [], known = new Map(); let raf = 0, held = false;
  function tick(now) {
    raf = 0; if (held) return; const awake = stages.filter(s => s.state === 'awake' && s.share > .12).sort((a, b) => b.area - a.area); let n = 0;
    for (const s of awake) { if (!s.light && ++n > AWAKE) { s.last = 0; continue; } const dt = s.last ? (now - s.last) / 1000 : 0; s.last = now; if (dt > .002 || !s.t) try { s.move(dt); } catch (e) { console.warn('play', s.name, e); s.stop(); s.state = 'broken'; } }
    if (awake.length) pump();
  }
  const pump = () => { if (!raf && !held) raf = requestAnimationFrame(tick); };
  addEventListener('hold', e => { held = e.detail; for (const s of stages) s.last = 0; pump(); });      // "Pause the drawings", at the end of the page
  const wake = s => { if (s.drawn && s.share > .12 && s.state === 'asleep') s.start().then(pump); };

  const near = new IntersectionObserver(es => { for (const e of es) { const s = known.get(e.target); s.near = e.isIntersecting; if (s.near) s.load().catch(() => { s.state = 'broken'; }); else if (s.state === 'awake') s.stop(); } }, { rootMargin: '120% 0px' });
  const seen = new IntersectionObserver(es => { for (const e of es) { const s = known.get(e.target); s.share = e.intersectionRatio; s.area = e.intersectionRect.width * e.intersectionRect.height; if (s.share <= .12) s.last = 0; wake(s); } pump(); }, { threshold: [0, .13, .25, .4, .55, .7, .85, 1] });
  const size = new ResizeObserver(es => { for (const e of es) { const s = known.get(e.target); if (s.state === 'awake' && s.fit()) s.picture(); } });
  function follow(s, event, rest) { const box = s.box; known.set(box, s); stages.push(s); near.observe(box); seen.observe(box); size.observe(box); box.addEventListener(event, () => { s.drawn = true; setTimeout(() => wake(s), rest); }); }

  function mount(el = document) {
    if (!moving || !window.createImageBitmap) return; const names = new Set((document.documentElement.dataset.plays || '').split(' '));
    for (const box of el.querySelectorAll('.ink')) {
      const name = box.querySelector('img')?.getAttribute('src').match(/([\w-]+)\.webp$/)?.[1]; if (!names.has(name) || known.has(box)) continue;
      follow(new Stage(box, name), 'drawn', 250);
    }
  }
  return { mount, follow, known, moving, stages, Stage, INK, LINE, EDGE, TONES };
})();
