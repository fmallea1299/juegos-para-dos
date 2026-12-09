// Reflejos (2 a 4). Espera la señal verde y toca lo más rápido posible.
// Tocar antes de tiempo (o con la señal trampa roja) te deja fuera de la ronda.
// El tiempo se mide en cada teléfono, así la conexión no influye. Gana quien llega a 5.
(function () {
  const { esc, dot, scoreBar, setScores, topSeat, register } = Kit;
  const TARGET = 5;

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let R = null, t0 = 0, myState = 'idle', reported = -1, timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));

    root.innerHTML = `${scoreBar(names, 'rw')}
      <div class="rf-pad"><div class="rf-big"></div><div class="rf-small"></div></div>
      <div class="rf-res"></div>
      <div class="c4-actions"><button class="btn primary rf-again" style="display:none">Otra partida</button></div>
      <p class="muted small center">Toca la zona grande apenas se ponga verde. ¡Cuidado con la trampa roja!</p>`;
    const $ = q => root.querySelector(q), pad = $('.rf-pad');
    pad.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!R || R.phase === 'over' || R.phase === 'result') return;
      if (myState === 'go') { const ms = Math.round(performance.now() - t0); myState = 'done'; send({ tap: ms }); show('done', `${ms} ms`, 'Esperando a los demás…'); }
      else if (myState === 'wait' || myState === 'decoy') { myState = 'out'; send({ early: true }); show('early', '¡Muy pronto! 😬', 'Quedas fuera de esta ronda'); }
    });
    $('.rf-again').addEventListener('click', () => (ctx.isHost ? hostNewGame() : ctx.send({ rematch: true })));
    function send(d) { if (ctx.isHost) hostMsg(0, d); else ctx.send(d); }
    function show(cls, big, small) { pad.className = 'rf-pad ' + cls; $('.rf-big').textContent = big; $('.rf-small').textContent = small; }

    // ---- anfitrión ----
    let H = null, gameNo = 0;
    function hostNewGame() { gameNo++; H = { game: gameNo, round: 0, pts: Array(N).fill(0) }; hostRound(); }
    function hostRound() {
      H.round++; H.taps = Array(N).fill(null); H.phase = 'wait';
      bc({ R: view() });
      const delay = 1800 + Math.random() * 3200;
      if (Math.random() < 0.3) later(() => H.phase === 'wait' && bc({ decoy: H.round }), delay * 0.55);
      later(() => { if (H.phase !== 'wait') return; H.phase = 'go'; bc({ go: H.round }); later(() => hostResolve(), 3000); }, delay);
    }
    function hostMsg(p, d) {
      if (!H) return;
      if (d.rematch && H.phase === 'over') return hostNewGame();
      if (H.taps[p] !== null) return;
      if (d.early && (H.phase === 'wait' || H.phase === 'go')) H.taps[p] = 'early';
      else if (typeof d.tap === 'number' && H.phase === 'go') H.taps[p] = Math.max(80, Math.min(5000, d.tap));
      else return;
      if (H.taps.every(t => t !== null)) hostResolve();
    }
    function hostResolve() {
      if (H.phase === 'result' || H.phase === 'over') return;
      const valid = H.taps.map((t, i) => [t, i]).filter(([t]) => typeof t === 'number').sort((a, b) => a[0] - b[0]);
      H.winner = valid.length ? valid[0][1] : null;
      if (H.winner !== null) H.pts[H.winner]++;
      H.phase = H.pts.some(p => p >= TARGET) ? 'over' : 'result';
      bc({ R: view() });
      if (H.phase === 'result') later(hostRound, 2600);
    }
    function view() { return { game: H.game, round: H.round, phase: H.phase, pts: H.pts, taps: H.taps, winner: H.winner }; }
    function bc(m) { ctx.send(m); onState(m); }

    // ---- ambos ----
    function onState(m) {
      if (m.R) {
        R = m.R; setScores(root, 'rw', R.pts);
        if (R.phase === 'wait') { myState = 'wait'; $('.rf-res').innerHTML = ''; show('wait', 'Espera…', `Ronda ${R.round}`); }
        else if (R.phase === 'result' || R.phase === 'over') {
          if (myState === 'go') show('wait', '', '');
          myState = 'idle';
          const w = R.winner;
          if (R.phase === 'over') {
            const g = topSeat(R.pts);
            show(g === me ? 'win' : 'lose', g === me ? '🎉 ¡Ganaste!' : `Ganó ${names[g]}`, 'Primero en llegar a ' + TARGET);
            $('.rf-again').style.display = '';
            if (reported !== R.game) { reported = R.game; ctx.reportWinner(g); }
          } else show(w === me ? 'win' : 'lose', w === null ? 'Nadie 🤷' : w === me ? '⚡ ¡Fuiste el más rápido!' : `⚡ ${names[w]}`, 'Siguiente ronda…');
          $('.rf-res').innerHTML = R.taps.map((t, i) => `<span>${dot(i)} ${esc(names[i])}: ${t === 'early' ? 'muy pronto' : t === null ? '—' : t + ' ms'}</span>`).join('');
        }
        if (R.phase !== 'over') $('.rf-again').style.display = 'none';
      } else if (m.decoy && R && m.decoy === R.round && myState === 'wait') { myState = 'decoy'; show('decoy', '¡NO! ✋', 'Es una trampa'); later(() => { if (myState === 'decoy') { myState = 'wait'; show('wait', 'Espera…', `Ronda ${R.round}`); } }, 700); }
      else if (m.go && R && m.go === R.round && (myState === 'wait' || myState === 'decoy')) { myState = 'go'; t0 = performance.now(); show('go', '¡TOCA!', ''); }
    }

    if (ctx.isHost) hostNewGame();
    return {
      onMessage(d, seat) { if (ctx.isHost) hostMsg(seat, d); else onState(d); },
      destroy() { timers.forEach(clearTimeout); root.innerHTML = ''; }
    };
  }
  register({ id: 'reflejos', name: 'Reflejos', emoji: '⚡', min: 2, max: 4, create });
})();
