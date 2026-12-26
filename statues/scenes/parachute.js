// Parachute: four horses, one hand. A quadriga after the Horse of Selene: four heads that each want something else, and one hand that holds all the reins.
//   const see = scene(st, meta, colors)            once; meta.horse = st.add(await loadMesh('data/horse.bin')), meta.hand = st.add(await loadMesh('data/hand.bin'))
//   st.warm('HERD')                                once, some time before the scene is needed: builds its version of the shader (the one that bends the horses)
//   st.draw(see(t, width / height, o))             every frame. t: -.35 empty paper, 0 to 1 the scene with its words, 1.35 empty paper again
//   o.clear = { right, bottom }: the lower right corner of the block of words as parts of the screen, measured once when the words are at rest: the layout is made from it. o.pointer = [x, y] or null. o.time: seconds
const RAD = Math.PI / 180, TAU = 2 * Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }, part = (t, a, b) => clamp((t - a) / (b - a))
const mix = (a, b, k) => Array.isArray(a) ? a.map((x, i) => mix(x, b[i], k)) : a + (b - a) * k
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) }
// 4 x 4 matrices, column by column
const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s } return o }, all = (...m) => m.reduce(times)
const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], size = k => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]
const about = (i, j, a) => { const m = size(1), c = Math.cos(a), s = Math.sin(a); m[i * 5] = m[j * 5] = c; m[i * 4 + j] = s; m[j * 4 + i] = -s; return m }   // turns axis i towards axis j
const at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r])

// The horse, in its own units (1 = 10 cm): it looks to -x and shows its good side to the reader (+z)
const FOOT = [4.6, -5, 0], THROAT = [.76, .365, -.1], BIT = [-1.80, .0, .80], NECK = [.62, -1.1, .75]   // where the neck leaves the body; the middle of the bend, as in the shader; the corner of the mouth; a point on the near side of the neck, just behind its front edge
const LIP = [[-4.05, -.78, .6], [-1.95, .10, .8]]                                                 // the lower edge of the upper lip, from the tip of the muzzle to the corner of the mouth
const RIM = [[-4.29, -.11], [-4.02, -.65], [-2.69, -1.18], [-3.87, .86], [-1.45, 3.61], [.15, 4.87], [.49, 4.97], [2.09, 4.51], [2.94, 4.14]]   // the outline of the head, to keep it off the words
const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, chew = (p, j) => { const w = j * step(-1.05, -1.95, p[0]) * step(.02, .32, .15 + .42 * (p[0] + 1.98) - p[1]); return [p[0] + w * (p[1] - 2.43), p[1] + w * (.13 - p[0]), p[2]] }   // the jaw, as in the shader

// How each horse pulls while it does what it wants, the nearest first. lean: the whole neck, nod, turn: the head (degrees), jaw: open or shut, x: ahead (units, before and while the reins tighten), y: up, shade: how dark its far parts are. sway: how far lean, nod and turn swing, how often from t = 0 to 1, where in the swing it starts
const WILD = [
  { lean: 8, nod: 15, turn: 10, jaw: -.07, x: [-1.7, -1.4], y: .3, shade: 0, sway: [5, 6, 6, .9, .0] },
  { lean: -5, nod: -8, turn: -12, jaw: .02, x: [.2, -.5], y: .5, shade: .45, sway: [4, 6, 6, 1.1, .3] },
  { lean: 19, nod: 11, turn: -4, jaw: -.05, x: [-.4, -.4], y: 0, shade: .45, sway: [7, 5, 7, .8, .55] },
  { lean: -4, nod: -3, turn: 14, jaw: .04, x: [0, 0], y: .5, shade: .45, sway: [7, 7, 6, 1.25, .8] },
]
const SIZE = [1, .985, 1.02, .97], GAP = 4.4
const GRIP = [[-.46, .385, .25], [-.50, .19, .26], [-.48, -.003, .25], [-.38, -.185, .20]]        // where each rein ends inside the fist, in the hand's units: under the thumb and between the fingers
const WIDTH = [.0076, .0069, .0063, .0058], SEG = 100                                             // width of the reins as part of the picture's height

