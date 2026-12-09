// Ahorcado por turnos (2 a 4). En cada ronda uno elige la palabra secreta y el resto adivina
// letra por letra, por turnos. Letra correcta +1, completar la palabra +3.
// Si llegan a 6 errores, quien eligió la palabra gana +3. Cada jugador elige una vez.
(function () {
  const { esc, dot, scoreBar, setScores, topSeat, register } = Kit;
  const ABC = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
  const MAX_MISS = 6;
  const RANDOM = ['MARIPOSA', 'CHOCOLATE', 'VACACIONES', 'GUITARRA', 'PLANETA', 'ELEFANTE', 'CUMPLEAÑOS', 'HELADO', 'MONTAÑA', 'BICICLETA',
    'PINGUINO', 'ESTRELLA', 'PALOMITAS', 'CORAZON', 'PELICULA', 'ARCOIRIS', 'TORTUGA', 'VOLCAN', 'PIJAMA', 'DINOSAURIO', 'SANDIA', 'CASTILLO'];
  const norm = w => String(w || '').toUpperCase().normalize('NFD').replace(/Ñ/g, 'Ñ').replace(/[̀-ͯ]/g, '').replace(/[^A-ZÑ ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const STAGES = ['', '😐', '😟', '😰', '😱', '🥶', '💀'];

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let V = null, H = null, gameNo = 0, reported = -1;

    root.innerHTML = `${scoreBar(names, 'hw')}<div class="c4-info hg-info"></div>
      <div class="hg-choose" style="display:none">
        <input class="hg-word" maxlength="24" placeholder="Palabra secreta" autocomplete="off">
        <input class="hg-hint" maxlength="40" placeholder="Pista (opcional)" autocomplete="off">
        <div class="uc-actions"><button class="btn hg-rand">🎲 Al azar</button><button class="btn primary hg-ok">Listo</button></div>
      </div>
      <div class="hg-play" style="display:none">
        <div class="hg-face"></div>
        <div class="hg-word-view"></div>
        <p class="muted small center hg-hint-view"></p>
        <div class="hg-keys"></div>
      </div>
      <div class="c4-actions"><button class="btn primary hg-next" style="display:none">Siguiente ronda</button></div>`;
    const $ = q => root.querySelector(q);
    $('.hg-keys').innerHTML = ABC.map(l => `<button data-l="${l}">${l}</button>`).join('');
    $('.hg-keys').addEventListener('click', e => { const l = e.target.dataset.l; if (l) act({ guess: l }); });
    $('.hg-rand').addEventListener('click', () => { $('.hg-word').value = RANDOM[Math.floor(Math.random() * RANDOM.length)]; });
    $('.hg-ok').addEventListener('click', () => {
      const w = norm($('.hg-word').value);
      if (w.replace(/ /g, '').length < 3) { $('.hg-info').textContent = 'La palabra debe tener al menos 3 letras'; return; }
      act({ word: w, hint: $('.hg-hint').value.slice(0, 40) });
    });
    $('.hg-next').addEventListener('click', () => act({ next: true }));

    function act(a) { if (ctx.isHost) hostAct(0, a); else ctx.send(a); }

    // ---- anfitrión ----
    function hostNewGame() { gameNo++; H = { game: gameNo, round: 0, pts: Array(N).fill(0), over: false }; hostRound(); }
    function hostRound() {
      Object.assign(H, { setter: H.round % N, phase: 'choose', word: '', hint: '', guessed: [], misses: 0, guesser: (H.round % N + 1) % N, last: '', solved: false });
      push();
    }
    function hostAct(p, a) {
      if (!H) return;
      if (a.word && H.phase === 'choose' && p === H.setter) {
        H.word = norm(a.word); H.hint = String(a.hint || ''); H.phase = 'guess'; H.last = '';
      } else if (a.guess && H.phase === 'guess' && p === H.guesser && ABC.includes(a.guess) && !H.guessed.includes(a.guess)) {
        H.guessed.push(a.guess);
        const n = [...H.word].filter(c => c === a.guess).length;
        if (n) { H.pts[p]++; H.last = `${names[p]}: ¡${a.guess} está! (+1)`; }
        else { H.misses++; H.last = `${names[p]}: no hay ${a.guess}`; }
        if ([...H.word].every(c => c === ' ' || H.guessed.includes(c))) { H.pts[p] += 3; H.phase = 'reveal'; H.solved = true; H.last = `🎉 ${names[p]} completó la palabra (+3)`; }
        else if (H.misses >= MAX_MISS) { H.pts[H.setter] += 3; H.phase = 'reveal'; H.last = `💀 Nadie la adivinó. ${names[H.setter]} gana +3`; }
        else if (!n) { do { H.guesser = (H.guesser + 1) % N; } while (H.guesser === H.setter); }
      } else if (a.next && H.phase === 'reveal') {
        H.round++;
        if (H.round >= N) { H.over = true; H.phase = 'over'; } else return hostRound();
      } else if (a.next && H.phase === 'over') return hostNewGame();
      else return;
      push();
    }
    function viewFor(p) {
      const show = H.phase === 'reveal' || H.phase === 'over' || p === H.setter;
      return { game: H.game, round: H.round, pts: H.pts, setter: H.setter, phase: H.phase, guesser: H.guesser, guessed: H.guessed,
        misses: H.misses, hint: H.hint, last: H.last, over: H.over,
        mask: [...H.word].map(c => (c === ' ' ? ' ' : show || H.guessed.includes(c) ? c : '_')) };
    }
    function push() { for (let i = 1; i < N; i++) ctx.sendTo(i, { V: viewFor(i) }); render(viewFor(0)); }

    // ---- ambos ----
    function render(v) {
      const prevPhase = V && V.phase; V = v;
      setScores(root, 'hw', v.pts);
      $('.hg-choose').style.display = v.phase === 'choose' && v.setter === me ? '' : 'none';
      $('.hg-play').style.display = v.phase === 'choose' ? 'none' : '';
      if (v.phase === 'choose' && prevPhase !== 'choose') { $('.hg-word').value = ''; $('.hg-hint').value = ''; }
      $('.hg-next').style.display = v.phase === 'reveal' || v.phase === 'over' ? '' : 'none';
      $('.hg-next').textContent = v.phase === 'over' ? 'Otra partida' : (v.round + 1 >= N ? 'Ver resultado' : 'Siguiente ronda');
      if (v.phase !== 'choose') {
        $('.hg-face').innerHTML = `<span class="hg-emoji">${STAGES[v.misses] || '🙂'}</span><span class="hg-lives">${'❤️'.repeat(MAX_MISS - v.misses)}${'🖤'.repeat(v.misses)}</span>`;
        $('.hg-word-view').innerHTML = v.mask.map(c => (c === ' ' ? '<span class="sp"></span>' : `<span class="${c === '_' ? '' : 'got'}">${c === '_' ? '' : c}</span>`)).join('');
        $('.hg-hint-view').textContent = v.hint ? 'Pista: ' + v.hint : '';
        const canGuess = v.phase === 'guess' && v.guesser === me;
        [...$('.hg-keys').children].forEach(b => {
          const used = v.guessed.includes(b.dataset.l);
          b.disabled = !canGuess || used;
          b.className = used ? (v.mask.includes(b.dataset.l) ? 'hit' : 'miss') : '';
        });
      }
      let info;
      if (v.phase === 'choose') info = v.setter === me ? '✍️ Te toca elegir la palabra secreta' : `${dot(v.setter)} ${esc(names[v.setter])} está eligiendo una palabra…`;
      else if (v.phase === 'guess') info = v.setter === me ? `Tu palabra. ${dot(v.guesser)} Adivina ${esc(names[v.guesser])}…` : v.guesser === me ? `${dot(me)} ¡Tu turno! Elige una letra` : `${dot(v.guesser)} Turno de ${esc(names[v.guesser])}…`;
      else if (v.phase === 'reveal') info = `Ronda ${v.round + 1} de ${N} terminada`;
      else {
        const w = topSeat(v.pts);
        info = w === null ? '🤝 ¡Empate!' : w === me ? '🎉 ¡Ganaste la partida!' : `${dot(w)} Ganó ${esc(names[w])}`;
        if (reported !== v.game) { reported = v.game; ctx.reportWinner(w); }
      }
      $('.hg-info').innerHTML = info + (v.last ? `<div class="muted small">${esc(v.last)}</div>` : '');
    }

    if (ctx.isHost) hostNewGame();
    return {
      onMessage(d, seat) { if (ctx.isHost) hostAct(seat, d); else if (d.V) render(d.V); },
      destroy() { root.innerHTML = ''; }
    };
  }
  register({ id: 'ahorcado', name: 'Ahorcado', emoji: '🪢', min: 2, max: 4, create });
})();
