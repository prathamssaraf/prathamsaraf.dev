// Draws a lit 3D scene as a field of printed dots. Plain WebGL2, no libraries.
// The scene is shaded into a small picture with one pixel per dot; every dot then reads its own pixel,
// picks a size, and may be pushed around. At rest the dots sit exactly on the screen's pixels, so they stay sharp.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) }
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s } return o }
const lookAt = (e, t, up) => { const z = unit(sub(e, t)), x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]) }
const persp = (fov, asp, n, f, sx = 0, sy = 0) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]) }   // sx, sy move the picture on the screen without changing its perspective
const ortho = (r, n, f, q = r) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / q, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1])   // POI: q, the half height when it is not the half width
// where a point of the scene lands on the screen, as parts of its width and its height from the top, and how far away it is
export function land(s, q, asp) { const f = unit(sub(s.at, s.eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(q, s.eye), z = dot(d, f), k = .5 / Math.tan(s.fov / 2) / z; return [.5 + (s.shift?.[0] || 0) / 2 + dot(d, r) * k / asp, .5 - (s.shift?.[1] || 0) / 2 - dot(d, u) * k, z] }
export const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

let desk, last = 0; const open = new Map()
export function loadAside(url) {   // the same as loadMesh, in the background; without a worker it does the work here
  if (desk === undefined) try {
    desk = new Worker(import.meta.url, { type: 'module' })
    desk.onmessage = ({ data: { id, mesh, error } }) => { const job = open.get(id); if (!job) return; open.delete(id); error ? job.no(Error(error)) : job.ok(mesh) }
    desk.onerror = e => { e.preventDefault(); desk = null; for (const j of open.values()) loadMesh(j.url).then(j.ok, j.no); open.clear() }
  } catch { desk = null }
  return desk ? new Promise((ok, no) => { open.set(++last, { ok, no, url }); desk.postMessage({ id: last, url: new URL(url, document.baseURI).href }) }) : loadMesh(url)
}
if (typeof document === 'undefined') onmessage = ({ data: { id, url } }) => loadMesh(url).then(mesh => postMessage({ id, mesh }, [mesh.buf]), e => postMessage({ id, error: String(e.message || e) }))

export async function loadMesh(url, patience = 12000) {   // gives up when nothing arrives for this long
  const stop = new AbortController(); let t; const hope = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), patience) }; hope()
  try {
    const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw Error(r.status + ' ' + url)
    const seen = new TransformStream({ transform(x, out) { hope(); out.enqueue(x) } })
    const buf = await new Response(r.body.pipeThrough(seen).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(buf).getUint32(4, true)
    return unpack(buf, 8 + n, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))))
  } finally { clearTimeout(t) }
}
// The files are written by source/squeeze.mjs: each triangle shares an edge with a recent one, and each new point is stored as its distance from a guess
function unpack(buf, base, head) {
  if ('i' in head.parts[0]) return { ...head, buf, base }   // a file that was not packed
  const U = new Uint8Array(buf); let size = 0; for (const q of head.parts) { q.v = size; size += q.verts * 16; q.i = size; size += q.tris * 12 }
  const res = new ArrayBuffer(size), kp = 65535 / ((1 << head.pb) - 1), kn = 32767 / ((1 << head.nb - 1) - 1)
  for (const q of head.parts) {
    const nv = q.verts, I = new Uint32Array(res, q.i, q.tris * 3), P = new Uint16Array(res, q.v, nv * 8), N = new Int16Array(res, q.v, nv * 8), A = new Uint8Array(res, q.v, nv * 16), na = q.same ? 7 : 8, nc = na + (q.heat || 0), C = Array.from({ length: nc }, () => new Int32Array(nv))
    let at = base + q.at, far = at + q.code, n = 0, eh = 0, vh = 0; const nf = q.far, D = far + nf * 3, ea = new Int32Array(32), eb = new Int32Array(32), ez = new Int32Array(32), vs = new Int32Array(16)
    const point = (k, a, b, z) => {
      if (k > 0 && k < 14) return vs[vh - k & 15]; let v
      if (k) { v = n - 1 - (U[far] | U[far + nf] << 8 | U[far + 2 * nf] << 16); far++ }
      else { v = n++; for (let c = 0; c < nc; c++) { const o = C[c], x = U[D + 2 * c * nv + v] | U[D + (2 * c + 1) * nv + v] << 8; o[v] = (x >>> 1 ^ -(x & 1)) + (a < 0 ? v && o[v - 1] : b < 0 ? o[a] : c < 3 ? o[a] + o[b] - o[z] : o[a] + o[b] >> 1) } }
      vs[vh++ & 15] = v; return v }
    const edge = (a, b, z) => { const k = eh++ & 31; ea[k] = b; eb[k] = a; ez[k] = z }
    for (let t = 0; t < I.length; t += 3) {
      const x = U[at++]; let a, b, c
      if (x < 240) { const k = eh - 1 - (x >> 4) & 31; a = ea[k]; b = eb[k]; c = point(x & 15, a, b, ez[k]) } else { const y = U[at++]; a = point(x & 15, -1, -1, 0); b = point(y >> 4, a, -1, 0); c = point(y & 15, b, -1, 0) }
      I[t] = a; I[t + 1] = b; I[t + 2] = c; edge(a, b, c); edge(b, c, a); edge(c, a, b) }
    for (let v = 0; v < nv; v++) { const k = v * 8; for (let c = 0; c < 3; c++) P[k + c] = Math.round(C[c][v] * kp); N[k + 4] = Math.round(C[3][v] * kn); N[k + 5] = Math.round(C[4][v] * kn); for (let c = 0; c < 3; c++) A[v * 16 + 12 + c] = Math.round(C[Math.min(5 + c, na - 1)][v] * 255 / 63); if (q.heat) A[v * 16 + 15] = Math.round(C[na][v] * 255 / 63) }
  }
  return { ...head, buf: res, base: 0 }
}

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`
const MESH_VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aA; layout(location=3) in mat4 aI; layout(location=7) in vec4 aX; out vec4 vX;
uniform vec3 uLo, uSize; uniform mat4 uModel, uVP; out vec3 vP, vN, vO; out vec3 vA;
#ifdef CROWD
uniform float uDot; flat out float vDot;   // how much of this copy one printed dot covers, in the copy's own units; the same for the whole copy
#endif
#if defined(HALL) || defined(RUIN)   // POI: RUIN
out float vHeat;   // how much of the amber light this point sees
#endif
#ifdef VOTE
uniform vec4 uNod; uniform vec3 uNeck; uniform int uMat; out vec3 vT, vAx;   // the way round a turned part, and its axis
vec3 nod(vec3 p, float k) { vec3 h = vec3(cos(uNod.w), 0., sin(uNod.w)); return p * cos(k) + cross(h, p) * sin(k) + h * dot(h, p) * (1. - cos(k)); }   // turns the part above a neck about a level axis
#endif
#ifdef EDU
out vec3 vT;   // EDU: along the tool marks: a part from the lathe is brushed around its own z axis
#endif
#ifdef HERD
void herd(inout vec3 p, inout vec3 n, vec3 k) {   // PAR a horse moves its head: k = nod (up is positive), turn (towards the reader is positive), jaw (closing is positive), all in radians. The neck follows like a fan that opens around the throat
  const vec3 C = vec3(.76, .365, -.1); p.xy += k.z * vec2(p.y - 2.43, .13 - p.x) * smoothstep(-1.05, -1.95, p.x) * smoothstep(.02, .32, .15 + .42 * (p.x + 1.98) - p.y);   // PAR the lower jaw hangs from a hinge below the ear
  vec2 d = p.xy - C.xy; float f = degrees(atan(d.y, -d.x)); if (f < -48.) f += 360.;   // PAR the angle around the throat: 0 at the muzzle, 90 at the ears, 180 at the mane, more on the lower neck
  float w = f < 300. ? 1. - smoothstep(100., 215., f) : smoothstep(300., 312., f);   // PAR 1 = head, 0 = lower neck
  float a = k.x * w, c = cos(a), s = sin(a), g = -k.y * w, e = cos(g), h = sin(g); mat2 r = mat2(c, -s, s, c), y = mat2(e, h, -h, e);
  p.xy = C.xy + r * d; n.xy = r * n.xy; p.xz = vec2(1.1, C.z) + y * (p.xz - vec2(1.1, C.z)); n.xz = y * n.xz; }
#endif
vec3 unoct(vec2 e) { vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
void main() { vO = uLo + aP * uSize; vec3 pO = vO, nO = unoct(aN);
#ifdef VOTE
  if (uNod.x != 0.) { float k = uNod.x * smoothstep(uNod.y, uNod.z, vO.y); pO = uNeck + nod(vO - uNeck, k); nO = nod(nO, k); }
  mat3 mX = mat3(uModel) * mat3(aI); vT = mX * (uMat == 14 ? vec3(vO.z, 0., -vO.x) : vec3(-vO.y, vO.x, 0.)); vAx = mX * (uMat == 14 ? vec3(0, 1, 0) : vec3(0, 0, 1));
#endif
#ifdef HERD
  if (dot(abs(aX.xyz), vec3(1.)) > 0.) herd(pO, nO, aX.xyz);
#endif
  vec4 w = uModel * (aI * vec4(pO, 1.)); vP = w.xyz; vN = mat3(uModel) * (mat3(aI) * nO); vX = aX; vA = aA.xyz; gl_Position = uVP * w;
#ifdef CROWD
  vDot = uDot * (uVP * (uModel * vec4(aI[3].xyz, 1.))).w / length(aI[0].xyz);
#endif
#if defined(HALL) || defined(RUIN)   // POI: RUIN
  vHeat = aA.w;
#endif
#ifdef EDU
  vT = mat3(uModel) * (mat3(aI) * vec3(-vO.y, vO.x, 0.));
#endif
}`
const DEPTH_FS = HEAD + `void main() {}`
const LIT_FS = HEAD + `
in vec3 vP, vN, vO, vA; in vec4 vX; out vec4 o;
uniform vec3 uEye, uKey, uRim; uniform mat4 uLightVP; uniform sampler2D uShadow; uniform vec4 uMix; uniform vec3 uTone; uniform int uMat; uniform float uWorn, uGlow, uSoft; uniform vec4 uEyes, uFloor, uFill; uniform vec3 uGaze, uRoom; uniform vec2 uCrude; uniform vec2 uMeltAt; uniform float uPass, uOpen, uMelt, uSpin, uBright, uBold; uniform vec4 uBall; uniform vec3 uFlag;
#ifdef CROWD
flat in float vDot; uniform float uTint, uShine;   // uTint: how bright this part's stone is. uShine: how strongly the headset mirrors the windows
#endif
#ifdef GAZE
uniform vec4 uOrbs[2], uLook, uIris;
#endif
#ifdef DOOR
uniform vec4 uGate, uPorch; uniform vec3 uBeam;
const float ROWZ = 11.1, STEP = 2.22, TOPY = 5.35;   // the front columns: z of the row, from one to the next, their height
float thick(float y) { float t = y / 4.87; return .5 * (1. - .235 * t + .035 * sin(3.14159 * clamp(t, 0., 1.))); }
float beam(vec3 p, vec3 n) {   // the light that falls out of the open door: worked out, so its edges are clean at any distance
  if (p.z < uGate.z) return 0.; float t = (uGate.z - p.z) / uBeam.z, e = .012 + .03 * t; vec2 q = p.xy + uBeam.xy * t; float s = smoothstep(-e, e, uGate.x - abs(q.x)) * smoothstep(-e, e, uGate.y - q.y) * smoothstep(-e, e, q.y);
  float k = (ROWZ - p.z) / uBeam.z; if (k > .4 && s > 0.) { vec2 c = p.xy + uBeam.xy * k; float d = abs(abs(c.x) - .5 * STEP), r = thick(c.y), f = .01 + .03 * k; s *= smoothstep(-f, f, d - r); }   // out in front, the two middle columns stand in it
  float g = (11.875 - p.z) / uBeam.z; if (g > 0.) s *= smoothstep(-.02, .02, p.y + uBeam.y * g);   // the steps lie in the shadow of the floor
  return s * max(dot(n, uBeam), 0.); }
float gaps(vec3 p) {   // the main light on the wall and the floor of the porch: what the front columns and the beam on them let through, worked out
  vec2 D = normalize(uKey.xz), a = vec2(STEP * (floor((p.x + uKey.x / uKey.z * (ROWZ - p.z)) / STEP) + .5), ROWZ) - p.xz; float t = dot(a, D), y = p.y + uKey.y * t / length(uKey.xz), f = .003 + .0035 * max(t, 0.), s = 1.;
  if (t > 0. && y < TOPY) s = smoothstep(-f, f, abs(a.x * D.y - a.y * D.x) - thick(min(y, 4.87)) - .22 * smoothstep(4.87, 5.12, y));
  return s * smoothstep(-f, f, TOPY - (1. - uPorch.x) * 3.7 - p.y - uKey.y * (11.6 - p.z) / uKey.z); }
float flute(vec3 p) { vec2 a = vec2(p.x - STEP * (floor(p.x / STEP) + .5), p.z - ROWZ); if (p.z < 10.3 || length(a) > .56 || p.y > 4.86 || abs(p.x) > 6.2) return 0.; float u = fract(atan(a.y, a.x) / .314159); return 4. * u * (1. - u); }   // how deep in its hollow a spot on a front shaft lies
float seam(vec3 p, vec3 n) {   // the joints between the stones of the three steps, one half apart from row to row
  if (p.z < 11.8 || p.y > .001 || p.y < -.9 || abs(n.x) > .5) return 0.; float r = floor(-p.y / .3 + .5 * n.y), x = p.x / STEP + .5 * mod(r, 2.), d = abs(fract(x) - .5) * STEP, w = max(fwidth(p.x), 1e-4); return clamp((.0045 - d) / w + .5, 0., 1.) * min(1., .009 / w); }
float hollow(vec3 p, out float on) {   // on a shaft of the front row: is this spot hidden from the main light by the ridge next to it
  vec2 a = vec2(p.x - STEP * (floor(p.x / STEP) + .5), p.z - ROWZ); on = p.z > 10.3 && length(a) < .56 && p.y < 4.86 && abs(p.x) < 6.2 ? 1. : 0.; if (on < .5) return 1.;
  float k = .314159, g = atan(a.y, a.x), e = mod(g - atan(uKey.z, uKey.x) + 3.14159, 6.28318) - 3.14159, u = fract(g / k), c = e > 0. ? u : 1. - u, f = abs(e);
  return f > 1.9 ? 0. : mix(1., smoothstep(-.03, .03, (1.04 - .272 * u * (1. - u)) * sin(f) - max(sin(f - c * k), sin(f - (c + 1.) * k))), smoothstep(.6, 1., f)); }
#endif
#ifdef VOTE
in vec3 vT, vAx;
#endif
#ifdef EDU
in vec3 vT; uniform float uTint; uniform vec4 uBrush, uSheen;   // EDU: uBrush: width of the bright fans, how much is left of them at a flat angle, strength of the one from the main light, of the one from the edge light. uSheen: unevenness, tool marks, patina, base light of the amber part
float dice(vec3 p) { p = fract(p * .3183099 + vec3(.71, .113, .419)) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lump(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);   // EDU: the soft unevenness of a plate beaten by hand
  return mix(mix(mix(dice(i), dice(i + e.yxx), f.x), mix(dice(i + e.xyx), dice(i + e.yyx), f.x), f.y), mix(mix(dice(i + e.xxy), dice(i + e.yxy), f.x), mix(dice(i + e.xyy), dice(i + e.yyy), f.x), f.y), f.z); }
float marks(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return 2. * mix(fract(sin(i * 12.9898) * 43758.5453), fract(sin((i + 1.) * 12.9898) * 43758.5453), f) - 1.; }   // EDU: what the chisel leaves, line beside line
float fan(vec3 l, vec3 n, vec3 v, vec3 t, float w, float off, float m) { vec3 h = normalize(l + v); float x = dot(h, t) + off, z = max(dot(h, n), 0.), e = exp(-x * x / (w * w)); return e * mix(uBrush.y, 1., z * z) * (1. + uSheen.y * m); }   // EDU: brushed metal is bright where its marks lie across the light
#endif
#ifdef HERD
uniform vec4 uHerd;   // PAR heights between which the lower neck goes dark (measured across it, so that the chin stays light); distances behind the line of the face between which a horse loses the light (as much as its copy's fourth number says)
#endif
#ifdef HALL
in float vHeat; uniform vec4 uFade, uRows, uLid; uniform vec2 uWall; uniform vec3 uEmber;
vec2 axis(vec3 p) { vec2 a = p.xz - uRows.xy, g = vec2(uLid.w, uRows.z); return a - g * floor(a / g + .5); }   // from the middle of the nearest column of the grid
float rows(vec3 p) {   // the shadow of an endless grid of columns, worked out instead of looked up: crisp, and it reaches as far as the grid does
  // uRows: x of the first row, z of one column, distance along a row, radius. uLid: height of the columns, 1 = a beam lies on every row, taper, distance from row to row
  float s = 1.; vec2 a = axis(p);
  if (p.y < uLid.x && length(a) < uRows.w * 1.1) {   // on a shaft: it stands in its own light, and so does every flute (20, a ridge at angle 0, .088 of the radius deep) behind the ridge next to it
    float k = .314159, g = atan(a.y, a.x), e = mod(g - atan(uKey.z, uKey.x) + 3.14159, 6.28318) - 3.14159, u = fract(g / k), c = e > 0. ? u : 1. - u, f = abs(e);
    s = f > 1.9 ? 0. : smoothstep(-.03, .03, (1.04 - .352 * u * (1. - u)) * sin(f) - max(sin(f - c * k), sin(f - (c + 1.) * k))); }
  for (int i = 0; i < 8; i++) { float t = (uRows.x + float(i) * uLid.w - p.x) / uKey.x; if (t <= 0.) break; vec3 q = p + uKey * t; if (i == 0 && uLid.y > .5 && q.y - uKey.y / uKey.x * .92 * uRows.w > uLid.x) return 0.; if (q.y > uLid.x || t * length(uKey.xz) < uRows.w * 1.3) continue;
    float r = uRows.w * (1. - uLid.z * q.y / uLid.x), d = abs(mod(q.z - uRows.y + .5 * uRows.z, uRows.z) - .5 * uRows.z) * abs(uKey.x) / length(uKey.xz); s = min(s, smoothstep(r * .9, r * 1.1, d)); } return s; }
#endif
#ifdef RUIN   // POI: the Colosseum. Materials 15 (its stone) and 16 (the ground round it)
in float vHeat; uniform vec4 uOval, uStone, uVault, uRoad, uLamp[80]; uniform vec2 uLift;   // POI. uOval: half axes of the outer wall's face, number of bays, metres in a bay. uLamp: how bright the lamp is behind each arch, bay by bay, four storeys. uStone: joints, holes, unevenness, wear. uVault: strength of the lamps, how much sun gets into the vaults, tone of the paper. uLift: how far a point is moved off its surface before its shadow is looked up, in metres, and in depth. uRoad: distance of its two edges from the wall, width of the lines, half their least width in printed dots
#define LIFT uLift
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
vec3 unroll(vec3 p, out vec2 side) {   // POI: where a point lies on the building: bays along the oval, height, metres outwards from the wall's face (the nearest point of the oval, found in three steps). side: the direction outwards
  vec2 q = abs(p.xz), r = uOval.xy, e = vec2(1., -1.) * (r.x * r.x - r.y * r.y) / r, t = normalize(q / r + 1e-4);
  for (int i = 0; i < 3; i++) { vec2 c = e * t * t * t, a = r * t - c, b = q - c; t = normalize(max((b * length(a) / max(length(b), .01) + c) / r, 1e-5)); }
  vec2 o = r * t; side = normalize(t * r.yx) * sign(p.xz + 1e-6); float m = (r.x * r.x - r.y * r.y) / (r.x * r.x + r.y * r.y), g = atan(t.y * sign(p.z + 1e-6), t.x * sign(p.x + 1e-6)); if (g < 0.) g += 6.2831853;
  return vec3((g - .2512 * m * sin(2. * g) - .0157 * m * m * sin(4. * g)) / 6.2831853 * uOval.z, p.y, (dot(q, q) > dot(o, o) ? 1. : -1.) * length(q - o)); }
float lit(vec3 p) {   // POI: the lamps, seen from inside the vaults: every bay and storey has its own, and between two bays they blend
  vec2 s; float u = unroll(p, s).x - .5, i = floor(u), f = smoothstep(.25, .75, u - i); int a = int(mod(i, uOval.z)), b = int(mod(i + 1., uOval.z)), k = p.y < 11. ? 0 : p.y < 22.9 ? 1 : p.y < 34.5 ? 2 : 3; return mix(uLamp[a][k], uLamp[b][k], f); }
float inside = 0.;   // POI: 1 in the vaults, where only the lamps print in light dots
float stone(vec3 n, float near, float far, float key, float amb, float rim, float fr) {
  vec2 side; vec3 w = unroll(vP, side); float out_ = dot(n.xz, side), run = dot(n.xz, vec2(-side.y, side.x)), kind = vA.z * 3., m = w.x * uOval.w; bool deep = w.z < -52.5;
  vec2 q = deep ? (abs(n.y) > .7 ? vP.xz : abs(n.x) > abs(n.z) ? vP.zy : vP.xy) : abs(n.y) > .7 ? vec2(m, w.z) : abs(out_) >= abs(run) ? vec2(m, w.y) : vec2(w.z, w.y);
  vec2 fw = fwidth(q); float px = clamp(max(fw.x, fw.y), .002, 9.), ink = 0., tint = 0.;
  vec2 arch = vec2((fract(w.x) - .5) * uOval.w, w.y - (w.y < 11.1 ? 5.55 : w.y < 22.95 ? 17.15 : 28.85)); float ray = length(arch); bool fan = arch.y > 0. && w.y < 34. && abs(w.z) < .3 && abs(out_) > .6 && ray > 2.08 && ray < 3.42;   // POI: the wedge stones round the arches of the outer wall
  if (fan && kind < 1.5) {
    float a = atan(arch.y, arch.x) / 3.1415927 * 13., f = fract(a), chip = cloud(q * 1.7) * cloud(q * 5.3), half_ = .009 + .045 * chip * chip * uStone.w, d = min(f, 1. - f) * .2416 * ray; if (ray > 2.8) d = min(d, 3.42 - ray);
    ink = (1. - smoothstep(half_, half_ + 1.2 * px, d)) * min(1., 2.2 * half_ / px) * smoothstep(.07, .026, px) * uStone.x; tint = (hash(vec2(floor(a), floor(w.x) + 31. * floor(w.y / 11.4))) - .5) * uStone.z * smoothstep(.3, .1, px);
  } else if (kind < .5) {   // POI: blocks of travertine: courses of uneven stones, open joints, the holes left by the iron clamps
    float H = .94, row = floor(q.y / H), len = mix(1.5, 2.5, hash(vec2(row, 3.))), x = q.x / len + hash(vec2(row, 7.)) * 9., col = floor(x); vec2 f = vec2(x - col, q.y / H - row), id = vec2(col, row);
    float show = smoothstep(7., 16., H / px), d = min(min(f.x, 1. - f.x) * len, min(f.y, 1. - f.y) * H), chip = cloud(q * 1.7) * cloud(q * 5.3), half_ = .010 + .05 * chip * chip * uStone.w;
    ink = (1. - smoothstep(half_, half_ + 1.2 * px, d)) * min(1., 2.2 * half_ / px) * show * uStone.x; tint = (hash(id) - .5) * uStone.z * smoothstep(2.5, 6., H / px);
    for (int i = 0; i < 2; i++) { vec2 c = id + vec2(float(i), 0.); float a = hash(c + 17.); if (a > .72) continue; vec2 o = vec2((c.x - col - f.x) * len + (hash(c + 5.) - .5) * .5, (.5 + (hash(c + 11.) - .5) * .8 - f.y) * H); float r = .05 + .12 * hash(c + 23.) * hash(c + 29.), k = length(o * vec2(1., .8 + .5 * a)) + (cloud(q * 9.) - .5) * .07; ink = max(ink, (1. - smoothstep(r - px * .5, r + px, k)) * smoothstep(1., 2.5, 2. * r / px) * uStone.y); }
    if (hash(id + 41.) > .982) { vec2 e = vec2(min(f.x, 1. - f.x) * len, f.y * H); float in2 = smoothstep(.02, .02 + px, min(e.x, min(e.y, H - e.y))); ink = max(ink, in2 * smoothstep(3., 6., H / px) * (e.y < .13 ? 0. : .97)); tint = max(tint, 0.); }   // POI: here and there a stone is missing
  } else if (kind < 1.5) {   // POI: worked stone: only now and then a cut
    if (kind < .85) { float id = floor(w.x + .5), y = w.y / 1.62 + hash(vec2(id, 5.)) * 3., f = fract(y), chip = cloud(vec2(m, w.y) * 2.3 + id) * cloud(vec2(m, w.y) * 6.1), half_ = .010 + .09 * chip * chip * uStone.w, d = min(f, 1. - f) * 1.62;   // POI: the drums of a half column
      ink = (1. - smoothstep(half_, half_ + 1.2 * px, d)) * min(1., 2.2 * half_ / px) * smoothstep(.08, .034, px) * uStone.x; tint = (hash(vec2(floor(y), id)) - .5) * uStone.z * .8 * smoothstep(.3, .1, px); }
    else tint = (hash(vec2(floor(m / 2.26 + .5), 1.)) - .5) * uStone.z * .4;
  } else if (kind < 2.5) {   // POI: brick and rubble
    float a = cloud(q * vec2(.55, .8)), b = cloud(q * vec2(2.1, 5.)), s2 = smoothstep(2., 5., .45 / px); tint = ((a - .5) * .5 + (b - .5) * .7 * s2) * uStone.z * 1.6 - .13;
  }
  float in_ = w.z < -9.15 && vHeat > .25 ? 1. : smoothstep(.36, .56, vHeat); inside = in_; key *= mix(1., uVault.y, deep && vP.y < -2. ? 1. : in_); amb *= mix(1., uVault.w, in_);   // POI: little sun gets into the vaults and into the cellar
  float L = uMix.x * key + uMix.y * amb + uMix.z * rim + uMix.w * fr * far + uFill.w * clamp(dot(n, uFill.xyz), 0., 1.) * mix(.45, 1., far); L *= mix(.42, 1., smoothstep(.1, .95, near)) * (1. + tint) * (1. - .92 * ink); return L; }
vec3 street(float sh, float far) {   // POI: the ground is plain paper: only what lies in shadow prints, and the two edges of the road, as solid lines. Gives its tone, how much of it prints, and 1 on a line
  float L = uFloor.x * mix(.4, 1., far) * mix(uFloor.y, 1., sh), on = 0.; if (uRoad.z > 0.) { vec2 s; float d = unroll(vP, s).z, px = max(fwidth(d), .001) * uCrude.y, e = min(abs(d - uRoad.x), abs(d - uRoad.y)); on = step(e, max(uRoad.z * .5, px * uRoad.w)); } return vec3(L, smoothstep(.03, .2, 1. - L / uFloor.x), on); }
#else
#define LIFT vec2(.018, .0007)
#endif
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float shade(vec3 p, vec3 n) {   // compared here, not by the graphics chip: iPhone Safari's simulator returned full shadow everywhere
#ifdef HALL
  if (uWall.y > 0. && p.x > uWall.x && p.y + uKey.y * (uWall.x - p.x) / uKey.x < uWall.y) return 0.;   // uWall: a long building across the way throws its shadow, x of its near side and its height
  if (uRows.w > 0. && vX.x > .5 && n.y < .5 && p.y < uLid.x * .85 && length(axis(p)) < uRows.w * 1.1 && length(p.xz - uRows.xy) > uRows.w * 2.) return rows(p + n * .018);   // shafts, but not the one at uRows.xy, which is not like the others
#endif
#ifdef DOOR
  if (uMat == 12) return gaps(p); if (uMat == 13) return 0.;
  float on, self = hollow(p, on); on *= uPorch.z; vec3 p0 = p; if (on > 0.) p += uKey * .22 + vec3(uKey.x, 0., uKey.z) * .12;   // the hollow is worked out; the shadow picture only answers for what stands further away
#endif
  vec4 q = uLightVP * vec4(p + n * LIFT.x, 1.); vec3 s = q.xyz * .5 + .5; if (any(lessThan(s, vec3(0.))) || any(greaterThan(s, vec3(1.))))
#ifdef HALL
    return uRows.w > 0. ? rows(p + n * .018) : 1.;
#else
    return 1.;
#endif
  float a = ign(gl_FragCoord.xy) * 6.2832, r = 0.; for (int i = 0; i < 16; i++) { float k = sqrt((float(i) + .5) / 16.) * uSoft, t = a + float(i) * 2.39996; r += step(s.z - LIFT.y, texture(uShadow, s.xy + k * vec2(cos(t), sin(t))).r); } 
#ifdef DOOR
  if (on > 0.) { r *= self; if (on < 1.) { q = uLightVP * vec4(p0 + n * .018, 1.); s = q.xyz * .5 + .5; float r0 = 0.; for (int i = 0; i < 16; i++) { float k = sqrt((float(i) + .5) / 16.) * uSoft, t = a + float(i) * 2.39996; r0 += step(s.z - .0007, texture(uShadow, s.xy + k * vec2(cos(t), sin(t))).r); } r = mix(r0, r, on); } }   // from the one to the other without a jump
#endif
  return r / 16.; }
float box(vec3 r, vec3 c, vec3 u, vec2 half_, float soft) { vec3 w = normalize(c), x = normalize(cross(u, w)), y = cross(w, x); float d = dot(r, w); if (d <= 0.) return 0.; vec2 q = vec2(dot(r, x), dot(r, y)) / d; vec2 e = 1. - smoothstep(half_ - soft, half_ + soft, abs(q)); return e.x * e.y; }
float studio(vec3 r) { if (uKey.x > 0.) r.x = -r.x; r.xz = mat2(cos(uSpin), -sin(uSpin), sin(uSpin), cos(uSpin)) * r.xz;   // what a polished surface sees: two tall windows, a strip overhead, a faint floor
  return 1.1 * box(r, vec3(-1.25, .55, 1.), vec3(0, 1, 0), vec2(.2, .8), .17) + .5 * box(r, vec3(1.5, .25, .55), vec3(0, 1, 0), vec2(.12, 1.1), .03) + .75 * box(r, vec3(.1, 1., .35), vec3(0, 0, 1), vec2(1.3, .16), .05) + .07 * (1. - smoothstep(-.9, -.1, r.y)) + .03; }
float ring(vec2 p, float r, float count, float size, float turn) { float a = atan(p.y, p.x) / 6.28318 * count + turn, k = (floor(a) + .5 - turn) / count * 6.28318; return 1. - smoothstep(size * .84, size, length(p - r * vec2(cos(k), sin(k)))); }
float pupil(vec2 p, float fine) {   // where a foveated picture spends its samples: dense in the middle, sparse outside. One eye gets many small ones, the other few large ones
  if (uBold > 0.) { p /= uBold; fine = 0.; }   // small figures: both eyes get the pattern with few dots, uBold times larger
  p *= 1.1; float z = mix(1.55, 1., fine), o = 1. - smoothstep(.028 * z, .034 * z, length(p));
  if (fine > .5) { o = max(o, ring(p, .066 + uOpen, 9., .0135, 0.)); o = max(o, ring(p, .108 + uOpen, 14., .0145, .5)); o = max(o, ring(p, .158 + uOpen, 18., .0155, 0.)); o = max(o, ring(p, .218 + uOpen, 21., .0165, .5)); }
  else { o = max(o, ring(p, .104, 6., .026, 0.)); o = max(o, ring(p, .2, 10., .029, .5)); } return o; }
#ifdef CROWD
float spot(vec2 p) {   // the same eye on a small copy. Its dots are too fine to print there, so a solid spot grows from the middle until only the spot is left, never smaller than about two printed dots
  float k = smoothstep(.0105, .0185, vDot), r = min(max(.17, 1.1 * vDot), .38) * k, e = .35 * vDot; return max(k > 0. ? 1. - smoothstep(r - e, r + e, length(p)) : 0., pupil(p, 0.) * (1. - smoothstep(.75, 1., k))); }
#endif
#ifdef GAZE
vec2 stare(vec3 p, vec3 lit) {   // the tone an eyeball prints in, and how much of it to use. uOrbs: middle and radius of each eyeball, uLook: where they look (0, 0, 1 is straight ahead) and how awake they are, uIris: size of the iris, of the pupil, of the fleck of light, tone of the white
  for (int i = 0; i < 2; i++) { vec3 d = p - uOrbs[i].xyz; float l = length(d); if (d.z < 0. || l > uOrbs[i].w * 1.095) continue;   // the lids stand further out than the ball, so nothing is painted on them
    vec3 e = d / l, c = normalize(uLook.xyz); float r = dot(e, c) > 0. ? length(cross(e, c)) * uOrbs[i].w : 9., w = uLook.w, R = uIris.x * w, f = .004, g = length(cross(e, normalize(c + lit))) * uOrbs[i].w;
    float disc = 1. - smoothstep(R - f, R + f, r), ring = smoothstep(R * .8 - f, R * .8 + f, r), hole = 1. - smoothstep(uIris.y * w - f, uIris.y * w + f, r), fleck = 1. - smoothstep(uIris.z * w - f, uIris.z * w + f, g);
    return vec2(mix(uIris.w, max(mix(.34 * (1. - ring) * (1. - hole), 1., fleck * step(.01, w)), 0.), disc), max(disc, step(.01, w))); }
  return vec2(0.); }
#endif
float past(vec3 p) {   // 0 where the temple's inner room (half width, half length, height) stands between a point and the edge light
  if (p.y > uRoom.z) return 1.; vec2 i = 1. / uRim.xz, a = (-uRoom.xy - p.xz) * i, b = (uRoom.xy - p.xz) * i, lo = min(a, b), hi = max(a, b); return max(max(lo.x, lo.y), 0.) < min(hi.x, hi.y) ? 0. : 1.; }
void main() {
#ifdef DOOR
  if (uMat == 11) { o = vec4(0., 1., 0., 1.); return; }   // the way through: no tone, only the mark
#endif
  vec3 n = normalize(vN), v = normalize(uEye - vP); float nv = dot(n, v); if (nv < 0.) n = normalize(n - v * nv * 1.02);
  float near = vA.x, far = mix(vA.y, vA.z, uWorn), nl = dot(n, uKey), sh = shade(vP, n), w = .1, fr = pow(1. - clamp(dot(n, v), 0., 1.), 4.), glow = 0., cov = 1., full = 0., calm = 1. - smoothstep(0., .02, uOpen), L;   // calm: while the eye opens, nothing else on the headset shines
  float key = clamp((nl + w) / (1. + w), 0., 1.) * sh, amb = (.55 + .45 * n.y) * far, rim = clamp(dot(n, uRim), 0., 1.) * far * far * past(vP), gloss = pow(max(dot(n, normalize(uKey + v)), 0.), 60.) * sh;
  if (uRoom.z > 0. && uMat == 0 && vP.y < 5.4 && (abs(vP.z) < uRoom.y + 2.1 ? vP.x * vN.x < 0. : vP.z < 0. && vN.z > 0.)) { key *= .13; rim *= .25; }   // the light that slips past the front columns onto the rows behind them is only a hint, not a bright shape cut by shadow
  if (uFlag.y > uFlag.x && uMat == 0) { float f = smoothstep(uFlag.x, uFlag.y, vO.y + uFlag.z * abs(vO.z)); key *= f; gloss *= f; }   // the main light fades out below a height, as if a card were held in front of the lamp; the third number lifts the card in the model's middle
  if (uMat == 6) { key = 0.; rim = 0.; } if (uMat == 0 || uMat == 6) { L = uMix.x * key + uMix.y * amb + uMix.z * rim + uMix.w * fr * far + .12 * gloss + uFill.w * clamp(dot(n, uFill.xyz), 0., 1.) * mix(.45, 1., far); L *= mix(.42, 1., smoothstep(.1, .95, near)); if (uMat == 6) L *= .3; else { if (uMelt > 0.) cov = mix(1., smoothstep(uMeltAt.x, uMeltAt.y, uEye.y + (vP.y - uEye.y) * uEye.z / max(uEye.z - vP.z, 1.)), uMelt); cov *= 1. - uPass * smoothstep(2.6, 3.3, vP.z + .6 * max(0., -3.6 - vP.x)); } }   // marble; 6 is the room inside the temple, which stays dark. uMelt: the figure fades into the paper towards the words below it; measured as it appears to the reader, whatever stands nearer or farther. uPass: his hands and the sceptre are gone, once the page has moved past them
  else if (uMat == 1) { vec3 r = reflect(-v, n); L = .035 + .06 * key + .05 * amb + studio(r) * mix(.32, 1., fr)   // polished shell
#ifdef CROWD
    * uShine
#endif
    ; }
  else if (uMat == 2) { L = (.1 * key + .05 * amb + .04 * rim + .04 * fr) * mix(.4, 1., near); }   // cloth and foam
  else if (uMat == 3) { L = (.55 * key + .3 * amb + .4 * rim) * calm; }   // small metal parts
  else { vec3 r = reflect(-v, n); L = .02 + studio(r) * mix(.25, 1., fr) * calm; glow = uGlow; }   // glass
  if (uMat == 7) { L = .3 + .75 * key + .35 * amb + .5 * rim + .5 * gloss; L *= mix(.7, 1., near); glow = 1.; full = uBright; }   // the amber disc
  if (uMat == 8) { L = 6. * smoothstep(.3, .36, nl); glow = 1.; }   // a plain sign: sides turned to the light print solid in the accent, all others solid dark, nothing between
  if (uMat == 9) L = 4.;   // thin lines: always full tone, so that they stay clean
#ifdef VOTE
  if (uMat == 13) {   // bronze turned on a lathe: its light lies in two wedges, its groove prints as one clean ring, and a glowing copy stays bright when its face turns away from the light
    vec3 T = normalize(vT + vec3(1e-6)), A = normalize(vAx), h = normalize(uKey + v); A *= sign(dot(A, v)); float th = dot(T, h), sp = pow(max(1. - th * th, 0.), 22.) * pow(max(dot(n, h), 0.), 2.), rr = length(vO.xy), lit = smoothstep(.08, .4, dot(A, uKey)), axle = step(rr, .087) * step(.072, abs(vO.z)) * step(abs(vO.z), .258);
    L = (.05 + .8 * key + .08 * amb + .3 * rim * (1. - vX.w) + .9 * sp * sh + .35 * studio(reflect(-v, n)) * far) * mix(.16, 1., smoothstep(.3, .92, near)); L = mix(L * smoothstep(.02, .42, L), L + mix(mix(.75, .12, lit), .1, axle) * smoothstep(.3, .9, near), vX.w);
    float ring = abs(vO.z) < .04 ? 1. - smoothstep(.006, .02, abs(rr - .318)) : 0.; L *= 1. - ring * max(lit, vX.w); L += .9 * ring * (1. - lit) * (1. - vX.w) * smoothstep(.55, .95, abs(dot(normalize(cross(vT, vAx)), normalize(uKey - A * dot(A, uKey))))); }   // on a face in the shade the groove catches the light at two places
  if (uMat == 14) { vec3 r = reflect(-v, n); r.xz = mat2(cos(uSpin), -sin(uSpin), sin(uSpin), cos(uSpin)) * r.xz; float out_ = smoothstep(.0, .1, dot(cross(vT, vAx), n)); L = (.02 + .05 * amb + .10 * key + 1.5 * box(r, vec3(-1.3, .1, .8), vec3(0, 1, 0), vec2(.2, .62), .1) * out_ * smoothstep(.62, .3, abs(n.y)) + .3 * fr * far * out_) * smoothstep(.25, .7, far); if (vO.y > -.004) L = .25 + 1.1 * key + .3 * amb; }   // black glazed clay, dark inside, the flat of the lip left pale
#endif
#ifdef GAZE
  if (uMat == 10) { L = (.62 * key + .14 * amb + .34 * rim + .1 * fr) * mix(.22, 1., near); glow = 0.; }   // soft foam and the matte inside of the loose headset: dark, but its roundness shows
#endif
#ifdef CROWD
  if (uMat == 0) L *= uTint;
#endif
#ifdef DOOR
  if (uMat == 0) { float d = length(uEye - vP); L *= (1. - .36 * uPorch.z * flute(vP) * smoothstep(14., 5., d)) * (1. - .85 * uPorch.z * seam(vP, n) * smoothstep(24., 15., d)); }   // nearby, the hollows and the joints show
  float shaft = beam(vP, n) * uGate.w; if (uMat == 0 || uMat == 6) L += shaft * mix(.42, 1., smoothstep(.1, .95, near));   // the light out of the door on the old stones
  if (uMat == 12) { L = uMix.y * amb + uMix.w * fr * far + uFill.w * clamp(dot(n, uFill.xyz), 0., 1.) * mix(.45, 1., far); L = (L * mix(.3, 1., uPorch.y) + uMix.x * key + shaft) * mix(.42, 1., smoothstep(.1, .95, near)); }   // the stones of the porch: at first as dark as the room
  if (uMat == 13) { vec3 h = reflect(-v, n); float sun = max(dot(n, uBeam), 0.); L = (.02 + .05 * amb + .05 * fr * far + uPorch.w * (.5 * shaft + 1.6 * uGate.w * smoothstep(0., .1, shaft) * pow(max(dot(h, uBeam), 0.), 14.))) * mix(.3, 1., smoothstep(.1, .95, near)); L = mix(.03, L, uPorch.z); }   // bronze: almost black, with a hard shine where the light hits it. From afar it is as dark as the room
#endif
#ifdef EDU
  if (uMat == 11) {   // EDU: bronze: dark, with two bright fans that stand still while the wheel turns, as on every disc from a lathe. Its third shade number says: filed along the arm, not turned
    bool filed = vA.z > .5; float q = filed ? (abs(vO.x) < abs(vO.y) ? vO.x : vO.y) + 9. : length(vO.xy), px = fwidth(q), lm = (lump(vO * 1.7 + 9.) - .5) * (filed ? .3 : 1.), wide = uBrush.x * (filed ? .85 : 1.);
    float m = (1. - smoothstep(.25, .6, px * 16.)) * marks(q * 16.) * (filed ? .1 : .6) + (1. - smoothstep(.25, .6, px * 33.)) * marks(q * 33. + 7.) * (filed ? .3 : .5);   // EDU: marks finer than a dot are left out
    vec3 t = normalize(vT + vec3(1e-6, 0., 0.)); if (filed) { n = normalize(n + t * .3 * (vO.x * vO.x - vO.y * vO.y) * vO.x * vO.y / pow(max(length(vO.xy), .5), 3.)); t = cross(normalize(vN), t); } t = normalize(t - n * dot(t, n));   // EDU: an arm is a little round across its width
    float one = fan(uKey, n, v, t, wide, uSheen.x * lm, m); if (filed) one *= smoothstep(0., .3, one); one *= smoothstep(-.02, .1, nl) * sh; float two = filed ? 0. : fan(uRim, n, v, t, wide, uSheen.x * lm, m) * smoothstep(0., .2, dot(n, uRim)) * far;
    L = uMix.x * key + uMix.y * amb + uMix.z * rim * (1. - n.z * n.z) + uMix.w * fr * far + uBrush.z * one + uBrush.w * two + uFill.w * clamp(dot(n, uFill.xyz), 0., 1.) * far;
    L *= (1. + uSheen.z * lm) * mix(.3, 1., smoothstep(.1, .95, near)) * uTint * (1. + vX.y); glow = 0.;   // EDU: a copy's look x makes it lighter or darker
    if (vX.w > .5) L = mix(.1 + .62 * key, uSheen.w + 5. * key + .3 * rim, smoothstep(.25, .6, n.z)) * mix(.25, 1., smoothstep(.1, .95, near)); }   // EDU: the amber copy prints solid on its front, so that it stays one clear shape, and in half tone on its sides, so that it has a body
  if (uMat == 12) { L = 0.; glow = 0.; }   // EDU: engraved lines: always full dark
#endif
#ifdef HERD
  if (uMat == 0) L *= mix(.12, 1., smoothstep(uHerd.x, uHerd.y, dot(vO.xy, vec2(-.45, .9)))) * (1. - vX.w * smoothstep(uHerd.z, uHerd.w, dot(vO.xy - vec2(.4, 4.9), vec2(.74, -.67))));
#endif
  if (uMat == 5) { L = uFloor.x * mix(.25, 1., far) * mix(uFloor.y, 1., sh); cov = 1. - smoothstep(uFloor.z, uFloor.w, length(vP.xz)); }   // ground
  if (uGaze.z * vX.x > 0. && uMat != 0 && uMat < 5 && vO.z > uEyes.w) { vec2 p = vO.xy - uEyes.xy - uGaze.xy - vX.yz; float e = max(floor(gl_FragCoord.x / (4. * uCrude.y)) * 4. + 2. < uCrude.x ? 0. : pupil(p + vec2(uEyes.z, 0.), 0.), pupil(p - vec2(uEyes.z, 0.), 1.)) * uGaze.z * vX.x; 
#ifdef CROWD
    e = max(spot(p + vec2(uEyes.z, 0.)), spot(p - vec2(uEyes.z, 0.))) * uGaze.z * vX.x; full = e; glow = max(glow, smoothstep(0., .12, e)); }   // eyes that are only half lit are already amber
  glow = max(glow, float(vX.w > ign(floor(gl_FragCoord.xy * .5))));   // a copy turns amber dot by dot, never through a fifth colour
#else
    full = e; glow = max(glow, e); }
#ifdef VOTE
  glow = max(glow, uMat == 13 ? step(vO.x + .5, vX.w * 1.02 - .01) : vX.w);   // the amber runs over a ballot from edge to edge
#else
  glow = max(glow, vX.w);
#ifdef HERD
  if (uMat == 0) glow = 0.;   // PAR marble stays marble: here the fourth number of a copy is shade
#endif
#endif
#endif
#ifdef HALL
  if (uMat == 7) L = max(L + uEmber.x, 0.); if (uMat == 0 && uFade.w > 0.) L *= 1. - vX.y;   // amber parts shine by themselves (ember x); where fade is on, a marble copy may stand in less light (its number called look x)
  float hot = uMat == 0 ? L + vHeat * uEmber.y : L, away = uMat == 7 ? 0. : uFade.w * smoothstep(uFade.x, uFade.y, length(uEye - vP));
#endif
#ifdef RUIN
  float lamp = 0.; vec3 way = vec3(0.); if (uMat == 15) { L = stone(n, near, far, key, amb, rim, fr); lamp = lit(vP) * vHeat; } else if (uMat == 16) { way = street(sh, far); L = way.x; cov = way.y; } else if (uMat == 0 && vX.w > .5) L = .62 + .5 * L;   // POI: the amber car shines by itself
#endif
  if (uMix.w < 0.) L = max(L, 0.);   // a negative fourth number in mix darkens the outline instead of lighting it; light itself stays at or above zero
#ifdef RUIN
  float L0 = L;
#endif
  L = 1. - exp(-L * uTone.x); L = mix(L, L * L * (3. - 2. * L), uTone.y);
#ifdef HALL
  if (hot > 0. && uMat == 0 && vHeat * uEmber.y > 0.) { hot = 1. - exp(-hot * uTone.x); hot = mix(hot, hot * hot * (3. - 2. * hot), uTone.y) - L; } else hot = 0.;   // what the amber light adds here (ember y; the packer bakes who sees it as heat)
  L = mix(L, uFade.z + (uMat == 0 ? vX.z : 0.), away) + hot; if (hot > 0.) glow = max(glow, step(.5, hot / max(L - uEmber.z, hot)));   // far things settle into one tone (fade: from, to, tone, how much; a marble copy's look y is added to that tone), the amber light lies on top; dots it lifts above the paper print amber
#endif
#ifdef RUIN
  L = mix(L, min(L, uVault.z + .02), inside);
  lamp *= uVault.x; lamp *= smoothstep(.32, .4, lamp); if (lamp > 0.) { float a = 1. - exp(-(L0 + lamp) * uTone.x); a = mix(a, a * a * (3. - 2. * a), uTone.y); glow = max(glow, step(.5, (a - L) / max(a - uVault.z, .001))); L = max(L, a); }   // POI: the lamp behind an arch; what it lifts above the paper prints amber. A lamp too weak to print adds nothing, so that a dying light leaves no stray dots
#endif
  L = pow(clamp(L, 0., 1.), uTone.z); if (uMat == 7) L = mix(L, .52 + .48 * smoothstep(-1.05, .35, (gl_FragCoord.y - uBall.y) / uBall.z), uBall.w);
  o = vec4(mix(L, 1., full), glow, 1., 1.) * vec4(vec3(cov), 1.); if (uMat == 8) o.a = 0.;   // no alpha marks a sign, see below
#ifdef EDU
  o.a = .9;   // EDU: a dot on the border of amber and cream takes one ink, never a mix
#endif
#ifdef HERD
  if (uMat == 8) o.rg = vec2(0., step(.5, o.r));   // PAR a sign keeps its light out of the first number, so that the marble next to a thin rein stays as dark as it is
#endif
#ifdef RUIN
  if (uMat == 16 && (way.z > .5 || cov <= 0.)) o = vec4(0., 0., way.z, 0.); else o.a *= .9;   // POI: a line on the road prints solid dark, like a sign; the bare ground prints nothing. A little less than full alpha: every dot takes one ink, amber or cream, never a mix of the two
#endif
#ifdef GAZE
  if (uLook.w > 0. && uMat == 0) { vec2 e = stare(vO, vec3(sign(uKey.x) * .2, .24, 0.)); o.r = mix(o.r, e.x < uIris.w ? e.x : max(o.r, e.x), e.y); }   // the white is only lifted, never darkened
#endif
}`
const QUAD_VS = HEAD + `out vec2 vU; void main() { vU = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vU * 2. - 1., 0., 1.); }`
const REDUCE_FS = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uCrisp, uSS, uSign, uTap, uWide;   // uSign: a sign (material 8, no alpha) is in the picture. It keeps its own hard edge, is left out when the marble behind it is sharpened, and the marble goes dark right next to it
vec4 take(vec2 u) { vec4 s = texture(uSrc, u); if (uSign > .5 && uSign < 1.5) s.r = s.b * max(0., s.r - s.b + s.a) / max(s.a, .01); return uSign > .5 ? s * s.a : s; }   // uSign 1: where a pixel is shared by the big pointer and the marble, the pointer's own light is taken out first; the mean of both would be the tone of the paper
vec4 four(vec2 u) { vec2 e = uPx * uTap; return .25 * (take(u + e * vec2(-1., -1.)) + take(u + e * vec2(1., -1.)) + take(u + e * vec2(-1., 1.)) + take(u + e)); }
void main() {
  vec4 c = four(vU), all = c; if (uSign > .5) { all = .25 * (texture(uSrc, vU + uPx * vec2(-.5, -.5)) + texture(uSrc, vU + uPx * vec2(.5, -.5)) + texture(uSrc, vU + uPx * vec2(-.5, .5)) + texture(uSrc, vU + uPx * vec2(.5, .5)));   // PAR (split)
    if (uSign > 1.5 && all.a < .5 * all.b) { o = all.b < .5 ? vec4(0.) : vec4(step(.5 * (all.b - all.a), all.g), 1., 1., 0.); return; }   // PAR thin signs (reins): whole dots with a clean edge, also against the paper
    if (all.a < .5 * all.b) { o = all; return; } }   // PAR (split)
  if (c.b < .01) { o = all; return; } vec2 r = uPx * uSS; vec4 n = c, f = c; float beside = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 d = vec2(cos(a), sin(a)) * r; n += take(vU + d * 1.3); f += take(vU + d * uWide); if (uSign > .5) { vec4 s = texture(uSrc, vU + d * 1.3); beside += (s.b - s.a) / 8.; } }
  float L = c.r / c.b, Ln = n.r / max(n.b, .01), Lf = f.r / max(f.b, .01); L = clamp(L + uCrisp * (L - Ln) + uCrisp * .7 * (Ln - Lf), 0., 1.) * (1. - beside); o = vec4(L * all.b, uSign > .5 ? max(all.g + all.a - all.b, 0.) : all.g, all.b, all.a); }`
const SIM_FS = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D uOld; uniform vec2 uGrid, uAt, uVel; uniform float uDt, uR, uPush, uTime;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec4 s = texture(uOld, vU); vec2 home = vU * uGrid, p = home + s.xy, d = p - uAt; float l = length(d), k = exp(-l * l / (uR * uR)); vec2 c = floor(home);
  float a = h(c) * 6.2832 + uTime * (.6 + h(c + 7.)); vec2 f = -s.xy * 26. - s.zw * 6.2;
  f += uPush * k * (d / (l + 1.) * 900. * (.4 + h(c + 3.)) + uVel * 5. * h(c + 11.) + vec2(cos(a), sin(a)) * 520.);
  s.zw += f * uDt; s.xy += s.zw * uDt; if (dot(s.xy, s.xy) + dot(s.zw, s.zw) * .01 < .004) s = vec4(0.); o = s;
}`
const DOTS_VS = HEAD + `
uniform sampler2D uTone_, uSim, uNext; uniform float uFlood, uHorizon; uniform vec4 uSun, uDisc; uniform ivec2 uGrid; uniform vec2 uRes, uOrg; uniform float uCell, uScatter, uTime, uEdge, uThrough, uWay, uPure; uniform vec4 uFovea; uniform vec2 uSplit; uniform int uLevels; uniform vec3 uHalf;
uniform vec4 uTones[3]; uniform vec2 uCalm[3]; uniform vec3 uInks[9];   // for each way: paper, gain, dark, gain of the dark dots; tones this close above the paper stay plain, and so do tints thinner than this; ink, dark ink, accent
uniform vec3 uSpot[17]; uniform int uSpots;
flat out vec4 vC; flat out float vS, vH;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
uniform int uPat;
float bayer8(ivec2 c) { int x = c.x ^ c.y, y = c.y, r = 0; for (int i = 0; i < 3; i++) { r = r << 2 | ((x >> i & 1) << 1 | (y >> i & 1)); } return (float(r) + .5) / 64.; }
float bayer(ivec2 c) { if (uPat == 1) return bayer8(c & 7); if (uPat == 2) return fract(52.9829189 * fract(dot(vec2(c), vec2(.06711056, .00583715)))); int x = c.x & 3, y = c.y & 3; int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[y * 4 + x]) + .5) / 16.; }
vec2 curl(vec2 p, float t) { return vec2(sin(p.y * 1.7 + t) + .5 * sin(p.y * 3.9 - t * 1.3 + p.x), cos(p.x * 1.5 - t * .8) + .5 * cos(p.x * 4.1 + t + p.y)); }
int step_(ivec2 c) {   // 1, 2 or 4 cells per dot, decided for blocks of 4 so dots of different sizes never overlap
  vec2 b = vec2(c / 4 * 4) + 2.; float e = uFovea.w * smoothstep(uFovea.z, uFovea.z * 2.4, length(b - uFovea.xy)); if (b.x < uSplit.x) e = max(e, uSplit.y); return e < .25 ? 1 : e < .7 ? 2 : 4; }
void main() {
  ivec2 c = ivec2(gl_VertexID % uGrid.x, gl_VertexID / uGrid.x); gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vC = vec4(0.); vS = 1.; vH = 0.;
  int z = step_(c); if (z > 1 && (c.x % z != 0 || c.y % z != 0)) return; vec4 t = vec4(0.), s = texelFetch(uSim, c, 0); bool late = uDisc.w > .5 && length(vec2(c) + .5 * float(z) - uDisc.xy) < uDisc.z + uEdge * (bayer8(c / z + ivec2(5, 2) & 7) - .5), open = late || uDisc.w < .5;   // uEdge: how wide the seam is in which the two pictures mix, dot by dot
  int w = late ? 2 : dot(uOrg + (vec2(c) + .5 * float(z)) * uCell, uHalf.xy) > uHalf.z ? 1 : 0; vec4 k_ = uTones[w]; float paper = k_.x, quiet = uCalm[w].x; for (int y = 0; y < z; y++) for (int x = 0; x < z; x++) { ivec2 k = min(c + ivec2(x, y), uGrid - 1); t += late ? texelFetch(uNext, k, 0) : texelFetch(uTone_, k, 0); } t /= float(z * z);
  if (uWay > .5 && t.g > 0. && t.g + t.b < 1.01) { vec4 b = texelFetch(uNext, c, 0); float g = t.g; if (g > .5) { late = true; w = 2; k_ = uTones[2]; paper = k_.x; quiet = uCalm[2].x; } t = vec4(t.r + g * b.r, g * b.g, t.b + g * b.b, 0.); t.a = t.b; }   // uWay: through the door of this picture one sees the next. The door has a green number and nothing else, glowing metal has a blue one as well
  if (uThrough > .5 && t.b < .5) { vec4 b = texelFetch(uNext, c, 0); if (b.b > t.b) { t = b; late = true; w = 2; k_ = uTones[2]; paper = k_.x; quiet = uCalm[2].x; } }   // uThrough: the next picture shows wherever this one leaves plain paper
  float sun = open && float(c.y) + .5 > uHorizon ? uSun.w * (1. - smoothstep(-1.5, 1.5, length(vec2(c) + .5 - uSun.xy) - uSun.z)) * (1. - t.b) : 0.; if (sun > 0.) { float hgt = (float(c.y) + .5 - uSun.y) / max(uSun.z, 1.); t = mix(t, vec4(1., 1., 1., 1.) * vec4(mix(1., .52 + .48 * smoothstep(-1.05, .35, hgt), uSun.w > .999 ? 1. : 0.), 1., 1., 1.), sun); }
  if (open && uFlood > 0. && uFlood > bayer8(c / z & 7)) t = vec4(1.);
  bool spot = false; if (z == 4) for (int i = 0; i < uSpots; i++) if (length(vec2(c / 4) + .5 - uSpot[i].xy) < uSpot[i].z) { spot = true; t = vec4(1.); }   // the coarse eye is made of whole cells, so its dots come out alike
  if (t.b < .02) return; float L = t.r / max(t.b, .02), up = clamp((L - paper - quiet) / (1. - paper - quiet), 0., 1.), dn = clamp((paper - L) / paper, 0., 1.), am = t.g / max(t.b, .02); if (k_.w != 1.) dn = pow(dn, k_.w); dn *= k_.z;
  int N = min(uLevels * z, 8); float a = L >= paper ? pow(up, k_.y) : dn; if (t.a < .5 * t.b) a = 1.;   // a sign is solid: whole dots in the accent or in the dark, so no paper shows along its edges
  if (a < uCalm[w].y) return;   // no lonely dots in calm shadow
  bool single = z == 1 && uCell < 1.5 && uLevels > 1; if (!single) a *= smoothstep(.02, .6, t.b); float th = bayer(c / z), size = 0., n = float(N), cw = uCell * float(z);
  for (int i = N - 1; i >= 0; i--) { float c0 = pow(float(i) / n, 2.), c1 = pow(float(i + 1) / n, 2.); if (a >= c0) { size = float((a - c0) / (c1 - c0) > th ? i + 1 : i); break; } }
  float px = max(1., floor(size / n * cw + .5)), hole = 0., ink = 1.;
  if (z == 1) { if (size < .5) return; if (single) ink = pow(size / n, L >= paper ? 1.4 : 2.7) * min(1., t.b); }   // where a dot is a single pixel it cannot grow: a small one is printed paler instead, and so is one that the edge of a figure covers only in part. The two curves make a pale dot as bright to the eye as the smaller dot it stands for, light on dark and dark on light
  else if (spot) px = cw; else {   // a coarse dot is a square that grows from the middle of its cell, then a cell whose hole closes: the gaps stay even on all four sides
    if (a > (L >= paper ? .62 : .75)) { px = cw; hole = 2. * min(floor(sqrt(1. - a) * cw * .5 + .5), floor(cw * .3 + .5)); } else { px = 2. * min(floor(sqrt(a) * cw * .5 + .5), floor(cw * .375)); if (px < 1.) return; } }
  vec2 g = vec2(c) + .5 * float(z), home = g; g += s.xy; float mv = length(s.xy);
  if (uScatter > 0.) { vec2 q = (home / vec2(uGrid) - .5) * vec2(float(uGrid.x) / float(uGrid.y), 1.); float r = h(home), k = smoothstep(r * .55, r * .55 + .45, uScatter); vec2 f = curl(q * 2.2 + r * .35, uTime * .25) + .7 * curl(q * 7. + r * 2., -uTime * .4); g += (f * .16 + q * .5 * r) * k * float(uGrid.y); mv += k * 40.; if (h(home + 5.) < k * .35) return; }
  if (mv > .6) { px = max(1., px - floor(min(mv * .12, px - 1.))); hole = max(0., min(hole, px - 4.)); }
  vec2 p = uOrg + g * uCell; p = floor(p - px * .5 + .5) + px * .5;
  gl_Position = vec4(p / uRes * 2. - 1., 0., 1.); gl_PointSize = px; vS = px; vH = hole; w = late ? 6 : dot(p, uHalf.xy) > uHalf.z ? 3 : 0; vC = vec4(L >= paper ? mix(uInks[w], uInks[w + 2], t.a < .98 * t.b ? step(.5, am) : uPure > .5 ? step(.475, am) : smoothstep(.35, .6, am)) : uInks[w + 1], ink);   // a dot that is part sign, part marble takes one ink, never a mix of two
}`
const DOTS_FS = HEAD + `flat in vec4 vC; flat in float vS, vH; out vec4 o; void main() { vec2 q = abs(gl_PointCoord - .5) * vS; if (max(q.x, q.y) < vH * .5) discard; o = vec4(vC.rgb * vC.a, vC.a); }`

