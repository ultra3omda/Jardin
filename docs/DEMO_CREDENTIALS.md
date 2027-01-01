# Comptes de démonstration Klasso

Deux écoles inventées, ouvertes à tout le monde depuis la page de connexion : une école primaire et un
jardin d'enfants. Ce que chaque compte montre et comment remettre les écoles à neuf :
[`demo-scenarios.md`](demo-scenarios.md).

> **Données partagées, effacées chaque nuit : n'entrez aucune donnée réelle.** Tous les visiteurs
> ouvrent les mêmes comptes : chacun lit ce que les autres y ont écrit depuis la nuit précédente.
> Ces écoles n'acceptent aucun fichier : ni photo, ni PDF, ni logo.

## Ouvrir la démonstration

Aucun mot de passe n'est demandé :

- **site** : `/login`, bloc « Comptes de démonstration » : choisir l'école, puis le rôle ;
- **téléphone** : les comptes de l'école choisie, sous le formulaire de connexion ;
- **API** : `POST /api/auth/demo-login` avec `{ "persona": "admin-primary" }`.

| École | Rôle | `persona` | Adresse | Personne |
|---|---|---|---|---|
| Démo École Pilote (`demo-ecole`) | Direction | `admin-primary` | `admin@demo-ecole.klasso.tn` | Hatem Bouzid |
| | Enseignant | `teacher-primary` | `prof@demo-ecole.klasso.tn` | Sami Hadj |
| | Parent | `parent-primary` | `parent@demo-ecole.klasso.tn` | Salma Ben Ali |
| | Personnel | `staff` | `staff@demo-ecole.klasso.tn` | Omar Mansour |
| Démo Jardin Les Pétales (`demo-maternelle`) | Direction | `admin-kindergarten` | `admin@demo-maternelle.klasso.tn` | Yasmine Trabelsi |
| | Animateur | `teacher-kindergarten` | `anim@demo-maternelle.klasso.tn` | Leila Marzouki |
| | Parent | `parent-kindergarten` | `parent@demo-maternelle.klasso.tn` | Fatma Zouari |
| | Personnel | `staff-kindergarten` | `staff@demo-maternelle.klasso.tn` | Nour Hamdi |

`DEMO_ACCOUNTS_ENABLED=false` dans l'environnement de l'API ferme la démonstration.

## Les autres comptes

Le reste de l'équipe et les familles ont aussi un compte, sans bouton :

- `demo-ecole` : `prof.math@` (Nabil Gharbi, CE1-B), `prof.fr@` (Rim Cherif, CE2-A), `prof.ar@` (Mouna
  Ayadi), `prof.sci@` (Hédi Brahmi), `infirmerie@` (Ahlem Rezgui) ;
- `demo-maternelle` : `educ@` (Rahma Dhaoui, Grande Section). Zohra Ben Amor, en cuisine, est
  employée **sans accès à Klasso** : elle n'a ni adresse ni mot de passe ;
- les familles : `parent.<nom>@` pour la mère, `papa.<nom>@` pour le père quand il a un compte.

Toutes ces personnes sont inventées, comme leurs adresses et leurs numéros (`+216 00…` : aucun numéro
tunisien ne commence ainsi). Rien ne part d'une école de démonstration : ni e-mail, ni SMS, ni
notification sur un téléphone.

## Mot de passe

Il ne sert qu'à se connecter avec une **adresse**, par exemple pour essayer le formulaire de connexion
ou un compte sans bouton. Tous les comptes de démonstration ont le même :

- `DEMO_PASSWORD` (12 caractères au moins) le choisit. Sur le serveur, il se met dans
  `/mnt/klasso/<env>/app.env` et prend effet à la remise à neuf suivante ;
- sans lui, chaque remise à neuf en tire un au hasard et le jette : seuls les boutons ouvrent les
  comptes.

Il ne s'écrit ni dans ce dépôt, qui est public, ni dans la sortie des scripts.

## Ce qui n'est pas une démonstration

- **Super-admin** (`support@klasso.tn`) : un vrai compte. Le seed le crée s'il manque, avec un mot de
  passe au hasard que personne ne connaît, et ne touche pas à un compte existant. Son mot de passe se
  définit avec le workflow « Reset super-admin password ».
- **Commercial** (`commercial@klasso.tn`), avec ses prospects et un contrat inventés : écrits seulement
  quand le seed reçoit `SEED_DEMO_CONTENT=true`, jamais en production. La tâche `purge-demo-fixtures`
  retire ceux qu'un ancien seed y aurait laissés.
