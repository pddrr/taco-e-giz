'use strict';
/*
  Sons por síntese modal: na inicialização o jogo "grava" variações de cada som
  (bola de resina, borracha da tabela, caçapa, ponteira de couro) somando ressonâncias
  amortecidas, como uma gravação curta. Na hora do impacto toca a variação com volume,
  brilho e posição estéreo de acordo com a força e o lugar da batida.
*/
const Sfx = (() => {
  let ac = null, master, sfx, muted = false, lastBall = 0, voices = 0;
  const vol = { sfx: 0.9 };
  try { Object.assign(vol, JSON.parse(localStorage.getItem('tacoegiz-vol') || '{}')); } catch (e) {}
  const B = { ball: [], rail: [], pocket: [], cue: [], beep: [], lighter: [], clink: [], pour: [], coins: [] };

  // ---------- "gravação" dos sons ----------
  function render(dur, fn, seed) {
    const sr = ac.sampleRate, n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
    let s = seed || 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    let peak = 0;
    for (let i = 0; i < n; i++) { const v = fn(i / sr, rnd); d[i] = v; if (Math.abs(v) > peak) peak = Math.abs(v); }
    const k = peak ? 0.95 / peak : 1;
    for (let i = 0; i < n; i++) d[i] *= k;
    // micro fade-out para não estalar no fim
    for (let i = Math.max(0, n - 64); i < n; i++) d[i] *= (n - i) / 64;
    return buf;
  }
  // soma de modos: [freq, tau(s), amp, fase]
  const modes = (t, list) => { let v = 0; for (const [f, tau, a, ph] of list) v += a * Math.sin(2 * Math.PI * f * t + ph) * Math.exp(-t / tau); return v; };

  function build() {
    for (let k = 0; k < 6; k++) {
      const j = 1 + (k - 2.5) * 0.025;   // pequenas diferenças entre as bolas
      const M = [[3350 * j, 0.0075, 1, 0], [5020 * j, 0.0048, 0.55, 1.1], [7050 * j, 0.0032, 0.32, 2.3], [9400 * j, 0.0022, 0.2, 0.4], [1880 * j, 0.0045, 0.28, 0.7]];
      B.ball.push(render(0.07, (t, r) => modes(t, M) + r() * 0.9 * Math.exp(-t / 0.00035), 11 + k));
    }
    for (let k = 0; k < 4; k++) {
      const j = 1 + (k - 1.5) * 0.05;
      let lp = 0;
      const M = [[105 * j, 0.045, 1, 0], [182 * j, 0.03, 0.55, 0.6], [410 * j, 0.012, 0.3, 1.2], [1250 * j, 0.004, 0.12, 0.3]];
      B.rail.push(render(0.22, (t, r) => { lp += (r() - lp) * 0.08; return modes(t, M) + lp * 1.6 * Math.exp(-t / 0.008); }, 31 + k));
    }
    for (let k = 0; k < 3; k++) {
      const j = 1 + (k - 1) * 0.04;
      let lp = 0;
      const click = (t, f, a) => (t < 0 ? 0 : a * (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.006) + 0.5 * Math.sin(2 * Math.PI * f * 1.52 * t) * Math.exp(-t / 0.004)));
      B.pocket.push(render(0.45, (t, r) => {
        lp += (r() - lp) * 0.05;
        const thud = modes(t, [[88 * j, 0.07, 1, 0], [160 * j, 0.035, 0.5, 0.5], [330 * j, 0.015, 0.3, 1]]) + lp * 1.2 * Math.exp(-t / 0.012);
        // a bola desce e bate nas outras no fundo da caçapa
        return thud + click(t - 0.075, 2350 * j, 0.45) + click(t - 0.14, 2600 * j, 0.25) + click(t - 0.19, 2200 * j, 0.14) + 0.25 * modes(Math.max(0, t - 0.075), [[120 * j, 0.05, 1, 0]]) * (t > 0.075 ? 1 : 0);
      }, 51 + k));
    }
    for (let k = 0; k < 3; k++) {
      const j = 1 + (k - 1) * 0.04;
      B.cue.push(render(0.1, (t, r) => modes(t, [[980 * j, 0.009, 1, 0], [2150 * j, 0.005, 0.5, 0.8], [430 * j, 0.02, 0.45, 0.2], [5200 * j, 0.0015, 0.25, 0]]) + r() * 0.6 * Math.exp(-t / 0.0006), 71 + k));
    }
    // brinde: dois copos; servir: líquido enchendo o copo (o tom sobe)
    B.clink.push(render(0.7, t => { const g = q => (t < q ? 0 : modes(t - q, [[2650, 0.16, 1, 0], [4130, 0.1, 0.6, 1], [6200, 0.05, 0.35, 2]])); return g(0) + 0.6 * g(0.07); }, 95));
    let pl = 0;
    B.pour.push(render(1, (t, r) => { pl += (r() - pl) * (0.06 + 0.12 * t); return (pl * 1.6 + 0.12 * Math.sin(2 * Math.PI * (320 + 420 * t) * t) * (0.5 + 0.5 * r())) * Math.min(1, t * 12, (1 - t) * 6); }, 97));
    B.coins.push(render(0.9, t => { let v = 0; for (let i = 0; i < 6; i++) { const q = t - i * 0.085; if (q > 0) v += modes(q, [[2100 + i * 190, 0.09, 1, 0], [3900 + i * 260, 0.05, 0.5, 1]]); } return v; }, 99));
    // isqueiro: dois estalos da pedra e o sopro da chama
    B.lighter.push(render(0.5, (t, r) => {
      const tick = q => (t < q ? 0 : Math.exp(-(t - q) / 0.004));
      return r() * (0.9 * tick(0) + tick(0.13)) + (t > 0.15 ? r() * 0.16 * Math.min(1, (t - 0.15) * 20) * Math.exp(-(t - 0.15) / 0.12) : 0);
    }, 91));
    B.beep.push(render(0.12, t => Math.sin(2 * Math.PI * 880 * t) * Math.min(1, t * 200) * Math.exp(-t / 0.05)));
    B.beep.push(render(0.14, t => Math.sin(2 * Math.PI * 1320 * t) * Math.min(1, t * 200) * Math.exp(-t / 0.06)));
  }

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : 1;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 3; comp.attack.value = 0.001; comp.release.value = 0.08;
      sfx = ac.createGain(); sfx.gain.value = vol.sfx;
      sfx.connect(master); master.connect(comp); comp.connect(ac.destination);
      build();
    } catch (e) { ac = null; }
    return ac;
  }
  const ok = () => ac && ac.state === 'running';

  // toca uma variação: gain 0..1, bright 0..1 (batidas fracas soam mais abafadas), x = posição na mesa
  function play(list, gain, bright, x, rate = 1, when = 0) {
    if (!ok() || !list.length || voices > 24) return;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    g.gain.value = gain;
    let node = s;
    if (bright < 1) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 11000 * bright * bright; f.Q.value = 0.5; s.connect(f); node = f; }
    node.connect(g);
    if (x != null && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, x / PHYS.hx * 0.75)); g.connect(p); p.connect(sfx); }
    else g.connect(sfx);
    voices++; s.onended = () => { voices--; };
    s.start(ac.currentTime + when);
  }

  function ball(v, x) {
    if (!ok()) return; const t = ac.currentTime; if (t - lastBall < 0.004) return; lastBall = t;
    const a = Math.min(1, v / 5);
    play(B.ball, 0.06 + 0.94 * Math.pow(a, 0.75), 0.35 + 0.65 * Math.sqrt(a), x);
  }
  function rail(v, x) { if (!ok()) return; const a = Math.min(1, v / 4); play(B.rail, 0.05 + 0.75 * Math.pow(a, 0.8), 0.4 + 0.6 * a, x); }
  function pocket(x) { if (!ok()) return; play(B.pocket, 0.75, 1, x); }
  function cue(v) { if (!ok()) return; const a = Math.min(1, v / 9); play(B.cue, 0.2 + 0.7 * Math.pow(a, 0.7), 0.45 + 0.55 * a, null); }
  function beep(hi) { if (!ok()) return; play([B.beep[hi ? 1 : 0]], 0.25, 1, null); }

  function lighter() { if (!ok()) return; play(B.lighter, 0.35, 0.8, null); }

  function coins() { if (!ok()) return; play(B.coins, 0.3, 1, null); }
  function clink() { if (!ok()) return; play(B.clink, 0.4, 1, null); }
  function pour() { if (!ok()) return; play(B.pour, 0.35, 0.8, null); }

  function setVol(k, v) {
    vol[k] = v; if (k === 'sfx' && sfx) sfx.gain.setTargetAtTime(v, ac.currentTime, 0.05);
    try { localStorage.setItem('tacoegiz-vol', JSON.stringify(vol)); } catch (e) {}
  }
  function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.05); }
  return { init, ball, rail, pocket, cue, beep, lighter, clink, pour, coins, setVol, setMuted, roll() {}, get muted() { return muted; }, get vol() { return vol; }, get ctx() { return ac; } };
})();
