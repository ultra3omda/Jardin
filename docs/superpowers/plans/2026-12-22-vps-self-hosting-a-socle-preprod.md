# Hébergement VPS — Plan A : socle et préprod — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Faire tourner une préprod complète de Klasso (web, API, PostgreSQL, mobile web) sur le VPS, déployée automatiquement à chaque push sur `fatma`.

**Architecture:** Les images Docker sont compilées par GitHub Actions et publiées sur GHCR. Le VPS ne fait que les récupérer et les lancer avec Docker Compose, derrière le Caddy déjà en place. La CI atteint le serveur par une clé SSH verrouillée sur un script unique.

**Tech Stack:** Docker Compose v2, Caddy 2.6 (existant), PostgreSQL 17, GitHub Actions, GHCR, Next.js 14 `standalone`, NestJS 10 + Prisma 5, Bash.

**Spec:** `docs/superpowers/specs/2026-12-22-vps-self-hosting-design.md`

Ce plan couvre les étapes 0 et 1 de la spec. Trois plans suivront, chacun livrable seul :
**B** — copie de la base Neon et API de production (étapes 2-3) ; **C** — bascule du site (étape 4) ;
**D** — décommissionnement de Vercel, Railway et Neon (étapes 5-6).

## Global Constraints

- Dépôt public : aucune adresse IP, aucun nom d'hôte de serveur, aucun secret dans le dépôt ni dans les journaux de CI.
- Aucun port publié sur `0.0.0.0` : toute publication est préfixée `127.0.0.1:`. PostgreSQL n'est publié sur aucun port.
- Ports hôte : web prod `3300`, API prod `4100`, web préprod `3400`, API préprod `4200`.
- Noms d'hôte préprod : `preprod.klasso.tn`, `api-preprod.klasso.tn`, `app-preprod.klasso.tn`. Prod (plans B et C) : `klasso.tn`, `www.klasso.tn`, `api.klasso.tn`, `app.klasso.tn`, `next.klasso.tn`.
- Racine sur le VPS : `/mnt/klasso` ; fichier témoin du disque : `/mnt/klasso/.klasso-disk`.
- Images : `ghcr.io/ultra3omda/klasso-api:<sha>`, `ghcr.io/ultra3omda/klasso-tools:<sha>`, `ghcr.io/ultra3omda/klasso-web:<env>-<sha>` ; `<sha>` = SHA Git complet (40 caractères hexadécimaux), `<env>` ∈ {`prod`, `preprod`}.
- `postgres:17-alpine`. Un seul rôle PostgreSQL par environnement, propriétaire des tables et utilisé par l'API.
- `ci.yml` n'est pas modifié. Aucun changement du schéma Prisma, du code de paiement ni du code d'isolation multi-tenant.
- Le Caddy de l'hôte n'est jamais redémarré : copie datée, `caddy validate`, puis `reload`.
- Une ref autre que `main` ne peut jamais déployer `prod`.
- Projet : TypeScript strict, pas de `any`, ESLint sans avertissement, Prettier, Conventional Commits, PR vers `fatma`.

## Review Focus

1. **Disque additionnel absent au démarrage** : les conteneurs ne doivent pas démarrer, et aucune base vide ne doit être créée sur le disque principal. → tests des tâches 5 et 6.
2. **Commande SSH forgée** (`deploy prod x; rm -rf /`, argument en trop, SHA mal formé) : rejet sans rien exécuter. → tests de la tâche 5.
3. **Image défectueuse** : `/health` ne répond pas après déploiement → retour à la version précédente et code de sortie non nul ; au tout premier déploiement, pas de version précédente → arrêt propre, code non nul. → tests de la tâche 5.
4. **Tâche de maintenance destructive visant la production** (`seed-demo` sur `prod`) : refus. → tests de la tâche 5.
5. **En-têtes HTTPS perdus hors Vercel** : sans `VERCEL=1`, HSTS disparaît silencieusement. → tests de la tâche 1.

---

## File Structure

