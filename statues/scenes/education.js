// Education: the oldest computer. The wheels of the Antikythera mechanism, every one turning in its true ratio; the scroll is the crank.
const RAD = Math.PI / 180, mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const M = .05, MB = 6.5 / (111.5 + .4 * Math.cos(Math.PI / 6) * Math.PI), RIM = 223 * MB / 2   // diameter for each tooth: of the small wheels, and of the great one and those that touch it. 1 unit is 1 cm
// Every wheel: its part, its teeth, its layer behind the great wheel, and either the wheel whose arbor it shares (on) or the wheel that turns it, and in which direction it lies from there (by, at)
const TRAIN = [
  { id: 'b1', part: 'b1', n: 223, m: MB, layer: 0 },
  { id: 'b2', part: 'w64', n: 64, layer: 1, on: 'b1', light: .3 },
  { id: 'c1', part: 'w38', n: 38, layer: 1, by: 'b2', at: 76.5 },
  { id: 'l1', part: 'w38', n: 38, layer: 1, by: 'b2', at: 319 },
  { id: 'c2', part: 'w48', n: 48, layer: 2, on: 'c1' },
  { id: 'd1', part: 'w24', n: 24, layer: 2, by: 'c2', at: 209 },
  { id: 'l2', part: 'w53', n: 53, layer: 2, on: 'l1' },
  { id: 'm1', part: 'w96', n: 96, layer: 2, by: 'l2', at: 199 },
  { id: 'd2', part: 'w127', n: 127, layer: 3, on: 'd1', light: .15 },
  { id: 'e2', part: 'w32', n: 32, layer: 3, by: 'd2', at: 215 },
  { id: 'm2', part: 'w15', n: 15, layer: 3, on: 'm1' },
  { id: 'n1', part: 'w53', n: 53, layer: 3, by: 'm2', at: 330 },
  { id: 'n2', part: 'w15', n: 15, layer: 4, on: 'n1' },
  { id: 'p1', part: 'w60', n: 60, layer: 4, by: 'n2', at: 170 },
  { id: 'p2', part: 'w12', n: 12, layer: 5, on: 'p1' },
  { id: 'o1', part: 'w60', n: 60, layer: 5, by: 'p2', at: 110 },
]
const by = Object.fromEntries(TRAIN.map(w => [w.id, w]))
for (const w of TRAIN) { w.r = w.n * (w.m || M) / 2; const p = by[w.by || w.on]
  if (!p) { w.x = w.y = 0; w.ratio = 1; w.turn = 0 } else if (w.on) { w.x = p.x; w.y = p.y; w.ratio = p.ratio; w.turn = p.turn }
  else { const f = w.at * RAD, d = p.r + w.r; w.x = p.x + d * Math.cos(f); w.y = p.y + d * Math.sin(f); w.ratio = -p.ratio * p.n / w.n; w.turn = f + Math.PI - Math.PI / w.n + (f - p.turn) * p.n / w.n } }   // the teeth of one stand in the gaps of the other
// a turn about z, a size and a place, as the engine's matrix
const place = (x, y, z, a, sx = 1, sy = sx, sz = 1) => { const c = Math.cos(a), s = Math.sin(a); return [c * sx, s * sx, 0, 0, -s * sy, c * sy, 0, 0, 0, 0, sz, 0, x, y, z, 1] }

