// Générateur procédural de morceaux, d'après les recettes de styles d'Armilla.
// Il écrit des patterns de 16 pas pour les 4 groupes du KO II, 8 scènes et un song :
//   A batterie : ancrages (kick, contretemps, charley ouvert) + chaîne de Markov du style
//   B percus   : euclidiens (cloche, toms, rim, zap) et crash en tête de section
//   C basse    : un des modes de basse du style, sur l'accord de la scène
//   D clavier  : accords tenus, stabs ou arpèges selon le style
import { STYLES, BEATS, MODES } from './styles.js';
import { blankPattern, STEPS } from './state.js';
import { ORD } from './audio.js';

const rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)], rr = ([a, b]) => a + rnd() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function euclid(n, k, rot = 0) { return Array.from({ length: n }, (_, i) => ((((i - rot) % n + n) % n) * k) % n < k); }
const parseW = str => str.trim().split(/[,\n]+/).map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/^(\w+)>(\w+)\s+(\d+)\/(\d+)$/); return m && { from: m[1], to: m[2], p: +m[3], len: +m[4] }; }).filter(Boolean);

// voix d'Armilla → pads du groupe A (. 0 E 1…9 : crash cloche zap kick kick2 caisse clap charley ch.ouv rim tom-bas tom-haut)
const VOICE = { kick: [3, 3], sub: [4, 2], snare: [5, 2], ghost: [5, 1], hat: [7, 1], knock: [9, 2], flam: [6, 2], roll: [10, 2] };
// Ancrages par défaut pour les grammaires où « la grille tient le kick »
const ANCHOR = { hardcore: { kick: 4 }, glitchgrid: { kick: 8, back: 'snare' }, detroit: { kick: 4, back: 'snare' }, house: { kick: 4, back: 'snare', off: true },
  techno: { kick: 4, off: true }, bunker: { kick: 4 }, minimal: { kick: 4, off: true }, organism: {}, ambient: {} };

function anchorOf(st) {
  const a = st.anchors && st.anchors.length ? pick(st.anchors) : (ANCHOR[st.beat] || {});
  if (a.euc) return { euc: { k: pick(a.euc.k || [2]), rot: pick(a.euc.rot || [0]) } };
  return a;
}

function drums(st, anc, variant) {
  const p = blankPattern(), set = (pad, s, v) => { if (s >= 0 && s < STEPS) p[pad][s] = Math.max(p[pad][s], v); };
  const noKick = variant === 'break';
  if (!noKick) {
    if (anc.kick) for (let s = 0; s < STEPS; s += anc.kick) set(3, s, 3);
    if (anc.euc) euclid(STEPS, anc.euc.k, anc.euc.rot).forEach((on, s) => on && set(3, s, 3));
  }
  if (anc.back) [4, 12].forEach(s => set(anc.back === 'flam' ? 6 : 5, s, 2));
  if (anc.off) [2, 6, 10, 14].forEach(s => set(8, s, 2));
  if (st.hat16) for (let s = 0; s < STEPS; s++) if (rnd() < st.hat16 + .5) set(7, s, s % 4 === 2 ? 2 : 1);
  // chaîne de Markov
  const wires = parseW(pick(BEATS[st.beat] || BEATS.broken));
  const gridKick = !!(anc.kick || anc.euc);
  let v = st.start || wires[0]?.from || 'kick', t = rnd() < .5 ? 0 : 1, guard = 0;
  const chaos = rr(st.chaos || [.1, .2]);
  while (t < STEPS && guard++ < 64) {
    const vp = VOICE[v];
    if (vp && !(gridKick && v === 'kick') && !(noKick && (v === 'kick' || v === 'sub')) && rnd() > chaos * .5) {
      set(vp[0], t, vp[1]);
      if (v === 'roll') set(vp[0], t + 1, 1);
    }
    const out = wires.filter(w => w.from === v && w.p > 0);
    if (!out.length) { v = wires[0].from; t += 2; continue; }
    let r = rnd() * out.reduce((a, w) => a + w.p, 0), w = out[0];
    for (const o of out) { r -= o.p; if (r <= 0) { w = o; break; } }
    t += w.len + (rnd() < chaos * .3 ? pick([-1, 1]) : 0); v = w.to;
  }
  if (variant === 'fill') { for (let s = 12; s < 16; s++) set(5, s, s === 15 ? 3 : s % 2 ? 1 : 2); set(10, 14, 2); set(11, 15, 2); }
  if (variant === 'break') { for (const pad of [3, 4]) p[pad].fill(0); }
  return p;
}

