'use strict';
/*
  Contas de jogador salvas neste navegador (localStorage): nome + PIN, pontos de ranking
  (estilo Elo), XP, patente, estatísticas e histórico de duelos. Exportar/importar leva a
  conta para outro aparelho. (Contas na nuvem exigiriam um servidor.)
*/
const Profiles = (() => {
  const KEY = 'tacoegiz-contas';
  let db = load();

  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && Array.isArray(d.list)) return d; } catch (e) {}
    return { list: [], current: null };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }

  // hash simples (FNV-1a repetido com sal) — protege o PIN contra leitura casual, não contra ataque
  function hash(name, pin) {
    let h = 0x811c9dc5;
    const s = 'taco&giz|' + name.toLowerCase() + '|' + pin;
    for (let r = 0; r < 500; r++) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) + r; h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36);
  }
  const norm = n => String(n || '').trim().slice(0, 16);
  const find = name => db.list.find(p => p.name.toLowerCase() === norm(name).toLowerCase());
  const byId = id => db.list.find(p => p.id === id);

  function create(name, pin) {
    name = norm(name);
    if (name.length < 2) return { err: 'O nome precisa ter pelo menos 2 letras.' };
    if (!/^\d{4,8}$/.test(pin)) return { err: 'O PIN precisa ter de 4 a 8 números.' };
    if (find(name)) return { err: 'Já existe uma conta com esse nome neste aparelho.' };
    const p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, pin: hash(name, pin),
      created: Date.now(), rating: 1000, xp: 0, wins: 0, losses: 0, pot: 0, fouls: 0, shots: 0, best: 0, history: [] };
    db.list.push(p); db.current = p.id; save();
    return { ok: p };
  }
  function login(name, pin) {
    const p = find(name);
    if (!p) return { err: 'Conta não encontrada neste aparelho. Crie uma conta.' };
    if (p.pin !== hash(p.name, pin)) return { err: 'PIN incorreto.' };
    db.current = p.id; save();
    return { ok: p };
  }
  function logout() { db.current = null; save(); }
  const current = () => (db.current && byId(db.current)) || null;

  const RANKS = [[0, 'Pato'], [900, 'Iniciante'], [1000, 'Amador'], [1100, 'Taqueiro'], [1200, 'Profissional'], [1350, 'Mestre do Giz'], [1500, 'Lenda do Bar']];
  const rankOf = r => RANKS.reduce((a, [min, t]) => (r >= min ? t : a), RANKS[0][1]);
  const level = xp => 1 + Math.floor(Math.sqrt(xp / 60));

  /* res = {mode, players:[nomes], won, oppRating, stats:{pot,foul,shots}, score, reason} */
  function record(id, res) {
    const p = byId(id); if (!p) return null;
    const exp = 1 / (1 + Math.pow(10, ((res.oppRating || 1000) - p.rating) / 400));
    const delta = Math.round(32 * ((res.won ? 1 : 0) - exp));
    p.rating = Math.max(100, p.rating + delta);
    const xp = 10 + (res.won ? 25 : 0) + 2 * (res.stats.pot || 0);
    p.xp += xp;
    if (res.won) p.wins++; else p.losses++;
    p.pot += res.stats.pot || 0; p.fouls += res.stats.foul || 0; p.shots += res.stats.shots || 0;
    if ((res.score || 0) > p.best) p.best = res.score;
    p.history.unshift({ d: Date.now(), mode: res.mode, players: res.players, won: !!res.won, delta, xp, score: res.score || 0, reason: res.reason || '' });
    p.history = p.history.slice(0, 60);
    save();
    return { delta, xp, rating: p.rating };
  }

  function exportCode(p) {
    const { pin, ...pub } = p;
    return btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, ...pub, pin })))).replace(/=+$/, '');
  }
  function importCode(code) {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (!o || !o.name || !o.pin || typeof o.rating !== 'number') return { err: 'Código inválido.' };
      const ex = find(o.name);
      const p = { id: o.id || ('p' + Date.now().toString(36)), name: norm(o.name), pin: String(o.pin), created: +o.created || Date.now(),
        rating: +o.rating || 1000, xp: +o.xp || 0, wins: +o.wins || 0, losses: +o.losses || 0, pot: +o.pot || 0, fouls: +o.fouls || 0,
        shots: +o.shots || 0, best: +o.best || 0, history: Array.isArray(o.history) ? o.history.slice(0, 60) : [] };
      if (ex) db.list[db.list.indexOf(ex)] = { ...p, id: ex.id }; else db.list.push(p);
      save();
      return { ok: p };
    } catch (e) { return { err: 'Código inválido.' }; }
  }

  return {
    create, login, logout, current, find, byId, record, rankOf, level, exportCode, importCode,
    all: () => db.list.slice().sort((a, b) => b.rating - a.rating),
  };
})();
