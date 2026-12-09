// Conexión entre navegadores usando PeerJS (WebRTC), en estrella:
// el anfitrión recibe a hasta 3 invitados y reenvía todo. Los invitados solo hablan con el anfitrión.
(function () {
  const PREFIX = 'juegosparados-v1-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const MAX_GUESTS = 3;

  function randomCode() {
    let c = '';
    for (let i = 0; i < 4; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return c;
  }

  const Net = {
    peer: null, isHost: false, code: null,
    conns: {},          // anfitrión: id -> conexión de cada invitado
    hostConn: null,     // invitado: conexión con el anfitrión
    acceptJoins: () => true,
    handlers: { join: [], data: [], leave: [], open: [], close: [], error: [] },

    on(evt, fn) { this.handlers[evt].push(fn); },
    emit(evt, ...a) { this.handlers[evt].forEach(fn => fn(...a)); },

    // Invitado -> anfitrión
    send(msg) { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); },
    // Anfitrión -> un invitado
    sendTo(id, msg) { const c = this.conns[id]; if (c && c.open) c.send(msg); },
    // Anfitrión -> todos los invitados
    broadcast(msg) { Object.values(this.conns).forEach(c => c.open && c.send(msg)); },

    host(onReady, tries = 0) {
      this.leave();
      this.isHost = true;
      const code = randomCode();
      const peer = new Peer(PREFIX + code);
      this.peer = peer;
      peer.on('open', () => { this.code = code; onReady(code); });
      peer.on('connection', conn => {
        conn.on('open', () => {
          const reason = Object.keys(this.conns).length >= MAX_GUESTS ? 'full' : this.acceptJoins();
          if (reason !== true) { conn.send({ t: 'reject', reason }); setTimeout(() => conn.close(), 300); return; }
          this.conns[conn.peer] = conn;
          this.emit('join', conn.peer);
        });
        conn.on('data', d => { if (this.conns[conn.peer]) this.emit('data', d, conn.peer); });
        conn.on('close', () => { if (this.conns[conn.peer]) { delete this.conns[conn.peer]; this.emit('leave', conn.peer); } });
      });
      peer.on('error', err => {
        if (err.type === 'unavailable-id' && tries < 5) { this.host(onReady, tries + 1); return; }
        if (err.type === 'peer-unavailable' || err.type === 'network' && Object.keys(this.conns).length) return;
        this.emit('error', err);
      });
    },

    join(code) {
      this.leave();
      this.isHost = false;
      this.code = code;
      const peer = new Peer();
      this.peer = peer;
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code, { reliable: true });
        this.hostConn = conn;
        conn.on('open', () => this.emit('open'));
        conn.on('data', d => this.emit('data', d, 'host'));
        conn.on('close', () => { if (this.hostConn === conn) { this.hostConn = null; this.emit('close'); } });
      });
      peer.on('error', err => this.emit('error', err));
    },

    myId() { return this.isHost ? 'host' : (this.peer && this.peer.id); },

    leave() {
      const hc = this.hostConn; this.hostConn = null;
      const cs = this.conns; this.conns = {};
      if (hc) { try { hc.close(); } catch (e) {} }
      Object.values(cs).forEach(c => { try { c.close(); } catch (e) {} });
      if (this.peer) { try { this.peer.destroy(); } catch (e) {} }
      this.peer = null; this.code = null;
    }
  };

  window.Net = Net;
})();
