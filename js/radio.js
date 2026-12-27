'use strict';
/*
  Rádio do bar (YouTube). Qualquer jogador cola o link de uma música ou playlist; na sala
  online toca para todos, sincronizado pelo anfitrião, mostrando quem colocou. Links novos
  entram na fila. Volume é individual.
  O player oficial do YouTube precisa que a página seja aberta por http(s):// — por isso o
  jogo vem com Jogar.bat (servidor local).
*/
const Radio = (() => {
  const $ = id => document.getElementById(id);
  let cfg = { auth: () => true, publish: () => {}, request: () => {}, sys: () => {}, name: () => 'Você' };
  let st = { cur: null, queue: [], playing: false, pos: 0, idx: 0 };
  let player = null, ready = false, apiState = 0, waiting = [], loadedKey = null, title = '', blockedT = 0;
  let vol = 60;
  try { vol = +JSON.parse(localStorage.getItem('tacoegiz-radio') || '{}').vol || 60; } catch (e) {}
  const fileMode = location.protocol === 'file:';

  function parse(url) {
    url = String(url || '').trim();
    if (!url) return null;
    const list = (url.match(/[?&]list=([\w-]{10,})/) || [])[1] || null;
    const v = (url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1] || (/^[\w-]{11}$/.test(url) ? url : null);
    if (!v && !list) return null;
    return { v, list };
  }
  const validItem = it => it && (it.v == null || /^[\w-]{11}$/.test(it.v)) && (it.list == null || /^[\w-]{10,64}$/.test(it.list)) && (it.v || it.list);

  // ---------- player do YouTube ----------
  function loadApi(cb) {
    if (window.YT && YT.Player) return cb();
    waiting.push(cb);
    if (apiState) return;
    apiState = 1;
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); apiState = 2; const w = waiting; waiting = []; w.forEach(f => f()); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiState = 0; msg('Não foi possível carregar o YouTube. Verifique a internet.'); };
    document.head.appendChild(s);
  }
  let onReadyCbs = [];
  function ensurePlayer(cb) {
    if (player && ready) return cb();
    onReadyCbs.push(cb);
    if (player) return;
    loadApi(() => {
      if (player) return;
      const vars = { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 };
      if (/^https?:/.test(location.protocol)) vars.origin = location.origin;
      player = new YT.Player('ytBox', {
        width: 200, height: 200, playerVars: vars,
        events: {
          onReady: () => { ready = true; player.setVolume(vol); const c = onReadyCbs; onReadyCbs = []; c.forEach(f => f()); },
          onStateChange, onError,
        },
      });
    });
  }
  function onStateChange(e) {
    if (e.data === 1) {
      $('rmPlay').hidden = true;
      try { title = player.getVideoData().title || title; } catch (er) {}
      if (cfg.auth() && st.cur) { st.cur.title = title; try { if (st.cur.list) st.idx = player.getPlaylistIndex(); } catch (er) {} publish(); }
      ui();
    } else if (e.data === 0 && cfg.auth() && st.cur) {
      if (st.cur.list) {
        let last = true;
        try { const pl = player.getPlaylist() || []; last = player.getPlaylistIndex() >= pl.length - 1; } catch (er) {}
        if (!last) return;
      }
      next();
    }
  }
  function onError(e) {
    const c = e && e.data;
    if (c === 153 || (fileMode && (c === 150 || c === 101 || c === 5))) msg('O YouTube não toca com o jogo aberto direto do arquivo. Feche e abra pelo Jogar.bat.');
    else if (c === 101 || c === 150) msg('Esse vídeo não permite tocar fora do YouTube. Pulando…');
    else if (c === 100) msg('Vídeo não encontrado ou privado. Pulando…');
    else msg('Erro ao tocar esse link. Pulando…');
    if (cfg.auth() && st.cur && !(fileMode && c !== 100)) setTimeout(() => { if (st.cur) skip(); }, 2500);
  }

  // faz o player refletir o estado compartilhado
  function syncPlayer() {
    ui();
    if (!st.cur) { if (player && ready) try { player.stopVideo(); } catch (e) {} loadedKey = null; return; }
    ensurePlayer(() => {
      const c = st.cur; if (!c) return;
      try {
        if (loadedKey !== c.n) {
          loadedKey = c.n; title = c.title || '';
          if (c.list) player.loadPlaylist({ list: c.list, listType: 'playlist', index: st.idx || 0, startSeconds: st.pos || 0 });
          else player.loadVideoById({ videoId: c.v, startSeconds: st.pos || 0 });
          clearTimeout(blockedT);
          blockedT = setTimeout(checkBlocked, 3000);
          if (!st.playing) setTimeout(() => { try { player.pauseVideo(); } catch (e) {} }, 900);
        } else {
          if (c.list && st.idx >= 0 && player.getPlaylistIndex() !== st.idx) player.playVideoAt(st.idx);
          const p = player.getCurrentTime ? player.getCurrentTime() : 0, ps = player.getPlayerState();
          if (st.playing && Math.abs(p - st.pos) > 3) player.seekTo(st.pos, true);
          if (st.playing && ps !== 1 && ps !== 3) player.playVideo();
          if (!st.playing && ps === 1) player.pauseVideo();
        }
      } catch (e) {}
      ui();
    });
  }
  function checkBlocked() {
    if (!player || !ready || !st.cur || !st.playing) return;
    let ps = -1; try { ps = player.getPlayerState(); } catch (e) {}
    if (ps !== 1 && ps !== 3) $('rmPlay').hidden = false;   // navegador bloqueou o autoplay
  }

  // ---------- estado compartilhado (o anfitrião manda) ----------
  function snapshot() {
    if (player && ready && st.cur && cfg.auth() && loadedKey === st.cur.n) {
      try { const ps = player.getPlayerState(); if (ps === 1 || ps === 2) st.pos = player.getCurrentTime(); if (st.cur.list) st.idx = Math.max(0, player.getPlaylistIndex()); } catch (e) {}
    }
    return JSON.parse(JSON.stringify(st));
  }
  function publish() { cfg.publish(snapshot()); }
  function commit() { publish(); syncPlayer(); }
  function add(item, by) {
    if (!validItem(item)) return;
    const it = { v: item.v || null, list: item.list || null, by: String(by || 'Alguém').slice(0, 16), title: '', n: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) };
    if (!st.cur) { st.cur = it; st.pos = 0; st.idx = 0; st.playing = true; cfg.sys(`${it.by} colocou uma música no rádio.`); }
    else { st.queue.push(it); if (st.queue.length > 20) st.queue.shift(); cfg.sys(`${it.by} pôs uma música na fila do rádio.`); }
    commit();
  }
  function next() { st.cur = st.queue.shift() || null; st.pos = 0; st.idx = 0; st.playing = !!st.cur; title = ''; commit(); }
  function skip() {
    if (st.cur && st.cur.list && player && ready) {
      let len = 0; try { len = (player.getPlaylist() || []).length; } catch (e) {}
      if (st.idx + 1 < len) { st.idx++; st.pos = 0; commit(); return; }
    }
    next();
  }
  function apply(op, by) {
    if (op === 'skip') { if (st.cur) { cfg.sys(`${by} pulou a música.`); skip(); } }
    else if (op === 'stop') { if (st.cur) cfg.sys(`${by} desligou o rádio.`); st.cur = null; st.queue = []; st.playing = false; commit(); }
    else if (op === 'toggle' && st.cur) { snapshot(); st.playing = !st.playing; commit(); }
  }
  function control(op) {
    if (cfg.auth()) apply(op, cfg.name());
    else cfg.request({ t: 'rctl', op });
  }
  // mensagens vindas da rede
  function onRequest(m, byName) {
    if (m.t === 'rq') add(m.item, byName);
    else if (m.t === 'rctl') apply(m.op, byName);
  }
  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    const cur = s.cur && validItem(s.cur) ? s.cur : null;
    st = { cur, queue: Array.isArray(s.queue) ? s.queue.filter(validItem).slice(0, 20) : [], playing: !!s.playing && !!cur, pos: +s.pos || 0, idx: Math.max(0, +s.idx || 0) };
    syncPlayer();
  }

  // ---------- interface ----------
  function msg(t) { $('rMsg').textContent = t || ''; }
  function ui() {
    const c = st.cur;
    const name = c ? (title || c.title || (c.list ? 'Playlist do YouTube' : 'Música do YouTube')) : 'Nada tocando';
    $('rTitle').textContent = name;
    $('rBy').textContent = c ? `colocado por ${c.by}${c.list ? ' · playlist' : ''}${st.playing ? '' : ' · pausado'}` : 'Cole um link acima para começar.';
    $('rmTitle').textContent = name; $('rmBy').textContent = c ? `por ${c.by}` : '';
    $('radioMini').hidden = !c;
    $('rToggle').textContent = st.playing ? 'Pausar' : 'Continuar';
    for (const id of ['rToggle', 'rSkip', 'rStop']) $(id).disabled = !c;
    const q = $('rQueue'); q.innerHTML = '';
    if (!st.queue.length) { const li = document.createElement('li'); li.className = 'note'; li.textContent = 'Fila vazia.'; q.appendChild(li); }
    st.queue.forEach(it => { const li = document.createElement('li'); li.textContent = `${it.list ? 'Playlist' : 'Música'} de ${it.by}`; q.appendChild(li); });
  }

  function init(opts) {
    Object.assign(cfg, opts || {});
    if (fileMode) $('rFile').hidden = false;
    $('rForm').addEventListener('submit', e => {
      e.preventDefault();
      const it = parse($('rUrl').value);
      if (!it) { msg('Link não reconhecido. Use um link de vídeo ou playlist do YouTube.'); return; }
      msg(''); $('rUrl').value = '';
      if (cfg.auth()) add(it, cfg.name()); else { cfg.request({ t: 'rq', item: it }); msg('Enviado para a sala…'); }
      ensurePlayer(() => {});   // o clique libera o áudio do player neste aparelho
    });
    $('rToggle').onclick = () => control('toggle');
    $('rSkip').onclick = () => control('skip');
    $('rStop').onclick = () => control('stop');
    $('rClose').onclick = () => { $('radio').hidden = true; };
    $('rmOpen').onclick = () => toggle();
    const side = () => $('radioMini').classList.toggle('right', !!cfg.right);
    try { cfg.right = !!JSON.parse(localStorage.getItem('tacoegiz-radio') || '{}').right; } catch (e) {}
    side();
    $('rmMin').onclick = () => { cfg.right = !cfg.right; side(); try { localStorage.setItem('tacoegiz-radio', JSON.stringify({ vol, right: cfg.right })); } catch (e) {} };
    $('rmPlay').onclick = () => { try { player.playVideo(); } catch (e) {} $('rmPlay').hidden = true; };
    $('vRadio').value = vol;
    $('vRadio').oninput = e => {
      vol = +e.target.value; try { localStorage.setItem('tacoegiz-radio', JSON.stringify({ vol, right: !!cfg.right })); } catch (er) {}
      if (player && ready) player.setVolume(vol);
    };
    $('vSfx').value = Math.round(Sfx.vol.sfx * 100);
    $('vSfx').oninput = e => { Sfx.init(); Sfx.setVol('sfx', e.target.value / 100); };
    setInterval(() => { if (cfg.auth() && st.cur && st.playing && ready) publish(); }, 4000);
    ui();
  }
  function reset() { st = { cur: null, queue: [], playing: false, pos: 0, idx: 0 }; syncPlayer(); }
  const toggle = () => { $('radio').hidden = !$('radio').hidden; if (!$('radio').hidden) setTimeout(() => $('rUrl').focus(), 30); };
  return { init, toggle, snapshot, applyState, onRequest, reset, parse, get state() { return st; } };
})();
