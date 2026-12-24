// Interface : pads, grille, scènes, song, mixeur, punch FX, MIDI et MIDI Learn.

import { S, save, replace, demo, blankPattern, blankLens, lensOf, GATES, STEPS, GROUPS, GROUP_DESC, LABELS, ROWS, PADPOS, FX } from './state.js';
import { midi, startMidi, onMidiIn, describe, matchPort } from './midi.js';
import * as au from './audio.js';
import { transport as T, play, stop, trigger, sendXY, printKey, nearestStep, markStep, autoFx, heldFx, setClockIn } from './scheduler.js';
import { initRing, setGroup, hit as vizHit } from './ring.js';
import { initKnobs } from './knob.js';
import { initI18n } from './i18n.js';
import { generate, styleList } from './generator.js';
import { MODES } from './styles.js';
import { learn, bind, unbind, findMappings, mappings } from './learn.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KO_HINTS = ['EP-133', 'EP–133', 'K.O. II', 'KO II', 'EP133'];
let G = 0, pad = 3, rec = false, clip = null;
const msg = t => $('dMsg').textContent = t;
let toastT; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2200); }
const curPat = g => S.scenes[T.scene].p[g];
const editScene = () => T.playing ? T.scene : T.nextScene;

// ---------------------------------------------------------------- rendu
function drawGroups() {
  $('groups').innerHTML = GROUPS.map((g, i) => `<button class="${i == G ? 'on' : ''}" data-g="${i}" title="${GROUP_DESC[i]}">${g}</button>`).join('');
  $('pats').innerHTML = Array.from({ length: 8 }, (_, i) => `<button class="${i == curPat(G) ? 'on' : ''}" data-p="${i}" aria-label="Pattern ${i + 1}">${i + 1}</button>`).join('');
  $('pads').innerHTML = PADPOS.map(i => `<div class="pad ${i == pad ? 'sel' : ''}" role="button" tabindex="0" data-i="${i}"><b>${LABELS[i]}</b><small>${au.padName(G, i)}</small></div>`).join('');
  setGroup(G);
}
function drawGrid(cur = -1) {
  const P = curPat(G), pat = S.pats[G][P], sc = S.scenes[T.scene];
  $('gridTitle').textContent = `Groupe ${GROUPS[G]} · ${GROUP_DESC[G]} · pattern ${P + 1} · scène ${T.scene + 1}` + (S.printed?.[printKey(G, P)] ? ' · imprimé dans le KO II' : '');
  let h = '';
  const lens = lensOf(G, P);
  for (const i of ROWS) {
    h += `<div class="lab ${i == pad ? 'sel' : ''}" data-i="${i}">${LABELS[i]} ${au.padName(G, i)}</div>`;
    // pas couverts par une note tirée (« queue »), jusqu'à la note suivante
    const tail = Array(STEPS).fill(false);
    for (let s = 0; s < STEPS; s++) if (pat[i][s] && lens[i][s] > 1) for (let k = 1; k < lens[i][s] && s + k < STEPS && !pat[i][s + k]; k++) tail[s + k] = true;
    for (let s = 0; s < STEPS; s++) h += `<button class="st ${pat[i][s] ? 'v' + pat[i][s] : ''} ${pat[i][s] && lens[i][s] > 1 ? 'long' : ''} ${tail[s] ? 'tail' : ''} ${s == cur ? 'now' : ''}" data-r="${i}" data-s="${s}" aria-label="Pad ${LABELS[i]} pas ${s + 1}"></button>`;
  }
  h += `<div class="lab">Punch FX</div>`;
  for (let s = 0; s < STEPS; s++) { const f = sc.fx[s]; h += `<button class="st fx ${f >= 0 ? 'v2' : ''} ${s == cur ? 'now' : ''}" data-fx="${s}" title="${f >= 0 ? FX[f].d : ''}" aria-label="Punch FX pas ${s + 1}">${f >= 0 ? f + 1 : ''}</button>`; }
  for (const k of ['x', 'y']) {
    h += `<div class="lab">KO ${k.toUpperCase()}</div>`;
    for (let s = 0; s < STEPS; s++) { const v = sc[k][s]; h += `<button class="st fx ${v >= 0 ? 'v1' : ''} ${s == cur ? 'now' : ''}" data-${k}="${s}" title="${v >= 0 ? v : ''}" aria-label="CC ${k} pas ${s + 1}">${v >= 0 ? Math.round(v / 13) : ''}</button>`; }
  }
  $('grid').innerHTML = h;
}
function drawScenes() {
  const cur = editScene(); drawPrint();
  $('scenes').innerHTML = S.scenes.map((s, i) => `<button class="${i == cur ? 'on' : ''}" data-sc="${i}">${i + 1}</button>`).join('');
  const s = S.scenes[cur];
  $('sceneEd').innerHTML = GROUPS.map((g, i) => `<label class="f">${g} <select data-sp="${i}">${Array.from({ length: 8 }, (_, k) => `<option value="${k}" ${k == s.p[i] ? 'selected' : ''}>${k + 1}</option>`).join('')}</select></label>`).join('');
}
function drawSong(cur = -1) {
  $('song').innerHTML = S.song.map((r, i) => `<li class="${i == cur ? 'now' : ''}"><span class="n">${String(i + 1).padStart(2, '0')}</span>
    <select data-rs="${i}" aria-label="Scène">${S.scenes.map((_, k) => `<option value="${k}" ${k == r.s ? 'selected' : ''}>Scène ${k + 1}</option>`).join('')}</select>
    <label class="f">× <input type="number" min="1" max="99" value="${r.r}" data-rr="${i}" style="width:70px"></label>
    <button data-up="${i}" aria-label="Monter">↑</button><button data-del="${i}" aria-label="Supprimer">✕</button></li>`).join('') || '<li class="hint">Song vide. Ajoute une ligne.</li>';
  $('loopSong').checked = !!S.loop;
}
const UNITS = { thr: ' dB', ratio: ':1', att: ' ms', rel: ' ms', mk: ' dB', ceil: ' dB' };
function drawMix() {
  const m = S.master, sl = (lab, k, min, max, step) => `<label>${lab} <span id="v${k}">${m[k]}${UNITS[k]}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${m[k]}" data-ms="${k}" data-learn="ms:${k}"></label>`;
  $('mix').innerHTML = S.mix.map((c, i) => `<div class="strip"><h3>${GROUPS[i]} <small>${GROUP_DESC[i]}</small></h3>
     <div class="meter"><i id="gm${i}"></i></div>
     ${[['Volume', 'vol'], ['Filtre', 'cut'], ['Délai', 'dly'], ['Réverb', 'rev']].map(([l, k]) => `<label>${l}<input type="range" min="0" max="1" step=".01" value="${c[k]}" data-mx="${i}" data-k="${k}" data-learn="mix:${i}:${k}"></label>`).join('')}
     <label>Gate (pas)<select data-gate="${i}">${GATES.map(([v, l]) => `<option value="${v}" ${Math.abs((c.gate ?? .9) - v) < .01 ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
     <div class="ms"><button class="${c.mute ? 'on' : ''}" data-mute="${i}" data-learn="mute:${i}">Mute</button><button class="${c.solo ? 'on' : ''}" data-solo="${i}" data-learn="solo:${i}">Solo</button></div></div>`).join('') +
    `<div class="strip m master"><h3>Master</h3>
     ${sl('Seuil comp.', 'thr', -50, 0, 1)}${sl('Ratio', 'ratio', 1, 20, .5)}${sl('Attaque', 'att', 1, 100, 1)}${sl('Relâche', 'rel', 20, 1000, 10)}${sl('Gain', 'mk', 0, 18, .5)}${sl('Plafond limiteur', 'ceil', -12, 0, .5)}
     <label class="full">Réduction de gain (comp.)<div class="meter"><i id="grc"></i></div></label>
     <label class="full">Sortie<div class="meter"><i id="mout"></i></div></label></div>`;
}
function drawPunch() {
  $('punch').innerHTML = FX.map((f, i) => `<div class="pk ${au.punchOn.has(i) ? 'on' : ''} ${f.seq ? 'seq' : ''}" role="button" tabindex="0" data-pk="${i}" data-learn="pk:${i}" title="${f.d} · touche ${f.k}${f.seq ? ' · effet de séquenceur' : ''}"><b>${f.d}</b><small>${f.k}</small></div>`).join('');
}
const refreshPunch = () => document.querySelectorAll('.pk').forEach((b, j) => b.classList.toggle('on', au.punchOn.has(j)));
function drawMaps() {
  const l = mappings(S);
  $('maps').innerHTML = l.length ? l.map((m, i) => `<li>${esc(m.label)} ← CC ${m.cc} · canal ${m.ch}${m.port ? ' · ' + esc(m.port) : ''}<button data-unmap="${i}">Retirer</button></li>`).join('') : '<li class="hint">Aucune liaison. Clique « MIDI Learn », puis un réglage, puis tourne un potard.</li>';
}
function drawAll() {
  drawGroups(); drawGrid(); drawScenes(); drawSong(); drawMix(); drawPunch(); drawMaps(); drawPrint();
  $('bpm').value = S.bpm; $('swing').value = S.swing; $('dBpm').textContent = S.bpm; $('ch').value = S.ch; $('clock').checked = S.clock; $('clockIdle').checked = S.clockIdle !== false; $('koWrite').checked = !!S.koWrite;
  $('clockMode').value = S.clockMode; $('engine').value = S.engine; $('offset').value = S.offsetMs || 0;
}
function flash(g, i) { if (g != G) return; const el = document.querySelector(`.pad[data-i="${i}"]`); if (el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 110); } }

// ---------------------------------------------------------------- transport
T.onStep = (st, scene, songPos) => {
  if (st < 0) { $('dStep').textContent = '--'; $('play').classList.remove('on'); $('play').textContent = 'Lecture'; drawGrid(); return; }
  markStep(st);
  if (!$('play').classList.contains('on')) { $('play').classList.add('on'); $('play').textContent = 'Stop'; }
  $('dStep').textContent = String(st + 1).padStart(2, '0'); $('dScene').textContent = scene + 1;
  $('dSong').textContent = T.songMode && S.song.length ? String(songPos + 1).padStart(2, '0') : '--';
  if (S.clockMode === 'slave' && T.slaveBpm) $('dBpm').textContent = T.slaveBpm.toFixed(1);
  if (st == 0) { drawGrid(st); drawScenes(); drawGroups(); if (T.songMode) drawSong(songPos); }
  else {
    document.querySelectorAll('.st.now').forEach(e => e.classList.remove('now'));
    document.querySelectorAll(`.st[data-s="${st}"],.st[data-fx="${st}"],.st[data-x="${st}"],.st[data-y="${st}"]`).forEach(e => e.classList.add('now'));
  }
  const pat = S.pats[G][S.scenes[scene].p[G]]; pat.forEach((r, i) => { if (r[st]) flash(G, i); });
};
T.onFx = refreshPunch;
T.onEnd = () => msg('Fin du song.');
function toggle() {
  if (T.playing) { stop(); return; }
  play(); $('play').classList.add('on'); $('play').textContent = 'Stop';
  if (S.clockMode === 'slave') msg('En attente du Play du KO II (horloge esclave, réglage 102 sur le KO II).');
  else if (T.outId && S.clock) msg((T.songMode ? 'Lecture du song' : 'Lecture') + ' : Start envoyé au KO II. S\'il ne démarre pas, règle son horloge sur 101 (SHIFT + SYSTEM).');
  else msg(T.songMode ? 'Lecture du song.' : 'Lecture de la scène en boucle.');
}

function meters() {
  requestAnimationFrame(meters);
  const l = au.levels(); if (!l) return;
  l.groups.forEach((v, i) => { const e = $('gm' + i); if (e) e.style.width = v + '%'; });
  const o = $('mout'); if (o) o.style.width = l.out + '%';
  const r = $('grc'); if (r) r.style.width = l.gr + '%';
}

// ---------------------------------------------------------------- pads, punch
function hitPad(i) {
  au.initAudio(); pad = i; trigger(G, i, 100, performance.now() + 5); flash(G, i);
  if (rec && T.playing) { S.pats[G][curPat(G)][i][nearestStep()] = 2; save(); }
  drawGrid(); document.querySelectorAll('.pad').forEach(p => p.classList.toggle('sel', +p.dataset.i == pad));
}
function pkDown(i) { au.initAudio(); heldFx.add(i); au.setPunch(i, true); refreshPunch(); if (rec && T.playing) { S.scenes[T.scene].fx[nearestStep()] = i; save(); } }
function pkUp(i) { heldFx.delete(i); if (!autoFx.has(i)) au.setPunch(i, false); refreshPunch(); }
function setXY(k, v) { sendXY(k, v); const el = $('cc' + k); if (el) el.value = v; if (rec && T.playing) { S.scenes[T.scene][k][nearestStep()] = v; save(); } }

// ---------------------------------------------------------------- MIDI
function fillPorts() {
  const o = midi.outputs.filter(p => p.state !== 'disconnected'), i = midi.inputs.filter(p => p.state !== 'disconnected');
  $('midiOut').innerHTML = '<option value="">Sortie MIDI</option>' + o.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  $('midiIn').innerHTML = '<option value="">Entrée MIDI</option>' + i.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  const byName = (l, n) => n && l.find(p => p.name === n)?.id;
  T.outId = byName(o, S.outName) || matchPort(o, KO_HINTS) || null;
  const inId = byName(i, S.inName) || matchPort(i, KO_HINTS) || null;
  $('midiOut').value = T.outId || ''; $('midiIn').value = inId || ''; setClockIn(inId); inPort = inId;
  msg(midi.error || (o.length ? `MIDI prêt : ${o.length} sortie(s). ${T.outId ? 'KO II trouvé.' : 'Choisis la sortie du KO II.'}` : 'Aucun appareil MIDI. Branche le KO II en USB.'));
}
let inPort = null;
midi.onchange(fillPorts);
async function connectMidi() {
  const ok = await startMidi(); fillPorts();
  if (ok) { $('midiBtn').classList.add('on'); if (T.outId && S.engine === 'int') { S.engine = 'midi'; $('engine').value = 'midi'; save(); } }
}
const portName = id => midi.inputs.find(p => p.id === id)?.name || '';
onMidiIn((portId, data) => {
  const [s, a, b] = data; if (s >= 0xf8) return;
  $('dIn').textContent = $('dInVis').textContent = 'MIDI reçu : ' + describe(data);
  const type = s & 0xf0, ch = (s & 15) + 1;
  if (type === 0xb0) {
    if (learn.on && learn.target) {
      bind(S, portName(portId), ch, a, learn.target, learn.targetLabel); save(); drawMaps();
      toast(`${learn.targetLabel} ← CC ${a}`); learn.target = null; document.querySelectorAll('[data-learn].target').forEach(e => e.classList.remove('target')); return;
    }
    for (const m of findMappings(S, portName(portId), ch, a)) applyTarget(m.target, b);
    return;
  }
  if (portId !== inPort) return;
  if (type === 0x90 && b > 0 && a >= 36 && a <= 83) {
    const g = Math.floor((a - 36) / 12), i = (a - 36) % 12;
    // Pattern imprimé (ou impression en cours) : les notes qui reviennent du séquenceur du KO II
    // ne doivent pas se réécrire dans la grille de l'app.
    const own = T.print || S.printed?.[printKey(g, curPat(g))];
    if (own) { flash(g, i); vizHit(g, i, b); return; }
    if (S.koWrite && g != G) { G = g; pad = i; drawGroups(); drawGrid(); }   // la vue suit le groupe joué sur le KO II
    flash(g, i); vizHit(g, i, b);
    if (T.playing && (rec || S.koWrite)) { S.pats[g][curPat(g)][i][nearestStep()] = b > 110 ? 3 : 2; save(); if (g == G) drawGrid(); }
  }
});
function applyTarget(t, v) {
  const [k, a, b] = t.split(':'), n = v / 127;
  if (k === 'bpm') { S.bpm = Math.round(60 + n * 120); $('bpm').value = S.bpm; $('dBpm').textContent = S.bpm; au.applyMaster(); }
  else if (k === 'mix') { S.mix[a][b] = n; au.applyMix(); const e = document.querySelector(`[data-mx="${a}"][data-k="${b}"]`); if (e) e.value = n; }
  else if (k === 'ms') { const e = document.querySelector(`[data-ms="${a}"]`); if (!e) return; const val = +e.min + n * (+e.max - +e.min); S.master[a] = Math.round(val / +e.step) * +e.step; e.value = S.master[a]; $('v' + a).textContent = S.master[a] + UNITS[a]; au.applyMaster(); }
  else if (k === 'mute' || k === 'solo') { S.mix[a][k] = v > 63; au.applyMix(); drawMix(); }
  else if (k === 'pk') { v > 63 ? (heldFx.has(+a) || pkDown(+a)) : pkUp(+a); }
  else if (k === 'cc') setXY(a, v);
  save();
}

// ---------------------------------------------------------------- événements
document.addEventListener('click', e => {
  if (learn.on) {
    const l = e.target.closest('[data-learn]');
    if (l) {
      e.preventDefault(); e.stopPropagation();
      document.querySelectorAll('[data-learn].target').forEach(x => x.classList.remove('target')); l.classList.add('target');
      learn.target = l.dataset.learn; learn.targetLabel = labelOf(l.dataset.learn); msg(`Tourne un potard pour : ${learn.targetLabel}`); return;
    }
  }
  const b = e.target.closest('[data-g],[data-p],[data-r],[data-fx],[data-x],[data-y],[data-sc],[data-up],[data-del],[data-mute],[data-solo],[data-unmap],.lab[data-i]'); if (!b) return;
  const d = b.dataset;
  if (d.g != null) { G = +d.g; drawGroups(); drawGrid(); }
  else if (d.p != null) { S.scenes[editScene()].p[G] = +d.p; save(); drawGroups(); drawGrid(); drawScenes(); }
  else if (d.r != null) {
    if (dragDone) { dragDone = false; return; }
    const c = S.pats[G][curPat(G)][d.r], s = +d.s;
    if (!c[s]) lensOf(G, curPat(G))[d.r][s] = 0; c[s] = c[s] ? 0 : e.shiftKey ? 3 : e.altKey ? 1 : 2; pad = +d.r; save(); drawGrid(); drawGroups(); }
  else if (d.fx != null) { const a = S.scenes[T.scene].fx, s = +d.fx; a[s] = a[s] >= FX.length - 1 ? -1 : a[s] + 1; save(); drawGrid(); }
  else if (d.x != null || d.y != null) { const k = d.x != null ? 'x' : 'y', s = +(d.x ?? d.y), a = S.scenes[T.scene][k]; a[s] = a[s] < 0 ? +$('cc' + k).value : -1; save(); drawGrid(); }
  else if (d.sc != null) { T.nextScene = +d.sc; if (!T.playing) { T.scene = T.nextScene; drawGrid(); drawGroups(); } drawScenes(); msg(T.playing ? `Scène ${T.nextScene + 1} en attente (fin de mesure).` : `Scène ${T.nextScene + 1}.`); }
  else if (d.up != null) { const i = +d.up; if (i > 0) { [S.song[i - 1], S.song[i]] = [S.song[i], S.song[i - 1]]; save(); drawSong(); } }
  else if (d.del != null) { S.song.splice(+d.del, 1); save(); drawSong(); }
  else if (d.mute != null) { S.mix[d.mute].mute = !S.mix[d.mute].mute; save(); au.applyMix(); drawMix(); }
  else if (d.solo != null) { S.mix[d.solo].solo = !S.mix[d.solo].solo; save(); au.applyMix(); drawMix(); }
  else if (d.unmap != null) { unbind(S, +d.unmap); save(); drawMaps(); }
  else if (d.i != null) { pad = +d.i; drawGrid(); drawGroups(); }
}, true);
function labelOf(t) {
  const [k, a, b] = t.split(':');
  if (k === 'bpm') return 'Tempo';
  if (k === 'mix') return `${GROUPS[a]} ${{ vol: 'volume', cut: 'filtre', dly: 'délai', rev: 'réverb' }[b]}`;
  if (k === 'ms') return `Master ${{ thr: 'seuil', ratio: 'ratio', att: 'attaque', rel: 'relâche', mk: 'gain', ceil: 'plafond' }[a]}`;
  if (k === 'mute' || k === 'solo') return `${GROUPS[a]} ${k}`;
  if (k === 'pk') return `Punch ${FX[a].n}`;
  return `KO II effet ${a.toUpperCase()}`;
}
document.addEventListener('pointerdown', e => { if (learn.on && e.target.closest('[data-learn]')) e.preventDefault(); }, true);
$('pads').addEventListener('pointerdown', e => { const p = e.target.closest('.pad'); if (p && !learn.on) hitPad(+p.dataset.i); });
$('pads').addEventListener('keydown', e => { const p = e.target.closest('.pad'); if (p && (e.key == 'Enter' || e.key == ' ')) { e.preventDefault(); hitPad(+p.dataset.i); } });
$('punch').addEventListener('pointerdown', e => { const p = e.target.closest('.pk'); if (p && !learn.on) { try { p.setPointerCapture(e.pointerId); } catch (_) {} pkDown(+p.dataset.pk); } });
for (const ev of ['pointerup', 'pointercancel']) $('punch').addEventListener(ev, e => { const p = e.target.closest('.pk'); if (p && heldFx.has(+p.dataset.pk)) pkUp(+p.dataset.pk); });
document.addEventListener('input', e => { const k = e.target.id == 'ccx' ? 'x' : e.target.id == 'ccy' ? 'y' : null; if (k) setXY(k, +e.target.value); });
document.addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea')) return;
  const n = FX.findIndex(f => f.k === e.key);
  if (n >= 0 && !e.repeat) pkDown(n);
  else if (e.code == 'Space' && !e.target.closest('button,.pad,.pk')) { e.preventDefault(); toggle(); }
});
document.addEventListener('keyup', e => { const n = FX.findIndex(f => f.k === e.key); if (n >= 0) pkUp(n); });
$('mix').addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.mx != null) { S.mix[d.mx][d.k] = +e.target.value; au.applyMix(); }
  else if (d.ms) { S.master[d.ms] = +e.target.value; $('v' + d.ms).textContent = e.target.value + UNITS[d.ms]; au.applyMaster(); }
  save();
});
$('mix').addEventListener('change', e => { const g = e.target.dataset.gate; if (g != null) { S.mix[g].gate = +e.target.value; save(); } });
$('sceneEd').addEventListener('change', e => { const i = e.target.dataset.sp; if (i == null) return; S.scenes[editScene()].p[i] = +e.target.value; save(); drawGroups(); drawGrid(); });
$('song').addEventListener('change', e => { const d = e.target.dataset; if (d.rs != null) S.song[d.rs].s = +e.target.value; if (d.rr != null) S.song[d.rr].r = Math.max(1, Math.min(99, +e.target.value || 1)); save(); });
$('addRow').onclick = () => { S.song.push({ s: editScene(), r: 1 }); save(); drawSong(); };
$('koWrite').onchange = e => { S.koWrite = e.target.checked; save(); msg(S.koWrite ? 'Les pads joués sur le KO II s\'écrivent dans la grille pendant la lecture.' : 'Pads du KO II : affichage seulement (Rec pour enregistrer).'); };
$('loopSong').onchange = e => { S.loop = e.target.checked; save(); };
$('play').onclick = toggle;
$('rec').onclick = () => { rec = !rec; $('rec').classList.toggle('on', rec); msg(rec ? 'Enregistrement : joue les pads, les punch FX ou les curseurs X/Y.' : 'Enregistrement arrêté.'); };
$('mode').onclick = () => { T.songMode = !T.songMode; $('mode').textContent = 'Mode : ' + (T.songMode ? 'Song' : 'Pattern'); $('mode').classList.toggle('on', T.songMode); if (!T.songMode) { $('dSong').textContent = '--'; drawSong(); } };
$('bpm').onchange = e => { S.bpm = Math.max(40, Math.min(240, +e.target.value || 96)); $('dBpm').textContent = S.bpm; au.applyMaster(); save(); };
$('swing').onchange = e => { S.swing = Math.max(0, Math.min(60, +e.target.value || 0)); save(); };
$('engine').onchange = e => {
  if (e.target.value === 'stems' && !au.hasStems()) { e.target.value = S.engine; msg('Pas encore de stems : clique « Capturer les stems ».'); return; }
  if (T.playing) stop();
  S.engine = e.target.value; save(); mixHint();
};
function mixHint() {
  $('mixHint').textContent = S.engine === 'midi'
    ? 'Le son du KO II arrive en une seule piste stéréo : filtre, délai et réverb des groupes A à D ne s\'appliquent qu\'au moteur interne ou aux stems. Capture les stems pour les avoir sur le KO II.'
    : '';
}
$('ch').innerHTML = Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
$('ch').onchange = e => { S.ch = +e.target.value; save(); };
$('clock').onchange = e => { S.clock = e.target.checked; save(); };
$('clockIdle').onchange = e => { S.clockIdle = e.target.checked; save(); };
$('offset').onchange = e => { S.offsetMs = +e.target.value || 0; save(); };
$('clockMode').onchange = e => { if (T.playing) stop(); S.clockMode = e.target.value; save(); msg(S.clockMode === 'slave' ? 'Esclave : règle le KO II sur horloge en sortie (102) et choisis son entrée MIDI.' : 'Maître : règle le KO II sur horloge en entrée (101).'); };
$('midiBtn').onclick = connectMidi;
$('midiOut').onchange = e => { T.outId = e.target.value || null; S.outName = midi.outputs.find(p => p.id === T.outId)?.name || ''; save(); };
$('midiIn').onchange = e => { inPort = e.target.value || null; setClockIn(inPort); S.inName = portName(inPort); save(); };
$('learnBtn').onclick = () => {
  learn.on = !learn.on; learn.target = null; document.body.classList.toggle('learning', learn.on); $('learnBtn').classList.toggle('on', learn.on);
  if (learn.on && !midi.ready) connectMidi();
  msg(learn.on ? 'MIDI Learn : clique un réglage (cadre pointillé), puis tourne un potard.' : 'MIDI Learn terminé.');
};
// ---------------------------------------------------------------- audio USB (anti-larsen)
function outIsKo() { const o = $('audioOut'); const t = o.options[o.selectedIndex]?.text || ''; return au.isKo(t) || (!au.audio.sink && au.isKo(defaultOutLabel)); }
let defaultOutLabel = '';
function audioWarn() {
  const w = $('audioWarn');
  w.textContent = outIsKo() ? 'La sortie audio est le KO II : écoute de l\'entrée bloquée pour éviter le larsen.' : '';
  $('monBtn').textContent = 'Écouter l\'entrée : ' + (au.audio.monitor ? 'oui' : 'non');
  $('monBtn').classList.toggle('on', au.audio.monitor);
}
const HP = /casque|headphone|écouteur|ecouteur|airpods|buds|headset/i;
async function fillAudio() {
  const { inputs, outputs } = await au.audioDevices();
  const prevIn = $('audioIn').value, prevOut = $('audioOut').value;
  $('audioIn').innerHTML = inputs.map(d => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Entrée')}</option>`).join('');
  const ko = inputs.find(d => au.isKo(d.label));
  $('audioIn').value = inputs.some(d => d.deviceId === prevIn) ? prevIn : ko ? ko.deviceId : $('audioIn').value;
  $('audioIn').hidden = false; $('monBtn').hidden = false;
  defaultOutLabel = (outputs.find(d => d.deviceId === 'default') || {}).label || '';
  if (au.canPickOutput()) {
    // « default » et « communications » sont des alias : on garde une entrée « système » et les vraies sorties.
    const real = outputs.filter(d => d.deviceId !== 'default' && d.deviceId !== 'communications');
    $('audioOut').innerHTML = `<option value="">Sortie système${defaultOutLabel ? ' (' + esc(defaultOutLabel.replace(/^(Default|Par défaut) - /i, '')) + ')' : ''}</option>` +
      real.map(d => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Sortie')}${HP.test(d.label) ? '' : ''}</option>`).join('');
    if (real.some(d => d.deviceId === prevOut)) $('audioOut').value = prevOut;
    else if (au.audio.sink && !real.some(d => d.deviceId === au.audio.sink)) { $('audioOut').value = ''; await au.setOutput(''); }   // sortie débranchée
    else $('audioOut').value = au.audio.sink || '';
    if (!au.audio.sink && au.isKo(defaultOutLabel)) { const other = real.find(d => !au.isKo(d.label)); if (other) { $('audioOut').value = other.deviceId; await au.setOutput(other.deviceId); } }
    $('outWrap').hidden = false; $('hpBtn').hidden = false;
  }
  if (outIsKo() && au.audio.monitor) au.setMonitor(false);
  audioWarn();
}
// Casque branché ou débranché : la liste se met à jour toute seule.
navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (au.audio.usb) fillAudio(); });
// Mode casque : choisit le casque de l'ordinateur (prise jack, Bluetooth, AirPods…).
$('hpBtn').onclick = async () => {
  if (!au.audio.usb) { msg('Clique d\'abord « Entrée audio USB » pour autoriser l\'audio.'); return; }
  const { outputs } = await au.audioDevices();
  const hp = outputs.find(d => d.deviceId !== 'default' && d.deviceId !== 'communications' && HP.test(d.label));
  if (hp) { await au.setOutput(hp.deviceId); $('audioOut').value = hp.deviceId; msg(`Mode casque : sortie « ${hp.label} ».`); }
  else {
    // Sur Mac, le casque jack apparaît souvent sous le nom « Haut-parleurs MacBook » / « Built-in Output » : la sortie système le suit.
    await au.setOutput(''); $('audioOut').value = '';
    msg('Aucun casque nommé trouvé : sortie système choisie. Branche le casque, il sera pris automatiquement (sur Mac, la prise jack passe par la sortie intégrée).');
  }
  audioWarn();
};
$('usbBtn').onclick = async () => {
  try {
    const label = await au.usbInput($('audioIn').value || undefined); await fillAudio();
    $('usbBtn').classList.add('on');
    msg(`Entrée « ${label} » branchée, écoute coupée. Choisis une sortie qui n'est pas le KO II, puis « Écouter l'entrée ».`);
  } catch (e) { msg('Entrée audio refusée ou indisponible. Autorise le micro et choisis le KO II comme entrée.'); }
};
$('audioIn').onchange = async e => { try { await au.usbInput(e.target.value); audioWarn(); } catch (_) { msg('Impossible d\'ouvrir cette entrée.'); } };
$('audioOut').onchange = async e => { try { await au.setOutput(e.target.value); } catch (_) { msg('Sortie audio indisponible.'); } if (outIsKo() && au.audio.monitor) au.setMonitor(false); audioWarn(); };
$('monBtn').onclick = () => {
  if (!au.audio.monitor && outIsKo()) { msg('Sortie audio = KO II : choisis le casque ou les haut-parleurs de l\'ordinateur avant d\'écouter l\'entrée.'); audioWarn(); return; }
  au.setMonitor(!au.audio.monitor); audioWarn();
  if (au.audio.monitor) msg('Écoute active. Sur le KO II, garde le réglage 510 (sampler seulement) et non 511.');
};
// Garde-fou : sortie saturée en continu pendant l'écoute = larsen probable, on coupe.
let hot = 0;
setInterval(() => {
  if (!au.audio.monitor) { hot = 0; return; }
  const l = au.levels(); hot = l && l.out > 97 ? hot + 1 : 0;
  if (hot >= 8) { au.setMonitor(false); audioWarn(); msg('Larsen détecté : écoute de l\'entrée coupée. Vérifie que la sortie audio n\'est pas le KO II et que le KO II est en 510.'); hot = 0; }
}, 100);
$('clr').onclick = () => { S.pats[G][curPat(G)] = blankPattern(); S.lens[G + ':' + curPat(G)] = blankLens(); save(); drawGrid(); };
$('copy').onclick = () => { clip = JSON.stringify({ p: S.pats[G][curPat(G)], l: lensOf(G, curPat(G)) }); toast('Pattern copié.'); };
$('paste').onclick = () => { if (clip) { const c = JSON.parse(clip); S.pats[G][curPat(G)] = c.p || c; S.lens[G + ':' + curPat(G)] = c.l || blankLens(); save(); drawGrid(); toast('Pattern collé.'); } };
// Tirer une note : appuyer sur un pas allumé et glisser vers la droite. Revenir sur le pas de départ rend le gate du groupe.
let drag = null, dragDone = false;
$('grid').addEventListener('pointerdown', e => {
  const b = e.target.closest('.st[data-r]'); if (!b || e.shiftKey || e.altKey || learn.on) return;
  const r = +b.dataset.r, s = +b.dataset.s; if (!S.pats[G][curPat(G)][r][s]) return;
  drag = { r, s, len: lensOf(G, curPat(G))[r][s], moved: false };
});
$('grid').addEventListener('pointermove', e => {
  if (!drag) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.st[data-r]'); if (!el || +el.dataset.r !== drag.r) return;
  const s2 = +el.dataset.s; if (s2 < drag.s) return;
  const len = s2 === drag.s ? 0 : s2 - drag.s + 1;
  if (len !== lensOf(G, curPat(G))[drag.r][drag.s] || drag.moved) { drag.moved = drag.moved || s2 !== drag.s; lensOf(G, curPat(G))[drag.r][drag.s] = len; drawGrid(); }
});
window.addEventListener('pointerup', () => { if (drag) { if (drag.moved) { dragDone = true; save(); setTimeout(() => dragDone = false, 0); } drag = null; } });
// Impression dans le KO II : une mesure de décompte (rien n'est envoyé, le temps de passer le KO II en REC),
// une mesure jouée (le KO II l'enregistre), puis l'app cesse d'envoyer les notes de ces patterns.
$('printBtn').onclick = () => {
  if (T.print) { T.print = null; msg('Impression annulée.'); drawPrint(); return; }
  if (!T.outId || !(S.engine === 'midi' || S.engine === 'both')) { msg("Pour imprimer : active le MIDI, choisis la sortie KO II et le son « KO II (MIDI) » ou « Les deux »."); return; }
  T.print = { scene: editScene(), phase: 'arm' };
  if (!T.playing) play();
  msg('Prépare le KO II : appuie sur REC pendant la mesure de décompte.'); drawPrint();
};
$('unprint').onclick = () => {
  const sc = S.scenes[editScene()];
  for (let g = 0; g < 4; g++) delete S.printed?.[printKey(g, sc.p[g])];
  save(); drawGrid(); drawPrint(); msg("L'app rejoue les notes de cette scène.");
};
function drawPrint() {
  const sc = S.scenes[editScene()], n = [0, 1, 2, 3].filter(g => S.printed?.[printKey(g, sc.p[g])]).length;
  $('printBtn').textContent = T.print ? 'Annuler' : 'Imprimer dans le KO II';
  $('printBtn').classList.toggle('on', !!T.print);
  $('unprint').hidden = !n;
}
T.onPrint = ph => {
  if (ph === 'cancel') msg('Impression annulée.');
  else if (ph === 'count') msg('Décompte : mets le KO II en REC maintenant.');
  else if (ph === 'rec') msg('Impression : le KO II enregistre cette mesure.');
  else { save(); msg("Imprimé ! Le KO II joue ces patterns, tu peux couper REC et utiliser 1 . 0 et ENTER."); drawGrid(); }
  drawPrint();
};
$('clrFx').onclick = () => { const s = S.scenes[T.scene]; s.fx.fill(-1); s.x.fill(-1); s.y.fill(-1); save(); drawGrid(); };
$('exp').onclick = () => {
  const j = JSON.stringify(S); $('json').value = j;
  navigator.clipboard?.writeText(j).then(() => toast('Projet copié.'), () => {});
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = 'projet-ko2.json'; a.click(); } catch (e) {}
};
$('imp').onclick = () => { try { const n = JSON.parse($('json').value); if (!n.pats || !n.scenes) throw 0; replace(n); drawAll(); au.applyMix(); au.applyMaster(); toast('Projet importé.'); } catch (e) { toast('JSON invalide.'); } };
// Par un lien : la page autour (Chew-Z) met dans une adresse ce que rend get(), et rend à set() ce qu'une adresse contient. Le morceau voyage ; les réglages MIDI,
// les affectations et ce qui est imprimé dans le KO II restent chez chacun. Un lien vient d'un inconnu : champs connus, nombres bornés, rien d'autre.
{
  const nb = (x, a, b, d) => typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, x)) : d, ent = (x, a, b, d) => Math.round(nb(x, a, b, d)), ob = x => x && typeof x === 'object' ? x : {}, li = (x, n, f) => Array.from({ length: n }, (_, i) => f(Array.isArray(x) ? x[i] : undefined, i));
  const grille = (x, max) => li(x, 12, r => li(r, STEPS, v => nb(v, 0, max, 0))), CH = ['bpm', 'swing', 'pats', 'scenes', 'song', 'loop', 'lens', 'mix', 'master', 'key', 'style', 'keysKind'];
  window.__cePreset = {
    get: () => ({ n: '', d: Object.fromEntries(CH.filter(k => S[k] !== undefined).map(k => [k, S[k]])) }),
    set: ({ d }) => {
      if (!Array.isArray(d.pats) || !Array.isArray(d.scenes)) return false;
      const m = ob(d.master), lens = {}; for (let g = 0; g < 4; g++) for (let p = 0; p < 8; p++) if (ob(d.lens)[g + ':' + p]) lens[g + ':' + p] = grille(d.lens[g + ':' + p], 16);
      replace({ ...S, bpm: nb(d.bpm, 40, 240, 96), swing: nb(d.swing, 0, 60, 0), pats: li(d.pats, 4, g => li(g, 8, p => grille(p, 3).map(r => r.map(Math.round)))),
        scenes: li(d.scenes, 8, s => ({ p: li(ob(s).p, 4, x => ent(x, 0, 7, 0)), fx: li(ob(s).fx, STEPS, x => ent(x, -1, FX.length - 1, -1)), x: li(ob(s).x, STEPS, x => nb(x, -1, 127, -1)), y: li(ob(s).y, STEPS, x => nb(x, -1, 127, -1)) })),
        song: (Array.isArray(d.song) ? d.song : []).slice(0, 64).map(r => ({ s: ent(ob(r).s, 0, 7, 0), r: ent(ob(r).r, 1, 64, 1) })), loop: d.loop === true, lens, printed: {},
        mix: li(d.mix, 4, c => ({ gate: nb(ob(c).gate, .05, 16, .9), vol: nb(ob(c).vol, 0, 1, .8), mute: ob(c).mute === true, solo: ob(c).solo === true, cut: nb(ob(c).cut, 0, 1, 1), dly: nb(ob(c).dly, 0, 1, 0), rev: nb(ob(c).rev, 0, 1, 0) })),
        master: { thr: nb(m.thr, -60, 0, -18), ratio: nb(m.ratio, 1, 20, 4), att: nb(m.att, 0, 200, 10), rel: nb(m.rel, 10, 1000, 150), mk: nb(m.mk, 0, 12, 3), ceil: nb(m.ceil, -12, 0, -1) },
        key: { root: ent(ob(d.key).root, 0, 11, 0), mode: Object.hasOwn(MODES, ob(d.key).mode) ? d.key.mode : 'aeolian' }, style: styleList().some(s => s.k === d.style) ? d.style : '', keysKind: ['pad', 'stab', 'arp'].includes(d.keysKind) ? d.keysKind : 'pad' });
      $('genStyle').value = S.style || 'detroit'; drawAll(); au.applyMix(); au.applyMaster(); return true;
    },
  };
}
$('reset').onclick = () => { replace(demo()); drawAll(); au.applyMix(); au.applyMaster(); toast('Projet démo rechargé.'); };

