# Paie et RH conformes — Plan B : dossier légal (V2)

> **Statut :** accepté par le propriétaire le 2027-01-01, **pour la préprod seulement**. La mise en production
> demande un nouvel accord, et la politique de confidentialité complétée par l'avocat pour les données du
> personnel.

**Spec :** `2027-01-01-paie-rh-conformes-design.md`, §5 (migration A) et §8 (V2).

## Ce qui a été accepté

« Les informations légales de l'employé (CIN, CNSS, RIB, enfants à charge) et de l'école employeur, ainsi que
les salaires datés. Ce sont seulement des ajouts à la base. »

Puis, le même jour : « ces informations de contrat et les employés sans accès à Klasso, en préprod seulement ».

Quatre livraisons, chacune avec sa migration, qui n'ajoute que des tables ou des colonnes :

|         | Migration                              | Contenu                                                                                               |
| ------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **V2a** | `20270101120000_legal_files`           | `EmployeeFile`, `EmployerProfile` et leurs écrans                                                     |
| **V2b** | `20270101180000_contract_salary_steps` | `ContractSalaryStep` : « Augmentation à compter du… » à la place de la correction du montant          |
| **V2c** | `20270101220000_contract_legal_terms`  | Colonnes du contrat : cas légal du CDD, période d'essai, paie à l'heure, jour réel et motif de la fin |
| **V2d** | `20270102080000_people_without_access` | `User.hasAccess` : employés sans accès à Klasso                                                       |

## Ce qui reste à demander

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

## V2c

- [x] Règles communes dans `packages/shared/src/contract-terms.ts` : ce qui manque à un contrat, où il en est,
      sa prochaine échéance, sa période d'essai, les heures d'un mois payé à l'heure.
- [x] Un CDD dit son terme et lequel des trois cas de la loi le permet, et n'a pas de période d'essai. Un essai
      dure six mois au plus et se renouvelle une fois, pour la même durée au plus. Une personne payée à l'heure
      ou à temps partiel a ses heures par semaine. Seul ce qui change est tenu à ces règles : un contrat d'avant
      se corrige toujours, et son manque est dit (« À compléter »).
- [x] `POST /hr/contracts/:id/end` prend le dernier jour travaillé et le motif. Un jour à venir est un départ
      prévu : le contrat court jusque-là et l'employé n'en est pas prévenu par Klasso. `endDate` reste le terme
      signé, `endedOn` dit quand le contrat s'est vraiment arrêté ; la migration le remplit pour les contrats
      déjà clôturés.
- [x] La fiche d'une personne payée à l'heure compte un mois moyen (heures par semaine × 52 ÷ 12) et le dit
      au-dessus des lignes du brouillon.
- [x] Échéances : les périodes d'essai et les termes des trente prochains jours, dans l'onglet Contrats et sur
      l'accueil de la direction.
- [x] Traces, export de ses données, isolation entre écoles, données de démonstration, site et téléphone en
      quatre langues.

## V2d

- [x] Une colonne, `users.hasAccess`, vraie pour tous les comptes d'avant. Une personne sans accès est gardée dans
      la même table : contrats, congés, dossier et fiches de paie la trouvent sans rien changer. La colonne de
      l'adresse, obligatoire, reçoit une adresse en `.invalid` faite de son identifiant, que les écrans ne montrent
      jamais. Son mot de passe est tiré au sort et n'est dit à personne.
- [x] `OPEN_ACCOUNT` (`apps/api/src/common/people/open-account.ts`) est la condition unique d'un compte ouvert. Elle
      ferme la connexion, la poursuite d'une session, le mot de passe oublié et son lien, le lien vers un document
      et la messagerie en direct. Une requête qui cherche qui peut entrer ou à qui écrire l'emploie, et non
      `deletedAt: null`.
- [x] Personne ne lui écrit : ni contact, ni rendez-vous, ni annonce, ni notification. Elle ne compte pas parmi les
      comptes de la plateforme.
- [x] `POST /users/staff` avec `hasAccess: false`, sans adresse. Oublier l'adresse reste une erreur. Enregistrer une
      vraie adresse ouvre l'accès : un message part, avec le lien pour choisir un mot de passe.
- [x] Site et téléphone en quatre langues : « Donner accès à Klasso » dans le formulaire d'ajout, « Sans accès » dans
      la liste. Pour un congé ou une fiche de paie, la question dit de remettre la fiche au lieu d'annoncer un message.
- [x] Isolation entre écoles, trace de l'ouverture de l'accès, données de démonstration (la cuisinière de la maternelle).

Retirer l'accès à quelqu'un qui en a déjà un, sans arrêter ses contrats, n'est pas prévu : désactiver un compte
reste un départ.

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
