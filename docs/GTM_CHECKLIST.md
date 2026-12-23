# Avant de facturer un premier client

> Ce qui est prêt, ce qui manque, et qui doit le faire. Mis à jour le 2026-12-23.
>
> ✅ fait · ⏳ prêt dans le code, à activer · ⛔ à faire · 👤 action du propriétaire (compte, contrat, décision)

## Bloquant

| Sujet                                                                                                | État  | Où                                                                                  |
| ---------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------- |
| Les e-mails de production partent d'une adresse du domaine (`EMAIL_FROM`)                            | ⛔ 👤 | [email-domain-setup.md](operations/email-domain-setup.md)                           |
| Identité de l'entreprise dans les pages légales (raison sociale, adresse, matricule fiscal, contact) | ⛔ 👤 | `apps/web/lib/legal/`                                                               |
| Pages légales et contrat de traitement des données relus par un juriste                              | ⛔ 👤 | `klasso.tn/fr/legal/…`                                                              |
| Copie des sauvegardes hors du serveur, clé conservée ailleurs                                        | ⏳ 👤 | [vps.md](deploy/vps.md), « Copie hors du serveur »                                  |
| Alertes : une adresse qui les reçoit, et un contrôle extérieur                                       | ⏳ 👤 | [monitoring.md](operations/monitoring.md)                                           |
| Identifiants ClicToPay de production, adresse de retour enregistrée, un vrai paiement d'essai        | ⛔ 👤 | [clictopay-production-activation.md](operations/clictopay-production-activation.md) |
| Conditions de TVA, de remboursement et de résiliation arrêtées                                       | ⛔ 👤 | conditions générales                                                                |

## Sécurité et données

| Sujet                                                                                    | État  |
| ---------------------------------------------------------------------------------------- | ----- |
| Séparation des établissements, testée à chaque modification                              | ✅    |
| Limites de débit, blocage après échecs répétés, journaux sans données personnelles       | ✅    |
| Export des données d'un compte                                                           | ✅    |
| Restauration d'une sauvegarde essayée chaque mois                                        | ✅    |
| Photos d'enfants dans un espace privé (aujourd'hui : adresses publiques, non devinables) | ⛔ 👤 |
| Politiques PostgreSQL (RLS) actives en production                                        | ⏳ 👤 |

## Produit et support

| Sujet                                                  | État  | Où                                                            |
| ------------------------------------------------------ | ----- | ------------------------------------------------------------- |
| Prix de la vitrine identiques à ceux de la facturation | ✅    |                                                               |
| Boîte `support@klasso.tn` relevée par quelqu'un        | ⛔ 👤 | [email-domain-setup.md](operations/email-domain-setup.md)     |
| Applications publiées sur l'App Store et Google Play   | ⛔ 👤 | [STORE_SUBMISSION.md](../apps/mobile/STORE_SUBMISSION.md)     |
| Adresse par école (`<école>.klasso.tn`)                | ⏳    | [subdomain-activation.md](operations/subdomain-activation.md) |

## Ordre conseillé

1. `EMAIL_FROM`, alertes et copie distante des sauvegardes : une heure à elles trois.
2. Juriste et banque : les délais sont longs, commencer tôt.
3. Une à trois écoles pilotes, gratuitement, avant d'ouvrir la facturation.
