# Architecture

> Comment les pièces s'assemblent aujourd'hui. Les raisons de chaque choix sont dans [`adr/`](adr/),
> l'exploitation du serveur dans [`docs/deploy/vps.md`](deploy/vps.md).

## Vue d'ensemble

```
 navigateur                navigateur                  téléphone
     │                         │                           │
 klasso.tn                app.klasso.tn                    │
     │                         │                           │
┌────▼─────────────────────────▼───────────────────────────▼───────┐
│ Caddy (certificats, en-têtes de sécurité)          api.klasso.tn │
└────┬─────────────────────────┬───────────────────────────┬───────┘
     │                         │ fichiers statiques        │
┌────▼────────────┐     export web d'Expo           ┌──────▼──────────────┐
│ web, Next.js    │                                 │ api, NestJS         │
│ vitrine et      │──────── réseau interne ────────▶│ REST et Socket.IO   │
│ back-office     │                                 └──┬───────────────┬──┘
└─────────────────┘                                    │               │
                                              ┌────────▼───────┐   Resend, Cloudflare R2,
                                              │ PostgreSQL 17  │   Expo Push, Orange SMS,
                                              └────────────────┘   ClicToPay, Sentry
```

Web, API et base tournent en conteneurs sur le même serveur, en deux exemplaires séparés : production et
préprod. La base n'est joignable que par l'API.

## Parcours d'une requête du back-office

1. Le navigateur appelle `klasso.tn/api/…`, jamais l'API directement.
2. La route Next.js transmet l'appel par le réseau interne, avec l'adresse du visiteur
   (`apps/web/lib/api/upstream.ts` : toute nouvelle route passe par `upstreamFetch`).
3. L'API applique, dans cet ordre : limite de débit, vérification du jeton, contrôle du rôle, contrôle de
   l'inscription de l'établissement (`apps/api/src/app.module.ts`).
4. `TenantContextInterceptor` retient l'établissement du compte pour toute la durée de la requête.
5. L'extension Prisma ajoute cet établissement à **chaque** lecture et écriture.

L'application mobile appelle l'API directement et suit les étapes 3 à 5.

## Séparation des établissements

- Tout modèle qui porte `tenantId` figure dans `TENANT_SCOPED_MODELS`. Le test
  `tenant-scoped-models.spec.ts` échoue si l'un d'eux est oublié.
- Le client Prisma injecté dans les services **est** le client protégé, y compris dans une transaction.
- Les accès volontairement globaux (console Klasso, tâches de fond) passent par `skipTenantFilter`.
- Chaque nouvelle table de ce type a son test dans `multi-tenant-isolation.e2e-spec.ts`.
- Les politiques PostgreSQL (RLS) sont écrites et essayées en CI ; elles ne sont pas encore actives en
  production.

## Sessions

- Jeton d'accès de 15 minutes, gardé en mémoire ; jeton de renouvellement de 30 jours, dans un cookie
  `httpOnly` sur le web et dans le stockage sécurisé du téléphone.
- Chaque renouvellement remplace le jeton. Un ancien jeton qui revient ferme toutes les sessions du
  compte, sauf s'il vient de l'appareil qui n'a jamais reçu la réponse (téléphone dans un tunnel) : il en
  obtient un autre. Les onglets d'un même navigateur ne forment qu'une session.
- Chaque nuit, le serveur retire les jetons échus depuis 30 jours et les renouvellements écrits dans le
  journal il y a plus de 90 jours. Les connexions, elles, y restent
  ([ce qui est retiré, et quand](deploy/vps.md#retirer-les-anciennes-sessions)).
- La partie connectée du site est rendue dans le navigateur : ce renouvellement ne se prête pas au rendu
  côté serveur (`app/[locale]/(app)/layout.tsx`).

Un téléphone montre les PDF (bulletins, rapports d'activité, fiches de paie) avec son navigateur,
qui n'a pas de session : l'application lui donne une adresse qui n'ouvre que ce document, pendant deux minutes
([ADR 0017](adr/0017-document-links.md)).

Détails : [ADR 0001](adr/0001-auth-strategy.md).

## Modules de l'API

| Domaine                    | Modules (`apps/api/src/`)                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Comptes et établissements  | `auth`, `users`, `admin`, `tenant-brand`, `commercial`, `onboarding`, `demo-login`, `demo-requests`, `dns`          |
| Scolarité                  | `students`, `classes`, `subjects`, `grade-periods`, `evaluations`, `bulletins`, `homework`, `attendance`, `imports` |
| Vie scolaire               | `journal`, `observations`, `activities`, `discipline`, `student-health`, `canteen`, `transport`, `security`         |
| Relations et communication | `parent-relations`, `messaging`, `announcements`, `appointments`, `notifications`                                   |
| Gestion                    | `hr`, `billing`, `payments`, `cash-register`, `dashboard`                                                           |
| Transversal                | `common/*` (configuration, e-mail, journaux, Prisma, push, R2, SMS, contexte d'établissement), `health`             |

## Fichiers

Photos, logos, documents et exports vont dans Cloudflare R2. Le navigateur envoie les fichiers directement
à R2 avec une adresse signée par l'API ; ils ne passent pas par le serveur.

Cette adresse vaut cinq minutes et ne prend que le fichier annoncé : son type et son poids sont signés, R2
refuse tout autre fichier. Avant de signer, l'API refuse :

- ce qui dépasse la limite de sa sorte (`apps/api/src/common/r2/announced-file.ts`) : photo 10 Mo, document
  20 Mo, film 200 Mo, logo et icône 2 Mo ;
- tout fichier d'une école de démonstration : n'importe qui y entre, et ces fichiers sont publics.

L'API ne lit pas les fichiers : elle n'en connaît que le type et le poids annoncés, et rien ne limite le
nombre de fichiers d'une école.

## Menaces et parades

| Menace                                        | Parade                                                                           |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| Lire les données d'une autre école            | filtre automatique, tests d'isolation                                            |
| Voler un jeton par une page piégée            | politique de contenu (CSP), jeton de renouvellement hors de portée du JavaScript |
| Rejouer un jeton volé                         | rotation, détection de réutilisation                                             |
| Deviner un mot de passe                       | bcrypt 12, limite par adresse, blocage du compte après dix échecs en 15 minutes  |
| Lire des données personnelles dans un journal | masquage Pino, aucun envoi de données personnelles à Sentry                      |
| Prendre la main par la CI                     | clé SSH limitée à une commande, qui n'accepte qu'une liste fermée de verbes      |
| Faire de Klasso un hébergeur de fichiers      | adresse signée pour un type et un poids, aucun fichier dans une démonstration    |
| Perdre la base                                | sauvegardes quotidiennes, essai mensuel de restauration                          |
