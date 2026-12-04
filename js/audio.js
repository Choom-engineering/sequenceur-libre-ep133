// Moteur audio interne : sons de démo par groupe, tranche de mixeur par groupe
// (filtre, délai, réverb), punch FX sur le master, compresseur et limiteur.
// L'entrée USB du KO II (stéréo) peut aussi passer dans la chaîne master.

import { S } from './state.js';

export const audio = { ready: false, usb: false, monitor: false, sink: '' };
let ac, noise; const grp = []; const M = {};
export const punchOn = new Set();

const SND = ['crash', 'cow', 'zap', 'kick', 'kick2', 'snare', 'clap', 'hat', 'ohat', 'rim', 'tomL', 'tomH'];
const SNDFR = { crash: 'Crash', cow: 'Cloche', zap: 'Zap', kick: 'Kick', kick2: 'Kick 2', snare: 'Caisse', clap: 'Clap', hat: 'Charley', ohat: 'Ch. ouv.', rim: 'Rim', tomL: 'Tom bas', tomH: 'Tom haut' };
import { MODES } from './styles.js';
// Pads mélodiques (groupes C et D) : 1 à 7 = degrés du mode, 8 = octave, 9 / 0 / . / E = degrés au-dessus.
export const ORD = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 0, 2];
export function padSemi(i) {
  const d = ORD.indexOf(i), m = MODES[S.key?.mode] || MODES.aeolian;
  return (S.key?.root || 0) + m[d % 7] + 12 * Math.floor(d / 7);
}
const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export function padName(g, i) {
  if (g < 2) return SNDFR[SND[i]];
  const n = padSemi(i); return NN[n % 12] + ((g == 2 ? 2 : 4) + Math.floor(n / 12));
}

export function initAudio() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 2.2, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
  M.in = ac.createGain();
  M.rev = ac.createConvolver(); M.rev.buffer = ir; M.revOut = ac.createGain(); M.revOut.gain.value = .8; M.rev.connect(M.revOut).connect(M.in);
  M.dly = ac.createDelay(2); M.dlyFb = ac.createGain(); M.dlyFb.gain.value = .4; M.dly.connect(M.dlyFb).connect(M.dly); M.dly.connect(M.in);
  // punch FX
  M.pf = ac.createBiquadFilter(); M.pf.type = 'lowpass'; M.pf.frequency.value = 20000;
  M.crushDry = ac.createGain(); M.crushWet = ac.createGain(); M.crushWet.gain.value = 0; M.ws = ac.createWaveShaper();
  const cv = new Float32Array(4096); for (let i = 0; i < 4096; i++) cv[i] = Math.round((i / 2048 - 1) * 6) / 6; M.ws.curve = cv;
  M.gate = ac.createGain(); M.lfo = ac.createOscillator(); M.lfo.type = 'square'; M.lfoAmt = ac.createGain(); M.lfoAmt.gain.value = 0;
  M.lfo.connect(M.lfoAmt).connect(M.gate.gain); M.lfo.start();
  M.pEcho = ac.createGain(); M.pEcho.gain.value = 0; M.pDly = ac.createDelay(2); M.pFb = ac.createGain(); M.pFb.gain.value = .55; M.pDly.connect(M.pFb).connect(M.pDly);
  M.pVerb = ac.createGain(); M.pVerb.gain.value = 0;
  M.in.connect(M.pf); M.pf.connect(M.crushDry).connect(M.gate); M.pf.connect(M.ws).connect(M.crushWet).connect(M.gate);
  M.in.connect(M.pEcho).connect(M.pDly).connect(M.gate); M.in.connect(M.pVerb).connect(M.rev);
  // dynamique
  M.comp = ac.createDynamicsCompressor(); M.mk = ac.createGain();
  M.lim = ac.createDynamicsCompressor(); M.lim.knee.value = 0; M.lim.ratio.value = 20; M.lim.attack.value = .001; M.lim.release.value = .05;
  M.out = ac.createGain(); M.an = ac.createAnalyser(); M.an.fftSize = 1024;
  M.gate.connect(M.comp).connect(M.mk).connect(M.lim).connect(M.out).connect(M.an); M.out.connect(ac.destination);
  for (let i = 0; i < 4; i++) {
    const n = { in: ac.createGain(), f: ac.createBiquadFilter(), v: ac.createGain(), d: ac.createGain(), r: ac.createGain(), an: ac.createAnalyser() };
    n.an.fftSize = 512; n.in.connect(n.f).connect(n.v); n.v.connect(M.in); n.v.connect(n.d).connect(M.dly); n.v.connect(n.r).connect(M.rev); n.v.connect(n.an);
    grp[i] = n;
  }
  audio.ready = true; applyMix(); applyMaster();
}

