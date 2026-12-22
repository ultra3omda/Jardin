# Préprod — branche `fatma`

> Stratégie lockée le 2026-12-22 : **toute modification passe d'abord par `fatma`** (préprod),
> est testée sur les URLs de préprod, puis une PR `fatma → main` la met en production.

## Flux

```
feature branch ──PR──▶ fatma ──(tests préprod OK + validation)──PR──▶ main
                         │                                            │
                     PRÉPROD                                      PRODUCTION
```

- `main` = production. Rien n'y arrive sans être passé par `fatma`.
- `fatma` est une branche **permanente** : ne jamais la supprimer après un merge
  (ne pas activer « Automatically delete head branches » sans règle de protection sur `fatma`).
- PR `fatma → main` : merger avec un **merge commit** (`gh pr merge <N> --merge`), jamais en
  squash/rebase, sinon `fatma` et `main` divergent.
- Hotfix urgent fait directement sur `main` : re-merger `main` dans `fatma` juste après.

## Ce qui se déclenche

| Événement                 | CI (`ci.yml`) | Web (`deploy-web.yml`) | Mobile web (`deploy-mobile.yml`)                                              | API (`deploy-api.yml`)                                           |
| ------------------------- | ------------- | ---------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| PR vers `fatma` ou `main` | ✅            | —                      | —                                                                             | —                                                                |
| Push / merge sur `fatma`  | ✅            | Vercel **Preview**     | Vercel **Preview** (si `apps/mobile`, `packages/shared` ou lockfile changent) | Railway **préprod**, seulement si `RAILWAY_TOKEN_PREPROD` existe |
| Push / merge sur `main`   | ✅            | Vercel Production      | Vercel Production                                                             | Railway production                                               |

Un déploiement lancé depuis une ref autre que `main` (y compris en `workflow_dispatch`) ne peut
jamais cibler la production : pas de `--prod` côté Vercel, pas de token Railway de prod.

L'URL de chaque déploiement préprod est écrite dans le **résumé du run** GitHub Actions.

### Intégration Git Vercel (déjà active)

Les projets Vercel `ecole-saas` et `klasso-mobile` sont aussi connectés au dépôt GitHub : Vercel
construit de lui-même une preview pour chaque branche poussée, en plus des workflows ci-dessus.
Pour `fatma`, l'URL de branche attendue (à confirmer au premier push) est stable :

- web : `https://ecole-saas-git-fatma-ultra3omda-6664s-projects.vercel.app`
- mobile web : `https://klasso-mobile-git-fatma-ultra3omda-6664s-projects.vercel.app`

Chaque push sur `fatma` produit donc deux previews par projet (intégration Git + workflow), comme
c'est déjà le cas en production sur `main`. Les deux lisent l'environnement Vercel **Preview**.

## Configuration à faire une fois (hors code)

Tout est optionnel pour que les workflows passent au vert ; sans ces réglages la préprod
fonctionne en mode dégradé (voir « Limites »).

### GitHub → Settings → Secrets and variables → Actions

| Type     | Nom                           | Rôle                                                                                                                                                  |
| -------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Variable | `PREPROD_WEB_DOMAIN`          | Domaine stable aliasé sur le dernier déploiement web de `fatma` (ex. `preprod.klasso.tn`). Le domaine doit être ajouté au projet Vercel `ecole-saas`. |
| Variable | `PREPROD_MOBILE_DOMAIN`       | Idem pour le build mobile web (ex. `preprod-app.klasso.tn`), projet Vercel `klasso-mobile`.                                                           |
| Variable | `EXPO_PUBLIC_API_URL_PREPROD` | URL de l'API préprod inlinée dans le build mobile. Absente → URL de l'API de prod.                                                                    |
| Secret   | `RAILWAY_TOKEN_PREPROD`       | _Project token_ Railway **scopé à l'environnement préprod**. Absent → le déploiement API préprod est sauté.                                           |
| Variable | `RAILWAY_API_SERVICE_PREPROD` | Nom du service API en préprod s'il diffère de `RAILWAY_API_SERVICE` / `api`.                                                                          |

### Vercel (projet `ecole-saas`) → Settings → Environment Variables

Le build préprod lit l'environnement **Preview** (avec les surcharges scopées à la branche `fatma`).
Y définir au minimum `NEXT_PUBLIC_API_URL` (API préprod) et `NEXT_PUBLIC_APP_URL` (URL web préprod).

Si « Deployment Protection » est actif sur les previews, l'URL préprod demande une connexion
Vercel : c'est souhaitable pour une préprod, à désactiver seulement si des testeurs externes
doivent y accéder.

### Railway + Neon (API préprod)

1. Railway → projet API → **New Environment** `preprod` (dupliquer la prod).
2. Neon → créer une **branche de base** dédiée → `DATABASE_URL` de l'environnement `preprod`.
   ⚠️ Ne jamais pointer la préprod sur la base de prod : `prisma migrate deploy` s'exécute au boot.
3. Dans `preprod` : secrets JWT **différents** de la prod, `WEB_APP_URL` = URL web préprod,
   `CORS_ORIGIN` = origines préprod (les origines `https://<label>.klasso.tn` sont déjà acceptées),
   ClicToPay en mode test, SMS/email désactivés ou en bac à sable.
4. Générer un _project token_ pour l'environnement `preprod` → secret GitHub `RAILWAY_TOKEN_PREPROD`.

## Limites tant que l'API préprod n'existe pas

- Les fronts préprod appellent l'**API et la base de production** : valable pour tester de l'UI,
  **pas** pour tester une migration Prisma ou un changement d'API (non déployés avant le merge
  sur `main`), et toute écriture de test touche des données réelles.
- Le build mobile web appelle l'API depuis le navigateur : une URL `*.vercel.app` de preview n'est
  pas dans la whitelist CORS de l'API de prod. Utiliser un alias `*.klasso.tn`
  (`PREPROD_MOBILE_DOMAIN`) ou une API préprod avec son propre `CORS_ORIGIN`.
- Les builds stores (EAS) ne sont pas concernés : ils restent manuels.
