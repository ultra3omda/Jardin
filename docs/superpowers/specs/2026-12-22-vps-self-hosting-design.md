# Design — Hébergement complet de Klasso sur le VPS (sortie de Vercel, Railway et Neon)

- **Date** : 2026-12-22
- **Statut** : Approuvé par l'utilisateur le 2026-12-22
- **Auteur** : Claude Code + ultra3omda
- **Approche retenue** : conteneurs Docker (web, API, PostgreSQL) derrière le reverse proxy Caddy déjà
  en place sur le VPS ; images compilées par GitHub Actions ; déploiement par SSH restreint.
- **Documents liés** :
  - `docs/deploy/preprod.md` (stratégie préprod `fatma` → `main`, conservée)
  - `docs/deploy/api-railway.md` (devient obsolète)
  - `docs/superpowers/specs/2026-06-18-tenant-domain-automation-ovh-design.md` (sous-domaines par école — hors périmètre ici, voir §9)

> Ce dépôt est public : ce document ne contient ni adresse IP, ni nom d'hôte, ni secret. Les valeurs
> propres au serveur vivent dans les secrets GitHub et dans des fichiers `.env` sur le VPS.

---

## 1. Intention

Faire tourner **tout Klasso sur le VPS de l'utilisateur** : site web, version web de l'app mobile, API
et base PostgreSQL. Objectif : ne plus dépendre des offres gratuites de Vercel, Railway et Neon, et
maîtriser l'ensemble sur une seule machine.

### Pourquoi maintenant

Constat du 2026-12-22 :

- **L'API de production est hors ligne.** L'essai Railway est terminé ; `api.klasso.tn` répond
  « Application not found ». D'après Neon, plus aucune requête n'atteint la base depuis environ cinq mois.
- **La base de production existe toujours** sur Neon (PostgreSQL 17, Francfort). Sa branche `production`
  est archivée et se réactive à la première connexion. Les données sont récupérables.
- **Le secret `VERCEL_TOKEN` est refusé** : les déploiements web et mobile web par workflow échouent.
- Le site `klasso.tn` s'affiche encore (Vercel), mais rien de ce qui appelle l'API ne fonctionne.

Conséquence : il n'y a pas de service en marche à préserver côté API et base. La migration est une
**remise en service**, pas une bascule à chaud. Seul le site vitrine demande une bascule DNS soignée.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**

1. API de production de nouveau en ligne sur `api.klasso.tn`, avec les données existantes.
2. Web et mobile web servis par le VPS, en préprod puis en production.
3. Un push sur `fatma` déploie la préprod, un push sur `main` déploie la production, sans geste manuel.
4. Sauvegardes de la base automatiques, vérifiables, avec une copie hors du serveur.
5. Retour arrière possible à chaque étape pendant la période d'observation.

**Non-objectifs**

- Sous-domaines automatiques par école (`<slug>.klasso.tn`) : chantier séparé (§9).
- Haute disponibilité, réplication, CDN.
- Refonte du code applicatif au-delà de ce qu'exige la sortie de Vercel (§6).
- Publication sur les stores : les builds EAS continuent de viser `api.klasso.tn`, inchangé.

**Anti-objectifs** (échecs même si « ça marche »)

- Casser ou ralentir les autres projets hébergés sur le même VPS.
- Faire transiter des secrets de production par le dépôt, les journaux de CI ou une conversation.
- Mettre des données réelles de parents et d'élèves dans la préprod.
- Rendre la base ou l'API joignables directement depuis Internet.

## 3. Contraintes

- **VPS partagé** : 6 vCPU, 12 Go de RAM, Ubuntu 26.04. Une quarantaine de conteneurs d'autres projets y
  tournent. Le disque principal est occupé à 94 %.
- **Disque additionnel de 50 Go** commandé pour Klasso (à monter, voir §5.1).
- **Reverse proxy imposé** : un Caddy 2.6 système occupe déjà les ports 80 et 443 et sert les autres
  projets, avec un bloc « attrape-tout » `https://` en TLS à la demande. Klasso s'y ajoute par des blocs
  de site explicites ; il ne remplace ni ne redémarre ce Caddy.
