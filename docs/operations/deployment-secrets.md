# Runbook — Secrets et réglages

> Où vit chaque secret et comment le changer. Aucun n'est dans le dépôt, qui est public.

## GitHub Actions

| Nom                                                            | Type     | Rôle                                                                           |
| -------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| `VPS_HOST`                                                     | secret   | nom ou adresse du serveur                                                      |
| `VPS_SSH_KEY`                                                  | secret   | clé de déploiement, limitée côté serveur à `deploy/bin/klasso-ci` (sans shell) |
| `VPS_KNOWN_HOSTS`                                              | secret   | empreinte du serveur                                                           |
| `EDUCAKIDS_IDENTIFIANT`, `EDUCAKIDS_PASSWORD`                  | secret   | compte EducaKids de l'école à reprendre ([import](../educakids/import.md))     |
| `NEXT_PUBLIC_SENTRY_DSN_WEB`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | variable | valeurs publiques, inscrites dans l'image du site à la compilation             |

Sans les trois secrets `VPS_*`, le job de déploiement est sauté avec un avis. Les secrets `VERCEL_*`,
`RAILWAY_TOKEN*` et `RESEND_API_KEY`, et la variable `EXPO_PUBLIC_PERSONA`, ne sont plus lus par aucun
workflow. Ne les retirer de GitHub qu'une fois ces workflows sur `main` : les précédents lisent encore les
deux derniers.

## Serveur

| Fichier                        | Contenu                                                                    | Modèle                              |
| ------------------------------ | -------------------------------------------------------------------------- | ----------------------------------- |
| `/mnt/klasso/<env>/stack.env`  | ports, identifiants PostgreSQL, `DATABASE_URL`                             | `deploy/env/stack.env.example`      |
| `/mnt/klasso/<env>/app.env`    | API : secrets JWT, Resend, R2, Sentry, ClicToPay, SMS, Turnstile           | `deploy/env/app.env.example`        |
| `/mnt/klasso/<env>/backup.env` | bucket des sauvegardes distantes                                           | `deploy/env/backup.env.example`     |
| `/mnt/klasso/monitoring.env`   | destinataire des alertes                                                   | `deploy/env/monitoring.env.example` |
| `/mnt/klasso/backup.key`       | chiffrement des sauvegardes distantes — **à garder aussi hors du serveur** | —                                   |

Tous sont en mode `600`. Après une modification de `app.env` ou de `stack.env`, recréer les conteneurs :

```bash
cd /mnt/klasso/<env>
sudo -u klasso-deploy docker compose --project-name klasso-<env> --env-file stack.env --env-file images.env up -d
curl -i http://127.0.0.1:<port API>/health
```

## Mobile (EAS)

`EXPO_PUBLIC_API_URL` est fixée par les profils de `apps/mobile/eas.json`. Les identifiants Apple et
Google restent chez EAS, voir `apps/mobile/STORE_SUBMISSION.md`.

## Changer un secret compromis

1. Le remplacer chez le fournisseur (Resend, Cloudflare, Sentry, ClicToPay…), ou en générer un nouveau
   sur le serveur (`openssl rand -hex 48` pour les secrets JWT).
2. Mettre à jour le fichier du serveur ou le secret GitHub, puis recréer les conteneurs.
3. Révoquer l'ancien.

Changer les secrets JWT déconnecte tout le monde : c'est voulu. Le mot de passe PostgreSQL se change
**aussi** dans la base (`ALTER ROLE … PASSWORD …`), avant de modifier `stack.env` : la variable du
conteneur ne sert qu'à la création de la base.

> Liste complète des variables : [`.env.example`](../../.env.example).
