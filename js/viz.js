// Plaque à tenons lumineux : la case libre de la façade devient un petit écran animé.
// Chaque tenon s'allume par-dessous. À l'arrêt, une spirale tourne doucement ; en lecture,
// les coups dessinent des étoiles (grosse caisse), des anneaux (caisse claire, clap),
// des étincelles (charleys), des vagues (basse) et des flashs (accents).
// Les punch FX changent l'animation (stroboscope, damier, spirale rapide, dispersion).

import { S, LABELS } from './state.js';
import { transport as T, heldFx, autoFx } from './scheduler.js';
import { punchOn } from './audio.js';

const PITCH = 18;                 // espacement des tenons en px CSS
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let cv, cx, base, cols = 0, rows = 0, ox = 0, oy = 0, p = PITCH, dpr = 1, b = new Float32Array(0), fx = [], flashA = 0;

export function hit(g, i, vel) {
  if (!cv || !cols) return;
  const lab = LABELS[i], acc = vel >= 120, pow = vel / 127;
  if (acc && !reduce.matches) flashA = Math.max(flashA, .35);
  const cxr = (cols - 1) / 2, cyr = (rows - 1) / 2;
  if (g === 0) {
    if (lab === '1' || lab === '2') fx.push({ k: 'star', x: cxr, y: cyr, t: 0, pow, rays: lab === '1' ? 8 : 6, rot: Math.random() * Math.PI });
    else if (lab === '3' || lab === '4') fx.push({ k: 'ring', x: cxr, y: cyr, t: 0, pow });
    else if (lab === '5' || lab === '6') for (let n = 0; n < (lab === '6' ? 9 : 5); n++) spark(Math.random() * cols | 0, Math.random() * rows | 0, .6 + pow * .4);
    else fx.push({ k: 'ring', x: Math.random() * cols, y: Math.random() * rows, t: 0, pow: pow * .7, max: 4 });
  } else if (g === 1) fx.push({ k: 'wave', y: rows - 1 - (i % rows), t: 0, pow });
  else if (g === 2) fx.push({ k: 'col', x: Math.round(i / 11 * (cols - 1)), t: 0, pow });
  else fx.push({ k: 'star', x: Math.random() * cols, y: Math.random() * rows, t: 0, pow: pow * .6, rays: 4, rot: Math.random() * Math.PI, max: 5 });
  if (fx.length > 40) fx.splice(0, fx.length - 40);
}
function spark(x, y, v) { if (x >= 0 && x < cols && y >= 0 && y < rows) b[y * cols + x] = Math.max(b[y * cols + x], v); }
function add(x, y, v) { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < cols && y >= 0 && y < rows) b[y * cols + x] = Math.min(1, Math.max(b[y * cols + x], v)); }

function layout() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(2, devicePixelRatio || 1);
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (!W || !H || (cv.width === W && cv.height === H && base)) return;
  cv.width = W; cv.height = H;
  p = PITCH * dpr; cols = Math.max(4, Math.floor(W / p)); rows = Math.max(3, Math.floor(H / p));
  ox = (W - cols * p) / 2; oy = (H - rows * p) / 2;
  b = new Float32Array(cols * rows);
  // plaque et tenons au repos, dessinés une fois
  base = document.createElement('canvas'); base.width = W; base.height = H;
  const c = base.getContext('2d'), rr = p * .34;
  c.fillStyle = '#242422'; c.fillRect(0, 0, W, H);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const X = ox + x * p + p / 2, Y = oy + y * p + p / 2;
    c.beginPath(); c.arc(X + p * .05, Y + p * .09, rr, 0, 6.2832); c.fillStyle = 'rgba(0,0,0,.55)'; c.fill();   // ombre portée
    const g = c.createRadialGradient(X - rr * .35, Y - rr * .4, rr * .1, X, Y, rr);
    g.addColorStop(0, '#4a4a46'); g.addColorStop(1, '#2c2c2a');
    c.beginPath(); c.arc(X, Y, rr, 0, 6.2832); c.fillStyle = g; c.fill();
    c.beginPath(); c.arc(X, Y, rr * .62, 0, 6.2832); c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = Math.max(1, p * .03); c.stroke();
  }
}

