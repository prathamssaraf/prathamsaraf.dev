// POI Deck: the Colosseum. Its 240 arches are 240 eyes. Traffic runs round the building on a ring road, and one car is amber: the dangerous one.
// The arches that look at it light up, and as it drives round the building the light follows it from arch to arch.
//
//   const poi = scene(st, meta, colors)            once; meta.colosseum = st.add(await loadMesh('data/colosseum.bin'))
//   st.draw(poi(t, width / height, o))             every frame; t: -.35 (empty paper), 0 to 1 (with the words), 1.35 (empty paper)
//   o.clear = { right, bottom }: the edge of the words, as parts of the screen. o.pointer = [x, y], already smoothed, 0 to 1, or null: the arches near it glow; a third number, 0 to 1, is the strength of that glow. o.time: seconds, the other cars creep on
const D = Math.PI / 180, A = 93.4, B = 77.4, BAYS = 80, BAY = 6.722023, M = (A * A - B * B) / (A * A + B * B)   // the oval of the outer wall's face, 80 bays
const FIRST = 5, LAST = 36, RING = -6.9, ROAD = [3.7, 10.1], LANES = [5.3, 8.4]                                  // the outer wall stands from bay 5 to bay 36; the second ring lies 6.9 m behind its face; the road, in metres from the wall
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10) }
const dir = (az, el) => [Math.cos(az * D) * Math.cos(el * D), Math.sin(el * D), Math.sin(az * D) * Math.cos(el * D)], least = a => a.reduce((x, y) => Math.min(x, y), 1e9), most = a => a.reduce((x, y) => Math.max(x, y), -1e9)