// The picture on a wide screen and on an upright one: pairs are its beginning and its end. right: from the point the camera looks at to the right edge, hand: from the hand to the right and to the lower edge (all in heights of the picture). ahead: how far each horse is ahead of the next nearer one, lift: how much higher each stands, high: how much higher it holds its head in the end
// rein: the slack reins, where the two handles of each curve lie, seen from the mouth and from the hand (units). loop: a loop that hangs in it, where its middle is (0 mouth, 1 hand), how long the piece is that makes it, how big (units), how far it leans
const WIDE = { yaw: [46, 17], D: [20.8, 18.2], right: [.34, .49], eye: [-2.9, -2.35], ahead: [1.5, 1.9], lift: [0, 0, 0, 0], high: [.34, .14, .04, 0], hand: [[.23, .17], [.228, .152]],
  rein: [[-2.4, -1.9, -1.9, -1.7], [1.4, -.7, -2.8, -.7], [1.2, -3.6, -3.4, -.4], [3.0, -.9, -4.4, -1.2]], loop: [[.5, .3, 0, 0], [.47, .34, .40, .30], [.5, .3, 0, 0], [.24, .15, .40, -.25]] }
const TALL = { yaw: [27, 9], D: [20.8, 18.2], right: [.24, .36], eye: [-2.3, -1.9], ahead: [.6, .6], lift: [4.4, 2.9, 1.4, 0], high: [0, 0, 0, 0], hand: [[.23, .17], [.19, .155]],
  rein: [[-2.6, -2.4, -2.4, -.8], [1.0, -1.6, -2.6, -1.4], [-1.6, -1.4, -2.3, -1.6], [2.0, -.3, -2.2, -.7]], loop: [[.5, .3, 0, 0], [.66, .34, .32, .25], [.5, .3, 0, 0], [.34, .2, .30, -.25]] }
const LOOK = { fov: .42, key: [-.66, .62, .42], mix: [1.8, .03, .1, 0], fill: [.6, .1, .75, .06], tone: [1.4, 1, 1.25], rim: [.9, .5, .2] }
const HERD = [[-3.4, -1.5], [-1.7, -.35], [.45, 1.7]], FAR = 13.5                                 // see the shader; how far away the hand is

