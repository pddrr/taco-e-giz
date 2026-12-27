'use strict';
/* Desenho: mesa (pré-renderizada), bolas com rotação 3D sombreadas por pixel, taco e linhas de mira. */

const BALL_HEX = ['#f3efe2', '#f4c21a', '#1b4fc6', '#d42a2a', '#5a2a92', '#f2731c', '#0f8a48', '#7a1c1c', '#121212',
  '#f4c21a', '#1b4fc6', '#d42a2a', '#5a2a92', '#f2731c', '#0f8a48', '#7a1c1c'];
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const BALL_RGB = BALL_HEX.map(hex2rgb);
const WHITE = hex2rgb('#f6f2e6');

const CLOTHS = {
  verde: { nome: 'Verde', base: '#14724a', light: '#1f9160', cushion: '#0d5a39' },
  azul: { nome: 'Azul torneio', base: '#1a5f9e', light: '#2779c2', cushion: '#124a7c' },
  vinho: { nome: 'Vinho', base: '#7a1f2e', light: '#99303f', cushion: '#5d1522' },
};

/*
  Tacos: cada um tem 12 pontos distribuídos em Força, Efeito, Mira e Controle (1 a 5).
  Assim nenhum é melhor em tudo: ganhar num atributo custa em outro.
  - Força: velocidade máxima da tacada.
  - Efeito: quanto o ponto de batida gira a bola.
  - Mira: precisão (menos tremida em tacadas fortes) e tamanho da linha de mira.
  - Controle: baixa deflexão — com efeito lateral, a branca sai mais perto de onde você mirou.
*/
const CUE_SCALE = {
  p: [0, 0.86, 0.93, 1.0, 1.07, 1.14],
  e: [0, 0.72, 0.86, 1.0, 1.14, 1.28],
  m: [0, 0.8, 0.9, 1.0, 1.2, 1.45],
  c: [0, 1.45, 1.22, 1.0, 0.72, 0.42],
};
const CUES = [
  ['classico', 'Clássico', 'Freijó e marfim. Equilibrado em tudo.', [3, 3, 3, 3], { fore: '#c99a5b', butt: '#5b2a14', inlay: '#f1e6cc', wrap: '#222', ring: '#d8c08a' }],
  ['carbono', 'Carbono Pro', 'Fibra de carbono de baixa deflexão: o efeito sai onde você mira, mas a tacada é mais leve e a linha é curta.', [2, 3, 2, 5], { fore: '#2a2d33', butt: '#16181c', inlay: '#4aa3df', wrap: '#0c0d10', ring: '#9aa3ad' }],
  ['martelo', 'Martelo', 'Taco de quebra: força bruta, quase nenhum efeito.', [5, 1, 3, 3], { fore: '#b23a2b', butt: '#3a1410', inlay: '#f0d48a', wrap: '#5c5c5c', ring: '#e0e0e0' }],
  ['aprendiz', 'Aprendiz', 'Linha de mira longa e tacada firme. Pouca força e pouco efeito.', [2, 2, 5, 3], { fore: '#e2c48f', butt: '#3c6e47', inlay: '#fff', wrap: '#3c6e47', ring: '#fff' }],
  ['ebano', 'Ébano Massé', 'Muito efeito, mas a branca desvia: para quem tem controle.', [3, 5, 2, 2], { fore: '#1a1310', butt: '#0e0a08', inlay: '#e8dcc0', wrap: '#7a1c1c', ring: '#c9a45a' }],
  ['casa', 'Taco da Casa', 'O do bar, meio empenado. Bate forte e gira bem, mas é rebelde.', [4, 4, 2, 2], { fore: '#a8794a', butt: '#6b4a2c', inlay: '#d9c7a3', wrap: '#2b2b2b', ring: '#8c8c8c' }],
  ['bambu', 'Bambu Leve', 'Levinho e preciso no efeito. Para tacadas de toque, não de força.', [1, 4, 3, 4], { fore: '#d8c27a', butt: '#9c8a3e', inlay: '#5b6b2e', wrap: '#5b6b2e', ring: '#f3e7b0' }],
  ['agulha', 'Agulha', 'Ponteira fina, mira cirúrgica. Efeito contido.', [3, 2, 4, 3], { fore: '#cfd6dc', butt: '#38424c', inlay: '#e2543f', wrap: '#1d2329', ring: '#ffffff' }],
  ['reliquia', 'Relíquia Dourada', 'Pesado e bonito: muita força, efeito médio, deflexão alta.', [4, 3, 3, 2], { fore: '#e0b65a', butt: '#5a3a0c', inlay: '#fff3c4', wrap: '#2a1a06', ring: '#ffd86b' }],
].map(([id, nome, desc, pts, c]) => ({
  id, nome, desc, pts, c,
  power: CUE_SCALE.p[pts[0]], spin: CUE_SCALE.e[pts[1]], aim: CUE_SCALE.m[pts[2]], squirt: CUE_SCALE.c[pts[3]],
}));
const cueById = id => CUES.find(c => c.id === id) || CUES[0];

