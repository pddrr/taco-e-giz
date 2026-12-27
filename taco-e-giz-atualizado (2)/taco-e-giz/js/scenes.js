'use strict';
/*
  Ambientes. Cada um tem:
    floor(c, B, r)  chão, desenhado uma vez (B = limites visíveis em metros, r = sorteio fixo)
    props(c, B, r)  objetos do cenário, desenhados uma vez, nas laterais e cantos
    anim(c, t, B)   detalhe leve que se mexe (opcional), desenhado a cada quadro atrás das pessoas
    vig             [cor rgb, opacidade no centro, opacidade na borda]: a luz do lugar
    frame           três tons da madeira da mesa
*/
const Scenes = (() => {
  const TAU = Math.PI * 2, HX = 1.27, HY = 0.635;
  const circ = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill(); };
  const oval = (c, x, y, a, b, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fillStyle = f; c.fill(); };
  const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const poly = (c, p, f) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.fillStyle = f; c.fill(); };
  const line = (c, p, col, w) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  const rr = (c, x, y, w, h, r, f) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fillStyle = f; c.fill(); };
  const at = (c, x, y, a, fn) => { c.save(); c.translate(x, y); c.rotate(a); fn(); c.restore(); };
  const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); circ(c, x, y, r, g); };

  function planks(c, B, r, base, span, pw = 0.16) {
    rect(c, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, `rgb(${base.map(v => v * 0.6 | 0)})`);
    for (let y = Math.floor(B.y0 / pw) * pw; y < B.y1; y += pw) {
      let x = B.x0 - r() * 1.2;
      while (x < B.x1) {
        const len = 0.9 + r() * 1.1, t = r();
        rect(c, x, y, len - 0.004, pw - 0.004, `rgb(${base.map((v, i) => v + t * span[i] | 0)})`);
        rect(c, x + len - 0.004, y, 0.004, pw, 'rgba(0,0,0,.25)');
        x += len;
      }
      rect(c, B.x0, y + pw - 0.004, B.x1 - B.x0, 0.004, 'rgba(0,0,0,.35)');
    }
  }
  const speck = (c, B, r, n, cols, s) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[Math.floor(r() * cols.length)]; const q = s * (0.5 + r()); c.fillRect(B.x0 + r() * (B.x1 - B.x0), B.y0 + r() * (B.y1 - B.y0), q, q); } };

  // ---------- objetos ----------
  function plant(c, x, y, s, pot = '#a4552d') {
    circ(c, x + 0.02, y + 0.03, 0.17 * s, 'rgba(0,0,0,.3)'); circ(c, x, y, 0.12 * s, pot); circ(c, x, y, 0.095 * s, '#3b2413');
    for (let i = 0; i < 11; i++) at(c, x, y, i * 0.571, () => { oval(c, 0.13 * s, 0, 0.13 * s, 0.035 * s, i % 2 ? '#2f7a3c' : '#3f9850'); line(c, [[0.02, 0], [0.25 * s, 0]], 'rgba(10,50,20,.5)', 0.005); });
  }
  function stool(c, x, y, col) { circ(c, x + 0.015, y + 0.02, 0.15, 'rgba(0,0,0,.35)'); circ(c, x, y, 0.145, '#a7a9ad'); circ(c, x, y, 0.13, col); circ(c, x - 0.03, y - 0.03, 0.06, 'rgba(255,255,255,.12)'); }
  function barrel(c, x, y) {
    circ(c, x + 0.02, y + 0.03, 0.22, 'rgba(0,0,0,.4)'); circ(c, x, y, 0.21, '#3c3a38'); circ(c, x, y, 0.195, '#8a5a30');
    c.save(); c.beginPath(); c.arc(x, y, 0.195, 0, TAU); c.clip(); for (let i = -4; i <= 4; i++) line(c, [[x + i * 0.045, y - 0.2], [x + i * 0.045, y + 0.2]], 'rgba(40,20,8,.5)', 0.006); c.restore(); circ(c, x + 0.07, y, 0.022, '#2a170a');
  }
  function armchair(c, x, y, a, col, dark) {
    at(c, x, y, a, () => { rr(c, -0.3, -0.34, 0.66, 0.74, 0.1, 'rgba(0,0,0,.35)'); rr(c, -0.34, -0.36, 0.64, 0.72, 0.1, dark); rr(c, -0.2, -0.23, 0.5, 0.46, 0.06, col); rr(c, -0.33, -0.3, 0.16, 0.6, 0.07, col); for (const k of [-0.18, 0, 0.18]) circ(c, -0.25, k, 0.012, '#d8b45a'); });
  }
  function umbrella(c, x, y, R, a, b) {
    circ(c, x + 0.08, y + 0.1, R, 'rgba(60,35,10,.28)');
    for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, i * TAU / 8, (i + 1) * TAU / 8); c.closePath(); c.fillStyle = i % 2 ? a : b; c.fill(); }
    circ(c, x, y, 0.025, '#fff');
  }

  const LIST = {
    noite: {
      nome: 'Bar à noite', vig: ['8,4,2', 0, 0.78], frame: ['#7a3e1d', '#5a2b12', '#6e3618'],
      floor: (c, B, r) => planks(c, B, r, [46, 28, 16], [20, 12, 8]),
      props(c) { stool(c, -1.88, 0.83, '#7a1c1c'); stool(c, 1.88, -0.83, '#7a1c1c'); stool(c, -2.55, -0.5, '#7a1c1c'); stool(c, -2.55, 0.05, '#7a1c1c'); stool(c, 2.6, 0.45, '#7a1c1c'); glow(c, 2.6, -0.55, 0.8, '255,60,110', 0.22); glow(c, -2.7, 0.7, 0.8, '60,150,255', 0.2); },
    },
    manha: {
      nome: 'Bar de manhã', vig: ['60,36,12', 0, 0.3], frame: ['#a4622f', '#824620', '#96562a'],
      floor(c, B, r) {
        planks(c, B, r, [150, 104, 62], [34, 28, 22]);
        for (let i = -3; i < 4; i++) for (const k of [0, 0.42]) { const x = i * 1.15 + k; poly(c, [[x, B.y0], [x + 0.36, B.y0], [x + 0.36 - 1.1, B.y1], [x - 1.1, B.y1]], 'rgba(255,232,170,.2)'); }
      },
      props(c) { plant(c, -1.9, 0.84, 0.72); plant(c, -2.6, -0.45, 1.1); plant(c, 2.62, 0.5, 1); stool(c, -2.6, 0.35, '#2f6f73'); stool(c, 2.6, -0.35, '#2f6f73'); at(c, 1.68, -0.86, 0.3, () => { rr(c, -0.13, -0.09, 0.26, 0.18, 0.01, '#f4efe2'); for (let i = 0; i < 5; i++) rect(c, -0.11, -0.06 + i * 0.027, i ? 0.22 : 0.14, 0.009, '#8d877a'); }); },
      anim(c, t, B) { for (let i = 0; i < 16; i++) { const q = (t * 0.02 + i * 0.137) % 1; circ(c, B.x0 + ((i * 0.618) % 1) * (B.x1 - B.x0) + Math.sin(t * 0.3 + i) * 0.1, B.y0 + q * (B.y1 - B.y0), 0.006, `rgba(255,244,205,${0.55 * Math.sin(q * Math.PI)})`); } },
    },
    quintal: {
      nome: 'Ao ar livre', vig: ['20,40,10', 0, 0.26], frame: ['#8a5228', '#6a3a18', '#7d481f'],
      floor(c, B, r) {
        for (let x = Math.floor(B.x0 / 0.5) * 0.5, i = 0; x < B.x1; x += 0.5, i++) rect(c, x, B.y0, 0.5, B.y1 - B.y0, i % 2 ? '#4f9a3c' : '#5aa845');
        for (let i = 0; i < 1500; i++) { const x = B.x0 + r() * (B.x1 - B.x0), y = B.y0 + r() * (B.y1 - B.y0); line(c, [[x, y], [x + (r() - 0.5) * 0.02, y - 0.03]], r() < 0.5 ? 'rgba(30,90,25,.45)' : 'rgba(170,220,110,.4)', 0.005); }
        for (let i = 0; i < 46; i++) { const x = B.x0 + r() * (B.x1 - B.x0), y = B.y0 + r() * (B.y1 - B.y0), k = ['#fff', '#ffd94a', '#f2a5c8'][i % 3]; for (let j = 0; j < 5; j++) circ(c, x + Math.cos(j * 1.257) * 0.011, y + Math.sin(j * 1.257) * 0.011, 0.008, k); circ(c, x, y, 0.006, '#e09a1c'); }
      },
      props(c) {
        for (const [x, y] of [[-2.35, 0.72], [-2.7, 0.62], [-3.05, 0.6], [2.4, -0.72], [2.72, -0.64], [3.05, -0.62]]) { oval(c, x + 0.01, y + 0.015, 0.17, 0.12, 'rgba(0,0,0,.25)', 0.3); oval(c, x, y, 0.17, 0.12, '#b9b4a8', 0.3); }
        c.save(); c.translate(-0.86, -1.13);
        rr(c, 2.42, 0.12, 0.62, 0.44, 0.04, 'rgba(0,0,0,.3)'); rr(c, 2.4, 0.08, 0.62, 0.44, 0.04, '#2b2b2e'); rr(c, 2.45, 0.13, 0.52, 0.34, 0.02, '#5a1c0c');
        for (let i = 0; i < 9; i++) line(c, [[2.45 + i * 0.065, 0.13], [2.45 + i * 0.065, 0.47]], '#9a9a9e', 0.009);
        for (const [x, y, w] of [[2.52, 0.2, 0.13], [2.7, 0.32, 0.15], [2.56, 0.38, 0.12]]) rr(c, x, y, w, 0.06, 0.028, '#8a3f1e');
        c.restore(); c.save(); c.translate(0.76, 1.09);
        rr(c, -2.86, -0.38, 0.5, 0.34, 0.04, 'rgba(0,0,0,.3)'); rr(c, -2.88, -0.42, 0.5, 0.34, 0.04, '#2f7fd0'); rr(c, -2.85, -0.39, 0.44, 0.28, 0.03, '#eaf4fb'); for (const x of [-2.75, -2.63, -2.51]) circ(c, x, -0.25, 0.04, '#6b4312');
        c.restore();
      },
      anim(c, t) {
        for (let i = 0; i < 3; i++) { const x = Math.sin(t * 0.23 + i * 2.2) * 2.5, y = (i % 2 ? 0.92 : -0.9) + Math.sin(t * 0.7 + i) * 0.06, w = 0.35 + 0.65 * Math.abs(Math.sin(t * 9 + i)); at(c, x, y, Math.cos(t * 0.23 + i * 2.2) > 0 ? 1.57 : -1.57, () => { for (const s of [-1, 1]) oval(c, s * 0.02 * w, 0, 0.02 * w, 0.028, ['#ffb13b', '#f6f2e6', '#7fb8ff'][i]); line(c, [[0, -0.022], [0, 0.022]], '#2a1a10', 0.006); }); }
        for (let i = 0; i < 6; i++) { const q = (t * 0.18 + i / 6) % 1; glow(c, 1.85 + Math.sin(q * 6 + i) * 0.05 + q * 0.45, -0.83 - q * 0.12, 0.05 + 0.12 * q, '235,235,230', 0.35 * (1 - q)); }
      },
    },
    mansao: {
      nome: 'Mansão', vig: ['18,8,4', 0, 0.5], frame: ['#5b1f14', '#3d120b', '#52190f'],
      floor(c, B, r) {
        const s = 0.46;
        for (let i = Math.floor(B.x0 / s); i * s < B.x1; i++) for (let j = Math.floor(B.y0 / s); j * s < B.y1; j++) {
          const k = (i + j) & 1; rect(c, i * s, j * s, s, s, k ? '#e6dfd0' : '#3a3230'); const x = i * s, y = j * s;
          for (let q = 0; q < 2; q++) line(c, [[x + r() * s, y], [x + r() * s, y + s * 0.5], [x + r() * s, y + s]], k ? 'rgba(150,130,110,.28)' : 'rgba(220,200,180,.14)', 0.004);
        }
        const w = HX + 0.36, h = HY + 0.27; rr(c, -w, -h, 2 * w, 2 * h, 0.03, '#d3ac56'); rr(c, -w + 0.03, -h + 0.03, 2 * w - 0.06, 2 * h - 0.06, 0.02, '#7a1626'); rr(c, -w + 0.12, -h + 0.1, 2 * w - 0.24, 2 * h - 0.2, 0.02, '#d3ac56'); rr(c, -w + 0.135, -h + 0.115, 2 * w - 0.27, 2 * h - 0.23, 0.02, '#5a0f1d');
        for (let x = -w + 0.075; x < w; x += 0.15) for (const y of [-h + 0.065, h - 0.065]) at(c, x, y, 0.785, () => rect(c, -0.017, -0.017, 0.034, 0.034, '#d3ac56'));
        for (let y = -h + 0.2; y < h - 0.1; y += 0.15) for (const x of [-w + 0.075, w - 0.075]) at(c, x, y, 0.785, () => rect(c, -0.017, -0.017, 0.034, 0.034, '#d3ac56'));
      },
      props(c) { plant(c, -1.9, 0.83, 0.74, '#d8c9a6'); circ(c, 1.89, -0.81, 0.17, 'rgba(0,0,0,.35)'); circ(c, 1.87, -0.83, 0.165, '#d3ac56'); circ(c, 1.87, -0.83, 0.15, '#f2ece0'); circ(c, 1.85, -0.85, 0.07, '#c9ced6'); circ(c, 1.85, -0.85, 0.058, '#e9f4fa'); circ(c, 1.855, -0.85, 0.026, '#1f4a2c'); circ(c, 1.855, -0.85, 0.013, '#e2c15a'); for (const [x, y] of [[1.95, -0.78], [1.93, -0.9]]) { circ(c, x, y, 0.026, 'rgba(180,190,200,.8)'); circ(c, x, y, 0.019, '#f0d27a'); } armchair(c, -2.72, -0.2, 0, '#2f5a46', '#1f3d30'); armchair(c, 2.74, 0.3, Math.PI, '#2f5a46', '#1f3d30'); plant(c, -2.7, 0.62, 1, '#d8c9a6'); plant(c, 2.68, -0.62, 1, '#d8c9a6'); },
      anim(c, t) { for (let i = 0; i < 6; i++) { const a = Math.max(0, Math.sin(t * 1.1 + i * 2.3)); glow(c, [-2.3, 2.3, -1.6, 1.62, -2.95, 2.95][i], [0.85, -0.88, -0.93, 0.93, 0.2, -0.2][i], 0.1, '255,236,180', 0.5 * a * a); } },
    },
    praia: {
      nome: 'Praia', vig: ['90,50,10', 0, 0.2], frame: ['#b57a43', '#96602f', '#a96f3a'],
      floor(c, B, r) {
        rect(c, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, '#e8cf98'); speck(c, B, r, 5200, ['rgba(140,100,50,.25)', 'rgba(255,246,214,.5)', 'rgba(170,130,70,.2)'], 0.009);
        for (let i = 0; i < 26; i++) { const y = B.y0 + r() * (B.y1 - B.y0), x = B.x0 + r() * (B.x1 - B.x0); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 0.2, y - 0.04, x + 0.4, y + 0.04, x + 0.65, y); c.strokeStyle = 'rgba(165,120,60,.25)'; c.lineWidth = 0.012; c.stroke(); }
        for (let i = 0; i < 6; i++) for (const s of [0, 1]) oval(c, -2.95 + i * 0.13, 0.86 + s * 0.07 - i * 0.015, 0.035, 0.018, 'rgba(150,105,50,.4)');
      },
      props(c) {
        umbrella(c, -1.92, 0.88, 0.27, '#e2543f', '#fff6e2'); umbrella(c, -2.62, -0.42, 0.42, '#2f9fb5', '#fff6e2'); at(c, -2.62, 0.4, 0.12, () => { rr(c, -0.2, -0.36, 0.42, 0.74, 0.01, 'rgba(90,55,15,.25)'); rr(c, -0.22, -0.38, 0.42, 0.74, 0.01, '#2f9fb5'); for (const y of [-0.3, -0.12, 0.06, 0.24]) rect(c, -0.22, y, 0.42, 0.06, '#f6f2e6'); });
        at(c, 2.35, -0.95, 0.12, () => { oval(c, 0.02, 0.03, 0.62, 0.14, 'rgba(90,55,15,.25)'); oval(c, 0, 0, 0.62, 0.14, '#ffd45a'); oval(c, 0, 0, 0.62, 0.035, '#e2543f'); });
        at(c, 1.75, -0.88, 0.4, () => { for (let i = 0; i < 5; i++) at(c, 0, 0, i * 1.257, () => poly(c, [[0, -0.03], [0.1, 0], [0, 0.03]], '#e8743b')); circ(c, 0, 0, 0.03, '#f29a5e'); });
      },
      anim(c, t, B) {
        const base = Math.max(2.2, Math.min(2.62, B.x1 - 0.2)), edge = y => base + 0.07 * Math.sin(y * 3 + t * 0.5) + 0.12 * Math.sin(t * 0.6), wave = (d, f) => { c.beginPath(); c.moveTo(B.x1 + 0.2, B.y0); for (let y = B.y0; y <= B.y1 + 0.1; y += 0.1) c.lineTo(edge(y) + d, y); c.lineTo(B.x1 + 0.2, B.y1); c.closePath(); c.fillStyle = f; c.fill(); };
        if (B.x1 < 2.2) return;
        wave(-0.1, 'rgba(150,110,60,.3)'); wave(0, 'rgba(255,255,255,.85)'); wave(0.05, '#5cc4c9'); wave(0.28, '#35a5b8');
      },
    },
    cobertura: {
      nome: 'Cobertura à noite', vig: ['4,6,20', 0, 0.55], frame: ['#4a4e58', '#2f323a', '#434751'],
      floor(c, B, r) {
        rect(c, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, '#0c1020');
        for (let x = B.x0; x < B.x1; x += 0.3) for (let y = B.y0; y < B.y1; y += 0.3) { rect(c, x + 0.02, y + 0.02, 0.24, 0.24, `rgb(${22 + r() * 14 | 0},${26 + r() * 14 | 0},${42 + r() * 16 | 0})`); for (let k = 0; k < 4; k++) if (r() < 0.5) rect(c, x + 0.04 + r() * 0.18, y + 0.04 + r() * 0.18, 0.014, 0.014, ['#ffd98a', '#fff3cf', '#9fd0ff'][k % 3]); }
        const w = Math.max(2.16, Math.min(2.52, B.x1 - 0.2)); planks(c, { x0: -w, x1: w, y0: B.y0, y1: B.y1 }, r, [74, 70, 74], [16, 14, 14], 0.12);
        for (const s of [-1, 1]) { rect(c, s * w - 0.05, B.y0, 0.1, B.y1 - B.y0, '#8f96a3'); rect(c, s * w - 0.02, B.y0, 0.03, B.y1 - B.y0, '#cdd4df'); }
      },
      props(c) { plant(c, -1.88, 0.8, 0.7, '#d9dbe0'); plant(c, 1.88, -0.8, 0.7, '#d9dbe0'); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-3.2, s * 0.9); c.quadraticCurveTo(0, s * 0.98, 3.2, s * 0.9); c.strokeStyle = 'rgba(10,10,14,.8)'; c.lineWidth = 0.006; c.stroke(); } },
      anim(c, t, B) {
        for (let i = 0; i < 19; i++) { const x = -2.7 + i * 0.3, k = 0.75 + 0.25 * Math.sin(t * 1.3 + i * 1.9); for (const s of [-1, 1]) { const y = s * (0.94 - 0.0045 * x * x); glow(c, x, y, 0.1, '255,205,120', 0.42 * k); circ(c, x, y, 0.014, '#ffe9b8'); } }
        for (const s of [-1, 1]) if (B.x1 > 2.7) for (let i = 0; i < 4; i++) { const q = (t * 0.05 * (1 + i % 2) + i * 0.27) % 1, y = s > 0 ? B.y0 + q * (B.y1 - B.y0) : B.y1 - q * (B.y1 - B.y0); circ(c, s * (2.86 + (i % 2) * 0.05), y, 0.012, i % 2 ? '#ff5a4a' : '#fff6d8'); }
      },
    },
    garagem: {
      nome: 'Garagem', vig: ['6,8,12', 0, 0.55], frame: ['#6a6d72', '#45484d', '#5d6066'],
      floor(c, B, r) {
        rect(c, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, '#6f7174'); speck(c, B, r, 4200, ['rgba(0,0,0,.12)', 'rgba(255,255,255,.08)'], 0.012);
        for (const x of [-2.35, 0, 2.35]) line(c, [[x, B.y0], [x, B.y1]], 'rgba(0,0,0,.3)', 0.01);
        for (const [x, y, s] of [[-2.1, 0.8, 0.2], [2.15, -0.75, 0.16], [2.9, 0.75, 0.22]]) { oval(c, x, y, s, s * 0.7, 'rgba(15,12,10,.4)', 0.5); oval(c, x + 0.05, y, s * 0.5, s * 0.35, 'rgba(10,8,8,.4)'); }
        for (let i = 0; i < 6; i++) { let x = B.x0 + r() * (B.x1 - B.x0), y = B.y0 + r() * (B.y1 - B.y0); const p = [[x, y]]; for (let k = 0; k < 5; k++) p.push([x += (r() - 0.3) * 0.2, y += (r() - 0.5) * 0.2]); line(c, p, 'rgba(0,0,0,.28)', 0.006); }
      },
      props(c) {
        at(c, -2.72, 0, Math.PI / 2, () => { oval(c, 0, 0.05, 1, 0.2, 'rgba(0,0,0,.35)'); for (const x of [-0.72, 0.72]) rr(c, x - 0.24, -0.06, 0.48, 0.12, 0.05, '#17181a'); rr(c, -0.62, -0.13, 1.1, 0.26, 0.12, '#30343a'); oval(c, 0.16, 0, 0.3, 0.15, '#b8322a'); rr(c, -0.62, -0.1, 0.52, 0.2, 0.08, '#1c1210'); line(c, [[0.5, -0.33], [0.56, 0], [0.5, 0.33]], '#c9ced6', 0.03); for (const s of [-1, 1]) line(c, [[0.5, s * 0.33], [0.4, s * 0.36]], '#111', 0.04); circ(c, 0.66, 0, 0.07, '#e9edf2'); });
        for (const [x, y] of [[2.72, 0.42], [2.66, -0.02], [-1.88, 0.86]]) { circ(c, x + 0.02, y + 0.03, 0.24, 'rgba(0,0,0,.35)'); circ(c, x, y, 0.23, '#1b1c1e'); circ(c, x, y, 0.13, '#8d939b'); circ(c, x, y, 0.1, '#5b6068'); for (let i = 0; i < 5; i++) at(c, x, y, i * 1.257, () => rect(c, 0.01, -0.014, 0.1, 0.028, '#c9ced6')); }
        at(c, 1.88, -0.82, 0.2, () => { rr(c, -0.26, -0.15, 0.54, 0.32, 0.02, 'rgba(0,0,0,.35)'); rr(c, -0.28, -0.17, 0.54, 0.32, 0.02, '#c0392b'); rr(c, -0.12, -0.04, 0.22, 0.05, 0.02, '#2b2b2b'); });
      },
      anim(c, t) { const f = Math.sin(t * 13) * Math.sin(t * 1.7) > 0.93 ? 0.4 : 1; for (const s of [-1, 1]) { glow(c, s * 0.9, s * 0.99, 0.75, s < 0 ? '60,200,255' : '255,70,170', 0.26 * f); rr(c, s * 0.9 - 0.4, s * 0.955 - 0.01, 0.8, 0.02, 0.009, s < 0 ? `rgba(190,240,255,${f})` : `rgba(255,190,230,${f})`); } },
    },
    saloon: {
      nome: 'Saloon', vig: ['30,12,2', 0, 0.55], frame: ['#8a4a20', '#643010', '#7c401a'],
      floor(c, B, r) { planks(c, B, r, [104, 62, 32], [30, 20, 12], 0.22); for (let i = 0; i < 120; i++) circ(c, B.x0 + r() * (B.x1 - B.x0), B.y0 + r() * (B.y1 - B.y0), 0.007, 'rgba(25,12,5,.6)'); speck(c, B, r, 1800, ['rgba(236,200,130,.35)', 'rgba(210,165,95,.3)'], 0.013); },
      props(c) {
        barrel(c, -2.65, -0.5); barrel(c, -2.72, -0.02); barrel(c, 2.68, 0.55); barrel(c, -1.88, 0.84);
        at(c, 2.7, -0.3, 0.2, () => { circ(c, 0.02, 0.03, 0.36, 'rgba(0,0,0,.3)'); c.beginPath(); c.arc(0, 0, 0.33, 0, TAU); c.strokeStyle = '#6b3f1c'; c.lineWidth = 0.06; c.stroke(); for (let i = 0; i < 10; i++) at(c, 0, 0, i * 0.628, () => rect(c, 0.04, -0.013, 0.28, 0.026, '#7d4d24')); circ(c, 0, 0, 0.075, '#4a2a12'); circ(c, 0, 0, 0.03, '#a7a9ad'); });
        for (const [x, y, a, k] of [[1.6, -0.9, 0.2, '#b8322a'], [1.72, -0.87, 0.6, '#1b1b1b'], [1.84, -0.9, 1.1, '#b8322a']]) at(c, x, y, a, () => { rr(c, -0.04, -0.057, 0.09, 0.125, 0.008, 'rgba(0,0,0,.35)'); rr(c, -0.045, -0.062, 0.09, 0.125, 0.008, '#fbf7ea'); at(c, 0, 0, 0.785, () => rect(c, -0.016, -0.016, 0.032, 0.032, k)); });
        at(c, -2.68, 0.6, 0.4, () => { c.beginPath(); for (let i = 0; i < 4; i++) c.arc(0, 0, 0.2 - i * 0.03, 0, TAU); c.strokeStyle = '#c79a55'; c.lineWidth = 0.022; c.stroke(); });
      },
      anim(c, t) { for (const [x, y, k] of [[-1.88, 0.84, 0], [2.68, 0.55, 2]]) { const f = 0.8 + 0.2 * Math.sin(t * 7 + k) * Math.sin(t * 3.1 + k); glow(c, x, y, 0.75 * f, '255,170,70', 0.4 * f); circ(c, x, y, 0.045, '#8d7440'); circ(c, x, y, 0.028, '#ffe6a0'); } },
    },
  };
  const fix = id => (Object.hasOwn(LIST, id) ? id : 'noite');
  function thumb(canvas, id) {
    const c = canvas.getContext('2d'), S = LIST[fix(id)], w = canvas.width, h = canvas.height, s = w / 6.2, B = { x0: -3.1, x1: 3.1, y0: -h / 2 / s, y1: h / 2 / s };
    c.setTransform(s, 0, 0, s, w / 2, h / 2); S.floor(c, B, rng(11)); S.props(c, B, rng(13)); if (S.anim) S.anim(c, 1.2, B);
    rr(c, -HX - 0.155, -HY - 0.155, 2 * HX + 0.31, 2 * HY + 0.31, 0.07, S.frame[0]); rect(c, -HX, -HY, 2 * HX, 2 * HY, '#1a8055');
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 3.4); g.addColorStop(0, `rgba(${S.vig[0]},0)`); g.addColorStop(1, `rgba(${S.vig[0]},${S.vig[2] * 0.7})`); rect(c, B.x0, B.y0, 6.2, B.y1 - B.y0, g);
  }
  return { LIST, fix, thumb };
})();
