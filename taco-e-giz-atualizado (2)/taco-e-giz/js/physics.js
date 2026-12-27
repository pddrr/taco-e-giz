'use strict';
/*
  Motor de física da sinuca (unidades SI: metros, segundos).
  Eixos: x → direita, y → baixo (como na tela), z → para dentro da mesa.
  Cada bola tem velocidade (vx, vy) e velocidade angular 3D (wx, wy, wz).
  - Deslizamento: atrito de deslize até a bola entrar em rolamento puro.
  - Rolamento: resistência ao rolamento.
  - Efeito lateral (wz) decai com atrito de giro e altera colisões (throw) e tabelas.
  Passo fixo de 1 ms e só + - * / sqrt => resultado determinístico entre navegadores.
*/
const PHYS = {
  L: 2.54, W: 1.27,          // mesa de 9 pés (área de jogo)
  R: 0.028575,               // raio da bola (57,15 mm)
  g: 9.81,
  muSlide: 0.2,              // atrito de deslize bola-pano
  muRoll: 0.012,             // resistência ao rolamento
  spinDecel: 22,             // desaceleração do efeito lateral (rad/s²)
  eBall: 0.94,               // restituição bola-bola
  muBall: 0.06,              // atrito bola-bola (throw)
  muCushion: 0.18,           // atrito bola-tabela
  dt: 1 / 1000,
};
PHYS.hx = PHYS.L / 2;
PHYS.hy = PHYS.W / 2;

function mkSeg(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return { ax: a[0], ay: a[1], bx: b[0], by: b[1], dx, dy, len2: dx * dx + dy * dy };
}

// Geometria: tabelas (com bicos/jaws angulados) e caçapas.
const TABLE = (() => {
  const { hx, hy } = PHYS;
  const cm = 0.08, sm = 0.064;     // recuo dos bicos: canto e meio
  const cj = 0.055, sj = 0.045;    // comprimento dos bicos
  const ca = Math.cos(38 * Math.PI / 180), sa = Math.sin(38 * Math.PI / 180);
  const sc = Math.cos(76 * Math.PI / 180), ss = Math.sin(76 * Math.PI / 180);
  const rails = [], segs = [], pockets = [];
  for (const sy of [-1, 1]) for (const sx of [-1, 1]) {
    const tc = [sx * (hx - cm), sy * hy], jc = [tc[0] + sx * ca * cj, tc[1] + sy * sa * cj];
    const ts = [sx * sm, sy * hy], js = [ts[0] - sx * sc * sj, ts[1] + sy * ss * sj];
    rails.push({ pts: [jc, tc, ts, js], out: [0, sy] });
  }
  for (const sx of [-1, 1]) {
    const t1 = [sx * hx, -(hy - cm)], j1 = [t1[0] + sx * sa * cj, t1[1] - ca * cj];
    const t2 = [sx * hx, hy - cm], j2 = [t2[0] + sx * sa * cj, t2[1] + ca * cj];
    rails.push({ pts: [j1, t1, t2, j2], out: [sx, 0] });
  }
  for (const r of rails) for (let i = 0; i < 3; i++) segs.push(mkSeg(r.pts[i], r.pts[i + 1]));
  for (const sy of [-1, 1]) for (const sx of [-1, 1])
    pockets.push({ x: sx * (hx + 0.02), y: sy * (hy + 0.02), r: 0.063, draw: 0.068, corner: true });
  for (const sy of [-1, 1]) pockets.push({ x: 0, y: sy * (hy + 0.048), r: 0.056, draw: 0.061, corner: false });
  return { rails, segs, pockets };
})();

function stepBall(b, dt) {
  const R = PHYS.R;
  const ux = b.vx + R * b.wy, uy = b.vy - R * b.wx;   // velocidade do ponto de contato
  const us = Math.sqrt(ux * ux + uy * uy);
  if (us > 1e-5) {
    const a = PHYS.muSlide * PHYS.g;
    const du = 3.5 * a * dt;
    const k = du > us ? us / du : 1;
    const fx = -a * ux / us * k, fy = -a * uy / us * k;
    b.vx += fx * dt; b.vy += fy * dt;
    b.wx += -2.5 / R * fy * dt; b.wy += 2.5 / R * fx * dt;
  } else {
    const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (v > 0) {
      const dv = PHYS.muRoll * PHYS.g * dt;
      if (v <= dv) { b.vx = 0; b.vy = 0; }
      else { b.vx -= b.vx / v * dv; b.vy -= b.vy / v * dv; }
    }
    b.wx = b.vy / R; b.wy = -b.vx / R;
  }
  const dz = PHYS.spinDecel * dt;
  if (b.wz > dz) b.wz -= dz; else if (b.wz < -dz) b.wz += dz; else b.wz = 0;
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
}

