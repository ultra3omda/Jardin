# Reprendre une école depuis EducaKids

> Classes, élèves, parents, enseignants et paiements, à partir des exports d'EducaKids. L'import s'écrit
> en entier ou pas du tout, et se relance sans rien doubler. Notes, absences et photos ne sont pas
> reprises.
>
> Le workflow GitHub « Import EducaKids → Klasso » extrait et importe en une fois. Il se connecte à
> EducaKids avec les secrets `EDUCAKIDS_IDENTIFIANT` et `EDUCAKIDS_PASSWORD` : y mettre d'abord ceux de
> l'école à reprendre. Quelle branche choisir dans « Run workflow » : [« Tâches de
> maintenance »](../deploy/vps.md).

## Marche à suivre

1. **Créer l'école** dans la console de la plateforme. L'import n'en crée pas : il demande son adresse
   (`slug`) **et** son nom, et refuse s'ils ne vont pas ensemble.
2. **Simuler** : le workflow, environnement `prod`, « Simulation » cochée. Rien n'est écrit, la base
   elle-même refuse les écritures. Le rapport finit par un verdict.
3. **Corriger dans EducaKids** ce que le rapport signale, puis simuler de nouveau. Un écart qu'on ne peut
   pas corriger s'accepte par son code et son nombre : copier dans « Écarts acceptés » ce qui suit
   `--accept` dans le verdict.
