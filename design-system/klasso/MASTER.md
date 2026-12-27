# Klasso V8 « Liaison » — système de design

> **Statut : validé par le propriétaire le 26 décembre 2026** (ADR 0020). Il s'applique vague par vague
> (`PLAN.md`) ; `docs/design-system.md` (V7 « Médina ») décrit ce que le code contient encore, jusqu'à la
> dernière vague.
>
> **Comment s'en servir.** Avant de toucher un écran : lire ce fichier, puis `pages/<vue>.md` s'il existe.
> La fiche de la vue l'emporte sur ce fichier ; ce fichier l'emporte sur l'habitude.
> Les valeurs vivent dans `tokens.json` (`tokens.css` en est tiré) ; `preview.html` les montre.

---

## 1. Ce que l'audit a trouvé

Relevé du 25 décembre 2026 sur `fatma` : lecture du code, et photos de 30 écrans en préprod.

| | Site (`apps/web`) | Mobile (`apps/mobile`) |
|---|---|---|
| Socle | Next.js 14, Tailwind, lucide-react, next-intl | Expo 54, React Native 0.81, styles en ligne, Ionicons |
| Écrans | 90 pages | 62 écrans |
| Couleur d'action | turquoise `#0b7375` | corail `#c8390e` |
| Fond de page | `#f4f4ef` | `#f7f2e9` |
| Titre de page | Public Sans gras | Fraunces |
| Couleurs écrites en dur | 366 classes hors jetons dans 70 fichiers, 35 codes hexadécimaux | 38 dans les écrans, une cinquantaine de lignes dans `lib/`, 7 corails différents |
| Tables « statut → couleur » | 27, chacune dans son fichier | 17 |
| Pastille de statut partagée | aucune | 5 composants concurrents |
| Cartes | 73 refaites à la main, 14 avec `Card` | 6 sortes de carte |
| Haut de page | 7 écritures du titre | 7 modèles |
| Illustrations | aucune | aucune |
| Mouvement | aucune bibliothèque ; la règle « réduire les animations » existe | Reanimated installé, jamais importé ; « réduire les animations » jamais lu |
| Retour au toucher | sans objet | pas de vibration ; un seul bouton sur 48 réagit à l'appui sur iPhone |
| Police du texte | Public Sans | 449 textes pour 82 polices déclarées : la plupart tombent sur la police du téléphone |
| Arabe | Markazi Text, IBM Plex Sans Arabic | aucune police arabe embarquée |

Les deux applications sont saines sur l'essentiel : états vides et d'erreur présents presque partout, squelettes,
contrastes mesurés par des tests, quatre langues. Ce qui manque est **une seule identité et une seule façon
de dire les choses**.

## 2. L'idée

**Un seul carnet, trois lecteurs.** Le cahier de liaison est l'objet que la direction, l'enseignant et le
parent se passent déjà. Klasso en est la version vivante : même papier, même encre, même titre en haut
de la page, que l'on soit au bureau ou devant le portail de l'école.

Trois décisions en découlent :

1. **Une identité, deux plateformes.** Le site et le mobile partagent couleurs, polices, formes et mots.
   Cela revient sur la décision du 24 mai 2026 (turquoise sur le site, corail sur le mobile).
2. **La couleur a un seul métier à la fois.** Le turquoise agit. Six couleurs de statut informent.
   Le corail décore. Aujourd'hui le corail sert aux liens à côté du rouge des retards : on ne les distingue pas.
3. **Chaque rôle ouvre sur ce qui le concerne.** La direction : ce qu'il y a à traiter. L'enseignant : sa
   classe du jour. Le parent : la journée de son enfant, dans l'ordre où elle s'est passée.

Le seul élément qu'on doit retenir en fermant l'application est **le fil du jour** (§ 7.4). Tout le reste
est sobre.

## 3. Pour qui

| Rôle | Appareil | Densité | Hauteur de ligne | Premier écran |
|---|---|---|---|---|
| Parent | téléphone | faible | 64 px | la journée de l'enfant, puis ce qu'il doit faire |
| Enseignant, éducateur | téléphone, tablette | moyenne | 56 px | ses groupes du jour, l'appel à un geste |
| Personnel | téléphone, poste partagé | faible | 56 px | son seul métier (cantine, transport, infirmerie) |
| Direction | ordinateur | forte | 44 px | à traiter aujourd'hui, puis quatre chiffres |
| Commercial | ordinateur, téléphone | moyenne | 56 px | ses écoles et leur avancement |
| Équipe Klasso | ordinateur | forte | 44 px | toutes les écoles |

