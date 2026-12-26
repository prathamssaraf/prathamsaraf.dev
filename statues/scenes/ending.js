// The last picture: Socrates takes the headset off and looks at you.
//   const draw = ending(st, meta)          st: the stage, meta: the loaded parts of 'socrates' and 'loose'; a third argument { headset: false } leaves the headset out altogether
//   st.draw(draw(t, asp, { ... }))         t from 0 to 1, asp = width / height
// t 0      still in the headset, in the pose of the opening; its eyes are lit
// t .33    the eyes are dark, the headset is on its way up and his own eyes come out from under it, blank marble
// t .66    his face is bare, his head bowed; the headset floats off to the side and its straps go slack
// t 1      the headset hangs beside his head like a raised hat; he has lifted his head, his eyes have a gaze, and it is on you
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
export const COLORS = { paper: rgb('#f8ae3f'), ink: rgb('#e6daca'), deep: rgb('#4d0c0b'), amber: rgb('#f8ae3f') }   // the eyes of the headset shine in the colour of this paper; blood red #8c1b16 is left for the link under the pointer
export const LINKS = ['Email', 'LinkedIn', 'GitHub', 'X', 'Résumé']

// --- small tools ------------------------------------------------------------------------------------------------
const V = { add: (a, b) => a.map((x, i) => x + b[i]), sub: (a, b) => a.map((x, i) => x - b[i]), mul: (a, k) => a.map(x => x * k), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) }, mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t) }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), span = (t, a, b) => ease(clamp((t - a) / (b - a)))
const path = k => {   // a smooth curve through [t, value] pairs that never overshoots (the same as on the page)
  const n = k.length, d = k.slice(1).map((b, i) => (b[1] - k[i][1]) / (b[0] - k[i][0])), m = k.map((_, i) => i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))
  return x => { if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1]; let i = 0; while (x > k[i + 1][0]) i++; const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, a = t * t * t, b = t * t; return (2 * a - 3 * b + 1) * k[i][1] + (a - 2 * b + t) * h * m[i] + (3 * b - 2 * a) * k[i + 1][1] + (a - b) * h * m[i + 1] }
}
export const M = {
  mul: (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s } return o },
  move: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), size: s => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]),
  rx: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]) }, ry: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]) }, rz: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) },
  on: (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]),
  inv: m => { const s = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], o = new Float32Array(16); for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[c * 4 + r] = m[r * 4 + c] / s; o[12 + r] = -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]) / s } o[15] = 1; return o },
  back: (m, p) => { const d = [0, 1, 2].map(r => p[r] - m[12 + r]), s = m[0] * m[0] + m[1] * m[1] + m[2] * m[2]; return [0, 1, 2].map(c => (m[c * 4] * d[0] + m[c * 4 + 1] * d[1] + m[c * 4 + 2] * d[2]) / s) },   // the way back, for turns, shifts and even scaling
}