// The camera and the machine at chosen moments of the scroll; between them everything moves on smooth lines that never overshoot.
// az, el, D: from where the camera looks at the point (x, y, z), in degrees and centimetres. X, Y: where that point stands on the screen, from the right and from the lower edge; size and place grow with one unit, which is the height of a wide window. open: 0 shut, 1 all layers apart. first: the gap behind the great wheel
//  t      az    el    D      x      y      z      X       Y       open   first
const WIDE = [
  [ -.35,  -30,  -12,  13.2,  0,     0,     0,     .43,    .28,    0,     4 ],
  [ 0,     -25,  -12,  13.2,  0,     0,     0,     .43,    .28,    0,     4 ],
  [ .25,   -33,  -12,  13.5,  0,     0,     0,     .43,    .305,   .12,   4 ],
  [ .5,    -44,  -12,  14.3,  0,     0,     0,     .41,    .35,    .5,    4 ],
  [ .75,   -54,  -12,  14.3,  0,     0,     0,     .36,    .415,   .86,   4 ],
  [ 1,     -62,  -12,  14.3,  0,     0,     0,     .32,    .43,    1,     4.4 ],
  [ 1.1,   -74,  -8,   12.5,  0,     .3,    -2.2,  .6,     .45,    1,     5.6 ],
  [ 1.2,   -86,  -3,   8.5,   .5,    .9,    -4.2,  .86,    .48,    1,     8 ],
  [ 1.28,  -90,  0,    5,     3,     1.2,   -4.9,  1,      .5,     1,     9 ],
  [ 1.35,  -90,  0,    2.2,   4.4,   1.3,   -4.9,  1,      .5,     1,     9.2 ],
], TALL = [   // the camera climbs and looks down along the axle, so that the layers rise one above the other
  [ -.35,  -30,  -12,  13.2,  0,     0,     0,     .22,    .58,    0,     4 ],
  [ 0,     -25,  -12,  13.2,  0,     0,     0,     .22,    .58,    0,     4 ],
  [ .25,   -27,  2,    13.5,  0,     0,     0,     .24,    .5,     .12,   4 ],
  [ .5,    -24,  22,   14,    0,     0,     0,     .26,    .42,    .5,    4 ],
  [ .75,   -20,  40,   14.3,  0,     0,     0,     .28,    .34,    .86,   4 ],
  [ 1,     -16,  52,   14.3,  0,     0,     0,     .3,     .28,    1,     4.4 ],
  [ 1.11,  -12,  62,   12,    -.6,   0,     -1.8,  .34,    .36,    1,     5.6 ],
  [ 1.22,  -6,   76,   9,     -1.4,  -1,    -4,    .44,    .48,    1,     8 ],
  [ 1.31,  -3,   82,   5,     -1.8,  -5,    -4.6,  .476,   .8,     1,     9 ],
  [ 1.35,  -2,   84,   2,     -2,    -10,   -4.6,  .476,   1,      1,     9.2 ],
]
const FOV = .66, TIGHT = .4, PINION = { wide: 178, tall: 118 }, SINK = { wide: .1, tall: .35 }, SHRINK = { wide: .6, tall: .5 }, FAR = { wide: 12.7, tall: 9.8 }, TILT = [3.5, 2.5]   // SINK and SHRINK: how far the picture may go down, and get smaller, to leave the words alone. FAR: from how far away it rolls in. TILT: how many degrees it leans towards the mouse
function curve(K, t) {   // a smooth line through the rows of a table, without overshooting (Fritsch and Carlson)
  const n = K.length - 1; if (t <= K[0][0]) return K[0].slice(1); if (t >= K[n][0]) return K[n].slice(1); let i = 0; while (t > K[i + 1][0]) i++
  const h = j => K[j + 1][0] - K[j][0], u = (t - K[i][0]) / h(i), u2 = u * u, u3 = u2 * u
  return K[0].slice(1).map((_, c) => { c++; const d = j => (K[j + 1][c] - K[j][c]) / h(j), m = j => { if (j === 0) return d(0); if (j === n) return d(n - 1); const a = d(j - 1), b = d(j); if (a * b <= 0) return 0; const p = 2 * h(j) + h(j - 1), q = h(j) + 2 * h(j - 1); return (p + q) / (p / a + q / b) }
    return (2 * u3 - 3 * u2 + 1) * K[i][c] + (u3 - 2 * u2 + u) * h(i) * m(i) + (3 * u2 - 2 * u3) * K[i + 1][c] + (u3 - u2) * h(i) * m(i + 1) })
}
const crank = t => { const a = -.2, b = .12, u = clamp((t - a) / (b - a)), w = b - a; return t >= b ? t - (a + b) / 2 : w * (u * u * u - u * u * u * u / 2) }   // starts softly while the wheel still rolls in, then runs evenly
const layerAt = (q, open, first) => q === 0 ? 0 : -mix(q * TIGHT, first + (q - 1) * 2.5, open)

