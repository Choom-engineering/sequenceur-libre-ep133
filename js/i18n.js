// Langue de l'interface : anglais par défaut, français au choix (bouton EN/FR).
// Le code et le HTML sont écrits en français ; en anglais, une couche traduit
// au vol chaque texte affiché (nœuds texte, title, aria-label, placeholder),
// y compris ceux que l'app réécrit pendant qu'elle tourne.

const KEY = 'ko2.lang';
export let lang = (() => { try { return localStorage.getItem(KEY) || 'en'; } catch (e) { return 'en'; } })();

// Phrases exactes
const D = {
  'Le ring': 'The ring', 'Scènes et song': 'Scenes and song', 'Écrire un morceau': 'Write a song', 'Mixeur': 'Mixer', 'Enregistrer': 'Record', 'Le KO II': 'The KO II', 'Projet': 'Project', 'La grille': 'The grid',
  'Imprimer dans le KO II': 'Print to KO II', 'Annuler': 'Cancel', "Rejouer depuis l'app": 'Play from the app again',
  'Le KO II enregistre la scène dans son propre séquenceur : ses punch FX 1, . , 0 et ENTER agissent alors dessus': "The KO II records the scene in its own sequencer, so its punch FX 1, . , 0 and ENTER work on it",
  "L'app envoie de nouveau les notes de cette scène au KO II": 'The app sends this scene\'s notes to the KO II again',
  "Imprimer : le KO II doit être en horloge IN (réglage 101), sur les mêmes patterns que la scène. Une mesure de décompte (appuie sur REC du KO II), une mesure enregistrée, puis l'app cesse d'envoyer ces notes pour éviter le double.": "Print: the KO II must be on clock IN (setting 101), on the same patterns as the scene. One count-in bar (press REC on the KO II), one recorded bar, then the app stops sending those notes so nothing plays twice.",
  'Impression annulée.': 'Print cancelled.',
  "Pour imprimer : active le MIDI, choisis la sortie KO II et le son « KO II (MIDI) » ou « Les deux ».": 'To print: enable MIDI, pick the KO II output and set Sound to “KO II (MIDI)” or “Both”.',
  'Prépare le KO II : appuie sur REC pendant la mesure de décompte.': 'Get the KO II ready: press REC during the count-in bar.',
  "L'app rejoue les notes de cette scène.": 'The app plays this scene\'s notes again.',
  'Décompte : mets le KO II en REC maintenant.': 'Count-in: put the KO II in REC now.',
  'Impression : le KO II enregistre cette mesure.': 'Printing: the KO II is recording this bar.',
  'Imprimé ! Le KO II joue ces patterns, tu peux couper REC et utiliser 1 . 0 et ENTER.': 'Printed! The KO II plays these patterns now; turn REC off and use 1 . 0 and ENTER.',
  'Séquenceur libre EP-133': 'KO II CHOOM-133', 'Façade': 'Front panel',
  'Gratuit et communautaire. Pilote le KO II en MIDI, chaîne les scènes en mode song, mixe avec compresseur et limiteur.': 'Free and community-made. Drives the KO II over MIDI, chains scenes in song mode, mixes with compressor and limiter.',
  'SCÈNE': 'SCENE', 'PAS': 'STEP', 'Appuie sur Lecture (ou Espace). Moteur interne actif.': 'Press Play (or Space). Internal engine on.',
  'MIDI reçu : rien': 'MIDI in: nothing', 'Effet X du KO II (CC12)': 'KO II effect X (CC12)', 'Effet Y du KO II (CC13)': 'KO II effect Y (CC13)',
  'Lecture': 'Play', 'Stop': 'Stop', 'Mode : Pattern': 'Mode: Pattern', 'Mode : Song': 'Mode: Song', 'Son': 'Sound', 'Interne': 'Internal', 'Les deux': 'Both',
  'Activer le MIDI': 'Connect the KO II', 'Sortie MIDI vers le KO II': 'MIDI out to the KO II', 'Sortie MIDI': 'MIDI out', 'Entrée MIDI depuis le KO II': 'MIDI in from the KO II', 'Entrée MIDI': 'MIDI in',
  'Canal': 'Channel', 'Horloge': 'Clock', 'maître': 'master', 'esclave': 'slave',
  "Envoie Start/Stop, la position et l'horloge : le KO II démarre et s'arrête avec l'app (réglage 101 sur le KO II)": 'Sends Start/Stop, position and clock: the KO II starts and stops with the app (setting 101 on the KO II)',
  'Lancer le KO II': 'Start the KO II', "À l'arrêt, l'horloge continue de partir au tempo : le KO II reste calé (punch FX)": 'When stopped, clock keeps running at tempo: the KO II stays in sync (punch FX)',
  'Horloge continue': 'Always-on clock', 'Décalage ms': 'Offset ms',
  "Pendant la lecture, les pads frappés sur le KO II s'écrivent au pas courant, sans Rec, et la vue suit le groupe joué": 'While playing, pads hit on the KO II are written at the current step, without Rec, and the view follows the group played',
  'Pads du KO II → grille': 'KO II pads → grid', 'Entrée audio USB': 'USB audio in', 'Entrée audio': 'Audio input',
  "Écouter l'entrée : non": 'Monitor input: off', "Écouter l'entrée : oui": 'Monitor input: on', 'Mode casque': 'Headphones', 'Sortie audio': 'Audio out',
  'Grille': 'Grid', 'Clic : pose ou retire un pas. Maj+clic : accent. Alt+clic : note douce. Dernières lignes : automation des punch FX et des paramètres X/Y du KO II (CC12/CC13) pour la scène en cours.': 'Click: set or clear a step. Shift+click: accent. Alt+click: soft note. Last rows: punch FX and KO II X/Y (CC12/CC13) automation for the current scene.',
  'Effacer pattern': 'Clear pattern', 'Copier': 'Copy', 'Coller': 'Paste', 'Effacer automation': 'Clear automation', 'Scènes': 'Scenes',
  'Une scène associe un pattern par groupe. En mode Pattern, le changement de scène tombe à la fin de la mesure.': 'A scene picks one pattern per group. In Pattern mode, scene changes land at the end of the bar.',
  '+ Ajouter une ligne': '+ Add a row', 'Boucler le song': 'Loop song', 'Projet, liaisons MIDI et réglages du KO II': 'Project, MIDI mappings and KO II settings',
  'Exporter (JSON)': 'Export (JSON)', 'Importer': 'Import', 'Projet démo': 'Demo project', 'Projet JSON': 'Project JSON',
  'Le projet exporté apparaît ici. Colle un projet puis clique Importer.': 'The exported project shows here. Paste a project, then click Import.',
  'Liaisons MIDI Learn': 'MIDI Learn mappings', 'Réglages à faire sur le KO II (SHIFT + SYSTEM)': 'Settings on the KO II (SHIFT + SYSTEM)',
  'Canal :': 'Channel:', '111 (canal 1) ou 110 (Omni). Notes 36–47 groupe A, 48–59 B, 60–71 C, 72–83 D.': '111 (channel 1) or 110 (Omni). Notes 36–47 group A, 48–59 B, 60–71 C, 72–83 D.',
  'Horloge :': 'Clock:', "101 (entrée) quand l'app est maître, 102 (sortie) quand elle est esclave.": '101 (in) when the app is master, 102 (out) when it is slave.',
  'Effets de séquenceur (touches 7, 8, 9, 0) :': 'Sequencer FX (keys 7, 8, 9, 0):',
  "beat repeat, stutter de notes, pitch aléatoire (pitch bend) et pad aléatoire. Ils remplacent les punch FX du KO II qui agissent sur son propre séquenceur (1, « . », « 0 », ENTER), muets quand les notes viennent de l'app.": "beat repeat, note stutter, random pitch (pitch bend) and random pad. They stand in for the KO II punch FX that work on its own sequencer (1, “.”, “0”, ENTER), which stay silent when notes come from the app.",
  'Punch FX du KO II :': 'KO II punch FX:',
  "ils ne marchent que quand le séquenceur du KO II tourne. Avec « Lancer le KO II » coché et le réglage 101, Lecture dans l'app lance aussi le KO II. En esclave (réglage 102), Play sur le KO II lance l'app. CC12/CC13 pilotent X/Y de l'effet.": 'they only work while the KO II sequencer runs. With “Start the KO II” ticked and setting 101, Play in the app also starts the KO II. As slave (setting 102), Play on the KO II starts the app. CC12/CC13 drive the effect X/Y.',
  'Anti-larsen :': 'Feedback guard:',
  "l'entrée USB arrive coupée. Pour l'écouter dans l'app, la sortie audio doit être le casque ou les haut-parleurs de l'ordinateur, jamais le KO II. Sur le KO II, garde le réglage 510 (sampler seulement) et non 511.": 'the USB input starts muted. To monitor it in the app, the audio output must be the computer headphones or speakers, never the KO II. On the KO II, keep setting 510 (sampler only), not 511.',
  'USB audio :': 'USB audio:', 'un seul flux stéréo. Le mixage piste par piste passe par le moteur interne ou par la capture de stems (à venir).': 'a single stereo stream. Per-track mixing goes through the internal engine or stem capture (coming).',
  // groupes, sons, effets, mixeur
  'Batterie': 'Drums', 'Percus': 'Perc', 'Basse': 'Bass', 'Clavier': 'Keys',
  'Caisse': 'Snare', 'Charley': 'Hat', 'Ch. ouv.': 'Open hat', 'Tom bas': 'Low tom', 'Tom haut': 'High tom', 'Cloche': 'Cowbell',
  'Passe-bas': 'Low-pass', 'Passe-haut': 'High-pass', 'Écho 3/16': 'Echo 3/16', 'Réverb': 'Reverb', 'Stutter notes': 'Note stutter', 'Pitch aléatoire': 'Random pitch', 'Pad aléatoire': 'Random pad',
  'Volume': 'Volume', 'Filtre': 'Filter', 'Délai': 'Delay', 'Seuil comp.': 'Comp. threshold', 'Attaque': 'Attack', 'Relâche': 'Release', 'Gain': 'Gain', 'Plafond limiteur': 'Limiter ceiling',
  'Réduction de gain (comp.)': 'Gain reduction (comp.)', 'Sortie': 'Output', 'Retirer': 'Remove', 'Monter': 'Move up', 'Supprimer': 'Delete', 'Scène': 'Scene',
  'Song vide. Ajoute une ligne.': 'Empty song. Add a row.', 'Aucune liaison. Clique « MIDI Learn », puis un réglage, puis tourne un potard.': 'No mappings. Click “MIDI Learn”, then a control, then turn a knob.',
  // messages
  'Fin du song.': 'End of song.', 'En attente du Play du KO II (horloge esclave, réglage 102 sur le KO II).': 'Waiting for Play on the KO II (slave clock, setting 102 on the KO II).',
  'Lecture du song.': 'Playing song.', 'Lecture de la scène en boucle.': 'Looping the scene.',
  "Lecture : Start envoyé au KO II. S'il ne démarre pas, règle son horloge sur 101 (SHIFT + SYSTEM).": "Playing: Start sent to the KO II. If it doesn't start, set its clock to 101 (SHIFT + SYSTEM).",
  "Lecture du song : Start envoyé au KO II. S'il ne démarre pas, règle son horloge sur 101 (SHIFT + SYSTEM).": "Playing song: Start sent to the KO II. If it doesn't start, set its clock to 101 (SHIFT + SYSTEM).",
  'Aucun appareil MIDI. Branche le KO II en USB.': 'No MIDI device. Plug the KO II in over USB.',
  "Les pads joués sur le KO II s'écrivent dans la grille pendant la lecture.": 'Pads played on the KO II are written to the grid while playing.',
  'Pads du KO II : affichage seulement (Rec pour enregistrer).': 'KO II pads: display only (Rec to record).',
  'Enregistrement : joue les pads, les punch FX ou les curseurs X/Y.': 'Recording: play the pads, punch FX or the X/Y knobs.', 'Enregistrement arrêté.': 'Recording stopped.',
  'Esclave : règle le KO II sur horloge en sortie (102) et choisis son entrée MIDI.': 'Slave: set the KO II clock to out (102) and pick its MIDI input.',
  'Maître : règle le KO II sur horloge en entrée (101).': 'Master: set the KO II clock to in (101).',
  'MIDI Learn : clique un réglage (cadre pointillé), puis tourne un potard.': 'MIDI Learn: click a control (dashed frame), then turn a knob.', 'MIDI Learn terminé.': 'MIDI Learn done.',
  "La sortie audio est le KO II : écoute de l'entrée bloquée pour éviter le larsen.": 'Audio output is the KO II: input monitoring blocked to avoid feedback.',
  "Clique d'abord « Entrée audio USB » pour autoriser l'audio.": 'Click “USB audio in” first to allow audio.',
  'Aucun casque nommé trouvé : sortie système choisie. Branche le casque, il sera pris automatiquement (sur Mac, la prise jack passe par la sortie intégrée).': 'No named headphones found: system output selected. Plug in your headphones and they will be used (on a Mac, the jack goes through the built-in output).',
  'Entrée audio refusée ou indisponible. Autorise le micro et choisis le KO II comme entrée.': 'Audio input refused or unavailable. Allow the microphone and pick the KO II as input.',
  "Impossible d'ouvrir cette entrée.": "Can't open this input.", 'Sortie audio indisponible.': 'Audio output unavailable.',
  "Sortie audio = KO II : choisis le casque ou les haut-parleurs de l'ordinateur avant d'écouter l'entrée.": 'Audio output = KO II: pick the computer headphones or speakers before monitoring the input.',
  'Écoute active. Sur le KO II, garde le réglage 510 (sampler seulement) et non 511.': 'Monitoring on. On the KO II, keep setting 510 (sampler only), not 511.',
  "Larsen détecté : écoute de l'entrée coupée. Vérifie que la sortie audio n'est pas le KO II et que le KO II est en 510.": 'Feedback detected: input monitoring muted. Check that the audio output is not the KO II and the KO II is on 510.',
  'Pattern copié.': 'Pattern copied.', 'Pattern collé.': 'Pattern pasted.', 'Projet copié.': 'Project copied.', 'Projet importé.': 'Project imported.', 'JSON invalide.': 'Invalid JSON.', 'Projet démo rechargé.': 'Demo project reloaded.',
  'Tempo': 'Tempo', 'Gate (pas)': 'Gate (steps)', 'Punch FX auto': 'Auto punch FX', "Sans cette case, le générateur n'écrit aucun punch FX : tu les places toi-même": 'Unticked, the generator writes no punch FX: you place them yourself', 'Générateur de styles': 'Style generator', 'Générer': 'Generate', 'Relancer': 'Re-roll', 'Annuler': 'Undo', 'Style': 'Style',
  'Relancer la batterie': 'Re-roll drums', 'Relancer les percus': 'Re-roll percussion', 'Relancer la basse': 'Re-roll bass', 'Relancer le clavier': 'Re-roll keys',
  "Les recettes viennent de Fixër : tempo, swing, grammaire de beat, modes et lignes de basse de chaque style. Un morceau complet est écrit : 8 scènes (intro, 4 accords, fill, break, outro) et un song. Le projet en cours est remplacé ; « Annuler » le rend.": 'Recipes come from Fixër: tempo, swing, beat grammar, modes and bass lines for each style. A full track is written: 8 scenes (intro, 4 chords, fill, break, outro) and a song. The current project is replaced; “Undo” brings it back.',
  "Génère d'abord un morceau.": 'Generate a track first.', 'Projet précédent rétabli.': 'Previous project restored.', 'Stems': 'Stems', 'Enregistrement': 'Recording', 'Enregistrer le mix': 'Record mix', 'Capturer les stems': 'Capture stems',
  'Mesures': 'Bars', 'Latence ms': 'Latency ms', "Durée d'une prise en mode Pattern ou en song bouclé": 'Take length in Pattern mode or looped song',
  "Retard du son du KO II par l'USB, retiré au début des stems": 'KO II audio delay over USB, trimmed from the start of stems',
  "Mix : enregistre la sortie de l'app (tout ce que tu entends). Stems : une passe par groupe en solo, depuis l'entrée USB du KO II (ou le moteur interne). Ensuite, le son « Stems » rejoue ces pistes dans les tranches A à D, avec filtre, délai, réverb et master. En mode Song non bouclé, la prise dure tout le song.": 'Mix: records the app output (everything you hear). Stems: one solo pass per group, from the KO II USB input (or the internal engine). Then the “Stems” sound plays these tracks through strips A to D, with filter, delay, reverb and master. In Song mode without loop, a take lasts the whole song.',
  "Le son du KO II arrive en une seule piste stéréo : filtre, délai et réverb des groupes A à D ne s'appliquent qu'au moteur interne ou aux stems. Capture les stems pour les avoir sur le KO II.": 'The KO II sound arrives as one stereo track: group A–D filter, delay and reverb only apply to the internal engine or to stems. Capture stems to get them on the KO II.',
  'Pas encore de stems : clique « Capturer les stems ».': 'No stems yet: click “Capture stems”.', 'Enregistrement du mix…': 'Recording the mix…',
  'Mix enregistré (arrêté à la main).': 'Mix recorded (stopped by hand).', 'Mix enregistré : clique le lien pour le télécharger.': 'Mix recorded: click the link to download it.',
  'Pour capturer le KO II : active le MIDI et clique « Entrée audio USB » (KO II en entrée).': 'To capture the KO II: enable MIDI and click “USB audio in” (KO II as input).',
  'Stems prêts : le son « Stems » les rejoue dans les tranches A à D. Règle filtre, délai, réverb, puis enregistre le mix.': 'Stems ready: the “Stems” sound plays them through strips A to D. Set filter, delay, reverb, then record the mix.',
  "Enregistrement : passe l'horloge en « maître ».": 'Recording: set the clock to “master”.', 'Capture des stems interrompue.': 'Stem capture interrupted.',
  'Ce navigateur ne gère pas Web MIDI. Utilise Chrome, Edge ou Firefox.': "This browser doesn't support Web MIDI. Use Chrome, Edge or Firefox.",
};
const W = { volume: 'volume', filtre: 'filter', 'délai': 'delay', 'réverb': 'reverb', seuil: 'threshold', ratio: 'ratio', attaque: 'attack', 'relâche': 'release', gain: 'gain', plafond: 'ceiling' };
// Phrases à variables
const R = [
  [/^Groupe (\w) · (.+) · pattern (\d+) · scène (\d+)( · imprimé dans le KO II)?$/, (m, g, d, p, s, pr) => `Group ${g} · ${tr(d)} · pattern ${p} · scene ${s}` + (pr ? ' · printed to KO II' : '')],
  [/^Scène (\d+)$/, (m, n) => `Scene ${n}`],
  [/^Scène (\d+) en attente \(fin de mesure\)\.$/, (m, n) => `Scene ${n} queued (end of bar).`],
  [/^Scène (\d+)\.$/, (m, n) => `Scene ${n}.`],
  [/^MIDI prêt : (\d+) sortie\(s\)\. (.*)$/, (m, n, r) => `MIDI ready: ${n} output(s). ${r === 'KO II trouvé.' ? 'KO II found.' : 'Pick the KO II output.'}`],
  [/^MIDI reçu : (.*)$/, (m, r) => 'MIDI in: ' + r.replace('canal', 'channel').replace('vél', 'vel').replace('rien', 'nothing')],
  [/^Tourne un potard pour : (.*)$/, (m, r) => `Turn a knob for: ${tr(r)}`],
  [/^Entrée « (.*) » branchée, écoute coupée\..*$/, (m, l) => `Input “${l}” connected, monitoring muted. Pick an output that isn't the KO II, then “Monitor input”.`],
  [/^Mode casque : sortie « (.*) »\.$/, (m, l) => `Headphones: output “${l}”.`],
  [/^Sortie système(.*)$/, (m, r) => 'System output' + r],
  [/^(.+) · touche (\S+)( · effet de séquenceur)?$/, (m, d, k, s) => `${tr(d)} · key ${k}${s ? ' · sequencer FX' : ''}`],
  [/^Pad (\S) pas (\d+)$/, (m, p, s) => `Pad ${p} step ${s}`],
  [/^Punch FX pas (\d+)$/, (m, s) => `Punch FX step ${s}`],
  [/^CC (\w) pas (\d+)$/, (m, k, s) => `CC ${k} step ${s}`],
  [/^(\S) (.+)$/, (m, a, b) => D[b] ? `${a} ${D[b]}` : null],          // « 3 Caisse » dans la grille
  [/^([A-D]) (volume|filtre|délai|réverb|mute|solo)$/, (m, g, w) => `${g} ${W[w] || w}`],
  [/^Master (\S+)$/, (m, w) => `Master ${W[w] || w}`],
  [/^KO II effet ([XY])$/, (m, k) => `KO II effect ${k}`],
  [/^(.+) ← CC (\d+)$/, (m, l, c) => `${tr(l)} ← CC ${c}`],
  [/^Stems : passe (\d)\/4, groupe (\w)…$/, (m, n, g) => `Stems: pass ${n}/4, group ${g}…`],
  [/^Capture des stems interrompue : (.*)$/, (m, r) => `Stem capture interrupted: ${r === 'arrêt manuel' ? 'stopped by hand' : r}`],
  [/^Enregistrement impossible : (.*)$/, (m, r) => `Recording failed: ${r}`],
  [/^Groupe ([A-D]) relancé\.$/, (m, g) => `Group ${g} re-rolled.`],
  [/^Accès MIDI refusé : (.*)$/, (m, r) => `MIDI access refused: ${r}`],
  [/^MIDI bloqué pour ce site.*$/, () => 'MIDI blocked for this site: click the icon left of the address bar, allow “MIDI devices”, then reload.'],
];

