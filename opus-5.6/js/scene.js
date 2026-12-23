/* The opening scene.
   A film plays in a WebGL canvas. Its last frame hands over to a live picture: a drawing that turns real around
   the point the visitor looks at. That happens in 3D, because rest_pos.png holds the world position of every pixel.

   media/intro.mp4       the film, 16:9
   media/rest_ink.jpg    its last view as a drawing
   media/rest_real.jpg   the same view as the real object
   media/rest_pos.png    the same view as positions: x, y, z in cm = LO + rgb * (HI - LO); blue 0 is the paper     */
(() => {
  'use strict';

  /* ---------- Settings ---------- */

  /* THE POINTS THE GAZE VISITS BY ITSELF, in this order, as fractions of the 16:9 frame (x from the left, y from
     the top). The first is also where it rests. A point that misses the object snaps to the nearest part of it. */
  const STOPS = [
    [.249, .446],   // left lens, where the film leaves the light
    [.326, .409],   // right lens
    [.385, .552],   // right screen
    [.401, .628],   // cooling on the mainboard
    [.512, .770],   // camera frame
    [.490, .895],   // front shell
    [.300, .575],   // left screen
    [.160, .350],   // face cushion
  ];

  const LO = [-16, -12, 0], HI = [16, 12, 32];     // the box that rest_pos.png is scaled to, in cm
  const RADIUS = 3.7;                              // how much turns real around the gaze, in cm
  const CUES = [[.3, 3.4], [4.9, 7.4]];            // when each text over the film starts to show and is gone, in s
  const DIM = .30;                                 // how much the picture darkens behind the second, white text
  const IDLE = 3;                                  // s without movement until the gaze wanders again
  const REACH = .035;                              // how far beside the object the cursor still counts, in frame widths
  const CROSS = .3;                                // s for the change from film to live picture
  const PATIENCE = 3;                              // s that the film may keep a visitor waiting, all in all
  const PLAIN = [.604, .44];                       // right of and below this point of the frame the sheet is left empty for the text
  const MAX_PIXELS = 3840 * 2160;

  const root = document.documentElement, $ = s => document.querySelector(s);
  const stage = $('.stage'), box = $('.frame'), canvas = $('.stage canvas'), text = $('.text'), controls = $('.controls');
  const toggle = $('.toggle'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const cues = [...document.querySelectorAll('.cue')].map(c => [...c.children]), white = $('.cue.on-dark');
  const tinted = [...document.querySelectorAll('.bar a, .bar button, .controls button')].map(el => ({ el, x: 0, y: 0, w: 0, dark: false }));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => (x = clamp(x), x * x * (3 - 2 * x));


  /* ---------- Shaders ---------- */

  const HEAD = `#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;
    out vec4 o;
    const vec3 PAPER = vec3(253, 253, 254) / 255.;
    float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
    vec4 soft(sampler2D t, vec2 uv, float lod) {            // cubic B-spline out of four bilinear samples
      vec2 s = vec2(textureSize(t, int(lod))), p = uv * s - .5, f = fract(p); p -= f;
      vec2 g = 1. - f, a = g * g * g / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6., d = f * f * f / 6., c = 1. - a - b - d;
      vec4 k = vec4(a + b, c + d), h = vec4(p - .5 + b / k.xy, p + 1.5 + d / k.zw) / s.xyxy;
      return (textureLod(t, h.xy, lod) * k.x + textureLod(t, h.zy, lod) * k.z) * k.y + (textureLod(t, h.xw, lod) * k.x + textureLod(t, h.zw, lod) * k.z) * k.w;
    }`;

  const SCREEN = HEAD + `
    uniform vec2 uSize;                                     // canvas, in pixels
    uniform vec4 uFrame;                                    // the 16:9 picture on it: left, top, width, height
    uniform vec4 uFade;                                     // soft left, top, right, bottom edge; 0 where the window cuts the picture off
    vec2 spot() { return vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); }
    vec2 place() { return (spot() - uFrame.xy) / uFrame.zw; }
    float within(vec2 uv) {
      vec4 f = mix(vec4(1), smoothstep(vec4(0), max(uFade, 1e-5), vec4(uv, 1. - uv)), step(1e-4, uFade));
      return f.x * f.y * f.z * f.w;
    }`;

  const SHADERS = {
    /* The film. Beyond the edge of the picture it goes on as plain paper, or as a blur of the dark scene. The light
       sweeps diagonally, so the blur is taken from where the sweep reached the edge at the same moment. */
    film: SCREEN + `
      uniform sampler2D uFilm; uniform vec4 uShade; uniform float uDim;
      vec3 beyond(vec2 uv) {
        vec2 over = max(uv - 1., 0.) - max(-uv, 0.), at = clamp(uv - over + vec2(.5, 2.) * over.yx, .03, .97);
        float far = 1. - exp(-3.5 * length(over * vec2(16. / 9., 1.)));
        vec3 c = mix(soft(uFilm, at, 6.), soft(uFilm, at, 8.), far).rgb, all = textureLod(uFilm, vec2(.5), 12.).rgb;
        float paper = max(smoothstep(.5, .72, .5 * (max(c.r, max(c.g, c.b)) + luma(all))), smoothstep(.85, .95, min(c.r, min(c.g, c.b))));
        return mix(c * (1. - .35 * far), PAPER, paper);
      }
      vec3 crisp(vec2 uv) {                                 // Catmull-Rom out of nine bilinear samples
        vec2 s = vec2(textureSize(uFilm, 0)), p = uv * s, c = floor(p - .5) + .5, f = p - c;
        vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), d = f * (.5 + f * (2. - 1.5 * f)), e = f * f * (-.5 + .5 * f), m = b + d;
        vec2 x = (c - 1.) / s, y = (c + d / m) / s, z = (c + 2.) / s; vec3 r = vec3(0);
        r += textureLod(uFilm, vec2(x.x, x.y), 0.).rgb * a.x * a.y + textureLod(uFilm, vec2(y.x, x.y), 0.).rgb * m.x * a.y + textureLod(uFilm, vec2(z.x, x.y), 0.).rgb * e.x * a.y;
        r += textureLod(uFilm, vec2(x.x, y.y), 0.).rgb * a.x * m.y + textureLod(uFilm, vec2(y.x, y.y), 0.).rgb * m.x * m.y + textureLod(uFilm, vec2(z.x, y.y), 0.).rgb * e.x * m.y;
        r += textureLod(uFilm, vec2(x.x, z.y), 0.).rgb * a.x * e.y + textureLod(uFilm, vec2(y.x, z.y), 0.).rgb * m.x * e.y + textureLod(uFilm, vec2(z.x, z.y), 0.).rgb * e.x * e.y;
        return clamp(r, 0., 1.);
      }
      void main() {
        vec2 uv = place(), q = .25 / uFrame.zw; float s = float(textureSize(uFilm, 0).x) / uFrame.z, l = log2(s) - 1., k = within(uv); vec3 c;
        if (s < 1.1) c = crisp(uv);
        else c = .25 * (textureLod(uFilm, uv + q, l) + textureLod(uFilm, uv - q, l) + textureLod(uFilm, uv + q * vec2(1, -1), l) + textureLod(uFilm, uv - q * vec2(1, -1), l)).rgb;
        if (k < 1.) c = mix(beyond(uv), c, k);
        o = vec4(c * (1. - uDim * (1. - smoothstep(.4, 2.1, length((spot() - uShade.xy) / uShade.zw)))), 1);              // softly darker behind the white text
      }`,

    /* A still, resampled once to the size of the canvas with a Catmull-Rom kernel. */
    fit: SCREEN + `
      uniform sampler2D uStill;
      float cubic(float x) { x = abs(x); return x < 1. ? 1. + x * x * (1.5 * x - 2.5) : x < 2. ? 2. + x * (-4. + x * (2.5 - .5 * x)) : 0.; }
      void main() {
        vec2 uv = place(), s = vec2(textureSize(uStill, 0)), p = uv * s - .5; float r = clamp(s.x / max(uFrame.z, 1.), 1., 24.), sum = 0., k = within(uv);
        if (!(k > 0.)) { o = vec4(PAPER, 1); return; }                                         // beside the picture there is nothing to work out
        ivec2 b = ivec2(floor(p)), top = ivec2(s) - 1; int n = int(ceil(2. * r)); vec3 c = vec3(0);
        for (int j = 1 - n; j <= n; j++) for (int i = 1 - n; i <= n; i++) {
          ivec2 t = b + ivec2(i, j); vec2 d = (vec2(t) - p) / r; float w = cubic(d.x) * cubic(d.y);
          c += w * texelFetch(uStill, clamp(t, ivec2(0), top), 0).rgb; sum += w;
        }
        o = vec4(mix(PAPER, clamp(c / sum, 0., 1.), k), 1);
      }`,

    /* rest_pos.png as clean positions in cm. a = 1 on the object, .2 right beside it, where its outline is.
       A pixel on an outline is a mixture of two surfaces and lies on neither: it moves to the higher one beside it.
       And the file has only 8 bits and some noise, so every pixel takes the mean of its neighbours on the same surface. */
    clean: HEAD + `
      uniform sampler2D uRaw; uniform vec3 uLo, uHi;
      vec3 at(ivec2 q) { return mix(uLo, uHi, texelFetch(uRaw, clamp(q, ivec2(0), textureSize(uRaw, 0) - 1), 0).rgb); }
      float kin(ivec2 q, vec3 p) {
        float n = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) n += step(distance(at(q + ivec2(i, j)), p), .5); return n;
      }
      void main() {
        ivec2 q = ivec2(gl_FragCoord.xy); vec3 p = at(q), high = vec3(-1), m = vec3(0); float n = 0., sum = 0.;
        if (kin(q, p) < 5.) {
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec3 v = at(q + ivec2(i, j)); if (v.z > high.z && kin(q + ivec2(i, j), v) > 5.) high = v; }
          if (high.z >= 0.) p = high;
        }
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec3 v = at(q + ivec2(i, j)); n += step(.05, v.z) * step(distance(v, p), .8); }
        if (p.z < .27 && n < 13.) {                         // the paper, unless it is one of the parts that almost touch it
          n = 0.; for (int k = 3; k < 10; k += 3) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec3 v = at(q + k * ivec2(i, j)); n += step(.35, v.z) * step(distance(v, p), k > 3 ? 1. : 99.);
          }
          o = vec4(0, 0, 0, n > 0. ? .2 : 0.); return;
        }
        for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
          vec3 v = at(q + ivec2(i, j)); float w = exp(-float(i * i + j * j) / 9.) * step(distance(v, p), .6); m += w * v; sum += w;
        }
        o = vec4(sum > 0. ? m / sum : p, 1);
      }`,

    /* A small copy of the positions, to be read back: where is the point under the cursor? */
    grid: HEAD + `
      uniform sampler2D uPos; uniform vec2 uSize; uniform vec3 uLo, uHi;
      void main() { vec4 p = texelFetch(uPos, ivec2(gl_FragCoord.xy / uSize * vec2(textureSize(uPos, 0))), 0); o = vec4((p.xyz - uLo) / (uHi - uLo), p.a); }`,

    /* The light around the gaze, one value per pixel of the picture: r how real, g the bright rim, b the light itself, a the object. */
    light: HEAD + `
      uniform sampler2D uPos; uniform vec3 uGaze; uniform float uRadius, uTime;
      float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
        return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
                   mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
      }
      void main() {
        vec4 p = texelFetch(uPos, ivec2(gl_FragCoord.xy), 0); float d = distance(p.xyz, uGaze);
        o = vec4(0, 0, 0, step(.1, p.a)); if (p.a < .5 || d > uRadius + 4.) return;
        float e = d - uRadius + (noise(p.xyz * .6 + uTime * .10) - .5) * .5 + (noise(p.xyz * 1.7 - uTime * .13) - .5) * .12;
        o.r = 1. - smoothstep(-1., 1., e);
        o.g = exp(-pow(e / .62, 2.)) * smoothstep(0., 1.5, uRadius);
        o.b = exp(-d * d / 9.) * smoothstep(0., 1.5, uRadius);
      }`,

    /* The live picture. */
    rest: SCREEN + `
      uniform sampler2D uInk, uReal, uLight, uTileA, uTileB; uniform vec4 uClear; uniform vec2 uEye; uniform float uCleared, uGlow, uAlive; uniform mat3 uToA, uToB;
      vec3 live(vec3 ink, sampler2D tile, mat3 to, vec2 uv) {                                // a moving tile lies on the sheet, inside its frame and between the handles at its corners
        vec3 h = to * vec3(uv, 1); vec2 q = h.xy / h.z, dx = dFdx(q), dy = dFdy(q), u = abs(q - .5) * 5.2; vec3 c = vec3(0);
        for (int i = 0; i < 4; i++) c += .25 * textureLod(tile, q + (float(i % 2) - .5) * .5 * dx + (float(i / 2) - .5) * .5 * dy, 0.).rgb;
        return mix(ink, c, uAlive * (1. - smoothstep(2.53, 2.56, max(u.x, u.y))) * (1. - smoothstep(2.33, 2.36, min(u.x, u.y))));
      }
      void main() {
        ivec2 q = ivec2(gl_FragCoord.xy); vec2 uv = place(); vec4 l = soft(uLight, uv, 0.) * step(0., uv.x) * step(0., uv.y) * step(uv.x, 1.) * step(uv.y, 1.);
        vec3 ink = texelFetch(uInk, q, 0).rgb, real = texelFetch(uReal, q, 0).rgb;
        ink = live(live(ink, uTileA, uToA, uv), uTileB, uToB, uv);
        vec2 room = smoothstep(uClear.xy - uClear.zw, uClear.xy, spot());                        // plain paper behind the text,
        vec4 edge = mix(vec4(1), smoothstep(0., .12, vec4(uv, 1. - uv)), step(1e-4, uFade));     // and the sheet runs out softly where its edge shows
        ink = mix(ink, PAPER, uCleared * (1. - l.a) * (1. - (1. - room.x * room.y) * edge.x * edge.y * edge.z * edge.w));
        vec2 e = (uv - uEye) * vec2(16. / 9., 1.); float g = uGlow * exp(-dot(e, e) / .035);   // faint warm glow on the paper
        ink *= mix(vec3(1), vec3(1., .957, .865), max(g * .75, l.b));
        real += real * (1. - real) * l.b * .9 + vec3(.045, .032, .018) * l.b;                   // the gaze lights what it reveals
        vec3 c = mix(ink, real, l.r);
        c = mix(c, vec3(1., .965, .91), l.g * .42);
        o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1);
      }`,

    /* Which parts of the film's last frame are real? r = share of the real look, g = how sure that is, a = object. */
    probe: HEAD + `
      uniform sampler2D uFilm, uInk, uReal, uPos; uniform vec2 uSize;
      void main() {
        vec2 uv = gl_FragCoord.xy / uSize; vec3 a = soft(uInk, uv, 2.).rgb, b = soft(uReal, uv, 2.).rgb - a, c = soft(uFilm, uv, 2.).rgb - a;
        o = vec4(dot(b, c) / max(dot(b, b), 1e-3), dot(b, b) / 3., 0, texelFetch(uPos, ivec2(uv * vec2(textureSize(uPos, 0))), 0).a);
      }`,
  };


  /* ---------- Painter: everything that touches WebGL ---------- */

  const GRID = [480, 270], PROBE = [160, 90], TINY = [64, 40];

  function createPainter() {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
    const VERTEX = `#version 300 es
      void main() { gl_Position = vec4(vec2(gl_VertexID << 1 & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }`;
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

    // Compiling starts for all programs at once and is only waited for when one is first used.
    const programs = {};
    for (const name in SHADERS) {
      const id = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, SHADERS[name]]]) {
        const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(id, s);
      }
      gl.linkProgram(id); programs[name] = { id, at: null };
    }

    function draw(name, target, values) {
      const p = programs[name];
      if (!p.at) {
        if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) throw new Error('shader ' + name + ': ' + gl.getAttachedShaders(p.id).map(s => gl.getShaderInfoLog(s)).join(' '));
        p.at = {};
      }
      gl.useProgram(p.id); gl.bindFramebuffer(gl.FRAMEBUFFER, target && target.fbo); gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
      let unit = 0;
      for (const key in values) {
        const v = values[key], at = p.at[key] !== undefined ? p.at[key] : p.at[key] = gl.getUniformLocation(p.id, key);
        if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, unit++); }
        else if (typeof v === 'number') gl.uniform1f(at, v);
        else if (v.length === 9) gl.uniformMatrix3fv(at, false, v);
        else gl['uniform' + v.length + 'fv'](at, v);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function texture(filter = gl.NEAREST) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR);
      return t;
    }
    function fill(t, source, mipmaps) {
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source); if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    }
    function surface(w, h, format = gl.RGBA8, type = gl.UNSIGNED_BYTE, filter) {
      const t = texture(filter), fbo = gl.createFramebuffer(); gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, type, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fbo, w, h };
    }
    function drop(s) { if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.fbo); } }

    // Reads pixels without making the graphics chip wait: poll() delivers them a frame or two later.
    let waiting = [];
    function read(s, then) {
      const buffer = gl.createBuffer(), size = s.w * s.h * 4;
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer); gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ);
      gl.readPixels(0, 0, s.w, s.h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      waiting.push({ buffer, size, then, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }); gl.flush();
    }
    function poll() {
      const now = waiting; waiting = [];
      for (const r of now) {
        if (gl.clientWaitSync(r.sync, 0, 0) === gl.TIMEOUT_EXPIRED) { waiting.push(r); continue; }
        const data = new Uint8Array(r.size); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.buffer); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteBuffer(r.buffer); gl.deleteSync(r.sync); r.then(data);
      }
    }

    const tiles = [texture(gl.LINEAR), texture(gl.LINEAR)], film = texture(gl.LINEAR_MIPMAP_LINEAR), tiny = surface(...TINY), small = surface(...PROBE);
    const raw = {}; let view, pos, light, ink, real;

    const painter = {
      gl, poll,

      /* v: { size, frame, fade, clear, shade } in canvas pixels */
      fit(v) {
        view = { uSize: v.size, uFrame: v.frame, uFade: v.fade, uClear: v.clear, uShade: v.shade };
        if (canvas.width !== v.size[0] || canvas.height !== v.size[1]) [canvas.width, canvas.height] = v.size;
        if (!pos) return;
        if (!ink || ink.w !== v.size[0] || ink.h !== v.size[1]) { drop(ink); drop(real); ink = surface(...v.size); real = surface(...v.size); }
        draw('fit', ink, { ...view, uStill: raw.ink }); draw('fit', real, { ...view, uStill: raw.real });
      },

      /* the three stills of the live picture one by one, so that the film does not stumble: 'ink', 'real', 'pos' */
      still(name, image) {
        raw[name] = texture(name === 'pos' ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR); fill(raw[name], image, name !== 'pos'); raw.w = image.width; raw.h = image.height;
      },

      /* once all three are there: gives a small grid of the positions to then() */
      positions(then) {
        pos = surface(raw.w, raw.h, gl.RGBA16F, gl.HALF_FLOAT); light = surface(raw.w, raw.h, gl.RGBA8, gl.UNSIGNED_BYTE, gl.LINEAR);
        draw('clean', pos, { uRaw: raw.pos, uLo: LO, uHi: HI }); gl.deleteTexture(raw.pos);
        const g = surface(...GRID); draw('grid', g, { uPos: pos.t, uSize: GRID, uLo: LO, uHi: HI }); read(g, data => { drop(g); then(data); });
      },

      upload(video) { fill(film, video, true); },
      tile(i, picture) { fill(tiles[i], picture); },

      film(share, dim) {
        if (share < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, share); }
        draw('film', null, { ...view, uFilm: film, uDim: dim }); gl.disable(gl.BLEND);
      },

      rest(gaze, time, cleared, alive) {
        const [x, y, z, u, v] = gaze.at;
        draw('light', light, { uPos: pos.t, uGaze: [x, y, z], uRadius: gaze.r, uTime: time });
        draw('rest', null, { ...view, uInk: ink.t, uReal: real.t, uLight: light.t, uCleared: cleared, uEye: [u, v], uGlow: smooth(gaze.r / 2), ...(alive ? { uTileA: tiles[0], uTileB: tiles[1], uToA: alive.to[0], uToB: alive.to[1], uAlive: smooth(alive.k) } : { uAlive: 0 }) });
      },

      /* brightness of the film behind the navigation */
      brightness(then) {
        const kx = TINY[0] / view.uSize[0], ky = TINY[1] / view.uSize[1], f = view.uFrame;
        draw('film', tiny, { uSize: TINY, uFrame: [f[0] * kx, f[1] * ky, f[2] * kx, f[3] * ky], uFade: view.uFade, uShade: view.uShade, uDim: 0, uFilm: film }); read(tiny, then);
      },

      compare(then) { draw('probe', small, { uFilm: film, uInk: raw.ink, uReal: raw.real, uPos: pos.t, uSize: PROBE }); read(small, then); },
    };
    return painter;
  }


  /* ---------- Gaze: which point of the object is looked at ---------- */

  let grid = null, near = null, stops = [];
  const gaze = { at: [0, 0, 0, 0, 0], speed: [0, 0, 0, 0, 0], r: 0 };      // x, y, z in cm, then its place in the frame; r = radius in cm
  const pointer = { x: 0, y: 0, seen: -1e9 };
  const tour = { on: false, from: null, next: 0, t: 0, length: 1, drift: 0 };

  /* For every cell of the grid: the nearest cell that shows the object. */
  function chart(data) {
    const [w, h] = GRID; grid = data; near = new Int32Array(w * h).fill(-1);
    for (let i = 0; i < near.length; i++) if (data[i * 4 + 3] > 127) near[i] = i;
    const far = (i, n) => n < 0 ? Infinity : ((i % w) - (n % w)) ** 2 + (((i / w) | 0) - ((n / w) | 0)) ** 2;
    const pass = (from, to, step, sides) => {
      for (let i = from; i !== to; i += step) for (const [dx, dy] of sides) {
        const x = i % w + dx, y = ((i / w) | 0) + dy; if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const n = near[y * w + x]; if (far(i, n) < far(i, near[i])) near[i] = n;
      }
    };
    pass(0, w * h, 1, [[-1, 0], [0, -1], [-1, -1], [1, -1]]); pass(w * h - 1, -1, -1, [[1, 0], [0, 1], [1, 1], [-1, 1]]);
    stops = STOPS.map(([u, v]) => pick(u, v, 1));
  }

  /* The point of the object at (u, v) in the frame, or its nearest point within reach: [x, y, z, u, v]. */
  function pick(u, v, reach) {
    const [w, h] = GRID, x = Math.floor(u * w), y = Math.floor(v * h);
    if (!near || x < 0 || y < 0 || x >= w || y >= h) return null;
    const i = y * w + x, n = near[i]; if (n < 0 || Math.hypot(n % w - x, ((n / w) | 0) - y) > reach * w) return null;
    const p = LO.map((lo, k) => lo + grid[n * 4 + k] / 255 * (HI[k] - lo));
    return n === i ? [...p, u, v] : [...p, (n % w + .5) / w, (((n / w) | 0) + .5) / h];
  }

  const mixed = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  function startTour(wait) {
    let best = 0; stops.forEach((s, i) => { if (apart(s, gaze.at) < apart(stops[best], gaze.at)) best = i; });
    tour.on = true; tour.from = gaze.at.slice(); tour.next = apart(stops[best], gaze.at) > 2.5 ? best : (best + 1) % stops.length; tour.t = -wait;
    tour.length = clamp(1.4 + apart(tour.from, stops[tour.next]) * .17, 1.8, 4);
  }
  function stepTour(dt) {
    tour.t += dt; tour.drift += dt;
    if (tour.t > tour.length + 1.5) { tour.from = stops[tour.next]; tour.next = (tour.next + 1) % stops.length; tour.t = 0; tour.length = clamp(1.4 + apart(tour.from, stops[tour.next]) * .17, 1.8, 4); }
    const p = mixed(tour.from, stops[tour.next], smooth(tour.t / tour.length)), d = tour.drift;
    p[0] += .3 * Math.sin(d * .7); p[1] += .3 * Math.sin(d * .53); p[2] += .2 * Math.sin(d * .61);   // never quite still
    return p;
  }

  let goal = null;
  function look(dt, now) {
    const r = canvas.getBoundingClientRect(), f = view.frame, k = view.scale;
    const hit = now - pointer.seen < IDLE * 1000 ? pick(((pointer.x - r.left) * k - f[0]) / f[2], ((pointer.y - r.top) * k - f[1]) / f[3], REACH) : null;
    if (hit) { goal = hit; tour.on = false; }
    else if (!paused) { if (!tour.on) startTour(.4); goal = stepTour(dt); }
    let moved = Math.abs(gaze.r - RADIUS) > .002 || !paused;
    if (!share) gaze.r += (RADIUS - gaze.r) * (1 - Math.exp(-dt / (still.matches ? .001 : gaze.r > RADIUS ? .6 : .28)));      // as the film left it until the change is over
    const stiff = 150, damp = 2 * Math.sqrt(stiff) * (still.matches ? 1 : .66), n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < n; j++) { gaze.speed[i] += ((goal[i] - gaze.at[i]) * stiff - gaze.speed[i] * damp) * h; gaze.at[i] += gaze.speed[i] * h; }
      if (Math.abs(gaze.speed[i]) > .002) moved = true;
    }
    return moved;
  }

  /* The two pattern tiles on the sheet come to life when the film is over, if the page has js/tiles.js. They begin with exactly the picture that the film ends with.
     TILES: their corners in the frame, from the camera of the last picture (upper left, upper right, lower right, lower left). */
  const TILES = [['speckle', [.6238367, .2165863], [.6996833, .1795147], [.6810009, .2756085], [.6028645, .3112593]], ['nested', [.7228984, .1729866], [.7951847, .1377833], [.7814488, .2242795], [.7070507, .258372]]];
  let alive = null;
  function flatten([a, b, c, d]) {                                    // the matrix that takes a point of the frame to a point of the tile, 0..1
    const x1 = b[0] - c[0], x2 = d[0] - c[0], x3 = a[0] - b[0] + c[0] - d[0], y1 = b[1] - c[1], y2 = d[1] - c[1], y3 = a[1] - b[1] + c[1] - d[1], n = x1 * y2 - x2 * y1, g = (x3 * y2 - x2 * y3) / n, h = (x1 * y3 - x3 * y1) / n;
    const [A, B, C, D, E, F] = [b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1], a[1]];
    return new Float32Array([E - F * h, F * g - D, D * h - E * g, C * h - B, A - C * g, B * g - A * h, B * F - C * E, C * D - A * F, A * E - B * D].map(v => v / (A * E - B * D)));
  }
  function stepTiles(dt, now) {
    if (!window.Tiles?.loose || still.matches) return false;
    alive ||= { t: 0, k: 0, for: null, to: TILES.map(([, ...q]) => flatten(q)), list: TILES.map(([name]) => window.Tiles.loose(name)) };
    const f = view.frame, r = canvas.getBoundingClientRect(), u = ((pointer.x - r.left) * view.scale - f[0]) / f[2], v = ((pointer.y - r.top) * view.scale - f[1]) / f[3], on = now - pointer.seen < IDLE * 1000; let drawn = false;
    alive.t += dt; alive.list.forEach((tile, i) => {
      const q = TILES[i].slice(1).map(([x, y]) => [f[0] + x * f[2], f[1] + y * f[3]]); if (!q.some(([x, y]) => x > 0 && y > 0 && x < view.size[0] && y < view.size[1])) return;
      const m = alive.to[i], w = m[2] * u + m[5] * v + m[8]; Object.assign(tile.spot, { on, x: ((m[0] * u + m[3] * v + m[6]) / w - .5) * 5.2, y: ((m[1] * u + m[4] * v + m[7]) / w - .5) * 5.2 });
      let fresh = false; if (alive.for !== view) { tile.size(Math.min(720, Math.round(1.4 * Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])))); fresh = true; }
      if (tile.frame(dt * smooth(alive.t / 1.5)) || fresh) { painter.tile(i, tile.canvas); drawn = true; }
    });
    alive.for = view; if (alive.k < 1) { alive.k = Math.min(1, alive.k + dt / .4); drawn = true; }
    return drawn;
  }

  /* Finds the round real area in the film's last frame, so the live picture starts exactly there: [x, y, z, radius]. */
  function findLight(data) {
    const [w, h] = PROBE, pts = []; let sum = 0; const c = [0, 0, 0, 0, 0];
    for (let i = 0; i < w * h; i++) {
      if (((i % w) + ((i / w) | 0)) % 2 || data[i * 4 + 3] < 128 || data[i * 4 + 1] < 6) continue;       // every second pixel will do
      const u = (i % w + .5) / w, v = (((i / w) | 0) + .5) / h, p = pick(u, v, .01); if (!p) continue;
      const s = data[i * 4] / 255; pts.push([p, s]); if (s > .5) { sum += s; p.forEach((x, k) => c[k] += x * s); }
    }
    if (sum < 10) return null;
    const miss = q => pts.reduce((e, [p, s]) => e + (s - smooth((q[3] - apart(p, q)) * .5 + .5)) ** 2, 0);
    let best = [...c.slice(0, 3).map(x => x / sum), RADIUS], error = miss(best);
    for (let step = 1.6; step > .04; step /= 2) for (let again = true; again;) {
      again = false;
      for (let k = 0; k < 4; k++) for (const s of [-step, step]) { const q = best.slice(); q[k] += s; const e = miss(q); if (e < error) { best = q; error = e; again = true; } }
    }
    return error < .35 * pts.length ? { at: [...best.slice(0, 3), c[3] / sum, c[4] / sum], r: clamp(best[3], .5, 9) } : null;
  }


  /* ---------- Film, text and controls ---------- */

  let painter = null, video = null, mode = 'rest', paused = still.matches, over = false;
  let share = 0, clear = 1, time = 0, wall = 0, dim = 0, fresh = false, onScreen = false, shown = false, view = null, resized = true, redraw = true;

  /* The film: which one, when it starts, and what happens on a slow line. */
  const FILMS = 'media/opening/', apple = navigator.vendor.startsWith('Apple'), replay = $('.replay');
  let FILM = FILMS + 'intro.mp4', held = false, wanted = false, slow = false, late = 0, stills = null, light = null;

  /* The small film for small pictures and slow lines, AV1 where the graphics chip decodes it (cleaner at the same size), H.264 for all others. */
  async function pickFilm() {
    const plays = async (codecs, width, height) => {
      try { const i = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: 'video/mp4; codecs="' + codecs + '"', width, height, bitrate: 9e6, framerate: 60 } }); return i.supported && i.smooth && i.powerEfficient; } catch (e) { return false; }
    };
    if (slow || (navigator.connection && navigator.connection.downlink < 8) || box.getBoundingClientRect().width * Math.min(devicePixelRatio || 1, 2) < 2100) FILM = FILMS + 'intro-small.mp4';
    else FILM = FILMS + (await plays('av01.0.13M.10', 2560, 1440) ? 'intro-av1.mp4' : 'intro.mp4');
  }

  /* How much of the film is here, 0..1. It starts when the rest will arrive in time, which the browser estimates; Safari only loads a film that has been started, and waits by itself. */
  const here = () => video.buffered.length ? video.buffered.end(video.buffered.length - 1) / video.duration : 0;
  const enough = () => apple || (video.readyState > 3 && here() > .12);

  function createFilm() {
    video = document.createElement('video');
    Object.assign(video, { muted: true, defaultMuted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true, disableRemotePlayback: true, tabIndex: -1 });
    video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
    video.addEventListener('error', () => {
      const give = () => { wanted = false; if (mode === 'film') showRest(); else label(); };
      if (FILM !== FILMS + 'intro.mp4') { FILM = FILMS + 'intro.mp4'; video.src = FILM; if (mode === 'film' && !paused) start(); return; }      // the special version failed: take the plain one
      if (video.src.startsWith('blob:') || !apple) return give();
      // Safari only plays from servers that can send parts of a file. Many simple ones cannot, so then it gets the film in one piece.
      get(FILM).then(film => { video.src = URL.createObjectURL(film); if (mode === 'film' && !paused) start(); }).catch(give);
    });
    video.addEventListener('ended', finish);
    if (video.requestVideoFrameCallback) { const v = video, next = () => { if (v !== video) return; fresh = true; v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); }
    video.src = FILM; stage.append(video);
  }
  function playFilm() {
    if (!video) createFilm();
    alive = null; mode = 'film'; paused = over = fresh = onScreen = wanted = false; wall = late = 0; held = true; root.classList.add('film');
    if (video.currentTime) video.currentTime = 0;
    label();
  }

  /* The line is too slow: the name and a light picture at once. The live picture follows when it is here, and Replay still brings the film. */
  function giveUp() {
    if (!grid) { const img = box.querySelector('img'); img.src = FILMS + 'rest_light.webp'; img.loading = 'eager'; root.classList.add('light'); canvas.classList.remove('on'); shown = onScreen = false; share = 0; }
    const v = video; video = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); slow = true; showRest();
  }

  /* The still pictures come after the film: together they would hold it up. */
  function getStills() {
    stills ||= Promise.all(['ink.jpg', 'real.jpg', 'pos.png'].map(n => load('media/opening/rest_' + n))).then(async images => {
      for (const name of ['ink', 'real', 'pos']) { painter.still(name, images.shift()); await new Promise(requestAnimationFrame); }
      painter.positions(data => { chart(data); if (mode === 'rest') over ? handOver() : settle(null); });
      resized = true;
      setTimeout(() => { const img = box.querySelector('img'); root.classList.remove('light'); img.src = FILMS + 'rest_ink.jpg'; img.loading = 'eager'; }, 900);      // under the canvas: for a PDF
    }).catch(() => { if (mode === 'rest') plain(); });
  }

  function start() { if (!held) video.play().catch(e => { if (e.name === 'NotAllowedError' && mode === 'film') showRest(); }); }     // autoplay refused

  function showRest() {
    if (video) video.pause();
    getStills();
    mode = 'rest'; paused = paused || still.matches; if (grid && !goal) settle(null);
    root.classList.remove('film'); tint(null); showCues(1e9); label(); redraw = true;
  }

  /* The film is over: find out where it left the light, then cross over. If the stills are not there yet, its last picture stays until they are. */
  function finish() {
    if (mode !== 'film') return;
    over = true; painter.upload(video); redraw = true;
    if (grid) handOver(); else showRest();
  }
  function handOver() { painter.compare(data => { if (!over) return; settle(findLight(data)); if (mode === 'film') showRest(); }); }
  function settle(from) {
    gaze.at = (from ? from.at : stops[0]).slice(); gaze.r = from ? from.r : still.matches ? RADIUS : 0; gaze.speed.fill(0);
    goal = gaze.at.slice(); tour.drift = 0; redraw = true; if (!paused) startTour(1.4);
  }

  function showCues(t) {
    cues.forEach((lines, c) => lines.forEach((el, i) => {
      const [from, gone] = CUES[c], a = smooth((t - from - i * .2) / .4), b = smooth((gone - t - (lines.length - 1 - i) * .2) / .4), v = Math.min(a, b).toFixed(3);
      if (el.dataset.v !== v) el.style.opacity = el.dataset.v = v;
    }));
    dim = Math.min(smooth((t - CUES[1][0] + .4) / .9), smooth((CUES[1][1] - t) / .5));
  }

  /* The browser's own edges, such as the strip behind an iPhone's clock, take the colour of the film's upper edge. */
  const edge = document.querySelector('meta[name="theme-color"]'), paper = edge.content; let rim = paper;
  function frameColour(data) {
    let c = paper; if (data) { const row = Array.from({ length: TINY[0] }, (_, x) => { const k = ((TINY[1] - 1) * TINY[0] + x) * 4; return [data[k], data[k + 1], data[k + 2]]; }).sort((a, b) => a[1] - b[1]).slice(0, TINY[0] / 2); c = `rgb(${[0, 1, 2].map(i => Math.round(row.reduce((s, p) => s + p[i], 0) / row.length / 5) * 5)})`; }
    if (c !== rim) { rim = edge.content = c; root.style.backgroundColor = document.body.style.backgroundColor = data ? c : ''; }
  }

  /* Black or white navigation and controls, each by what is behind it. */
  function tint(data) {
    if (data && mode !== 'film') return;                                                     // a late answer after the film
    let mean = 0; frameColour(data);
    if (data) { for (let i = 0; i < TINY[0] * 6; i++) { const k = (TINY[0] * (TINY[1] - 6) + i) * 4; mean += (.2126 * data[k] + .7152 * data[k + 1] + .0722 * data[k + 2]) / 255 / (TINY[0] * 6); } }
    for (const t of tinted) {
      let l = 1;
      if (data) {
        const y = clamp(Math.floor((1 - t.y) * TINY[1]), 0, TINY[1] - 1), a = clamp(Math.floor((t.x - t.w / 2) * TINY[0]), 0, TINY[0] - 1), b = clamp(Math.floor((t.x + t.w / 2) * TINY[0]), a, TINY[0] - 1);
        l = 0; for (let x = a; x <= b; x++) { const i = (y * TINY[0] + x) * 4; l += (.2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]) / 255 / (b - a + 1); }
      }
      const limit = mean < .45 ? .66 : .44, dark = l < limit + (t.dark ? .08 : 0) && scrollY < innerHeight * .8; if (dark !== t.dark) t.el.classList.toggle('on-dark', t.dark = dark);
    }
  }

  function label() {
    replay.textContent = wanted ? 'Loading' : 'Replay'; replay.setAttribute('aria-label', wanted ? 'The opening is loading' : 'Replay the opening'); toggle.textContent = paused ? 'Play' : 'Pause'; toggle.setAttribute('aria-label', paused ? 'Play the motion' : 'Pause the motion');
  }

  function measure() {
    const s = stage.getBoundingClientRect(), f = box.getBoundingClientRect(), t = text.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    const scale = Math.min(dpr, Math.sqrt(MAX_PIXELS / (s.width * s.height))) * pace.share, size = [Math.max(1, Math.round(s.width * scale)), Math.max(1, Math.round(s.height * scale))];
    const c = white.getBoundingClientRect(), x = f.left - s.left, y = f.top - s.top, beside = getComputedStyle(text).position === 'absolute';
    view = {
      scale, size, ratio: window.devicePixelRatio, frame: [x * scale, y * scale, Math.max(1, f.width * scale), Math.max(1, f.height * scale)],
      // the picture's edge only needs to be soft where it lies inside the window
      fade: [x > 1 ? .10 : 0, y > 1 ? .055 : 0, x + f.width < s.width - 1 ? .12 : 0, y + f.height < s.height - 1 ? .025 : 0],
      // from here to the right and down the paper is left plain for the text: left, top, and how softly that begins
      clear: (beside ? [x + PLAIN[0] * f.width, Math.min(y + PLAIN[1] * f.height, t.top - s.top - .05 * s.height), .035 * f.width, .04 * f.height] : [0, t.top - s.top, 1, .1 * s.height]).map(v => v * scale),
      shade: [(c.left + c.right) / 2 - s.left, (c.top + c.bottom) / 2 - s.top, c.width * .55, c.height * .95].map(v => v * scale),
    };
    for (const i of tinted) { const r = i.el.getBoundingClientRect(); i.x = (r.left + r.right) / 2 - s.left; i.y = (r.top + r.bottom) / 2 - s.top; i.x /= s.width; i.y /= s.height; i.w = r.width / s.width; }
    stage.style.touchAction = root.scrollHeight > innerHeight + 1 ? 'pan-y pinch-zoom' : '';       // on touch a longer page can still be scrolled
    painter.fit(view); resized = false; redraw = true;
  }

  /* No WebGL2, or nothing to show: a plain image of the drawing, with all the text. */
  function plain() { painter = null; mode = 'rest'; root.classList.remove('film', 'live'); root.classList.add('flat'); controls.hidden = true; if (video) video.pause(); tint(null); showCues(1e9); }


  /* ---------- The loop ---------- */

  /* A graphics chip that cannot keep up gets fewer pixels. If that does not help, the delay has another cause and they come back. */
  const pace = { share: 1, frames: 0, sum: 0, slow: 0, before: 0, done: false };
  function keepPace(gap) {
    if (pace.done || gap > 1) return;
    pace.sum += gap; if (++pace.frames < 8 || pace.sum < .7) return;
    const mean = pace.sum / pace.frames; pace.sum = pace.frames = 0;
    if (pace.before) { if (mean > pace.before * .87) { pace.share = 1; pace.done = resized = true; } pace.before = 0; }
    else if (mean < .022) pace.slow = 0;
    else if (++pace.slow > 2) { if (pace.share < .5) pace.done = true; else { pace.before = mean; pace.share *= .7; pace.slow = 0; resized = true; } }
  }

  let before = performance.now();
  function tick(now) {
    if (!painter) return;
    requestAnimationFrame(tick);
    if (scrollY >= innerHeight * 1.02) { before = now; if (mode === 'film' && painter) showRest(); return; }
    const gap = Math.max(0, now - before) / 1000; before = now;
    try { keepPace(gap); step(Math.min(gap, .05), now); } catch (e) { plain(); }
  }

  function step(dt, now) {
    if (resized || view.ratio !== window.devicePixelRatio) measure();                        // the ratio changes when the window moves to another screen
    painter.poll();

    if (wanted && video && enough()) playFilm();
    if (mode === 'film') {
      if (held && !paused && enough()) { held = false; start(); }
      if (!paused) { wall += dt; if (!over && (held || video.readyState < 3)) late += dt; }
      if (!video.requestVideoFrameCallback && video.readyState > 1 && !video.seeking) fresh = true;
      if (fresh && !over) { fresh = false; painter.upload(video); painter.brightness(tint); onScreen = redraw = true; }
      showCues(Math.max(onScreen ? video.currentTime : 0, Math.min(wall, .9)));             // the first text does not wait for the film
      if (late > 1 && !light && !grid) { light = new Image(); light.src = FILMS + 'rest_light.webp'; }      // it may come to that
      if (late > PATIENCE) giveUp(); else if (here() > .97 || (apple && video.currentTime > 5)) getStills();
    }

    const live = !!goal, target = onScreen && (mode === 'film' || !live) ? 1 : 0;
    if (share !== target) { share = live && shown ? clamp(share + Math.sign(target - share) * dt / CROSS) : target; redraw = true; }
    if (mode === 'rest' && live) {
      if (clear < 1) { clear = Math.min(1, clear + dt / .5); redraw = true; }
      if (look(dt, now)) redraw = true;
      if (!paused && !share && stepTiles(dt, now)) redraw = true;
      if (!paused) time += dt;
    } else if (mode === 'film' && share === 1) clear = 0;

    if (!redraw || (mode === 'film' && share < 1 && !shown)) return;                         // nothing but paper until the film has its first picture
    redraw = false;
    if (live && share < 1) painter.rest(gaze, time, smooth(clear), alive);
    if (share > 0) painter.film(share, DIM * dim);
    if ((live || share > 0) && !shown) { shown = true; canvas.classList.add('on'); }
  }


  /* ---------- Events and start ---------- */

  const point = e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = performance.now(); };
  addEventListener('pointermove', point); addEventListener('pointerdown', point);
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pointer.seen = -1e9; });

  /* After a slow start the film is not here: the picture stays, and the button says so, until the film can run through. */
  replay.addEventListener('click', async () => { if (wanted) return; if (video) return playFilm(); wanted = true; label(); await pickFilm(); createFilm(); });
  toggle.addEventListener('click', () => {
    paused = !paused; label();
    if (mode === 'film') paused ? video.pause() : start(); else if (!paused) tour.on = false;
  });
  addEventListener('hold', e => { if (mode === 'rest' && paused !== e.detail) toggle.click(); });      // "Pause the drawings", at the end of the page
  text.addEventListener('focusin', () => { if (mode === 'film') showRest(); });       // never leave a focused link invisible
  document.addEventListener('visibilitychange', () => { if (mode === 'film' && !paused && !over) document.hidden ? video.pause() : start(); });

  async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.blob(); }
  const load = async url => createImageBitmap(await get(url), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

  painter = createPainter();
  if (!painter) return plain();
  controls.hidden = false;
  canvas.addEventListener('webglcontextlost', plain);
  still.addEventListener('change', () => { if (still.matches) showRest(); });
  new ResizeObserver(() => { resized = true; }).observe(stage); new ResizeObserver(() => { resized = true; }).observe(text);
  if (document.fonts) document.fonts.ready.then(() => { resized = true; });
  if (still.matches || (navigator.connection && navigator.connection.saveData)) showRest(); else pickFilm().then(playFilm);
  requestAnimationFrame(tick);
})();
