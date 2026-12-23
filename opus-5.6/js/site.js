/* The sheet comes to life: drawings draw themselves, boxes are drawn from one corner, the headset comes apart.
   Once a drawing is there, motion.js lets it move.
   The page is complete without this file. Everything here only decides when things appear.                       */
(() => {
  'use strict';

  const root = document.documentElement, $$ = (q, el = document) => [...el.querySelectorAll(q)];
  let held = false;                                                 // "Pause the drawings"
  const moving = root.classList.contains('js');                    // set in <head>: false with reduced motion
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));


  /* ---------- Width of the paper: the window without its scrollbar ---------- */

  let wide = 0;
  const measure = () => { const w = root.clientWidth; if (w !== wide) { wide = w; root.style.setProperty('--vw', w + 'px'); } };
  measure();
  new ResizeObserver(measure).observe(root);


  /* ---------- Ink: one WebGL context draws every drawing ----------
     <name>.webp holds the finished drawing, <name>-t.webp says for every pixel when it appears: black first, white last. */

  const Ink = (() => {
    const SOFT = .03, END = 1.03;                                    // how long a pixel takes to appear; time at the last pixel
    let cv, gl, uT, failed = !moving;

    const VERT = `#version 300 es
      out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0, 1); v.y = 1. - v.y; }`;
    const FRAG = `#version 300 es
      precision highp float; uniform sampler2D ink, when; uniform float T; in vec2 v; out vec4 o;
      void main() { o = texture(ink, v, -.5) * clamp((T - texture(when, v).r) / ${SOFT} + .5, 0., 1.); }`;

    function start() {
      if (gl || failed) return !failed;
      try {
        cv = document.createElement('canvas'); cv.width = cv.height = 16;
        gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
        const prog = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
        gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw 0;
        gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray()); gl.uniform1i(gl.getUniformLocation(prog, 'when'), 1); uT = gl.getUniformLocation(prog, 'T');
        cv.addEventListener('webglcontextlost', () => { failed = true; });
      } catch { failed = true; gl = null; }
      return !failed;
    }

    const texture = bitmap => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };

    const file = (src, cache = 'default') => fetch(src, { cache }).then(r => r.ok ? r.blob() : Promise.reject());

    class Drawing {
      constructor(box) {
        this.box = box; this.img = box.querySelector('img'); this.state = 'waiting';      // waiting, loading, ready, drawing, done
        const w = parseFloat(getComputedStyle(box).getPropertyValue('--dw')); this.time = 1400 + 800 * clamp((w - 10) / 22);
      }
      load() {
        if (this.state !== 'waiting') return; this.state = 'loading'; this.img.loading = 'eager';
        if (failed) return this.finish();
        const src = this.img.currentSrc || this.img.src;
        Promise.all([this.img.decode().then(() => file(src, 'force-cache')), file(src.replace(/\.webp$/, '-t.webp'))]).then(files => { this.files = files; if (this.state === 'loading') this.state = 'ready'; pump(); }).catch(() => this.finish());
      }
      begin() {                                                      // the browser unpacks both files beside the page, so scrolling does not stop for them
        if (!start()) return this.finish();
        this.state = 'drawing';
        Promise.all(this.files.map(f => createImageBitmap(f))).then(maps => {
          if (this.state !== 'drawing') return maps.forEach(m => m.close());
          const r = this.box.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, this.img.naturalWidth / r.width); this.w = Math.max(1, Math.round(r.width * k)); this.h = Math.max(1, Math.round(r.height * k));
          [this.ink, this.map] = maps.map(m => { const t = texture(m); m.close(); return t; }); if (gl.getError()) throw 0;
          this.canvas = document.createElement('canvas'); this.canvas.width = this.w; this.canvas.height = this.h; this.c = this.canvas.getContext('2d'); this.c.globalCompositeOperation = 'copy';
          this.img.after(this.canvas); this.t0 = performance.now();
        }).catch(() => this.finish());
      }
      frame(now) {
        if (!this.canvas) return;                                    // still being unpacked
        const p = clamp((now - this.t0) / this.time), T = END * p * (1.4 - .4 * p);       // quick at first, calm at the end
        if (p === 1 || gl.isContextLost()) return this.finish();
        if (cv.width < this.w || cv.height < this.h) { cv.width = Math.max(cv.width, this.w); cv.height = Math.max(cv.height, this.h); }
        gl.viewport(0, cv.height - this.h, this.w, this.h); gl.uniform1f(uT, T);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ink);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.c.drawImage(cv, 0, 0, this.w, this.h, 0, 0, this.w, this.h);
      }
      finish() {                                                     // the plain picture takes over, everything else is freed
        if (this.state === 'done') return; this.state = 'done';
        if (gl) for (const t of [this.ink, this.map]) if (t) gl.deleteTexture(t);
        const old = this.canvas, show = () => {
          this.box.classList.add('done'); this.box.dispatchEvent(new CustomEvent('drawn'));
          if (old) requestAnimationFrame(() => requestAnimationFrame(() => { old.remove(); old.width = old.height = 0; }));
        };
        this.ink = this.map = this.files = this.canvas = this.c = null;
        if (old) this.img.decode().then(show, show); else show();
      }
    }
    return { Drawing };
  })();


  /* ---------- Whose turn is it ----------
     Every box opens by itself, once a good part of it has been on screen for a moment, not while the page rushes past.
     Then the drawing in it begins. At most three drawings at a time. */

  const SLOTS = 3, REST = 110;
  const boxes = $$('main .box').map(el => { const ink = el.querySelector('.ink'); return { el, ink: ink && new Ink.Drawing(ink), film: el.querySelector('[data-film]'), here: false, since: 0, at: 0 }; });      // here: in the window; since: shown well enough; at: opened
  const known = new Map(boxes.map(b => [b.el, b]));
  let raf = 0, speed = 0, lastY = scrollY, lastT = 0;

  function shown(b, y) {                                             // a third of its height, or 40 % of a window; a part beyond the top of the page does not count
    if (!b.here) return false;
    const r = b.el.getBoundingClientRect(), H = innerHeight; return Math.min(r.bottom, H) - Math.max(r.top, 0) >= Math.min(.3 * Math.min(r.height, r.bottom + y), .4 * H);
  }

  function pump() { if (!raf) raf = requestAnimationFrame(tick); }

  function tick(now) {
    raf = 0; const y = scrollY, dt = Math.max(1, now - lastT); speed = dt > 100 ? 0 : speed * .6 + Math.abs(y - lastY) / dt * .4; lastY = y; lastT = now;
    let busy = 0, more = false; const waiting = [];
    for (const b of boxes) {
      const d = b.ink; if (b.at && (!d || d.state === 'done')) continue;
      if (!shown(b, y)) { b.since = 0; if (d?.state === 'drawing') d.finish(); continue; }
      b.since ||= now;
      if (d?.state === 'drawing') { d.frame(now); if (d.state === 'drawing') busy++; } else waiting.push(b);
    }
    for (const b of waiting) {
      if (!b.at) { if (now - b.since < REST || speed > 2.5) { more = true; continue; } b.at = now; b.el.classList.add('in'); b.el.dispatchEvent(new CustomEvent('grown')); if (b.film) film(b.film); }
      const d = b.ink; if (d?.state !== 'ready') continue;
      if (now - b.at < 110 || busy >= SLOTS) more = true; else { d.begin(); if (d.state === 'drawing') busy++; }
    }
    if (busy || more) pump();
  }

  if (moving) {
    // load what is one window away
    const soon = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { soon.unobserve(e.target); known.get(e.target).ink.load(); } }, { rootMargin: '100% 0px' });
    const here = new IntersectionObserver(es => { for (const e of es) known.get(e.target).here = e.isIntersecting; pump(); });
    for (const b of boxes) { if (b.ink) soon.observe(b.el); here.observe(b.el); }
    addEventListener('resize', pump);
  }


  /* ---------- The headset comes apart and goes together again, as long as it is in the window ---------- */

  function film(img) {
    if (!moving || img.dataset.on || navigator.connection?.saveData) return; img.dataset.on = 1;
    const v = document.createElement('video'), give = () => v.remove();     // without the film, the picture under it already shows the last frame
    v.className = 'fill'; v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'auto'; v.poster = img.dataset.first; v.src = img.clientWidth * devicePixelRatio < 1200 ? img.dataset.small : img.dataset.film; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
    v.addEventListener('error', give); img.after(v);
    let share = 0, begun = false; const go = () => { if (share < .15 || held) v.pause(); else v.play().catch(e => { if (e.name !== 'AbortError') give(); }); };
    new IntersectionObserver(es => { share = es.at(-1).intersectionRatio; if (begun) go(); else if (share >= .5) { begun = true; setTimeout(go, 550); } }, { threshold: [0, .15, .5] }).observe(v); addEventListener('hold', () => { if (begun) go(); });
  }


  /* ---------- The menu: a strip of paper at the top of the window, as soon as the opening's own one has scrolled away. It marks the part of the page you are in ---------- */

  const bar = document.querySelector('.bar'), menu = $$('nav[aria-label=Main] a[href^="#"]', bar), parts = $$('main > section[id]');
  function follow() {
    if (scrollY <= 0) bar.classList.remove('float', 'show');
    else if (!bar.classList.contains('show') && scrollY >= bar.offsetHeight) { bar.classList.add('float'); bar.offsetWidth; bar.classList.add('show'); }
    let at = ''; for (const p of parts) if (p.getBoundingClientRect().top < innerHeight * .45) at = p.dataset.menu || p.id;
    for (const a of menu) if (a.hash !== '#' + at) a.removeAttribute('aria-current'); else if (!a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'true');
  }
  addEventListener('scroll', () => { follow(); pump(); }, { passive: true }); addEventListener('resize', follow); follow();


  /* ---------- Every frame lies on the lines of the paper: what is missing goes above its name ---------- */

  function settle() {
    const list = $$('.item', document.querySelector('main')).filter(el => !el.closest('.held') && el.querySelector('.pic')); for (const el of list) el.style.removeProperty('--rise');
    const q = document.querySelector('.about .yellow').offsetWidth / 4; let part = null, add = 0;
    const todo = list.map(el => { const s = el.closest('section'); if (s !== part) { part = s; add = 0; } const y = el.querySelector('.pic').getBoundingClientRect().top - s.getBoundingClientRect().top + add, fill = (q - y % q) % q; add += fill; return fill; });
    list.forEach((el, i) => el.style.setProperty('--rise', (todo[i] > q - .6 ? 0 : todo[i]).toFixed(2) + 'px'));
  }
  let settledAt = 0;
  const again = () => { measure(); if (wide !== settledAt) { settledAt = wide; settle(); } };
  again(); addEventListener('resize', again);


  /* ---------- Held screens: Work and Projects ----------
     The page scrolls on, the screen stays, and its items take turns, each one at the place of its .mark. Nothing is stopped or pushed: a turn is only a distance on the page (--turn in site.css).
     Where a whole item does not fit, with less motion, and without this file, the items stand one below the other. */

  const fresh = performance.getEntriesByType('navigation')[0]?.type === 'navigate';      // a new visit, not a reload and not the way back
  const roomy = matchMedia('(min-width: 1000px) and (min-aspect-ratio: 5/4) and (hover: hover)'), rect = el => el.getBoundingClientRect(), EARLY = .06;      // an item comes a little before the place of its mark
  let flat = !moving || !CSS.supports('overflow', 'clip'), ride = 0;          // flat: nothing is held
  const atOnce = () => { root.style.scrollBehavior = 'auto'; clearTimeout(ride); ride = setTimeout(() => { root.style.scrollBehavior = ''; turns(); }, 100); };      // where the page goes now, it is there at once, without a ride

  const holds = $$('.hold').map(hold => {
    const head = hold.firstElementChild, items = $$('.item', hold), marks = $$('.mark', hold), names = $$('.index a', hold), frames = items.map(el => el.querySelector('.box')), last = items.length - 1, next = hold.nextElementSibling || hold.parentElement.nextElementSibling;
    let on = -1, at = 0, within = false, turn = 1, top = 0; const stays = () => hold.classList.contains('held');      // on: the item that shows; at: the one the visitor is looking at; within: this screen is in the window
    hold.style.setProperty('--of', items.length); for (const list of [marks, items]) list.forEach((el, n) => el.style.setProperty('--i', n));

    function where() {                                               // on every scroll
      const r = rect(hold), mid = innerHeight / 2; within = r.top < mid && r.bottom > mid;
      if (!stays()) { if (within) at = items.reduce((a, el, n) => rect(el).top < mid ? n : a, 0); return; }
      const k = (top - r.top) / turn + EARLY, end = (r.height - rect(head).height) / turn + EARLY, i = at = clamp(Math.floor(k), 0, last);
      if (i !== on) { on = i; items.forEach((el, n) => el.classList.toggle('on', n === i)); names.forEach((a, n) => { n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.style.setProperty('--p', n < i ? 1 : 0); }); pump(); }
      names[i].style.setProperty('--p', clamp(i === 0 ? (k - EARLY) / (1 - EARLY) : i === last ? (k - i) / (end - i) : k - i).toFixed(3));      // how much of its turn is over
    }

    function fits() {                                                // is there room for every whole item? What the visitor is looking at stays in the window
      const was = stays(), y = rect(next).top; let ok = !flat && roomy.matches;
      if (ok) {
        hold.classList.add('held'); for (const el of items) el.classList.add('on'); on = -1;      // for a moment all of them are laid out in full
        hold.style.setProperty('--tall', Math.ceil(Math.max(...items.map(el => rect(el.lastElementChild).bottom - rect(el).top - parseFloat(getComputedStyle(el).paddingTop)))) + 'px');      // the longest text
        top = parseFloat(getComputedStyle(head).top); turn = marks[1].offsetTop;
        ok = items.every(el => [...el.children].every(c => rect(c).bottom <= rect(el).bottom - 10)) && [...head.children].every(c => rect(c).top >= rect(head).top + 6);
      }
      hold.classList.toggle('held', ok);
      if (ok !== was) { settle(); if (within) marks[at].scrollIntoView({ behavior: 'instant' }); else if (y <= innerHeight / 2) scrollBy({ top: rect(next).top - y, behavior: 'instant' }); }
      where();
    }

    function bring(node) {                                           // Tab or a search has gone to an item that does not show
      const i = items.findIndex(el => el.contains(node)); if (i < 0 || !stays()) return;
      where(); if (i !== on) { marks[i].scrollIntoView({ behavior: 'instant' }); where(); }
    }

    for (const a of names) a.addEventListener('click', atOnce);
    for (const b of frames) b.addEventListener('grown', () => { if (stays()) for (const c of frames) c.classList.add('in'); }, { once: true });      // one frame for all of them
    if (moving) new IntersectionObserver(async (es, me) => { if (!es.at(-1).isIntersecting) return; me.disconnect(); for (const b of frames) { const ink = known.get(b).ink; ink.load(); await window.Motion?.known.get(ink.box)?.load().catch(() => {}); } }, { rootMargin: '100% 0px' }).observe(hold);
    return { where, fits, bring, near: () => within && stays() };
  });

  const turns = () => { for (const h of holds) h.where(); root.classList.toggle('near', holds.some(h => h.near())); };      // .near: as long as a held screen is in the window, one Page Down is no longer than one turn (site.css), so that no key jumps over an item
  const refit = () => { measure(); for (const h of holds) h.fits(); turns(); }, unfold = () => { turns(); flat = true; refit(); };      // unfold: everything one below the other, for the rest of the visit, from the item that is in view now
  if (fresh) turns(); refit(); addEventListener('resize', refit); addEventListener('settled', refit); addEventListener('scroll', turns, { passive: true });
  addEventListener('keydown', e => { if (e.key === 'Tab') { root.classList.remove('near'); atOnce(); } });      // and with the whole window to put the next link in
  addEventListener('focusin', e => { for (const h of holds) h.bring(e.target); }); document.addEventListener('selectionchange', () => { for (const h of holds) h.bring(getSelection().anchorNode); });
  addEventListener('keydown', e => { if (e.key === 'F3' || e.key === '/' || (e.ctrlKey || e.metaKey) && /^[fg]$/i.test(e.key)) unfold(); }); addEventListener('led', unfold);      // looking for a word: everything is laid out, so that every place can be shown


  /* ---------- Opened with a link to a part of the page ----------
     Be there at once, and still be there when the letters have arrived and everything has found its place.
     With a link to a piece of text (#:~:text=) the browser goes there by itself, again and again until all has loaded. An item that stays in place while the page moves would lead it too far. */

  let goal = fresh && location.hash.length > 1 && document.getElementById(location.hash.slice(1)), touched = false;
  for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(t, () => { goal = null; touched = true; }, { once: true, passive: true });
  const arrive = () => { settle(); dispatchEvent(new Event('settled')); goal && goal.scrollIntoView({ behavior: 'instant' }); };
  if (goal) addEventListener('load', () => { arrive(); setTimeout(() => goal = null, 3000); });
  else if (fresh && document.readyState !== 'complete') { const led = () => { if (scrollY > 100 && !touched) dispatchEvent(new Event('led')); }; led(); addEventListener('scroll', led, { passive: true }); addEventListener('load', () => removeEventListener('scroll', led)); }
  document.fonts?.ready.then(arrive); document.fonts?.addEventListener('loadingdone', arrive);
  if (moving) { const ride = () => setTimeout(() => root.classList.add('ride'), 300); if (document.readyState === 'complete') ride(); else addEventListener('load', ride); }      // from now on, links within the page ride there


  /* ---------- The other hands ---------- */

  window.Tiles?.mount(document);
  window.Motion?.mount(document); window.Plots?.mount(document);
  for (const el of $$('[data-fovea]')) window.Fovea?.mount(el);

  const quiet = document.querySelector('.quiet button');      // everything that moves by itself listens to "hold"
  quiet?.addEventListener('click', () => { held = !held; quiet.textContent = held ? 'Let the drawings move' : 'Pause the drawings'; dispatchEvent(new CustomEvent('hold', { detail: held })); });
})();