function camera(k, asp, [unit, down], tilt = [0, 0]) {   // k: one row of the table
  const a = (k.az + tilt[0]) * RAD, b = (k.el + tilt[1]) * RAD, at = [k.x, k.y, k.z]
  return { at, eye: [k.x + k.D * Math.sin(a) * Math.cos(b), k.y + k.D * Math.sin(b), k.z + k.D * Math.cos(a) * Math.cos(b)], fov: 2 * Math.atan(Math.tan(FOV / 2) / unit), shift: [1 - 2 * k.X * unit / asp, 2 * (k.Y - down) * unit - 1] }
}
const row = (K, t) => { const [az, el, D, x, y, z, X, Y, open, first] = curve(K, t); return { az, el, D, x, y, z, X, Y, open, first } }
function onScreen(c, asp) {   // gives the place of a point as parts of the width and the height
  const d = c.at.map((v, i) => v - c.eye[i]), l = Math.hypot(...d), f = d.map(v => v / l), up = [0, 1, 0], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  let r = x(f, up); const n = Math.hypot(...r); r = r.map(v => v / n); const u = x(r, f), k = .5 / Math.tan(c.fov / 2); return p => { const q = p.map((v, i) => v - c.eye[i]), z = Math.max(dot(q, f), .1); return [.5 + c.shift[0] / 2 + dot(q, r) * k / z / asp, .5 - c.shift[1] / 2 - dot(q, u) * k / z] }
}
function fit(K, asp, clear, pin, way) {   // how large, and how low, the picture may stand so that no wheel touches the block of words, from the first moment to the last and wherever the mouse is
  const X = clear.right + .01, Y = clear.bottom + .025, most = asp < 1 ? asp * 1.05 : 1, size = q => [most * (1 - SHRINK[way] * q), SINK[way] * q], free = q => [0, .25, .5, .75, 1].every(t => [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]].every(([mx, my]) => { const k = row(K, t), to = onScreen(camera(k, asp, size(q), [TILT[0] * mx, TILT[1] * my]), asp)
    return [...TRAIN.map(w => [w.x, w.y, layerAt(w.layer, k.open, k.first), w.r + .1]), [pin.x, pin.y, 0, pin.r + .1]].every(([x, y, z, r]) => { for (let i = 0; i < 24; i++) { const p = to([x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12), z]); if (p[0] < X && p[1] < Y) return false } return true }) }))
  let lo = 0, hi = 1; if (free(0)) return size(0); for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (free(m)) hi = m; else lo = m } return size(hi)
}