// --- the straps: ribbons drawn along a line, so they can go slack --------------------------------------------------
const PROFILE = [[-1, 0], [-1, .8], [-.94, 1], [-.8, 1], [-.74, .72], [.74, .72], [.8, 1], [.94, 1], [1, .8], [1, 0]]   // across the webbing: two raised hems and a flat middle, as on the worn headset
const SKULL = [-.023, .197, -.102], ROUND = [1.199, 1.606, 1.314]   // the middle of his skull, and an ellipsoid fitted to the top of his head
function reach(map, x, y, z) {   // how far the marble reaches from the middle of his skull in a direction (a map made from the real bust by loose.py)
  const ne = map.length - 1, na = map[0].length, e = Math.acos(clamp(y, -1, 1)) / Math.PI * ne, a = (Math.atan2(x, z) / (2 * Math.PI) + .5) * na, i = Math.min(ne - 1, Math.floor(e)), j = Math.floor(a), u = e - i, v = a - j, A = map[i], B = map[i + 1], j0 = (j + na) % na, j1 = (j + 1) % na
  return (A[j0] * (1 - v) + A[j1] * v) * (1 - u) + (B[j0] * (1 - v) + B[j1] * v) * u
}
function straps(st, info) {
  if (st.straps) return st.straps
  const LO = [-3.5, -5, -4], SIZE = [7, 8, 8], FINE = 2, make = (s, i) => { const n = (s.worn.length - 1) * FINE + 1; return { ...s, i, n, verts: n * 20, tris: (n - 1) * 20 } }, two = [make(info.band, 0), make(info.top, 1)], verts = two[0].verts + two[1].verts, tris = two[0].tris + two[1].tris
  const buf = new ArrayBuffer(verts * 16 + tris * 12), u16 = new Uint16Array(buf, 0, verts * 8), i16 = new Int16Array(buf, 0, verts * 8), u8 = new Uint8Array(buf, 0, verts * 16), ix = new Uint32Array(buf, verts * 16)
  let v0 = 0, t = 0; for (const s of two) { s.v0 = v0; for (let k = 0; k < 10; k++) for (let i = 0; i < s.n - 1; i++) { const a = v0 + k * 2 * s.n + i, b = a + s.n; ix.set([a, a + 1, b + 1, a, b + 1, b], t); t += 6 } v0 += s.verts }
  const part = st.straps = st.add({ buf, base: 0, parts: [{ name: 'l_strap', mat: 2, lo: LO, hi: V.add(LO, SIZE), verts, tris, v: 0, i: verts * 16 }] }).l_strap
  const curve = (p, k) => { const i = Math.min(p.length - 2, Math.floor(k)), f = k - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f)) }
  // slack 0: as worn, 1: hanging loose. sway: moves the free end. clear(p): keeps a point out of his head
  part.lines = (slack, sway, clear) => two.map(s => {
    let line = Array.from({ length: s.n }, (_, i) => { const w = s.i ? Math.min(1, i / (s.n - 1) * 1.15) : Math.sin(Math.PI * i / (s.n - 1)); return V.add(V.mix(curve(s.worn, i / FINE), curve(s.loose, i / FINE), slack), V.mul(sway, w * w)) })
    if (clear) { line = line.map(p => clear(p, .012)); for (let k = 0; k < 3; k++) line = line.map((p, i) => i && i < s.n - 1 ? V.add(V.mul(p, .5), V.mul(V.add(line[i - 1], line[i + 1]), .25)) : p) }
    return line
  })
  for (let i = 0; i < verts; i++) u8.set([235, 190, 190, 0], i * 16 + 12)   // soft shadow in the webbing: the same everywhere
  part.hang = (slack, sway, clear) => {   // runs every frame while the headset moves, so the inner loops use plain numbers
    const mid = [info.middle[0], .3, 0], lines = part.lines(slack, sway, clear), Q = new Uint16Array(30)
    for (const s of two) {
      const line = lines[s.i]
      for (let i = 0; i < s.n; i++) {
        const p = line[i], tan = V.unit(V.sub(line[Math.min(s.n - 1, i + 1)], line[Math.max(0, i - 1)])), side = s.i ? V.unit(V.sub([1, 0, 0], V.mul(tan, tan[0]))) : V.unit(V.sub([0, 1, 0], V.mul(tan, tan[1]))); let out = V.cross(side, tan); if (V.dot(out, V.sub(p, s.i ? [mid[0], .4, 0] : [mid[0], p[1], 0])) < 0) out = V.mul(out, -1)
        const sewn = s.i ? .05 * ease(clamp((i / (s.n - 1) - .8) / .2)) : 0   // the crown strap lies on the outside of the band where the two meet
        const ring = PROFILE.map(([a, h]) => { const w = a * s.width / 2, l = .012 + h * s.thick + sewn, c = [p[0] + side[0] * w + out[0] * l, p[1] + side[1] * w + out[1] * l, p[2] + side[2] * w + out[2] * l]; return clear ? clear(c, l) : c })
        for (let q = 0; q < 10; q++) for (let d = 0; d < 3; d++) Q[q * 3 + d] = Math.round(clamp((ring[q][d] - LO[d]) / SIZE[d]) * 65535)
        const [r0, r4, r5, r9] = [ring[0], ring[4], ring[5], ring[9]], cx = (r0[0] + r9[0] + r4[0] + r5[0]) / 2, cy = (r0[1] + r9[1] + r4[1] + r5[1]) / 2, cz = (r0[2] + r9[2] + r4[2] + r5[2]) / 2   // twice the middle of the webbing, to tell inside from outside
        for (let q = 0; q < 10; q++) {
          const q2 = (q + 1) % 10, a = ring[q], b = ring[q2], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2]; let nx = tan[1] * ez - tan[2] * ey, ny = tan[2] * ex - tan[0] * ez, nz = tan[0] * ey - tan[1] * ex
          let l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1; if (nx * (a[0] + b[0] - cx) + ny * (a[1] + b[1] - cy) + nz * (a[2] + b[2] - cz) < 0) l = -l; nx /= l; ny /= l; nz /= l
          if (nz < 0) { const x = nx; nx = (1 - Math.abs(ny)) * (x >= 0 ? 1 : -1); ny = (1 - Math.abs(x)) * (ny >= 0 ? 1 : -1) }
          const u = Math.round(nx * 32767), v = Math.round(ny * 32767); let j = (s.v0 + q * 2 * s.n + i) * 8, k = j + s.n * 8
          u16[j] = Q[q * 3]; u16[j + 1] = Q[q * 3 + 1]; u16[j + 2] = Q[q * 3 + 2]; i16[j + 4] = u; i16[j + 5] = v; u16[k] = Q[q2 * 3]; u16[k + 1] = Q[q2 * 3 + 1]; u16[k + 2] = Q[q2 * 3 + 2]; i16[k + 4] = u; i16[k + 5] = v
        }
      }
    }
    const gl = st.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, part.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, u8)
  }
  return part
}

