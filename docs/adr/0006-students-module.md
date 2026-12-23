# ADR 0006 — Module Élèves (V2)

**Date** : 2026-05-25
**Statut** : Accepté
**Auteurs** : équipe Klasso

## Contexte

V1.8 a livré la capacité super-admin de provisionner un tenant + admin invite end-to-end. V2 inaugure les modules métier en commençant par l'**entité racine** : l'élève. Toutes les vagues V3-V8 (Parents, Enseignants, Évaluations, Facturation, Cantine/Transport, Santé) dépendent du modèle `Student`.

## Décisions

### D1 — Profondeur des champs : "Complet" (~15 champs)

Choix entre "Minimal" (6 champs) et "Complet" (15 champs incluant nationalité, langue, médical light, photo, adresse). User a tranché "Complet" → +1j effort vs Minimal.

Justification : éviter le remaniement de schema dans 1 mois quand le besoin parents/enseignants pour avoir les contacts urgents apparaîtra.

### D2 — Plateformes : Web full CRUD + Mobile read-only

Web : pages liste / création sectionnée / édition / détail / bulk-import.
Mobile : liste FlatList + détail sectionné read-only seulement. Write mobile reportée V3 (corollaire du module Parents).

Justification : éviter de construire 2 formulaires complexes en parallèle avant que la relation `Parent ↔ Student` (V3) ne soit fixée.

### D3 — RBAC : "Standard métier" (5 rôles × 7 actions)

- `SCHOOL_ADMIN` : full CRUD + bulk-import + photo upload
- `TEACHER` : read all (scoped au tenant), sans les données de la famille — voir R2
- `PARENT` : read own children only (scoped par lien `ParentStudent` — voir R1)
- `STAFF` : read all (scoped au tenant)
- `SUPER_ADMIN` : pas de cross-tenant ici (utilise `/admin/tenants`)

Implémentation : `@Roles()` decorator (NestJS) côté controller + service-side scoping pour `PARENT` (filtré par lien). **JAMAIS** de scoping client-side.

### D4 — Bulk CSV import

Endpoint `POST /students/bulk-import` avec `dryRun` mode (preview erreurs sans insertion). Critique pour onboarding des écoles avec >50 élèves existants. Limite 1000 lignes / 5 MB par upload. Atomicité forte : 1 erreur sur n'importe quelle ligne ⇒ 0 insert (transaction Prisma).

Stack : `csv-parse` (sync, ~50 KB gzipped) + `zod` row-schema (~12 KB gzipped). Sous le threshold CLAUDE.md (100 KB / dep).

## Révision du 2026-12-23

### R1 — Un parent accède à un enfant par un lien, jamais par une adresse

`ParentStudent` est la seule clé. `parentEmail` est une donnée de contact : elle dit quel compte lier (`ParentLinksService`), à la création de l'élève, quand l'adresse change, ou quand le compte parent est créé ou rouvert plus tard. Retirer le lien retire l'accès partout, et efface de la fiche l'adresse du parent retiré. Chaque lien ouvert, modifié ou retiré est tracé (`parent_link.*`).

### R2 — Ce que chacun lit d'un élève

|                                                | Direction, personnel | Parent de l'enfant | Enseignant de la classe | Autre enseignant |
| ---------------------------------------------- | -------------------- | ------------------ | ----------------------- | ---------------- |
| Liste : nom, classe, naissance, photo          | oui                  | oui (ses enfants)  | oui                     | oui              |
| Liste : adresse e-mail de contact              | oui                  | non                | non                     | non              |
| Fiche : adresse, contact, scolarité antérieure | oui                  | oui                | non                     | non              |
| Fiche : notes médicales                        | oui                  | oui                | oui                     | non              |

Une liste ne contient jamais de note médicale, d'adresse ni de scolarité antérieure, quel que soit le rôle. Un enseignant voit les notes médicales des élèves de ses classes parce qu'une allergie est une question de sécurité. Les clés non autorisées sont absentes de la réponse (`student-file.ts`).

### R3 — La classe d'un élève est `classId`