Quand deux rôles lisent la même donnée, on fait deux vues, pas un compromis.

## 4. Couleur

Valeurs exactes et rapports de contraste : `tokens.json`, `preview.html`.

### 4.1 Les rôles

| Rôle | Jeton | Valeur | Usage |
|---|---|---|---|
| Papier | `--surface-page` | `#F8F6F1` | fond de page, site et mobile |
| Carte | `--surface-card` | `#FFFFFF` | cartes, champs, feuilles |
| En retrait | `--surface-sunken` | `#F1EEE6` | en-tête de tableau, piste d'onglets, squelette |
| Nuit | `--surface-nav` | `#0F2A32` | accueil du soir, blocs sombres, notification |
| Encre | `--text-default` | `#14262E` | titres et texte (15,6 : 1) |
| Encre douce | `--text-muted` | `#4A5A63` | aides, dates, légendes (7,2 : 1) |
| Filet | `--border-hairline` | `#E5E0D5` | contour de carte, séparateur |
| Contour | `--border-control` | `#7B878C` | contour de champ (3,7 : 1) |
| Action | `--action-primary` | `#0B7375` | boutons, liens, focus, élément choisi (5,6 : 1) |
| Étincelle | `--brand-spark` | `#F2683F` | logo, illustrations, en-tête d'entrée |

- **Les gris sont chauds.** Plus de gris ardoise (`slate`, 110 emplois) sur papier crème.
- **Le corail ne dit rien.** Jamais un bouton, un lien, un bouton radio, un statut, un compteur.
- **Un compteur de non-lus est turquoise**, pas rouge : un message non lu n'est pas une erreur.
- **Le noir pur disparaît** du menu (`#0f1419`) : la structure prend la couleur de la marque, en très sombre.
- L'application reste claire. Les variables `.dark` du site, que rien n'allume, sont retirées.

### 4.2 Les six sens d'un statut

| Sens | Jetons | Forme | Texte | Fond |
|---|---|---|---|---|
| Fait | `--status-positive-*` | coche | `#1B6B3F` | `#E4F3E9` |
| À surveiller | `--status-caution-*` | horloge | `#855200` | `#FCEFD2` |
| Demande une action | `--status-negative-*` | triangle, croix | `#B3261E` | `#FCE8E5` |
| Prévu | `--status-info-*` | « i » | `#1F5C9E` | `#E4EEF9` |
| Repos | `--status-rest-*` | lune | `#5A4AA3` | `#ECE9F8` |
| Sans suite | `--status-neutral-*` | tiret | `#4A5A63` | `#ECEFEF` |

**Une forme, un mot, une couleur** : la couleur seule ne dit jamais rien (daltonisme, impression en noir).
Chaque sens a quatre jetons : `fg` (texte et icône), `bg` (fond), `dot` (point, barre, jauge), `solid`
(fond plein, rare).

### 4.3 Où se range chaque statut de Klasso

Ce tableau remplace les 44 tables de couleurs du code. Les noms sont ceux de la base.

| Domaine | Fait | À surveiller | Demande une action | Prévu | Repos | Sans suite |
|---|---|---|---|---|---|---|
| Présence | `PRESENT` | `LATE` | `ABSENT` | | | `EXCUSED` |
| Facture, échéance | `PAID` | `PARTIAL` | `OVERDUE` | `PENDING` | | `CANCELLED` |
| Paiement | `PAID` | `PENDING` | `FAILED` | | | `REFUNDED` |
| Abonnement de l'école | `ACTIVE` | | `PAST_DUE` | `TRIALING` | | `CANCELED` |
| Devoir rendu | `SUBMITTED` | `LATE` | | `PENDING` | | |
| Bulletin | publié | à refaire | | prêt | | sans note |
| Humeur | `HAPPY` | `UPSET` | `SICK` | `CALM` | `TIRED` | |
| Repas du journal | | « N'a pas mangé » | | | | (jauge, § 7.4) |
| Sieste du journal | | | | | toujours | « N'a pas dormi » |
| Réservation de cantine | `SERVED` | | | `RESERVED` | | `CANCELLED` |
| Rendez-vous | `CONFIRMED` | `NO_SHOW` | | `REQUESTED` | | `CANCELLED`, `COMPLETED` |
| Congé | `APPROVED` | | `REJECTED` | `PENDING` | | |
| Contrat | `ACTIVE` | | | | | `ENDED` |
| Discipline | | `MINOR` | `MAJOR`, `SUSPENSION` (plein) | | | |
| Sécurité | | `MEDIUM` | `HIGH` (plein) | `LOW` | | |
| Incident | `RESOLVED` | `OPEN` | | | | |
| Infirmerie | retour en classe | rentré à la maison | urgence | orienté | | |
| Santé | | | allergie, traitement | | | |

