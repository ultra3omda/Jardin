# Guide d'utilisation Klasso

> Plateforme SaaS de gestion d'écoles et de jardins d'enfants (Tunisie). Ce guide couvre :
> la connexion aux démos, les rôles, et la gestion des établissements côté Klasso (super-admin).

---

## 1. Architecture en une image

Klasso est **un seul produit SaaS multi-tenant** :

- **Chaque établissement = un « tenant » isolé** (ses données ne sont jamais mélangées avec une autre école).
  - `demo-ecole` → une **école primaire** de démonstration.
  - `demo-maternelle` → un **jardin d'enfants** de démonstration.
- **Site** (`klasso.tn`) : tous les rôles, parents compris.
- **Application mobile** (Expo, iOS/Android) : **un seul binaire** dont l'interface s'adapte au **rôle** de la personne connectée.
  - Un **parent**, un **enseignant**, le **personnel** et la **direction** utilisent la **même app**, mais voient des écrans différents.
  - « 3 applications » = **3 expériences dans une seule app**, pas 3 téléchargements séparés.

> Donc : l'école primaire et le jardin d'enfants sont **2 tenants** du même Klasso. Chacun a sa
> direction, ses enseignants et ses parents, sur le **même** site web et la **même** app mobile —
> les données et le branding (logo, couleurs) étant propres à chaque établissement.

### Mettre Klasso sur un téléphone

En attendant les stores, la version web de l'application s'installe depuis le navigateur. Ouvrir
`https://app.klasso.tn`, puis :

- **Android (Chrome)** : menu ⋮ → *Ajouter à l'écran d'accueil* → *Installer* ;
- **iPhone (Safari)** : bouton *Partager* → *Sur l'écran d'accueil*.

Klasso a alors son icône et s'ouvre dans sa propre fenêtre. Les notifications sur l'écran du téléphone
demandent l'application des stores ; dans la version web, elles se lisent dans l'onglet **Notifs**.

---

## 2. Comptes de démonstration

Aucun mot de passe : les boutons de la page de connexion ouvrent chacun de ces comptes. Les deux écoles
sont partagées et remises à neuf chaque nuit : n'y entrez aucune donnée réelle. Elles n'acceptent ni photo,
ni PDF, ni logo. Pour se connecter avec une adresse, voir [`docs/DEMO_CREDENTIALS.md`](DEMO_CREDENTIALS.md).

### École primaire — `demo-ecole` (Démo École Pilote)
| Rôle | Email | Ce qu'il voit |
|---|---|---|
| **Direction** | `admin@demo-ecole.klasso.tn` | Tout l'établissement : élèves, classes (CP-A, CE1-B, CE2-A), enseignants, notes, présences, finances, ressources humaines, annonces. |
| **Enseignant** | `prof@demo-ecole.klasso.tn` | Ses classes, saisie de notes, présences, journal, messages. |
| **Parent** | `parent@demo-ecole.klasso.tn` | Uniquement **ses enfants** : bulletins, présences, cantine, transport, santé, factures, messages. |
| **Personnel** | `staff@demo-ecole.klasso.tn` | Cantine, transport, sécurité, infirmerie selon habilitation. |

### Jardin d'enfants — `demo-maternelle` (Démo Jardin Les Pétales)
| Rôle | Email | Ce qu'il voit |
|---|---|---|
| **Direction** | `admin@demo-maternelle.klasso.tn` | L'établissement : groupes (Petite/Grande Section), animateurs, enfants, journal quotidien, activités. |
| **Animateur (enseignant)** | `anim@demo-maternelle.klasso.tn` | Ses groupes, le journal quotidien, les activités. |
| **Parent** | `parent@demo-maternelle.klasso.tn` | Son enfant : journal quotidien, activités, cantine, santé, factures. |
| **Personnel** | `staff@demo-maternelle.klasso.tn` | Cantine, sécurité. |

### Plateforme Klasso (gestion des établissements)
| Rôle | Email | Ce qu'il fait |
|---|---|---|
| **Super-admin Klasso** | `support@klasso.tn` (un vrai compte, sans bouton) | Crée et administre les établissements clients, voit les statistiques plateforme (MRR, abonnements), l'audit, les demandes de démo. |

> Sur le téléphone aussi, l'adresse e-mail et le mot de passe suffisent : Klasso trouve l'établissement.
> « Saisir le code de l'établissement » (`demo-ecole`, par exemple) montre d'abord son nom et ses couleurs.

---

## 3. Gérer les établissements (rôle Klasso / super-admin)

Le **super-admin** (`support@klasso.tn`) gère le portefeuille de clients depuis `/admin` :