4. **Contrôler les totaux** : le rapport donne la somme des espèces et des chèques, à comparer avec
   EducaKids. Vérifier aussi 5 chèques (voir « Les deux dates d'un chèque »).
5. **Importer** : mêmes réponses, « Simulation » décochée et `IMPORT` écrit dans le dernier champ. Un
   import réel est refusé sur la préprod, qui ne contient que des personnes inventées.
6. **Traiter la liste « À vérifier dans Klasso »** avec la direction.

Tant que l'école encaisse encore dans EducaKids, relancer l'import suffit : seules les nouveautés sont
écrites.

Sans le workflow, l'extraction se lance sur un poste (`tools/educakids-export/README.md`), puis l'import
sur le serveur, avec `DRY_RUN=true` pour simuler et `DRY_RUN=false` pour écrire :

```bash
{ printf 'TENANT_SLUG=<école>\nTENANT_NAME=<nom>\nDRY_RUN=true\n\n'
  tar -czf - -C tools/educakids-export/output data
} | ssh <serveur> sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh prod import-educakids
```

## Options

| Paramètre     | Option du script | Rôle                                                        |
| ------------- | ---------------- | ----------------------------------------------------------- |
| `TENANT_SLUG` | `--slug`         | Adresse de l'école. Obligatoire                             |
| `TENANT_NAME` | `--name`         | Nom de l'école, comparé avec Klasso. Obligatoire            |
| `SCHOOL_YEAR` | `--school-year`  | Année à remplir (`2026-2027`). Sinon : celle de l'export    |
| `DEFAULT_SEX` | `--default-sex`  | `M` ou `F`, pour les élèves dont EducaKids ignore le sexe   |
| `ACCEPT`      | `--accept`       | Écarts acceptés : `unmatched-payments:3,empty-groups:1`     |
| `DRY_RUN`     | `--apply`        | Rien n'est écrit, sauf si `DRY_RUN` vaut exactement `false` |

Le workflow a les mêmes paramètres, en minuscules. L'année est à donner quand l'export n'est pas de
l'année en cours, par exemple un export de juin importé en septembre.

## Lire le rapport

Lancé par le workflow, il part dans le journal public de GitHub : il ne contient que des nombres, des
montants et des numéros.
`élève#101` est le numéro de l'élève dans EducaKids, `groupe#710` celui du groupe, `cash#12` et
`cheque#12` la ligne 12 du fichier des espèces ou des chèques, `fiche …`, `compte …` et `facture …` des
identifiants de Klasso. Aucun message d'erreur ne cite une ligne de l'export.

### Écarts qui arrêtent l'import

| Code                  | Que faire                                                                                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unmatched-payments`  | Corriger le nom dans EducaKids. Pour un élève parti, créer sa fiche dans Klasso (même nom) et l'archiver. Puis importer de nouveau : saisi à la main, le paiement serait compté deux fois |
| `unreadable-payments` | Corriger le montant ou la date dans EducaKids                                                                                                                                             |
| `vanished-payments`   | Vérifier dans EducaKids. Corrigé ou supprimé depuis : annuler l'ancien paiement dans Klasso, puis sa facture                                                                              |
| `cheque-dates`        | Vérifier le sens des deux dates avant tout import                                                                                                                                         |
| `unusable-pupils`     | Compléter le nom ou la date de naissance ; un élève dans deux groupes n'est créé qu'une fois                                                                                              |
| `absent-pupils`       | L'élève n'est plus dans EducaKids : l'archiver dans Klasso s'il est parti                                                                                                                 |
| `other-pupils`        | Des élèves saisis dans Klasso ne sont pas dans l'export : vérifier que c'est la bonne école                                                                                               |
| `unknown-sex`         | Remplir le sexe dans EducaKids, ou donner `DEFAULT_SEX`. Un grand nombre signale une colonne déplacée                                                                                     |
| `teacher-conflicts`   | Sans nom, plusieurs comptes du même nom, ou adresse d'un autre compte : corriger, ou créer le compte à la main. Le prochain import le reconnaît                                           |
| `empty-groups`        | Vérifier dans EducaKids que le groupe est bien vide                                                                                                                                       |
| `deleted-classes`     | Une classe supprimée dans Klasso est encore dans EducaKids : elle serait créée de nouveau                                                                                                 |
| `unverified-export`   | Le contrôle de l'export manque ou contredit les fichiers : relancer l'extraction                                                                                                          |

### À vérifier après l'import

| Code                                                       | Sens                                                                                                                          |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `guessed-names`                                            | EducaKids donne nom et prénom ensemble, et aucun paiement n'aide à les séparer                                                |
| `default-sex`, `sex-to-check`                              | Sexe pris de `DEFAULT_SEX`, à corriger ; déjà importé sans que le fichier le donne, à vérifier sur la fiche                   |
| `unlikely-birth-dates`, `same-identity`                    | Date de naissance étonnante ; même enfant, peut-être, sous deux numéros                                                       |
| `kept-by-hand`, `left-in-klasso`                           | Ce que l'école a modifié ou archivé dans Klasso n'est jamais écrasé                                                           |
| `no-phone`                                                 | Pas de compte parent : le créer depuis la page Parents                                                                        |
| `shared-phones`, `other-phones`                            | Un numéro pour deux noms de famille : deux comptes ; numéro changé depuis l'import                                            |
| `closed-parents`, `contact-only`                           | Accès retiré par l'école : laissé fermé ; adresse de contact sans compte                                                      |
| `parents-to-review`                                        | Un compte de la première version réunit peut-être plusieurs familles : détacher les enfants des autres, leur ouvrir un compte |
| `renamed-classes`, `groups-without-educator`               | Groupe reconnu sous un autre nom ; éducatrice à affecter, EducaKids ne la donne pas                                           |
| `teachers-without-address`                                 | Pas d'adresse à eux dans EducaKids : ils ne peuvent pas se connecter                                                          |
| `duplicate-teachers`, `closed-teachers`, `absent-teachers` | Lignes en double, comptes fermés, enseignants disparus de l'export                                                            |
| `other-class-payments`                                     | Payé dans un autre groupe : changement de classe, ou homonyme                                                                 |
| `other-name-payments`                                      | Paiement déjà importé, au nom écrit un peu autrement : nom corrigé depuis, ou frère ou sœur (Sami, Samia)                     |
| `identical-payments`                                       | Même élève, même jour, même montant, même mois : tous importés, à vérifier                                                    |
| `post-dated-cheques`                                       | Chèque à encaisser plus tard, enregistré comme payé                                                                           |
| `earlier-payments`                                         | Déjà importés, hors de la période de cet export                                                                               |
| `time-zone`, `other-year`                                  | Fuseau horaire différent de la Tunisie ; année choisie différente de celle de l'export                                        |

## Ce qui est écrit

- **Élèves** : inscrits au 1er septembre de l'année importée, EducaKids ne donnant pas la date.
- **Parents** : un compte par famille, quand le numéro est plausible et que le nom de famille concorde. Un
  numéro de remplissage (`00000000`) ne réunit personne. EducaKids n'a pas leur e-mail : le compte reçoit
  une adresse en `@import.invalid`, un domaine qui n'existe pas, et Klasso n'y envoie rien. Le parent
  peut se connecter quand l'école l'a remplacée par la vraie, depuis la page Parents.
- **Enseignants** : un compte à l'adresse que donne EducaKids. L'import n'envoie aucun message : ils
  choisissent leur mot de passe avec « Mot de passe oublié ».
- **Paiements** : une facture payée par paiement, avec une ligne « Reprise EducaKids », datée du jour du
  paiement.

### Les deux dates d'un chèque

Le fichier d'EducaKids en a deux. L'import prend la dernière colonne pour le jour où l'école a **reçu** le
chèque (date du paiement), et celle qui suit le numéro pour la date **écrite dessus** (échéance, notée
avec la banque). À confirmer sur 5 chèques avec la direction avant le premier import réel d'une école.

## Relancer

| Donnée     | Reconnue par                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------- |
| Élève      | son numéro EducaKids, sinon son nom et sa date de naissance                                    |
| Classe     | son nom dans l'année, sinon les élèves qui y sont (classe renommée)                            |
| Parent     | l'enfant déjà rattaché, sinon son numéro et son nom de famille                                 |
| Enseignant | son numéro d'identité, son téléphone ou son adresse, sinon son nom                             |
| Paiement   | l'élève, les frais, le mois, le jour et le montant, et son rang parmi les paiements identiques |

Un paiement déjà importé reste à l'élève qui l'a, même si un homonyme arrive ou si l'école corrige un
nom. Du numéro d'identité d'un enseignant, Klasso ne garde qu'une empreinte. Un import interrompu n'a
rien écrit : le relancer. Deux imports de la même école ne tournent jamais ensemble.

## Réparer une école importée avec la première version (juin 2026)

Relancer l'import suffit pour l'essentiel : il complète les factures (ligne, dates, banque), donne aux
comptes parents leur nom de famille et rattache les élèves oubliés, sans rien créer en double. Il reste,
à la main :

```sql
-- Fuseau horaire (l'école avait reçu celui de Paris)
UPDATE tenants SET timezone = 'Africa/Tunis' WHERE slug = '<école>' AND timezone = 'Europe/Paris';

-- Date d'inscription égale au jour de l'import : seulement après l'accord de l'école
UPDATE students SET "enrollmentDate" = '2025-09-01'
 WHERE "tenantId" = (SELECT id FROM tenants WHERE slug = '<école>')
   AND "externalRef" LIKE 'ek-student-%' AND "enrollmentDate" = "createdAt"::date;

-- Compte de direction inventé, que personne ne peut ouvrir (l'école en a un autre)
UPDATE users SET "deletedAt" = now()
 WHERE "tenantId" = (SELECT id FROM tenants WHERE slug = '<école>')
   AND role = 'SCHOOL_ADMIN' AND email LIKE 'admin@%.import.klasso.tn' AND "deletedAt" IS NULL;

-- Écoles dont l'adresse est vide ou bancale : à corriger avant tout import
SELECT id, slug FROM tenants WHERE slug !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$';

-- Sur la préprod : doit répondre 0, sinon des personnes réelles y ont été copiées
SELECT count(*) FROM students WHERE "externalRef" LIKE 'ek-%';
```

Si la préprod ne répond pas 0 : la remettre à zéro (workflow « Seed demo data » avec `reset`), puis
supprimer ses sauvegardes, qui contiennent les mêmes personnes.

## Données personnelles

L'extraction (`tools/educakids-export`) écrit des noms d'enfants, des téléphones et des montants dans
`output/`, ignoré par Git. Le workflow l'efface à la fin, et le serveur l'efface dès que la tâche se
termine, échec compris. Sur un poste, supprimer `output/` après usage. Ne jamais coller une ligne d'un
export dans une issue, un test ou un commentaire : le dépôt est public.
