(function () {
  const $ = s => document.querySelector(s);
  // players: lista de la sala [{id, name}] (el anfitrión es el primero, id 'host').
  // gamePlayers: copia fija de la lista al empezar un juego; el asiento de cada uno es su posición.
  const state = { myName: '', players: [], gamePlayers: null, current: null, currentId: null };
  const SEAT_COLORS = ['p0', 'p1', 'p2', 'p3'];

  // ---------- utilidades ----------
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $('#screen-' + id).classList.add('active');
  }
  function setStatus(text, cls) { const s = $('#status'); s.textContent = text; s.className = 'status ' + cls; }
  let toastTimer;
  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  window.esc = esc;

  // ---------- nombre ----------
  const nameInput = $('#name');
  nameInput.value = localStorage.getItem('jpd:name') || '';
  function getName() {
    const n = nameInput.value.trim();
    if (!n) { $('#lobby-msg').textContent = 'Escribe tu nombre primero 🙂'; nameInput.focus(); return null; }
    localStorage.setItem('jpd:name', n);
    return n;
  }

  // ---------- marcador de victorias (se guarda en este dispositivo) ----------
  function loadWins() { try { return JSON.parse(localStorage.getItem('jpd:wins')) || {}; } catch (e) { return {}; } }
  function recordWinner(gameId, seat) {
    if (seat === null || seat === undefined || !state.gamePlayers) return;
    const w = loadWins(); const name = state.gamePlayers[seat].name;
    w[gameId] = w[gameId] || {}; w[gameId][name] = (w[gameId][name] || 0) + 1;
    localStorage.setItem('jpd:wins', JSON.stringify(w));
  }
  function renderScore() {
    const w = loadWins();
    const names = state.players.map(p => p.name);
    const total = n => Object.values(w).reduce((a, g) => a + (g[n] || 0), 0);
    if (!names.some(n => total(n) > 0)) { $('#scoreboard').innerHTML = '<p class="muted">Todavía nadie gana una partida. ¡A darle!</p>'; return; }
    const sorted = names.slice().sort((a, b) => total(b) - total(a));
    let html = sorted.map((n, i) => `<div class="score-row"><span>${i === 0 ? '👑 ' : ''}${esc(n)}</span><b>${total(n)}</b></div>`).join('');
    html += Object.keys(w).filter(id => window.Games[id] && names.some(n => w[id][n])).map(id => {
      const g = window.Games[id];
      return `<div class="score-row small muted"><span>${g.emoji} ${g.name}</span><span>${names.filter(n => w[id][n]).map(n => `${esc(n)} ${w[id][n]}`).join(' · ')}</span></div>`;
    }).join('');
    $('#scoreboard').innerHTML = html;
  }

  // ---------- menú / sala ----------
  function renderMenu() {
    $('#room-code').textContent = Net.code || '····';
    $('#player-list').innerHTML = state.players.map((p, i) =>
      `<span class="player-chip"><span class="dot ${SEAT_COLORS[i]}"></span>${esc(p.name)}${p.id === 'host' ? ' 👑' : ''}${p.id === Net.myId() ? ' (tú)' : ''}</span>`).join('');
    const n = state.players.length;
    $('#room-hint').textContent = n < 2 ? 'Esperando que se una alguien más…' : (n < 4 ? `Son ${n}. Pueden entrar hasta ${4 - n} más.` : 'Sala llena (4 de 4).');
    $('#btn-share').style.display = n < 4 ? '' : 'none';
    const list = $('#game-list'); list.innerHTML = '';
    Object.values(window.Games).forEach(g => {
      const el = document.createElement('div');
      const ok = n >= g.min && n <= g.max;
      el.className = 'game-tile' + (ok ? '' : ' soon');
      el.innerHTML = `<div class="emoji">${g.emoji}</div><div class="name">${g.name}</div><div class="muted small">${g.min}–${g.max} jugadores</div>`;
      if (ok) el.addEventListener('click', () => pickGame(g.id));
      list.appendChild(el);
    });
    renderScore();
    show('menu');
  }

  // El anfitrión decide qué juego se abre, así todos quedan sincronizados.
  function pickGame(id) {
    if (state.players.length < 2) { toast('Espera a que se una alguien 🙂'); return; }
    if (Net.isHost) {
      const players = state.players.map(p => ({ id: p.id, name: p.name }));
      Net.broadcast({ t: 'start', game: id, players });
      startGame(id, players);
    } else Net.send({ t: 'request', game: id });
  }

  function startGame(id, players) {
    stopGame();
    const g = window.Games[id]; if (!g) return;
    state.currentId = id; state.gamePlayers = players;
    if (!history.state || !history.state.game) history.pushState({ game: true }, '');
    const mySeat = players.findIndex(p => p.id === Net.myId());
    $('#game-title').textContent = g.emoji + ' ' + g.name;
    show('game');
    state.current = g.create($('#game-root'), {
      isHost: Net.isHost,
      mySeat,
      players: players.map(p => ({ name: p.name })),
      // invitado -> anfitrión, o anfitrión -> todos
      send: d => Net.isHost ? Net.broadcast({ t: 'g', d }) : Net.send({ t: 'g', d }),
      // solo anfitrión: a un asiento específico
      sendTo: (seat, d) => Net.sendTo(players[seat].id, { t: 'g', d }),
      // seat del ganador, o null si es empate
      reportWinner: seat => recordWinner(id, seat)
    });
  }
  function stopGame() {
    if (state.current) { state.current.destroy(); state.current = null; state.currentId = null; }
    if (history.state && history.state.game) history.back();
  }

  // El botón "atrás" del celular vuelve al menú en vez de salir de la página.
  window.addEventListener('popstate', () => { if (state.current) $('#btn-back').click(); });
  $('#btn-back').addEventListener('click', () => {
    if (Net.isHost) { Net.broadcast({ t: 'menu' }); stopGame(); renderMenu(); }
    else Net.send({ t: 'menu' });
  });

  // ---------- red: anfitrión ----------
  function hostBroadcastRoom() {
    Net.broadcast({ t: 'room', players: state.players });
    if (!state.current) renderMenu();
  }
  Net.on('join', id => { /* esperamos su saludo con el nombre */ });
  Net.on('leave', id => {
    const p = state.players.find(x => x.id === id); if (!p) return;
    state.players = state.players.filter(x => x.id !== id);
    toast(`${p.name} salió de la sala`);
    if (state.current && state.gamePlayers.some(x => x.id === id)) {
      stopGame(); Net.broadcast({ t: 'menu', reason: `${p.name} se desconectó` });
    }
    hostBroadcastRoom();
  });

  // ---------- red: mensajes ----------
  Net.on('data', (msg, from) => {
    if (!msg || typeof msg !== 'object') return;
    if (Net.isHost) {
      switch (msg.t) {
        case 'hello': {
          if (state.players.some(p => p.id === from)) return;
          let name = String(msg.name || 'Jugador').slice(0, 16);
          // Si vuelve alguien que se había cortado, reemplazamos su conexión vieja.
          const old = state.players.find(p => p.id !== 'host' && p.name.toLowerCase() === name.toLowerCase());
          if (old) Net.drop(old.id); // dispara 'leave': lo quita y, si estaba jugando, todos vuelven al menú
          else if (state.players.length >= 4) { Net.reject(from, 'full'); return; }
          else if (state.current) { Net.reject(from, 'busy'); return; }
          if (state.players.some(p => p.name.toLowerCase() === name.toLowerCase())) name += ' ' + (state.players.length + 1);
          state.players.push({ id: from, name });
          toast(`¡${name} entró! 💞`);
          hostBroadcastRoom();
          break;
        }
        case 'request': if (!state.current) pickGame(msg.game); break;
        case 'menu': if (state.current) { Net.broadcast({ t: 'menu' }); stopGame(); renderMenu(); } break;
        case 'g': {
          const seat = state.gamePlayers ? state.gamePlayers.findIndex(p => p.id === from) : -1;
          if (state.current && seat >= 0) state.current.onMessage(msg.d, seat);
          break;
        }
      }
    } else {
      switch (msg.t) {
        case 'room':
          state.players = msg.players; rejoining = false; $('#lobby-msg').textContent = '';
          setStatus('Conectado', 'on');
          if (!state.current) renderMenu();
          break;
        case 'reject':
          $('#lobby-msg').textContent = msg.reason === 'full' ? 'La sala está llena (máximo 4 personas).' : 'Están en medio de una partida. Intenta en un rato 🙂';
          Net.leave(); setStatus('Sin conectar', 'off'); show('lobby');
          break;
        case 'start': startGame(msg.game, msg.players); break;
        case 'menu': stopGame(); if (msg.reason) toast(msg.reason); renderMenu(); break;
        case 'g': if (state.current) state.current.onMessage(msg.d, 0); break;
      }
    }
  });
  Net.on('open', () => Net.send({ t: 'hello', name: state.myName }));
  // Si se corta la conexión (ej: el celular se bloqueó), intentamos volver a entrar solos una vez.
  let rejoining = false, lastCode = null;
  Net.on('close', () => {
    stopGame();
    if (!rejoining && lastCode) {
      rejoining = true; toast('Se cortó la conexión, reconectando…'); setStatus('Reconectando…', 'wait');
      Net.join(lastCode); return;
    }
    rejoining = false;
    toast('Se cerró la sala o se perdió la conexión 😢');
    Net.leave(); state.players = []; setStatus('Sin conectar', 'off'); show('lobby');
  });
  Net.on('status', s => { if (s === 'reconnecting') setStatus('Reconectando…', 'wait'); else if (s === 'ok') setStatus('Sala abierta', 'on'); });
  Net.on('error', err => {
    const msgs = {
      'peer-unavailable': rejoining ? 'La sala ya no está abierta 😢' : 'No encontré esa sala. Revisa el código 🧐',
      'timeout': 'No se pudo conectar 😕 Si están con datos móviles, prueben con WiFi: algunas compañías bloquean este tipo de conexión.',
      'network': 'Problema de red. Revisa tu internet.',
      'server-error': 'El servidor de conexión no responde. Intenta de nuevo.',
      'browser-incompatible': 'Tu navegador no es compatible. Prueba con Chrome o Safari actualizado.'
    };
    $('#lobby-msg').textContent = msgs[err && err.type] || 'Ocurrió un error de conexión. Intenta otra vez.';
    console.error(err);
    rejoining = false; lastCode = null;
    stopGame(); Net.leave(); state.players = []; setStatus('Sin conectar', 'off'); show('lobby');
  });

  // ---------- botones ----------
  $('#btn-create').addEventListener('click', () => {
    const n = getName(); if (!n) return;
    state.myName = n; $('#lobby-msg').textContent = '';
    setStatus('Creando sala…', 'wait');
    Net.host(code => {
      state.players = [{ id: 'host', name: n }];
      $('#share-msg').textContent = '';
      setStatus('Sala abierta', 'on');
      renderMenu();
    });
  });

  function join(code) {
    const n = getName(); if (!n) return;
    code = (code || '').trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { $('#lobby-msg').textContent = 'El código tiene 4 letras.'; return; }
    state.myName = n; $('#lobby-msg').textContent = 'Conectando…'; lastCode = code; rejoining = false;
    setStatus('Conectando…', 'wait');
    Net.join(code);
  }
  $('#btn-join').addEventListener('click', () => join($('#join-code').value));
  $('#join-code').addEventListener('keydown', e => { if (e.key === 'Enter') join(e.target.value); });

  $('#btn-share').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?sala=' + Net.code;
    const text = `¡Juguemos! Entra aquí: ${url} (código ${Net.code})`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Minijuegos MallIA', text, url }); return; }
      await navigator.clipboard.writeText(url);
      $('#share-msg').textContent = 'Link copiado. Pégalo en WhatsApp 💌';
    } catch (e) { $('#share-msg').textContent = url; }
  });
  $('#btn-leave').addEventListener('click', () => {
    lastCode = null; rejoining = false;
    stopGame(); Net.leave(); state.players = []; setStatus('Sin conectar', 'off'); show('lobby');
  });

  // Mantener la pantalla encendida mientras están en una sala (si el navegador lo permite),
  // y avisar antes de cerrar la página por accidente.
  let wakeLock = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && Net.peer && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null)); } } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  document.addEventListener('pointerdown', keepAwake);
  window.addEventListener('beforeunload', e => { if (Net.peer && state.players.length > 1) { e.preventDefault(); e.returnValue = ''; } });

  // Link con ?sala=XXXX: se rellena el código y entra sola si ya tiene nombre.
  const urlCode = new URLSearchParams(location.search).get('sala');
  if (urlCode) {
    $('#join-code').value = urlCode.toUpperCase();
    if (nameInput.value.trim()) join(urlCode);
    else $('#lobby-msg').textContent = 'Escribe tu nombre y toca "Unirme" 💞';
  }
})();
