# DUO CHOC — mode combat (fiche pour un autre jeu)

Ce mode a été retiré de FUCKING COOL GAME, mais le code est gardé dans les sources chiffrées (`src.enc`, fichier `songs-src/old/duo_choc_zones.js`). Cette fiche est le prompt de départ pour en faire un autre jeu, avec une autre direction artistique et un autre style de musique.

## Le concept
- **Format :** 2 équipes de 2 joueurs, Rouges contre Bleus, qui se battent pour contrôler des zones de capture.
- **Physique :** des ragdolls, avec beaucoup de recul et du chaos physique.
- **Manches :**
  - Rester dans un cercle lumineux fait monter la barre de son équipe.
  - L'équipe dont la barre atteint 45 points gagne la manche.
  - **3 manches gagnées = victoire.**
- **Duos :** à chaque manche, un nouveau duo est tiré. Chaque duo associe un **attaquant** et un **soutien**, chacun avec son armure, son arme, son animation, son effet de coup et sa mécanique.
- **Échange de rôle :** deux coéquipiers proches qui appuient sur E se tapent dans la main (high five) et échangent leurs persos.

## Contrôles
- **Déplacement :** ZQSD pour bouger, Espace pour sauter.
- **Attaque :** clic ou F (visée automatique pour les tirs).
- **Super :** R quand la jauge d'équipe est pleine.
- **Échange :** E à côté du coéquipier pour échanger les rôles.
- **Tutoriel :** 15 secondes avant la manche 1, en 4 diapos qu'on peut passer avec Entrée ou un clic :
  1. objectif ;
  2. ton rôle et sa faille ;
  3. ton pote et la jauge SUPER ;
  4. les touches.

## Les 5 duos

| Duo | Rôle | Type | Capacité | Faille |
|---|---|---|---|---|
| **Chevaliers** | Paladin | Attaque, mêlée | Espadon à deux mains, grosse portée, frappes x1.8 | Lourd, lent, saute bas |
| | Prêtre | Soutien, distance | Orbes de lumière : maudissent les ennemis, bénissent les alliés. Aura de bénédiction | Fragile (recul x1.4) |
| **Pyros** | Lance-flammes | Attaque, courte portée | Cône de flammes de 4 m qui brûle, cadence rapide | Inutile de loin |
| | Forgeron | Soutien, mêlée | Marteau géant x1.5. Frapper en l'air crée une onde de feu au sol | Très lent |
| **Tesla** | Électro | Attaque, distance | Éclair instantané de 11 m qui électrocute (étourdit) | Petit et léger (recul x1.35) |
| | Dynamo | Soutien, zone | Compte double dans la zone. Les alliés proches sont survoltés (+25 % de vitesse) | Coups ridicules |
| **Nécros** | Faucheur | Attaque, mêlée | Faux à deux mains : balayage à 360° qui maudit | Flotte, lent à relancer |
| | Chaman | Soutien, distance | Lance des crânes maudits, aspire les ennemis proches, compte double | Lent |
| **Méchas** | Bélier | Attaque, distance | Bras-canon : boulet x2.4 sur 18 m | Rechargement long (2.6 s) |
| | Tremplin | Soutien, mobilité | Saute très haut. Les alliés qui lui sautent sur la tête sont catapultés | Poids plume (recul x1.5) |

En quoi chaque duo se complète :
- **Chevaliers :** le Prêtre bénit le Paladin (recul divisé par 2), qui devient inarrêtable au contact.
- **Pyros :** le Forgeron tient la zone et fait trembler le sol, pendant que le Lance-flammes nettoie tout au contact.
- **Tesla :** l'Électro étourdit les ennemis de loin, et le Dynamo compte double dans la zone et survolte son coéquipier.
- **Nécros :** le Chaman aspire les ennemis droit dans la faux du Faucheur.
- **Méchas :** le Tremplin catapulte le Bélier en hauteur, et de là-haut le canon fait le ménage.

Il existe aussi un **mode mélange**, où chaque équipe peut recevoir l'attaquant d'un duo et le soutien d'un autre.

## Statuts
- **Brûlé (3 s) :** dégâts et petits sauts forcés.
- **Électrifié (1.4 s) :** étourdi.
- **Béni (3 s) :** recul réduit, halo doré.
- **Maudit (5 s) :** recul augmenté, crâne au-dessus de la tête.

## Jauge SUPER (partagée par l'équipe)
- **Recharge :** c'est le soutien qui la remplit en faisant son travail. Il faut rester proche de son coéquipier et dans les cercles.
- **Déclenchement :** quand la jauge est pleine, R lance le super du duo :
  - Chevaliers : Jugement ;
  - Pyros : Mur de flammes ;
  - Tesla : Orage ;
  - Nécros : Moisson ;
  - Méchas : Coup de canon.

## Les dispositions de zones (une par manche)
- **Le Trône :** une zone centrale surélevée.
- **Les Jumelles :** deux zones opposées.
- **Le Trio :** un centre surélevé et deux zones latérales.
- **La Baladeuse :** une zone qui se déplace dans l'arène.
- **Les Coins :** quatre petites zones dans les coins.

## Règles d'équilibrage et de chaos
- **Pondération :** un soutien de type zone (Dynamo, Chaman) compte double dans un cercle.
- **Joueur assommé :** il ne compte pas dans la zone.
- **Clash :** si deux ennemis frappent au même moment face à face, l'un des deux est parfois étourdi, plus souvent celui de l'équipe en tête.
- **Retour au score :** de temps en temps, un éclair frappe l'équipe en tête pour aider l'équipe en retard. Ce n'est pas systématique.
- **Score :** l'hôte fait autorité sur le score. En solo, c'est toi et un bot contre deux bots.
- **Bots :** ils vont sur une zone, la défendent et frappent les ennemis.

## Pistes pour le nouveau jeu (DA et musique à définir)
- **Arène :** une arène par duo, avec une identité visuelle forte.
- **Musique :** un thème musical par duo, qui monte en intensité quand une barre approche de 45.
- **Super :** une cinématique courte (moins de 1 s) au déclenchement.
- **Classement :** un classement des meilleurs duos joués.
