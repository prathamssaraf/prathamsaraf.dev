// Hewlett Packard Enterprise: a data centre as a Greek hall. hall(t, asp, meta.hall, colors) places every copy and returns the view for st.draw().
// t: 0 to 1, how far the reader has scrolled. asp: width / height of the screen. o: anything below may be overridden, for tests.
// On a page, pass { words: corners(block) } as o: on small screens the picture then keeps clear of the text. Measure once per resize, while the words are at rest and not sliding.
// The damaged column stands at the origin. Its row and the rows behind it run away from the reader (towards -z) and into the hall (+x); the reader walks along them, outside the hall.
const GAP = 4.6, ROW = 5.4, H = 4.5, TOP = 5.24, WALK = 3, ROOMS = 15   // as modelled: from column to column, from row to row, height of a column, top of the beam. bays walked, bays until the hall ends
const mix = (a, b, k) => a + (b - a) * k, clamp = (k, a = 0, b = 1) => Math.min(b, Math.max(a, k)), ease = k => k * k * (3 - 2 * k)
// per screen shape: the damaged column at the end of the walk (middle as part of the width, size in screen heights per unit); the reader (steps to the left of the row, height of the eye); horizon; lens; spacing
const LOOKS = [
  [.46, { cx: .775, s: .088, side: 3.92, eye: 1.42, vy: .838, fov: .95, gap: 4.6, row: 6.2 }],    // phone
  [.56, { cx: .79, s: .078, side: 4.55, eye: 1.42, vy: .856, fov: .95, gap: 4.6, row: 5.4 }],    // short phone, where the words take more of the height
  [.70, { cx: .775, s: .101, side: 3.96, eye: 1.42, vy: .818, fov: .94, gap: 4.5, row: 5.4 }],    // tablet, upright
  [1.22, { cx: .775, s: .189, side: 4.23, eye: 1.44, vy: .675, fov: .85, gap: 4.0, row: 5.0 }],   // desktop
  [1.85, { cx: .775, s: .189, side: 4.23, eye: 1.44, vy: .675, fov: .85, gap: 4.0, row: 5.0 }],
  [2.10, { cx: .775, s: .185, side: 4.23, eye: 1.02, vy: .768, fov: .85, gap: 4.0, row: 5.0 }]]   // phone on its side: the horizon drops below the words
export function look(asp) { let i = LOOKS.findIndex(l => l[0] >= asp); if (i < 1) return { ...LOOKS[i < 0 ? LOOKS.length - 1 : 0][1] }; const [a, A] = LOOKS[i - 1], [b, B] = LOOKS[i], k = (asp - a) / (b - a); return Object.fromEntries(Object.keys(A).map(n => [n, mix(A[n], B[n], k)])) }

// the lower right corner of every line of text inside an element, as parts of the screen: hand them to hall() as o.words
export const corners = el => { const w = document.createTreeWalker(el, 4), r = document.createRange(), out = []; while (w.nextNode()) { r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) out.push([q.right / innerWidth, (q.bottom - q.height * .15) / innerHeight]) } return out }

