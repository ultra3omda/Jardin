# Site public

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Une directrice ou un directeur d'école qui découvre Klasso, souvent sur téléphone, en français
ou en arabe. La page doit donner envie de demander une démonstration.

## Aujourd'hui

- Une page de douze sections (`app/[locale]/page.tsx`, `components/landing/`), avec ses propres jetons
  (`--paper`, `--terracotta` qui est un turquoise, `--ochre`), ses animations (`float`, `glow-pulse`,
  `reveal` à chaque section) et une maquette d'écran dessinée en `div` (`hero-mockup.tsx`, 13 couleurs en
  dur) qui montre l'ancienne interface.
- Aucune photo, aucune illustration ; `landing/hero.svg` n'est référencé nulle part.
- Quatre pages légales et une page d'erreur 404.

## Disposition

Le site public garde son ton éditorial (ADR 0008) et **reprend les jetons de l'application** : même papier,
même encre, même turquoise, mêmes polices. Ici seulement, Fraunces monte à 48 px et plus.

- **Tête de page** : une phrase, un bouton plein (« Demander une démonstration »), un lien (« Essayer sans
  compte »). À côté : **une vraie capture du fil du jour** sur un téléphone, pas une maquette en `div`.
- **Trois lecteurs** : direction, enseignant, parent. Pour chacun, une capture réelle et trois phrases.
- **Les modules** : une liste sobre, groupée comme le menu.
- **Preuves** : chiffres vrais ou rien. Pas de logos inventés, pas d'avis inventés.
- **Tarifs** : colonnes comparables, prix en dinars.
- **Pied de page** : liens légaux, langue, contact.

Douze sections, c'est trop : huit au plus.

## Mouvement

Un seul moment : à l'arrivée, la capture du téléphone monte de 16 px en 320 ms. Plus de flottement
perpétuel, plus de halo qui pulse, plus d'apparition à chaque section.
Les animations propres à cette page quittent `globals.css` pour `components/landing/landing.css`.

## Illustration

Trois scènes : `scene-direction`, `scene-classe`, `scene-famille`. Format large, mêmes règles que
`MASTER.md` § 9. L'image de partage (`share.png`) est refaite avec la nouvelle identité.

## États

- 404 : illustration `page-introuvable`, « Cette page n'existe pas, ou plus. », « Revenir à l'accueil ».
- Formulaire de démonstration : erreurs sous les champs ; réussite : « Merci. Nous vous rappelons sous
  deux jours ouvrés. » si ce délai est bien tenu, sinon sans délai.

## C'est fini quand

- [ ] Plus un seul jeton propre à la page publique.
- [ ] Les captures montrent la vraie interface, dans la langue de la page.
- [ ] Lighthouse mobile de `/` reste à 90 ou plus ; la page pèse moins qu'aujourd'hui.
- [ ] Rien ne bouge sous « réduire les animations ».