// --- the movement -------------------------------------------------------------------------------------------------
const FOV = .5, LENS = 1 / (2 * Math.tan(FOV / 2)), NECK = [0, -1.5, -.2], GRIP = [.05, .25, 1.5], AT = [0, .2, 0]   // GRIP: the middle of the headset while it is worn
export const move = {
  // his head: turned to the side (yaw), bowed (pitch), tilted (roll)
  yaw: path([[0, -.47], [.3, -.45], [.7, -.33], [1, -.2]]), pitch: path([[0, .05], [.2, .06], [.42, -.02], [.66, .17], [1, .03]]), roll: path([[0, 0], [.4, 0], [.7, .03], [1, .06]]),
  // the headset while it still follows his head: up the forehead, away from the face, its front lifting first
  up: path([[.13, 0], [.33, .74], [.5, 1.28], [.62, 1.5]]), out: path([[.13, 0], [.33, .28], [.5, .3], [.62, .1]]), nose: path([[.13, 0], [.33, .3], [.5, .4], [.62, .4]]),
  free: t => span(t, .4, .76),   // from his head's movement to its own
  wide: { x: path([[.45, .22], [.78, .66], [1, .72]]), y: path([[.45, 1.62], [.74, 1.7], [1, 1.72]]), z: path([[.45, 1.5], [1, .8]]), front: path([[.45, .4], [1, .28]]), side: path([[.45, -.45], [1, -.32]]), lean: path([[.45, -.05], [1, -.36]]) },   // beside his head, on a wide screen
  tall: { x: path([[.45, .2], [.78, .43], [1, .48]]), y: path([[.45, 1.62], [.74, 1.82], [1, 1.86]]), z: path([[.45, 1.5], [1, .8]]), front: path([[.45, .4], [1, .28]]), side: path([[.45, -.45], [1, -.32]]), lean: path([[.45, -.05], [1, -.3]]) },   // more above it, on an upright one
  spin: path([[0, .97], [.46, .97], [.66, .68], [1, .75]]),   // how far the room's windows are turned in the reflection: clear of the lit eyes at first, then one highlight on the lit side and the rest of the glass dark
  small: path([[.3, 1], [.85, .88]]), slack: t => span(t, .44, .86), lit: path([[.03, 1], [.14, 0]]), awake: t => span(t, .74, .9),
}
const PLAN = [0, .1, .2, .28, .36, .44, .52, .6, .68, .76, .88, 1]   // the moments at which the frame is planned

const HEAD = Array.from({ length: 96 }, (_, i) => { const a = i * 2.4, y = 1 - (i + .5) / 48, r = Math.sqrt(1 - y * y); return [SKULL[0] + ROUND[0] * 1.08 * r * Math.cos(a), SKULL[1] + ROUND[1] * y, SKULL[2] + ROUND[2] * 1.08 * r * Math.sin(a)] })   // the same ellipsoid as points, with room for his hair: enough of an outline to frame him without the headset

