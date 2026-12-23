# Hébergement VPS — Plan C : site et mobile web de production

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** servir `klasso.tn`, `www.klasso.tn` et `app.klasso.tn` depuis le VPS à la place de Vercel.

**Architecture:** le conteneur web de production tourne déjà sur le VPS depuis le plan B, sans trafic. Il est d'abord recetté sous le nom temporaire `next.klasso.tn`, puis `klasso.tn` et `www` changent de cible. Avant cela, le site doit transmettre à l'API l'adresse de ses visiteurs : ses appels serveur passent par le réseau interne de Compose (`API_INTERNAL_URL`) avec l'en-tête `X-Forwarded-For` reçu de Caddy.

**Tech Stack:** Next.js 14 (route handlers, `next/headers`), Docker Compose, Caddy 2.6 de l'hôte, DNS OVH.

**Spec:** `docs/superpowers/specs/2026-12-22-vps-self-hosting-design.md` — étape 4 du §9, §5.3, §5.4.

## État de départ (2026-12-23)

- API et base de production sur le VPS (plan B). Site et mobile web servis par Vercel, sur la même API.
- Derrière Caddy, les 46 routes mandataires du site (`apps/web/app/api/*`) appellent l'API par son adresse publique sans transmettre l'adresse du visiteur : tous les visiteurs du site hébergé sur le VPS partagent un compteur de limitation de débit (constaté en préprod).
- `app.klasso.tn` n'existe pas dans le DNS ; le mobile web de production est servi sur un nom Vercel.
- TTL de `klasso.tn` et `www` abaissé à 60 s le 2026-12-23 à 01:50 UTC ; `next` et `app` créés vers le VPS.

## Global Constraints

- Dépôt **public** : aucune adresse IP, aucun nom d'hôte du serveur, aucun nom d'autre projet, aucun secret dans un fichier versionné ni dans une PR.
- Caddy de l'hôte : copie datée, `caddy validate`, `reload`, comparaison des autres sites ; jamais de `restart`.
- Aucune modification de `.github/workflows/`, du schéma Prisma, ni du code d'isolation multi-tenant.
- Les routes de facturation et de paiement ne changent que de transport (adresse de base et en-tête transmis) : ni leurs chemins, ni leurs corps, ni leur logique.
- PR de code vers `fatma` ; `fatma → main` par commit de fusion. Le propriétaire a demandé de poursuivre sans arrêt jusqu'à l'objectif (2026-12-23).
- Rien n'est supprimé chez Vercel, Railway ou Neon dans ce plan (plan D, après observation).

## Review Focus

1. **Visiteur qui forge `X-Forwarded-For`** vers le site : Caddy remplace l'en-tête, le site transmet la valeur de Caddy. → contrôle en préprod, tâche 1.
2. **Appel hors requête** (rendu statique, tâche de fond) : l'aide ne doit pas rendre dynamique une page mise en cache. → `lib/tenant/brand.ts` n'utilise que l'adresse de base, tâche 1.
3. **Nouvelle route ajoutée plus tard avec un `fetch` nu** : elle retomberait dans le compteur partagé. → test de garde sur les sources, tâche 1.
4. **Variable `API_INTERNAL_URL` absente** (Vercel, poste local) : repli sur l'adresse publique, comportement actuel. → test, tâche 1.
5. **Bascule DNS** : pendant la propagation, Vercel et le VPS servent le même site sur la même API ; le certificat n'est émis qu'une fois le nom pointé. → tâche 4.

---

### Task 1: Le site transmet l'adresse du visiteur à l'API

**Files:**
- Create: `apps/web/lib/api/upstream.ts`
- Test: `apps/web/lib/api/upstream.test.ts`
- Modify: les 45 `apps/web/app/api/**/route.ts` qui appellent l'API, `apps/web/lib/api/server-client.ts`, `apps/web/lib/tenant/brand.ts`, `deploy/compose.yml`, `deploy/tests/compose-assert.mjs`, `docs/deploy/vps.md`

**Interfaces:**
- Produces: `resolveUpstreamUrl(internal, publicUrl, legacy): string` ; `API_URL: string` ; `upstreamFetch(input, init?): Promise<Response>` ; variable d'exécution `API_INTERNAL_URL` (valeur du VPS : `http://api:4000`).

- [ ] **Step 1: Tests qui échouent** dans `upstream.test.ts` :
  - `resolveUpstreamUrl` : préfère l'adresse interne, puis la publique, puis l'ancienne `API_URL`, puis `http://localhost:4000` ; ignore les chaînes vides ; lève une erreur pour une adresse non absolue ;
  - `upstreamFetch` : ajoute `X-Forwarded-For` depuis la requête entrante ; ignore `x-real-ip`, que le client peut fournir ; répond `502` si l'API est injoignable ; conserve `Authorization` et `Content-Type` ; ne remplace pas un `X-Forwarded-For` déjà fourni ; transmet méthode et corps ;
  - garde sur les sources : aucun `route.ts` sous `app/api` (hors `health`) ne contient `process.env.NEXT_PUBLIC_API_URL` ni d'appel `fetch(` nu.
