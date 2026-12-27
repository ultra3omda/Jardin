# Entrer dans Klasso

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** Tout le monde, avant d'être connecté. Souvent un parent, sur un téléphone, une seule fois.

## Aujourd'hui

- Site : moitié gauche en dégradé bleu nuit (`#143966` en dur), moitié droite crème ; bouton « Se connecter »
  corail alors que tout le reste du site est turquoise (variante `accent` de `Button`).
- Mobile : en-tête rouge corail à motif de zellige ; même bouton corail, pâli quand il est inactif.
- La même page porte l'entrée et les comptes de démonstration, à égalité.
- Mobile : pas d'écran « mot de passe oublié » (renvoi vers le site).
- Les pages d'une école (`/t/[slug]/…`) reprennent ses couleurs avant l'entrée : à garder.

## Disposition

Une colonne de 28 rem au plus, centrée sur le papier. De haut en bas : logo et nom (de l'école quand on la
connaît, sinon Klasso), titre Fraunces « Bienvenue », les champs, le bouton plein, les liens.

- **Site, à partir de 1024 px** : à gauche, un panneau que remplit l'image pleine « le portail de l'école »
  (`entree-portail-haut`), et une phrase sur un bandeau `--surface-nav` en dessous ; plus de liste de quatre
  arguments. L'image détourée ne se pose jamais sur le fond nuit (`../MASTER.md` § 9).
- **Mobile** : l'illustration occupe le tiers haut, sur papier, sans bloc de couleur ; le formulaire reste
  au-dessus du clavier (`FormScreen`).
- **Le corail** ne vit ici que dans l'illustration et le point du logo. Le bouton est en couleur d'action.
- **Comptes de démonstration** : sous un filet, repliés derrière « Essayer sans compte » ; les rôles en
  boutons de contour.
- **Mot de passe** : bouton œil dans le champ, sur les deux plateformes (aujourd'hui un lien souligné sur le
  mobile).
- **Mot de passe oublié sur le mobile** : un écran natif, même formulaire que le site.

## Mots

« Se connecter » jusqu'au bout. Erreur : « Adresse ou mot de passe incorrect. Vérifiez-les, ou demandez un
nouveau mot de passe. » Jamais « identifiants invalides ».

## États

- Envoi : le bouton tourne et garde sa largeur ; les champs restent lisibles.
- Refus : message sous le mot de passe, lié au champ, focus rendu au champ.
- Trop d'essais : `Notice` « à surveiller » avec l'heure à laquelle réessayer.
- Lien expiré (réinitialisation, vérification) : illustration « enveloppe », une phrase, « Recevoir un
  nouveau lien ».

## Mouvement

Aucun à l'ouverture. Réussite : vibration « réussite », puis l'accueil.

## Illustration

`entree-portail-haut` (site), `entree-portail` (mobile), `lien-expire`, `adresse-verifiee`.

## C'est fini quand

- [ ] Un seul bouton plein, en couleur d'action, sur les dix pages du site et les trois écrans du mobile.
- [ ] Les pages `/t/[slug]/…` prennent la couleur de l'école sans rien casser d'autre.
- [ ] Le formulaire tient sans défiler sur un téléphone de 360 × 640 avec le clavier ouvert.
- [ ] Lighthouse mobile de `/login` reste à 90 ou plus.
