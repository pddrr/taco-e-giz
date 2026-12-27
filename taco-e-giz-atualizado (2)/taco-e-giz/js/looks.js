'use strict';
/*
  Personagens: guarda-roupa (38 peças), 33 cabelos, 18 barbas e 12 acessórios.
  Um visual ("fit") é um objeto só com ids, por isso cabe no localStorage e nas mensagens da rede:
    { skin, hair, hc, beard, hat, top, pants, shoes, acc: [ids] }
  Looks.fix() valida qualquer visual que venha de fora (outra versão, rede, dados antigos).
  - front(): personagem de frente (guarda-roupa, placar e sala)
  - topFeet/topBody/topHead: partes vistas de cima, usadas por Render na mesa
*/
const Looks = (() => {
  // ---------- peças: [id, nome, forma, cor principal, cor de detalhe] ----------
  const make = rows => rows.map(([id, nome, k, c, d]) => ({ id, nome, k, c, d }));
  const HATS = make([
    ['bone', 'Boné vermelho', 'cap', '#c0392b', '#f3ead8'],
    ['bonetras', 'Boné para trás', 'capback', '#1f4e8c', '#f3ead8'],
    ['bucket', 'Chapéu bucket', 'bucket', '#7d8a5a', '#5f6b41'],
    ['palha', 'Chapéu de palha', 'straw', '#e0bd6c', '#8c2f23'],
    ['panama', 'Panamá', 'fedora', '#efe6cf', '#1c1c1c'],
    ['cartola', 'Cartola', 'tophat', '#1b1b20', '#8c2f3a'],
    ['cowboy', 'Chapéu de cowboy', 'cowboy', '#7a4a26', '#e0c080'],
    ['gorro', 'Gorro de lã', 'beanie', '#2f7d6b', '#e8e0cc'],
    ['boina', 'Boina', 'beret', '#4a4a52', '#33333a'],
    ['bandana', 'Bandana', 'bandana', '#b3262e', '#ffffff'],
  ]);
  // sl = manga: long, short ou none
  const TOPS = make([
    ['camiseta', 'Camiseta branca', 'tee', '#eee9dd', '#cfc8b8'],
    ['preta', 'Camiseta preta', 'tee', '#24242a', '#3b3b44'],
    ['regata', 'Regata', 'tank', '#d98324', '#f3ead8'],
    ['polo', 'Polo azul', 'polo', '#2e75b6', '#f3ead8'],
    ['xadrez', 'Camisa xadrez', 'plaid', '#a8322a', '#2a1512'],
    ['havaiana', 'Camisa havaiana', 'floral', '#168a8f', '#ffd45a'],
    ['social', 'Camisa social', 'dress', '#dfe7f0', '#8c2f3a'],
    ['colete', 'Colete de sinuca', 'vest', '#2b2730', '#e9e4d8'],
    ['couro', 'Jaqueta de couro', 'jacket', '#2a211d', '#d8d0c0'],
    ['jeans', 'Jaqueta jeans', 'jacket', '#3f6a9a', '#efe6d2'],
    ['moletom', 'Moletom com capuz', 'hoodie', '#6b4a8c', '#e6dcf0'],
    ['futebol', 'Camisa de futebol', 'jersey', '#1f8a4c', '#f6f2e6'],
  ]);
  const SLEEVE = { tee: 'short', tank: 'none', polo: 'short', plaid: 'long', floral: 'short', dress: 'long', vest: 'long', jacket: 'long', hoodie: 'long', jersey: 'short' };
  const PANTS = make([
    ['jeansazul', 'Calça jeans azul', 'long', '#34598a', '#c9a45a'],
    ['jeanspreto', 'Calça jeans preta', 'long', '#26282e', '#5a5d66'],
    ['caqui', 'Calça cáqui', 'long', '#b39a6b', '#8a744b'],
    ['alfaiate', 'Calça social', 'crease', '#33333d', '#50505e'],
    ['bermuda', 'Bermuda jeans', 'short', '#5580ad', '#d9e4ef'],
    ['florida', 'Bermuda florida', 'shortfloral', '#d2503f', '#ffd98a'],
    ['treino', 'Calça de moletom', 'jogger', '#7b7f86', '#f3f3f3'],
    ['cargo', 'Calça cargo', 'cargo', '#5a6340', '#434a2f'],
  ]);
  const SHOES = make([
    ['tenis', 'Tênis branco', 'sneaker', '#f1efe8', '#9aa3ad'],
    ['canoalto', 'Tênis cano alto', 'hightop', '#c0392b', '#f6f2e6'],
    ['sapato', 'Sapato social', 'dress', '#1a1614', '#3a322d'],
    ['bicolor', 'Sapato bicolor', 'spectator', '#f1ead8', '#2a1a12'],
    ['bota', 'Bota de couro', 'boot', '#5e3a1e', '#2c1a0c'],
    ['botacowboy', 'Bota de cowboy', 'cowboot', '#8c5427', '#e0bd6c'],
    ['chinelo', 'Chinelo', 'flip', '#1f6fb5', '#f3ead8'],
    ['mocassim', 'Mocassim', 'loafer', '#7c3b22', '#c98a5a'],
  ]);
  const SLOTS = [['hat', 'Chapéus', HATS], ['top', 'Camisas', TOPS], ['pants', 'Calças', PANTS], ['shoes', 'Sapatos', SHOES]];
  const SKINS = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];
  const HAIRS = [
    ['careca', 'Careca'], ['calvo', 'Calvo com laterais'], ['raspado', 'Raspado'], ['curto', 'Curto'], ['militar', 'Militar'], ['degrade', 'Degradê'],
    ['social', 'Social de lado'], ['topete', 'Topete'], ['pompadour', 'Pompadour'], ['espetado', 'Espetado'], ['moicano', 'Moicano'], ['punk', 'Moicano punk'],
    ['franja', 'Franja'], ['tigela', 'Tigelinha'], ['cacheado', 'Cacheado curto'], ['cacheadolongo', 'Cacheado longo'], ['black', 'Black power'], ['flattop', 'Black quadrado'],
    ['dreads', 'Dreads curtos'], ['dreadslongos', 'Dreads longos'], ['nago', 'Trança nagô'], ['box', 'Box braids'], ['longo', 'Longo'], ['repartido', 'Longo ao meio'],
    ['ondulado', 'Ondulado'], ['chanel', 'Chanel'], ['chanelfranja', 'Chanel com franja'], ['rabo', 'Rabo de cavalo'], ['chiquinha', 'Maria-chiquinha'],
    ['coque', 'Coque'], ['samurai', 'Coque samurai'], ['coquinhos', 'Dois coquinhos'], ['mullet', 'Mullet'],
  ];
  const BEARDS = [
    ['', 'Sem barba'], ['porfazer', 'Por fazer'], ['curta', 'Barba curta'], ['cheia', 'Barba cheia'], ['longa', 'Barba longa'], ['lenhador', 'Lenhador'], ['viking', 'Viking trançada'],
    ['bifurcada', 'Bifurcada'], ['contorno', 'Contorno sem bigode'], ['cavanhaque', 'Cavanhaque'], ['circular', 'Cavanhaque com bigode'], ['vandyke', 'Van Dyke'], ['ancora', 'Âncora'],
    ['mosca', 'Mosca'], ['bigode', 'Bigode'], ['fino', 'Bigode fino'], ['guidao', 'Bigode guidão'], ['ferradura', 'Bigode ferradura'], ['costeletas', 'Costeletas'],
  ];
  // [id, nome, grupo]: do mesmo grupo só dá para usar um
  const ACCS = [
    ['oculos', 'Óculos de grau', 'rosto'], ['escuros', 'Óculos escuros', 'rosto'], ['tapaolho', 'Tapa-olho', 'rosto'],
    ['argola', 'Brincos de argola', 'orelha'], ['brilhante', 'Brincos de brilhante', 'orelha'],
    ['corrente', 'Corrente de ouro', 'corrente'], ['borboleta', 'Gravata borboleta', 'pescoco'], ['cachecol', 'Cachecol', 'pescoco'], ['fone', 'Fone no pescoço', 'pescoco'],
    ['anel', 'Anel', 'anel'], ['pulseira', 'Pulseira', 'pulseira'], ['relogio', 'Relógio', 'relogio'],
  ].map(([id, nome, g]) => ({ id, nome, g }));
  // liga ou desliga um acessório, tirando o que ocupa o mesmo lugar
  function toggleAcc(acc, id) {
    if (acc.includes(id)) return acc.filter(a => a !== id);
    const g = find(ACCS, id).g; return acc.filter(a => find(ACCS, a).g !== g).concat(id);
  }
  const HAIR_COLORS = ['#1b1512', '#4a2c18', '#8a5a2b', '#d1a545', '#a63a1e', '#b9b9b9'];
  const DEFAULTS = [
    { skin: 2, hair: 'curto', hc: 0, beard: '', hat: '', top: 'xadrez', pants: 'jeansazul', shoes: 'tenis' },
    { skin: 4, hair: 'black', hc: 0, beard: '', hat: '', top: 'polo', pants: 'caqui', shoes: 'mocassim' },
    { skin: 0, hair: 'longo', hc: 4, beard: '', hat: 'bone', top: 'jeans', pants: 'jeanspreto', shoes: 'canoalto' },
    { skin: 3, hair: 'curto', hc: 1, beard: 'cheia', hat: 'panama', acc: ['escuros'], top: 'havaiana', pants: 'bermuda', shoes: 'chinelo' },
  ];
  const find = (list, id) => list.find(x => x.id === id) || null;

  function fix(f, seat = 0) {
    const d = DEFAULTS[seat % 4], o = f && typeof f === 'object' ? f : {};
    const num = (v, list, def) => (Number.isInteger(v) && v >= 0 && v < list.length ? v : def);
    const id = (v, list, def) => (find(list, v) ? v : def);
    return {
      skin: num(o.skin, SKINS, d.skin), hc: num(o.hc, HAIR_COLORS, d.hc),
      beard: BEARDS.some(b => b[0] === o.beard) ? o.beard : o.beard === true ? 'cheia' : o.beard === false ? '' : d.beard,   // true/false: visuais salvos antes
      acc: (Array.isArray(o.acc) ? o.acc.slice(0, 12) : []).reduce((l, a) => (find(ACCS, a) && !l.includes(a) ? toggleAcc(l, a) : l), []),
      hair: HAIRS.some(h => h[0] === o.hair) ? o.hair : d.hair,
      hat: o.hat === '' ? '' : id(o.hat, HATS, d.hat), top: id(o.top, TOPS, d.top), pants: id(o.pants, PANTS, d.pants), shoes: id(o.shoes, SHOES, d.shoes),
    };
  }
  function random() {
    const n = l => Math.floor(Math.random() * l.length), p = l => l[n(l)];
    return { skin: n(SKINS), hc: n(HAIR_COLORS), beard: Math.random() < 0.55 ? '' : p(BEARDS)[0], hair: p(HAIRS)[0], acc: ACCS.filter(() => Math.random() < 0.18).map(a => a.id), hat: Math.random() < 0.3 ? '' : p(HATS).id, top: p(TOPS).id, pants: p(PANTS).id, shoes: p(SHOES).id };
  }
  const parts = f => ({ acc: f.acc || [], skin: SKINS[f.skin], hc: HAIR_COLORS[f.hc], hat: find(HATS, f.hat), top: find(TOPS, f.top), pants: find(PANTS, f.pants), shoes: find(SHOES, f.shoes) });

  // ---------- utilidades de desenho ----------
  function shade(hex, f) {
    const m = i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); };
    return `rgb(${m(1)},${m(3)},${m(5)})`;
  }
  function el(c, x, y, rx, ry, fill, a0 = 0, a1 = Math.PI * 2) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, a0, a1); c.closePath(); c.fillStyle = fill; c.fill(); }
  function poly(c, pts, fill) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = fill; c.fill(); }
  function line(c, pts, col, w) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  function rr(c, x, y, w, h, r, fill) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function flower(c, x, y, r, col) { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; el(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, r * 0.7, col); } el(c, x, y, r * 0.55, r * 0.55, '#fff6da'); }

  // ---------- de frente (x centrado em 0; y de 0 no topo a 210 no chão) ----------
  function fShoes(c, P) {
    const { k, c: col, d } = P.shoes, tall = k === 'boot' || k === 'cowboot';
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 11, 0); c.scale(s, 1);
      if (k === 'flip') {
        el(c, 3, 199, 9, 5, P.skin); rr(c, -7, 201, 20, 4, 2, d);
        line(c, [[-3, 195], [4, 201], [9, 195]], col, 2.4);
      } else {
        if (tall) { rr(c, -8, 170, 16, 28, 3, col); if (k === 'cowboot') { poly(c, [[-8, 170], [0, 176], [8, 170], [8, 174], [0, 180], [-8, 174]], d); line(c, [[-3, 184], [0, 190], [3, 184]], d, 1.2); } else for (const y of [178, 184, 190]) line(c, [[-4, y], [4, y + 2]], d, 1.4); }
        if (k === 'hightop') { rr(c, -7.5, 182, 15, 16, 3, col); el(c, 0, 188, 3.4, 3.4, d); }
        c.beginPath(); c.moveTo(-8, 193); c.quadraticCurveTo(4, 188, 13, 197); c.quadraticCurveTo(16, 203, 12, 204); c.lineTo(-8, 204); c.closePath(); c.fillStyle = col; c.fill();
        if (k === 'spectator') { c.beginPath(); c.moveTo(6, 193); c.quadraticCurveTo(16, 197, 13, 204); c.lineTo(5, 204); c.closePath(); c.fillStyle = d; c.fill(); poly(c, [[-8, 193], [-3, 192], [-4, 204], [-8, 204]], d); }
        if (k === 'loafer') rr(c, -2, 193, 9, 3, 1, d);
        if (k === 'sneaker' || k === 'hightop') { rr(c, -9, 202, 24, 4, 2, k === 'sneaker' ? '#d5d9dd' : d); line(c, [[0, 194], [5, 196]], d, 1.4); line(c, [[-1, 197], [5, 199]], d, 1.4); }
        else rr(c, -9, 203, 23, 3, 1, k === 'dress' ? '#000' : shade(k === 'spectator' ? d : col, -0.45));
        if (k === 'dress') line(c, [[3, 195], [8, 197]], 'rgba(255,255,255,.45)', 1.5);
      }
      c.restore();
    }
  }
  function fPants(c, P) {
    const { k, c: col, d } = P.pants, sh = k === 'short' || k === 'shortfloral', y1 = sh ? 152 : 196, w = k === 'jogger' || k === 'cargo' ? 11 : 9.5;
    for (const s of [-1, 1]) line(c, [[s * 11, 140], [s * 11, 196]], P.skin, 11);
    c.beginPath(); c.moveTo(-20, 108); c.lineTo(20, 108); c.lineTo(22, 122); c.lineTo(11 + w, y1); c.lineTo(11 - w, y1); c.lineTo(0, 130); c.lineTo(-11 + w, y1); c.lineTo(-11 - w, y1); c.lineTo(-22, 122); c.closePath();
    const g = c.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, shade(col, -0.22)); g.addColorStop(0.35, col); g.addColorStop(0.65, col); g.addColorStop(1, shade(col, -0.25)); c.fillStyle = g; c.fill();
    if (k === 'shortfloral') { c.save(); c.clip(); for (const [x, y] of [[-15, 122], [-5, 116], [-13, 138], [6, 122], [16, 118], [13, 136], [-18, 149], [8, 149]]) flower(c, x, y, 2.6, d); c.restore(); }
    line(c, [[0, 114], [0, 130]], 'rgba(0,0,0,.3)', 1);
    for (const s of [-1, 1]) {
      if (k === 'long' || k === 'short') line(c, [[s * 19, 114], [s * 12, 119]], d, 1);
      if (k === 'crease') line(c, [[s * 11, 124], [s * 11, 194]], d, 1.2);
      if (k === 'jogger') { rr(c, s * 11 - 9, 190, 18, 6, 2, shade(col, -0.3)); line(c, [[s * 19.5, 118], [s * 20, 188]], d, 2); }
      if (k === 'cargo') rr(c, s * 15 - 6, 146, 12, 14, 2, d);
      if (k === 'short') line(c, [[s * 11 - 9, 150], [s * 11 + 9, 150]], d, 2);
    }
    rr(c, -20, 107, 40, 5, 1, k === 'jogger' || k === 'shortfloral' ? shade(col, -0.2) : '#2a1a10');
    if (k !== 'jogger' && k !== 'shortfloral') rr(c, -4, 106.5, 8, 6, 1, '#d8b45a');
  }
  function fTop(c, P) {
    const { k, c: col, d } = P.top, sl = SLEEVE[k], arm = k === 'vest' ? d : col;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const A = [[s * 24, 66], [s * 31, 90], [s * 31, 114]];
      line(c, A, P.skin, 10); el(c, s * 31, 118, 6, 7, P.skin);
      if (sl === 'long') { line(c, [A[0], A[1], [s * 31, 108]], shade(arm, -0.12), 13); rr(c, s * 31 - 6.5, 108, 13, 5, 2, k === 'jacket' || k === 'hoodie' ? shade(arm, -0.3) : k === 'plaid' ? d : '#fff'); }
      if (sl === 'short') line(c, [A[0], [s * 29, 82]], shade(arm, -0.12), 14);
      if (k === 'jersey') line(c, [[s * 24, 88], [s * 35, 86]], d, 2);
    }
    c.lineCap = 'butt';
    const body = () => { c.beginPath(); c.moveTo(-9, 55); c.quadraticCurveTo(-24, 57, -28, 66); c.lineTo(-22, 84); c.lineTo(-21, 112); c.lineTo(21, 112); c.lineTo(22, 84); c.lineTo(28, 66); c.quadraticCurveTo(24, 57, 9, 55); c.quadraticCurveTo(0, 63, -9, 55); c.closePath(); };
    if (k === 'tank') { c.beginPath(); c.moveTo(-9, 55); c.quadraticCurveTo(-24, 57, -28, 66); c.lineTo(-20, 78); c.lineTo(20, 78); c.lineTo(28, 66); c.quadraticCurveTo(24, 57, 9, 55); c.closePath(); c.fillStyle = P.skin; c.fill(); c.beginPath(); c.moveTo(-17, 57); c.lineTo(-11, 56); c.quadraticCurveTo(0, 86, 11, 56); c.lineTo(17, 57); c.quadraticCurveTo(14, 76, 22, 82); c.lineTo(21, 112); c.lineTo(-21, 112); c.lineTo(-22, 82); c.quadraticCurveTo(-14, 76, -17, 57); c.closePath(); } else body();
    const g = c.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, shade(col, -0.2)); g.addColorStop(0.4, shade(col, 0.06)); g.addColorStop(1, shade(col, -0.25)); c.fillStyle = g; c.fill();
    c.save(); c.clip();
    if (k === 'plaid') { for (let x = -24; x <= 24; x += 8) line(c, [[x, 50], [x, 114]], 'rgba(20,8,6,.5)', 2.4); for (let y = 60; y < 114; y += 8) line(c, [[-30, y], [30, y]], 'rgba(20,8,6,.5)', 2.4); for (let y = 64; y < 114; y += 16) line(c, [[-30, y], [30, y]], 'rgba(255,225,170,.35)', 1); }
    if (k === 'floral') for (const [x, y] of [[-19, 66], [-8, 76], [-17, 90], [-6, 102], [9, 70], [19, 80], [7, 91], [17, 104], [22, 65]]) flower(c, x, y, 3, d);
    if (k === 'jersey') { for (let x = -20; x <= 20; x += 10) line(c, [[x, 50], [x, 114]], d, 4); c.fillStyle = '#143d26'; c.font = '700 20px Barlow, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; rr(c, -10, 74, 20, 22, 3, 'rgba(246,242,230,.92)'); c.fillStyle = '#143d26'; c.fillText('8', 0, 86); }
    if (k === 'vest' || k === 'jacket') {
      const inner = k === 'vest' ? d : d; poly(c, [[-11, 52], [11, 52], [k === 'vest' ? 0 : 7, k === 'vest' ? 86 : 114], [k === 'vest' ? 0 : -7, k === 'vest' ? 86 : 114]], inner);
      for (const s of [-1, 1]) { poly(c, [[s * 11, 53], [s * 17, 62], [s * (k === 'vest' ? 4 : 8), 80], [s * 6, 74]], shade(col, 0.16)); if (k === 'jacket') line(c, [[s * 13, 96], [s * 20, 92]], shade(col, 0.3), 1.4); }
      if (k === 'vest') for (const y of [90, 98, 106]) el(c, 0, y, 1.4, 1.4, '#d8b45a');
    }
    if (k === 'hoodie') { rr(c, -13, 92, 26, 15, 4, shade(col, -0.18)); line(c, [[-4, 62], [-5, 80]], d, 1.4); line(c, [[4, 62], [5, 80]], d, 1.4); }
    if (k === 'plaid' || k === 'floral' || k === 'dress') { line(c, [[0, 60], [0, 114]], 'rgba(0,0,0,.25)', 1); for (let y = 70; y < 112; y += 10) el(c, 0, y, 1.1, 1.1, '#fff'); }
    if (k === 'tee') line(c, [[-20, 108], [20, 108]], d, 1);
    c.restore();
    if (k === 'dress' || k === 'vest') { poly(c, [[-3, 60], [3, 60], [2, 65], [-2, 65]], '#8c2f3a'); poly(c, [[-2, 65], [2, 65], [4, k === 'vest' ? 82 : 96], [0, k === 'vest' ? 86 : 102], [-4, k === 'vest' ? 82 : 96]], '#8c2f3a'); }
  }
  // ---------- cabelos de frente: fHairBack fica atrás do corpo; fHair, sobre a testa ----------
  const SIDES = { raspado: 1, militar: 1, degrade: 1, moicano: 1, punk: 1, flattop: 1, samurai: 1 };   // laterais batidas
  function mane(c, h, y, w, wavy) {   // cabelo comprido atrás dos ombros
    c.beginPath(); c.moveTo(-17, 24);
    if (wavy) { for (let i = 0; i <= 4; i++) c.quadraticCurveTo(-w - 5 + (i % 2) * 5, 24 + (y - 24) * (i + 0.5) / 5, -w + (i % 2) * 2, 24 + (y - 24) * (i + 1) / 5); for (let i = 4; i >= 0; i--) c.quadraticCurveTo(w + 5 - (i % 2) * 5, 24 + (y - 24) * (i + 0.5) / 5, i ? w - (i % 2) * 2 : 17, 24 + (y - 24) * i / 5); }
    else { c.quadraticCurveTo(-w - 3, (y + 24) / 2, -w + 1, y); c.quadraticCurveTo(0, y + 4, w - 1, y); c.quadraticCurveTo(w + 3, (y + 24) / 2, 17, 24); }
    c.closePath(); c.fillStyle = h; c.fill();
  }
  function ropes(c, h, y, n, w, beads) {   // tranças e dreads soltos dos dois lados
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = s * (13 + i * 3.1), y2 = y - i * 3; line(c, [[x * 0.92, 24], [x, 40], [x * 1.05, y2]], i % 2 ? shade(h, 0.12) : h, w); for (let q = 34; q < y2; q += 5) line(c, [[x - w / 2, q], [x + w / 2, q + 2]], shade(h, -0.35), 0.8); if (beads) el(c, x * 1.05, y2, 1.8, 1.8, i % 2 ? '#e0b64f' : '#e2543f'); }
  }
  function fHairBack(c, f, P, hat) {
    const h = P.hc, dk = shade(h, -0.25), k = f.hair;
    if (k === 'longo' || k === 'repartido') mane(c, dk, 76, 20);
    if (k === 'ondulado') mane(c, dk, 78, 21, true);
    if (k === 'chanel' || k === 'chanelfranja') mane(c, dk, 53, 20);
    if (k === 'mullet') mane(c, dk, 66, 15);
    if (k === 'cacheadolongo') for (let i = 0; i < 18; i++) { const a = i / 17, s = i % 2 ? 1 : -1; el(c, s * (15 + 6 * Math.sin(a * 3)), 24 + a * 50, 7, 7, i % 3 ? dk : h); }
    if (k === 'black') el(c, 0, hat ? 30 : 24, 27, hat ? 20 : 25, h);
    if (k === 'dreadslongos') ropes(c, dk, 82, 4, 3.4);
    if (k === 'box') ropes(c, dk, 92, 5, 2.4, true);
    if (k === 'rabo') { c.beginPath(); c.moveTo(8, 18); c.bezierCurveTo(34, 14, 28, 50, 21, 72); c.quadraticCurveTo(15, 56, 15, 30); c.closePath(); c.fillStyle = dk; c.fill(); el(c, 17, 22, 3, 4, '#e2543f'); }
    if (k === 'chiquinha') for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 15, 26); c.bezierCurveTo(s * 34, 22, s * 30, 52, s * 24, 66); c.quadraticCurveTo(s * 18, 48, s * 15, 34); c.closePath(); c.fillStyle = dk; c.fill(); el(c, s * 18, 28, 3, 3.6, '#e2543f'); }
    if (!hat) {
      if (k === 'coque') el(c, 0, 8, 8, 8, h);
      if (k === 'samurai') { el(c, 0, 9, 6, 6, h); line(c, [[-4, 14], [4, 14]], '#2a1a10', 2); }
      if (k === 'coquinhos') for (const s of [-1, 1]) { el(c, s * 13, 12, 7, 7, h); c.beginPath(); c.arc(s * 13, 12, 3.6, 0, 4.6); c.strokeStyle = dk; c.lineWidth = 1.2; c.stroke(); }
      if (k === 'flattop') rr(c, -18, -2, 36, 30, 4, h);
    }
  }
  const capPath = (c, brow = 24, side = 35) => { c.beginPath(); c.moveTo(-17, side); c.quadraticCurveTo(-19, 13, 0, 13); c.quadraticCurveTo(19, 13, 17, side); c.quadraticCurveTo(14, brow + 1, 5, brow); c.quadraticCurveTo(-8, brow + 1, -12, brow + 3); c.quadraticCurveTo(-15, brow + 5, -17, side); c.closePath(); };
  function fHair(c, f, P, hat) {
    const h = P.hc, dk = shade(h, -0.3), lt = shade(h, 0.18), k = f.hair;
    const cap = (b, s) => { capPath(c, b, s); c.fillStyle = h; c.fill(); };
    const bangs = y => { c.beginPath(); c.moveTo(-17, 36); c.quadraticCurveTo(-19, 13, 0, 13); c.quadraticCurveTo(19, 13, 17, 36); c.lineTo(14.5, y); c.quadraticCurveTo(0, y + 2.5, -14.5, y); c.closePath(); c.fillStyle = h; c.fill(); for (let x = -10; x <= 10; x += 5) line(c, [[x * 0.8, 17], [x, y]], dk, 0.7); };
    if (k === 'careca') { if (!hat) el(c, -5, 22, 5, 3, 'rgba(255,255,255,.25)'); return; }
    c.save();
    if (hat) { c.beginPath(); c.rect(-40, 23, 80, 90); c.clip(); }   // com chapéu só aparece o que sai por baixo
    if (SIDES[k]) { c.globalAlpha = k === 'raspado' ? 0.55 : 0.42; cap(24, 34); c.globalAlpha = 1; }
    switch (k) {
      case 'calvo': for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13, 23); c.quadraticCurveTo(s * 20, 26, s * 17.5, 40); c.lineTo(s * 14.5, 36); c.quadraticCurveTo(s * 15, 29, s * 13, 23); c.fillStyle = h; c.fill(); } if (!hat) el(c, -4, 20, 5, 2.6, 'rgba(255,255,255,.28)'); break;
      case 'raspado': break;
      case 'militar': poly(c, [[-14, 23], [-14.5, 13], [-11, 10.5], [11, 10.5], [14.5, 13], [14, 23], [0, 21]], h); break;
      case 'degrade': c.beginPath(); c.moveTo(-15, 24); c.quadraticCurveTo(-15, 10, 0, 10); c.quadraticCurveTo(15, 10, 15, 24); c.quadraticCurveTo(0, 20, -15, 24); c.fillStyle = h; c.fill(); break;
      case 'social': cap(22, 33); c.beginPath(); c.moveTo(-10, 14); c.quadraticCurveTo(4, 6, 17, 20); c.quadraticCurveTo(16, 27, 12, 26); c.quadraticCurveTo(2, 24, -10, 14); c.fillStyle = h; c.fill(); for (const q of [0, 4]) { c.beginPath(); c.moveTo(-7, 14 + q * 0.4); c.quadraticCurveTo(5, 10 + q, 14, 21 + q * 0.8); c.strokeStyle = dk; c.lineWidth = 0.8; c.stroke(); } line(c, [[-10, 13], [-9.4, 23]], P.skin, 1.2); break;
      case 'topete': cap(23, 34); c.beginPath(); c.moveTo(-13, 22); c.bezierCurveTo(-18, 4, 2, 0, 14, 5); c.bezierCurveTo(18, 12, 15, 19, 13, 23); c.quadraticCurveTo(0, 17, -13, 22); c.fillStyle = h; c.fill(); for (const x of [-7, 0, 7]) line(c, [[x, 19], [x + 4, 7]], lt, 1); break;
      case 'pompadour': cap(23, 36); c.beginPath(); c.moveTo(-15, 23); c.bezierCurveTo(-24, -4, 24, -6, 16, 22); c.bezierCurveTo(8, 12, -6, 12, -15, 23); c.fillStyle = h; c.fill(); c.beginPath(); c.moveTo(-11, 12); c.bezierCurveTo(-4, 1, 8, 1, 12, 9); c.strokeStyle = lt; c.lineWidth = 1.8; c.stroke(); break;
      case 'espetado': cap(23, 33); for (let i = -3; i <= 3; i++) poly(c, [[i * 5 - 4, 18], [i * 6.4, 2 + Math.abs(i) * 2.6], [i * 5 + 4, 18]], i % 2 ? lt : h); break;
      case 'moicano': c.beginPath(); c.moveTo(-5, 24); c.quadraticCurveTo(-7, 4, 0, 3); c.quadraticCurveTo(7, 4, 5, 24); c.closePath(); c.fillStyle = h; c.fill(); break;
      case 'punk': for (let i = -2; i <= 2; i++) poly(c, [[-5, 22], [i * 7, -14 + Math.abs(i) * 5], [5, 22]], i % 2 ? lt : h); break;
      case 'franja': bangs(28); break;
      case 'tigela': c.beginPath(); c.moveTo(-19, 33); c.bezierCurveTo(-23, 4, 23, 4, 19, 33); c.lineTo(15, 28); c.quadraticCurveTo(0, 30, -15, 28); c.closePath(); c.fillStyle = h; c.fill(); c.beginPath(); c.arc(0, 26, 15, 3.9, 5.2); c.strokeStyle = lt; c.lineWidth = 2; c.stroke(); break;
      case 'cacheado': case 'cacheadolongo': cap(23, 35); for (let i = 0; i < 15; i++) { const a = Math.PI + i / 14 * Math.PI, q = i % 2 ? 1 : 0.84; el(c, Math.cos(a) * 17 * q, 26 + Math.sin(a) * 16 * q, 4.6, 4.6, i % 3 ? h : lt); } break;
      case 'black': cap(23, 35); if (!hat) for (let i = 0; i < 16; i++) { const a = Math.PI + i / 15 * Math.PI; el(c, Math.cos(a) * 22, 23 + Math.sin(a) * 20, 1.6, 1.6, lt); } break;
      case 'flattop': rr(c, -18, -2, 36, 25, 4, h); for (let x = -12; x <= 12; x += 4) line(c, [[x, 1], [x, 5]], lt, 1); break;
      case 'dreads': cap(23, 34); for (let i = -4; i <= 4; i++) line(c, [[i * 3.4, 15], [i * 5, 12 + Math.abs(i) * 2], [i * 5.2, 19 + Math.abs(i) * 5]], i % 2 ? lt : h, 3.6); break;
      case 'dreadslongos': case 'box': cap(23, 35); for (let i = -3; i <= 3; i++) line(c, [[i * 1.5, 13.5], [i * 4.6, 24]], dk, 1); break;
      case 'nago': cap(24, 35); for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 3.4, 25 + Math.abs(i)); c.quadraticCurveTo(i * 3.2, 17, i * 1.8, 13); c.strokeStyle = P.skin; c.lineWidth = 0.9; c.stroke(); } break;
      case 'repartido': c.beginPath(); c.moveTo(0, 13); c.bezierCurveTo(-24, 12, -20, 40, -19, 56); c.lineTo(-13.5, 52); c.bezierCurveTo(-15, 36, -12, 26, 0, 17); c.bezierCurveTo(12, 26, 15, 36, 13.5, 52); c.lineTo(19, 56); c.bezierCurveTo(20, 40, 24, 12, 0, 13); c.fillStyle = h; c.fill(); break;
      case 'ondulado': cap(22, 40); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) el(c, s * (17 + (i % 2) * 2), 30 + i * 8, 3.6, 5.4, i % 2 ? h : lt); break;
      case 'chanel': cap(22, 44); for (const s of [-1, 1]) poly(c, [[s * 14, 26], [s * 19, 28], [s * 20, 52], [s * 13.5, 50]], h); break;
      case 'chanelfranja': bangs(28); for (const s of [-1, 1]) poly(c, [[s * 13.5, 26], [s * 19, 28], [s * 20, 52], [s * 13.5, 50]], h); break;
      case 'samurai': c.beginPath(); c.moveTo(-13, 23); c.quadraticCurveTo(-12, 12, 0, 12); c.quadraticCurveTo(12, 12, 13, 23); c.quadraticCurveTo(0, 18, -13, 23); c.fillStyle = h; c.fill(); for (const x of [-6, 0, 6]) line(c, [[x, 20], [x * 0.4, 12]], lt, 0.8); break;
      case 'mullet': cap(25, 33); poly(c, [[-9, 22], [-5, 28], [-2, 23], [2, 28], [5, 23], [9, 27], [11, 20]], h); break;
      default: cap(24, 35);
    }
    c.restore();
  }

  // ---------- barbas de frente (a boca é desenhada por cima) ----------
  function fBeard(c, f, P) {
    const k = f.beard, h = P.hc, dk = shade(h, -0.25), lt = shade(h, 0.15); if (!k) return;
    const full = (bottom, w = 15, stache = true, square) => {
      c.beginPath(); c.moveTo(-16.2, 34);
      if (square) { c.lineTo(-w, bottom - 6); c.quadraticCurveTo(-w, bottom, -w + 5, bottom); c.lineTo(w - 5, bottom); c.quadraticCurveTo(w, bottom, w, bottom - 6); c.lineTo(16.2, 34); }
      else { c.bezierCurveTo(-w - 1, bottom - 6, -7, bottom, 0, bottom); c.bezierCurveTo(7, bottom, w + 1, bottom - 6, 16.2, 34); }
      if (stache) { c.quadraticCurveTo(11, 42, 0, 41); c.quadraticCurveTo(-11, 42, -16.2, 34); } else { c.quadraticCurveTo(13, 49, 0, 50); c.quadraticCurveTo(-13, 49, -16.2, 34); }
      c.closePath(); c.fillStyle = h; c.fill();
    };
    const stache = (w, t = 2.6, y = 41.6) => { c.beginPath(); c.moveTo(0, y - t * 0.7); c.quadraticCurveTo(w * 0.6, y - t, w, y + t * 0.8); c.quadraticCurveTo(w * 0.4, y + t * 0.9, 0, y + t * 0.35); c.quadraticCurveTo(-w * 0.4, y + t * 0.9, -w, y + t * 0.8); c.quadraticCurveTo(-w * 0.6, y - t, 0, y - t * 0.7); c.closePath(); c.fillStyle = h; c.fill(); };
    const chin = (w, y0, y1) => { c.beginPath(); c.moveTo(-w, y0); c.quadraticCurveTo(-w * 0.8, y1, 0, y1); c.quadraticCurveTo(w * 0.8, y1, w, y0); c.quadraticCurveTo(0, y0 + 1.5, -w, y0); c.closePath(); c.fillStyle = h; c.fill(); };
    const strands = (y, xs) => { for (const x of xs) line(c, [[x, 50], [x * 0.8, y]], dk, 0.8); };
    switch (k) {
      case 'porfazer': c.globalAlpha = 0.38; full(53, 14.5); c.globalAlpha = 1; break;
      case 'curta': full(53.5, 14.5); break;
      case 'cheia': full(57); strands(55, [-6, 0, 6]); break;
      case 'longa': full(76, 13); strands(72, [-6, -2, 2, 6]); break;
      case 'lenhador': full(65, 15, true, true); strands(63, [-9, -4, 1, 6, 10]); break;
      case 'viking': full(60, 14); for (let i = 0; i < 4; i++) el(c, 0, 60 + i * 5, 4.4 - i * 0.5, 3.4, i % 2 ? lt : h); rr(c, -2.6, 77, 5.2, 3, 1, '#d8b45a'); poly(c, [[-2.4, 80], [2.4, 80], [0, 86]], h); break;
      case 'bifurcada': full(56, 14); for (const s of [-1, 1]) poly(c, [[s * 0.5, 53], [s * 10, 51], [s * 6, 68]], h); break;
      case 'contorno': full(57, 15, false); break;
      case 'cavanhaque': chin(6.5, 48.5, 58); break;
      case 'circular': chin(7.5, 48, 57); stache(7.5); for (const s of [-1, 1]) line(c, [[s * 6.8, 42], [s * 7, 49]], h, 2.2); break;
      case 'vandyke': chin(5, 48.5, 63); stache(9, 1.8); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 7, 42.4); c.quadraticCurveTo(s * 11, 43, s * 11.5, 39); c.strokeStyle = h; c.lineWidth = 1.4; c.stroke(); } break;
      case 'ancora': stache(6, 1.7); line(c, [[0, 48], [0, 53]], h, 2.2); c.beginPath(); c.moveTo(-10, 47); c.quadraticCurveTo(-6, 54.5, 0, 54.5); c.quadraticCurveTo(6, 54.5, 10, 47); c.strokeStyle = h; c.lineWidth = 2.6; c.stroke(); break;
      case 'mosca': poly(c, [[-2.6, 48], [2.6, 48], [1.4, 52.5], [-1.4, 52.5]], h); break;
      case 'bigode': stache(9, 3); break;
      case 'fino': stache(7, 1.1, 42); break;
      case 'guidao': stache(9, 2.6); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 7, 42.6); c.bezierCurveTo(s * 12, 46, s * 16, 42, s * 13, 37.5); c.strokeStyle = h; c.lineWidth = 2; c.stroke(); } break;
      case 'ferradura': stache(8.5, 2.8); for (const s of [-1, 1]) line(c, [[s * 7.4, 42], [s * 8.4, 54]], h, 3.2); break;
      case 'costeletas': for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 16.2, 30); c.lineTo(s * 13, 31); c.quadraticCurveTo(s * 12, 40, s * 7.5, 46); c.quadraticCurveTo(s * 11, 51, s * 13.5, 45); c.quadraticCurveTo(s * 16, 40, s * 16.2, 30); c.fillStyle = h; c.fill(); } break;
    }
  }

  // ---------- acessórios de frente ----------
  function fAccBody(c, P) {   // sobre a roupa, antes da cabeça
    const has = a => P.acc.includes(a);
    if (has('corrente')) { c.beginPath(); c.moveTo(-9, 57); c.quadraticCurveTo(0, 86, 9, 57); c.strokeStyle = '#e8bd4a'; c.lineWidth = 2; c.stroke(); el(c, 0, 73, 3.4, 3.4, '#ffd96a'); el(c, 0, 73, 1.6, 1.6, '#b98a1c'); }
    if (has('fone')) { c.beginPath(); c.moveTo(-15, 64); c.quadraticCurveTo(0, 50, 15, 64); c.strokeStyle = '#1d2026'; c.lineWidth = 3.4; c.stroke(); for (const s of [-1, 1]) { rr(c, s * 14 - 4.5, 61, 9, 13, 3.5, '#1d2026'); rr(c, s * 14 - 2.5, 64, 5, 7, 2, '#4aa3df'); } }
    if (has('anel')) { rr(c, -34, 120.5, 4, 2.6, 1, '#ffd96a'); el(c, -32, 120.4, 1.7, 1.7, '#5fd0e8'); }
    if (has('pulseira')) for (let i = 0; i < 5; i++) el(c, -36 + i * 2.5, 112.5, 1.7, 1.9, ['#e2543f', '#ffd45a', '#2f9f6b', '#4aa3df', '#f3ead8'][i]);
    if (has('relogio')) { rr(c, 25, 110.5, 12, 4, 1, '#2a1a10'); el(c, 31, 112.5, 4, 4, '#d8b45a'); el(c, 31, 112.5, 2.9, 2.9, '#fbf8ee'); line(c, [[31, 112.5], [31, 110.6]], '#222', 0.7); line(c, [[31, 112.5], [32.6, 113]], '#222', 0.7); }
  }
  function fAccHead(c, P) {
    const has = a => P.acc.includes(a);
    if (has('argola')) for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 17.5, 44, 3.6, 0, Math.PI * 2); c.strokeStyle = '#ffd35a'; c.lineWidth = 1.4; c.stroke(); }
    if (has('brilhante')) for (const s of [-1, 1]) { el(c, s * 17, 40, 2, 2, '#e9fbff'); el(c, s * 17.6, 39.4, 0.8, 0.8, '#7fd6f2'); }
    if (has('oculos')) { for (const s of [-1, 1]) { rr(c, s * 6.6 - 5, 30, 10, 8, 2.6, 'rgba(210,235,250,.3)'); c.strokeStyle = '#17181c'; c.lineWidth = 1.5; c.stroke(); line(c, [[s * 11.6, 33], [s * 16, 32.4]], '#17181c', 1.3); } line(c, [[-1.6, 33], [1.6, 33]], '#17181c', 1.4); }
    if (has('escuros')) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 1.4, 30.4); c.lineTo(s * 12.4, 30); c.quadraticCurveTo(s * 13, 39.5, s * 6.6, 39.5); c.quadraticCurveTo(s * 1.8, 39, s * 1.4, 30.4); c.fillStyle = '#121317'; c.fill(); line(c, [[s * 12, 31.4], [s * 16, 32]], '#121317', 1.5); line(c, [[s * 4, 32.4], [s * 7.4, 32.2]], 'rgba(255,255,255,.5)', 1.1); } line(c, [[-2, 31.2], [2, 31.2]], '#121317', 1.7); }
    if (has('tapaolho')) { line(c, [[-16, 27], [16, 37]], '#17120f', 1.5); c.beginPath(); c.moveTo(-11, 30); c.lineTo(-1.4, 32); c.quadraticCurveTo(-2, 40, -6.4, 39.6); c.quadraticCurveTo(-11, 38, -11, 30); c.fillStyle = '#17120f'; c.fill(); }
    if (has('borboleta')) { for (const s of [-1, 1]) poly(c, [[0, 60], [s * 10, 55.5], [s * 10, 65.5]], '#b3262e'); rr(c, -2.4, 57.6, 4.8, 5, 1.4, '#7f161d'); }
    if (has('cachecol')) { rr(c, -14, 52, 28, 10, 5, '#c0392b'); rr(c, 3, 58, 9, 32, 2, '#a52e22'); for (let i = -10; i < 12; i += 6) line(c, [[i, 52.5], [i + 2, 61.5]], '#f3ead8', 1.8); for (const y of [68, 76, 84]) line(c, [[3, y], [12, y]], '#f3ead8', 2); }
  }
  function fHat(c, H) {
    const { k, c: col, d } = H, dk = shade(col, -0.3), lt = shade(col, 0.15);
    const dome = (top, y, w) => { c.beginPath(); c.moveTo(-w, y); c.bezierCurveTo(-w, top, w, top, w, y); c.closePath(); c.fillStyle = col; c.fill(); };
    if (k === 'cap') { dome(3, 25, 18); el(c, 0, 25, 19, 4.5, dk); line(c, [[0, 9], [0, 21]], dk, 0.8); el(c, 0, 17, 4, 4, d); el(c, 0, 8.5, 2, 1.2, dk); }
    if (k === 'capback') { dome(3, 25, 18); rr(c, -18, 22, 36, 4, 2, dk); c.beginPath(); c.ellipse(0, 23, 7, 5, 0, Math.PI, 0); c.closePath(); c.fillStyle = d; c.fill(); }
    if (k === 'bucket') { poly(c, [[-14, 8], [14, 8], [17, 21], [-17, 21]], col); poly(c, [[-17, 20], [17, 20], [24, 29], [-24, 29]], lt); line(c, [[-17, 20], [17, 20]], d, 2); line(c, [[-22, 26.5], [22, 26.5]], d, 0.8); }
    if (k === 'straw') { el(c, 0, 23, 32, 6, shade(col, -0.18)); el(c, 0, 22, 32, 5, col); dome(0, 22, 17); rr(c, -17, 17, 34, 5, 1, d); for (let x = -26; x <= 26; x += 4) line(c, [[x, 22], [x + 2, 25]], 'rgba(110,75,20,.4)', 0.8); }
    if (k === 'fedora') { el(c, 0, 23, 27, 5, dk); el(c, 0, 22, 27, 4.4, col); c.beginPath(); c.moveTo(-17, 21); c.lineTo(-14, 6); c.quadraticCurveTo(-7, 1, 0, 6); c.quadraticCurveTo(7, 1, 14, 6); c.lineTo(17, 21); c.closePath(); c.fillStyle = col; c.fill(); rr(c, -16.5, 15.5, 33, 5.5, 1, d); }
    if (k === 'tophat') { el(c, 0, 22, 26, 4.6, '#0d0d10'); poly(c, [[-15, 21], [-17, -10], [17, -10], [15, 21]], col); el(c, 0, -10, 17, 2.6, shade(col, 0.2)); poly(c, [[-15.4, 13], [15.4, 13], [15, 20], [-15, 20]], d); line(c, [[-11, -6], [-10, 11]], 'rgba(255,255,255,.2)', 2.4); }
    if (k === 'cowboy') { c.beginPath(); c.moveTo(-34, 14); c.quadraticCurveTo(-22, 30, 0, 27); c.quadraticCurveTo(22, 30, 34, 14); c.quadraticCurveTo(20, 21, 0, 20); c.quadraticCurveTo(-20, 21, -34, 14); c.closePath(); c.fillStyle = shade(col, -0.15); c.fill(); c.beginPath(); c.moveTo(-17, 22); c.lineTo(-14, 3); c.quadraticCurveTo(-7, -3, 0, 3); c.quadraticCurveTo(7, -3, 14, 3); c.lineTo(17, 22); c.closePath(); c.fillStyle = col; c.fill(); rr(c, -16.5, 16, 33, 4, 1, d); }
    if (k === 'beanie') { dome(-1, 24, 18); for (let x = -12; x <= 12; x += 6) line(c, [[x, 8 + Math.abs(x) * 0.4], [x * 1.1, 20]], dk, 0.9); rr(c, -19, 18, 38, 8, 3, lt); el(c, 0, 4, 5, 5, d); }
    if (k === 'beret') { c.beginPath(); c.moveTo(-18, 23); c.quadraticCurveTo(-24, 9, -4, 7); c.quadraticCurveTo(24, 6, 26, 17); c.quadraticCurveTo(24, 23, 17, 23); c.closePath(); c.fillStyle = col; c.fill(); rr(c, -18, 21, 36, 4, 2, d); el(c, 1, 7, 1.6, 2.4, d); }
    if (k === 'bandana') { dome(6, 25, 17.5); rr(c, -17.5, 21, 35, 5, 1, dk); for (const [x, y] of [[-10, 17], [0, 14], [10, 17], [-5, 20], [5, 20]]) el(c, x, y, 1.3, 1.3, d); poly(c, [[17, 23], [26, 20], [25, 26]], col); poly(c, [[17, 24], [24, 30], [19, 31]], dk); }
  }
  function front(c, f) {
    const P = parts(f), hat = P.hat;
    c.lineCap = 'butt'; c.lineJoin = 'round';
    el(c, 0, 205, 30, 4, 'rgba(0,0,0,.35)');
    fHairBack(c, f, P, hat);
    const tall = P.shoes.k === 'boot' || P.shoes.k === 'cowboot';
    if (!tall) fShoes(c, P);
    fPants(c, P);
    if (tall) fShoes(c, P);
    if (P.top.k === 'hoodie') el(c, 0, 57, 19, 8, shade(P.top.c, -0.3));
    c.fillStyle = shade(P.skin, -0.14); c.fillRect(-6, 46, 12, 13);
    fTop(c, P);
    if (P.top.k === 'polo' || P.top.k === 'plaid' || P.top.k === 'floral' || P.top.k === 'dress' || P.top.k === 'vest') for (const s of [-1, 1]) poly(c, [[s * 8, 53], [s * 12, 58], [s * 5, 66], [0, 59]], P.top.k === 'vest' ? '#fff' : shade(P.top.c, 0.22));
    fAccBody(c, P);
    // cabeça
    for (const s of [-1, 1]) el(c, s * 16, 36, 3.2, 4.4, shade(P.skin, -0.12));
    el(c, 0, 34, 16, 18.5, P.skin);
    fBeard(c, f, P);
    fHair(c, f, P, hat);
    for (const s of [-1, 1]) { el(c, s * 6, 34, 2.7, 2.2, '#fff'); el(c, s * 6, 34, 1.5, 1.7, '#20140d'); line(c, [[s * 3, 30], [s * 9, 29.4]], f.hair === 'careca' && !f.beard ? '#3a2618' : P.hc, 1.4); }
    line(c, [[0, 35], [1.6, 39.5], [-0.6, 40]], shade(P.skin, -0.28), 1);
    c.beginPath(); c.arc(0, 42, 4.6, 0.35, Math.PI - 0.35); c.strokeStyle = /^(curta|cheia|longa|lenhador|viking|bifurcada)$/.test(f.beard) ? '#f0c9b0' : '#8a3b2c'; c.lineWidth = 1.4; c.stroke();
    fAccHead(c, P);
    if (hat) fHat(c, hat);
  }
  // recortes [x, y, largura, altura] usados nas miniaturas
  const CROP = { full: [-46, -16, 92, 228], bust: [-33, -14, 66, 84], hat: [-36, -14, 72, 62], hair: [-42, -16, 84, 82], beard: [-26, 14, 52, 74], face: [-30, 8, 60, 84], hands: [-42, 84, 84, 44], top: [-42, 50, 84, 72], pants: [-42, 102, 84, 104], shoes: [-30, 164, 60, 46] };
  function draw(canvas, fit, crop = 'full') {
    const c = canvas.getContext('2d'), [x, y, w, h] = CROP[crop], s = Math.min(canvas.width / w, canvas.height / h);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(s, 0, 0, s, canvas.width / 2 - (x + w / 2) * s, canvas.height / 2 - (y + h / 2) * s);
    front(c, fit);
  }

  // ---------- visto de cima (metros; a pessoa olha para +x) ----------
  function topFeet(c, P) {
    const { k, c: col, d } = P.shoes, sh = P.pants.k === 'short' || P.pants.k === 'shortfloral';
    for (const s of [-1, 1]) {
      el(c, 0.075, s * 0.08, 0.075, 0.05, sh ? P.skin : P.pants.c);
      el(c, 0.155, s * 0.085, 0.052, 0.034, k === 'flip' ? P.skin : col);
      if (k === 'flip') line(c, [[0.15, s * 0.085 - 0.028], [0.185, s * 0.085], [0.15, s * 0.085 + 0.028]], col, 0.008);
      else if (k === 'spectator' || k === 'hightop') el(c, 0.182, s * 0.085, 0.024, 0.027, d);
      else line(c, [[0.15, s * 0.085 - 0.012], [0.15, s * 0.085 + 0.012]], d, 0.007);
    }
  }
  const sleeve = P => ({ kind: SLEEVE[P.top.k], color: P.top.k === 'vest' ? P.top.d : P.top.c });
  function topBody(c, P) {      // detalhes sobre o tronco (elipse 0.125 x 0.235 já pintada)
    const { k, c: col, d } = P.top;
    c.save(); c.beginPath(); c.ellipse(0, 0, 0.125, 0.235, 0, 0, Math.PI * 2); c.clip();
    if (k === 'plaid') { for (let y = -0.22; y <= 0.22; y += 0.055) line(c, [[-0.13, y], [0.13, y]], 'rgba(20,8,6,.5)', 0.016); for (let x = -0.11; x <= 0.11; x += 0.055) line(c, [[x, -0.24], [x, 0.24]], 'rgba(20,8,6,.5)', 0.016); }
    if (k === 'floral') for (const [x, y] of [[-0.07, -0.13], [0.06, -0.17], [0.08, -0.09], [-0.08, 0.1], [0.07, 0.12], [-0.02, 0.19], [0.0, -0.2]]) flower(c, x, y, 0.014, d);
    if (k === 'jersey') for (let y = -0.2; y <= 0.2; y += 0.08) line(c, [[-0.13, y], [0.13, y]], d, 0.03);
    if (k === 'tank') for (const s of [-1, 1]) el(c, 0, s * 0.215, 0.1, 0.06, P.skin);
    if (k === 'vest') { for (const s of [-1, 1]) el(c, 0, s * 0.23, 0.12, 0.07, d); poly(c, [[0.04, -0.05], [0.13, -0.02], [0.13, 0.02], [0.04, 0.05]], d); }
    if (k === 'jacket') { poly(c, [[0.03, -0.045], [0.14, -0.03], [0.14, 0.03], [0.03, 0.045]], d); for (const s of [-1, 1]) line(c, [[0.02, s * 0.07], [0.12, s * 0.04]], shade(col, 0.25), 0.016); }
    if (k === 'dress') line(c, [[0.05, 0], [0.13, 0]], d, 0.024);
    if (k === 'polo' || k === 'dress' || k === 'floral' || k === 'plaid') { c.beginPath(); c.arc(0, 0, 0.098, -1.2, 1.2); c.strokeStyle = shade(col, 0.3); c.lineWidth = 0.014; c.stroke(); }
    if (k === 'hoodie') el(c, -0.085, 0, 0.05, 0.1, shade(col, -0.3));
    c.restore();
  }
  // cabelo comprido, tranças e rabo: desenhados antes da cabeça, sobre as costas
  function topBack(c, f, P) {
    const k = f.hair, h = P.hc, dk = shade(h, -0.2);
    if (k === 'longo' || k === 'repartido' || k === 'ondulado') el(c, -0.06, 0, 0.09, 0.105, h);
    if (k === 'cacheadolongo') for (let i = 0; i < 9; i++) el(c, -0.05 - 0.055 * Math.sin(i / 8 * Math.PI), -0.1 + i * 0.025, 0.032, 0.032, i % 2 ? h : dk);
    if (k === 'chanel' || k === 'chanelfranja') el(c, -0.025, 0, 0.088, 0.108, h);
    if (k === 'mullet') el(c, -0.08, 0, 0.06, 0.06, dk);
    if (k === 'dreadslongos' || k === 'box') for (let i = -4; i <= 4; i++) line(c, [[-0.02, i * 0.02], [-0.15 + Math.abs(i) * 0.012, i * 0.032]], i % 2 ? dk : h, k === 'box' ? 0.012 : 0.02);
    if (k === 'rabo') { el(c, -0.14, 0, 0.065, 0.028, dk); el(c, -0.088, 0, 0.013, 0.02, '#e2543f'); }
    if (k === 'chiquinha') for (const s of [-1, 1]) { el(c, -0.05, s * 0.125, 0.045, 0.028, dk); el(c, -0.025, s * 0.092, 0.012, 0.012, '#e2543f'); }
    if (f.beard && !/^(mosca|bigode|fino|guidao|ferradura|costeletas)$/.test(f.beard)) { const L = { longa: 0.082, viking: 0.085, lenhador: 0.078, bifurcada: 0.076, vandyke: 0.074 }[f.beard] || 0.066; c.globalAlpha = f.beard === 'porfazer' ? 0.4 : 1; el(c, 0.04, 0, L, /^(cavanhaque|vandyke|ancora|circular)$/.test(f.beard) ? 0.035 : 0.07, h); c.globalAlpha = 1; }
    if (/^(bigode|guidao|ferradura)$/.test(f.beard)) el(c, 0.085, 0, 0.018, 0.045, h);
    if (P.acc.includes('cachecol')) { el(c, 0.005, 0, 0.115, 0.125, '#c0392b'); line(c, [[0.08, 0.05], [0.12, 0.06]], '#a52e22', 0.05); }
    if (P.acc.includes('fone')) { c.beginPath(); c.arc(0.02, 0, 0.112, 1.1, Math.PI * 2 - 1.1); c.strokeStyle = '#1d2026'; c.lineWidth = 0.02; c.stroke(); for (const s of [-1, 1]) el(c, 0.075, s * 0.1, 0.028, 0.02, '#4aa3df'); }
    if (P.acc.includes('corrente')) { c.beginPath(); c.arc(0.02, 0, 0.104, -0.9, 0.9); c.strokeStyle = '#e8bd4a'; c.lineWidth = 0.009; c.stroke(); el(c, 0.124, 0, 0.012, 0.012, '#ffd96a'); }
    if (P.acc.includes('borboleta')) for (const s of [-1, 1]) poly(c, [[0.1, 0], [0.12, s * 0.045], [0.085, s * 0.045]], '#b3262e');
    if (P.acc.includes('argola')) for (const s of [-1, 1]) { c.beginPath(); c.arc(0.012, s * 0.104, 0.014, 0, Math.PI * 2); c.strokeStyle = '#ffd35a'; c.lineWidth = 0.005; c.stroke(); }
    if (P.acc.includes('brilhante')) for (const s of [-1, 1]) el(c, 0.012, s * 0.102, 0.008, 0.008, '#dff8ff');
  }
  function topFace(c, P) {
    if (P.acc.includes('oculos')) for (const s of [-1, 1]) { line(c, [[0.08, s * 0.008], [0.073, s * 0.055], [0.02, s * 0.084]], '#17181c', 0.007); }
    if (P.acc.includes('escuros')) for (const s of [-1, 1]) { line(c, [[0.088, s * 0.006], [0.076, s * 0.056]], '#121317', 0.017); line(c, [[0.076, s * 0.056], [0.02, s * 0.084]], '#121317', 0.007); }
    if (P.acc.includes('tapaolho')) { line(c, [[0.086, -0.01], [0.074, -0.05]], '#17120f', 0.018); line(c, [[0.074, -0.05], [-0.02, -0.084]], '#17120f', 0.007); }
  }
  // s = -1 mão esquerda da tela, 1 direita; (ex,ey) cotovelo, (hx,hy) mão
  function topHand(c, P, s, ex, ey, hx, hy) {
    const x = hx + (ex - hx) * 0.36, y = hy + (ey - hy) * 0.36, a = Math.atan2(hy - ey, hx - ex);
    c.save(); c.translate(x, y); c.rotate(a);
    if (s < 0 && P.acc.includes('pulseira')) for (let i = -2; i <= 2; i++) el(c, 0, i * 0.013, 0.008, 0.008, ['#e2543f', '#ffd45a', '#2f9f6b', '#4aa3df', '#f3ead8'][i + 2]);
    if (s > 0 && P.acc.includes('relogio')) { rr(c, -0.01, -0.034, 0.02, 0.068, 0.004, '#2a1a10'); el(c, 0, 0, 0.018, 0.018, '#d8b45a'); el(c, 0, 0, 0.012, 0.012, '#fbf8ee'); }
    c.restore();
    if (s < 0 && P.acc.includes('anel')) { el(c, hx + 0.02, hy + 0.012, 0.009, 0.009, '#ffd96a'); el(c, hx + 0.022, hy + 0.012, 0.005, 0.005, '#5fd0e8'); }
  }
  function topHair(c, k, h, skin, H) {
    const dk = shade(h, -0.25), lt = shade(h, 0.18);
    const cap = (a = 1, r = 0.088) => { c.globalAlpha = a; c.beginPath(); c.arc(0, 0, r, Math.PI / 2 - 0.35, Math.PI * 1.5 + 0.35); c.closePath(); c.fillStyle = h; c.fill(); c.globalAlpha = 1; };
    if (k === 'careca') { if (!H) el(c, -0.01, -0.025, 0.03, 0.03, 'rgba(255,255,255,.22)'); return; }
    if (k === 'black') { el(c, -0.012, 0, H ? 0.105 : 0.118, H ? 0.11 : 0.12, h); return; }
    if (k === 'calvo') { cap(); el(c, 0.012, 0, 0.066, 0.066, skin); return; }
    if (SIDES[k]) cap(k === 'raspado' ? 0.55 : 0.42);
    if (H) { if (!SIDES[k]) cap(); return; }
    switch (k) {
      case 'raspado': break;
      case 'militar': case 'flattop': rr(c, -0.07, -0.062, 0.125, 0.124, k === 'flattop' ? 0.02 : 0.03, h); break;
      case 'degrade': case 'samurai': el(c, -0.006, 0, 0.068, 0.058, h); if (k === 'samurai') { el(c, -0.05, 0, 0.034, 0.034, dk); line(c, [[-0.02, -0.02], [-0.02, 0.02]], '#e2543f', 0.008); } break;
      case 'moicano': rr(c, -0.09, -0.018, 0.16, 0.036, 0.016, h); break;
      case 'punk': for (let i = 0; i < 6; i++) poly(c, [[-0.1 + i * 0.03, -0.022], [-0.075 + i * 0.032, 0], [-0.1 + i * 0.03, 0.022], [-0.06 + i * 0.03, 0]], i % 2 ? lt : h); break;
      case 'espetado': cap(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; poly(c, [[Math.cos(a - 0.2) * 0.05, Math.sin(a - 0.2) * 0.05], [Math.cos(a) * 0.105 - 0.01, Math.sin(a) * 0.1], [Math.cos(a + 0.2) * 0.05, Math.sin(a + 0.2) * 0.05]], i % 2 ? lt : h); } break;
      case 'cacheado': case 'cacheadolongo': cap(); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.022 * Math.sqrt(i); el(c, Math.cos(a) * r - 0.014, Math.sin(a) * r, 0.024, 0.024, i % 2 ? h : lt); } break;
      case 'dreads': cap(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; line(c, [[Math.cos(a) * 0.02 - 0.01, Math.sin(a) * 0.02], [Math.cos(a) * 0.095 - 0.012, Math.sin(a) * 0.1]], i % 2 ? lt : h, 0.017); } break;
      case 'nago': case 'box': case 'dreadslongos': cap(); el(c, 0.004, 0, 0.072, 0.074, h); for (let i = -3; i <= 3; i++) line(c, [[0.066 - Math.abs(i) * 0.008, i * 0.02], [-0.082 + Math.abs(i) * 0.008, i * 0.021]], k === 'nago' ? skin : dk, 0.005); break;
      case 'pompadour': case 'topete': cap(); el(c, 0.03, 0, k === 'topete' ? 0.05 : 0.066, 0.06, h); line(c, [[0.06, -0.035], [0.07, 0], [0.06, 0.035]], lt, 0.009); break;
      case 'social': cap(); el(c, 0.012, 0.012, 0.062, 0.066, h); line(c, [[0.06, -0.04], [-0.05, -0.05]], skin, 0.006); break;
      case 'repartido': cap(); el(c, 0.004, 0, 0.078, 0.086, h); line(c, [[0.08, 0], [-0.05, 0]], skin, 0.006); break;
      case 'franja': case 'tigela': case 'chanelfranja': el(c, 0.004, 0, k === 'tigela' ? 0.092 : 0.082, k === 'tigela' ? 0.098 : 0.09, h); circleLine(c, 0.05, lt); break;
      case 'coquinhos': cap(); for (const s of [-1, 1]) { el(c, -0.02, s * 0.066, 0.038, 0.038, dk); el(c, -0.02, s * 0.066, 0.024, 0.024, lt); } break;
      case 'coque': el(c, -0.1, 0, 0.038, 0.038, dk); cap(); break;
      default: cap(); if (k !== 'curto') el(c, 0.002, 0, 0.07, 0.078, h);
    }
  }
  const circleLine = (c, r, col) => { c.beginPath(); c.arc(0, 0, r, 2.2, 4); c.strokeStyle = col; c.lineWidth = 0.008; c.stroke(); };
  function topHead(c, f, P) {   // cabelo e chapéu (cabeça de raio 0.085 já pintada)
    const H = P.hat, h = P.hc;
    topHair(c, f.hair, h, P.skin, H);
    topFace(c, P);
    if (!H) return;
    const { k, c: col, d } = H, dk = shade(col, -0.25), ci = (r, fill, x = -0.005) => el(c, x, 0, r, r, fill);
    if (k === 'cap') { rr(c, 0.045, -0.065, 0.09, 0.13, 0.045, dk); ci(0.088, col); ci(0.012, dk); }
    if (k === 'capback') { rr(c, -0.14, -0.065, 0.09, 0.13, 0.045, dk); ci(0.088, col); ci(0.012, dk); }
    if (k === 'bucket') { ci(0.122, shade(col, 0.12)); ci(0.088, d); ci(0.078, col); }
    if (k === 'straw') { ci(0.165, col); for (const r of [0.15, 0.13, 0.11]) { c.beginPath(); c.arc(-0.005, 0, r, 0, Math.PI * 2); c.strokeStyle = 'rgba(110,75,20,.35)'; c.lineWidth = 0.004; c.stroke(); } ci(0.09, d); ci(0.076, shade(col, 0.12)); }
    if (k === 'fedora') { ci(0.138, dk); ci(0.132, col); ci(0.088, d); el(c, -0.005, 0, 0.078, 0.07, shade(col, 0.1)); line(c, [[-0.06, 0], [0.05, 0]], dk, 0.014); }
    if (k === 'tophat') { ci(0.13, '#0d0d10'); ci(0.09, d); ci(0.082, shade(col, 0.12)); }
    if (k === 'cowboy') { el(c, -0.005, 0, 0.165, 0.125, shade(col, -0.15)); el(c, -0.005, 0, 0.09, 0.078, d); el(c, -0.005, 0, 0.082, 0.068, col); line(c, [[-0.06, 0], [0.05, 0]], dk, 0.018); }
    if (k === 'beanie') { ci(0.094, shade(col, 0.15)); ci(0.08, col); ci(0.03, d); }
    if (k === 'beret') { el(c, -0.015, 0.012, 0.108, 0.112, col); ci(0.01, d); }
    if (k === 'bandana') { poly(c, [[-0.08, 0], [-0.15, -0.035], [-0.14, 0.03]], dk); ci(0.088, col); for (let i = 0; i < 6; i++) el(c, Math.cos(i) * 0.055, Math.sin(i * 1.05) * 0.055, 0.008, 0.008, d); }
  }

  return { HATS, TOPS, PANTS, SHOES, SLOTS, SKINS, HAIRS, BEARDS, ACCS, toggleAcc, HAIR_COLORS, fix, random, parts, draw, topFeet, topBody, topBack, topHand, topHead, sleeve,
    count: HATS.length + TOPS.length + PANTS.length + SHOES.length };
})();
if (typeof module !== 'undefined') module.exports = { Looks };
