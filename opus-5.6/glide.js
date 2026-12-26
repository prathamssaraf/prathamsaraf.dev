// One turn of the wheel, one swipe or one key: the page plays the way to the next scene by itself and comes to rest there. The next one goes on from there.
// Whatever else moves the page (the scrollbar, the browser itself) stays free; when it is let go, the page goes on to the next scene in that direction.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const gone = (u, a, b) => { const t = clamp((u - a) / (b - a)); return (b - a) * t ** 4 * (t * t - 3 * t + 2.5) + Math.max(0, u - b) }   // the way covered at u by someone who sets off at a and reaches the speed 1 at b
const cover = (u, set, rest) => (gone(u, 0, set) - gone(u, 1 - rest, 1)) / (1 - (set + rest) / 2)   // from 0 to 1: set and rest are the parts of the time for setting off and for coming to rest

// stops: the places of rest. times: seconds from each to the next. where(): the place that the scroll stands for. go(p): scrolls there, to a whole pixel, and says which place that is
// wake(): keep drawing. ready(): has the first picture arrived. gap(p, d): how far it is, in the direction d, to a scene that has not arrived yet. signal: lets go of the wheel, the finger and the keys
export function createGlide({ stops, times, where, go, wake, ready, gap, signal }) {
  const FADE = .35, last = stops.length - 1, near = p => stops.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a); let leg = null, sent = [], from = 0, set = scrollY, at = where(), speed = 0, rested = 0, early = 0, freed = Math.abs(near(at) - at) > .002 ? 1 : 0
  const next = (p, d, off = .004) => d > 0 ? stops.find(s => s > p + off) : stops.findLast(s => s < p - off)
  const time = (a, b) => { let t = 0; for (let i = 0; i < last; i++) { const from = Math.max(Math.min(a, b), stops[i]), to = Math.min(Math.max(a, b), stops[i + 1]); if (to > from) t += times[i] * (to - from) / (stops[i + 1] - stops[i]) } return t }   // at the usual pace
  function start(goal, quick) {   // from where the picture is now, with the speed that it has now
    let way = goal - at; if (Math.abs(way) < 1e-6) { leg = null; return }
    if (quick && Math.abs(way) > 1.6) { at = goal - Math.sign(way) * .35; way = goal - at; speed = 0 }   // a long way is cut short: nobody wants to see everything rush past
    const usual = time(at, goal), T = quick ? clamp(usual * .5, 1.1, 3.2) : Math.max(usual, usual * .7 + .6, 1.2), into = speed * FADE * (1 - Math.exp(-T / FADE))
    leg = { from: at, goal, way: way - into, d: Math.sign(way), v: speed, T, set: Math.min(.2, .5 / T), rest: clamp(1.5 / T, .34, .5), t: 0, rate: 1, want: 1 }; freed = 0; set = scrollY; wake()
  }
  function push(d) {   // a clear new turn of the wheel, swipe or key
    if (!ready()) { early = d; wake(); return }
    if (!leg) { const s = next(at, d); if (s !== undefined) start(s); return }
    if (Math.abs(leg.goal - at) < .05 * Math.abs(leg.goal - leg.from) && leg.t > .5 * leg.T) { const s = next(leg.goal, d); if (s !== undefined) start(s) }   // it looks as if it had stopped: from there, on or back
    else if (d !== leg.d) { const s = next(at, d, -.004); if (s !== undefined) start(s) }   // back again
    else if (leg.t > .9) leg.want = 1.7   // someone is in a hurry
  }

  // The wheel. A finger on a trackpad sends a stream that rises, and then fades for a second or two after it was lifted: only its beginning counts
  let way = 0, sum = 0, back = 0, seen = 0, mean = 0, top = 0, low = 0, used = false, more = 0, level = 0
  const wheel = e => {
    if (e.ctrlKey || e.metaKey || visualViewport?.scale > 1.01 || Math.abs(e.deltaX) > 1.5 * Math.abs(e.deltaY)) return   // zooming, or a swipe to the side
    if (e.cancelable) e.preventDefault(); if (!e.deltaY) return
    const d = Math.sign(e.deltaY), size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1), pause = e.timeStamp - seen > 160; seen = e.timeStamp
    if (pause || d !== way && (back += size) >= 12) { way = d; sum = back; back = 0; mean = top = low = size; used = false } else if (d !== way) return   // a finger that is lifted may slip back by a pixel or two
    else { back = 0; mean += (size - mean) * .35; if (mean > top) top = low = mean; low = Math.min(low, mean); if (used && low < .7 * top && mean > 2 * low + 2) { top = low = mean; sum = 0; used = false } }   // it had faded and grows again: a second turn
    if (!used) { sum += size; if (size >= 4 && sum >= (leg && d !== leg.d ? 12 : 4) || sum >= 8) { used = true; more = 0; level = mean; push(d) } return }
    if (leg) { level = mean; more = 0 } else if ((more += size) > 200 && performance.now() - rested > 600) { more = 0; if (mean > .8 * level) push(d) }   // still turning as before, long after the page has stopped: go on
  }
  // A finger on the glass
  let finger = null
  const down = e => { finger = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null }
  const move = e => {
    if (!finger || e.touches.length > 1 || visualViewport?.scale > 1.01) { finger = null; return }
    const x = e.touches[0].clientX - finger.x, y = finger.y - e.touches[0].clientY; if (Math.abs(x) > Math.abs(y) || (y < 0 && !leg && at < 1e-4)) return   // to the side, or pulling the page down to load it again
    if (e.cancelable) e.preventDefault(); finger.d = Math.sign(y); if (!finger.done && Math.abs(y) > 22) { finger.done = true; push(finger.d) }
    finger.far = Math.abs(y); finger.last = e.timeStamp
  }
  const up = () => { if (finger && !finger.done && finger.far > 8 && finger.far / (finger.last - finger.t + 1) > .25) push(finger.d); else if (finger && !finger.done && finger.far < 9) document.elementFromPoint(finger.x, finger.y)?.closest('a')?.click(); finger = null }   // a short flick; or a tap with a finger that slipped a little, which the browser no longer takes for a tap
  const key = e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.target.closest?.('input, textarea, select, button, [contenteditable]')) return
    const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key], end = e.key === 'Home' || e.metaKey && e.key === 'ArrowUp' ? 0 : e.key === 'End' || e.metaKey && e.key === 'ArrowDown' ? last : -1
    if (end >= 0) { e.preventDefault(); if (ready()) start(stops[end], true) } else if (d && !e.metaKey) { e.preventDefault(); if (!e.repeat || !leg && performance.now() - rested > 600) push(d) }
  }
  const press = e => { if (e.button === 1 && !e.target.closest?.('a')) { e.preventDefault(); push(1) } }   // the wheel pressed instead of turned
  addEventListener('wheel', wheel, { passive: false, signal }); addEventListener('touchstart', down, { passive: true, signal }); addEventListener('touchmove', move, { passive: false, signal }); addEventListener('touchend', up, { signal }); addEventListener('touchcancel', () => { finger = null }, { signal }); addEventListener('keydown', key, { signal }); addEventListener('mousedown', press, { signal })

  return {
    get busy() { return !!leg },
    to(a, b) { start(stops.find(s => s >= a && s < b) ?? near((a + Math.min(b, stops[last])) / 2), true) },   // quickly to the place of rest between a and b
    keep() { if (!leg) at = go(at); set = scrollY },   // the window has changed its size: the same place in the story
    // Once a frame, with the place that the picture shows. The new place while the page plays, or null while it is at rest or somebody else moves it
    step(p, dt, now) {
      if (visualViewport?.scale > 1.01) { leg = null; sent = []; from = null; freed = now; set = scrollY; at = p; speed = 0; return null }   // someone looks closer: hands off, and afterwards back to the scene that was being read
      if (![set, ...sent].some(y => Math.abs(scrollY - y) <= 2)) { if (!freed) from = at; leg = null; sent = []; freed = now; set = scrollY }   // that was not us. Safari on a phone may still name a place where the page was a frame or two ago, so the last places that this put the page to are ours as well
      if (!leg) {
        if (sent.length && now - rested > 600) sent = []
        speed = dt ? (p - at) / dt : 0; at = p; if (early && ready()) { push(early); early = 0 }
        else if (freed && now - freed > 700 && ready()) { freed = 0; const q = where(), goal = from === null || Math.abs(near(q) - q) < .01 ? near(q) : (q > from ? stops.find(s => s > q) : stops.findLast(s => s < q)) ?? near(q); if (Math.abs(goal - p) > .002) start(goal) }   // on in the direction in which it was moved: a link or the browser's own search leaves the page where a scene begins, before its place of rest
        if (!leg) return null
      }
      const l = leg, room = gap(at, l.d); l.rate += ((room < .03 + Math.abs(speed) * .3 ? 0 : l.want) - l.rate) * (1 - Math.exp(-dt * 7)); if (l.rate < .001) l.rate = 0
      l.t += dt * l.rate; const u = Math.min(1, l.t / l.T), was = at
      if (u >= 1) { at = go(l.goal); leg = null; speed = 0; rested = now }
      else { at = l.from + l.v * FADE * (1 - Math.exp(-l.t / FADE)) + l.way * cover(u, l.set, l.rest); speed = dt ? (at - was) / dt : speed; go(at) }
      set = scrollY; sent = [...sent.slice(-29), set]; return at
    },
  }
}
