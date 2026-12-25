# Hébergement sur le VPS

> Exploitation de Klasso sur le VPS : installation, déploiement, retour arrière, maintenance,
> sauvegardes, surveillance. Conception : `docs/superpowers/specs/2026-12-22-vps-self-hosting-design.md`.
>
> Ce dépôt est public : ce document ne contient ni adresse IP, ni nom d'hôte de serveur, ni secret.

## Vue d'ensemble

```
push fatma ─▶ deploy-vps.yml ─▶ tests, images sur GHCR ─▶ SSH restreint ─▶ préprod
push main  ─▶ deploy-vps.yml ─▶ tests, images sur GHCR ─▶ SSH restreint ─▶ production
```

- Rien n'est compilé sur le serveur : il récupère des images et les lance avec Docker Compose.
- Le Caddy de l'hôte, partagé avec d'autres projets, est la seule porte d'entrée. Les conteneurs
  n'écoutent que sur `127.0.0.1` ; PostgreSQL n'est publié sur aucun port.
- La CI n'a pas de shell sur le serveur : sa clé est verrouillée sur `deploy/bin/klasso-ci`.

| Environnement | Web                          | API                     | Mobile web              | Ports hôte (web / API) |
| ------------- | ---------------------------- | ----------------------- | ----------------------- | ---------------------- |
| préprod       | `preprod.klasso.tn`          | `api-preprod.klasso.tn` | `app-preprod.klasso.tn` | 3400 / 4200            |
| production    | `klasso.tn`, `www.klasso.tn` | `api.klasso.tn`         | `app.klasso.tn`         | 3300 / 4100            |

## Arborescence sur le serveur

Tout vit sur le disque additionnel monté sur `/mnt/klasso` :

```
/mnt/klasso/
  .klasso-disk             fichier témoin : son absence = disque non monté, tout s'arrête
  backup.key               clé de chiffrement des sauvegardes distantes (600)
  monitoring.env           optionnel : destinataire des alertes (600)
  bin/                     copie de deploy/bin
  <env>/                   prod ou preprod
    compose.yml            copie de deploy/compose.yml
    stack.env              ports et identifiants PostgreSQL (600)
    app.env                variables de l'API (600)
    backup.env             optionnel : copie distante des sauvegardes (600)
    images.env             version en service — écrit par deploy.sh
    images.prev.env        version précédente — sert au retour arrière
    pgdata/                données PostgreSQL
    backups/daily|weekly/  dumps locaux
    logs/                  journal des 20 derniers déploiements
    mobile/releases/<sha>/ bundles mobile web ; mobile/courant -> la version servie
```

Les modèles des fichiers `.env` sont dans `deploy/env/`.

## Installation initiale

À faire une fois. Les commandes s'exécutent sur le serveur, avec un compte administrateur.

### 1. Disque

Vérifier d'abord que le disque est **vide** (`lsblk -f` : ni partition ni système de fichiers), puis :

```bash
sudo mkfs.ext4 -L klasso /dev/<disque>
sudo mkdir -p /mnt/klasso
echo 'LABEL=klasso /mnt/klasso ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab
sudo mount -a && findmnt /mnt/klasso && sudo touch /mnt/klasso/.klasso-disk
```

Le fichier témoin n'est créé que si le montage a réussi : posé sur un point de montage vide, il
ferait croire aux scripts que le disque est là.

`nofail` évite qu'un disque absent bloque le démarrage du serveur. La contrepartie est gérée par le
fichier témoin et par `create_host_path: false` dans `compose.yml` : sans disque, **PostgreSQL**
refuse de démarrer au lieu de créer une base vide sur le disque système, et les scripts s'arrêtent
(code `70`). Docker ne retente pas de lui-même : c'est l'unité `klasso-stack@<env>` (étape 7) qui
démarre les conteneurs une fois le disque monté, au démarrage du serveur comme après un montage à la
main.

### 2. Fichiers

```bash
sudo mkdir -p /mnt/klasso/bin /mnt/klasso/{prod,preprod}/{pgdata,backups,mobile/releases}
# depuis un clone du dépôt :
sudo cp deploy/bin/* /mnt/klasso/bin/ && sudo chmod 755 /mnt/klasso/bin/*
for env in prod preprod; do sudo cp deploy/compose.yml /mnt/klasso/$env/compose.yml; done
```

