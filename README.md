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
