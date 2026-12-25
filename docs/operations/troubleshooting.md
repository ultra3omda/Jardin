# Runbook — Dépannage production

> Symptômes fréquents et premiers réflexes. Journaux et alertes : [monitoring.md](monitoring.md).
> Données perdues : [backup-restore.md](backup-restore.md). Déploiement : tableau des codes et dépannage
> dans [`docs/deploy/vps.md`](../deploy/vps.md).

Sur le serveur, `C` désigne la commande suivante, lancée depuis `/mnt/klasso/prod` :

```bash
C="sudo -u klasso-deploy docker compose --project-name klasso-prod --env-file stack.env --env-file images.env"
$C ps
$C logs --since 15m api web postgres
```

## Le service ne répond pas

| Symptôme                                           | Vérifier d'abord                                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Rien ne répond, ni le site ni l'API**            | Le serveur répond-il (console OVH) ? Caddy : `systemctl status caddy`. Disque : `findmnt /mnt/klasso`         |
| **Après un redémarrage, PostgreSQL ne tourne pas** | `sudo systemctl start klasso-stack@prod.service`, puis `journalctl -u klasso-stack@prod.service`              |
| **`/health` répond `503`**                         | L'API tourne mais n'atteint pas la base : `$C ps postgres`, espace libre de `/mnt/klasso`                     |
| **L'API redémarre en boucle**                      | `$C logs api` : un réglage manquant ou vide dans `app.env` est nommé dès les premières lignes                 |
| **Erreur 502**                                     | Le conteneur est arrêté ou redémarre depuis plus de 30 secondes : `$C ps`                                     |
| **Le site mobile reste blanc**                     | Recharger la page. Sinon `ls -l /mnt/klasso/prod/mobile/` : `courant` doit pointer vers une version existante |
| **Une nouvelle version n'apparaît pas**            | Exécution `Deploy (VPS)` dans GitHub Actions, puis version en service : `cat /mnt/klasso/prod/images.env`     |

## Une fonction échoue

| Symptôme                                  | Vérifier d'abord                                                                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Personne n'arrive à se connecter**      | Heure du serveur (`timedatectl`), puis les événements `auth.login.*` du journal d'audit. Limite : 10 essais par minute et par adresse         |
| **Un compte précis est bloqué**           | `ACCOUNT_TEMPORARILY_LOCKED` : dix échecs en 15 minutes. Attendre, ou réinitialiser le mot de passe                                           |
| **Un mot de passe provisoire est refusé** | `GIVEN_PASSWORD_EXPIRED` : donné par l'école avant décembre 2026. La personne choisit le sien avec « Mot de passe oublié ? »                  |
| **Les e-mails n'arrivent pas**            | `EMAIL_FROM` défini et domaine vérifié ? voir [email-domain-setup.md](email-domain-setup.md). Puis la liste des envois dans la console Resend |
| **Photo, logo ou export refusé (`503`)**  | Variables `R2_*` de `app.env`, jeton encore valide chez Cloudflare                                                                            |
| **Une photo ne part pas, « connexion »**  | Le stockage refuse les envois du navigateur : tâche `check-storage`, voir [file-storage.md](file-storage.md)                                  |
| **« Rechargez la page » à l'envoi**       | Page ouverte avant la mise à jour qui annonce le poids des fichiers : la recharger suffit                                                     |
| **Paiement : `PLAN_NOT_FOUND`**           | Aucune formule d'abonnement en base. Une fois les tarifs décidés, `gh workflow run seed-demo.yml` les met en vente                            |
| **Paiement : `NO_STUDENTS_TO_BILL`**      | L'école n'a aucun élève actif : normal, la facturation est par élève                                                                          |
| **Paiement : `PAYMENTS_NOT_CONFIGURED`**  | Les variables `CLICTOPAY_*` de `app.env` : il faut les trois. Sans la banque, en préprod : `ALLOW_MOCK_PAYMENTS=true`                         |
| **Paiement qui reste `PENDING`**          | Adresse de retour enregistrée chez la banque ? voir [clictopay-production-activation.md](clictopay-production-activation.md)                  |
| **`<école>.klasso.tn` ne répond pas**     | Normal, non activé : utiliser `klasso.tn/t/<école>/login`                                                                                     |

## Données de démonstration

Comptes : [`docs/DEMO_CREDENTIALS.md`](../DEMO_CREDENTIALS.md). La connexion de démonstration ne répare que
le compte qu'elle ouvre. Le contenu des deux écoles est réécrit chaque nuit ; pour ne pas attendre, lancer
la tâche `reset-demo-tenants`, qui ne touche à aucune autre école
([`docs/demo-scenarios.md`](../demo-scenarios.md)).
