// Utilidades compartidas por los juegos.
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dot = i => `<span class="dot p${i}"></span>`;
  // Barra de puntaje: un contador por jugador con su color.
  const scoreBar = (names, key) => `<div class="c4-score">${names.map((n, i) => `<span>${dot(i)} ${esc(n)}: <b class="${key}${i}">0</b></span>`).join('')}</div>`;
  const setScores = (root, key, arr) => arr.forEach((v, i) => { const el = root.querySelector('.' + key + i); if (el) el.textContent = v; });
  // Ganador único con más puntos, o null si hay empate.
  const topSeat = pts => { const best = Math.max(...pts), t = pts.map((v, i) => (v === best ? i : -1)).filter(i => i >= 0); return t.length === 1 ? t[0] : null; };
  const register = g => { window.Games = window.Games || {}; window.Games[g.id] = g; };
  window.Kit = { esc, shuffle, dot, scoreBar, setScores, topSeat, register };
})();
