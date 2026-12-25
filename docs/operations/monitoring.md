# Runbook — Supervision

> Ce qui surveille la production, ce qui reste à brancher, et où regarder.

## 1. Sur le serveur : `klasso-watch`

Adresses publiques, disques, sauvegardes, certificats : contrôle toutes les cinq minutes, e-mail quand
un problème apparaît et quand il disparaît. Mise en service : `/mnt/klasso/monitoring.env`, voir
[`docs/deploy/vps.md`](../deploy/vps.md), « Surveillance ».

## 2. Hors du serveur : disponibilité

Le serveur ne peut pas annoncer sa propre panne. Un service extérieur gratuit (Better Stack,
UptimeRobot…) doit appeler ces adresses et alerter au bout de deux échecs :

| Adresse                        | Réponse attendue                              |
| ------------------------------ | --------------------------------------------- |
| `https://api.klasso.tn/health` | `200` ; `503` si l'API n'atteint plus la base |
| `https://klasso.tn/api/health` | `200`                                         |
| `https://app.klasso.tn/`       | `200`                                         |

Pour les sauvegardes : un contrôle de type _heartbeat_ (healthchecks.io…) attendu chaque jour, dont
l'adresse va dans `BACKUP_HEARTBEAT_URL`. Il alerte aussi quand la sauvegarde n'a pas pu démarrer.

## 3. Erreurs : Sentry

| Application | Réglage                                                                                |
| ----------- | -------------------------------------------------------------------------------------- |
| API         | `SENTRY_DSN_API` dans `/mnt/klasso/<env>/app.env`                                      |
| Web         | variable GitHub Actions `NEXT_PUBLIC_SENTRY_DSN_WEB`, lue à la compilation de l'image  |
| Téléphone   | aucun : une page qui casse le dit à l'API (`POST /api/crash-reports`), qui le transmet |

Chaque erreur porte son environnement (`prod` ou `preprod`) et, côté serveur, le commit déployé. Aucune
donnée personnelle n'est envoyée (`sendDefaultPii: false`).

Les rapports du téléphone portent l'étiquette `app: mobile`, la page, le système et la version de
l'application. Sans Sentry, il en reste une ligne dans le journal de l'API (`phone app: …`). Une panne
du système lui-même, qui ferme l'application, n'y figure pas : les stores la montrent.

## 4. Journaux

L'API écrit des lignes JSON (Pino) où les champs sensibles sont masqués
(`apps/api/src/common/logger/http-log.ts`). Un contrôle de santé réussi n'y est pas écrit : il en arrive
un toutes les quinze secondes. S'il y figure, l'API allait mal : base injoignable (`503`), ou réponse trop
lente pour Docker (`request aborted`). Docker garde 50 Mo de journal par conteneur :

```bash
cd /mnt/klasso/prod
sudo -u klasso-deploy docker compose --project-name klasso-prod --env-file stack.env --env-file images.env logs --since 1h api
```

Les journaux des déploiements sont dans `/mnt/klasso/<env>/logs/`, ceux des tâches planifiées dans
`journalctl -u 'klasso-*'`.

## Avant de facturer un client

- [ ] `monitoring.env` rempli, message d'essai reçu.
- [ ] Trois contrôles extérieurs actifs, alerte d'essai reçue.
- [ ] Une erreur d'essai visible dans Sentry pour le web et pour l'API.
