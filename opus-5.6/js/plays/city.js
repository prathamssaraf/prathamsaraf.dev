/* The city has a pulse. Every car has its road, its lane and its driver: they keep their distance, slow down for corners, stop at the lines and wait until the lights let their road go.
   The lights change in a round of 9.6 s, so a wave rolls up the avenue, then up and down the broad avenue, then through the streets.
   The data goes along with it. A call opens an orange ring on a roof wherever a wave has just come by. An orange bead is a person: they ride under the broad avenue in a train,
   come up at the park, stroll round the pond or wave for the yellow taxi, which drives round and round the park. And when a cloud brings rain, more and more of the cars are taxis.      */
export default {
  pad: [0, 0, 0, 0],

  play(s) {
    const { c, marks, mix, clamp } = s, { min, max, abs, sin, cos, tan, sqrt, floor, ceil, hypot, atan2, PI } = Math, TAU = 2 * PI, ORANGE = '#ff8a45';
    const B = 7.012, TAN = .52, K = sqrt(1 + TAN * TAN), way = (y, q) => [-1.3 - (y - 2.5) * TAN + q * K, y];      // half the width of the board; a line along the broad avenue, q cm to the right of its middle
    const mod = (x, n) => ((x % n) + n) % n, turnOf = (a, b) => atan2(sin(b - a), cos(b - a)), dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

    /* ---------- the roads ---------- */
    const GRID = .16, WIDE = .24, NOSE = .30, END = 7.7;             // step along a road; how near two cars may come; from the middle of a car to the line where it stops; where roads end, out of sight
    const roads = [], road = (name, ...v) => {                       // corners, each with its radius
      const p = [v[0]]; for (let i = 1; i < v.length - 1; i++) {
        const [x, y, r] = v[i], [ax, ay] = v[i - 1], [bx, by] = v[i + 1], la = hypot(x - ax, y - ay), lb = hypot(bx - x, by - y), ux = (x - ax) / la, uy = (y - ay) / la, wx = (bx - x) / lb, wy = (by - y) / lb, f = atan2(ux * wy - uy * wx, ux * wx + uy * wy), t = r * tan(abs(f) / 2), k = Math.sign(f), n = 12, ox = x - ux * t - uy * r * k, oy = y - uy * t + ux * r * k, a = atan2(uy, ux) - k * PI / 2;
        for (let j = 0; j <= n; j++) p.push([ox + r * cos(a + f * j / n), oy + r * sin(a + f * j / n)]);
      }
      p.push(v.at(-1)); const line = s.track(p, { sharp: true }), n = floor(line.len / GRID) + 1, at = Array.from({ length: n }, (_, i) => line.at(i * GRID)), lim = at.map((q, i) => { const d = abs(turnOf(at[max(0, i - 1)][2], at[min(n - 1, i + 1)][2])) / (2 * GRID); return d < .4 ? 9 : max(1.3, sqrt(4.2 / d)); });
      for (let i = n - 2; i >= 0; i--) lim[i] = min(lim[i], sqrt(lim[i + 1] ** 2 + 2 * 6 * GRID));      // slow down in time for the corner
      const X = at.map(e => e[0]), Y = at.map(e => e[1]), q = { name, line, n, at, lim, id: roads.length, gates: [], len: line.len, x0: min(...X), x1: max(...X), y0: min(...Y), y1: max(...Y) }; roads.push(q); return roads[name] = q;
    };
    const AV = [-1.70, -1.4375, -1.1625, -.90], V = [3.94, 4.175, 4.425, 4.66], A1 = 3.47, A2 = 3.83, BW = .27, BE = -.18, C1 = -3.38, C2 = -3.72, IN = .14, OUT = .40;      // the lanes
    AV.forEach((x, i) => road('n' + i, [x, -END], [x, END])); road('n3a', [AV[3], -END], [AV[3], A1, .34], [END, A1]); road('n3b', [AV[3], -END], [AV[3], BE, .36], [END, BE]);
    road('up0', way(-END, IN), way(END, IN)); road('up1', way(-END, OUT), way(END, OUT)); road('down0', way(END, -IN), way(-END, -IN)); road('down1', way(END, -OUT), way(-END, -OUT));
    road('a1', [-END, A1], [END, A1]); road('a2', [-END, A2], [END, A2]);
    road('e', [-END, BE], [END, BE]); road('w', [END, BW], [-END, BW]); road('ed', [-END, BE], [way(BE, -OUT)[0], BE, .45], way(-END, -OUT));
    road('c1', [END, C1], [-END, C1]); road('c2', [END, C2], [-END, C2]); road('c1n', [END, C1], [AV[3], C1, .35], [AV[3], END]); road('c1u', [END, C1], [way(C1, OUT)[0], C1, .45], way(END, OUT));
    road('v1', [V[1], END], [V[1], BW, .50], [-END, BW]); road('v2', [V[2], END], [V[2], BE, .45], [END, BE]); road('v3', [V[3], END], [V[3], BE, .32], [END, BE]);
    const a0 = way(.75, IN), bend = [AV[3], 2.5 - (AV[3] + 1.3 - IN * K) / TAN, 1.5], round = road('round', a0, bend, [AV[3], A1, .34], [V[0], A1, .33], [V[0], BW, .40], [2.6, BW, .9], [2.2, BW + .1, .9], [1.3, BW + .1, .9], [.95, BW, .6], [way(BW, IN)[0], BW, .60], bend, [AV[3], A1, .34], [1.4, A1]);      // the taxi's round about the park, and a bit further
    { let i = round.n >> 1; for (let j = i; j < round.n; j++) if (hypot(round.at[j][0] - a0[0], round.at[j][1] - a0[1]) < hypot(round.at[i][0] - a0[0], round.at[i][1] - a0[1])) i = j; const [x, y] = round.at[i - 1]; round.lap = (i - 1) * GRID + hypot(a0[0] - x, a0[1] - y); }
    const spot = (r, x, y) => { let b = 0, e = 9; for (let i = 0; i < r.n && !(i * GRID > r.lap); i++) { const q = hypot(r.at[i][0] - x, r.at[i][1] - y); if (q < e) { e = q; b = i; } } const [px, py, a] = r.at[b]; return b * GRID + (x - px) * cos(a) + (y - py) * sin(a); };      // how far along a road a place is

    /* where cars stop: junction, whose turn, the line; and the ground each junction covers */
    const LINES = [[0, 0, -1.85, -.80, -.75, -.80], [0, 1, way(-.8, 0)[0], -.8, way(-.8, .6)[0], -.8], [0, 2, way(4.36, -.6)[0], 4.36, way(4.36, 0)[0], 4.36], [0, 3, -3.17, 3.3, -3.17, 4], [0, 4, -2.21, -.42, -2.21, .05], [0, 4, 1.184, .05, 1.184, .52],
      [1, 0, -1.85, -4.26, -.75, -4.26], [1, 1, -.39, -3.9, -.39, -3.2], [2, 0, way(-4.26, 0)[0], -4.26, way(-4.26, .6)[0], -4.26], [2, 2, way(-2.84, -.6)[0], -2.84, way(-2.84, 0)[0], -2.84], [2, 1, 3.01, -3.9, 2.644, -3.2],
      [3, 0, 3.8, 4.36, 4.8, 4.36], [3, 1, 3.44, 3.3, 3.44, 4], [4, 0, 3.8, .88, 4.8, .88], [4, 1, 3.44, -.42, 3.44, .05], [4, 1, 5.16, .05, 5.16, .52]];
    const GROUND = [[[-2.15, 1.12, -.72, .82], [-3.1, -.45, 3, 4.3], [-2.2, .8, .8, 3.1]], [[-2.15, -.45, -4.2, -2.9]], [[.75, 2.95, -4.2, -2.9]], [[3.5, 5.12, 2.95, 4.3]], [[3.5, 5.12, -.42, .82]]];
    const gates = []; for (const r of roads) {
      for (let i = 1; i < r.n; i++) for (const [j, turn, ax, ay, bx, by] of LINES) {
        const [px, py] = r.at[i - 1], [qx, qy] = r.at[i], u = (bx - ax) * (py - ay) - (by - ay) * (px - ax), v = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax), m = (qx - px) * (ay - py) - (qy - py) * (ax - px), n = (qx - px) * (by - py) - (qy - py) * (bx - px); if (u * v > 0 || m * n >= 0 || u === v) continue;
        const d = (i - 1 + u / (u - v)) * GRID - NOSE, p = r.line.at(d); r.gates.push({ r, j, turn, d, x: p[0], y: p[1], id: gates.length }); gates.push(r.gates.at(-1));
      }
      for (const g of r.gates) { let e = g.d; for (let i = ceil(g.d / GRID), on = false; i < r.n; i++) { const [x, y] = r.at[i], q = GROUND[g.j].some(([a, b, c, d]) => x > a && x < b && y > c && y < d); if (q) { on = true; e = i * GRID; } else if (on) break; } g.e = e + .27; }
    }

    /* for a car that stands at place k of road q: from where to where it is in the way of a car on road r (two stretches at most) */
    const touch = (r, q) => {
      const o = new Float32Array(q.n * 4).fill(1e9), R = r.at, Q = q.at, E = .5; let any = false, a = q.n, b = -1, i0 = r.n, i1 = -1;
      for (let k = 0; k < q.n; k++) { const [x, y] = Q[k]; if (x > r.x0 - E && x < r.x1 + E && y > r.y0 - E && y < r.y1 + E) { a = min(a, k); b = max(b, k); } } if (b < 0) return null;
      for (let i = 0; i < r.n; i++) { const [x, y] = R[i]; if (x > q.x0 - E && x < q.x1 + E && y > q.y0 - E && y < q.y1 + E) { i0 = min(i0, i); i1 = max(i1, i); } } if (i1 < 0) return null;
      const n = i1 - i0 + 1, row = [0, 0, 0].map(() => new Float32Array(n + 2)), from = [0, 0, 0], to = [0, 0, 0];
      const fill = k => { const z = (k + 3) % 3, w = row[z].fill(9); from[z] = n; to[z] = -1; if (k < 0 || k >= q.n) return; const [x, y] = Q[k]; for (let i = 0; i < n; i++) { const dx = R[i + i0][0] - x, dy = R[i + i0][1] - y; if (abs(dx) < 1 && abs(dy) < 1) { w[i + 1] = sqrt(dx * dx + dy * dy); if (i < from[z]) from[z] = i; to[z] = i; } } };
      fill(a - 1); fill(a);
      for (let k = a; k <= b; k++) {
        fill(k + 1); let slot = 0, last = 9; const f = i => { let v = 9; for (const w of row) for (let j = i; j < i + 3; j++) if (j >= 0 && j < n + 2 && w[j] < v) v = w[j]; return v; };
        for (let i = max(0, min(...from) - 2), e = min(n, max(...to) + 3); i <= e; i++) { const v = i < n ? f(i) : 9; if (v < WIDE && last >= WIDE) { o[k * 4 + slot] = i ? (i0 + i - 1 + (last - WIDE) / (last - v)) * GRID : -1; any = true; } if (v >= WIDE && last < WIDE) { o[k * 4 + slot + 1] = (i0 + i - 1 + (WIDE - last) / (v - last)) * GRID; slot += 2; if (slot > 2) break; } last = v; }
      }
      return any ? o : null;
    };
    const table = [], cross = []; let ready = false;                 // all of this is worked out bit by bit while nothing moves yet
    s.run(function* () { for (const r of roads) { table.push(roads.map(q => touch(r, q))); if (r.id & 1) yield; } yield; for (const g of gates) cross.push(gates.map(h => meet(g, h))); ready = true; });
    const free = (r, d, o) => { for (let e = -GRID; e < .2; e += GRID) { const [x, y] = r.line.at(d + e); for (let i = 0; i < 6; i += 2) if (hypot(x - o.at[i], y - o.at[i + 1]) < WIDE) return false; } return true; };
    const hit = (r, o, d) => {                                       // where a car on road r at d would run into car o
      const p = table[r.id][o.r.id]; if (!p) return 1e9; const k = clamp(o.d / GRID, 0, o.r.n - 1.001), i = floor(k), f = k - i;
      for (let j = 0; j < 4; j += 2) {
        const a = p[i * 4 + j], b = p[i * 4 + 4 + j], edge = a > 1e8 || b > 1e8, lo = min(a, b) > 1e8 ? 1e9 : edge ? min(a, b) : a + (b - a) * f; if (lo > 1e8) continue; const c = p[i * 4 + 1 + j], e = p[i * 4 + 5 + j], hi = edge ? min(c, e) : c + (e - c) * f; if (hi <= d) continue;
        let x = max(lo, d); if (edge && x < d + .5) { while (x < hi && free(r, x, o)) x += .04; if (x >= hi) continue; } return x;      // at the edge of a stretch the table is too coarse
      }
      return 1e9;
    };
    /* two cars whose ways cross in a junction: g has to wait at .first until h is past .last; .a: how far g can go already, for every place of h (behind one that turns into the same lane it can follow) */
    const meet = (g, h) => {
      if (g.j !== h.j || hypot(g.x - h.x, g.y - h.y) < .08) return null; const o = table[g.r.id][h.r.id]; if (!o) return null; const k0 = max(0, floor(h.d / GRID)), k1 = min(h.r.n - 1, ceil(h.e / GRID)), a = new Float32Array(k1 - k0 + 1); let last = -1, first = 1e9;
      for (let k = k1; k >= k0; k--) { let v = 1e9; for (let j = 0; j < 4; j += 2) if (o[k * 4 + j] < g.e && o[k * 4 + 1 + j] > g.d - .1) v = min(v, o[k * 4 + j]); if (v < 1e8 && last < 0) last = k * GRID + .1; first = min(first, v); a[k - k0] = first > 1e8 ? first : floor(first / GRID) * GRID; } return last < 0 ? null : { first, last, a, k0 };
    };

    /* ---------- the lights ---------- */
    const ROUND = 9.6, TURNS = [[[[0, 2.9]], [[3.1, 5.1]], [[3.7, 5.5]], [[6.6, 10.6]], [[5.8, 9.3]]], [[[8.3, 11.3]], [[2.6, 8]]], [[[1.6, 4.2]], [[4.5, 6.4], [9.5, 10.9]], [[1.6, 4.2], [6.7, 9.2]]], [[[4.3, 7.2]], [[7.6, 13.6]]], [[[4.8, 8]], [[8.3, 14]]]];
    let clock = -.35; const on = ([a, b]) => mod(clock - a, ROUND) < b - a, green = g => TURNS[g.j][g.turn].some(on);

    /* ---------- the cars ---------- */
    const cars = [], place = q => { const [ax, ay] = q.r.line.at(q.d - GRID), [bx, by] = q.r.line.at(q.d + GRID), [x, y] = q.r.line.at(q.d); q.at = [ax, ay, x, y, bx, by]; q.a = atan2(by - ay, bx - ax); q.x = (ax + bx) / 2; q.y = (ay + by) / 2; };
    const put = (r, d, o = {}) => { const q = { r, d, v: 0, fast: s.rnd(2.55, 3.05), kind: 'car', near: s.rnd(.07, .16), held: [], off: 0, ...o }; q.next = r.gates.filter(g => g.d > d - .02); place(q); cars.push(q); return q; };
    const taxi = put(round, spot(round, ...way(1.18, IN)), { kind: 'cab', fast: 2.7 }); taxi.held.push({ g: round.gates.at(-1), off: round.lap, n: 0 });
    for (const [n, x, y] of [['down0', ...way(5.55, -IN)], ['up1', ...way(-1.75, OUT)], ['down0', ...way(-2.45, -IN)], ['up0', ...way(-5.55, IN)], ['down1', ...way(-6.3, -OUT)], ['n2', AV[2], 5.5], ['n0', AV[0], -1.45], ['n1', AV[1], -2.35], ['n3a', AV[3], -5.15], ['n1', AV[1], -6.05], ['v1', V[1], 5.1], ['v2', V[2], 1.5], ['v1', V[1], 2.5], ['v3', V[3], 6.2],
      ['a1', -4.55, A1], ['a2', -5.7, A2], ['a2', 1.55, A2], ['a1', 6.1, A1], ['w', -3.35, BW], ['ed', -5.2, BE], ['e', 5.75, BE], ['w', 2.75, BW], ['c1', -4.3, C1], ['c2', -6.1, C2], ['c2', 4.3, C2], ['c1', 5.6, C1]]) put(roads[n], spot(roads[n], x, y), { back: 'dwcv'.includes(n[0]) });      // as they stand in the drawing (there they all look the same way)

    /* where new ones come from: roads and how often each is chosen, when the wave comes (s in the round of the lights), seconds between two cars in it (outside it they are few) */
    const doors = [...[[['n0', 1]], [['n1', 1]], [['n2', 1]], [['n3', 3], ['n3a', 1], ['n3b', 1]]].map(l => [l, 7.2, 10.4, .8]), [[['up0', 1]], .4, 3, .8], [[['up1', 1]], .4, 3, .8], [[['down0', 1]], 2.4, 4.6, .8], [[['down1', 1]], 2.4, 4.6, .8], [[['a1', 1]], 5.4, 8.4, 1], [[['a2', 1]], 5.4, 8.4, .9],
      [[['e', 3], ['ed', 1]], 5.2, 7.8, 1], [[['w', 1]], 4.6, 7.4, 2.2], [[['c1', 3], ['c1n', 1], ['c1u', 1]], 4.2, 7.8, 1.1], [[['c2', 1]], 4.2, 7.8, 1.1], [[['v1', 1]], 2.6, 5.4, 3.2], [[['v2', 1]], 2.6, 5.4, 2.2], [[['v3', 1]], 2.6, 5.4, 2.6]].map(([l, a, b, gap]) => ({ l: l.flatMap(([n, w]) => Array(w).fill(roads[n])), wave: [a, b], gap, t: s.rnd(gap) }));

    const push = (v, v0, gap, dv, near, T = .22) => { const w = near + max(0, v * T + v * dv / 10.95); return 5 * (1 - (v / v0) ** 4 - (w / max(gap, .01)) ** 2); };      // how hard a driver steps on it: v0 where nothing is in the way, less the closer the next one is
    const late = (d, v) => d / 2.7 + max(0, 2.7 - v) ** 2 / 27, clears = (q, g, o, h) => { const x = cross[g.id][h.g.id], p = o.d + h.off; return !x || p > x.last || late(x.last - p, o.v) + .1 < late(x.first - q.d, q.v); };      // the other one will be gone when this one gets there
    let ticket = 1, wet = 0;
    function drive(dt) {
      clock += dt; for (const d of doors) if ((d.t -= dt * (on(d.wave) ? 1 : .16)) < 0) { const r = s.pick(d.l); if (cars.every(o => hit(r, o, 0) > .75)) { put(r, 0, { v: 2.5, kind: s.rnd() < wet ? 'cab' : 'car' }); d.t = d.gap * s.rnd(.6, 1.5); } else d.t = .1; }
      for (const q of cars) {
        const r = q.r, top = min(q.fast, r.lim[clamp(floor(q.d / GRID), 0, r.n - 1)]); let a = push(q.v, top, 99, 0, q.near), full = 1e9;
        for (const o of cars) if (o !== q) {
          for (const h of q.held) for (const m of o.held) { const x = m.n < h.n && cross[h.g.id][m.g.id]; if (!x) continue; const p = o.d + m.off; if (p > x.last) continue; const at = x.a[max(0, floor(p / GRID) - x.k0)]; if (at > q.d && at < q.d + 7) a = min(a, push(q.v, top, at - q.d, q.v, q.near)); }      // inside a junction whoever came first goes first
          const at = hit(r, o, q.d), gap = at - q.d; if (gap > 7) continue; a = min(a, push(q.v, top, gap, q.v - o.v * max(0, cos(o.a - q.a)), q.near)); if (o.v < 1) full = min(full, at);
        }
        const g = q.next[0]; if (g) {
          const d = g.d - q.d, g2 = q.next[1], room = () => {        // nobody drives in when there is no place behind the junction
            let n = 0, m = 0; for (const o of cars) if (o !== q) { const at = hit(r, o, q.d); if (at < full) n++; if (g2 && at < g2.d + .2 && !o.held.some(h => h.g.j === g2.j)) m++; }
            return full - g.e > .65 * n - .1 && !(g2 && g2.d - g.e < .65 * m - .05);
          }, open = green(g) && cars.every(o => o === q || o.held.every(h => clears(q, g, o, h))) && room();
          if (!open) a = min(a, push(q.v, top, d + q.near, q.v, q.near, .1)); else if (d < q.v * q.v / 9 + .2) { q.held.push({ g, off: 0, n: ticket++ }); q.next.shift(); }
        }
        if (q.halt > q.d - .3) a = min(a, push(q.v, top, q.halt - q.d + q.near, q.v, q.near, .1)); q.acc = a;
      }
      for (let i = cars.length - 1; i >= 0; i--) {
        const q = cars[i]; q.v = max(0, q.v + max(q.acc, -22) * dt); q.d += q.v * dt; while (q.held.length && q.d + q.held[0].off > q.held[0].g.e) q.held.shift();
        if (q === taxi && q.d > round.lap) { q.d -= round.lap; for (const h of q.held) h.off += round.lap; q.next = round.gates.filter(g => g.d > q.d && g.d < round.lap); }
        if (q.d >= q.r.len - .15) cars.splice(i, 1); else place(q);
      }
    }

    /* ---------- people ---------- */
    const people = [], BEAD = .078, OX = 2.02, OY = 1.86, pond = a => [OX + .99 * cos(a), OY + .575 * sin(a)], arc = (a, b) => Array.from({ length: 13 }, (_, i) => pond(mix(a, b, i / 12)));
    const walk = (pts, then, v = s.rnd(.75, 1.05)) => { const q = { line: s.track(pts), d: 0, v, r: 1, then, x: pts[0][0], y: pts[0][1] }; people.push(q); return q; };
    const KERB = [[1.24, 3.30], [1.72, .53]], STAIRS = [[.80, .81], [1.40, .81]], SOUTH = -2.35, NORTH = 1.98;      // where the taxi stops, at the park and at the subway; the stairs; where the two walks meet the way round the pond
    const waiting = [null, null], comes = [[[1.62, 2.385], [1.36, 2.72], [1.27, 3.02], KERB[0]], [...STAIRS, [1.60, .74], KERB[1]]];
    const call = i => { waiting[i] = walk(comes[i], q => { q.waits = true; }); }, stroll = () => { const n = s.rnd() < .5 ? 1 : 2; walk([...STAIRS, [1.58, .96], [1.24, 1.16], [1.40, 1.36], ...arc(SOUTH, SOUTH + TAU * n + s.pick([1.9, 4.33, 5.5]))], q => { q.gone = 0; }); };
    s.run(function* () { yield* s.wait(.5); const q = waiting[0] = walk([[1.24, 3.29], KERB[0]], q => { q.waits = true; }); yield* s.tween(.3, k => { q.r = k; }, s.back); });

    s.run(function* () {                                             // the taxi: somebody gets out, somebody gets in
      let load = null, i = 0; const at = KERB.map(([x], i) => spot(round, x, i ? BW + .1 : A1));
      for (;;) {
        taxi.halt = at[i]; while (abs(taxi.d - at[i]) > .06 || taxi.v > .03) yield; yield* s.wait(.15);
        if (load) { const [x, y] = KERB[i]; walk([[taxi.x, taxi.y], [x + .1, y], ...(i ? [[1.60, .74], ...[...STAIRS].reverse()] : [[1.30, 3.02], [1.36, 2.72], ...arc(NORTH, NORTH - 4.6)])], q => { q.gone = 0; }); taxi.load = load = null; yield* s.wait(.5); }
        const q = waiting[i]; if (q?.waits) { waiting[i] = null; q.waits = false; const x = q.x, y = q.y; yield* s.tween(.3, k => { q.x = mix(x, taxi.x, k); q.y = mix(y, taxi.y, k); q.r = 1 - .1 * k; }); people.splice(people.indexOf(q), 1); taxi.load = load = q; ring(taxi.x, taxi.y, .5, .7, false); }
        yield* s.wait(.25); taxi.halt = null; const j = i; s.run(function* () { yield* s.wait(s.rnd(6, 9)); if (!waiting[j]) call(j); }); i = 1 - i; yield* s.wait(1);
      }
    });

    /* the subway: a train of beads under the broad avenue. Some of them get off at the park */
    const train = { d: -9, off: new Set() }, SEATS = Array.from({ length: 16 }, (_, i) => i * .25 + floor(i / 4) * .17), LONG = SEATS.at(-1), tube = s.track([way(-9.5, 0), way(9.5, 0)], { sharp: true }), STATION = 9.6 * K + LONG / 2;
    s.run(function* () {
      yield* s.wait(.72);                                            // the first train is the first thing one sees
      for (let pause = 5.5; ; pause = s.rnd(10, 15)) {
        train.off.clear(); yield* s.tween(2.3, k => { train.d = STATION * k; }, x => 1 - (1 - x) ** 2.2); yield* s.wait(.2);
        for (let n = 0; n < 4; n++) { const i = s.pick([...SEATS.keys()].filter(i => !train.off.has(i))), [x, y] = tube.at(train.d - SEATS[i]); train.off.add(i); walk([[x, y], [.36, .62], STAIRS[0]], q => { people.splice(people.indexOf(q), 1); if (!waiting[1]) call(1); else stroll(); }, 2.2); yield* s.wait(.22); }
        yield* s.wait(.4); yield* s.tween(2.6, k => { train.d = mix(STATION, tube.len + LONG, k); }, x => x ** 2.2); train.d = -9; yield* s.wait(pause);
      }
    });

    /* ---------- calls ---------- */
    const rings = [], ring = (x, y, r = .95, d = 1.5, pin = true) => rings.push({ x, y, r, d, pin, t: 0 });
    const ROOFS = [[[-2.9, -5.18], [.3, -4.95], [-4.65, -5.46], [1.2, -6.3]], [[-2.45, -1.7], [0, -2.2], [-3.8, -1.81]], [[-4.47, 1.91], [-2.5, 1.9]], [[.25, 5.6], [-4.3, 5.3], [1.7, 5.4]], [[3.95, -5.3], [5.9, -5]], [[2.35, -1.7], [4.2, -1.55]], [[5.75, 2.35], [5.54, 1.25]], [[-4.3, 5.3], [-6.2, 5.6]], [[-6.45, 1.6], [-5.84, -1.81]], [[6.04, -2], [6.1, 2.44]]];
    s.run(function* () {
      const beats = [8.9, .5, 1.7, 2.7, 2.6, 3.7, 5, 6, 7.6, 8.4]; yield* s.wait(.45);      // when a wave comes by these roofs: up the avenue, up the broad avenue, along the streets
      for (let last = clock; ; yield) { beats.forEach((b, i) => { if (mod(clock - b, ROUND) < mod(last - b, ROUND) && s.rnd() < .85) ring(...s.pick(ROOFS[i]), s.rnd(.7, 1.15)); }); last = clock; }
    });

    /* ---------- rain ---------- */
    const cloud = { on: false, x: 0, y: 0 }, drops = [], splash = [], PUFFS = [[0, 0, 2.5], [-2.3, -.5, 1.8], [2.2, -.3, 1.9], [-1.1, 1.5, 1.8], [1.1, 1.35, 2.0], [-3.7, -.9, 1.1], [3.7, -.8, 1.2], [.3, -1.6, 1.8]];
    s.run(function* () {
      yield* s.wait(19); for (;;) { const y0 = s.rnd(1, 4), y1 = s.rnd(-4, 0); cloud.on = true; yield* s.tween(13, k => { cloud.x = mix(-12.3, 12.3, k); cloud.y = mix(y0, y1, k); wet = k < .75 ? .6 : 0; }, s.linear); cloud.on = false; yield* s.wait(s.rnd(24, 34)); }
    });
    let shadeOf = null, grain = 0; const dots = () => {              // the cloud's shade: more ink in every halftone dot
      if (grain === s.k) return shadeOf; grain = s.k; const u = Math.SQRT2 / 11.46, n = max(8, Math.round(u * s.k * 4)), t = document.createElement('canvas'), q = t.getContext('2d'); t.width = t.height = n; q.fillStyle = '#aeb8ff';
      for (let i = 0; i <= 8; i++) for (let j = i & 1; j <= 8; j += 2) { q.beginPath(); q.arc(i * n / 8, j * n / 8, .34 * n / 8 * Math.SQRT2, 0, TAU); q.fill(); } shadeOf = c.createPattern(t, 'repeat'); shadeOf.setTransform(new DOMMatrix().scale(4 * u / n)); return shadeOf;
    };
    function rain() {
      if (cloud.on) for (let n = 900 * s.dt + s.rnd(); n > 1; n--) { const [px, py, r] = s.pick(PUFFS), a = s.rnd(TAU), q = r * sqrt(s.rnd()), x = cloud.x + px + q * cos(a), y = cloud.y + py + q * sin(a); if (abs(x) < B && abs(y) < B) drops.push({ x, y, h: 2.4, l: s.rnd(.3, .65) }); }
      if (!drops.length && !splash.length) return; const p = new Path2D(), o = new Path2D();
      for (let i = drops.length - 1; i >= 0; i--) { const q = drops[i]; if ((q.h -= 15 * s.dt) < 0) { drops.splice(i, 1); if (s.rnd() < .5) splash.push({ x: q.x, y: q.y, t: 0 }); continue; } const e = q.h + q.l; p.moveTo(q.x - .42 * q.h, q.y + .9075 * q.h); p.lineTo(q.x - .42 * e, q.y + .9075 * e); }
      for (let i = splash.length - 1; i >= 0; i--) { const q = splash[i]; if ((q.t += s.dt) > .22) { splash.splice(i, 1); continue; } const r = .02 + .065 * s.out(q.t / .22); o.moveTo(q.x + r, q.y); o.arc(q.x, q.y, r, 0, TAU); }
      s.inside(board, () => { s.line(o, .018); c.lineCap = 'butt'; s.line(p, .09, '#ffffff'); s.line(p, .036); });
    }

    /* ---------- one picture ---------- */
    const board = new Path2D(), shade = new Path2D(), fans = marks.fans.map(f => [...f, s.rnd(3, 7) * s.pick([-1, 1])]); board.rect(-B, -B, 2 * B, 2 * B); for (const [x0, y0, x1, y1] of marks.shade) { shade.moveTo(x0, y0); shade.lineTo(x1, y1); }
    return () => {
      const dt = s.dt; if (ready && s.t > .45) for (let n = ceil(dt / .02), i = 0; i < n; i++) drive(dt / n);
      s.put('base');
      s.inside(board, () => {
        if (cloud.on) { const p = new Path2D(); for (const [x, y, r] of PUFFS) { p.moveTo(cloud.x + x + r, cloud.y + y); p.arc(cloud.x + x, cloud.y + y, r, 0, TAU); } c.globalCompositeOperation = 'multiply'; c.fillStyle = dots(); c.fill(p); c.globalCompositeOperation = 'source-over'; }
        c.fillStyle = ORANGE; if (train.d > 0) SEATS.forEach((e, i) => { const d = train.d - e; if (d > 0 && d < tube.len && !train.off.has(i)) dot(...tube.at(d).slice(0, 2), BEAD); }); c.fillStyle = s.INK;
        for (const q of cars) { if (q.v > .8) q.back = false; s.at(q.kind, q.x, q.y, q.a + (q.back ? PI : 0)); if (q.load) { c.fillStyle = ORANGE; dot(q.x, q.y, BEAD * .9); } } c.lineCap = 'butt'; s.line(shade, .0245); c.lineCap = 'round';
      });
      for (const [x, y, d, a, w] of fans) { c.fillStyle = s.tint('mid'); dot(x, y, d * .36); s.line(null, .0204); const u = a + PI / 4 + max(0, s.t - .45) * w, p = d * .34 * cos(u), q = d * .34 * sin(u); c.beginPath(); c.moveTo(x - p, y - q); c.lineTo(x + p, y + q); c.moveTo(x + q, y - p); c.lineTo(x - q, y + p); s.line(null, .017); }
      for (let i = people.length - 1; i >= 0; i--) {
        const q = people[i]; if (q.then) { q.d += q.v * dt; [q.x, q.y] = q.line.at(q.d); if (q.d >= q.line.len) { const f = q.then; q.then = null; f(q); } } if (q.gone >= 0 && (q.gone += dt * 4) > 1) { people.splice(i, 1); continue; }
        if (q.waits) { const k = (q.beat = ((q.beat ?? 0) + dt / .95) % 1); c.beginPath(); c.arc(q.x, q.y, .08 + .30 * s.out(k), 0, TAU); s.line(null, .06 * (1 - k), ORANGE); } c.fillStyle = ORANGE; dot(q.x, q.y, BEAD * q.r * (1 - (q.gone || 0)));
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const q = rings[i]; if ((q.t += dt) > q.d) { rings.splice(i, 1); continue; } for (const [t0, m] of [[0, 1], [.28, .62]]) { const k = clamp((q.t - t0) / (q.d - t0)); if (k > 0 && k < 1) { c.beginPath(); c.arc(q.x, q.y, q.r * m * s.out3(k), 0, TAU); s.line(null, .10 * (1 - k), ORANGE); } }
        if (q.pin) { c.fillStyle = ORANGE; dot(q.x, q.y, .10 * s.back(clamp(q.t / .2)) * clamp((q.d - q.t) / .3)); }
      }
      rain();
    };
  },
};
