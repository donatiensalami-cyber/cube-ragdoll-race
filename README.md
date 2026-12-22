# cube-ragdoll-race
## Jouer

Le jeu est en ligne via GitHub Pages : `index.html` est la version compilée en un seul fichier.

## Sources

`src/` contient les sources : `js/`, `vendor/` et `index.html`. Pour regénérer le fichier unique :

```bash
cd src && python3 build.py
```

## Ville Sim (jeu à part)

Simulation de ville de survie, dans `ville-sim/` (ouvrir `ville-sim/index.html`, aucune installation). Sources dans `ville-sim/js/`.

- Ville (`growth.js`) : 18 bâtiments publics jusqu'à la Grande Flèche, maisons bourgeoises, tours de pierre, remparts, quartier neuf ; les bâtiments s'abîment, tombent en ruine et se réparent.
- Corruption (`corruption.js`) : un habitant obsédé par les monstres prêche et sabote ; les enquêteurs remontent à la source, puis on l'abat ou on le raisonne. Sinon il explose en miasme et renaît en abomination.
- Arsenal (`arsenal.js`, `armes_ref.js`) : toutes les armes, leurs coups, boucliers, torches et lampes ; la prise à deux mains est calculée dans `rig.js`.
- Horde (`horde.js`) : la civilisation des monstres, à l'est. Tyran, terreur, bâtiments, duels, chute et renaissance ; un monstre peut se mettre à croire en l'humain et demander asile.
- Tactique et apprentissage (`tactique.js`, `esprit.js`) : formations, contres, et ce que chaque camp retient de ses combats, gardé d'une partie à l'autre dans le navigateur.
- Légendes (`legendes.js`) : les anciens racontent à la veillée des événements inventés, déformés à chaque récit, qui finissent parfois par arriver.
- Nature (`nature.js`) : gisements semés au hasard dans toute la vallée (bosquets, vergers, roches, cristaux), plus riches vers l'est ; un chantier défriche son terrain. Aucune pancarte : le nom d'un bâtiment s'affiche sous le curseur.
- Collisions (`world.js`, `growth.js`, `city.js`) : bâtiments, chantiers, constructions de la Horde, troncs et rochers arrêtent tout le monde ; les créatures volantes passent au-dessus des toits.
- Intérieurs (`interieurs.js`) : mobilier tiré au sort par maison ; cliquer une maison (ou zoomer dessus) l'ouvre.
- Voix (`voix.js`, répliques dans `voix_data.js`) : dialogues, cris de guerre, légendes, efforts et grondements, placés dans l'espace. Voix de synthèse [Piper](https://github.com/OHF-Voice/piper1-gpl), modifiées (hauteur, débit, effets) : corpus [SIWIS](https://datashare.is.ed.ac.uk/handle/10283/2353) (CC BY 4.0), [UPMC Pierre et Jessica](https://github.com/marytts/upmc-pierre-data) (CC BY-SA 4.0).
- Démarches (`demarches.js`) : chaque trait de caractère a sa foulée, son port de tête, ses mains, ses attitudes au repos et son rythme ; le second trait nuance le premier.
- Royaumes (`royaumes.js`) : un chef par camp ; quand la grogne déborde, des habitants ou des monstres partent fonder leur propre royaume, le bâtissent, envoient des émissaires, s'allient (même entre humains et monstres), se font la guerre, pillent, tombent ou se rallient.
- Religion (`religion.js`) : la ville voue un culte à celui qui regarde, « le Regard ». Prières à l'aube, un œil de pierres blanches lisible d'en haut, une foi qui monte et retombe. Le joueur n'a aucune action sur le monde : c'est le chef qui tranche les décisions.
- Régie (`regie.js`) : la caméra va seule aux événements, passe au-dessus des toits et rend la main dès qu'on la touche ; elle repart après une douzaine de secondes.
- Tactile : un doigt déplace (le sol reste sous le doigt), deux doigts zooment et tournent, toucher pour suivre ; la résolution s'adapte si l'appareil peine.
