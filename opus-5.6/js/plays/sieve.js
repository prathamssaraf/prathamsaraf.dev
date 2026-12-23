/* It filters.
   A handful of grains is poured in from above: they come from near the camera, so they start large and shrink as they fall. Then the sieve is shaken by its handle. The small pale grains slip through the mesh,
   roll out under the rim and come to rest on the paper among the others; the spiky orange ones hop, slide and stay. When fourteen or more are caught, the sieve is lifted and knocked down hard: everything on
   the table jumps, and the orange ones burst one after the other into a few strokes. Blocked. Between two handfuls single grains keep dripping through.                                                              */
const { sin, cos, min, max, abs, hypot, floor, atan2, sqrt, PI, exp, log, sign } = Math;

export default {
  pad: [1.1, 2.4, 1.1, 1.1],

  play(s) {
    const { c, marks, clamp, mix } = s, CY = marks.bowl.y, RIM = marks.bowl.rim, HY = marks.bowl.hand, W = s.w / 2, H = s.h / 2, FULL = marks.grains.length, KINDS = marks.kinds;

    /* ---------- the sieve ----------
       sway: how far it is turned around the eye of its handle, lift: how much nearer to us it is. A place in it is given as in the still picture; out(x, y) says where that is now. */
    let sway = 0, lift = 0, push = 0, was = [0, 0], shaken = 0;
    const out = (x, y) => { const q = cos(sway) * (1 + lift), r = sin(sway) * (1 + lift); return [push + x * q - (y - HY) * r, HY + x * r + (y - HY) * q]; };

    /* ---------- the grains ---------- */
    const hot = KINDS.map((_, i) => ({ i, x: s.home('hot' + i)[0], y: s.home('hot' + i)[1], a: 0, vx: 0, vy: 0, w: 0, z: 0, vz: 0, shiver: 0 }));       // spiky, caught on the mesh
    const paper = marks.grains.map(([x, y, r], i) => ({ i, x, y, r, vx: 0, vy: 0, z: 0, vz: 0, wait: 0, k: 1, gone: 0 }));                                 // small, on the paper
    const inside = [], falling = [], bursts = [];                                                                                                          // small, still lying on the mesh; on their way down; what is left of the caught ones

    const spot = (r, x = 0, y = CY) => { const a = s.rnd(2 * PI), d = r * sqrt(s.rnd()); return [x + d * cos(a), y + d * sin(a)]; };
    const room = (x, y) => .27 + .145 * max(0, hypot(x, y - CY) - RIM) ** 1.2 + max(0, (abs(x) - 4.2) / .65) ** 2 + max(0, (y - 6.6) / .75) ** 2;             // how much room a small one takes on the paper: the rule by which they were laid out in the drawing
    function free() { let best, far = -1; for (let i = 0; i < 14; i++) { const [x, y] = spot(2.55), d = min(...[...hot, ...falling.filter(q => q.hot)].map(q => hypot(q.x - x, q.y - y)), 9); if (d > far) { far = d; best = [x, y]; } } return best; }       // where there is still room for a spiky one
    const drop = (spiky, late = 0, stay = 9, at) => { const [x, y] = at || (spiky ? free() : spot(2.7)); falling.push({ hot: spiky, i: floor(s.rnd(spiky ? KINDS.length : FULL)), x, y, t: -late, T: s.rnd(.40, .48), from: min(s.rnd(1.65, 1.9), (H + 2.3) / (y + (spiky ? .5 : .15))), a: s.rnd(2 * PI), w: s.rnd(-7, 7), stay }); };

    function land(q) {
      if (q.hot) hot.push({ i: q.i, x: q.x, y: q.y, a: q.a, vx: s.rnd(-2, 2), vy: s.rnd(-2, 2), w: q.w, z: 0, vz: s.rnd(1.3, 1.8), shiver: 0 });
      else inside.push({ i: q.i, r: marks.grains[q.i][2], x: q.x, y: q.y, vx: s.rnd(-1, 1), vy: s.rnd(-1, 1), z: 0, vz: s.rnd(.6, 1.2), stay: q.stay });
    }
    function slip(q) {                                                                                         // through the mesh, down to the paper, and off towards the outside
      const [x, y] = out(q.x, q.y), a = atan2(y - CY - .5, x) + s.rnd(-.5, .5), ca = cos(a), sa = sin(a), b = x * ca + (y - CY) * sa, d = -b + sqrt(max(0, b * b - x * x - (y - CY) ** 2 + (RIM + .12) ** 2)), more = min(.05 - log(1 - s.rnd(.97)) * (sa < -.3 ? 1.1 : .45), 4), v = sqrt(2 * ROLL * (d + more));
      paper.push({ i: q.i, r: q.r, x, y, vx: v * ca, vy: v * sa, z: 0, vz: 0, wait: 0, k: 1.16, gone: 0, under: true });
    }
    const ROLL = 9, GRIP = 150, DOWN = 9;                                                                      // how fast a rolling grain slows down; how well one holds on to the mesh, cm/s²; how fast one that has jumped comes down

    /* ---------- what the hand does ---------- */
    function* shake(n, size) {
      for (let i = 0; i <= n; i++) { const a = sway, b = push, e = i === n ? 0 : size * [.75, 1, 1.05][min(i, 2)] * (i > n - 3 ? .7 : 1) * (i % 2 ? -1 : 1) * s.rnd(.9, 1.08); shaken = i < n ? 1 : 0; rattle(.35); yield* s.tween(s.rnd(.088, .102), k => { sway = mix(a, .043 * e, k); push = mix(b, -.07 * e, k); }, s.inout); }
      sway = push = 0; for (const q of inside) q.stay = min(q.stay, s.rnd(.3));
    }
    function rattle(p) { for (const q of hot) if (!q.z && s.rnd() < p) { q.vz = s.rnd(.6, 1.25); q.w += s.rnd(-5, 5); } for (const q of inside) if (!q.z && s.rnd() < p) q.vz = s.rnd(.6, 1.2); }
    function* knock() {
      const a = s.pick([-1, 1]) * .014; yield* s.tween(.26, k => { lift = .05 * k; sway = a * k; }, s.out); yield* s.wait(.06); yield* s.tween(.075, k => { lift = .05 * (1 - k); sway = a * (1 - k); }, s.in);
      for (const q of hot) { q.vz = s.rnd(2.0, 3.0); q.w = s.rnd(-9, 9); q.vx += s.rnd(-2.5, 2.5); q.vy += s.rnd(-2.5, 2.5); } for (const q of inside) q.stay = s.rnd(.2); jolt();
      s.run(s.tween(.16, k => lift = .012 * sin(PI * k), s.linear)); yield* s.wait(.16);
      const line = hot.slice().sort((p, q) => p.x - q.x + (p.y - q.y) * .4); for (const q of line) { s.run(burst(q)); yield* s.wait(s.rnd(.045, .075)); } yield* s.wait(.2);
    }
    function* burst(q) { q.shiver = 1; yield* s.wait(.09); hot.splice(hot.indexOf(q), 1); const [x, y] = out(q.x, q.y); bursts.push({ x, y, z: 1 + q.z * .6, a: q.a, t: 0, n: 7 + floor(s.rnd(3)) }); }
    function jolt() { for (const q of paper) if (!q.under || !q.vx) { q.wait = max(.001, hypot(q.x, q.y - CY) - RIM) / 26; q.p = s.rnd(1.5, 2.3); } }      // everything on the paper jumps, the farther away the later
    function hop(q, p) {                                                                                       // one that is shaken up goes where there is more room, and at last over the edge of the drawing
      const r = hypot(q.x, q.y - CY), nx = q.x / r, ny = (q.y - CY) / r, h = 1.12 * room(q.x, q.y); let X = 0, Y = 0, crowd = 0; for (const o of paper) { const x = q.x - o.x; if (x > h || x < -h) continue; const y = q.y - o.y, d = x * x + y * y; if (d >= h * h || o === q) continue; const e = sqrt(d) || 1e-6, w = (1 - e / h) / e; X += x * w; Y += y * w; crowd += 1 - e / h; }
      const b = X * nx + Y * ny; if (r < RIM + .35 && b < 0) { X -= b * nx; Y -= b * ny; } const f = hypot(X, Y), v = min(f * 1.8, 1.2), u = min(max(0, crowd - .4) * 1.2, 2.4); q.vx = (f ? X / f * v : 0) + nx * u + s.rnd(-.25, .25) * p; q.vy = (f ? Y / f * v : 0) + ny * u + s.rnd(-.25, .25) * p; q.vz = s.rnd(.55, 1.0) * p; q.z = 1e-6;
      if (r < RIM + .12) { const g = sqrt(2 * ROLL * (RIM + .15 + s.rnd(.3) - r)); q.vx = nx * g; q.vy = ny * g; }
      const side = W - abs(q.x) < H - abs(q.y), e = side ? W - abs(q.x) : H - abs(q.y); if (e < .34) { const g = sqrt(2 * ROLL * (e + (q.x > W - .4 && q.y < .3 ? .16 : s.rnd(.2, .9)))), t = s.rnd(-.5, .5); q.vx = side ? sign(q.x) * g : t * g; q.vy = side ? t * g : sign(q.y) * g; }
    }

    let busy = false; s.run(function* () {                                                                     // drip, drip
      yield* s.wait(1.9); for (;;) { yield* s.wait(s.rnd(.10, .46)); if (!busy) drop(hot.length < 13 && s.rnd() < .07, 0, s.rnd(.03, .16)); }
    });
    s.run(function* () {
      yield* s.wait(.46);
      for (let n = 0; ; n++) {
        busy = true; const a = n ? s.rnd(2 * PI) : 2.5, T = .72, pale = n ? floor(s.rnd(36, 52)) : 44, spiky = n ? (hot.length < 6 ? 5 : 3) + floor(s.rnd(3)) : 3;                                                                // a handful, poured from one side to the other
        for (let i = 0; i < pale; i++) { const t = s.rnd(), e = 1.5 * (1 - 2 * t); drop(false, T * t, 9, spot(1.5, e * cos(a), CY + e * sin(a))); } for (let i = 0; i < spiky; i++) drop(true, .06 + .55 * (i + s.rnd()) / spiky);
        yield* s.wait(n ? T + .34 : T + .2); yield* shake(n ? 7 + floor(s.rnd(4)) : 9, s.rnd(.95, 1.1)); busy = false; yield* s.wait(s.rnd(.6, 1.0));
        if (hot.length > 13) { busy = true; yield* s.wait(.2); yield* knock(); busy = false; yield* s.wait(s.rnd(.4, .7)); }
      }
    });

    /* ---------- how they move ---------- */
    function step(dt) {
      const d1 = [(sway - was[0]) / dt, (push - was[1]) / dt], t = step.d || [0, 0], dw = d1[0] - t[0], dp = d1[1] - t[1]; step.d = d1; was = [sway, push];      // the mesh is pulled away under them: seen from the sieve they are thrown the other way
      for (const l of [hot, inside]) for (const q of l) {
        q.vx += dw * (q.y - HY) - dp; q.vy -= dw * q.x; const v = hypot(q.vx, q.vy), g = (l === hot ? GRIP : GRIP * .7) * dt; if (!q.z && v) { const k = max(0, 1 - g / v); q.vx *= k; q.vy *= k; } q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.vz || q.z) { q.vz -= DOWN * dt; q.z += q.vz * dt; if (q.z <= 0) { q.z = 0; q.vz = q.vz < -.9 ? -q.vz * .38 : 0; } }
        const r = hypot(q.x, q.y - CY), R = l === hot ? 2.82 : 3.2; if (r > R) { const x = q.x / r, y = (q.y - CY) / r, b = q.vx * x + q.vy * y; q.x = x * R; q.y = CY + y * R; if (b > 0) { q.vx -= 1.4 * b * x; q.vy -= 1.4 * b * y; } }
        if (l === hot) { q.w += (q.z ? 0 : dw * .9) * sin(q.i * 7); q.w *= exp(-(q.z ? .5 : 7) * dt); q.a += q.w * dt; }
      }
      for (let i = 0; i < hot.length; i++) for (let j = 0; j < i; j++) { const p = hot[i], q = hot[j], x = q.x - p.x, y = q.y - p.y, d = hypot(x, y) || 1e-6; if (d < .80) { const e = (.80 - d) / d * .25, b = ((q.vx - p.vx) * x + (q.vy - p.vy) * y) / d / d * .5; p.x -= x * e; p.y -= y * e; q.x += x * e; q.y += y * e; if (b < 0) { p.vx += x * b; p.vy += y * b; q.vx -= x * b; q.vy -= y * b; } } }       // they do not lie on each other
      for (let i = inside.length - 1; i >= 0; i--) { const q = inside[i]; q.stay -= dt; if (q.stay < 0 || (shaken && !q.z && s.rnd() < 5 * dt)) { inside.splice(i, 1); slip(q); } }

      for (let i = paper.length - 1; i >= 0; i--) {
        const q = paper[i]; if (q.wait) { if ((q.wait -= dt) > 0) continue; q.wait = 0; hop(q, q.p); } else if (shaken && !(q.under && q.vx) && !q.z && !q.gone && s.rnd() < 4.5 * dt * clamp(1.5 - (hypot(q.x, q.y - CY) - RIM) / 6, .35, 1)) hop(q, 1);
        if (q.z) { q.vz -= DOWN * dt; q.z += q.vz * dt; if (q.z <= 0) q.z = q.vz = 0; } if (q.k > 1) q.k = max(1, q.k - 1.6 * dt);
        const v = hypot(q.vx, q.vy); if (!v) continue; const k = q.z ? 1 : max(0, 1 - ROLL * dt / v); q.vx *= k; q.vy *= k; q.x += q.vx * dt; q.y += q.vy * dt; const r = hypot(q.x, q.y - CY); if (q.under && r > RIM + .1) q.under = false;
        if (abs(q.x) > W + .1 || abs(q.y) > H + .1) { if ((q.gone += dt) > .35 || !k) paper.splice(i, 1); continue; }
        if (r > RIM - .2 && !q.z && (q.odd = !q.odd)) for (const p of paper) { const x = p.x - q.x; if (x > .21 || x < -.21) continue; const y = p.y - q.y, d = x * x + y * y, R = p.r + q.r + .02; if (d >= R * R || p === q || p.z) continue; const h = sqrt(d) || 1e-6, e = (R - h) / h / 2, b = ((p.vx - q.vx) * x + (p.vy - q.vy) * y) / h / h * .7; q.x -= x * e; q.y -= y * e; p.x += x * e; p.y += y * e; if (b < 0) { q.vx += x * b; q.vy += y * b; p.vx -= x * b; p.vy -= y * b; } }       // they push each other aside
      }
    }

    /* ---------- one picture ---------- */
    const [fx, fy, [AX, AY, AW, AH, ox, oy, PW, PH]] = s.home('fine'), A = .244, U = AW / PW, cut = marks.grains.map(([x, y]) => { const a = clamp(x - A / 2, fx + ox, fx + ox + PW - A), b = clamp(y + A / 2, fy + oy + A, fy + oy + PH); return [AX + (a - fx - ox) * U, AY + (fy + oy + PH - b) * U, a - x, y - b]; });      // where each small grain is in the picture of all of them
    const grain = (i, x, y, k = 1) => { const [X, Y, dx, dy] = cut[i]; c.drawImage(s.art, X, Y, A * U, A * U, x + dx * k, -y + dy * k, A * k, A * k); };

    return () => {
      const dt = s.dt; if (dt) step(dt); const all = n => s.put(n, push, 0, sway, 1 + lift, 1 + lift);
      all('bowl'); c.save(); c.scale(1, -1); for (const q of paper) { if (q.gone) c.globalAlpha = clamp(1 - q.gone / .35); grain(q.i, q.x, q.y, q.k + q.z); if (q.gone) c.globalAlpha = 1; } c.restore();
      all('mesh'); c.save(); c.scale(1, -1); for (const q of inside) { const [x, y] = out(q.x, q.y); grain(q.i, x, y, 1.16 + q.z); } c.restore();
      for (const q of hot) { const [x, y] = out(q.x, q.y), e = q.shiver ? .05 : 0, z = 1 + lift + q.z + e * 2; s.at('hot' + q.i, x + e * sin(s.t * 190 + q.i), y + e * sin(s.t * 160 + 2 * q.i), q.a + sway, z, z); }
      all('frame');

      for (let i = falling.length - 1; i >= 0; i--) {
        const q = falling[i]; if ((q.t += dt) < 0) continue; const e = q.t / q.T; if (e >= 1) { falling.splice(i, 1); land(q); if (q.hot) { const p = hot.at(-1); s.at('hot' + p.i, ...out(p.x, p.y), p.a); } else { const [x, y] = out(q.x, q.y); c.save(); c.scale(1, -1); grain(q.i, x, y, 1.16); c.restore(); } continue; }
        const k = 1 + (q.from - 1) * (1 - e * e), [X, Y] = out(q.x, q.y); c.globalAlpha = clamp(q.t / .06); if (q.hot) s.at('hot' + q.i, X * k, Y * k, q.a - q.w * (q.T - q.t), k, k); else { c.save(); c.scale(1, -1); grain(q.i, X * k, Y * k, 1.16 * k); c.restore(); } c.globalAlpha = 1;
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const q = bursts[i], k = (q.t += dt) / .38; if (k > 1) { bursts.splice(i, 1); continue; }
        for (const [part, col, w, r] of [[0, '#ff8a45', .09, .86], [.5, s.INK, .036, .68]]) { const r1 = q.z * mix(.44, r, s.out(clamp(k / .7))), r0 = q.z * mix(.12, r, s.out(clamp((k - .08) / .92))); c.beginPath(); for (let j = 0; j < q.n; j++) { const a = q.a + (j + part) * 2 * PI / q.n; c.moveTo(q.x + r0 * cos(a), q.y + r0 * sin(a)); c.lineTo(q.x + r1 * cos(a), q.y + r1 * sin(a)); } s.line(null, w, col); }
      }
    };
  },
};
