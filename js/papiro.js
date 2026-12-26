/* Papiro pixel art generado por código: rodillo tallado arriba, hoja con bordes
   rotos, manchas y dobleces, y rollo con sello abajo. */
(function () {
  'use strict';
  const hex = a => a.map(h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)));
  const PAPER = hex(['4a2c12', '7a4c20', 'a06a2e', 'c08a45', 'd5a660', 'e3bd7c', 'edd09a', 'f5e0b6']);
  const WOOD = hex(['1f1108', '3a210f', '583417', '774a22', '966231', 'b38045', 'cfa264', 'e8c78c']);
  const ROT = hex(['1c150a', '33270f', '4f3c18', '6e5423', '8b6d33', 'a48546', 'b99a5a', 'cbb074']);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function rng(seed) {
    const h = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + seed * 1274126177 | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const n = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
      return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
    };
    return { h, n, fbm: (x, y) => n(x, y) * 0.55 + n(x * 2.1, y * 2.1) * 0.3 + n(x * 4.3, y * 4.3) * 0.15 };
  }
  // fn(x, y) → [paleta, luz 0..1] o null (transparente)
  function paint(cv, W, H, fn) {
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const r = fn(x, y); if (!r) continue;
      const d = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
      const c = r[0][Math.max(0, Math.min(7, Math.floor(r[1] * 8 + d * 0.8)))], i = (y * W + x) * 4;
      im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  const cyl = t => { const n = 1 - t * 2; return 0.3 + 0.55 * Math.max(0, 1 - Math.abs(n - 0.42) * 1.25); };

  function sheet(cv, W, H, seed, ruined) {
    const r = rng(seed), pal = ruined ? ROT : PAPER;
    const creases = []; for (let y = 34 + r.h(1, 1) * 20; y < H - 14; y += 38 + r.h(y, 2) * 34) creases.push(y);
    const L = [], R = [];
    for (let y = 0; y < H; y++) {
      const bite = (s) => { const n = r.n(s, y / 21); return n > 0.7 ? (n - 0.7) * 26 : 0; };
      L[y] = 2 + r.n(3, y / 13) * 4 + r.n(9, y / 3) * 2.4 + bite(40);
      R[y] = W - 3 - r.n(5, y / 12) * 4 - r.n(11, y / 3) * 2.4 - bite(70);
    }
    const solid = (x, y) => {
      if (y < 0 || y >= H || x < L[y] || x > R[y]) return false;
      return !(ruined && r.fbm(x / 17, y / 17) > 0.655);
    };
    paint(cv, W, H, (x, y) => {
      if (!solid(x, y)) return null;
      const e = Math.min(x - L[y], R[y] - x);
      if (e < 1 || !solid(x + 1, y) || !solid(x - 1, y) || (y > 0 && !solid(x, y - 1)) || (y < H - 1 && !solid(x, y + 1))) return [pal, 0.04];
      let l = 0.84 - Math.max(0, 1 - e / 15) * 0.36;                 // orilla tostada
      l -= Math.max(0, r.fbm(x / 26, y / 26) - 0.46) * 0.75;           // manchas
      l += (r.n(x / 1.6, y / 7) - 0.5) * 0.07;                          // fibra
      l -= Math.max(0, 1 - y / 13) * 0.5;                               // sombra del rodillo
      l -= Math.max(0, 1 - (H - y) / 9) * 0.25;
      for (const c of creases) {
        const d = y - c - (r.n(x / 19, c) - 0.5) * 7;
        if (d > -1 && d <= 0) l += 0.12; else if (d > 0 && d <= 1) l -= 0.24; else if (d > 1 && d < 7) l -= 0.05;
      }
      if (ruined) { const q = r.fbm(x / 17, y / 17); if (q > 0.55) l -= (q - 0.55) * 4; l -= 0.08; }
      return [pal, l];
    });
    if (ruined) { // renglones de tinta corrida
      const g = cv.getContext('2d'), im = g.getImageData(0, 0, W, H);
      for (let row = 26; row < H - 16; row += 13) for (let x = 20; x < W - 20; x++) {
        if (r.n(x / 5, row) < 0.36) continue;
        const run = Math.floor(3 + r.h(x, row) * 3 + Math.pow(r.n(x / 3, row + 7), 3) * 16);
        for (let y = row; y < Math.min(H - 6, row + run); y++) {
          const i = (y * W + x) * 4; if (!im.data[i + 3] || r.h(x, y) < (y - row) / run * 0.9) continue;
          im.data[i] *= 0.5; im.data[i + 1] *= 0.48; im.data[i + 2] *= 0.5;
        }
      }
      g.putImageData(im, 0, 0);
    }
  }

  // Glifos inventados, para el tallado del rodillo
  function carve(r, x, y, H) {
    if (y < 5 || y > H - 6) return y === 4 || y === H - 5;
    const c = Math.floor(x / 11), u = x % 11, v = y - 5, h = H - 11, k = Math.floor(r.h(c, 77) * 6);
    if (u === 0) return true; if (u < 2 || u > 9) return false;
    const m = Math.floor(h / 2), a = u - 6;
    if (k === 0) return Math.abs(Math.hypot(a, (v - m) * 0.9) - 3) < 0.6;
    if (k === 1) return Math.abs(a) === Math.floor((v % 6) / 2) + 1 && v > 0 && v < h;
    if (k === 2) return v % 4 === 1 && (u % 5 !== 0);
    if (k === 3) return a === 0 || (v === m && Math.abs(a) < 4);
    if (k === 4) return Math.abs(a) === Math.max(0, Math.floor((v - 1) / 3)) && v > 0;
    return (u + v) % 4 === 0 && v > 1 && v < h - 1;
  }
  function roller(cv, W, H, seed, seal, ruined) {
    const r = rng(seed + 5), pal = seal ? (ruined ? ROT : PAPER) : WOOD;
    const ends = []; for (let y = 0; y < H; y++) ends[y] = [r.n(1, y / 2.4) * 4, W - 1 - r.n(2, y / 2.4) * 4];
    const cx = Math.floor(W / 2), cy = (H - 1) / 2;
    paint(cv, W, H, (x, y) => {
      const [a, b] = ends[y]; if (x < a || x > b) return null;
      if (x < a + 1 || x > b - 1 || y === 0 || y === H - 1) return [pal, 0.02];
      let l = cyl(y / H) + (r.fbm(x / 9, y / 4) - 0.5) * 0.35;
      if (!seal) {
        const band = Math.abs(x - W * 0.12) < 4 || Math.abs(x - W * 0.88) < 4;
        if (band) return [WOOD, l + 0.14 - (Math.abs(x - W * (x < cx ? 0.12 : 0.88)) > 3 ? 0.4 : 0)];
        const g = carve(r, x, y, H);
        if (g) l -= 0.36; else if (carve(r, x, y - 1, H)) l += 0.1;
      } else {
        const d = Math.hypot(x - cx, y - cy), R = H / 2 - 3;
        if (d < R + 1) {
          if (Math.abs(d - R) < 0.8) l -= 0.4; else if (Math.abs(d - R + 2) < 0.7) l += 0.14;
          const an = Math.atan2(y - cy, x - cx), pet = R * 0.34 + Math.abs(Math.cos(an * 2.5 + Math.PI / 4)) * R * 0.32;
          if (Math.abs(d - pet) < 0.7 || d < 1) l -= 0.34;
        }
        if (y > H - 6 && y < H - 3 && Math.abs(x - cx) > 16) l -= 0.18;  // borde de la hoja enrollada
        if (x > W - 14 + r.n(3, y / 2) * 5) l -= 0.22;
      }
      return [pal, l];
    });
  }

  /* Monta el papiro dentro de "host" y lo desenrolla. body = nodo con el texto. */
  function unroll(host, body, opts = {}) {
    const wide = host.clientWidth, P = wide > 520 ? 3 : 2;
    const W = Math.floor(Math.min(wide, 600) / P), sheetW = W - 16;
    host.innerHTML = '';
    const el = document.createElement('div'); el.className = 'papiro'; el.style.width = W * P + 'px';
    const mk = (cls, tag = 'canvas') => { const c = document.createElement(tag); c.className = cls; if (tag === 'canvas') c.setAttribute('aria-hidden', 'true'); return c; };
    const top = mk('rodillo'), clip = mk('hoja', 'div'), cv = mk('hoja-fondo'), bot = mk('rodillo rodillo-bajo');
    body.classList.add('hoja-texto');
    clip.style.width = sheetW * P + 'px'; clip.append(cv, body);
    el.append(top, clip, bot); host.append(el);
    const H = Math.ceil(Math.max(body.scrollHeight, opts.minH || 260) / P);
    const seed = opts.seed || 7;
    roller(top, W, 24, seed, false); roller(bot, W, 24, seed, true, opts.ruined);
    sheet(cv, sheetW, H, seed, opts.ruined);
    top.style.width = bot.style.width = W * P + 'px'; cv.style.width = sheetW * P + 'px';
    const full = H * P;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { clip.style.height = full + 'px'; return Promise.resolve(); }
    clip.style.height = '0px';
    return new Promise(res => {
      const t0 = performance.now(), dur = 1500;
      const f = t => {
        const k = Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
        clip.style.height = Math.round(full * e / P) * P + 'px'; // avanza por píxeles enteros
        k < 1 ? requestAnimationFrame(f) : res();
      };
      requestAnimationFrame(f);
    });
  }
  window.Papiro = { unroll };
})();