Trois règles de bon sens pour des écrans qui rassurent :

- **Un repas et une sieste sont des quantités, pas des jugements.** On montre une jauge dans une couleur
  calme, jamais du rouge parce qu'un enfant de trois ans a peu mangé.
- **Une note sur 20 s'écrit à l'encre.** Pas de note rouge ou verte ; seule la pastille d'appréciation,
  quand elle existe, prend une couleur.
- **Une catégorie n'est pas un statut.** Matière, type d'activité, domaine d'observation, type d'événement :
  une icône et un mot, sur fond en retrait. Les 33 couleurs de matières et les 7 d'observations disparaissent,
  sauf dans la grille de l'emploi du temps, qui garde huit teintes pâles fixes (`pages/emploi-du-temps.md`).

### 4.4 La couleur d'une école

Une école peut remplacer **l'action seule** (`Tenant.brand`). Le calcul existant reste (`brandOf`,
`brand-style-tag.ts`, `buildTheme`) : texte sur le bouton, teinte du lien, fond doux. Les statuts, le papier
et l'encre ne changent jamais. Sur le mobile, 73 emplois directs du corail (`colors.ambre[…]`,
`colors.action`) ne suivent pas la couleur de l'école aujourd'hui : ils passent tous par `theme`.

## 5. Typographie

| Rôle | Police | Site | Mobile | Graisse |
|---|---|---|---|---|
| Titre de page | Fraunces | 30 / 38 (24 / 32 sous 640 px) | 28 / 34 | 600 |
| Titre de section | Public Sans | 18 / 26 | 18 / 26 | 600 |
| Titre de carte | Public Sans | 16 / 24 | 16 / 24 | 600 |
| Texte | Public Sans | 16 / 24 ; 14 / 20 dans un tableau | 16 / 24 | 400 |
| Libellé de champ, bouton | Public Sans | 14 / 20 | 16 / 24 | 500, 600 |
| Aide, date | Public Sans | 14 / 20 | 14 / 20 | 400 |
| Pastille, onglet du bas | Public Sans | 12 / 16 | 12 / 16 | 600 |

