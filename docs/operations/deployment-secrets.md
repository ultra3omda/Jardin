# Runbook — Secrets de déploiement

> Inventaire des secrets nécessaires au déploiement et à l'exécution en prod,
> et où les renseigner. Aucun secret n'est commité — tout passe par les
> dashboards des plateformes / GitHub Actions.

## GitHub Actions (CI/CD)

| Secret | Workflow | Rôle |
|---|---|---|
| `VPS_HOST` | `deploy-vps.yml` et workflows de maintenance | nom ou adresse du serveur |
| `VPS_SSH_KEY` | idem | clé privée de déploiement, verrouillée côté serveur sur `deploy/bin/klasso-ci` (aucun shell) |
| `VPS_KNOWN_HOSTS` | idem | empreinte du serveur (`known_hosts`) |
| `EAS_TOKEN` | (builds mobiles natifs) | EAS Build/Submit, si automatisé |

> ⚠️ Sans les trois secrets `VPS_*`, le job de déploiement de `deploy-vps.yml` est **sauté avec un avis** :
> il ne casse pas la CI. Les anciens secrets `VERCEL_*`, `RAILWAY_TOKEN*`, `DATABASE_URL` et
> `IMPORT_DATABASE_URL` ne sont plus lus par aucun workflow et sont à supprimer en fin de migration
> (voir `docs/deploy/vps.md`).

## Railway (API) — variables d'environnement

Obligatoires : `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
(≥ 32 chars), `CORS_ORIGIN`, `WEB_APP_URL`, `RESEND_API_KEY`, `EMAIL_FROM`.

Recommandés en prod : `SENTRY_DSN_API`, `R2_*` (exports + assets tenants),
`DEMO_ACCOUNTS_ENABLED`, `BCRYPT_ROUNDS=12`.

Paiements / SMS / bot (optionnels) : `CLICTOPAY_*`, `ORANGE_SMS_*`, `TURNSTILE_SECRET_KEY`.

Subdomain (dormant) : `ENABLE_SUBDOMAIN_RESOLVER` (cf.
[subdomain-activation.md](subdomain-activation.md)).

## Vercel (web) — variables

`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SENTRY_DSN_WEB`,
et pour le subdomain : `NEXT_PUBLIC_ENABLE_SUBDOMAIN`, `NEXT_PUBLIC_BASE_DOMAIN`.

## EAS (mobile)

`EXPO_PUBLIC_API_URL` (injecté au build via `app.config.ts`), credentials Apple
/ Google pour la soumission (voir `apps/mobile/STORE_SUBMISSION.md`).

## Rotation des secrets

En cas de compromission présumée :
1. Régénérer le secret sur la plateforme source.
2. Mettre à jour la variable (Railway / Vercel / GitHub).
3. Redéployer.
4. Pour les secrets JWT : la rotation invalide les sessions en cours (refresh
   tokens) — comportement attendu.

> Référence complète des variables : [`.env.example`](../../.env.example).
