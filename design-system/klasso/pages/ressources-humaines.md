# Équipe et dossier personnel

> Fiche de vue : elle précise `../MASTER.md` et l'emporte sur lui. Écrans : `INDEX.md`.
>
> La paie touche à l'argent : apparence et disposition seulement, comme pour `facturation-paiements.md`.

**Pour qui.** La direction, qui gère contrats, congés et fiches de paie (`/hr`). Chaque membre de l'équipe,
qui consulte son propre dossier (`/mon-dossier`, `manage/my-file`).

## Aujourd'hui

- `/hr` : onglets dans l'adresse (`section-tabs.tsx`), le bon modèle, à généraliser.
- Statuts dans `components/hr/status-pill.tsx` (vert, jaune, rouge, ardoise) ; sur le mobile, des codes en
  dur (`#166534`, `#991b1b`) dans `components/hr/labels.ts`.
- Une seule page porte trois métiers (contrats, congés, paie).

## Disposition

**Direction.** Trois onglets : Contrats, Congés, Paie.

- Contrats : tableau (personne, type en toutes lettres, début, fin, état). La ligne ouvre la fiche.
- Congés : les demandes à traiter en haut, chacune avec « Accepter » et « Refuser » ; puis l'historique.
- Paie : par mois ; une ligne par personne, net à payer à chasse fixe, état de la fiche ; « Télécharger ».

**Dossier personnel.** Une page calme, en sections sur le papier : mon contrat, mes congés (solde en une
phrase, puis « Demander un congé »), mes fiches de paie en liste, du mois le plus récent au plus ancien.

## Statuts et mots

| Sujet | Base | Mot | Sens |
|---|---|---|---|
| Contrat | `ACTIVE` / `ENDED` | En cours / Terminé | fait / sans suite |
| Congé | `PENDING` / `APPROVED` / `REJECTED` | Demandé / Accepté / Refusé | prévu / fait / demande une action |

Types de contrat (`CDI`, `CDD`, `VACATAIRE`, `TEMPS_PARTIEL`) : en toutes lettres, sans couleur.

## États

- Aucun contrat : « Aucun contrat enregistré. », « Ajouter un contrat ».
- Aucune fiche de paie : « Vos fiches de paie apparaîtront ici chaque mois. »
- Refus d'un congé : la raison est demandée, et le demandeur la lit.

## Mouvement

Aucun, hors le modèle commun (feuille, notification).

## C'est fini quand

- [ ] `status-pill.tsx` est remplacé par `StatusChip`.
- [ ] Aucun code de couleur dans `components/hr/labels.ts` du mobile.
- [ ] Un membre de l'équipe trouve sa dernière fiche de paie en deux appuis.
