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
