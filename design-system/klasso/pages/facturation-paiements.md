# Factures et paiements

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.
>
> **Attention.** Cette vue touche à l'argent : on ne change que l'apparence et la disposition. Aucun calcul,
> aucune règle de `docs/adr/0018-money-rules.md`, aucun appel de paiement ne bouge. Chaque changement passe
> par l'accord du propriétaire et une revue de sécurité.

**Pour qui.** Le secrétariat et la direction, qui encaissent et relancent. Le parent, qui veut savoir ce
qu'il doit, pour quand, et garder un reçu.

## Aujourd'hui

- `/billing` : quatre cartes de chiffres, cinq filtres dont deux dates étiquetées au-dessus (la ligne de
  filtres est de travers) et deux listes du navigateur, puis un tableau avec deux boutons par ligne
  (« Encaisser », « Voir »).
- Pastilles : « En attente » jaune, « En retard » rouge, « Payée en partie » bleue (`state-badge.tsx`) ;
  sur le mobile, « En attente » est brune et « Payée en partie » bleue.
- Montants : `2 498,000 TND` ici, `1136,000` ailleurs.
- Mobile, parent : le total en brun doré, « En retard » en rouge, et un grand bouton « Télécharger la
  facture » sur chaque carte : trois boutons identiques à l'écran.
- Quatorze pages de finance sur le site, dans un menu de dix entrées.

## Disposition

**Factures (`/billing`).**

- Haut de page : titre, puis « Nouvelle facture » (plein).
- **Quatre chiffres dans une seule bande** à filets : facturé, encaissé, à venir, en retard. Le dernier
  porte un point « demande une action » et le nombre de factures ; chaque chiffre filtre le tableau.
- **Filtres sur une ligne** : recherche, statut, classe, période (un seul champ pour les deux dates).
- **Tableau** : facture (numéro, objet en encre douce), élève et classe, échéance, montant, reste à payer,
  statut. Montants alignés à la fin, à chasse fixe. La ligne ouvre la facture ; **une** action par ligne,
  « Encaisser », et seulement s'il reste à payer.

**Une facture (`/billing/[id]`).** Modèle de fiche : numéro en titre, pastille, reste à payer en grand ;
puis les lignes, les paiements reçus en fil daté, et « Encaisser un paiement » (plein). Le PDF garde son
contenu.

**Encaisser.** Une feuille : montant (pavé numérique, champ `amount-input`), moyen, date. Le reste à payer
se recalcule à l'écran avant validation. Confirmation explicite ; jamais d'envoi au premier appui.

**Impayés (`/frais/impayes`).** Par famille, du plus ancien au plus récent : montant dû, depuis quand,
dernière relance. Action : « Relancer ».

**Caisse du jour, clôtures.** Un relevé : entrées, sorties, solde, à chasse fixe ; « Clôturer la caisse »
demande confirmation et dit ce qui ne pourra plus être changé.

**Parent (`parent/payments`, `/payments`).** En tête, une phrase : « Vous devez 597,000 TND, dont 260,000
en retard (échéance du 5 décembre). » Puis les factures en lignes de 64 px : objet, échéance, reste à payer,
pastille. La ligne ouvre la facture, où se trouvent « Payer » (quand le paiement en ligne est ouvert) et
« Télécharger la facture ». Les factures payées sont repliées sous « Déjà payées ».

**Abonnement de l'école (`/billing/subscription`).** L'offre en cours, la prochaine échéance, les
factures de Klasso. Changement d'offre : comparaison en colonnes, sans prix barré ni compte à rebours.

## Statuts et mots

| Base | Mot | Sens |
|---|---|---|
| `PENDING` | À régler | prévu |
| `PARTIAL` | Payée en partie | à surveiller |
| `PAID` | Payée | fait |
| `OVERDUE` | En retard | demande une action |
| `CANCELLED` | Annulée | sans suite |
| paiement `FAILED` | Paiement refusé | demande une action |
| paiement `REFUNDED` | Remboursé | sans suite |

Un montant : espace fine pour les milliers, virgule, trois décimales, « TND » après : `2 498,000 TND`.
Le rouge ne sert qu'au retard et au refus. Un montant dû n'est jamais rouge par lui-même.

## États

- Aucune facture : illustration `aucune-facture`, « Aucune facture pour l'instant. », « Nouvelle facture ».
- Parent à jour : illustration `tout-est-regle`, « Tout est réglé. Merci. »
- Paiement en ligne indisponible : `Notice` « prévu » qui dit comment payer à l'école.
- Paiement refusé : on dit que rien n'a été débité, si on le sait, et quoi faire.
- Chargement : bande et tableau en squelette, montants à leur place.

## Mouvement

Aucun autour d'un montant. Paiement enregistré : notification « Paiement enregistré » et vibration
« réussite ». Jamais d'animation de célébration.

## C'est fini quand

- [ ] Une seule table de statuts de facture sur les deux plateformes.
- [ ] Tous les montants passent par le même formateur.
- [ ] Une seule action par ligne, un seul bouton plein par écran.
- [ ] Les tests de finance existants passent sans avoir été modifiés.