const fxOn = i => punchOn.has(i) || heldFx.has(i) || autoFx.has(i);
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!cv.isConnected || !cv.offsetWidth) return;
  layout();
  const dt = Math.min(64, now - (last || now)) / 16.7; last = now;
  const slow = reduce.matches;
  // traînée : plus longue avec la réverb ou l'écho du punch FX
  const keep = fxOn(5) ? .95 : fxOn(2) ? .92 : .86;
  for (let k = 0; k < b.length; k++) b[k] *= Math.pow(keep, dt);
  const cxr = (cols - 1) / 2, cyr = (rows - 1) / 2, beat = 60000 / (S.bpm || 120);
  // spirale de fond : lente à l'arrêt, au tempo en lecture, rapide en beat repeat
  const speed = (T.playing ? 2 * Math.PI / (beat * 4) : 2 * Math.PI / 9000) * (fxOn(6) ? 4 : 1) * (slow ? .3 : 1);
  const rot = now * speed, arms = T.playing ? 3 : 2, lvl = T.playing ? .18 : .22;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const dx = x - cxr, dy = (y - cyr) * 1.15, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const s = Math.cos(arms * a - r * .55 + rot);
    if (s > .82) add(x, y, lvl * (s - .82) / .18 * (1 - Math.min(.7, r / (cols * .7))));
  }
  // effets déclenchés par les coups
  for (const e of fx) {
    e.t += dt;
    if (e.k === 'star') {
      const len = Math.min(e.max || cols, e.t * .9);
      for (let k = 0; k < e.rays; k++) {
        const a = e.rot + k * 2 * Math.PI / e.rays;
        for (let d = Math.max(0, len - 2); d <= len; d += .5) add(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * .85, e.pow * (1 - e.t / 30));
      }
      add(e.x, e.y, e.pow);
    } else if (e.k === 'ring') {
      const R = e.t * .45, n = Math.max(8, R * 7 | 0);
      for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI; add(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R * .85, e.pow * (1 - e.t / 26)); }
      if (R > (e.max || cols)) e.t = 99;
    } else if (e.k === 'wave') {
      const X = e.t * .8;
      for (let y = 0; y < rows; y++) add(X + Math.sin((y + e.y) * .9) * 1.2, y, e.pow * .8 * (1 - e.t / 50));
    } else if (e.k === 'col') {
      const h = Math.min(rows, e.t * .6);
      for (let y = rows - 1; y >= rows - h; y--) add(e.x, y, e.pow * .8 * (1 - e.t / 24));
    }
  }
  fx = fx.filter(e => e.t < (e.k === 'wave' ? 50 : 30));
  // punch FX
  const sixteenth = beat / 4;
  if ((fxOn(3) || fxOn(7)) && !slow && (now / (sixteenth / 2) | 0) % 2) for (let k = 0; k < b.length; k++) b[k] = Math.max(b[k], .55);   // stutter / ratchet : stroboscope
  if (fxOn(4)) for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if ((x + y + (now / sixteenth | 0)) % 2) b[y * cols + x] *= .25;   // bitcrush : damier
  if (fxOn(9) && Math.random() < .5 * dt) spark(Math.random() * cols | 0, Math.random() * rows | 0, .9);   // swap : dispersion
  if (fxOn(0)) for (let y = 0; y < rows / 2; y++) for (let x = 0; x < cols; x++) b[y * cols + x] *= .5;      // passe-bas : le haut s'éteint
  if (fxOn(1)) for (let y = Math.ceil(rows / 2); y < rows; y++) for (let x = 0; x < cols; x++) b[y * cols + x] *= .5;   // passe-haut : le bas s'éteint
  // enregistrement : le contour clignote
  const rec = document.getElementById('rec')?.classList.contains('on') || T.print;
  flashA *= Math.pow(.8, dt);
  draw(rec && (now / 400 | 0) % 2 === 0);
}

function draw(edge) {
  cx.drawImage(base, 0, 0);
  const rr = p * .34;
  cx.globalCompositeOperation = 'lighter';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let v = Math.min(1, b[y * cols + x] + flashA);
    const onEdge = edge && (x === 0 || y === 0 || x === cols - 1 || y === rows - 1);
    if (v < .03 && !onEdge) continue;
    const X = ox + x * p + p / 2, Y = oy + y * p + p / 2;
    if (onEdge) { cx.fillStyle = 'rgba(230,30,20,.75)'; cx.beginPath(); cx.arc(X, Y, rr, 0, 6.2832); cx.fill(); if (v < .03) continue; }
    // tenon translucide éclairé par-dessous : orange, puis presque blanc quand c'est fort
    const g = cx.createRadialGradient(X, Y, 0, X, Y, rr * 1.9);
    const hot = Math.max(0, v - .6) / .4;
    g.addColorStop(0, `rgba(255,${Math.round(110 + 120 * hot)},${Math.round(40 + 150 * hot)},${Math.min(1, v * 1.2)})`);
    g.addColorStop(.45, `rgba(255,79,18,${v * .8})`);
    g.addColorStop(1, 'rgba(255,79,18,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, rr * 1.9, 0, 6.2832); cx.fill();
  }
  cx.globalCompositeOperation = 'source-over';
}

export function initViz(canvas) {
  cv = canvas; cx = cv.getContext('2d');
  requestAnimationFrame(frame);
}