- **Fraunces n'écrit que le titre de la page** (et le mot « Klasso »). Jamais un chiffre, un tableau, une carte.
- **Les chiffres sont en Public Sans, à chasse fixe** (`tabular-nums`). Un montant s'écrit toujours de la
  même façon : `2 498,000 TND`, espace fine pour les milliers (aujourd'hui `1136,000` voisine `2 498,000`).
- **12 px est le plancher**, réservé aux pastilles et aux onglets. Rien de ce qu'un parent doit lire ne
  descend sous 14 px. Les tailles hors échelle (13 et 15 px, 256 emplois sur le mobile ; 10 et 11 px sur le
  site) rejoignent l'échelle.
- **Pas de libellé en capitales** : 36 emplois sur le site (en-têtes de tableau, sections du menu).
- **Sur le mobile, tout texte passe par un composant `Text` du système**, qui pose la police : aujourd'hui
  la plupart tombent sur la police du téléphone.
- **Arabe** : Markazi Text pour le titre de page, IBM Plex Sans Arabic pour le reste, un cran de taille
  au-dessus, interligne 1,8, aucun espacement de lettres. Sur le mobile : titre en Markazi Text 600 à
  32 / 46 (un cran au-dessus de 28 / 34, comme le site), le reste en IBM Plex Sans Arabic à la taille
  et à la graisse du texte latin, lignes un quart plus hautes (16 / 30). Un texte sans lettre arabe
  (un nom, un montant) garde Fraunces et Public Sans. Les quatre fichiers ne sont chargés que si
  l'application est en arabe, en même temps que les polices latines quand elle s'ouvre en arabe. Un
  téléphone les a dans l'application : sa première page les attend, une seconde au plus. Un navigateur
  n'attend pas. Jusqu'à leur arrivée, ou s'ils n'arrivent pas, l'arabe s'écrit avec la police du
  téléphone (`arabicTextVariants`, `apps/mobile/lib/arabic-fonts.ts`).
- Un `h1` par page, puis `h2`, `h3` dans l'ordre.

## 6. Espace, formes, relief

**Espace.** Grille de 4 px : 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Marge de page : 16 px sur un téléphone,
24 px sur une tablette, 32 px au-delà ; largeur utile 1280 px au plus. Une carte : 16 px sur un téléphone,
20 px au-delà. Entre deux cartes : 16 px. Entre deux sections : 32 px.

**Formes.** Le rayon dit ce qu'est l'objet.

| Objet | Jeton | Rayon |
|---|---|---|
| Case à cocher, vignette | `--radius-mark` | 6 px |
| Bouton, champ, onglet | `--radius-control` | 10 px |
| Carte, tableau, ligne de liste | `--radius-container` | 14 px |
| Fenêtre, feuille, menu | `--radius-floating` | 20 px |
| Pastille, photo | `--radius-pill` | rond |

**Relief.** Ce qui est posé n'a pas d'ombre : un filet suffit. L'ombre dit « je flotte ».

| Niveau | Jeton | Pour |
|---|---|---|
| Posé | `--elevation-flat` | cartes, tableaux, listes |
| Levé | `--elevation-raised` | barre collante, carte cliquable survolée |
| Flottant | `--elevation-floating` | menu, bulle, notification |
| Fenêtre | `--elevation-modal` | fenêtre, feuille, avec un voile `--surface-scrim` |

**Tout n'est pas une carte.** Une carte isole un objet que l'on peut ouvrir ou sur lequel on agit. Un titre, un
paragraphe se posent sur le papier. Sur l'accueil d'une école, chaque panneau et chaque chiffre s'ouvre : ce
sont des cartes (ADR 0022).

**Cibles tactiles.** 44 px au moins sur le site, 48 px sur le mobile. Le bouton par défaut du site passe de
40 à 44 px.

Les côtés sont logiques partout (`ms-`, `pe-`, `marginStart`) : l'arabe se retourne tout seul.

## 7. Composants

Un composant existe une fois par plateforme, avec le même nom et les mêmes variantes des deux côtés.

### 7.1 Ce qui manque et doit être créé

| Composant | Site | Mobile | Remplace |
|---|---|---|---|
| `StatusChip` | `components/ui/status-chip.tsx` | `ui-mobile` (existant, à refondre) | 27 + 17 tables de couleurs, 5 pastilles mobiles |
| `Surface` (carte) | `components/ui/card.tsx`, à généraliser | `Card` | 73 cartes à la main, 6 sortes de carte |
| `Select` | `components/ui/select.tsx` | `Picker` (existant) | 77 `<select>` du navigateur, 14 styles de champ |
| `DataTable` | un seul en-tête | sans objet | 3 styles d'en-tête |
| `Notice` | `components/ui/alert.tsx`, à généraliser | `notice.tsx` | encadrés bleus, ambre, rouges écrits à la main |
| `Illustration`, `Film` | `components/ui/illustration.tsx`, `film.tsx` | `picture` de `EmptyState`, `components/ui/film.tsx` | faits (ADR 0019) |
| `DayThread` (le fil du jour) | `components/journal/` | `components/school-life/` | le tableau « Humeur / Repas / Sieste » |
| `Toast` | existant | à créer | rien sur le mobile |
| `Text` | sans objet | `ui-mobile` | 449 `<Text>` sans police |
| `Icon` | lucide-react | **lucide-react-native** | Ionicons, et une vingtaine d'emojis utilisés comme icônes |

### 7.2 États de chaque composant interactif

| État | Bouton plein | Bouton contour | Champ | Ligne de liste |
|---|---|---|---|---|
| Repos | fond action | filet de contour | contour `--border-control` | fond carte |
| Survol (site) | action foncée | fond en retrait | contour foncé | fond `--action-primary-soft` |
| Appui | action très foncée, échelle 0,98 | fond en retrait, échelle 0,98 | | fond doux ; vibration « sélection » sur mobile |
| Focus clavier | anneau de 2 px, décalé de 2 px | pareil | anneau et contour action | anneau |
| Inactif | fond en retrait, texte éteint | pareil | fond en retrait | texte éteint |
| Chargement | garde sa largeur, roue, ne répond plus | pareil | | squelette |
| Erreur | | | contour rouge, message dessous, lié au champ | |

L'inactif se dit par la couleur, jamais par une opacité (0,4, 0,5 et 0,6 se côtoient aujourd'hui).

