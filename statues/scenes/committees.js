// Committees and reviewing. In the oldest story of a jury the goddess Athena gives the deciding vote. She stands with her hand on her hip and judges:
// one bronze ballot for each entry of the list drops past her face, is amber while she decides on it, and falls into the urn.
// The way in (t from -.35 to 0): we fall together with the first ballot until she comes up from below. The way out (1 to 1.35): the last one drops into the urn and we move on to the right
//
//   const votes = committees(st.add(await loadMesh('data/com_athena.bin')), colors)      once
//   st.draw(votes(t, width / height, { clear, count, pointer }))                           every frame
//   clear     { right, bottom } of the block of words as parts of the screen, measured at rest
//   count     entries of the list, 6
//   pointer   [x, y] from 0 to 1, already smoothed, or nothing; a third number from 0 to 1 is its strength, to let it come and go softly
//   when(i, count) is the t at which ballot i hangs before her eyes: the moment for line i of the list to come in
const RAD = Math.PI / 180, TAU = 2 * Math.PI, FOV = .5, LENS = .5 / Math.tan(FOV / 2)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) }, add = (a, ...q) => q.reduce((s, [v, k]) => s.map((x, i) => x + v[i] * k), a)
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return v.map((q, i) => q * c + x[i] * s + k[i] * d) }   // v turned about k

// The clock: t of the first ballot and of the last one, all of them the same time apart. After the last one has come the others hurry into the urn
const FIRST = .02, LAST = .845, SOFT = .16   // SOFT: how gently the last one comes to rest
export const when = (i, count = 6) => count < 2 ? FIRST : mix(FIRST, LAST, i / (count - 1))

// Athena as modelled: her eye, the point of her elbow, the brim over her brow, the front of her robe, her neck, the way she faces, and how far the top of the helmet stands above the eye
const EYE = [-.05, 7.15, .56], ELBOW = [1.826, 5.417, -.022], BRIM = [-.383, 7.439, .558], ROBE = [-.76, 5.26, .59], NECK = [.12, 6.62, .02], FACING = 47.8 * RAD, TOP = .85