// performance.now() (ms) → temps du contexte audio (s)
export const perfToCtx = ms => ac ? ac.currentTime + (ms - performance.now()) / 1000 : 0;

export function applyMix() {
  if (!ac) return; const solo = S.mix.some(m => m.solo), t = ac.currentTime;
  S.mix.forEach((m, i) => {
    const n = grp[i], on = !m.mute && (!solo || m.solo);
    n.v.gain.setTargetAtTime(on ? m.vol : 0, t, .01);
    n.f.frequency.setTargetAtTime(80 * Math.pow(250, m.cut), t, .02);
    n.d.gain.value = m.dly; n.r.gain.value = m.rev;
  });
}
export function applyMaster() {
  if (!ac) return; const m = S.master;
  M.comp.threshold.value = m.thr; M.comp.ratio.value = m.ratio; M.comp.attack.value = m.att / 1000; M.comp.release.value = m.rel / 1000;
  M.mk.gain.value = Math.pow(10, m.mk / 20); M.lim.threshold.value = m.ceil;
  M.dly.delayTime.value = 60 / S.bpm * .75; M.pDly.delayTime.value = 60 / S.bpm * .75; M.lfo.frequency.value = S.bpm / 60 * 4;
}

function env(g, t, a, dec, peak) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dec); }
function nz(t, dur, type, f, q, peak, dest) {
  const s = ac.createBufferSource(); s.buffer = noise; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1;
  const g = ac.createGain(); env(g, t, .001, dur, peak); s.connect(fl).connect(g).connect(dest); s.start(t); s.stop(t + dur + .05);
}
function osc(t, type, f0, f1, dur, peak, dest, sweep) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + (sweep || dur));
  const g = ac.createGain(); env(g, t, .002, dur, peak); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .05);
}
function drum(name, t, v, dest, k) {
  switch (name) {
    case 'kick': osc(t, 'sine', 150 * k, 42 * k, .45, v, dest, .12); break;
    case 'kick2': osc(t, 'sine', 110 * k, 38 * k, .7, v, dest, .2); osc(t, 'triangle', 800, 60, .03, v * .4, dest); break;
    case 'snare': osc(t, 'triangle', 190 * k, 150 * k, .12, v * .5, dest); nz(t, .2, 'highpass', 1500 * k, 1, v * .6, dest); break;
    case 'clap': [0, .012, .024].forEach(o => nz(t + o, .02, 'bandpass', 1200 * k, 2, v * .9, dest)); nz(t + .03, .2, 'bandpass', 1200 * k, 2, v * .6, dest); break;
    case 'hat': nz(t, .05, 'highpass', 7500, 1, v * .45, dest); break;
    case 'ohat': nz(t, .35, 'highpass', 7000, 1, v * .4, dest); break;
    case 'rim': osc(t, 'square', 820 * k, 0, .03, v * .3, dest); break;
    case 'tomL': osc(t, 'sine', 110 * k, 70 * k, .35, v * .8, dest); break;
    case 'tomH': osc(t, 'sine', 190 * k, 120 * k, .28, v * .8, dest); break;
    case 'cow': osc(t, 'square', 540 * k, 0, .25, v * .18, dest); osc(t, 'square', 800 * k, 0, .25, v * .18, dest); break;
    case 'crash': nz(t, 1.3, 'highpass', 5000, 1, v * .35, dest); break;
    case 'zap': osc(t, 'sawtooth', 1800 * k, 80, .15, v * .25, dest, .1); break;
  }
}
function synth(t, midi, v, dest, bass) {
  const o = ac.createOscillator(); o.type = bass ? 'sawtooth' : 'square'; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
  const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = bass ? 8 : 2;
  fl.frequency.setValueAtTime(bass ? 1800 : 3200, t); fl.frequency.exponentialRampToValueAtTime(bass ? 120 : 600, t + .25);
  const g = ac.createGain(); env(g, t, .004, bass ? .32 : .5, v * (bass ? .45 : .18)); o.connect(fl).connect(g).connect(dest); o.start(t); o.stop(t + .6);
}
// Joue un pad du moteur interne à l'instant t (temps du contexte audio).
export function playPad(g, i, vel, t, semi = 0) {
  if (!ac) return; const v = vel / 127, d = grp[g].in, k = Math.pow(2, semi / 12); t = Math.max(t, ac.currentTime);
  if (g == 0) drum(SND[i], t, v, d, k); else if (g == 1) drum(SND[i], t, v, d, 1.6 * k);
  else if (g == 2) synth(t, 36 + padSemi(i) + semi, v, d, 1); else synth(t, 60 + padSemi(i) + semi, v, d, 0);
}

