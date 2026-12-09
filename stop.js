// Stop / Basta (2 a 4). Sale una letra y cada uno escribe una palabra por categoría.
// Quien completa todo puede gritar ¡BASTA! y se cierra la ronda para todos.
// Respuesta única: 10 puntos. Repetida: 5. Vacía o con otra letra: 0. Son 5 rondas.
(function () {
  const { esc, dot, scoreBar, setScores, topSeat, shuffle, register } = Kit;
  const LETTERS = 'ABCDEFGILMNOPRSTV'.split('');
  const ALL_CATS = ['Nombre', 'Apellido', 'País', 'Ciudad', 'Animal', 'Fruta o verdura', 'Color', 'Comida', 'Marca', 'Profesión', 'Objeto', 'Película o serie', 'Cosa de la casa', 'Parte del cuerpo', 'Deporte', 'Famoso/a'];
  const ROUNDS = 5;
  const norm = w => String(w || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9Ñ ]/g, '').replace(/\s+/g, ' ').trim();

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let V = null, H = null, gameNo = 0, reported = -1;

    root.innerHTML = `${scoreBar(names, 'sw')}<div class="c4-info st-info"></div>
      <div class="st-letter"></div>
      <div class="st-form"></div>
      <div class="uc-actions"><button class="btn primary st-stop" style="display:none">✋ ¡BASTA!</button></div>
      <div class="dz-table-wrap"><table class="dz-table st-results"></table></div>
      <div class="c4-actions"><button class="btn primary st-next" style="display:none">Siguiente ronda</button></div>`;
    const $ = q => root.querySelector(q);
    const answers = () => [...root.querySelectorAll('.st-form input')].map(i => i.value.slice(0, 30));
    $('.st-form').addEventListener('input', () => {
      const ok = V && answers().every(a => norm(a).length > 0);
      $('.st-stop').disabled = !ok;
    });
    $('.st-stop').addEventListener('click', () => { if (ctx.isHost) hostStop(0, answers()); else ctx.send({ stop: answers() }); });
    $('.st-next').addEventListener('click', () => (ctx.isHost ? hostNext() : ctx.send({ next: true })));

    // ---- anfitrión ----
    function hostNewGame() { gameNo++; H = { game: gameNo, round: 0, pts: Array(N).fill(0), over: false }; hostRound(); }
    function hostRound() {
      H.round++; H.phase = 'write'; H.letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
      H.cats = shuffle(ALL_CATS.slice()).slice(0, 6); H.got = Array(N).fill(null); H.results = null; H.stopper = null;
      push();
    }
    function hostStop(p, ans) {
      if (!H || H.phase !== 'write') return;
      H.phase = 'collect'; H.stopper = p; H.got[p] = ans;
      ctx.send({ collect: true, stopper: p });
      if (me === 0 && p !== 0) H.got[0] = answers();
      maybeScore();
      setTimeout(() => { if (H.phase === 'collect') { H.got = H.got.map(g => g || []); maybeScore(); } }, 4000);
      render({ ...view(), phase: 'collect' });
    }
    function hostAnswers(p, ans) { if (H.phase === 'collect' && !H.got[p]) { H.got[p] = ans; maybeScore(); } }
    function maybeScore() {
      if (H.phase !== 'collect' || H.got.some(g => !g)) return;
      const table = H.cats.map((cat, k) => {
        const cells = H.got.map(g => String(g[k] || '').slice(0, 30));
        const ns = cells.map(norm);
        const pts = ns.map(n => (!n || n[0] !== H.letter ? 0 : ns.filter(x => x === n).length > 1 ? 5 : 10));
        pts.forEach((v, i) => (H.pts[i] += v));
        return { cat, cells, pts };
      });
      H.results = table; H.phase = H.round >= ROUNDS ? 'over' : 'results'; H.over = H.phase === 'over';
      push();
    }
    function hostNext() { if (H.phase === 'results') hostRound(); else if (H.phase === 'over') hostNewGame(); }
    function view() { return { game: H.game, round: H.round, phase: H.phase, letter: H.letter, cats: H.cats, pts: H.pts, results: H.results, stopper: H.stopper }; }
    function push() { ctx.send({ V: view() }); render(view()); }

    // ---- ambos ----
    function render(v) {
      const newRound = !V || V.round !== v.round || V.game !== v.game;
      V = v;
      setScores(root, 'sw', v.pts);
      $('.st-letter').innerHTML = `<span>Letra</span><b>${v.letter}</b><small>Ronda ${v.round} de ${ROUNDS}</small>`;
      if (newRound) {
        $('.st-form').innerHTML = v.cats.map(c => `<label class="st-row"><span>${esc(c)}</span><input maxlength="30" autocomplete="off" placeholder="${v.letter}…"></label>`).join('');
        $('.st-stop').disabled = true;
      }
      const writing = v.phase === 'write';
      root.querySelectorAll('.st-form input').forEach(i => (i.disabled = !writing));
      $('.st-form').style.display = writing || v.phase === 'collect' ? '' : 'none';
      $('.st-stop').style.display = writing ? '' : 'none';
      $('.st-next').style.display = v.phase === 'results' || v.phase === 'over' ? '' : 'none';
      $('.st-next').textContent = v.phase === 'over' ? 'Otra partida' : 'Siguiente ronda';
      if (v.results) {
        $('.st-results').innerHTML = `<tr><th></th>${names.map((n, i) => `<th>${dot(i)}<br>${esc(n)}</th>`).join('')}</tr>` +
          v.results.map(r => `<tr><td class="cat">${esc(r.cat)}</td>${r.cells.map((c, i) => `<td class="${r.pts[i] === 0 ? 'zero' : r.pts[i] === 5 ? 'half' : ''}">${esc(c) || '—'}<small> ${r.pts[i]}</small></td>`).join('')}</tr>`).join('');
      } else $('.st-results').innerHTML = '';
      if (writing) $('.st-info').textContent = `Escribe una palabra con ${v.letter} en cada categoría`;
      else if (v.phase === 'collect') $('.st-info').innerHTML = `✋ ¡${esc(names[v.stopper])} dijo BASTA!`;
      else if (v.phase === 'results') $('.st-info').innerHTML = `Resultados de la ronda ${v.round}. Única: 10 · Repetida: 5`;
      else {
        const w = topSeat(v.pts);
        $('.st-info').innerHTML = w === null ? '🤝 ¡Empate!' : w === me ? '🎉 ¡Ganaste la partida!' : `${dot(w)} Ganó ${esc(names[w])}`;
        if (reported !== v.game) { reported = v.game; ctx.reportWinner(w); }
      }
    }

    if (ctx.isHost) hostNewGame();
    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (d.stop) hostStop(seat, d.stop.map(String));
          else if (d.answers) hostAnswers(seat, d.answers.map(String));
          else if (d.next) hostNext();
        } else if (d.V) render(d.V);
        else if (d.collect) { ctx.send({ answers: answers() }); render({ ...V, phase: 'collect', stopper: d.stopper }); }
      },
      destroy() { root.innerHTML = ''; }
    };
  }
  register({ id: 'stop', name: 'Stop / Basta', emoji: '✋', min: 2, max: 4, create });
})();