// ---------------------------------------------------------------- enregistrement, stems
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
const wait = ms => new Promise(r => setTimeout(r, ms));
let busy = false;
function addTake(name, buf) {
  const url = URL.createObjectURL(au.toWav(buf)), li = document.createElement('li');
  const a = document.createElement('a'); a.href = url; a.download = name; a.textContent = '' + name;
  const info = document.createElement('span'); info.textContent = `${buf.duration.toFixed(1)} s`;
  li.append(a, info); $('takes').prepend(li);
}
function trimBuf(buf, fromSec, lenSec) {
  const sr = buf.sampleRate, a = Math.max(0, Math.round(fromSec * sr)), n = Math.max(1, Math.min(buf.length - a, Math.round(lenSec * sr)));
  const ctx = new OfflineAudioContext(2, n, sr), out = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(a, a + n));
  return out;
}
// Une prise : enregistre `src`, lance la lecture depuis le début, s'arrête à la fin (song, ou N mesures), garde 1,5 s de queue.
async function take(src) {
  const rec = await au.startRecording(src);
  const finite = T.songMode && S.song.length && !S.loop;
  T.limit = finite ? null : Math.max(1, +$('bars').value || 4);
  const done = new Promise(r => { T.onHalt = r; });
  toggle();
  firstStepCtx = au.perfToCtx(T.startMs);   // instant du 1er pas, en temps audio
  await done; T.onHalt = null; T.limit = null;
  const endedEarly = !T.endMs;
  await wait(1500);
  const buf = await rec.stop();
  const startSec = Math.max(0, startFromRec(rec));
  const lenSec = (T.endMs ? (T.endMs - T.startMs) : (performance.now() - 1500 - T.startMs)) / 1000;
  return { buf, startSec, lenSec, endedEarly };
}
// Décalage du premier pas dans l'enregistrement : on le mémorise au départ de la lecture.
let firstStepCtx = 0;
const startFromRec = rec => firstStepCtx - rec.startedAt;
const masterOnly = () => { if (S.clockMode === 'slave') { msg('Enregistrement : passe l\'horloge en « maître ».'); return false; } return true; };
$('bounceBtn').onclick = async () => {
  if (busy || !masterOnly()) return; if (T.playing) stop();
  busy = true; $('bounceBtn').classList.add('on'); msg('Enregistrement du mix…');
  try {
    const r = await take('mix');
    addTake(`choom133-mix-${stamp()}.wav`, trimBuf(r.buf, r.startSec, r.lenSec + 1.5));
    msg(r.endedEarly ? 'Mix enregistré (arrêté à la main).' : 'Mix enregistré : clique le lien pour le télécharger.');
  } catch (e) { msg('Enregistrement impossible : ' + (e.message || e)); }
  busy = false; $('bounceBtn').classList.remove('on');
};
function groupUsed(g) {
  const scenes = T.songMode && S.song.length ? [...new Set(S.song.map(r => r.s))] : [T.nextScene];
  return scenes.some(sc => S.pats[g][S.scenes[sc].p[g]].some(row => row.some(Boolean)));
}
$('stemsBtn').onclick = async () => {
  if (busy || !masterOnly()) return; if (T.playing) stop();
  let engine = S.engine === 'stems' ? (au.audio.usb ? 'midi' : 'int') : S.engine;
  const fromKo = engine !== 'int';
  if (fromKo && (!au.audio.usb || !T.outId)) { msg('Pour capturer le KO II : active le MIDI et clique « Entrée audio USB » (KO II en entrée).'); return; }
  busy = true; $('stemsBtn').classList.add('on');
  const prevEngine = S.engine, prevSolo = S.mix.map(m => m.solo), prevMon = au.audio.monitor;
  S.engine = engine === 'both' ? 'midi' : engine;
  const lat = fromKo ? (+$('lat').value || 0) / 1000 : 0, bufs = [null, null, null, null]; let len = 0;
  try {
    for (let g = 0; g < 4; g++) {
      if (!groupUsed(g)) continue;
      S.mix.forEach((m, i) => m.solo = i === g); au.applyMix();
      msg(`Stems : passe ${g + 1}/4, groupe ${GROUPS[g]}…`);
      const r = await take(fromKo ? 'usb' : 'g' + g);
      if (r.endedEarly) throw new Error('arrêt manuel');
      len = r.lenSec;
      bufs[g] = trimBuf(r.buf, r.startSec + lat, r.lenSec + 1.5);
      addTake(`choom133-stem-${GROUPS[g]}-${stamp()}.wav`, bufs[g]);
      await wait(300);
    }
    Object.assign(au.stems, { bufs, loop: !(T.songMode && S.song.length && !S.loop), trim: 0, len });
    S.engine = 'stems'; $('engine').value = 'stems';
    msg('Stems prêts : le son « Stems » les rejoue dans les tranches A à D. Règle filtre, délai, réverb, puis enregistre le mix.');
  } catch (e) {
    S.engine = prevEngine; $('engine').value = prevEngine;
    msg('Capture des stems interrompue' + (e.message ? ' : ' + e.message : '.'));
  }
  S.mix.forEach((m, i) => m.solo = prevSolo[i]); au.applyMix(); drawMix(); mixHint(); save();
  if (prevMon) au.setMonitor(true);
  busy = false; $('stemsBtn').classList.remove('on');
};

