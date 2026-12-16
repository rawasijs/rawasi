---
'@rawasi/make': patch
---

`make:page` reads the module's own list route (the shortest path ending in its name): a longer
route that ends with the same name, such as `/subscriptions/mine/invoices` for an `invoices`
module, no longer stands in for it.
