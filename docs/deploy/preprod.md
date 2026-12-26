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

| Événement                              | Tests (`ci.yml`) | Déploiement (`deploy-vps.yml`)                                                                 |
| -------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------- |
| PR vers `fatma` ou `main`              | ✅               | si le code change : images et mobile web compilés et essayés, **rien n'est publié ni déployé** |
| Push / merge sur `fatma`               | ✅ d'abord       | API, web, puis mobile web déployés sur la **préprod** du VPS                                   |
| Push / merge sur `main`                | ✅ d'abord       | API, web, puis mobile web déployés sur la **production** du VPS                                |
| Push de guides seuls (`docs/`, `*.md`) | —                | rien : le service n'est pas relancé                                                            |

Au push, `deploy-vps.yml` lance lui-même `ci.yml` : un seul test en échec, et rien n'arrive sur le
serveur. En urgence, lancer `Deploy (VPS)` à la main en cochant « Urgence : déployer sans attendre les
tests » : l'exécution en cours sur la branche est arrêtée, pas attendue.

Un déploiement lancé depuis une ref autre que `main` (y compris en `workflow_dispatch`) ne peut
jamais cibler la production : l'environnement est déduit de la branche dans le workflow.

## URL de la préprod

| Service    | URL                             |
| ---------- | ------------------------------- |
| Web        | `https://preprod.klasso.tn`     |
| API        | `https://api-preprod.klasso.tn` |
| Mobile web | `https://app-preprod.klasso.tn` |

Les trois répondent avec `X-Robots-Tag: noindex, nofollow`.

## Ce que la préprod isole

- **Base de données séparée**, sur le même serveur mais dans son propre conteneur PostgreSQL. Elle est
  alimentée par les données de démonstration (workflow « Seed demo data »), **jamais** par une copie
  de la production : aucune donnée réelle de parent ou d'élève n'y figure.
- **Secrets JWT distincts** de la production, e-mail en bac à sable.
- **Migrations Prisma éprouvées avant `main`** : `deploy.sh` les applique d'abord à la base de préprod.

La remise à zéro complète de la base (« Seed demo data » avec `reset`) n'existe que pour la préprod :
le serveur la refuse sur la production.

## Installation et exploitation

Tout est décrit dans [`vps.md`](./vps.md) : installation du serveur, secrets GitHub (`VPS_HOST`,
`VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`), retour arrière, sauvegardes.

## Limites

- Préprod et production partagent le même serveur : une panne du VPS arrête les deux.
- Les builds stores (EAS) ne sont pas concernés : ils restent manuels et visent `api.klasso.tn`.