export function ending(st, meta, { headset = true } = {}) {   // headset: false draws him bare from the first moment (then 'loose' need not be loaded): the same turn of the head, the same look at the end
  const his = meta.socrates, its = headset ? meta.loose : null, strap = headset ? straps(st, its.info) : null, worn = ['shell', 'cloth', 'amber', 'glass'], loose = ['l_shell', 'l_foam', 'l_metal', 'l_glass'], FAR = headset ? Math.max(...its.info.reach.flat()) : 0
  function pose(t, up, p, time) {   // where his head and the headset are. p: how far the pointer is from his face
    const m = move, f = up ? m.tall : m.wide, float = m.free(t), k = m.small(t)
    const head = [M.move(...NECK), M.ry(m.yaw(t) + p[0] * .2 * float), M.rx(m.pitch(t) + p[1] * .1 * float), M.rz(m.roll(t)), M.move(...V.mul(NECK, -1))].reduce(M.mul)
    const a = M.on(head, [GRIP[0], GRIP[1] + m.up(t), GRIP[2] + m.out(t)]), b = [f.x(t), f.y(t) + Math.sin(time * .9) * .02 * float, f.z(t)], at = V.mix(a, b, float)   // first it rides on his head, then it hangs in the air
    const turn = V.mix([m.nose(t) - m.pitch(t), m.yaw(t), m.roll(t)], [f.front(t), f.side(t), f.lean(t) + Math.sin(time * .7) * .012 * float], float), gear = [M.move(...at), M.ry(turn[1]), M.rx(-turn[0]), M.rz(turn[2]), M.size(k), M.move(...V.mul(GRIP, -1))].reduce(M.mul), hold = span(t, .13, .2)
    const there = M.mul(M.inv(head), gear), home = M.inv(there)
    const clear = hold && headset ? (q, lift) => {   // no point of a strap goes into his head
      const x = there[0] * q[0] + there[4] * q[1] + there[8] * q[2] + there[12] - SKULL[0], y = there[1] * q[0] + there[5] * q[1] + there[9] * q[2] + there[13] - SKULL[1], z = there[2] * q[0] + there[6] * q[1] + there[10] * q[2] + there[14] - SKULL[2], l = Math.sqrt(x * x + y * y + z * z)
      if (l > FAR + lift) return q; const r = reach(its.info.reach, x / l, y / l, z / l) + lift; return l >= r ? q : V.mix(q, M.on(home, [SKULL[0] + x * r / l, SKULL[1] + y * r / l, SKULL[2] + z * r / l]), hold)
    } : null
    return { head, gear, clear, float, slack: m.slack(t), sway: [p[0] * -.25 * float, 0, p[1] * .2 * float], off: m.up(t) > .02 }
  }
  // the frame: at a few moments, see how much room head, headset and straps take, and fit that into the free paper
  let planned = '', frame = null
  function plan(asp, up, [fl, ft, fr, fb, sl = 9, st = 9]) {   // sl, st: left and top of the small print in the lower right corner
    const key = [asp, fl, ft, fr, fb, sl, st].join(); if (key === planned) return; planned = key
    const keys = PLAN.map(t => {
      const LOW = -1.95 + (move.pitch(t) - move.pitch(1)) * .4   // where the sheet cuts him: just above the corner of the block he is carved from, which rises when he bows
      const w = up ? fl : mix(Math.min(fl, .33), fl, span(t, 0, .2)), room = [(fr - w) * asp, fb - ft]   // before the words are there, the frame may use their paper too
      const s = pose(t, up, [0, 0], 0), pts = !headset ? HEAD.map(q => M.on(s.head, q)) : [...its.info.round.his.filter(q => q[1] > -1.35).map(q => M.on(s.head, q)), ...its.info.round.its.map(q => M.on(s.gear, q)), ...strap.lines(s.slack, s.sway, s.clear).flat().flatMap(q => { const w = M.on(s.gear, q); return [[w[0] - .1, w[1], w[2]], [w[0] + .1, w[1], w[2]]] })]
      let size = .23, l, r, top; for (let i = 0; i < 4; i++) {
        const dist = LENS / size, x = pts.map(q => (q[0] - AT[0]) * dist / (dist - q[2])), y = pts.map(q => (q[1] - AT[1]) * dist / (dist - q[2])); l = Math.min(...x) - .04; r = Math.max(...x) + .04; top = Math.max(...y) + .03
        size = Math.min(room[0] / (r - l), room[1] / (top - LOW)) }
      return { t, size, l, r, top, w, LOW, all: !headset ? pts : [...its.info.round.his.map(q => M.on(s.head, q)), ...pts] }
    })
    const end = keys[keys.length - 1].size; for (const k of keys) { k.size = Math.min(k.size, end * mix(1.16, 1, span(k.t, .05, .8))); k.x = (k.w + fr) / 2 * asp - (k.l + k.r) / 2 * k.size; k.y = Math.max(ft + k.top * k.size, fb + k.LOW * k.size) }   // never much larger than at the end; his beard always runs off the bottom
    // the small print stays readable: he gives way to it, first to the left, then by getting smaller
    const meets = k => { const d = LENS / k.size; return k.all.some(q => { const z = k.size * d / (d - q[2]), y = k.y - (q[1] - AT[1]) * z; return y > st && y < 1 && k.x + (q[0] - AT[0]) * z > sl * asp }) }
    if (sl < 1) for (const k of keys) if (k.t > .7) for (let i = 0; i < 80 && meets(k); i++) { const left = k.x + k.l * k.size - k.w * asp; if (left > .001) k.x -= Math.min(left, .01); else { k.size *= .985; k.x = k.w * asp - k.l * k.size } k.y = Math.max(ft + k.top * k.size, fb + k.LOW * k.size) }
    frame = Object.fromEntries(['size', 'x', 'y'].map(n => [n, path(keys.map(k => [k.t, k[n]]))]))
  }
  // o.free: the paper left free by the words, as parts of the width and height: [left, top, right, bottom]; o.pointer: [x, y] of the mouse, as parts of the width and height, or null; o.time: seconds, for the slow float
  return function (t, asp, o = {}) {
    const up = asp <= 1, awake = move.awake(t); plan(asp, up, o.free || (up ? [.03, .42, .97, 1] : [.42, .04, .97, 1]))
    const aim = o.pointer ? [clamp(o.pointer[0] - frame.x(t) / asp, -.6, .5), clamp(o.pointer[1] - frame.y(t), -.6, .4)] : [0, 0], s = pose(t, up, aim, o.time || 0)   // aim: how far the pointer is from his face. With no pointer, or with it on his face, he looks at you
    his.socrates.model = s.head; if (headset) { for (const n of worn) his[n].model = s.gear; for (const n of loose) its[n].model = s.gear; strap.model = s.gear; if (s.off) strap.hang(s.slack, s.sway, s.clear) }
    const eye = [AT[0], AT[1], LENS / frame.size(t)], see = V.unit(V.sub(M.back(s.head, eye), [.08, .26, .93]))   // his eyes find the lens of the camera, wherever his head is turned
    return {
      colors: COLORS, fov: FOV, paper: .5, dark: 1.2, crisp: 1.2, gain: 1.1, show: ['socrates', ...(!headset ? [] : s.off ? [...loose, 'l_strap'] : worn)], worn: headset ? 1 - span(t, .13, .32) : 0, at: AT, eye, shift: [frame.x(t) / asp * 2 - 1, 1 - frame.y(t) * 2],
      key: [-.72, .36, .62], rim: [.9, .25, -.55], fill: [-.3, -.3, .9, .1], mix: [1.4, .07, .34, .05], tone: [1.4, .75, 1], spin: move.spin(t),
      eyes: [.05, .27, .51, 1.5], gaze: [0, 0, move.lit(t)], balls: [-.294, .263, .957, .127, .451, .259, .899, .127], look: [see[0] + aim[0] * .72, see[1] - aim[1] * .5, see[2], awake], iris: [.062, .034, .0135, .72],
      mid: [.3, .75, .4], reach: 3.3, soft: .0022, near: 1, far: 60, time: o.time || 0,
    }
  }
}

