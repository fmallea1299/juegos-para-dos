// 4 en línea para dos jugadores. Jugador 0 = anfitrión (rosado), jugador 1 = invitado (amarillo).
(function () {
  const ROWS = 6, COLS = 7;

  // Lógica pura (sin DOM), reutilizable y fácil de probar.
  const Logic = {
    newBoard() { return Array.from({ length: ROWS }, () => Array(COLS).fill(null)); },
    dropRow(board, col) {
      for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === null) return r;
      return -1;
    },
    winLine(board, r, c) {
      const p = board[r][c];
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (const [dr, dc] of dirs) {
        const line = [[r, c]];
        for (const s of [1, -1]) {
          let rr = r + dr * s, cc = c + dc * s;
          while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && board[rr][cc] === p) {
            line.push([rr, cc]); rr += dr * s; cc += dc * s;
          }
        }
        if (line.length >= 4) return line;
      }
      return null;
    },
    full(board) { return board[0].every(v => v !== null); }
  };

  function create(root, ctx) {
    const me = ctx.isHost ? 0 : 1;
    const names = ctx.isHost ? [ctx.me.name, ctx.opp.name] : [ctx.opp.name, ctx.me.name];
    let round = 0, board, turn, over, cells, session = [0, 0];

    root.innerHTML = `
      <div class="c4-score"><span><span class="dot p0"></span> ${esc(names[0])}: <b id="c4s0">0</b></span>
        <span><span class="dot p1"></span> ${esc(names[1])}: <b id="c4s1">0</b></span></div>
      <div class="c4-info" id="c4-info"></div>
      <div class="c4-board" id="c4-board"></div>
      <div class="c4-actions"><button class="btn primary" id="c4-again" style="display:none">Revancha</button></div>`;
    const boardEl = root.querySelector('#c4-board');
    const info = root.querySelector('#c4-info');
    const again = root.querySelector('#c4-again');

    cells = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const el = document.createElement('div');
      el.className = 'c4-cell';
      el.addEventListener('click', () => tryMove(c));
      boardEl.appendChild(el);
      cells.push(el);
    }
    again.addEventListener('click', () => { ctx.send({ rematch: true }); reset(round + 1); });

    function reset(r) {
      round = r; board = Logic.newBoard(); turn = round % 2; over = false;
      cells.forEach(el => (el.innerHTML = ''));
      again.style.display = 'none';
      render();
    }

    function render() {
      boardEl.classList.toggle('locked', over || turn !== me);
      if (over) return;
      info.innerHTML = turn === me
        ? `<span class="dot p${me}"></span> ¡Tu turno!`
        : `<span class="dot p${1 - me}"></span> Turno de ${esc(names[1 - me])}…`;
    }

    function tryMove(col) {
      if (over || turn !== me) return;
      if (apply(col, me)) ctx.send({ move: col });
    }

    function apply(col, player) {
      const r = Logic.dropRow(board, col);
      if (r < 0) return false;
      board[r][col] = player;
      const disc = document.createElement('div');
      disc.className = `c4-disc p${player} drop`;
      disc.style.setProperty('--from', `${-(r + 1) * 115}%`);
      cells[r * COLS + col].appendChild(disc);

      const line = Logic.winLine(board, r, col);
      if (line) {
        over = true;
        line.forEach(([rr, cc]) => cells[rr * COLS + cc].firstChild.classList.add('win'));
        session[player]++;
        root.querySelector('#c4s' + player).textContent = session[player];
        info.innerHTML = player === me ? '🎉 ¡Ganaste!' : `😅 Ganó ${esc(names[player])}`;
        ctx.reportResult(player === me ? 'me' : 'opp');
        again.style.display = '';
      } else if (Logic.full(board)) {
        over = true;
        info.textContent = '🤝 Empate';
        ctx.reportResult('draw');
        again.style.display = '';
      } else {
        turn = 1 - turn;
      }
      render();
      return true;
    }

    reset(0);

    return {
      onMessage(d) {
        if (d.rematch) reset(round + 1);
        else if (typeof d.move === 'number' && !over && turn !== me) apply(d.move, 1 - me);
      },
      destroy() { root.innerHTML = ''; }
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  window.Games = window.Games || {};
  window.Games.conecta4 = { id: 'conecta4', name: '4 en línea', emoji: '🔴', create, Logic };
})();
