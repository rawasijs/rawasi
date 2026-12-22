---
'create-rawasi': patch
---

The starter issues tax invoices at the same moment. Issuing holds the seller's lock in a transaction, and read the seller and its ZATCA unit outside it, on a second connection: with about as many people issuing at once as the pool has connections, every one failed after five seconds. Now all it reads goes through the transaction (`units(sellerId, tx)`, `seller(sellerId, tx)`).

A project made before this makes the same change in `apps/api/src/modules/invoicing`: `zatca.ts` (`zatcaUnits` takes `tx`), `invoicing.repository.ts` (`seller` takes `tx`) and the two calls in `stamp()` of `tax-invoices.service.ts`.