export function setPunch(i, on) {
  if (on) punchOn.add(i); else punchOn.delete(i);
  // 6+ : effets de séquenceur, gérés par l'ordonnanceur
  if (!ac || i > 5) return; const t = ac.currentTime;
  const lp = punchOn.has(0), hp = punchOn.has(1);
  M.pf.type = hp ? 'highpass' : 'lowpass'; M.pf.frequency.cancelScheduledValues(t);
  M.pf.frequency.setTargetAtTime(lp ? 350 : hp ? 1800 : 20000, t, lp || hp ? .08 : .02); M.pf.Q.value = lp || hp ? 6 : .7;
  M.pEcho.gain.setTargetAtTime(punchOn.has(2) ? .8 : 0, t, .01);
  M.lfoAmt.gain.setTargetAtTime(punchOn.has(3) ? .5 : 0, t, .005); M.gate.gain.setTargetAtTime(punchOn.has(3) ? .5 : 1, t, .005);
  M.crushWet.gain.setTargetAtTime(punchOn.has(4) ? 1 : 0, t, .01); M.crushDry.gain.setTargetAtTime(punchOn.has(4) ? 0 : 1, t, .01);
  M.pVerb.gain.setTargetAtTime(punchOn.has(5) ? 1.2 : 0, t, .02);
}

// Niveaux crête 0–100 pour les vu-mètres, et réduction de gain du compresseur.
const peak = a => { const b = new Float32Array(a.fftSize); a.getFloatTimeDomainData(b); let p = 0; for (const x of b) p = Math.max(p, Math.abs(x)); return Math.min(100, p * 100); };
export function levels() {
  if (!ac) return null;
  return { groups: grp.map(n => peak(n.an)), out: peak(M.an), gr: Math.min(100, -M.comp.reduction * 4) };
}

// Entrée audio USB (le KO II) vers la chaîne master.
// Anti-larsen : l'entrée arrive coupée (écoute désactivée). On l'écoute seulement
// quand la sortie de l'ordinateur n'est PAS le KO II, sinon la boucle se ferme :
// KO II → app → sortie USB du KO II → KO II → app…
const KO = /ep-?133|ep–133|k\.?o\.? ?ii/i;
let usbSrc = null, usbStream = null;
export const isKo = label => KO.test(label || '');
export async function usbInput(deviceId) {
  initAudio();
  if (usbStream) usbStream.getTracks().forEach(t => t.stop());
  if (usbSrc) usbSrc.disconnect();
  usbStream = await navigator.mediaDevices.getUserMedia({ audio: {
    deviceId: deviceId ? { exact: deviceId } : undefined,
    echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 } });
  if (!M.usb) { M.usb = ac.createGain(); M.usb.connect(M.in); }
  M.usb.gain.value = 0; audio.monitor = false;
  usbSrc = ac.createMediaStreamSource(usbStream); usbSrc.connect(M.usb);
  audio.usb = true;
  return usbStream.getAudioTracks()[0]?.label || '';
}
export function setMonitor(on) {
  if (!M.usb) return false;
  audio.monitor = !!on;
  M.usb.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .01);
  return audio.monitor;
}
// Choix de la sortie audio de l'app (Chrome 110+ : AudioContext.setSinkId).
export const canPickOutput = () => typeof (window.AudioContext && AudioContext.prototype.setSinkId) === 'function';
export async function setOutput(id) { initAudio(); if (ac.setSinkId) await ac.setSinkId(id || ''); audio.sink = id || ''; }
export async function audioDevices() {
  const l = await navigator.mediaDevices.enumerateDevices();
  return { inputs: l.filter(d => d.kind === 'audioinput'), outputs: l.filter(d => d.kind === 'audiooutput') };
}

