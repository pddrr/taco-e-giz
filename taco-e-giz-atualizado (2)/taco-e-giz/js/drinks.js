'use strict';
/*
  Bebidas do bar (só ambiente: não mudam a tacada).
  k = copo: mug, bottle, tumbler, shot, wine, tall, coconut. sips = quantos goles tem.
*/
const Drinks = (() => {
  const LIST = [
    ['chopp', 'Chopp', 'mug', '#e9a21f', 'espuma', 4],
    ['longneck', 'Cerveja long neck', 'bottle', '#5a3a12', '', 4],
    ['caipirinha', 'Caipirinha', 'tumbler', '#cfe3a0', 'limao', 4],
    ['cachaca', 'Cachaça', 'shot', '#e6c36a', '', 1],
    ['whisky', 'Whisky com gelo', 'tumbler', '#c4751c', 'gelo', 4],
    ['vinho', 'Vinho tinto', 'wine', '#7a1430', '', 4],
    ['refri', 'Refrigerante', 'tall', '#4a1f12', 'gelo', 4],
    ['suco', 'Suco de laranja', 'tall', '#f59a1c', 'laranja', 4],
    ['coco', 'Água de coco', 'coconut', '#eef2e4', 'canudo', 4],
    ['agua', 'Água com gás', 'tall', '#cfe6f2', 'limao', 4],
  ].map(([id, nome, k, c, d, sips]) => ({ id, nome, k, c, d, sips }));
  const get = id => LIST.find(x => x.id === id) || null;
  const circ = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = f; c.fill(); };

  // vista de cima, na mão do personagem (metros)
  function top(c, x, y, id, level) {
    const D = get(id); if (!D) return;
    circ(c, x + 0.006, y + 0.01, D.k === 'coconut' ? 0.056 : 0.042, 'rgba(0,0,0,.35)');
    if (D.k === 'bottle') { circ(c, x, y, 0.034, '#6b4a1a'); circ(c, x, y, 0.028, '#3d2a0c'); circ(c, x, y, 0.012, '#8a6a2a'); circ(c, x, y, 0.007, '#120b03'); return; }
    if (D.k === 'coconut') { circ(c, x, y, 0.055, '#4f8a3a'); circ(c, x, y, 0.03, '#efe9d6'); circ(c, x, y, 0.014 + 0.008 * level, '#dfe8d8'); }
    else {
      const R = { mug: 0.041, tumbler: 0.039, shot: 0.022, wine: 0.036, tall: 0.033 }[D.k];
      circ(c, x, y, R, 'rgba(230,240,245,.45)');
      if (D.k === 'mug') { c.beginPath(); c.arc(x + 0.045, y + 0.012, 0.016, 0, Math.PI * 2); c.strokeStyle = 'rgba(230,240,245,.7)'; c.lineWidth = 0.008; c.stroke(); }
      if (level > 0.03) {
        c.globalAlpha = 0.35 + 0.65 * level; circ(c, x, y, R - 0.005, D.c); c.globalAlpha = 1;
        if (D.d === 'espuma' && level > 0.45) circ(c, x, y, R - 0.013, '#fbf6e8');
      }
      if (D.d === 'gelo') for (const [a, b] of [[-0.011, -0.008], [0.009, 0.008]]) { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x + a - 0.008, y + b - 0.008, 0.016, 0.016); }
      if (D.d === 'limao' || D.d === 'laranja') { circ(c, x + 0.014, y - 0.014, 0.017, D.d === 'limao' ? '#5a9a2c' : '#f07f12'); circ(c, x + 0.014, y - 0.014, 0.013, D.d === 'limao' ? '#d6ec9a' : '#ffc35a'); }
      c.beginPath(); c.arc(x, y, R - 0.001, 3.6, 5.2); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.003; c.stroke();
    }
    if (D.k === 'coconut' || D.k === 'tall') { c.beginPath(); c.moveTo(x - 0.004, y); c.lineTo(x - 0.05, y - 0.03); c.strokeStyle = D.k === 'coconut' ? '#e2543f' : '#f3ead8'; c.lineWidth = 0.007; c.stroke(); }
  }

  // de frente, para o cardápio (canvas 120 x 120)
  function icon(canvas, id) {
    const D = get(id), c = canvas.getContext('2d'), s = canvas.width / 120;
    c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, 120, 120);
    const glass = 'rgba(225,238,245,.28)', rim = 'rgba(255,255,255,.65)';
    const shape = pts => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); };
    const trap = (xt, xb, y0, y1) => [[60 - xt, y0], [60 + xt, y0], [60 + xb, y1], [60 - xb, y1]];
    c.beginPath(); c.ellipse(60, 108, 30, 5, 0, 0, 7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    c.lineWidth = 2.5; c.lineJoin = 'round';
    if (D.k === 'bottle') {
      c.beginPath(); c.moveTo(53, 14); c.lineTo(67, 14); c.lineTo(67, 40); c.quadraticCurveTo(76, 48, 76, 60); c.lineTo(76, 106); c.lineTo(44, 106); c.lineTo(44, 60); c.quadraticCurveTo(44, 48, 53, 40); c.closePath();
      c.fillStyle = '#6b4312'; c.fill(); c.fillStyle = '#e8d9b0'; c.fillRect(44, 66, 32, 24); c.fillStyle = '#b8322a'; c.fillRect(44, 74, 32, 8); c.fillStyle = '#d9b13b'; c.fillRect(52, 10, 16, 7);
    } else if (D.k === 'coconut') {
      c.beginPath(); c.ellipse(60, 76, 36, 32, 0, 0, 7); c.fillStyle = '#4f8a3a'; c.fill(); c.beginPath(); c.ellipse(60, 48, 20, 7, 0, 0, 7); c.fillStyle = '#f3eedd'; c.fill();
      c.beginPath(); c.moveTo(60, 48); c.lineTo(76, 14); c.lineTo(88, 12); c.strokeStyle = '#e2543f'; c.lineWidth = 4; c.stroke();
    } else if (D.k === 'wine') {
      c.beginPath(); c.moveTo(36, 24); c.bezierCurveTo(34, 76, 86, 76, 84, 24); c.closePath(); c.fillStyle = glass; c.fill();
      c.save(); c.clip(); c.fillStyle = D.c; c.fillRect(30, 40, 60, 40); c.restore(); c.strokeStyle = rim; c.stroke();
      c.beginPath(); c.moveTo(60, 63); c.lineTo(60, 103); c.moveTo(42, 105); c.lineTo(78, 105); c.lineWidth = 4; c.stroke();
    } else {
      const [xt, xb, y0, y1] = { mug: [26, 24, 26, 106], tumbler: [30, 26, 48, 106], shot: [17, 13, 64, 106], tall: [23, 18, 20, 106] }[D.k];
      if (D.k === 'mug') { c.beginPath(); c.arc(88, 64, 17, -1.4, 1.4); c.strokeStyle = 'rgba(225,238,245,.75)'; c.lineWidth = 7; c.stroke(); c.lineWidth = 2.5; }
      shape(trap(xt, xb, y0, y1)); c.fillStyle = glass; c.fill();
      c.save(); c.clip(); c.fillStyle = D.c; c.fillRect(20, y0 + 10, 80, 90);
      if (D.d === 'gelo') for (const [x, y] of [[44, y0 + 14], [62, y0 + 20], [50, y0 + 34]]) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x, y, 15, 15); }
      if (D.id === 'agua') for (let i = 0; i < 9; i++) circ(c, 46 + (i * 17) % 30, 40 + i * 7, 1.6, '#fff');
      c.restore(); shape(trap(xt, xb, y0, y1)); c.strokeStyle = rim; c.stroke();
      if (D.d === 'espuma') { for (const x of [38, 49, 60, 71, 82]) circ(c, x, y0 + 5, 9, '#fbf6e8'); c.fillStyle = '#fbf6e8'; c.fillRect(35, y0 + 5, 50, 9); }
      if (D.d === 'limao' || D.d === 'laranja') { const [a, b] = D.d === 'limao' ? ['#5a9a2c', '#d6ec9a'] : ['#f07f12', '#ffc35a']; circ(c, 60 + xt, y0 + 2, 13, a); circ(c, 60 + xt, y0 + 2, 10, b); }
      if (D.k === 'tall') { c.beginPath(); c.moveTo(56, 80); c.lineTo(46, 6); c.strokeStyle = '#f3ead8'; c.lineWidth = 3.5; c.stroke(); }
    }
  }
  return { LIST, get, top, icon };
})();
