---
'@rawasi/server': minor
---

Which visitor a site's own server calls for: `visitorHeaders(request, key)` on the site and `visitorOf(req, key)` in the API, with a key the two servers share, so a rate limit counts each visitor instead of the whole site, and an address kept as evidence is the visitor's. Without the key the headers are ignored: nobody names another address for themselves. `namedVisitor` answers null when the site named no one.
