# Journal de génération

Une ligne par essai d'image. Le fichier candidat porte le nom du cahier des charges (`<fichier>.svg`) ;
un essai écarté garde son image brute sous un nom suffixé (`-recraft-vector`, `-recraft-utility-vector`),
dans `brut/` seulement.

Ce qui a été appris en route :

- **Recraft V4.1 `vector` avec le paragraphe de style du 26 décembre échoue partout** : dessin « à la
  main », dégradés, fichiers de 26 à 350 Ko, et des personnages ajoutés sur les états vides (le
  paragraphe parle des personnages, le modèle en met).
- **GPT Image 2.6 en SVG**, le modèle de repli du paragraphe 1, donne de vrais traits (`stroke`), la
  palette exacte, aucun dégradé et des fichiers de 5 à 15 Ko. Il sert donc pour les reprises, puis
  directement pour la suite : repasser d'abord par Recraft aurait coûté 2,5 à 10 crédits par image pour
  un échec déjà constaté dix fois sur dix.
- Pour les images sans personnage, la phrase de sujet se termine par « There are no people in the
  picture. », qui est le sens de ces états vides.
- Les SVG de GPT Image 2.6 portent un `<title>` (et parfois un `<desc>`) en anglais, invisible à
  l'écran : à retirer ou à traduire à l'intégration.

## Étape 2 — les deux scènes de l'essai

