// Sudoku para dos: resuelven el mismo tablero a la vez. Cada acierto suma 1 punto
// a quien lo puso y cada error resta 1. El anfitrión genera el tablero y valida las jugadas.
(function () {
  const LEVELS = { facil: { name: 'Fácil', holes: 38 }, medio: { name: 'Medio', holes: 48 }, dificil: { name: 'Difícil', holes: 54 } };

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function ok(g, i, v) {
    const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3;
    for (let k = 0; k < 9; k++) {
      if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
      if (g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === v) return false;
    }
    return true;
  }
  function fill(g) {
    const i = g.indexOf(0); if (i < 0) return true;
    for (const v of shuffle([1,2,3,4,5,6,7,8,9])) { if (ok(g, i, v)) { g[i] = v; if (fill(g)) return true; g[i] = 0; } }
    return false;
  }
  function count(g, limit) {
    const i = g.indexOf(0); if (i < 0) return 1;
    let n = 0;
    for (let v = 1; v <= 9 && n < limit; v++) if (ok(g, i, v)) { g[i] = v; n += count(g, limit - n); g[i] = 0; }
    return n;
  }
  const Logic = {
    generate(holes) {
      const sol = Array(81).fill(0); fill(sol);
      const puz = sol.slice(); let removed = 0;
      for (const i of shuffle([...Array(81).keys()])) {
        if (removed >= holes) break;
        const keep = puz[i]; puz[i] = 0;
        if (count(puz.slice(), 2) !== 1) puz[i] = keep; else removed++;
      }
      return { puz, sol };
    }
  };

  function create(root, ctx) {
    const me = ctx.isHost ? 0 : 1;
    const names = ctx.isHost ? [ctx.me.name, ctx.opp.name] : [ctx.opp.name, ctx.me.name];
    let sol = null, grid = null, owner = null, pts = [0, 0], sel = -1, over = true, wins = [0, 0];

    root.innerHTML = `
      <div class="c4-score"><span><span class="dot p0"></span> ${esc(names[0])}: <b id="sd-p0">0</b></span>
        <span><span class="dot p1"></span> ${esc(names[1])}: <b id="sd-p1">0</b></span></div>
      <div class="c4-info" id="sd-info">Generando tablero…</div>
      <div class="sd-board" id="sd-board"></div>
      <div class="sd-pad" id="sd-pad">${[1,2,3,4,5,6,7,8,9].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>
      <div class="sd-levels" id="sd-levels" style="display:none">
        <p class="muted small center">¿Otra partida? Elige dificultad</p>
        <div>${Object.entries(LEVELS).map(([k, l]) => `<button class="btn" data-l="${k}">${l.name}</button>`).join('')}</div>
      </div>
      <p class="muted small center">Acierto: +1 · Error: −1. ¡Resuélvanlo juntos, pero gana quien sume más!</p>
      <p class="muted small center" id="sd-wins"></p>`;
    const $ = s => root.querySelector(s);
    const board = $('#sd-board');
    for (let i = 0; i < 81; i++) {
      const el = document.createElement('div'); el.className = 'sd-cell';
      const r = Math.floor(i / 9), c = i % 9;
      if (c % 3 === 2 && c < 8) el.classList.add('br'); if (r % 3 === 2 && r < 8) el.classList.add('bb');
      el.addEventListener('click', () => { sel = i; render(); });
      board.appendChild(el);
    }
    $('#sd-pad').addEventListener('click', e => { const n = e.target.dataset.n; if (n) input(+n); });
    root.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => {
      if (ctx.isHost) newGame(b.dataset.l); else ctx.send({ rematch: b.dataset.l });
    }));
    const onKey = e => { if (/^[1-9]$/.test(e.key)) input(+e.key); };
    document.addEventListener('keydown', onKey);

    function input(n) {
      if (over || sel < 0 || grid[sel]) return;
      if (ctx.isHost) judge(sel, n, 0); else ctx.send({ fill: [sel, n] });
    }

    // Solo anfitrión
    function newGame(level) {
      const { puz, sol: s } = Logic.generate(LEVELS[level].holes);
      sol = s;
      ctx.send({ start: puz, level });
      start(puz, level);
    }
    function judge(i, v, p) {
      if (over || grid[i]) return;
      if (sol[i] === v) { ctx.send({ set: [i, v, p] }); applySet(i, v, p); }
      else { ctx.send({ wrong: [i, v, p] }); applyWrong(i, v, p); }
    }

    // Ambos
    function start(puz, level) {
      grid = puz.slice(); owner = puz.map(v => (v ? 'g' : null)); pts = [0, 0]; over = false; sel = -1;
      $('#sd-levels').style.display = 'none';
      $('#sd-info').textContent = `Nivel ${LEVELS[level].name}. Toca una casilla y elige un número`;
      render();
    }
    function applySet(i, v, p) {
      grid[i] = v; owner[i] = p; pts[p]++;
      const el = board.children[i]; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 300);
      if (grid.every(Boolean)) finish();
      render();
    }
    function applyWrong(i, v, p) {
      pts[p]--;
      const el = board.children[i];
      el.textContent = v; el.classList.add('bad');
      setTimeout(() => { el.classList.remove('bad'); render(); }, 600);
      if (p === me) $('#sd-info').textContent = `Ups, el ${v} no va ahí (−1)`;
      render(true);
    }
    function finish() {
      over = true;
      const res = pts[0] === pts[1] ? 'draw' : ((pts[0] > pts[1] ? 0 : 1) === me ? 'me' : 'opp');
      if (res !== 'draw') wins[res === 'me' ? me : 1 - me]++;
      $('#sd-info').textContent = res === 'draw' ? '🤝 ¡Lo resolvieron y empataron!' : res === 'me' ? '🎉 ¡Resuelto! Ganaste en puntos' : `🎉 ¡Resuelto! Ganó ${names[1 - me]} en puntos`;
      $('#sd-wins').textContent = `Partidas: ${names[0]} ${wins[0]} – ${wins[1]} ${names[1]}`;
      $('#sd-levels').style.display = '';
      ctx.reportResult(res);
    }
    function render(keepBad) {
      $('#sd-p0').textContent = pts[0]; $('#sd-p1').textContent = pts[1];
      if (!grid) return;
      const sr = Math.floor(sel / 9), sc = sel % 9, sv = sel >= 0 ? grid[sel] : 0;
      for (let i = 0; i < 81; i++) {
        const el = board.children[i];
        if (keepBad && el.classList.contains('bad')) continue;
        const r = Math.floor(i / 9), c = i % 9;
        el.textContent = grid[i] || '';
        el.classList.toggle('given', owner[i] === 'g');
        el.classList.toggle('p0', owner[i] === 0); el.classList.toggle('p1', owner[i] === 1);
        el.classList.toggle('sel', i === sel);
        el.classList.toggle('peer', sel >= 0 && i !== sel && (r === sr || c === sc || (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3))));
        el.classList.toggle('same', sv > 0 && grid[i] === sv && i !== sel);
      }
    }

    if (ctx.isHost) setTimeout(() => newGame('facil'), 30);

    return {
      onMessage(d) {
        if (d.start && !ctx.isHost) start(d.start, d.level);
        else if (d.set) applySet(...d.set);
        else if (d.wrong) applyWrong(...d.wrong);
        else if (d.fill && ctx.isHost) judge(d.fill[0], d.fill[1], 1);
        else if (d.rematch && ctx.isHost && over && LEVELS[d.rematch]) newGame(d.rematch);
      },
      destroy() { document.removeEventListener('keydown', onKey); root.innerHTML = ''; }
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  window.Games = window.Games || {};
  window.Games.sudoku = { id: 'sudoku', name: 'Sudoku para dos', emoji: '🔢', create, Logic };
})();
