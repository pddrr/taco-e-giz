'use strict';
/* Regras: Bola 8 (2 ou 4 em duplas), Bola 9, Bola da vez (pontos), Mata-mata (3) e Treino.
   O estado do jogo é JSON puro (vai pela rede). */

const MODES = {
  eight: { nome: 'Bola 8', counts: [2, 4], desc: 'Lisas (1–7) contra listradas (9–15): limpe seu grupo e mate a 8. Com 4 jogadores vira duplas (1º e 3º contra 2º e 4º).' },
  nine: { nome: 'Bola 9', counts: [2, 3, 4], desc: 'Acerte sempre a menor bola da mesa primeiro. Quem encaçapar a 9 vence. Três faltas seguidas eliminam.' },
  rotation: { nome: 'Bola da vez', counts: [2, 3, 4], desc: 'Acerte sempre a menor bola; cada bola encaçapada vale o número dela. Vence quem garantir mais pontos (61 decide com 2 jogadores).' },
  cutthroat: { nome: 'Mata-mata', counts: [3], desc: 'Três jogadores, cada um dono de 5 bolas (1–5, 6–10, 11–15). Derrube as bolas dos outros: o último com bolas na mesa vence.' },
  practice: { nome: 'Treino', counts: [1], desc: 'Mesa livre, sem regras nem faltas. Ideal para testar tacos e efeitos.' },
};
const allowedCounts = mode => MODES[mode].counts;
const GROUP_NAME = { solid: 'lisas', stripe: 'listradas' };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, r) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
function randomMatrix(r) {
  let x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1;
  const n = Math.hypot(x, y, z) || 1; x /= n; y /= n; z /= n;
  const th = r() * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), C = 1 - c;
  return [c + x * x * C, x * y * C - z * s, x * z * C + y * s,
          y * x * C + z * s, c + y * y * C, y * z * C - x * s,
          z * x * C - y * s, z * y * C + x * s, c + z * z * C];
}
function makeBall(id, x, y, r) {
  return { id, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, rx: 0, ry: 0, rz: 0, out: false, M: randomMatrix(r) };
}

const HEAD_X = -PHYS.hx / 2, FOOT_X = PHYS.hx / 2;

function rackSlots(counts) {
  const R = PHYS.R, gap = 0.0003, step = 2 * R + gap, dx = step * Math.sqrt(3) / 2;
  const slots = [];
  counts.forEach((c, i) => { for (let j = 0; j < c; j++) slots.push([FOOT_X + i * dx, (j - (c - 1) / 2) * step]); });
  return slots;
}

// fixed: {slotIndex: id}; o resto é embaralhado
function rack15(r, fixed) {
  const used = new Set(Object.values(fixed));
  const rest = shuffle([...Array(15)].map((_, i) => i + 1).filter(i => !used.has(i)), r);
  return [...Array(15)].map((_, i) => fixed[i] !== undefined ? fixed[i] : rest.pop());
}

const ownerOf = id => (id <= 5 ? 0 : id <= 10 ? 1 : 2);   // mata-mata
const groupOf = id => (id >= 1 && id <= 7 ? 'solid' : id >= 9 ? 'stripe' : id === 8 ? 'eight' : null);
const teamOf = (st, p) => (st.mode === 'eight' ? p % 2 : p);

function newGame(mode, seed, breaker, opts = {}) {
  const r = rng(seed);
  const n = mode === 'practice' ? 1 : (opts.n || MODES[mode].counts[0]);
  const balls = [makeBall(0, HEAD_X - 0.05, 0, r)];
  if (mode === 'nine') {
    const slots = rackSlots([1, 2, 3, 2, 1]), rest = shuffle([2, 3, 4, 5, 6, 7, 8], r);
    slots.forEach((s, i) => balls.push(makeBall(i === 0 ? 1 : i === 4 ? 9 : rest.pop(), s[0], s[1], r)));
  } else {
    let ids;
    if (mode === 'rotation') ids = rack15(r, { 0: 1, 10: 2, 14: 3, 4: 15 });
    else if (mode === 'cutthroat') ids = rack15(r, { 0: 1, 10: 6, 14: 11 });
    else {
      const sw = r() < 0.5;
      const solid = 1 + Math.floor(r() * 7), stripe = 9 + Math.floor(r() * 7);
      ids = rack15(r, { 4: 8, 10: sw ? solid : stripe, 14: sw ? stripe : solid });
    }
    rackSlots([1, 2, 3, 4, 5]).forEach((s, i) => balls.push(makeBall(ids[i], s[0], s[1], r)));
  }
  const z = () => Array(n).fill(0);
  return {
    mode, seed, n, balls, breaker, current: breaker % n,
    groups: [null, null], scores: z(), fouls: z(), elim: Array(n).fill(false),
    stats: [...Array(n)].map(() => ({ pot: 0, foul: 0, shots: 0 })),
    ballInHand: true, kitchen: true, isBreak: true,
    winners: null, winReason: '', shots: 0,
    timer: opts.timer || 0, aim: opts.aim || 'normal',
    msg: mode === 'practice' ? 'Treino livre — posicione a branca e dê a tacada inicial.' : '',
  };
}

