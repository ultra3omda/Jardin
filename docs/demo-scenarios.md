# Scénarios de démonstration

Ce qu'on peut montrer avec chaque compte de la démonstration, sur le site comme sur le téléphone, et
comment remettre les écoles à neuf. Les comptes : [`DEMO_CREDENTIALS.md`](DEMO_CREDENTIALS.md).

## Une école d'aujourd'hui

Rien n'est daté dans le code : tout se calcule à partir du jour où les écoles sont écrites, à l'heure de
Tunis. Un visiteur trouve donc, n'importe quel jour de l'année :

- l'année scolaire et le trimestre en cours, avec des notes derrière et des évaluations devant ;
- l'appel et le journal du jour, les menus de cette semaine et de la suivante ;
- des messages, des annonces et des notifications des derniers jours ;
- une échéance payée, une autre en retard pour quelques familles, une troisième à venir ;
- des rendez-vous pris et des créneaux libres dans les jours qui viennent.

Le dimanche et les jours fériés à date fixe ne sont pas des jours de classe. Pendant les vacances, l'école
de démonstration continue : un prospect qui l'ouvre en août ne trouve pas des pages vides.

| École | Classes | Enfants |
|---|---|---|
| **Démo École Pilote** (`demo-ecole`), primaire | CP-A, CE1-B, CE2-A | 44 |
| **Démo Jardin Les Pétales** (`demo-maternelle`), jardin d'enfants | Petite Section, Grande Section | 14 |

Le jardin d'enfants n'a que ce qu'un jardin d'enfants utilise : ni matières, ni notes, ni devoirs, ni
bulletins, ni discipline. Ses enfants ont de 3 à 5 ans et son emploi du temps suit les moments de la journée.

## École primaire

### Direction : Hatem Bouzid

- **Une affaire du début à la fin** : l'incident de Walid Riahi (Discipline), la conversation avec sa mère
  (Messages), puis le rendez-vous qu'elle vient de demander (Rendez-vous).
- **À répondre aujourd'hui** : le congé demandé par Sami Hadj (RH) et le rendez-vous demandé par Salma
  Ben Ali.
- **L'argent** : les impayés, un acompte versé en espèces, la caisse encore ouverte et une clôture où il
  manque 1,500 DT, expliquée.
- **L'année** : les bulletins, le calendrier, les menus, les fiches de paie des deux derniers mois.
- **Une famille sans adresse e-mail** : Saoussen Dridi. « Annonces » et « Parents » la signalent, et
  l'infirmerie demande de l'appeler quand on y enregistre le départ de son fils Aymen.

### Enseignant : Sami Hadj

Il a la classe de CP-A et enseigne le français au CP-A et au CE1-B : son tableau de bord ne compte que ces
deux classes, et il ne saisit de notes que là. Les finances lui sont fermées.

- **Saisir des notes** : la moitié du CP-A attend encore celle de la dernière dictée.
- **La journée** : l'appel, la chorale de 15 h 30, son emploi du temps.
- **Les devoirs** : ceux de la semaine, et qui a rendu les précédents.
- **Les familles** : la conversation avec Salma Ben Ali et le rendez-vous qu'il a confirmé.

### Parent : Salma Ben Ali

Elle a deux enfants, dans deux classes : Lina (CP-A) et Karim (CE2-A). Elle ne voit qu'eux.

- **La scolarité** : les notes, les bulletins, les devoirs de la semaine, les observations des enseignants.
- **La vie à l'école** : les repas réservés, l'allergie de Lina, l'asthme de Karim et son passage à
  l'infirmerie, la ligne de bus.
- **Les paiements** : une tranche en retard pour Lina, et la conversation où la direction accepte un
  règlement en deux fois.

### Personnel : Omar Mansour

Les visiteurs et les incidents de sécurité, la cantine, le transport, l'infirmerie. La caisse, les dépenses
et les fournisseurs ne sont pas dans son menu : les montrer depuis le compte de la direction. Les réservations du prochain jour d'école sont déjà là.

## Jardin d'enfants

### Direction : Yasmine Trabelsi

- **Rassurer une famille** : les pleurs du matin de Youssef, dans la conversation avec sa mère, puis le
  rendez-vous demandé.
- **À répondre aujourd'hui** : le congé demandé par Leila Marzouki et le rendez-vous demandé par Fatma
  Zouari.
- **Une famille sans adresse e-mail** : Dalila Nasri, la mère de Farah, comme Saoussen Dridi à l'école
  primaire.
- Les impayés, la caisse, l'équipe et les menus, comme à l'école primaire.

### Animateur : Leila Marzouki

Elle a la Petite Section, sept enfants.

