# Runbook — Sauvegarde et restauration

> Quoi, où, combien on peut perdre, et par où commencer selon l'incident. Les commandes sont dans
> [`docs/deploy/vps.md`](../deploy/vps.md), sections « Sauvegardes » et « Restaurer ».

## Ce qui est sauvegardé

| Donnée                                       | Emplacement                | Sauvegarde                                                                  | Perte maximale  |
| -------------------------------------------- | -------------------------- | --------------------------------------------------------------------------- | --------------- |
| Base (élèves, notes, factures, messages…)    | PostgreSQL, sur le serveur | dump quotidien (7 jours) et hebdomadaire (4 dimanches), sur le même serveur | 24 heures       |
| La même, si `backup.env` est rempli          | bucket R2 privé dédié      | copie chiffrée de chaque dump, verrouillée 30 jours                         | 24 heures       |
| Fichiers (photos, logos, documents, exports) | Cloudflare R2              | **aucune** : un fichier supprimé ou remplacé est perdu                      | tout le fichier |
| Réglages du serveur (`.env`, clés)           | `/mnt/klasso`              | **aucune** : les recopier dans un gestionnaire de mots de passe             | —               |

R2 ne garde pas les versions précédentes d'un fichier. Pour protéger les photos et documents, il faut
une copie programmée vers un second bucket. Une règle de verrouillage sur le bucket principal n'est
**pas** la bonne solution : elle empêcherait aussi d'effacer les données d'une famille qui le demande.

## Que faire

| Incident                                   | Action                                                                                                                                          |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Données supprimées ou modifiées par erreur | Si le reste de la base est bon, reprendre seulement ce qui manque (`--keep`) ; sinon remettre en service le dump d'avant l'erreur (`--replace`) |
| Une seule école touchée                    | Ne pas remplacer la base : cela effacerait aussi le travail des autres. Restaurer à côté (`--keep`) et reprendre les lignes de l'école          |
| Base illisible ou disque abîmé             | Dernier dump local, sinon la copie distante                                                                                                     |
| Serveur perdu                              | « Serveur perdu » dans `vps.md` ; impossible sans copie distante **et** sans `backup.key`                                                       |
| Intrusion présumée                         | Changer les secrets ([deployment-secrets.md](deployment-secrets.md)), puis restaurer un dump d'avant l'intrusion                                |

## Vérifications

- **Chaque nuit** : la sauvegarde. Un échec, ou plus de 30 heures sans dump, déclenche une alerte.
- **Chaque mois** : `klasso-restore-check@prod.timer` restaure le dernier dump à côté de la base et
  compte ce qui est revenu. Un échec déclenche une alerte.
- **Chaque trimestre** : déchiffrer et restaurer la copie distante, avec la clé conservée **hors** du
  serveur. C'est le seul moyen de savoir que cette clé est la bonne.