// a place given in bays along the oval and metres outwards from the wall's face -> x, z, the way outwards, also in degrees
export function on(s, out = 0) {
  const g = s / BAYS * 2 * Math.PI; let a = g; for (let i = 0; i < 7; i++) a = g + .2512 * M * Math.sin(2 * a) + .0157 * M * M * Math.sin(4 * a)
  const c = Math.cos(a), k = Math.sin(a), q = Math.hypot(B * c, A * k), nx = B * c / q, nz = A * k / q; return { x: A * c + out * nx, z: B * k + out * nz, nx, nz, away: (Math.atan2(nz, nx) / D + 360) % 360 }
}
// a smooth curve through all the numbers that never swings past them, flat at both ends
function curve(ts, vs) {
  const n = ts.length, h = ts.slice(1).map((t, i) => t - ts[i]), d = h.map((x, i) => (vs[i + 1] - vs[i]) / x), m = vs.map((_, i) => { if (!i || i === n - 1 || d[i - 1] * d[i] <= 0) return 0; const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; return (a + b) / (a / d[i - 1] + b / d[i]) })
  return t => { if (t <= ts[0]) return vs[0]; if (t >= ts[n - 1]) return vs[n - 1]; let i = 0; while (t > ts[i + 1]) i++; const u = (t - ts[i]) / h[i], v = 1 - u; return vs[i] * (1 + 2 * u) * v * v + m[i] * h[i] * u * v * v + vs[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h[i] * u * u * v }
}

// The camera's stations. low: it stands s bays along the wall, out metres from it, and looks along the wall, turned towards it by yaw degrees. high: it circles round the middle of the building.
// How a station is framed: empty: turned away until the building is just off the paper; edge: the wall ends this far right of the words (or, on upright screens, at this part of the width); left, foot: the same for the whole building, and its lowest point; fit: all of it, as large as the words allow
const low = (t, s, out, y, yaw, pitch, fov, o) => { const p = on(s, out); return { t, az: (Math.atan2(p.z, p.x) / D + 360) % 360, far: Math.hypot(p.x, p.z), y, turn: p.away + 90 + yaw, pitch, fov, ...o } }
const high = (t, az, el, dist, up, o) => ({ t, az, far: dist * Math.cos(el * D), y: up + dist * Math.sin(el * D), turn: az + 180, pitch: -el, fov: .5, ...o })
const WIDE = { car: [22.5, 28.2, 36.4, 42.2, 45.6, 47.4, 51], keys: [
  low(-.35, 19.5, 27, 2.2, 0, 12, 1.02, { empty: 1 }), low(0, 25.2, 15.8, 2.1, 27, 18, 1.02, { edge: .09 }), low(.13, 27.8, 14.8, 2.4, 30, 18.5, 1.02, { edge: .09 }), low(.22, 29.9, 15.2, 3.6, 32, 17, 1, { edge: .09 }),
  { t: .355, az: 147, far: 128, y: 17, turn: 295, pitch: 8, fov: .92, left: .12, foot: .97 }, { t: .49, az: 157, far: 158, y: 50, turn: 318, pitch: -7, fov: .8, left: .05, foot: .97 }, { t: .63, az: 167, far: 182, y: 84, turn: 340, pitch: -19, fov: .72, left: .03, foot: .96 },
  high(.82, 177.5, 27, 222, 6, { fit: 1 }), high(1, 182.5, 27, 216, 6, { fit: 1 }), { t: 1.11, az: 185, far: 160, y: 92, turn: 366, pitch: -22, fov: .72, sx: .2 }, { t: 1.21, az: 188, far: 104, y: 76, turn: 369, pitch: -11, fov: .86, sx: .1 }, { t: 1.295, az: 192, far: 62, y: 78, turn: 371, pitch: 13, fov: .9 }, { t: 1.35, az: 198, far: 30, y: 82, turn: 372, pitch: 44, fov: .9 }] }
const TALL = { car: [23, 28.2, 36.2, 42.4, 45.6, 47.4, 51], keys: [
  low(-.35, 18, 50, 3, 0, 9, 1, { empty: 1 }), low(0, 23, 46, 3, 46, 9, 1, { edge: .3 }), low(.13, 25.6, 44, 3.4, 48, 9, 1, { edge: .28 }), low(.22, 28, 44, 5, 50, 9, 1, { edge: .26 }),
  { t: .385, az: 148, far: 158, y: 26, turn: 316, pitch: 0, fov: .95, left: .1, foot: .95 }, { t: .515, az: 157, far: 190, y: 74, turn: 328, pitch: -14, fov: .95, left: .03, foot: .95 }, { t: .655, az: 167, far: 224, y: 132, turn: 343, pitch: -26, fov: .95, left: .02, foot: .95 },
  high(.82, 177, 37, 300, 6, { fit: 1 }), high(1, 182, 37, 294, 6, { fit: 1 }), { t: 1.125, az: 185, far: 190, y: 146, turn: 365, pitch: -28, fov: .95, sy: -.2 }, { t: 1.235, az: 188, far: 120, y: 108, turn: 368, pitch: -8, fov: .95, sy: -.1 }, { t: 1.31, az: 191, far: 78, y: 96, turn: 370, pitch: 16, fov: .95 }, { t: 1.35, az: 196, far: 40, y: 92, turn: 371, pitch: 44, fov: .95 }] }
const KEYS = ['az', 'far', 'y', 'turn', 'pitch', 'fov', 'sx', 'sy'], STOPS = [-.35, 0, .25, .5, .82, 1, 1.35]   // STOPS: when the amber car is at the bays listed under car
const place = k => { const a = k.turn * D, b = k.pitch * D; return { eye: [k.far * Math.cos(k.az * D), k.y, k.far * Math.sin(k.az * D)], f: dir(k.turn, k.pitch), r: [-Math.sin(a), 0, Math.cos(a)], u: [-Math.cos(a) * Math.sin(b), Math.cos(b), -Math.sin(a) * Math.sin(b)] } }
// where a point lands: sideways and upwards for a lens of length 1, and its distance
const seen = (c, x, y, z) => { const a = x - c.eye[0], b = y - c.eye[1], d = z - c.eye[2], w = a * c.f[0] + b * c.f[1] + d * c.f[2]; return [(a * c.r[0] + d * c.r[2]) / w, (a * c.u[0] + b * c.u[1] + d * c.u[2]) / w, w] }

// the outline of the building: the steps round it, the broken tops, the high wall, its brick ends; and the edge of the road
export const WALL = [], WHOLE = [], EDGE = []
for (let s = 0; s < BAYS; s += .25) { const p = on(s, 2), q = on(s, -6.4), w = on(s, 1.4), e = on(s, ROAD[1]), high = s >= FIRST && s <= LAST + .1; EDGE.push([e.x, 0, e.z]); WHOLE.push([p.x, 0, p.z], [q.x, 24.2, q.z]); if (high) { WHOLE.push([w.x, 48.5, w.z]); WALL.push([w.x, 48.5, w.z]) } if (s > FIRST - 2 && s < LAST + 3) WALL.push([p.x, 0, p.z]) }
for (const [s, y] of [[38.6, 11.2], [37.8, 23], [36.9, 34.6], [2.4, 11.2], [3.2, 23], [4.1, 34.6]]) { const w = on(s, .6); WHOLE.push([w.x, y, w.z]); WALL.push([w.x, y, w.z]) }

function framed(keys, asp, clear, tall) {   // finds the lens and the place on the screen for every station
  const out = keys.map(k => {
    k = { sx: 0, sy: 0, ...k }; const c = place(k), n = .5 / Math.tan(k.fov / 2), put = (n, x, y) => { k.fov = 2 * Math.atan(.5 / n); k.sx = 2 * x - 1; k.sy = 1 - 2 * y }, look = (P, near = 1) => P.map(p => seen(c, ...p)).filter(p => p[2] > near)
    if (k.edge && tall) { const P = look(WALL), l = least(P.map(p => p[0])); let m = 2.4, x, y; for (; m > .2; m *= .99) { x = k.edge - l * m / asp; const Q = P.filter(p => x + p[0] * m / asp < 1), t = most(Q.map(p => p[1])), b = least(Q.map(p => p[1])); y = .94 + b * m; if (y - t * m >= clear.bottom + .06) break } put(m, x, y) }
    else if (k.edge) put(n, clear.right + k.edge - least(look(WALL).map(p => p[0])) * n / asp, .5)
    if (k.left) { const P = look(WHOLE, 5), l = least(P.map(p => p[0])), b = least(P.map(p => p[1])); let m = n; while (tall && m > .2 && P.some(p => k.left + (p[0] - l) * m / asp < 1 && k.foot + (b - p[1]) * m < clear.bottom + .06)) m *= .99; put(m, (tall ? 0 : clear.right) + k.left - l * m / asp, k.foot + b * m) }
    if (k.fit) {
      const P = look(WHOLE), E = look(EDGE), l = least(P.map(p => p[0])), r = most(P.map(p => p[0])), t = most(P.map(p => p[1])), b = least(P.map(p => p[1])), low_ = least(E.map(p => p[1])), wide = most(E.map(p => p[0])), left = least(E.map(p => p[0])); let m = 3, x, y
      if (tall) { const top = clear.bottom + .04, foot = .975; m = Math.min(.96 * asp / (wide - left), (foot - top) / (t - low_)); x = .5 - (left + wide) / 2 * m / asp; y = foot - (foot - top - (t - low_) * m) * .45 + low_ * m }
      else for (; m > .2; m *= .995) { x = .985 - wide * m / asp; y = .978 + low_ * m; if (y - t * m >= .035 && !P.some(p => x + p[0] * m / asp < clear.right + .03 && y - p[1] * m < clear.bottom + .06)) break }
      put(m, x, y)
    }
    return k })
  const a = out[0], b = out[1]; a.fov = b.fov; a.sx = b.sx; a.sy = b.sy; const n = .5 / Math.tan(a.fov / 2), off = k => { const c = place(k); return [...WALL, ...EDGE].every(p => { const [x, , w] = seen(c, ...p); return w < .5 || .5 + a.sx / 2 + x * n / asp > 1.02 }) }
  a.turn = b.turn; while (!off(a) && a.turn > b.turn - 150) a.turn -= .5; return out
}

export function scene(st, meta, colors) {
  const P = meta.colosseum, names = Object.values(P).filter(m => m.name).map(m => m.name), lamps = new Float32Array(BAYS * 4); let made = '', path = null, large = 1.42   // large: how much larger than life the cars are when seen from far away
  // the eyes: the middle of every arch of the outside, and of the windows on top
  const EYES = []; for (let i = 0; i < BAYS; i++) { const wall = i >= FIRST - 2 && i < LAST + 2, p = on(i + .5, wall ? 0 : RING); for (const [k, y] of wall ? [[0, 4.4], [1, 16.6], [2, 28.2], [3, 39.8]] : [[0, 4.3], [1, 15.8]]) if (k < 3 || i >= FIRST && i < LAST && i % 2) EYES.push([i * 4 + k, p.x, y, p.z, p.nx, p.nz]) }
  function layout(asp, clear) {
    const tall = asp <= 1, r = clear?.right ?? .346, b = clear?.bottom ?? (tall ? .22 : .33), id = asp.toFixed(4) + r.toFixed(4) + b.toFixed(4); if (id === made) return; made = id; large = tall ? 1.7 : 1.42
    const plan = tall ? TALL : WIDE, keys = framed(plan.keys, asp, { right: r, bottom: b }, tall); path = Object.fromEntries(KEYS.map(n => [n, curve(keys.map(k => k.t), keys.map(k => k[n]))])); path.car = curve(STOPS, plan.car)
  }
  // The traffic, all clockwise. The amber car is driven by the scroll alone; a few keep their distance to it in its lane, the others creep on by themselves in the inner one
  const FLOW = [0, 6.1, 14.2, 19.6, 30.3, 35.1, 41.4], KEEP = [11.5, 20, 33, 47.3], turn = d => ((d % BAYS) + BAYS) % BAYS, copies = new Float32Array((1 + KEEP.length + FLOW.length) * 20)
  function traffic(amber, t, time, k) {   // k: the size of the cars
    [[amber, LANES[1], 1], ...KEEP.map(d => [amber + d, LANES[1], 0]), ...FLOW.map(d => [d + 40 + 9 * t + time * .16, LANES[0], 0])].forEach(([s, out, hot], i) => { const p = on(turn(s), out), x = -p.nz * k, z = p.nx * k; copies.set([x, 0, z, 0, 0, k, 0, 0, -z, 0, x, 0, p.x, .02, p.z, 1, 0, 0, 0, hot], i * 20) })
    for (const m of [P.poi_car, P.poi_glass]) if (m) { m.many = copies; m.moved = true }
  }
  return (t, asp, o = {}) => {
    layout(asp, o.clear); const k = Object.fromEntries(KEYS.map(n => [n, path[n](t)])), c = place(k), n = .5 / Math.tan(k.fov / 2), amber = path.car(t), go = ease(t, .16, .82), grow = ease(t, .16, .46); traffic(amber, t, o.time || 0, mix(1.06, large, go))
    // the lamps: bright next to the amber car, soon dark ahead of it, fading slowly behind it; and a softer glow under the visitor's pointer
    for (let i = 0; i < BAYS; i++) { const d = turn(i + .5 - amber + BAYS / 2) - BAYS / 2, v = d > 0 ? 1 - ease(d, mix(.4, 1, go), mix(2.3, 3, go)) : 1 - ease(-d, mix(.9, 2, go), mix(3.6, 6.5, go)); for (let j = 0; j < 4; j++) lamps[i * 4 + j] = v * (1 - .06 * j) }
    if (o.pointer) for (const [j, x, y, z, nx, nz] of EYES) { const [a, b, w] = seen(c, x, y, z), face = ((c.eye[0] - x) * nx + (c.eye[2] - z) * nz) / w; if (w < 2 || face <= 0) continue
      const size = Math.max(.055, 7.5 * n / w), dx = (.5 + k.sx / 2 - o.pointer[0]) * asp + a * n, dy = .5 - k.sy / 2 - b * n - o.pointer[1]; lamps[j] = 1 - (1 - lamps[j]) * (1 - Math.exp(-(dx * dx + dy * dy) / (size * size)) * .85 * (o.pointer[2] ?? 1) * ease(face, 0, .15)) }
    // the sun goes round with the camera, always low and from the left; the area with real shadows follows: first the stretch of wall in sight, then the whole building
    const sun = mix(168, 219, go), m = on(29.5, -2)
    return { colors, eye: c.eye, at: c.eye.map((x, i) => x + c.f[i]), fov: k.fov, shift: [k.sx, k.sy], show: t > -.35 && t < 1.35 ? names : [], near: mix(.6, 8, ease(t, .3, .8)), far: 1400, paper: .27, quiet: .1, rest: .16, crisp: 1.2, gain: 1.1,
      key: dir(sun, mix(33, 30, go)), rim: [0, 1, 0], fill: [...dir(sun - 85, 14), .3], mix: [1.35, .2, 0, 0], tone: [1.5, .75, 1], mid: [mix(m.x, 0, grow), mix(20, 8, grow), mix(m.z, 0, grow)], reach: [mix(46, 106, grow), mix(35, 82, grow)], soft: .0007, floor: [.262, .1, 300, 420],
      ruin: { oval: [A, B, BAYS, BAY], lamps, stone: [1, 1, .3, 1], vault: [mix(2.1, 3, go), .1, .75], lift: [.04, .0005], road: [...ROAD, .16, .55] } }
  }
}