// ---------------------------------------------------------------- générateur
$('genStyle').innerHTML = styleList().map(s => `<option value="${s.k}">${esc(s.label)}</option>`).join('');
$('genStyle').value = S.style || 'detroit';
let genUndo = null;
function afterGen(label) {
  if (T.playing) stop();
  T.scene = T.nextScene = 0; save(); drawAll(); au.applyMaster(); au.applyMix();
  if (!T.songMode) $('mode').click();
  msg(label);
}
$('genBtn').onclick = () => { genUndo = JSON.stringify(S); S.printed = {}; afterGen(generate(S, $('genStyle').value, null, { autoFx: $('genFx').checked })); };
document.querySelectorAll('[data-reroll]').forEach(b => b.onclick = () => {
  if (!S.style) { msg('Génère d\'abord un morceau.'); return; }
  genUndo = JSON.stringify(S); for (const k in S.printed || {}) if (k.startsWith(b.dataset.reroll + ':')) delete S.printed[k]; generate(S, S.style, +b.dataset.reroll); save(); drawAll(); msg(`Groupe ${GROUPS[+b.dataset.reroll]} relancé.`);
});
$('undoGen').onclick = () => { if (!genUndo) return; replace(JSON.parse(genUndo)); genUndo = null; drawAll(); au.applyMaster(); au.applyMix(); msg('Projet précédent rétabli.'); };

// ---------------------------------------------------------------- le ring, les pages
// Toucher une corde pose ou retire le pad en main à ce pas, dans ce groupe : le groupe passe en main.
function onRope(g, s) {
  if (g !== G) { G = g; drawGroups(); }
  const c = S.pats[G][curPat(G)][pad]; if (!c[s]) lensOf(G, curPat(G))[pad][s] = 0;
  c[s] = c[s] ? 0 : 2; save(); drawGrid();
}
function pickPage(p) {
  if (!$('p-' + p)) p = 'song';
  document.querySelectorAll('.page').forEach(e => e.hidden = e.id !== 'p-' + p);
  document.querySelectorAll('[data-page]').forEach(e => e.classList.toggle('on', e.dataset.page === p));
  try { localStorage.setItem('ko2.page', p); } catch (e) {}
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b) pickPage(b.dataset.page); });
{ let p = 'song'; try { p = localStorage.getItem('ko2.page') || p; } catch (e) {} pickPage(p); }

T.scene = T.nextScene = 0;
drawAll(); mixHint(); meters(); initRing(onRope); T.onHit = vizHit; initKnobs(); initI18n();