const ballById = (st, id) => st.balls.find(b => b.id === id);
const onTable = st => st.balls.filter(b => !b.out && b.id !== 0);
const groupCleared = (st, g) => !st.balls.some(b => !b.out && groupOf(b.id) === g);
function onEight(st, p) {
  const t = teamOf(st, p);
  return st.mode === 'eight' && !!st.groups[t] && groupCleared(st, st.groups[t]);
}
function lowestBall(st) { let m = 99; for (const b of onTable(st)) if (b.id < m) m = b.id; return m; }
const ownerAlive = (st, q) => st.balls.some(b => !b.out && b.id && ownerOf(b.id) === q);

function spotFree(st, x, y, ignoreId) {
  const d = 2 * PHYS.R + 0.001;
  return st.balls.every(b => b.out || b.id === ignoreId || (b.x - x) ** 2 + (b.y - y) ** 2 >= d * d);
}
function respot(st, id) {
  const b = ballById(st, id);
  let x = FOOT_X;
  while (!spotFree(st, x, 0, id) && x < PHYS.hx - PHYS.R) x += 0.004;
  Object.assign(b, { x, y: 0, out: false, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
}
function restoreCue(st) {
  const b = ballById(st, 0);
  let x = HEAD_X;
  while (!spotFree(st, x, 0, 0) && x > -PHYS.hx + PHYS.R) x -= 0.004;
  Object.assign(b, { x, y: 0, out: false, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
}
function nextSeat(st, p) {
  for (let k = 1; k <= st.n; k++) { const q = (p + k) % st.n; if (!st.elim[q]) return q; }
  return p;
}
const joinNames = arr => arr.length <= 1 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + ' e ' + arr[arr.length - 1];
function setWinners(st, seats, reason, names) {
  st.winners = seats; st.winReason = reason;
  const w = joinNames(seats.map(s => names[s]));
  st.msg = `${w} ${seats.length > 1 ? 'venceram' : 'venceu'} — ${reason}.`;
}

function preShot(st) {
  const t = teamOf(st, st.current);
  return { lowest: lowestBall(st), onEight: onEight(st, st.current), open: !st.groups[t] };
}

/* info = {firstHit, potted:[ids], rail, pre}; names = nomes por assento. Altera st. */
function judge(st, info, names) {
  const p = st.current;
  const potted = info.potted.filter(id => id !== 0);
  const scratch = info.potted.includes(0);
  let foul = false, reason = '', keep = false, assigned = null;
  const wasBreak = st.isBreak;
  st.isBreak = false; st.kitchen = false; st.ballInHand = false; st.shots++;
  const S = st.stats[p]; S.shots++; S.pot += potted.length;

  if (st.mode === 'practice') {
    if (scratch) { restoreCue(st); st.ballInHand = true; st.msg = 'Branca encaçapada — posicione-a de novo.'; }
    else st.msg = potted.length ? `Encaçapou ${potted.join(', ')}.` : 'Sem bolas encaçapadas.';
    if (!onTable(st).length) st.msg = 'Mesa limpa! Use Menu → Nova partida para arrumar de novo.';
    return st;
  }

  if (scratch) { foul = true; reason = 'a branca caiu'; }
  else if (info.firstHit == null) { foul = true; reason = 'não acertou nenhuma bola'; }
  const railCheck = () => { if (!foul && !potted.length && !info.rail) { foul = true; reason = 'nenhuma bola tocou a tabela'; } };

  if (st.mode === 'eight') {
    const t = teamOf(st, p), pot8 = potted.includes(8);
    if (!foul) {
      const f = info.firstHit;
      const legal = info.pre.onEight ? f === 8 : info.pre.open ? (f !== 8 || wasBreak) : groupOf(f) === st.groups[t];
      if (!legal) { foul = true; reason = `tocou primeiro na bola ${f}`; }
    }
    railCheck();
    if (pot8) {
      if (wasBreak) respot(st, 8);
      else {
        const winT = (!foul && info.pre.onEight) ? t : 1 - t;
        const seats = [...Array(st.n).keys()].filter(s => teamOf(st, s) === winT);
        setWinners(st, seats, winT === t ? `${names[p]} matou a 8` : (foul ? `${names[p]} matou a 8 com falta` : `${names[p]} matou a 8 antes da hora`), names);
        if (foul) S.foul++;
        return st;
      }
    }
    const own = potted.filter(id => id !== 8);
    if (!foul && !wasBreak && !st.groups[t] && own.length) {
      const g = groupOf(own[0]);
      st.groups[t] = g; st.groups[1 - t] = g === 'solid' ? 'stripe' : 'solid'; assigned = g;
    }
    if (!foul) keep = wasBreak ? own.length > 0 : (st.groups[t] ? own.some(id => groupOf(id) === st.groups[t]) : false);
  } else if (st.mode === 'nine' || st.mode === 'rotation') {
    if (!foul && info.firstHit !== info.pre.lowest) { foul = true; reason = `devia acertar primeiro a bola ${info.pre.lowest}`; }
    railCheck();
    if (st.mode === 'nine') {
      const pot9 = potted.includes(9);
      if (pot9 && !foul) { setWinners(st, [p], wasBreak ? 'encaçapou a 9 na saída' : 'encaçapou a 9', names); return st; }
      if (pot9 && foul) respot(st, 9);
    } else {
      if (foul) potted.slice().sort((a, b) => a - b).forEach(id => respot(st, id));
      else st.scores[p] += potted.reduce((s, id) => s + id, 0);
      const left = onTable(st).reduce((s, b) => s + b.id, 0);
      const order = [...st.scores.keys()].sort((a, b) => st.scores[b] - st.scores[a]);
      const lead = order[0], second = st.n > 1 ? st.scores[order[1]] : 0;
      if (st.scores[lead] > second + left || left === 0) {
        const top = order.filter(q => st.scores[q] === st.scores[lead]);
        setWinners(st, top, `${st.scores[lead]} pontos`, names);
        return st;
      }
    }
    if (!foul) keep = potted.length > 0;
  } else if (st.mode === 'cutthroat') {
    railCheck();
    if (!foul) keep = potted.some(id => ownerOf(id) !== p);
    for (let q = 0; q < st.n; q++) if (!st.elim[q] && !ownerAlive(st, q)) st.elim[q] = true;
    const alive = [...Array(st.n).keys()].filter(q => !st.elim[q]);
    if (alive.length <= 1) { setWinners(st, alive.length ? alive : [p], 'último com bolas na mesa', names); return st; }
    if (st.elim[p]) keep = false;
  }

  // faltas seguidas (Bola 9 / Bola da vez)
  if (st.mode === 'nine' || st.mode === 'rotation') {
    st.fouls[p] = foul ? st.fouls[p] + 1 : 0;
    if (st.fouls[p] >= 3) {
      st.elim[p] = true;
      const alive = [...Array(st.n).keys()].filter(q => !st.elim[q]);
      if (alive.length === 1) { S.foul++; setWinners(st, alive, `${names[p]} cometeu 3 faltas seguidas`, names); return st; }
    }
  }

  if (foul) S.foul++;
  if (scratch) restoreCue(st);
  if (foul) {
    st.current = nextSeat(st, p); st.ballInHand = true;
    st.msg = `Falta de ${names[p]}: ${reason}. Bola na mão para ${names[st.current]}.`;
    if (st.elim[p] && st.mode !== 'cutthroat') st.msg += ` ${names[p]} foi eliminado.`;
  } else if (keep) {
    st.msg = `${names[p]} encaçapou ${potted.join(', ')} e continua.`;
  } else {
    st.current = nextSeat(st, p);
    st.msg = `Vez de ${names[st.current]}.`;
  }
  if (assigned) st.msg = `${names[p]} ${st.n === 4 ? '(e dupla) fica' : 'fica'} com as ${GROUP_NAME[assigned]}. ` + st.msg;
  return st;
}

// tempo da tacada esgotado: conta como falta
function timeoutTurn(st, names) {
  const p = st.current;
  st.stats[p].foul++;
  if (st.mode === 'nine' || st.mode === 'rotation') st.fouls[p]++;
  if (st.mode === 'practice') { st.msg = 'Tempo esgotado.'; return st; }
  st.current = nextSeat(st, p); st.ballInHand = true;
  st.msg = `Tempo esgotado para ${names[p]}. Bola na mão para ${names[st.current]}.`;
  return st;
}

function turnHint(st, names) {
  const p = st.current, n = names[p];
  if (st.winners) return `${joinNames(st.winners.map(s => names[s]))} ${st.winners.length > 1 ? 'venceram' : 'venceu'}!`;
  if (st.mode === 'practice') return 'Treino livre';
  let t = `Vez de ${n}`;
  if (st.mode === 'eight') {
    const g = st.groups[teamOf(st, p)];
    t += onEight(st, p) ? ' — mate a bola 8' : g ? ` — ${GROUP_NAME[g]}` : ' — mesa aberta';
  } else if (st.mode === 'cutthroat') {
    t += ` — suas bolas: ${['1–5', '6–10', '11–15'][p]}`;
  } else t += ` — acerte a bola ${lowestBall(st)}`;
  if (st.ballInHand) t += ' · bola na mão';
  return t;
}

if (typeof module !== 'undefined') module.exports = { MODES, newGame, judge, preShot, turnHint, timeoutTurn };