| Fichier | Modèle | Crédits | Contrôle | Reprise |
|---|---|---|---|---|
| `accueil-journee-recraft-vector` | Recraft V4.1 `vector`, 4:5, 2k | 10 | **Échec.** Personnages colorés, mais trait trop fin à 150 px, 14 dégradés, 348 Ko, un second corail. | Oui |
| `scene-classe-recraft-vector` | Recraft V4.1 `vector`, 3:2, 2k | 10 | **Échec.** Cinq enfants au lieu de six, trait trop fin, 2 dégradés, 197 Ko, quatre teintes hors palette. | Oui |
| `accueil-journee-recraft-utility-vector` | Recraft V4.1 `utility_vector`, 4:5, 2k (essai demandé par l'utilisateur) | 10 | **Échec.** Trait plus épais, mais enfants de face, deux fruits corail, 11 dégradés, 280 Ko. | — |
| `scene-classe-recraft-utility-vector` | Recraft V4.1 `utility_vector`, 3:2, 2k (essai demandé par l'utilisateur) | 10 | **Échec.** Trait plus épais, mais cinq enfants, liseré autour des contours, 27 dégradés, 833 Ko. | — |
| `accueil-journee` | GPT Image 2.6, SVG, 4:5, 2k | 1,75 | **Réussi.** Trois enfants de dos, colorés ; éducatrice qui sert ; un fruit corail ; palette exacte ; trait épais ; 9 Ko. | Reprise (repli du § 1) |
| `scene-classe` | GPT Image 2.6, SVG, 3:2, 2k | 1,75 | **Réussi.** Six enfants de dos, colorés ; enseignante de dos au tableau ; un cartable corail ; palette exacte ; trait épais ; 8 Ko. | Reprise (repli du § 1) |

## Étape 3 — lot A

### Paquet 1

| Fichier | Modèle | Crédits | Contrôle | Reprise |
|---|---|---|---|---|
| `tout-est-lu-recraft-vector` | Recraft V4.1 `vector`, 1:1, 1k | 2,5 | **Échec.** Deux personnages ajoutés, trois touches de corail, un gris hors palette, 26 Ko. | Oui |
| `aucune-annonce-recraft-vector` | Recraft V4.1 `vector`, 1:1, 1k | 2,5 | **Échec.** Une foule devant le tableau, 3 dégradés, 60 Ko. | Oui |
| `aucun-eleve-recraft-vector` | Recraft V4.1 `vector`, 1:1, 1k | 2,5 | **Échec.** Deux personnages aux bords, un second corail `#F57B69`, 34 Ko. | Oui |
| `aucun-groupe-recraft-vector` | Recraft V4.1 `vector`, 1:1, 1k | 2,5 | **Échec.** Trois élèves assis dans la salle « vide », deux touches de corail, 3 dégradés, 80 Ko. | Oui |
| `rien-a-traiter-recraft-vector` | Recraft V4.1 `vector`, 1:1, 1k | 2,5 | **Échec.** Une personne assise au bureau, cinq touches de corail, 3 dégradés, 103 Ko. | Oui |
| `journal-en-attente-recraft-vector` | Recraft V4.1 `vector`, 1:1, 1k | 2,5 | **Échec.** Des personnages sur le banc, 8 dégradés, 44 Ko. | Oui |
| `tout-est-lu` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Cloche sur son mur, un point corail sur la potence, 1,5 Ko. | Reprise |
| `aucune-annonce` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Tableau vide, une punaise corail, 0,6 Ko. | Reprise |
| `aucun-eleve` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Cinq patères, un cartable, une étiquette corail, 1,6 Ko. | Reprise |
| `aucun-groupe` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Salle vue de la porte, chaises sur les tables, un pot corail, 4,8 Ko. Image la plus chargée du paquet, encore lisible à 150 px. | Reprise |
| `rien-a-traiter` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Carnet, verre de thé, plante, un marque-page corail, 2,4 Ko. | Reprise |
| `journal-en-attente` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Cahier fermé sur un banc, crayon corail, 1,4 Ko. | Reprise |

### Paquet 2

| Fichier | Modèle | Crédits | Contrôle | Reprise |
|---|---|---|---|---|
| `premiere-journee` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Cahier dans son protège-cahier, étiquette vierge, un onglet corail, 0,9 Ko. | Non |
| `aucune-note` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Ardoise, craie, éponge, un point corail très petit, 1,1 Ko. | Non |
| `aucun-devoir` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Cartable contre un mur, ballon, une languette corail, 2,5 Ko. | Non |
| `semaine-vide` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Cour, arbre, banc, un fanion corail uni, 3,4 Ko. | Non |
| `aucun-rendez-vous` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Deux chaises face à face, petite table, un pot corail, 2,3 Ko. | Non |
| `menu-a-venir` | GPT Image 2.6, SVG, 1:1, 1k | 1 | **Réussi.** Assiette vide, couverts, verre, un point corail très petit, 1,5 Ko. | Non |

## Arrêt demandé par l'utilisateur

Pendant le contrôle du paquet 3, l'utilisateur a rejeté ce style : il veut des illustrations et des
animations réalistes, proches du monde réel. Les 20 images ci-dessous étaient déjà lancées et payées.
Elles sont rangées et nettoyées, mais **pas contrôlées une par une** : seuls les contrôles automatiques
ont tourné (palette exacte, une seule forme corail, ni dégradé ni texte, poids), sans anomalie, plus un
coup d'œil d'ensemble. Aucune animation n'a été générée.

À regarder si ce style est repris un jour : `premiere-ecole` porte un drapeau avec croissant et étoile ;
`accueil-messages` et `scene-direction` montrent de petits personnages de face, au loin.

| Fichier | Modèle | Crédits | Contrôle | Reprise |
|---|---|---|---|---|
| `cantine-service` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 4,3 Ko. | Non |
| `transport-arret` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 1,3 Ko. | Non |
| `aucune-facture` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 1,5 Ko. | Non |
| `tout-est-regle` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 1,4 Ko. | Non |
| `aucun-import` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 2,0 Ko. | Non |
| `premiere-ecole` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 3,3 Ko. Drapeau à revoir. | Non |
| `lien-expire` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 0,9 Ko. | Non |
| `adresse-verifiee` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 0,6 Ko. | Non |
| `ecole-prete` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 4,2 Ko. | Non |
| `page-introuvable` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 3,3 Ko. | Non |
| `entree-portail` | GPT Image 2.6, SVG, 1:1, 1k | 1 | Automatique seulement, 3,4 Ko. | Non |
| `entree-portail-haut` | GPT Image 2.6, SVG, 4:5, 2k | 1,75 | Automatique seulement, 4,2 Ko. | Non |
| `accueil-messages` | GPT Image 2.6, SVG, 4:5, 2k | 1,75 | Automatique seulement, 5,4 Ko. | Non |
| `accueil-factures` | GPT Image 2.6, SVG, 4:5, 2k | 1,75 | Automatique seulement, 3,5 Ko. | Non |
| `activite-art` | GPT Image 2.6, SVG, 16:9, 2k | 1,75 | Automatique seulement, 3,6 Ko. | Non |
| `activite-musique` | GPT Image 2.6, SVG, 16:9, 2k | 1,75 | Automatique seulement, 3,9 Ko. | Non |
| `activite-sport` | GPT Image 2.6, SVG, 16:9, 2k | 1,75 | Automatique seulement, 4,2 Ko. | Non |
| `activite-sortie` | GPT Image 2.6, SVG, 16:9, 2k | 1,75 | Automatique seulement, 6,9 Ko. | Non |
| `scene-direction` | GPT Image 2.6, SVG, 3:2, 2k | 1,75 | Automatique seulement, 8,1 Ko. | Non |
| `scene-famille` | GPT Image 2.6, SVG, 3:2, 2k | 1,75 | Automatique seulement, 6,5 Ko. | Non |

Total dépensé pour les images de ce cahier des charges : 97,25 crédits, dont 55 pour les essais Recraft écartés.

## Essai réaliste, hors cahier des charges

Trois rendus de la même scène de cantine, enfants de face, pour que l'utilisateur dise ce que « réel »
veut dire pour lui. Modèle choisi par Higgsfield (`auto` → Nano Banana 3), 4:5, 2k, 0,75 crédit l'image,
soit 2,25 crédits. Fichiers réduits à 1400 px dans `../essai-realiste/` :
`cantine-photo.jpg`, `cantine-peinture.jpg`, `cantine-3d.jpg`.

## Suite de l'essai réaliste

L'utilisateur a retenu le rendu 3D de film d'animation. Quatre images de plus dans ce style, avec
`cantine-3d` comme référence (Nano Banana 3, 0,75 crédit l'image, soit 3 crédits), dans `../essai-realiste/` :
`classe-3d.jpg`, `famille-3d.jpg`, `messages-3d.jpg` (3:2 ou 4:5, 2k) et `cloche-3d.jpg` (1:1, 1k).
Personnages, lumière et décor cohérents d'une image à l'autre ; aucun texte.

Animation d'essai, prix annoncé avant : `../essai-realiste/anim-cantine-3d.mp4`, Seedance 2.6, départ et
arrivée sur `cantine-3d`, 4 s, 834 × 1112, 24 images par seconde, sans son, 0,7 Mo, 28 crédits.
Un modèle moins cher existe (Seedance 2.0 rapide, 10 crédits pour la même durée), pas encore essayé.
Aucune autre animation sans accord.

## Essai kawaii

À la demande de l'utilisateur, les cinq mêmes sujets en style kawaii avec GPT Image 2.6
(1,75 crédit en 2k, 1 crédit en 1k, soit 8 crédits), dans `../essai-kawaii/` :
`cantine-kawaii.jpg`, `classe-kawaii.jpg`, `famille-kawaii.jpg`, `messages-kawaii.jpg`, `cloche-kawaii.jpg`.
À savoir : le générateur a ajouté de lui-même un drapeau tunisien sur `famille-kawaii` et
`messages-kawaii`, et un minaret au loin sur `classe-kawaii`.
