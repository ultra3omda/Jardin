# Hébergement VPS — Plan B : base de production et API de production

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** copier la base de production de Neon vers le PostgreSQL 17 du VPS, démarrer l'API de production sur le VPS et y faire pointer `api.klasso.tn`.

**Architecture:** la pile `klasso-prod` (PostgreSQL, API, web) est installée sur le VPS à côté de la préprod, avec les mêmes scripts et le même `compose.yml`. La base est restaurée **avant** le premier démarrage de l'API, puis la PR `fatma → main` déclenche le premier déploiement de production. Le site public reste servi par Vercel jusqu'au plan C ; seul le nom `api.klasso.tn` change de cible ici.

**Tech Stack:** Docker Compose, PostgreSQL 17 (`pg_dump` / `pg_restore`), NestJS 10 / Express (`trust proxy`), Caddy 2.6 de l'hôte, `systemd` (minuterie de sauvegarde), GitHub Actions (`deploy-vps.yml`, inchangé).

**Spec:** `docs/superpowers/specs/2026-12-22-vps-self-hosting-design.md` — étapes 2 et 3 du §9, §8.1, §8.2, §8.4.

## État de départ (relevé le 2026-12-22)

- Préprod en ligne sur le VPS (plan A terminé). `main` n'a pas bougé depuis juin : `fatma` a 34 commits d'avance, **aucune migration Prisma nouvelle** (40 des deux côtés).
- **L'intégration Git de Vercel est active** : tout `push` sur `main` redéploie `klasso.tn` et `app.klasso.tn` chez Vercel. Les déploiements d'aperçu des derniers commits de `fatma` sont verts.
- L'API n'a aucune tâche planifiée (`@Cron`, `@Interval`) : son démarrage sur la base copiée n'émet rien de lui-même.
- Derrière Caddy, l'API voit toutes les requêtes venir de la même adresse (la passerelle Docker) : la limite globale de 100 requêtes par minute est donc **partagée par tous les utilisateurs**.
- Disque système : 4,8 Go libres. La production ajoute environ 1,3 Go par version d'image, deux versions conservées par environnement, plus 1,3 Go transitoire pour l'image d'outils.
- Mémoire : 7 Go disponibles ; la préprod en consomme 0,3 Go.

## Global Constraints

- Dépôt **public** : aucune adresse IP, aucun nom d'hôte du serveur, aucun nom d'autre projet, aucun secret dans un fichier versionné ni dans une PR.
- **Secrets** : mots de passe PostgreSQL et secrets JWT générés sur le serveur, jamais affichés. Les valeurs reprises de l'existant (R2, Resend, Sentry, chaîne de connexion Neon) sont collées **par l'utilisateur** dans les fichiers du serveur.
- **Neon n'est ni modifié ni supprimé** : lecture seule, source de repli pendant 30 jours.
- **Un seul rôle PostgreSQL** restaure et sert l'application (§8.2 de la spec).
- Caddy de l'hôte : copie datée, `caddy validate`, `reload`, contrôle des autres sites ; jamais de `restart`.
- Tout port publié est préfixé `127.0.0.1:` ; production : web `3300`, API `4100`.
- Aucune modification de `.github/workflows/`, du schéma Prisma, ni du code d'isolation multi-tenant.
- PR de code vers `fatma`, fusion automatique quand la CI est verte. PR `fatma → main` : **accord explicite**, commit de fusion, jamais de squash.
- Les étapes marquées **[accord]** attendent un accord explicite de l'utilisateur au moment voulu.

## Review Focus

1. **En-tête `X-Forwarded-For` forgé par un client externe** : il ne doit pas changer l'adresse retenue par l'API. → test de la tâche 1.
2. **`TRUST_PROXY` trop large ou invalide** (`true`, un nombre, un mot inconnu) : l'API refuse de démarrer plutôt que de faire confiance à tout le monde. → test de la tâche 1.
3. **Restauration partielle** (erreur au milieu, base cible non vide) : une seule transaction, arrêt à la première erreur, comparaison table par table bloquante. → tâche 4.
4. **Comptages faussés par RLS** : si le rôle ne possède pas les tables, il verrait des tables vides sans erreur. → contrôle du propriétaire avant les comptages, tâche 4.
5. **Premier déploiement de production en échec** (variable manquante, image qui ne démarre pas) : la pile s'arrête, la base restaurée reste intacte, rien de public n'est touché. → contrôle de la tâche 6.

---

### Task 1: L'API reconnaît le vrai client derrière Caddy

