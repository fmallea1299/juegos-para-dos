// Memoria por turnos: dan vuelta dos cartas; si son pareja suman punto y siguen jugando.
// El anfitrión baraja y envía el tablero; después ambos aplican las jugadas igual.
(function () {
  const SYMBOLS = ['🍓','🐶','🌻','🍕','🎈','🐱','🌙','🍩','🦋','🎵','🍉','🐼','⭐','🌈','🍒','🐧','🎁','🌵'];
  const pairsFor = n => (n <= 2 ? 10 : 12); // 20 cartas (5 columnas) o 24 (6 columnas)

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let queue = [], layout = null, round = 0, turn, open, matched, owner, pts, busy, over, wins = Array(N).fill(0);

    root.innerHTML = `
      <div class="c4-score">${names.map((n, i) => `<span><span class="dot p${i}"></span> ${esc(n)}: <b id="mm-p${i}">0</b></span>`).join('')}</div>
      <div class="c4-info" id="mm-info">Barajando…</div>
      <div class="mm-board" id="mm-board" style="grid-template-columns: repeat(${N <= 2 ? 5 : 6}, 1fr)"></div>
      <div class="c4-actions"><button class="btn primary" id="mm-again" style="display:none">Otra partida</button>
      <p class="muted small center" id="mm-wins"></p></div>`;
    const $ = s => root.querySelector(s);

    $('#mm-board').addEventListener('click', e => {
      const el = e.target.closest('.mm-card'); if (!el) return;
      const i = +el.dataset.i;
      if (!canFlip(i, me)) return;
      if (ctx.isHost) hostFlip(i, 0); else ctx.send({ flip: i });
    });
    $('#mm-again').addEventListener('click', () => { if (ctx.isHost) deal(); else ctx.send({ rematch: true }); });

    function deal() {
      const syms = shuffle(SYMBOLS.slice()).slice(0, pairsFor(N));
      const lay = shuffle(syms.concat(syms));
      ctx.send({ deal: lay, round: round + 1 });
      start(lay, round + 1);
    }

    function start(lay, r) {
      layout = lay; round = r; turn = (r - 1) % N; open = []; matched = Array(lay.length).fill(false);
      owner = Array(lay.length).fill(null); pts = Array(N).fill(0); winner = null; busy = false; over = false; queue = [];
      $('#mm-board').innerHTML = lay.map((s, i) =>
        `<div class="mm-card" data-i="${i}"><div class="mm-inner"><div class="mm-front">💞</div><div class="mm-back">${s}</div></div></div>`).join('');
      $('#mm-again').style.display = 'none';
      render();
    }

    function canFlip(i, p) {
      return layout && !over && !busy && turn === p && !matched[i] && !open.includes(i) && open.length < 2;
    }

    function hostFlip(i, p) {
      if (!canFlip(i, p)) return;
      ctx.send({ flip: i, seat: p }); flip(i, p);
    }

    function flip(i, p) {
      if (!canFlip(i, p)) return;
      open.push(i);
      cardEl(i).classList.add('up');
      if (open.length === 2) {
        const [a, b] = open;
        if (layout[a] === layout[b]) {
          matched[a] = matched[b] = true; owner[a] = owner[b] = p; pts[p]++;
          cardEl(a).classList.add('match', 'p' + p); cardEl(b).classList.add('match', 'p' + p);
          open = [];
          if (matched.every(Boolean)) finish();
        } else {
          busy = true;
          setTimeout(() => {
            cardEl(a).classList.remove('up'); cardEl(b).classList.remove('up');
            open = []; busy = false; turn = (turn + 1) % N; render();
            const q = queue; queue = []; q.forEach(([i, p]) => flip(i, p));
          }, 1000);
        }
      }
      render();
    }

    function finish() {
      over = true;
      winner = topSeat();
      if (winner !== null) wins[winner]++;
      ctx.reportWinner(winner);
      $('#mm-again').style.display = '';
      $('#mm-wins').textContent = 'Partidas ganadas: ' + names.map((n, i) => `${n} ${wins[i]}`).join(' · ');
    }

    let winner = null;
    function topSeat() {
      const best = Math.max(...pts), top = pts.map((v, i) => (v === best ? i : -1)).filter(i => i >= 0);
      return top.length === 1 ? top[0] : null;
    }

    function cardEl(i) { return $('#mm-board').children[i]; }

    function render() {
      pts.forEach((v, i) => ($('#mm-p' + i).textContent = v));
      const info = $('#mm-info');
      if (over) {
        info.innerHTML = winner === null ? '🤝 ¡Empate!' : winner === me ? '🎉 ¡Ganaste!' : `<span class="dot p${winner}"></span> Ganó ${esc(names[winner])}`;
      } else if (busy) {
        info.textContent = 'No son pareja…';
      } else {
        info.innerHTML = turn === me ? `<span class="dot p${me}"></span> ¡Tu turno! Da vuelta dos cartas`
          : `<span class="dot p${turn}"></span> Turno de ${esc(names[turn])}…`;
      }
      $('#mm-board').classList.toggle('locked', over || busy || turn !== me);
    }

    if (ctx.isHost) deal();

    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (d.rematch && over) deal();
          else if (typeof d.flip === 'number') hostFlip(d.flip, seat);
        } else if (d.deal) start(d.deal, d.round);
        else if (typeof d.flip === 'number') { if (busy) queue.push([d.flip, d.seat]); else flip(d.flip, d.seat); }
      },
      destroy() { root.innerHTML = ''; }
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  window.Games = window.Games || {};
  window.Games.memoria = { id: 'memoria', name: 'Memoria', emoji: '🧠', min: 2, max: 4, create };
})();
