# Paramètres de l'école

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** La direction, quelques fois par an : identité de l'école, couleurs, matières, périodes,
imports, journal d'activité.

## Aujourd'hui

- Largeurs de page différentes d'un écran à l'autre (`max-w-2xl` à `max-w-7xl`, centré ou non).
- Couleurs de l'école : le titre de page est hors modèle ; l'aperçu ne montre pas un vrai écran.
- Périodes : « ouverte » verte, « fermée » ardoise, dans leur propre table.
- Matières : une icône saisie en emoji par l'école, avec 📘 par défaut.
- Imports : état vide en texte simple.

## Disposition

Toutes les pages de réglages : **une colonne de 44 rem**, alignée au début, sections sur le papier.
Chaque section : titre, une phrase qui dit à quoi sert le réglage, les champs, et **son** bouton
« Enregistrer », inactif tant que rien n'a changé.

- **Établissement** : nom, type, adresse, année en cours, fuseau.
- **Couleurs et logo** : choix de la couleur, et à côté un **aperçu vivant** fait de vrais composants
  (bouton plein, lien, onglet choisi, pastille « présent » pour montrer qu'elle ne change pas). Si la
  couleur est trop pâle, on montre la teinte assombrie qui sera employée pour le texte.
- **Matières** : liste ordonnable ; nom, coefficient. L'icône se choisit dans une liste d'icônes Lucide ;
  un emoji déjà saisi par une école reste affiché tant qu'elle ne l'a pas changé.
- **Périodes** : tableau, avec « Fermer la période », qui dit ce que cela bloque.
- **Imports** : même parcours en trois temps que dans `eleves-classes.md`.
- **Journal d'activité** : tableau dense (qui, quoi, quand), filtres par personne et par date.

## Statuts et mots

Période : « Ouverte » fait, « Fermée » sans suite. Import : ligne en erreur « demande une action »,
remarque « prévu », ligne ignorée « sans suite ».
Jamais « tenant », « slug », « branding » : « école », « adresse de l'école », « couleurs et logo ».

## États

- Saisie non enregistrée et départ : question existante (`useUnsavedChanges`).
- Enregistrement : le bouton tourne, puis « Enregistré » en notification.
- Aucun import : illustration `aucun-import`, « Aucun fichier importé. », « Importer un fichier ».

## Mouvement

L'aperçu des couleurs change en 180 ms. Réordonner une matière : la ligne suit le doigt ; à défaut de
glisser, deux boutons « Monter » et « Descendre » (clavier, « réduire les animations »).

## C'est fini quand

- [ ] Une seule largeur pour toutes les pages de réglages.
- [ ] L'aperçu des couleurs est fait de vrais composants.
- [ ] Aucun mot technique dans ces pages, dans les quatre langues.
