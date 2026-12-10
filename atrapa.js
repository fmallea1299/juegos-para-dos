// Atrapa estrellas (2 a 4). Mueve tu canasta (arrastrando el dedo o con las flechas)
// para atrapar lo que cae: ⭐ +1, 🌟 +3, 💣 −2. Dura 45 segundos.
// El anfitrión simula la caída; cada uno mueve su canasta en su pantalla.
(function () {
  const { esc, dot, scoreBar, setScores, topSeat, register } = Kit;
  const W = 300, Hh = 400, BW = 46, BY = 372, TICK = 50, DURATION = 45000;
  const TYPES = { s: { e: '⭐', v: 1 }, g: { e: '🌟', v: 3 }, b: { e: '💣', v: -2 } };
  const COLORS = ['#ff5c8a', '#ffd166', '#4cc9f0', '#06d6a0'];

  function create(root, ctx) {
    const N = ctx.players.length, me = ctx.mySeat, names = ctx.players.map(p => p.name);
    let S = null, stamp = 0, myX = W / 2, reported = -1, raf = 0, lastSent = 0;

    root.innerHTML = `${scoreBar(names, 'aw')}<div class="c4-info at-info"></div>
      <div class="at-wrap"><canvas class="at-canvas" width="${W * 2}" height="${Hh * 2}"></canvas></div>
      <div class="c4-actions"><button class="btn primary at-again" style="display:none">Otra partida</button></div>`;
    const $ = q => root.querySelector(q), cv = $('.at-canvas'), g = cv.getContext('2d');
    g.scale(2, 2); g.textAlign = 'center'; g.textBaseline = 'middle';

    const setX = x => { myX = Math.max(BW / 2, Math.min(W - BW / 2, x)); };
    const fromEvent = e => { const r = cv.getBoundingClientRect(); setX((e.clientX - r.left) / r.width * W); };
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} fromEvent(e); });
    cv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') fromEvent(e); });
    const keys = {};
    const kd = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { keys[e.key] = e.type === 'keydown'; e.preventDefault(); } };
    document.addEventListener('keydown', kd); document.addEventListener('keyup', kd);
    $('.at-again').addEventListener('click', () => (ctx.isHost ? hostNew() : ctx.send({ rematch: true })));

    // ---- anfitrión ----
    let H = null, gameNo = 0, simInt = null, nextId = 1;
    function hostNew() {
      gameNo++; clearInterval(simInt);
      H = { game: gameNo, items: [], bx: Array(N).fill(W / 2), pts: Array(N).fill(0), start: Date.now() + 3000, over: false, pops: [] };
      simInt = setInterval(hostTick, TICK);
    }
    function hostTick() {
      const now = Date.now(); H.bx[0] = myX;
      const elapsed = now - H.start;
      if (elapsed >= 0 && elapsed < DURATION) {
        const rate = 0.07 + 0.08 * (elapsed / DURATION) * (0.6 + N * 0.2);
        if (Math.random() < rate) {
          const r = Math.random(), type = r < 0.15 ? 'g' : r < 0.37 ? 'b' : 's';
          H.items.push({ id: nextId++, x: 15 + Math.random() * (W - 30), y: -15, vy: (90 + Math.random() * 80 + elapsed / DURATION * 90) / 1000, t: type });
        }
      }
      for (const it of H.items) {
        it.y += it.vy * TICK;
        // El anfitrión revisa su propia canasta; los demás avisan desde su teléfono lo que atrapan
        // (así se siente justo aunque la conexión tenga algo de demora).
        if (!it.gone && it.y >= BY - 12 && it.y <= BY + 10 && Math.abs(myX - it.x) < BW / 2 + 8) hostCatch(0, it);
      }
      H.items = H.items.filter(it => !it.gone && it.y < Hh + 20);
      if (elapsed >= DURATION && !H.over) { H.over = true; clearInterval(simInt); }
      const msg = { S: { game: H.game, items: H.items.map(it => [it.id, Math.round(it.x), Math.round(it.y), it.vy, it.t]), bx: H.bx.map(Math.round), pts: H.pts, left: H.start + DURATION - now, over: H.over, pops: H.pops } };
      ctx.send(msg); onState(msg.S); H.pops = [];
    }

    function hostCatch(p, it) { it.gone = true; H.pts[p] += TYPES[it.t].v; H.pops.push([it.x, BY - 20, TYPES[it.t].v]); }

    // ---- ambos ----
    let pops = [], claimed = new Set();
    function onState(s) {
      S = s; stamp = performance.now();
      setScores(root, 'aw', s.pts);
      s.pops.forEach(p => pops.push({ x: p[0], y: p[1], v: p[2], t: performance.now() }));
      $('.at-again').style.display = s.over ? '' : 'none';
      if (s.over) {
        const w = topSeat(s.pts);
        $('.at-info').innerHTML = w === null ? '🤝 ¡Empate!' : w === me ? '🎉 ¡Ganaste!' : `${dot(w)} Ganó ${esc(names[w])}`;
        if (reported !== s.game) { reported = s.game; ctx.reportWinner(w); }
      } else $('.at-info').innerHTML = s.left > DURATION ? `Prepárate… ${Math.ceil((s.left - DURATION) / 1000)}` : `⏱ ${Math.ceil(s.left / 1000)} s`;
    }
    function frame() {
      raf = requestAnimationFrame(frame);
      if (keys.ArrowLeft) setX(myX - 5); if (keys.ArrowRight) setX(myX + 5);
      if (!ctx.isHost && performance.now() - lastSent > 50) { lastSent = performance.now(); ctx.send({ x: Math.round(myX) }); }
      g.fillStyle = '#16132a'; g.fillRect(0, 0, W, Hh);
      g.fillStyle = '#ffffff10'; for (let i = 0; i < 30; i++) g.fillRect((i * 97) % W, (i * 53) % Hh, 2, 2);
      if (!S) return;
      const dt = performance.now() - stamp;
      g.font = '22px system-ui';
      for (const [id, x, y, vy, t] of S.items) {
        if (claimed.has(id)) continue;
        const yy = y + vy * Math.min(dt, 150);
        if (!ctx.isHost && !S.over && yy >= BY - 12 && yy <= BY + 10 && Math.abs(myX - x) < BW / 2 + 8) { claimed.add(id); ctx.send({ c: id }); continue; }
        g.fillText(TYPES[t].e, x, yy);
      }
      S.bx.forEach((x, i) => { if (i !== me) basket(i === me ? myX : x, i, 0.55); });
      basket(myX, me, 1);
      const now = performance.now(); g.font = 'bold 16px system-ui';
      pops = pops.filter(p => now - p.t < 700);
      pops.forEach(p => { g.globalAlpha = 1 - (now - p.t) / 700; g.fillStyle = p.v > 0 ? '#06d6a0' : '#ef476f'; g.fillText((p.v > 0 ? '+' : '') + p.v, p.x, p.y - (now - p.t) / 20); });
      g.globalAlpha = 1;
    }
    function basket(x, i, alpha) {
      g.globalAlpha = alpha; g.fillStyle = COLORS[i];
      g.beginPath(); g.moveTo(x - BW / 2, BY - 8); g.lineTo(x + BW / 2, BY - 8); g.lineTo(x + BW / 2 - 7, BY + 12); g.lineTo(x - BW / 2 + 7, BY + 12); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 10px system-ui'; g.fillText(names[i].slice(0, 6), x, BY + 2); g.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);

    if (ctx.isHost) hostNew();
    return {
      onMessage(d, seat) {
        if (ctx.isHost) {
          if (typeof d.x === 'number' && H) H.bx[seat] = Math.max(0, Math.min(W, d.x));
          else if (typeof d.c === 'number' && H && !H.over) { const it = H.items.find(i => i.id === d.c); if (it && !it.gone && it.y >= BY - 60) hostCatch(seat, it); }
          else if (d.rematch && H.over) hostNew();
        }
        else if (d.S) onState(d.S);
      },
      destroy() { cancelAnimationFrame(raf); clearInterval(simInt); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', kd); root.innerHTML = ''; }
    };
  }
  register({ id: 'atrapa', name: 'Atrapa estrellas', emoji: '⭐', min: 2, max: 4, create });
})();