function collideBalls(a, b) {
  const R = PHYS.R, min = 2 * R;
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  const over = (min - d) / 2;
  a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
  const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (vn <= 0) return 0;
  const jn = (1 + PHYS.eBall) / 2 * vn;
  a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
  // atrito no contato (throw / transferência de efeito)
  const tx = -ny, ty = nx;
  const slip = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz);
  const mag = Math.min(PHYS.muBall * jn, Math.abs(slip) / 7);
  const jt = slip > 0 ? mag : -mag;
  a.vx -= jt * tx; a.vy -= jt * ty; b.vx += jt * tx; b.vy += jt * ty;
  a.wz -= 2.5 * jt / R; b.wz -= 2.5 * jt / R;
  return vn;
}

function collideSeg(b, s) {
  const R = PHYS.R;
  let t = ((b.x - s.ax) * s.dx + (b.y - s.ay) * s.dy) / s.len2;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const cx = s.ax + s.dx * t, cy = s.ay + s.dy * t;
  let nx = b.x - cx, ny = b.y - cy;
  const d2 = nx * nx + ny * ny;
  if (d2 >= R * R || d2 === 0) return 0;
  const d = Math.sqrt(d2); nx /= d; ny /= d;
  b.x = cx + nx * R; b.y = cy + ny * R;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  let e = 0.86 - 0.035 * (-vn); if (e < 0.6) e = 0.6;   // tabela perde mais em batidas fortes
  const jn = -(1 + e) * vn;
  b.vx += jn * nx; b.vy += jn * ny;
  const tx = -ny, ty = nx;
  const slip = b.vx * tx + b.vy * ty - R * b.wz;
  const mag = Math.min(PHYS.muCushion * jn, Math.abs(slip) / 3.5);
  const jt = slip > 0 ? mag : -mag;
  b.vx -= jt * tx; b.vy -= jt * ty;
  b.wz += 2.5 * jt / R;
  // o bico da tabela fica acima do centro: amortece parte do rolamento
  b.wx *= 0.7; b.wy *= 0.7;
  return -vn;
}

// Um passo de simulação. events recebe {type:'ball'|'rail'|'pocket', ...}
// Subpassos adaptativos: nenhuma bola anda mais que ~1,5 mm por subpasso (evita sobreposição
// profunda no triângulo, que desperdiçava energia na saída).
function physStep(balls, events) {
  let vmax = 0;
  for (const b of balls) if (!b.out) { const v = b.vx * b.vx + b.vy * b.vy; if (v > vmax) vmax = v; }
  const sub = Math.min(8, Math.max(1, Math.ceil(Math.sqrt(vmax) * PHYS.dt / 0.0015)));
  for (let k = 0; k < sub; k++) subStep(balls, events, PHYS.dt / sub);
}

