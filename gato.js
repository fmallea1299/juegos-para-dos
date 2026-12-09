// Gato gigante (2 jugadores): 9 gatos dentro de un gato. La casilla que juegas
// decide en qué gato chico debe jugar el rival. Gana quien hace línea de gatos chicos.
(function () {
  const { esc, dot, scoreBar, setScores, register } = Kit;
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const lineOf = a => LINES.find(([x, y, z]) => a[x] !== null && a[x] !== 'd' && a[x] === a[y] && a[x] === a[z]);
  const MARK = ['✕', '◯'];

  const Logic = {
    init(starter) { return { cells: Array.from({ length: 9 }, () => Array(9).fill(null)), small: Array(9).fill(null), next: -1, turn: starter, winner: null, over: false }; },
    legal(s, b, c) {
      if (s.over || s.small[b] !== null || s.cells[b][c] !== null) return false;
      return s.next === -1 || s.next === b;
    },
    play(s, b, c) {
      const p = s.turn;
      s.cells[b][c] = p;
      if (lineOf(s.cells[b])) s.small[b] = p; else if (s.cells[b].every(v => v !== null)) s.small[b] = 'd';
      if (lineOf(s.small)) { s.winner = p; s.over = true; }
      else if (s.small.every(v => v !== null)) { s.over = true; }
      s.next = s.small[c] === null ? c : -1;
      s.turn = 1 - p;
    }
  };

  function create(root, ctx) {
    const me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let s, round = 0, wins = [0, 0];
    root.innerHTML = `${scoreBar(names, 'gw')}<div class="c4-info"></div><div class="ut-board"></div>
      <div class="c4-actions"><button class="btn primary ut-again" style="display:none">Revancha</button></div>
      <p class="muted small center">Donde juegas manda al rival al gato chico de esa posición. Si ese gato ya terminó, puede jugar en cualquiera.</p>`;
    const board = root.querySelector('.ut-board'), info = root.querySelector('.c4-info'), again = root.querySelector('.ut-again');
    for (let b = 0; b < 9; b++) {
      const sb = document.createElement('div'); sb.className = 'ut-small';
      for (let c = 0; c < 9; c++) {
        const el = document.createElement('div'); el.className = 'ut-cell';
        el.addEventListener('click', () => click(b, c)); sb.appendChild(el);
      }
      const big = document.createElement('div'); big.className = 'ut-big'; sb.appendChild(big);
      board.appendChild(sb);
    }
    again.addEventListener('click', () => (ctx.isHost ? hostReset() : ctx.send({ rematch: true })));

    function hostReset() { round++; ctx.send({ reset: round }); reset(round); }
    function reset(r) { round = r; s = Logic.init((r - 1) % 2); again.style.display = 'none'; render(); }
    function click(b, c) {
      if (!s || s.turn !== me || !Logic.legal(s, b, c)) return;
      if (ctx.isHost) hostMove(b, c, 0); else ctx.send({ move: [b, c] });
    }
    function hostMove(b, c, seat) {
      if (s.turn !== seat || !Logic.legal(s, b, c)) return;
      ctx.send({ move: [b, c] }); apply(b, c);
    }
    function apply(b, c) {
      Logic.play(s, b, c);
      if (s.over) {
        if (s.winner !== null) { wins[s.winner]++; setScores(root, 'gw', wins); }
        ctx.reportWinner(s.winner); again.style.display = '';
      }
      render();
    }
    function render() {
      [...board.children].forEach((sb, b) => {
        [...sb.querySelectorAll('.ut-cell')].forEach((el, c) => {
          const v = s.cells[b][c]; el.textContent = v === null ? '' : MARK[v]; el.className = 'ut-cell' + (v === null ? '' : ' p' + v);
        });
        const big = sb.querySelector('.ut-big'); const w = s.small[b];
        big.textContent = w === null || w === 'd' ? '' : MARK[w]; big.className = 'ut-big' + (w === null ? '' : w === 'd' ? ' draw' : ' p' + w);
        sb.classList.toggle('active', !s.over && s.small[b] === null && (s.next === -1 || s.next === b) && s.turn === me);
      });
      if (s.over) info.innerHTML = s.winner === null ? '🤝 Empate' : s.winner === me ? '🎉 ¡Ganaste!' : `${dot(s.winner)} Ganó ${esc(names[s.winner])}`;
      else info.innerHTML = s.turn === me ? `${dot(me)} ¡Tu turno! (${MARK[me]}) Juega en un gato iluminado` : `${dot(s.turn)} Turno de ${esc(names[s.turn])}…`;
    }
    if (ctx.isHost) hostReset();
    return {
      onMessage(d, seat) {
        if (ctx.isHost) { if (d.move) hostMove(d.move[0], d.move[1], seat); else if (d.rematch && s.over) hostReset(); }
        else if (d.reset) reset(d.reset); else if (d.move && s) apply(d.move[0], d.move[1]);
      },
      destroy() { root.innerHTML = ''; }
    };
  }
  register({ id: 'gato', name: 'Gato gigante', emoji: '#️⃣', min: 2, max: 2, create, Logic });
})();
