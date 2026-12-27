'use strict';
/*
  Celular: joguinhos de cassino para passar o tempo enquanto o adversário joga.
  As fichas são de mentira: não valem dinheiro, não se compram e acabou, é só pedir mais.
  O resultado é decidido (e guardado) na hora da aposta; a animação só mostra. Assim, se chegar
  a sua vez no meio de um giro, ninguém perde ficha.
*/
const Phone = (() => {
  const $ = id => document.getElementById(id);
  const cfg = { load: () => null, save: () => {}, onClose: () => {} };
  const START = 500, REFILL = 200, BETS = [5, 10, 25, 50, 100];
  let key = 0, bet = 10, app = 'home', busy = false, run = 0, spinRot = 0;
  const hands = {};   // mão de 21 em andamento, por jogador
  const rnd = n => Math.floor(Math.random() * n);
  const chips = () => { const c = cfg.load(key); return Number.isFinite(c) && c >= 0 ? Math.floor(c) : START; };
  const setChips = n => cfg.save(key, Math.max(0, Math.min(9999999, Math.floor(n))));

  // ---------- regras (puras, para dar para conferir as contas) ----------
  const SYMS = [['🍒', 5, 5], ['🍋', 5, 8], ['🍺', 4, 15], ['🔔', 3, 30], ['🎱', 2, 80], ['7️⃣', 1, 500]];   // símbolo, peso (de 20), prêmio da trinca
  function reel() { let k = rnd(20); for (let i = 0; i < SYMS.length; i++) { if ((k -= SYMS[i][1]) < 0) return i; } return 0; }
  function slotPay(r) {   // quantas vezes a aposta volta
    if (r[0] === r[1] && r[1] === r[2]) return SYMS[r[0]][2];
    if (r.filter(x => x === 4).length === 2) return 3;
    if (r.filter(x => x === 0).length === 2) return 2;
    return 0;
  }
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const colorOf = n => (n === 0 ? 'verde' : RED.has(n) ? 'vermelho' : 'preto');
  function roulettePay(kind, n) {
    if (/^n\d+$/.test(kind)) return +kind.slice(1) === n ? 36 : 0;
    if (n === 0) return 0;
    const win = { vermelho: RED.has(n), preto: !RED.has(n), par: n % 2 === 0, impar: n % 2 === 1, d1: n <= 12, d2: n > 12 && n <= 24, d3: n > 24 }[kind];
    return win ? (kind[0] === 'd' ? 3 : 2) : 0;
  }
  const card = () => ({ r: 1 + rnd(13), s: rnd(4) });
  function total(cs) { let t = 0, a = 0; for (const c of cs) { t += c.r === 1 ? 11 : Math.min(10, c.r); if (c.r === 1) a++; } while (t > 21 && a) { t -= 10; a--; } return t; }
  const natural = cs => cs.length === 2 && total(cs) === 21;

  // ---------- telas ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const btn = (t, fn, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = cls; b.onclick = fn; return b; };
  function say(t, win) { const e = $('phMsg'); if (e) { e.textContent = t; e.className = 'ph-msg' + (win ? ' win' : ''); } }
  function money(n = chips()) { $('phChips').textContent = n.toLocaleString('pt-BR'); }
  function betRow(box) {
    const r = document.createElement('div'); r.className = 'ph-bets';
    for (const b of BETS) r.appendChild(btn(String(b), () => { if (busy || hands[key]) return; bet = b; r.querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.textContent === bet)); }, b === bet ? 'on' : ''));
    box.appendChild(r);
  }
  function pay(cost) {   // tira a aposta; sem saldo, avisa
    if (chips() < cost) { say(chips() < BETS[0] ? 'Fichas acabaram. Volte e peça mais.' : 'Fichas insuficientes. Diminua a aposta.'); return false; }
    setChips(chips() - cost); money(); return true;
  }
  function screen(name) {
    app = name; busy = false; run++;
    $('phBack').hidden = name === 'home';
    $('phTitle').textContent = { home: 'Cassino do Bar', slot: 'Caça-níquel', wheel: 'Roleta', bj: 'Vinte e um' }[name];
    const b = $('phBody'); b.innerHTML = ''; money();
    ({ home, slot, wheel, bj })[name](b);
  }
  function home(b) {
    for (const [k, i, n, d] of [['slot', '🎰', 'Caça-níquel', 'três iguais pagam até 500×'], ['wheel', '🎡', 'Roleta', 'cor, dúzia ou número'], ['bj', '🃏', 'Vinte e um', 'chegue perto sem passar']]) {
      const o = btn('', () => screen(k), 'ph-app'); o.innerHTML = `<i>${i}</i><span><b>${n}</b><small>${d}</small></span>`; b.appendChild(o);
    }
    if (chips() < BETS[0] && !hands[key]) b.appendChild(btn(`Pedir ${REFILL} fichas ao garçom`, () => { setChips(chips() + REFILL); screen('home'); }, 'primary'));
    const p = document.createElement('p'); p.className = 'ph-note'; p.textContent = 'Fichas de mentira: não valem dinheiro.'; b.appendChild(p);
  }

  function slot(b) {
    b.innerHTML = '<div class="ph-reels"><span>🎱</span><span>🍺</span><span>🎱</span></div><p id="phMsg" class="ph-msg" role="status">Escolha a aposta e gire</p>';
    betRow(b);
    b.appendChild(btn('Girar', async () => {
      if (busy || !pay(bet)) return;
      busy = true; const my = run, cost = bet, r = [reel(), reel(), reel()], x = slotPay(r), els = [...b.querySelectorAll('.ph-reels span')];
      if (x) setChips(chips() + x * cost);
      say('Girando…'); els.forEach(e => { e.className = 'spin'; });
      const roll = setInterval(() => els.forEach(e => { if (e.className === 'spin') e.textContent = SYMS[rnd(SYMS.length)][0]; }), 70);
      for (let i = 0; i < 3; i++) { await wait(i ? 380 : 650); if (my !== run) { clearInterval(roll); return; } els[i].className = ''; els[i].textContent = SYMS[r[i]][0]; Sfx.beep(false); }
      clearInterval(roll); busy = false; money();
      if (x) { els.forEach(e => { e.className = 'hit'; }); Sfx.coins(); }
      say(x ? `Ganhou ${x * cost} fichas (${x}×)!` : 'Não foi dessa vez.', !!x);
    }, 'primary ph-go'));
    const d = document.createElement('details'); d.innerHTML = '<summary>Tabela de prêmios</summary>';
    const t = document.createElement('p'); t.className = 'ph-note'; t.textContent = SYMS.map(([s, , p]) => `${s}${s}${s} ${p}×`).join(' · ') + ' · duas 🎱 3× · duas 🍒 2×'; d.appendChild(t); b.appendChild(d);
  }

  function drawWheel(c, rot, ball) {
    const x = c.getContext('2d'), R = c.width / 2, st = Math.PI * 2 / 37;
    x.setTransform(1, 0, 0, 1, R, R); x.clearRect(-R, -R, 2 * R, 2 * R);
    x.beginPath(); x.arc(0, 0, R - 2, 0, 7); x.fillStyle = '#5b2a14'; x.fill();
    WHEEL.forEach((n, i) => {
      const a = rot + i * st - Math.PI / 2;
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R - 14, a - st / 2, a + st / 2); x.closePath(); x.fillStyle = { verde: '#1f8f55', vermelho: '#c0302b', preto: '#17161a' }[colorOf(n)]; x.fill();
      x.save(); x.rotate(a + Math.PI / 2); x.fillStyle = '#fff'; x.font = '700 15px Barlow, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(n, 0, -R + 32); x.restore();
    });
    x.beginPath(); x.arc(0, 0, R * 0.55, 0, 7); x.fillStyle = '#7a3e1d'; x.fill(); x.beginPath(); x.arc(0, 0, R * 0.16, 0, 7); x.fillStyle = '#d8b45a'; x.fill();
    if (ball != null) { const a = ball - Math.PI / 2; x.beginPath(); x.arc(Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, 8, 0, 7); x.fillStyle = '#fff'; x.fill(); }
    x.beginPath(); x.moveTo(-9, -R); x.lineTo(9, -R); x.lineTo(0, -R + 16); x.closePath(); x.fillStyle = '#ffd86b'; x.fill();
  }
  function wheel(b) {
    b.innerHTML = '<canvas id="phWheel" width="320" height="320" aria-label="Roleta"></canvas><p id="phMsg" class="ph-msg" role="status">Escolha a aposta e onde jogar</p>';
    const c = $('phWheel'); drawWheel(c, spinRot, null); betRow(b);
    const play = async kind => {
      if (busy || !pay(bet)) return;
      busy = true; const my = run, cost = bet, n = rnd(37), x = roulettePay(kind, n);
      if (x) setChips(chips() + x * cost);
      say('Girando…');
      const from = spinRot % (Math.PI * 2), to = -WHEEL.indexOf(n) * Math.PI * 2 / 37 + Math.PI * 2 * 5, t0 = performance.now(), D = 3000;
      await new Promise(done => { const f = now => {
        if (my !== run) return done();
        const q = Math.min(1, Math.max(0, now - t0) / D), e = 1 - Math.pow(1 - q, 3); spinRot = from + (to - from) * e; drawWheel(c, spinRot, (1 - e) * -Math.PI * 12);
        q < 1 ? requestAnimationFrame(f) : done();
      }; requestAnimationFrame(f); });
      if (my !== run) return;
      busy = false; money(); if (x) Sfx.coins(); else Sfx.beep(false);
      say(`Deu ${n} ${colorOf(n)}. ${x ? `Ganhou ${x * cost} fichas!` : 'Não foi dessa vez.'}`, !!x);
    };
    const g = document.createElement('div'); g.className = 'ph-grid';
    for (const [k, t] of [['vermelho', 'Vermelho 2×'], ['preto', 'Preto 2×'], ['par', 'Par 2×'], ['impar', 'Ímpar 2×'], ['d1', '1–12 3×'], ['d2', '13–24 3×'], ['d3', '25–36 3×']]) g.appendChild(btn(t, () => play(k), 'ph-' + k));
    const num = document.createElement('div'); num.className = 'ph-num';
    num.innerHTML = `<select id="phNum" aria-label="Número">${[...Array(37)].map((_, i) => `<option>${i}</option>`).join('')}</select>`; num.appendChild(btn('Número 36×', () => play('n' + $('phNum').value))); g.appendChild(num);
    b.appendChild(g);
  }

  function bj(b) {
    const show = c => { const e = document.createElement('span'); if (!c) { e.className = 'ph-card back'; return e; } e.className = 'ph-card' + (c.s === 1 || c.s === 2 ? ' red' : ''); e.textContent = ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[c.r] || c.r) + '♠♥♦♣'[c.s]; return e; };
    const row = (t, cs, hide) => { const w = document.createElement('div'); w.className = 'ph-hand'; const l = document.createElement('small'); l.textContent = t; const r = document.createElement('div'); cs.forEach((c, i) => r.appendChild(show(hide && i ? null : c))); w.append(l, r); return w; };
    let last = null;
    const settle = h => {
      while (total(h.me) <= 21 && !natural(h.me) && total(h.bank) < 17) h.bank.push(card());
      const m = total(h.me), k = total(h.bank); let back = 0, t;
      if (m > 21) t = `Passou de 21 (${m}).`;
      else if (natural(h.me) && !natural(h.bank)) { back = Math.floor(h.bet * 2.5); t = 'Vinte e um de mão!'; }
      else if (natural(h.bank) && !natural(h.me)) t = 'A banca fez 21 de mão.';
      else if (k > 21) { back = h.bet * 2; t = `A banca passou (${k}).`; }
      else if (m > k) { back = h.bet * 2; t = `${m} contra ${k}.`; }
      else if (m === k) { back = h.bet; t = `Empate em ${m}. Aposta devolvida.`; }
      else t = `${m} contra ${k}. A banca levou.`;
      if (back) setChips(chips() + back);
      if (back > h.bet) Sfx.coins(); else Sfx.beep(false);
      delete hands[key]; last = { ...h, t: back > h.bet ? `${t} Ganhou ${back} fichas!` : t, win: back > h.bet }; paint();
    };
    function paint() {
      b.innerHTML = ''; money();
      const h = hands[key], v = h || last;
      if (v) { b.appendChild(row(h ? 'Banca' : `Banca: ${total(v.bank)}`, h ? [v.bank[0], v.bank[0]] : v.bank, !!h)); b.appendChild(row(`Você: ${total(v.me)}`, v.me)); }
      const p = document.createElement('p'); p.id = 'phMsg'; p.className = 'ph-msg'; p.setAttribute('role', 'status'); b.appendChild(p);
      say(h ? `Aposta: ${h.bet}` : last ? last.t : 'Chegue o mais perto de 21 sem passar', !h && last && last.win);
      const a = document.createElement('div'); a.className = 'ph-acts';
      if (h) {
        a.appendChild(btn('Pedir carta', () => { h.me.push(card()); if (total(h.me) >= 21) settle(h); else paint(); }, 'primary'));
        a.appendChild(btn('Parar', () => settle(h)));
        if (h.me.length === 2 && chips() >= h.bet) a.appendChild(btn('Dobrar', () => { if (!pay(h.bet)) return; h.bet *= 2; h.me.push(card()); settle(h); }));
      } else {
        betRow(b);
        a.appendChild(btn('Dar as cartas', () => { if (!pay(bet)) return; const n = hands[key] = { bet, me: [card(), card()], bank: [card(), card()] }; Sfx.beep(false); if (natural(n.me) || natural(n.bank)) settle(n); else paint(); }, 'primary ph-go'));
      }
      b.appendChild(a);
    }
    paint();
  }

  // ---------- abrir e fechar ----------
  function open(k, owner) { key = k; $('phOwner').textContent = owner; $('phone').hidden = false; screen('home'); if (hands[key]) screen('bj'); }
  function close() { if ($('phone').hidden) return; run++; busy = false; $('phone').hidden = true; cfg.onClose(); }
  function init(o) { Object.assign(cfg, o); $('phClose').onclick = close; $('phBack').onclick = () => screen('home'); }
  return { init, open, close, get isOpen() { return !$('phone').hidden; }, rules: { SYMS, slotPay, roulettePay, total, natural } };
})();
