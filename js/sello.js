/* Cifrado del mensaje, armado del link y registro local de intentos.
   El link lleva: versión, número de anillos, sal, IV, pistas y mensaje cifrado.
   La combinación nunca viaja en el link: es la clave AES-GCM (vía PBKDF2). */
(function () {
  'use strict';
  const VERSION = 1, ROUNDS = 400000, MAX_TRIES = 5;
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });

  const toB64 = u8 => btoa(Array.from(u8, b => String.fromCharCode(b)).join(''))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  async function key(word, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(word), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function seal(word, message, hints) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const h = enc.encode(JSON.stringify(hints));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(word, salt), enc.encode(message)));
    const out = new Uint8Array(32 + h.length + c.length);
    out[0] = VERSION; out[1] = word.length;
    out.set(salt, 2); out.set(iv, 18);
    out[30] = h.length >> 8; out[31] = h.length & 255;
    out.set(h, 32); out.set(c, 32 + h.length);
    return toB64(out);
  }

  // Lee un código; devuelve null si está dañado o no es de un cryptex.
  function parse(code) {
    try {
      const b = fromB64(code);
      const n = b[1], hl = (b[30] << 8) | b[31];
      if (b[0] !== VERSION || n < 3 || n > 8 || b.length < 32 + hl + 16) return null;
      const hints = JSON.parse(dec.decode(b.slice(32, 32 + hl)));
      if (!Array.isArray(hints)) return null;
      return {
        code, n, hints: hints.slice(0, 3).map(String),
        salt: b.slice(2, 18), iv: b.slice(18, 30), data: b.slice(32 + hl)
      };
    } catch (e) { return null; }
  }

  // Devuelve el mensaje, o null si la combinación no es la correcta.
  async function unseal(box, word) {
    const k = await key(word, box.salt);
    try {
      return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, k, box.data));
    } catch (e) { return null; }
  }

  const linkFor = code => location.href.split('#')[0] + '#c=' + code;
  function codeFrom(text) {
    const m = String(text).match(/#c=([A-Za-z0-9_-]+)/) || String(text).trim().match(/^([A-Za-z0-9_-]{60,})$/);
    return m ? m[1] : null;
  }

  // Intentos y pistas vistas, guardados en este navegador.
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cryptex:' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem('cryptex:' + k, JSON.stringify(v)); } catch (e) { /* modo privado */ } },
    del(k) { delete mem[k]; try { localStorage.removeItem('cryptex:' + k); } catch (e) { /* modo privado */ } }
  };
  const idOf = box => 'b' + toB64(box.salt);

  window.Sello = { seal, parse, unseal, linkFor, codeFrom, store, idOf, MAX_TRIES };
})();
