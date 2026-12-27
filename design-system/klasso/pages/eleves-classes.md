# Élèves, classes, familles, équipe

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** La direction et le secrétariat, sur ordinateur, qui cherchent quelqu'un ou mettent une liste à
jour. L'enseignant, qui consulte sa classe.

## Aujourd'hui

- Liste des élèves : initiales sur des pastels tirés au sort (mauve, jaune, bleu, rose…), lien « Voir » en
  bout de ligne, adresse du parent en gris sur toute la largeur, deux listes déroulantes du navigateur.
- Trois styles d'en-tête de tableau selon la page (`bg-slate-50` en capitales, `bg-slate-50` simple,
  `bg-muted/50`).
- Fiche d'un élève, d'une classe, d'un devoir, d'une facture : quatre mises en page ; le modèle partagé
  `DetailPage` ne sert qu'une fois.
- `/classes` ajoute `container px-4 py-8` par-dessus les marges de la coque : la page est plus étroite que
  les autres.
- Mobile : « Nom Prénom » dans la liste, « Prénom Nom » sur l'accueil ; une carte locale nommée `Card` dans
  `classes/index.tsx` ; neuf couleurs de niveau en dur.

## Disposition

**Liste (élèves, enseignants, parents, inscriptions).**

- Haut de page : titre, phrase d'aide, puis à droite l'action pleine (« Nouvel élève ») et les actions de
  contour (« Importer un fichier »).
- Une ligne de filtres : recherche (largeur fixe de 20 rem), puis les listes `Select` ; les filtres actifs se
  lisent en pastilles que l'on retire d'un clic.
- Tableau : en-tête sur `--surface-sunken`, libellés en casse de phrase de 14 px ; lignes de 44 px ; la ligne
  entière s'ouvre ; survol sur `--action-primary-soft`. Colonnes : photo ou initiales et nom, classe,
  parent (nom, pas l'adresse), date de naissance.
- Sélection de plusieurs lignes : une barre d'actions apparaît en bas, collée, avec le nombre choisi.
- Sous 768 px : le tableau devient une liste de lignes de 64 px (nom, classe), sans défilement de côté.

**Fiche (élève, classe).** Un modèle : en-tête avec photo, nom en titre, pastille de statut, actions ;
onglets ; contenu en sections sur le papier, pas en cartes. `DetailPage` devient ce modèle partout.

**Classes** (ADR 0023). Des cartes : signe, nom, niveau et nombre d'élèves, un menu `⋯`, puis les liens de tous
les jours (appel, notes, emploi du temps ; pas de notes au jardin d'enfants). Les classes d'un même niveau ont la
même teinte ; le niveau est écrit à côté.

**Fiche d'un élève** (ADR 0023). La santé d'abord, puis deux colonnes : les parents et la famille, l'identité et la
scolarité. En haut, « Bulletin », « Sommes dues » et « Modifier » ; « Archiver » est dans le menu. Ce que personne
n'a rempli tient en une ligne : « Non renseigné : … ».

**Passage de classe.** Les étapes existantes ne changent pas ; elles prennent le modèle d'assistant de
`premiers-pas.md` (une étape par écran, « Étape 2 sur 3 »).

**Import d'un fichier.** Trois temps lisibles : déposer, vérifier (lignes en erreur en « demande une
action », remarques en « prévu »), confirmer.

## Statuts et mots

Élève actuel : pas de pastille. Ancien élève : « sans suite ». Toujours « Prénom Nom ».
Jardin d'enfants : « enfant », « groupe », « animateur », comme le fait déjà le menu.

## États

- Vide : illustration `aucun-eleve`, « Aucun élève pour l'instant. Importez votre liste, ou ajoutez le
  premier. », avec les deux boutons.
- Recherche sans résultat : pas d'illustration ; « Aucun élève ne correspond à “karim”. » et « Effacer la
  recherche ».
- Chargement : `TableSkeleton` à la hauteur des vraies lignes.

## Mouvement

Aucun à l'affichage. La barre de sélection monte en 180 ms. Suppression : confirmation, vibration
« avertissement » sur le mobile.

## C'est fini quand

- [ ] Un seul style d'en-tête de tableau sur le site.
- [ ] Plus aucun `<select>` du navigateur dans ces pages.
- [ ] Les quatre fiches (élève, classe, devoir, facture) partagent le même modèle.
- [ ] La liste des élèves se lit sur un téléphone sans défilement de côté.