| Fichier                                                                                                     | Responsabilité                                                                     |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `apps/web/security-headers.mjs` (nouveau)                                                                   | construit CSP et en-têtes de sécurité à partir d'un booléen « déploiement HTTPS »  |
| `apps/web/next.config.mjs`                                                                                  | consomme `security-headers.mjs` ; active `standalone`                              |
| `apps/web/lib/config/public-urls.ts` (nouveau)                                                              | URL publiques du site et du mobile web, lues dans l'environnement                  |
| `apps/web/Dockerfile` (nouveau)                                                                             | image web `standalone`                                                             |
| `apps/api/Dockerfile`                                                                                       | cibles `runner` (allégée) et `tools` (maintenance)                                 |
| `deploy/bin/klasso-ci`                                                                                      | point d'entrée unique de la clé SSH de CI : analyse et valide la commande          |
| `deploy/bin/lib.sh`                                                                                         | validations partagées (environnement, SHA, tâche, disque)                          |
| `deploy/bin/deploy.sh`                                                                                      | déploie une version, sonde, revient en arrière                                     |
| `deploy/bin/mobile.sh`                                                                                      | installe un bundle mobile web et bascule le lien `courant`                         |
| `deploy/bin/maintenance.sh`                                                                                 | exécute une tâche de la liste fermée dans un conteneur jetable                     |
| `deploy/bin/backup.sh`                                                                                      | `pg_dump`, rotation, copie chiffrée vers R2                                        |
| `deploy/compose.yml`                                                                                        | les trois services, paramétrés par `.env`                                          |
| `deploy/env/*.env.example`                                                                                  | noms des variables attendues, sans valeur                                          |
| `deploy/caddy/klasso.caddy`                                                                                 | blocs de site Klasso à insérer dans le `Caddyfile` de l'hôte                       |
| `deploy/tests/*.sh`                                                                                         | tests Bash des scripts et de `compose.yml`                                         |
| `.github/workflows/deploy-vps.yml` (nouveau)                                                                | build, publication, déploiement                                                    |
| `.github/workflows/{seed-prod,reset-super-admin,purge-demo-fixtures,set-tenant-admin,import-educakids}.yml` | réécrits : appel SSH de `maintenance`                                              |
| `docs/deploy/vps.md` (nouveau)                                                                              | exploitation : installation, déploiement, retour arrière, sauvegarde, restauration |

---

### Task 1: En-têtes de sécurité indépendants de Vercel et sortie `standalone`

**Files:**

- Create: `apps/web/security-headers.mjs`, `apps/web/__tests__/security-headers.test.ts`
- Modify: `apps/web/next.config.mjs`

**Interfaces:**

