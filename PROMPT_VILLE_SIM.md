# Prompt : jeu « Ville Sim » (jeu à part)

Crée un jeu navigateur en 3D (Three.js + cannon.js, sans build, scripts classiques) : une simulation de ville de survival où des habitants IA en ragdoll construisent leur ville en partant de rien et survivent à des vagues de monstres de plus en plus violentes. Le joueur incarne un personnage ragdoll qui peut se promener, aider, frapper les monstres et lancer des pouvoirs divins. Interface en français, sans emojis.

## Personnages
- Tous les personnages (joueur, habitants, monstres) sont des rigs ragdoll physiques avec collisions : ils se bousculent, tombent et se relèvent.
- Le corps s'oriente entièrement vers la direction de déplacement.
- Les habitants commencent mal habillés : vêtements usés et rapiécés, couleurs ternes, bottes, barbe de trois jours, air fatigué.

## Départ : la montée en puissance
- Au lancement, on ne voit que des constructions de fortune :
  - des cabanes en planches et en tôle rouillée ;
  - des tentes et un feu de camp entouré de rondins, là où l'on mange ;
  - un appentis en tôle, des caisses et un dépôt de bois.
- Pas de cantine centrale, pas de ring, pas de jeux hors sujet.
- La ville grandit selon ses moyens :
  - les cabanes sont démolies puis reconstruites en maisons de briques, pièce par pièce ;
  - au premier bâtiment terminé arrivent les trottoirs et les lampadaires ;
  - un quartier neuf de 18 parcelles se construit progressivement. Son style dépend de l'argent de la ville : bois, tôle, moderne, haussmannien, gothique, futuriste.
- Les bâtiments publics donnent des bonus : mairie, boulangerie, café, marché, école, hôpital, armurerie.
- Un monument est en construction et des tours de guet tirent des flèches automatiquement sur les monstres.

## Économie et ressources
- Une caisse de la ville alimentée par les impôts sur les salaires, et des ressources : nourriture, bois, pierre, minerai précieux.
- Une zone entière dédiée aux ressources, séparée de la ville et coupée par métier, chacun avec son panneau :
  - champs (cueillette) ;
  - terrains de chasse (animaux qui fuient) ;
  - forêt des bûcherons (arbres à abattre qui repoussent) ;
  - carrière de pierre ;
  - mine de minerai précieux.
- Les habitants y vont, récoltent à coups répétés, transportent la ressource visiblement jusqu'à l'entrepôt, puis sont payés.
- Métiers : constructeur, chasseur, porteur, mineur, policier, commerçants.
- Le minerai précieux sert à forger des armes en cristal et des power-ups.

## Monstres
- Hors des raids, quelques monstres errants rôdent dans la zone des ressources :
  - ils attaquent les récolteurs et le joueur ;
  - leur nombre augmente avec les vagues ;
  - les habitants armés se défendent.
- Des vagues de monstres arrivent régulièrement :
  - une sirène prévient 10 s avant ;
  - les monstres sont plus forts et plus nombreux à chaque vague ;
  - un boss toutes les 3 vagues ;
  - à partir de la vague 4, ils attaquent des deux côtés.
- Types de monstres : loup, gobelin, léopard (bond), mutant, troll, démon (feu), cyclope (boss, massue), être cosmique (boss, téléportation).
- Chaque type a son rig et ses accessoires : museau, oreilles, queue, cornes, ailes, œil unique, halo.
- Après une victoire, la ville reçoit un butin. Les morts reçoivent des funérailles, puis de nouveaux arrivants les remplacent.

## Société
- Humeur de la ville de 0 à 100 :
  - EUPHORIE : récoltes x1.5 et cadeaux ;
  - content ;
  - mécontent : récoltes x0.75 ;
  - CRISE : grèves, vols, départs.
- Chaque événement positif ou négatif a une conséquence.
- Besoins individuels : faim, social, humeur, colère.
- Grades :
  - civils : Habitant… Notable ;
  - militaires : Recrue… Commandant.
- La loyauté conditionne les dons, les détournements et les désertions.
- Les couples se forment et rompent, avec de l'amitié platonique poussée : meilleurs amis, pacte d'amitié, bonus au combat.
- Les couples ont des enfants. Chaque enfant cultive un mini-pouvoir (foudre, bourrasque, bouclier, soin) qu'il déclenche brièvement quand il le veut.
- Lois votées, maire, journal de la ville (fil d'actualité), funérailles, vengeance.
- Un habitant fou de chagrin peut devenir monstre.

## HUD de la ville
Le HUD affiche :
- la caisse et les bâtiments ;
- les ressources : nourriture, matériaux (bois, pierre), minerai précieux ;
- le moral et sa cause ;
- le maire ;
- le compte à rebours de la vague ;
- l'habitat (maisons en briques sur le total) ;
- les monstres errants et les tours de guet ;
- le quartier neuf ;
- couples, pactes, enfants, armés, loyauté.

## Ton
Une vraie simulation de ville qui survit, cohérente, sans éléments décalés ni mèmes.
