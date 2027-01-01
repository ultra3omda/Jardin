# Paie et RH conformes — Plan B : dossier légal (V2)

> **Statut :** accepté par le propriétaire le 2027-01-01, **pour la préprod seulement**. La mise en production
> demande un nouvel accord, et la politique de confidentialité complétée par l'avocat pour les données du
> personnel.

**Spec :** `2027-01-01-paie-rh-conformes-design.md`, §5 (migration A) et §8 (V2).

## Ce qui a été accepté

« Les informations légales de l'employé (CIN, CNSS, RIB, enfants à charge) et de l'école employeur, ainsi que
les salaires datés. Ce sont seulement des ajouts à la base. »

Deux livraisons, chacune avec sa migration, qui n'ajoute que des tables :

|         | Migration                              | Contenu                                                                                      |
| ------- | -------------------------------------- | -------------------------------------------------------------------------------------------- |
| **V2a** | `20270101120000_legal_files`           | `EmployeeFile`, `EmployerProfile` et leurs écrans                                            |
| **V2b** | `20270101180000_contract_salary_steps` | `ContractSalaryStep` : « Augmentation à compter du… » à la place de la correction du montant |

## Ce qui reste à demander

- colonne « sans accès à Klasso » de `User`, qui touche à la connexion ;
- colonnes du contrat : cas légal du CDD, période d'essai, base horaire, jour réel et motif de la fin ;
- direction salariée : elle n'a ni contrat ni dossier, comme aujourd'hui.

## V2a

- [x] Règles communes dans `packages/shared/src/legal-files.ts` : numéros tels qu'ils sont gardés (espaces,
      tirets et chiffres arabes retirés), clé du RIB, et ce qui manque à un dossier.
- [x] `GET /hr/employee-files`, `GET` et `PATCH /hr/employee-files/:userId`, `GET` et `PATCH /hr/employer`. La
      direction écrit ; un employé lit son dossier, et celui d'un autre n'existe pas pour lui (404).
- [x] Traces : le travail est dit, l'identité, la famille et le compte sont seulement nommés. La console de la
      plateforme ne voit aucune valeur. Les numéros sont masqués dans le journal technique.
- [x] Export de ses données, isolation entre écoles, règle PostgreSQL par école (RLS) sur les deux tables.
- [x] Site : onglet « Dossiers légaux », page de l'employé, section « L'établissement comme employeur »,
      onglet de « Mon dossier », en quatre langues.
- [x] Données de démonstration : numéros inventés, un dossier laissé incomplet dans chaque école.

## V2b

- [x] Règle commune dans `packages/shared/src/salary-steps.ts` : le salaire d'un jour, et le prochain changement.
- [x] `POST /hr/contracts/:id/salary-steps` et `DELETE /hr/contracts/:id/salary-steps/:stepId`. Le jour est dans
      le contrat, après le premier ; le même jour envoyé une seconde fois corrige le montant.
- [x] Une fiche part du salaire du dernier jour couvert par le contrat dans son mois. Un changement en cours de
      mois est dit au-dessus des lignes du brouillon, avec l'ancien montant. Les fiches existantes ne changent pas.
- [x] L'employé lit son salaire du jour et depuis quand ; un changement à venir ne lui est pas annoncé.
- [x] Traces du changement et de son retrait, export de ses données, isolation entre écoles, règle RLS.
- [x] Site et téléphone : « Changer le salaire » dans le menu d'un contrat, en quatre langues.
- [x] Données de démonstration : des employés augmentés un an après leur arrivée, dans les deux écoles.

## Écarts avec la spec

- Le salaire de départ reste dans `EmploymentContract.baseSalary` ; la table ne garde que les changements. Aucune
  donnée existante n'est donc déplacée, et les contrats déjà saisis se lisent comme avant.
- Le mois d'un changement n'est pas partagé au prorata : c'est le calcul de V3, par segments. D'ici là, le
  brouillon le signale et la direction ajuste avec une ligne.

- Le mois du passage aux fiches calculées et les jours de repos ne sont pas dans `EmployerProfile` : rien ne
  s'en sert avant V3 et V4, qui les ajouteront.
- Les dossiers ont leur onglet au lieu de s'ouvrir depuis Personnel, où les enseignants ne sont pas.
- Rien sur le téléphone : ce sont des saisies de bureau.
- Rien n'est imprimé encore, et les écrans le disent : les fiches de paie restent celles d'avant jusqu'à V3.
- Les numéros ne sont pas chiffrés dans la base. Ils sont protégés comme le reste des données de l'école.