export function tr(s) {
  if (lang !== 'en' || !s) return s;
  const k = s.trim(); if (!k) return s;
  if (D[k] != null) return s.replace(k, D[k]);
  for (const [re, f] of R) { const m = k.match(re); if (m) { const r = f(...m); if (r != null) return s.replace(k, r); } }
  return s;
}

const ATTRS = ['title', 'aria-label', 'placeholder'];
function translateNode(n) {
  if (n.nodeType === 3) { const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; return; }
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
  for (const a of ATTRS) if (n.hasAttribute(a)) { const v = n.getAttribute(a), t = tr(v); if (t !== v) n.setAttribute(a, t); }
  if (n.tagName === 'TEXTAREA') return;
  for (const c of n.childNodes) translateNode(c);
}

export function initI18n() {
  document.documentElement.lang = lang;
  const b = document.getElementById('langBtn');
  if (b) { b.textContent = lang === 'en' ? 'FR' : 'EN'; b.title = lang === 'en' ? 'Passer en français' : 'Switch to English';
    b.onclick = () => { try { localStorage.setItem(KEY, lang === 'en' ? 'fr' : 'en'); } catch (e) {} location.reload(); }; }
  if (lang !== 'en') return;
  document.title = tr(document.title);
  translateNode(document.body);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') translateNode(m.target);
      else if (m.type === 'attributes') translateNode(m.target);
      else for (const n of m.addedNodes) translateNode(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
