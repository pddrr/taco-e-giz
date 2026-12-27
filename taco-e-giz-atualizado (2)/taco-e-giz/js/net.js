'use strict';
/*
  Salas online via WebRTC (PeerJS), em estrela: o anfitrião aceita até 3 convidados
  e repassa as mensagens. Todos simulam cada tacada (física determinística) e,
  ao fim, o anfitrião envia o estado oficial.
*/
const Net = (() => {
  const PREFIX = 'tacoegiz-v2-';
  const MAX_GUESTS = 3;
  let peer = null, hostConn = null, conns = [];
  const h = { msg: null, close: null, join: null, leave: null };

  const available = () => typeof Peer !== 'undefined' && 'RTCPeerConnection' in window;
  const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

  function errText(e) {
    const t = e && e.type;
    if (t === 'peer-unavailable') return 'Sala não encontrada. Confira o código.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Sem conexão com o servidor de salas. Verifique a internet.';
    if (t === 'browser-incompatible') return 'Este navegador não suporta WebRTC.';
    return 'Erro de conexão' + (t ? ` (${t})` : '') + '.';
  }

  function host({ onCode, onError }, tries = 0) {
    close();
    const id = code();
    peer = new Peer(PREFIX + id.toLowerCase(), { debug: 0 });
    peer.on('open', () => onCode(id));
    peer.on('connection', c => {
      c.on('open', () => {
        if (conns.length >= MAX_GUESTS || (h.accept && !h.accept())) { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); return; }
        conns.push(c);
        c.on('data', d => h.msg && h.msg(d, c));
        c.on('close', () => { const i = conns.indexOf(c); if (i >= 0) { conns.splice(i, 1); h.leave && h.leave(c); } });
        c.on('error', () => {});
        h.join && h.join(c);
      });
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && tries < 4) return host({ onCode, onError }, tries + 1);
      if (e.type === 'peer-unavailable') return;
      onError(errText(e));
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
  }

  function join(id, { onOpen, onError }) {
    close();
    peer = new Peer({ debug: 0 });
    let opened = false;
    const timer = setTimeout(() => { if (!opened) onError('Não foi possível conectar à sala (tempo esgotado).'); }, 15000);
    peer.on('open', () => {
      const c = peer.connect(PREFIX + id.trim().toLowerCase(), { reliable: true });
      hostConn = c;
      c.on('data', d => h.msg && h.msg(d, null));
      c.on('close', () => { if (hostConn === c) { hostConn = null; h.close && h.close(); } });
      c.on('error', () => {});
      c.on('open', () => { opened = true; clearTimeout(timer); onOpen(); });
    });
    peer.on('error', e => { clearTimeout(timer); onError(errText(e)); });
  }

  const send = m => { if (hostConn && hostConn.open) hostConn.send(m); };        // convidado → anfitrião
  const sendTo = (c, m) => { if (c && c.open) c.send(m); };
  const broadcast = (m, except) => conns.forEach(c => { if (c !== except && c.open) c.send(m); });
  function close() {
    const old = peer;
    hostConn = null; conns = []; peer = null;
    try { old && old.destroy(); } catch (e) {}
  }
  return { available, host, join, send, sendTo, broadcast, close, on: (k, f) => { h[k] = f; }, get guests() { return conns.slice(); } };
})();
