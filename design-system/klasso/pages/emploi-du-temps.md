# Emploi du temps, calendrier, rendez-vous

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** La direction, qui construit la semaine. L'enseignant et le parent, qui veulent savoir ce qu'il
y a maintenant et demain.

## Aujourd'hui

- Grille de la semaine : chaque case répète l'heure déjà écrite dans la marge (« 08:00–09:00 »), sur un
  pastel vif par matière (orange, rose, jaune, vert d'eau, bleu, rouge) : 33 couleurs dans
  `subject-colours.ts`, 13 autres dans `ScheduleGrid.tsx` du mobile, indexées sur le nom français de la
  matière.
- Calendrier scolaire : cinq couleurs par type d'événement (`events-of-year.tsx`, 20 classes hors jetons).
- Rendez-vous : cinq statuts en ambre, émeraude, rose, ciel, ardoise (`status-badge.tsx`, 19 classes).
- Deux listes déroulantes du navigateur en haut de la grille.

## Disposition

**Grille de la semaine.** Jours en colonnes, heures dans la marge. Une case : la matière en gras, puis
l'enseignant et la salle en encre douce. Plus d'heure dans la case.

- **Seule exception à « une catégorie n'a pas de couleur »** : huit teintes pâles fixes, attribuées aux
  matières dans l'ordre où l'école les a créées, puis on recommence. Fond très pâle, liseré de 3 px au début
  de la case, texte à l'encre. La couleur aide à repérer une matière dans la semaine ; elle ne dit rien
  d'autre, et le nom est toujours écrit.
- **Aujourd'hui** : l'en-tête du jour est en couleur d'action, et un trait horizontal marque l'heure.
- **Sur téléphone** : un jour à la fois, en liste ; on change de jour en balayant ou par les sept pastilles
  du haut. La grille de la semaine reste accessible en tournant l'écran.

**Calendrier scolaire.** Vue de l'année en liste par mois : date, titre, type en toutes lettres avec son
icône (vacances, jour férié, événement, examen, réunion). Pas de couleur par type ; les vacances et jours
fériés prennent un fond en retrait sur toute la ligne.

**Rendez-vous.** Liste par date. Pour le parent : « Demander un rendez-vous », puis le choix d'un créneau en
boutons. Pour l'équipe : les demandes en haut, avec « Confirmer » et « Proposer un autre moment ».

## Statuts et mots

| Base | Mot | Sens |
|---|---|---|
| `REQUESTED` | Demandé | prévu |
| `CONFIRMED` | Confirmé | fait |
| `COMPLETED` | Passé | sans suite |
| `CANCELLED` | Annulé | sans suite |
| `NO_SHOW` | Absent au rendez-vous | à surveiller |

Les heures s'écrivent « 8 h », « 8 h 30 » en français, dans le fuseau de l'école.

## États

- Semaine sans cours : illustration `semaine-vide`, « Aucun cours cette semaine. » ; pour la direction,
  « Ajouter un cours ».
- Aucun rendez-vous : illustration `aucun-rendez-vous`, « Aucun rendez-vous prévu. », « Demander un
  rendez-vous ».
- Conflit (même salle, même enseignant, même heure) : la case en « demande une action » et le motif écrit.
- Chargement : la grille en squelette, cases à leur place.

## Mouvement

Changement de jour sur le téléphone : glissement de 240 ms, fondu sous « réduire les animations ».
Pas de case qui apparaît en cascade.

## C'est fini quand

- [ ] Huit teintes de matière au plus, définies une fois, pour le site et le mobile.
- [ ] La couleur d'une matière ne dépend plus de son nom en français.
- [ ] La grille se lit à 4,5 : 1 dans toutes les cases.
- [ ] Sur un téléphone, on lit la journée sans défiler de côté.
