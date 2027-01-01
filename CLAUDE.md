# CLAUDE.md

> **Ce fichier est lu automatiquement par Claude Code au démarrage de chaque session dans ce repo.**
> Il contient le contexte projet, les standards de qualité et la méthode de travail. Ne pas le supprimer.
> **Dernière mise à jour : 2027-01-01** (tout est servi par le VPS — voir « Hébergement & déploiement » ; programme d'amélioration en production depuis le 2026-12-25 ; finances, contrôles GitHub, illustrations et films en production depuis le 2026-12-26 ; refonte visuelle V8, nouvelle page publique et interface de gestion en production depuis le 2026-12-27 — voir `docs/roadmap.md`).

---

## 🎯 Mission du projet

**Klasso** (`klasso.tn`) — SaaS multi-tenant de gestion complète pour écoles primaires et jardins d'enfants.

- **Positionnement** : « Le SaaS qui rassemble Direction, Enseignants et Parents — déployable en 24h, sans IT. »
- **Cible** : Tunisie/MENA prioritaire + FR. B2B, abonnement par établissement (tiers en TND, paiement ClicToPay).
- **Branding** : le produit s'appelle **Klasso** (locked 2026-05-24). Le code et les packages gardent le naming historique `ecole-saas` (`@ecole-saas/*`) — pas de rebranding code prévu. Exceptions : `@klasso/mobile`, `@klasso/ui-mobile`, bundle IDs `tn.klasso.app`.

**Produits livrés** :
1. **Web** (back-office tous rôles + landing publique FR/AR) — Next.js 14 — `klasso.tn`
2. **Mobile** iOS/Android (1 app Expo, personas parent/enseignant/admin) — `app.klasso.tn` (build web) + EAS pour les stores
3. **API** multi-tenant — NestJS — `https://api.klasso.tn`

---

## 🏗️ Architecture & Stack technique (état réel)

### Monorepo
- **Turborepo 2** + **pnpm 9.12.0** (Node 24)
- Structure réelle :
  ```
  apps/web      → Next.js 14.2 (App Router) · React 18 — back-office + landing
  apps/mobile   → Expo SDK 54 · React Native 0.81 · React 19 — 1 app, 3 personas
  apps/api      → NestJS 10 · Prisma 5.20 — REST + Socket.IO
  packages/shared            → @ecole-saas/shared — types & locales partagés
  packages/typescript-config → tsconfigs partagés
  packages/ui-mobile         → @klasso/ui-mobile — composants RN + design tokens
  ```
- ⚠️ **Versions React isolées** : web/api restent sur React 18, mobile est sur React 19 (Expo 54). Ne pas "harmoniser".

### Stack
- **Web** : Next.js 14 App Router · TS strict · Tailwind · shadcn/Radix · TanStack Query · Zustand · react-hook-form + Zod · next-intl v4 (`[locale]` sub-paths, fr/en/ar/es + RTL)
- **Mobile** : Expo SDK 54 · Expo Router 6 · NativeWind 4 · Zustand + TanStack Query · expo-secure-store · i18next · New Architecture + Hermes (worklets/reanimated 4 — ne PAS repasser en JSC)
- **API** : NestJS 10 · Prisma 5 · PostgreSQL 17 · class-validator · Pino (redaction PII) · Helmet + Throttler · Swagger `/api/docs` · Socket.IO (`/messaging`, handshake JWT)
- **Auth** : JWT HS256 access 15min + refresh 30j (rotation en DB, détection de réutilisation) · bcrypt 12 · Rôles : `SUPER_ADMIN, COMMERCIAL, SCHOOL_ADMIN, TEACHER, PARENT, STAFF`
- **Multi-tenant** : `tenantId` sur tous les modèles scoped + `TenantContextService` (AsyncLocalStorage) + extension Prisma qui injecte le filtre automatiquement. **L'extension est câblée globalement dans `PrismaService` (proxy constructeur)** — le client injecté par tous les services EST le client gardé, y compris dans `$transaction`. La liste `TENANT_SCOPED_MODELS` est vérifiée par un test garde-fou (`tenant-scoped-models.spec.ts`) qui échoue en CI si un modèle avec `tenantId` n'y figure pas (ou dans `TENANT_SCOPED_EXCEPTIONS` documenté). Test d'isolation e2e obligatoire pour CHAQUE nouvelle table tenant-scoped (risque R10).
- **White-label** : `Tenant.brand` JSON (logo R2, couleurs) injecté en CSS vars post-auth + routes pré-auth `/t/[slug]/*`. Middleware subdomain `*.klasso.tn` écrit mais gated (`ENABLE_SUBDOMAIN_RESOLVER`).
- **Services** : Resend (email) · Cloudflare R2 (photos, exports, assets tenants) · Expo Push · **Orange Tunisie SMS** (pas Twilio) · **ClicToPay** (paiements TND — Stripe/Konnect non intégrés à ce jour) · Cloudflare Turnstile (anti-bot landing) · Sentry

### Hébergement & déploiement
- **Cible : tout sur le VPS** (web, API, PostgreSQL 17, mobile web), en conteneurs Docker derrière le Caddy de l'hôte. Conception : `docs/superpowers/specs/2026-12-22-vps-self-hosting-design.md` · exploitation : `docs/deploy/vps.md`.
- **Déploiement** : `.github/workflows/deploy-vps.yml` — `fatma` → préprod, `main` → production. Il lance d'abord tous les tests (`ci.yml`, qui tourne aussi sur chaque PR) ; une modification des guides seuls ne déploie rien. Les images sont compilées par GitHub Actions et publiées sur GHCR ; le serveur ne fait que les lancer. La CI n'a pas de shell sur le serveur : sa clé SSH est verrouillée sur `deploy/bin/klasso-ci`.
- **Préprod** : `preprod.klasso.tn` · `api-preprod.klasso.tn` · `app-preprod.klasso.tn`, base séparée alimentée par les données de démonstration — voir `docs/deploy/preprod.md`.
- **Migration (état au 2026-12-23)** — plans A (socle + préprod), B (base + API de production) et C (site + mobile web) **faits** : `docs/superpowers/plans/2026-12-22-vps-self-hosting-a-socle-preprod.md`, `…-b-base-api-production.md`, `2026-12-23-…-c-site-mobile-web.md`. **Tout Klasso est servi par le VPS** : `klasso.tn`, `www`, `app.klasso.tn`, `api.klasso.tn` et la base PostgreSQL 17, sauvegardée chaque jour par `klasso-backup@prod.timer`. Le site appelle l'API par le réseau interne (`API_INTERNAL_URL`) en transmettant l'adresse du visiteur (`apps/web/lib/api/upstream.ts` — toute nouvelle route mandataire doit passer par `upstreamFetch`, un test l'impose). Le site tourne en **mode chemin** (cookie de session limité à l'hôte ; il efface l'ancien cookie `.klasso.tn`). **Reste à faire (plan D, après 14 jours d'observation)** : retirer les projets Vercel et leur intégration Git (elle compile encore chaque `push`, sans plus rien servir), le projet Railway, le nom temporaire `next.klasso.tn`, les secrets GitHub obsolètes ; remonter le TTL DNS de `klasso.tn` et `www` (60 s) ; supprimer Neon après 30 jours (copie figée au 2026-12-23).
- **Stores** : EAS Build/Submit (profils dans `eas.json`, API URL = `api.klasso.tn`, inchangée par la migration).
- Tâches de maintenance (workflows manuels, exécutés **sur le serveur**) : `seed-demo.yml`, `reset-super-admin.yml`, `purge-demo-fixtures.yml`, `set-tenant-admin.yml`, `backfill-student-links.yml`, `import-educakids.yml`. Leurs journaux sont publics : rien de ce qui y est tapé (école, adresse, mot de passe) ne passe par `${{ inputs.* }}` ni par un bloc `env:` (vérifié par `deploy/tests/workflows.sh`). La base n'est joignable ni depuis Internet ni depuis les runners GitHub.
- **Règle cloud-first (D22)** : toute fonctionnalité doit être visible via une URL cloud sans setup local. Avant d'ajouter une config de déploiement, vérifier l'existant (`deploy/`, `docs/deploy/vps.md`, `curl https://api.klasso.tn/health`).

---

## 📍 État actuel du projet (2026-12-27)

Le projet est en **phase GTM/consolidation** — bien au-delà de la roadmap initiale. Livré en prod :

### Modules livrés (API + web, la plupart aussi sur mobile)
- **Socle** : auth complète (login, register invite-only, reset password, verif email), multi-tenant + isolation testée, white-label, RGPD export
- **Scolarité** : Élèves (CRUD + photo R2 + import CSV/Excel générique) · Classes + affectations enseignants + EDT (grille hebdo, vue par enseignant) · Matières/coefficients · Périodes · Évaluations/Notes (saisie auto-save) · Bulletins PDF (@react-pdf) · Devoirs/TAF + rendus · Présences/Absences
- **Vie scolaire** : Journal quotidien (repas, sieste, humeur, photo du jour) · Ateliers/Activités · Discipline · Santé (carnet, infirmerie, vaccins) · Cantine (menus, régimes) · Transport (lignes, arrêts, affectations) · Sécurité (incidents, visiteurs, exercices)
- **Relations & communication** : Parents↔Élèves N-N · Messagerie 1:1 Socket.IO · Annonces · Notifications (push Expo + email + SMS Orange)
- **RH/Finance** : Contrats, congés, paie (fiches TND) · Facturation parents · Abonnements SaaS + checkout ClicToPay
- **Plateforme** : Console super-admin (tenants, invites, audit, analytics MRR/ARR réels, purge démo) · Pipeline commercial + onboarding organisation · Demo-login 1-clic self-healing + seeds démo tunisiens (cf. `docs/DEMO_CREDENTIALS.md`, `docs/demo-scenarios.md`)
- **Design** : en production depuis le 2026-12-27, système V8 « Liaison » (ADR 0020 ; Fraunces + Public Sans + Markazi Text) : une seule identité pour le site et le mobile — papier, encre, turquoise pour agir, six sens de statut, corail en décor

### Travaux les plus récents (décembre 2026)
- **Migration sur le VPS** (PR #228-237) : voir « Hébergement & déploiement »
- **Programme « Amélioration générale »** (PR #238-254), en production depuis le 2026-12-25 : comptes et sessions, tous les modules de l'école, quatre langues, application mobile — voir `docs/roadmap.md`
- **Illustrations et films kawaii** (PR #257-260, ADR 0019), en production depuis le 2026-12-26 (PR #262, avec les finances #248 et leur migration `invoice_numbers`, et les contrôles GitHub #242) : pages vides du site et de l'application, page d'accueil publique, connexion, premiers pas de l'application en trois films. Sources et journal : `design-system/klasso/assets/` sur la branche `design/illustrations`
- Sur le serveur, activés le 2026-12-25 : redémarrage automatique, surveillance toutes les cinq minutes, restauration d'essai chaque mois, remise à neuf des démonstrations et ménage des sessions chaque nuit

### Prochaines étapes probables (à confirmer avec l'utilisateur)
- **Paie et RH conformes** (`docs/superpowers/specs/2027-01-01-paie-rh-conformes-design.md`) : V0 et V1 en production depuis le 2027-01-01 (PR #287) ; le moteur de paie légal (`packages/shared/src/payroll`, ADR 0025) n'est appelé que par le **simulateur de paie** (onglet Fiches de paie, `apps/api/src/hr/simulation`, en préprod seulement), qui n'enregistre rien ; aucune vraie fiche ne vient de lui avant la signature du comptable. **V2a à V2d, le dossier légal, les salaires datés, les termes du contrat et les employés sans accès à Klasso, en préprod seulement** : tables `employee_files`, `employer_profiles` et `contract_salary_steps`, colonnes légales de `employment_contracts` (le salaire d'un jour se lit par `salaryOn` de `@ecole-saas/shared`, jamais par `contract.baseSalary`, qui est celui du premier jour ; un contrat s'arrête au jour donné par `lastDayOfContract`, `endDate` n'étant que le terme signé), et `users.hasAccess` (qui cherche qui peut se connecter ou à qui écrire emploie `OPEN_ACCOUNT`, `apps/api/src/common/people/open-account.ts`, jamais `deletedAt: null` seul). Elles attendent, avant la production, l'accord du propriétaire et la politique de confidentialité complétée par l'avocat. Un numéro d'identité, un numéro CNSS, un RIB ou la situation de famille ne s'écrivent jamais dans une trace ni dans un journal technique
- **En production depuis le 2026-12-27 (PR #276)** : refonte V8 « Liaison » (ADR 0020, `design-system/klasso/`), les neuf vagues (PR #256, #261, #265, #267 à #272 et la suivante) — socle de couleurs, composants communs, menu et entrée, accueils et fil du jour, appel et élèves, messages et notes, vie scolaire et paramètres, factures et paiements (l'affichage seul), console et site public. Les anciens noms de couleurs (`navy-*`, `ambre-*`, `slate-*`…) n'existent plus : une classe qui les emploie ne peint rien, et un test la refuse.
- **Avec elle, relecture par la direction artistique (2026-12-27, ADR 0021)** : la page publique passe de quatorze blocs à huit et montre les vrais écrans de Klasso ; dans l'application, le menu perd sa colonne vide sur l'accueil, le profil, la langue et la sortie passent sous le nom de la personne, et chaque accueil d'une école commence par un bonjour. Les écrans montrés sur la page publique (`apps/web/public/captures/`) sont des photographies de l'application : les refaire quand l'appel, le journal ou l'accueil de la direction changent
- **Seconde relecture visuelle (2026-12-27, ADR 0022)** : la page publique s'ouvre sur l'école en coupe, dont chaque pièce porte son module (plus de film) ; modules en quatre panneaux de couleur, formule du visiteur encadrée ; dans l'application, les accueils d'une école ont une bande de couleur avec une scène, des cartes de chiffres à icône et des raccourcis en tuiles. Une couleur de catégorie nomme un domaine, jamais un état. `components/ui/film.tsx` et `scene-famille` ne servent plus : à supprimer sur accord
- **Interface de gestion relue par la direction artistique (ADR 0023), en production depuis le 2026-12-27 (PR #279)** : une ligne de liste a un seul menu `⋯` (`RowMenu`, `EditMenu`) et ne garde en bouton que l'action de tous les jours ; le titre d'une page est au-dessus de ses onglets ; menu de Finance rangé par sujet, une seule entrée pour la cantine ; classes en cartes qui mènent à l'appel, aux notes et à l'emploi du temps (`?class=`) ; sur téléphone, un tableau garde le nom, l'essentiel et le menu, le reste passe sous le nom (`WIDE_ONLY`, `UnderName`). Dans un essai, une action se cherche par `lib/test-utils/row-menu.ts`
- **Le back-office ressemble à une école (ADR 0024), en production depuis le 2026-12-28 (PR #281)** : menu clair en une colonne, dont un seul domaine est ouvert à la fois (`domain-list.tsx`) ; 33 signes en couleurs dessinés pour Klasso (`components/pictos/`), dans une porte, pour ce dont on parle, Lucide restant pour ce que l'on presse ; accueil qui dit bonjour ou bonsoir selon l'heure et résume la journée en une phrase (`lib/dashboard/day-in-words.ts`) ; jamais un adulte à côté du nom de la personne : Klasso ne sait pas à quoi elle ressemble, et ne le devine pas d'après son prénom
- **Refonte V8, à essayer sur un vrai téléphone** : icônes Lucide (`lucide-react-native`, `react-native-svg`), vibrations (`expo-haptics`) et polices arabes embarquées sont dans l'application ; ce sont des bibliothèques natives, elles demandent une nouvelle version pour les stores, comme les films ci-dessous
- **Films de l'application sur les téléphones** : `expo-video` est une bibliothèque native, ils n'arrivent qu'avec une nouvelle version pour les stores ; rien n'a encore été vérifié sur un vrai téléphone
- **Test lent élucidé le 2026-12-26** : `school-boundaries.e2e-spec.ts` dépassait 20 s quand PostgreSQL venait de compter des tables qu'un fichier de tests précédent avait vidées ; il choisissait alors un plan de 90 s. Le fichier demande maintenant un `ANALYZE` après avoir créé ses écoles. L'étape « What was slow in the database » de `ci.yml` (`apps/api/test/support/slow-statements.sh`) n'a plus de raison d'être : à retirer sur accord
- Bibliothèques à mettre à jour, puis Next.js 15 à part
- Soumission stores réelle (EAS Submit — credentials Apple/Google à fournir)
- Activation subdomain wildcard `*.klasso.tn` (V1.7-B, voir D25) · protection par ligne de PostgreSQL (RLS), chantier à part

### Sources de vérité
- **`docs/roadmap.md`** — roadmap master + décisions lockées D1-D27. ⚠️ Historique tenu à jour jusqu'au 2026-05-27 seulement ; pour l'état réel après cette date, faire foi à `gh pr list --state merged` (PR #79 → #138 : tracks T2a-T2d, GTM, parent app, SDK 54).
- **`docs/languages.md`** — où s'écrit chaque texte, ton et vocabulaire des quatre langues (fr/en/es/ar)
- **`docs/adr/`** — 25 ADRs (auth, white-label, mobile, messaging, EDT, bulletins, design system, admin SaaS, onboarding commercial, liens vers les documents, illustrations…)
- **`docs/architecture.md`**, **`docs/GUIDE_UTILISATION.md`**, **`docs/deploy/`**, **`docs/operations/`**, **`docs/payments/clictopay-recette.md`**, **`docs/notifications/orange-sms.md`**

---

## ⭐ Standards de qualité (NON NÉGOCIABLES)

Le code livré doit être **production-ready**, pas un prototype.

### Qualité du code
- ✅ TypeScript **strict** (pas de `any`, pas de `// @ts-ignore`)
- ✅ ESLint sans warnings · Prettier partout · Conventional Commits
- ✅ Pas de console.log en prod (Pino côté API, wrapper côté web/mobile)
- ✅ Pas de magic numbers/strings — constantes nommées (`@ecole-saas/shared` si partagé)
- ✅ Fichiers < 300 lignes, fonctions < 50 lignes
- ✅ Naming en anglais (code) — UI/contenu en FR par défaut (i18n fr/en/ar/es)

### Tests (obligatoires pour chaque livraison)
- ✅ Unit : Vitest (web/api/shared), Jest (mobile) — l'API a ~46 specs, le harnais existe partout
- ✅ Intégration/e2e API : Vitest `.e2e-spec.ts` dans `apps/api/test/` (~25 specs) — tout nouveau module métier ajoute la sienne
- ✅ E2E web : Playwright · E2E mobile : Maestro (prévu, pas encore configuré)
- ✅ Coverage ≥ **70%** sur le code applicatif (hors UI pure)
- ✅ **Test d'isolation multi-tenant pour chaque nouvelle table tenant-scoped** (`multi-tenant-isolation.e2e-spec.ts`) — critique, risque R10

### Sécurité
- ✅ Secrets en env vars uniquement (jamais commités) · validation d'entrée sur TOUS les endpoints (class-validator API, Zod web)
- ✅ Rate limiting (Throttler global + endpoints sensibles) · CORS whitelist · Helmet · CSP web
- ✅ bcrypt ≥ 12 · JWT secrets ≥ 32 chars (vérifiés au boot) · refresh rotation + invalidation serveur
- ✅ Pas de PII dans les logs (redaction Pino) · RGPD : export/suppression par utilisateur
- ✅ Ne JAMAIS contourner l'isolation multi-tenant, même « temporairement pour tester »

### Accessibilité & UX
- ✅ WCAG 2.1 AA web · ARIA sur tout l'interactif · navigation clavier · contraste ≥ 4.5:1
- ✅ États de chargement (skeletons), erreur (avec retry), vide (informatif)

### Documentation
- ✅ Swagger auto-généré (`/api/docs`) · ADR dans `docs/adr/` pour toute décision structurante · `docs/roadmap.md` mis à jour en fin de vague

### Performance
- ✅ Pagination sur toutes les listes · index sur les colonnes filtrables · Lighthouse mobile ≥ 90 (home/login)

---

## 🛠️ Méthode de travail

### Principes
1. **Vagues incrémentales** — chaque vague = livrable 1-3j, testable et déployable, avec spec/plan dans `docs/superpowers/`
2. **Préprod d'abord** (locked 2026-12-22) — `main` = prod (auto-deploy) · `fatma` = préprod permanente (auto-deploy préprod) · feature branches courtes + PRs **vers `fatma`**. Rien n'arrive sur `main` sans être passé par `fatma`. Détails : `docs/deploy/preprod.md`
3. **TDD quand pertinent** (auth, multi-tenant, paie) · **YAGNI** · pas de spéculation

### Workflow par vague
```
1. Lire CLAUDE.md (toujours)
2. Confirmer le scope avec l'utilisateur
3. Proposer un plan détaillé (fichiers, ordre, tests)
4. Attendre validation explicite avant de coder
5. Coder par sous-tâche avec commits atomiques
6. Tester localement (pnpm test, pnpm build)
7. Récap + ouvrir une PR vers `fatma` (préprod) — JAMAIS directement vers main
8. Attendre la CI verte (lint + type + build + tests + e2e)
9. CI verte → MERGE AUTOMATIQUE dans `fatma` (`gh pr merge <N> --merge`) → déploiement préprod
   — ne PAS attendre d'OK explicite tant que la CI est verte (politique locked 2026-05-22).
10. L'utilisateur teste en préprod. Mise en prod = PR `fatma → main`, ouverte et mergée
    UNIQUEMENT sur validation explicite de l'utilisateur (merge commit, jamais squash ;
    ne jamais supprimer `fatma`).
11. STOP — ne JAMAIS commencer la vague suivante sans validation utilisateur
```

> Exceptions à la règle 9 (validation explicite TOUJOURS requise) : `git push --force` /
> réécriture d'historique, modif `.github/workflows/`, dep >100 KB gzipped ou sensible
> sécurité, coût récurrent >$50/mois, conflit avec CLAUDE.md.

### Checkpoints obligatoires (s'ARRÊTER et demander)
- 🛑 `git push --force` / réécriture d'historique
- 🛑 Suppression d'un fichier > 100 lignes
- 🛑 Nouvelle dépendance majeure (> 100kb gzipped ou critique sécurité)
- 🛑 Modification du schéma Prisma (migration) — toujours backward-compat, soft-delete plutôt que drop
- 🛑 Modification `.github/workflows/` ou `package.json` racine
- 🛑 Tout ce qui touche facturation/paiement ou au code d'isolation multi-tenant
- 🛑 Fin de vague (récap obligatoire)

### Commandes essentielles
```bash
pnpm install                    # install monorepo
pnpm dev                        # tous les dev servers
pnpm dev --filter=@ecole-saas/web
pnpm build / lint / type-check / test / format
pnpm --filter=@ecole-saas/api test          # tests API
docker compose up -d                        # Postgres local
pnpm --filter=@ecole-saas/api prisma migrate dev
gh workflow run seed-demo.yml               # (re)seed des données démo, exécuté sur le serveur (manuel)
```

### Skills
| Skill | Quand |
|---|---|
| `frontend-design` | **OBLIGATOIRE** avant toute création/refonte UI (web ou mobile) — respecter le design system V8 « Liaison » (`design-system/klasso/MASTER.md` et la fiche de la vue dans `pages/`, résumé dans `docs/design-system.md`, ADR 0020) |
| `superpowers:*` (brainstorming, writing-plans, executing-plans…) | Le pattern specs/plans dans `docs/superpowers/` vient de là |
| `docx`/`pptx`/`xlsx`/`pdf` | Livrables documentaires |

---

## ⚠️ Gotchas connus (acquis à la dure — ne pas re-découvrir)

- **Git sous Cursor (Windows)** : l'env injecte un `GIT_ASKPASS` cassé → les push/pull échouent (« unable to read askpass response »). Contournement : `Remove-Item Env:GIT_ASKPASS` dans le même appel shell, et si besoin auth via token `gh` en header (`git -c http.extraheader="AUTHORIZATION: basic <b64(x-access-token:TOKEN)>"`). `gh` est authentifié (compte `ultra3omda`).
- **Caddy du VPS partagé avec d'autres projets** : jamais de `restart`. Copie datée du `Caddyfile`, `caddy validate`, `reload`, puis contrôle qu'un autre site répond (`docs/deploy/vps.md`).
- **Disque de données du VPS** : tout Klasso vit sur `/mnt/klasso`. Sans le fichier témoin `.klasso-disk`, les scripts et les conteneurs refusent de démarrer — c'est voulu, ne pas contourner.
- **Docker contourne `ufw`** pour les ports publiés sur toutes les interfaces : toute publication de port est préfixée `127.0.0.1:` (vérifié par `deploy/tests/compose.sh`).
- **Types de React** : le `package.json` racine déclare `@types/react` 18, et doit le garder. Sans lui, pnpm tire au sort la version (18 ou 19) que lisent les bibliothèques sans types à elles, et une installation sur quelques-unes ne compile plus (« bigint is not assignable to ReactNode », « cannot be used as a JSX component »). Une installation d'avant garde l'ancien tirage : supprimer `node_modules` une fois, puis `pnpm install`.
- **Build mobile web** : `flatten-vercel-assets.mjs` « de-dotte » les assets de l'export Expo (héritage Vercel, inoffensif hors Vercel ; cf. commits `0a8b197`, `033f861`).
- **Mobile = Hermes + New Architecture obligatoires** (reanimated 4/worklets ont besoin de SharedArrayBuffer). `react-native-reanimated` et `react-native-worklets` doivent rester en deps directes (autolinking iOS).
- **pnpm + Metro** : `node-linker` + `public-hoist-pattern` réglés dans `.npmrc` pour que Metro résolve en monorepo. Ne pas toucher sans tester `expo export`.
- **Images et films** : le site ne redimensionne rien (`images.unoptimized`) ; une image entre à ses tailles finales dans `apps/web/lib/illustrations/catalogue.ts` (site) ou `apps/mobile/lib/illustrations.ts` (application), et un test refuse un fichier hors liste ou trop lourd. Rien ne se dessine hors du cahier `design-system/klasso/assets/ASSETS.md` (ADR 0019). Un film ne démarre jamais seul pour qui a demandé moins de mouvement, et garde son bouton d'arrêt.
- **Textes** : aucun texte en dur dans une page déjà traduite, des tests le refusent (`still-in-french.json` liste celles qui restent). Un refus de l'API porte un `code`, et sa phrase s'écrit dans les quatre fichiers de `packages/shared/src/refusals/` (vérifié par `every-refusal.spec.ts`).
- **Corrections partielles** : un formulaire de correction n'envoie que ce qui a changé (`onlyChanged` de `@ecole-saas/shared`) ; envoyer toute la fiche efface ce qu'un collègue vient d'écrire.
- **Saisie non enregistrée** : une page avec saisie appelle `useUnsavedChanges` (web) ou `<LeaveQuestion />` (mobile), et un formulaire mobile s'écrit dans `FormScreen` ou `FormSheet` (sinon le clavier d'Android cache les champs).
- **React 18 (web/api) vs React 19 (mobile)** : isolation volontaire depuis le passage SDK 54 (PR #137).
- **Next 14 + refresh rotation** : le layout `(app)` est volontairement Client Component (la rotation V1.5 est incompatible RSC — fix boucle infinie, PR #13). Ne pas « optimiser » en Server Component.
- **Démo** : comptes et données dans `docs/DEMO_CREDENTIALS.md`. Le demo-login recrée l'école et le compte qui manquent, mais **pas leur contenu** : celui-ci vient de `seed-demo.yml`, ou de la tâche `reset-demo-tenants` (case `refresh` du même workflow, ou `maintenance.sh <env> reset-demo-tenants`), qui remet les deux écoles à la date du jour (chaque nuit, par la minuterie `klasso-demo-reset@<env>.timer`). Rien n'est envoyé hors de Klasso depuis une école de démonstration (e-mail, SMS, push).
- **Wildcard `*.klasso.tn`** : bloqué historiquement par la validation wildcard de Vercel (D25). Sur le VPS le sujet se simplifie (DNS générique + certificats Caddy) mais reste **hors périmètre** de la migration ; path-based `/t/<slug>/` reste l'URL tenant effective.

---

## 📞 Informations utilisateur

- **OS local** : Windows 11 (PowerShell) · **Chemin** : `C:\Users\ultra\Desktop\Projets\ecole-saas`
- **Repo GitHub** : `https://github.com/ultra3omda/Jardin` (`gh` CLI authentifié)
- **VPS** : accès et valeurs propres au serveur hors dépôt (secrets GitHub `VPS_*`, fichiers `.env` sur le serveur) — le dépôt est public.
- **Vercel** (ne sert plus rien depuis le 2026-12-23, à retirer au plan D) : team `ultra3omda-6664s-projects` — projets `ecole-saas` (web) et `klasso-mobile` (id `prj_rS0q3PqBBh90fJYTdMvxsv6rmOwM`)
- **Railway** (essai terminé, service arrêté) : projet `ecole-saasapi-production` · **Neon** : projet `Klasso` (ancienne base de production, copiée sur le VPS le 2026-12-23, repli jusqu'à fin janvier 2027)
- **Expo/EAS** : owner `ultra3omda`, project id `c9e16698-8fa5-4369-b445-3ebb2c1fe111`
- **Domaine** : `klasso.tn` (OVH) · **Email démo** : `ultra3omda@gmail.com` · support : `support@klasso.tn`
- **Préférence** : code complet généré, pas d'apprentissage step-by-step · **Communication en français**, code en anglais

---

## ⚠️ Choses à NE JAMAIS faire

- ❌ Commiter des secrets (`.env`, tokens, clés API)
- ❌ Désactiver TypeScript strict ou une règle ESLint sans justification écrite
- ❌ `push --force` sur `main` / réécrire l'historique public
- ❌ Contourner l'isolation multi-tenant (même « temporairement »)
- ❌ Livrer une vague sans tests (dont test d'isolation pour toute nouvelle table tenant-scoped)
- ❌ Commencer une vague sans validation explicite de l'utilisateur
- ❌ Ajouter une dépendance pour un besoin codable en 20 lignes
- ❌ Breaking change dans `@ecole-saas/shared` sans mettre à jour tous les consumers
- ❌ Refacto opportuniste hors scope de la vague en cours
- ❌ Supposer le contexte — demander si doute

---

## ✅ Comment démarrer chaque session Claude Code

1. Lire ce `CLAUDE.md` (auto)
2. `git status` + `git log --oneline -10` + `gh pr list` pour l'état réel (la roadmap peut être en retard sur les PRs)
3. Demander : *« Voici où en est le projet (résumé). On continue le travail en cours ou on attaque autre chose ? »*
4. Attendre la confirmation avant d'agir
