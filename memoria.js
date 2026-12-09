// Memoria por turnos: dan vuelta dos cartas; si son pareja suman punto y siguen jugando.
// El anfitrión baraja y envía el tablero; después ambos aplican las jugadas igual.
(function () {
  const SYMBOLS = ['🍓','🐶','🌻','🍕','🎈','🐱','🌙','🍩','🦋','🎵','🍉','🐼','⭐','🌈','🍒','🐧','🎁','🌵'];
  const PAIRS = 10; // 20 cartas, grilla de 4x5

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function create(root, ctx) {
    const me = ctx.isHost ? 0 : 1;
    const names = ctx.isHost ? [ctx.me.name, ctx.opp.name] : [ctx.opp.name, ctx.me.name];
    let queue = [], layout = null, round = 0, turn, open, matched, owner, pts, busy, over, wins = [0, 0];

    root.innerHTML = `
      <div class="c4-score"><span><span class="dot p0"></span> ${esc(names[0])}: <b id="mm-p0">0</b></span>
        <span><span class="dot p1"></span> ${esc(names[1])}: <b id="mm-p1">0</b></span></div>
      <div class="c4-info" id="mm-info">Barajando…</div>
      <div class="mm-board" id="mm-board"></div>
      <div class="c4-actions"><button class="btn primary" id="mm-again" style="display:none">Otra partida</button>
      <p class="muted small center" id="mm-wins"></p></div>`;
    const $ = s => root.querySelector(s);

    $('#mm-board').addEventListener('click', e => {
      const el = e.target.closest('.mm-card'); if (!el) return;
      const i = +el.dataset.i;
      if (!canFlip(i, me)) return;
      ctx.send({ flip: i }); flip(i, me);
    });
    $('#mm-again').addEventListener('click', () => { if (ctx.isHost) deal(); else ctx.send({ rematch: true }); });

    function deal() {
      const syms = shuffle(SYMBOLS.slice()).slice(0, PAIRS);
      const lay = shuffle(syms.concat(syms));
      ctx.send({ deal: lay, round: round + 1 });
      start(lay, round + 1);
    }

    function start(lay, r) {
      layout = lay; round = r; turn = (r - 1) % 2; open = []; matched = Array(lay.length).fill(false);
      owner = Array(lay.length).fill(null); pts = [0, 0]; busy = false; over = false; queue = [];
      $('#mm-board').innerHTML = lay.map((s, i) =>
        `<div class="mm-card" data-i="${i}"><div class="mm-inner"><div class="mm-front">💞</div><div class="mm-back">${s}</div></div></div>`).join('');
      $('#mm-again').style.display = 'none';
      render();
    }

    function canFlip(i, p) {
      return layout && !over && !busy && turn === p && !matched[i] && !open.includes(i) && open.length < 2;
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
            open = []; busy = false; turn = 1 - turn; render();
            const q = queue; queue = []; q.forEach(i => flip(i, 1 - me));
          }, 1000);
        }
      }
      render();
    }

    function finish() {
      over = true;
      let res;
      if (pts[0] === pts[1]) res = 'draw'; else res = (pts[0] > pts[1] ? 0 : 1) === me ? 'me' : 'opp';
      if (res !== 'draw') wins[res === 'me' ? me : 1 - me]++;
      ctx.reportResult(res);
      $('#mm-again').style.display = '';
      $('#mm-wins').textContent = `Partidas: ${names[0]} ${wins[0]} – ${wins[1]} ${names[1]}`;
    }

    function cardEl(i) { return $('#mm-board').children[i]; }

    function render() {
      $('#mm-p0').textContent = pts[0]; $('#mm-p1').textContent = pts[1];
      const info = $('#mm-info');
      if (over) {
        info.innerHTML = pts[0] === pts[1] ? '🤝 ¡Empate!' : ((pts[0] > pts[1] ? 0 : 1) === me ? '🎉 ¡Ganaste!' : `😅 Ganó ${esc(names[1 - me])}`);
      } else if (busy) {
        info.textContent = 'No son pareja…';
      } else {
        info.innerHTML = turn === me ? `<span class="dot p${me}"></span> ¡Tu turno! Da vuelta dos cartas`
          : `<span class="dot p${1 - me}"></span> Turno de ${esc(names[1 - me])}…`;
      }
      $('#mm-board').classList.toggle('locked', over || busy || turn !== me);
    }

    if (ctx.isHost) deal();

    return {
      onMessage(d) {
        if (d.deal && !ctx.isHost) start(d.deal, d.round);
        else if (d.rematch && ctx.isHost && over) deal();
        else if (typeof d.flip === 'number') { if (busy) queue.push(d.flip); else flip(d.flip, 1 - me); }
      },
      destroy() { root.innerHTML = ''; }
    };
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

  window.Games = window.Games || {};
  window.Games.memoria = { id: 'memoria', name: 'Memoria', emoji: '🧠', create };
})();
