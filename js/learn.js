// MIDI Learn : un potard ou un fader d'une machine (le K.O.–sidekick, l'OP-XY…)
// pilote un réglage de SQZ. On active « MIDI Learn », on clique un réglage, on
// tourne le contrôle : le CC entrant est lié. Les liaisons sont sauvegardées.
//
// Une cible est une chaîne stable, pour survivre au rendu et au rechargement :
//   bpm                               tempo
//   xy:<piste>:level|sendA|sendB      mix d'une piste Open-XY
//   xyp:<piste>:<paramètre>           paramètre de la machine Open-XY d'une piste
//   hw:<machine>:<piste|->:<groupe>:<paramètre>   contrôle d'une fiche (renvoyé en CC)
//   fx:A|B                            niveau de retour d'un send

export const learn = { on: false, target: null, targetLabel: '', last: '' };

// Liaison : { port (nom), ch, cc, target, label }
export function mappings(S) { return S.mappings || (S.mappings = []); }

export function bind(S, portName, ch, cc, target, label) {
  const list = mappings(S);
  // un CC ne pilote qu'une cible, une cible n'écoute qu'un CC
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m.target === target || (m.port === portName && m.ch === ch && m.cc === cc)) list.splice(i, 1);
  }
  list.push({ port: portName, ch, cc, target, label });
}

export function unbind(S, i) { mappings(S).splice(i, 1); }

export function findMappings(S, portName, ch, cc) {
  return mappings(S).filter(m => m.ch === ch && m.cc === cc && (!m.port || m.port === portName));
}

export function mappingFor(S, target) { return mappings(S).find(m => m.target === target) || null; }