export function scene(st, meta, colors) {
  const P = meta.edu, lists = {}; let known = '', unit = [1, 0]
  // t: the scroll, asp: width / height of the screen. o.clear: { right, bottom } of the block of words, as parts of the screen; o.pointer: [x, y] of the mouse from 0 to 1, smoothed, or null; o.time: seconds, lets the machine run on very slowly by itself
  return (t, asp, o = {}) => {
    const tall = asp < 1, way = tall ? 'tall' : 'wide', K = tall ? TALL : WIDE, f = PINION[way] * RAD, d1 = by.b1.r + 15 * MB / 2, first = { x: d1 * Math.cos(f), y: d1 * Math.sin(f), r: 15 * MB / 2, turn: f + Math.PI - Math.PI / 15 + f * 223 / 15 }
    const clear = o.clear || (tall ? { right: 1, bottom: .34 } : { right: .36, bottom: .47 }), id = [asp, clear.right, clear.bottom, tall].join(); if (id !== known) { known = id; unit = fit(K, asp, clear, first, way) }
    const k = row(K, t), mouse = o.pointer ? [(o.pointer[0] - .5) * 2, (o.pointer[1] - .5) * 2] : [0, 0], cam = camera(k, asp, unit, [-TILT[0] * mouse[0], TILT[1] * mouse[1]])
    const th = (crank(t) * 50 + (o.time || 0) * .35) * RAD, z = q => layerAt(q, k.open, k.first), stub = mix(.13, .4, k.open)
    // it rolls in on its teeth, from the lower right: the whole shut machine turns by exactly as much as it moves
    const s = FAR[way] * Math.pow(clamp(-t / .35), 2), cr = Math.cos(-s / RIM), sr = Math.sin(-s / RIM), sx = s * .978, sy = -s * .208
    for (const n in lists) lists[n].length = 0
    const put = (n, m, amber = 0, light = 0) => { if (s > 0) { for (let i = 0; i < 16; i += 4) { const x = m[i], y = m[i + 1]; m[i] = cr * x - sr * y; m[i + 1] = sr * x + cr * y } m[12] += sx; m[13] += sy } (lists[n] ||= []).push(...m, 1, light, 0, amber) }
    const arbor = (x, y, z0, z1, r, a, part = 'rod') => { put(part, place(x, y, z0, a, r, r, z1 - z0)); put('tip', place(x, y, z1, a, r, r, r * 1.2)) }
    for (const w of TRAIN) put(w.part, place(w.x, w.y, z(w.layer), w.turn + th * w.ratio), 0, w.light || 0)
    const spin = id => by[id].turn + th * by[id].ratio, zd = mix(.76, 4, k.open), ze = mix(.56, 1.9, k.open), zf = ze + .36, zh = mix(1.38, 4.5, k.open)
    for (const [id, a, b, r = .1] of [['c1', 2, 1], ['l1', 2, 1], ['d1', 3, 2], ['m1', 3, 2], ['e2', 3, 3], ['n1', 4, 3, .09], ['p1', 5, 4, .09], ['o1', 5, 5]]) arbor(by[id].x, by[id].y, z(a) - stub, z(b) + stub, r, spin(id))
    arbor(0, 0, z(1) - .5, zh + .3, .2, spin('b1'), 'bar')
    // the smallest wheel, the one that drives all the others
    const a0 = first.turn - th * 223 / 15; put('first', place(first.x, first.y, 0, a0), 1); put('bar', place(first.x, first.y, -.5, a0, .086, .086, .45), 0, -.6)
    // in front of the great wheel: two pairs of 50 teeth, carried round by its arm. The pin of one runs in the slot of the other, whose axis lies a little aside, so the moon hand goes now faster, now slower, as the moon does
    const fast = 13.37 * th, d = 50 * M, H = [d * Math.cos(th), d * Math.sin(th)], e = .11, lean = th + Math.acos(-e / 2 / d), G = [H[0] + e * Math.cos(lean), H[1] + e * Math.sin(lean)], half = Math.PI / 50
    const a1 = th + Math.PI - half + (th - fast), pin = [H[0] + .68 * Math.cos(a1), H[1] + .68 * Math.sin(a1)], a2 = Math.atan2(pin[1] - G[1], pin[0] - G[0]), b = Math.atan2(G[1], G[0]), a3 = b - half + (b + Math.PI - a2)
    put('w50', place(0, 0, ze, fast)); put('pin', place(...H, ze, a1), 0, .2); put('slot', place(...G, zf, a2), 0, .4); put('w50', place(0, 0, zf, a3), 0, .3)
    put('rod', place(...H, .1, 0, .1, .1, zf - .2)); arbor(...G, zf - .11, zf + .2, .09, a2)
    put('dial', place(0, 0, zd, th), 0, .6); put('ticks', place(0, 0, zd, th)); put('moon', place(0, 0, zh, a3 + 2.2)); put('sun', place(0, 0, zh - .12, .9 + th))
    // the crown wheel stands at right angles to the great one; its own z axis points at the middle. When the machine opens it slides out along that axis
    { const f = 60 * RAD, c = Math.cos(f), s = Math.sin(f), R = 24 * MB, d = RIM + .5 + 30 * k.open, a = (f - th) * 223 / 48, ca = Math.cos(a), sa = Math.sin(a), Z = [-c, -s, 0], X = [-s, c, 0], Y = [0, 0, -1], r = .13
      put('crown', [...X.map((x, i) => x * ca + Y[i] * sa), 0, ...X.map((x, i) => -x * sa + Y[i] * ca), 0, ...Z, 0, c * d, s * d, R, 1]); put('rod', [...X.map(x => x * r), 0, ...Y.map(x => x * r), 0, ...Z.map(x => x * 2.6), 0, c * (d + 2.6), s * (d + 2.6), R, 1]) }
    const show = []; for (const n in lists) { const m = P['edu_' + n]; if (m.many?.length !== lists[n].length) m.many = new Float32Array(lists[n]); else m.many.set(lists[n]); m.moved = true; show.push(m.name) }
    return { colors, ...cam, paper: .27, crisp: 1.2, gain: 1.1, worn: 0, show, key: [-.5, .8, .3], rim: [1, .1, .3], bronze: [.25, .5, 2.3, .28], sheen: [.12, .5, .5, .65], mix: [.18, .035, .1, .05], tone: [1.5, 1, 1], quiet: .04, rest: .05, mid: [sx, sy, z(5) / 2 + zd / 2], reach: mix(7, 10, k.open) + .4 * Math.max(k.first - 4.4, 0), soft: .0015, near: .1, far: 100 }
  }
}