Propriétaires (après création de l'utilisateur de l'étape 3) : `bin/` reste à `root` ; chaque
`/mnt/klasso/<env>/` et ses fichiers `.env` appartiennent à `klasso-deploy`, qui doit pouvoir y
écrire `images.env`, `mobile/` et `backups/` ; `pgdata/` est laissé à `root` (le conteneur
PostgreSQL se l'approprie à l'initialisation).

### 3. Utilisateur de déploiement

```bash
sudo useradd --system --create-home --shell /bin/bash --groups docker klasso-deploy
sudo -u klasso-deploy ssh-keygen -t ed25519 -N '' -C klasso-ci -f /home/klasso-deploy/.ssh/klasso_ci
```

Dans `/home/klasso-deploy/.ssh/authorized_keys`, une seule ligne, sur la clé publique générée :

```
restrict,command="/mnt/klasso/bin/klasso-ci" ssh-ed25519 AAAA… klasso-ci
```

`klasso-deploy` doit pouvoir écrire dans `/mnt/klasso/<env>/` (fichiers `images*.env`, `mobile/`,
`backups/`) mais pas dans `bin/`, qui reste à `root`. Vérification : une connexion avec cette clé et
la commande `bash` doit se terminer avec le code `64`.

Dans GitHub → Settings → Secrets and variables → Actions, créer les secrets :

| Secret            | Contenu                                                      |
| ----------------- | ------------------------------------------------------------ |
| `VPS_HOST`        | nom ou adresse du serveur                                    |
| `VPS_SSH_KEY`     | la clé **privée** `klasso_ci` (puis la supprimer du serveur) |
| `VPS_KNOWN_HOSTS` | résultat de `ssh-keyscan -t ed25519 <hôte>`                  |

Variables optionnelles (non secrètes) : `NEXT_PUBLIC_SENTRY_DSN_WEB`,
`NEXT_PUBLIC_TURNSTILE_SITE_KEY`.

### 4. Secrets des environnements

Pour chaque environnement, copier `deploy/env/stack.env.example` et `app.env.example` vers
`/mnt/klasso/<env>/stack.env` et `app.env`, en mode `600`, puis :

- générer **sur le serveur** le mot de passe PostgreSQL (`openssl rand -hex 32`) et les deux secrets
  JWT (`openssl rand -hex 48`) ; reporter ce mot de passe dans `DATABASE_URL`, dans le même `stack.env` ;
- recopier à la main les clés des services externes (R2, Resend, Sentry) ; le stockage R2 demande aussi
  des réglages chez Cloudflare : [`file-storage.md`](../operations/file-storage.md) ;
- renseigner `EMAIL_FROM` avec une adresse d'un domaine vérifié dans Resend : sans elle, l'API écrit
  depuis l'adresse d'essai de Resend, qui ne distribue qu'au titulaire du compte ;
- garder `TRUST_PROXY=uniquelocal` : l'API n'est joignable qu'à travers Caddy, et sans ce réglage
  elle prendrait Caddy pour l'unique client — toutes les requêtes partageraient alors le même compteur
  de limitation de débit, et le journal d'audit n'enregistrerait qu'une seule adresse. Le site, lui,
  appelle l'API par le réseau interne (`API_INTERNAL_URL=http://api:4000`, fixé dans `compose.yml`) en
  transmettant l'adresse que Caddy lui a donnée pour le visiteur (`apps/web/lib/api/upstream.ts`) ;
- en préprod : secrets JWT distincts de la production, `DEMO_ACCOUNTS_ENABLED=true`, e-mail en bac à sable.

Aucun de ces fichiers ne passe par le dépôt ni par la CI.

### 5. Caddy

Le `Caddyfile` de l'hôte est partagé : **jamais de `restart`**.

```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.avant-klasso-$(date +%Y%m%d-%H%M%S)
# insérer les blocs voulus de deploy/caddy/klasso.caddy
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
```

Puis contrôler qu'un site d'un **autre** projet répond toujours. En cas de problème, remettre la
copie datée et recharger. Un nom d'hôte n'obtient son certificat que s'il pointe déjà sur le
serveur : créer l'enregistrement DNS avant d'activer son bloc.

