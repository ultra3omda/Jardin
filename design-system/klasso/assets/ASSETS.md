# Illustrations — cahier des charges

> **Rien n'est encore généré.** La génération demande le connecteur Higgsfield complet, celui qui
> sait créer des images. Le coût en crédits s'affiche avant chaque lot.
>
> Ce fichier renvoie à `../MASTER.md`, le système de design V8 « Liaison » : c'est une proposition, qui
> n'est pas encore dans le dépôt. Tout ce qu'il faut pour générer les images est écrit ici.

## Style commun

Un seul style pour les 34 images (`../MASTER.md` § 9). Chaque consigne commence par ce paragraphe, mot
pour mot, pour que le lot reste cohérent :

> Flat vector illustration. Even dark ink outline, 2.5 px, round caps and joins, colour #14262E. Flat
> fills only. Palette strictly limited to deep teal #0B7375, pale teal #BFE0DD, warm paper #F8F6F1, white
> #FFFFFF, warm grey #E5E0D5, and exactly one small coral accent #F2683F per image. Setting: a Tunisian
> primary school or kindergarten. Children and adults are seen from behind or from far away, with no
> detailed faces. No text, no letters, no numbers, no logos. No gradients, no shadows, no 3D, no texture.
> Calm composition with generous empty space around a single centred subject.

**Modèle proposé** : Recraft V4.1, variante `vector`, avec le paramètre `colors` réglé sur les six couleurs
ci-dessus et `background_color` sur `#F8F6F1` (ou `#FFFFFF` pour les images posées sur une carte).
Si le rendu vectoriel déçoit sur les scènes larges : GPT Image 2.6 avec le même paragraphe.

## Trois lots

| Lot | Format | Définition | Nombre |
|---|---|---|---|
| A. États vides et petits messages | 1:1 | 1k | 24 |
| B. Entrée, premiers pas, activités | 4:5 et 16:9 | 2k | 7 |
| C. Scènes du site public | 3:2 | 2k | 3 |

**Avant le lot complet : un essai de trois images** (une par lot : `aucun-message`, `accueil-journee`,
`scene-classe`). Il fixe le style, montre le prix réel d'une image, et se valide à l'œil. On compte une ou
deux reprises par image dans le budget.

## Lot A — états vides (1:1, 1k)

| Fichier | Vue | Sujet |
|---|---|---|
| `aucun-message` | messagerie | Un cahier ouvert et vide, un marque-page corail |
| `tout-est-lu` | notifications | Une cloche d'école au repos, accrochée à son mur |
| `aucune-annonce` | annonces | Un tableau d'affichage en liège, vide, une punaise corail |
| `aucun-eleve` | élèves | Une rangée de porte-manteaux vides, un seul cartable accroché |
| `aucun-groupe` | accueil enseignant | Une salle de classe vue de la porte, chaises rangées sur les tables |
| `rien-a-traiter` | accueil direction | Un bureau net : un carnet fermé, un verre de thé, une plante |
| `journal-en-attente` | cahier de liaison | Un cahier fermé sur un banc, un crayon corail posé dessus |
| `premiere-journee` | cahier de liaison | Un cahier neuf dans son protège-cahier, étiquette vierge |
| `aucune-note` | notes | Une ardoise propre, une craie, une éponge |
| `aucun-devoir` | devoirs | Un cartable fermé posé contre un mur, un ballon à côté |
| `semaine-vide` | emploi du temps | Une cour d'école vide, un arbre, un banc |
| `aucun-rendez-vous` | rendez-vous | Deux chaises face à face de part et d'autre d'une petite table |
| `menu-a-venir` | cantine | Une assiette vide, des couverts, un verre |
| `cantine-service` | cantine | Une rangée de gamelles et de gourdes sur une étagère |
| `transport-arret` | transport | Un arrêt de bus scolaire, un poteau, un petit banc |
| `aucune-facture` | factures | Un carnet de reçus fermé, un tampon |
| `tout-est-regle` | factures, parent | Un reçu tamponné, épinglé |
| `aucun-import` | paramètres | Une pile de feuilles et un classeur ouvert, vide |
| `premiere-ecole` | commerciaux | Le portail d'une école, fermé, une clé corail |
| `lien-expire` | entrée | Une enveloppe ouverte, vide |
| `adresse-verifiee` | entrée | Une enveloppe fermée avec un cachet |
| `ecole-prete` | premiers pas | Le portail de l'école grand ouvert sur la cour |
| `page-introuvable` | site public | Un couloir d'école et une porte entrouverte |
| `entree-portail` | entrée | Le portail d'une école tunisienne le matin, porte bleue, bougainvillier |

`entree-portail` est aussi produit en 4:5 (2k) pour le panneau d'entrée du site.

## Lot B — premiers pas et activités (2k)

| Fichier | Format | Vue | Sujet |
|---|---|---|---|
| `accueil-journee` | 4:5 | premiers pas | Un enfant de dos devant son assiette à la cantine, une éducatrice plus loin |
| `accueil-messages` | 4:5 | premiers pas | Un parent de dos au portail, un mot plié à la main, une enseignante de loin |
| `accueil-factures` | 4:5 | premiers pas | Un guichet de secrétariat, un reçu posé sur le comptoir |
| `activite-art` | 16:9 | cahier de liaison | Une table basse, des pots de peinture, des feuilles d'arbre collées |
| `activite-musique` | 16:9 | cahier de liaison | Une darbouka, un tambourin et des maracas sur un tapis |
| `activite-sport` | 16:9 | cahier de liaison | Une cour, des cerceaux au sol, un ballon |
| `activite-sortie` | 16:9 | cahier de liaison | Un petit car scolaire devant un olivier, des sacs à dos alignés |

## Lot C — scènes du site public (3:2, 2k)

| Fichier | Sujet |
|---|---|
| `scene-direction` | Le bureau d'une directrice vue de dos, fenêtre ouverte sur la cour |
| `scene-classe` | Une classe vue du fond : pupitres, tableau vert, enfants de dos |
| `scene-famille` | Un parent et un enfant de dos, main dans la main, devant le portail en fin de journée |

## Où vont les fichiers

- Site : `apps/web/public/illustrations/<fichier>.svg`, ou `.webp` en deux largeurs (480 et 960 px).
- Mobile : `apps/mobile/assets/illustrations/<fichier>@2x.png` et `@3x.png`.
- Chaque image passe par le composant `Illustration` (largeur, hauteur, texte de remplacement).
- Poids visé : 25 Ko pour une image du lot A, 90 Ko pour les lots B et C.

## Contrôle d'une image avant de la garder

- [ ] Les six couleurs, et une seule touche de corail.
- [ ] Aucun mot, aucune lettre, aucun chiffre.
- [ ] Aucun visage détaillé ; rien qui désigne un enfant réel.
- [ ] Lisible à 144 px de large (lot A).
- [ ] Se retourne sans contresens pour l'arabe, ou n'a pas de sens de lecture.

## Icônes

Les icônes d'interface ne viennent pas de ce pack : Lucide, au trait, sur les deux plateformes
(`../MASTER.md` § 7.3).
