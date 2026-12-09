// 4 en línea para 2 a 4 jugadores. El anfitrión valida cada jugada y la reenvía a todos.
(function () {
  const Logic = {
    size(n) { return n <= 2 ? { rows: 6, cols: 7 } : { rows: 7, cols: 9 }; },
    newBoard(R, C) { return Array.from({ length: R }, () => Array(C).fill(null)); },
    dropRow(b, col) { for (let r = b.length - 1; r >= 0; r--) if (b[r][col] === null) return r; return -1; },
    winLine(b, r, c) {
      const p = b[r][c], R = b.length, C = b[0].length;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const line = [[r, c]];
        for (const s of [1, -1]) {
          let rr = r + dr * s, cc = c + dc * s;
          while (rr >= 0 && rr < R && cc >= 0 && cc < C && b[rr][cc] === p) { line.push([rr, cc]); rr += dr * s; cc += dc * s; }
        }
        if (line.length >= 4) return line;
      }
      return null;
    },
    full(b) { return b[0].every(v => v !== null); }
  };

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    const { rows: R, cols: C } = Logic.size(N);
    let round = 0, board, turn, over, cells = [], wins = Array(N).fill(0);

    root.innerHTML = `
      <div class="c4-score">${names.map((n, i) => `<span><span class="dot p${i}"></span> ${esc(n)}: <b class="c4w${i}">0</b></span>`).join('')}</div>
      <div class="c4-info"></div>
      <div class="c4-board" style="grid-template-columns: repeat(${C}, 1fr)"></div>
      <div class="c4-actions"><button class="btn primary c4-again" style="display:none">Revancha</button></div>`;
    const boardEl = root.querySelector('.c4-board'), info = root.querySelector('.c4-info'), again = root.querySelector('.c4-again');
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const el = document.createElement('div'); el.className = 'c4-cell';
      el.addEventListener('click', () => clickCol(c));
      boardEl.appendChild(el); cells.push(el);
    }
    again.addEventListener('click', () => { if (ctx.isHost) hostReset(); else ctx.send({ rematch: true }); });

    function hostReset() { const r = round + 1; ctx.send({ reset: r }); reset(r); }
    function reset(r) {
      round = r; board = Logic.newBoard(R, C); turn = round % N; over = false;
      cells.forEach(el => (el.innerHTML = '')); again.style.display = 'none'; render();
    }
    function render() {
      boardEl.classList.toggle('locked', over || turn !== me);
      if (over) return;
      info.innerHTML = turn === me ? `<span class="dot p${me}"></span> ¡Tu turno!` : `<span class="dot p${turn}"></span> Turno de ${esc(names[turn])}…`;
    }
    function clickCol(col) {
      if (over || turn !== me || Logic.dropRow(board, col) < 0) return;
      if (ctx.isHost) hostMove(col, 0); else ctx.send({ move: col });
    }
    function hostMove(col, seat) {
      if (over || turn !== seat || Logic.dropRow(board, col) < 0) return;
      ctx.send({ move: col, seat }); apply(col, seat);
    }
    function apply(col, p) {
      const r = Logic.dropRow(board, col); if (r < 0) return;
      board[r][col] = p;
      const disc = document.createElement('div');
      disc.className = `c4-disc p${p} drop`; disc.style.setProperty('--from', `${-(r + 1) * 115}%`);
      cells[r * C + col].appendChild(disc);
      const line = Logic.winLine(board, r, col);
      if (line) {
        over = true;
        line.forEach(([rr, cc]) => cells[rr * C + cc].firstChild.classList.add('win'));
        wins[p]++; root.querySelector('.c4w' + p).textContent = wins[p];
        info.innerHTML = p === me ? '🎉 ¡Ganaste!' : `<span class="dot p${p}"></span> Ganó ${esc(names[p])}`;
        ctx.reportWinner(p); again.style.display = '';
      } else if (Logic.full(board)) {
        over = true; info.textContent = '🤝 Empate'; ctx.reportWinner(null); again.style.display = '';
      } else turn = (turn + 1) % N;
      render();
    }

    if (ctx.isHost) hostReset();

    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (typeof d.move === 'number') hostMove(d.move, seat);
          else if (d.rematch && over) hostReset();
        } else {
          if (d.reset) reset(d.reset);
          else if (typeof d.move === 'number' && board) apply(d.move, d.seat);
        }
      },
      destroy() { root.innerHTML = ''; }
    };
  }

  window.Games = window.Games || {};
  window.Games.conecta4 = { id: 'conecta4', name: '4 en línea', emoji: '🔴', min: 2, max: 4, create, Logic };
})();