Ne publier que des enregistrements `A`. Un abonné IPv6 dispose de milliards d'adresses, et l'API
compte chacune à part pour ses limites (`rate-limit.guard.ts`, `login-attempts.service.ts`) : avant
d'ajouter un `AAAA`, les faire compter par réseau `/64`.

### 6. Paquets GHCR

Après le premier envoi d'images, passer une fois chaque paquet en **public** (GitHub → profil →
Packages → `klasso-api`, `klasso-tools`, `klasso-web` → Package settings → Change visibility), sinon
le serveur ne peut pas les récupérer.

### 7. Unités systemd

Démarrage après un redémarrage du serveur, sauvegarde quotidienne, essai mensuel de restauration,
remise à neuf des écoles de démonstration et retrait des anciennes sessions chaque nuit, surveillance
toutes les cinq minutes :

```bash
sudo install -m 644 deploy/systemd/* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable klasso-stack@prod.service klasso-stack@preprod.service
sudo systemctl enable --now klasso-backup@prod.timer klasso-restore-check@prod.timer klasso-watch.timer
sudo systemctl enable --now klasso-demo-reset@prod.timer klasso-demo-reset@preprod.timer
sudo systemctl enable --now klasso-purge@prod.timer klasso-purge@preprod.timer
systemctl list-timers 'klasso-*'
sudo systemctl start klasso-watch.service && journalctl -u klasso-watch.service -n 5
```

La dernière ligne lance une première surveillance : elle doit se terminer sans erreur.
`klasso-alert@` n'est jamais activée : les autres unités l'appellent quand elles échouent.

## Mettre à jour les fichiers du serveur

La CI ne remplace que les images. `compose.yml`, les scripts, les unités systemd et les blocs Caddy
s'installent à la main, avec un compte administrateur : une CI capable de les remplacer posséderait
tout le serveur, que d'autres projets partagent.

Chaque déploiement compare ces fichiers à ceux de la version déployée. S'ils diffèrent, il réussit
quand même et affiche un avertissement en haut de l'exécution GitHub Actions, avec leur liste. Depuis
un clone du dépôt sur le commit déployé :

```bash
sudo install -m 755 deploy/bin/* /mnt/klasso/bin/
for env in prod preprod; do sudo install -m 644 -o klasso-deploy -g klasso-deploy deploy/compose.yml /mnt/klasso/$env/compose.yml; done
sudo install -m 644 deploy/systemd/* /etc/systemd/system/ && sudo systemctl daemon-reload
```

Pour Caddy, reprendre l'étape 5. Un changement de `compose.yml` prend effet au déploiement suivant,
ou tout de suite avec `docker compose … up -d` (voir « Retour arrière manuel »).

## Déployer

Automatique : merger dans `fatma` (préprod) ou dans `main` (production). `deploy-vps.yml` compile les
images pendant que tous les tests tournent (`ci.yml`), et ne déploie que si les deux réussissent. Une
modification des guides seuls ne déploie rien : si elle répare un test qui bloquait, lancer le workflow à
la main.

Il se lance à la main depuis l'onglet Actions. La case « Urgence : déployer sans attendre les tests » est
faite pour une panne en cours : elle arrête l'exécution en cours sur la branche au lieu de l'attendre, et le
résumé dit alors que rien n'a été testé. Ce que le serveur avait commencé va à son terme.

`deploy.sh` vérifie la place libre et récupère les images. Dans des conteneurs à part, pendant que la
version en service continue de répondre, il **charge la nouvelle API** une première fois, puis **migre la
base**. Il remplace ensuite les conteneurs, et sonde `/health` (API et base) puis `/fr` (web). Une
connexion coupée côté CI n'interrompt pas le déploiement : il va à son terme sur le serveur, et son
journal est dans `/mnt/klasso/<env>/logs/`.

Ce premier chargement met en mémoire des fichiers que le disque est lent à lire : sans lui, l'API a déjà
mis 37 secondes à revenir. Il arrête aussi, avant tout changement, une version qui refuse les réglages
d'`app.env`.