- Produces: `buildSecurityHeaders(options: { httpsDeployment: boolean }): Array<{ key: string; value: string }>` et `isHttpsDeployment(env: NodeJS.ProcessEnv): boolean` (vrai si `env.VERCEL === '1'` ou `env.HTTPS_DEPLOYMENT === '1'`).

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
it('emits HSTS and upgrade-insecure-requests on an HTTPS deployment', () => {
  const headers = buildSecurityHeaders({ httpsDeployment: true });
  expect(valueOf(headers, 'Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains');
  expect(valueOf(headers, 'Content-Security-Policy')).toContain('upgrade-insecure-requests');
});
it('omits both off HTTPS (local dev, Playwright over http)', () => {
  const headers = buildSecurityHeaders({ httpsDeployment: false });
  expect(valueOf(headers, 'Strict-Transport-Security')).toBeUndefined();
  expect(valueOf(headers, 'Content-Security-Policy')).not.toContain('upgrade-insecure-requests');
});
it('always emits the framing and sniffing protections', () => {
  const headers = buildSecurityHeaders({ httpsDeployment: false });
  expect(valueOf(headers, 'X-Frame-Options')).toBe('DENY');
  expect(valueOf(headers, 'X-Content-Type-Options')).toBe('nosniff');
});
it.each([
  [{ VERCEL: '1' }, true],
  [{ HTTPS_DEPLOYMENT: '1' }, true],
  [{}, false],
  [{ HTTPS_DEPLOYMENT: '0' }, false],
])('isHttpsDeployment(%o) is %s', (env, expected) => expect(isHttpsDeployment(env)).toBe(expected));
```

- [ ] **Step 2: Lancer** `pnpm --filter @ecole-saas/web exec vitest run __tests__/security-headers.test.ts` — attendu : échec, module introuvable.
- [ ] **Step 3: Implémenter** `security-headers.mjs` en déplaçant tel quel le contenu actuel de `cspDirectives` et `securityHeaders` de `next.config.mjs` (aucune directive ajoutée ni retirée ; `https://*.vercel.app` reste jusqu'au plan D).
- [ ] **Step 4: Modifier `next.config.mjs`** : `headers()` renvoie `buildSecurityHeaders({ httpsDeployment: isHttpsDeployment(process.env) })` ; ajouter `output: 'standalone'` et `experimental.outputFileTracingRoot` pointant sur la racine du monorepo.
- [ ] **Step 5: Vérifier** : test vert ; `pnpm --filter @ecole-saas/web build` produit `apps/web/.next/standalone/apps/web/server.js`.
- [ ] **Step 6: Commit** — `fix(web): emit HTTPS security headers off Vercel and build standalone output`

### Task 2: URL publiques lues dans l'environnement

**Files:**

- Create: `apps/web/lib/config/public-urls.ts`, `apps/web/lib/config/__tests__/public-urls.test.ts`
- Modify: `apps/web/app/[locale]/(app)/admin/tenants/new/create-tenant-form.tsx`, `apps/web/app/[locale]/(app)/admin/tenants/[id]/tenant-detail.tsx`

**Interfaces:**

- Produces: `getAppUrl(): string` (`NEXT_PUBLIC_APP_URL`, défaut `https://klasso.tn`) et `getMobileWebUrl(): string` (`NEXT_PUBLIC_MOBILE_WEB_URL`, défaut `https://app.klasso.tn`). Les deux retirent une barre oblique finale.

- [ ] **Step 1: Tests** — défaut de chacune ; valeur d'environnement prise en compte (`vi.stubEnv`) ; `https://preprod.klasso.tn/` renvoie `https://preprod.klasso.tn`.
- [ ] **Step 2: Lancer** — échec, module introuvable.
- [ ] **Step 3: Implémenter**, puis remplacer dans les deux pages les littéraux `https://ecole-saas-weld.vercel.app` et `https://klasso-mobile.vercel.app` par ces fonctions.
- [ ] **Step 4: Vérifier** — tests verts ; `grep -rn "vercel.app" apps/web/app` ne renvoie rien ; lint et type-check du web verts.
- [ ] **Step 5: Commit** — `refactor(web): read public app and mobile-web URLs from the environment`

### Task 3: Image Docker du web

**Files:**

- Create: `apps/web/Dockerfile`
- Modify: `apps/web/package.json` (ajout de `sharp`), `pnpm-lock.yaml`

**Interfaces:**

- Produces: image dont le contexte de build est la racine du dépôt ; arguments de build `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WEB_URL`, `NEXT_PUBLIC_MOBILE_WEB_URL`, `NEXT_PUBLIC_BASE_DOMAIN`, `NEXT_PUBLIC_ENABLE_SUBDOMAIN`, `NEXT_PUBLIC_SENTRY_DSN_WEB`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `HTTPS_DEPLOYMENT` ; écoute sur `3000` ; utilisateur non root ; `CMD ["node", "apps/web/server.js"]`.

- [ ] **Step 1: Écrire le Dockerfile** en trois étapes sur `node:20-bookworm-slim`, pnpm `9.12.0` : installation gelée, build de `@ecole-saas/shared` puis du web, étape finale qui ne copie que `.next/standalone`, `.next/static` et `public`. Variables d'exécution `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `PORT=3000`.
- [ ] **Step 2: Ajouter `sharp`** aux dépendances du web (`pnpm --filter @ecole-saas/web add sharp`).
- [ ] **Step 3: Vérifier** par le job de build de la tâche 7 (Docker n'est pas disponible sur le poste de développement) : l'image démarre, `GET /fr` renvoie `200`, et la réponse porte `Strict-Transport-Security` quand elle est compilée avec `HTTPS_DEPLOYMENT=1`.
- [ ] **Step 4: Commit** — `feat(web): add standalone Docker image`

### Task 4: Image API allégée et image « outils »

**Files:**

- Modify: `apps/api/Dockerfile`, `apps/api/package.json` (`prisma` vers `dependencies`), `pnpm-lock.yaml`

**Interfaces:**

- Produces: cible `runner` (défaut) — dépendances de production seules, `CMD ["pnpm", "run", "start:prod"]`, port `4000`, `/health` ; cible `tools` — dépendances complètes, `apps/api/scripts/`, `apps/api/prisma/` (dont `seed.ts`), sans commande par défaut.

- [ ] **Step 1: Déplacer `prisma`** de `devDependencies` vers `dependencies` (même version).
- [ ] **Step 2: Réécrire l'étape finale** à partir de `pnpm --filter @ecole-saas/api deploy --prod`, avec génération du client Prisma dans le répertoire déployé ; ajouter la cible `tools` avant elle.
- [ ] **Step 3: Vérifier** — le job existant « Docker build (API image) » de `ci.yml` reste vert ; le test de fumée de la tâche 7 démarre l'image contre un PostgreSQL 17 vide et obtient `200` sur `/health` (ce qui prouve que `prisma migrate deploy` s'exécute dans l'image allégée) ; taille de l'image `runner` inférieure à 700 Mo.
- [ ] **Step 4: Commit** — `build(api): slim runtime image and add a tools target for maintenance tasks`

### Task 5: Scripts du serveur

**Files:**

- Create: `deploy/bin/klasso-ci`, `deploy/bin/lib.sh`, `deploy/bin/deploy.sh`, `deploy/bin/mobile.sh`, `deploy/bin/maintenance.sh`, `deploy/bin/backup.sh`, `deploy/tests/run.sh`, `deploy/tests/stubs/{docker,curl}`

**Interfaces:**

- Consumes: `deploy/compose.yml` (tâche 6) installé en `/mnt/klasso/<env>/compose.yml`.
- Produces — contrat de la commande SSH, lue dans `SSH_ORIGINAL_COMMAND` par `klasso-ci` :
  - `deploy <env> <sha>`
  - `mobile <env> <sha>` — archive `tar.gz` du bundle sur l'entrée standard
  - `maintenance <env> <task>` — paramètres de la tâche sur l'entrée standard, au format `CLE=valeur` par ligne
  - toute autre forme : message sur la sortie d'erreur, code `64`, rien n'est exécuté.
- Produces — fonctions de `lib.sh` : `require_env <env>`, `require_sha <sha>`, `require_task <task>`, `require_disk` (code `70` si `/mnt/klasso/.klasso-disk` est absent). Le serveur ne connaît pas la branche d'origine : l'interdiction de déployer `prod` depuis une autre ref que `main` est portée par le workflow (tâche 7).
- Tâches autorisées : `seed-demo`, `reset-super-admin`, `purge-demo-fixtures`, `set-tenant-admin`, `import-educakids`. `seed-demo` est refusé sur `prod` (code `65`).
- Fichiers d'état par environnement : `images.env` (`API_IMAGE`, `WEB_IMAGE`, `TOOLS_IMAGE`) et `images.prev.env`.
- Codes de sortie de `deploy.sh` : `0` déployé ; `1` sonde en échec, version précédente restaurée ; `2` sonde en échec sans version précédente, services arrêtés.
- Racine surchargeable par `KLASSO_ROOT` (défaut `/mnt/klasso`) pour les tests.

- [ ] **Step 1: Écrire `deploy/tests/run.sh`** — Bash pur, un cas par assertion, `docker` et `curl` remplacés par les bouchons de `deploy/tests/stubs/` placés en tête du `PATH`, `KLASSO_ROOT` pointant sur un répertoire temporaire. Cas obligatoires :

```
klasso-ci 'deploy preprod <sha40>'                 -> appelle deploy.sh preprod <sha40>
klasso-ci 'deploy staging <sha40>'                 -> 64, deploy.sh non appelé
klasso-ci 'deploy preprod abc123'                  -> 64
klasso-ci 'deploy preprod <sha40>; rm -rf /'       -> 64
klasso-ci 'deploy preprod <sha40> extra'           -> 64
klasso-ci 'maintenance preprod drop-everything'    -> 64
klasso-ci 'maintenance prod seed-demo'             -> 65
klasso-ci 'maintenance preprod seed-demo'          -> appelle maintenance.sh preprod seed-demo
klasso-ci ''  et  klasso-ci 'bash'                 -> 64
deploy.sh sans fichier témoin                       -> 70, docker non appelé
deploy.sh, sonde OK                                 -> 0, images.env = nouvelle version, images.prev.env = ancienne
deploy.sh, sonde KO, version précédente présente    -> 1, images.env = ancienne version
deploy.sh, sonde KO, premier déploiement            -> 2, `docker compose down` appelé
mobile.sh avec archive valide                       -> releases/<sha>/index.html existe, courant -> releases/<sha>
mobile.sh avec archive contenant ../evil            -> non nul, rien écrit hors de releases/<sha>
```

- [ ] **Step 2: Lancer** `bash deploy/tests/run.sh` — attendu : échec, scripts absents.
- [ ] **Step 3: Implémenter les scripts** (`set -euo pipefail`, aucun `eval`, arguments validés par expressions régulières ancrées avant tout usage). `deploy.sh` : `require_disk`, sauvegarde de `images.env` en `images.prev.env`, écriture de la nouvelle version, `docker compose pull` puis `up -d --wait`, sonde `/health` de l'API et page d'accueil du web sur les ports de l'environnement (30 essais espacés de 2 s), retour arrière sinon, puis suppression des images Klasso qui ne sont ni la version courante ni la précédente. `backup.sh <env>` : `pg_dump -Fc` par `docker compose exec`, conservation de 7 quotidiennes et 4 hebdomadaires, copie chiffrée vers R2 si `BACKUP_*` est renseigné.
- [ ] **Step 4: Vérifier** — `bash deploy/tests/run.sh` : tous les cas passent ; `shellcheck deploy/bin/*` sans avertissement.
- [ ] **Step 5: Commit** — `feat(deploy): add restricted server-side deploy, mobile, maintenance and backup scripts`

### Task 6: Compose, modèles d'environnement et blocs Caddy

**Files:**

- Create: `deploy/compose.yml`, `deploy/env/app.env.example`, `deploy/env/stack.env.example`, `deploy/caddy/klasso.caddy`, `deploy/tests/compose.sh`

**Interfaces:**

- Consumes: `images.env` (tâche 5).
- Produces: services `postgres`, `api`, `web`. Variables de `stack.env` : `KLASSO_ENV`, `WEB_HOST_PORT`, `API_HOST_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`. `app.env` : variables de l'API (noms repris de `.env.example` à la racine, plus `DATABASE_URL` pointant sur le service `postgres`).

- [ ] **Step 1: Écrire `deploy/tests/compose.sh`** — rend la configuration avec `docker compose config` et vérifie : chaque port publié commence par `127.0.0.1:` ; `postgres` ne publie aucun port ; chaque montage de type `bind` a `create_host_path: false` ; `restart: unless-stopped` sur les trois services ; une limite mémoire sur chacun ; `api` dépend de `postgres` en état `service_healthy`.
- [ ] **Step 2: Lancer** — échec, fichier absent.
- [ ] **Step 3: Écrire `compose.yml`** : `postgres:17-alpine` avec `pgdata` monté depuis `/mnt/klasso/<env>/pgdata` et une sonde `pg_isready` ; `api` et `web` sur les images de `images.env` ; limites mémoire `api` 768 Mo, `web` 512 Mo, `postgres` 1 Go.
- [ ] **Step 4: Écrire `klasso.caddy`** : un bloc par nom d'hôte de préprod (`reverse_proxy 127.0.0.1:3400` et `4200`, `encode zstd gzip`, `header X-Robots-Tag "noindex, nofollow"`) ; `app-preprod.klasso.tn` sert `/mnt/klasso/preprod/mobile/courant` avec repli sur `/index.html`. Les blocs de production sont présents mais commentés (plans B et C).
- [ ] **Step 5: Vérifier** — `bash deploy/tests/compose.sh` vert.
- [ ] **Step 6: Commit** — `feat(deploy): add compose stack, env templates and Caddy site blocks`

### Task 7: Workflows

**Files:**

- Create: `.github/workflows/deploy-vps.yml`
- Delete: `.github/workflows/deploy-web.yml`, `deploy-mobile.yml`, `deploy-api.yml`
- Modify: les cinq workflows de maintenance ; `apps/mobile/package.json` inchangé

**Interfaces:**

- Consumes: contrat SSH de la tâche 5 ; arguments de build de la tâche 3 ; cibles de la tâche 4.
- Produces: environnements GitHub `preprod` (branche `fatma`) et `production` (branche `main`), chacun portant les variables `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WEB_URL`, `NEXT_PUBLIC_MOBILE_WEB_URL`, `NEXT_PUBLIC_BASE_DOMAIN`, `NEXT_PUBLIC_SENTRY_DSN_WEB`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `EXPO_PUBLIC_API_URL`. Secrets de dépôt : `VPS_HOST`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`.

- [ ] **Step 1: Écrire `deploy-vps.yml`.** Déclencheurs : `push` sur `fatma` et `main` ; `pull_request` vers ces branches limité aux chemins `apps/web/**`, `apps/api/**`, `deploy/**` et au workflow lui-même. Jobs :
  1. `checks` — `bash deploy/tests/run.sh`, `bash deploy/tests/compose.sh`, `shellcheck`.
  2. `build` — compile les trois images ; test de fumée : API contre un service `postgres:17-alpine` (`/health` → `200`), web (`/fr` → `200`, en-tête HSTS présent). Sur `pull_request`, le workflow s'arrête ici, sans publication.
  3. `publish` — `push` seulement : envoi sur GHCR avec `GITHUB_TOKEN` (`permissions: packages: write`).
  4. `mobile` — `push` seulement : `pnpm --filter @klasso/mobile build:web`, archive, envoi par `ssh … "mobile <env> <sha>"`.
  5. `deploy` — `push` seulement, après `publish` : `ssh … "deploy <env> <sha>"`.
     `<env>` vaut `prod` uniquement si `github.ref == 'refs/heads/main'`, `preprod` sinon. Concurrence : un groupe par branche, `cancel-in-progress: false` (un déploiement n'est jamais interrompu en cours de route). La clé SSH est écrite dans un fichier `600`, `StrictHostKeyChecking=yes` avec `VPS_KNOWN_HOSTS` ; aucune valeur de secret n'est affichée.
- [ ] **Step 2: Réécrire les cinq workflows de maintenance** : mêmes entrées `workflow_dispatch` qu'aujourd'hui, plus une entrée `environment` (`preprod` par défaut) ; le corps devient un appel `ssh … "maintenance <env> <task>"`, les entrées passant par l'entrée standard, jamais par la ligne de commande. `seed-prod.yml` est renommé `seed-demo.yml` et ne propose que `preprod`. Pour `import-educakids`, l'export Python reste sur le runner et son résultat est transmis sur l'entrée standard.
- [ ] **Step 3: Supprimer** les trois anciens workflows de déploiement.
- [ ] **Step 4: Vérifier** — `actionlint` sans erreur ; sur la PR, les jobs `checks` et `build` sont verts ; `grep -rn "VERCEL_TOKEN\|RAILWAY_TOKEN\|secrets.DATABASE_URL\|IMPORT_DATABASE_URL" .github/workflows` ne renvoie rien.
- [ ] **Step 5: Commit** — `ci: deploy to the VPS and run maintenance tasks over restricted SSH`

### Task 8: Documentation d'exploitation

**Files:**

- Create: `docs/deploy/vps.md`
- Modify: `docs/deploy/preprod.md`, `CLAUDE.md`, `docs/deploy/api-railway.md` (bandeau « obsolète », contenu conservé)

- [ ] **Step 1: Écrire `docs/deploy/vps.md`** : arborescence, installation initiale (tâche 9), déploiement, retour arrière manuel, tâches de maintenance, sauvegarde et restauration pas à pas, procédure `Caddyfile`, que faire si le disque n'est pas monté. Sans adresse IP ni nom d'hôte de serveur.
- [ ] **Step 2: Mettre à jour** `preprod.md` (tableau « ce qui se déclenche », URL de préprod) et les sections « Hébergement & déploiement », « Gotchas » et « Informations utilisateur » de `CLAUDE.md`.
- [ ] **Step 3: Vérifier** — `pnpm exec prettier --check` sur les fichiers touchés ; `grep -rnE "([0-9]{1,3}\.){3}[0-9]{1,3}" docs/deploy/vps.md` ne renvoie rien.
- [ ] **Step 4: Commit** — `docs: document VPS hosting and mark Railway/Vercel deployment docs as superseded`

### Task 9: Socle du VPS (opérations, hors dépôt)

Exécutée par SSH. Chaque étape marquée **[accord]** attend un accord explicite de l'utilisateur.

- [ ] **Step 1: Disque [accord]** — vérifier que le nouveau disque est vide (aucune partition, aucun système de fichiers), le formater en ext4 avec l'étiquette `klasso`, le monter sur `/mnt/klasso` par une entrée `fstab` en UUID avec `nofail`, créer le fichier témoin. Vérifier : `findmnt /mnt/klasso` ; l'entrée résiste à `mount -a`.
- [ ] **Step 2: Arborescence** — `bin/`, `prod/`, `preprod/` avec `pgdata/`, `backups/`, `mobile/releases/` ; copie des scripts et de `compose.yml` depuis le dépôt.
- [ ] **Step 3: Utilisateur de déploiement [accord]** — utilisateur système `klasso-deploy`, membre du groupe `docker`, sans mot de passe ; une paire de clés générée sur le serveur ; `authorized_keys` : `command="/mnt/klasso/bin/klasso-ci",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding`. Vérifier : une connexion avec cette clé et la commande `bash` renvoie le code `64`.
- [ ] **Step 4: Secrets** — mots de passe PostgreSQL et secrets JWT générés sur le serveur et écrits dans `stack.env` / `app.env` (mode `600`) sans être affichés ; l'utilisateur colle lui-même les clés reprises de Railway. Préprod : e-mail en bac à sable, `DEMO_ACCOUNTS_ENABLED=true`.
- [ ] **Step 5: Caddy [accord]** — copie datée du `Caddyfile`, insertion de `klasso.caddy`, `caddy validate`, `reload`, puis contrôle qu'un site d'un autre projet répond toujours `200`. En cas d'échec : restauration de la copie et `reload`.
- [ ] **Step 6: Sauvegarde** — minuterie `systemd` quotidienne appelant `backup.sh prod` (inactive tant que la base de production n'est pas copiée, plan B) ; clé de chiffrement générée sur le serveur, que l'utilisateur recopie lui-même hors du serveur.

### Task 10: Mise en ligne de la préprod

- [ ] **Step 1: DNS [accord]** — enregistrements `A` et `AAAA` vers le VPS pour `preprod`, `api-preprod`, `app-preprod` (zone `klasso.tn` chez OVH).
- [ ] **Step 2: GitHub (utilisateur)** — créer les secrets `VPS_HOST`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` et les environnements `preprod` / `production` avec leurs variables.
- [ ] **Step 3: PR vers `fatma`**, CI verte, merge : `deploy-vps.yml` publie les images.
- [ ] **Step 4: GHCR (utilisateur)** — passer les trois paquets en public, puis relancer le job `deploy`.
- [ ] **Step 5: Données de démonstration** — lancer le workflow `seed-demo` sur `preprod`.
- [ ] **Step 6: Recette** — attendu :
  - `https://api-preprod.klasso.tn/health` → `200` ;
  - `https://preprod.klasso.tn/fr` → `200`, avec `Strict-Transport-Security` et `X-Robots-Tag: noindex, nofollow` ;
  - connexion avec un compte de démonstration, affichage du tableau de bord ;
  - `https://app-preprod.klasso.tn/` → `200`, et une route profonde rechargée renvoie l'application, pas une erreur `404` ;
  - la messagerie temps réel se connecte (WebSocket `101`) ;
  - depuis l'extérieur, les ports `3400`, `4200` et `5432` du serveur ne répondent pas ;
  - les autres sites du serveur répondent toujours.
- [ ] **Step 7: Récapitulatif** à l'utilisateur, et arrêt avant le plan B.

---

## Self-Review

- **Couverture de la spec (étapes 0-1)** : §5.1 disque et garde → tâches 5, 6, 9 ; §5.2 conteneurs → 6 ; §5.3 Caddy → 6, 9 ; §5.4 mobile web → 5, 7 ; §6 changements du dépôt → 1-8 ; §7 chaîne de déploiement → 5, 7 ; §7.1 maintenance → 5, 7 ; §8.1 secrets → 9 ; §8.3 préprod → 10 ; §8.4 sauvegardes → 5, 9 (activation au plan B). Le bucket R2 de sauvegarde et le nom `next` relèvent des plans B et C.
- **Cohérence des interfaces** : le contrat SSH de la tâche 5 est celui qu'appellent les workflows de la tâche 7 ; `images.env` est écrit par `deploy.sh` (5) et lu par `compose.yml` (6) ; les arguments de build de la tâche 3 sont les variables d'environnement GitHub de la tâche 7.
- **Review Focus** : chaque ligne a son test, dans les tâches 1, 5 et 6.
