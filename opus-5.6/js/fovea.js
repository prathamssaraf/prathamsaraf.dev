/* The live figure: two screens, one for each eye, showing the same evening over lower Manhattan as a mosaic.
   The cells are finest around the gaze and double in size outward. Both eyes look at the same point, the left one sees more of it sharply.

   <div data-fovea></div>        lies exactly over the drawing of the two displays, 36.4 x 16 cm
   Fovea.mount(el)               starts it. Pointer, touch and arrow keys move the gaze; left alone, it wanders by itself.
   Fovea.picture(size)           the whole picture on a canvas, without cells (for tests)

   Everything is drawn in code, in the inks of the page. The picture is made once for the pixels of the screen it is seen on. */
(() => {
  'use strict';

  const { PI, sin, cos, abs, min, max, floor, ceil, round, sqrt, exp, hypot, atan2, acos } = Math, TAU = 2 * PI;
  const INK = '#2018a8', DARK = '#3034a8', DEEP = '#4d56da', MID = '#8b97fa', LIGHT = '#c3caff', PALE = '#e2e6ff', WHITE = '#ffffff';
  const RED = '#e8641f', ORANGE = '#ff8a45', AMBER = '#ffb07c', YELLOW = '#ffe964', CREAM = '#fff6b0';

  const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  const dice = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));


  /* ---------- The picture ----------
     A square of 1000 x 1000 units, S pixels wide. It is drawn in small steps (every yield is a place to rest), so that the page never stops for it. */

  function* paint(S) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }), u = S / 1000, SHORE = 648, SUN = [540, 456, 42]; cv.width = cv.height = S;

    const count = (a, b, step) => Array.from({ length: max(0, floor((b - a) / step + 1e-6)) + 1 }, (_, i) => a + i * step);
    const ink = (k = .6, col = INK) => { const px = k * 2.93 * u; c.lineWidth = max(px, .75) / u; c.globalAlpha = clamp(px / .75, .45); c.strokeStyle = col; c.stroke(); c.globalAlpha = 1; };      // 1 is the weight of a crease in the drawings, .034 cm; what is thinner than a pixel gets lighter instead
    const tint = col => { c.fillStyle = col; c.fill(); };
    const path = (p, close) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath(); };
    const paths = l => { c.beginPath(); for (const p of l) { p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } };
    const curve = (d, close) => { c.beginPath(); d.forEach((p, i) => i ? p.length === 6 ? c.bezierCurveTo(...p) : p.length === 4 ? c.quadraticCurveTo(...p) : c.lineTo(...p) : c.moveTo(...p)); if (close) c.closePath(); };
    const fill = (p, col) => { path(p, 1); tint(col); }, line = (p, k, col, close) => { path(p, close); ink(k, col); }, shape = (p, col, k, edge) => { fill(p, col); ink(k, edge); };
    const box = (x, y, a, b) => [[x, y], [x + a, y], [x + a, y + b], [x, y + b]], rects = (l, col) => { c.beginPath(); for (const r of l) c.rect(...r); tint(col); };
    const lines = (l, k, col) => { c.beginPath(); for (const [a, b, d, e] of l) { c.moveTo(a, b); c.lineTo(d, e); } ink(k, col); };
    const disc = (x, y, r, col, k, edge) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (col) tint(col); if (k) ink(k, edge); };
    const oval = (x, y, a, b, col, k, edge) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); if (col) tint(col); if (k) ink(k, edge); };
    const inside = (p, f) => { c.save(); path(p, 1); c.clip(); f(); c.restore(); };

    /* sky and water: tints on a ramp, blended by the same halftone as the drawings */
    {
      const RAMP = [YELLOW, CREAM, PALE, LIGHT, MID, DEEP, DARK].map(rgb), im = c.createImageData(S, S), d = im.data, pitch = max(7.53, 4.4 / u), soft = min(.5, 1.6 / (pitch * u)), wave = new Float32Array(2 * S), f = TAU * .70711 / pitch;
      for (let i = 0; i < 2 * S; i++) wave[i] = cos(f * i / u) / 4;
      for (let j = 0, q = 0; j < S; j++) {
        const y = (j + .5) / u, sky = y < SHORE, h = sky ? (SHORE - y) / SHORE : (y - SHORE) / (1000 - SHORE), dy = (y - SUN[1]) / 1000, base = sky ? 2.05 + 2.95 * h ** 1.2 : 3 + 1.75 * h ** .75;
        for (let i = 0; i < S; i++, q += 4) {
          const x = (i + .5) / u, dx = (x - SUN[0]) / 1000; let t = base;
          if (sky) { const r = sqrt(dx * dx + dy * dy * 1.9); t += .5 * dx * dx - 2.2 * exp(-((r / .115) ** 1.5)) - .75 * exp(-((r / .3) ** 2)); } else t -= .9 * exp(-((dx / (.07 + .13 * h)) ** 2)) * (1 - .6 * h);
          t = clamp(t, 0, 5.99); const k = t | 0, on = smooth(-soft, soft, wave[i + j] + wave[abs(i - j)] - .5 + t - k), A = RAMP[k], B = RAMP[k + 1];
          d[q] = mix(A[0], B[0], on); d[q + 1] = mix(A[1], B[1], on); d[q + 2] = mix(A[2], B[2], on); d[q + 3] = 255;
        }
        if (j % 32 === 31) yield;
      }
      c.putImageData(im, 0, 0);
    }
    c.scale(u, u); c.lineJoin = 'round'; yield;

    /* in the sky */
    c.save(); c.beginPath(); c.rect(0, 0, 1000, SHORE); c.clip();
    disc(...SUN, ORANGE, .6); lines([[-60, -2, 24, -2], [-30, 9, 60, 9], [-60, 20, 22, 20], [-10, 30, 60, 30]].map(([a, b, d]) => { const h = sqrt(SUN[2] ** 2 - b * b) - 1.2; return [SUN[0] + max(a, -h), SUN[1] + b, SUN[0] + min(d, h), SUN[1] + b]; }), 1.1, YELLOW);
    { const [x, y, r] = [872, 112, 25], a = atan2(SUN[1] - y, SUN[0] - x); disc(x, y, r, null, .35, PALE); c.beginPath(); c.arc(x, y, r, a - PI / 2, a + PI / 2); c.ellipse(x, y, r * .6, r, a, PI / 2, -PI / 2, true); c.closePath(); tint(WHITE); }      // a thin moon, its bright side to the sun
    for (const [x, y, r] of [[806, 72, 5], [930, 196, 3.5], [688, 48, 3.5], [70, 60, 4.5], [330, 40, 3.5], [470, 84, 3], [968, 60, 3], [560, 30, 2.6], [150, 180, 2.6]]) lines([[x - r, y, x + r, y], [x, y - r * 1.3, x, y + r * 1.3]], .4, WHITE);
    for (const [x, y, len, h, col, under, seed] of [[26, 262, 230, 40, WHITE, LIGHT, 4], [168, 322, 150, 24, PALE, MID, 9], [792, 300, 190, 34, WHITE, MID, 12], [604, 176, 116, 20, PALE, LIGHT, 21]]) {      // clouds with a flat foot
      const r = dice(seed), puffs = count(0, 1, 1 / round(len / (h * .72))).map((t, i) => [x + t * len + (r() - .5) * h * .3, y - h * .14 * sin(PI * t), h * (.36 + .5 * sin(PI * t) ** .8 * (i % 2 ? 1 : .55 + .25 * r()))]);
      inside(box(x - 60, y - 2 * h, len + 120, 2 * h), () => { for (const p of puffs) disc(...p, null, 1.1); for (const p of puffs) disc(...p, col); }); line([[x - h * .62, y], [x + len + h * .62, y]], .5); lines([1, 2, 3, 4].map(i => [x + len * (.1 + .07 * i) + r() * 20, y + 3.2 * i, x + len * (.9 - .11 * i) - r() * 30, y + 3.2 * i]), .4, under);
    }
    { const [x, y] = [210, 104]; lines([[18, 150, x - 14, y], [18, 154.5, x - 14, y + 3.5]], .6, WHITE); for (const [p, col] of [[[[-14, 3.5], [-9, -2.5], [12, -7.5], [19, -6.8], [13, -3], [-7, 2.5]], WHITE], [[[-1, -1.5], [-4, 11], [0, 10], [7, -3.2]], LIGHT], [[[2, -5], [-5, -13], [-2, -13.5], [7, -6.2]], LIGHT], [[[-12, -.5], [-16, -8.5], [-12.5, -9], [-7, -2.5]], WHITE]]) shape(p.map(([a, b]) => [x + a, y + b]), col, .4); }      // an airliner
    { const [x, y] = [742, 118]; shape([[-9, 0], [-4, -5], [6, -5], [9, -2], [30, -4], [30, -2], [9, 3], [4, 5], [-5, 5]].map(([a, b]) => [x + a, y + b]), INK, .3); fill([[x - 7.5, y], [x - 3.5, y - 3.6], [x - .5, y - 3.6], [x - .5, y + .6]], CREAM); lines([[-21, -8, 24, -9], [1, -9, 1, -5], [30, -8, 30, 2], [-6, 8.5, 7, 8.5], [-2, 5, -3, 8.5], [3, 5, 4, 8.5]].map(([a, b, d, e]) => [x + a, y + b, x + d, y + e]), .4); }      // a helicopter
    for (const [x, y, r, a, k] of [[322, 214, 22, -.12, .6], [362, 236, 14, .1, .5], [296, 240, 11, .05, .5], [338, 184, 9, 0, .4], [516, 236, 10, .1, .4], [538, 250, 7, -.1, .4], [922, 238, 24, .12, .6]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(r / 20, r / 20); curve([[-20, -5], [-9, -12, -1.5, -1.6], [0, -3, 1.5, -1.6], [10, -13, 20, -7], [10, -7, 3, 2.4], [0, 5, -3, 2.4], [-10, -6, -20, -5]], 1); c.restore(); tint(WHITE); ink(k); }      // gulls
    yield;

    /* the city: every house has a front, a side that looks at the sun, windows, and something on its roof */
    const r = dice(17), STYLE = [{ wall: LIGHT, side: PALE, edge: MID, k: .4 }, { wall: MID, side: LIGHT, edge: INK, k: .4, dark: DEEP, on: .20, step: 7.4, shade: MID }, { wall: DEEP, side: MID, edge: INK, k: .6, dark: DARK, on: .36, step: 10, shade: DEEP }];
    function windows(x, y, a, b, st, kind) {
      const on = { [YELLOW]: [], [CREAM]: [], [WHITE]: [], [ORANGE]: [] }, off = [], lit = () => { const q = r(); return on[q < .5 ? YELLOW : q < .8 ? CREAM : q < .94 ? WHITE : ORANGE]; };
      if (kind === 'ribs') { lines(count(x + 4, x + a - 3, 4.4).map(X => [X, y + 5, X, y + b]), .35, DEEP); for (const Y of count(y + 8, y + b - 8, 7)) for (const X of count(x + 4.8, x + a - 6, 4.4)) if (r() < st.on * .55) lit().push([X, Y, 2.8, 3.6]); }
      else if (kind === 'bands') for (const Y of count(y + 6, y + b - 7, 7.2)) { off.push([x + 3, Y, a - 6, 3.2]); for (let X = x + 3; X < x + a - 8;) { const l = 4 + floor(r() * 3) * 4; if (r() < st.on) lit().push([X, Y, min(l, x + a - 3 - X), 3.2]); X += l; } }
      else { const fine = kind === 'fine', px = fine ? 6 : 8.2, n = max(1, floor((a - 4) / px)), gap = (a - n * px) / 2; for (const Y of count(y + 7, y + b - 9, fine ? 7.4 : 10)) for (let i = 0; i < n; i++) (r() < st.on ? lit() : off).push([x + gap + i * px + px * .22, Y, px * .56, fine ? 4 : 5.6]); }
      rects(off, st.dark); for (const k in on) rects(on[k], k);
    }
    function house(x, a, h, depth, kind = 'grid', roof, foot = 0) {
      const st = STYLE[depth], y = SHORE - h, b = h - foot, s = depth ? clamp(a * .2, 5, 11) : 0, left = x + a / 2 > SUN[0], X = left ? x + s : x, A = a - s, e = left ? X : x + A, part = (p, col = st.wall) => shape(p, col, st.k, st.edge);
      if (roof === 'mech') { part(box(X + A * .2, y - 6, A * .5, 7)); part(box(X + A * .34, y - 11, A * .2, 5)); }
      if (roof === 'mast') { part(box(X + A * .28, y - 7, A * .44, 8)); line([[X + A / 2, y - 7], [X + A / 2, y - 34]], st.k); }
      if (roof === 'tank') for (const q of a > 38 ? [.28, .72] : [.5]) { const t = X + A * q; lines([[t - 4, y, t - 4, y - 6], [t + 4, y, t + 4, y - 6], [t, y, t, y - 6], [t - 4, y, t + 4, y - 6]], .35); part(box(t - 5.5, y - 17, 11, 11), st.side); lines([[t - 5.5, y - 13.3, t + 5.5, y - 13.3], [t - 5.5, y - 9.6, t + 5.5, y - 9.6]], .3); part([[t - 6.5, y - 17], [t, y - 23], [t + 6.5, y - 17]]); }
      if (roof === 'garden') for (const t of count(X + 5, X + A - 5, 6.5)) disc(t, y - 2.5, 3.6 + r() * 1.5, st.side, .35);
      fill(box(x, y, a, b), st.wall); if (!depth) return lines(count(x + 6, x + a - 4, 6).map(t => [t, y + 4, t, y + b]), .3, MID), line(box(x, y, a, b), st.k, st.edge, 1);
      fill(box(left ? x : e, y, s, b), st.side); line([[e, y], [e, y + b]], st.k * .8); windows(X, y, A, b, st, kind); if (b > 16) lines(count(y + 9, y + b - 4, st.step).map(t => [(left ? x : e) + 1.6, t, (left ? x : e) + s - 1.6, t]), .35, st.shade); line(box(x, y, a, b), st.k, INK, 1); line([[x - 1, y + 2.6], [x + a + 1, y + 2.6]], st.k * .8);
    }
    function* row(depth, list) { for (const [x, a, h, kind, roof] of list) { house(x, a, h, depth, kind, roof); yield; } }
    function* steps(x, a, h, top) {                                          // a prewar tower in steps
      let y0 = 0; for (const [q, e] of [[1, .52], [.8, .7], [.6, .83], [.42, .92], [.26, 1]]) { house(x - a * q / 2, a * q, h * e, 1, 'fine', null, y0); y0 = h * e - 1; yield; }
      const y = SHORE - h, w = a * (top ? .17 : .12), t = top ? 34 : 26; shape([[x - w, y + 1], [x, y - t], [x + w, y + 1]], LIGHT, .4); if (top) { fill([[x, y - t], [x + w, y + 1], [x + a * .05, y + 1]], AMBER); line([[x + a * .05, y + 1], [x, y - t], [x + w, y + 1]], .4); } line([[x, y - t + 1], [x, y - t - (top ? 16 : 26)]], .5); disc(x, y - t - (top ? 16 : 26), 1.6, ORANGE);
    }
    yield* row(0, [[-8, 40, 104], [30, 34, 132], [66, 30, 92], [138, 34, 150], [224, 30, 134], [262, 34, 168], [300, 30, 118], [340, 30, 186], [384, 28, 148], [452, 32, 205], [486, 30, 156], [518, 26, 96], [545, 30, 58], [578, 30, 74], [776, 30, 98], [806, 26, 134], [838, 30, 92], [872, 28, 116], [908, 34, 172], [948, 28, 112], [978, 30, 138]]);
    yield* row(1, [[-12, 46, 172, 'bands', 'mech'], [38, 40, 214, 'ribs', 'mech'], [84, 28, 160, 'fine', 'tank']]); yield* steps(142, 52, 246, 1); yield* row(1, [[172, 30, 186, 'bands', 'mast']]); yield* steps(222, 46, 276, 0);
    { // the tall tower: a square base whose corners fold into a square turned by 45 degrees
      const x = 432, a = 31, y0 = SHORE, y1 = 226, ym = (y0 + y1) / 2, m = [[x - a, y0], [x - a * .93, ym], [x - a, y1], [x + a, y1], [x + a * .93, ym], [x + a, y0]], warm = [], hot = []; fill(m, MID); fill([m[0], [x - 4, y1], m[2], m[1]], DEEP); fill([m[5], [x - 4, y1], m[3], m[4]], LIGHT);
      for (const Y of count(y1 + 10, y0 - 60, 5)) for (const X of count(x - a + 2, x + a - 5, 5)) if (r() < .085) (r() < .7 ? warm : hot).push([X, Y + .7, 4, 3.4]); inside(m, () => { lines(count(y1 + 5, y0, 5).map(Y => [x - a, Y, x + a, Y]), .3, DEEP); rects(warm, CREAM); rects(hot, YELLOW); });
      line([m[0], [x - 4, y1], m[5]], .5); line(m, .6, INK, 1); fill([[x + a - 2.2, y1], m[3], m[4], m[5], [x + a - 2.2, y0], [x + a * .93 - 2.2, ym]], AMBER); shape(box(x - 27, y1 - 4, 54, 5), DEEP, .5); shape(box(x - 16, y1 - 10, 32, 3), LIGHT, .4); lines([-14, -7, 0, 7, 14].map(q => [x + q, y1 - 10, x + q, y1 - 4]), .4); lines([[x - 15, y1 - 10, x, y1 - 44], [x + 15, y1 - 10, x, y1 - 44]], .3);
      shape([[x - 2.6, y1 - 10], [x - .9, y1 - 112], [x + .9, y1 - 112], [x + 2.6, y1 - 10]], WHITE, .4); lines([30, 52, 74, 92].map(q => [x - 3, y1 - q, x + 3, y1 - q]), .5); disc(x, y1 - 114, 2.6, ORANGE, .4); yield;
    }
    yield* row(1, [[462, 34, 306, 'bands', 'mech'], [364, 32, 238, 'fine', 'mech'], [498, 26, 204, 'ribs', 'mast'], [526, 24, 112, 'fine', 'tank'], [256, 36, 214, 'ribs', 'mech']]);
    { // the steel tower whose front folds like cloth
      const x = 316, a = 17, h = 286, fold = (q, f) => z => [x + q * a + 1.8 * sin(z / 15 + 1 + f) + 1.4 * sin(z / 6.5 + 4 * f), SHORE - z], Z = count(0, h, 6), on = []; shape([...Z.map(fold(-1, 0)), ...Z.map(fold(1, 0)).reverse()], LIGHT, .5);
      for (const q of count(-.8, .85, .2)) line(Z.slice(0, -1).map(fold(q, q)), .35, q > .5 ? AMBER : DEEP); for (const z of count(12, h - 10, 7)) for (const q of [-.7, -.35, 0, .35, .65]) if (r() < .16) on.push([x + q * a - 1.5, SHORE - z, 3, 3.4]); rects(on, YELLOW); yield;
    }
    yield* row(1, [[550, 34, 74, 'fine', 'tank'], [774, 34, 118, 'grid', 'tank'], [810, 28, 152, 'bands', 'mech'], [842, 38, 112, 'fine', 'tank'], [886, 42, 232, 'ribs', 'mech'], [934, 30, 126, 'fine', 'mast'], [968, 40, 168, 'bands', 'mech']]);
    yield* row(2, [[-6, 48, 96, 'grid', 'tank'], [46, 40, 66, 'grid', 'garden'], [90, 50, 124, 'bands', 'mech'], [144, 36, 60, 'grid', 'tank'], [184, 40, 78, 'grid', 'tank'], [292, 34, 60, 'grid', 'tank'], [328, 44, 82, 'grid', 'garden'], [376, 32, 50, 'grid', 'tank'], [410, 46, 70, 'bands', 'mech'], [458, 34, 48, 'grid', 'tank'], [494, 38, 58, 'grid', 'tank'], [534, 30, 38, 'grid', 'garden'], [566, 30, 46, 'grid', 'tank'], [770, 38, 60, 'grid', 'tank'], [810, 48, 88, 'grid', 'garden'], [860, 34, 56, 'grid', 'tank'], [896, 50, 76, 'bands', 'mech'], [948, 56, 62, 'grid', 'tank']]);

    /* along the shore */
    rects([[0, 636, 1000, 3.4]], DARK); lines([[0, 636, 1000, 636], [0, 639.4, 1000, 639.4]], .4); lines(count(4, 1000, 13).map(x => [x, 639, x, 646]), .5); for (const x of count(8, 1000, 26)) disc(x, 631, 2, YELLOW); rects([[0, 645, 1000, 5]], INK);
    { const x = 398; lines([[x - 22, 640, x - 22, 562], [x, 640, x, 548], [x + 22, 640, x + 22, 566]], .7); for (const [q, t, l] of [[-22, 562, 11], [0, 548, 13], [22, 566, 10]]) lines([[x + q - l, t + 16, x + q + l, t + 16], [x + q - l * .8, t + 32, x + q + l * .8, t + 32], [x + q, t, x + q - 20, 640], [x + q, t, x + q + 20, 640]], .35); line([[x + 34, 633], [x + 60, 622]], .6); shape([[x - 40, 632], [x + 38, 632], [x + 32, 646], [x - 34, 646]], INK, .5); line([[x - 38, 636], [x + 35, 636]], .5, PALE); }      // an old ship at its pier
    c.restore(); yield;

    /* the river: flat waves, small far away; the sun lies on them, and the shadow of the bridge */
    {
      const g = dice(77), T = {}, put = (col, ...w) => (T[col] ||= []).push(w);
      for (let y = 654; y < 1010; y += 3 + 15 * (y - 641) / 360) for (let x = -20 + g() * 40; x < 1020; x += (18 + 130 * (y - 641) / 360) * (.55 + .9 * g())) {
        const k = (y - 641) / 360, l = (8 + 74 * k) * (.6 + .8 * g()), h = max(1.1, 1 + 5.2 * k), Y = y + (g() - .5) * (2 + 12 * k), sun = abs(x - SUN[0]) / (24 + 96 * k), shade = x > 590 - 18 * k && x < 790 + 24 * k && Y < 960;
        if (sun < 1 && !(shade && x > 610) && g() < 1.25 - sun) put(g() < .5 ? YELLOW : g() < .5 ? CREAM : g() < .5 ? WHITE : ORANGE, x, Y, l * .9, h); else if (shade && g() < 1.15 - k * .6) put(g() < .8 ? DARK : g() < .7 ? DEEP : ORANGE, x, Y, l * 1.25, h * 1.3); else if (Y < 700 && g() < .55) put(g() < .7 ? DEEP : g() < .6 ? YELLOW : MID, x, Y, l, h); else put(g() < .52 ? DEEP : g() < .62 ? LIGHT : WHITE, x, Y, l, h);
      }
      for (const q in T) { c.beginPath(); for (const [x, y, l, h] of T[q]) { c.moveTo(x - l / 2, y); c.quadraticCurveTo(x - l * .2, y - h, x + l * .06, y - h * .55); c.quadraticCurveTo(x + l * .25, y - h * .9, x + l / 2, y); c.quadraticCurveTo(x, y + h * .7, x - l / 2, y); } tint(q); }
      yield;
    }

    /* the bridge, in metres: s along it from the near tower, o across it towards us, z above the water */
    const F = 1380, EYE = 641, TW = 22 * PI / 180, SPAN = 486, at = (s, o, z) => { const X = 40.5 - sin(TW) * s - cos(TW) * o, D = max(6, 300 + cos(TW) * s - sin(TW) * o); return [500 + F * X / D, EYE - (z - 8) * F / D, F / D]; }, seg = (a, b) => [a[0], a[1], b[0], b[1]];
    const cable = s => { const t = s < 0 ? 1 + s / 284 : 2 * s / SPAN - 1; return s < 0 ? 41 + 43 * t * t : 43.5 + 40.5 * t * t; }, road = s => s < 0 ? 38.5 + s * .012 : 38.5 + 2.6 * (1 - (2 * s / SPAN - 1) ** 2);
    const strand = (o, s0, s1, k, z = cable) => { const p = count(0, 64, 1).map(i => { const s = s0 + (s1 - s0) * i / 64; return at(s, o, z(s)); }); for (let i = 0; i < 64; i += 8) line(p.slice(i, i + 9), clamp(k * p[i + 4][2] / 4.6, .3, 1.5)); };
    const lamps = (s0, s1) => { for (const s of count(s0, s1, 9.2)) { const [x, y, k] = at(s, 12.6, cable(s) + .7); disc(x, y, max(1.2, .34 * k), CREAM); } };
    const web = (o, s0, s1, k) => {                                          // hangers, and the stays that fan out from the towers
      const l = []; for (const s of count(s0, s1, 6.9)) { const a = at(s, o, cable(s)), b = at(s, o, road(s) + 1); if (b[1] - a[1] > 2) l.push(seg(a, b)); } lines(l, k);
      l.length = 0; for (const t of [0, SPAN]) for (const d of count(9, 118, 9)) for (const s of [t - d, t + d]) if (s >= s0 && s <= s1) l.push(seg(at(t, o, 82), at(s, o, road(s) + 1))); lines(l, k);
    };
    function deck(s0, s1) {
      const S = count(s0, s1, 6.9), edge = (o, z) => S.map(s => at(s, o, road(s) + z)), up = edge(13, 1.2), low = edge(13, -4.2), back = edge(-13, -4.2), g = dice(31);
      fill([...low, ...[...back].reverse()], INK); lines(S.map((_, i) => seg(low[i], back[i])), .35, DEEP); fill([...up, ...[...low].reverse()], MID); lines(S.slice(1).flatMap((_, i) => [seg(up[i], low[i + 1]), seg(low[i], up[i + 1]), seg(up[i + 1], low[i + 1])]), .35); line(low, .7); line(up, .7); line(edge(13, 1.9), .4, AMBER);
      for (const q of count(s0 + 8, s1 - 14, 8.3)) {                         // the traffic home
        const [x, y, k] = at(q + g() * 4, 13, road(q) + 1.9), bus = g() < .16, l = (bus ? 9 : 4.6) * k * .75, col = g() < .45 ? YELLOW : g() < .6 ? WHITE : ORANGE, X = t => x + l * t, Y = t => y - k * t; if (g() < .35) continue; if (k < 2.4) { rects([[x, Y(1.7), l * .6, 1.7 * k]], col); continue; }
        if (bus) { shape(box(x, Y(3.1), l, 2.8 * k), col, .35); rects(count(.06, .84, .18).map(t => [X(t), Y(2.6), l * .13, 1.1 * k]), INK); } else { shape([[x, Y(.3)], [x, Y(.95)], [X(.2), Y(1.05)], [X(.33), Y(1.75)], [X(.72), Y(1.75)], [X(.86), Y(1.05)], [X(1), Y(.9)], [X(1), Y(.3)]], col, .35); rects([[X(.35), Y(1.5), l * .15, .5 * k], [X(.54), Y(1.5), l * .17, .5 * k]], INK); } for (const t of [.22, .78]) disc(X(t), Y(.3), .42 * k, INK);
      }
      for (const s of count(s0 + 12, s1 - 3, 27.6)) { const a = at(s, 13, road(s) + 1.2), b = at(s, 13, road(s) + 10); lines([seg(a, b)], clamp(.16 * a[2], .3, .8)); disc(b[0], b[1], max(1.7, .55 * a[2]), CREAM, .35); }
    }
    function tower(s0, near) {
      const W = 21.5, TOP = 84, ROAD = 38.5, f = s0 - 5.2, b = s0 + 5.2, k = near ? 1 : .5, P = (s, l) => l.map(([o, z]) => at(s, o, z)), Z = count(2.4, TOP, 2.4), rise = (o, z) => seg(at(f, o, z), at(b, o, z)), face = (s, o0, o1, z0, z1) => P(s, [[o0, z0], [o1, z0], [o1, z1], [o0, z1]]), cheek = (o, z0, z1, e) => [at(f - e, o, z0), at(b + e, o, z0), at(b + e, o, z1), at(f - e, o, z1)];
      const arches = [-9.3, 9.3].map(m => { const w = 5.3, R = 2.35 * w, a = acos((R - w) / R), h = [[m - w, ROAD], ...count(0, 12, 1).map(i => [m - w + R - R * cos(a * i / 12), 60.5 + R * sin(a * i / 12)])]; return [...h, ...h.slice(0, -1).reverse().map(([o, z]) => [2 * m - o, z])]; });
      shape(cheek(W, 0, TOP, 0), near ? AMBER : CREAM, .6 * k); if (near) lines(count(3, TOP, 3).map(z => rise(W, z)), .3, RED);      // the side that looks at the sun
      for (const h of arches) inside(P(f, h), () => { paths([P(f, h), P(b, h)]); c.fillStyle = near ? AMBER : CREAM; c.fill('evenodd'); if (near) lines(count(ROAD + 3, 72, 3).flatMap(z => [rise(h[0][0], z), rise(h.at(-1)[0], z)]), .3, RED); line(P(b, h), .4 * k); });
      c.save(); paths([face(f, -W, W, 0, TOP), ...arches.map(h => P(f, h))]); c.fillStyle = near ? DEEP : MID; c.fill('evenodd'); c.clip('evenodd'); const course = (z, o0, o1, e = 0) => seg(at(f - e, o0, z), at(f - e, o1, z));
      if (near) { lines(Z.map(z => course(z, -W, W)), .32); lines(Z.flatMap((z, i) => count(i % 2 ? 1.2 - W : 3 - W, W, 3.6).map(o => seg(at(f, o, z), at(f, o, z - 2.4)))), .28); } else lines(count(4, TOP, 6).map(z => course(z, -W, W)), .28, DEEP); c.restore(); for (const h of arches) line(P(f, h), .8 * k);
      for (const o of [-W, -1.9, W - 3.8]) { shape(face(f - 1.4, o, o + 3.8, 0, 78), near ? DARK : MID, .5 * k); if (near) { lines(Z.filter(z => z < 78).map(z => course(z, o, o + 3.8, 1.4)), .3); fill(face(f - 1.4, o + 3.3, o + 3.8, 0, 78), ORANGE); } }                                            // buttresses
      for (const [z, h, e, col] of [[78, 1.6, 1.2, MID], [80, 3.2, 2, LIGHT], [ROAD - 3.4, 1.5, 1.2, MID], [0, 5, 2.4, DARK]]) { shape(cheek(W + e, z, z + h, 2.2), CREAM, .5 * k); shape(face(f - 2.2, -W - e, W + e, z, z + h), near ? col : LIGHT, .6 * k); }      // cornices and foot
    }
    strand(12.6, SPAN, SPAN + 200, .6, s => max(41, 84 - 43 * (s - SPAN) / 200)); strand(-12.6, 0, SPAN, .5); strand(-3, 0, SPAN, .5); web(-12.6, 6, SPAN, .28); tower(SPAN, false); yield; deck(0, SPAN); yield; web(12.6, 6, SPAN - 4, .3); strand(3, 0, SPAN, .5); strand(12.6, 0, SPAN, .9); lamps(9, SPAN - 5); yield;
    tower(0, true); yield; strand(-12.6, -190, -4, .5); strand(-3, -190, -4, .5); web(-12.6, -190, -6, .3); deck(-180, -5); yield; web(12.6, -190, -6, .35); strand(3, -190, -4, .5); strand(12.6, -190, -5, .9); lamps(-120, -20);
    { const [x, y] = at(0, 0, 84); line([[x, y], [x, y - 44]], .7); curve([[x, y - 43], [x + 10, y - 49, x + 18, y - 37, x + 30, y - 42], [x + 30, y - 25], [x + 18, y - 20, x + 10, y - 32, x, y - 26]], 1); tint(ORANGE); ink(.5); disc(x, y - 45, 2, YELLOW, .4); } yield;      // a flag

    /* on the river */
    const ripple = (x, y, a, n) => { for (let i = 0; i < n; i++) { c.beginPath(); c.ellipse(x, y, a * (1 + .42 * i), a * .17 * (1 + .42 * i), 0, .15 + .3 * i, PI - .15 - .2 * i); ink(.6 - .1 * i, WHITE); } };
    const mirror = (seed, ...l) => { const g = dice(seed); for (const [x, y, a, col, n] of l) for (let i = 0; i < n; i++) oval(x + (g() - .5) * a * .12, y + 4 + i * 5.2, a * (1 - .09 * i) * (.4 + .15 * g()), 1.5, col); };
    const person = (x, y, h, col, wave) => { fill([[x - h * .16, y], [x - h * .17, y - h * .72], [x + h * .17, y - h * .72], [x + h * .16, y]], col); disc(x, y - h * .86, h * .15, INK); if (wave) line([[x, y - h * .62], [x + h * .3, y - h * .8], [x + h * .42, y - h * 1.02]], .4); };
    { // the ferry
      const x = 74, y = 742, R = l => l.map(([a, b, d, e]) => [x + a, y + b, x + d, y + e]), Q = l => l.map(([a, b]) => [x + a, y + b]); mirror(5, [x + 100, y + 4, 190, DARK, 4], [x + 106, y + 25, 120, DEEP, 3]); fill(Q([[-46, 3], [6, -4], [6, 6]]), WHITE); lines(R([[-60, 6, -8, 5], [-76, 11, 4, 10], [-40, 15, 30, 14]]), .7, WHITE);
      shape(Q([[2, -20], [212, -22], [192, 6], [8, 6]]), WHITE); fill(Q([[3.5, -4], [199.5, -4], [192, 5], [8, 5]]), DEEP); line(Q([[3, -4], [199, -4]]), .5); line(Q([[3, -9], [203, -9.4]]), .8, ORANGE); for (const X of count(24, 180, 26)) disc(x + X, y - 14.8, 2.4, LIGHT, .4); shape(box(x + 10, y - 41, 172, 20), PALE);
      const g = dice(2); for (const X of count(15, 170, 11.4)) shape(box(x + X, y - 37.5, 8.6, 10.5), g() < .72 ? YELLOW : DEEP, .35); for (const X of [26, 49.5, 60, 95, 129, 152]) { disc(x + X, y - 31.4, 1.9, INK); fill(Q([[X - 3, -27], [X - 2, -30], [X + 2, -30], [X + 3, -27]]), INK); } shape(Q([[182, -41], [194, -24], [206, -22], [182, -22]]), LIGHT, .5); shape(box(x + 4, y - 45, 184, 4.5), WHITE, .5);
      for (const [q, col, w] of [[22, ORANGE], [31, INK], [44, WHITE], [53, YELLOW, 1], [70, INK], [78, ORANGE], [92, WHITE], [101, INK]]) person(x + q, y - 45, 14, col, w); lines(R([[6, -56, 118, -56], [6, -50.5, 118, -50.5], ...count(6, 118, 11.2).map(X => [X, -56, X, -45])]), .35);
      shape(Q([[124, -45], [124, -64], [168, -64], [178, -45]]), WHITE); shape(Q([[145, -49], [145, -60], [166, -60], [171.5, -49]]), YELLOW, .4); shape(box(x + 128, y - 60, 12, 11), DEEP, .4); shape(box(x + 119, y - 67, 52, 3.4), LIGHT, .4); lines(R([[140, -67, 140, -93]]), .6); lines(R([[133, -84, 147, -84], [135, -78, 145, -78]]), .4); shape(box(x + 150, y - 71, 13, 3.6), ORANGE, .35); disc(x + 140, y - 94, 1.8, ORANGE, .3); shape(Q([[8, -72], [8, -81], [-8, -78], [-6, -70]]), ORANGE, .4); line(Q([[8, -45], [8, -82]]), .5); yield;
    }
    { // a sailing boat
      const x = 424, y = 758, R = l => l.map(([a, b, d, e]) => [x + a, y + b, x + d, y + e]); mirror(8, [x + 2, y + 1, 62, WHITE, 6], [x - 6, y + 4, 36, ORANGE, 3]); shape([[x - 32, y - 6], [x + 34, y - 8], [x + 24, y + 3], [x - 26, y + 3]], INK, .5); line([[x - 31, y - 4], [x + 31, y - 5.6]], .5, ORANGE); line([[x + 2, y - 7], [x + 2, y - 86]]);
      curve([[x + .5, y - 83], [x - 32, y - 40, x - 31, y - 13], [x + .5, y - 11]], 1); tint(WHITE); ink(.5); lines(R([[-8, -71, .5, -69], [-17, -56, .5, -53], [-24, -41, .5, -37], [-28.6, -27, .5, -23]]), .3, MID); curve([[x + 4, y - 78], [x + 26, y - 36, x + 32, y - 11], [x + 5, y - 12]], 1); tint(ORANGE); ink(.5); lines(R([[5, -30, 25.6, -28.6], [5, -47, 19, -46]]), .3, RED); person(x - 22, y - 5, 12, YELLOW); person(x - 13, y - 5, 11, WHITE); shape([[x + 2, y - 86], [x + 2, y - 91], [x - 9, y - 88]], YELLOW, .3);
    }
    { // a tug
      const x = 838, y = 752, R = l => l.map(([a, b, d, e]) => [x + a, y + b, x + d, y + e]), Q = l => l.map(([a, b]) => [x + a, y + b]); mirror(14, [x + 54, y + 2, 104, DARK, 5]); lines(R([[112, 3, 170, 4], [108, 8, 190, 9], [96, 13, 150, 14]]), .7, WHITE); shape(Q([[-4, -22], [30, -15], [110, -14], [112, 2], [8, 3], [0, -8]]), INK); lines(R([[1, -14, 112, -7]]), .9, ORANGE); for (const X of [14, 34, 54, 74, 94]) { disc(x + X, y - 4.6, 4.2, DEEP, .5, WHITE); disc(x + X, y - 4.6, 1.5, INK); }
      shape(box(x + 26, y - 33, 60, 18.4), WHITE); for (const X of [31, 42, 53]) shape(box(x + X, y - 28.5, 7.4, 8), YELLOW, .4); shape(box(x + 68, y - 29, 9, 14), ORANGE, .4); shape(Q([[26, -33], [24, -37], [88, -37], [86, -33]]), LIGHT, .4); shape(Q([[30, -37], [27, -55], [57, -55], [55, -37]]), WHITE); for (const X of [31, 40, 49]) shape(Q([[X, -41], [X - .8, -51], [X + 6.4, -51], [X + 6.2, -41]]), YELLOW, .35); shape(box(x + 24, y - 58.6, 36, 3.6), LIGHT, .4);
      shape(Q([[64, -37], [66, -64], [79, -64], [81, -37]]), ORANGE); fill(Q([[65.3, -55], [65.7, -60], [79.3, -60], [79.7, -55]]), CREAM); fill(Q([[65.8, -60.4], [66, -64], [79, -64], [79.2, -60.4]]), INK); lines(R([[42, -58, 42, -82]]), .6); lines(R([[36, -74, 48, -74]]), .4); disc(x + 42, y - 83, 1.8, YELLOW, .3); for (const [X, Y, q] of [[80, 74, 5], [89, 82, 7], [102, 89, 9]]) disc(x + X, y - Y, q, PALE, .5); person(x + 98, y - 14, 13, ORANGE); for (const Y of [20, 12]) disc(x - 3 + (20 - Y) * .3, y - Y, 3.4, DARK, .4, LIGHT); yield;
    }
    { // two in a kayak
      const x = 404, y = 868; mirror(3, [x, y + 4, 120, DARK, 3], [x, y + 18, 70, DEEP, 2]); lines([[x - 100, y + 6, x - 66, y + 5], [x - 118, y + 11, x - 58, y + 10]], .7, WHITE); curve([[x - 66, y - 5], [x, y + 10, x + 70, y - 7], [x + 44, y + 8, x, y + 8], [x - 44, y + 8, x - 66, y - 5]], 1); tint(YELLOW); ink();
      for (const [X, col] of [[x - 24, ORANGE], [x + 18, WHITE]]) { shape([[X - 8, y + 2], [X - 7, y - 19], [X + 6, y - 19], [X + 8, y + 2]], col, .5); disc(X, y - 26, 5.6, INK); line([[X - 26, y - 25], [X + 28, y - 5]], .7); shape([[X - 34, y - 31], [X - 27, y - 28], [X - 24, y - 22], [X - 32, y - 25]], WHITE, .4); shape([[X + 26, y - 9], [X + 34, y - 6], [X + 37, y + 1], [X + 29, y - 3]], WHITE, .4); lines([[X - 6, y - 15, X - 13, y - 20], [X + 6, y - 15, X + 13, y - 11]], .9); }
    }
    { // a buoy with its lamp on
      const x = 566, y = 846, R = l => l.map(([a, b, d, e]) => [x + a, y + b, x + d, y + e]), Q = l => l.map(([a, b]) => [x + a, y + b]); mirror(6, [x, y + 6, 44, DARK, 3], [x, y + 20, 26, ORANGE, 2]); ripple(x, y + 3, 34, 3); shape(Q([[-24, -2], [-20, -10], [22, -6], [25, 3], [12, 8], [-12, 7]]), YELLOW); lines(R([[-14, -9, -2, -52], [17, -6, 7, -51], [-11, -20, 14, -17], [-8, -32, 11, -30], [-14, -9, 14, -17], [17, -6, -11, -20], [-11, -20, 11, -30], [14, -17, -8, -32]]), .6);
      shape(Q([[-6, -52], [-5, -56], [10, -55], [10, -50]]), ORANGE, .5); shape(Q([[-2, -56], [-1, -65], [6, -64.5], [6, -55.5]]), CREAM, .5); lines(R([[-12, -66, -18, -70], [-10, -74, -13, -80], [3, -74, 4, -82], [15, -71, 20, -77], [17, -63, 25, -65]]), .5, YELLOW); yield;
    }

    /* close to us: old piles, and a gull that owns them */
    {
      const g = dice(12), rope = p => { curve(p); ink(1.5); ink(.8, CREAM); };
      for (const [x, y, q] of [[34, 842, 15], [82, 872, 15], [128, 850, 16], [250, 896, 17], [20, 922, 18], [70, 948, 19], [176, 912, 19], [128, 966, 20], [226, 972, 20], [306, 958, 17]]) {
        const foot = min(1010, y + 70 + (y - 840) * .5), post = [[x - q, y], [x - q * .96, foot], [x + q * .96, foot], [x + q, y]]; mirror(x, [x, foot + 2, q * 2.6, DARK, 3]);
        inside(post, () => { fill(post, DEEP); fill([[x + q * .42, y], [x + q * .42, foot], [x + q, foot], [x + q, y]], AMBER); for (const t of [-.72, -.4, -.1, .2]) { const X = x + t * q, a = g() * 9; line(count(y, foot, 8).map(Y => [X + 1.1 * sin(Y * .06 + a), Y]), .4, g() < .5 ? INK : MID); } oval(x - q * .3, y + 36 + g() * 14, q * .2, q * .42, DARK); fill([[x - q, foot - 20], [x - q * .4, foot - 24], [x + q * .3, foot - 19], [x + q, foot - 22], [x + q, foot + 2], [x - q, foot + 2]], INK); for (let i = 0; i < 9; i++) disc(x + (g() - .5) * 1.8 * q, foot - 5 - 13 * g(), 1.5 + g(), LIGHT); });
        line(post.slice(0, 2), .8); line(post.slice(2), .8); oval(x, y, q, q * .36, PALE, .8); for (const t of [.66, .34]) oval(x, y, q * t, q * .36 * t, null, .35, MID); ripple(x, foot + 1, q * 1.25, 2);
      }
      for (const [x, y] of [[128, 850], [250, 896]]) for (const q of [16, 21, 26]) rope([[x - 16, y + q], [x, y + q + 8, x + 16, y + q]]); rope([[144, 872], [196, 936, 234, 919]]);
      const x = 182, y = 912; lines([[x - 6, y - 14, x - 7, y], [x + 3, y - 14, x + 4, y], [x - 7, y, x - 13, y + 1], [x + 4, y, x - 2, y + 1]], .9, ORANGE); curve([[x - 24, y - 53], [x - 25, y - 64, x - 9, y - 65, x - 7, y - 53], [x - 5, y - 42, x + 10, y - 40, x + 30, y - 25], [x + 20, y - 13, x - 4, y - 10, x - 15, y - 20], [x - 24, y - 30, x - 21, y - 42, x - 24, y - 53]], 1); tint(WHITE); ink(.8);
      curve([[x - 9, y - 36], [x + 4, y - 42, x + 20, y - 32, x + 44, y - 20], [x + 24, y - 16, x - 2, y - 14, x - 9, y - 36]], 1); tint(MID); ink(); lines([[x, y - 30, x + 25, y - 21], [x + 5, y - 34, x + 32, y - 21.5]], .4); fill([[x + 27, y - 25.5], [x + 44, y - 20], [x + 27, y - 18.5]], INK); shape([[x - 23, y - 58], [x - 38, y - 53.5], [x - 37, y - 50.5], [x - 23.6, y - 51.5]], ORANGE, .5); disc(x - 17, y - 57, 1.9, INK); yield;
    }
    { // the promenade with its railing, and a telescope that has two eyes as well
      const x = 876, y = 896, lean = X => (X - 724) * .04; fill([[724, 1000], [724, 990], [1000, 976], [1000, 1000]], PALE); line([[724, 990], [1000, 976]], .8); for (const X of count(748, 1000, 62)) { const f = 989 - (X - 724) * .05; shape(box(X - 4, y - 4 - lean(X), 8, f - y + 4 + lean(X)), DARK, .5); line([[X + 2.4, y - lean(X)], [X + 2.4, f]], .5, AMBER); }
      for (const [d, k] of [[0, 2.7], [24, 1], [44, 1], [64, 1]]) { line([[718, y + d], [1004, y + d - 11.4 + d * .06]], k + .7); line([[719, y + d - .4], [1004, y + d - 11.8 + d * .06]], k * .55, d ? MID : CREAM); }
      shape([[x - 9, 900], [x - 11, 984], [x + 11, 983], [x + 9, 900]], LIGHT); fill([[x - 8, 901], [x - 10, 983], [x - 5, 983], [x - 4, 901]], AMBER); line([[x + 3, 902], [x + 4, 983]], .35, MID); shape([[x - 24, 984], [x - 17, 975], [x + 17, 975], [x + 24, 983]], MID); shape([[x - 15, 902], [x - 13, 890], [x + 13, 890], [x + 15, 902]], MID);
      c.save(); c.translate(x, 850); for (const s of [-1, 1]) { shape([[s * 40, -13], [s * 53, -15], [s * 53, -1], [s * 42, 2]], DARK, .5); disc(s * 47.5, -7, 2, PALE, .35); }
      const head = () => curve([[0, -44], [16, -52, 47, -44, 45, -12], [44, 16, 24, 42, 0, 42], [-24, 42, -44, 16, -45, -12], [-47, -44, -16, -52, 0, -44]], 1); head(); tint(WHITE); c.save(); c.clip(); curve([[48, -52], [48, 44], [-10, 44], [26, 28, 38, -4, 34, -52]], 1); tint(LIGHT); c.restore(); head(); ink(1);
      for (const q of [-19, 19]) { disc(q, -17, 15.5, MID, .7); disc(q, -17, 11.5, INK, .4); disc(q, -17, 7.6, DEEP); disc(q - 2.6, -20, 2.6, CREAM); lines(count(0, 11, 1).map(i => { const a = i * TAU / 12; return [q + 13 * cos(a), -17 + 13 * sin(a), q + 15.2 * cos(a), -17 + 15.2 * sin(a)]; }), .3); }
      shape([[-9, 6], [9, 6], [9, 24], [5, 30], [-5, 30], [-9, 24]], ORANGE); rects([[-5, 10, 10, 2.2]], INK); disc(0, 20.5, 4.4, YELLOW, .45); line([[-3, 20.5], [3, 20.5]]); for (const [X, Y] of [[-33, 8], [33, 8], [-19, 28], [19, 28], [0, -38]]) disc(X, Y, 1.7, PALE, .35); c.restore();
    }
    return cv;
  }


  /* ---------- Cells ----------
     The colours of all cells, level by level: n0 x n0 large ones first, every next level halves them. Cells use the inks of the page only:
     where there is enough yellow or orange, the nearest warm ink; anywhere else the blue that is as light as the mean of the cell. */

  function* cells(cv, n0, L) {
    const S = cv.width, d = cv.getContext('2d').getImageData(0, 0, S, S).data, light = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) < .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
    const BLUES = [INK, DARK, DEEP, MID, LIGHT, PALE, WHITE].map(rgb), WARM = [ORANGE, AMBER, YELLOW, CREAM].map(rgb), Y = c => .2126 * light[c[0]] + .7152 * light[c[1]] + .0722 * light[c[2]], ys = BLUES.map(Y);
    let m = n0 << L, sum = new Float64Array(m * m * 8); yield;
    for (let y = 0, q = 0; y < S; y++) { const row = floor((y + .5) * m / S) * m; for (let x = 0; x < S; x++, q += 4) { const k = (row + floor((x + .5) * m / S)) * 8 + (d[q] > d[q + 2] ? 4 : 0); sum[k] += light[d[q]]; sum[k + 1] += light[d[q + 1]]; sum[k + 2] += light[d[q + 2]]; sum[k + 3]++; } if (y % 64 === 63) yield; }
    const out = [];
    for (let l = L; l >= 0; l--, m /= 2) {
      const t = out[l] = new Float32Array(m * m * 3), g = dice(5 + l), up = new Float64Array(m * m * 2);
      for (let k = 0; k < m * m; k++) { 
        const o = 8 * k, warm = sum[o + 7] / (sum[o + 3] + sum[o + 7]); let c;
        if (warm > (l < 2 ? .4 : .28) + .12 * g()) { let far = 1e9; for (const w of WARM) { const q = [0, 1, 2].reduce((q, i) => q + (sqrt(sum[o + 4 + i] / sum[o + 7]) - sqrt(light[w[i]])) ** 2, 0); if (q < far) { far = q; c = w; } } }
        else { const y = (.2126 * (sum[o] + sum[o + 4]) + .7152 * (sum[o + 1] + sum[o + 5]) + .0722 * (sum[o + 2] + sum[o + 6])) / (sum[o + 3] + sum[o + 7]); let i = 0; while (i < 5 && ys[i + 1] < y) i++; const f = clamp((sqrt(y) - sqrt(ys[i])) / (sqrt(ys[i + 1]) - sqrt(ys[i]))); c = BLUES[i].map((v, n) => mix(v, BLUES[i + 1][n], f)); }
        t.set(c, 3 * k);
      }
      for (let k = 0; k < m * m; k++) { const p = ((k / m >> 1) * (m / 2) + (k % m >> 1)) * 8; for (let i = 0; i < 8; i++) up[p + i] += sum[8 * k + i]; } sum = up;
    }
    return out;
  }


  /* ---------- The figure ---------- */

  const WIDE = 36.4, HIGH = 16, SIDE = 11.67, AT = [3.365, 21.365], TOP = 2.165;      // cm: the drawing, one screen (a hair larger than its opening), where the two begin
  const EDGE = .72, MARK = [[0, -.32], [-.12, -.555], [.12, -.555]];         // the rulers around a screen, and a mark on them, which points at the screen
  const SHARP = [.19, .1];                                                   // how far each eye sees sharply, as a part of the screen
  const SPLIT = [[.27, .42, .64, .95], [.16, .27, .42, .66]];                // cells nearer than this are halved: the smallest ones first
  const SEAM = [.5, .46, .4, .34, .3];                                       // ink between the cells, large ones first
  const PLACES = [[.6, .45], [.2, .72], [.43, .17], [.875, .845], [.25, .56], [.7, .42], [.19, .865], [.82, .115], [.43, .71], [.88, .72], [.16, .4], [.87, .44], [.47, .855], [.21, .11]];      // worth a look

  const still = matchMedia('(prefers-reduced-motion: reduce)'), pause = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 150 }) : f => setTimeout(f, 12);

  let held = false; addEventListener('hold', e => { held = e.detail; });      // then the gaze moves only when somebody moves it

  class Figure {
    constructor(el) {
      this.el = el; this.cv = document.createElement('canvas'); this.c = this.cv.getContext('2d'); this.small = document.createElement('canvas'); this.s = this.small.getContext('2d');
      this.x = this.y = this.vx = this.vy = 0; [this.x, this.y] = this.to = PLACES[0]; this.place = 0; this.rest = 1.5; this.hold = 0; this.size = 0; this.open = 0; this.on = this.near = false; this.raf = 0;
      this.cv.style.cssText = 'position:absolute;pointer-events:none'; el.append(this.cv); el.style.touchAction = 'pan-y pinch-zoom'; el.style.cursor = 'crosshair';
      if (!el.hasAttribute('tabindex')) el.tabIndex = 0; if (!el.hasAttribute('role')) el.setAttribute('role', 'application');
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', 'Both screens show the same picture, evening over lower Manhattan with the Brooklyn Bridge. It is sharp only around the gaze. The arrow keys move the gaze.');

      const touch = e => e.pointerType === 'touch', listen = (n, f) => el.addEventListener(n, f, { passive: true });
      listen('pointerdown', e => this.point(e)); listen('pointermove', e => { if (!still.matches) this.point(e); });
      listen('pointerleave', e => { this.hold = touch(e) ? 2.5 : 1.2; }); listen('pointercancel', () => { this.hold = 2.5; });
      el.addEventListener('keydown', e => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault(); const k = e.shiftKey ? .015 : .06; this.look(this.to[0] + d[0] * k, this.to[1] + d[1] * k, 4);
      });
      for (const n of ['focus', 'blur']) el.addEventListener(n, () => { try { this.keys = el.matches(':focus-visible'); } catch { this.keys = n === 'focus'; } this.stale = true; this.wake(); if (still.matches) this.settle(); });
    }

    /* Between the two screens the gaze runs back, from the right edge of one to the left edge of the other. */
    point(e) { const r = this.el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * WIDE, y = (e.clientY - r.top) / r.height * HIGH, [a, b] = AT; this.look(x < a + SIDE ? (x - a) / SIDE : x > b ? (x - b) / SIDE : (b - x) / (b - a - SIDE), (y - TOP) / SIDE, 1e9); }
    look(x, y, hold) { this.to = [clamp(x, .015, .985), clamp(y, .015, .985)]; this.hold = hold; if (still.matches) { [this.x, this.y] = this.to; this.settle(); } }


    /* the canvas covers both screens, pixel by pixel */
    measure() {
      const r = this.el.getBoundingClientRect(), k = devicePixelRatio || 1, cm = r.width / WIDE, px = v => round(v * k), N = px(SIDE * cm); if (!N) return;
      const x0 = px(r.left + scrollX + AT[0] * cm), x1 = px(r.left + scrollX + AT[1] * cm), y0 = px(r.top + scrollY + TOP * cm), pad = px(EDGE * cm), W = x1 - x0 + N + 2 * pad, st = this.cv.style;
      st.left = (x0 - pad) / k - r.left - scrollX + 'px'; st.top = (y0 - pad) / k - r.top - scrollY + 'px'; st.width = W / k + 'px'; st.height = (N + 2 * pad) / k + 'px'; this.X = [pad, pad + x1 - x0]; this.pad = pad; this.W = W; this.cm = cm * k; this.css = SIDE * cm; this.wide = this.css < 180 ? 1.35 : 1;      // a small screen shows more of its picture
      if (N !== this.size) { this.size = N; if (this.near) this.prepare(); } else if (this.pic && this.cv.width !== W) this.fit();
    }
    prepare() {
      this.stop?.(); const N = this.size, L = this.css < 330 ? 2 : this.css < 640 ? 3 : 4, self = this; let dead = false; this.stop = () => { dead = true; };
      const job = (function* () { const pic = yield* paint(N), tones = yield* cells(pic, 8, L); return [pic, tones]; })();
      const go = async () => {
        if (dead) return; const t = performance.now(); let s; do s = job.next(); while (!s.done && performance.now() - t < 5); if (!s.done) return pause(go);
        const [pic, tones] = s.value, copy = window.createImageBitmap ? await createImageBitmap(pic).catch(() => pic) : pic; if (dead) return;
        self.take(copy, tones, N, L);
      };
      pause(go);
    }
    take(pic, tones, N, L) {
      this.stop = null; this.pic = this.c.createPattern(pic, 'no-repeat'); this.tones = tones; this.N = N;
      if (this.L !== L) { this.L = L; this.state = [0, 1].map(() => Array.from({ length: L }, (_, l) => new Float32Array(64 << 2 * l))); this.mixed = tones.map(t => new Float32Array(t.length)); this.small.width = this.small.height = 8 << L; this.image = this.s.createImageData(8 << L, 8 << L); }
      this.fit();
    }
    /* for a PDF: whoever saves the page before coming here still gets the picture */
    now() {
      const N = this.size, L = this.css < 330 ? 2 : this.css < 640 ? 3 : 4, run = g => { let s; do s = g.next(); while (!s.done); return s.value; }; if (this.tones || !N) return;
      this.stop?.(); const pic = run(paint(N)); this.take(pic, run(cells(pic, 8, L)), N, L); this.settle();
    }
    fit() { this.cv.width = this.W; this.cv.height = this.N + 2 * this.pad; this.edge = this.tones.map((_, l) => Int32Array.from({ length: (8 << l) + 1 }, (_, i) => round(i * this.N / (8 << l)))); if (still.matches || !this.on) this.settle(); else this.draw(); this.stale = false; this.wake(); }
    settle() { if (!this.tones) return; this.open = 1; this.vx = this.vy = 0; this.split(1e9); this.draw(); }


    /* which cells are halved: a large one before its parts, and whole again only after its parts are */
    split(dt) {
      const d = dt / .17, L = this.L; let busy = false;
      for (let e = 0; e < 2; e++) for (let pass = 0; pass < (dt > 9 ? L : 1); pass++) for (let l = L - 1; l >= 0; l--) {
        const n = 8 << l, S = this.state[e][l], up = l && this.state[e][l - 1], low = l < L - 1 && this.state[e][l + 1], R = (SPLIT[e][L - 1 - l] * this.wide + .3 / n) * this.open, stay = R + .006;
        for (let j = 0, q = 0; j < n; j++) { const dy = (j + .5) / n - this.y; for (let i = 0; i < n; i++, q++) {
          const dx = (i + .5) / n - this.x, r = dx * dx + dy * dy, v = S[q];
          if (r < R * R || v > 0 && r < stay * stay) { if (v < 1 && (!up || up[(j >> 1) * (n >> 1) + (i >> 1)] > .5)) { S[q] = min(1, v + d); busy = true; } }
          else if (v > 0) { if (low) { const p = 4 * j * n + 2 * i; if (max(low[p], low[p + 1], low[p + 2 * n], low[p + 2 * n + 1]) > .5) { busy = true; continue; } } S[q] = max(0, v - d); busy = true; }
        } }
      }
      return busy;
    }

    draw() {
      const { c, N, L, image, edge, cm, pad, wide } = this, m = 8 << L, ease = v => v * v * (3 - 2 * v), view = new Uint32Array(image.data.buffer), x = this.x * N, y = this.y * N, ink = this.keys ? RED : INK; c.clearRect(0, 0, this.W, N + 2 * pad); c.lineJoin = 'round';
      for (let e = 0; e < 2; e++) {
        const S = this.state[e], X = this.X[e]; let a = this.tones[0];
        for (let l = 0; l < L; l++) {                                        // the colour of every smallest cell, on its way from a large cell to its part
          const n = 8 << l, s = S[l], b = this.tones[l + 1], o = this.mixed[l + 1];
          for (let j = 0, q = 0; j < 2 * n; j++) for (let i = 0; i < 2 * n; i++, q += 3) { const p = (j >> 1) * n + (i >> 1), k = ease(s[p]), t = 3 * p; o[q] = a[t] + (b[q] - a[t]) * k; o[q + 1] = a[t + 1] + (b[q + 1] - a[t + 1]) * k; o[q + 2] = a[t + 2] + (b[q + 2] - a[t + 2]) * k; }
          a = o;
        }
        for (let k = 0, q = 0; k < m * m; k++, q += 3) view[k] = 0xff000000 | a[q + 2] << 16 | a[q + 1] << 8 | a[q];
        this.s.putImageData(image, 0, 0); c.save(); c.translate(X, pad); c.save(); c.beginPath(); c.rect(0, 0, N, N); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(this.small, 0, 0, N, N);

        const seam = l => { c.fillStyle = `rgba(32,24,168,${SEAM[l] * clamp(N / (8 << l) / 12, .5)})`; return max(1, round((l ? .02 : .028) * cm)); };
        { const w = seam(0), E = edge[0]; for (let i = 1; i < 8; i++) { c.fillRect(E[i] - (w >> 1), 0, w, N); c.fillRect(0, E[i] - (w >> 1), N, w); } }
        for (let l = 0; l < L; l++) {                                        // a cut starts in the middle of a cell and runs to its edges
          const n = 8 << l, s = S[l], E = edge[l], M = edge[l + 1], w = seam(l + 1), h = w >> 1;
          for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) if (s[q]) { const k = ease(s[q]), mx = M[2 * i + 1], my = M[2 * j + 1], x0 = round(mix(mx, E[i], k)), y0 = round(mix(my, E[j], k)); c.fillRect(mx - h, y0, w, round(mix(my, E[j + 1], k)) - y0); c.fillRect(x0, my - h, round(mix(mx, E[i + 1], k)) - x0, w); }
        }

        const R = SHARP[e] * this.wide * N * this.open; if (R > 1) { c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = this.pic; c.fill(); c.lineWidth = max(3, .1 * cm); c.strokeStyle = WHITE; c.stroke(); c.lineWidth = max(1.2, .036 * cm); c.strokeStyle = ink; c.stroke(); }
        c.restore();

        c.beginPath(); for (const [low, flip] of [[0, 0], [1, 0], [0, 1], [1, 1]]) MARK.forEach(([a, b], i) => { let u = (flip ? y : x) + a * wide * cm, v = b * cm; if (low) v = N - v; if (flip) [u, v] = [v, u]; i ? c.lineTo(u, v) : c.moveTo(u, v); if (i === 2) c.closePath(); });
        c.fillStyle = ORANGE; c.fill(); c.lineWidth = max(1, .034 * cm); c.strokeStyle = INK; c.stroke(); c.restore();      // on the rulers, marks follow the gaze
      }
    }


    /* one frame: the eye jumps, a little too far, and comes back */
    frame(now) {
      this.raf = 0; const dt = this.t ? min(.05, (now - this.t) / 1000) : 0; this.t = now;
      if (this.tones) {
        if (!this.open && getComputedStyle(this.el).opacity < .9) return this.wake(); const grow = this.open < 1; if (grow) this.open = min(1, this.open + dt / .6);
        if (this.hold > 0) { this.hold -= dt; this.rest = 0; } else if (!held && (this.rest -= dt) < 0) { this.place = (this.place + 1) % PLACES.length; this.to = PLACES[this.place]; this.rest = 1.7; }
        const ox = this.x, oy = this.y; for (let i = ceil(dt / .004), h = dt / i; i > 0; i--) { this.vx += ((this.to[0] - this.x) * 784 - this.vx * 40) * h; this.vy += ((this.to[1] - this.y) * 784 - this.vy * 40) * h; this.x += this.vx * h; this.y += this.vy * h; }
        const moved = hypot(this.x - ox, this.y - oy) * this.N > .02; if (this.split(dt) || moved || grow || this.stale) { this.stale = false; this.draw(); }
      }
      this.wake();
    }
    wake() { if (this.on && !document.hidden && !still.matches) this.raf ||= requestAnimationFrame(t => this.frame(t)); else this.t = 0; }
  }


  /* ---------- Where and when ---------- */

  const known = new Map(), get = e => known.get(e.target);
  const sizes = new ResizeObserver(es => { for (const e of es) get(e)?.measure(); });
  const close = new IntersectionObserver(es => { for (const e of es) { const f = get(e); if (f && (f.near = e.isIntersecting) && f.size && f.N !== f.size && !f.stop) f.prepare(); } }, { rootMargin: '80% 0px' });
  const seen = new IntersectionObserver(es => { for (const e of es) { const f = get(e); if (f) { f.on = e.isIntersecting; f.wake(); } } });
  const all = f => () => { for (const v of known.values()) f(v); };
  document.addEventListener('visibilitychange', all(f => f.wake())); still.addEventListener('change', all(f => { f.settle(); f.wake(); })); addEventListener('resize', all(f => f.measure())); addEventListener('beforeprint', all(f => f.now()));
  (function watch() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { all(f => f.measure())(); watch(); }, { once: true }); })();      // the window moves to another screen

  window.Fovea = {
    mount(el) { if (!known.has(el)) { known.set(el, new Figure(el)); for (const o of [sizes, close, seen]) o.observe(el); } return known.get(el); },
    picture(size) { const job = paint(size); let s; while (!(s = job.next()).done); return s.value; },
  };
})();
