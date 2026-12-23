# Runbook — Adresses `<école>.klasso.tn`

> **État : non activé.** Chaque école a son adresse sous la forme `klasso.tn/t/<slug>/login`, qui reste
> valable dans tous les cas. Ce document décrit ce que le code sait déjà faire et ce qu'il faudrait
> ajouter sur le serveur.

## Ce qui existe

| Élément                                                     | Rôle                                                                               |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `apps/web/middleware.ts`, `lib/tenant/subdomain-rewrite.ts` | sert `/t/<slug>/…` quand le visiteur arrive par `<slug>.klasso.tn`                 |
| `lib/tenant/build-tenant-url.ts`                            | écrit les liens sous la forme `<slug>.klasso.tn`                                   |
| `lib/tenant/subdomain-consistency.ts`                       | renvoie vers la bonne adresse un compte connecté sur celle d'une autre école       |
| `lib/auth/cookies.ts`                                       | partage la session entre les sous-domaines, seulement quand la fonction est active |

Deux réglages, lus à la **compilation** de l'image du site, vont toujours ensemble :
`ENABLE_SUBDOMAIN_RESOLVER` et `NEXT_PUBLIC_ENABLE_SUBDOMAIN`. Avec un seul des deux, les pages de
connexion répondent 404.

## Ce qu'il faudrait faire

1. **DNS** (OVH) : un enregistrement `A` `*.klasso.tn` vers le serveur. Les enregistrements existants,
   dont ceux de la messagerie, ne changent pas.
2. **Certificats** : Caddy ne peut pas obtenir de certificat générique par la méthode utilisée
   aujourd'hui (HTTP-01). La voie la plus simple est le certificat à la demande (`on_demand_tls`), un par
   école à sa première visite. Il exige une adresse de contrôle qui répond `200` **seulement** pour un
   slug existant : sans elle, n'importe qui pourrait épuiser le quota de certificats du domaine. Cette
   route n'existe pas encore dans l'API. Le réglage est global au Caddy de l'hôte, donc partagé avec les
   autres projets.
3. **Caddy** : un bloc `*.klasso.tn` vers le site, après ceux de `api`, `app`, `preprod` et `www`, qui
   gardent la priorité. Interdire ces noms comme slug d'école (`reserved-slugs.ts` le fait déjà).
4. **Site** : ajouter les deux réglages aux arguments de compilation de `deploy-vps.yml`.
5. Essayer d'abord sur la préprod, avec `*.preprod.klasso.tn`.

L'automatisation présente dans l'API (`ENABLE_TENANT_DOMAIN_AUTOMATION`) crée les domaines **chez
Vercel** : elle ne s'applique plus et doit rester éteinte.

## Contrôles

- [ ] `https://<école>.klasso.tn/login` affiche le logo et les couleurs de l'école, dans les quatre langues.
- [ ] Une adresse d'école inexistante n'obtient pas de certificat.
- [ ] Connecté à l'école A, ouvrir l'adresse de l'école B renvoie vers l'école A.
- [ ] `https://klasso.tn/t/<école>/login` fonctionne toujours.
- [ ] La messagerie `@klasso.tn` envoie et reçoit.

Retour en arrière : retirer les deux réglages et redéployer.
