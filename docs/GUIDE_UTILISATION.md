# Guide d'utilisation Klasso

> Plateforme SaaS de gestion d'écoles et de jardins d'enfants (Tunisie). Ce guide couvre :
> la connexion aux démos, les rôles, et la gestion des établissements côté Klasso (super-admin).

---

## 1. Architecture en une image

Klasso est **un seul produit SaaS multi-tenant** :

- **Chaque établissement = un « tenant » isolé** (ses données ne sont jamais mélangées avec une autre école).
  - `demo-ecole` → une **école primaire** de démonstration.
  - `demo-maternelle` → un **jardin d'enfants** de démonstration.
- **Application web** (back-office) : direction, enseignants, personnel.
- **Application mobile** (Expo, iOS/Android) : **un seul binaire** dont l'interface s'adapte au **rôle** de la personne connectée.
  - Un **parent**, un **enseignant** et la **direction** utilisent la **même app**, mais voient des écrans différents.
  - « 3 applications » = **3 expériences dans une seule app**, pas 3 téléchargements séparés.

> Donc : l'école primaire et le jardin d'enfants sont **2 tenants** du même Klasso. Chacun a sa
> direction, ses enseignants et ses parents, sur le **même** site web et la **même** app mobile —
> les données et le branding (logo, couleurs) étant propres à chaque établissement.

---

## 2. Comptes de démonstration

Aucun mot de passe : les boutons de la page de connexion ouvrent chacun de ces comptes. Les deux écoles
sont partagées et remises à neuf chaque nuit : n'y entrez aucune donnée réelle. Pour se connecter avec une
adresse, voir [`docs/DEMO_CREDENTIALS.md`](DEMO_CREDENTIALS.md).

### École primaire — `demo-ecole` (Démo École Pilote)
| Rôle | Email | Ce qu'il voit |
|---|---|---|
| **Direction** | `admin@demo-ecole.klasso.tn` | Tout l'établissement : élèves, classes (CP-A, CE1-B, CE2-A), enseignants, notes, présences, finances, RH, annonces. |
| **Enseignant** | `prof@demo-ecole.klasso.tn` | Ses classes, saisie de notes, présences, journal, messages. |
| **Parent** | `parent@demo-ecole.klasso.tn` | Uniquement **ses enfants** : bulletins, présences, cantine, transport, santé, factures, messages. |
| **Personnel** | `staff@demo-ecole.klasso.tn` | Cantine, transport, sécurité, infirmerie selon habilitation. |

### Jardin d'enfants — `demo-maternelle` (Démo Jardin Les Pétales)
| Rôle | Email | Ce qu'il voit |
|---|---|---|
| **Direction** | `admin@demo-maternelle.klasso.tn` | L'établissement : sections (Petite/Grande Section), animateurs, enfants, journal, activités. |
| **Animateur (enseignant)** | `anim@demo-maternelle.klasso.tn` | Ses sections, cahier de liaison, activités. |
| **Parent** | `parent@demo-maternelle.klasso.tn` | Son enfant : cahier de liaison, activités, cantine, santé, factures. |
| **Personnel** | `staff@demo-maternelle.klasso.tn` | Cantine, sécurité. |

### Plateforme Klasso (gestion des établissements)
| Rôle | Email | Ce qu'il fait |
|---|---|---|
| **Super-admin Klasso** | `support@klasso.tn` (un vrai compte, sans bouton) | Crée et administre les établissements clients, voit les statistiques plateforme (MRR, abonnements), l'audit, les demandes de démo. |

> Sur mobile, un écran « code école » permet de choisir l'établissement (`demo-ecole` ou
> `demo-maternelle`) avant de saisir email + mot de passe.

---

## 3. Gérer les établissements (rôle Klasso / super-admin)

Le **super-admin** (`support@klasso.tn`) gère le portefeuille de clients depuis `/admin` :

### Créer une nouvelle école / maternelle
1. `/admin/tenants` → **Créer un établissement**.
2. Renseigner : **nom**, **slug** (URL, ex. `ecole-carthage`), **type** (école / maternelle / mixte), **langue**, et le **branding** (couleur primaire, logo).
3. Saisir l'**email du directeur** : un compte direction est créé + un **lien d'invitation** envoyé par email (l'admin choisit son mot de passe à la première connexion).
4. (Optionnel) **Ajouter les premiers comptes** (enseignants / parents / personnel) via l'endpoint personas → invitations automatiques.

Résultat : un **nouvel établissement isolé**, brandé à ses couleurs, accessible sur le même web
(`/t/<slug>/login`) et la même app mobile (code école = `<slug>`).

### Suivre l'activité plateforme
- `/admin` : KPIs (établissements, utilisateurs, élèves, **MRR/ARR** réels issus des abonnements).
- `/admin/analytics` : croissance, répartition par type/langue, revenu.
- `/admin/audit` : journal d'audit. `/admin/demo` : demandes de démo entrantes.

---

## 4. Parcours type par rôle

### Direction (SCHOOL_ADMIN)
Tableau de bord → **Élèves** (CRUD, import CSV) · **Classes** (élèves + enseignant) ·
**Pédagogie** (évaluations, notes, bulletins) · **Présences** · **RH/Paie** (contrats, congés,
bulletins de paie) · **Finances** (référentiel de frais, affectations, impayés, factures, paiements,
caisse, dépenses, fournisseurs, abonnement Klasso) · **Communication** (annonces, messages) ·
**Opérations** (cantine, transport, santé, sécurité) · **Réglages** (branding, matières).

**De la rentrée au paiement** : un frais se crée dans *Référentiel de frais*, puis s'affecte à une classe
ou à un niveau, avec ses échéances, dans *Affectations de frais*. Ce qui est en retard se lit dans
*Impayés* : on y fait la facture, on relance la famille, on encaisse. Une facture hors frais se crée
dans *Facturation*. Un paiement en espèces n'entre dans la *Caisse du jour* que si elle est ouverte.

### Enseignant
Ses classes → saisir **notes** et **présences**, tenir le **journal**, publier des **annonces**,
échanger en **messagerie**.

### Parent
Ses enfants → consulter **bulletins**, **présences**, **cantine/transport/santé**, ses **factures** et
leurs reçus en PDF, recevoir les **annonces** et **notifications** (in-app, email, push, SMS), échanger
avec l'école.

---

## 5. Réinitialiser / repeupler les démos

```bash
# Depuis la racine du monorepo
pnpm --filter @ecole-saas/api prisma:seed
```
Le seed remet les deux écoles dans l'état prévu, daté du jour : ce que les visiteurs y ont écrit disparaît,
aucune autre école n'est touchée. Sur le serveur, une minuterie le fait chaque nuit. Ce que montre chaque
compte : [`docs/demo-scenarios.md`](demo-scenarios.md).
