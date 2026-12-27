'use strict';
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cv = $('cv');
  Render.init(cv);

  // ---------- preferências ----------
  const P = (() => { try { return JSON.parse(localStorage.getItem('tacoegiz') || '{}'); } catch (e) { return {}; } })();
  const savePrefs = () => { try { localStorage.setItem('tacoegiz', JSON.stringify(P)); } catch (e) {} };
  P.names = P.names || []; P.cues = P.cues || []; P.looks = Array.isArray(P.looks) ? P.looks : [];

  const TIMERS = [[0, 'Sem tempo'], [30, '30 segundos'], [45, '45 segundos'], [60, '60 segundos'], [90, '90 segundos']];
  const AIMS = [['pro', 'Profissional — sem linha'], ['normal', 'Normal — linha curta'], ['full', 'Iniciante — linha completa']];

  // ---------- estado da sessão ----------
  const S = {
    state: null, net: 'local', me: 0, players: [], roomCode: '', inRoom: false,
    settings: { mode: MODES[P.mode] ? P.mode : 'eight', n: +P.n || 2, timer: +P.timer || 0, aim: P.aim || 'normal', cloth: CLOTHS[P.cloth] ? P.cloth : 'verde', scene: Scenes.fix(P.scene) },
    myCue: cueById(P.cue).id,
    phase: 'idle', aim: { angle: 0, s: 0, h: 0 }, power: 0.45, pull: 0, drag: null, handOk: true,
    falls: [], info: null, acc: 0, strike: null, remoteAim: null, pendingSync: null, lastAim: 0, aimDirty: false,
    turnStart: 0, lastBeep: -1, recorded: null, deltas: [], smoke: [], drink: [], phone: [],
  };
  Render.setCloth(S.settings.cloth); Render.setScene(S.settings.scene);

  const names = () => S.players.map(p => p.name);
  const myTurn = () => !!S.state && !S.state.winners && (S.net === 'local' || S.state.current === S.me);
  const canAim = () => S.phase === 'aim' && myTurn();
  const cueOf = p => cueById((S.players[p] || {}).cue);
  const cb = () => S.state.balls[0];
  const seatLook = i => Looks.fix(P.looks[i], i);          // visual salvo neste aparelho
  const lookOf = i => Looks.fix((S.players[i] || {}).look, i);
  const mySeat = () => (S.net === 'local' ? (S.state ? S.state.current : 0) : S.me);
  const isAuth = () => S.net !== 'guest';
  const netSend = m => { if (S.net === 'host') Net.broadcast(m); else if (S.net === 'guest') Net.send(m); };
  const myName = () => (Profiles.current() ? Profiles.current().name : ($('seat0') && $('seat0').value.trim()) || P.names[0] || 'Jogador 1').slice(0, 16);
  const myRating = () => (Profiles.current() ? Profiles.current().rating : 1000);

  const pack = st => JSON.parse(JSON.stringify({ ...st, balls: st.balls.map(b => ({ id: b.id, x: b.x, y: b.y, out: b.out, M: b.M })) }));
  const unpack = st => ({ ...st, balls: st.balls.map(b => ({ ...b, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, rx: 0, ry: 0, rz: 0 })) });

  // ---------- utilidades de interface ----------
  let toastT = 0;
  function toast(t, ms = 2200) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }
  function dialog(title, text, buttons) {
    $('dlgTitle').textContent = title; $('dlgText').textContent = text;
    const box = $('dlgBtns'); box.innerHTML = '';
    buttons.forEach(([label, fn, primary]) => {
      const b = document.createElement('button'); b.textContent = label; if (primary) b.className = 'primary';
      b.onclick = () => { $('dlg').hidden = true; fn && fn(); }; box.appendChild(b);
    });
    $('dlg').hidden = false; box.lastChild && box.lastChild.focus();
  }
  function fillSelect(sel, items, value) {
    sel.innerHTML = items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
    sel.value = String(value);
  }
  function openPanel(title, build) {
    $('panelTitle').textContent = title; const b = $('panelBody'); b.innerHTML = ''; build(b);
    $('panel').hidden = false;
  }
  $('panelClose').onclick = () => { $('panel').hidden = true; };

  // ---------- placar ----------
  function updateHUD() {
    const st = S.state; if (!st) return;
    const box = $('players');
    box.innerHTML = S.players.map((p, i) => {
      const on = !st.winners && st.current === i && st.mode !== 'practice', out = st.elim && st.elim[i];
      let sub = 'Taco ' + cueById(p.cue).nome;
      if (st.mode === 'eight') {
        const g = st.groups[i % 2];
        sub += (st.n === 4 ? ` · dupla ${i % 2 ? 'B' : 'A'}` : '') + (g ? ' · ' + (g === 'solid' ? 'lisas' : 'listradas') : ' · mesa aberta');
      }
      if (st.mode === 'rotation') sub = `${st.scores[i]} pontos · ` + sub;
      if (st.mode === 'cutthroat') sub = `bolas ${['1–5', '6–10', '11–15'][i]} · ` + sub;
      if ((st.mode === 'nine' || st.mode === 'rotation') && st.fouls[i]) sub += ` · ${st.fouls[i]} falta${st.fouls[i] > 1 ? 's' : ''}`;
      if (out) sub = 'eliminado · ' + sub;
      const tag = S.net !== 'local' && i === S.me ? '<span class="tag">você</span>' : '';
      return `<div class="pl${on ? ' on' : ''}${out ? ' out' : ''}"><canvas class="av" data-i="${i}" width="88" height="112" aria-hidden="true"></canvas><div class="nm">${esc(p.name)}${tag}</div><div class="sub">${esc(sub)}</div><canvas class="grp" data-i="${i}"></canvas></div>`;
    }).join('');
    box.querySelectorAll('canvas.av').forEach(c => Looks.draw(c, lookOf(+c.dataset.i), 'bust'));
    box.querySelectorAll('canvas.grp').forEach(c => {
      const i = +c.dataset.i, w = Math.max(60, c.clientWidth), dpr = Math.min(devicePixelRatio || 1, 2), h = c.clientHeight || 22;
      c.width = w * dpr; c.height = h * dpr;
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      let ids = [];
      if (st.mode === 'eight' && st.groups[i % 2]) ids = (st.groups[i % 2] === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15]).concat(8);
      else if (st.mode === 'cutthroat') ids = [1, 2, 3, 4, 5].map(k => k + i * 5);
      else if (st.mode === 'nine' && i === st.current) ids = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const r = Math.min(h / 2 - 1.5, (w - 4) / (ids.length * 2.2) || 9);
      ids.forEach((id, k) => { const b = st.balls.find(q => q.id === id); Render.miniBall(x, r + 2 + k * r * 2.2, h / 2, r, id, !b || b.out); });
    });
    $('turn').textContent = turnHint(st, names());
    $('msg').textContent = st.msg || '';
    $('shoot').disabled = !(myTurn() && S.phase === 'aim');
    $('btnCue').disabled = S.phase === 'sim' || S.phase === 'strike';
    $('cueName').textContent = cueOf(S.net === 'local' ? st.current : S.me).nome;
    showSmoke(); showDrink();
    drawSpin();
  }

  // ---------- cronômetro ----------
  function timerTick() {
    const st = S.state, el = $('timer');
    if (!st || !st.timer || S.phase !== 'aim' || st.winners) { if (!el.hidden) el.hidden = true; return; }
    el.hidden = false;
    const left = Math.max(0, st.timer - (performance.now() - S.turnStart) / 1000);
    el.querySelector('b').style.width = (left / st.timer * 100).toFixed(1) + '%';
    const sec = Math.ceil(left);
    el.querySelector('span').textContent = sec + 's';
    el.classList.toggle('low', left <= 5);
    if (sec <= 5 && sec > 0 && sec !== S.lastBeep) { S.lastBeep = sec; Sfx.beep(sec <= 2); }
    if (left <= 0 && isAuth()) {
      S.drag = null; S.pull = 0;
      const prev = st.current;
      timeoutTurn(st, names());
      if (S.net === 'host') Net.broadcast({ t: 'sync', st: pack(st) });
      afterTurn(prev);
    }
  }

  // ---------- seletor de efeito ----------
  const spinCv = $('spin');
  function drawSpin() {
    const dpr = Math.min(devicePixelRatio || 1, 2), size = 60;
    if (spinCv.width !== size * dpr) spinCv.width = spinCv.height = size * dpr;
    const c = spinCv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, size, size);
    const r = size / 2 - 2, cx = size / 2, cy = size / 2;
    const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e9e3d3'); g.addColorStop(1, '#9d978a');
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.lineTo(cx, cy + r); c.stroke();
    c.beginPath(); c.arc(cx, cy, r * 0.5, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx + S.aim.s * r * 0.9, cy - S.aim.h * r * 0.9, 5, 0, Math.PI * 2);
    c.fillStyle = '#e2543f'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
    $('spinTxt').textContent = spinText();
  }
  function spinFrom(e) {
    const r = spinCv.getBoundingClientRect(), rad = r.width / 2 - 2;
    let s = (e.clientX - r.left - r.width / 2) / (rad * 0.9), h = -(e.clientY - r.top - r.height / 2) / (rad * 0.9);
    const m = Math.hypot(s, h); if (m > 1) { s /= m; h /= m; }
    S.aim.s = Math.abs(s) < 0.06 ? 0 : s; S.aim.h = Math.abs(h) < 0.06 ? 0 : h;
    drawSpin(); sendAim();
  }
  let spinDrag = false;
  spinCv.addEventListener('pointerdown', e => { spinDrag = true; spinCv.setPointerCapture(e.pointerId); spinFrom(e); });
  spinCv.addEventListener('pointermove', e => { if (spinDrag) spinFrom(e); });
  spinCv.addEventListener('pointerup', () => { spinDrag = false; });
  spinCv.addEventListener('dblclick', () => { S.aim.s = S.aim.h = 0; drawSpin(); sendAim(); });

  // ---------- força (barra própria; o taco recua na mesa conforme a força) ----------
  function setPower(p) {
    S.power = Math.max(0.01, Math.min(1, p));
    const pc = Math.round(S.power * 100);
    $('powOut').textContent = pc + '%';
    $('pwFill').style.width = `calc((100% - 6px) * ${S.power})`;
    $('pwKnob').style.left = `calc(3px + (100% - 6px) * ${S.power})`;
    $('pwTrack').setAttribute('aria-valuenow', pc);
    sendAim();
  }
  const pw = $('pwTrack');
  let pwDrag = false;
  const pwFrom = e => { const r = pw.getBoundingClientRect(); setPower((e.clientX - r.left - 3) / (r.width - 6)); };
  pw.addEventListener('pointerdown', e => { Sfx.init(); pwDrag = true; try { pw.setPointerCapture(e.pointerId); } catch (er) {} pwFrom(e); });
  pw.addEventListener('pointermove', e => { if (pwDrag) pwFrom(e); });
  pw.addEventListener('pointerup', () => { pwDrag = false; });
  pw.addEventListener('keydown', e => {
    const k = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.1, PageDown: -0.1 }[e.key];
    if (k) { setPower(S.power + k * (e.shiftKey ? 5 : 1)); e.preventDefault(); e.stopPropagation(); }
  });
  setPower(+P.power || 0.45);

  // ---------- sensibilidade da mira ----------
  const SENS = [['baixa', 0.45], ['média', 1], ['alta', 2]];
  let sensIdx = Math.max(0, Math.min(2, P.sens == null ? 1 : +P.sens));
  const radPerPx = () => 0.0016 * SENS[sensIdx][1];      // média: 100 px de arrasto ≈ 9°
  function showSens() { $('sensName').textContent = SENS[sensIdx][0]; }
  $('btnSens').addEventListener('click', () => {
    sensIdx = (sensIdx + 1) % 3; P.sens = sensIdx; savePrefs(); showSens();
    toast(`Sensibilidade da mira: ${SENS[sensIdx][0]}`);
  });
  showSens();

  function spinText() {
    const { s, h } = S.aim, m = Math.hypot(s, h);
    if (m < 0.08) return 'Centro (seca)';
    const v = h > 0.25 ? 'seguida' : h < -0.25 ? 'puxada' : '', l = s > 0.25 ? 'direita' : s < -0.25 ? 'esquerda' : '';
    const k = m > 0.7 ? ' forte' : m < 0.4 ? ' leve' : '';
    return (v && l ? `${v} + ${l}` : (v || l)) + k;
  }

  // ---------- mira / entrada ----------
  function worldOf(e) { const r = cv.getBoundingClientRect(); return Render.toWorld(e.clientX - r.left, e.clientY - r.top); }
  function setAimTo(w) {
    const b = cb(), dx = w.x - b.x, dy = w.y - b.y;
    if (dx * dx + dy * dy < 1e-6) return;
    S.aim.angle = Math.atan2(dy, dx); sendAim();
  }
  function sendAim(force) {
    if (S.net === 'local' || !myTurn() || S.phase !== 'aim') return;
    const now = performance.now();
    if (!force && now - S.lastAim < 50) { S.aimDirty = true; return; }
    S.lastAim = now; S.aimDirty = false;
    netSend({ t: 'aim', a: S.aim.angle, pull: S.power, s: S.aim.s, h: S.aim.h });
  }
  function placeHand(w) {
    const st = S.state, R = PHYS.R, b = cb();
    const x = Math.max(-PHYS.hx + R, Math.min(st.kitchen ? HEAD_X : PHYS.hx - R, w.x));
    const y = Math.max(-PHYS.hy + R, Math.min(PHYS.hy - R, w.y));
    S.handOk = spotFree(st, x, y, 0);
    if (S.handOk) { b.x = x; b.y = y; netSend({ t: 'place', x, y }); }
  }

  /*
    Mira:
    - arrastar na mesa gira o taco de forma relativa (não pula para onde o mouse está);
      a sensibilidade define quantos graus por pixel; Shift = 5x mais preciso;
    - clique rápido (sem arrastar) aponta direto para o ponto clicado;
    - roda do mouse e setas ← → = ajuste fino.
  */
  function screenOfBall() {
    const r = cv.getBoundingClientRect(), v = Render.view, b = cb();
    return v.rot ? { x: r.left + v.cx - b.y * v.s, y: r.top + v.cy + b.x * v.s } : { x: r.left + v.cx + b.x * v.s, y: r.top + v.cy + b.y * v.s };
  }
  cv.addEventListener('pointerdown', e => {
    Sfx.init();
    const w = worldOf(e);
    if (Render.radioHit(w)) { Radio.toggle(); return; }
    if (Render.drinkHit(w) && S.phase !== 'idle') { $('btnDrink').click(); return; }
    if (!canAim() || e.button > 0) return;
    const b = cb();
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    if (S.state.ballInHand && Math.hypot(w.x - b.x, w.y - b.y) < PHYS.R * 2.6) { S.drag = { type: 'hand' }; return; }
    S.drag = { type: 'aim', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false, w };
  });
  cv.addEventListener('pointermove', e => {
    if (!S.state) return;
    const w = worldOf(e);
    if (!S.drag) {
      if (e.pointerType !== 'mouse') return;
      const b = S.state.balls[0];
      cv.style.cursor = Render.radioHit(w) || Render.drinkHit(w) ? 'pointer'
        : !canAim() ? 'default'
        : (S.state.ballInHand && Math.hypot(w.x - b.x, w.y - b.y) < PHYS.R * 2.6) ? 'grab' : 'ew-resize';
      return;
    }
    if (S.drag.type === 'hand') { placeHand(w); cv.style.cursor = 'grabbing'; return; }
    const d = S.drag, dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
    d.moved = true;
    // componente do movimento que gira em volta da branca (tangencial)
    const c = screenOfBall(); let rx = e.clientX - c.x, ry = e.clientY - c.y; const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
    const tang = rx * dy - ry * dx;
    S.aim.angle += tang * radPerPx() * (e.shiftKey ? 0.2 : 1);
    sendAim();
  });
  const endDrag = () => {
    if (!S.drag) return;
    const d = S.drag; S.drag = null;
    if (d.type === 'aim' && !d.moved && performance.now() - d.t0 < 350) setAimTo(d.w);
    if (d.type === 'hand') S.handOk = true;
    sendAim(true);
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', () => { S.drag = null; });
  cv.addEventListener('wheel', e => {
    if (!canAim()) return;
    e.preventDefault();
    const step = (e.shiftKey ? 0.0003 : 0.0015) * Math.sign(e.deltaY || e.deltaX);   // ≈0,09° (Shift ≈0,02°)
    S.aim.angle += step; sendAim();
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('panel').hidden = true; $('cuePick').hidden = true; $('radio').hidden = true; Phone.close(); return; }
    if (e.target.matches('input, textarea, select, [role=slider]') || e.target.closest('#phone') || !$('lobby').hidden || !$('room').hidden || !$('dlg').hidden || !$('panel').hidden) return;
    if (!canAim()) return;
    const fine = e.shiftKey ? 0.0004 : 0.003;
    if (e.key === 'ArrowLeft') { S.aim.angle -= fine; sendAim(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { S.aim.angle += fine; sendAim(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { setPower(S.power + 0.02); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { setPower(S.power - 0.02); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') { shoot(S.power); e.preventDefault(); }
  });
  $('shoot').addEventListener('click', () => { Sfx.init(); shoot(S.power); });

  // ---------- tacada ----------
  function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function shoot(pf) {
    if (!canAim() || pf <= 0.01) return;
    const st = S.state, cue = cueOf(st.current), b = cb();
    if (st.ballInHand && !spotFree(st, b.x, b.y, 0)) { toast('Posição inválida para a branca'); return; }
    const v0 = cue.power * (0.25 + 9.6 * Math.pow(pf, 1.6));
    let s = S.aim.s * 0.42 * cue.spin, h = S.aim.h * 0.42 * cue.spin;
    const m = Math.hypot(s, h); if (m > 0.55) { s *= 0.55 / m; h *= 0.55 / m; }
    const ang = S.aim.angle - s * 0.07 * cue.squirt + gauss() * 0.0009 * pf * pf / cue.aim;
    const dx = Math.cos(ang), dy = Math.sin(ang), k = 2.5 * v0 / PHYS.R;
    const shot = { x: b.x, y: b.y, vx: v0 * dx, vy: v0 * dy, wx: k * h * dy, wy: -k * h * dx, wz: -k * s, a: S.aim.angle, pull: pf, v0 };
    P.power = pf; savePrefs();
    netSend({ t: 'shot', shot });
    beginStrike(shot);
  }
  function beginStrike(shot) {
    S.phase = 'strike'; S.strike = { shot, t: 0 }; S.state.ballInHand = false; S.remoteAim = null;
    updateHUD();
  }
  function applyShot(shot) {
    const st = S.state, b = cb();
    Object.assign(b, { x: shot.x, y: shot.y, vx: shot.vx, vy: shot.vy, wx: shot.wx, wy: shot.wy, wz: shot.wz });
    S.info = { firstHit: null, potted: [], rail: false, pre: preShot(st) };
    S.phase = 'sim'; S.acc = 0;
    Sfx.cue(shot.v0);
  }

  const evs = [];
  function simulate(dt) {
    S.acc += Math.min(dt, 0.25);
    let n = 0;
    while (S.acc >= PHYS.dt && n < 400) {
      physStep(S.state.balls, evs); S.acc -= PHYS.dt; n++;
      for (const e of evs) handleEvent(e);
      evs.length = 0;
      if (allStopped(S.state.balls)) { S.acc = 0; endShot(); return; }
    }
  }
  function handleEvent(e) {
    const I = S.info, balls = S.state.balls;
    if (e.type === 'ball') {
      if (I.firstHit == null && (e.a === 0 || e.b === 0)) I.firstHit = e.a === 0 ? e.b : e.a;
      const a = balls.find(q => q.id === e.a); Sfx.ball(e.v, a && a.x);
    } else if (e.type === 'rail') {
      if (I.firstHit != null) I.rail = true;
      const b = balls.find(q => q.id === e.id); Sfx.rail(e.v, b && b.x);
    } else if (e.type === 'pocket') {
      I.potted.push(e.id);
      const b = balls.find(q => q.id === e.id);
      S.falls.push({ ball: { ...b, M: b.M.slice() }, x: e.x, y: e.y, p: e.p, t: 0 });
      Sfx.pocket(e.x); Render.react(1);
    }
  }
  function endShot() {
    for (const b of S.state.balls) b.wz = 0;
    const pots = S.info.potted.filter(id => id !== 0).length;
    if (pots >= 2) Render.react(4);
    if (S.net === 'guest') {
      S.phase = 'wait';
      if (S.pendingSync) applySync(S.pendingSync); else updateHUD();
      return;
    }
    const prev = S.state.current;
    judge(S.state, S.info, names());
    if (S.net === 'host') Net.broadcast({ t: 'sync', st: pack(S.state) });
    afterTurn(prev);
  }
  function applySync(st) {
    const prev = S.state ? S.state.current : 0;
    S.pendingSync = null; S.state = unpack(st);
    afterTurn(prev);
  }
  function afterTurn(prev) {
    const st = S.state;
    S.aim.s = S.aim.h = 0; S.pull = 0; S.remoteAim = null; S.turnStart = performance.now(); S.lastBeep = -1;
    if (st.winners) {
      S.phase = 'over'; updateHUD();
      Render.react(6);
      recordResult();
      setTimeout(showEnd, 900);
      return;
    }
    S.phase = 'aim'; S.handOk = true;
    updateHUD();
    if (st.current !== prev && st.mode !== 'practice') toast(S.net !== 'local' && st.current === S.me ? 'Sua vez!' : `Vez de ${S.players[st.current].name}`);
  }

  // ---------- contas: registrar resultado ----------
  function recordResult() {
    const st = S.state, key = st.seed + ':' + st.shots;
    if (S.recorded === key || st.mode === 'practice') return;
    S.recorded = key; S.deltas = [];
    const nm = names(), seats = S.net === 'local' ? nm.map((_, i) => i) : [S.me];
    const done = new Set();
    for (const i of seats) {
      const prof = S.net === 'local' ? Profiles.find(nm[i]) : Profiles.current();
      if (!prof || done.has(prof.id)) continue;
      done.add(prof.id);
      const others = S.players.filter((_, j) => j !== i && !(st.mode === 'eight' && st.n === 4 && j % 2 === i % 2));
      const opp = others.reduce((s, p) => s + (p.rating || 1000), 0) / Math.max(1, others.length);
      const r = Profiles.record(prof.id, { mode: MODES[st.mode].nome, players: nm, won: st.winners.includes(i), oppRating: opp, stats: st.stats[i], score: st.scores[i], reason: st.winReason });
      if (r) { S.deltas.push(`${prof.name}: ${r.delta >= 0 ? '+' : ''}${r.delta} pontos (${r.rating})`); S.players[i].rating = r.rating; }
    }
    renderAcct();
  }
  function showEnd() {
    const st = S.state; if (!st || !st.winners) return;
    const w = st.winners.map(i => S.players[i].name);
    const mine = S.net !== 'local' && st.winners.includes(S.me);
    const title = S.net === 'local' ? `${w.join(' e ')} ${w.length > 1 ? 'venceram' : 'venceu'}!` : (mine ? 'Você venceu!' : 'Fim de partida');
    const text = st.msg + (S.deltas.length ? '  ·  ' + S.deltas.join('  ·  ') : (S.net === 'local' && !Profiles.current() ? '  ·  Entre com uma conta para somar pontos.' : ''));
    if (S.net === 'local') dialog(title, text, [['Menu', toMenu], ['Revanche', rematch, true]]);
    else if (S.net === 'host') dialog(title, text, [['Voltar à sala', backToRoom], ['Revanche', rematch, true]]);
    else dialog(title, text + '  ·  Aguarde o anfitrião.', [['Sair da sala', toMenu], ['Ver a mesa', null, true]]);
  }

  // ---------- partidas ----------
  const seed = () => (Math.random() * 2 ** 31) | 0;
  function startGame(st) {
    S.state = st; S.falls = []; S.phase = 'aim'; S.pendingSync = null; S.remoteAim = null; S.inRoom = false; S.smoke = []; S.drink = []; Phone.close(); S.phone = [];
    S.aim = { angle: 0, s: 0, h: 0 }; S.pull = 0; S.turnStart = performance.now(); S.lastBeep = -1; S.recorded = null; S.deltas = [];
    showHint();
    for (const id of ['lobby', 'room', 'dlg', 'cuePick', 'panel']) $(id).hidden = true;
    $('btnChat').hidden = S.net === 'local';
    if (S.net === 'local') $('chat').hidden = true;
    updateHUD();
    const who = st.mode === 'practice' ? '' : (S.net !== 'local' && st.current === S.me ? 'você começa' : `${S.players[st.current].name} começa`);
    toast(st.mode === 'practice' ? 'Treino livre — boa tacada!' : `${MODES[st.mode].nome}: ${who}`, 2600);
  }
  function rematch() {
    const prev = S.state, n = S.players.length;
    const breaker = prev && prev.mode !== 'practice' ? (prev.breaker + 1) % n : 0;
    if (S.net === 'local') startGame(newGame(S.settings.mode, seed(), breaker, { n, timer: S.settings.timer, aim: S.settings.aim }));
    else if (S.net === 'host') hostStart(breaker);
  }
  let hintT = 0;
  function showHint() {
    if ((P.hints || 0) >= 3) return;
    P.hints = (P.hints || 0) + 1; savePrefs();
    const h = $('hint');
    h.innerHTML = '<b>Arraste</b> na mesa para girar o taco · <b>Shift</b> = precisão · <b>roda do mouse</b> = ajuste fino · escolha a <b>Força</b> e clique em <b>Tacar</b>';
    h.hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { h.hidden = true; }, 9000);
  }
  function toMenu() {
    if (S.net !== 'local') { Net.close(); S.net = 'local'; Radio.reset(); }
    S.inRoom = false; S.state = demoState(); S.phase = 'idle'; Phone.close();
    for (const id of ['room', 'dlg', 'panel', 'cuePick', 'chat']) $(id).hidden = true;
    $('netStatus').textContent = ''; setNetButtons(true);
    $('lobby').hidden = false; renderAcct(); renderSeatInputs();
  }
  function demoState() { const st = newGame(S.settings.mode === 'nine' ? 'nine' : 'eight', 3, 0, { n: 2 }); st.ballInHand = false; return st; }

  // ---------- sala online ----------
  function openRoom() {
    S.inRoom = true; S.state = demoState(); S.phase = 'idle'; Phone.close();
    for (const id of ['lobby', 'dlg', 'panel', 'cuePick']) $(id).hidden = true;
    $('room').hidden = false; renderRoom();
  }
  function renderRoom() {
    $('roomShow').textContent = S.roomCode;
    const host = S.net === 'host', st = S.settings, counts = allowedCounts(st.mode), n = S.players.length;
    $('roomCount').textContent = `(${n}/4)`;
    $('seats').innerHTML = [0, 1, 2, 3].map(i => {
      const p = S.players[i];
      if (!p) return `<li class="empty"><span class="n">${i + 1}</span><span>Lugar livre<small>aguardando jogador…</small></span></li>`;
      const tags = [i === 0 ? 'anfitrião' : '', S.net !== 'local' && i === S.me ? 'você' : ''].filter(Boolean).join(' · ');
      return `<li><canvas class="av" data-i="${i}" width="88" height="112" aria-hidden="true"></canvas><span>${esc(p.name)}${tags ? ` <span class="tag">${tags}</span>` : ''}<small>${esc(Profiles.rankOf(p.rating || 1000))} · ${p.rating || 1000} pts · taco ${esc(cueById(p.cue).nome)}</small></span></li>`;
    }).join('');
    $('seats').querySelectorAll('canvas.av').forEach(c => Looks.draw(c, lookOf(+c.dataset.i), 'bust'));
    fillSelect($('rMode'), Object.entries(MODES).filter(([k]) => k !== 'practice').map(([k, m]) => [k, `${m.nome} (${m.counts.join(' ou ')} jog.)`]), st.mode);
    fillSelect($('rTimer'), TIMERS, st.timer);
    fillSelect($('rAim'), AIMS, st.aim);
    fillSelect($('rCloth'), Object.entries(CLOTHS).map(([k, c]) => [k, c.nome]), st.cloth);
    fillSelect($('rScene'), Object.entries(Scenes.LIST).map(([k, s]) => [k, s.nome]), Scenes.fix(st.scene));
    for (const id of ['rMode', 'rTimer', 'rAim', 'rCloth', 'rScene']) $(id).disabled = !host;
    $('startRoom').hidden = !host;
    $('startRoom').disabled = !counts.includes(n);
    $('roomHint').textContent = host
      ? (counts.includes(n) ? `Tudo pronto: ${MODES[st.mode].nome} com ${n} jogadores.` : `Mande o código para os amigos. ${MODES[st.mode].nome} precisa de ${counts.join(' ou ')} jogadores (agora: ${n}).`)
      : `Aguardando o anfitrião começar. Modo: ${MODES[st.mode].nome}.`;
    Render.setCloth(st.cloth); Render.setScene(st.scene);
  }
  function broadcastRoom() {
    for (const c of Net.guests) Net.sendTo(c, { t: 'room', players: S.players, settings: S.settings, seat: c.seat, code: S.roomCode });
    renderRoom();
  }
  for (const [id, k] of [['rMode', 'mode'], ['rTimer', 'timer'], ['rAim', 'aim'], ['rCloth', 'cloth'], ['rScene', 'scene']]) {
    $(id).addEventListener('change', e => {
      if (S.net !== 'host') return;
      S.settings[k] = k === 'timer' ? +e.target.value : e.target.value;
      broadcastRoom();
    });
  }
  function hostStart(breaker) {
    const n = S.players.length;
    const st = newGame(S.settings.mode, seed(), breaker % n, { n, timer: S.settings.timer, aim: S.settings.aim });
    Net.broadcast({ t: 'start', st: pack(st), players: S.players, settings: S.settings });
    startGame(st);
  }
  function backToRoom() { Net.broadcast({ t: 'back' }); openRoom(); broadcastRoom(); }
  $('startRoom').onclick = () => { if (S.net === 'host' && allowedCounts(S.settings.mode).includes(S.players.length)) hostStart(0); };
  $('leaveRoom').onclick = toMenu;
  $('copyCode').onclick = () => {
    const t = S.roomCode;
    navigator.clipboard?.writeText(t).then(() => toast('Código copiado'), () => toast('Copie o código: ' + t));
  };

  function addChat(who, text, sys) {
    for (const id of ['roomChat', 'chatLog']) {
      const p = document.createElement('p');
      if (sys) { p.className = 'sys'; p.textContent = text; }
      else { const b = document.createElement('b'); b.textContent = who + ': '; p.append(b, document.createTextNode(text)); }
      $(id).appendChild(p); $(id).scrollTop = 1e6;
    }
  }
  function sendChat(text) {
    text = text.trim().slice(0, 120); if (!text) return;
    if (S.net === 'host') Net.broadcast({ t: 'chat', from: 0, text }); else Net.send({ t: 'chat', text });
    addChat(S.players[S.me] ? S.players[S.me].name : 'Você', text);
  }
  $('roomChatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('roomChatIn').value); $('roomChatIn').value = ''; });
  $('chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('chatIn').value); $('chatIn').value = ''; });
  $('btnChat').addEventListener('click', () => { $('chat').hidden = !$('chat').hidden; if (!$('chat').hidden) $('chatIn').focus(); });

  // ---------- rede: mensagens ----------
  Net.on('accept', () => S.inRoom && S.players.length < 4);
  Net.on('join', c => { c.seat = null; });
  Net.on('leave', c => {
    if (S.net !== 'host' || c.seat == null) return;
    const k = c.seat, who = S.players[k] ? S.players[k].name : 'Jogador';
    S.players.splice(k, 1);
    for (const g of Net.guests) if (g.seat > k) g.seat--;
    addChat('', `${who} saiu da sala.`, true);
    if (!S.inRoom) {
      Net.broadcast({ t: 'abort', text: `${who} saiu. Partida encerrada.` });
      dialog('Partida encerrada', `${who} saiu da partida.`, [['OK', null, true]]);
      openRoom();
    }
    broadcastRoom();
  });
  Net.on('msg', (m, c) => {
    if (!m || typeof m !== 'object') return;
    const host = S.net === 'host', st = S.state;
    const fromSeat = c ? c.seat : null;
    switch (m.t) {
      case 'hello':
        if (!host || c.seat != null) return;
        if (S.players.length >= 4 || !S.inRoom) { Net.sendTo(c, { t: 'full' }); return; }
        S.players.push({ name: String(m.name || 'Convidado').slice(0, 16), cue: cueById(m.cue).id, look: Looks.fix(m.look, S.players.length), rating: Math.max(100, Math.min(3000, +m.rating || 1000)) });
        c.seat = S.players.length - 1;
        addChat('', `${S.players[c.seat].name} entrou na sala.`, true);
        Net.sendTo(c, { t: 'rstate', st: Radio.snapshot() });
        broadcastRoom();
        break;
      case 'room':
        if (host) return;
        S.players = m.players; S.settings = m.settings; S.me = m.seat; S.roomCode = m.code;
        if (S.inRoom || S.phase === 'idle' || S.phase === 'over') { if (!S.inRoom) openRoom(); else renderRoom(); }
        break;
      case 'start':
        if (host) return;
        S.players = m.players; S.settings = m.settings; Render.setCloth(S.settings.cloth); Render.setScene(S.settings.scene);
        startGame(unpack(m.st));
        break;
      case 'back': if (!host) openRoom(); break;
      case 'abort': if (!host) { dialog('Partida encerrada', String(m.text || ''), [['OK', null, true]]); openRoom(); } break;
      case 'shot':
        if (!st || !(S.phase === 'aim' || S.phase === 'wait')) return;
        if (host) { if (fromSeat !== st.current) return; Net.broadcast(m, c); }
        beginStrike(m.shot);
        break;
      case 'aim':
        if (host) { if (!st || fromSeat !== st.current) return; Net.broadcast(m, c); }
        if (!myTurn()) S.remoteAim = m;
        break;
      case 'place':
        if (host) { if (!st || fromSeat !== st.current) return; Net.broadcast(m, c); }
        if (st && S.phase === 'aim' && !myTurn()) { cb().x = +m.x; cb().y = +m.y; }
        break;
      case 'sync':
        if (host) return;
        if (S.phase === 'sim' || S.phase === 'strike') S.pendingSync = m.st; else applySync(m.st);
        break;
      case 'cue': {
        const p = host ? fromSeat : m.p;
        if (p == null || !S.players[p]) return;
        S.players[p].cue = cueById(m.cue).id;
        if (host) Net.broadcast({ t: 'cue', p, cue: S.players[p].cue }, c);
        if (S.inRoom) renderRoom(); else { updateHUD(); toast(`${S.players[p].name} trocou para o taco ${cueById(m.cue).nome}`); }
        break;
      }
      case 'look': {
        const p = host ? fromSeat : m.p;
        if (p == null || !S.players[p]) return;
        S.players[p].look = Looks.fix(m.look, p);
        if (host) Net.broadcast({ t: 'look', p, look: S.players[p].look }, c);
        if (S.inRoom) renderRoom(); else updateHUD();
        break;
      }
      case 'smoke': {
        const p = host ? fromSeat : m.p;
        if (p == null || !S.players[p] || S.inRoom) return;
        const k = Object.hasOwn(Render.SMOKES, m.k) ? m.k : null;
        if (host) Net.broadcast({ t: 'smoke', p, k }, c);
        setSmoke(p, k);
        break;
      }
      case 'drink': {
        const p = host ? fromSeat : m.p;
        if (p == null || !S.players[p] || S.inRoom || !['pedir', 'gole', 'brinde', 'largar'].includes(m.op)) return;
        const k = m.op === 'pedir' && Drinks.get(m.k) ? m.k : null;
        if (host) Net.broadcast({ t: 'drink', p, op: m.op, k }, c);
        doDrink(p, m.op, k);
        break;
      }
      case 'phone': {
        const p = host ? fromSeat : m.p;
        if (p == null || !S.players[p] || S.inRoom) return;
        S.phone[p] = !!m.on;
        if (host) Net.broadcast({ t: 'phone', p, on: !!m.on }, c);
        break;
      }
      case 'scene':
        if (!host) { S.settings.scene = Scenes.fix(m.scene); Render.setScene(m.scene); toast(`Ambiente: ${Scenes.LIST[S.settings.scene].nome}`); }
        break;
      case 'chat': {
        const seat = host ? fromSeat : m.from, who = S.players[seat] ? S.players[seat].name : 'Jogador', text = String(m.text || '').slice(0, 120);
        if (host) Net.broadcast({ t: 'chat', from: seat, text }, c);
        addChat(who, text);
        if (!S.inRoom && $('chat').hidden) toast(`${who}: ${text.slice(0, 60)}`, 3000);
        break;
      }
      case 'rq': case 'rctl':
        if (host && S.players[fromSeat]) Radio.onRequest(m, S.players[fromSeat].name);
        break;
      case 'rnote':
        if (!host) { const t = String(m.text || '').slice(0, 100); addChat('', t, true); toast(t); }
        break;
      case 'rstate':
        if (!host) Radio.applyState(m.st);
        break;
      case 'full': $('netStatus').textContent = 'Essa sala está cheia ou a partida já começou.'; Net.close(); S.net = 'local'; setNetButtons(true); break;
    }
  });
  Net.on('close', () => {
    if (S.net !== 'guest') return;
    dialog('Conexão encerrada', 'O anfitrião saiu ou a conexão caiu.', [['Voltar ao menu', toMenu, true]]);
  });

  function setNetButtons(on) { $('createRoom').disabled = !on || S.settings.mode === 'practice'; $('joinRoom').disabled = !on; }
  const NO_NET = 'O modo online não está disponível aqui (sem WebRTC ou sem acesso ao servidor de salas). Abra o jogo direto no navegador.';
  $('createRoom').addEventListener('click', () => {
    Sfx.init();
    if (!Net.available()) { $('netStatus').textContent = NO_NET; return; }
    readLobby();
    S.net = 'host'; S.me = 0; S.players = [{ name: myName(), cue: S.myCue, look: seatLook(0), rating: myRating() }];
    if (S.settings.mode === 'practice') S.settings.mode = 'eight';
    setNetButtons(false); $('netStatus').textContent = 'Criando sala…';
    $('roomChat').innerHTML = ''; $('chatLog').innerHTML = '';
    Net.host({
      onCode: code => { S.roomCode = code; $('netStatus').textContent = ''; openRoom(); addChat('', `Sala ${code} criada. Mande o código para até 3 amigos.`, true); },
      onError: t => { $('netStatus').textContent = t; S.net = 'local'; setNetButtons(true); if (S.inRoom) dialog('Erro na sala', t, [['Voltar ao menu', toMenu, true]]); },
    });
  });
  $('joinRoom').addEventListener('click', () => {
    Sfx.init();
    const code = $('roomCode').value.trim().toUpperCase();
    if (code.length < 5) { $('netStatus').textContent = 'Digite o código de 5 letras.'; $('roomCode').focus(); return; }
    if (!Net.available()) { $('netStatus').textContent = NO_NET; return; }
    readLobby();
    S.net = 'guest'; setNetButtons(false); $('netStatus').textContent = 'Conectando…';
    $('roomChat').innerHTML = ''; $('chatLog').innerHTML = '';
    Net.join(code, {
      onOpen: () => { $('netStatus').textContent = 'Conectado! Entrando na sala…'; Net.send({ t: 'hello', name: myName(), cue: S.myCue, look: seatLook(0), rating: myRating() }); },
      onError: t => { $('netStatus').textContent = t; S.net = 'local'; setNetButtons(true); },
    });
  });
  $('roomCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinRoom').click(); });

  // ---------- tacos ----------
  function cueCards(box, selected, onPick) {
    box.innerHTML = '';
    for (const c of CUES) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cue' + (c.id === selected ? ' on' : '');
      const stats = [["Força", c.pts[0]], ["Efeito", c.pts[1]], ["Mira", c.pts[2]], ["Controle", c.pts[3]]];
      b.innerHTML = `<canvas width="340" height="44"></canvas><b></b><small></small>` +
        stats.map(([n, v]) => `<span class="stat" title="${n}: ${v} de 5">${n}<span class="pips">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= v ? "f" : ""}"></i>`).join("")}</span></span>`).join("");
      b.querySelector('b').textContent = c.nome; b.querySelector('small').textContent = c.desc;
      Render.cueThumb(b.querySelector('canvas'), c);
      b.onclick = () => { box.querySelectorAll('.cue').forEach(x => x.classList.remove('on')); b.classList.add('on'); onPick(c.id); };
      box.appendChild(b);
    }
  }
  $('btnCue').addEventListener('click', () => {
    if (!S.state || !S.players.length) return;
    const p = S.net === 'local' ? S.state.current : S.me;
    $('cuePickTitle').textContent = S.net === 'local' && S.players.length > 1 ? `Taco de ${S.players[p].name}` : 'Escolha o taco';
    cueCards($('cueGrid2'), S.players[p].cue, id => {
      S.players[p].cue = id;
      if (S.net === 'local') { P.cues[p] = id; if (p === 0) { S.myCue = id; P.cue = id; } }
      else { S.myCue = id; P.cue = id; netSend({ t: 'cue', p, cue: id }); }
      savePrefs(); updateHUD(); $('cuePick').hidden = true; toast(`Taco ${cueById(id).nome} escolhido`);
    });
    $('cuePick').hidden = false;
  });
  $('cuePickClose').addEventListener('click', () => { $('cuePick').hidden = true; });

  // ---------- visual do personagem ----------
  // seat = lugar na mesa; no online cada um muda só o próprio (salvo como visual do Jogador 1 deste aparelho)
  function wardrobe(seat, title, onChange) {
    const slot = S.net === 'local' ? seat : 0;
    let fit = S.net === 'local' ? seatLook(seat) : lookOf(seat), tab = 'hat';
    const set = f => {
      fit = Looks.fix(f, seat); P.looks[slot] = fit; savePrefs();
      if (S.players[seat] && (S.net !== 'local' || S.phase !== 'idle')) {
        S.players[seat].look = fit;
        if (S.net !== 'local') netSend({ t: 'look', p: seat, look: fit });
        if (S.inRoom) renderRoom(); else updateHUD();
      }
      onChange && onChange(); paint();
    };
    let paint = () => {};
    openPanel(title, b => {
      b.innerHTML = `<div class="ward"><div class="w-prev"><canvas id="wPrev" width="368" height="912" aria-label="Seu personagem"></canvas><button id="wRand">Sortear</button></div>
        <div><div class="seg" id="wTabs"></div><div id="wItems"></div></div></div>
        <div class="row end"><button id="wDone" class="primary">Pronto</button></div>`;
      $('wRand').onclick = () => set(Looks.random());
      $('wDone').onclick = () => { $('panel').hidden = true; };
      const tabs = [...Looks.SLOTS.map(([k, n, l]) => [k, `${n} (${l.length})`]), ['acc', `Acessórios (${Looks.ACCS.length})`], ['hair', `Cabelos (${Looks.HAIRS.length})`], ['beard', `Barbas (${Looks.BEARDS.length - 1})`], ['face', 'Pele e cor']];
      for (const [k, n] of tabs) {
        const t = document.createElement('button'); t.type = 'button'; t.textContent = n; t.dataset.k = k;
        t.onclick = () => { tab = k; $('wItems').scrollTop = 0; paint(); }; $('wTabs').appendChild(t);
      }
      const option = (box, on, label, f, crop, show = f) => {
        const o = document.createElement('button'); o.type = 'button'; o.className = 'w-item' + (on ? ' on' : ''); o.setAttribute('aria-pressed', on);
        const c = document.createElement('canvas'); c.width = 168; c.height = 144; Looks.draw(c, show, crop);
        const s = document.createElement('span'); s.textContent = label; o.append(c, s); o.onclick = () => set(f); box.appendChild(o);
      };
      const swatches = (box, title2, list, key) => {
        const w = document.createElement('div'); w.className = 'field'; w.innerHTML = `<span>${title2}</span><div class="w-sw"></div>`;
        list.forEach((col, i) => {
          const s = document.createElement('button'); s.type = 'button'; s.style.background = col; s.className = fit[key] === i ? 'on' : '';
          s.setAttribute('aria-label', `${title2} ${i + 1}`); s.setAttribute('aria-pressed', fit[key] === i); s.onclick = () => set({ ...fit, [key]: i }); w.lastChild.appendChild(s);
        });
        box.appendChild(w);
      };
      paint = () => {
        Looks.draw($('wPrev'), fit);
        for (const t of $('wTabs').children) t.classList.toggle('on', t.dataset.k === tab);
        const box = $('wItems'), top = box.scrollTop; box.innerHTML = '';
        const grid = document.createElement('div'); grid.className = 'w-grid';
        if (tab === 'face') {
          swatches(box, 'Tom de pele', Looks.SKINS, 'skin'); swatches(box, 'Cor do cabelo', Looks.HAIR_COLORS, 'hc');
        } else if (tab === 'hair' || tab === 'beard') {   // miniaturas sem chapéu, para dar para ver o corte
          if (tab === 'hair' && fit.hat) { const n = document.createElement('p'); n.className = 'note'; n.textContent = 'Você está de chapéu: ele cobre parte do cabelo.'; box.appendChild(n); }
          for (const [id, n] of tab === 'hair' ? Looks.HAIRS : Looks.BEARDS) option(grid, fit[tab] === id, n, { ...fit, [tab]: id }, tab, { ...fit, [tab]: id, hat: '', acc: [] });
        } else if (tab === 'acc') {
          for (const a of Looks.ACCS) {
            const on = fit.acc.includes(a.id), hands = /^(anel|pulseira|relogio)$/.test(a.id);
            option(grid, on, a.nome, { ...fit, acc: Looks.toggleAcc(fit.acc, a.id) }, hands ? 'hands' : 'face', { ...fit, hat: '', acc: [a.id] });
          }
        } else {
          if (tab === 'hat') option(grid, !fit.hat, 'Sem chapéu', { ...fit, hat: '' }, 'hat');
          for (const it of Looks.SLOTS.find(s => s[0] === tab)[2]) option(grid, fit[tab] === it.id, it.nome, { ...fit, [tab]: it.id }, tab);
        }
        box.appendChild(grid); box.scrollTop = top;
      };
      paint();
    });
  }
  $('roomLook').addEventListener('click', () => { if (S.players[S.me]) wardrobe(S.me, 'Seu visual'); });

  // ---------- fumar (só ambiente) ----------
  const nowS = () => performance.now() / 1000;
  function smokeOf(p) {
    const s = S.smoke[p];
    if (s && nowS() - s.t0 > Render.SMOKES[s.k].dur) { S.smoke[p] = null; return null; }   // queimou até o fim
    return s || null;
  }
  function setSmoke(p, k) { S.smoke[p] = k ? { k, t0: nowS() } : null; if (k) Sfx.lighter(); showSmoke(); }
  function showSmoke() {
    const s = S.state && smokeOf(mySeat()), t = s ? (s.k === 'charuto' ? 'charuto' : 'cigarro') : 'apagado';
    if ($('smokeName').textContent !== t) $('smokeName').textContent = t;
    $('btnSmoke').classList.toggle('lit', !!s); $('btnSmoke').setAttribute('aria-pressed', !!s);
  }
  $('btnSmoke').addEventListener('click', () => {
    if (!S.state || !S.players.length) return;
    Sfx.init();
    const p = mySeat(), go = k => { if (!S.players[p]) return; setSmoke(p, k); netSend({ t: 'smoke', p, k }); };
    if (smokeOf(p)) { go(null); toast('Apagou no cinzeiro'); return; }
    dialog('Fumar', S.net === 'local' && S.players.length > 1 ? `O que ${S.players[p].name} vai acender?` : 'O que você vai acender?', [['Cancelar', null], ['Charuto', () => go('charuto')], ['Cigarro', () => go('cigarro'), true]]);
  });

  // ---------- bebidas (só ambiente) ----------
  const SIP_EVERY = 13;   // segundos entre os goles que o personagem dá sozinho
  function sip(d, t) { if (d.n >= Drinks.get(d.k).sips || t - d.sip < 1.8) return; d.n++; d.sip = t; d.next = t + SIP_EVERY; }
  function drinkTick() {
    const t = nowS();
    S.drink.forEach((d, p) => {
      if (!d) return;
      if (d.n < Drinks.get(d.k).sips) { if (t >= d.next) sip(d, t); }
      else if (t - d.sip > 2.4) {   // último gole: larga o copo
        S.drink[p] = null;
        if (S.players[p]) toast(`${S.players[p].name} terminou: ${Drinks.get(d.k).nome}`);
      }
    });
  }
  function doDrink(p, op, k) {
    const d = S.drink[p], t = nowS(), who = S.players[p].name;
    if (op === 'pedir' && k) { S.drink[p] = { k, n: 0, sip: -99, next: t + 8 }; Sfx.pour(); toast(`${who} pediu: ${Drinks.get(k).nome}`); }
    else if (op === 'largar') S.drink[p] = null;
    else if (op === 'gole' && d) sip(d, t);
    else if (op === 'brinde' && d) {   // todo mundo que está com copo levanta junto
      S.drink.forEach(x => { if (x) x.cheers = t; });
      Render.react(3); Sfx.clink(); toast(`${who}: Saúde!`);
    }
    showDrink();
  }
  function showDrink() {
    const d = S.state && S.drink[mySeat()], left = d ? Drinks.get(d.k).sips - d.n : 0, t = d ? (left ? `${left} gole${left > 1 ? 's' : ''}` : 'acabou') : 'nada';
    if ($('drinkName').textContent !== t) $('drinkName').textContent = t;
    $('btnDrink').classList.toggle('lit', !!d);
  }
  $('btnDrink').addEventListener('click', () => {
    if (!S.state || !S.players.length) return;
    Sfx.init();
    const p = mySeat(), d = S.drink[p];
    const go = (op, k) => { if (!S.players[p]) return; doDrink(p, op, k); netSend({ t: 'drink', p, op, k }); };
    const menu = () => openPanel(S.net === 'local' && S.players.length > 1 ? `O que ${S.players[p].name} vai beber?` : 'O que vai ser?', b => {
      b.innerHTML = '<div class="w-grid menu"></div>';
      for (const x of Drinks.LIST) {
        const o = document.createElement('button'); o.type = 'button'; o.className = 'w-item'; const c = document.createElement('canvas'); c.width = c.height = 144; Drinks.icon(c, x.id);
        const s = document.createElement('span'); s.textContent = x.nome; o.append(c, s); o.onclick = () => { $('panel').hidden = true; go('pedir', x.id); }; b.firstChild.appendChild(o);
      }
    });
    if (!d) return menu();
    const left = Drinks.get(d.k).sips - d.n;
    if (!left) return;   // está no último gole, já vai largar
    dialog(Drinks.get(d.k).nome, `Ainda dá ${left} gole${left > 1 ? 's' : ''}. Depois o copo acaba.`,
      [['Largar o copo', () => go('largar')], ['Trocar', menu], ['Brindar', () => go('brinde')], ['Dar um gole', () => go('gole'), true]]);
  });

  // ---------- celular (cassino de mentira, só para quem está esperando) ----------
  P.chips = P.chips && typeof P.chips === 'object' && !Array.isArray(P.chips) ? P.chips : {};
  // quem pode usar agora: no online, eu, se não for a minha vez; no mesmo aparelho, o próximo a jogar
  function waitSeat() {
    const st = S.state;
    if (!st || st.winners || st.mode === 'practice' || S.phase === 'idle' || S.phase === 'over' || S.players.length < 2) return -1;
    if (S.net === 'local') return nextSeat(st, st.current);
    return st.current === S.me ? -1 : S.me;
  }
  let phoneSeat = -1;
  function setPhone(p, on) { S.phone[p] = on; if (p === phoneSeat) netSend({ t: 'phone', p, on }); }
  Phone.init({
    load: k => P.chips[k], save: (k, n) => { P.chips[k] = n; savePrefs(); },
    onClose: () => { if (phoneSeat >= 0) setPhone(phoneSeat, false); phoneSeat = -1; },
  });
  $('btnPhone').addEventListener('click', () => {
    if (Phone.isOpen) return Phone.close();
    const p = waitSeat(); if (p < 0) return;
    Sfx.init(); $('radio').hidden = true; $('chat').hidden = true; phoneSeat = p; setPhone(p, true);
    Phone.open(S.net === 'local' ? p : 0, S.players[p].name);
  });
  function phoneTick() {
    const p = waitSeat(), b = $('btnPhone');
    if (Phone.isOpen && p !== phoneSeat) Phone.close();
    const t = p < 0 ? 'na espera' : S.net === 'local' ? S.players[p].name : 'jogar';
    if ($('phoneName').textContent !== t) $('phoneName').textContent = t;
    if (b.disabled !== p < 0) b.disabled = p < 0;
    b.classList.toggle('lit', Phone.isOpen);
    const solo = !!S.state && S.state.mode === 'practice'; if (b.hidden !== solo) b.hidden = solo;
  }

  // ---------- ambientes ----------
  function sceneCards(box, pick) {
    box.innerHTML = '';
    for (const [k, s] of Object.entries(Scenes.LIST)) {
      const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('span');
      b.type = 'button'; b.className = 'scene' + (k === S.settings.scene ? ' on' : ''); c.width = 248; c.height = 128; Scenes.thumb(c, k); n.textContent = s.nome; b.append(c, n);
      b.onclick = () => { S.settings.scene = k; Render.setScene(k); box.querySelectorAll('.scene').forEach(x => x.classList.toggle('on', x === b)); pick(k); };
      box.appendChild(b);
    }
  }
  function scenePanel() {
    openPanel('Trocar ambiente', b => {
      b.innerHTML = '<div class="scenes big"></div>';
      sceneCards(b.firstChild, k => { P.scene = k; savePrefs(); if (S.net === 'host') Net.broadcast({ t: 'scene', scene: k }); $('panel').hidden = true; });
    });
  }

  $('btnRadio').addEventListener('click', () => Radio.toggle());
  $('btnSound').addEventListener('click', () => { Sfx.init(); Sfx.setMuted(!Sfx.muted); $('btnSound').setAttribute('aria-pressed', Sfx.muted); });
  $('btnMenu').addEventListener('click', () => {
    if (S.net === 'guest') return dialog('Sair da partida?', 'Você vai se desconectar da sala.', [['Continuar jogando', null], ['Sair da sala', toMenu, true]]);
    const btns = [['Continuar jogando', null], ['Nova partida', () => (S.net === 'host' ? hostStart(0) : rematch())]];
    btns.push(['Trocar ambiente', scenePanel]);
    if (S.net === 'host') btns.push(['Voltar à sala', backToRoom]);
    btns.push(['Sair para o menu', toMenu, true]);
    dialog('Menu', S.net === 'local' ? 'A partida atual será perdida se você sair.' : 'Sair desconecta todos os jogadores da sala.', btns);
  });

  // ---------- contas, perfil e ranking ----------
  function renderAcct() {
    const p = Profiles.current(), box = $('acct');
    if (p) {
      box.innerHTML = `<div class="who">${esc(p.name)}</div><div class="rank">${esc(Profiles.rankOf(p.rating))} · ${p.rating} pts · nível ${Profiles.level(p.xp)}</div>
        <div class="row"><button id="aProf">Perfil</button><button id="aRank">Ranking</button><button id="aOut">Sair</button></div>`;
      $('aProf').onclick = profilePanel; $('aOut').onclick = () => { Profiles.logout(); renderAcct(); renderSeatInputs(); toast('Você saiu da conta'); };
    } else {
      box.innerHTML = `<div class="rank">Jogando como convidado</div><div class="note">Entre para guardar pontos e duelos.</div>
        <div class="row"><button id="aLogin" class="primary">Entrar ou criar conta</button><button id="aRank">Ranking</button></div>`;
      $('aLogin').onclick = loginPanel;
    }
    $('aRank').onclick = rankingPanel;
  }
  function loginPanel() {
    openPanel('Entrar', b => {
      b.innerHTML = `<p class="note">A conta fica salva neste navegador (sem servidor). Para usar em outro aparelho, exporte pelo Perfil.</p>
        <label class="field">Nome <input id="lgName" maxlength="16" autocomplete="username"></label>
        <label class="field">PIN (4 a 8 números) <input id="lgPin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password"></label>
        <p class="err" id="lgErr" role="alert"></p>
        <div class="row end"><button id="lgCreate">Criar conta</button><button id="lgEnter" class="primary">Entrar</button></div>`;
      const done = r => {
        if (r.err) { $('lgErr').textContent = r.err; return; }
        $('panel').hidden = true; renderAcct(); renderSeatInputs(); toast(`Bem-vindo, ${r.ok.name}!`);
      };
      $('lgEnter').onclick = () => done(Profiles.login($('lgName').value, $('lgPin').value));
      $('lgCreate').onclick = () => done(Profiles.create($('lgName').value, $('lgPin').value));
      $('lgPin').addEventListener('keydown', e => { if (e.key === 'Enter') $('lgEnter').click(); });
      setTimeout(() => $('lgName').focus(), 30);
    });
  }
  function profilePanel() {
    const p = Profiles.current(); if (!p) return loginPanel();
    openPanel(p.name, b => {
      const games = p.wins + p.losses, pct = games ? Math.round(p.wins / games * 100) : 0;
      const k = [[p.rating, 'pontos de ranking'], [Profiles.rankOf(p.rating), 'patente'], [Profiles.level(p.xp), `nível (${p.xp} XP)`], [p.wins, 'vitórias'],
        [p.losses, 'derrotas'], [pct + '%', 'aproveitamento'], [p.pot, 'bolas encaçapadas'], [p.fouls, 'faltas']];
      const fmt = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      b.innerHTML = `<div class="kpis">${k.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
        <h3>Duelos recentes</h3>
        <ul class="hist">${p.history.length ? p.history.map(h => `<li><span class="r ${h.won ? 'v' : 'd'}">${h.won ? 'V' : 'D'}</span>
          <span>${esc(h.mode)} · ${esc(h.players.filter(n => n.toLowerCase() !== p.name.toLowerCase()).join(', ') || '—')}<small>${esc(fmt(h.d))}${h.score ? ` · ${h.score} pts na partida` : ''}${h.reason ? ' · ' + esc(h.reason) : ''}</small></span>
          <span class="dl">${h.delta >= 0 ? '+' : ''}${h.delta}</span></li>`).join('') : '<li class="note">Nenhum duelo ainda. Jogue uma partida (Bola 8, Bola 9, Bola da vez ou Mata-mata).</li>'}</ul>
        <details class="help"><summary>Levar a conta para outro aparelho</summary>
          <p class="note">Copie o código abaixo e cole em “Importar” no outro aparelho.</p>
          <textarea id="exCode" readonly></textarea>
          <div class="row"><button id="exCopy">Copiar código</button></div>
          <p class="note">Importar uma conta:</p><textarea id="imCode" placeholder="Cole aqui o código exportado"></textarea>
          <div class="row"><button id="imGo">Importar</button><span class="err" id="imErr"></span></div>
        </details>`;
      $('exCode').value = Profiles.exportCode(p);
      $('exCopy').onclick = () => navigator.clipboard?.writeText($('exCode').value).then(() => toast('Código copiado'), () => { $('exCode').select(); toast('Selecione e copie o código'); });
      $('imGo').onclick = () => { const r = Profiles.importCode($('imCode').value); $('imErr').textContent = r.err || `Conta ${r.ok.name} importada. Entre com o PIN dela.`; renderAcct(); };
    });
  }
  function rankingPanel() {
    openPanel('Ranking do bar', b => {
      const list = Profiles.all(), cur = Profiles.current();
      b.innerHTML = list.length ? `<p class="note">Contas deste aparelho. Vitória contra quem tem mais pontos vale mais.</p>
        <table class="rank-t"><thead><tr><th>#</th><th>Jogador</th><th>Patente</th><th>Pontos</th><th>V/D</th></tr></thead><tbody>
        ${list.map((p, i) => `<tr class="${cur && cur.id === p.id ? 'me' : ''}"><td>${i + 1}</td><td>${esc(p.name)}</td><td>${esc(Profiles.rankOf(p.rating))}</td><td>${p.rating}</td><td>${p.wins}/${p.losses}</td></tr>`).join('')}
        </tbody></table>` : '<p class="note">Ainda não há contas neste aparelho. Crie a sua em “Entrar ou criar conta”.</p>';
    });
  }

  // ---------- lobby ----------
  function renderSeatInputs() {
    const n = S.settings.mode === 'practice' ? 1 : S.settings.n, cur = Profiles.current(), box = $('seatInputs');
    const keep = [...box.querySelectorAll('input')].map(i => i.value);
    box.innerHTML = [...Array(n)].map((_, i) => `<div class="seat-in"><button type="button" class="av-btn" data-i="${i}" title="Mudar visual" aria-label="Mudar visual do jogador ${i + 1}"><canvas width="88" height="112"></canvas></button><label class="field">Jogador ${i + 1}${i === 0 && cur ? ' (você)' : ''}<input id="seat${i}" maxlength="16" list="profNames" placeholder="Jogador ${i + 1}"></label></div>`).join('')
      + `<datalist id="profNames">${Profiles.all().map(p => `<option value="${esc(p.name)}"></option>`).join('')}</datalist>`;
    for (let i = 0; i < n; i++) {
      const el = $('seat' + i);
      el.value = i === 0 && cur ? cur.name : (keep[i] != null && keep[i] !== '' ? keep[i] : (P.names[i] || ''));
      if (i === 0 && cur) el.readOnly = true;
    }
    box.querySelectorAll('.av-btn').forEach(b => {
      const i = +b.dataset.i, paint = () => Looks.draw(b.firstChild, seatLook(i), 'bust');
      paint(); b.onclick = () => wardrobe(i, `Visual de ${$('seat' + i).value.trim() || 'Jogador ' + (i + 1)}`, paint);
    });
  }
  function readLobby() {
    const n = S.settings.mode === 'practice' ? 1 : S.settings.n;
    for (let i = 0; i < n; i++) { const el = $('seat' + i); if (el) P.names[i] = el.value.trim().slice(0, 16); }
    Object.assign(P, { mode: S.settings.mode, n: S.settings.n, timer: S.settings.timer, aim: S.settings.aim, cloth: S.settings.cloth, scene: S.settings.scene, cue: S.myCue });
    savePrefs();
  }
  function modeChanged() {
    const st = S.settings, counts = allowedCounts(st.mode);
    if (!counts.includes(st.n)) st.n = counts[0];
    fillSelect($('selCount'), counts.map(c => [c, c === 1 ? '1 (sozinho)' : `${c} jogadores${st.mode === 'eight' && c === 4 ? ' (duplas)' : ''}`]), st.n);
    $('selCount').disabled = counts.length < 2;
    $('modeDesc').textContent = MODES[st.mode].desc;
    $('startLocal').textContent = st.mode === 'practice' ? 'Começar treino' : 'Começar partida';
    if (S.net === 'local') {
      setNetButtons(true);
      $('netStatus').textContent = st.mode === 'practice' ? 'O Treino é só no mesmo aparelho. Na sala online o anfitrião escolhe o modo.' : '';
    }
    renderSeatInputs(); readLobby();
    if (!$('lobby').hidden) S.state = demoState();
  }
  function buildLobby() {
    fillSelect($('selMode'), Object.entries(MODES).map(([k, m]) => [k, m.nome]), S.settings.mode);
    fillSelect($('selTimer'), TIMERS, S.settings.timer);
    fillSelect($('selAim'), AIMS, S.settings.aim);
    $('selMode').onchange = e => { S.settings.mode = e.target.value; modeChanged(); };
    $('selCount').onchange = e => { S.settings.n = +e.target.value; renderSeatInputs(); readLobby(); };
    $('selTimer').onchange = e => { S.settings.timer = +e.target.value; readLobby(); };
    $('selAim').onchange = e => { S.settings.aim = e.target.value; readLobby(); };
    const cs = $('clothSeg'); cs.innerHTML = '';
    for (const [k, c] of Object.entries(CLOTHS)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = k === S.settings.cloth ? 'on' : '';
      b.innerHTML = `<span class="sw" style="background:${c.base}"></span>`; b.appendChild(document.createTextNode(c.nome));
      b.onclick = () => { S.settings.cloth = k; Render.setCloth(k); cs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); readLobby(); };
      cs.appendChild(b);
    }
    sceneCards($('sceneGrid'), readLobby);
    cueCards($('cueGrid'), S.myCue, id => { S.myCue = id; readLobby(); });
    document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
      document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
      $('tabLocal').hidden = b.dataset.tab !== 'local'; $('tabOnline').hidden = b.dataset.tab !== 'online';
    });
    renderAcct(); modeChanged();
  }
  $('startLocal').addEventListener('click', () => {
    Sfx.init(); readLobby();
    const st = S.settings, n = st.mode === 'practice' ? 1 : st.n, used = new Set();
    S.players = [...Array(n)].map((_, i) => {
      let name = (($('seat' + i) || {}).value || '').trim().slice(0, 16) || `Jogador ${i + 1}`;
      while (used.has(name.toLowerCase())) name = name.slice(0, 13) + ' ' + (i + 1);
      used.add(name.toLowerCase());
      const prof = Profiles.find(name);
      return { name, cue: i === 0 ? S.myCue : cueById(P.cues[i]).id, look: seatLook(i), rating: prof ? prof.rating : 1000 };
    });
    S.net = 'local'; S.me = 0;
    startGame(newGame(st.mode, seed(), 0, { n, timer: st.timer, aim: st.aim }));
  });

  // ---------- laço principal ----------
  let last = performance.now();
  const STRIKE_BACK = 0.24, STRIKE_FWD = 0.07;
  const aimGap = p => 0.014 + 0.2 * Math.max(0, Math.min(1, p));   // o taco recua conforme a força escolhida
  function cueView() {
    const st = S.state;
    if (!st || !S.players.length) return null;
    if (S.phase === 'strike') {
      // recua um pouco mais (proporcional à força) e depois desce o taco na branca
      const t = S.strike.t, g0 = aimGap(S.strike.shot.pull), back = g0 + 0.03 + 0.09 * S.strike.shot.pull;
      const gap = t < STRIKE_BACK ? g0 + (back - g0) * Math.sin(t / STRIKE_BACK * Math.PI / 2)
        : back * (1 - Math.pow(Math.min(1, (t - STRIKE_BACK) / STRIKE_FWD), 2));
      return { angle: S.strike.shot.a, gap: Math.max(0.001, gap), cue: cueOf(st.current) };
    }
    if (S.phase !== 'aim' || st.winners) return null;
    if (myTurn()) return { angle: S.aim.angle, gap: aimGap(S.power), cue: cueOf(st.current) };
    if (S.remoteAim) return { angle: +S.remoteAim.a, gap: aimGap(+S.remoteAim.pull || 0), cue: cueOf(st.current) };
    return null;
  }
  function legalFirst(id) {
    const st = S.state, p = st.current;
    if (st.mode === 'practice' || st.mode === 'cutthroat') return true;
    if (st.mode === 'nine' || st.mode === 'rotation') return id === lowestBall(st);
    if (onEight(st, p)) return id === 8;
    const g = st.groups[p % 2];
    if (!g) return id !== 8 || st.isBreak;
    return groupOf(id) === g;
  }
  function tick(dt) {
    if (S.phase === 'strike') { S.strike.t += dt; if (S.strike.t >= STRIKE_BACK + STRIKE_FWD) applyShot(S.strike.shot); }
    if (S.phase === 'sim') {
      simulate(dt);
      let sum = 0; if (S.state) for (const b of S.state.balls) if (!b.out) sum += Math.hypot(b.vx, b.vy);
      Sfx.roll(sum);
    } else Sfx.roll(0);
    for (const f of S.falls) f.t += dt;
    S.falls = S.falls.filter(f => f.t < 0.3);
    if (S.aimDirty) sendAim();
    if ((S.lblT = (S.lblT || 0) + dt) > 0.5) { S.lblT = 0; const r = Radio.state; $('radioName').textContent = r.cur ? (r.playing ? 'tocando' : 'pausado') : 'desligado'; }
    if (S.state && S.phase !== 'idle') { drinkTick(); showSmoke(); showDrink(); phoneTick(); }
    timerTick();
  }
  function draw() {
    const cue = cueView(), st = S.state;
    Render.frame({
      state: st, falls: S.falls,
      people: S.phase === 'idle' ? null : S.players.map((p, i) => ({ fit: lookOf(i), smoke: smokeOf(i), drink: S.drink[i] || null, phone: !!S.phone[i], active: S.players.length > 1 && !st.winners && st.current === i })),
      hand: st && st.ballInHand && S.phase === 'aim' && !st.winners, handOk: S.handOk,
      cue, guide: cue && S.phase === 'aim' ? { angle: cue.angle, aim: cue.cue.aim, legal: legalFirst, mode: st.aim || 'normal' } : null,
    });
  }
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    tick(dt); draw();
    requestAnimationFrame(loop);
  }
  // aba em segundo plano: a simulação continua (importante no online)
  setInterval(() => {
    if (document.hidden && (S.phase === 'sim' || S.phase === 'strike' || (S.phase === 'aim' && S.state && S.state.timer))) {
      const now = performance.now(); tick(Math.min(0.25, (now - last) / 1000)); last = now;
    }
  }, 100);

  new ResizeObserver(() => { Render.layout(); if (S.state && !S.inRoom && $('lobby').hidden) updateHUD(); }).observe($('stage'));
  Render.layout();
  S.state = demoState();
  if (location.protocol === 'file:') $('fileWarn').hidden = false;
  Radio.init({
    note: t => toast(t, 3500),
    alert: (title, text, act) => dialog(title, text, act ? [['Agora não', null], [act[0], act[1], true]] : [['Entendi', null, true]]),
    auth: () => S.net !== 'guest',
    name: () => (S.net !== 'local' && S.players[S.me] ? S.players[S.me].name : myName()),
    publish: st => { if (S.net === 'host') Net.broadcast({ t: 'rstate', st }); },
    request: m => Net.send(m),
    sys: t => { if (S.net === 'host') { Net.broadcast({ t: 'rnote', text: t }); addChat('', t, true); } toast(t); },
  });
  buildLobby();
  requestAnimationFrame(loop);
  window.__S = S; window.__dbg = { tick, draw };
}
