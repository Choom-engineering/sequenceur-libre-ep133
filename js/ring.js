// Le ring vu de dessus. Une mesure = un tour : un temps par côté, un pas tous les quarts de côté, en partant du coin en haut à gauche.
// Quatre cordes, une par groupe (A dehors, D dedans) ; un nœud par pas joué, d'autant plus gros que la frappe est forte.
// Une corde vibre quand son groupe sonne. Au centre, les douze pads du KO II, sur le tapis.
import { S, GROUPS, PADPOS } from './state.js';
import { transport as T } from './scheduler.js';
import { stepMs } from './scheduler.js';
import { punchOn } from './audio.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let box, cv, cx, L = 0, G = 0, raf = 0, last = 0, tilt = 0, lap = 0, seen = -1, col = {};
const pluck = Array.from({ length: 4 }, () => [0, 0, 0, 0]);   // amplitude par groupe et par côté
const kick = Array.from({ length: 4 }, () => new Float32Array(16));
let pows = [];

export function setGroup(g) { G = g; wake(); }
export function hit(g, i, vel) {
  const s = T.playing ? Math.max(0, now()) : 0;
  pluck[g][s >> 2] = Math.min(1.4, pluck[g][s >> 2] + vel / 110); kick[g][s] = 1;
  if (g === G) pows.push({ i, t: 0, v: vel / 127, r: Math.random() * 6 });
  if (pows.length > 14) pows.shift();
  wake();
}
const now = () => (+document.getElementById('dStep').textContent || 0) - 1;
const half = g => L / 2 - 30 - g * L * .039;
/** Un point du tour : u en pas (0 à 16), h la demi-largeur du carré, d un écart vers l'extérieur. */
function pt(u, h, d = 0) {
  u = ((u % 16) + 16) % 16; const side = u / 4 | 0, k = (u / 4 - side) * 2 - 1, c = L / 2, o = h + d;
  return side === 0 ? [c + k * h, c - o] : side === 1 ? [c + o, c + k * h] : side === 2 ? [c - k * h, c + o] : [c - o, c - k * h];
}
function colours() {
  const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim(), n = document.documentElement.classList.contains('noir');
  col = { i: v('--i'), p: v('--p'), b: v('--b'), m: v('--m'), k: v(n ? '--cn' : '--c'), f: v('--f') };
}
function draw(dt) {
  const sc = T.playing ? T.scene : T.nextScene, cur = T.playing ? now() : -1; let busy = false;
  cx.clearRect(0, 0, L, L);
  // les quatre poteaux
  const h0 = half(0), h3 = half(3);
  for (let c = 0; c < 4; c++) {
    const a = pt(c * 4, h0 + 9), b = pt(c * 4, h3 - 9), on = cur >= 0 && cur >> 2 === c;
    cx.strokeStyle = on ? col.k : col.i; cx.lineWidth = 9; cx.lineCap = 'butt';
    cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.stroke();
  }
  // les cordes : tendues d'un poteau à l'autre, elles vibrent
  const t = performance.now() / 1000;
  for (let g = 0; g < 4; g++) {
    const h = half(g), me = g === G;
    cx.strokeStyle = me ? col.k : col.i; cx.lineWidth = me ? 4 : 1.5;
    for (let side = 0; side < 4; side++) {
      const A = calm.matches ? 0 : pluck[g][side] * L * .011; pluck[g][side] *= Math.exp(-dt * 5); if (pluck[g][side] > .02) busy = true;
      cx.beginPath();
      for (let k = 0; k <= 32; k++) { const u = k / 32, d = A * Math.sin(Math.PI * u) * Math.sin(t * 55 + g) + A * .4 * Math.sin(3 * Math.PI * u) * Math.sin(t * 83); cx.lineTo(...pt(side * 4 + Math.min(3.9999, u * 4), h, d)); }
      cx.stroke();
    }
  }
  // les nœuds : ce que chaque groupe joue
  for (let g = 0; g < 4; g++) {
    const pat = S.pats[g][S.scenes[sc].p[g]], h = half(g), me = g === G;
    for (let s = 0; s < 16; s++) {
      let v = 0; for (const r of pat) v = Math.max(v, r[s]);
      kick[g][s] *= Math.exp(-dt * 7); const e = kick[g][s]; if (e > .02) busy = true;
      const [x, y] = pt(s, h);
      if (!v) { if (me) { cx.fillStyle = col.b; cx.strokeStyle = col.k; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, y, 3.5, 0, 7); cx.fill(); cx.stroke(); } continue; }
      const r = L / 560 * ([0, 4, 6, 8][v] * (1 + e * .7));
      cx.beginPath(); cx.arc(x, y, r, 0, 7);
      cx.fillStyle = me || e > .3 ? col.k : col.i; cx.fill(); if (me) { cx.lineWidth = 1.5; cx.strokeStyle = col.i; cx.stroke(); }
    }
  }
  // les noms des cordes, entre deux pas
  cx.font = `500 14px ${col.f}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (let g = 0; g < 4; g++) { const [x, y] = pt(2.5, half(g)); cx.fillStyle = col.b; cx.fillRect(x - 10, y - 9, 20, 18); cx.fillStyle = g === G ? col.k : col.i; if (g === G) { cx.fillRect(x - 10, y - 9, 20, 18); cx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--kt') || '#000'; } cx.fillText(GROUPS[g], x, y + 1); }
  // les numéros des temps, au coin
  for (let c = 0; c < 4; c++) { const [x, y] = pt(c * 4, h0 + 21); cx.fillStyle = cur >= 0 && cur >> 2 === c ? col.k : col.m; cx.fillText(c + 1, x, y + 1); }
  // celui qui tourne autour du ring : la position
  if (T.playing && cur >= 0) {
    if (cur !== seen) { seen = cur; lap = 0; } else lap = Math.min(1, lap + dt * 1000 / stepMs());
    const u = cur + (calm.matches ? 0 : lap); busy = true;
    const [a, b] = [pt(u, h0, 9), pt(u, h3, -9)];
    cx.strokeStyle = col.i; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.stroke();
    cx.fillStyle = col.k; cx.strokeStyle = col.i; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(...pt(u, h0, 13), 8, 0, 7); cx.fill(); cx.stroke();
  } else seen = -1;
  // les coups portés sur le tapis
  const H = matHalf(), pw = H * 2 / 3, ph = H * 2 / 4;
  pows = pows.filter(q => (q.t += dt * 4.5) < 1);
  for (const q of pows) {
    busy = true; const n = PADPOS.indexOf(q.i), x = L / 2 - H + (n % 3 + .5) * pw, y = L / 2 - H + ((n / 3 | 0) + .5) * ph;
    const R = ph * (.42 + .5 * Math.sqrt(q.t)) * (.6 + q.v * .6), rays = 9; cx.beginPath();
    for (let k = 0; k <= rays * 2; k++) { const a = q.r + k * Math.PI / rays, r = k % 2 ? R * (.55 + q.t * .3) : R * (k % 4 ? 1 : 1.25); cx.lineTo(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r); }
    cx.closePath(); cx.lineWidth = 5 * (1 - q.t) + .5; cx.strokeStyle = col.k; cx.stroke();
  }
  // un punch FX tenu : le ring penche
  const w = calm.matches ? 0 : punchOn.size ? -3.2 : 0; tilt += (w - tilt) * Math.min(1, dt * 16);
  if (Math.abs(tilt) < .01 && !w) tilt = 0; else busy = true;
  box.style.transform = tilt ? `rotate(${(tilt + (punchOn.size ? Math.sin(t * 40) * .5 : 0)).toFixed(2)}deg)` : '';
  return busy;
}
const matHalf = () => half(3) - L * .04;
function loop(n) { raf = 0; const dt = Math.min(.05, (n - last) / 1000); last = n; if (draw(dt) || T.playing || punchOn.size) raf = requestAnimationFrame(loop); }
export function wake() { if (!raf && L) { last = performance.now(); raf = requestAnimationFrame(loop); } }

export function initRing(onRope) {
  box = document.getElementById('ring'); cv = document.getElementById('ropes'); cx = cv.getContext('2d');
  const size = () => {
    L = box.clientWidth; if (!L) return; const d = Math.min(2, devicePixelRatio || 1);
    cv.width = cv.height = L * d; cx.setTransform(d, 0, 0, d, 0, 0); box.style.setProperty('--mat', (L / 2 - matHalf()) + 'px'); wake();
  };
  colours(); new ResizeObserver(size).observe(box); size();
  addEventListener('ce-peau', () => { colours(); wake(); }); document.fonts?.ready.then(wake);
  // tout changement de l'interface (pas posé, scène, projet, punch FX) redessine le ring
  for (const id of ['grid', 'punch', 'pads']) new MutationObserver(wake).observe(document.getElementById(id), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  const at = e => {
    const r = box.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, h = Math.max(Math.abs(x), Math.abs(y));
    let g = -1; for (let k = 0; k < 4; k++) if (Math.abs(h - half(k)) <= L * .0195 + (k ? 0 : 8)) g = k; if (g < 0) return null;
    const side = Math.abs(y) >= Math.abs(x) ? (y < 0 ? 0 : 2) : (x > 0 ? 1 : 3), k = [x, y, -x, -y][side] / half(g);
    return { g, s: Math.round(side * 4 + (k + 1) * 2) % 16 };
  };
  box.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.pad')) return; const a = at(e); if (a) onRope(a.g, a.s); });
  box.addEventListener('pointermove', e => { box.style.cursor = at(e) ? 'pointer' : ''; });
}