function perc(st, variant) {
  const p = blankPattern(), dens = clamp(rr(st.chaos || [.1, .2]) * 2 + .15, .15, .6);
  for (const pad of [1, 9, 10, 11, 2]) {
    if (rnd() > dens) continue;
    const k = 1 + Math.floor(rnd() * (pad === 9 ? 5 : 3));
    euclid(STEPS, k, Math.floor(rnd() * 16)).forEach((on, s) => { if (on) p[pad][s] = rnd() < .3 ? 1 : 2; });
  }
  if (variant === 'crash') p[0][0] = 3;
  return p;
}

// pads mélodiques : degré d (0 = tonique de la gamme) → pad, sur 12 pads (degrés 0 à 11)
const padOf = d => ORD[clamp(d, 0, 11)];
const chordTones = r => [r, r + 2, r + 4, r + 7].map(d => d > 11 ? d - 7 : d);

function bass(st, mode, r, kicks) {
  const p = blankPattern(), ct = chordTones(r), put = (s, d, v = 2) => { if (s >= 0 && s < STEPS) p[padOf(d)][s] = v; };
  const R = ct[0], F = clamp(r + 4, 0, 11), O = ct[3];
  switch (mode) {
    case 'offbeat': [2, 6, 10, 14].forEach(s => put(s, R)); break;
    case 'octave': for (let s = 0; s < 16; s += 2) put(s, s % 4 ? O : R); break;
    case 'octave16': for (let s = 0; s < 16; s++) put(s, s % 2 ? O : R, s % 4 ? 1 : 2); break;
    case 'drive': for (let s = 0; s < 16; s++) put(s, R, s % 4 ? 1 : 2); break;
    case 'stalk': for (let s = 0; s < 16; s++) if (!kicks[s] && rnd() < .7) put(s, rnd() < .8 ? R : pick(ct), 1 + (s % 2)); break;
    case 'synco': [0, 3, 6, 10, 13].forEach((s, i) => put(s, [R, R, F, O, R][i])); break;
    case 'dub': put(0, R); put(7, F); put(10, R); break;
    case 'rolling': [0, 2, 3, 6, 8, 10, 11, 14].forEach((s, i) => put(s, i % 3 === 2 ? O : R)); break;
    case 'chord8': for (let s = 0, i = 0; s < 16; s += 2, i++) put(s, ct[i % 4]); break;
    case 'chord16': for (let s = 0; s < 16; s++) put(s, ct[s % 4], s % 4 ? 1 : 2); break;
    case 'arp': { const seq = [...ct, ct[2], ct[1]]; for (let s = 0; s < 16; s++) if (rnd() < .8) put(s, seq[s % seq.length], s % 4 ? 1 : 2); break; }
    case 'orbit': { const e = euclid(16, pick([5, 7, 3]), Math.floor(rnd() * 4)); let i = 0; e.forEach((on, s) => on && put(s, [R, F, O][i++ % 3])); break; }
    case 'seq': { const seq = Array.from({ length: 16 }, () => pick([R, R, F, O, ct[1], ct[2]])); seq.forEach((d, s) => put(s, d, s % 4 ? 1 : 2)); break; }
    case 'idm': { const n = 6 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) put(Math.floor(rnd() * 16), pick(ct), pick([1, 2])); break; }
    case 'sub': put(0, R); if (rnd() < .5) put(8, R); break;
    default: put(0, R); if (rnd() < .4) put(8, R, 1);   // drone
  }
  return p;
}

function keys(st, r, kind) {
  const p = blankPattern(), ct = chordTones(r).slice(0, 3), hit = (s, v = 1) => ct.forEach(d => p[padOf(d)][s] = v);
  if (kind === 'pad') hit(0, 1);
  else if (kind === 'stab') pick([[3, 10], [0, 6, 12], [2, 6, 10, 14], [3, 6, 11]]).forEach(s => hit(s, 2));
  else { const seq = [ct[0], ct[1], ct[2], ct[1]], rate = pick([1, 2]); for (let s = 0, i = 0; s < 16; s += rate, i++) p[padOf(seq[i % 4] + (i % 8 >= 4 ? 7 : 0))][s] = 1; }
  return p;
}

