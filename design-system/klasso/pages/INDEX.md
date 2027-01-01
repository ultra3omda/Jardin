# Les fiches par vue

90 pages du site et 64 écrans du mobile, chacun rangé dans une fiche. Fichier écrit par `build-index.py` : ne pas le corriger à la main.

| Fiche | Vue | Site | Mobile |
|---|---|---|---|
| [`navigation.md`](navigation.md) | Menu, barres et recherche |  |  |
| [`authentification.md`](authentification.md) | Entrer dans Klasso | 10 | 4 |
| [`premiers-pas.md`](premiers-pas.md) | Premiers pas | 1 | 2 |
| [`accueil-direction.md`](accueil-direction.md) | Accueil de la direction et de l’équipe | 1 | 2 |
| [`accueil-enseignant.md`](accueil-enseignant.md) | Accueil de l’enseignant et du personnel |  |  |
| [`accueil-parent.md`](accueil-parent.md) | Accueil du parent et fiche de l’enfant | 1 |  |
| [`eleves-classes.md`](eleves-classes.md) | Élèves, classes, familles, équipe | 10 | 7 |
| [`appel-presences.md`](appel-presences.md) | Appel et présences | 1 | 2 |
| [`cahier-de-liaison.md`](cahier-de-liaison.md) | Cahier de liaison | 3 | 5 |
| [`messagerie.md`](messagerie.md) | Messages, annonces, notifications | 4 | 6 |
| [`notes-bulletins.md`](notes-bulletins.md) | Notes, devoirs, bulletins | 7 | 9 |
| [`emploi-du-temps.md`](emploi-du-temps.md) | Emploi du temps, calendrier, rendez-vous | 3 | 5 |
| [`vie-scolaire.md`](vie-scolaire.md) | Cantine, transport, santé, discipline, sécurité | 8 | 9 |
| [`facturation-paiements.md`](facturation-paiements.md) | Factures et paiements | 14 | 4 |
| [`ressources-humaines.md`](ressources-humaines.md) | Équipe et dossier personnel | 2 | 2 |
| [`profil.md`](profil.md) | Profil et compte | 1 | 1 |
| [`parametres.md`](parametres.md) | Paramètres de l’école | 7 | 3 |
| [`console-klasso.md`](console-klasso.md) | Console de Klasso et commerciaux | 11 | 3 |
| [`site-public.md`](site-public.md) | Site public | 6 |  |

## Menu, barres et recherche — `navigation.md`

Régit ce qui entoure toutes les pages : menu, barre du haut, onglets du bas, recherche, cloche.

## Entrer dans Klasso — `authentification.md`

Site : `/forgot-password`, `/login`, `/register`, `/reset-password`, `/t/[slug]/forgot-password`, `/t/[slug]/login`, `/t/[slug]/register`, `/t/[slug]/reset-password`, `/t/[slug]/verify-email`, `/verify-email`

Mobile : `/`, `/forgot-password`, `/login`, `/school-code`

## Premiers pas — `premiers-pas.md`

Site : `/onboarding`

Mobile : `/setup`, `/welcome`

## Accueil de la direction et de l’équipe — `accueil-direction.md`

Site : `/dashboard`

Mobile : `/dashboard`, `/manage`

## Accueil de l’enseignant et du personnel — `accueil-enseignant.md`

Régit `/dashboard` quand un enseignant, un éducateur ou un membre du personnel est connecté (site et mobile).

## Accueil du parent et fiche de l’enfant — `accueil-parent.md`

Aussi : `/dashboard` quand un parent est connecté, et l’onglet « Mon enfant » du mobile (`/students`).

Site : `/children/[id]`

## Élèves, classes, familles, équipe — `eleves-classes.md`

Site : `/classes`, `/classes/[id]`, `/classes/promotion`, `/enrollments`, `/parents`, `/students`, `/students/[id]`, `/students/bulk-import`, `/students/new`, `/teachers`

Mobile : `/classes`, `/manage/classes`, `/manage/directory`, `/students`, `/students/[id]`, `/students/edit/[id]`, `/students/new`

## Appel et présences — `appel-presences.md`

Site : `/absences`

Mobile : `/classes/attendance/[id]`, `/parent/attendance`

## Cahier de liaison — `cahier-de-liaison.md`

Site : `/activities`, `/journal`, `/observations`

Mobile : `/life`, `/manage/activities`, `/manage/observations`, `/parent/activities`, `/parent/observations`

## Messages, annonces, notifications — `messagerie.md`

Site : `/announcements`, `/messages`, `/messages/[id]`, `/notifications`

Mobile : `/manage/announcements`, `/messages`, `/messages/[id]`, `/messages/announcements`, `/messages/new`, `/notifications`

## Notes, devoirs, bulletins — `notes-bulletins.md`

Site : `/bulletins`, `/classes/[id]/grades`, `/evaluations`, `/homework`, `/homework/[id]`, `/notes`, `/students/[id]/bulletin`

Mobile : `/bulletin/[id]`, `/parent/homework`, `/pedagogy`, `/pedagogy/evaluations`, `/pedagogy/evaluations/[id]`, `/pedagogy/evaluations/new`, `/pedagogy/homework`, `/pedagogy/homework/[id]`, `/pedagogy/homework/new`

## Emploi du temps, calendrier, rendez-vous — `emploi-du-temps.md`

Site : `/appointments`, `/calendar`, `/schedule`

Mobile : `/classes/schedule`, `/manage/appointments`, `/parent/appointments`, `/parent/calendar`, `/parent/schedule`

## Cantine, transport, santé, discipline, sécurité — `vie-scolaire.md`

Site : `/canteen`, `/canteen/dishes`, `/canteen/reservations`, `/canteen/stats`, `/discipline`, `/health`, `/security`, `/transport`

Mobile : `/manage/canteen`, `/manage/discipline`, `/manage/health`, `/manage/security`, `/manage/transport`, `/parent/canteen`, `/parent/discipline`, `/parent/health`, `/parent/transport`

## Factures et paiements — `facturation-paiements.md`

Site : `/billing`, `/billing/[id]`, `/billing/subscription`, `/caisse`, `/caisse/closures`, `/caisse/closures/[id]`, `/depenses`, `/fournisseurs`, `/frais/affectation`, `/frais/affectation/new`, `/frais/impayes`, `/frais/types`, `/payments`, `/payments/[id]`

Mobile : `/manage/caisse`, `/manage/finance`, `/manage/unpaid`, `/parent/payments`

## Équipe et dossier personnel — `ressources-humaines.md`

Site : `/hr`, `/hr/employees/[userId]`, `/mon-dossier`

Mobile : `/manage/hr`, `/manage/my-file`

## Profil et compte — `profil.md`

Site : `/profile`

Mobile : `/profile`

## Paramètres de l’école — `parametres.md`

Site : `/grade-periods`, `/imports`, `/settings/activity`, `/settings/branding`, `/settings/establishment`, `/settings/grade-periods`, `/settings/subjects`

Mobile : `/manage/imports`, `/manage/settings`, `/manage/subjects`

## Console de Klasso et commerciaux — `console-klasso.md`

Site : `/admin`, `/admin/analytics`, `/admin/audit`, `/admin/demo`, `/admin/invite-tokens`, `/admin/tenants`, `/admin/tenants/[id]`, `/admin/tenants/new`, `/commercial`, `/commercial/agents`, `/commercial/new`

Mobile : `/commercial`, `/commercial/[id]`, `/commercial/new`

## Site public — `site-public.md`

Site : `/`, `/[...rest]`, `/legal/cookies`, `/legal/legal-notice`, `/legal/privacy`, `/legal/terms`
