# Site public

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Une directrice ou un directeur d'école qui découvre Klasso, souvent sur téléphone, en français
ou en arabe. La page doit donner envie de demander une démonstration.

## Disposition

Huit sections, sur les jetons de l'application (ADR 0021, ADR 0022). Le texte part toujours du bord de lecture : rien
n'est centré.

1. **Tête de page**, sur une teinte turquoise : « Toute l'école dans un seul cahier », la signature
   « L'école à l'ère numérique » dans les deux langues du pays, un bouton plein (« Demander une démo »), un
   lien vers la journée d'école. Dessous, **l'école en coupe** (`ecole-coupe`) : la classe, le bureau de la
   direction, la salle du jardin d'enfants, l'entrée des parents, l'infirmerie, la cantine et le car. Chaque
   pièce porte la pastille de son module ; on la touche, et une phrase dit ce que Klasso y fait.
2. **Une journée d'école** (`#day`) : le matin l'enseignant, dans la journée la direction, le soir le parent.
   Pour chacun, deux phrases, **son vrai écran** et, le matin et le soir, une scène. Le soir montre le
   journal du jardin d'enfants. Le téléphone posé sur une scène ne cache personne.
3. **Pour qui** (`#segments`) : jardin d'enfants, école primaire, établissement mixte, une grande scène chacun.
4. **Les modules** (`#features`) : quatre panneaux, un par domaine, chacun dans une teinte de catégorie, et
   une icône par module.
5. **Tarifs** (`#pricing`) : le prix de l'école du visiteur d'abord, à régler avec un curseur, puis les trois
   formules ; celle de son école est encadrée et le dit en toutes lettres. Les prix sont écrits dans les textes ; un test les compare à ceux du calcul (`tiers.ts`).
6. **Les données** : la seule bande sombre de la page.
7. **Questions** (`#faq`).
8. **Demander une démo** (`#demo-form`) : à côté du formulaire, ce qui se passe ensuite, en trois étapes.

L'école en coupe est la seule image cliquable de la page : ne pas en faire une seconde.

## Captures

Les écrans montrés sont photographiés dans Klasso, dans chaque langue, avec une école de démonstration
(`public/captures/`, `lib/illustrations/captures.ts`). On les refait quand ces écrans changent. Jamais les
données d'une vraie école. Un dessin se lit de gauche à droite dans toutes les langues : l'école et ses
pastilles ne se retournent pas en arabe.

## Mouvement

Un seul moment : à l'arrivée, l'école monte de 16 px en 320 ms, sauf pour qui a demandé moins de mouvement.
Aucun film sur la page.

## États

- 404 : illustration `page-introuvable`, « Cette page n'existe pas, ou plus. », « Revenir à l'accueil ».
- Formulaire de démonstration : erreurs sous les champs ; réussite sans délai promis.

## C'est fini quand

- [ ] Plus un seul jeton propre à la page publique.
- [ ] Les captures montrent la vraie interface, dans la langue de la page.
- [ ] Lighthouse mobile de `/` reste à 90 ou plus ; la page pèse moins qu'aujourd'hui.
- [ ] Rien ne bouge sous « réduire les animations ».
