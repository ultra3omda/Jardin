# Menu, barres et recherche

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Elle régit ce qui entoure toutes les pages.

**Pour qui.** Tous les rôles. Le menu suit le rôle et le type d'école (`lib/nav/school-menu.ts`,
`lib/nav/menu.ts`, `apps/mobile/lib/tabs.ts`) : cette logique ne change pas.

## Aujourd'hui

- Site : menu noir `#0f1419` à deux niveaux (`sidebar.tsx`, `domain-rail.tsx`, `domain-panel.tsx`), texte
  `#c8cdd6` écrit en dur, titre de section en capitales, libellés du rail à 11 px.
- Site : bandeau de démonstration rose en haut de chaque page ; pastille de non-lus rouge.
- Mobile : jusqu'à sept onglets, libellés à 10 px ; « Élèves », « Classes », « Pédagogie » se serrent.
- Mobile : sept modèles de haut d'écran ; l'attente avant l'entrée est sur fond noir alors que l'écran de
  lancement est crème.
- Pas de fil d'Ariane ; `BackLink` dans 13 fichiers.

## Disposition

**Site, ordinateur.** Menu à deux niveaux conservé, fond `--surface-nav`. Rail : icône de 24 px et libellé de
12 px ; domaine choisi sur `--surface-nav-active`, texte blanc. Volet : titre du domaine en casse de phrase,
14 px, `--text-on-nav-muted` ; page choisie sur `--surface-nav-active`.

Un domaine d'une seule page est un lien vers elle, sous le nom de cette page (« Mes factures ») : il n'ouvre pas de volet, et le menu se réduit
alors au rail. De là, choisir un autre domaine ouvre son volet **par-dessus** la page ; Échap, un appui
ailleurs ou le choix d'une page le referme. Dans un domaine de plusieurs pages, le volet reste en place.

Un volet de plus de six pages est rangé par sujet, sous de petits titres (« Familles », « Caisse et dépenses »,
« Klasso »). Les pages d'une même chose partagent une seule entrée : la cantine en a une, et ses cinq pages
sont des liens sous son titre (`LinkTabs`). Chaque page garde son adresse (ADR 0023).

**Site, téléphone.** Le tiroir (`phone-menu.tsx`) garde sa forme ; il reprend les mêmes couleurs et s'ouvre
en 240 ms.

**Barre du haut.** Posée sur le papier, sans carte autour : recherche (ouvre la palette, `Ctrl K`), cloche,
personne. Sous le nom de la personne : son profil, sa langue, la sortie. Le compteur de la cloche est turquoise.

**Mobile.** Cinq onglets au plus, libellés de 12 px, cible de 48 px. Ce qui dépasse va dans « Plus »
(l'écran `manage` pour l'équipe, la grille de raccourcis pour le parent).

| Rôle | Onglets |
|---|---|
| Direction | Accueil, Élèves, Messages, Notifications, Plus |
| Enseignant, éducateur | Accueil, Groupes, Journal, Messages, Plus |
| Parent | Accueil, Journal, Messages, Notifications, Profil |
| Personnel | Accueil, Messages, Notifications, Profil |

L'onglet choisi : icône et libellé en couleur d'action, sans fond coloré.

**Haut d'écran mobile.** Un seul composant, deux formes : écran d'onglet (titre Fraunces de 28 px dans la
page) et écran de pile (barre native avec retour et titre de 18 px).

**Bandeau de démonstration.** Une `Notice` « prévu », fermable pour la session, au-dessus du contenu.

## États

- Menu en cours de chargement : squelette de six lignes sur fond nuit, pas de menu vide.
- Hors ligne (mobile) : bandeau « Pas de connexion. Ce que vous voyez date de 14 h 05. »
- Écran d'attente avant l'entrée : fond papier, logo, sans roue pendant la première seconde.

## Mouvement

Changement de domaine dans le rail : le volet change sans glisser. Palette : fondu de 180 ms. Onglets du
mobile : fondu de 120 ms et vibration « sélection ».

## C'est fini quand

- [ ] Aucune couleur en dur dans `components/app-shell/` ni `components/tab-bar.tsx`.
- [ ] Aucun libellé sous 12 px, aucun en capitales.
- [ ] Le menu se lit à 4,5 : 1 sur fond nuit, y compris avec la couleur d'une école.
- [ ] Cinq onglets au plus sur un téléphone de 360 px, en français et en arabe.
- [ ] Un seul modèle de haut d'écran par plateforme.
