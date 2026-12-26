// MouseShare: a double herm, one body with two minds, printed in two colour sets that meet at the seam between the heads. One mouse pointer crosses the border.
// picture(t, asp, parts) puts the pointer and the statue in place and returns what st.draw needs. t runs from 0 to 1 with the scroll, asp is the screen's width / height, parts are the loaded herm and pointer.
// Draw:  const v = snap(picture(t, asp, parts), st.info(), under); st.draw(v)     (under is the empty layer behind the dots)
const deg = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => mix(t, t * t * (3 - 2 * t), .5)
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), RED = rgb('#8c1b16'), CREAM = rgb('#e6daca'), DEEP = rgb('#4d0c0b'), AMBER = rgb('#f8ae3f')
export const one = { paper: RED, ink: CREAM, deep: DEEP, amber: AMBER }, two = { paper: AMBER, ink: CREAM, deep: DEEP, amber: RED }   // the pointer always wears the colour of the other side's paper
export const words = { heading: ['MouseShare'], text: ['Shares one mouse, keyboard, clipboard and files between a Mac and a Windows PC. Free and open source.'], em: 5.21 }   // em: how wide the heading is, in its own letter size; the page sets it as --em on the h2 and keeps the word inside the margins
// a turn about x, then y, then z, a size and a place, as the engine's matrix
const matrix = (rx, ry, rz, s, p) => { const [a, b, c, d, e, f] = [rx, ry, rz].flatMap(q => [Math.cos(q * deg), Math.sin(q * deg)]), m = [[c * e, c * f, -d], [b * d * e - a * f, b * d * f + a * e, b * c], [a * d * e + b * f, a * d * f - b * e, a * c]]; return new Float32Array([...m.flatMap(v => [...v.map(x => x * s), 0]), ...p, 1]) }

// Where things stand. Heights are parts of the screen's height from the top, x is a part of its width; u is one unit of the scene in screen heights. The heads are 3.6 units tall and 4.2 wide, nose to nose
export function layout(asp) {
  if (asp > 1) {   // words top left; the heads hang below the heading and end just above the lower edge
    const x = .6, line = .025 * asp + .744 * Math.min(.084 * asp, .21), u = Math.min((.892 - line) / 3.6, .285 * asp / 2.1), top = .95 - 3.6 * u
    return { x, u, top, veil: 0, tip: top + 1.47 * u, size: 2.1, lead: 1.05 }
  }   // words above on red; the second paper starts below them, like a second screen, and the whole block carries the heads
  const text = Math.min(.418 * asp, .25), veil = text + .062, top = veil + .07, u = Math.min(.221 * asp, (.95 - top) / 3.6), size = clamp((.965 - top - 2.45 * u) / (1.06 * u), 2.1, 2.75)
  return { x: .5, u, top, veil, tip: Math.min(top + 2.45 * u, .965 - 1.06 * size * u), size, lead: 1.1 }
}

export function picture(t, asp, parts, over = {}, pull = 0) {   // pull: from 0 to 1 the pointer drags the border on over the whole picture
  const l = { ...layout(asp), ...over }, s = ease(clamp(t)), go = (a, b) => mix(a, b, s), { u, x } = l
  const FOV = .25, T = Math.tan(FOV / 2), dist = .5 / (T * u), EYE = .3, y = l.top + (2.17 - EYE) * u, eye = [0, EYE, dist], shift = [2 * x - 1, 1 - 2 * y]
  const place = (sx, sy, near) => { const k = .5 / T / (dist - near); return [(sx - x) * asp / k, EYE - (sy - y) / k, near] }   // the point of the scene that shows at a place on the screen, `near` units in front of the seam
  // the border comes in from the right edge and stops exactly at the seam; the pointer's tip runs a little ahead of it and pulls it along, while the statue turns into profile. The pointer comes in leaning; at 6.1 degrees its left edge stands exactly upright on one column of dots, and the border runs through its inner corner, so each paper holds one clean piece of it
  const border = mix(l.border ?? go(1, x), -.32 * u * l.size - .02, pull), corner = .158 * l.size * dist / (dist - 1.5), tip = [border - go(l.lead, corner) * u / asp, l.tip]
  parts.herm.model = matrix(0, l.turn ?? go(-60, -90), 0, 1, [0, 0, 0]); parts.pointer.model = matrix(-14, -24, go(12, 6.1), l.size, place(...tip, go(2.3, 1.5)))
  // one lamp, high on the left, swinging back a little: it lights the first head and leaves the second in the dark, so on red the second man is barely there, and only the amber paper brings him out
  const az = go(-83, -91) * deg, el = 41 * deg, key = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], low = Math.min(2.17, (1 - l.top) / u - 2.17)
  return { colors: one, half: [border, two, [.56, 1.1, 1, 1.4]], top: mix(l.veil, 0, clamp(pull * 1.6)), fov: FOV, paper: .34, crisp: 1.2, gain: 1.1, dark: 1, rest: .06, show: ['herm', 'pointer'], at: [0, EYE, 0], eye, shift, key, rim: [-.6, .6, -.5], fill: [-.1, -.1, 1, .28], mix: [1.7, .07, .5, -.28], tone: [1.5, .75, 1], spin: 0, flag: [-.9, .32, 1], mid: [0, (2.3 - low) / 2, .3], reach: Math.max(3.1, (2.3 + low) / 2 + .3), soft: .0015, near: 1, far: 100, ...over.view }
}

// the whole statue on the second paper
export const amber = v => ({ ...v, colors: two, half: null, paper: .56, gain: 1.1, dark: 1, deepen: 1.4, show: ['herm'] })
// the border must not cut a dot, so it moves to the dots' own grid; then the second paper is laid into the layer behind the dots
export function snap(v, { W, H, gw, gh, cell }, under) {
  const on = (p, n, g) => { const o = Math.round((n - g * cell) / 2); return Math.round((p - o) / cell) * cell + o }; v.half[0] = on(v.half[0] * W, W, gw) / W
  under.style.display = v.half[0] < 1 ? 'block' : 'none'; under.style.clipPath = `inset(${on(v.top * H, H, gh) / H * 100}% 0 0 ${v.half[0] * 100}%)`; return v
}