// ---------------------------------------------------------------- enregistrement
// Un AudioWorklet « tap » recopie le signal d'un nœud, bloc par bloc, sans le modifier.
let tapReady = null;
function loadTap() {
  if (!tapReady) {
    const code = `class Tap extends AudioWorkletProcessor{constructor(){super();this.on=true;this.port.onmessage=e=>{this.on=false;this.port.postMessage('done')}}
process(i){if(!this.on)return true;const c=i[0];if(c&&c.length){this.port.postMessage([c[0].slice(0),(c[1]||c[0]).slice(0)])}else{const z=new Float32Array(128);this.port.postMessage([z,z])}return true}}
registerProcessor('tap',Tap);`;
    tapReady = ac.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
  }
  return tapReady;
}
// Source à enregistrer : 'mix' (sortie master), 'usb' (entrée du KO II, avant écoute), ou 'g0'…'g3' (groupe interne, avant effets).
function sourceNode(src) {
  if (src === 'mix') return M.out;
  if (src === 'usb') return usbSrc;
  return grp[+src.slice(1)].in;
}
export async function startRecording(src) {
  initAudio(); await loadTap();
  const node = sourceNode(src);
  if (!node) throw new Error(src === 'usb' ? 'no-usb' : 'no-source');
  const tap = new AudioWorkletNode(ac, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
  const sink = ac.createGain(); sink.gain.value = 0;
  const L = [], R = []; let frames = 0;
  let flushed = null;
  tap.port.onmessage = e => { if (e.data === 'done') { flushed?.(); return; } L.push(e.data[0]); R.push(e.data[1]); frames += e.data[0].length; };
  node.connect(tap); tap.connect(sink).connect(ac.destination);
  const startedAt = ac.currentTime;
  return {
    startedAt,
    // Arrêt : on attend que tous les blocs déjà envoyés par le worklet soient arrivés.
    async stop() {
      await new Promise(r => { flushed = r; tap.port.postMessage('stop'); setTimeout(r, 2000); });
      try { node.disconnect(tap); } catch (e) {} tap.disconnect(); sink.disconnect();
      const buf = ac.createBuffer(2, Math.max(1, frames), ac.sampleRate);
      const l = buf.getChannelData(0), r = buf.getChannelData(1); let o = 0;
      for (let k = 0; k < L.length; k++) { l.set(L[k], o); r.set(R[k], o); o += L[k].length; }
      return buf;
    },
  };
}
// WAV 16 bits stéréo
export function toWav(buf) {
  const n = buf.length, sr = buf.sampleRate, data = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); data.setUint32(16, 16, true);
  data.setUint16(20, 1, true); data.setUint16(22, 2, true); data.setUint32(24, sr, true); data.setUint32(28, sr * 4, true);
  data.setUint16(32, 4, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * 4, true);
  const l = buf.getChannelData(0), r = buf.getChannelData(1);
  for (let i = 0, o = 44; i < n; i++, o += 4) {
    data.setInt16(o, Math.max(-1, Math.min(1, l[i])) * 32767, true);
    data.setInt16(o + 2, Math.max(-1, Math.min(1, r[i])) * 32767, true);
  }
  return new Blob([data], { type: 'audio/wav' });
}

// ---------------------------------------------------------------- stems
// Quatre pistes enregistrées (une par groupe) rejouées dans les tranches A à D :
// filtre, délai, réverb, mute/solo et la chaîne master s'appliquent au son du KO II.
export const stems = { bufs: [null, null, null, null], loop: false, trim: 0, len: 0 };
let stemSrc = [];
export const hasStems = () => stems.bufs.some(Boolean);
export function playStems(atCtx) {
  stopStems(); if (!ac) return;
  stemSrc = stems.bufs.map((b, g) => {
    if (!b) return null;
    const s = ac.createBufferSource(); s.buffer = b; s.loop = stems.loop;
    if (stems.loop) { s.loopStart = stems.trim; s.loopEnd = Math.min(b.duration, stems.trim + stems.len); }
    s.connect(grp[g].in); s.start(Math.max(atCtx, ac.currentTime), Math.min(stems.trim, b.duration - .01));
    return s;
  });
}
export function stopStems() { for (const s of stemSrc) if (s) try { s.stop(); s.disconnect(); } catch (e) {} stemSrc = []; }
export const ctxTime = () => ac ? ac.currentTime : 0;