const Render = (() => {
  let cv, ctx, dpr = 1, view = { cx: 0, cy: 0, s: 100, rot: false, w: 0, h: 0 };
  let staticCv = null, cloth = 'verde';
  let pix = null;
  const ballCv = {};

  function init(canvas) { cv = canvas; ctx = cv.getContext('2d'); }

  function layout() {
    const r = cv.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    const TW = PHYS.L + 0.34 + 0.4, TH = PHYS.W + 0.34 + 0.32;   // sobra espaço para o cenário
    const rot = r.height > r.width * 1.15;
    const s = 0.98 * (rot ? Math.min(r.width / TH, r.height / TW) : Math.min(r.width / TW, r.height / TH));
    view = { cx: r.width / 2, cy: r.height / 2, s, rot, w: r.width, h: r.height };
    buildStatic();
  }

  function setWorld(c) {
    const { cx, cy, s, rot } = view;
    if (rot) c.setTransform(0, dpr * s, -dpr * s, 0, dpr * cx, dpr * cy);
    else c.setTransform(dpr * s, 0, 0, dpr * s, dpr * cx, dpr * cy);
  }
  function toWorld(X, Y) {
    const { cx, cy, s, rot } = view;
    return rot ? { x: (Y - cy) / s, y: -(X - cx) / s } : { x: (X - cx) / s, y: (Y - cy) / s };
  }
  function setCloth(c) { cloth = c; if (cv) buildStatic(); }

  function buildStatic() {
    staticCv = staticCv || document.createElement('canvas');
    staticCv.width = cv.width; staticCv.height = cv.height;
    const c = staticCv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    setWorld(c);
    const { hx, hy } = PHYS, rail = 0.155, cb = 0.045, col = CLOTHS[cloth];
    const SC = Scenes.LIST[scene], B = bounds();
    SC.floor(c, B, rng(11)); SC.props(c, B, rng(13));
    for (const t of DECOR.tables) drawSideTable(c, t);
    // sombra da mesa
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 40 * dpr; c.shadowOffsetY = 0.03 * view.s * dpr;
    roundRect(c, -hx - rail, -hy - rail, 2 * (hx + rail), 2 * (hy + rail), 0.07); c.fillStyle = '#3b1d0e'; c.fill(); c.restore();
    // madeira
    const wg = c.createLinearGradient(0, -hy - rail, 0, hy + rail);
    SC.frame.forEach((k, i) => wg.addColorStop(i / 2, k));
    roundRect(c, -hx - rail, -hy - rail, 2 * (hx + rail), 2 * (hy + rail), 0.07); c.fillStyle = wg; c.fill();
    const r = rng(7);
    c.lineWidth = 0.002;
    for (let i = 0; i < 140; i++) {
      c.strokeStyle = `rgba(${r() < 0.5 ? '30,12,4' : '150,90,50'},${0.12 + r() * 0.15})`;
      const y = -hy - rail + r() * 2 * (hy + rail);
      c.beginPath(); c.moveTo(-hx - rail, y);
      c.bezierCurveTo(-hx / 2, y + (r() - 0.5) * 0.03, hx / 2, y + (r() - 0.5) * 0.03, hx + rail, y + (r() - 0.5) * 0.02); c.stroke();
    }
    // borda interna da madeira
    c.strokeStyle = 'rgba(255,220,170,.18)'; c.lineWidth = 0.006;
    roundRect(c, -hx - rail + 0.012, -hy - rail + 0.012, 2 * (hx + rail - 0.012), 2 * (hy + rail - 0.012), 0.06); c.stroke();
    // pano (até o fundo das tabelas)
    c.fillStyle = col.cushion; c.fillRect(-hx - cb, -hy - cb, 2 * (hx + cb), 2 * (hy + cb));
    const cg = c.createRadialGradient(0, 0, 0.1, 0, 0, hx * 1.15);
    cg.addColorStop(0, col.light); cg.addColorStop(1, col.base);
    c.fillStyle = cg; c.fillRect(-hx, -hy, 2 * hx, 2 * hy);
    // textura do feltro
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.035)';
      c.fillRect(-hx + r() * 2 * hx, -hy + r() * 2 * hy, 0.004, 0.004);
    }
    // caçapas
    for (const p of TABLE.pockets) {
      const g = c.createRadialGradient(p.x, p.y, 0.005, p.x, p.y, p.draw);
      g.addColorStop(0, '#000'); g.addColorStop(0.75, '#0a0605'); g.addColorStop(1, '#2a1a10');
      c.beginPath(); c.arc(p.x, p.y, p.draw, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    }
    // tabelas (borrachas)
    for (const rl of TABLE.rails) {
      const [ox, oy] = rl.out, P = rl.pts;
      const proj = q => ox ? [ox * (hx + cb), q[1]] : [q[0], oy * (hy + cb)];
      const poly = [P[0], P[1], P[2], P[3], proj(P[3]), proj(P[0])];
      c.beginPath(); poly.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath();
      c.fillStyle = col.cushion; c.fill();
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 0.003;
      c.beginPath(); c.moveTo(P[1][0], P[1][1]); c.lineTo(P[2][0], P[2][1]); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.004;
      c.beginPath(); c.moveTo(P[0][0], P[0][1]); c.lineTo(P[1][0], P[1][1]); c.moveTo(P[2][0], P[2][1]); c.lineTo(P[3][0], P[3][1]); c.stroke();
    }
    // diamantes
    c.fillStyle = '#efe6d2';
    const dm = (x, y) => { c.beginPath(); c.moveTo(x, y - 0.011); c.lineTo(x + 0.007, y); c.lineTo(x, y + 0.011); c.lineTo(x - 0.007, y); c.closePath(); c.fill(); };
    const ry = hy + cb + (rail - cb) / 2, rx = hx + cb + (rail - cb) / 2;
    for (let i = 1; i < 8; i++) if (i !== 4) { const x = -hx + i * PHYS.L / 8; dm(x, -ry); dm(x, ry); }
    for (let i = 1; i < 4; i++) { const y = -hy + i * PHYS.W / 4; dm(-rx, y); dm(rx, y); }
    // linha de saída e marca do pé
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 0.003;
    c.beginPath(); c.moveTo(HEAD_X, -hy); c.lineTo(HEAD_X, hy); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (const x of [HEAD_X, FOOT_X]) { c.beginPath(); c.arc(x, 0, 0.005, 0, Math.PI * 2); c.fill(); }
    for (const k of DECOR.chalk) drawChalk(c, k);
    // vinheta (luz do lustre sobre a mesa), desenhada por cima das pessoas
    vignCv = vignCv || document.createElement('canvas');
    vignCv.width = cv.width; vignCv.height = cv.height;
    const v = vignCv.getContext('2d'), W = cv.width, H = cv.height;
    const g = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, `rgba(${SC.vig[0]},${SC.vig[1]})`); g.addColorStop(1, `rgba(${SC.vig[0]},${SC.vig[2]})`);
    v.fillStyle = g; v.fillRect(0, 0, W, H);
  }

  // ---------- cenário ----------
  const DECOR = (() => {
    const { hx, hy } = PHYS;
    return {
      tables: [{ x: -hx - 0.4, y: -hy - 0.16, r: 0.2, kind: 'beer' }, { x: hx + 0.4, y: hy + 0.14, r: 0.21, kind: 'radio' }],
      chalk: [{ x: -hx + 0.34, y: hy + 0.1, a: 0.35 }, { x: hx - 0.6, y: -hy - 0.1, a: -0.5 }, { x: hx + 0.1, y: -0.32, a: 0.15 }],
      radio: { x: hx + 0.37, y: hy + 0.16, w: 0.24, h: 0.14, a: -0.28 },
      people: [
        { x: -0.75, y: hy + 0.55, a: -Math.PI / 2, shirt: '#b83227', skin: '#c68642', hair: '#1b1b1b', beer: true },
        { x: 0.6, y: hy + 0.6, a: -Math.PI / 2, shirt: '#2e75b6', skin: '#8d5524', hair: '#2b1a10', cap: '#e8b923' },
        { x: 0.15, y: -hy - 0.58, a: Math.PI / 2, shirt: '#e9e2cf', skin: '#f1c27d', hair: '#6b3e1f', beer: true, smoke: { k: 'cigarro', t0: -20, npc: true } },
        { x: -1.05, y: -hy - 0.52, a: Math.PI / 2, shirt: '#3f4f63', skin: '#ffdbac', hair: '#c9a227', long: true },
      ].map(({ x, y, a, ...npc }, i) => ({ x, y, a, npc, look: a, ph: i * 1.7, jump: 0 })),
      // lugares dos jogadores nas cabeceiras; sem jogador, os dois primeiros têm fregueses
      seats: [
        { x: -hx - 0.62, y: 0.38, a: 0, npc: { shirt: '#7d3c98', skin: '#e0ac69', hair: null } },
        { x: hx + 0.64, y: -0.42, a: Math.PI, npc: { shirt: '#d35400', skin: '#a0522d', hair: '#222', beer: true } },
        { x: -hx - 0.62, y: -0.2, a: 0 },
        { x: hx + 0.64, y: 0.16, a: Math.PI },
      ].map((p, i) => ({ ...p, look: p.a, ph: 6.8 + i * 1.7, jump: 0 })),
    };
  })();
  let vignCv = null;

  let scene = 'noite';
  function setScene(id) { id = Scenes.fix(id); if (id === scene) return; scene = id; if (cv) buildStatic(); }
  function bounds() {   // área visível, em metros
    const a = toWorld(0, 0), b = toWorld(view.w, view.h);
    return { x0: Math.min(a.x, b.x) - 0.1, x1: Math.max(a.x, b.x) + 0.1, y0: Math.min(a.y, b.y) - 0.1, y1: Math.max(a.y, b.y) + 0.1 };
  }

  function circle(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }

  function drawSideTable(c, t) {
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18 * dpr; c.shadowOffsetY = 0.02 * view.s * dpr;
    circle(c, t.x, t.y, t.r, '#4a2a16'); c.restore();
    const g = c.createRadialGradient(t.x - t.r * 0.3, t.y - t.r * 0.3, 0.01, t.x, t.y, t.r);
    g.addColorStop(0, '#8a5530'); g.addColorStop(1, '#4e2c16');
    circle(c, t.x, t.y, t.r * 0.94, g);
    c.strokeStyle = 'rgba(255,220,170,.15)'; c.lineWidth = 0.004; c.beginPath(); c.arc(t.x, t.y, t.r * 0.94, 0, Math.PI * 2); c.stroke();
    if (t.kind === 'beer') {
      drawBottle(c, t.x - 0.08, t.y + 0.03);
      drawBeer(c, t.x + 0.06, t.y - 0.05, 1);
      drawBeer(c, t.x + 0.075, t.y + 0.08, 0.45);
      drawPeanuts(c, t.x - 0.03, t.y - 0.1);
      drawAshtray(c, t.x - 0.01, t.y + 0.125);
    } else {
      drawRadio(c, DECOR.radio);
      drawBeer(c, t.x + 0.1, t.y - 0.12, 0.7);
    }
  }
  function drawBeer(c, x, y, fill) {
    circle(c, x + 0.006, y + 0.01, 0.042, 'rgba(0,0,0,.35)');
    circle(c, x, y, 0.04, 'rgba(230,240,245,.35)');
    const g = c.createRadialGradient(x - 0.01, y - 0.012, 0.004, x, y, 0.036);
    g.addColorStop(0, '#ffd45a'); g.addColorStop(1, '#c47a0e');
    circle(c, x, y, 0.035, fill > 0.5 ? g : 'rgba(196,122,14,.75)');
    if (fill > 0.5) {
      circle(c, x, y, 0.026, '#fbf6e8');
      const r = rng(Math.round(x * 1000));
      for (let i = 0; i < 9; i++) { const a = r() * 6.3, d = r() * 0.022; circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.003 + r() * 0.003, 'rgba(225,215,190,.9)'); }
    }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.003; c.beginPath(); c.arc(x, y, 0.039, 3.6, 5.2); c.stroke();
  }
  function drawBottle(c, x, y) {
    circle(c, x + 0.008, y + 0.012, 0.038, 'rgba(0,0,0,.4)');
    const g = c.createRadialGradient(x - 0.012, y - 0.012, 0.003, x, y, 0.037);
    g.addColorStop(0, '#7a5a22'); g.addColorStop(1, '#2c1a07');
    circle(c, x, y, 0.036, g);
    circle(c, x, y, 0.017, '#3d2a0c');
    circle(c, x, y, 0.0135, '#d9b13b');
    c.strokeStyle = '#a8841f'; c.lineWidth = 0.002;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(x + Math.cos(a) * 0.009, y + Math.sin(a) * 0.009); c.lineTo(x + Math.cos(a) * 0.0135, y + Math.sin(a) * 0.0135); c.stroke(); }
  }
  function drawPeanuts(c, x, y) {
    circle(c, x + 0.005, y + 0.008, 0.045, 'rgba(0,0,0,.35)');
    circle(c, x, y, 0.044, '#f1ece2'); circle(c, x, y, 0.036, '#d9d2c4');
    const r = rng(5);
    for (let i = 0; i < 16; i++) {
      const a = r() * 6.3, d = r() * 0.028;
      c.save(); c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); c.rotate(r() * 3);
      c.beginPath(); c.ellipse(0, 0, 0.008, 0.005, 0, 0, Math.PI * 2); c.fillStyle = r() < 0.5 ? '#b5763a' : '#9a5f2a'; c.fill(); c.restore();
    }
  }
  function drawAshtray(c, x, y) {
    circle(c, x + 0.005, y + 0.008, 0.036, 'rgba(0,0,0,.4)');
    circle(c, x, y, 0.035, '#8d979e'); circle(c, x, y, 0.026, '#4b5358'); circle(c, x + 0.004, y + 0.003, 0.016, '#77726c');
    for (const a of [0.4, 2.3, 4.6]) {
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = '#f0ebe0'; c.fillRect(0.004, -0.0035, 0.014, 0.007); c.fillStyle = '#c98a3e'; c.fillRect(0.018, -0.0035, 0.012, 0.007); c.restore();
    }
  }
  function drawChalk(c, k) {
    c.save(); c.translate(k.x, k.y); c.rotate(k.a);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-0.011, -0.009, 0.026, 0.026);
    c.fillStyle = '#2f7fd0'; c.fillRect(-0.013, -0.013, 0.026, 0.026);
    c.fillStyle = '#5aa2e6'; c.fillRect(-0.013, -0.013, 0.026, 0.005);
    c.beginPath(); c.arc(0, 0, 0.008, 0, Math.PI * 2); c.fillStyle = '#1d5d9e'; c.fill();
    c.restore();
  }
  function drawRadio(c, R) {
    c.save(); c.translate(R.x, R.y); c.rotate(R.a);
    const w = R.w, h = R.h;
    c.fillStyle = 'rgba(0,0,0,.45)'; roundRect(c, -w / 2 + 0.012, -h / 2 + 0.018, w, h, 0.02); c.fill();
    c.strokeStyle = '#bfbfbf'; c.lineWidth = 0.004; c.beginPath(); c.moveTo(w / 2 - 0.03, -h / 2); c.lineTo(w / 2 + 0.06, -h / 2 - 0.13); c.stroke();
    circle(c, w / 2 + 0.06, -h / 2 - 0.13, 0.006, '#ddd');
    const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#c9473a'); g.addColorStop(1, '#8e2a20');
    roundRect(c, -w / 2, -h / 2, w, h, 0.02); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 0.003; c.stroke();
    // alto-falante
    roundRect(c, -w / 2 + 0.014, -h / 2 + 0.016, w * 0.5, h - 0.032, 0.012); c.fillStyle = '#efe4c8'; c.fill();
    c.fillStyle = '#6b4b2a';
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) circle(c, -w / 2 + 0.026 + i * 0.019, -h / 2 + 0.03 + j * 0.02, 0.004, '#7a5a38');
    // dial
    const dx = w * 0.12;
    roundRect(c, dx - 0.03, -h / 2 + 0.018, 0.085, 0.04, 0.006); c.fillStyle = '#f6e9b8'; c.fill();
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 0.0015;
    for (let i = 0; i < 9; i++) { const xx = dx - 0.024 + i * 0.009; c.beginPath(); c.moveTo(xx, -h / 2 + 0.024); c.lineTo(xx, -h / 2 + 0.03); c.stroke(); }
    c.strokeStyle = '#c0392b'; c.lineWidth = 0.003; c.beginPath(); c.moveTo(dx + 0.012, -h / 2 + 0.02); c.lineTo(dx + 0.012, -h / 2 + 0.056); c.stroke();
    for (const kx of [dx - 0.012, dx + 0.035]) { circle(c, kx, h / 2 - 0.035, 0.016, '#2b2b2b'); circle(c, kx - 0.004, h / 2 - 0.039, 0.006, '#555'); }
    c.restore();
  }

  // ---------- fumo ----------
  // tudo sai do relógio (sem partículas guardadas): cada pessoa dá um trago a cada PUFF segundos
  const PUFF = 9;
  const SMOKES = { cigarro: { dur: 90, len: 0.075, w: 0.012 }, charuto: { dur: 240, len: 0.1, w: 0.022 } };
  function smokeHand(sm, t) {
    const u = (t - sm.t0) % PUFF, up = Math.max(0, Math.min(1, Math.min(u / 0.4, (1.7 - u) / 0.4)));
    return { u, e: up * up * (3 - 2 * up) };
  }
  function drawSmokeItem(c, sm, t, e) {   // origem na ponta dos dedos, brasa para +x
    const K = SMOKES[sm.k], left = sm.npc ? 0.7 : Math.max(0.05, 1 - (t - sm.t0) / K.dur), L = K.len * (0.35 + 0.65 * left), w = K.w;
    if (sm.k === 'charuto') {
      roundRect(c, -0.02, -w / 2, L + 0.02, w, w * 0.4); c.fillStyle = '#6b3d1c'; c.fill();
      c.fillStyle = '#d8b45a'; c.fillRect(0.0, -w / 2, 0.012, w);
    } else {
      c.fillStyle = '#c98a3e'; c.fillRect(-0.02, -w / 2, 0.024, w); c.fillStyle = '#f7f3ea'; c.fillRect(0.004, -w / 2, L - 0.004, w);
    }
    c.fillStyle = '#8b8b88'; c.fillRect(L - 0.004, -w / 2, 0.008, w);
    circle(c, L + 0.004, 0, w * (1.4 + e * 1.2), `rgba(255,120,30,${0.25 + 0.35 * e})`);
    circle(c, L + 0.004, 0, w * 0.5, e > 0.5 ? '#ffd27a' : '#ff6a2a');
    return L + 0.004;
  }
  function cloud(c, x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(226,222,214,${a})`); g.addColorStop(1, 'rgba(226,222,214,0)');
    circle(c, x, y, r, g);
  }
  function drawSmoke(c, p, t) {           // a fumaça sobe para longe da mesa, sem cobrir o jogo
    const { tip, mouth, u } = p.sm, dir = p.a + Math.PI + 0.55 * Math.sin(p.ph), dx = Math.cos(dir), dy = Math.sin(dir), big = p.smoke.k === 'charuto' ? 1.4 : 1;
    for (let i = 0; i < 9; i++) {
      const q = (t * 0.22 + i / 9) % 1, w = Math.sin(q * 7 + i * 2.1 + t * 0.7) * 0.035 * q, d = q * 0.42;
      cloud(c, tip.x + dx * d - dy * w, tip.y + dy * d + dx * w, (0.012 + 0.075 * q) * big, 0.34 * (1 - q) * Math.min(1, q * 8));
    }
    if (u > 1.7 && u < 4.7) {             // solta a fumaça depois do trago
      const q = (u - 1.7) / 3, a2 = p.a + (p.y > 0 ? 1.25 : -1.25) * (Math.cos(p.a) > 0 ? 1 : -1);
      for (let i = 0; i < 6; i++) {
        const k = Math.sqrt(q) * (0.12 + i * 0.05), s = Math.sin(i * 2.4) * 0.05 * q;
        cloud(c, mouth.x + Math.cos(a2) * k + dx * q * 0.1 - Math.sin(a2) * s, mouth.y + Math.sin(a2) * k + dy * q * 0.1 + Math.cos(a2) * s, (0.03 + 0.1 * q) * big, 0.4 * (1 - q));
      }
    }
  }

  // ---------- bebida ----------
  // dk = { k, n (goles já dados), sip (hora do último gole), cheers }; quem conta os goles é o main.js
  function drinkLevel(dk, t) {
    if (!dk.n) return 1;
    return Math.max(0, 1 - (dk.n - 1 + Math.max(0, Math.min(1, (t - dk.sip - 0.4) / 0.9))) / Drinks.get(dk.k).sips);
  }
  function drinkHand(dk, t) {
    const u = t - (dk.sip || -99), up = Math.max(0, Math.min(1, u / 0.45, (1.8 - u) / 0.45)), ch = t - (dk.cheers || -99);
    return { e: up * up * (3 - 2 * up), c: ch < 1.6 ? Math.sin(Math.min(1, ch / 0.25, (1.6 - ch) / 0.4) * Math.PI / 2) : 0 };
  }

  function drawPerson(c, p, t, target) {
    let want = Math.atan2(target.y - p.y, target.x - p.x), d = want - p.a;
    d = Math.atan2(Math.sin(d), Math.cos(d)); d = Math.max(-0.75, Math.min(0.75, d));
    let cur = p.look - p.a; cur = Math.atan2(Math.sin(cur), Math.cos(cur));
    p.look = p.a + cur + (d - cur) * 0.04;
    p.jump *= 0.93;
    const k = 1 + 0.012 * Math.sin(t * 1.6 + p.ph) + 0.08 * p.jump;
    const F = p.fit ? Looks.parts(p.fit) : null, sv = F ? Looks.sleeve(F) : { kind: 'short', color: p.shirt };
    const shirt = F ? F.top.c : p.shirt, skin = F ? F.skin : p.skin, turn = p.a + (p.look - p.a) * 0.35;
    const local = (x, y) => ({ x: p.x + k * (x * Math.cos(turn) - y * Math.sin(turn)), y: p.y + k * (x * Math.sin(turn) + y * Math.cos(turn)) });
    if (p.active) {
      c.beginPath(); c.arc(p.x, p.y, 0.285, 0, Math.PI * 2); c.strokeStyle = `rgba(74,163,223,${0.55 + 0.2 * Math.sin(t * 3)})`; c.lineWidth = 0.012; c.stroke();
    }
    c.save(); c.translate(p.x, p.y); c.rotate(turn); c.scale(k, k);
    c.beginPath(); c.ellipse(-0.03, 0.035, 0.18, 0.28, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    if (F) Looks.topFeet(c, F);
    const raise = p.jump > 0.2 ? 0.08 * p.jump : 0, sm = p.smoke ? smokeHand(p.smoke, t) : null, dr = p.drink ? drinkHand(p.drink, t) : null;
    let hand = null;
    for (const s of [-1, 1]) {
      c.lineCap = 'round';
      const ex = 0.1 + raise, ey = s * (0.19 + raise * 0.5);
      let hx = 0.21 + raise * 1.5, hy = s * (0.14 + raise);
      if (sm && s < 0) { hx += (0.135 - hx) * sm.e; hy += (-0.045 - hy) * sm.e; }   // leva a mão à boca
      if (dr && s > 0) { hx += (0.125 - hx) * dr.e + 0.13 * dr.c; hy += (0.05 - hy) * dr.e - 0.05 * dr.c; }
      c.strokeStyle = sv.kind === 'none' ? skin : sv.color; c.lineWidth = sv.kind === 'none' ? 0.062 : 0.08;
      c.beginPath(); c.moveTo(0, s * 0.19); c.lineTo(ex, ey); c.stroke();
      c.strokeStyle = sv.kind === 'long' ? sv.color : skin; c.lineWidth = sv.kind === 'long' ? 0.07 : 0.06;
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(hx - 0.01, hy); c.stroke();
      circle(c, hx, hy, 0.034, skin);
      if (F) Looks.topHand(c, F, s, ex, ey, hx, hy);
      if (dr && s > 0) hand = [hx + 0.04, hy - 0.02];
      if (sm && s < 0) {
        const a = -0.5 + 0.5 * sm.e, bx = hx + 0.03, by = hy - 0.012;
        c.save(); c.translate(bx, by); c.rotate(a); const L = drawSmokeItem(c, p.smoke, t, sm.e); c.restore();
        p.sm = { u: sm.u, tip: local(bx + Math.cos(a) * L, by + Math.sin(a) * L), mouth: local(0.11, 0) };
      }
    }
    if (p.beer) drawBeer(c, 0.25 + raise * 1.5, 0.12 + raise, 0.9);
    const g = c.createLinearGradient(-0.12, -0.23, 0.12, 0.23); g.addColorStop(0, shirt); g.addColorStop(1, shade(shirt, -0.28));
    c.beginPath(); c.ellipse(0, 0, 0.125, 0.235, 0, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.004; c.stroke();
    if (F) Looks.topBody(c, F);
    // cabeça (gira um pouco mais que o corpo)
    c.rotate((p.look - p.a) * 0.65);
    if (F) Looks.topBack(c, p.fit, F);
    else if (p.long) { c.beginPath(); c.ellipse(-0.06, 0, 0.09, 0.105, 0, 0, Math.PI * 2); c.fillStyle = p.hair; c.fill(); }
    circle(c, 0.005, -0.083, 0.02, shade(skin, -0.12)); circle(c, 0.005, 0.083, 0.02, shade(skin, -0.12));
    circle(c, 0.01, 0, 0.085, skin);
    circle(c, 0.093, 0, 0.014, shade(skin, -0.1));
    if (F) Looks.topHead(c, p.fit, F);
    else if (p.cap) {
      circle(c, -0.005, 0, 0.086, p.cap);
      roundRect(c, 0.05, -0.065, 0.085, 0.13, 0.05); c.fillStyle = shade(p.cap, -0.2); c.fill();
      circle(c, -0.005, 0, 0.012, shade(p.cap, -0.3));
    } else if (p.hair) {
      c.beginPath(); c.arc(0.0, 0, 0.088, Math.PI / 2 - 0.35, Math.PI * 1.5 + 0.35); c.closePath(); c.fillStyle = p.hair; c.fill();
    } else {
      circle(c, -0.01, -0.025, 0.03, 'rgba(255,255,255,.22)');
    }
    c.restore();
    if (p.phone) {   // celular aceso nas mãos
      c.save(); c.translate(p.x, p.y); c.rotate(turn); c.scale(k, k);
      const g = c.createRadialGradient(0.2, 0, 0.01, 0.2, 0, 0.17); g.addColorStop(0, 'rgba(130,200,255,.5)'); g.addColorStop(1, 'rgba(130,200,255,0)'); circle(c, 0.2, 0, 0.17, g);
      roundRect(c, 0.15, -0.032, 0.105, 0.064, 0.01); c.fillStyle = '#101216'; c.fill();
      roundRect(c, 0.157, -0.026, 0.091, 0.052, 0.006); c.fillStyle = ['#7a2fd0', '#d0392f', '#1f9a5b'][Math.floor(t * 1.5) % 3]; c.fill(); circle(c, 0.2, 0, 0.012, '#ffe28a');
      c.restore();
    }
    if (hand) { c.save(); c.translate(p.x, p.y); c.rotate(turn); c.scale(k, k); Drinks.top(c, hand[0], hand[1], p.drink.k, drinkLevel(p.drink, t)); c.restore(); }
  }
  function shade(hex, f) {
    const [r, g, b] = hex2rgb(hex), m = v => Math.round(Math.max(0, Math.min(255, f < 0 ? v * (1 + f) : v + (255 - v) * f)));
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }
  function react(n = 2) {
    const ps = DECOR.people.concat(DECOR.seats.filter(s => s.fit || s.npc));
    for (let i = 0; i < n; i++) ps[Math.floor(Math.random() * ps.length)].jump = 1;
  }
  const drinkHit = w => { const T = DECOR.tables[0]; return Math.hypot(w.x - T.x, w.y - T.y) < T.r; };   // mesinha de bebidas
  function radioHit(w) {
    const R = DECOR.radio, dx = w.x - R.x, dy = w.y - R.y, c = Math.cos(-R.a), s = Math.sin(-R.a);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return Math.abs(lx) < R.w / 2 + 0.02 && Math.abs(ly) < R.h / 2 + 0.02;
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---------- bolas ----------
  function buildPix(r) {
    const N = Math.ceil(r * 2) + 2, n = N * N, d = new Float32Array(n * 6);
    let lx = -0.38, ly = -0.48, lz = -0.79; const ln = Math.hypot(lx, ly, lz); lx /= ln; ly /= ln; lz /= ln;
    let hx = lx, hy = ly, hz = lz - 1; const hn = Math.hypot(hx, hy, hz); hx /= hn; hy /= hn; hz /= hn;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 6, x = (i + 0.5 - N / 2) / r, y = (j + 0.5 - N / 2) / r, q = x * x + y * y;
      const a = Math.max(0, Math.min(1, (1 - Math.sqrt(q)) * r + 0.5));
      if (a <= 0) { d[k + 2] = 0; continue; }
      const z = -Math.sqrt(Math.max(0, 1 - Math.min(q, 1)));
      const nx = q > 1 ? x / Math.sqrt(q) : x, ny = q > 1 ? y / Math.sqrt(q) : y;
      const diff = Math.max(0, nx * lx + ny * ly + z * lz);
      const spec = Math.pow(Math.max(0, nx * hx + ny * hy + z * hz), 70);
      const rim = 1 - 0.35 * Math.pow(1 + z, 3);
      d[k] = (0.32 + 0.78 * diff) * rim; d[k + 1] = spec * 230; d[k + 2] = a;
      d[k + 3] = nx; d[k + 4] = ny; d[k + 5] = z;
    }
    pix = { r, N, d };
    for (const id in ballCv) delete ballCv[id];
  }

  function ballImage(b) {
    const r = PHYS.R * view.s * dpr;
    if (!pix || Math.abs(pix.r - r) > 0.01) buildPix(r);
    const N = pix.N, d = pix.d;
    let e = ballCv[b.id];
    if (!e) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); e = ballCv[b.id] = { c, x, img: x.createImageData(N, N) }; }
    const out = e.img.data, M = b.M, id = b.id, base = BALL_RGB[id];
    const stripe = id >= 9, badge = id > 0;
    for (let k = 0, o = 0; k < N * N; k++, o += 4) {
      const p = k * 6, a = d[p + 2];
      if (a <= 0) { out[o + 3] = 0; continue; }
      const nx = d[p + 3], ny = d[p + 4], nz = d[p + 5];
      let col = base;
      if (badge || stripe) {
        const lx = M[0] * nx + M[3] * ny + M[6] * nz;
        const lz = M[2] * nx + M[5] * ny + M[8] * nz;
        if ((stripe && (lz > 0.5 || lz < -0.5)) || (badge && (lx > 0.9 || lx < -0.9))) col = WHITE;
      }
      const sh = d[p], sp = d[p + 1];
      out[o] = col[0] * sh + sp; out[o + 1] = col[1] * sh + sp; out[o + 2] = col[2] * sh + sp; out[o + 3] = a * 255;
    }
    e.x.putImageData(e.img, 0, 0);
    if (badge) {
      e.x.fillStyle = '#151515'; e.x.textAlign = 'center'; e.x.textBaseline = 'middle';
      for (const sgn of [1, -1]) {
        const bz = M[6] * sgn;
        if (bz > -0.45) continue;
        const f = Math.sqrt(-bz);
        e.x.font = `700 ${(r * 0.55 * f).toFixed(1)}px Barlow, Arial, sans-serif`;
        e.x.fillText(String(id), N / 2 + r * M[0] * sgn, N / 2 + r * M[3] * sgn + r * 0.03);
      }
    }
    return e.c;
  }

  function drawBall(c, b, scale = 1, alpha = 1) {
    const R = PHYS.R * scale, img = ballImage(b), N = pix.N, size = N / (pix.r) * R;
    c.globalAlpha = alpha;
    c.drawImage(img, b.x - size / 2, b.y - size / 2, size, size);
    c.globalAlpha = 1;
  }

  function drawShadow(c, x, y, k = 1) {
    const R = PHYS.R;
    const g = c.createRadialGradient(x + R * 0.28, y + R * 0.38, R * 0.2, x + R * 0.28, y + R * 0.38, R * 1.35);
    g.addColorStop(0, `rgba(0,0,0,${0.45 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x + R * 0.28, y + R * 0.38, R * 1.35, 0, Math.PI * 2); c.fill();
  }

  // ---------- taco ----------
  function drawCueShape(c, cue, len) {
    const L = len || 1.45, w0 = 0.0062, w1 = 0.0148;
    const hw = u => w0 + (w1 - w0) * (u / L);
    const sec = (u0, u1, fill) => {
      c.beginPath(); c.moveTo(u0, -hw(u0)); c.lineTo(u1, -hw(u1)); c.lineTo(u1, hw(u1)); c.lineTo(u0, hw(u0)); c.closePath();
      c.fillStyle = fill; c.fill();
    };
    const k = L / 1.45, C = cue.c;
    sec(0, 0.008 * k, '#3f74bd');
    sec(0.008 * k, 0.028 * k, '#f3efe4');
    const mg = c.createLinearGradient(0, 0, 0.75 * k, 0); mg.addColorStop(0, '#f0dcb4'); mg.addColorStop(1, '#d9b77e');
    sec(0.028 * k, 0.74 * k, mg);
    sec(0.74 * k, 0.758 * k, C.ring);
    sec(0.758 * k, 1.06 * k, C.fore);
    // pontas (inlays) no antebraço
    c.fillStyle = C.inlay;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(0.83 * k, 0); c.lineTo(1.06 * k, s * hw(1.06 * k) * 0.9); c.lineTo(1.06 * k, 0); c.closePath(); c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
    }
    sec(1.06 * k, 1.075 * k, C.ring);
    sec(1.075 * k, 1.3 * k, C.wrap);
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 0.0015;
    for (let u = 1.08 * k; u < 1.3 * k; u += 0.006 * k) { c.beginPath(); c.moveTo(u, -hw(u)); c.lineTo(u + 0.004 * k, hw(u)); c.stroke(); }
    sec(1.3 * k, 1.43 * k, C.butt);
    sec(1.43 * k, L, '#0c0c0c');
    // volume (cilindro)
    const g = c.createLinearGradient(0, -w1, 0, w1);
    g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(0.3, 'rgba(255,255,255,.28)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
    c.beginPath(); c.moveTo(0, -hw(0)); c.lineTo(L, -hw(L)); c.lineTo(L, hw(L)); c.lineTo(0, hw(0)); c.closePath(); c.fillStyle = g; c.fill();
  }

  function drawCue(c, bx, by, ang, gap, cue) {
    c.save(); c.translate(bx, by); c.rotate(ang + Math.PI);
    c.save(); c.translate(PHYS.R + gap + 0.02, 0.035); c.globalAlpha = 0.28; c.fillStyle = '#000';
    c.beginPath(); c.moveTo(0, -0.006); c.lineTo(1.45, -0.015); c.lineTo(1.45, 0.015); c.lineTo(0, 0.006); c.closePath(); c.fill(); c.restore();
    c.translate(PHYS.R + gap, 0);
    drawCueShape(c, cue);
    c.restore();
  }

  // o detalhe animado do ambiente nunca passa por cima da mesa
  function sceneAnim(c, t) {
    const B = bounds(), a = PHYS.hx + 0.155, b = PHYS.hy + 0.155;
    c.save(); c.beginPath(); c.rect(B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0); c.rect(a, -b, -2 * a, 2 * b); c.clip('evenodd');
    Scenes.LIST[scene].anim(c, t, B); c.restore();
  }

  // ---------- quadro ----------
  function frame(S) {
    const c = ctx, st = S.state;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    if (staticCv) c.drawImage(staticCv, 0, 0);
    setWorld(c);
    const t = performance.now() / 1000;
    if (Scenes.LIST[scene].anim) { sceneAnim(c, t); }
    const target = st && !st.balls[0].out ? st.balls[0] : { x: 0, y: 0 };
    // sem espaço nas cabeceiras (celular em pé), os jogadores ficam nos lados compridos da mesa
    const D = DECOR.people, narrow = (view.rot ? view.h : view.w) / 2 / view.s < PHYS.hx + 0.62;
    const order = narrow ? [D[0], D[2], D[1], D[3]] : DECOR.seats, crowd = [];
    for (const s of D.concat(DECOR.seats)) {
      const pl = S.people && S.people[order.indexOf(s)];
      Object.assign(s, { fit: null, smoke: null, drink: null, phone: false, active: false, beer: false }, pl || s.npc);
      if (pl || s.npc) crowd.push(s);
    }
    for (const p of crowd) drawPerson(c, p, t, target);
    for (const p of crowd) if (p.smoke) drawSmoke(c, p, t);
    if (vignCv) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(vignCv, 0, 0); setWorld(c); }
    if (!st) return;
    const balls = st.balls;
    for (const b of balls) if (!b.out) applyRotation(b);
    for (const b of balls) if (!b.out) drawShadow(c, b.x, b.y);
    // bolas caindo nas caçapas
    for (const f of S.falls) {
      const p = TABLE.pockets[f.p], t = Math.min(1, f.t / 0.28);
      const b = f.ball; b.x = f.x + (p.x - f.x) * t; b.y = f.y + (p.y - f.y) * t;
      drawBall(c, b, 1 - 0.35 * t, 1 - t * 0.9);
    }
    // área de bola na mão
    if (S.hand) {
      const cb = balls[0];
      if (st.kitchen) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(-PHYS.hx, -PHYS.hy, PHYS.hx / 2, PHYS.W); }
      c.strokeStyle = S.handOk === false ? 'rgba(255,90,80,.9)' : 'rgba(255,255,255,.7)';
      c.lineWidth = 0.004; c.setLineDash([0.012, 0.01]);
      c.beginPath(); c.arc(cb.x, cb.y, PHYS.R * 1.7, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    }
    for (const b of balls) if (!b.out) drawBall(c, b);
    if (S.guide) drawGuide(c, st, S.guide);
    if (S.cue) drawCue(c, balls[0].x, balls[0].y, S.cue.angle, S.cue.gap, S.cue.cue);
  }

  function drawGuide(c, st, G) {
    const cb = st.balls[0], dx = Math.cos(G.angle), dy = Math.sin(G.angle), R = PHYS.R;
    const mode = G.mode || 'normal', aim = G.aim;
    if (mode === 'pro') return;                       // profissional: só o taco
    const hit = castAim(st.balls, cb.x, cb.y, dx, dy);
    if (mode === 'normal') {
      // linha curta, que some aos poucos; bola fantasma só se a linha alcançar o alvo
      const maxL = 0.3 * aim, L = Math.min(hit.t, maxL), reach = hit.t <= maxL;
      const x0 = cb.x + dx * R, y0 = cb.y + dy * R, x1 = cb.x + dx * L, y1 = cb.y + dy * L;
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(1, reach ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,0)');
      c.strokeStyle = g; c.lineWidth = 0.003; c.setLineDash([0.016, 0.012]);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
      if (reach && hit.type === 'ball') {
        c.beginPath(); c.arc(x1, y1, R, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.0025; c.stroke();
        if (G.legal && !G.legal(hit.ball.id)) { c.strokeStyle = 'rgba(255,80,70,.8)'; c.lineWidth = 0.004; c.beginPath(); c.arc(hit.ball.x, hit.ball.y, R * 1.25, 0, Math.PI * 2); c.stroke(); }
      }
      return;
    }
    const ex = cb.x + dx * hit.t, ey = cb.y + dy * hit.t;
    c.lineWidth = 0.0035; c.strokeStyle = 'rgba(255,255,255,.75)';
    c.setLineDash([0.02, 0.012]);
    c.beginPath(); c.moveTo(cb.x + dx * R, cb.y + dy * R); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(ex, ey, R, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
    if (hit.type === 'ball') {
      const b = hit.ball;
      let nx = b.x - ex, ny = b.y - ey; const n = Math.hypot(nx, ny); nx /= n; ny /= n;
      const ok = G.legal ? G.legal(b.id) : true;
      if (!ok) { c.strokeStyle = 'rgba(255,80,70,.95)'; c.lineWidth = 0.005; c.beginPath(); c.arc(b.x, b.y, R * 1.25, 0, Math.PI * 2); c.stroke(); }
      const L1 = 0.22 * aim;
      c.strokeStyle = ok ? 'rgba(255,255,255,.85)' : 'rgba(255,120,110,.85)'; c.lineWidth = 0.004;
      c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + nx * L1, b.y + ny * L1); c.stroke();
      // trajetória da branca (tangente; aproximação de bola "seca")
      const dot = dx * nx + dy * ny; let tx = dx - dot * nx, ty = dy - dot * ny; const tn = Math.hypot(tx, ty);
      if (tn > 1e-3) {
        tx /= tn; ty /= tn; const L2 = 0.13 * aim * tn;
        c.strokeStyle = 'rgba(180,220,255,.6)'; c.lineWidth = 0.003;
        c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + tx * L2, ey + ty * L2); c.stroke();
      }
    } else if (aim > 1.05) {
      const rx = hit.nx ? -dx : dx, ry = hit.ny ? -dy : dy, L3 = 0.18 * (aim - 0.7);
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.003; c.setLineDash([0.015, 0.012]);
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + rx * L3, ey + ry * L3); c.stroke(); c.setLineDash([]);
    }
  }

  // miniatura de taco (cartões do menu)
  function cueThumb(canvas, cue) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    const s = (w - 8) / 1.45;
    c.setTransform(s, 0, 0, s * 1.9, 4, h / 2);
    drawCueShape(c, cue);
  }

  // mini bola 2D para o placar / seletor de efeito
  function miniBall(c, x, y, r, id, dim) {
    const col = BALL_HEX[id];
    c.save(); c.globalAlpha = dim ? 0.22 : 1;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = id >= 9 ? '#f6f2e6' : col; c.fill();
    if (id >= 9) { c.save(); c.clip(); c.fillStyle = col; c.fillRect(x - r, y - r * 0.5, 2 * r, r); c.restore(); }
    if (id > 0) { c.beginPath(); c.arc(x, y, r * 0.48, 0, Math.PI * 2); c.fillStyle = '#f6f2e6'; c.fill();
      c.fillStyle = '#111'; c.font = `700 ${r * 0.62}px Barlow, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(id, x, y + r * 0.04); }
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.restore();
  }

  return { init, layout, frame, toWorld, setCloth, cueThumb, miniBall, react, radioHit, drinkHit, drinkLevel, setScene, SMOKES, get view() { return view; } };
})();
