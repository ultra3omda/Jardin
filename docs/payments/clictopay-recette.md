# ClicToPay — Mise en recette (étapes opérateur)

> Le **code** d'intégration (PR-5/PR-6) est livré et testé via `MockGateway`. Le branchement réel
> ClicToPay dépend d'éléments fournis par la banque (Monétique Tunisie) — étapes ci-dessous.
> D'ici là, le paiement en ligne est **fermé** : `POST /api/payments/checkout` répond
> 503 `PAYMENTS_NOT_CONFIGURED` et n'écrit rien.

## 1. Pré-requis banque (hors code)
- Obtenir les **credentials de test** marchand : `userName` / `password`.
- Faire **activer le compte marchand** sur l'environnement de test.
- (Pour l'auto-renouvellement futur) demander l'activation des **bindings** (tokenisation).
- Récupérer les **cartes de test** ClicToPay + le cahier de recette.
- Contacts : voir `docs/payments/clictopay-integration.md` §10.

## 2. Configuration (variables d'env API)
```
CLICTOPAY_BASE_URL="https://test.clictopay.com/rest"
CLICTOPAY_USER="<merchant test user>"
CLICTOPAY_PWD="<merchant test password>"
```
> Il faut **les trois**. Dès qu'elles sont définies, l'API sélectionne `ClicToPayGateway`. S'il en
> manque une, elle démarre, le dit dans ses journaux et refuse les paiements. Aucun redéploiement de
> code nécessaire — juste les variables.

**Sans la banque** (tests, préprod) : `ALLOW_MOCK_PAYMENTS=true` fait comme si chaque paiement
réussissait. À ne **jamais** mettre en production : n'importe quelle direction aurait un abonnement
que personne n'a payé. Ces paiements portent un `gatewayOrderId` qui commence par `mock_` et ne
comptent pas dans les revenus de la plateforme. Pour savoir s'il en existe en production, du temps où
l'API se rabattait seule sur `MockGateway` :

```sql
SELECT "tenantId", "orderNumber", amount, "paidAt"
FROM payment_transactions
WHERE status = 'PAID' AND "gatewayOrderId" LIKE 'mock\_%';
```

## 3. URL de callback (portail marchand)
Configurer la notification serveur-à-serveur vers :
```
https://<API_HOST>/api/payments/callback
```
- L'API **re-vérifie** via `getOrderStatus.do` (le callback n'est pas une preuve), puis répond **200**.
  Si elle n'a pas pu vérifier, elle répond 503 : ClicToPay rappelle alors (6 fois, de 10 à 60 min).
- Le navigateur revient sur `/billing/subscription?order=…`, qui fait la même vérification et dit le résultat.
- Idempotent sur `orderNumber`. Whitelister l'IP source ClicToPay si possible (pare-feu).

## 4. Pages de paiement hébergées (design/ops)
ClicToPay héberge des pages HTML brandées par marchand (ZIP XHTML par locale, cf.
`docs/payments/clictopay-integration.md` §8). À préparer + uploader via le portail marchand.
**Tâche design/ops distincte**, non bloquante pour le flux API.

## 5. Recette (cahier de tests banque)
1. Paiement **OK** → `getOrderStatus` = 2 → transaction `PAID` + abonnement `ACTIVE` (écrits ensemble).
2. Paiement **KO** (refus) → transaction `FAILED` ; l'abonnement en cours, s'il y en a un, ne change pas.
3. **Annulation** (`reverse.do`) le jour même.
4. **Remboursement** (`refund.do`) après compensation. ⚠️ Un remboursement ou une annulation faits à la
   banque ne sont **pas** reportés dans Klasso : la transaction reste `PAID`.
5. Vérifier la réconciliation `orderId ↔ orderNumber ↔ statut`.

## 6. Bascule production
- Remplacer `CLICTOPAY_BASE_URL` par l'URL prod fournie par la banque + credentials prod.
- Tester avec une carte réelle ; vérifier annulation/remboursement ; informer la banque du go-live.