### Créer une nouvelle école / maternelle
1. **Écoles** → **Nouvelle école** (`/admin/tenants/new`).
2. Renseigner le **nom**, le **code de l'établissement** (proposé d'après le nom, ex. `ecole-carthage`), le **type** (école primaire, jardin d'enfants, les deux), la **langue** et, si l'école en a une, sa **couleur principale**.
3. Saisir l'**adresse e-mail du directeur** : il reçoit une **invitation**, choisit son mot de passe et ouvre l'établissement. Si l'e-mail ne part pas, la page donne le lien à lui transmettre.
4. La direction crée ensuite elle-même les comptes de son équipe et des parents : un par un, ou d'un coup avec **Importer des données**.

Résultat : un **nouvel établissement isolé**, à ses couleurs, accessible sur le même site
(`/t/<code>/login`) et dans la même app (« Saisir le code de l'établissement »). La direction retrouve ces
adresses, à donner aux familles, dans **Paramètres → Établissement**.

### Suivre l'activité plateforme
- **Tableau de bord** (`/admin`) : établissements, utilisateurs, demandes de démo en attente, **revenu** mensuel et annuel des abonnements.
- **Analytique** : croissance, répartition par type et par langue. **Invitations** : liens envoyés, à révoquer au besoin.
- **Journal d'audit** : ce que l'équipe Klasso et les écoles ont fait, sans les montants de la paie. **Demandes de démo** : prospects venus du site public.
- **Commerciaux** : ils inscrivent des écoles et enregistrent leurs contrats (**Organisations**), sans voir les données des écoles.

---

## 4. Ce que chaque rôle trouve dans le menu

Le menu ne montre que les pages du rôle et du type d'établissement. Un jardin d'enfants n'a ni notes, ni
bulletins, ni discipline, et parle d'**enfants**, de **groupes** et d'**animateurs**.

### Direction (SCHOOL_ADMIN)
- **Scolarité** : élèves, classes, inscriptions, emploi du temps, enseignants, parents, passage de classe.
- **Pédagogie** : notes, bulletins, évaluations, devoirs, journal quotidien, observations.
- **Vie scolaire** : absences et présences, discipline, cantine, transport, santé, activités, sécurité.
- **Finance** : facturation, frais, impayés, paiements, caisse, dépenses, fournisseurs, abonnement à Klasso.
- **Ressources humaines** : contrats, congés et paie.
  Sous les fiches de paie, le **simulateur de paie** calcule le net et le coût d'un salaire, sans rien enregistrer.
- **Communication** : messages, annonces, calendrier, rendez-vous.
- **Paramètres** : établissement (adresses à donner aux familles), matières, périodes, apparence, import de données, journal d'activité.

**De la rentrée au paiement** : un frais se crée dans *Types de frais*, puis s'affecte à une classe
ou à un niveau, avec ses échéances, dans *Frais attribués* : avant de confirmer, on décoche les élèves
qu'il ne concerne pas (la cantine ou le bus, par exemple). Retirer un frais déjà facturé annule aussi ses
factures : si elles contenaient d'autres frais, la page dit combien il reste à facturer. Si la famille en a
déjà payé une partie, le frais reste, et la fenêtre dit quelles factures annuler et à combien ramener le
montant pour ne rien demander de plus. Ce qui est en retard se lit dans
*Impayés* : on y fait les factures (une par élève et par date d'échéance), on relance la famille, on
encaisse. Après une relance, la page nomme les élèves dont les parents n'ont rien reçu : un parent à
rattacher, ou une adresse à corriger. Une facture hors frais se crée dans *Facturation* : elle ne règle
aucune échéance, et le formulaire prévient si l'élève choisi en a à facturer. Des espèces n'entrent dans la *Caisse du jour*,
ou n'en sortent, que si elle est ouverte, et si elles ont changé de main depuis le jour de son ouverture.
Seule la direction supprime une dépense ou annule un paiement : si la caisse a été clôturée entre-temps,
les espèces reviennent dans la caisse ouverte, ou en sortent. Pour archiver un élève qui doit encore
quelque chose, il faut dire ce que deviennent ses échéances à venir : si elles sont annulées, restaurer sa
fiche les remet à payer.

Un parent importé sans adresse e-mail ne reçoit rien de Klasso. La page **Parents** les montre à part
(« Sans adresse e-mail ») : une fois l'adresse saisie, un message part pour ouvrir le compte.

Quand un enseignant quitte l'école, ses cours restent à l'emploi du temps. La page **Classes** compte ceux
qui attendent quelqu'un d'autre (« cours à réattribuer ») : ouvrir la classe, puis choisir un enseignant pour
chacun.

### Enseignant
Ses classes et son emploi du temps, les **notes**, les **devoirs**, l'**appel**, le **journal quotidien**, les
**annonces** et les **messages**. **Mon dossier** montre son contrat, ses congés et ses fiches de paie, et
permet de demander un congé.

### Personnel
Les **élèves** et leurs classes, la **cantine**, le **transport**, la **santé**, la **sécurité**, les
**rendez-vous**, les **messages** et l'import de données, sur le site comme dans l'application. Il consulte
l'**appel**, que font la direction et les enseignants. Il a aussi son **dossier**.

### Parent
Ses enfants : **notes**, **bulletins**, **devoirs**, **absences**, **cantine**, **transport**, **santé**, ses
**factures** et leurs reçus en PDF, les **rendez-vous** et les **messages**. Il est prévenu dans l'application, par e-mail, par
notification sur le téléphone et par SMS. Tout se lit sur le site comme dans l'application.

### Tout le monde
**Profil** : changer de mot de passe, choisir la langue (français, arabe, anglais, espagnol), qui vaut aussi
pour les e-mails et les notifications, télécharger ses données ou supprimer son compte.

---

## 5. Réinitialiser / repeupler les démos

```bash
# Depuis la racine du monorepo
pnpm --filter @ecole-saas/api prisma:seed
```
Le seed remet les deux écoles dans l'état prévu, daté du jour : ce que les visiteurs y ont écrit disparaît,
aucune autre école n'est touchée. Sur le serveur, une minuterie le fait chaque nuit. Ce que montre chaque
compte : [`docs/demo-scenarios.md`](demo-scenarios.md).
