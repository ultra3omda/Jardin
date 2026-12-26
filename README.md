# Klasso

Gestion complète des écoles primaires et des jardins d'enfants : direction, enseignants et parents, sur
le web et sur mobile. Un seul service pour tous les établissements, chacun avec ses données et ses
couleurs. Français, arabe, anglais, espagnol.

|                 | Production                                           | Préprod                         |
| --------------- | ---------------------------------------------------- | ------------------------------- |
| Site            | [klasso.tn](https://klasso.tn)                       | `https://preprod.klasso.tn`     |
| Application web | [app.klasso.tn](https://app.klasso.tn)               | `https://app-preprod.klasso.tn` |
| API             | [api.klasso.tn/health](https://api.klasso.tn/health) | `https://api-preprod.klasso.tn` |

Le dépôt garde son nom d'origine, `ecole-saas`, dans le code et les paquets.

## Contenu

```
apps/web                     Next.js 14, React 18 : vitrine et back-office
apps/api                     NestJS 10, Prisma 5, PostgreSQL : API REST et temps réel (Socket.IO)
apps/mobile                  Expo 54, React Native, React 19 : application parents, enseignants, direction
packages/shared              types et règles communs (calendrier, langues, marque)
packages/ui-mobile           composants et jetons de style de l'application mobile
packages/typescript-config   réglages TypeScript
deploy/                      tout ce qui tourne sur le serveur
docs/                        guides, décisions, plans
```

`apps/web` et `apps/mobile` n'ont pas la même version de React : c'est voulu.

## Démarrer sur son poste

Il faut Node.js 24 (`.nvmrc`), pnpm 9.12 (`corepack enable`) et Docker.

```bash
pnpm install
cp .env.example .env                    # puis deux secrets JWT : openssl rand -base64 48
docker compose up -d                    # PostgreSQL
pnpm --filter=@ecole-saas/api exec prisma migrate dev
pnpm --filter=@ecole-saas/api exec prisma db seed
pnpm dev
```

| Service           | Adresse                          |
| ----------------- | -------------------------------- |
| Site              | `http://localhost:3000`          |
| API               | `http://localhost:4000`          |
| Documentation API | `http://localhost:4000/api/docs` |

Comptes de démonstration : [docs/DEMO_CREDENTIALS.md](docs/DEMO_CREDENTIALS.md).

## Commandes

| Commande                                       | Effet                                                         |
| ---------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                                     | site et API en développement                                  |
| `pnpm dev:mobile`                              | application mobile                                            |
| `pnpm lint` · `pnpm type-check` · `pnpm build` | contrôles, sur tout le dépôt                                  |
| `pnpm test`                                    | tests unitaires, et tests d'intégration de l'API (PostgreSQL) |
| `bash deploy/tests/run.sh`                     | tests des scripts du serveur (Linux ou WSL)                   |

## Livrer

```
branche courte ──PR──▶ fatma (préprod) ──PR──▶ main (production)
```

- Rien n'arrive sur `main` sans être passé par `fatma`.
- Une fusion déclenche `deploy-vps.yml` : GitHub Actions lance tous les tests et compile les images, puis
  le serveur les lance si tout est vert.
- Messages de commit : [Conventional Commits](https://www.conventionalcommits.org/).

Détails : [docs/deploy/preprod.md](docs/deploy/preprod.md) et [docs/deploy/vps.md](docs/deploy/vps.md).

## Documentation

| Sujet                                        | Où                                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| Fonctionnement d'ensemble                    | [docs/architecture.md](docs/architecture.md)                                   |
| Utilisation, rôle par rôle                   | [docs/GUIDE_UTILISATION.md](docs/GUIDE_UTILISATION.md)                         |
| Serveur, sauvegardes, supervision, dépannage | [docs/deploy/vps.md](docs/deploy/vps.md), [docs/operations/](docs/operations/) |
| Décisions d'architecture                     | [docs/adr/](docs/adr/)                                                         |
| Style graphique                              | [docs/design-system.md](docs/design-system.md)                                 |
| Publication sur les stores                   | [apps/mobile/STORE_SUBMISSION.md](apps/mobile/STORE_SUBMISSION.md)             |
| Avant le premier client payant               | [docs/GTM_CHECKLIST.md](docs/GTM_CHECKLIST.md)                                 |

Propriétaire. Tous droits réservés.
