// Dibuja y adivina (2 a 4). Por turnos, uno dibuja una palabra secreta y los demás la adivinan
// escribiendo. Adivinar primero da más puntos; quien dibuja gana 1 punto por cada acierto.
(function () {
  const { esc, dot, scoreBar, setScores, topSeat, shuffle, register } = Kit;
  // Lista de palabras (sin repetidas). Se reparten sin repetir hasta usarlas todas.
  const WORDS = [
    'casa', 'perro', 'gato', 'sol', 'luna', 'árbol', 'flor', 'auto', 'avión', 'barco', 'pizza', 'helado', 'pez', 'corazón', 'estrella',
    'nube', 'lluvia', 'montaña', 'playa', 'guitarra', 'reloj', 'zapato', 'sombrero', 'anteojos', 'llave', 'teléfono', 'libro', 'cama',
    'silla', 'manzana', 'plátano', 'uva', 'torta', 'globo', 'regalo', 'mariposa', 'araña', 'serpiente', 'tortuga', 'conejo', 'caracol',
    'pájaro', 'elefante', 'jirafa', 'castillo', 'cohete', 'robot', 'fantasma', 'dragón', 'corona', 'paraguas', 'bicicleta', 'tren',
    'puente', 'volcán', 'arcoíris', 'pelota', 'taza', 'tenedor', 'vela', 'ancla', 'tijeras', 'lápiz', 'cámara', 'computador', 'pingüino',
    'pulpo', 'ballena', 'hamburguesa', 'calavera', 'diamante', 'semáforo', 'sirena', 'pirata', 'estrella de mar', 'caballito de mar',
    'pavo real', 'león', 'tigre', 'mono', 'oso', 'cebra', 'vaca', 'caballo', 'cerdo', 'oveja', 'gallina', 'pato', 'búho', 'rana',
    'cocodrilo', 'tiburón', 'delfín', 'cangrejo', 'medusa', 'abeja', 'hormiga', 'mosca', 'mosquito', 'gusano', 'ratón', 'murciélago',
    'lobo', 'zorro', 'ardilla', 'canguro', 'koala', 'camello', 'hipopótamo', 'rinoceronte', 'flamenco', 'loro', 'cisne', 'dinosaurio',
    'unicornio', 'perezoso', 'mapache', 'erizo', 'llama', 'cóndor', 'puma', 'pera', 'naranja', 'limón', 'frutilla', 'sandía', 'piña',
    'cereza', 'durazno', 'kiwi', 'palta', 'zanahoria', 'tomate', 'choclo', 'papa', 'cebolla', 'ajo', 'lechuga', 'brócoli', 'champiñón',
    'pimentón', 'pepino', 'huevo', 'pan', 'queso', 'jamón', 'salchicha', 'empanada', 'sushi', 'taco', 'tallarines', 'arroz', 'sopa',
    'galleta', 'donut', 'chocolate', 'caramelo', 'paleta', 'cupcake', 'palomitas', 'leche', 'café', 'jugo', 'té', 'sándwich', 'completo',
    'pollo', 'asado', 'secador de pelo', 'control remoto', 'reloj despertador', 'mesa', 'sofá', 'lámpara', 'ventana', 'puerta', 'escalera',
    'espejo', 'cuchara', 'cuchillo', 'plato', 'olla', 'sartén', 'refrigerador', 'microondas', 'lavadora', 'televisor', 'almohada',
    'frazada', 'toalla', 'ducha', 'tina', 'inodoro', 'cepillo', 'jabón', 'peineta', 'plancha', 'escoba', 'balde', 'basurero', 'velador',
    'cortina', 'alfombra', 'cuadro', 'florero', 'enchufe', 'ampolleta', 'reloj de pulsera', 'lentes de sol', 'camisa', 'pantalón',
    'vestido', 'falda', 'calcetín', 'bufanda', 'guante', 'gorro', 'chaqueta', 'corbata', 'cinturón', 'mochila', 'cartera', 'billetera',
    'anillo', 'collar', 'aros', 'bikini', 'pijama', 'botas', 'zapatillas', 'chalas', 'mascarilla', 'globo aerostático', 'cohete espacial',
    'cohete de juguete', 'carro de bomberos', 'patrulla de policía', 'camión', 'moto', 'bus', 'taxi', 'helicóptero', 'submarino', 'velero',
    'canoa', 'tractor', 'ambulancia', 'patineta', 'patines', 'ovni', 'carretilla', 'árbol de navidad', 'regalo de navidad',
    'viejito pascuero', 'muñeco de nieve', 'huevo de pascua', 'conejo de pascua', 'torta de cumpleaños', 'fuegos artificiales', 'reno',
    'calabaza', 'bruja', 'vampiro', 'momia', 'zombie', 'esqueleto', 'piñata', 'doctor', 'bombero', 'policía', 'cocinero', 'astronauta',
    'payaso', 'mago', 'princesa', 'rey', 'reina', 'caballero', 'ninja', 'vaquero', 'superhéroe', 'bailarina', 'pintor', 'cantante',
    'futbolista', 'profesor', 'arco y flecha', 'fútbol', 'básquetbol', 'tenis', 'natación', 'ciclismo', 'boxeo', 'golf', 'esquí', 'surf',
    'karate', 'bolos', 'ajedrez', 'dardos', 'trofeo', 'medalla', 'llave inglesa', 'mochila escolar', 'goma de borrar', 'martillo',
    'destornillador', 'clavo', 'serrucho', 'tornillo', 'taladro', 'regla', 'calculadora', 'pizarra', 'sacapuntas', 'cuaderno', 'carta',
    'sobre', 'buzón', 'paquete', 'sol naciente', 'luna llena', 'atardecer', 'tormenta', 'rayo', 'tornado', 'nieve', 'hielo', 'fuego',
    'río', 'lago', 'cascada', 'isla', 'desierto', 'cactus', 'bosque', 'cueva', 'planeta', 'cometa', 'eclipse', 'torre eiffel',
    'castillo de arena', 'carpa de circo', 'rueda de la fortuna', 'montaña rusa', 'pirámide', 'faro', 'molino', 'iglesia', 'escuela',
    'hospital', 'tobogán', 'columpio', 'guitarra eléctrica', 'control de videojuego', 'robot aspiradora', 'micrófono', 'audífonos',
    'piano', 'tambor', 'trompeta', 'violín', 'flauta', 'radio', 'parlante', 'celular', 'tablet', 'teclado', 'mouse', 'impresora', 'dron',
    'videojuego', 'corazón roto', 'huella dactilar', 'beso', 'abrazo', 'sonrisa', 'lágrima', 'ojo', 'nariz', 'boca', 'oreja', 'mano',
    'pie', 'diente', 'cerebro', 'barba', 'bigote', 'trenza', 'barco pirata', 'loro pirata', 'ancla de barco', 'ampolleta encendida',
    'mapa', 'brújula', 'tesoro', 'cofre', 'bandera', 'telescopio', 'lupa', 'microscopio', 'imán', 'batería', 'tienda de campaña',
    'saco de dormir', 'canasta de picnic', 'castillo inflable', 'paracaídas', 'fogata', 'linterna', 'parrilla', 'hamaca', 'piscina',
    'flotador', 'sombrilla'
  ];
  const ROUND_SECS = 80;
  const COLORS = ['#1e1b2e', '#ef476f', '#f4b400', '#06b37a', '#3a86ff', '#8d5cf6', '#8b5a2b', '#ffffff'];
  const norm = w => String(w || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]/g, '').replace(/\s+/g, ' ').trim();

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    const TOTAL_ROUNDS = N === 2 ? 4 : N; // con 2, cada uno dibuja 2 veces
    let V = null, H = null, gameNo = 0, reported = -1, color = COLORS[0], width = 0.008, timerInt = null, endsAt = 0;

    root.innerHTML = `${scoreBar(names, 'dw')}<div class="c4-info dr-info"></div>
      <div class="dr-word"></div>
      <div class="dr-canvas-wrap"><canvas class="dr-canvas" width="800" height="600"></canvas><div class="dr-timer"></div></div>
      <div class="dr-tools" style="display:none">
        ${COLORS.map((c, i) => `<button class="dr-color ${i === 0 ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}
        <button class="dr-size" data-w="0.008">●</button><button class="dr-size big" data-w="0.022">⬤</button>
        <button class="dr-clear">🗑️</button>
      </div>
      <form class="dr-guess" style="display:none"><input maxlength="40" placeholder="Escribe tu respuesta…" autocomplete="off"><button class="btn primary small">Enviar</button></form>
      <div class="dr-chat"></div>
      <div class="c4-actions"><button class="btn primary dr-next" style="display:none">Siguiente ronda</button></div>`;
    const $ = q => root.querySelector(q);
    const cv = $('.dr-canvas'), g = cv.getContext('2d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    function clearCanvas() { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
    function drawSeg(s) {
      if (!s || !Array.isArray(s.p) || s.p.length < 1) return;
      g.strokeStyle = s.c; g.lineWidth = s.w * cv.width; g.beginPath();
      g.moveTo(s.p[0][0] * cv.width, s.p[0][1] * cv.height);
      if (s.p.length === 1) g.lineTo(s.p[0][0] * cv.width + 0.1, s.p[0][1] * cv.height);
      s.p.slice(1).forEach(([x, y]) => g.lineTo(x * cv.width, y * cv.height));
      g.stroke();
    }
    clearCanvas();

    // ---- dibujar (solo quien dibuja) ----
    let drawing = false, buf = [], last = null, flushT = null;
    const amDrawer = () => V && V.phase === 'draw' && V.drawer === me;
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000) / 1000, Math.round((e.clientY - r.top) / r.height * 1000) / 1000]; };
    function flush() {
      flushT = null; if (buf.length < 1) return;
      const seg = { c: color, w: width, p: buf }; drawSeg(seg);
      sendDraw({ seg }); buf = last ? [last] : [];
    }
    cv.addEventListener('pointerdown', e => { if (!amDrawer()) return; e.preventDefault(); drawing = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} last = pos(e); buf = [last]; flush(); buf = [last]; });
    cv.addEventListener('pointermove', e => { if (!drawing) return; e.preventDefault(); last = pos(e); buf.push(last); if (!flushT) flushT = setTimeout(flush, 40); });
    const up = () => { if (!drawing) return; drawing = false; if (flushT) clearTimeout(flushT); flush(); last = null; buf = []; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    root.querySelectorAll('.dr-color').forEach(b => b.addEventListener('click', () => { color = b.dataset.c; root.querySelectorAll('.dr-color').forEach(x => x.classList.toggle('on', x === b)); }));
    root.querySelectorAll('.dr-size').forEach(b => b.addEventListener('click', () => { width = +b.dataset.w; }));
    $('.dr-clear').addEventListener('click', () => { if (amDrawer()) { clearCanvas(); sendDraw({ clear: true }); } });
    function sendDraw(d) { if (ctx.isHost) ctx.send({ draw: d }); else ctx.send({ draw: d }); }

    $('.dr-guess').addEventListener('submit', e => {
      e.preventDefault(); const inp = $('.dr-guess input'); const t = inp.value.trim(); inp.value = '';
      if (t) act({ guess: t.slice(0, 40) });
    });
    $('.dr-next').addEventListener('click', () => act({ next: true }));
    function act(a) { if (ctx.isHost) hostAct(0, a); else ctx.send(a); }

    // ---- anfitrión ----
    let roundTimer = null, wordBag = [];
    // La bolsa de palabras se guarda en el teléfono del anfitrión: no se repite ninguna
    // (ni entre partidas) hasta que se usen todas; ahí se vuelve a barajar.
    const BAG_KEY = 'jpd:dibuja-bag';
    function loadBag() {
      try { const b = JSON.parse(localStorage.getItem(BAG_KEY)); if (Array.isArray(b)) return b.filter(w => WORDS.includes(w)); } catch (e) {}
      return [];
    }
    function nextWord() {
      if (!wordBag.length) wordBag = shuffle(WORDS.slice());
      const w = wordBag.pop();
      try { localStorage.setItem(BAG_KEY, JSON.stringify(wordBag)); } catch (e) {}
      return w;
    }
    function hostNewGame() { gameNo++; H = { game: gameNo, round: 0, pts: Array(N).fill(0), chat: [] }; wordBag = loadBag(); hostRound(); }
    function hostRound() {
      H.round++; H.drawer = (H.round - 1 + gameNo - 1) % N; H.word = nextWord(); H.solved = []; H.phase = 'draw'; H.chat = [];
      H.endsAt = Date.now() + ROUND_SECS * 1000;
      clearTimeout(roundTimer); roundTimer = setTimeout(() => hostEnd('⏰ ¡Se acabó el tiempo!'), ROUND_SECS * 1000);
      push();
    }
    function hostEnd(msg) {
      if (H.phase !== 'draw') return;
      clearTimeout(roundTimer); H.phase = H.round >= TOTAL_ROUNDS ? 'over' : 'reveal';
      H.chat.push({ sys: `${msg} La palabra era "${H.word}"` }); push();
    }
    function hostAct(p, a) {
      if (!H) return;
      if (a.guess && H.phase === 'draw' && p !== H.drawer && !H.solved.includes(p)) {
        if (norm(a.guess) === norm(H.word)) {
          const gain = [3, 2, 1][H.solved.length] || 1;
          H.solved.push(p); H.pts[p] += gain; H.pts[H.drawer] += 1;
          H.chat.push({ sys: `✅ ${names[p]} adivinó (+${gain})` });
          if (H.solved.length >= N - 1) return hostEnd('🎉 ¡Todos adivinaron!');
        } else H.chat.push({ who: p, t: a.guess });
        if (H.chat.length > 30) H.chat.shift();
        push();
      } else if (a.next && H.phase === 'reveal') hostRound();
      else if (a.next && H.phase === 'over') hostNewGame();
    }
    function viewFor(p) {
      return { game: H.game, round: H.round, drawer: H.drawer, phase: H.phase, pts: H.pts, chat: H.chat, solved: H.solved, left: Math.max(0, H.endsAt - Date.now()),
        word: p === H.drawer || H.phase !== 'draw' || H.solved.includes(p) ? H.word : H.word.replace(/[^ ]/g, '_') };
    }
    function push() { for (let i = 1; i < N; i++) ctx.sendTo(i, { V: viewFor(i) }); render(viewFor(0)); }

    // ---- ambos ----
    function render(v) {
      const newRound = !V || V.round !== v.round || V.game !== v.game;
      V = v;
      if (newRound) { clearCanvas(); endsAt = Date.now() + v.left; }
      setScores(root, 'dw', v.pts);
      const drawer = v.drawer === me;
      $('.dr-tools').style.display = drawer && v.phase === 'draw' ? '' : 'none';
      $('.dr-guess').style.display = !drawer && v.phase === 'draw' && !v.solved.includes(me) ? '' : 'none';
      cv.classList.toggle('can', drawer && v.phase === 'draw');
      $('.dr-word').innerHTML = drawer && v.phase === 'draw' ? `Dibuja: <b>${esc(v.word)}</b>` : `<span class="dr-mask">${esc(v.word).split('').map(c => (c === ' ' ? '&nbsp;&nbsp;' : c)).join(' ')}</span>`;
      $('.dr-chat').innerHTML = v.chat.slice(-8).map(m => (m.sys ? `<div class="sys">${esc(m.sys)}</div>` : `<div>${dot(m.who)} <b>${esc(names[m.who])}:</b> ${esc(m.t)}</div>`)).join('');
      $('.dr-next').style.display = v.phase === 'reveal' || v.phase === 'over' ? '' : 'none';
      $('.dr-next').textContent = v.phase === 'over' ? 'Otra partida' : 'Siguiente ronda';
      let info;
      if (v.phase === 'draw') info = drawer ? '✏️ ¡Te toca dibujar! (sin letras ni números)' : v.solved.includes(me) ? '✅ ¡Adivinaste! Espera a los demás' : `${dot(v.drawer)} ${esc(names[v.drawer])} está dibujando… ¿Qué es?`;
      else if (v.phase === 'reveal') info = `Ronda ${v.round} de ${TOTAL_ROUNDS} terminada`;
      else {
        const w = topSeat(v.pts);
        info = w === null ? '🤝 ¡Empate!' : w === me ? '🎉 ¡Ganaste la partida!' : `${dot(w)} Ganó ${esc(names[w])}`;
        if (reported !== v.game) { reported = v.game; ctx.reportWinner(w); }
      }
      $('.dr-info').innerHTML = info;
    }
    timerInt = setInterval(() => {
      if (!V) return;
      const s = V.phase === 'draw' ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : '';
      $('.dr-timer').textContent = s === '' ? '' : '⏱ ' + s; $('.dr-timer').classList.toggle('low', s !== '' && s <= 10);
    }, 250);

    if (ctx.isHost) hostNewGame();
    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (d.draw) { if (H && H.phase === 'draw' && seat === H.drawer) { ctx.send({ draw: d.draw }); applyDraw(d.draw); } }
          else hostAct(seat, d);
        } else if (d.V) render(d.V);
        else if (d.draw && !amDrawer()) applyDraw(d.draw);
      },
      destroy() { clearInterval(timerInt); clearTimeout(roundTimer); root.innerHTML = ''; }
    };
    function applyDraw(d) { if (d.clear) clearCanvas(); else if (d.seg) drawSeg(d.seg); }
  }
  register({ id: 'dibuja', name: 'Dibuja y adivina', emoji: '🎨', min: 2, max: 4, create });
})();
