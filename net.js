// Conexión entre navegadores usando PeerJS (WebRTC), en estrella:
// el anfitrión recibe a hasta 3 invitados y reenvía todo. Los invitados solo hablan con el anfitrión.
// Pensado para celulares: si la app pasa a segundo plano o se corta el internet un momento,
// se reconecta sola en vez de cerrar la sala.
(function () {
  const PREFIX = 'juegosparados-v1-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const MAX_CONNS = 4; // 3 invitados + 1 de margen para alguien que vuelve tras un corte
  const JOIN_TIMEOUT = 20000;
  const TRANSIENT = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'];

  function randomCode() {
    let c = '';
    for (let i = 0; i < 4; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return c;
  }

  const Net = {
    peer: null, isHost: false, code: null,
    conns: {},          // anfitrión: id -> conexión de cada invitado
    hostConn: null,     // invitado: conexión con el anfitrión
    handlers: { join: [], data: [], leave: [], open: [], close: [], error: [], status: [] },
    _reconnTimer: null, _joinTimer: null, _tries: 0,

    on(evt, fn) { this.handlers[evt].push(fn); },
    emit(evt, ...a) { this.handlers[evt].forEach(fn => fn(...a)); },

    send(msg) { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); },
    sendTo(id, msg) { const c = this.conns[id]; if (c && c.open) c.send(msg); },
    broadcast(msg) { Object.values(this.conns).forEach(c => c.open && c.send(msg)); },
    // Rechaza a un invitado con un motivo, o lo saca (emite 'leave' para que la app lo quite).
    reject(id, reason) { const c = this.conns[id]; if (!c) return; delete this.conns[id]; try { c.send({ t: 'reject', reason }); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 300); },
    drop(id) { const c = this.conns[id]; if (c) { delete this.conns[id]; try { c.close(); } catch (e) {} this.emit('leave', id); } },

    // Reconexión con el servidor que presenta a los jugadores (no corta las partidas en curso).
    _keepAlive(peer) {
      peer.on('disconnected', () => this._scheduleReconnect(peer));
    },
    _scheduleReconnect(peer) {
      if (peer !== this.peer || peer.destroyed || this._reconnTimer) return;
      if (this.isHost) this.emit('status', 'reconnecting');
      this._reconnTimer = setTimeout(() => {
        this._reconnTimer = null;
        if (peer !== this.peer || peer.destroyed) return;
        if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} setTimeout(() => peer.disconnected && this._scheduleReconnect(peer), 4000); }
      }, 1500);
    },

    host(onReady, tries = 0) {
      this.leave();
      this.isHost = true;
      const code = tries === 'same' ? this.code : randomCode();
      const peer = new Peer(PREFIX + code);
      this.peer = peer;
      this._keepAlive(peer);
      peer.on('open', () => {
        if (this.code === code) { this.emit('status', 'ok'); return; } // reconectado
        this.code = code; onReady(code);
      });
      peer.on('connection', conn => {
        conn.on('open', () => {
          if (Object.keys(this.conns).length >= MAX_CONNS) { conn.send({ t: 'reject', reason: 'full' }); setTimeout(() => conn.close(), 300); return; }
          this.conns[conn.peer] = conn;
          this.emit('join', conn.peer);
        });
        conn.on('data', d => { if (this.conns[conn.peer] === conn) this.emit('data', d, conn.peer); });
        const gone = () => { if (this.conns[conn.peer] === conn) { delete this.conns[conn.peer]; this.emit('leave', conn.peer); } };
        conn.on('close', gone);
        conn.on('error', gone);
      });
      peer.on('error', err => {
        if (err.type === 'unavailable-id' && !this.code && tries < 5) { this.host(onReady, tries + 1); return; }
        if (err.type === 'peer-unavailable') return;
        if (TRANSIENT.includes(err.type) && this.code) { this._scheduleReconnect(peer); return; }
        this.emit('error', err);
      });
    },

    join(code, attempt = 0) {
      this.leave();
      this.isHost = false;
      this.code = code;
      const peer = new Peer();
      this.peer = peer;
      this._keepAlive(peer);
      let opened = false;
      clearTimeout(this._joinTimer);
      this._joinTimer = setTimeout(() => {
        if (!opened && this.peer === peer) { this.leave(); this.emit('error', { type: 'timeout' }); }
      }, JOIN_TIMEOUT);
      peer.on('open', () => {
        if (this.hostConn) return; // reconexión al servidor: la conexión con el anfitrión sigue viva
        const conn = peer.connect(PREFIX + code, { reliable: true });
        this.hostConn = conn;
        conn.on('open', () => { opened = true; clearTimeout(this._joinTimer); this.emit('open'); });
        conn.on('data', d => this.emit('data', d, 'host'));
        const gone = () => { if (this.hostConn === conn) { this.hostConn = null; this.emit('close'); } };
        conn.on('close', gone);
        conn.on('error', gone);
      });
      peer.on('error', err => {
        if (this.peer !== peer) return;
        // La sala puede estar reconectándose (ej: el anfitrión fue a WhatsApp a compartir el link): reintentar.
        if (err.type === 'peer-unavailable' && !opened && attempt < 4) { setTimeout(() => this.peer === peer && this.join(code, attempt + 1), 2500); return; }
        if (TRANSIENT.includes(err.type) && opened) { this._scheduleReconnect(peer); return; }
        if (TRANSIENT.includes(err.type) && !opened && attempt < 2) { setTimeout(() => this.peer === peer && this.join(code, attempt + 1), 2500); return; }
        clearTimeout(this._joinTimer);
        this.emit('error', err);
      });
    },

    myId() { return this.isHost ? 'host' : (this.peer && this.peer.id); },

    leave() {
      clearTimeout(this._reconnTimer); this._reconnTimer = null;
      clearTimeout(this._joinTimer);
      const hc = this.hostConn; this.hostConn = null;
      const cs = this.conns; this.conns = {};
      if (hc) { try { hc.close(); } catch (e) {} }
      Object.values(cs).forEach(c => { try { c.close(); } catch (e) {} });
      const p = this.peer; this.peer = null;
      if (p) { try { p.destroy(); } catch (e) {} }
      this.code = null;
    }
  };

  // Al volver a la app, reconectar de inmediato si se había cortado.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Net.peer && Net.peer.disconnected && !Net.peer.destroyed) {
      try { Net.peer.reconnect(); } catch (e) {}
    }
  });

  window.Net = Net;
})();