L'API est remplacée, puis le site une fois que l'API répond. Caddy fait patienter les visiteurs qui
ouvrent une page à ce moment-là : environ 5 secondes d'habitude. Au bout de 30, ils voient une erreur. Un
formulaire envoyé pendant ce temps est refusé et doit être renvoyé, et un traitement en cours est
interrompu au bout de 5 secondes : éviter de déployer pendant un gros import.

L'application web mobile est installée en dernier : elle n'appelle jamais une API plus ancienne qu'elle.
Si elle ne se compile pas, le site et l'API sont déployés quand même, et l'exécution finit en rouge.

| Code | Signification                                                                 |
| ---- | ----------------------------------------------------------------------------- |
| `0`  | déployé                                                                       |
| `1`  | démarrage ou sondes en échec, **version précédente restaurée**                |
| `2`  | idem lors d'un premier déploiement (rien à restaurer), pile arrêtée           |
| `3`  | images introuvables ou inaccessibles : **rien n'a été modifié**               |
| `4`  | moins de 4 Go libres sur le disque système : **rien n'a été modifié**         |
| `5`  | migration de la base en échec : **la version en service continue de tourner** |
| `6`  | la nouvelle API ne se charge pas : **rien n'a été modifié**                   |
| `66` | environnement non installé                                                    |
| `70` | disque de données non monté                                                   |
| `75` | une autre opération a duré plus de 5 minutes sur cet environnement            |

« Rien n'a été modifié » vaut aussi pour l'application mobile web, livrée après l'API.

Le retour arrière restaure les images, pas le schéma : une migration déjà appliquée le reste. D'où
la règle du projet, des migrations toujours rétro-compatibles.

### Une migration a échoué (code `5`)

Le site tourne toujours sur l'ancienne version, mais Prisma refuse toute nouvelle migration tant que
l'échec n'est pas réglé (`P3009` dans le journal). GitHub Actions affiche seulement le nom de la
migration : l'erreur complète peut citer des données de familles, et ces journaux-là sont publics. Elle
est sur le serveur, dans `/mnt/klasso/<env>/logs/migration-<date>-<commit>.log`. PostgreSQL annule en bloc une migration qui échoue,
sauf si elle contient des instructions hors transaction (`CREATE INDEX CONCURRENTLY`,
`ALTER TYPE … ADD VALUE`) : dans ce cas, vérifier d'abord à la main ce qui est resté. Puis, avec la
commande `$C` de la section suivante :

```bash
$C run --rm -T api node_modules/.bin/prisma migrate resolve --rolled-back <nom_de_la_migration>
```

Corriger la migration dans le dépôt et redéployer.

## Retour arrière manuel

```bash
cd /mnt/klasso/<env>
C="sudo -u klasso-deploy docker compose --project-name klasso-<env> --env-file stack.env --env-file images.env"
sudo -u klasso-deploy cp images.prev.env images.env
$C up -d
```

Pour une version plus ancienne, relancer l'exécution de `Deploy (VPS)` du commit voulu : GitHub le permet
pendant 30 jours. Pour la même raison, « Re-run jobs » sur une exécution qui n'est pas la dernière remet en
service une version dépassée.

## Tâches de maintenance

Les workflows manuels `Seed demo data`, `Reset super-admin password`, `Purge demo fixtures`,
`Définir le mot de passe admin d'un tenant`, `Rattacher les élèves à leur classe et à leurs parents` et
`Import EducaKids` s'exécutent **sur le serveur**, dans un conteneur jetable de l'image `klasso-tools`.
La liste des tâches est fermée (`deploy/bin/maintenance.sh`) et leurs paramètres ne passent jamais par
une ligne de commande.

Les journaux de GitHub sont publics : l'école, l'adresse et le mot de passe tapés dans un formulaire y
sont masqués. Aucun formulaire ne propose d'école ni d'adresse : c'est à vous de les écrire. Deux
précautions :

- « Run workflow » propose la branche `main`, avec les formulaires de la version en production. Ceux d'avant
  la demande #242 ne masquent que le mot de passe : tant qu'elle n'est pas sur `main`, choisir `fatma`. Un
  formulaire nouveau, lui, n'apparaît dans la liste qu'une fois sur `main` ;
- pour recommencer, remplir un nouveau formulaire. « Re-run jobs » avec « Enable debug logging » peut
  ajouter au journal ce que GitHub a transmis, sans le masquer.

