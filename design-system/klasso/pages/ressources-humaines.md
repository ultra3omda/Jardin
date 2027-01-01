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

**Direction.** Cinq onglets : Personnel, Dossiers légaux, Contrats, Congés, Fiches de paie.

- Personnel : « Ajouter un employé » demande, par une case cochée au départ, s'il faut « Donner accès à Klasso ».
  Décochée, l'adresse e-mail disparaît et une phrase dit ce que cela change. Dans la liste, « Sans accès » est un
  état neutre, comme « Compte désactivé » ; l'adresse inventée n'est jamais montrée. Quand il faut remettre une
  fiche en main propre, la question d'émission le dit.
- Dossiers légaux : tous ceux que l'école paie, enseignants compris, et ceux qui sont partis à la fin. L'état est
  « Complet » ou « À compléter », suivi de ce qui manque, en mots. La ligne ouvre la page de la personne
  (`/hr/employees/[userId]`) : quatre sections (Identité, Emploi, Situation de famille et impôt, Paiement du
  salaire), rien d'obligatoire pour enregistrer, et ce qui manque rappelé en haut. Aucun numéro dans la liste.
- Contrats : tableau (personne, type en toutes lettres, début, fin, état). La ligne ouvre la fiche. Les notes de
  la direction se lisent sous le contrat et se corrigent ; un CDD demande sa fin ; « Modifier »
  corrige le salaire du début du contrat. Une augmentation passe par « Changer le salaire » : les salaires du
  contrat, chacun avec son jour, puis le nouveau montant et sa date. La liste montre le salaire du jour et,
  dessous, le changement prévu ou, à défaut, depuis quand il est payé ; l'employé ne lit pas ce qui est encore à venir.
  Sous le type : le motif du CDD, la période d'essai, le départ prévu ou le motif de la fin, en petit ; ce qui
  manque et ce qui échoit dans les trente jours sont dits en couleur d'attention, à la direction seule. Ces
  échéances sont aussi rappelées au-dessus du tableau. « Clôturer » demande le dernier jour travaillé, celui du
  jour par défaut, et le motif, qui s'ouvre vide.
- Congés : les demandes à traiter en haut, chacune avec « Accepter » et « Refuser » ; puis l'historique.
  « Pour » s'ouvre vide : la direction choisit toujours la personne, elle-même comprise.
- Paie : par mois ; une ligne par personne, net à payer à chasse fixe, état de la fiche ; « Télécharger ».
  Une fiche dont le contrat ne couvre pas tout le mois le dit au-dessus de ses lignes, avec les dates ; un salaire
  qui a changé pendant le mois aussi, avec l'ancien et le nouveau ; une paie à l'heure aussi, avec le taux et les heures comptées.
- Simulateur de paie : une carte sous la liste des fiches, là aussi quand elle est vide, et jamais parmi elles.
  Sa fenêtre demande un mois, un brut, des primes et la famille, sans nom ; puis montre deux tableaux, du brut au
  net et ce que paie l'établissement. Sous le nom d'une ligne, son calcul en mots (« 9,18 % de 2 000,000 DT »).
  En haut, un avis d'attention dit que c'est une estimation. Rien n'est enregistré.

**Employeur.** Dans Paramètres, Établissement, sous les coordonnées : ce que les fiches de paie et les
déclarations diront de l'école. Une question sans réponse se lit « Non précisé » ; Klasso ne répond pas à la
place de l'école.

**Dossier personnel.** Une page calme, en sections sur le papier : mon contrat, mes congés (solde en une
phrase, puis « Demander un congé »), mes fiches de paie en liste, du mois le plus récent au plus ancien.

## Statuts et mots

| Sujet | Base | Mot | Sens |
|---|---|---|---|
| Contrat | `ACTIVE` / `ENDED` | En cours / Terminé | fait / sans suite |
| Dossier légal | champs vides ou non | Complet / À compléter | fait / demande une action |
| Congé | `PENDING` / `APPROVED` / `REJECTED` | Demandé / Accepté / Refusé | prévu / fait / demande une action |

Types de contrat (`CDI`, `CDD`, `VACATAIRE`, `TEMPS_PARTIEL`) : en toutes lettres, sans couleur.

Une personne dont le compte est fermé se lit « Nom (compte désactivé) ». Une phrase ne dit « reçoit une
notification » ou « lira » que si quelqu'un peut la lire.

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