**Files:**
- Create: `apps/api/src/common/config/trust-proxy.ts`
- Test: `apps/api/src/common/config/trust-proxy.spec.ts`
- Modify: `apps/api/src/common/config/env.validation.ts`, `apps/api/src/common/config/configuration.ts`, `apps/api/src/main.ts`, `deploy/env/app.env.example`, `docs/deploy/vps.md`

**Interfaces:**
- Produces: `parseTrustProxy(raw: string | undefined): false | string[]` ; clé de configuration `trustProxy` ; variable `TRUST_PROXY` (valeur du VPS : `loopback,uniquelocal`).

- [ ] **Step 1: Constat en préprod (avant correction)** — depuis le poste, 105 requêtes `GET https://api-preprod.klasso.tn/api/auth/me` ; puis une requête depuis le serveur lui-même. Expected: la requête venue du serveur reçoit `429`, preuve que les deux clients partagent un compteur. (Constaté le 2026-12-22 : 102 réponses `401` puis `429` depuis le poste, et `429` pour la requête du serveur.)
- [ ] **Step 2: Écrire les tests qui échouent** dans `trust-proxy.spec.ts` :
  - `parseTrustProxy(undefined)` et `parseTrustProxy('  ')` → `false` ;
  - `parseTrustProxy('loopback, uniquelocal')` → `['loopback', 'uniquelocal']` ;
  - `parseTrustProxy('10.0.0.0/8,fd00::/8')` → les deux valeurs ;
  - `parseTrustProxy('true')`, `parseTrustProxy('1')`, `parseTrustProxy('n-importe-quoi')` → lèvent une erreur qui nomme `TRUST_PROXY` ;
  - avec une application Express réelle et `supertest` : réglage `['loopback']`, en-tête `X-Forwarded-For: 203.0.113.7` → `req.ip === '203.0.113.7'` ;
  - même application, en-tête `X-Forwarded-For: 6.6.6.6, 203.0.113.7` → `req.ip === '203.0.113.7'` (l'entrée fournie par le client est ignorée) ;
  - réglage `false`, même en-tête → `req.ip` est l'adresse de bouclage.
- [ ] **Step 3: Lancer** `pnpm --filter @ecole-saas/api exec vitest run src/common/config/trust-proxy.spec.ts`. Expected: FAIL, module introuvable.
- [ ] **Step 4: Implémenter `parseTrustProxy`** — valeurs admises : `loopback`, `linklocal`, `uniquelocal`, une adresse IPv4 ou IPv6, un bloc CIDR (validation par `node:net`). Tout le reste lève une erreur.
- [ ] **Step 5: Brancher** — `TRUST_PROXY` optionnelle dans `env.validation.ts` ; `trustProxy` dans `configuration.ts` ; dans `main.ts`, `NestFactory.create<NestExpressApplication>` puis `app.set('trust proxy', …)` avant les middlewares. Sans variable, comportement actuel inchangé.
- [ ] **Step 6: Relancer le test de l'étape 3.** Expected: PASS.
- [ ] **Step 7: Documenter** — `TRUST_PROXY=loopback,uniquelocal` dans `deploy/env/app.env.example` avec la raison ; paragraphe dans `docs/deploy/vps.md`.
- [ ] **Step 8: Commit** — `fix(api): resolve the client address behind the reverse proxy`

### Task 2: Planification des sauvegardes (dépôt)

**Files:**
- Create: `deploy/systemd/klasso-backup@.service`, `deploy/systemd/klasso-backup@.timer`
- Modify: `deploy/tests/run.sh`, `docs/deploy/vps.md`

**Interfaces:**
- Consumes: `/mnt/klasso/bin/backup.sh <env>` (plan A).
- Produces: unité gabarit `klasso-backup@<env>` ; activation par `systemctl enable --now klasso-backup@prod.timer`.

- [ ] **Step 1: Écrire les assertions qui échouent** dans `deploy/tests/run.sh` : le service lance `backup.sh %i` sous l'utilisateur `klasso-deploy`, `Type=oneshot`, `ConditionPathExists=/mnt/klasso/.klasso-disk` ; la minuterie est quotidienne, `Persistent=true`, avec `RandomizedDelaySec`.
- [ ] **Step 2: Lancer** `bash deploy/tests/run.sh`. Expected: FAIL sur les nouvelles assertions.
- [ ] **Step 3: Écrire les deux unités.**
- [ ] **Step 4: Relancer.** Expected: PASS, aucun test existant cassé.
- [ ] **Step 5: Documenter** l'installation, l'activation et l'essai de restauration dans `docs/deploy/vps.md`.
- [ ] **Step 6: Commit** — `feat(deploy): schedule database backups with a systemd timer`
- [ ] **Step 7: PR des tâches 1 et 2 vers `fatma`**, CI verte, fusion, déploiement préprod.
- [ ] **Step 8: Contrôle en préprod** — ajouter `TRUST_PROXY=loopback,uniquelocal` à `preprod/app.env`, recréer le conteneur API, refaire l'étape 1 de la tâche 1. Expected: la requête venue du serveur reçoit `401`, pas `429`.

### Task 3: Place sur le disque système [accord]

- [ ] **Step 1: Mesure** — `df -h /`, taille de `~/.gradle`, aucun processus Gradle en cours.
- [ ] **Step 2: Déplacer `~/.gradle`** (8,6 Go, cache des builds Android) vers `/mnt/klasso/_hors-klasso/gradle`, propriétaire inchangé, et laisser un lien symbolique à l'ancien emplacement : copie, comparaison du nombre de fichiers et de la taille, bascule, puis suppression de l'original.
- [ ] **Step 3: Vérifier** — `ls ~/.gradle/` répond à travers le lien ; `df -h /`. Expected: au moins 12 Go libres.

Variante si l'utilisateur préfère ne rien déplacer : vider le cache (`rm -rf ~/.gradle/caches`), que Gradle retélécharge au prochain build.

### Task 4: Environnement de production et copie de la base

Exécutée par SSH. Rien n'est encore public à la fin de cette tâche.

- [ ] **Step 1: Fichiers d'environnement** — `/mnt/klasso/prod/stack.env` (ports `3300` / `4100`, mot de passe généré, `DATABASE_URL`) et `/mnt/klasso/prod/app.env` (secrets JWT générés, `WEB_APP_URL=https://klasso.tn`, `CORS_ORIGIN` limité à `klasso.tn`, `www` et `app`, `TRUST_PROXY`), mode `600`. Les clés reprises de Railway y figurent avec une valeur vide.
- [ ] **Step 2: Secrets repris (utilisateur)** — l'utilisateur renseigne lui-même dans `app.env` les valeurs R2, Resend et Sentry, et dépose la chaîne de connexion **directe** de Neon dans `/mnt/klasso/prod/neon.env` (mode `600`). Contrôle sans affichage : chaque clé attendue est présente et non vide.
- [ ] **Step 3: Démarrer PostgreSQL seul** (`compose prod up -d postgres`). Expected: conteneur `healthy`, base vide, aucun port publié.
- [ ] **Step 4: Extraction** — `pg_dump` 17 depuis un conteneur `postgres:17-alpine`, format personnalisé, `--no-owner --no-privileges`, vers `prod/backups/neon-<date>.dump`. Relever côté Neon, avec la même connexion : liste des tables, `count(*)` de chaque table, nombre de politiques RLS, lignes de `_prisma_migrations`.
- [ ] **Step 5: Inventaire du dump** — `pg_restore --list`. Expected: uniquement le schéma `public`. Toute extension propre à Neon est exclue de la restauration et notée.
- [ ] **Step 6: Restauration** avec le rôle de l'application : `pg_restore --no-owner --no-privileges --single-transaction --exit-on-error`. Expected: code de sortie `0`.
- [ ] **Step 7: Vérifications bloquantes** :
  - toutes les tables de `public` appartiennent au rôle de l'application ;
  - même liste de tables et même `count(*)`, table par table, que le relevé de l'étape 4 (différence vide) ;
  - même nombre de politiques RLS et mêmes tables avec RLS activé ;
  - 40 lignes dans `_prisma_migrations`, aucune inachevée ni annulée ;
  - `prisma migrate status` (image d'outils) : base à jour, aucune divergence.
- [ ] **Step 8: Nettoyage** — suppression de `neon.env` ; le fichier `neon-<date>.dump` est conservé 30 jours.
- [ ] **Step 9: Secrets GitHub [accord]** — suppression de `DATABASE_URL` et `IMPORT_DATABASE_URL`, qui pointent sur Neon.

### Task 5: Sauvegardes de production

- [ ] **Step 1: Installer et activer** `klasso-backup@prod.timer` (unités de la tâche 2). Expected: `systemctl list-timers` l'affiche avec une prochaine échéance.
- [ ] **Step 2: Première sauvegarde** lancée à la main (`systemctl start klasso-backup@prod.service`). Expected: un fichier dans `prod/backups/daily/`.
- [ ] **Step 3: Essai de restauration** dans une base jetable `restore_check`, comparaison des comptages avec la base de production, puis suppression de la base jetable.
- [ ] **Step 4: Copie hors serveur (utilisateur)** — l'utilisateur crée un bucket R2 **privé** dédié et un jeton limité à ce bucket, renseigne `prod/backup.env`, et recopie lui-même `/mnt/klasso/backup.key` dans son gestionnaire de mots de passe. Relancer la sauvegarde. Expected: un objet chiffré dans le bucket.

### Task 6: Mise en production de l'API [accord]

- [ ] **Step 1: PR `fatma → main`** — ouverte et fusionnée (commit de fusion) sur accord explicite. Effets attendus, annoncés avant la fusion : GitHub compile et déploie la pile de production sur le VPS ; **Vercel redéploie `klasso.tn` et `app.klasso.tn`** à partir du nouveau `main` ; les workflows de maintenance deviennent utilisables.
- [ ] **Step 2: Contrôle sur le serveur, avant tout DNS** — `curl 127.0.0.1:4100/health` → `200` ; journaux de l'API : aucune migration appliquée ; comptages de la base inchangés depuis la tâche 4 ; mémoire des trois conteneurs ; les sites des autres projets répondent toujours.
- [ ] **Step 3: Si le déploiement échoue** — la pile s'arrête d'elle-même (`deploy.sh`, code `2`) ; corriger la cause, relancer le workflow ; la base n'est pas touchée.
- [ ] **Step 4: Compte super-admin** — vérifier sur le port local si `support@klasso.tn` accepte encore le mot de passe de démonstration. Si oui : le réinitialiser avant l'étape suivante (workflow `reset-super-admin`, mot de passe choisi par l'utilisateur).

### Task 7: `api.klasso.tn` vers le VPS [accord]

- [ ] **Step 1: DNS** — remplacer le `CNAME` `api` (Railway) par un enregistrement `A` vers le VPS. L'enregistrement `_railway-verify.api` reste jusqu'au plan D.
- [ ] **Step 2: Caddy** — activer le bloc `api.klasso.tn` de `deploy/caddy/klasso.caddy` (copie datée, `validate`, `reload`, comparaison des autres sites avant et après).
- [ ] **Step 3: Recette** — attendu :
  - `https://api.klasso.tn/health` → `200`, certificat valide ;
  - requête préliminaire CORS depuis `https://klasso.tn` acceptée, depuis une origine étrangère refusée ;
  - sur `https://klasso.tn` (Vercel) : connexion de démonstration et affichage du tableau de bord ;
  - sur `https://app.klasso.tn` (Vercel) : connexion de démonstration ;
  - messagerie temps réel : WebSocket `101` ;
  - deux clients distincts ont deux compteurs de débit distincts ;
  - ports `3300`, `4100` et `5432` fermés depuis l'extérieur.
- [ ] **Step 4: Retour arrière si la recette échoue** — remettre le `CNAME` Railway ne rétablit rien (le service y est arrêté) : le repli est de corriger sur le VPS, la base Neon restant intacte.

### Task 8: Clôture

- [ ] **Step 1: Documentation** — état de la migration dans `CLAUDE.md` (API et base de production sur le VPS, site encore chez Vercel) et `docs/deploy/vps.md` ; PR vers `fatma`.
- [ ] **Step 2: Récapitulatif** à l'utilisateur, avec les décisions prises en route, et arrêt avant le plan C.

**À reporter au plan C** : les 46 routes mandataires du site (`apps/web/app/api/*`) appellent l'API sans transmettre l'adresse du visiteur. Tant que le site est chez Vercel, cela ne change rien ; une fois le site sur le VPS, tous ses visiteurs partageraient un compteur de débit. À concevoir dans le plan C.

---

## Self-Review

- **Couverture de la spec** : §8.1 secrets → tâche 4 ; §8.2 copie et vérifications → tâche 4 ; §8.4 sauvegardes → tâches 2 et 5 ; §9 étape 2 → tâches 4 et 5 ; §9 étape 3 → tâches 6 et 7. Le prérequis hors spec (limitation de débit derrière le proxy, relevé par la relecture du plan A) → tâche 1.
- **Cohérence des interfaces** : `TRUST_PROXY` est produit par la tâche 1 et consommé par les `app.env` des tâches 2 et 4 ; les unités de la tâche 2 sont installées par la tâche 5.
- **Review Focus** : lignes 1 et 2 testées en tâche 1 ; lignes 3 et 4 vérifiées en tâche 4 ; ligne 5 en tâche 6.
