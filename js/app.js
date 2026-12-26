(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const { seal, parse, unseal, linkFor, codeFrom, store, idOf, MAX_TRIES } = window.Sello;
  const Musica = window.Musica;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- textos ---------- */
  const TXT = {
    es: {
      goHome: 'Cryptex, volver al inicio', langLabel: 'English', soundOn: 'Sonido: sí', soundOff: 'Sonido: no',
      homeText: 'Guarda un mensaje bajo una palabra secreta, o abre el cryptex que te enviaron.',
      create: 'Crear un cryptex', open: 'Abrir un cryptex',
      createTitle: 'Crea tu cryptex', combo: 'Combinación', comboNote: 'De 3 a 8 letras, de la A a la Z. La Ñ se convierte en N.',
      message: 'Mensaje del papiro', left: n => `Te quedan ${n} caracteres.`,
      hints: 'Pistas', addHint: 'Agregar una pista', hintN: n => `Pista ${n}`, removeHint: n => `Quitar pista ${n}`,
      sealIt: 'Sellar el cryptex', sealing: 'Sellando…',
      errCombo: 'La combinación necesita entre 3 y 8 letras.', errMessage: 'Escribe el mensaje que irá en el papiro.',
      errCrypto: 'Este navegador solo puede cifrar mensajes en una página segura (https). Ábrela desde tu GitHub Pages.',
      sealedTitle: 'Cryptex sellado', sealedText: 'Envía este link a quien quieras que lo resuelva. Tendrá 5 intentos.',
      link: 'Link', copy: 'Copiar link', copied: 'Link copiado', copyManual: 'Cópialo del recuadro', share: 'Compartir', tryIt: 'Probarlo',
      shareText: 'Te envié un cryptex. ¿Puedes abrirlo?',
      localNote: 'Estás en una copia local: el link solo le funcionará a otras personas cuando lo generes desde la página publicada.',
      keepNote: 'La combinación no va en el link. Anótala, porque no hay forma de recuperarla. Si lo pruebas aquí, gastas los intentos de este navegador.',
      openTitle: 'Abre un cryptex', pasteLink: 'Pega el link que te enviaron', goOpen: 'Ir al cryptex',
      errLink: 'Ese link no contiene un cryptex válido. Revisa que lo hayas copiado completo.',
      introTitle: 'Te enviaron un cryptex',
      introText: (n, t) => `Forma la palabra de ${n} letras y tira para abrirlo. Tienes ${t} ${t === 1 ? 'intento' : 'intentos'} antes de que se rompa el vial de vinagre y el papiro se pierda.`,
      begin: 'Comenzar', solveTitle: 'Resuelve el cryptex', pull: 'Tirar para abrir', pulling: 'Tirando…', straighten: 'Enderezar',
      showHint: n => n === 1 ? 'Ver la última pista' : `Ver una pista (quedan ${n})`,
      tries: n => n === 1 ? 'Te queda 1 intento' : `Te quedan ${n} intentos`,
      wrong: 'No cede. Esa no es la combinación.', ringUp: n => `Anillo ${n}, letra anterior`, ringDown: n => `Anillo ${n}, letra siguiente`, ringVal: n => `Anillo ${n}`,
      foundTitle: 'El mensaje del papiro', lostTitle: 'El papiro se perdió',
      lostText: 'El vial se rompió y el vinagre disolvió el papiro. Si quieres otra oportunidad, pide que te envíen un cryptex nuevo.',
      createMine: 'Crear un cryptex', closeAgain: 'Volver a cerrarlo', toHome: 'Volver al inicio'
    },
    en: {
      goHome: 'Cryptex, back to start', langLabel: 'Español', soundOn: 'Sound: on', soundOff: 'Sound: off',
      homeText: 'Lock a message behind a secret word, or open the cryptex someone sent you.',
      create: 'Create a cryptex', open: 'Open a cryptex',
      createTitle: 'Create your cryptex', combo: 'Combination', comboNote: '3 to 8 letters, A to Z.',
      message: 'Message on the papyrus', left: n => `${n} characters left.`,
      hints: 'Hints', addHint: 'Add a hint', hintN: n => `Hint ${n}`, removeHint: n => `Remove hint ${n}`,
      sealIt: 'Seal the cryptex', sealing: 'Sealing…',
      errCombo: 'The combination needs 3 to 8 letters.', errMessage: 'Write the message that goes on the papyrus.',
      errCrypto: 'This browser can only encrypt messages on a secure page (https). Open it from your GitHub Pages site.',
      sealedTitle: 'Cryptex sealed', sealedText: 'Send this link to whoever should solve it. They get 5 attempts.',
      link: 'Link', copy: 'Copy link', copied: 'Link copied', copyManual: 'Copy it from the box', share: 'Share', tryIt: 'Try it',
      shareText: 'I sent you a cryptex. Can you open it?',
      localNote: 'This is a local copy: the link will only work for other people once you create it from the published page.',
      keepNote: 'The combination is not in the link. Write it down, because it cannot be recovered. Trying it here uses up this browser’s attempts.',
      openTitle: 'Open a cryptex', pasteLink: 'Paste the link you were sent', goOpen: 'Go to the cryptex',
      errLink: 'That link does not contain a valid cryptex. Check that you copied all of it.',
      introTitle: 'Someone sent you a cryptex',
      introText: (n, t) => `Spell the ${n}-letter word and pull to open it. You have ${t} ${t === 1 ? 'attempt' : 'attempts'} before the vinegar vial breaks and the papyrus is lost.`,
      begin: 'Begin', solveTitle: 'Solve the cryptex', pull: 'Pull to open', pulling: 'Pulling…', straighten: 'Straighten',
      showHint: n => n === 1 ? 'Show the last hint' : `Show a hint (${n} left)`,
      tries: n => n === 1 ? '1 attempt left' : `${n} attempts left`,
      wrong: 'It won’t give. That is not the combination.', ringUp: n => `Ring ${n}, previous letter`, ringDown: n => `Ring ${n}, next letter`, ringVal: n => `Ring ${n}`,
      foundTitle: 'The message on the papyrus', lostTitle: 'The papyrus is lost',
      lostText: 'The vial broke and the vinegar dissolved the papyrus. For another chance, ask for a new cryptex.',
      createMine: 'Create a cryptex', closeAgain: 'Close it again', toHome: 'Back to start'
    }
  };
  let lang = store.get('lang', /^es/i.test(navigator.language || 'es') ? 'es' : 'en');
  const t = (k, ...a) => { const v = TXT[lang][k]; return typeof v === 'function' ? v(...a) : v; };

  /* ---------- estado ---------- */
  const cx = new window.Cryptex($('gl'), $('stage'));
  let screen = '', box = null, busy = false, outcome = null, hintsForm = [''], notice = '', visit = 0;
  const rec = () => Object.assign({ used: 0, hints: 0 }, store.get(idOf(box), {}));
  const save = o => store.set(idOf(box), Object.assign(rec(), o));
  const left = () => MAX_TRIES - rec().used;

  function show(name, focus = true) {
    screen = name; visit++;
    document.body.classList.remove('abriendo');
    document.body.dataset.screen = name;
    cx.ringsEnabled = name === 'solve';
    cx.spinIdle = name === 'home';
    cx.hover = cx.sel = -1; $('gl').classList.remove('ring');
    if (name !== 'home') cx.recenter();
    if (name !== 'solve' && name !== 'scroll') Musica.stop();
    paint();
    const h = focus && document.querySelector(`[data-for="${name}"] h2`);
    if (h) h.focus({ preventScroll: true });
  }

  /* ---------- pintar textos según idioma y estado ---------- */
  function paint() {
    document.documentElement.lang = lang;
    for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
    for (const e of document.querySelectorAll('[data-i18n-label]')) e.setAttribute('aria-label', t(e.dataset.i18nLabel));
    $('btn-idioma').textContent = t('langLabel'); $('btn-idioma').lang = lang === 'es' ? 'en' : 'es';
    $('btn-sonido').textContent = t(Musica.muted ? 'soundOff' : 'soundOn');
    paintCount(); paintHintForm();
    if (box) { $('intro-texto').textContent = t('introText', box.n, left()); paintSolve(); }
    if (outcome) {
      $('papiro-titulo').textContent = t(outcome === 'lost' ? 'lostTitle' : 'foundTitle');
      const v = document.querySelector('.veredicto'); if (v) v.textContent = t('lostText');
      $('btn-cerrar').textContent = t(outcome === 'lost' ? 'toHome' : 'closeAgain');
    }
  }
  const paintCount = () => { $('mensaje-cuenta').textContent = t('left', 600 - $('mensaje').value.length); };

  function paintHintForm() {
    const host = $('pistas-form'); host.innerHTML = '';
    hintsForm.forEach((v, i) => {
      const row = document.createElement('div'); row.className = 'pista-campo';
      const inp = document.createElement('input');
      inp.maxLength = 120; inp.value = v; inp.placeholder = t('hintN', i + 1); inp.setAttribute('aria-label', t('hintN', i + 1));
      inp.addEventListener('input', () => { hintsForm[i] = inp.value; });
      row.append(inp);
      if (hintsForm.length > 1) {
        const x = document.createElement('button'); x.type = 'button'; x.className = 'chico'; x.textContent = '×';
        x.setAttribute('aria-label', t('removeHint', i + 1));
        x.addEventListener('click', () => { hintsForm.splice(i, 1); paintHintForm(); $('btn-mas-pista').focus(); });
        row.append(x);
      }
      host.append(row);
    });
    $('btn-mas-pista').hidden = hintsForm.length >= 3;
  }

  const VIAL = full => `<svg viewBox="0 0 7 12" shape-rendering="crispEdges"><path fill="#2a1c10" d="M2 0h3v1H2zM1 1h1v2H1zM5 1h1v2H5zM0 3h1v8H0zM6 3h1v8H6zM1 11h5v1H1z"/>${full ? '<path fill="#e58a24" d="M1 5h5v6H1z"/><path fill="#ffd77c" d="M2 6h1v3H2z"/>' : '<path fill="#2a1c10" d="M4 3h1v2H4zM3 5h1v2H3zM4 7h1v2H4z"/>'}</svg>`;

  function paintSolve() {
    const n = left(), h = rec().hints, rest = box.hints.length - h;
    $('viales').innerHTML = Array.from({ length: MAX_TRIES }, (_, i) => VIAL(i < n)).join('');
    $('intentos-texto').textContent = t('tries', n);
    $('btn-pista').hidden = rest <= 0; $('btn-pista').textContent = t('showHint', rest);
    const ol = $('pistas');
    while (ol.children.length > h) ol.lastChild.remove();
    for (let i = ol.children.length; i < h; i++) { const li = document.createElement('li'); li.textContent = box.hints[i]; ol.append(li); }
    document.body.style.setProperty('--pistas', h && screen === 'solve' ? ol.offsetHeight + 'px' : '0px');
    $('btn-tirar').disabled = busy; $('btn-tirar').textContent = t(busy ? 'pulling' : 'pull');
    $('aviso').textContent = notice ? t(notice) : '';
    [...$('lectura').children].forEach((d, i) => {
      d.children[0].setAttribute('aria-label', t('ringUp', i + 1));
      d.children[1].setAttribute('aria-label', t('ringVal', i + 1));
      d.children[2].setAttribute('aria-label', t('ringDown', i + 1));
    });
    readout();
  }
  function buildReadout() {
    const host = $('lectura'); host.innerHTML = '';
    for (let i = 0; i < box.n; i++) {
      const d = document.createElement('div'); d.className = 'letra';
      const mk = dir => { const b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', () => { if (!busy) { select(i); cx.turn(i, dir); } }); return b; };
      d.append(mk(-1), document.createElement('output'), mk(1)); host.append(d);
    }
  }
  function readout() {
    if (!box || cx.n !== box.n) return;
    const w = cx.word();
    [...$('lectura').children].forEach((d, i) => {
      if (d.children[1].textContent !== w[i]) d.children[1].textContent = w[i];
      d.classList.toggle('sel', cx.sel === i);
    });
  }
  function select(i) { cx.sel = i; readout(); }

  cx.on.tick = () => Musica.play('tick');
  cx.on.change = () => {
    if (screen !== 'solve') return;
    if (notice && !busy) { notice = ''; $('aviso').textContent = ''; }
    readout();
  };
  cx.on.turned = () => { $('btn-centrar').hidden = cx.recentering || cx.facing(); };

  /* ---------- crear ---------- */
  const clean = s => s.normalize('NFD').replace(/[^a-z]/gi, '').toUpperCase().slice(0, 8);
  function goHome() {
    box = null; outcome = null; busy = false;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    cx.setOpen(0, 0.8); show('home');
  }
  function goCreate() {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    box = null; outcome = null; busy = false;
    $('error-crear').textContent = '';
    show('create'); previewWord();
    cx.setOpen(0.8, 1.2);
    if (matchMedia('(hover: hover)').matches) $('clave').focus({ preventScroll: true });
  }
  function previewWord() {
    const w = clean($('clave').value);
    cx.setCount(w ? Math.max(3, w.length) : 5);
    cx.setWord((w || 'CRYPTEX').padEnd(cx.n, 'A').slice(0, cx.n));
  }
  $('clave').addEventListener('input', () => {
    const el = $('clave'), w = clean(el.value);
    if (el.value !== w) el.value = w;
    previewWord();
  });
  $('mensaje').addEventListener('input', paintCount);
  $('btn-mas-pista').addEventListener('click', () => { hintsForm.push(''); paintHintForm(); $('pistas-form').lastChild.firstChild.focus(); });

  $('form-crear').addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    const w = clean($('clave').value), msg = $('mensaje').value.trim();
    const fail = (k, el) => { $('error-crear').textContent = t(k); if (el) el.focus(); };
    if (w.length < 3) return fail('errCombo', $('clave'));
    if (!msg) return fail('errMessage', $('mensaje'));
    if (!window.crypto || !crypto.subtle) return fail('errCrypto');
    $('error-crear').textContent = '';
    busy = true; $('btn-sellar').disabled = true; $('btn-sellar').textContent = t('sealing');
    Musica.wake();
    const mine = visit;
    try {
      const code = await seal(w, msg, hintsForm.map(h => h.trim()).filter(Boolean));
      if (visit !== mine) return;
      Musica.play('close');
      await cx.setOpen(0, 1.1);
      if (visit !== mine) return;
      cx.scramble();
      $('link').value = linkFor(code);
      $('nota-local').hidden = !(location.protocol === 'file:' || /^(localhost|127\.|\[::1\])/.test(location.hostname));
      $('btn-compartir').hidden = !navigator.share;
      $('form-crear').reset(); hintsForm = [''];
      show('sealed');
    } catch (err) { console.error(err); fail('errCrypto'); }
    finally { busy = false; $('btn-sellar').disabled = false; $('btn-sellar').textContent = t('sealIt'); }
  });

  $('link').addEventListener('focus', e => e.target.select());
  $('btn-copiar').addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText($('link').value); }
    catch (e) { $('link').select(); ok = document.execCommand('copy'); }
    $('btn-copiar').textContent = t(ok ? 'copied' : 'copyManual');
    setTimeout(() => { $('btn-copiar').textContent = t('copy'); }, 2200);
  });
  $('btn-compartir').addEventListener('click', () => navigator.share({ title: 'Cryptex', text: t('shareText'), url: $('link').value }).catch(() => {}));
  $('btn-probar').addEventListener('click', () => { location.hash = $('link').value.split('#')[1]; });

  /* ---------- abrir ---------- */
  function goOpen(err) {
    box = null; outcome = null; cx.setOpen(0, 0.6); show('open');
    $('error-abrir').textContent = err ? t('errLink') : '';
    if (matchMedia('(hover: hover)').matches) $('pegar').focus({ preventScroll: true });
  }
  $('form-abrir').addEventListener('submit', e => {
    e.preventDefault();
    const code = codeFrom($('pegar').value);
    if (!code || !parse(code)) { $('error-abrir').textContent = t('errLink'); $('pegar').focus(); return; }
    $('pegar').value = '';
    if (location.hash === '#c=' + code) route(); else location.hash = 'c=' + code;
  });

  function route() {
    if (!location.hash) { if (screen !== 'home') goHome(); return; }
    const code = codeFrom(location.hash), b = code && parse(code);
    if (!b) { history.replaceState(null, '', location.pathname + location.search); return goOpen(true); }
    box = b; outcome = null; busy = false; notice = '';
    $('pistas').innerHTML = '';
    cx.setOpen(0, 0); cx.strain(false); cx.setCount(b.n); buildReadout(); cx.scramble();
    if (left() <= 0) return lost(true);
    show('intro');
  }
  addEventListener('hashchange', route);

  $('btn-comenzar').addEventListener('click', () => { Musica.start(); show('solve'); });
  $('btn-pista').addEventListener('click', () => { save({ hints: rec().hints + 1 }); Musica.play('paper'); paintSolve(); });
  $('btn-centrar').addEventListener('click', () => { cx.recenter(); $('btn-centrar').hidden = true; });

  async function pull() {
    if (busy || screen !== 'solve') return;
    if (!window.crypto || !crypto.subtle) { notice = 'errCrypto'; return paintSolve(); }
    busy = true; notice = ''; cx.ringsEnabled = false;
    const word = cx.word(), mine = visit, b = box;
    save({ used: rec().used + 1 }); // se descuenta antes, para que recargar no lo devuelva
    paintSolve();
    cx.strain(true); Musica.play('strain');
    const [msg] = await Promise.all([unseal(b, word), wait(850)]);
    if (visit !== mine) { cx.strain(false); return; }
    busy = false; cx.strain(false);
    if (msg !== null) return found(msg);
    cx.clank(); Musica.play('clank');
    if (left() <= 0) return lost(false);
    cx.ringsEnabled = true; notice = 'wrong'; paintSolve();
  }
  $('btn-tirar').addEventListener('click', pull);

  const seedOf = () => box.salt[0] + 3;
  async function found(msg) {
    const mine = ++visit;
    store.del(idOf(box)); outcome = 'found'; busy = true;
    document.body.classList.add('abriendo');
    Musica.stop(5); Musica.play('open'); cx.recenter();
    setTimeout(() => cx.burst('gold'), 350);
    await cx.setOpen(1, 1.9); await wait(500);
    busy = false;
    if (visit !== mine) return;
    await scroll(msg, false);
  }
  async function lost(already) {
    const mine = ++visit;
    outcome = 'lost'; busy = true;
    if (!already) {
      Musica.stop(1.5); await wait(450);
      document.body.classList.add('abriendo'); Musica.play('glass'); cx.burst('vinegar'); await wait(2600);
    }
    busy = false;
    if (visit !== mine) return;
    await scroll('', true);
  }
  async function scroll(msg, ruined) {
    show('scroll', false);
    $('velo').scrollTop = 0;
    $('papiro-acciones').style.visibility = 'hidden';
    try { await Promise.race([document.fonts.load('30px "Jersey 15"'), wait(1500)]); } catch (e) { /* sigue con la fuente de respaldo */ }
    const body = document.createElement('div'); body.textContent = msg;
    if (ruined) body.classList.add('perdido');
    $('papiro-titulo').focus({ preventScroll: true });
    Musica.play('paper');
    const mine = visit;
    await window.Papiro.unroll($('papiro-sitio'), body, { ruined, seed: seedOf(), minH: ruined ? 260 : 300 });
    if (visit !== mine) return;
    if (ruined) { const p = document.createElement('p'); p.className = 'veredicto'; p.setAttribute('role', 'status'); p.textContent = t('lostText'); $('papiro-sitio').append(p); }
    $('papiro-acciones').style.visibility = '';
  }
  $('btn-cerrar').addEventListener('click', () => {
    if (outcome === 'lost') return goHome();
    outcome = null; Musica.play('close');
    cx.setOpen(0, 1.1); cx.scramble(); show('intro');
  });

  /* ---------- controles generales ---------- */
  $('btn-crear').addEventListener('click', goCreate);
  $('btn-crear2').addEventListener('click', goCreate);
  $('btn-abrir').addEventListener('click', () => goOpen());
  $('btn-inicio').addEventListener('click', goHome);
  $('btn-idioma').addEventListener('click', () => { lang = lang === 'es' ? 'en' : 'es'; store.set('lang', lang); paint(); });
  $('btn-sonido').addEventListener('click', () => { Musica.toggle(); paint(); });
  addEventListener('pointerdown', () => Musica.wake());

  addEventListener('keydown', e => {
    if (screen !== 'solve' || busy || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = Math.max(0, cx.sel), k = e.key;
    if (/^[a-z]$/i.test(k)) { cx.setLetter(i, k.toUpperCase().charCodeAt(0) - 65); Musica.play('tick'); select(Math.min(box.n - 1, i + 1)); }
    else if (k === 'ArrowLeft' || k === 'Backspace') select(Math.max(0, i - 1));
    else if (k === 'ArrowRight') select(cx.sel < 0 ? 0 : Math.min(box.n - 1, i + 1));
    else if (k === 'ArrowUp') { select(i); cx.turn(i, -1); Musica.play('tick'); }
    else if (k === 'ArrowDown') { select(i); cx.turn(i, 1); Musica.play('tick'); }
    else if (k === 'Enter' && e.target.tagName !== 'BUTTON') pull();
    else return;
    if (k !== 'Enter') e.preventDefault();
  });

  cx.setWord('SOFIA');
  if (location.hash) route(); else show('home', false);
})();