### 7.3 Règles de composition

- **Un seul bouton plein par écran** : l'action attendue. Les autres sont en contour ou en texte.
- **Une ligne de tableau s'ouvre en cliquant dessus** ; le lien « Voir » en bout de ligne disparaît.
- **Une ligne, un menu** (ADR 0023) : ce qu'on peut faire d'une ligne tient derrière un bouton `⋯`
  (`RowMenu`, `EditMenu`), ce qui supprime en dernier et en rouge. Seule l'action de tous les jours garde son
  bouton (« Encaisser », « Écrire »).
- **Sur un téléphone, une ligne garde** ce qui la nomme, une seule chose importante et son menu. Les autres
  colonnes (`WIDE_ONLY`) s'écrivent sous le nom (`UnderName`). Le menu ne sort jamais de l'écran.
- **Le titre d'une page est au-dessus de ses onglets** et ne change pas avec eux ; un onglet a un titre de second
  niveau.
- **Haut de page unique** : titre Fraunces, une phrase d'aide, les actions à droite (en bas sur un téléphone).
  `PageHeader` sur le site, `ScreenHeader` sur le mobile, et rien d'autre.
- **Photo d'un enfant ou initiales** : fond `--action-primary-soft`, lettres action. Plus de pastels tirés au sort.
- **Bandeau de démonstration** : `Notice` « prévu » (bleu), pas un bandeau rose qui ressemble à une erreur.
- **Ce que l'on presse** (fermer, chercher, `⋯`) : icône Lucide, trait de 2 px, 20 px dans le texte, 24 px dans
  un bouton rond. Une icône seule a un nom lisible par un lecteur d'écran. Aucun emoji ne sert d'icône (il
  change d'un téléphone à l'autre).
- **Ce dont on parle** (domaine du menu, chiffre, raccourci, classe, titre de page), sur le site : un signe de
  Klasso, en couleurs, dans sa porte (`PictoArch`, `components/pictos/`). Il ne se presse pas seul et le mot est
  toujours à côté (ADR 0024).
- **Une part d'un tout** remplit le bord de la porte (`ArchGauge`), et le chiffre est écrit à côté.

### 7.4 Le fil du jour

La journée d'un enfant, de haut en bas, comme elle s'est passée : présence, activités, repas, sieste,
humeur, propreté, mot de l'équipe, photo. Une ligne verticale relie des stations rondes.

- Un repas connu (`USUAL_MEALS`) dessine une jauge de quatre segments ; une sieste connue (`USUAL_NAPS`) une
  barre de durée. Un texte libre s'affiche tel quel. **Rien ne change dans la base.**
- L'humeur est une icône Lucide et un mot, plus un emoji.
- Le même composant sert au parent (lecture) et à l'éducateur (saisie : chaque station ouvre son choix).

## 8. Mouvement et retours

**Rien ne bouge tout seul.** Un mouvement répond à un geste ou annonce un changement d'état.

| Jeton | Durée, courbe | Pour |
|---|---|---|
| `--motion-press` | 120 ms, standard | survol, appui, bascule |
| `--motion-reveal` | 180 ms, entrée | menu, bulle, pastille qui change, squelette vers contenu |
| `--motion-surface` | 240 ms, entrée | fenêtre, feuille, changement d'écran |
| `--motion-leave` | 120 ms, sortie | toute disparition |

1. **La sortie est plus courte que l'entrée.** Rien ne dépasse 320 ms.
2. **On anime l'opacité et la position, jamais la taille d'une boîte** (pas de `width`, `height`, `top`).
3. **Changement d'écran.** Site : immédiat, le contenu remplace son squelette en fondu. Mobile : transition
   de la plateforme pour une pile, fondu de 120 ms entre deux onglets, feuille qui monte pour un formulaire.
