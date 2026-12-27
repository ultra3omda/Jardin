# Accueil de la direction et de l'équipe

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** La direction, sur ordinateur le matin, sur téléphone dans les couloirs. Elle veut savoir en dix
secondes ce qui demande son attention.

## Aujourd'hui

- `components/dashboard/school-dashboard.tsx` : bonjour, « À traiter aujourd'hui », quatre chiffres, quatre
  raccourcis, puis absences et annonces. Le contenu par rôle vient de `lib/dashboard/config.ts` : à garder.
- Les quatre chiffres portent chacun une vignette d'icône en dégradé (bleu, vert, orange, jaune) :
  `kpi-card.tsx`, dix couleurs hors jetons.
- Tout est carte blanche de même rayon : « à traiter », chiffres, raccourcis, panneaux se valent à l'œil.
- Absences du jour : quatre tuiles pastel (vert, rouge, jaune, gris) redéfinies dans `absences-panel.tsx`.
- Mobile (`team-dashboard.tsx`) : même grille de chiffres, un bloc noir « Mes outils », chiffres en Fraunces.

## Disposition

De haut en bas, sur le site :

1. **Bienvenue** (`welcome.tsx`) : « Bonjour, Hatem » ou, dès 18 h, « Bonsoir, Hatem » sur fond de nuit ; la date
   et le nom de l'école ; la journée en une phrase, tirée des chiffres déjà lus. À côté, la cour de l'école vue par
   trois arcs (un seul sur un téléphone). **Jamais un adulte** : on le prendrait pour la personne saluée (ADR 0024).
   C'est la seule bande de couleur du back-office, la même pour tous les rôles, chacun avec son image.
2. **À traiter aujourd'hui** : une carte. Une ligne par sujet : point de statut, titre, une
   précision, un bouton de contour qui dit quoi faire (« Relancer », « Voir », « Répondre »). Cinq lignes au
   plus, les plus graves en haut. Vide : « Rien à traiter ce matin. » et l'illustration `rien-a-traiter`.
3. **Raccourcis**, à côté sur un grand écran, dessous sinon : des tuiles, un signe et deux ou trois mots.
4. **Quatre chiffres**, une carte chacun, sur la teinte de ce qu'elle compte : libellé, chiffre, précision, et le
   signe dans sa porte. Quand le chiffre est une part d'un tout (présence, moyenne sur 20), le bord de la porte se
   remplit d'autant. Le chiffre lui-même reste à l'encre : il informe, ce n'est pas un statut. La carte est un lien
   vers sa page. La console de Klasso garde la bande à filets.
5. **Deux colonnes** : absences du jour (compte par statut en pastilles, puis les noms) et annonces.

Sur le mobile : 1, 2, puis les chiffres en grille de deux, les absences, les annonces. « Mes outils » devient
l'onglet « Plus ».

**L'écran « Plus » de la direction (`manage`).** Lignes de liste groupées par domaine : icône au trait sur
fond en retrait, titre, chevron. Plus de vignette de couleur par outil (24 couleurs en dur dans
`lib/manage-hub.ts`), plus de phrase sous chaque titre.

## Statuts et mots

Retards de paiement : « demande une action ». Absence sans motif : « à surveiller ». Rendez-vous demandé,
congé à valider : « prévu ». Les montants s'écrivent `2 498,000 TND`.

## États

- Chargement : squelette de trois lignes dans « À traiter », quatre cartes grises.
- Erreur d'un panneau : le panneau seul dit « n'a pas pu être chargé » et propose « Réessayer ».
- École neuve : « À traiter » propose les étapes qui restent de `premiers-pas.md`.

## Mouvement

La seule entrée orchestrée de l'application : les lignes de « À traiter » arrivent l'une après l'autre
(40 ms d'écart), au premier affichage seulement.

## C'est fini quand

- [ ] Aucune classe de couleur hors jetons dans `components/dashboard/`.
- [ ] La couleur d'un chiffre vient des teintes de catégorie (`lib/dashboard/figure-looks.ts`), jamais d'un statut.
- [ ] L'accueil d'une école de démonstration tient sur un écran de 1280 × 800 jusqu'aux chiffres.
- [ ] Chaque ligne de « À traiter » mène à une page filtrée sur le sujet.
