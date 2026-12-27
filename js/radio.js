'use strict';
/*
  Rádio do bar (YouTube).
  - Pesquise uma música/playlist ou cole um link; na sala online toca para todos, sincronizado
    pelo anfitrião, mostrando quem colocou. Itens novos entram na fila.
  - Pesquisa: API oficial do YouTube se houver chave em js/config.js; senão, servidores
    públicos Piped/Invidious (o primeiro que responder é lembrado).
  - O player oficial exige página em http(s):// e tamanho mínimo de 200×200 — por isso o modo
    minimizado deixa só o vídeo, e o player pode ser arrastado para qualquer canto.
*/
const Radio = (() => {
  const $ = id => document.getElementById(id);
  const cfg = { auth: () => true, publish: () => {}, request: () => {}, sys: () => {}, name: () => 'Você' };
  const empty = () => ({ cur: null, queue: [], playing: false, pos: 0, idx: 0 });
  let st = empty();
  let player = null, ready = false, loadedKey = null, title = '', gotAt = 0, lastErrKey = '';
  const prefs = { vol: 60, compact: false, x: null, y: null, kind: 'video' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('tacoegiz-radio') || '{}')); } catch (e) {}
  const savePrefs = () => { try { localStorage.setItem('tacoegiz-radio', JSON.stringify(prefs)); } catch (e) {} };
  const fileMode = location.protocol === 'file:';
  const KEY = String((window.TACO_CONFIG || {}).youtubeApiKey || '').trim();

  // ---------- links ----------
  const VID = /^[\w-]{11}$/, LST = /^[\w-]{10,64}$/;
  const isMix = l => /^(RD|UL|LL|WL|LM|TL)/.test(l);   // mixes e listas pessoais: o player não carrega inteiras
  function parse(url) {
    url = String(url || '').trim();
    if (!/youtu\.?be|^[\w-]{11}$|^(PL|OLAK)[\w-]{10,}$/.test(url)) return null;
    let list = (url.match(/[?&]list=([\w-]{10,64})/) || [])[1] || (/^(PL|OLAK)[\w-]{10,}$/.test(url) ? url : null);
    let v = (url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1] || (VID.test(url) ? url : null);
    const index = Math.max(0, (+((url.match(/[?&]index=(\d+)/) || [])[1]) || 1) - 1);
    let note = '';
    if (list && isMix(list)) {
      if (!v && /^RD[\w-]{11}$/.test(list)) v = list.slice(2);
      list = null; note = 'Mix automático do YouTube não carrega inteiro: vai tocar só a música do link.';
      if (!v) return null;
    }
    if (!v && !list) return null;
    return { v: v || null, list: list || null, index, note };
  }
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').slice(0, n);
  const validItem = it => !!it && typeof it === 'object' && (it.v == null || VID.test(it.v)) && (it.list == null || LST.test(it.list)) && !!(it.v || it.list);
  function makeItem(it, by) {
    return {
      v: it.v || null, list: it.list || null, index: Math.max(0, Math.min(5000, +it.index || 0)),
      title: clean(it.title, 120), ch: clean(it.ch, 60), th: it.th && VID.test(it.th) ? it.th : (it.v || null),
      by: clean(by || 'Alguém', 16), n: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    };
  }
  const thumb = id => (id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : '');
  const nameOf = it => it.title || (it.list ? 'Playlist do YouTube' : 'Música do YouTube');

  // ---------- player ----------
  let apiCbs = null;
  function loadApi(cb) {
    if (window.YT && YT.Player) return cb();
    if (apiCbs) { apiCbs.push(cb); return; }
    apiCbs = [cb];
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); const c = apiCbs; apiCbs = []; c.forEach(f => f()); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiCbs = null; msg('Não foi possível carregar o YouTube. Verifique a internet.'); };
    document.head.appendChild(s);
  }
  let readyCbs = [];
  function withPlayer(cb) {
    if (player && ready) return cb();
    readyCbs.push(cb);
    if (player) return;
    loadApi(() => {
      if (player) return;
      const vars = { autoplay: 1, playsinline: 1, rel: 0 };
      if (/^https?:/.test(location.protocol)) vars.origin = location.origin;
      player = new YT.Player('ytBox', {
        width: 200, height: 200, playerVars: vars,
        events: {
          onReady: () => { ready = true; player.setVolume(prefs.vol); const c = readyCbs; readyCbs = []; c.forEach(f => f()); },
          onStateChange, onError,
        },
      });
    });
  }
  const call = (f, d) => { try { return f(); } catch (e) { return d; } };
  const pIndex = () => call(() => player.getPlaylistIndex(), -1);
  const pList = () => call(() => player.getPlaylist(), null) || [];

  function onStateChange(e) {
    const c = st.cur;
    if (e.data === 1) {
      $('rmPlay').hidden = true;
      title = call(() => player.getVideoData().title, '') || title;
      if (cfg.auth() && c) {
        // playlist aberta a partir de um vídeo específico: vai para ele uma vez
        if (c.list && c.v && !c.jumped) {
          c.jumped = true;
          const i = pList().indexOf(c.v);
          if (i > 0 && i !== pIndex()) { st.idx = i; player.playVideoAt(i); return; }
        }
        c.jumped = true;
        if (c.list) {
          const i = Math.max(0, pIndex());
          // a playlist passou para o próximo vídeo e tem gente esperando na fila: vez da fila
          if (st.queue.length && c.lastIdx != null && i !== c.lastIdx) { requeue(c, i); return; }
          c.lastIdx = i; st.idx = i;
        }
        st.pos = call(() => player.getCurrentTime(), 0);
        if (!c.list) c.title = title || c.title;
        c.now = title;
        publish();
      }
      ui();
    } else if (e.data === 0 && cfg.auth() && c) {
      if (c.list && pIndex() < pList().length - 1) return;   // o player segue sozinho na playlist
      next();
    }
  }
  function onError(e) {
    const code = e && e.data, c = st.cur;
    if (code === 153 || (fileMode && code !== 100)) { msg('O YouTube não toca com o jogo aberto direto do arquivo. Abra pelo Jogar.bat ou pelo site.'); return; }
    msg(code === 100 ? 'Vídeo indisponível ou privado. Pulando…' : code === 101 || code === 150 ? 'Esse vídeo não deixa tocar fora do YouTube. Pulando…' : 'Erro ao tocar. Pulando…');
    if (!cfg.auth() || !c) return;
    const key = c.n + ':' + pIndex();
    if (key === lastErrKey) return;
    lastErrKey = key;
    setTimeout(() => { if (st.cur === c) skip(true); }, 1500);
  }

  // faz o player refletir o estado compartilhado
  function syncPlayer() {
    ui();
    if (!st.cur) { if (player && ready) call(() => player.stopVideo()); loadedKey = null; return; }
    withPlayer(() => {
      const c = st.cur; if (!c) return;
      const auth = cfg.auth();
      const want = st.pos + (st.playing && !auth ? (performance.now() - gotAt) / 1000 : 0);   // posição esperada agora
      if (loadedKey !== c.n) {
        loadedKey = c.n; title = c.now || c.title || ''; lastErrKey = '';
        if (c.list) player.loadPlaylist({ list: c.list, listType: 'playlist', index: auth ? c.index : st.idx, startSeconds: auth ? 0 : want });
        else player.loadVideoById({ videoId: c.v, startSeconds: auth ? 0 : want });
        setTimeout(checkBlocked, 3500);
        if (!st.playing) setTimeout(() => call(() => player.pauseVideo()), 1200);
      } else if (!auth) {
        if (c.list && pIndex() >= 0 && pIndex() !== st.idx) call(() => player.playVideoAt(st.idx));
        else if (st.playing && Math.abs(call(() => player.getCurrentTime(), 0) - want) > 4) call(() => player.seekTo(want, true));
      }
      const ps = call(() => player.getPlayerState(), -1);
      if (st.playing && ps === 2) call(() => player.playVideo());
      if (!st.playing && (ps === 1 || ps === 3)) call(() => player.pauseVideo());
      ui();
    });
  }
  function checkBlocked() {
    if (!player || !ready || !st.cur || !st.playing) return;
    const ps = call(() => player.getPlayerState(), -1);
    if (ps !== 1 && ps !== 3) $('rmPlay').hidden = false;   // navegador bloqueou o autoplay: precisa de um clique
  }

  // ---------- estado compartilhado (quem manda: jogo local ou anfitrião) ----------
  function snapshot() {
    if (player && ready && st.cur && cfg.auth() && loadedKey === st.cur.n) {
      const ps = call(() => player.getPlayerState(), -1);
      if (ps === 1 || ps === 2) st.pos = call(() => player.getCurrentTime(), st.pos);
    }
    return JSON.parse(JSON.stringify(st));
  }
  const publish = () => cfg.publish(snapshot());
  function commit() { publish(); syncPlayer(); }

  function add(raw, by, now) {
    if (!validItem(raw)) return;
    const it = makeItem(raw, by), what = it.title ? ': ' + it.title.slice(0, 50) : '';
    if (!st.cur) {
      st.cur = it; st.pos = 0; st.idx = it.index; st.playing = true; commit();
      cfg.sys(`${it.by} colocou ${it.list ? 'uma playlist' : 'uma música'} no rádio${what}.`);
    } else if (now) {
      st.queue.unshift(it); next();
      cfg.sys(`${it.by} pôs para tocar agora${what}.`);
    } else {
      st.queue.push(it); if (st.queue.length > 30) st.queue.shift();
      cfg.sys(`${it.by} pôs na fila${what || ' uma música'}.`);
      commit();
    }
  }
  function next() {
    st.cur = st.queue.shift() || null; st.pos = 0; st.idx = st.cur ? st.cur.index : 0; st.playing = !!st.cur; title = '';
    commit();
  }
  // devolve a playlist para o fim da fila, retomando do vídeo i, e toca o próximo da fila
  function requeue(c, i) {
    const n = pList().length;
    if (i < n || !n) { const back = Object.assign(makeItem(c, c.by), { v: null, index: i, title: c.title }); st.queue.push(back); }
    next();
  }
  // pular: dentro da playlist vai para o próximo vídeo; senão, próximo da fila (fila vazia = desliga)
  function skip() {
    const c = st.cur; if (!c) return;
    if (c.list && player && ready) {
      const i = pIndex(), n = pList().length;
      if (i >= 0 && i + 1 < n && st.queue.length) { requeue(c, i + 1); return; }
      if (i >= 0 && i + 1 < n) { c.lastIdx = i + 1; st.idx = i + 1; st.pos = 0; call(() => player.playVideoAt(i + 1)); publish(); ui(); return; }
    }
    next();
  }
  function apply(op, by, arg) {
    const c = st.cur;
    if (op === 'skip' && c) {
      const inList = c.list && pIndex() + 1 < pList().length;
      cfg.sys(inList || st.queue.length ? `${by} pulou a música.` : `${by} pulou a última música (fila vazia).`);
      skip();
    } else if (op === 'stop') { if (c) cfg.sys(`${by} desligou o rádio.`); st = empty(); commit(); }
    else if (op === 'toggle' && c) { snapshot(); st.playing = !st.playing; commit(); }
    else if (op === 'del') { const i = st.queue.findIndex(q => q.n === arg); if (i >= 0) { st.queue.splice(i, 1); commit(); } }
    else if (op === 'now') {
      const i = st.queue.findIndex(q => q.n === arg);
      if (i >= 0) { const [it] = st.queue.splice(i, 1); st.queue.unshift(it); cfg.sys(`${by} pôs para tocar agora: ${nameOf(it).slice(0, 50)}.`); next(); }
    }
  }
  function control(op, arg) {
    if (cfg.auth()) apply(op, cfg.name(), arg);
    else cfg.request({ t: 'rctl', op, arg: arg ? clean(arg, 24) : undefined });
  }
  function request(item, now) {
    if (cfg.auth()) add(item, cfg.name(), now);
    else { cfg.request({ t: 'rq', item: { v: item.v, list: item.list, index: item.index, title: item.title, ch: item.ch, th: item.th }, now: !!now }); msg('Enviado para a sala…'); }
    withPlayer(() => {});   // o clique libera o áudio do player neste aparelho
  }
  function onRequest(m, byName) {
    if (m.t === 'rq') add(m.item, byName, !!m.now);
    else if (m.t === 'rctl') apply(m.op, byName, m.arg);
  }
  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    const fix = it => (validItem(it) ? Object.assign(makeItem(it, it.by), { n: clean(it.n, 24), now: clean(it.now, 120) }) : null);
    const cur = fix(s.cur);
    st = { cur, queue: Array.isArray(s.queue) ? s.queue.map(fix).filter(Boolean).slice(0, 30) : [], playing: !!s.playing && !!cur, pos: Math.max(0, +s.pos || 0), idx: Math.max(0, +s.idx || 0) };
    gotAt = performance.now();
    syncPlayer();
  }

  // ---------- pesquisa ----------
  const PIPED = ['https://api.piped.private.coffee', 'https://pipedapi.kavin.rocks', 'https://pipedapi.leptons.xyz', 'https://pipedapi.nosebs.ru', 'https://piped-api.lunar.icu', 'https://pipedapi.r4fo.com', 'https://pipedapi.darkness.services'];
  const INVID = ['https://invidious.f5.si', 'https://iv.melmac.space', 'https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yewtu.be', 'https://invidious.privacyredirect.com', 'https://inv.tux.pizza'];
  const vidOf = s => (String(s || '').match(/\/vi(?:_webp)?\/([\w-]{11})\//) || [])[1] || null;
  const dur = s => { s = +s || 0; if (s <= 0) return ''; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = Math.floor(s % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const decode = s => { const t = document.createElement('textarea'); t.innerHTML = String(s || ''); return t.value; };

  async function getJSON(url, ms, signal) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    if (signal) signal.addEventListener('abort', () => ac.abort());
    try { const r = await fetch(url, { signal: ac.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  async function viaKey(q, kind) {
    const u = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&safeSearch=moderate&type=${kind}${kind === 'video' ? '&videoEmbeddable=true' : ''}&q=${encodeURIComponent(q)}&key=${encodeURIComponent(KEY)}`;
    const j = await getJSON(u, 8000);
    return (j.items || []).map(it => {
      const sn = it.snippet || {}, v = it.id.videoId || null, list = it.id.playlistId || null;
      return { v, list, title: decode(sn.title), ch: decode(sn.channelTitle), th: v || vidOf(sn.thumbnails && sn.thumbnails.medium && sn.thumbnails.medium.url), meta: '' };
    }).filter(validItem);
  }
  function fromPiped(j, kind) {
    return (j && Array.isArray(j.items) ? j.items : []).filter(it => (kind === 'video' ? it.type === 'stream' && !it.isShort : it.type === 'playlist')).map(it => {
      const v = kind === 'video' ? (String(it.url).match(/v=([\w-]{11})/) || [])[1] || null : null;
      const list = kind === 'playlist' ? (String(it.url).match(/list=([\w-]{10,64})/) || [])[1] || null : null;
      return { v, list, title: it.title || it.name, ch: it.uploaderName, th: v || vidOf(it.thumbnail), meta: kind === 'video' ? dur(it.duration) : (it.videos > 0 ? it.videos + ' vídeos' : '') };
    }).filter(it => validItem(it) && !(it.list && isMix(it.list)));
  }
  function fromInvid(j, kind) {
    return (Array.isArray(j) ? j : []).filter(it => it.type === kind).map(it => ({
      v: kind === 'video' ? it.videoId : null, list: kind === 'playlist' ? it.playlistId : null, title: it.title, ch: it.author,
      th: kind === 'video' ? it.videoId : ((it.videos && it.videos[0] && it.videos[0].videoId) || vidOf(it.playlistThumbnail)),
      meta: kind === 'video' ? dur(it.lengthSeconds) : (it.videoCount ? it.videoCount + ' vídeos' : ''),
    })).filter(it => validItem(it) && !(it.list && isMix(it.list)));
  }
  async function viaPublic(q, kind) {
    const enc = encodeURIComponent(q);
    const srv = [...PIPED.map(b => ({ b, u: `${b}/search?q=${enc}&filter=${kind}s`, f: fromPiped })), ...INVID.map(b => ({ b, u: `${b}/api/v1/search?q=${enc}&type=${kind}`, f: fromInvid }))];
    let good = null; try { good = localStorage.getItem('tacoegiz-busca'); } catch (e) {}
    const stop = new AbortController();
    const one = async s => { const r = s.f(await getJSON(s.u, 9000, stop.signal), kind); if (!r.length) throw new Error('vazio'); return { r, s }; };
    const first = srv.find(s => s.b === good);
    if (first) { try { return (await one(first)).r; } catch (e) {} }
    const x = await Promise.any(srv.filter(s => s !== first).map(one));   // o primeiro que responder ganha
    stop.abort();
    try { localStorage.setItem('tacoegiz-busca', x.s.b); } catch (e) {}
    return x.r;
  }
  let searchSeq = 0, lastQ = '';
  async function search(q) {
    lastQ = q; const my = ++searchSeq, kind = prefs.kind;
    const box = $('rResults'); box.innerHTML = ''; box.hidden = false;
    msg('Pesquisando…');
    let res = null;
    try { res = KEY ? await viaKey(q, kind).catch(() => viaPublic(q, kind)) : await viaPublic(q, kind); } catch (e) { res = null; }
    if (my !== searchSeq) return;
    if (!res) { msg('A pesquisa não respondeu agora (os servidores públicos às vezes caem). Tente de novo ou cole um link do YouTube.'); return; }
    msg(res.length ? '' : 'Nada encontrado.');
    for (const it of res.slice(0, 15)) box.appendChild(resultRow(it));
  }
  function row(it, sub) {
    const li = document.createElement('li');
    const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; if (it.th) img.src = thumb(it.th);
    const tx = document.createElement('div'); tx.className = 'rr-t';
    const b = document.createElement('b'); b.textContent = nameOf(it);
    const sm = document.createElement('small'); sm.textContent = sub;
    tx.append(b, sm); li.append(img, tx);
    return li;
  }
  function resultRow(it) {
    const li = row(it, [it.ch, it.meta, it.list ? 'playlist' : ''].filter(Boolean).join(' · '));
    const busy = !!st.cur;
    const go = document.createElement('button'); go.className = 'primary'; go.textContent = busy ? '+ Fila' : 'Tocar';
    go.onclick = () => { request(it, false); go.textContent = busy ? 'Na fila ✓' : 'Tocando ✓'; go.disabled = true; if (now) now.disabled = true; };
    let now = null;
    if (busy) { now = document.createElement('button'); now.textContent = 'Agora'; now.title = 'Tocar agora (passa na frente da fila)'; now.onclick = () => { request(it, true); now.disabled = go.disabled = true; }; }
    li.append(go); if (now) li.append(now);
    return li;
  }

  // ---------- interface ----------
  function msg(t) { $('rMsg').textContent = t || ''; }
  function ui() {
    const c = st.cur;
    const now = c ? (title || c.now || nameOf(c)) : 'Nada tocando';
    $('rTitle').textContent = now;
    let pl = '';
    if (c && c.list) { const n = pList().length, i = pIndex(); pl = ` · ${c.title ? c.title.slice(0, 40) : 'playlist'}${n && i >= 0 ? ` (${i + 1}/${n})` : ''}`; }
    $('rBy').textContent = c ? `colocado por ${c.by}${pl}${st.playing ? '' : ' · pausado'}` : 'Pesquise ou cole um link acima.';
    $('rmTitle').textContent = now; $('rmBy').textContent = c ? `colocado por ${c.by}` : '';
    $('radioMini').hidden = !c;
    $('rToggle').textContent = st.playing ? 'Pausar' : 'Continuar';
    $('rmToggle').textContent = st.playing ? '❚❚' : '▶'; $('rmToggle').title = st.playing ? 'Pausar' : 'Continuar';
    for (const id of ['rToggle', 'rSkip', 'rStop', 'rmToggle', 'rmSkip']) $(id).disabled = !c;
    $('rSkip').title = c && !st.queue.length && !c.list ? 'Fila vazia: pular desliga o rádio' : 'Próxima música';
    const q = $('rQueue'); q.innerHTML = '';
    $('rQn').textContent = st.queue.length ? `(${st.queue.length})` : '';
    if (!st.queue.length) { const li = document.createElement('li'); li.className = 'note'; li.textContent = 'Fila vazia. Itens da pesquisa entram aqui.'; q.appendChild(li); }
    st.queue.forEach(it => {
      const li = row(it, `${it.list ? 'playlist · ' : ''}por ${it.by}`);
      const now = document.createElement('button'); now.textContent = 'Agora'; now.onclick = () => control('now', it.n);
      const del = document.createElement('button'); del.className = 'x'; del.textContent = '×'; del.setAttribute('aria-label', 'Tirar da fila'); del.onclick = () => control('del', it.n);
      li.append(now, del); q.appendChild(li);
    });
  }
  function setKind(k) {
    prefs.kind = k; savePrefs();
    for (const b of $('rTabs').children) b.classList.toggle('on', b.dataset.k === k);
    if (lastQ) search(lastQ);
  }

  // mini player: minimizável (só o vídeo) e arrastável
  function placeMini() {
    const m = $('radioMini'), stage = m.parentElement;
    m.classList.toggle('compact', !!prefs.compact);
    $('rmMin').textContent = prefs.compact ? '⤢' : '–';
    $('rmMin').title = prefs.compact ? 'Mostrar detalhes' : 'Minimizar';
    $('rmMin').setAttribute('aria-label', $('rmMin').title);
    if (prefs.x == null) { m.style.left = '10px'; m.style.top = '10px'; return; }
    const W = stage.clientWidth - (m.offsetWidth || 216), H = stage.clientHeight - (m.offsetHeight || 260);
    m.style.left = Math.max(0, prefs.x * W) + 'px';
    m.style.top = Math.max(0, prefs.y * H) + 'px';
  }
  function dragMini() {
    const m = $('radioMini'), bar = m.querySelector('.rm-top');
    let d = null;
    bar.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      d = { x: e.clientX - m.offsetLeft, y: e.clientY - m.offsetTop };
      try { bar.setPointerCapture(e.pointerId); } catch (er) {}
      m.classList.add('dragging');
    });
    bar.addEventListener('pointermove', e => {
      if (!d) return;
      const stage = m.parentElement, W = stage.clientWidth - m.offsetWidth, H = stage.clientHeight - m.offsetHeight;
      const x = Math.max(0, Math.min(W, e.clientX - d.x)), y = Math.max(0, Math.min(H, e.clientY - d.y));
      m.style.left = x + 'px'; m.style.top = y + 'px';
      prefs.x = W > 0 ? x / W : 0; prefs.y = H > 0 ? y / H : 0;
    });
    const end = () => { if (d) { d = null; m.classList.remove('dragging'); savePrefs(); } };
    bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
    new ResizeObserver(placeMini).observe(m.parentElement);
  }

  function init(opts) {
    Object.assign(cfg, opts || {});
    if (fileMode) $('rFile').hidden = false;
    $('rForm').addEventListener('submit', e => {
      e.preventDefault();
      const q = $('rUrl').value.trim(); if (!q) return;
      const it = parse(q);
      if (it) { $('rUrl').value = ''; $('rResults').hidden = true; msg(it.note || ''); request(it, false); }
      else if (/^https?:\/\//.test(q)) msg('Esse link não é do YouTube.');
      else search(q);
    });
    for (const b of $('rTabs').children) b.onclick = () => setKind(b.dataset.k);
    setKind(prefs.kind === 'playlist' ? 'playlist' : 'video');
    $('rToggle').onclick = $('rmToggle').onclick = () => control('toggle');
    $('rSkip').onclick = $('rmSkip').onclick = () => control('skip');
    $('rStop').onclick = () => control('stop');
    $('rClose').onclick = () => { $('radio').hidden = true; };
    $('rmOpen').onclick = () => toggle();
    $('rmPlay').onclick = () => { call(() => player.playVideo()); $('rmPlay').hidden = true; };
    $('rmMin').onclick = () => { prefs.compact = !prefs.compact; savePrefs(); placeMini(); };
    dragMini(); placeMini();
    $('vRadio').value = prefs.vol;
    $('vRadio').oninput = e => { prefs.vol = +e.target.value; savePrefs(); if (player && ready) player.setVolume(prefs.vol); };
    $('vSfx').value = Math.round(Sfx.vol.sfx * 100);
    $('vSfx').oninput = e => { Sfx.init(); Sfx.setVol('sfx', e.target.value / 100); };
    setInterval(() => { if (cfg.auth() && st.cur && st.playing && ready) publish(); if (st.cur && st.cur.list) ui(); }, 4000);
    ui();
  }
  function reset() { st = empty(); syncPlayer(); }
  const toggle = () => { $('radio').hidden = !$('radio').hidden; if (!$('radio').hidden) setTimeout(() => $('rUrl').focus(), 30); };
  return { init, toggle, snapshot, applyState, onRequest, reset, parse, search, get state() { return st; } };
})();