4. **Une seule entrée orchestrée par application** : au premier affichage de l'accueil, les lignes « à
   traiter » arrivent l'une après l'autre (40 ms d'écart, cinq au plus). Nulle part ailleurs.
5. **Squelette** : à la forme du contenu, reflet de 1,2 s. Il n'apparaît qu'après 150 ms d'attente et reste
   au moins 300 ms, pour ne pas clignoter. Une roue ne sert que dans un bouton.
6. **Retour au toucher (mobile, `expo-haptics`)** : « sélection » quand un statut change (appel, choix),
   « réussite » quand un enregistrement aboutit, « avertissement » avant une suppression. Jamais au
   défilement, jamais à l'ouverture d'un écran.
7. **Tout élément pressable réagit dans les 100 ms**, sur iPhone comme sur Android.
8. **Tirer pour rafraîchir** sur toute liste du mobile.
9. **« Réduire les animations »** (`prefers-reduced-motion`, `useReducedMotion`) : plus aucun déplacement ;
   les fondus tombent à 0 ; le reflet du squelette s'arrête ; les vibrations restent.
10. Les animations de la page publique (`float`, `glow-pulse`, `reveal`) quittent `globals.css` pour une
    feuille propre à cette page.

## 9. Illustrations et films

Les images et les films de Klasso sont décidés par l'ADR 0019 et décrits dans `assets/ASSETS.md`. Ils sont
dans l'application depuis le 26 décembre 2026 : `Illustration` et `Film` sur le site, `picture` de
`EmptyState` et `Film` sur le mobile.

- **Où** : entrée et premiers pas, états vides, en-têtes de quelques vues de la vie scolaire, site public.
  Jamais dans un tableau, un formulaire, une liste pleine. Une recherche ou un filtre qui ne trouve rien
  garde une icône : l'image dit « il n'y a encore rien ici », pas « rien ne correspond ».
- **Style** : kawaii, choisi par le propriétaire le 26 décembre 2026. Formes rondes, contour net, ombrage
  pastel doux, petites étincelles ; un objet seul a un petit visage. Pas de 3D, pas de rendu réaliste, pas de
  texte dans l'image (quatre langues).
- **Les pastels restent dans les images.** Rose, jaune beurre et menthe n'entrent ni dans les jetons ni dans
  les composants : l'interface garde ses couleurs (§ 4), et le corail n'y dit toujours rien.
- **Ce qu'on dessine** : les objets de l'école tunisienne (cahier et protège-cahier, cartable, ardoise,
  tablier, gamelle, cour et son arbre, portail) et neuf personnages inventés, toujours les mêmes, vus de face
  (`assets/ASSETS.md` § 1.2). Jamais un enfant réel.
- **Sur fond clair seulement** pour les petites images : blanc ou papier. Une surface nuit prend une image
  pleine, dans un cadre.
- **160 px sur une page vide** : l'image accompagne le titre, la phrase et le bouton, elle ne les remplace
  pas. Les grandes scènes sont pour l'entrée, les premiers pas et le site public.
- **Les couleurs des images sont fixes** : elles ne suivent pas la couleur de l'école.
- **Quatre films, pas un de plus** : les trois écrans des premiers pas et la tête du site public. Muets,
  quelques secondes, moins de 800 Ko, chacun avec sa première image. Un film démarre quand il arrive à
  l'écran, jamais sous « réduire les animations », et il a un bouton pour l'arrêter.
- **Technique** : WebP à deux tailles sur le site, une dans le mobile ; des tests tiennent chaque fichier à
  son poids et refusent un fichier qu'aucune page ne montre. Une image a toujours une largeur, une hauteur
  et un texte de remplacement, ou `alt=""` si elle décore. On ne la retourne pas en arabe.

## 10. Mots

Les règles de `docs/design-system.md` § 5 restent : « vous » pour le parent, un verbe pour l'enseignant, des
phrases entières pour la direction, un bouton qui dit ce qui se passe et garde son nom jusqu'au bout, une
erreur qui dit quoi faire, quatre langues. S'y ajoutent :

- Le nom s'écrit partout « Prénom Nom » (aujourd'hui « Nom Prénom » dans les listes, l'inverse sur l'accueil).
- Un statut porte le même mot partout (`pages/` les fixe par domaine).
- Un état vide a un titre, une phrase et, quand c'est possible, **le bouton qui le remplit**.

## 11. Accessibilité (WCAG 2.1 AA)