export function scene(st, meta, colors) {
  const H = meta.horse, R = meta.hand; R.par_rein.ghost = R.par_ring.ghost = true                 // the reins throw no shadow: it would read as a scratch in the marble
  const seen = [0, 1, 2, 3].map(() => [0, 0]); let clock = null, plan = null, sheet = ''

  function herd(t, L, time) {   // the four horses at one moment
    const out = part(t, 1, 1.35), race = 2.2 * t + 2 * out * out
    return WILD.map((w, i) => {
      const settle = ease(part(t, .40 - i * .045, .80 - i * .045)), own = 1 - settle                                 // the farthest falls into step first, the nearest last
      const swing = (n, amp) => amp * Math.sin(TAU * (w.sway[3] * t + w.sway[4] + n * .27)), wave = TAU * (race - i * .11), beat = Math.sin(wave), rest = Math.cos(wave), vim = 1 + 1.6 * ease(out), breath = Math.sin(time * .8 + i * 1.7)
      const come = part(t, -.35 + i * .055, -.10 + i * .035), rise = 1 - (1 - come) ** 3, dive = (1 - rise) * (9.5 + L.lift[i]) - .55 * Math.sin(Math.PI * come) * come, gone = -22 * out ** 1.9
      const lean = mix(w.lean + swing(0, w.sway[0]), -6 + 2 * vim * beat, settle) - 26 * (1 - rise) + .35 * breath, bow = (mix(w.nod + swing(1, w.sway[1]), 1.4 * vim * rest, settle) + .5 * breath + 6 * seen[i][1]) * RAD, turn = (mix(w.turn + swing(2, w.sway[2]), 0, settle) + 9 * seen[i][0]) * RAD, jaw = mix(w.jaw, .23, ease(part(t, .32 - i * .03, .66 - i * .03)))
      const m = all(move(-i * mix(...L.ahead, settle) + (i ? .2 * settle : 0) + mix(...w.x, ease(part(t, .2, .5))) * own + 3 * (1 - rise) + gone, L.lift[i] * (1 - ease(part(t, 1, 1.2))) + mix(L.high[i], w.y, own) - dive + .16 * vim * settle * rest, -i * GAP), move(...FOOT), about(0, 1, -lean * RAD), move(...FOOT.map(v => -v)), size(SIZE[i]))
      const head = all(m, move(1.1, THROAT[1], THROAT[2]), about(2, 0, turn), move(THROAT[0] - 1.1, 0, 0), about(0, 1, -bow), move(...THROAT.map(v => -v)))
      return { m, bow, turn, jaw, head, shade: mix(w.shade, i ? .9 : .12, settle), neck: at(m, NECK), bit: at(head, chew(BIT, jaw)) }
    })
  }
  const push = t => ease(part(t, .5, 1))                                                           // the camera comes closer in the second half
  function camera(t, L, asp) {   // it looks level, so that the horizon stays on the lower edge and hides where the necks end; the picture is moved on the screen instead, and made smaller towards its lower right corner
    const go = ease(part(t, -.35, 1.35)), k = mix(...L.k, push(t)), y = mix(...L.yaw, go) * RAD, D = mix(...L.D, go), A = [-1, 1, 0], dir = [Math.sin(y), 0, -Math.cos(y)], side = [Math.cos(y), 0, Math.sin(y)], eye = [A[0] - dir[0] * D, mix(...L.eye, go), A[2] - dir[2] * D]
    const lens = .5 / Math.tan(L.fov / 2) * k, flat = p => { const d = add(p, eye, -1), z = dot(d, dir); return [dot(d, side) * lens / z, d[1] * lens / z, z] }      // a point of the scene as [x, y] in screen heights from the middle of the lens and its distance
    const deep = ([x, y, z]) => eye.map((e, i) => e + dir[i] * z + (side[i] * x + (i === 1 ? y : 0)) * z / lens)                                                        // the way back
    const zero = 1 - mix(...L.right, go) * k / asp - flat(A)[0] / asp                                                                                               // where the middle of the lens lies across the screen
    return { k, eye, dir, side, lens, flat, deep, zero, fov: 2 * Math.atan(.5 / lens), across: x => (x - zero) * asp, place: q => [zero + q[0] / asp, 1 - q[1]] }
  }
  function fit(asp, clear) {   // one layout for the whole scene: as large as it can be without ever touching the words
    const tall = ease(part(asp, 1.25, .6)), L = { ...LOOK, k: [1, 1] }; for (const n in WIDE) L[n] = mix(WIDE[n], TALL[n], tall)
    const right = clear.right + .035 * (tall < .5 ? 1 : 3), bottom = clear.bottom + .03, left = mix(.03, .025, tall), hi = mix(1, .7, tall), room = []
    // the picture is scaled about its lower right corner: a point at [1 - a, 1 - b] goes to [1 - k a, 1 - k b]. So every point says at once how large k may be: it stays right of the left edge, and right of the words or below them
    for (let n = 0; n <= 50; n++) { const t = n / 50, c = camera(t, L, asp); let k = hi; for (const h of herd(t, L, 0)) for (const p of RIM) { const [x, y] = c.place(c.flat(at(h.head, [...p, 0]))), a = Math.max(1 - x, 1e-3), b = Math.max(1 - y, 1e-3); k = Math.min(k, (1 - left) / a, Math.max((1 - right) / a, (1 - bottom) / b)) } room.push([push(t), k]) }
    const k0 = Math.min(...room.map(r => r[1])), k1 = Math.min(hi, ...room.map(([e, k]) => e > .001 ? k0 + (k - k0) / e : hi)); L.k = [k0, k1]
    return L
  }

  return (t, asp, o = {}) => {
    t = clamp(t, -.35, 1.35)
    const now = o.time ?? null, dt = clock === null || now === null ? 9 : clamp(now - clock, 0, .1), time = now ?? 0, want = o.pointer ? [o.pointer[0] * 2 - 1, 1 - o.pointer[1] * 2] : [0, 0]; clock = now
    const clear = o.clear || (asp > 1 ? { right: .38, bottom: .4 } : { right: 1, bottom: .24 }), id = [asp, clear.right, clear.bottom].map(x => x.toFixed(3)).join(); if (id !== sheet) { sheet = id; seen.forEach(s => s.fill(0)); plan = fit(asp, clear) }
    seen.forEach((s, i) => { const k = 1 - Math.exp(-dt * (4.5 - i * .9)); for (const n of [0, 1]) s[n] += (want[n] * [1, .6, .45, .35][i] - s[n]) * k })   // the nearest head follows the visitor's mouse, the others a little less and a little later
    const L = plan, order = ease(part(t, .30, .76)), wild = 1 - order, horses = herd(t, L, time), c = camera(t, L, asp), { flat, deep, side } = c, up = [0, 1, 0], key = unit(L.key)
    const put = list => new Float32Array(list.flatMap(h => [...h.m, h.bow, h.turn, h.jaw, h.shade])); H.par_near.many = put(horses.slice(0, 1)); H.par_far.many = put(horses.slice(1))
    const v = { colors, herd: [...mix(HERD[0], HERD[1], order), ...HERD[2]], fov: c.fov, paper: .27, crisp: 1.2, gain: 1.1, show: t > -.35 && t < 1.35 ? ['par_near', 'par_far', 'par_hand', 'par_ring', 'par_rein'] : [], at: add(c.eye, c.dir), eye: c.eye, shift: [2 * c.zero - 1, -1], key, rim: L.rim, fill: L.fill, mix: L.mix, tone: L.tone, mid: [-2, 1 + L.lift[1], -5], reach: 10.5 + L.lift[0] * .3, soft: .0013, near: .5, far: 90 }
    // the hand. At the end it pulls back out of the picture and the reins run on through it
    const hold = (a, b) => mix(a, b, order) * RAD, reach = 1 - (1 - part(t, -.3, .02)) ** 3, leave = ease(part(t, 1, 1.18)), tug = wild * Math.sin(TAU * (1.3 * t + .1)), [hx, hy] = mix(...L.hand, order)
    const hand = all([...side, 0, ...up, 0, ...c.dir.map(q => -q), 0, ...add(add(deep([c.across(1) - hx * c.k, hy * c.k, FAR]), side, 3.4 * (1 - reach) + 5 * leave - .10 * tug), up, .07 * tug - 5.2 * (1 - reach)), 1], about(0, 1, hold(-16, -9) + 3 * RAD * tug), about(2, 0, hold(-14, -10)), about(1, 2, hold(16, 14)), size(1.45))
    R.par_hand.many = new Float32Array([...hand, 0, 0, 0, .2])
    // the bit rings and the reins
    const RING = .17, lens = c.lens; R.par_ring.many = new Float32Array(horses.flatMap(h => { h.bit = add(h.bit, c.dir, -.12); const r = h.ring = all(h.head, about(2, 0, .2), size(RING)); return [r[0], r[1], r[2], 0, r[4], r[5], r[6], 0, ...key, 0, ...h.bit, 1, 0, 0, 0, 1] }))
    const straps = [], past = c.across(1.06); horses.forEach((h, i) => {
      const slip = part(t, 1.06 + i * .01 - (asp < 1 ? .02 : 0), 1.285 + i * .008 - (asp < 1 ? .065 : 0)), a = flat(h.bit), b = flat(at(hand, GRIP[i])), tight = ease(part(t, .24 + i * .02, .62 + i * .02)), loose = 1 - tight, r = L.rein[i], u = lens / (.5 * (a[2] + b[2]))
      if (b[0] > past) b[0] = past; b[0] = mix(b[0], c.across(-.25), slip ** 1.5)                                    // the loose ends follow the horses
      const dx = b[0] - a[0], dy = b[1] - a[1], chord = Math.hypot(dx, dy) || 1, wag = n => loose * u * (i ? .55 : .3) * Math.sin(TAU * (1.4 * t + i * .31 + n * .4))
      const c1 = [a[0] + mix(r[0] * u + wag(0), dx / 3, tight), a[1] + mix(r[1] * u + wag(1), dy / 3 - .012 * chord, tight)], c2 = [b[0] + mix(r[2] * u + wag(2), -dx / 3, tight), b[1] + mix(r[3] * u + wag(3), -dy / 3 - .012 * chord, tight)]
      const whip = s => c.k * (loose * .012 * Math.sin(TAU * (2.2 * s - 1.8 * t + i * .37)) + .014 * ease(part(t, 1.07, 1.2)) * s * Math.sin(TAU * (1.7 * s - 3 * t + i * .2)) + .0011 * tight * Math.sin(TAU * (1.5 * s + 7 * t + time * 1.1 + i * .3))) * Math.sin(Math.PI * Math.min(s, .5 + (1 - s) * (slip > 0 ? 0 : 1)))      // slack: slow waves; tight: it trembles a little; let go: the end swings
      const [mid_, long, big, tilt] = L.loop[i], close = Math.max(1e-4, part(loose, .22, 1) ** .75), R0 = big * u * close, thin = WIDTH[i] * Math.max(c.k, .62), R_ = R0 * ease(part(R0, .7 * thin, 1.7 * thin)), curl = s => { const th = TAU * ease(clamp((s - mid_) / (long * close) + .5)), q = 1 - Math.cos(th); return [R_ * (.86 * Math.sin(th) + tilt * q), -1.12 * R_ * q] }      // pulled, it closes to a knot and is gone
      const curve = s => { const q = 1 - s, l = curl(s); return [0, 1].map(k => q * q * q * a[k] + 3 * q * q * s * c1[k] + 3 * q * s * s * c2[k] + s * s * s * b[k] + (k ? 1 : 0) * whip(s) + l[k]) }
      let s0 = 0; const [e1, e2] = [0, 4].map(n => flat([0, 1, 2].map(r => h.bit[r] + h.ring[n + r])).map((x, r) => x - a[r])), area = e1[0] * e2[1] - e1[1] * e2[0] || 1e-9; for (let n = 0, lo = 0, hi = .5; n < 14; n++) { s0 = (lo + hi) / 2; const q = curve(s0), x = q[0] - a[0], y = q[1] - a[1]; if (Math.hypot(x * e2[1] - y * e2[0], y * e1[0] - x * e1[1]) < .84 * Math.abs(area)) lo = s0; else hi = s0 }   // it begins on the ring, not in it, however the ring is turned
      const fine = [], run = [0], pts = []; for (let n = 0; n <= 240; n++) { fine.push(curve(mix(s0, 1, n / 240))); if (n) run.push(run[n - 1] + Math.hypot(fine[n][0] - fine[n - 1][0], fine[n][1] - fine[n - 1][1])) }      // pieces of equal length, so that tight bends stay round
      // how far away the rein runs: from the mouth past the near side of every neck that stands before it, then to the hand. A neck that is not between the two (any more) has no say, and loses it slowly
      if (t > 1) b[2] = mix(b[2], Math.min(b[2], flat(horses[0].neck)[2] - 1.2), leave)
      const way = [[a[0], a[2] - .05]]; for (let j = i; j >= 0; j--) { const q = flat(horses[j].neck), from = way.at(-1)[0], x = clamp(q[0], from + 1e-4, Math.max(b[0], from + 2e-4) - 1e-4), say = ease(part(q[0], a[0], a[0] + .05)) * ease(part(b[0], q[0], q[0] + .10)); way.push([x, mix(mix(a[2], b[2], clamp((x - a[0]) / (b[0] - a[0] || 1))), q[2] - .9, say)]) } way.push([Math.max(b[0], way.at(-1)[0] + 1e-4), b[2]])
      // pulled tight, it comes out from under the lip of a nearer head and lies in front of its chin
      const chins = []; if (loose < .5) for (let j = 0; j < i; j++) { const [p, q] = LIP.map(l => flat(at(horses[j].head, l))), ux = q[0] - p[0], uy = q[1] - p[1], off = n => ux * (fine[n][1] - p[1]) - uy * (fine[n][0] - p[0]); let n = 1; if (off(0) <= 0) continue; while (n < 240 && off(n) > 0) n++; if (n === 240) continue
        const g = off(n - 1) / (off(n - 1) - off(n)), x = mix(fine[n - 1][0], fine[n][0], g), y = mix(fine[n - 1][1], fine[n][1], g), u = ((x - p[0]) * ux + (y - p[1]) * uy) / (ux * ux + uy * uy); chins.push([x, q[2] - .35, ease(part(loose, .5, .1)) * ease(part(u, -.5, -.15)) * ease(part(u, 1.15, .9)) * ease(part(x, a[0], a[0] + .04)) * ease(part(x, b[0], b[0] - .06))]) }
      const far = x => { let n = 1; while (n < way.length - 1 && x > way[n][0]) n++; const [x0, z0] = way[n - 1], [x1, z1] = way[n]; let z = mix(z0, z1, clamp((x - x0) / (x1 - x0))); for (const [xc, zc, say] of chins) z = mix(z, Math.min(z, zc), say * ease(part(x, xc - .012 * c.k, xc + .002 * c.k))); return i || x > a[0] ? z : z - Math.min(4, 2 * (a[0] - x) * a[2] / lens) }      // the nearest one hangs from the outer side of the mouth: it passes in front of the open jaw
      for (let n = 0, m = 1; n <= SEG; n++) { const d = run[240] * n / SEG; while (m < 240 && run[m] < d) m++; const g = clamp((d - run[m - 1]) / (run[m] - run[m - 1] || 1)), x = mix(fine[m - 1][0], fine[m][0], g); pts.push([x, mix(fine[m - 1][1], fine[m][1], g), far(x), 0]) } straps.push(pts)
    })
    // where two reins cross, the upper one gets a thin dark rim and lies clearly in front of the lower one: over and under stay readable. The rein of the nearer horse is always on top, a loop closes over itself
    const bold = Math.max(c.k, .62), nudge = (p, n, z, rim) => { for (let k = Math.max(0, n - 6); k <= Math.min(SEG, n + 7); k++) { const d = Math.hypot(p[k][0] - p[n][0], p[k][1] - p[n][1]) / (.016 * bold), f = d < 1 ? (1 - d * d) ** 2 : 0; p[k][2] = Math.min(p[k][2], mix(p[k][2], z - .12, Math.min(1, 1.6 * f))); p[k][3] = Math.max(p[k][3], rim * Math.min(1, 2 * f)) } }
    straps.forEach((p, i) => { for (let j = i; j < 4; j++) { const q = straps[j]; for (let n = SEG - 1; n >= 0; n--) { const [ax, ay] = p[n], bx = p[n + 1][0] - ax, by = p[n + 1][1] - ay; for (let m = 0; m < (j === i ? n - 3 : SEG); m++) { const [cx, cy, cz] = q[m], dx = q[m + 1][0] - cx, dy = q[m + 1][1] - cy, w = bx * dy - by * dx; if (!w) continue; const g = ((cx - ax) * dy - (cy - ay) * dx) / w; if (g < 0 || g >= 1) continue; const h = ((cx - ax) * by - (cy - ay) * bx) / w; if (h < 0 || h >= 1) continue
      nudge(p, n, cz, .0026 * bold * Math.min(1, 2.5 * Math.abs(w) / (Math.hypot(bx, by) * Math.hypot(dx, dy) || 1))) } } } })
    const reins = []; straps.forEach((pts, i) => { for (let n = 0; n < SEG; n++) { const p = pts[n], q = pts[n + 1], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey) || 1, e = .08
      const piece = (wide, back, turn) => { const X = deep([p[0], p[1], p[2] + back]), Y = deep([q[0], q[1], q[2] + back]), w = wide * p[2] / lens; reins.push(...X.map((c, r) => (Y[r] - c) * (1 + 2 * e)), 0, ...X.map((c, r) => (side[r] * -ey + up[r] * ex) / l * w), 0, ...key.map(c => c * turn), 0, ...X.map((c, r) => c - (Y[r] - c) * e), 1, 0, 0, 0, 1) }
      piece(WIDTH[i] * bold, 0, 1); if (p[3] > .0004) piece(WIDTH[i] * bold + 2 * p[3], .05, -1) } })
    R.par_rein.many = new Float32Array(reins)
    return v
  }
}
