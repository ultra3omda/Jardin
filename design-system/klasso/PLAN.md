# Plan de refonte, vue par vue

> **Direction A validée le 26 décembre 2026**, avec l'accord de dérouler les vagues jusqu'au bout. Chaque
> vague suit la méthode du projet : une branche, une demande de fusion vers `fatma`, les tests, la préprod,
> un récapitulatif. Rien ne part en production sans un accord à part.

## 1. Ce qu'il faut décider avant

| # | Décision | Proposition | Pourquoi c'est à vous |
|---|---|---|---|
| 1 | La direction visuelle | **Décidé le 26 décembre 2026** : A « Liaison » (`preview.html`) | C'est l'image de Klasso |
| 2 | Une seule identité, site et mobile | **Décidé le 26 décembre 2026** : turquoise pour agir partout, le corail décore | Revient sur la décision du 24 mai 2026 |
| 3 | Icônes du mobile | Lucide (`lucide-react-native`, avec `react-native-svg`) à la place d'Ionicons | Deux bibliothèques nouvelles |
| 4 | Vibrations | `expo-haptics` | Une bibliothèque nouvelle |
| 5 | Polices arabes dans le mobile | Embarquer Markazi Text et IBM Plex Sans Arabic | Alourdit l'application |
| 6 | Onglets du mobile | **Fait à la vague 3** : cinq au plus, le reste sous « Plus » | Change une habitude des utilisateurs |
| 7 | Illustrations | **Décidé le 26 décembre 2026** : style kawaii, les 34 images sont faites (`assets/ASSETS.md`) | Reste les animations : dépense des crédits |
| 8 | Finances et contrôles déjà en préprod | **Fait le 26 décembre 2026** (demande 262) : en production avant la refonte. Proposition d'origine : les mettre en production **avant** la vague 1 | Sinon la refonte part en production avec eux |

Les points 3 à 5 ajoutent des bibliothèques ou des fichiers : leur poids sera mesuré et montré avant
installation.

## 2. Les vagues

Chaque vague laisse l'application entière et utilisable. Les anciens noms de couleurs restent des alias
jusqu'à la dernière vague, pour qu'une vue se convertisse sans casser ses voisines.

| Vague | Contenu | Fiches | Ce qui change à l'œil |
|---|---|---|---|
| 0 | Accord, essai de trois illustrations, ADR 0020 | | Rien |
| 1 | **Socle** : jetons partagés, variables du site, jetons du mobile, garde-fous | `MASTER.md` § 4 à 6, 13 | Tout se recolore d'un coup : papier, encre, menu, action |
| 2 | **Composants** : pastille de statut, carte, liste déroulante, en-tête de tableau, encadré, haut de page, bouton (44 px, chargement), texte et icône du mobile, notification du mobile, appui et vibration, illustration | `MASTER.md` § 7, 8 | Peu : les mêmes écrans, en plus net |
| 3 | **Coque et entrée** | `navigation`, `authentification`, `premiers-pas` | Menu, onglets, entrée, premiers pas |
| 4 | **Accueils et cahier de liaison** | `accueil-direction`, `accueil-enseignant`, `accueil-parent`, `cahier-de-liaison` | Le fil du jour ; « à traiter » en tête |
| 5 | **Appel, élèves, classes** | `appel-presences`, `eleves-classes` | Appel d'un doigt ; listes et fiches |
| 6 | **Messages, notes, planning** | `messagerie`, `notes-bulletins`, `emploi-du-temps` | Fil de discussion, saisie des notes, grille |
| 7 | **Vie scolaire, équipe, profil, réglages** | `vie-scolaire`, `ressources-humaines`, `profil`, `parametres` | Cinq modules sur un même modèle |
| 8 | **Factures et paiements** (accord et revue de sécurité à part) | `facturation-paiements` | Tableaux et fiches d'argent |
| 9 | **Console, site public, ménage** : retrait des alias et des variables mortes, `docs/design-system.md` remplacé | `console-klasso`, `site-public` | Page publique ; plus rien de l'ancien |

### Où en sont les vagues (26 décembre 2026)

| Vague | État |
|---|---|
| 0 à 7 | En préprod (`fatma`), chacune relue par un second regard avant sa fusion |
| 8 | Faite le 26 décembre, relue par un second regard ; l'affichage seul a changé |
| 9 | Faite le 26 décembre : console, site public, puis retrait des alias du site, du mobile et du contrat partagé |

Écarts assumés, notés dans chaque demande de fusion : ce qui aurait demandé un nouvel appel à l'API
(assistant de premiers pas en quatre étapes, accueil du personnel par métier, « marquer servi » à la
cantine, calendrier du parent) n'est pas fait. Les décisions 3 et 4 sont prises : le mobile dessine
avec Lucide et vibre avec `expo-haptics`, chacun derrière un composant unique ; les polices arabes sont
embarquées. Rien n'a été essayé sur un vrai téléphone.

## 3. Ce que chaque vague doit prouver

- Les tests existants passent **sans avoir été modifiés pour passer** (hors textes et classes attendus).
- Aucune route, aucun appel à l'API, aucune règle de rôle, aucune ligne de la base ne change.
- Les 152 écrans s'ouvrent en préprod avec chaque rôle, sans erreur (scripts de visite déjà écrits), en
  français et en arabe.
- Contraste mesuré, parcours au clavier, « réduire les animations » : contrôlés sur les vues de la vague.
- Photos avant et après de chaque vue de la vague, jointes au récapitulatif.
- Lighthouse mobile de `/`, `/login`, `/dashboard` à 90 ou plus.

## 4. Ce qui peut mal tourner

| Risque | Parade |
|---|---|
| La vague 1 recolore tout : un écran devient illisible | Tests de contraste étendus avant la bascule ; visite photographiée des 152 écrans |
| La couleur d'une école devient illisible sur le nouveau papier | `brandOf` et `buildTheme` restent ; essai avec les deux écoles de démonstration et des couleurs extrêmes |
| Une habitude change (onglets, appel) et déroute une école | Vagues 3 et 5 annoncées aux écoles avant la production ; message préparé |
| Les illustrations ne sont pas cohérentes entre elles | Même début de consigne, même planche de personnages, contrôle image par image |
| Le style kawaii paraît enfantin sur les écrans de la direction | L'image accompagne le titre et le bouton sans les remplacer (`MASTER.md` § 9) ; les icônes restent au trait |
| Deux chantiers touchent les mêmes écrans (images et films d'un côté, refonte de l'autre) | Se remettre à jour sur `fatma` avant chaque fusion ; ce qui y est déjà fait foi |
| Une bibliothèque du mobile casse la compilation | Essai d'`expo export` et d'une compilation EAS avant fusion |
| La refonte retarde la mise en production des finances | Décision 8 : les sortir avant |

## 5. Hors de ce plan

Mode sombre ; nouvelle fonctionnalité ; changement de schéma ; refonte des e-mails et des PDF (ils
reprennent seulement les couleurs) ; Next.js 15 ; soumission aux magasins d'applications.
