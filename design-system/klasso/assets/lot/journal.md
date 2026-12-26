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
