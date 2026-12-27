# Notes, devoirs, bulletins

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** L'enseignant, qui saisit des notes par dizaines. La direction, qui publie les bulletins.
Le parent et l'élève, qui lisent.

## Aujourd'hui

- La saisie des notes s'enregistre toute seule : à garder.
- Note colorée par niveau (`grade-badge.tsx` : vert, ambre, rouge ; `rounded-md`, pas une pastille).
- Devoirs : trois couleurs dans `lib/api/homework.ts`, une quatrième dans `family-homework.tsx`.
- Bulletins (`cards-table.tsx`) : « publié » et « à refaire » sont tous deux verts.
- Fiche d'un devoir : titre `text-xl font-bold`, hors modèle.
- Mobile : sept écrans sous `pedagogy/`, un emoji trombone pour les pièces jointes, des coches « ✓ » en
  texte.

## Disposition

**Saisir les notes (`/notes`, `/classes/[id]/grades`).** Un tableau à saisie directe : une ligne par élève,
une colonne par évaluation, la moyenne à la fin. Cellule de 44 px, chiffres à chasse fixe alignés à la fin.
Au clavier : Entrée descend, Tab avance. L'état d'enregistrement se lit en haut du tableau, en une ligne
(« Enregistré à 10 h 42 »), pas par cellule. Une note refusée : contour rouge et message sous le tableau.

Sur téléphone : une évaluation à la fois, un élève par ligne, pavé numérique.

**Lire les notes (parent).** Par matière : nom, moyenne à l'encre, puis les évaluations. **Une note
s'écrit à l'encre**, quelle qu'elle soit. La moyenne de la classe se lit à côté, en encre douce.

**Devoirs.** Liste par date de remise : « Pour demain », « Cette semaine », « Plus tard ». Ligne : matière,
titre, pastille de remise. Fiche : consigne, pièces jointes (icône trombone), puis les rendus avec leur
statut.

**Bulletins.** Tableau par classe et par période : élève, état, action. « Publier les bulletins de CE1-B »
est l'action pleine. Le PDF (`@react-pdf`) reprend l'encre, le turquoise et Fraunces pour le nom de l'école
seulement ; son contenu ne change pas.

## Statuts et mots

| Sujet | Base | Mot | Sens |
|---|---|---|---|
| Rendu | `PENDING` | À rendre | prévu |
| | `SUBMITTED` | Rendu | fait |
| | `LATE` | Rendu en retard | à surveiller |
| Bulletin | `NO_GRADES` | Sans note | sans suite |
| | `READY` | Prêt | prévu |
| | `ISSUED` | Publié | fait |
| | `OUTDATED` | À refaire | à surveiller |

## États

- Aucune évaluation : illustration `aucune-note`, « Aucune évaluation ce trimestre. », « Créer une
  évaluation ».
- Aucun devoir (parent) : illustration `aucun-devoir`, « Pas de devoir pour l'instant. »
- Période fermée : le tableau se lit mais ne s'écrit plus ; on dit pourquoi en haut.
- Bulletin en cours de fabrication : le bouton tourne ; le fichier s'ouvre quand il est prêt.

## Mouvement

Aucun dans le tableau de saisie : la vitesse prime. Publication : confirmation, puis notification
« Bulletins publiés ».

## C'est fini quand

- [ ] Aucune note en couleur.
- [ ] « Publié » et « À refaire » ne se confondent plus.
- [ ] La saisie de 25 notes se fait au clavier seul.
- [ ] Plus d'emoji ni de « ✓ » en texte dans `pedagogy/`.
