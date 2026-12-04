// Ordonnanceur (même principe que SQZ) : un Worker réveille la boucle, qui calcule
// les 120 prochaines millisecondes et horodate chaque note, chaque CC et chaque
// impulsion d'horloge (24 PPQN). Gère les scènes, le mode song et l'automation
// des punch FX. En esclave, l'app suit l'horloge du KO II.

import { S, STEPS, VEL, SEQFX, lensOf } from './state.js';
import { send, MSG, panic, onMidiIn } from './midi.js';
import * as au from './audio.js';

const LOOKAHEAD_MS = 120, TICK_MS = 25, PPQN = 24, PULSES_PER_STEP = PPQN / 4;

export const transport = {
  playing: false, step: 0, nextTime: 0,
  scene: 0, nextScene: 0, songMode: false, songPos: 0, songRep: 0, started: false,
  outId: null, slaveBpm: null,
  onStep: null,     // (step, scene, songPos) appelé à l'instant où le pas sonne
  onEnd: null,
  print: null,      // impression dans le KO II : { scene, phase: 'arm' | 'count' | 'rec' }
  onPrint: null,
  onHit: null,      // (g, i, vel) à l'instant où un pad sonne    // (phase) appelé quand l'impression change d'étape
};
export const autoFx = new Set();   // punch FX lancés par l'automation (et non par la main)
export const heldFx = new Set();   // punch FX tenus à la main

const worker = new Worker(new URL('./clock-worker.js', import.meta.url));
worker.onmessage = () => tick();
worker.postMessage({ cmd: 'start', interval: TICK_MS });   // tourne en permanence (lecture et horloge continue)
export const stepMs = () => 60000 / S.bpm / 4;
const curPat = g => S.scenes[transport.scene].p[g];

function audible(g) { const solo = S.mix.some(m => m.solo), m = S.mix[g]; return !m.mute && (!solo || m.solo); }
// Pattern déjà imprimé dans le séquenceur du KO II : l'app n'envoie plus ses notes (le KO II les joue lui-même,
// et ses punch FX de séquenceur agissent dessus). Pendant le décompte d'une impression, rien n'est envoyé.
export const printKey = (g, p) => g + ':' + p;
const printMuted = g => transport.print?.phase === 'count' || transport.print?.phase === 'arm' || !!S.printed?.[printKey(g, curPat(g))];

// Joue un pad : moteur interne, KO II en MIDI, ou les deux.
export function trigger(g, i, vel, atMs, semi = 0, len = .9, force = false) {
  if (transport.onHit && audible(g)) at(atMs, () => transport.onHit(g, i, vel));   // animation de la façade
  if (S.engine === 'stems' && !force) return;   // en mode stems, ce sont les pistes enregistrées qui jouent
  if (S.engine !== 'midi' && S.engine !== 'stems') au.playPad(g, i, vel, au.perfToCtx(atMs), semi);
  if ((S.engine === 'midi' || S.engine === 'both') && transport.outId && audible(g) && !printMuted(g)) {
    const note = 36 + g * 12 + i, when = atMs + (S.offsetMs || 0);
    send(transport.outId, MSG.noteOn(S.ch, note, vel), when);
    send(transport.outId, MSG.noteOff(S.ch, note), when + stepMs() * len);
  }
}
export function sendXY(k, v, when) { if (transport.outId) send(transport.outId, MSG.cc(S.ch, k === 'x' ? 12 : 13, v), when); }

function at(ms, fn) { setTimeout(fn, Math.max(0, ms - performance.now())); }
function punchAuto(i, on, ms) {
  if (i >= 6) { at(ms, () => { if (on) au.setPunch(i, true); else if (!heldFx.has(i)) au.setPunch(i, false); transport.onFx?.(); }); return; }
  at(ms, () => {
    if (on) { autoFx.add(i); au.setPunch(i, true); }
    else if (autoFx.has(i)) { autoFx.delete(i); if (!heldFx.has(i)) au.setPunch(i, false); }
    transport.onFx?.();
  });
}

