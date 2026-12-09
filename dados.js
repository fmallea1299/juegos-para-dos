// Dados estilo generala (2 a 4). Hasta 3 tiradas por turno; guarda los dados que quieras
// y anota el resultado en una categoría. Al llenar la tabla, gana quien sume más.
(function () {
  const { esc, dot, register, topSeat } = Kit;
  const CATS = [
    { id: '1', name: 'Unos' }, { id: '2', name: 'Doses' }, { id: '3', name: 'Treses' },
    { id: '4', name: 'Cuatros' }, { id: '5', name: 'Cincos' }, { id: '6', name: 'Seises' },
    { id: 'esc', name: 'Escalera' }, { id: 'full', name: 'Full' }, { id: 'poker', name: 'Póker' }, { id: 'gen', name: 'Generala' }
  ];
  const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  function score(cat, dice, first) {
    const cnt = [0, 0, 0, 0, 0, 0, 0]; dice.forEach(d => cnt[d]++);
    const c = Object.values(cnt).slice(1).filter(Boolean).sort((a, b) => b - a);
    if (/^\d$/.test(cat)) return cnt[+cat] * +cat;
    const sorted = dice.slice().sort().join('');
    if (cat === 'esc') return ['12345', '23456', '13456'].includes(sorted) ? (first ? 25 : 20) : 0;
    if (cat === 'full') return c[0] === 3 && c[1] === 2 ? (first ? 35 : 30) : 0;
    if (cat === 'poker') return c[0] >= 4 ? (first ? 45 : 40) : 0;
    if (cat === 'gen') return c[0] === 5 ? (first ? 80 : 50) : 0;
    return 0;
  }
  const total = sheet => Object.values(sheet).reduce((a, v) => a + (v || 0), 0);
  const roll = () => 1 + Math.floor(Math.random() * 6);

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let S = null, held = [false, false, false, false, false], reported = -1;

    root.innerHTML = `<div class="c4-info dz-info"></div>
      <div class="dz-dice"></div>
      <div class="uc-actions"><button class="btn primary dz-roll">🎲 Tirar</button></div>
      <p class="muted small center dz-hint"></p>
      <div class="dz-table-wrap"><table class="dz-table"></table></div>
      <div class="c4-actions"><button class="btn primary dz-again" style="display:none">Otra partida</button></div>`;
    const $ = q => root.querySelector(q);
    $('.dz-roll').addEventListener('click', () => act({ roll: held }));
    $('.dz-again').addEventListener('click', () => (ctx.isHost ? hostNew() : ctx.send({ rematch: true })));
    $('.dz-dice').addEventListener('click', e => {
      const el = e.target.closest('.die'); if (!el || !myTurn() || S.rolls === 0 || S.rolls === 3) return;
      const i = +el.dataset.i; held[i] = !held[i]; render();
    });
    $('.dz-table').addEventListener('click', e => {
      const el = e.target.closest('td.can'); if (!el) return;
      act({ score: el.dataset.cat });
    });

    function myTurn() { return S && !S.over && S.turn === me; }
    function act(a) { if (!myTurn()) return; if (ctx.isHost) hostAct(0, a); else ctx.send(a); }

    // ---- anfitrión ----
    let round = 0;
    function hostNew() { round++; S = { round, dice: [1, 2, 3, 4, 5], rolls: 0, turn: (round - 1) % N, sheets: names.map(() => ({})), over: false, last: '' }; push(); }
    function hostAct(p, a) {
      if (!S || S.over || S.turn !== p) return;
      if (a.roll && S.rolls < 3) {
        const h = Array.isArray(a.roll) && S.rolls > 0 ? a.roll : [];
        S.dice = S.dice.map((d, i) => (h[i] ? d : roll())); S.rolls++; S.last = '';
      } else if (a.score && S.rolls > 0 && CATS.some(c => c.id === a.score) && S.sheets[p][a.score] === undefined) {
        const v = score(a.score, S.dice, S.rolls === 1);
        S.sheets[p][a.score] = v;
        S.last = `${names[p]} anotó ${v} en ${CATS.find(c => c.id === a.score).name}`;
        S.rolls = 0;
        S.turn = (p + 1) % N;
        if (S.sheets.every(sh => Object.keys(sh).length === CATS.length)) S.over = true;
      } else return;
      push();
    }
    function push() { ctx.send({ S }); update(S); }

    // ---- ambos ----
    function update(s) {
      const changedTurn = !S || S.turn !== s.turn || S.rolls > s.rolls || S.round !== s.round;
      S = s; if (changedTurn || s.rolls === 0) held = [false, false, false, false, false];
      render();
    }
    function render() {
      const s = S, mine = myTurn();
      $('.dz-dice').innerHTML = s.dice.map((d, i) => `<div class="die ${held[i] && mine ? 'held' : ''} ${s.rolls === 0 ? 'idle' : ''}" data-i="${i}">${FACES[d]}</div>`).join('');
      $('.dz-roll').style.display = mine && s.rolls < 3 ? '' : 'none';
      $('.dz-roll').textContent = s.rolls === 0 ? '🎲 Tirar' : `🎲 Tirar de nuevo (${3 - s.rolls} restante${3 - s.rolls === 1 ? '' : 's'})`;
      $('.dz-hint').textContent = mine && s.rolls > 0 ? (s.rolls < 3 ? 'Toca los dados que quieres guardar, o anota en tu columna' : 'Anota el resultado en tu columna') : s.last;
      let html = `<tr><th></th>${names.map((n, i) => `<th>${dot(i)}<br>${esc(n)}</th>`).join('')}</tr>`;
      for (const c of CATS) {
        html += `<tr><td class="cat">${c.name}</td>`;
        names.forEach((_, i) => {
          const v = s.sheets[i][c.id];
          if (v !== undefined) html += `<td class="${v === 0 ? 'zero' : ''}">${v}</td>`;
          else if (i === me && mine && s.rolls > 0) html += `<td class="can" data-cat="${c.id}">${score(c.id, s.dice, s.rolls === 1)}</td>`;
          else html += '<td></td>';
        });
        html += '</tr>';
      }
      html += `<tr class="tot"><td class="cat">Total</td>${s.sheets.map(sh => `<td>${total(sh)}</td>`).join('')}</tr>`;
      $('.dz-table').innerHTML = html;
      $('.dz-again').style.display = s.over ? '' : 'none';
      if (s.over) {
        const w = topSeat(s.sheets.map(total));
        $('.dz-info').innerHTML = w === null ? '🤝 ¡Empate!' : w === me ? '🎉 ¡Ganaste!' : `${dot(w)} Ganó ${esc(names[w])}`;
        if (reported !== s.round) { reported = s.round; ctx.reportWinner(w); }
      } else $('.dz-info').innerHTML = mine ? `${dot(me)} ¡Tu turno!` : `${dot(s.turn)} Turno de ${esc(names[s.turn])}…`;
    }

    if (ctx.isHost) hostNew();
    return {
      onMessage(d, seat) {
        if (ctx.isHost) { if (d.rematch && S.over) hostNew(); else hostAct(seat, d); }
        else if (d.S) update(d.S);
      },
      destroy() { root.innerHTML = ''; }
    };
  }
  register({ id: 'dados', name: 'Dados', emoji: '🎲', min: 2, max: 4, create, score });
})();