// where the camera looks: along the row, and on the way out (t from 1 to 1.35, k from 0 to 1) away from it and up into the empty sky
const aim = (e, k) => { const u = k * k * (1.7 - .7 * k), yaw = -.62 * u, up = 1.02 * u; return [e[0] + 10 * Math.sin(yaw) * Math.cos(up), e[1] + 10 * Math.sin(up), e[2] - 10 * Math.cos(yaw) * Math.cos(up)] }
// The porch of the maidens (src/porch_parts.py) stands at the head of the front row: a platform one bay deep, four women between two square pillars, and the roof they carry. Behind its far pillar the columns begin
const STEP = 2.55, LAST = 1.9, DEEP = 3.1, SILL = .62, MAIDS = 4, POST = 3.2   // as modelled: from one woman to the next, from the last one to the pillar, from the front of the porch to its back, height of the platform, how many. From the nearest column to the pillar
const NEAR = 8.4, FAR = 15   // up to where a woman is drawn in full, and from where the smallest copy will do
const POSES = [[-1, 0], [-1, .07], [1, -.05], [1, .03]]   // as in Athens the right half are mirror images of the left half: the first two stand on the leg that is nearer to the reader, the others on the other one. And each is turned a little her own way
// the first resting place, per screen shape, as a picture: the first woman (middle as part of the width, height with all she carries as part of the screen's height), the point where the row meets the horizon; how far the reader turns to the women (degrees), lens, height of his eye.
// Then the way: how far to the left of the row the door is, how much closer than on a straight way he passes the women; and the sun there (from where, how high)
const PLACES = [
  [.46, { x: .838, tall: .355, vx: -.23, vy: .93, turn: 30, lens: .56, eye: .95, door: 3.2, near: 0, az: 116, sun: 28 }],     // phone
  [.56, { x: .826, tall: .322, vx: -.225, vy: .93, turn: 30, lens: .58, eye: .95, door: 3.2, near: 0, az: 116, sun: 28 }],
  [.75, { x: .84, tall: .50, vx: 0, vy: .88, turn: 30, lens: .70, eye: .95, door: 3.4, near: .3, az: 116, sun: 28 }],     // tablet, upright
  [1.22, { x: .87, tall: .62, vx: .10, vy: .86, turn: 30, lens: .95, eye: .95, door: 3.6, near: 1.1, az: 116, sun: 28 }],
  [1.60, { x: .89, tall: .74, vx: .17, vy: .842, turn: 30, lens: 1.20, eye: .95, door: 3.6, near: 1.1, az: 116, sun: 28 }],     // laptop
  [2.00, { x: .907, tall: .802, vx: .215, vy: .842, turn: 30, lens: 1.316, eye: .95, door: 3.6, near: 1.1, az: 116, sun: 28 }],     // desktop
  [2.16, { x: .90, tall: .74, vx: .36, vy: .90, turn: 30, lens: 1.04, eye: .95, door: 3.6, near: 1, az: 116, sun: 28 }]]     // phone on its side
const TALL = H - SILL, CROWN = [.61, 5.5]     // a woman with her capital; the uppermost edge of her roof: how far it stands out, how high it is
function place(asp, words = [], own) {      // where the reader stands for that picture. Where the roof would come too near to the words, it is made smaller bit by bit
  const Q = { ...between(PLACES, asp), ...own }, c = Math.cos(Q.turn * Math.PI / 180), s = Math.sin(Q.turn * Math.PI / 180), side = () => c * TALL * (Q.x - Q.vx) * asp / Q.tall
  const steep = () => c * Math.max((CROWN[1] - Q.eye) / (side() - CROWN[0]), (TOP - Q.eye) / (side() - .51)), tight = () => words.some(([x, y]) => x > Q.vx && Q.vy - (x - Q.vx) * asp * steep() < y + .035)
  for (let i = 0; i < 60 && tight(); i++) { Q.tall *= .985; Q.lens *= .985; Q.x = Math.min(Q.x + .002, 1 - .19 * Q.tall / asp); Q.vy = Math.min(Q.vy + .002, .972 - (Q.eye - SILL) * Q.tall / TALL) }
  Q.side = side(); Q.ahead = (TALL * Q.lens / Q.tall - Q.side * s) / c; return Q
}
const FIRST = .25, SECOND = .8, WORDS = [.14, .42]   // the resting places on this scene's clock; when the words of the first one come and leave (data-at in index.html)
const part = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * k * (k * (6 * k - 15) + 10) }   // from 0 to 1 while t goes from a to b, without a jolt at either end
const way = (t, a, b) => { const k = clamp((t - a) / (b - a)); return (b - a) * k ** 4 * (k * (k - 3) + 2.5) + Math.max(0, t - b) }   // how far one has come by t who sets off at a and reaches the speed 1 at b
const between = (rows, asp) => { let i = rows.findIndex(l => l[0] >= asp); if (i < 1) return { ...rows[i < 0 ? rows.length - 1 : 0][1] }; const [a, A] = rows[i - 1], [b, B] = rows[i], k = (asp - a) / (b - a); return Object.fromEntries(Object.keys(A).map(n => [n, mix(A[n], B[n], k)])) }