`classroom` est la copie du nom de la classe, écrite avec `classId` et mise à jour quand la classe est renommée ; elle ne sert jamais à choisir des élèves. Une classe donnée par son nom est cherchée dans l'année scolaire en cours seulement ; un nom inconnu est refusé (`CLASS_NOT_FOUND`) au lieu de laisser l'élève sans classe. L'effectif d'une classe est défini à un seul endroit : `rosterOf()` (`student-roster.ts`).

### R4 — Partir n'est pas être supprimé

`ALUMNI` (diplômé ou parti) sort des listes, des sélecteurs et des comptes, et redevient `ACTIVE` dès qu'une classe lui est donnée. Supprimer un élève l'archive : la direction consulte les archives (`GET /students?status=ARCHIVED`) et peut le rétablir (`POST /students/:id/restore`).

### R5 — L'import donne un verdict sur chaque ligne et ne fait qu'ajouter

`POST /students/bulk-import` lit un CSV (UTF-8 avec ou sans BOM, Windows-1252 ; virgule, point-virgule ou tabulation) ou un classeur Excel. Chaque ligne reçoit un verdict : `new`, `known` (même prénom, même nom, même date de naissance : déjà inscrit) ou `error`. Une classe inconnue est une erreur ; un parent sans compte n'en est pas une, il sera rattaché à l'ouverture de son compte (R1). L'import n'écrit rien tant qu'une ligne est en erreur, et ne modifie jamais un élève déjà inscrit : il ne le change pas de classe et ne lui rattache pas un parent, qui a pu être retiré volontairement.

## Alternatives rejetées

- **Entité `Class` relationnelle dès V2** : rejeté → `classroom: string` libre, V4 introduira `Class` quand le module Enseignants & Emplois du temps arrivera. Migration data V4 mappera les strings vers les nouvelles entités.

- **Relation `Parent` N-N avec `Student` dès V2** : rejeté → `parentEmail: string` est une simple référence textuelle. V3 introduira la table `Parent` + table de jointure `ParentStudent`. Script migration `migrate-parent-emails-to-relations.ts` matchera les `student.parentEmail` aux nouveaux `User(role=PARENT)`.

- **Médical strict / PHI fort dès V2** : rejeté → `medicalNotes` est un free text optionnel avec warning RGPD UI (bandeau ambre). V8 (Module Santé) introduira allergies structurées, traitements, urgences avec PHI fort + chiffrement at-rest.

- **Mobile write CRUD dès V2** : rejeté → réduit la surface mobile à read-only pour rester simple et focus sur l'UX parent (qui dominera la consommation mobile en V3).

## Conséquences

### Positives

- Onboarding écoles facile : CSV bulk = 100 élèves en 1 clic + preview dry-run.
- Réutilisation totale du pattern R2 V1.6 pour photo upload (zéro nouveau service infra).
- Test d'isolation R10 étendu (4 tests Student dans `multi-tenant-isolation.e2e-spec.ts`) → confiance multi-tenant.
- Premier module métier livré clé en main pour démos commerciales TN/MENA.

### Négatives / migration future

- **`parentEmail: string`** : à migrer V3 quand `Parent` devient une entité relationnelle.
- **`classroom: string`** : à migrer V4 quand `Class` devient relationnel avec emploi du temps.
- **`medicalNotes` PHI light** : à reclassifier V8 avec champs structurés + chiffrement at-rest.

### Effort

- Initial roadmap : 3j
- Réel : ~6j (scope étendu : Complet vs Minimal + bulk import + photo + mobile)

## Références

- Spec : `docs/superpowers/specs/2026-05-25-v2-eleves-module-design.md`
- Plan : `docs/superpowers/plans/2026-05-25-v2-eleves-module.md`
- Pattern R2 réutilisé : `apps/api/src/tenant-brand/tenant-brand.service.ts` (V1.6)
- Isolation infra : `apps/api/src/common/prisma/tenant.extension.ts` (V1 phase D, étendue V2 phase A)
- Lock décision : D24 dans `docs/roadmap.md`
