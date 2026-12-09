// Serpientes (2 a 4). Cada uno maneja su serpiente: come 🍎 para crecer y no choques
// con los bordes, contigo ni con los demás. El último en pie gana la ronda; gana quien llega a 3.
// Controles: flechas/WASD, deslizar el dedo sobre el tablero o los botones.
(function () {
  const { esc, dot, scoreBar, setScores, topSeat, register } = Kit;
  const G = 24, TICK = 140, TARGET = 3;
  const COLORS = ['#ff5c8a', '#ffd166', '#4cc9f0', '#06d6a0'];
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const STARTS = [[4, 4, 'right'], [G - 5, G - 5, 'left'], [G - 5, 4, 'down'], [4, G - 5, 'up']];

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let S = null, reported = -1;

    root.innerHTML = `${scoreBar(names, 'sn')}<div class="c4-info sn-info"></div>
      <div class="at-wrap"><canvas class="sn-canvas" width="480" height="480"></canvas></div>
      <div class="sn-pad"><span></span><button data-d="up">▲</button><span></span><button data-d="left">◀</button><button data-d="down">▼</button><button data-d="right">▶</button></div>
      <div class="c4-actions"><button class="btn primary sn-again" style="display:none">Otra partida</button></div>`;
    const $ = q => root.querySelector(q), cv = $('.sn-canvas'), g = cv.getContext('2d'), C = cv.width / G;

    function turn(d) { if (ctx.isHost) hostTurn(0, d); else ctx.send({ dir: d }); }
    $('.sn-pad').addEventListener('pointerdown', e => { const d = e.target.dataset && e.target.dataset.d; if (d) { e.preventDefault(); turn(d); } });
    const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    const kd = e => { if (KEYS[e.key]) { e.preventDefault(); turn(KEYS[e.key]); } };
    document.addEventListener('keydown', kd);
    let sw = null;
    cv.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
    cv.addEventListener('pointermove', e => {
      if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) { turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); sw = [e.clientX, e.clientY]; }
    });
    cv.addEventListener('pointerup', () => (sw = null));
    $('.sn-again').addEventListener('click', () => (ctx.isHost ? hostNewGame() : ctx.send({ rematch: true })));

    // ---- anfitrión ----
    let H = null, gameNo = 0, loop = null;
    function hostNewGame() { gameNo++; H = { game: gameNo, round: 0, pts: Array(N).fill(0), over: false }; hostRound(); }
    function hostRound() {
      clearInterval(loop);
      H.round++; H.phase = 'count'; H.countEnd = Date.now() + 3000; H.winner = undefined;
      H.snakes = names.map((_, i) => {
        const [x, y, d] = STARTS[i], [dx, dy] = DIRS[d];
        return { body: [[x, y], [x - dx, y - dy], [x - 2 * dx, y - 2 * dy]], dir: d, queue: [], alive: true, grow: 0 };
      });
      H.food = []; for (let k = 0; k < N + 1; k++) placeFood();
      broadcast();
      loop = setInterval(hostTick, TICK);
    }
    function occupied(x, y) { return H.snakes.some(s => s.body.some(([a, b]) => a === x && b === y)) || H.food.some(([a, b]) => a === x && b === y); }
    function placeFood() { for (let k = 0; k < 200; k++) { const x = Math.floor(Math.random() * G), y = Math.floor(Math.random() * G); if (!occupied(x, y)) { H.food.push([x, y]); return; } } }
    function hostTurn(p, d) {
      if (!H || !DIRS[d] || !H.snakes) return; const s = H.snakes[p]; if (!s || !s.alive) return;
      const lastDir = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
      if (d !== lastDir && d !== OPP[lastDir] && s.queue.length < 2) s.queue.push(d);
    }
    function hostTick() {
      if (H.phase === 'count') { if (Date.now() >= H.countEnd) H.phase = 'play'; broadcast(); return; }
      if (H.phase !== 'play') return;
      const live = H.snakes.filter(s => s.alive);
      const heads = live.map(s => { if (s.queue.length) s.dir = s.queue.shift(); const [dx, dy] = DIRS[s.dir]; return [s.body[0][0] + dx, s.body[0][1] + dy]; });
      // mover
      live.forEach((s, k) => {
        s.body.unshift(heads[k]);
        const fi = H.food.findIndex(([a, b]) => a === heads[k][0] && b === heads[k][1]);
        if (fi >= 0) { H.food.splice(fi, 1); s.grow += 2; placeFood(); }
        if (s.grow > 0) s.grow--; else s.body.pop();
      });
      // choques
      const dead = live.map((s, k) => {
        const [x, y] = heads[k];
        if (x < 0 || y < 0 || x >= G || y >= G) return true;
        return H.snakes.some(o => o.body.some(([a, b], j) => a === x && b === y && !(o === s && j === 0)));
      });
      live.forEach((s, k) => { if (dead[k]) s.alive = false; });
      const alive = H.snakes.map((s, i) => (s.alive ? i : -1)).filter(i => i >= 0);
      if (alive.length <= 1) {
        H.winner = alive.length === 1 ? alive[0] : null;
        if (H.winner !== null) H.pts[H.winner]++;
        H.phase = H.pts.some(p => p >= TARGET) ? 'over' : 'roundEnd';
        H.over = H.phase === 'over';
        clearInterval(loop);
        if (!H.over) setTimeout(() => H && !H.over && H.phase === 'roundEnd' && hostRound(), 2500);
      }
      broadcast();
    }
    function broadcast() {
      const v = { game: H.game, round: H.round, phase: H.phase, pts: H.pts, winner: H.winner, food: H.food, count: Math.max(0, Math.ceil((H.countEnd - Date.now()) / 1000)),
        snakes: H.snakes.map(s => ({ b: s.body, a: s.alive })) };
      ctx.send({ V: v }); onState(v);
    }

    // ---- ambos ----
    function onState(v) {
      S = v; setScores(root, 'sn', v.pts); draw();
      $('.sn-again').style.display = v.phase === 'over' ? '' : 'none';
      const info = $('.sn-info');
      if (v.phase === 'count') info.innerHTML = `${dot(me)} Tu serpiente es la de tu color · Empieza en ${v.count}…`;
      else if (v.phase === 'play') info.innerHTML = v.snakes[me].a ? `Ronda ${v.round} · ¡No choques!` : '💥 Chocaste. Mira cómo termina la ronda…';
      else if (v.phase === 'roundEnd') info.innerHTML = v.winner === null ? '💥 ¡Chocaron todos! Nadie suma' : v.winner === me ? '🏆 ¡Ganaste la ronda!' : `${dot(v.winner)} ${esc(names[v.winner])} ganó la ronda`;
      else {
        const w = topSeat(v.pts);
        info.innerHTML = w === me ? '🎉 ¡Ganaste la partida!' : `${dot(w)} Ganó ${esc(names[w])}`;
        if (reported !== v.game) { reported = v.game; ctx.reportWinner(w); }
      }
    }
    function draw() {
      g.fillStyle = '#16132a'; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#ffffff08'; for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) if ((x + y) % 2) g.fillRect(x * C, y * C, C, C);
      if (!S) return;
      g.font = `${C * 0.9}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
      S.food.forEach(([x, y]) => g.fillText('🍎', x * C + C / 2, y * C + C / 2 + 1));
      S.snakes.forEach((s, i) => {
        g.globalAlpha = s.a ? 1 : 0.3; g.fillStyle = COLORS[i];
        s.b.forEach(([x, y], j) => { const pad = j === 0 ? 0.5 : 2; g.fillRect(x * C + pad, y * C + pad, C - pad * 2, C - pad * 2); });
        if (s.b[0]) { g.fillStyle = '#16132a'; const [x, y] = s.b[0]; g.fillRect(x * C + C * 0.3, y * C + C * 0.3, C * 0.15, C * 0.15); g.fillRect(x * C + C * 0.58, y * C + C * 0.3, C * 0.15, C * 0.15); }
        if (i === me && S.phase === 'count' && s.b[0]) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(s.b[0][0] * C - 3, s.b[0][1] * C - 3, C + 6, C + 6); }
      });
      g.globalAlpha = 1;
    }
    draw();

    if (ctx.isHost) hostNewGame();
    return {
      onMessage(d, seat) { if (ctx.isHost) { if (d.dir) hostTurn(seat, d.dir); else if (d.rematch && H.over) hostNewGame(); } else if (d.V) onState(d.V); },
      destroy() { clearInterval(loop); H = null; document.removeEventListener('keydown', kd); root.innerHTML = ''; }
    };
  }
  register({ id: 'serpientes', name: 'Serpientes', emoji: '🐍', min: 2, max: 4, create });
})();
