# Site public

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Une directrice ou un directeur d'école qui découvre Klasso, souvent sur téléphone, en français
ou en arabe. La page doit donner envie de demander une démonstration.

## Disposition

Huit sections, sur les jetons de l'application (ADR 0021). Le texte part toujours du bord de lecture : rien
n'est centré.

1. **Tête de page** : « Toute l'école dans un seul cahier », la signature « L'école à l'ère numérique » dans
   les deux langues du pays, un bouton plein (« Demander une démo »), un lien vers la journée d'école. À côté,
   **la porte** : un arc en fer à cheval, turquoise, où passe le film `scene-famille`, et devant elle un
   téléphone avec le journal d'un enfant.
2. **Une journée d'école** (`#day`) : le matin l'enseignant, dans la journée la direction, le soir le parent.
   Pour chacun, deux phrases et **son vrai écran**.
3. **Pour qui** (`#segments`) : jardin d'enfants, école primaire, établissement mixte.
4. **Les modules** (`#features`) : un sommaire en quatre groupes, sans icône.
5. **Tarifs** (`#pricing`) : le prix de l'école du visiteur d'abord, à régler avec un curseur, puis les trois
   formules. Les prix sont écrits dans les textes ; un test les compare à ceux du calcul (`tiers.ts`).
6. **Les données** : la seule bande sombre de la page.
7. **Questions** (`#faq`).
8. **Demander une démo** (`#demo-form`) : à côté du formulaire, ce qui se passe ensuite, en trois étapes.

La porte est la seule forme de la page qui ne soit pas un rectangle : ne pas la répéter ailleurs.

## Captures

Les écrans montrés sont photographiés dans Klasso, dans chaque langue, avec une école de démonstration
(`public/captures/`, `lib/illustrations/captures.ts`). On les refait quand ces écrans changent. Jamais les
données d'une vraie école. Un dessin se lit de gauche à droite dans toutes les langues : le téléphone posé
dessus garde son côté, là où il ne cache personne.

## Mouvement

Un seul moment : à l'arrivée, la porte monte de 16 px en 320 ms. Le film garde son bouton d'arrêt, et ne
démarre pas seul pour qui a demandé moins de mouvement.

## États

- 404 : illustration `page-introuvable`, « Cette page n'existe pas, ou plus. », « Revenir à l'accueil ».
- Formulaire de démonstration : erreurs sous les champs ; réussite sans délai promis.

## C'est fini quand

- [ ] Plus un seul jeton propre à la page publique.
- [ ] Les captures montrent la vraie interface, dans la langue de la page.
- [ ] Lighthouse mobile de `/` reste à 90 ou plus ; la page pèse moins qu'aujourd'hui.
- [ ] Rien ne bouge sous « réduire les animations ».