- **Dépôt public** : pas de runner GitHub auto-hébergé pour Klasso (une PR externe pourrait exécuter du
  code sur le serveur).
- **Latence** : le VPS est au Canada, environ 120 ms depuis la Tunisie. Accepté par l'utilisateur.
- **Règles du projet** (`CLAUDE.md`) : toute PR passe par `fatma` ; la modification de
  `.github/workflows/` et l'ajout d'une dépendance lourde exigent une validation explicite, que
  l'approbation de ce document vaut pour les éléments listés en §6 et §7.

## 4. Approches envisagées

|                           | A. Docker + images compilées en CI (retenue) | B. Installation directe (Node, PM2, PostgreSQL système) | C. Plateforme auto-hébergée (Coolify, Dokploy) |
| ------------------------- | -------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| Cohabitation              | isolée des autres projets                    | versions de Node et de PostgreSQL partagées avec l'hôte | veut les ports 80/443, déjà pris par Caddy     |
| Charge sur le VPS         | aucune compilation sur place                 | `next build` consomme 2 Go de RAM et du disque          | service permanent supplémentaire               |
| Retour arrière            | relancer l'image précédente                  | recompiler l'ancienne version                           | intégré                                        |
| Cohérence avec le serveur | Docker et Caddy déjà utilisés                | un autre projet du serveur fonctionne ainsi             | nouvel outil à apprendre                       |

**Choix : A.** Le disque et la RAM du serveur sont comptés ; compiler ailleurs est le facteur décisif. C
est écartée par le conflit de ports, B par le coût des compilations sur une machine partagée.

## 5. Architecture cible

```
Internet ──▶ Caddy (hôte, 80/443, existant)
              ├─ klasso.tn, www            ─▶ 127.0.0.1:3300  web  (prod)
              ├─ api.klasso.tn             ─▶ 127.0.0.1:4100  api  (prod)   ── postgres prod (réseau Docker)
              ├─ app.klasso.tn             ─▶ fichiers statiques mobile web (prod)
              ├─ preprod.klasso.tn         ─▶ 127.0.0.1:3400  web  (préprod)
              ├─ api-preprod.klasso.tn     ─▶ 127.0.0.1:4200  api  (préprod) ── postgres préprod
              └─ app-preprod.klasso.tn     ─▶ fichiers statiques mobile web (préprod)
```

### 5.1 Disque et arborescence

Le disque additionnel est formaté en ext4 et monté sur `/mnt/klasso` (entrée `fstab` par UUID, option
`nofail` pour ne jamais bloquer le démarrage du serveur). Tout ce qui est propre à Klasso y vit :

```
/mnt/klasso/
  bin/deploy.sh            script de déploiement (seule commande autorisée à la clé de CI)
  prod/      compose.yml  .env (600)  pgdata/  backups/  mobile/releases/<sha>/  mobile/courant -> …
  preprod/   idem
```

Les images Docker restent dans le stockage Docker du disque principal. Pour en limiter le poids :
images allégées (§6), deux versions seulement (courante et précédente) conservées par environnement,
purge des autres par le script de déploiement. Les images de production sont **recompilées** au merge sur
`main` et non promues depuis la préprod : `fatma → main` se fait par merge commit, donc le SHA diffère.
C'est le comportement actuel (Vercel recompilait aussi) ; la promotion par empreinte est écartée comme
complexité inutile à ce stade.

**Garde de montage.** Les montages de données sont déclarés avec `create_host_path: false` : si le
disque additionnel est absent au démarrage, les conteneurs refusent de démarrer au lieu d'initialiser
une base vide sur le disque principal. `deploy.sh` vérifie en plus un fichier témoin sur le disque.

### 5.2 Conteneurs

Un projet Compose par environnement (`klasso-prod`, `klasso-preprod`), trois services chacun :

