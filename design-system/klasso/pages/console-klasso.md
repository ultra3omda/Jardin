# Console de Klasso et commerciaux

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.

**Pour qui.** L'équipe de Klasso (toutes les écoles, invitations, journal, chiffres) et les commerciaux
(leurs écoles, de la première rencontre à l'ouverture). Sur ordinateur surtout ; densité forte.

## Aujourd'hui

- Accueil de la console : sa propre carte de chiffre (`Figure`, `rounded-xl border bg-white`, `text-3xl`).
- Chiffres (`/admin/analytics`) : barres en `div`, deux composants « rien pour l'instant » distincts.
- Trois tables de statuts : domaine d'une école (ambre, émeraude, rouge, ardoise), direction d'une école
  (émeraude, ambre, rose), invitations (ambre, émeraude).
- Commerciaux, mobile : une roue au chargement, un titre fait maison de 24 px.

## Disposition

Mêmes modèles que le reste : haut de page, bande de chiffres, tableau, fiche. La console n'a pas sa propre
apparence ; elle est seulement plus dense (lignes de 44 px, texte de 14 px).

- **Accueil de la console** : « À traiter » d'abord (écoles sans direction, invitations expirées, paiements
  en retard), puis la bande de chiffres (écoles, élèves, revenu du mois, revenu de l'année).
- **Écoles** : tableau (nom, type, élèves, offre, état). Fiche d'une école : onglets Vue d'ensemble,
  Direction, Abonnement, Domaine.
- **Chiffres** : barres horizontales en couleur d'action, valeur écrite au bout ; pas de graphique sans
  chiffres lisibles. Aucune bibliothèque de graphiques tant que des barres suffisent.
- **Journal** : tableau dense, filtres en haut, détail d'une ligne dans un volet.
- **Commerciaux** : la liste de leurs écoles avec l'étape en cours, en un mot ; « Nouvelle école » (plein).
  Fiche : les étapes en fil vertical, comme le fil du jour.

## Statuts et mots

| Sujet | État | Sens |
|---|---|---|
| École | active / à l'essai / en retard de paiement / fermée | fait / prévu / demande une action / sans suite |
| Direction | en place / invitée / invitation expirée / manquante | fait / prévu / à surveiller / demande une action |
| Invitation | utilisée / envoyée / expirée | fait / prévu / sans suite |
| Domaine | actif / en préparation / en échec / aucun | fait / prévu / demande une action / sans suite |

La console peut être technique dans ses mots ; les pages des commerciaux, non.

## États

- Aucun chiffre encore : une phrase (« Pas encore de revenu ce mois-ci. »), sans illustration.
- Aucune école pour un commercial : illustration `premiere-ecole`, « Aucune école pour l'instant. »,
  « Nouvelle école ».
- Chargement : squelettes du système ; plus de roue.

## Mouvement

Aucun, hors le modèle commun.

## C'est fini quand

- [ ] `Figure` et les deux « rien pour l'instant » sont remplacés par les composants du système.
- [ ] Les trois tables de statuts passent par `StatusChip`.
- [ ] La console et le reste de Klasso partagent les mêmes composants, sans exception.