- **Le journal du jour** : le repas, la sieste, l'humeur et l'atelier de chaque enfant.
- **Les activités** : le spectacle de marionnettes d'aujourd'hui, et le compte rendu de la visite à la ferme.
- **Les observations** : celles qu'elle partage avec la famille, et une note réservée à l'équipe.

### Parent : Fatma Zouari

Son fils Adam est en Petite Section.

- **Sa journée** : le journal, l'atelier, et une petite bosse au front, racontée à l'infirmerie comme dans
  les messages.
- **Ses progrès** : six observations, du langage à la motricité.
- La tranche de garde en retard, le rendez-vous confirmé avec Leila, le minibus.

### Personnel : Nour Hamdi

L'infirmerie, la cantine, la caisse, les visiteurs et le minibus.

## Ce qu'un visiteur ne peut pas faire

**Envoyer un fichier** : ni photo, ni PDF, ni logo. N'importe qui entre dans ces écoles et leurs fichiers
seraient publics : Klasso hébergerait ce que des inconnus y mettent. L'API refuse, l'écran le dit à côté du
champ, et le reste s'enregistre sans le fichier. Seuls les imports CSV et Excel marchent, puisque le fichier
est lu et n'est pas gardé. Pour montrer l'envoi d'une photo, ouvrir une vraie école.

## Remettre les écoles à neuf

Les visiteurs écrivent dans les écoles de démonstration, y changent et y effacent ce qu'ils veulent. Tout
revient à l'état prévu, daté du jour, en une fois : pendant la remise à neuf, ils voient l'ancienne école,
et si elle échoue l'ancienne reste en place. Les huit comptes gardent leur identifiant : un visiteur
connecté le reste.

**Chaque nuit à 3 h 30, heure de Tunis**, la minuterie `klasso-demo-reset@<env>.timer` lance la tâche
`reset-demo-tenants`. Elle réécrit les deux écoles et vide leurs dossiers du stockage. Elle s'active **une
fois par environnement**, après avoir installé les fichiers du serveur
([`docs/deploy/vps.md`](deploy/vps.md)) :

```bash
sudo systemctl enable --now klasso-demo-reset@prod.timer
systemctl list-timers 'klasso-demo-reset@*'            # prochaine échéance
journalctl -u klasso-demo-reset@prod.service -n 20     # résultat de la dernière nuit
```

Tant qu'elle n'est pas activée, l'avertissement « effacées chaque nuit » affiché aux visiteurs est faux.

| Besoin | Commande |
|---|---|
| Une école abîmée, sans attendre la nuit | workflow « Seed demo data » avec `refresh`, ou `sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh <env> reset-demo-tenants < /dev/null` |
| Une base neuve, ou de nouvelles offres d'abonnement | workflow « Seed demo data » : migrations, offres, super-admin s'il manque, écoles de démonstration |
| Une préprod repartie de zéro | le même workflow avec `reset` : il **efface toute la base** et n'existe pas en production |
| En local | `pnpm --filter=@ecole-saas/api prisma:seed`, après `docker compose up -d` et `pnpm --filter=@ecole-saas/api prisma:migrate:deploy` |

`SEED_NOW=2027-07-14` devant la commande locale montre les écoles un autre jour.

Là où Klasso n'a encore aucune offre d'abonnement, la tâche `reset-demo-tenants` écrit les écoles de
démonstration sans abonnement : elle lit les offres et n'en crée jamais. Le workflow « Seed demo data », lui,
**met les offres en vente**, en production aussi : ne l'y lancer qu'une fois les tarifs décidés.

**Aucune autre école n'est touchée.** Les deux adresses sont écrites dans le code, la tâche n'accepte aucun
nom, et ce qui efface refuse toute école dont l'identifiant et l'adresse ne sont pas ceux d'une école de
démonstration.

## Faire évoluer la démonstration

Le contenu est dans `apps/api/prisma/demo` : `primary` pour l'école primaire, `nursery` pour le jardin
d'enfants, `shared` pour ce qu'elles ont en commun. Quand une page est ajoutée au menu :

1. écrire ses lignes dans ce dossier, à partir du calendrier de `apps/api/prisma/demo/demo-clock.ts` ;
2. ajouter la page à `apps/api/test/support/demo-pages.ts`, ou à
   `apps/api/test/support/demo-classroom-pages.ts` pour une page de classe :
   `apps/api/test/demo-pages.e2e-spec.ts` l'ouvre avec les huit comptes, sur sept jours de l'année, et
   refuse une page vide ou périmée ;
3. si elle range des fichiers dans un nouveau dossier du stockage, le déclarer dans
   `apps/api/prisma/demo/school-files.ts`, sinon ils resteraient après la remise à neuf.

Trois listes restent vides exprès : l'historique des SMS, puisque rien ne part d'une école de
démonstration, l'historique des passages de classe et les photos des observations.
