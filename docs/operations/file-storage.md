# Stockage des fichiers (Cloudflare R2)

Les photos, les logos et les documents ne sont pas sur le serveur : ils vont dans deux espaces
(_buckets_) de Cloudflare R2. Le navigateur ou le téléphone les y envoie **directement**, avec un lien
que l'API signe pour ce seul fichier. L'espace doit donc accepter ces envois : sans la règle décrite
plus bas, Cloudflare les refuse, et la personne lit que le réseau ne répond pas.

| Espace (variable de `app.env`)                 | Ce qu'il contient                                                   | Lecture                               |
| ---------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------- |
| Fichiers des écoles, `R2_TENANT_ASSETS_BUCKET` | Logos, photos des élèves et du journal, pièces jointes, calendriers | Publique, à l'adresse `R2_PUBLIC_URL` |
| Documents privés, `R2_BUCKET_NAME`             | Contrats signés avec les établissements                             | Par un lien signé, de courte durée    |

La préproduction a les siens : jamais les mêmes que la production.

## Les régler

1. **Créer les deux espaces** dans la console Cloudflare, page « R2 object storage ».
2. **Ouvrir la lecture du premier** : dans ses réglages, activer l'adresse publique et la recopier dans
   `R2_PUBLIC_URL`. Le second reste privé. L'adresse en `r2.dev` suffit pour essayer ; Cloudflare en
   limite le débit et demande un domaine à soi pour un vrai service.
3. **Créer un jeton** : « Manage API Tokens », droit **Object Read & Write**, limité à **ces deux
   espaces**. Un jeton limité à un seul des deux laisse l'autre fermé. Recopier l'identifiant et la clé
   dans `R2_ACCESS_KEY_ID` et `R2_SECRET_ACCESS_KEY`.
4. **Autoriser les envois**, sur **chacun** des deux espaces : réglages, « CORS policy », puis cette
   règle (en préproduction, avec `https://preprod.klasso.tn` et `https://app-preprod.klasso.tn`) :

   ```json
   [
     {
       "AllowedOrigins": ["https://klasso.tn", "https://www.klasso.tn", "https://app.klasso.tn"],
       "AllowedMethods": ["GET", "PUT"],
       "AllowedHeaders": ["Content-Type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

5. Si `app.env` a changé, recréer les conteneurs : [`deployment-secrets.md`](deployment-secrets.md).

## Vérifier

Sur le serveur :

```bash
sudo -u klasso-deploy /mnt/klasso/bin/maintenance.sh <env> check-storage < /dev/null
```

La tâche fait ce que ferait un navigateur : elle demande la permission pour chaque adresse de
`CORS_ORIGIN`, puis envoie un petit fichier avec un lien signé et le relit à son adresse publique. Elle
dit de chaque espace s'il est prêt, ou ce qu'il reste à régler, sans afficher ni clé ni nom d'espace. À
relancer après chaque changement de jeton, d'espace ou d'adresse du site. Le fichier est toujours le même
(`check-storage/essai.txt`) : il en reste un par espace.

## Ce que R2 ne fait pas

- **Aucune copie** : un fichier remplacé ou supprimé est perdu ([`backup-restore.md`](backup-restore.md)).
- **Une adresse publique ne se referme pas** : qui a reçu l'adresse d'une photo peut la relire tant que
  le fichier existe. Elle est longue et tirée au hasard, et n'apparaît que chez les personnes
  autorisées.