// Fin programmée : on arrête d'ordonnancer tout de suite, mais le Stop tombe pile à la fin de la dernière mesure.
function endAt(ms) {
  transport.playing = false; transport.endMs = ms;
  at(ms, () => { stop(true); transport.onEnd?.(); });
}
function barStart(atMs) {
  const t = transport;
  if (t.limit != null && t.started && --t.limit <= 0) { endAt(atMs); return false; }   // prise d'un nombre de mesures donné
  if (t.songMode && S.song.length) {
    if (t.started && ++t.songRep >= S.song[t.songPos].r) {
      t.songRep = 0; t.songPos++;
      if (t.songPos >= S.song.length) { if (S.loop) t.songPos = 0; else { endAt(atMs); return false; } }
    }
    t.scene = S.song[Math.min(t.songPos, S.song.length - 1)].s;
  } else t.scene = t.nextScene;
  const pr = t.print;
  if (pr) {
    t.scene = pr.scene;   // la scène imprimée reste en place pendant toute l'impression
    if (pr.phase === 'arm') pr.phase = 'count';
    else if (pr.phase === 'count') pr.phase = 'rec';
    else {
      const sc = S.scenes[pr.scene];
      S.printed = S.printed || {};
      for (let g = 0; g < 4; g++) if (audible(g) && S.pats[g][sc.p[g]].some(r => r.some(v => v))) S.printed[printKey(g, sc.p[g])] = true;
      pr.phase = 'done'; t.print = null;
    }
    const ph = pr.phase; at(atMs, () => t.onPrint?.(ph));
  }
  t.started = true;
  return true;
}

// Longueur d'une note en pas : celle du pas si elle est tirée, sinon le gate du groupe,
// toujours coupée juste avant la note suivante du même pad (sinon son note off couperait la nouvelle).
function noteLen(g, p, i, s, row) {
  const own = lensOf(g, p)[i][s], want = own > 0 ? own - .1 : (S.mix[g].gate ?? .9);
  let dist = STEPS; for (let k = 1; k <= STEPS; k++) if (row[(s + k) % STEPS]) { dist = k; break; }
  return Math.max(.1, Math.min(want, dist - .1));
}
// Effets de séquenceur actifs à ce pas : tenus à la main, ou écrits dans l'automation.
const seqOn = (fx, cf) => heldFx.has(fx) || cf === fx;
let rpt = null, bent = false;   // beat repeat : { from, k } ; pitch bend envoyé au KO II
const REPEAT_LEN = 4;            // 4 pas = une noire
function playStep(st, atMs) {
  const dur = stepMs(), t = atMs + (st % 2 ? dur * S.swing / 100 : 0);
  const sc = S.scenes[transport.scene], pf = sc.fx[(st + STEPS - 1) % STEPS], cf = sc.fx[st];
  // Beat repeat : on rejoue en boucle la noire qui précède le moment où l'effet s'active.
  if (seqOn(SEQFX.REPEAT, cf)) { if (!rpt) rpt = { from: (st + STEPS - REPEAT_LEN) % STEPS, k: 0 }; } else rpt = null;
  const src = rpt ? (rpt.from + (rpt.k++ % REPEAT_LEN)) % STEPS : st;
  const ratch = seqOn(SEQFX.RATCH, cf), pitch = seqOn(SEQFX.PITCH, cf), swap = seqOn(SEQFX.SWAP, cf);
  if (!pitch && bent && transport.outId) { send(transport.outId, MSG.pitchbend(S.ch, 8192), t); bent = false; }
  for (let g = 0; g < 4; g++) {
    const pat = S.pats[g][curPat(g)];
    for (let i = 0; i < 12; i++) {
      const v = pat[i][src]; if (!v) continue;
      const pad = swap ? Math.floor(Math.random() * 12) : i;
      const semi = pitch ? Math.round(Math.random() * 14 - 7) : 0;
      if (pitch && transport.outId && (S.engine === 'midi' || S.engine === 'both')) { send(transport.outId, MSG.pitchbend(S.ch, Math.max(0, Math.min(16383, 8192 + semi * 683))), t + (S.offsetMs || 0) - 1); bent = true; }
      if (ratch) { for (let r = 0; r < 3; r++) trigger(g, pad, VEL[v], t + r * dur / 3, semi, .3); }
      else trigger(g, pad, VEL[v], t, semi, noteLen(g, curPat(g), i, src, pat[i]));
    }
  }
  if (pf >= 0 && pf !== cf) punchAuto(pf, false, t);
  if (cf >= 0) punchAuto(cf, true, t);
  if (sc.x[st] >= 0) sendXY('x', sc.x[st], t);
  if (sc.y[st] >= 0) sendXY('y', sc.y[st], t);
  const { scene, songPos } = transport;
  at(t, () => transport.onStep?.(st, scene, songPos));
}

