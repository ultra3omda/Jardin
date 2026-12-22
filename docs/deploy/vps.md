# Hébergement sur le VPS

> Exploitation de Klasso sur le VPS : installation, déploiement, retour arrière, maintenance,
> sauvegardes. Conception : `docs/superpowers/specs/2026-12-22-vps-self-hosting-design.md`.
>
> Ce dépôt est public : ce document ne contient ni adresse IP, ni nom d'hôte de serveur, ni secret.

## Vue d'ensemble

```
push fatma ─▶ deploy-vps.yml ─▶ images sur GHCR ─▶ SSH restreint ─▶ préprod
push main  ─▶ deploy-vps.yml ─▶ images sur GHCR ─▶ SSH restreint ─▶ production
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
(code `70`). L'API et le site, eux, démarrent mais l'API échoue faute de base. Une fois le disque
remonté, relancer la pile (`docker compose … up -d`) : PostgreSQL ne repart pas tout seul.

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
`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `EXPO_PUBLIC_PERSONA`.

### 4. Secrets des environnements

Pour chaque environnement, copier `deploy/env/stack.env.example` et `app.env.example` vers
`/mnt/klasso/<env>/stack.env` et `app.env`, en mode `600`, puis :

- générer **sur le serveur** le mot de passe PostgreSQL (`openssl rand -hex 32`) et les deux secrets
  JWT (`openssl rand -hex 48`) ; reporter ce mot de passe dans `DATABASE_URL`, dans le même `stack.env` ;
- recopier à la main les clés des services externes (R2, Resend, Sentry) ;
- garder `TRUST_PROXY=uniquelocal` : l'API n'est joignable qu'à travers Caddy, et sans ce réglage
  elle prendrait Caddy pour l'unique client — toutes les requêtes partageraient alors le même compteur
  de limitation de débit, et le journal d'audit n'enregistrerait qu'une seule adresse. **Limite
  connue** : cela ne distingue que les clients qui appellent l'API directement (application mobile).
  Le site relaie les appels de ses visiteurs sans transmettre leur adresse : tant que ce n'est pas
  corrigé, tous les visiteurs du site hébergé sur le serveur partagent un même compteur ;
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

### 6. Paquets GHCR

Après le premier envoi d'images, passer une fois chaque paquet en **public** (GitHub → profil →
Packages → `klasso-api`, `klasso-tools`, `klasso-web` → Package settings → Change visibility), sinon
le serveur ne peut pas les récupérer.

## Déployer

Automatique : merger dans `fatma` (préprod) ou dans `main` (production). `deploy-vps.yml` peut
aussi être relancé à la main depuis l'onglet Actions.

`deploy.sh` récupère les images, démarre la pile, puis sonde `/health` (API) et `/fr` (web) :

| Code | Signification                                                       |
| ---- | ------------------------------------------------------------------- |
| `0`  | déployé                                                             |
| `1`  | démarrage ou sondes en échec, **version précédente restaurée**      |
| `2`  | idem lors d'un premier déploiement (rien à restaurer), pile arrêtée |
| `3`  | images introuvables ou inaccessibles : **rien n'a été modifié**     |
| `66` | environnement non installé                                          |
| `70` | disque de données non monté                                         |
| `75` | un autre déploiement est en cours sur cet environnement             |

Le retour arrière restaure les images, pas le schéma : une migration déjà appliquée le reste. D'où
la règle du projet, des migrations toujours rétro-compatibles.

## Retour arrière manuel

```bash
cd /mnt/klasso/<env>
sudo -u klasso-deploy cp images.prev.env images.env
sudo -u klasso-deploy docker compose --project-name klasso-<env> \
  --env-file stack.env --env-file images.env up -d
```

Pour une version plus ancienne, relancer le workflow `Deploy (VPS)` sur le commit voulu.

## Tâches de maintenance

Les workflows manuels `Seed demo data`, `Reset super-admin password`, `Purge demo fixtures`,
`Définir le mot de passe admin d'un tenant` et `Import EducaKids` s'exécutent **sur le serveur**, dans
un conteneur jetable de l'image `klasso-tools`. La liste des tâches est fermée
(`deploy/bin/maintenance.sh`) et leurs paramètres ne passent jamais par une ligne de commande.

La remise à zéro de la base (`reset-and-seed-demo`) est refusée sur `prod` par le serveur lui-même.

## Sauvegardes

`backup.sh <env>` produit un dump `pg_dump` au format personnalisé dans `backups/daily/` (7
conservés), et une copie hebdomadaire le dimanche dans `backups/weekly/` (4 conservées). Si
`backup.env` existe, une copie **chiffrée** part vers le bucket indiqué.

Planification par une minuterie `systemd` quotidienne, lancée sous l'utilisateur `klasso-deploy`. Les
unités sont des gabarits (`deploy/systemd/`), une instance par environnement :

```bash
sudo install -m 644 deploy/systemd/klasso-backup@.service deploy/systemd/klasso-backup@.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now klasso-backup@prod.timer
systemctl list-timers 'klasso-backup@*'            # prochaine échéance
sudo systemctl start klasso-backup@prod.service    # sauvegarde immédiate
journalctl -u klasso-backup@prod.service -n 20     # résultat de la dernière exécution
```

La sauvegarde est ignorée, sans erreur, tant que le disque de données n'est pas monté.

> La clé `/mnt/klasso/backup.key` doit exister **aussi hors du serveur**. Sans elle, la copie
> distante est illisible le jour où le serveur est perdu.

### Restaurer

Toujours d'abord dans une base jetable, pour vérifier le dump :

```bash
cd /mnt/klasso/<env>
C="docker compose --project-name klasso-<env> --env-file stack.env --env-file images.env"
$C exec -T postgres sh -c 'createdb -U "$POSTGRES_USER" restore_check'
$C exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d restore_check --no-owner' < backups/daily/<fichier>.dump
$C exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d restore_check -c "\dt"'
$C exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" restore_check'
```

Une copie distante se déchiffre avec
`openssl enc -d -aes-256-cbc -pbkdf2 -pass file:/mnt/klasso/backup.key -in <fichier>.dump.enc -out <fichier>.dump`.

Pour une restauration réelle : arrêter `api` et `web`, restaurer dans la base de l'environnement
**avec le rôle applicatif** (les politiques RLS supposent que l'application est propriétaire des
tables), puis redémarrer.

## Dépannage

| Symptôme                                    | Cause probable et action                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Déploiement en code `70`                    | disque non monté : `findmnt /mnt/klasso`, puis `sudo mount -a`                              |
| Déploiement en code `3`                     | paquet GHCR encore privé (voir « Paquets GHCR ») ou image absente ; rien n'a été modifié    |
| Déploiement en code `1` ou `2`              | `docker compose … logs --tail 100 api web` dans `/mnt/klasso/<env>`                         |
| Le site répond mais pas l'API               | `curl -i http://127.0.0.1:<port API>/health` sur le serveur, puis les journaux de `api`     |
| Certificat absent sur un nouveau nom d'hôte | l'enregistrement DNS ne pointe pas encore sur le serveur                                    |
| Disque système presque plein                | `docker image ls 'ghcr.io/*/klasso-*'` : seules deux versions par environnement sont utiles |