const PROGS = [[0, 5, 3, 4], [0, 3, 4, 0], [0, 6, 5, 6], [0, 0, 3, 4], [0, 5, 2, 6], [0, 3, 0, 4], [0, 1, 0, 6]];
const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const styleList = () => Object.entries(STYLES).map(([k, v]) => ({ k, label: v.label })).sort((a, b) => a.label.localeCompare(b.label));

// Génère tout un morceau dans S (patterns, scènes, song, tempo, swing, tonalité). `only` = un groupe à relancer (0–3).
export function generate(S, key, only = null, opts = {}) {
  const st = STYLES[key] || STYLES.detroit;
  const fresh = only == null;
  if (fresh) {
    S.style = key;
    S.bpm = Math.round(clamp(rr(st.bpm), 40, 240));
    S.swing = Math.round(clamp(rr(st.swing) * 100, 0, 30));
    S.key = { root: Math.floor(rnd() * 12), mode: pick(st.modes || ['aeolian']) };
    S.prog = pick(PROGS);
    S.anchor = anchorOf(st);
    S.bassMode = pick(st.bassModes || ['drone']);
    const slow = st.bpm[1] < 100 && (st.bassModes || []).includes('drone');
    S.keysKind = slow ? 'pad' : pick(['stab', 'stab', 'arp', 'pad']);
  }
  const prog = S.prog || [0, 5, 3, 4], anc = S.anchor || {};
  const empty = blankPattern;
  if (fresh || only === 0) S.pats[0] = [drums(st, anc, 'main'), drums(st, anc, 'var'), drums(st, anc, 'fill'), drums(st, anc, 'break'), drums(st, anc, 'var'), empty(), empty(), empty()];
  if (fresh || only === 1) S.pats[1] = [perc(st, ''), perc(st, 'crash'), perc(st, ''), empty(), empty(), empty(), empty(), empty()];
  const kicks = S.pats[0][0][3].map(Boolean);
  if (fresh || only === 2) S.pats[2] = [...prog.map(r => bass(st, S.bassMode, r, kicks)), empty(), empty(), empty(), empty()];
  if (fresh || only === 3) S.pats[3] = [...prog.map(r => keys(st, r, S.keysKind)), empty(), empty(), empty(), empty()];
  // Longueurs : notes tenues jusqu'à la suivante pour les basses longues et les nappes ; gate court ailleurs.
  S.lens = S.lens || {};
  const hold = (g, on) => S.pats[g].forEach((pat, p) => { S.lens[g + ':' + p] = pat.map(row => row.map(v => v && on ? 16 : 0)); });
  if (fresh || only === 2) hold(2, ['drone', 'sub', 'dub'].includes(S.bassMode));
  if (fresh || only === 3) hold(3, S.keysKind === 'pad');
  if (fresh) { for (const g of [0, 1]) hold(g, false); S.mix.forEach((m, g) => m.gate = g === 3 && S.keysKind === 'stab' ? 1.9 : .9); }
  if (fresh) {
    // scènes : intro, accords 1 à 4, fill, break, outro (pattern 8 = vide)
    const sc = (a, b, c, d) => ({ p: [a, b, c, d], fx: Array(STEPS).fill(-1), x: Array(STEPS).fill(-1), y: Array(STEPS).fill(-1) });
    S.scenes = [sc(3, 7, 7, 0), sc(0, 1, 0, 0), sc(1, 0, 1, 1), sc(4, 2, 2, 2), sc(2, 0, 3, 3), sc(3, 7, 7, 1), sc(0, 1, 0, 0), sc(3, 7, 0, 7)];
    if (opts.autoFx) S.scenes[4].fx[14] = S.scenes[4].fx[15] = 0;   // option : un passe-bas sur la fin du fill
    S.song = [{ s: 0, r: 2 }, { s: 1, r: 2 }, { s: 2, r: 2 }, { s: 3, r: 2 }, { s: 4, r: 1 }, { s: 1, r: 2 }, { s: 2, r: 2 }, { s: 3, r: 2 }, { s: 4, r: 1 },
      { s: 5, r: 2 }, { s: 6, r: 2 }, { s: 2, r: 2 }, { s: 3, r: 2 }, { s: 4, r: 1 }, { s: 7, r: 2 }];
  }
  return `${st.label} · ${S.bpm} BPM · ${NN[S.key.root]} ${S.key.mode}`;
}
