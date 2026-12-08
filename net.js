// Conexión directa entre dos navegadores usando PeerJS (WebRTC).
// El anfitrión registra un id fijo derivado del código de sala; el invitado se conecta a ese id.
(function () {
  const PREFIX = 'juegosparados-v1-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O para evitar confusiones

  function randomCode() {
    let c = '';
    for (let i = 0; i < 4; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return c;
  }

  const Net = {
    peer: null,
    conn: null,
    isHost: false,
    code: null,
    handlers: { open: [], data: [], close: [], error: [] },

    on(evt, fn) { this.handlers[evt].push(fn); },
    emit(evt, arg) { this.handlers[evt].forEach(fn => fn(arg)); },

    send(msg) {
      if (this.conn && this.conn.open) this.conn.send(msg);
    },

    _wireConn(conn) {
      this.conn = conn;
      conn.on('open', () => this.emit('open'));
      conn.on('data', d => this.emit('data', d));
      conn.on('close', () => { this.conn = null; this.emit('close'); });
      conn.on('error', e => this.emit('error', e));
    },

    // Crea una sala. onReady(code) se llama cuando el código está registrado.
    host(onReady, tries = 0) {
      this.leave();
      this.isHost = true;
      const code = randomCode();
      const peer = new Peer(PREFIX + code);
      this.peer = peer;
      peer.on('open', () => { this.code = code; onReady(code); });
      peer.on('connection', conn => {
        if (this.conn && this.conn.open) { conn.on('open', () => conn.close()); return; } // sala llena
        this._wireConn(conn);
      });
      peer.on('error', err => {
        if (err.type === 'unavailable-id' && tries < 5) { this.host(onReady, tries + 1); return; }
        this.emit('error', err);
      });
    },

    // Se une a la sala con el código dado.
    join(code) {
      this.leave();
      this.isHost = false;
      this.code = code;
      const peer = new Peer();
      this.peer = peer;
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code, { reliable: true });
        this._wireConn(conn);
      });
      peer.on('error', err => this.emit('error', err));
    },

    leave() {
      if (this.conn) { try { this.conn.close(); } catch (e) {} }
      if (this.peer) { try { this.peer.destroy(); } catch (e) {} }
      this.conn = null; this.peer = null; this.code = null;
    }
  };

  window.Net = Net;
})();