Une tâche refusée avec le code `64` n'a rien fait. Le plus souvent, le formulaire et le `maintenance.sh` du
serveur ne sont pas de la même version : vérifier la branche choisie, puis « Mettre à jour les fichiers du
serveur ».

La remise à zéro de la base (`reset-and-seed-demo`) est refusée sur `prod` par le serveur lui-même, et un
import EducaKids réel l'est ailleurs que sur `prod` : la préprod ne contient que des personnes inventées.
Reprendre une école, lire le rapport, relancer : [`docs/educakids/import.md`](../educakids/import.md).

### Remettre à neuf les écoles de démonstration

La minuterie `klasso-demo-reset@<env>.timer` le fait chaque nuit à 3 h 30, heure de Tunis. La même tâche se
lance à tout moment, et ne touche à aucune autre école : workflow `Seed demo data` avec la case `refresh`
(« Remet seulement les deux écoles de démonstration à la date d'aujourd'hui »), ou sur le serveur :

```bash
sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh <env> reset-demo-tenants < /dev/null
```

Ce que montrent ces écoles : [`docs/demo-scenarios.md`](../demo-scenarios.md).

### Retirer les anciennes sessions

La minuterie `klasso-purge@<env>.timer` retire chaque nuit à 4 h 30, heure de Tunis, ce qui ne sert plus à
personne, dans toutes les écoles :

| Ce qui est retiré                                                                               | Quand                        |
| ----------------------------------------------------------------------------------------------- | ---------------------------- |
| Jetons de session, utilisés ou non                                                              | 30 jours après leur échéance |
| Liens envoyés par e-mail pour confirmer une adresse ou choisir un mot de passe                  | 30 jours après leur échéance |
| Renouvellements de session écrits dans le journal (`auth.refresh`, `auth.refresh.grace_window`) | au bout de 90 jours          |

Rien d'autre ne sort du journal : les connexions, réussies ou refusées (`auth.login.*`), y restent avec
l'adresse IP et le navigateur. Les invitations restent aussi.

Les durées sont dans le code (`apps/api/src/auth/retention/how-long.ts`), et la tâche n'accepte aucun
paramètre. Elle se lance aussi à tout moment ; la relancer ne change rien :

```bash
sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh <env> purge-old-sessions < /dev/null
journalctl -u klasso-purge@prod.service -n 20     # résultat de la dernière nuit
```

Le résultat ne contient que des nombres. Les sauvegardes déjà faites gardent ces lignes jusqu'à leur
propre fin.

### Rattacher les élèves à leur classe et à leurs parents

À lancer **une fois** par environnement, juste après le premier déploiement où un élève appartient à sa
classe par son identifiant et un parent voit ses enfants par un lien, et non plus par un nom de classe et
une adresse recopiés sur la fiche. Sans cela, les anciennes fiches sortent des listes d'appel et leurs
parents ne les voient plus.

Le workflow du même nom compte seulement, tant que « Simulation » est cochée ; le relancer sans la case
pour écrire. Les mêmes tâches sur le serveur :

```bash
# compte seulement, n'écrit rien
printf 'DRY_RUN=true\n'  | sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh <env> backfill-student-links
# écrit ; une seconde exécution ne change rien
printf 'DRY_RUN=false\n' | sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh <env> backfill-student-links
```

Le résultat ne contient que des nombres et des identifiants d'écoles. Deux lignes demandent une
décision de l'école : les élèves « à placer à la main » (aucune classe de ce nom cette année) et les
« parents à vérifier » (l'enfant a déjà un autre parent : l'accès du second a pu être retiré exprès).

## Sauvegardes

`backup.sh <env>` produit un dump `pg_dump` au format personnalisé dans `backups/daily/` (ceux des 7
derniers jours), et une copie hebdomadaire le dimanche dans `backups/weekly/` (4 dimanches). Si
`backup.env` existe, une copie **chiffrée** part vers le bucket indiqué.

La minuterie `klasso-backup@prod.timer` la lance chaque nuit sous l'utilisateur `klasso-deploy`. Une
sauvegarde ne démarre pas pendant un déploiement, et un échec déclenche une alerte (voir
« Surveillance »).