- Texte à 4,5 : 1, contour de champ et pictogramme porteur de sens à 3 : 1 ; les tests de contraste existants
  s'étendent aux nouveaux jetons.
- Tout se fait au clavier ; le focus se voit toujours ; l'ordre de tabulation suit l'ordre de lecture.
- Une fenêtre retient le focus et le rend à son bouton en se fermant.
- Un statut qui change est annoncé (`role="status"`, `accessibilityLiveRegion`).
- Le texte agrandi par le téléphone ne coupe rien jusqu'à 200 %.
- Page avec `lang` et `dir` ; rien ne bouge sous « réduire les animations ».

## 12. Ce qu'on retire

| # | À éliminer | Mesure d'aujourd'hui |
|---|---|---|
| 1 | Deux marques pour un produit | turquoise sur le site, corail sur le mobile, deux papiers |
| 2 | Corail pour les liens à côté du rouge des retards | accueil du parent, sur le mobile |
| 3 | Couleurs hors jetons | 366 classes dans 70 fichiers ; 7 corails sur le mobile |
| 4 | Une table de couleurs par fichier | 27 sur le site, 17 sur le mobile ; « réussi » vert ou émeraude selon la page |
| 5 | Vignettes d'icône en dégradé arc-en-ciel | les six variantes de `KpiCard` |
| 6 | Chiffres sans intérêt en tête d'accueil | « Mes enfants : 2 » pour un parent |
| 7 | Tout dans des cartes blanches identiques | 73 surfaces à la main, quatre rayons, quatre marges |
| 8 | Libellés en capitales | 36 emplois |
| 9 | Emojis en guise d'icônes | 5 humeurs, 5 activités, trombone, appareil photo |
| 10 | Gris froids sur papier chaud | `slate` 110 fois |
| 11 | Jetons mal nommés, trois écritures de couleur | `terracotta` est turquoise, `ambre` est corail ; HSL, OKLCH et hexadécimal |
| 12 | Listes et dates du navigateur à côté de champs dessinés | 77 `<select>` |
| 13 | Sept hauts de page | sur chaque plateforme |
| 14 | Opacité pour dire « inactif » ou « pâle » | 0,4, 0,5, 0,6 |
| 15 | Bandeau de démonstration rose | lu comme une erreur |
| 16 | Roue au milieu d'une page | 26 `ActivityIndicator` |
| 17 | Appui sans réponse | 47 `Pressable` sur 48 sur iPhone |
| 18 | Pastels tirés au sort pour les initiales | liste des élèves |
| 19 | Journal en tableau « clé : valeur » | remplacé par le fil du jour |
| 20 | Variables `.dark` que rien n'allume, NativeWind configuré et jamais employé | à retirer |

## 13. Du document au code

| Ce document | Site | Mobile |
|---|---|---|
| Couleurs partagées | `packages/shared/src/design-tokens.ts` (un seul jeu, plus de `WEB_` et `MOBILE_`) | le même |
| Variables | `apps/web/app/globals.css` | `packages/ui-mobile/src/tokens/*` |
| Noms de classes | `apps/web/tailwind.config.ts` | `packages/ui-mobile/src/theme.tsx` |
| Garde-fous | `colour-contrast.test.ts`, `design-tokens.test.ts`, plus un test qui refuse une classe hors jetons | `design-tokens.test.ts`, `unreadable-texts.ts`, plus un test qui refuse un code de couleur dans un écran |

Les anciens noms (`ambre-*`, `terracotta`, `navy-*`, `paper-50`) ont servi d'alias le temps que chaque
vue se convertisse. Ils sont retirés depuis le 26 décembre 2026 : une classe qui les emploie ne peint rien,
et les garde-fous la refusent.

**Ce que la refonte ne touche pas** : les routes, les appels à l'API, les règles de rôle, la base, les clés
de traduction existantes (on en ajoute), les garde-fous de saisie (`useUnsavedChanges`, `LeaveQuestion`,
`FormScreen`, `onlyChanged`).

## 14. Les fiches par vue

`pages/INDEX.md` range chacun des 152 écrans dans une fiche. Chaque fiche dit : pour qui, ce qui ne va pas
aujourd'hui, la disposition voulue, les statuts et leurs mots, les états (vide, chargement, erreur), le
mouvement, et à quoi on reconnaît que c'est fini.