// --- the words ------------------------------------------------------------------------------------------------------
export const CSS = `#ends { color: #4d0c0b } #ends .top { bottom: var(--m) } #ends h2 { --size: min(11.4vw, 18vh); height: 100%; display: flex; flex-direction: column; justify-content: space-between } #ends .big, #ends .big + .big { margin-top: -.17em; margin-bottom: -.17em } #ends a:hover { color: #8c1b16 }
@media (max-aspect-ratio: 1/1) { #ends .top { bottom: auto } #ends h2 { --size: min(18.5vw, 8.4vh); height: auto } #ends .big { margin: 0 0 0 -.05em } #ends .big + .big { margin: -.2em 0 0 -.05em } #ends .big:first-child { margin-top: -.17em } }`
export function words(el, link = n => `<a>${n}</a>`) { el.innerHTML = `<style>${CSS}</style><div id="ends"><div class="top"><h2>${LINKS.map((n, i) => `<span class="clip big"><span data-at="${(.1 + i * .035).toFixed(3)} 2 ${i}">${link(n)}</span></span>`).join(' ')}</h2></div></div>` }
export function slide(el, t) { el.querySelectorAll('[data-at]').forEach(e => { const k = clamp((t - e.dataset.at.split(' ')[0]) / .08); e.style.setProperty('--y', (1 - k) ** 4) }) }   // for still pictures; the page moves its words with its own clock
export function free(el, W = innerWidth, H = innerHeight) {   // the paper the words leave free
  const r = [...el.querySelectorAll('.big > *')].map(e => e.getBoundingClientRect()), m = parseFloat(getComputedStyle(el.querySelector('.top')).left)
  return W > H ? [(Math.max(...r.map(q => q.right)) + H * .075) / W, m / H, 1 - m / W, 1] : [m / 2 / W, (Math.max(...r.map(q => q.bottom)) + H * .012) / H, 1 - m / 2 / W, 1]
}
