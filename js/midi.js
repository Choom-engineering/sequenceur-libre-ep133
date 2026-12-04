// Web MIDI : accès, ports, branchement à chaud, envoi horodaté.
// Tout envoi passe par send(portId, data, when) où when est en millisecondes
// dans l'horloge de performance.now(), comme l'attend MIDIOutput.send.

const listeners = new Set();
let access = null;
let error = '';

export const midi = {
  get ready() { return !!access; },
  get error() { return error; },
  permission: 'unknown',   // granted | prompt | denied | unknown (état Chrome du droit « midi »)
  outputs: [],
  inputs: [],
  onchange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

function refresh() {
  midi.outputs = access ? [...access.outputs.values()].map(p => ({ id: p.id, name: p.name, manufacturer: p.manufacturer, state: p.state })) : [];
  midi.inputs = access ? [...access.inputs.values()].map(p => ({ id: p.id, name: p.name, manufacturer: p.manufacturer, state: p.state, connection: p.connection })) : [];
  for (const fn of listeners) fn();
}

// État du droit MIDI, sans rien demander.
export async function midiPermission() {
  try { midi.permission = (await navigator.permissions.query({ name: 'midi', sysex: false })).state; }
  catch (e) { midi.permission = 'unknown'; }
  return midi.permission;
}

export async function startMidi() {
  if (access) return true;
  if (!navigator.requestMIDIAccess) {
    error = 'Ce navigateur ne gère pas Web MIDI. Utilise Chrome, Edge ou Firefox.';
    refresh();
    return false;
  }
  try {
    access = await navigator.requestMIDIAccess({ sysex: false });
    access.onstatechange = () => { bindInputs(); refresh(); };
    bindInputs();
    error = '';
  } catch (e) {
    await midiPermission();
    error = midi.permission === 'denied'
      ? 'MIDI bloqué pour ce site : clique sur l\'icône à gauche de l\'adresse, autorise « Appareils MIDI », puis recharge.'
      : 'Accès MIDI refusé : ' + (e.message || e);
  }
  await midiPermission();
  refresh();
  return !!access;
}

// Messages entrants : chaque abonné reçoit (portId, data, timeStamp).
const inputHandlers = new Set();
export function onMidiIn(fn) { inputHandlers.add(fn); return () => inputHandlers.delete(fn); }
// Compteur de messages par entrée (tous types, horloge comprise) : sert au diagnostic.
export const inputCounts = {};
function bindInputs() {
  for (const input of access.inputs.values()) {
    if (input.state === 'disconnected') continue;
    input.onmidimessage = e => {
      inputCounts[input.id] = (inputCounts[input.id] || 0) + 1;
      for (const fn of inputHandlers) fn(input.id, e.data, e.timeStamp);
    };
    // Ouvre le port explicitement : certains systèmes ne livrent rien tant qu'il n'est pas ouvert.
    if (input.connection !== 'open' && input.open) input.open().catch(() => {});
  }
}

// Journal des messages envoyés (hors horloge), pour voir ce qui part vraiment.
export const sentLog = [];
const sentListeners = new Set();
export function onSent(fn) { sentListeners.add(fn); return () => sentListeners.delete(fn); }
function logSent(portId, data, when) {
  if (data[0] >= 0xf8) return;
  sentLog.push({ portId, data: [...data], when });
  if (sentLog.length > 200) sentLog.shift();
  for (const fn of sentListeners) fn();
}

export function send(portId, data, when) {
  if (!access || !portId) return false;
  logSent(portId, data, when);
  const out = access.outputs.get(portId);
  if (!out || out.state !== 'connected') return false;
  try {
    const now = performance.now();
    out.send(data, when && when > now ? when : now);
    return true;
  } catch (e) {
    return false;
  }
}

// Coupe tout sur un port : All Notes Off sur les 16 canaux.
export function panic(portId) {
  for (let ch = 0; ch < 16; ch++) send(portId, [0xb0 | ch, 123, 0]);
}

// Trouve le port qui correspond à une fiche par ses indices de nom.
export function matchPort(list, hints) {
  if (!hints?.length) return null;
  const lower = hints.map(h => h.toLowerCase());
  const hit = list.find(p => p.state !== 'disconnected' && lower.some(h => (p.name || '').toLowerCase().includes(h)));
  return hit ? hit.id : null;
}

export const MSG = {
  noteOn: (ch, note, vel) => [0x90 | (ch - 1), note & 127, vel & 127],
  noteOff: (ch, note) => [0x80 | (ch - 1), note & 127, 0],
  cc: (ch, cc, value) => [0xb0 | (ch - 1), cc & 127, value & 127],
  pc: (ch, program) => [0xc0 | (ch - 1), program & 127],
  pitchbend: (ch, value14) => [0xe0 | (ch - 1), value14 & 127, (value14 >> 7) & 127],
  clock: [0xf8], start: [0xfa], cont: [0xfb], stop: [0xfc],
  spp: beats16 => [0xf2, beats16 & 127, (beats16 >> 7) & 127],
};

// Décrit un message entrant pour le moniteur.
export function describe(data) {
  const [s, a, b] = data;
  const type = s & 0xf0, ch = (s & 0x0f) + 1;
  if (s === 0xf8) return 'clock';
  if (s === 0xfa) return 'start';
  if (s === 0xfb) return 'continue';
  if (s === 0xfc) return 'stop';
  if (s === 0xf2) return 'song position ' + (a | (b << 7));
  if (s === 0xfe) return 'active sensing';
  if (type === 0x90 && b > 0) return `note on · canal ${ch} · note ${a} · vél ${b}`;
  if (type === 0x80 || type === 0x90) return `note off · canal ${ch} · note ${a}`;
  if (type === 0xb0) return `CC ${a} = ${b} · canal ${ch}`;
  if (type === 0xc0) return `program change ${a} · canal ${ch}`;
  if (type === 0xe0) return `pitch bend ${(a | (b << 7)) - 8192} · canal ${ch}`;
  if (type === 0xd0) return `aftertouch ${a} · canal ${ch}`;
  return [...data].map(x => x.toString(16).padStart(2, '0')).join(' ');
}