| Service    | Image                                    | Écoute                                    | Notes                                                             |
| ---------- | ---------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------- |
| `postgres` | `postgres:17-alpine`                     | réseau Docker interne uniquement          | données dans `pgdata/` ; version 17 pour recevoir la copie Neon   |
| `api`      | `ghcr.io/<owner>/klasso-api:<sha>`       | `127.0.0.1:4100` (prod), `4200` (préprod) | `prisma migrate deploy` au démarrage (inchangé) ; sonde `/health` |
| `web`      | `ghcr.io/<owner>/klasso-web:<env>-<sha>` | `127.0.0.1:3300` (prod), `3400` (préprod) | Next.js en mode `standalone`                                      |

Aucun port n'est publié sur `0.0.0.0` : sur ce serveur, Docker contourne le pare-feu `ufw` pour les ports
publiés sur toutes les interfaces. Limites mémoire par conteneur pour protéger les autres projets
(ordre de grandeur : `api` 768 Mo, `web` 512 Mo, `postgres` 1 Go ; à ajuster après mesure).

### 5.3 Caddy

Ajout de blocs de site explicites pour les six noms de §5 dans le `Caddyfile` de l'hôte. Procédure
imposée, calquée sur la convention déjà en usage sur le serveur :

1. copie datée du fichier (`Caddyfile.avant-klasso-<date>`) ;
2. `caddy validate` sur le nouveau fichier ;
3. `reload` (jamais `restart`), puis contrôle qu'un site d'un autre projet répond toujours.

Certificats : émission automatique classique par nom d'hôte. Klasso n'utilise pas le TLS à la demande
dans ce chantier. Le proxy transmet les WebSockets (Socket.IO `/messaging`) sans réglage particulier.
En-têtes : compression, et `X-Robots-Tag: noindex` sur les trois hôtes de préprod.

### 5.4 Mobile web

Le bundle `expo export` est statique. Il est envoyé par la CI dans `mobile/releases/<sha>/`, puis le
lien `mobile/courant` bascule dessus ; Caddy le sert avec repli sur `index.html` (routes côté client).
Le script `flatten-vercel-assets.mjs`, qui contournait une limite propre à Vercel, est conservé tel
quel dans un premier temps (il est inoffensif) puis retiré dans une PR séparée après vérification.

## 6. Changements dans le dépôt

