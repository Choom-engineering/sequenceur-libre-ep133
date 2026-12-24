# Ring (KO II CHOOM-133)

_ノックアウト II チューム-133_ · séquenceur libre pour EP-133 K.O. II

Interface en anglais par défaut, en français avec le bouton FR.

Séquenceur web **gratuit et communautaire** pour le sampler EP-133 K.O. II, en Web MIDI. Il reprend la structure de SQZ (modules MIDI, ordonnanceur cadencé par un Worker, horloge maître/esclave, MIDI Learn, fiche machine), en version libre et dédiée au KO II.

Projet indépendant, non affilié à teenage engineering. Aucun logo ni élément de marque n'est utilisé.

## En ligne

https://choom-engineering.github.io/sequenceur-libre-ep133/ (publié par GitHub Pages à chaque push sur `main`). Ouvrir dans Chrome ou Edge, cliquer « Activer le MIDI » et accepter l'accès aux appareils MIDI.

## Ce que fait l'app

- **Séquenceur** : 4 groupes (A à D) × 12 pads, 8 patterns de 16 pas par groupe, accents et notes douces, swing.
- **Longueur des notes** : gate par groupe (1/4 à 16 pas) et longueur par pas (appuyer sur un pas allumé et glisser vers la droite). Une note est toujours coupée juste avant la suivante du même pad. Utile pour les sons du KO II en mode key/legato.
- **Scènes et mode song** : une scène associe un pattern par groupe ; le song enchaîne les scènes avec un nombre de répétitions, en boucle ou non.
- **Pilotage du KO II** : notes 36–83 sur le canal choisi, horloge MIDI 24 PPQN avec Start/Stop/SPP, décalage en ms. Mode **esclave** : l'app suit l'horloge du KO II.
- **Enregistrement en direct** : les pads du KO II (entrée MIDI) et ceux de l'écran s'écrivent au pas courant.
- **Punch FX** : 6 effets de l'app (passe-bas, passe-haut, écho, stutter, bitcrush, réverb) à tenir (touches 1 à 6), enregistrables par pas. Les punch FX du KO II restent jouables sur la machine et suivent l'horloge. CC12/CC13 (paramètres X/Y de l'effet du KO II) sont automatisables par pas.
- **Effets de séquenceur** (touches 7, 8, 9, 0) : beat repeat, stutter de notes, pitch aléatoire (pitch bend vers le KO II) et pad aléatoire. Ils agissent sur les notes envoyées. Les punch FX du KO II qui travaillent sur son propre séquenceur (1, « . », « 0 », ENTER) restent muets quand les notes viennent de l'app.
- **Mixeur** : volume, filtre, délai, réverb, mute et solo par groupe ; master avec compresseur et limiteur, vu-mètres.
- **Entrée audio USB** : le son stéréo du KO II passe dans les punch FX, le compresseur et le limiteur de l'app.
- **Enregistrement** : mix de la sortie en WAV, et **capture de stems** (une passe par groupe en solo depuis l'entrée USB du KO II, ou le moteur interne). Le son « Stems » rejoue ces pistes dans les tranches A à D : filtre, délai, réverb et master s'appliquent enfin au son du KO II, piste par piste.
- **Générateur de styles** (28 styles repris de Fixër : Detroit, dark techno, IDM, ambient, gabber, italo…) : écrit un morceau complet (patterns des 4 groupes, 8 scènes, song), avec tempo, swing et tonalité du style. Relance par groupe et annulation.
- **MIDI Learn** : n'importe quel potard MIDI pilote tempo, mixeur, master, punch FX ou X/Y.
- Sauvegarde automatique dans le navigateur, export et import JSON.

## Ce que le KO II permet (OS 2.5)

| Sujet | Possible ? |
|---|---|
| Notes, horloge, CC12/13 en MIDI | Oui |
| USB audio | Oui, class compliant, **stéréo seulement** |
| Sortie USB séparée par groupe | Non : mixage piste par piste via le moteur interne, ou capture de stems (à venir) |
| Punch FX pilotés en MIDI | Non documenté : on les joue sur la machine |

Réglages à faire sur le KO II (SHIFT + SYSTEM) : canal 111 (canal 1) ou 110 (Omni) ; horloge 101 (entrée) quand l'app est maître, 102 (sortie) quand elle est esclave. Détails dans `config/machines/te-ep-133-ko-ii.json`.

## Lancer en local

Web MIDI exige une page sécurisée : `localhost` convient.

```
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans **Chrome** ou **Edge**. `?reset` recharge le projet démo.

## Structure

| Fichier | Contenu |
|---|---|
| `js/midi.js` | Accès Web MIDI, ports, envoi horodaté (repris de SQZ) |
| `js/clock-worker.js` | Réveil de l'ordonnanceur (repris de SQZ) |
| `js/scheduler.js` | Ordonnanceur, scènes, song, automation, horloge maître et esclave |
| `js/state.js` | Projet, démo, sauvegarde |
| `js/audio.js` | Moteur interne, mixeur, punch FX, compresseur, limiteur, entrée USB |
| `js/learn.js` | Liaisons MIDI Learn (repris de SQZ) |
| `js/main.js` | Interface |
| `js/generator.js`, `js/styles.js` | Générateur procédural et recettes de styles de Fixër |
| `js/ring.js`, `ring.css` | Le ring vu de dessus : une mesure = un tour, une corde par groupe |
| `ce-peau.css`, `ce-peau.js` | Couleurs Gris / Noir, communes au site Chew-Z |
| `js/knob.js`, `js/i18n.js` | Potards, langue EN/FR |
| `config/machines/` | Fiche du KO II |

## Feuille de route

- Patterns de plus d'une mesure, longueur par groupe.
- Verrous de paramètres par pas (CC12/13, vibrato).
- Chargement de samples dans le moteur interne.

Les contributions sont bienvenues : ouvrez une issue ou une pull request.

## Licence

MIT.