function subStep(balls, events, dt) {
  const R = PHYS.R, hx = PHYS.hx, hy = PHYS.hy;
  const n = balls.length;
  for (let i = 0; i < n; i++) {
    const b = balls[i];
    if (!b.out && (b.vx || b.vy || b.wx || b.wy || b.wz)) stepBall(b, dt);
  }
  for (let i = 0; i < n; i++) {
    const a = balls[i]; if (a.out) continue;
    for (let j = i + 1; j < n; j++) {
      const b = balls[j]; if (b.out) continue;
      if (!a.vx && !a.vy && !b.vx && !b.vy) continue;
      const v = collideBalls(a, b);
      if (v > 0) events.push({ type: 'ball', a: a.id, b: b.id, v });
    }
  }
  for (let i = 0; i < n; i++) {
    const b = balls[i];
    if (b.out || (!b.vx && !b.vy)) continue;
    if (Math.abs(b.x) < hx - R - 0.002 && Math.abs(b.y) < hy - R - 0.002) continue;
    for (const s of TABLE.segs) {
      const v = collideSeg(b, s);
      if (v > 0) events.push({ type: 'rail', id: b.id, v });
    }
    let p = -1;
    for (let k = 0; k < TABLE.pockets.length; k++) {
      const pk = TABLE.pockets[k], dx = b.x - pk.x, dy = b.y - pk.y;
      if (dx * dx + dy * dy < pk.r * pk.r) { p = k; break; }
    }
    if (p < 0 && (Math.abs(b.x) > hx + 0.03 || Math.abs(b.y) > hy + 0.03)) p = nearestPocket(b.x, b.y);
    if (p >= 0) {
      events.push({ type: 'pocket', id: b.id, p, x: b.x, y: b.y, vx: b.vx, vy: b.vy });
      b.out = true; b.vx = b.vy = b.wx = b.wy = b.wz = 0;
    }
  }
}

function nearestPocket(x, y) {
  let best = 0, bd = Infinity;
  TABLE.pockets.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}

function allStopped(balls) {
  for (const b of balls) if (!b.out && (b.vx || b.vy || b.wx || b.wy)) return false;
  return true;
}

// Raio da mira: primeira bola ou tabela atingida pela branca.
function castAim(balls, ox, oy, dx, dy) {
  const R = PHYS.R, r2 = 4 * R * R;
  let best = Infinity, hit = null;
  for (const b of balls) {
    if (b.out || b.id === 0) continue;
    const fx = ox - b.x, fy = oy - b.y;
    const bq = fx * dx + fy * dy, c = fx * fx + fy * fy - r2, disc = bq * bq - c;
    if (disc < 0) continue;
    const t = -bq - Math.sqrt(disc);
    if (t > -1e-6 && t < best) { best = t; hit = b; }
  }
  const lx = PHYS.hx - R, ly = PHYS.hy - R;
  const tx = dx > 0 ? (lx - ox) / dx : dx < 0 ? (-lx - ox) / dx : Infinity;
  const ty = dy > 0 ? (ly - oy) / dy : dy < 0 ? (-ly - oy) / dy : Infinity;
  const tr = Math.min(tx, ty);
  if (tr < best) return { type: 'rail', t: Math.max(0, tr), nx: tx < ty ? -Math.sign(dx) : 0, ny: tx < ty ? 0 : -Math.sign(dy) };
  return { type: 'ball', t: best, ball: hit };
}

// Rotação visual (Rodrigues) acumulada pelos passos de física.
function applyRotation(b) {
  const ax = b.rx, ay = b.ry, az = b.rz;
  b.rx = b.ry = b.rz = 0;
  const th = Math.sqrt(ax * ax + ay * ay + az * az);
  if (th < 1e-7) return;
  const x = ax / th, y = ay / th, z = az / th, c = Math.cos(th), s = Math.sin(th), C = 1 - c;
  const r = [c + x * x * C, x * y * C - z * s, x * z * C + y * s,
             y * x * C + z * s, c + y * y * C, y * z * C - x * s,
             z * x * C - y * s, z * y * C + x * s, c + z * z * C];
  const M = b.M, o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
    o[i * 3 + j] = r[i * 3] * M[j] + r[i * 3 + 1] * M[3 + j] + r[i * 3 + 2] * M[6 + j];
  // re-ortonormaliza colunas (Gram-Schmidt)
  let c0 = [o[0], o[3], o[6]], c1 = [o[1], o[4], o[7]];
  const n0 = Math.hypot(...c0); c0 = c0.map(v => v / n0);
  const dp = c0[0] * c1[0] + c0[1] * c1[1] + c0[2] * c1[2];
  c1 = c1.map((v, i) => v - dp * c0[i]);
  const n1 = Math.hypot(...c1); c1 = c1.map(v => v / n1);
  const c2 = [c0[1] * c1[2] - c0[2] * c1[1], c0[2] * c1[0] - c0[0] * c1[2], c0[0] * c1[1] - c0[1] * c1[0]];
  b.M = [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
}

if (typeof module !== 'undefined') module.exports = { PHYS, TABLE, physStep, allStopped, castAim, applyRotation };