export function committees(parts, colors) {
  const { com_athena: athena, com_urn: urn, com_solid: solid, com_hollow: hollow } = parts, room = [solid, hollow].map(() => new Float32Array(20 * 20))
  return (t, asp, o = {}) => {
    const T = clamp(t), before = clamp(-t / .29), after = clamp((t - 1) / .35), way = ease(T), n = Math.min(o.count || 6, 20), last = n - 1, clear = o.clear || (asp < 1 ? { right: .9, bottom: .5 } : { right: .5, bottom: .66 })

    // The camera walks around her, from her front towards her left side, and rises a little. Everything on the screen is counted in screen heights from the top left
    const a = mix(20, 38, way) * RAD, el = mix(1, 4, way) * RAD, right = [Math.cos(a), 0, -Math.sin(a)], level = [Math.sin(a), 0, Math.cos(a)], back = [level[0] * Math.cos(el), Math.sin(el), level[2] * Math.cos(el)], up = cross(back, right)

    // Two layouts: beside the words, or below them. The one that shows her larger wins. k is the size of one unit of the model
    const beside = Math.min((asp - .036 - clear.right * asp) / 3.5, .928 / 3.15), below = Math.min((asp - .018) / 3.25, (.98 - clear.bottom) / 3.05), tall = below > beside, k = Math.max(beside, below), zA = LENS / k
    const off = q => { const d = add(q, [EYE, -1]); return k * (.5 + (dot(d, right) - .5) / (1 - dot(d, back) / zA)) }   // how far to the right of her eye a point of her lands
    const eyeX = asp - (tall ? .018 : .022) - off(ELBOW), eyeY = (tall ? clear.bottom + .02 : .072) + TOP * k, faceX = eyeX + off(BRIM)

    // The way of the ballots: from above (on an upright screen from the left) to the place before her eyes, then down into the urn
    const D = .61 * k, handX = tall ? Math.max(.62 * D, .5 * faceX, faceX - 1.2 * D) : mix(clear.right * asp + .014, faceX, .485), handY = eyeY + .06 * k
    const roomy = clear.bottom < .74, lip = tall ? Math.min(.8 * k, .2 * asp) : roomy ? .74 * k : .56 * k   // roomy: the urn may reach under the words
    const mouthX = tall ? Math.max(1.05 * lip, handX) : roomy ? handX - .022 : Math.max(handX, clear.right * asp + .014 + 1.5 * lip), mouthY = tall ? Math.max(1 - 1.35 * lip, Math.min(1 - .9 * lip, handY + 2.45 * D)) : roomy ? Math.max(.77, clear.bottom + .075) : .8
    const drop = mouthY - handY, m = Math.floor(clamp((drop / (1.24 * D)) ** 1.087, 1, 5))   // m: places on the way down, each with clear air around it
    const over = Math.min(1.34 * D, handY - .5 * D - .016), from = handX - 1.36 * D < .52 * D ? handX + .6 * D : 1.36 * D, bow = Math.max(tall ? 0 : .018, mix(handX, mouthX, .5) + .5 * D + .001 - eyeX - off(ROBE))   // how far above and how far to the left the next one waits, and how far the way swings clear of her robe

    const midX = eyeX + .5 * k, midY = mix(eyeY, 1, .42), eye = add(EYE, [right, (midX - eyeX) * zA / LENS], [up, (eyeY - midY) * zA / LENS], [back, zA])
    const place = (x, y, z) => add(eye, [right, (x - midX) * z / LENS], [up, (midY - y) * z / LENS], [back, -z]), world = v => add([0, 0, 0], [right, v[0]], [up, v[1]], [back, v[2]])
    const zE = zA - 1.5, zU = zA - 2.1, size = [0, 0]   // the ballots and the urn stand nearer to us than she does, so that their shadows pass in front of her

    // The procession. pace: how many ballots have come before her, slower whenever one hangs there. s: how many places one is past her eyes
    const step = n > 1 ? (LAST - FIRST) / last : 1, u = (Math.min(t, 1) - FIRST) / step, pace = u - .74 * Math.sin(TAU * u) / TAU, rush = ease((T - LAST) / (1 - LAST))
    const high = add([0, 0, 0], [up, 1.14 * (1.02 - eyeY + TOP * k) / k * before * before])   // how far above its place the camera still is
    for (let i = 0; i < n; i++) {
      const own = i === last && pace - i > -SOFT ? -((Math.min(pace - i, SOFT) - SOFT) ** 2) / (4 * SOFT) : pace - i, hurry = i === last ? (m + 1.2) * ease(after / .62) : (m + 1.2) * rush, s = own + hurry, spun = own + (i === last ? .55 : .3) * hurry; if (s <= -2.4 || s >= m + 1) continue
      const q = clamp(s / m), x = s > 0 ? mix(handX, mouthX, q ** (tall ? .9 : 1.7)) - bow * Math.sin(Math.PI * q) : tall ? handX + s * from : handX + .02 * D * s * s, y = s > 0 ? handY + drop * q ** .92 + Math.max(0, s - m) * 1.1 * lip : tall ? handY + .1 * D * s * s : handY + s * over
      const z = mix(zE, zU, ease(q)) - (tall ? .6 * ease(-s) : 0), big = mix(D, Math.min(1.04 * D, 1.06 * lip), q) * (1 + (.2 + (i === last ? .28 * rush : 0)) * ease(1 - Math.abs(s) / .85)) * z / LENS

      // It tumbles about a slanting axis, a half turn and a bit from place to place, so no two are seen at the same moment. Before her eyes and in the mouth of the urn its lit face looks at us
      const far = Math.abs(spun), turn = Math.PI * (spun - .75 * Math.sin(TAU * spun) / TAU + far * ease(far) / (spun > 0 ? m : 3))
      let axle = spin(add([0, 0, 0], [[-.629, .342, .698], Math.cos(turn)], [[0, -.898, .44], Math.sin(turn)]), [0, 1, 0], (i % 3 - 1) * 22 * RAD * ease(far * 1.2))
      if (o.pointer) { const dx = o.pointer[0] * asp - x, dy = y - o.pointer[1], l = Math.hypot(dx, dy); if (l > 1e-4) axle = spin(axle, [-dy / l, dx / l, 0], 26 * RAD * (o.pointer[2] ?? 1) * (1 - Math.exp(-l * 3))) }

      // Solid and hollow axles take turns; the last one, the deciding vote, is solid: the vote for the defendant
      const Z = unit(world(axle)), X = unit(cross(Math.abs(Z[1]) < .9 ? [0, 1, 0] : [1, 0, 0], Z)), Y = cross(Z, X), j = (last - i) % 2, amber = ease(.5 + (.5 - Math.abs(s)) / .1)
      room[j].set([...X.map(v => v * big), 0, ...Y.map(v => v * big), 0, ...Z.map(v => v * big), 0, ...add(place(x, y, z), [high, 1]), 1, 1, 0, 0, amber], size[j]++ * 20)
    }
    [solid, hollow].forEach((q, j) => { q.many = room[j].subarray(0, size[j] * 20); q.moved = true })

    // The urn leans a little towards us, so that its mouth stays open
    const lean = (tall ? 9 : 8) * RAD, g = lip * zU / LENS, axis = unit(add([0, Math.cos(lean), 0], [level, Math.sin(lean)])), side = spin(right, [0, 1, 0], -24 * RAD + (a - 30 * RAD) * .4), X = unit(add(side, [axis, -dot(side, axis)])), Z = cross(X, axis)
    urn.model = new Float32Array([...X.map(v => v * g), 0, ...axis.map(v => v * g), 0, ...Z.map(v => v * g), 0, ...place(mouthX, mouthY, zU), 1])

    // She follows each ballot with a small nod
    athena.nod = [(5 + 2.6 * Math.sin(TAU * Math.min(pace, last))) * RAD, 6.42, 7, FACING]; athena.neck = NECK

    const on = add(high, [right, 1.16 * asp / k * after * after]), stand = add(eye, [on, 1])   // on the way out the camera moves off to the right
    const lamp = (x, y, z) => add([0, 0, 0], [right, x], [[0, 1, 0], y], [level, z])   // the key stays with her while the camera moves
    return {
      colors, fov: FOV, kind: 'VOTE', paper: .27, crisp: 1.2, gain: 1.1, pure: 1, worn: 0, show: ['com_athena', 'com_urn', ...(size[0] ? ['com_solid'] : []), ...(size[1] ? ['com_hollow'] : [])], eye: stand, at: add(stand, [back, -zA]), shift: [2 * midX / asp - 1, 1 - 2 * midY], spin: a,
      key: lamp(-.93, .44, mix(.09, -.1, way)), rim: lamp(1, .25, -.3), fill: [...lamp(-.25, -.35, .9), .15], mix: [1.55, .07, .45, .13], tone: [1.5, 1, 1.04], mid: place(midX, mix(eyeY, 1, .4), zA - .8), reach: 3.1, soft: .002, near: 1, far: 60
    }
  }
}
export const scene = (st, meta, colors) => committees(meta.com_athena, colors)
