// Cartas de colores: juego de descarte para 2 a 4 jugadores. El anfitrión maneja el mazo (autoridad)
// y le manda a cada jugador solo lo que puede ver.
(function () {
  const COLORS = ['r', 'y', 'g', 'b'];
  const COLOR_NAME = { r: 'Rojo', y: 'Amarillo', g: 'Verde', b: 'Azul' };
  const LABEL = { skip: '⊘', rev: '⇄', '+2': '+2', wild: '★', '+4': '+4' };

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function newDeck() {
    const d = []; let id = 0;
    for (const c of COLORS) {
      d.push({ c, v: '0', id: id++ });
      for (const v of ['1','2','3','4','5','6','7','8','9','skip','rev','+2'])
        for (let k = 0; k < 2; k++) d.push({ c, v, id: id++ });
    }
    for (let k = 0; k < 4; k++) { d.push({ c: 'w', v: 'wild', id: id++ }); d.push({ c: 'w', v: '+4', id: id++ }); }
    return shuffle(d);
  }

  // ---------- Lógica (solo la ejecuta el anfitrión) ----------
  const Logic = {
    deal(n, starter) {
      const s = { n, deck: newDeck(), hands: Array.from({ length: n }, () => []), pile: [], color: null, turn: starter, dir: 1, drew: false, winner: null, log: '' };
      for (let i = 0; i < 7; i++) for (const h of s.hands) h.push(s.deck.pop());
      let top; // la primera carta del montón debe ser un número
      do { top = s.deck.pop(); if (!/^\d$/.test(top.v)) s.deck.unshift(top); } while (!/^\d$/.test(top.v));
      s.pile.push(top); s.color = top.c;
      return s;
    },
    top(s) { return s.pile[s.pile.length - 1]; },
    canPlay(s, card) {
      const t = Logic.top(s);
      return card.c === 'w' || card.c === s.color || card.v === t.v;
    },
    drawOne(s) {
      if (!s.deck.length) { // rebarajar el montón menos la carta de arriba
        const top = s.pile.pop(); s.deck = shuffle(s.pile); s.pile = [top];
        if (!s.deck.length) return null;
      }
      return s.deck.pop();
    },
    give(s, p, n) { for (let i = 0; i < n; i++) { const c = Logic.drawOne(s); if (c) s.hands[p].push(c); } },
    // Devuelve true si la acción fue válida.
    act(s, p, a, names) {
      if (s.winner !== null || s.turn !== p) return false;
      const next = k => (((p + s.dir * k) % s.n) + s.n) % s.n;
      if (a.type === 'play') {
        const idx = s.hands[p].findIndex(c => c.id === a.id);
        if (idx < 0) return false;
        const card = s.hands[p][idx];
        if (!Logic.canPlay(s, card)) return false;
        if (card.c === 'w' && !COLORS.includes(a.color)) return false;
        s.hands[p].splice(idx, 1); s.pile.push(card);
        s.color = card.c === 'w' ? a.color : card.c;
        s.drew = false;
        s.log = `${names[p]} jugó ${describe(card, s.color)}`;
        if (!s.hands[p].length) { s.winner = p; s.log = `¡${names[p]} se quedó sin cartas!`; return true; }
        if (card.v === 'rev') {
          s.dir = -s.dir;
          if (s.n === 2) { s.log += ' (vuelve a jugar)'; return true; } // con 2, reversa = salto
          s.turn = (((p + s.dir) % s.n) + s.n) % s.n; s.log += ' (cambia el sentido)'; return true;
        }
        const o = next(1);
        if (card.v === '+2' || card.v === '+4') {
          const k = card.v === '+2' ? 2 : 4;
          Logic.give(s, o, k); s.log += ` y ${names[o]} roba ${k} y pierde el turno`;
          s.turn = next(2);
        } else if (card.v === 'skip') { s.log += ` y ${names[o]} pierde el turno`; s.turn = next(2); }
        else s.turn = o;
        return true;
      }
      if (a.type === 'draw') {
        if (s.drew) return false;
        Logic.give(s, p, 1); s.drew = true; s.log = `${names[p]} robó una carta`;
        return true;
      }
      if (a.type === 'pass') {
        if (!s.drew) return false;
        s.drew = false; s.turn = next(1); s.log = `${names[p]} pasó`;
        return true;
      }
      return false;
    },
    viewFor(s, p) {
      return {
        hand: s.hands[p], counts: s.hands.map(h => h.length), top: Logic.top(s), color: s.color,
        turn: s.turn, dir: s.dir, drew: s.drew, deck: s.deck.length, log: s.log, winner: s.winner
      };
    }
  };

  function describe(card, color) {
    if (card.c === 'w') return `${card.v === '+4' ? '+4' : 'comodín'} (${COLOR_NAME[color]})`;
    const v = { skip: 'salto', rev: 'reversa' }[card.v] || card.v;
    return `${v} ${COLOR_NAME[card.c]}`;
  }

  function cardHTML(card, extra = '') {
    const lab = LABEL[card.v] || card.v;
    return `<div class="uc uc-${card.c} ${extra}" data-id="${card.id}"><span class="uc-corner">${lab}</span><span class="uc-mid">${lab}</span></div>`;
  }

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let state = null, round = 0, view = null, reported = false, wins = Array(N).fill(0), pendingWild = null;

    root.innerHTML = `
      <div class="c4-score">${names.map((n, i) => `<span><span class="dot p${i}"></span> ${esc(n)}: <b class="ucw${i}">0</b></span>`).join('')}</div>
      <div class="uc-opps" id="uc-opps"></div>
      <div class="uc-table">
        <div class="uc-deck" id="uc-deck"><div class="uc uc-back"><span class="uc-mid">🂠</span></div><small id="uc-deckn"></small></div>
        <div id="uc-top"></div>
        <div class="uc-color" id="uc-color"></div>
      </div>
      <div class="c4-info" id="uc-info">Repartiendo…</div>
      <div class="uc-log muted small" id="uc-log"></div>
      <div class="uc-hand" id="uc-hand"></div>
      <div class="uc-actions">
        <button class="btn" id="uc-pass" style="display:none">Pasar</button>
        <button class="btn primary" id="uc-again" style="display:none">Otra partida</button>
      </div>
      <div class="uc-picker" id="uc-picker" style="display:none">
        <p>Elige el color</p>
        <div>${COLORS.map(c => `<button class="uc-pick uc-${c}" data-c="${c}">${COLOR_NAME[c]}</button>`).join('')}</div>
      </div>`;
    const $ = s => root.querySelector(s);

    function doAction(a) {
      if (ctx.isHost) { if (Logic.act(state, 0, a, names)) broadcast(); }
      else ctx.send({ act: a });
    }
    function broadcast() {
      for (let i = 1; i < N; i++) ctx.sendTo(i, { view: Logic.viewFor(state, i) });
      render(Logic.viewFor(state, 0));
    }
    function newRound() { round++; state = Logic.deal(N, (round - 1) % N); broadcast(); }

    $('#uc-deck').addEventListener('click', () => { if (myTurn() && !view.drew) doAction({ type: 'draw' }); });
    $('#uc-pass').addEventListener('click', () => doAction({ type: 'pass' }));
    $('#uc-again').addEventListener('click', () => { if (ctx.isHost) newRound(); else ctx.send({ rematch: true }); $('#uc-again').disabled = true; });
    $('#uc-hand').addEventListener('click', e => {
      const el = e.target.closest('.uc'); if (!el || !myTurn()) return;
      const card = view.hand.find(c => c.id === +el.dataset.id);
      if (!card || !playable(card)) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 400); return; }
      if (card.c === 'w') { pendingWild = card.id; $('#uc-picker').style.display = ''; return; }
      doAction({ type: 'play', id: card.id });
    });
    root.querySelectorAll('.uc-pick').forEach(b => b.addEventListener('click', () => {
      $('#uc-picker').style.display = 'none';
      doAction({ type: 'play', id: pendingWild, color: b.dataset.c }); pendingWild = null;
    }));

    function myTurn() { return view && view.winner === null && view.turn === me; }
    function playable(card) { return card.c === 'w' || card.c === view.color || card.v === view.top.v; }

    function render(v) {
      view = v;
      // Rivales en orden de turno a partir de mí
      const order = []; for (let k = 1; k < N; k++) order.push((me + k) % N);
      $('#uc-opps').innerHTML = order.map(i => `
        <div class="uc-opp ${v.turn === i && v.winner === null ? 'turn' : ''}">
          <div class="small"><span class="dot p${i}"></span> ${esc(names[i])} · ${v.counts[i]}${v.counts[i] === 1 ? ' ¡ÚLTIMA!' : ''}</div>
          <div class="uc-fan">${'<div class="uc uc-back mini"></div>'.repeat(Math.min(v.counts[i], 12))}</div>
        </div>`).join('');
      $('#uc-top').innerHTML = cardHTML(v.top, 'big');
      $('#uc-color').innerHTML = `<span class="dot-big uc-${v.color}"></span><small>${COLOR_NAME[v.color]}</small>${N > 2 ? `<small>${v.dir === 1 ? '↻' : '↺'} sentido</small>` : ''}`;
      $('#uc-deckn').textContent = v.deck + ' en el mazo';
      $('#uc-log').textContent = v.log;
      const sorted = v.hand.slice().sort((a, b) => (a.c + a.v).localeCompare(b.c + b.v));
      $('#uc-hand').innerHTML = sorted.map(c => cardHTML(c, myTurn() && playable(c) ? 'ok' : 'dim')).join('');
      $('#uc-deck').classList.toggle('glow', myTurn() && !v.drew);
      $('#uc-pass').style.display = myTurn() && v.drew ? '' : 'none';
      $('#uc-again').style.display = v.winner !== null ? '' : 'none';
      $('#uc-again').disabled = false;
      if (v.winner !== null) {
        $('#uc-info').innerHTML = v.winner === me ? '🎉 ¡Ganaste!' : `<span class="dot p${v.winner}"></span> Ganó ${esc(names[v.winner])}`;
        if (!reported) {
          reported = true; ctx.reportWinner(v.winner);
          wins[v.winner]++; $('.ucw' + v.winner).textContent = wins[v.winner];
        }
      } else {
        reported = false;
        $('#uc-info').innerHTML = myTurn() ? (v.drew ? 'Juega una carta o pasa' : '¡Tu turno! Juega una carta o roba del mazo')
          : `<span class="dot p${v.turn}"></span> Turno de ${esc(names[v.turn])}…`;
      }
    }

    if (ctx.isHost) newRound();

    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (d.act) {
            if (Logic.act(state, seat, d.act, names)) broadcast();
            else ctx.sendTo(seat, { view: Logic.viewFor(state, seat) }); // jugada inválida: reenviar estado
          }
          if (d.rematch && state.winner !== null) newRound();
        } else if (d.view) render(d.view);
      },
      destroy() { root.innerHTML = ''; }
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  window.Games = window.Games || {};
  window.Games.cartas = { id: 'cartas', name: 'Cartas de colores', emoji: '🃏', min: 2, max: 4, create, Logic };
})();
