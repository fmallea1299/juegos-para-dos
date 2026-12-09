// Cartas de colores: juego de descarte para dos. El anfitrión maneja el mazo (autoridad)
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
    deal(starter) {
      const s = { deck: newDeck(), hands: [[], []], pile: [], color: null, turn: starter, drew: false, winner: null, log: '' };
      for (let i = 0; i < 7; i++) { s.hands[0].push(s.deck.pop()); s.hands[1].push(s.deck.pop()); }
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
      const o = 1 - p;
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
        if (card.v === '+2') { Logic.give(s, o, 2); s.log += ` y ${names[o]} roba 2`; }
        else if (card.v === '+4') { Logic.give(s, o, 4); s.log += ` y ${names[o]} roba 4`; }
        // Con dos jugadores, salto, reversa, +2 y +4 hacen que vuelvas a jugar.
        if (!['skip', 'rev', '+2', '+4'].includes(card.v)) s.turn = o;
        else s.log += ' (vuelve a jugar)';
        return true;
      }
      if (a.type === 'draw') {
        if (s.drew) return false;
        Logic.give(s, p, 1); s.drew = true; s.log = `${names[p]} robó una carta`;
        return true;
      }
      if (a.type === 'pass') {
        if (!s.drew) return false;
        s.drew = false; s.turn = o; s.log = `${names[p]} pasó`;
        return true;
      }
      return false;
    },
    viewFor(s, p) {
      return {
        hand: s.hands[p], opp: s.hands[1 - p].length, top: Logic.top(s), color: s.color,
        myTurn: s.turn === p, drew: s.drew, deck: s.deck.length, log: s.log,
        result: s.winner === null ? null : (s.winner === p ? 'me' : 'opp')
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
    const me = ctx.isHost ? 0 : 1;
    const names = ctx.isHost ? [ctx.me.name, ctx.opp.name] : [ctx.opp.name, ctx.me.name];
    let state = null, round = 0, view = null, reported = false, session = [0, 0];

    root.innerHTML = `
      <div class="c4-score"><span>${esc(ctx.me.name)}: <b id="uc-s-me">0</b></span><span>${esc(ctx.opp.name)}: <b id="uc-s-opp">0</b></span></div>
      <div class="uc-opp" id="uc-opp"></div>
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
    let pendingWild = null;

    // Acciones del jugador local
    function doAction(a) {
      if (ctx.isHost) { if (Logic.act(state, 0, a, names)) broadcast(); }
      else ctx.send({ act: a });
    }
    function broadcast() {
      ctx.send({ view: Logic.viewFor(state, 1) });
      render(Logic.viewFor(state, 0));
    }
    function newRound() {
      round++; reported = false;
      state = Logic.deal(round % 2 === 1 ? 0 : 1);
      broadcast();
    }

    $('#uc-deck').addEventListener('click', () => { if (view && view.myTurn && !view.drew && !view.result) doAction({ type: 'draw' }); });
    $('#uc-pass').addEventListener('click', () => doAction({ type: 'pass' }));
    $('#uc-again').addEventListener('click', () => { if (ctx.isHost) newRound(); else ctx.send({ rematch: true }); $('#uc-again').disabled = true; });
    $('#uc-hand').addEventListener('click', e => {
      const el = e.target.closest('.uc'); if (!el || !view || !view.myTurn || view.result) return;
      const card = view.hand.find(c => c.id === +el.dataset.id);
      if (!card || !playable(card)) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 400); return; }
      if (card.c === 'w') { pendingWild = card.id; $('#uc-picker').style.display = ''; return; }
      doAction({ type: 'play', id: card.id });
    });
    root.querySelectorAll('.uc-pick').forEach(b => b.addEventListener('click', () => {
      $('#uc-picker').style.display = 'none';
      doAction({ type: 'play', id: pendingWild, color: b.dataset.c }); pendingWild = null;
    }));

    function playable(card) { return card.c === 'w' || card.c === view.color || card.v === view.top.v; }

    function render(v) {
      view = v;
      $('#uc-opp').innerHTML = `<div class="muted small">${esc(ctx.opp.name)} tiene ${v.opp} carta${v.opp === 1 ? '' : 's'}${v.opp === 1 ? ' ¡ÚLTIMA!' : ''}</div>` +
        `<div class="uc-fan">${'<div class="uc uc-back mini"></div>'.repeat(Math.min(v.opp, 15))}</div>`;
      $('#uc-top').innerHTML = cardHTML(v.top, 'big');
      $('#uc-color').innerHTML = `<span class="dot-big uc-${v.color}"></span><small>${COLOR_NAME[v.color]}</small>`;
      $('#uc-deckn').textContent = v.deck + ' en el mazo';
      $('#uc-log').textContent = v.log;
      const sorted = v.hand.slice().sort((a, b) => (a.c + a.v).localeCompare(b.c + b.v));
      $('#uc-hand').innerHTML = sorted.map(c => cardHTML(c, v.myTurn && !v.result && playable(c) ? 'ok' : 'dim')).join('');
      $('#uc-deck').classList.toggle('glow', v.myTurn && !v.drew && !v.result);
      $('#uc-pass').style.display = v.myTurn && v.drew && !v.result ? '' : 'none';
      $('#uc-again').style.display = v.result ? '' : 'none';
      $('#uc-again').disabled = false;
      if (v.result) {
        $('#uc-info').textContent = v.result === 'me' ? '🎉 ¡Ganaste!' : `😅 Ganó ${ctx.opp.name}`;
        if (!reported) {
          reported = true; ctx.reportResult(v.result);
          const k = v.result === 'me' ? 'me' : 'opp'; session[k === 'me' ? 0 : 1]++;
          $('#uc-s-me').textContent = session[0]; $('#uc-s-opp').textContent = session[1];
        }
      } else {
        reported = false;
        $('#uc-info').textContent = v.myTurn ? (v.drew ? 'Juega una carta o pasa' : '¡Tu turno! Juega una carta o roba del mazo') : `Turno de ${ctx.opp.name}…`;
      }
    }

    if (ctx.isHost) newRound();

    return {
      onMessage(d) {
        if (ctx.isHost) {
          if (d.act && Logic.act(state, 1, d.act, names)) broadcast();
          else if (d.act) ctx.send({ view: Logic.viewFor(state, 1) }); // acción inválida: reenviar estado
          if (d.rematch && state.winner !== null) newRound();
        } else if (d.view) render(d.view);
      },
      destroy() { root.innerHTML = ''; }
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  window.Games = window.Games || {};
  window.Games.cartas = { id: 'cartas', name: 'Cartas de colores', emoji: '🃏', create, Logic };
})();
