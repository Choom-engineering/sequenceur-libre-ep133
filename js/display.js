// Écran LED à points (matrice 96 × 28) : tempo en grand, scène, groupe/pattern,
// état du transport, barre des 16 pas et message défilant.
// Lit l'état de l'app à chaque image ; aucun autre module n'a à l'appeler.

import { S, GROUPS } from './state.js';
import { transport as T } from './scheduler.js';

const COLS = 96, ROWS = 28;
// Police 5×7 en colonnes (bit 0 = rangée du haut).
const F = {
  '0': [0x3E, 0x51, 0x49, 0x45, 0x3E], '1': [0x00, 0x42, 0x7F, 0x40, 0x00], '2': [0x42, 0x61, 0x51, 0x49, 0x46], '3': [0x21, 0x41, 0x45, 0x4B, 0x31],
  '4': [0x18, 0x14, 0x12, 0x7F, 0x10], '5': [0x27, 0x45, 0x45, 0x45, 0x39], '6': [0x3C, 0x4A, 0x49, 0x49, 0x30], '7': [0x01, 0x71, 0x09, 0x05, 0x03],
  '8': [0x36, 0x49, 0x49, 0x49, 0x36], '9': [0x06, 0x49, 0x49, 0x29, 0x1E],
  A: [0x7E, 0x11, 0x11, 0x11, 0x7E], B: [0x7F, 0x49, 0x49, 0x49, 0x36], C: [0x3E, 0x41, 0x41, 0x41, 0x22], D: [0x7F, 0x41, 0x41, 0x22, 0x1C],
  E: [0x7F, 0x49, 0x49, 0x49, 0x41], F: [0x7F, 0x09, 0x09, 0x09, 0x01], G: [0x3E, 0x41, 0x49, 0x49, 0x7A], H: [0x7F, 0x08, 0x08, 0x08, 0x7F],
  I: [0x00, 0x41, 0x7F, 0x41, 0x00], J: [0x20, 0x40, 0x41, 0x3F, 0x01], K: [0x7F, 0x08, 0x14, 0x22, 0x41], L: [0x7F, 0x40, 0x40, 0x40, 0x40],
  M: [0x7F, 0x02, 0x0C, 0x02, 0x7F], N: [0x7F, 0x04, 0x08, 0x10, 0x7F], O: [0x3E, 0x41, 0x41, 0x41, 0x3E], P: [0x7F, 0x09, 0x09, 0x09, 0x06],
  Q: [0x3E, 0x41, 0x51, 0x21, 0x5E], R: [0x7F, 0x09, 0x19, 0x29, 0x46], S: [0x46, 0x49, 0x49, 0x49, 0x31], T: [0x01, 0x01, 0x7F, 0x01, 0x01],
  U: [0x3F, 0x40, 0x40, 0x40, 0x3F], V: [0x1F, 0x20, 0x40, 0x20, 0x1F], W: [0x3F, 0x40, 0x38, 0x40, 0x3F], X: [0x63, 0x14, 0x08, 0x14, 0x63],
  Y: [0x07, 0x08, 0x70, 0x08, 0x07], Z: [0x61, 0x51, 0x49, 0x45, 0x43],
  ' ': [0, 0, 0, 0, 0], '.': [0x00, 0x60, 0x60, 0x00, 0x00], ':': [0x00, 0x36, 0x36, 0x00, 0x00], '-': [0x08, 0x08, 0x08, 0x08, 0x08],
  '/': [0x20, 0x10, 0x08, 0x04, 0x02], '!': [0x00, 0x00, 0x5F, 0x00, 0x00], '?': [0x02, 0x01, 0x51, 0x09, 0x06], "'": [0x00, 0x05, 0x03, 0x00, 0x00],
  '(': [0x00, 0x1C, 0x22, 0x41, 0x00], ')': [0x00, 0x41, 0x22, 0x1C, 0x00], '+': [0x08, 0x08, 0x3E, 0x08, 0x08], '=': [0x14, 0x14, 0x14, 0x14, 0x14],
  ',': [0x00, 0x50, 0x30, 0x00, 0x00], '%': [0x23, 0x13, 0x08, 0x64, 0x62], '*': [0x14, 0x08, 0x3E, 0x08, 0x14], '#': [0x14, 0x7F, 0x14, 0x7F, 0x14],
  '<': [0x08, 0x14, 0x22, 0x41, 0x00], '>': [0x00, 0x41, 0x22, 0x14, 0x08], '«': [0x08, 0x14, 0x2A, 0x14, 0x22], '»': [0x22, 0x14, 0x2A, 0x14, 0x08],
  '▶': [0x7F, 0x3E, 0x1C, 0x08, 0x00], '■': [0x3E, 0x3E, 0x3E, 0x3E, 0x3E], '●': [0x1C, 0x3E, 0x3E, 0x3E, 0x1C], '×': [0x22, 0x14, 0x08, 0x14, 0x22],
};
const clean = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[’`]/g, "'");
const textWidth = (s, k = 1) => clean(s).length * 6 * k - k;

let cv, cx, dots = new Uint8Array(COLS * ROWS), view = { g: 0 }, scrollX = 0, lastMsg = '', msgSince = 0;
export function setGroup(g) { view.g = g; }

function put(x, y, v) { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) dots[y * COLS + x] = Math.max(dots[y * COLS + x], v); }
function text(s, x, y, v = 3, k = 1, clipL = 0, clipR = COLS) {
  for (const ch of clean(s)) {
    const g = F[ch] || F['?'];
    for (let c = 0; c < 5; c++) for (let r = 0; r < 7; r++) if (g[c] >> r & 1)
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const px = x + c * k + a; if (px >= clipL && px < clipR) put(px, y + r * k + b, v); }
    x += 6 * k;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!cv.isConnected) return;
  dots.fill(0);
  // tempo en double taille
  const bpm = S.clockMode === 'slave' && T.slaveBpm ? T.slaveBpm : S.bpm;
  text(String(Math.round(bpm)).padStart(3, '0'), 1, 1, 3, 2);
  // infos à droite
  const scene = T.playing ? T.scene : T.nextScene, pat = S.scenes[scene].p[view.g];
  text(`SC${scene + 1} ${GROUPS[view.g]}${pat + 1}`, 40, 1, 3);
  const rec = document.getElementById('rec')?.classList.contains('on');
  const st = T.playing ? (T.songMode && S.song.length ? `▶ SNG${String(T.songPos + 1).padStart(2, '0')}` : '▶ PAT') : (T.songMode ? '■ SONG' : '■ STOP');
  text(st, 40, 9, 3);
  if (rec && (now / 400 | 0) % 2 === 0) text('●', 90, 9, 3);
  // barre des 16 pas : pas courant, pas occupés du groupe affiché, temps forts
  const cur = T.playing ? (+document.getElementById('dStep')?.textContent || 0) - 1 : -1;
  const rows = S.pats[view.g][pat];
  for (let s = 0; s < 16; s++) {
    const used = rows.some(r => r[s]), v = s === cur ? 3 : used ? 2 : s % 4 === 0 ? 1 : 0;
    for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) put(s * 6 + x, 18 + y, v);
  }
  // message défilant
  const m = document.getElementById('dMsg')?.textContent || '';
  if (m !== lastMsg) { lastMsg = m; scrollX = 0; msgSince = now; }
  const w = textWidth(m);
  if (w <= COLS) text(m, 0, 21, 3);
  else {
    const t = Math.max(0, now - msgSince - 900);
    scrollX = Math.floor(t / 28) % (w + 24);
    text(m, -scrollX, 21, 3); text(m, -scrollX + w + 24, 21, 3);
  }
  draw();
}

const ON = ['rgba(225,236,255,.07)', 'rgba(225,236,255,.30)', 'rgba(232,240,255,.62)', '#f6f9ff'];   // blanc phosphore
function draw() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  cx.fillStyle = '#07090b'; cx.fillRect(0, 0, W, H);
  const p = Math.min(W / COLS, H / ROWS), ox = (W - p * COLS) / 2, oy = (H - p * ROWS) / 2, rad = p * .36;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const v = dots[y * COLS + x], cxp = ox + x * p + p / 2, cyp = oy + y * p + p / 2;
    cx.beginPath(); cx.arc(cxp, cyp, rad, 0, 6.2832);
    cx.fillStyle = ON[v];
    if (v === 3) { cx.shadowColor = 'rgba(190,215,255,.95)'; cx.shadowBlur = p * 1.4; } else cx.shadowBlur = 0;
    cx.fill();
  }
  cx.shadowBlur = 0;
  // halo du verre : léger voile lumineux comme un tube phosphore
  const g = cx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * .6);
  g.addColorStop(0, 'rgba(200,220,255,.07)'); g.addColorStop(1, 'rgba(200,220,255,0)');
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
}

export function initDisplay(canvas) {
  cv = canvas; cx = cv.getContext('2d');
  requestAnimationFrame(frame);
}