| Fichier                                                                   | Changement                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/Dockerfile` (nouveau)                                           | build multi-étapes, sortie `standalone`, `NEXT_PUBLIC_*` passés en arguments de build                                                                                                                                                                                                                      |
| `apps/web/next.config.mjs`                                                | `output: 'standalone'` + racine de traçage du monorepo ; HSTS et `upgrade-insecure-requests` pilotés par un **argument de build** `HTTPS_DEPLOYMENT=1` (aujourd'hui conditionnés à `VERCEL=1`, donc perdus hors Vercel). Il n'est pas défini dans la CI, dont les tests Playwright servent le site en http |
| `apps/web/package.json`                                                   | ajout de `sharp`, requis par l'optimiseur d'images de Next.js hors Vercel — **dépendance native, validation demandée**                                                                                                                                                                                     |
| `apps/api/Dockerfile`                                                     | allègement de l'image finale (dépendances de production seules) pour ménager le disque                                                                                                                                                                                                                     |
| `apps/api/package.json`                                                   | `prisma` passe de `devDependencies` à `dependencies` : `start:prod` lance `prisma migrate deploy`, la CLI doit donc exister dans l'image allégée. Aucune nouvelle dépendance                                                                                                                               |
| `apps/api/src/common/config/configuration.ts` et CSP de `next.config.mjs` | retrait des adresses `vercel.app` (origines CORS par défaut, `connect-src`), à l'étape 5 seulement                                                                                                                                                                                                         |
| Pages admin tenants (2 fichiers)                                          | adresses `vercel.app` en dur remplacées par des variables d'environnement                                                                                                                                                                                                                                  |
| `deploy/` (nouveau)                                                       | `compose.yml` paramétré par environnement, `deploy.sh`, `maintenance.sh`, extrait de `Caddyfile`, `backup.sh`, modèles `.env.example` sans valeur                                                                                                                                                          |
| `.github/workflows/deploy-vps.yml` (nouveau)                              | remplace `deploy-web.yml`, `deploy-mobile.yml` et `deploy-api.yml`, **supprimés dans la même PR** (ils échouent déjà) — **validation demandée**                                                                                                                                                            |
| Workflows de maintenance (5)                                              | `seed-prod`, `reset-super-admin`, `purge-demo-fixtures`, `set-tenant-admin`, `import-educakids` : réécrits pour s'exécuter sur le VPS (§7.1) — **validation demandée**                                                                                                                                     |
| `docs/deploy/` , `CLAUDE.md`                                              | nouvelle doc d'exploitation ; retrait des mentions Vercel/Railway/Neon devenues fausses                                                                                                                                                                                                                    |

`ci.yml` n'est pas modifié. Aucun changement du schéma Prisma, du code de paiement ni du code
d'isolation multi-tenant.

## 7. Chaîne de déploiement

```
push fatma ─▶ build images (GitHub Actions) ─▶ GHCR ─▶ SSH : deploy.sh preprod <sha>
push main  ─▶ build images                  ─▶ GHCR ─▶ SSH : deploy.sh prod <sha>
```

- **Déclencheur** : `push` sur `fatma` et `main`, comme les workflows actuels. La CI n'est pas un
  prérequis technique du déploiement ; elle l'est en amont, puisque rien n'atteint ces branches sans PR
  à CI verte. Pas de `workflow_run` (il ne se déclenche que depuis la branche par défaut).
- **Registre** : GitHub Container Registry, images publiques (le code l'est déjà ; les images ne
  contiennent aucun secret, seulement des variables `NEXT_PUBLIC_*`). Un paquet GHCR naît privé :
  l'utilisateur passe chaque paquet en public une fois, après le premier envoi.
- **Variables de build du web** (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, DSN Sentry, clé de site
  Turnstile, domaine de base) : ce sont des valeurs publiques, aujourd'hui dans Vercel. Elles deviennent
  des **variables** GitHub Actions (pas des secrets), une série pour la préprod, une pour la production.
- **Accès SSH de la CI** : un utilisateur système dédié, dont l'unique clé autorisée est verrouillée par
  une commande forcée sur `deploy.sh`. La clé ne donne pas de shell. Le script valide ses deux arguments
  (environnement dans une liste fermée, SHA hexadécimal) avant toute action.
- **`deploy.sh`** : récupère les images, redémarre les services, attend `/health` et la page d'accueil,
  et **revient à la version précédente** si la sonde échoue ; puis purge les anciennes images Klasso.
- **Garde-fous conservés** : une ref autre que `main` ne peut jamais cibler la production.
- **Secrets GitHub à créer par l'utilisateur** : hôte, clé SSH de déploiement, empreinte d'hôte.
  **À supprimer** : `DATABASE_URL` et `IMPORT_DATABASE_URL` dès l'étape 2 (§7.1) ; `VERCEL_TOKEN`,
  `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID*`, `RAILWAY_TOKEN*` à l'étape 5.

### 7.1 Tâches de maintenance

Cinq workflows manuels se connectent aujourd'hui à la base de production depuis les runners GitHub, via
les secrets `DATABASE_URL` / `IMPORT_DATABASE_URL`. Deux conséquences :

- **Danger immédiat après la copie.** Ces secrets pointent sur Neon. `seed-prod.yml` exécute
  `prisma migrate reset --force` : lancé par habitude après la migration, il agirait sur une base qui
  n'est plus la bonne. Les deux secrets sont donc supprimés dès que la copie est validée (étape 2).
- **Ils ne peuvent plus fonctionner tels quels**, la base n'étant plus joignable depuis Internet.

Ils sont réécrits : le workflow ouvre la même connexion SSH restreinte et appelle `maintenance.sh
<env> <tâche>`, où la tâche appartient à une **liste fermée** (`seed-demo`, `reset-super-admin`,
`purge-demo-fixtures`, `set-tenant-admin`, `import-educakids`). La tâche s'exécute dans un conteneur
jetable sur le réseau interne de l'environnement, à partir d'une image « outils » qui contient les
scripts et leurs dépendances de développement (`tsx`, `ts-node`, seeds). `seed-demo` avec remise à zéro
reste **interdit sur `prod`** par le script lui-même ; il sert à alimenter la préprod (§8.3).

## 8. Données

### 8.1 Secrets

- **Régénérés sur le serveur**, jamais affichés : secrets JWT, mots de passe PostgreSQL. Toutes les
  sessions existantes sont invalidées, ce qui est sans effet puisque l'API est arrêtée.
- **Repris de l'existant** (clés R2, Resend, Sentry, chaîne de connexion Neon pour la copie) : collés
  par l'utilisateur lui-même dans le `.env` du serveur. Ils ne passent ni par le dépôt ni par la CI.
- La préprod reçoit ses propres secrets JWT, un e-mail en bac à sable et aucun accès aux données de production.
- **Périmètre fonctionnel inchangé.** Le service Railway ne portait que 21 variables : aucune pour
  ClicToPay, les SMS Orange, le secret Turnstile, le jeton Expo Push ni l'automatisation des
  sous-domaines. Ces fonctions n'étaient donc pas actives sur l'API de production ; la migration
  reproduit cet état, leur activation reste une décision séparée.

### 8.2 Copie de la base de production

1. `pg_dump` (client 17, lancé depuis un conteneur sur le VPS) sur la connexion **directe** Neon.
2. Restauration dans le PostgreSQL 17 du VPS, sans propriétaires ni droits Neon.
3. **Un seul rôle** restaure et sert l'application. Les tables ont RLS activé et leurs politiques
   supposent que l'application se connecte en tant que propriétaire des tables : un rôle applicatif
   distinct du rôle de restauration verrait des tables vides.
4. Vérifications bloquantes, faites avec ce même rôle : même liste de tables, même nombre de lignes
   table par table, `prisma migrate status` sans migration en attente ni divergence.
5. Neon n'est **ni modifié ni supprimé** : il reste la source de repli pendant 30 jours.

### 8.3 Préprod

Base distincte, remplie par les **données de démonstration** existantes (seeds), jamais par une copie de
la production. Les migrations Prisma y sont donc éprouvées avant `main`.

### 8.4 Sauvegardes

- `pg_dump` quotidien de la base de production vers `backups/` : 7 quotidiennes et 4 hebdomadaires.
- Copie chiffrée hors serveur vers Cloudflare R2, dans un **bucket privé dédié** créé par l'utilisateur
  avec un jeton limité à ce bucket (le bucket actuel des photos a une URL publique et ne convient pas).
- La clé de chiffrement est générée sur le serveur ; **l'utilisateur en conserve une copie hors du
  serveur** (gestionnaire de mots de passe). Sans elle, la copie distante serait inutilisable le jour où
  le VPS est perdu, qui est précisément le cas qu'elle couvre.
- Un essai de restauration dans une base jetable fait partie de la recette, et sa procédure est documentée.
- La sauvegarde automatique du VPS par l'hébergeur reste un filet supplémentaire, pas le mécanisme principal.

## 9. Ordre de réalisation

Chaque étape est validée avant la suivante ; les changements de DNS sont faits par l'utilisateur ou
avec son accord explicite au moment voulu.

| #   | Étape                                                                                                                                                                                                                                   | Réversible ?                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 0   | Disque monté ; secrets déposés par l'utilisateur ; bucket R2 de sauvegarde créé ; **nouveaux enregistrements DNS** vers le VPS : `preprod`, `api-preprod`, `app`, `app-preprod`, et `next` (nom temporaire de recette de la production) | oui                                                                  |
| 1   | PR vers `fatma` : Dockerfiles, `deploy/`, workflows ; socle VPS ; paquets GHCR passés en public ; préprod complète en ligne, alimentée par `seed-demo`                                                                                  | oui                                                                  |
| 2   | Copie de la base Neon vers le VPS et vérifications ; suppression des secrets `DATABASE_URL` / `IMPORT_DATABASE_URL`                                                                                                                     | oui (Neon intact)                                                    |
| 3   | PR `fatma → main` : API de production démarrée sur le VPS et contrôlée en local sur son port ; puis DNS `api.klasso.tn` vers le VPS                                                                                                     | oui (rien ne marchait avant)                                         |
| 4   | Web de production recetté sur `next.klasso.tn` et mobile web sur `app.klasso.tn` ; puis DNS `klasso.tn` et `www` vers le VPS                                                                                                            | oui : remettre les enregistrements Vercel (TTL abaissé au préalable) |
| 5   | Observation 14 jours, puis retrait des projets Vercel et de leur intégration Git, du projet Railway, des secrets obsolètes, du nom `next`, et des adresses `vercel.app` restant dans le code                                            | —                                                                    |
| 6   | Suppression de Neon après 30 jours et une restauration de sauvegarde réussie                                                                                                                                                            | non                                                                  |

**Certificats et DNS.** Caddy ne peut obtenir un certificat pour un nom que lorsque ce nom pointe
déjà sur le VPS. D'où le nom temporaire `next` pour recetter la production en vrai HTTPS avant la
bascule, et une coupure brève attendue au moment où `api`, `klasso.tn` et `www` changent de cible : le
temps de la propagation DNS et de l'émission du certificat. Pour `api`, elle est sans effet (le service
est déjà arrêté) ; pour le site, elle est réduite en abaissant le TTL la veille.

**Avant l'étape 5**, contrôle de la zone DNS : s'il existe des enregistrements `<slug>.klasso.tn`
pointant vers Vercel, ils sont traités un par un. Aucun n'est attendu, l'automatisation des
sous-domaines n'ayant jamais été activée sur l'API de production.

**Hors périmètre, à planifier ensuite** : sous-domaines par école (le VPS simplifie le sujet : DNS
générique vers le serveur et certificats délivrés par Caddy, à la place de l'API Vercel), activation de
RLS en production, supervision externe, alignement de la CI sur PostgreSQL 17.

## 10. Risques

| Risque                                                          | Parade                                                                                                 |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Une erreur dans le `Caddyfile` partagé coupe les autres projets | copie datée, `validate`, `reload`, contrôle d'un autre site, retour immédiat à la copie                |
| Disque principal saturé par les images                          | image API unique, deux versions conservées, purge à chaque déploiement, alerte si moins de 3 Go libres |
| Panne du VPS = tout Klasso arrêté                               | accepté ; sauvegardes hors serveur et procédure de réinstallation documentée                           |
| Divergence de schéma entre Neon et les migrations du dépôt      | `prisma migrate status` bloquant à l'étape 2                                                           |
| Clé SSH de CI compromise                                        | commande forcée, aucun shell, arguments validés, clé révocable sans toucher aux autres accès           |
| Surconsommation mémoire au détriment des autres projets         | limites par conteneur, mesure après mise en service                                                    |
| Disque additionnel non monté au démarrage                       | montages sans création de chemin, fichier témoin, conteneurs qui refusent de démarrer                  |
| Tâche de maintenance lancée contre l'ancienne base              | secrets `DATABASE_URL` supprimés dès l'étape 2, tâches réécrites pour le VPS                           |

## 11. Laissé au réalisateur

Numéros de port exacts s'ils sont pris le jour de l'installation, forme précise des limites mémoire,
outil de copie vers R2, découpage en PR à l'intérieur de l'étape 1, contenu détaillé des scripts.

## 12. Choix faits par l'auteur, à confirmer à la lecture

Décisions prises sans question préalable, que l'approbation du document entérine :

1. Images de production recompilées sur `main` plutôt que promues depuis la préprod (§5.1).
2. Déploiement déclenché par le `push`, sans attendre la CI du même commit, comme aujourd'hui (§7).
3. Images GHCR publiques (§7).
4. Suppression des trois anciens workflows de déploiement dès la première PR, et non en fin de chantier (§6).
5. Les cinq workflows de maintenance sont conservés et réécrits pour s'exécuter sur le VPS (§7.1).
6. Préprod alimentée par les données de démonstration, jamais par la production (§8.3).
7. Un seul rôle PostgreSQL, à la fois propriétaire des tables et utilisateur de l'application (§8.2).
8. Fonctions non configurées sur Railway (paiement, SMS, Turnstile, push) laissées telles quelles (§8.1).
9. Nom temporaire `next.klasso.tn` pour recetter la production avant bascule (§9).