- [ ] **Step 2: Lancer** `pnpm --filter @ecole-saas/web exec vitest run lib/api/upstream.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implémenter `upstream.ts`.**
- [ ] **Step 4: Migrer les routes** : `API_URL` importée de l'aide à la place de la définition locale et de sa validation ; `fetch(` → `upstreamFetch(`. `demo-request` perd son en-tête manuel. `server-client.ts` : adresse de base et `upstreamFetch`. `brand.ts` : adresse de base seulement.
- [ ] **Step 5: Relancer.** Expected: PASS ; `pnpm --filter @ecole-saas/web test` sans nouvelle régression ; ESLint propre.
- [ ] **Step 6: Compose** — assertion qui échoue dans `compose-assert.mjs` (`web` reçoit `API_INTERNAL_URL=http://api:4000`), puis la variable dans `deploy/compose.yml`. Expected: `bash deploy/tests/compose.sh` PASS.
- [ ] **Step 7: Documenter** dans `docs/deploy/vps.md` (la limite connue disparaît).
- [ ] **Step 8: Commit, PR vers `fatma`, CI verte, fusion.**
- [ ] **Step 9: Préprod** — copier `compose.yml` sur le serveur (préprod), recréer `web`. Contrôle : 130 requêtes simultanées sur `https://preprod.klasso.tn/api/auth/me` depuis le poste → `429` en fin de série ; le même poste avec un `X-Forwarded-For` forgé → `429` ; une autre machine au même moment → pas de `429` ; connexion de démonstration et tableau de bord dans le navigateur.

### Task 2: Mise en production du code

- [ ] **Step 1: PR `fatma → main`**, CI verte, commit de fusion ; déploiement de production vert.
- [ ] **Step 2: Serveur** — copier `compose.yml` (production), recréer `web` ; `curl 127.0.0.1:3300/fr` → `200` ; les autres sites répondent.

### Task 3: Recette sous les noms nouveaux

- [ ] **Step 1: Caddy** — activer les blocs `next.klasso.tn` et `app.klasso.tn` (procédure habituelle).
- [ ] **Step 2: Recette `next.klasso.tn`** — `200` en HTTPS, `Strict-Transport-Security`, `X-Robots-Tag: noindex` ; page d'accueil FR et AR ; connexion de démonstration, tableau de bord, une liste, une page de facturation ; aucune erreur console ; limitation de débit séparée par visiteur.
- [ ] **Step 3: Recette `app.klasso.tn`** — `200`, route profonde, connexion de démonstration avec données.

### Task 4: Bascule de `klasso.tn` et `www`

- [ ] **Step 1: Attendre** au moins une heure après l'abaissement du TTL (02:50 UTC).
- [ ] **Step 2: DNS** — `@` : enregistrement `A` vers le VPS ; `www` : `CNAME` Vercel remplacé par un `A` vers le VPS. Les enregistrements de messagerie ne sont pas touchés.
- [ ] **Step 3: Caddy** — activer `klasso.tn` et la redirection `www` → `klasso.tn`.
- [ ] **Step 4: Recette** — `https://klasso.tn/fr` et `/ar` → `200` avec certificat valide ; `www` redirige ; connexion de démonstration ; formulaire de démonstration de la page d'accueil affiché ; messagerie temps réel `101` ; MX et SPF inchangés ; ports fermés ; autres sites intacts.
- [ ] **Step 5: Retour arrière si la recette échoue** — remettre `@ A` et `www CNAME` vers Vercel (valeurs notées avant la bascule) : effectif en une minute grâce au TTL.

### Task 5: Clôture

- [ ] **Step 1: Documentation** — `CLAUDE.md`, `docs/deploy/vps.md`, `deploy/caddy/klasso.caddy` ; PR vers `fatma`.
- [ ] **Step 2: Récapitulatif**, avec ce qui reste pour le plan D (observation 14 jours, retrait de Vercel, Railway, du nom `next`, des secrets obsolètes ; Neon après 30 jours).

---

## Self-Review

- **Couverture de la spec** : §9 étape 4 → tâches 2 à 4 ; §5.3 Caddy → tâches 3 et 4 ; §5.4 mobile web → tâche 3. Prérequis relevé au plan B (adresse du visiteur) → tâche 1.
- **Cohérence des interfaces** : `API_INTERNAL_URL` est produit par la tâche 1 (Compose) et lu par `upstream.ts` ; l'API fait déjà confiance aux adresses privées (`TRUST_PROXY=uniquelocal`, plan B).
- **Review Focus** : lignes 1 à 4 en tâche 1 ; ligne 5 en tâche 4.