const MASK_FS = HEAD + `uniform sampler2D uTone_; uniform ivec2 uGrid; uniform vec2 uOrg; uniform float uCell; uniform vec3 uPaperC; out vec4 o; void main() { ivec2 c = ivec2(floor((gl_FragCoord.xy - uOrg) / uCell)); if (texelFetch(uTone_, clamp(c, ivec2(0), uGrid - 1), 0).b < .5) discard; o = vec4(uPaperC, 1.); }`

export function createStage(canvas, { cell, levels, ss = 2, shadow = 2048 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, powerPreference: 'high-performance' }); if (!gl) return null
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear')
  const prog = (vs, fs, def) => { const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, def ? s.replace('\n', `\n#define ${def}\n`) : s); gl.compileShader(x); gl.attachShader(p, x); return x }); gl.linkProgram(p)
    let u; return { p, get u() { if (u) return u; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const x of sh) if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); console.error(gl.getProgramInfoLog(p)) } u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name) } return u } } }
  const P = { depth: prog(MESH_VS, DEPTH_FS), lit: prog(MESH_VS, LIT_FS), reduce: prog(QUAD_VS, REDUCE_FS), sim: prog(QUAD_VS, SIM_FS), dots: prog(DOTS_VS, DOTS_FS), mask: prog(QUAD_VS, MASK_FS) }
  const kind = s => s.kind || (s.bronze ? 'EDU' : s.herd ? 'HERD' : s.ruin ? 'RUIN' : s.rows ? 'HALL' : s.spots ? 'CROWD' : s.door ? 'DOOR' : s.balls ? 'GAZE' : 'lit'), dark = { VOTE: 1, HERD: 1 }, warm = k => { if (dark[k]) P['dark' + k] ||= prog(MESH_VS, DEPTH_FS, k); return P[k] ||= prog(MESH_VS, LIT_FS, k) }   // which version of the shader a view needs. warm: have it built ahead of time. dark: these bend their meshes, so their shadows need it too
  const none = gl.createVertexArray(), meshes = []
  const tex = (w, h, int, f, t, flt = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, int, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, flt], [gl.TEXTURE_MAG_FILTER, flt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x }
  const fbo = (color, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0); if (depth) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]) } return f }
  const shTex = tex(shadow, shadow, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST), shFbo = fbo(null, shTex)
  let W = 0, H = 0, gw = 0, gh = 0, C = 2, lv = 2, SS = ss, ox = 0, oy = 0, B = null, flip = 0
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES))

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 3), box = canvas.getBoundingClientRect(), w = Math.round(box.width * dpr), h = Math.round(box.height * dpr); if (w === W && h === H) return; W = canvas.width = w; H = canvas.height = h
    C = cell || (dpr >= 1.75 ? 3 : dpr > 1.2 ? 2 : 1); lv = levels || (C > 1 ? C : 4); SS = C > 1 ? ss : 1; gw = Math.ceil(W / C); gh = Math.ceil(H / C); ox = Math.round((W - gw * C) / 2); oy = Math.round((H - gh * C) / 2)
    if (B) { [B.lit, B.tone, B.toneB, ...B.sim].forEach(x => gl.deleteTexture(x)); [B.ms, B.litF, B.toneF, B.toneG, ...B.simF].forEach(x => gl.deleteFramebuffer(x)); B.rb.forEach(x => gl.deleteRenderbuffer(x)) }
    const lw = gw * SS, lh = gh * SS; B = { lw, lh, lit: tex(lw, lh, gl.RGBA8), tone: tex(gw, gh, gl.RGBA8, 0, 0, gl.NEAREST), toneB: tex(gw, gh, gl.RGBA8, 0, 0, gl.NEAREST), sim: [0, 1].map(() => tex(gw, gh, gl.RGBA16F, 0, 0, gl.NEAREST)), rb: [gl.createRenderbuffer(), gl.createRenderbuffer()] }
    B.litF = fbo(B.lit); B.toneF = fbo(B.tone); B.toneG = fbo(B.toneB); B.simF = B.sim.map(x => { const f = fbo(x); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return f })
    B.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, B.ms); [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, a], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, B.rb[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, lw, lh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, B.rb[i]) })
  }

  function add(m, pre = '') {   // one vertex array per part; pre goes before its name, so that two scenes may use the same names; `model` and `on` may be changed at any time
    const out = {}; for (const q of m.parts) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.buf, m.base + q.v, q.verts * 16), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.SHORT, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12)
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(m.buf, m.base + q.i, q.tris * 12), gl.STATIC_DRAW)
      const x = { name: pre + q.name, vao, vb, many: null, n: q.tris * 3, mat: q.mat, lo: q.lo, size: sub(q.hi, q.lo), model: IDENT, on: true }; meshes.push(x); out[q.name] = x } gl.bindVertexArray(null); return out
  }

  // m.many: a Float32Array of 20 numbers per copy (matrix column by column, then eyes lit, look x, look y, amber). Set a new array, or m.moved = true after changing it. m.seen: only the first so many are drawn, the others only throw a shadow (m.ghost: drawn, but throws none)
  for (let i = 0; i < 4; i++) gl.vertexAttrib4f(3 + i, +(i === 0), +(i === 1), +(i === 2), +(i === 3)); gl.vertexAttrib4f(7, 1, 0, 0, 0)
  function copies(m) { if (m.sent === m.many && !m.moved) return; m.ibuf ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf); gl.bufferData(gl.ARRAY_BUFFER, m.many, gl.DYNAMIC_DRAW); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(3 + i, 1) } m.sent = m.many; m.moved = false }
  const bind = (unit_, t) => { gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t) }
  function drawAll(q, vp, lit) { gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); for (const m of meshes) if (m.on && !(m.ghost && !lit)) { gl.uniform3fv(q.u.uLo, m.lo); gl.uniform3fv(q.u.uSize, m.size); gl.uniformMatrix4fv(q.u.uModel, false, m.model); if (q.u.uNod) { gl.uniform4fv(q.u.uNod, m.nod || [0, 0, 1, 0]); gl.uniform3fv(q.u.uNeck, m.neck || [0, 0, 0]) } if (lit) { gl.uniform1i(q.u.uMat, m.mat); if (q.u.uTint) gl.uniform1f(q.u.uTint, m.tint ?? 1) } gl.bindVertexArray(m.vao); if (m.many) { copies(m); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, lit && m.seen !== undefined ? m.seen : m.many.length / 20) } else gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0) } }

  function scene(s, target) {
    const asp = gw / gh, eye = s.eye, key = unit(s.key), rim = unit(s.rim), mid = s.mid || [0, 0, 0], R = s.reach?.[0] ? Math.max(...s.reach) : s.reach || 5.2, D = Math.max(14, R * 2.6)   // POI: reach may be [half width, half height]
    const view = lookAt(eye, s.at, [Math.sin(s.roll || 0), Math.cos(s.roll || 0), 0]), vp = mul(persp(s.fov, asp, s.near || .1, s.far || 120, s.shift?.[0] || 0, s.shift?.[1] || 0), view)
    const le = [mid[0] + key[0] * D, mid[1] + key[1] * D, mid[2] + key[2] * D], lvp = mul(ortho(s.reach?.[0] || R, Math.max(4, D - R * 2), D + R * 2, s.reach?.[1] || R), lookAt(le, mid, Math.abs(key[1]) > .98 ? [0, 0, 1] : [0, 1, 0]))
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo); gl.viewport(0, 0, shadow, shadow); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); const own = 'dark' + kind(s); if (dark[kind(s)]) warm(kind(s)); drawAll(P[own] || P.depth, lvp, false); gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.ms); gl.viewport(0, 0, B.lw, B.lh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const lit = warm(kind(s)), u = lit.u; gl.useProgram(lit.p); bind(0, shTex)
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uKey, key); gl.uniform3fv(u.uRim, rim); gl.uniformMatrix4fv(u.uLightVP, false, lvp); gl.uniform1i(u.uShadow, 0); gl.uniform4fv(u.uMix, s.mix); gl.uniform3fv(u.uTone, s.tone); gl.uniform1f(u.uWorn, s.worn ?? 1); gl.uniform1f(u.uGlow, s.glow || 0); gl.uniform4fv(u.uEyes, s.eyes || [0, 0, .39, 9]); gl.uniform3fv(u.uGaze, s.gaze || [0, 0, 0]); const fl = s.fill || [0, 1, 0, 0]; gl.uniform4f(u.uFill, ...unit(fl.slice(0, 3)), fl[3]); gl.uniform3fv(u.uRoom, s.room || [0, 0, -1e9]); gl.uniform1f(u.uOpen, s.open || 0); gl.uniform1f(u.uMelt, s.melt || 0); gl.uniform1f(u.uPass, s.pass || 0); gl.uniform2fv(u.uMeltAt, s.fade2 || [-2.08, -1.25]); gl.uniform1f(u.uSpin, s.spin || 0); gl.uniform1f(u.uBright, s.bright || 0); const ba = s.ball || [0, 0, 1, 0]; gl.uniform4f(u.uBall, ba[0] * B.lw, (1 - ba[1]) * B.lh, ba[2] * B.lh, ba[3]); gl.uniform2f(u.uCrude, s.split?.[1] >= .7 ? s.split[0] * gw : -1, SS); gl.uniform4fv(u.uFloor, s.floor || [.6, .2, 14, 26]); gl.uniform1f(u.uSoft, s.soft || .004); gl.uniform1f(u.uBold, s.bold || 0); gl.uniform3fv(u.uFlag, s.flag || [0, 0, 0])
    if (s.spots) { gl.uniform1f(u.uDot, 2 * Math.tan(s.fov / 2) / gh); gl.uniform1f(u.uShine, s.shine ?? 1) }
    if (s.rows) { gl.uniform4fv(u.uFade, s.fade || [0, 1, 0, 0]); gl.uniform4fv(u.uRows, s.rows); gl.uniform4fv(u.uLid, s.lid || [1, 0, 0, 1]); gl.uniform2fv(u.uWall, s.wall || [0, 0]); gl.uniform3f(u.uEmber, ...(s.ember || [0, 0]), s.paper) }
    if (s.door) { gl.uniform4fv(u.uGate, s.door.gate); gl.uniform4fv(u.uPorch, s.door.porch || [0, 0, 0, 0]); gl.uniform3fv(u.uBeam, unit(s.door.beam || [0, 1, -1])) }
    if (s.bronze) { gl.uniform4fv(u.uBrush, s.bronze); gl.uniform4fv(u.uSheen, s.sheen || [0, 0, 0, .3]) }
    if (s.herd) gl.uniform4fv(u.uHerd, s.herd)
    if (s.ruin) { const r = s.ruin; gl.uniform4fv(u.uOval, r.oval); gl.uniform4fv(u.uLamp, r.lamps); gl.uniform4fv(u.uStone, r.stone || [1, 1, 1, 1]); gl.uniform4fv(u.uVault, [r.vault?.[0] ?? 1.5, r.vault?.[1] ?? .15, s.paper, r.vault?.[2] ?? 1]); gl.uniform2fv(u.uLift, r.lift || [.018, .0007]); gl.uniform4fv(u.uRoad, r.road || [0, 0, 0, 0]) }
    if (s.balls) { gl.uniform4fv(u.uLook, s.look || [0, 0, 1, 0]); gl.uniform4fv(u.uIris, s.iris || [.066, .036, .014, .7]); gl.uniform4fv(u.uOrbs, s.balls) }
    drawAll(lit, vp, true)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, B.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, B.litF); gl.blitFramebuffer(0, 0, B.lw, B.lh, 0, 0, B.lw, B.lh, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, gw, gh); gl.useProgram(P.reduce.p); bind(0, B.lit); gl.uniform1i(P.reduce.u.uSrc, 0); gl.uniform2f(P.reduce.u.uPx, 1 / B.lw, 1 / B.lh); gl.uniform1f(P.reduce.u.uCrisp, s.crisp ?? 1); gl.uniform1f(P.reduce.u.uSS, SS); gl.uniform1f(P.reduce.u.uTap, SS > 1 ? .5 : 0); gl.uniform1f(P.reduce.u.uWide, C > 1 ? 4.2 : 7.5); gl.uniform1f(P.reduce.u.uSign, meshes.some(m => m.on && m.mat === 8) ? s.herd ? 2 : 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3)
    return vp
  }
  // s: the picture. next: a second picture that shows inside s.disc [x, y, radius, width of the seam], as parts of the width, height, height and height, or, with s.through, wherever s leaves plain paper
  function draw(s, dt = 1 / 60, next = null) {
    size(); const show = (list) => meshes.forEach(m => m.on = !list || list.includes(m.name)); let vp = null
    show(s.show); vp = scene(s, B.toneF); if (next) { show(next.show); scene(next, B.toneG) } gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none); gl.viewport(0, 0, gw, gh)
    const q = P.sim, m = s.mouse || { x: -1e4, y: -1e4, vx: 0, vy: 0, on: 0 }; gl.useProgram(q.p); gl.uniform2f(q.u.uGrid, gw, gh); gl.uniform1f(q.u.uR, (s.brush || .075) * gh); gl.uniform1f(q.u.uTime, s.time || 0); gl.uniform1i(q.u.uOld, 0)
    const steps = Math.min(4, Math.max(1, Math.round(dt * 120))); for (let i = 0; i < steps; i++) { bind(0, B.sim[flip]); flip ^= 1; gl.bindFramebuffer(gl.FRAMEBUFFER, B.simF[flip]); const k = W / canvas.clientWidth / C; gl.uniform2f(q.u.uAt, m.x * k, gh - m.y * k); gl.uniform2f(q.u.uVel, m.vx * k, -m.vy * k); gl.uniform1f(q.u.uPush, m.on); gl.uniform1f(q.u.uDt, Math.min(dt, 1 / 30) / steps); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    const d = P.dots, c = s.colors; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); bind(0, B.tone)
    const k_ = P.mask; if (s.mask) { gl.useProgram(k_.p); gl.uniform1i(k_.u.uTone_, 0); gl.uniform2i(k_.u.uGrid, gw, gh); gl.uniform2f(k_.u.uOrg, ox, oy); gl.uniform1f(k_.u.uCell, C); gl.uniform3fv(k_.u.uPaperC, c.paper); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    const f_ = s.fovea || [.5, .5, 1, 0], sp = s.split || [0, 0]; gl.useProgram(d.p); gl.uniform4f(d.u.uFovea, f_[0] * gw, (1 - f_[1]) * gh, f_[2] * gh, f_[3]); gl.uniform2f(d.u.uSplit, sp[0] * gw, sp[1]); bind(1, B.sim[flip]); bind(2, B.toneB); gl.uniform1i(d.u.uTone_, 0); gl.uniform1i(d.u.uSim, 1); gl.uniform1i(d.u.uNext, 2); const n_ = next || s, su = n_.sun || [0, 0, 0, 0], di = s.disc || [0, 0, 0]; gl.uniform1f(d.u.uFlood, n_.flood || 0); gl.uniform1f(d.u.uHorizon, n_.horizon === undefined ? -1 : (1 - n_.horizon) * gh); gl.uniform4f(d.u.uDisc, di[0] * gw, (1 - di[1]) * gh, di[2] * gh, next && s.disc ? 1 : 0); gl.uniform1f(d.u.uThrough, next && s.through ? 1 : 0); gl.uniform1f(d.u.uWay, next && s.gate ? 1 : 0); gl.uniform1f(d.u.uEdge, (di[3] || 0) * gh); gl.uniform4f(d.u.uSun, su[0] * gw, (1 - su[1]) * gh, su[2] * gh, su[3])
    // the coarse eye [x, y, one unit of the scene in screen heights]: one large dot, a ring of 6 and a ring of 10, laid out in whole cells around the same middle, so it stays even and never clumps
    const spots = []; if (s.crude) { const [x, y, u] = s.crude, U = u * gh / 4, n = Math.max(2, Math.round(.053 * U)), r1 = Math.max(.1 * U, n + 2.2), at = v => n % 2 ? Math.floor(v) + .5 : Math.round(v), X = at(x * gw / 4), Y = at((1 - y) * gh / 4), ring = (r, k, turn) => { for (let i = 0; i < k; i++) { const a = (i + turn) / k * 2 * Math.PI, v = q => Math.sign(q) * Math.round(Math.abs(q)); spots.push(X + v(r * Math.cos(a)), Y + v(r * Math.sin(a)), n / 2) } }
      spots.push(X, Y, n / 2 + 1); ring(r1, 6, .5); ring(Math.max(.189 * U, r1 + n + 1.6), 10, 0) } gl.uniform1i(d.u.uSpots, spots.length / 3); if (spots.length) gl.uniform3fv(d.u.uSpot, spots)
    gl.uniform2i(d.u.uGrid, gw, gh); gl.uniform2f(d.u.uRes, W, H); gl.uniform2f(d.u.uOrg, ox, oy); gl.uniform1f(d.u.uCell, C); gl.uniform1i(d.u.uPat, s.pattern ?? 1); gl.uniform1i(d.u.uLevels, lv);  gl.uniform1f(d.u.uPure, s.pure || next?.pure ? 1 : 0); gl.uniform1f(d.u.uScatter, s.scatter || 0); gl.uniform1f(d.u.uTime, s.time || 0)
    // half: [where the border is, the colours beyond it, its tones: paper, gain, dark, gain of the dark dots]; a fourth entry instead of the first makes it a level border, as part of the height
    const h_ = s.half, tones = (v, o = []) => [o[0] ?? v.paper, o[1] ?? (v.gain || 1.6), o[2] ?? v.dark ?? .8, o[3] ?? v.deepen ?? 1], calm = v => [v.quiet || 0, v.rest || 0], inks = c => [...c.ink, ...c.deep, ...c.amber]
    gl.uniform3f(d.u.uHalf, ...(!h_ ? [1, 0, 1e9] : h_[3] === undefined ? [1, 0, h_[0] * W] : [0, -1, (h_[3] - 1) * H])); gl.uniform4fv(d.u.uTones, [...tones(s), ...tones(s, h_?.[2]), ...tones(n_)]); gl.uniform2fv(d.u.uCalm, [...calm(s), ...calm(s), ...calm(n_)]); gl.uniform3fv(d.u.uInks, [...inks(c), ...inks(h_?.[1] || c), ...inks(n_.colors)]); gl.drawArrays(gl.POINTS, 0, gw * gh)
  }
  return { add, draw, meshes, gl, warm, info: () => (size(), { W, H, gw, gh, cell: C, levels: lv }) }
}
