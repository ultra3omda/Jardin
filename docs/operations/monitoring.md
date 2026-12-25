# Runbook — Supervision

> Ce qui surveille la production, ce qui reste à brancher, et où regarder.

## 1. Sur le serveur : `klasso-watch`

Adresses publiques, disques, sauvegardes, certificats : contrôle toutes les cinq minutes, e-mail quand
un problème apparaît et quand il disparaît. Mise en service : `/mnt/klasso/monitoring.env`, voir
[`docs/deploy/vps.md`](../deploy/vps.md), « Surveillance ».

## 2. Hors du serveur : disponibilité

Le serveur ne peut pas annoncer sa propre panne. Le workflow `Uptime` appelle donc ces adresses depuis
GitHub, tous les quarts d'heure :

| Adresse                        | Réponse attendue                              |
| ------------------------------ | --------------------------------------------- |
| `https://api.klasso.tn/health` | `200` ; `503` si l'API n'atteint plus la base |
| `https://klasso.tn/fr`         | `200` : la page d'accueil                     |
| `https://app.klasso.tn/`       | `200`                                         |

Après trois essais manqués à une minute d'écart, l'exécution échoue et GitHub écrit à la dernière
personne qui a modifié l'horaire du workflow. Trois limites :

- il ne tourne que depuis `main`, la branche par défaut ;
- GitHub peut le lancer avec quelques minutes de retard, ou en sauter un ;
- GitHub l'arrête après 60 jours sans activité dans le dépôt : le réactiver alors dans l'onglet Actions.

Pour être prévenu plus vite, ou par SMS, un service extérieur gratuit (Better Stack, UptimeRobot…) peut
appeler les mêmes adresses et alerter au bout de deux échecs.

Pour les sauvegardes : un contrôle de type _heartbeat_ (healthchecks.io…) attendu chaque jour, dont
l'adresse va dans `BACKUP_HEARTBEAT_URL`. Il alerte aussi quand la sauvegarde n'a pas pu démarrer.

## 3. Erreurs : Sentry

| Application | Réglage                                                                                |
| ----------- | -------------------------------------------------------------------------------------- |
| API         | `SENTRY_DSN_API` dans `/mnt/klasso/<env>/app.env`                                      |
| Web         | variable GitHub Actions `NEXT_PUBLIC_SENTRY_DSN_WEB`, lue à la compilation de l'image  |
| Téléphone   | aucun : une page qui casse le dit à l'API (`POST /api/crash-reports`), qui le transmet |

Chaque erreur porte son environnement (`prod` ou `preprod`) et le commit déployé. Aucune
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
- [ ] Workflow `Uptime` vert sur `main`, et ses e-mails d'échec activés dans les réglages de
      notification de GitHub (« Actions »).
- [ ] Une erreur d'essai visible dans Sentry pour le web et pour l'API.