function advance(atMs) {
  if (transport.step === 0 && !barStart(atMs)) return false;
  playStep(transport.step, atMs);
  transport.step = (transport.step + 1) % STEPS;
  return true;
}

// Horloge continue : à l'arrêt, l'app continue d'envoyer l'horloge au tempo, pour que
// le KO II garde le bon tempo (punch FX calés) même avant le Start.
let idleNext = 0;
function idleClock(now) {
  if (!S.clockIdle || !S.clock || !transport.outId || S.clockMode !== 'master') { idleNext = 0; return; }
  if (!idleNext || idleNext < now - 200) idleNext = now + 10;
  const pulse = 60000 / S.bpm / PPQN;
  while (idleNext < now + LOOKAHEAD_MS) { send(transport.outId, MSG.clock, idleNext); idleNext += pulse; }
}
function tick() {
  const now = performance.now();
  if (!transport.playing || S.clockMode !== 'master') { if (!transport.playing) idleClock(now); return; }
  while (transport.playing && transport.nextTime < now + LOOKAHEAD_MS) {
    const atMs = transport.nextTime, dur = stepMs();
    if (S.clock && transport.outId) for (let k = 0; k < PULSES_PER_STEP; k++) send(transport.outId, MSG.clock, atMs + k * dur / PULSES_PER_STEP);
    if (!advance(atMs)) return;
    transport.nextTime += dur;
  }
}

function reset() { Object.assign(transport, { step: 0, songPos: 0, songRep: 0, started: false, endMs: 0 }); }

export function play() {
  if (transport.playing) return;
  au.initAudio(); au.applyMaster();
  transport.playing = true; reset();
  if (S.clockMode === 'slave') return;   // on attend le Start du KO II
  // Si l'horloge continue tourne, on démarre sur sa prochaine impulsion pour ne pas créer de saut.
  let start = performance.now() + 40;
  if (idleNext && idleNext > start - 40) start = Math.max(start, idleNext);
  idleNext = 0;
  if (S.clock && transport.outId) { send(transport.outId, MSG.spp(0), start - 2); send(transport.outId, MSG.start, start); }
  transport.nextTime = start;
  if (S.engine === 'stems') au.playStems(au.perfToCtx(start));
  transport.startMs = start;
  tick();
}

export function stop(ended = false) {
  const was = transport.playing || ended;
  transport.playing = false;
  if (transport.print) { transport.print = null; transport.onPrint?.('cancel'); }
  au.stopStems();
  if (S.clockMode === 'master') idleNext = transport.nextTime;   // l'horloge continue reprend sans trou
  if (transport.outId) { if (S.clockMode === 'master' && S.clock && was) send(transport.outId, MSG.stop); panic(transport.outId); }
  for (const i of autoFx) if (!heldFx.has(i)) au.setPunch(i, false);
  autoFx.clear();
  for (let i = 6; i < 10; i++) if (!heldFx.has(i)) au.setPunch(i, false);
  rpt = null; if (bent && transport.outId) { send(transport.outId, MSG.pitchbend(S.ch, 8192)); bent = false; }
  transport.onStep?.(-1, transport.scene, transport.songPos);
  transport.onHalt?.();
}

// Pas le plus proche de maintenant, pour l'enregistrement en direct.
let lastStepAt = 0, lastStep = 0;
export function markStep(st) { lastStep = st; lastStepAt = performance.now(); }
export function nearestStep() {
  const d = performance.now() - lastStepAt;
  return d > stepMs() / 2 ? (lastStep + 1) % STEPS : lastStep;
}

// ---------------------------------------------------------------- esclave
let pulses = 0, lastPulse = 0; const intervals = [];
export let clockInId = null;
export function setClockIn(id) { clockInId = id; }
onMidiIn((portId, data, ts) => {
  if (S.clockMode !== 'slave' || portId !== clockInId) return;
  const s = data[0];
  if (s === 0xfa || s === 0xfb) {
    if (s === 0xfa) { pulses = 0; reset(); }
    au.initAudio(); transport.playing = true;
  } else if (s === 0xfc) stop();
  else if (s === 0xf8) {
    if (lastPulse) {
      intervals.push(ts - lastPulse); if (intervals.length > 48) intervals.shift();
      transport.slaveBpm = 60000 / (intervals.reduce((a, b) => a + b, 0) / intervals.length * PPQN);
    }
    lastPulse = ts;
    if (!transport.playing) return;
    if (pulses % PULSES_PER_STEP === 0) advance(performance.now());
    pulses++;
  }
});