export function hall(t, asp, m, colors, o = {}) {
  const P = { ...look(asp), over: 19, deep: 30, az: 115, sun: 18.5, edge: -.8, far: .8, dusk: 1, ...o }, Q = place(asp, o.first || o.words, o.place), leave = clamp((t - 1) / .35), k01 = clamp(t, -1) + .3 * leave * leave, glow = ease(clamp(t)), back = Math.ceil(Math.max(0, -k01) * WALK)
  // where a small screen leaves the words little room, the picture gives way bit by bit, towards its lower right corner, until the beam passes below every line of text
  const climb = (TOP - P.eye) / (P.side - .51), tight = () => (P.words || []).some(([x, y]) => { const right = (x - P.cx) * asp + P.side * P.s; return right > 0 && P.vy - right * climb < y + .04 })
  for (let i = 0; i < 60 && tight(); i++) { P.s *= .985; P.cx = Math.min(P.cx + .003, .84); P.vy = Math.min(P.vy + .003, .975 - P.eye * P.s) }
  const lens2 = .5 / Math.tan(P.fov / 2), dist = lens2 / P.s, vx2 = P.cx - P.side * P.s / asp
  P.gap = Math.max(P.gap, dist - (P.side - .68) * lens2 / asp / (1.01 - vx2))   // wide enough apart for the column before the damaged one to be out of the picture at the end of the walk
  // the way: out of the door close to the row, then to the left with a turn towards the women, up to the first resting place; on past them, one after the other, and along the columns to the second one
  const post = Math.max(P.gap + POST, dist + (1 - SECOND) * WALK * P.gap - (P.side - .8) * lens2 / asp / (1.02 - vx2) + .8), first = post + LAST + STEP * (MAIDS - 1), at1 = FIRST   // where the far pillar (at the second place all of the porch is out of the picture) and the first woman stand
  const old = k => dist + (1 - k) * WALK * P.gap
  const stand = t => {   // how the reader stands and looks at t
    const a = part(t, at1 - .55, at1), b = part(t, at1, SECOND), go = (door, one, two, k = b) => mix(mix(door, one, a), two, k), early = part(t, at1, .7), late = part(t, .32, SECOND), by = part(t, at1, .47) * (1 - part(t, .47, .7))   // a: he looks round at the women, b: on to the second place; by: while they pass
    const end = clamp((t - 1) / .35), on = (way(t, at1 - .05, at1 + .09) - way(t, SECOND - .14, SECOND)) / (SECOND - at1 - .09), z = old(clamp(t, -1) + .3 * end * end) + (first + Q.ahead - old(at1)) * (1 - on), side = mix(mix(Q.door, Q.side, part(t, at1 - .37, at1)), P.side, b) - Q.near * by
    const high = go(P.eye, Q.eye, P.eye), turn = go(0, Q.turn, 0, late) * Math.PI / 180, lens = go(lens2, Q.lens, lens2), vx = go(.5, Q.vx, vx2, early), level = go(P.vy, Q.vy, P.vy, early), co = Math.cos(turn), si = Math.sin(turn), px = vx + Math.tan(turn) * lens / asp
    return { b, z, side, high, turn, lens, vx, level, co, si, px, see: (x, zz) => { const far = (z - zz) * co + (x + side) * si; return [px + ((x + side) * co - (z - zz) * si) * lens / far / asp, far] } }   // see: where something stands on the screen, and how far away
  }
  // on small screens the roof of the porch comes close to the words on the way: need(t) says by how much the picture has to sink for them. brink: the edge of that roof on the reader's side
  const brink = first + LAST + CROWN[0], lines = o.first || P.words || []
  const need = t => {
    const up = part(t, WORDS[0] - .12, WORDS[0]) * (1 - part(t, WORDS[1], WORDS[1] + .06)); if (!up || !lines.length) return 0
    const v = stand(t), end = Math.min(brink, v.z - (.3 - (v.side - CROWN[0]) * v.si) / v.co), dot = (x, y, zz) => { const [h, far] = v.see(x, zz); return [h, v.level - (y - v.high) * v.lens / far] }, top = [dot(-CROWN[0], CROWN[1], Math.min(post - CROWN[0], end)), dot(-CROWN[0], CROWN[1], end)]
    const roof = [[dot(-.51, TOP, -400), dot(-.51, TOP, post)], top, ...(end === brink ? [[top[1], dot(DEEP + CROWN[0], CROWN[1], brink)]] : [])]   // the edges of the roofs: the beam, the crown of the porch, and its side towards the reader
    // no jolts: one line of text takes over softly from another, and a corner of the roof counts less and less as it moves away to the right of the words
    const all = lines.flatMap(([x, y]) => roof.map(([p, q]) => { const [l, r] = p[0] < q[0] ? [p, q] : [q, p], d = l[0] - Math.min(x + .012, r[0]), v = y + .03 - (d >= 0 ? l[1] : Math.min(l[1], mix(l[1], r[1], -d / (r[0] - l[0])))); return mix(v, Math.min(v, -.15), part(d, 0, .1)) })), most = Math.max(...all), lack = most + Math.log(all.reduce((s, v) => s + Math.exp(90 * (v - most)), 0)) / 90
    return (lack + Math.hypot(lack, .012)) / 2 * up
  }
  const { b, z, side, high, turn, lens, vx, level, co, si, px, see } = stand(t), eye = [-side, high, z], vy = level + [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((sum, k) => sum + need(t + k * .015) * (1 + Math.cos(k * Math.PI / 5)) / 10, 0)   // spread over the time before and after, so that it sinks and rises gently
  const fov = 2 * Math.atan(.5 / lens), shift = [px * 2 - 1, 1 - vy * 2], gx = P.row / ROW, gz = P.gap / GAP
  if (o.pose) return { eye, turn, lens, vx, vy, door: Q.door, gap: P.gap, pace: WALK * P.gap }   // vx, vy: where the way ahead meets the horizon on the screen. door: how far to the left of the row the door is
  // low sun from the left: a long colonnade across the way throws its shadow over the aisle, right up to the feet of the first row
  const az = mix(Q.az, P.az, b) * Math.PI / 180, el = mix(Q.sun, P.sun, b) * Math.PI / 180, key = [-Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], rise = -key[1] / key[0]
  const away = Math.max(P.over / Math.max(.05, 1 - clamp((asp - 1.6) / .42)), ...(P.words || []).map(([, y]) => vx2 * asp * (TOP - P.eye) / Math.max(.001, P.vy - y - .05))), across = -P.side - away - (o.aside || 0) - 80 * (1 - b), seen = away < 99   // where that colonnade is drawn: further off on wide and on small screens, so that it stays below the words, or not at all

  const L = Object.fromEntries(['column', 'slim', 'beam', 'slab', 'dark', 'broken', 'ember', 'pool', 'bits', ...(m.maid ? ['maid', 'maid_l', 'maid_s', 'cap', 'cap_l', 'pillar', 'roof', 'platform', 'boss'] : [])].map(n => [n, []]))
  const put = (n, x, y, zz, less = 0, sx = 1, sz = 1, far = 0) => L[n].push(sx, 0, 0, 0, 0, 1, 0, 0, 0, 0, sz, 0, x, y, zz, 1, 1, less, far, 0)   // less: 0 full light, 1 none. far: added to the dark tone that distant things settle into
  const deep = x => P.dusk * ease(clamp((x / P.row - .9) / 1.1))   // the light dies away inside the hall
  const off = (x, zz) => { if (o.all) return false; const [h, d] = see(x, zz); return d > 1 && h > 1 + 2.2 * lens / d / asp }          // beyond the right edge; its shadow falls away from the picture
  // behind the women there is nothing but sky: seen past the far pillar, the hall begins to the left of it. line: how far the hall reaches at x, seen from here
  const open = z - post > .6, line = x => open ? Math.min(post, z - (x + side) * (z - post) / side) : 1e9
  for (let k = -WALK - 1 - back; k < P.deep * 2; k++) { const zz = -k * P.gap; if (zz - z > P.gap || zz > o.front) continue
    for (let i = 0; i < 6; i++) { const x = i * P.row; if (k < -1 || i && (k > ROOMS || off(x - .5, zz - P.gap))) continue; if (i ? !off(x, zz) && zz < line(x) : k) put(z - zz < 17 && i < 3 ? 'column' : 'slim', x, 0, zz, deep(x)); const top = i ? Math.min(zz, line(x)) : zz; if (top > zz - P.gap + .1) put('beam', x, 0, top, deep(x), 1, gz * (top - zz + P.gap) / P.gap) }
    if (seen) { put('slim', across - .5, 0, zz, P.far); put('beam', across - .5, 0, zz, P.far, 1, gz) } }
  for (let k = -(WALK + back) * 2 - 12; k < P.deep; k++) for (let i = -Math.ceil((P.side + P.over) / P.row * 2); i < 11; i++) { const zz = -k * P.gap / 2, x = i * P.row / 2; if (zz - z > 0 || (i > 0 && zz + P.gap / 4 > line(x - 1.4)) || (i > -3 && i < 2 && k > -3 && k < 2) || off(x - 1.4, zz - P.gap / 4)) continue; const lo = zz - P.gap / 4, hi = Math.min(zz + P.gap / 4, o.front ?? 1e9); if (hi - lo > .1) put('slab', x, 0, (lo + hi) / 2, deep(x), gx, gz * (hi - lo) / P.gap * 2, i > 0 ? 0 : .18) }
  put('beam', 0, 0, post, 0, 1, (post - P.gap) / GAP)
  if (m.maid) {
    const set = (n, x, y, zz, flip = 1, angle = 0, less = 0) => { const c = Math.cos(angle), w = Math.sin(angle), q = [c, 0, -w, 0, 0, 1, 0, 0, w * flip, 0, c * flip, 0, x, y, zz, 1, 0, less, 0, 0]; L[n].push(...q) }   // flip: -1 is her mirror image. The first light number is 0: nobody here stands in the grid of columns
    for (let i = 0; i < MAIDS; i++) { const zz = first - i * STEP, [h, d] = see(0, zz); if (!o.all && (d < .3 || h > 1 + .9 * lens / d / asp)) continue; const near = d < NEAR ? '' : d < FAR ? '_l' : '_s', [flip, angle] = POSES[i]; set('maid' + near, 0, SILL, zz, flip, angle); set(near ? 'cap_l' : 'cap', 0, H, zz) }
    for (const zz of [first + LAST, post]) for (const x of [0, DEEP]) set('pillar', x, SILL, zz, 1, 0, x ? 1 : 0)
    set('roof', 0, 0, first); set('platform', 0, 0, first); set('boss', 0, 0, first)
  }
  // the floor of the aisle dissolves into the paper, everything else into dark red
  put('broken', 0, 0, 0); put('ember', 0, 0, 0); put('bits', 0, 0, 0); put('pool', 0, 0, 0, 0, gx, gz)
  const len = P.deep * 2 * P.gap + post, zm = post - len / 2, W = 5.2 * P.row, end = -(ROOMS - .1) * P.gap, one = [1, 0, 0, 0, 0], lean = open ? (z - post) / side : 0, wide = open ? clamp((z - end) / lean - side - .5, 0, W) : W   // dark sheets: the ceiling, a second one above it that keeps the sun out, and the walls where the hall ends. The ceiling's near edge runs along the line of sight past the far pillar, or straight across
  for (const y of [H + .5, TOP - .02]) L.dark.push(W, 0, -W * lean, 0, 0, 1, 0, 0, 0, 0, len, 0, W / 2, y, zm - W * lean / 2, ...one)
  L.dark.push(0, 5, 0, 0, 1, 0, 0, 0, 0, 0, len, 0, W, 2.5, zm - W * lean, ...one, wide, 0, 0, 0, 0, 0, 1, 0, 0, 5, 0, 0, wide / 2 + .5, 2.5, end, ...one)
  for (const n in L) m[n].many = new Float32Array(L[n])

  const gone = (side - .6) / Math.tan(turn + Math.atan((1 - px) * asp / lens)), row = z - gone > post + .6, snap = Math.round((z - gone - 7) / P.gap) * P.gap   // gone: how near a column of the first row comes before it leaves the picture. The shadow picture holds the porch as long as any of it is to be seen; then it reaches that far and moves in whole bays, so it does not shimmer
  const dir = aim([0, 0, 0], leave), at = [eye[0] + dir[0] * co - dir[2] * si, eye[1] + dir[1], eye[2] + dir[2] * co + dir[0] * si]
  return { colors, fov, paper: .27, quiet: mix(.14, .075, b), crisp: mix(.85, 1.2, b), gain: 1.1, worn: 0, show: Object.keys(L).filter(n => L[n].length).map(n => m[n].name), eye, at, shift, near: .3, far: 700,
    key, rim: [1, .25, -.3], fill: [-.25, -.2, .9, mix(.14, .2, b)], mix: [1.3, .12, mix(.2, .25, b), .1], tone: [mix(1.65, 1.5, b), mix(1.05, .75, b), 1], mid: row ? [1, 2.7, (first + LAST + post) / 2] : [3, 2, snap], reach: row ? [7.4, 4.6] : 9, soft: mix(.002, .0013, b),
    rows: [0, 0, P.gap, .5], lid: [H, 1, .27, P.row], wall: [-400, (P.edge + 400) * rise], fade: [14, 110, .05, .85], ember: [mix(.5, 3, glow), .45 * glow], ...P.view }
}
export const tris = m => Object.values(m).filter(q => q.many).map(q => [q.name, q.many.length / 20, Math.round(q.n / 3 * q.many.length / 20)])   // for tests: name, copies, triangles