```bash
systemctl list-timers 'klasso-backup@*'            # prochaine échéance
sudo systemctl start klasso-backup@prod.service    # sauvegarde immédiate
journalctl -u klasso-backup@prod.service -n 20     # résultat de la dernière exécution
```

La sauvegarde est ignorée, sans erreur, tant que le disque de données n'est pas monté.

### Copie hors du serveur

Sans elle, les sauvegardes sont sur le même disque que la base : la perte du serveur emporte tout.

1. Créer un bucket R2 **privé** réservé aux sauvegardes, et un jeton limité à ce bucket.
2. Dans la console Cloudflare, sur ce bucket : une **règle de verrouillage** (_bucket lock_) de 30
   jours, puis une règle de cycle de vie qui supprime les objets après 35 jours. Le verrou empêche de
   supprimer ou d'écraser une copie, y compris avec le jeton posé sur le serveur ; la seconde règle
   évite de garder indéfiniment des données d'élèves. La durée du verrou doit rester la plus courte des
   deux, sinon la suppression échoue.
3. Remplir `/mnt/klasso/prod/backup.env` d'après `deploy/env/backup.env.example` (mode `600`), puis
   lancer une sauvegarde et vérifier que l'objet `prod/….dump.enc` est arrivé.
4. Recopier `/mnt/klasso/backup.key` **hors du serveur** (gestionnaire de mots de passe). Sans cette
   clé, la copie est illisible le jour où le serveur est perdu.

### Restaurer

```bash
sudo -u klasso-deploy /mnt/klasso/bin/restore.sh prod latest
sudo -u klasso-deploy /mnt/klasso/bin/restore.sh prod /mnt/klasso/prod/backups/daily/<fichier>.dump
```

Cette première forme est un **essai** : le dump est restauré à côté de la base en service, le nombre
d'établissements, de comptes et d'élèves retrouvés s'affiche, puis la copie est supprimée. Rien ne
change pour les visiteurs. `klasso-restore-check@prod.timer` fait cet essai chaque mois.

Pour remettre réellement une sauvegarde en service, ajouter `--replace` :

```bash
sudo -u klasso-deploy /mnt/klasso/bin/restore.sh prod /mnt/klasso/prod/backups/daily/<fichier>.dump --replace
```

Le site s'arrête quelques dizaines de secondes. Une connexion coupée n'interrompt rien : l'opération va
à son terme, et son journal est dans `/mnt/klasso/<env>/logs/`. Tout ce qui a été saisi depuis la
sauvegarde disparaît de la base en service, mais l'ancienne base est conservée sous le nom
`klasso_before_<date>`, où l'on peut relire ce qui manque.

Les commandes qui suivent utilisent `$C`, défini dans « Retour arrière manuel ». `klasso` y est le nom
de la base en service : `POSTGRES_DB` dans `stack.env`.

Quand tout est vérifié, supprimer l'ancienne base :

```bash
$C exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" klasso_before_<date>'
```

#### Revenir à la base remplacée

La sauvegarde n'était pas la bonne, ou l'API ne démarre pas dessus :

```bash
$C stop web api
$C exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 --single-transaction' <<'SQL'
ALTER DATABASE klasso RENAME TO klasso_ecartee;
ALTER DATABASE klasso_before_<date> RENAME TO klasso;
SQL
$C up -d
```

#### Reprendre une partie des données

Une classe effacée par erreur, une seule école touchée : remplacer la base effacerait aussi le travail
de toutes les autres. Avec `--keep`, la copie reste à côté de la base en service, sous le nom affiché
(`klasso_restored_<date>`) :

```bash
sudo -u klasso-deploy /mnt/klasso/bin/restore.sh prod /mnt/klasso/prod/backups/daily/<fichier>.dump --keep
$C exec postgres sh -c 'psql -U "$POSTGRES_USER" -d klasso_restored_<date>'
```

Dans `psql`, sortir de la copie les lignes voulues, passer dans la base en service et les y ajouter, en
commençant par les tables dont les autres dépendent. Par exemple, une classe puis ses élèves :

