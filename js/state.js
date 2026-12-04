// État du projet : 4 groupes × 12 pads, 8 patterns par groupe, 8 scènes, song,
// mixeur et master. Sauvegardé dans le navigateur à chaque changement.

const KEY = 'ko2seq.v1';
export const STEPS = 16;
export const GROUPS = ['A', 'B', 'C', 'D'];
export const GROUP_DESC = ['Batterie', 'Percus', 'Basse', 'Clavier'];
// Ordre des pads = décalage de note dans le groupe (guide EP-133) : . 0 ENTER 1…9
export const LABELS = ['.', '0', 'E', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
export const ROWS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 0, 2];       // ordre d'affichage dans la grille
export const PADPOS = [9, 10, 11, 6, 7, 8, 3, 4, 5, 0, 1, 2];     // pavé 7 8 9 / 4 5 6 / 1 2 3 / . 0 E
export const VEL = [0, 60, 100, 127];                              // éteint, doux, normal, accent
export const FX = [
  { n: 'LPF', d: 'Passe-bas', k: '1' }, { n: 'HPF', d: 'Passe-haut', k: '2' },
  { n: 'ECHO', d: 'Écho 3/16', k: '3' }, { n: 'STUT', d: 'Stutter', k: '4' },
  { n: 'CRSH', d: 'Bitcrush', k: '5' }, { n: 'VERB', d: 'Réverb', k: '6' },
  // Effets de séquenceur : ils agissent sur les notes envoyées (au KO II comme au moteur interne),
  // là où les punch FX « séquenceur » du KO II n'ont rien à rejouer.
  { n: 'REPEAT', d: 'Beat repeat', k: '7', seq: true }, { n: 'RATCH', d: 'Stutter notes', k: '8', seq: true },
  { n: 'PITCH', d: 'Pitch aléatoire', k: '9', seq: true }, { n: 'SWAP', d: 'Pad aléatoire', k: '0', seq: true },
];
export const SEQFX = { REPEAT: 6, RATCH: 7, PITCH: 8, SWAP: 9 };

// Longueur des notes, en pas, par groupe et pattern (clé « g:p ») : 0 = gate du groupe.
export const blankLens = () => Array.from({ length: 12 }, () => Array(STEPS).fill(0));
export function lensOf(g, p) { S.lens = S.lens || {}; return S.lens[g + ':' + p] || (S.lens[g + ':' + p] = blankLens()); }
export const GATES = [[.25, '1/4'], [.5, '1/2'], [.9, '1'], [1.9, '2'], [3.9, '4'], [7.9, '8'], [15.9, '16']];
export const blankPattern = () => Array.from({ length: 12 }, () => Array(STEPS).fill(0));
const blankScene = () => ({ p: [0, 0, 0, 0], fx: Array(STEPS).fill(-1), x: Array(STEPS).fill(-1), y: Array(STEPS).fill(-1) });

export function demo() {
  const pats = GROUPS.map(() => Array.from({ length: 8 }, blankPattern));
  const A = pats[0][0], B = pats[1][0], C = pats[2][0], D = pats[3][0];
  [0, 7, 10].forEach(s => A[3][s] = 3); [4, 12].forEach(s => A[5][s] = 2);
  for (let s = 0; s < 16; s += 2) A[7][s] = s % 4 ? 1 : 2; A[8][14] = 2;
  const A2 = pats[0][1]; [0, 3, 6, 10, 11].forEach(s => A2[3][s] = 3); [4, 12].forEach(s => A2[6][s] = 2);
  for (let s = 0; s < 16; s++) A2[7][s] = s % 2 ? 1 : 2;
  [2, 6, 11, 15].forEach(s => B[9][s] = 2); B[1][13] = 1; [3, 9].forEach(s => B[10][s] = 1);
  [[0, 3], [3, 3], [6, 6], [8, 3], [10, 5], [14, 7]].forEach(([s, p]) => C[p][s] = 2);
  [[0, 7], [4, 9], [8, 8], [12, 10]].forEach(([s, p]) => D[p][s] = 1);
  const scenes = Array.from({ length: 8 }, blankScene);
  scenes[1].p = [1, 0, 0, 0]; scenes[0].fx[14] = 1; scenes[0].fx[15] = 1;
  return {
    v: 1, bpm: 96, swing: 0, pats, scenes,
    song: [{ s: 0, r: 2 }, { s: 1, r: 4 }, { s: 0, r: 2 }], loop: false,
    lens: {}, printed: {}, mix: GROUPS.map((g, i) => ({ gate: .9, vol: .8, mute: false, solo: false, cut: 1, dly: i == 3 ? .3 : 0, rev: i == 1 ? .25 : 0 })),
    master: { thr: -18, ratio: 4, att: 10, rel: 150, mk: 3, ceil: -1 },
    // MIDI : canal du KO II, horloge, ports choisis (par nom pour survivre au rebranchement)
    ch: 1, clock: true, clockMode: 'master', outName: '', inName: '', engine: 'int', offsetMs: 0, koWrite: true, clockIdle: true, key: { root: 0, mode: 'aeolian' }, style: '',
    mappings: [],
  };
}

function load() {
  if (new URLSearchParams(location.search).has('reset')) return demo();
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.pats && s.scenes) return { ...demo(), ...s };
  } catch (e) {}
  return demo();
}

export let S = load();
export function replace(n) { S = { ...demo(), ...n }; save(); return S; }
let pending = 0;
export function save() {
  clearTimeout(pending);
  pending = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 150);
}
