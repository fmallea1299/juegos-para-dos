// Batalla naval (2 jugadores). Cada uno ubica su flota y después se turnan disparando.
// El anfitrión guarda ambas flotas y le manda a cada uno solo lo que puede ver.
(function () {
  const { esc, dot, scoreBar, setScores, register } = Kit;
  const SIZE = 10, SHIPS = [5, 4, 3, 3, 2];
  const NAMES = { 5: 'Portaaviones', 4: 'Acorazado', 3: 'Crucero', 2: 'Lancha' };

  function randomFleet() {
    const taken = new Set(), fleet = [];
    for (const len of SHIPS) {
      for (;;) {
        const h = Math.random() < 0.5, r = Math.floor(Math.random() * (h ? SIZE : SIZE - len + 1)), c = Math.floor(Math.random() * (h ? SIZE - len + 1 : SIZE));
        const cells = Array.from({ length: len }, (_, k) => (h ? r * SIZE + c + k : (r + k) * SIZE + c));
        // sin tocarse (ni en diagonal)
        const near = cells.some(i => { const rr = Math.floor(i / SIZE), cc = i % SIZE;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r2 = rr + dr, c2 = cc + dc; if (r2 >= 0 && r2 < SIZE && c2 >= 0 && c2 < SIZE && taken.has(r2 * SIZE + c2)) return true; } return false; });
        if (near) continue;
        cells.forEach(i => taken.add(i)); fleet.push({ len, cells }); break;
      }
    }
    return fleet;
  }
  function validFleet(f) {
    if (!Array.isArray(f) || f.length !== SHIPS.length) return false;
    const all = new Set();
    return f.every((sh, k) => sh && Array.isArray(sh.cells) && sh.cells.length === SHIPS[k] && sh.cells.every(i => Number.isInteger(i) && i >= 0 && i < 100 && !all.has(i) && all.add(i)));
  }

  function create(root, ctx) {
    const me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let myFleet = randomFleet(), view = null, wins = [0, 0], round = 0, reported = false;
    let H = null; // estado del anfitrión

    root.innerHTML = `${scoreBar(names, 'nw')}<div class="c4-info nv-info"></div>
      <div class="nv-setup">
        <div class="nv-grid nv-mine-setup"></div>
        <div class="uc-actions"><button class="btn nv-shuffle">🔀 Otra posición</button><button class="btn primary nv-ready">¡Listo!</button></div>
      </div>
      <div class="nv-battle" style="display:none">
        <p class="muted small">Mar enemigo: toca para disparar</p>
        <div class="nv-grid nv-enemy"></div>
        <p class="muted small nv-left"></p>
        <p class="muted small">Tu flota</p>
        <div class="nv-grid nv-mine small-grid"></div>
        <div class="c4-actions"><button class="btn primary nv-again" style="display:none">Revancha</button></div>
      </div>`;
    const $ = q => root.querySelector(q);
    const mkGrid = el => { el.innerHTML = '<div class="nv-cell"></div>'.repeat(100); return [...el.children]; };
    const setupCells = mkGrid($('.nv-mine-setup')), enemyCells = mkGrid($('.nv-enemy')), mineCells = mkGrid($('.nv-mine'));
    enemyCells.forEach((el, i) => el.addEventListener('click', () => shoot(i)));

    function drawSetup() {
      const set = new Set(myFleet.flatMap(s => s.cells));
      setupCells.forEach((el, i) => (el.className = 'nv-cell' + (set.has(i) ? ' ship' : '')));
    }
    $('.nv-shuffle').addEventListener('click', () => { myFleet = randomFleet(); drawSetup(); });
    $('.nv-ready').addEventListener('click', () => {
      $('.nv-ready').disabled = true; $('.nv-shuffle').disabled = true;
      $('.nv-info').textContent = 'Esperando que el otro ubique su flota…';
      if (ctx.isHost) hostFleet(0, myFleet); else ctx.send({ fleet: myFleet });
    });
    $('.nv-again').addEventListener('click', () => (ctx.isHost ? hostNew() : ctx.send({ rematch: true })));

    function shoot(i) {
      if (!view || view.phase !== 'battle' || view.turn !== me || view.myShots[i]) return;
      if (ctx.isHost) hostShoot(0, i); else ctx.send({ shoot: i });
    }

    // ---- anfitrión ----
    function hostNew() { round++; H = { fleets: [null, null], shots: [{}, {}], turn: (round - 1) % 2, phase: 'setup', winner: null, last: '' }; push(); }
    function hostFleet(p, f) { if (!H || H.phase !== 'setup' || !validFleet(f)) return; H.fleets[p] = f.map(s => ({ len: s.len, cells: s.cells })); if (H.fleets[0] && H.fleets[1]) H.phase = 'battle'; push(); }
    function hostShoot(p, i) {
      if (!H || H.phase !== 'battle' || H.turn !== p || H.shots[p][i] || !(i >= 0 && i < 100)) return;
      const o = 1 - p, ship = H.fleets[o].find(s => s.cells.includes(i));
      H.shots[p][i] = ship ? 'hit' : 'miss';
      if (ship && ship.cells.every(c => H.shots[p][c])) { ship.sunk = true; H.last = `💥 ${names[p]} hundió el ${NAMES[ship.len]}`; }
      else H.last = ship ? `🔥 ${names[p]} dio en el blanco` : `💧 ${names[p]} disparó al agua`;
      if (H.fleets[o].every(s => s.sunk)) { H.phase = 'over'; H.winner = p; }
      else H.turn = o;
      push();
    }
    function viewFor(p) {
      const o = 1 - p;
      return { round, phase: H.phase, turn: H.turn, winner: H.winner, last: H.last, ready: !!H.fleets[p],
        myFleet: H.fleets[p], incoming: H.shots[o], myShots: H.shots[p],
        sunkEnemy: H.fleets[o] ? H.fleets[o].filter(s => s.sunk || H.phase === 'over').map(s => s.cells) : [],
        left: H.fleets[o] ? H.fleets[o].filter(s => !s.sunk).length : SHIPS.length };
    }
    function push() { ctx.sendTo(1, { view: viewFor(1) }); render(viewFor(0)); }

    // ---- ambos ----
    function render(v) {
      const newRound = !view || v.round !== view.round;
      view = v;
      if (newRound) { reported = false; if (!v.ready) { myFleet = randomFleet(); $('.nv-ready').disabled = false; $('.nv-shuffle').disabled = false; } }
      $('.nv-setup').style.display = v.phase === 'setup' ? '' : 'none';
      $('.nv-battle').style.display = v.phase === 'setup' ? 'none' : '';
      if (v.phase === 'setup') { drawSetup(); if (!v.ready) $('.nv-info').textContent = 'Ubica tu flota y toca ¡Listo!'; return; }
      const sunk = new Set(v.sunkEnemy.flat());
      enemyCells.forEach((el, i) => (el.className = 'nv-cell' + (v.myShots[i] ? ' ' + v.myShots[i] : '') + (sunk.has(i) ? ' sunk' : '') + (v.phase === 'battle' && v.turn === me && !v.myShots[i] ? ' aim' : '')));
      const mine = new Set(v.myFleet.flatMap(s => s.cells));
      mineCells.forEach((el, i) => (el.className = 'nv-cell' + (mine.has(i) ? ' ship' : '') + (v.incoming[i] ? ' ' + v.incoming[i] : '')));
      $('.nv-left').textContent = `Barcos enemigos a flote: ${v.left}`;
      if (v.phase === 'over') {
        $('.nv-info').innerHTML = (v.winner === me ? '🎉 ¡Hundiste toda su flota!' : `${dot(v.winner)} ${esc(names[v.winner])} hundió tu flota`) + `<div class="muted small">${esc(v.last)}</div>`;
        $('.nv-again').style.display = '';
        if (!reported) { reported = true; wins[v.winner]++; setScores(root, 'nw', wins); ctx.reportWinner(v.winner); }
      } else {
        $('.nv-again').style.display = 'none';
        $('.nv-info').innerHTML = (v.turn === me ? `${dot(me)} ¡Tu turno! Dispara` : `${dot(v.turn)} Dispara ${esc(names[v.turn])}…`) + `<div class="muted small">${esc(v.last)}</div>`;
      }
    }

    drawSetup();
    if (ctx.isHost) hostNew();
    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (d.fleet) hostFleet(seat, d.fleet);
          else if (typeof d.shoot === 'number') hostShoot(seat, d.shoot);
          else if (d.rematch && H.phase === 'over') hostNew();
        } else if (d.view) render(d.view);
      },
      destroy() { root.innerHTML = ''; }
    };
  }
  register({ id: 'naval', name: 'Batalla naval', emoji: '🚢', min: 2, max: 2, create });
})();