```
\copy (SELECT * FROM classes WHERE id = '<classe>') TO '/tmp/classes.copy'
\copy (SELECT * FROM students WHERE "classId" = '<classe>') TO '/tmp/students.copy'
\c klasso
\copy classes FROM '/tmp/classes.copy'
\copy students FROM '/tmp/students.copy'
\! rm /tmp/*.copy
```

Supprimer ensuite la copie : `$C exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" klasso_restored_<date>'`.

#### Depuis une copie distante

Une copie distante se déchiffre avant d'être restaurée :

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -pass file:/mnt/klasso/backup.key -in <fichier>.dump.enc -out <fichier>.dump
```

**Serveur perdu** : refaire l'installation initiale sur un nouveau serveur, relancer le workflow
`Deploy (VPS)` sur `main` (il crée la base et son schéma), puis restaurer la dernière copie distante
avec `--replace` et faire pointer les noms DNS vers la nouvelle adresse.

## Surveillance

`klasso-watch.timer` contrôle toutes les cinq minutes les trois adresses publiques, la place libre
des deux disques, l'âge de la dernière sauvegarde et la validité des certificats. Il écrit quand un
problème apparaît, puis quand il disparaît ; jamais deux fois pour le même. Un échec de sauvegarde ou de
l'essai de restauration envoie la fin de son journal.

Rien ne part tant que `/mnt/klasso/monitoring.env` n'existe pas (modèle :
`deploy/env/monitoring.env.example`) :

```bash
sudo install -m 600 -o klasso-deploy -g klasso-deploy deploy/env/monitoring.env.example /mnt/klasso/monitoring.env
sudo nano /mnt/klasso/monitoring.env        # ALERT_EMAIL_TO
echo 'Essai' | sudo -u klasso-deploy /mnt/klasso/bin/notify.sh 'Klasso : essai des alertes'
```

Cette surveillance vit sur le serveur, et ses scripts sur le disque de données : elle ne peut signaler
ni l'arrêt du serveur, ni l'absence de ce disque. C'est le rôle du workflow `Uptime`, qui appelle les
adresses depuis GitHub, voir [`monitoring.md`](../operations/monitoring.md).

## Mettre à jour PostgreSQL

La version est fixée dans `compose.yml` pour qu'aucun déploiement ne la change. Pour une version
mineure (`17.x`) : modifier la version dans `deploy/compose.yml`, faire une sauvegarde, installer le
fichier sur le serveur, puis `$C up -d postgres` (quelques secondes d'arrêt) — d'abord en préprod. Une
version majeure ne relit pas les données de la précédente : elle demande un dossier `pgdata` neuf et une
restauration.

La même version est écrite dans `docker-compose.yml`, `ci.yml` et `deploy-vps.yml`, pour que les tests
tournent sur celle du serveur : les changer ensemble, un contrôle refuse deux versions différentes.

## Dépannage

| Symptôme                                    | Cause probable et action                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| « Publish images » en rouge sur GitHub      | trois envois coupés, rien d'installé : « Re-run failed jobs » sur la dernière exécution  |
| Déploiement en code `70`                    | disque non monté : `findmnt /mnt/klasso`, puis `sudo mount -a`                           |
| Déploiement en code `3`                     | paquet GHCR encore privé (voir « Paquets GHCR ») ou image absente ; rien n'a été modifié |
| Déploiement en code `1` ou `2`              | `docker compose … logs --tail 100 api web` dans `/mnt/klasso/<env>`                      |
| Déploiement en code `4`                     | libérer de la place sur le disque système ; les anciennes images de Klasso le sont déjà  |
| Déploiement en code `5`                     | voir « Une migration a échoué »                                                          |
| Déploiement en code `6`                     | souvent un réglage absent ou refusé d'`app.env` : la raison est dans `logs/load-….log`   |
| `/health` répond `503`                      | l'API tourne mais n'atteint pas PostgreSQL : état et journaux du conteneur `postgres`    |
| Le site répond mais pas l'API               | `curl -i http://127.0.0.1:<port API>/health` sur le serveur, puis les journaux de `api`  |
| Certificat absent sur un nouveau nom d'hôte | l'enregistrement DNS ne pointe pas encore sur le serveur                                 |
| Disque système presque plein                | `docker system df` ; les journaux des conteneurs de Klasso sont plafonnés à 50 Mo chacun |
