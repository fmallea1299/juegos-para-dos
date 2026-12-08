(function () {
  const $ = s => document.querySelector(s);
  const state = { myName: '', oppName: '', current: null, currentId: null };

  // Juegos que vienen pronto (se muestran en gris en el menú).
  const SOON = [
    { name: 'Cartas de colores', emoji: '🃏' },
    { name: 'Sudoku para dos', emoji: '🔢' },
    { name: 'Memoria', emoji: '🧠' }
  ];

  // ---------- utilidades de pantalla ----------
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $('#screen-' + id).classList.add('active');
  }
  function setStatus(text, cls) { const s = $('#status'); s.textContent = text; s.className = 'status ' + cls; }
  let toastTimer;
  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  // ---------- nombre ----------
  const nameInput = $('#name');
  nameInput.value = localStorage.getItem('jpd:name') || '';
  function getName() {
    const n = nameInput.value.trim();
    if (!n) { $('#lobby-msg').textContent = 'Escribe tu nombre primero 🙂'; nameInput.focus(); return null; }
    localStorage.setItem('jpd:name', n);
    return n;
  }

  // ---------- marcador histórico (se guarda en este dispositivo) ----------
  function scoreKey() { return 'jpd:score:' + state.oppName.toLowerCase(); }
  function loadScore() { try { return JSON.parse(localStorage.getItem(scoreKey())) || {}; } catch (e) { return {}; } }
  function reportResult(gameId, result) {
    const s = loadScore();
    s[gameId] = s[gameId] || { me: 0, opp: 0, draw: 0 };
    s[gameId][result]++;
    localStorage.setItem(scoreKey(), JSON.stringify(s));
  }
  function renderScore() {
    const s = loadScore();
    const ids = Object.keys(s);
    if (!ids.length) { $('#scoreboard').innerHTML = '<p class="muted">Todavía no han jugado. ¡A darle!</p>'; return; }
    let totMe = 0, totOpp = 0;
    const rows = ids.map(id => {
      const g = window.Games[id]; const r = s[id];
      totMe += r.me; totOpp += r.opp;
      return `<div class="score-row"><span>${g ? g.emoji + ' ' + g.name : id}</span><span>${r.me} – ${r.opp}${r.draw ? ` (${r.draw} empates)` : ''}</span></div>`;
    }).join('');
    $('#scoreboard').innerHTML =
      `<div class="score-row"><b>${esc(state.myName)} vs ${esc(state.oppName)}</b><b>${totMe} – ${totOpp}</b></div>` + rows;
  }

  // ---------- menú ----------
  function renderMenu() {
    $('#vs-line').innerHTML = `💞 <b>${esc(state.myName)}</b> y <b>${esc(state.oppName)}</b>`;
    const list = $('#game-list'); list.innerHTML = '';
    Object.values(window.Games).forEach(g => {
      const el = document.createElement('div');
      el.className = 'game-tile';
      el.innerHTML = `<div class="emoji">${g.emoji}</div><div class="name">${g.name}</div>`;
      el.addEventListener('click', () => pickGame(g.id));
      list.appendChild(el);
    });
    SOON.forEach(g => {
      const el = document.createElement('div');
      el.className = 'game-tile soon';
      el.innerHTML = `<div class="emoji">${g.emoji}</div><div class="name">${g.name}</div><div class="muted small">Pronto</div>`;
      list.appendChild(el);
    });
    renderScore();
    show('menu');
  }

  // El anfitrión decide qué juego se abre para que ambos queden siempre sincronizados.
  function pickGame(id) {
    if (Net.isHost) { Net.send({ t: 'start', game: id }); startGame(id); }
    else Net.send({ t: 'request', game: id });
  }

  function startGame(id) {
    stopGame();
    const g = window.Games[id]; if (!g) return;
    state.currentId = id;
    $('#game-title').textContent = g.emoji + ' ' + g.name;
    show('game');
    state.current = g.create($('#game-root'), {
      isHost: Net.isHost,
      me: { name: state.myName },
      opp: { name: state.oppName },
      send: d => Net.send({ t: 'g', d }),
      reportResult: r => reportResult(id, r)
    });
  }
  function stopGame() {
    if (state.current) { state.current.destroy(); state.current = null; state.currentId = null; }
  }

  $('#btn-back').addEventListener('click', () => { Net.send({ t: 'menu' }); stopGame(); renderMenu(); });

  // ---------- red ----------
  Net.on('open', () => {
    Net.send({ t: 'hello', name: state.myName });
  });
  Net.on('data', msg => {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'hello':
        state.oppName = String(msg.name || 'Pareja').slice(0, 16);
        setStatus('Conectados', 'on');
        toast(`¡${state.oppName} está aquí! 💞`);
        renderMenu();
        break;
      case 'request': if (Net.isHost) pickGame(msg.game); break;
      case 'start': startGame(msg.game); break;
      case 'menu': stopGame(); renderMenu(); break;
      case 'g': if (state.current) state.current.onMessage(msg.d); break;
    }
  });
  Net.on('close', () => {
    stopGame();
    toast('Se perdió la conexión 😢');
    if (Net.isHost && Net.peer && !Net.peer.destroyed) {
      setStatus('Esperando…', 'wait'); show('wait');   // la sala sigue abierta con el mismo código
    } else {
      Net.leave(); setStatus('Sin conectar', 'off'); show('lobby');
    }
  });
  Net.on('error', err => {
    const msgs = {
      'peer-unavailable': 'No encontré esa sala. Revisa el código 🧐',
      'network': 'Problema de red. Revisa tu internet.',
      'server-error': 'El servidor de conexión no responde. Intenta de nuevo.',
      'browser-incompatible': 'Tu navegador no es compatible. Prueba con Chrome o Safari actualizado.'
    };
    $('#lobby-msg').textContent = msgs[err && err.type] || 'Ocurrió un error de conexión. Intenta otra vez.';
    console.error(err);
    Net.leave(); setStatus('Sin conectar', 'off'); show('lobby');
  });

  // ---------- botones de la sala ----------
  $('#btn-create').addEventListener('click', () => {
    const n = getName(); if (!n) return;
    state.myName = n; $('#lobby-msg').textContent = '';
    setStatus('Creando sala…', 'wait');
    Net.host(code => {
      $('#room-code').textContent = code; $('#share-msg').textContent = '';
      setStatus('Esperando…', 'wait'); show('wait');
    });
  });

  function join(code) {
    const n = getName(); if (!n) return;
    code = (code || '').trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { $('#lobby-msg').textContent = 'El código tiene 4 letras.'; return; }
    state.myName = n; $('#lobby-msg').textContent = 'Conectando…';
    setStatus('Conectando…', 'wait');
    Net.join(code);
  }
  $('#btn-join').addEventListener('click', () => join($('#join-code').value));
  $('#join-code').addEventListener('keydown', e => { if (e.key === 'Enter') join(e.target.value); });

  $('#btn-share').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?sala=' + Net.code;
    const text = `¡Juguemos! Entra aquí: ${url} (código ${Net.code})`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Juegos para Dos', text, url }); return; }
      await navigator.clipboard.writeText(url);
      $('#share-msg').textContent = 'Link copiado. Pégalo en WhatsApp 💌';
    } catch (e) { $('#share-msg').textContent = url; }
  });
  $('#btn-cancel').addEventListener('click', () => { Net.leave(); setStatus('Sin conectar', 'off'); show('lobby'); });
  $('#btn-leave').addEventListener('click', () => {
    Net.leave(); stopGame(); setStatus('Sin conectar', 'off'); show('lobby');
  });

  // Si llega con un link ?sala=XXXX, se rellena el código y se une sola si ya tiene nombre.
  const urlCode = new URLSearchParams(location.search).get('sala');
  if (urlCode) {
    $('#join-code').value = urlCode.toUpperCase();
    if (nameInput.value.trim()) join(urlCode);
    else $('#lobby-msg').textContent = 'Escribe tu nombre y toca "Unirme" 💞';
  }
})();
