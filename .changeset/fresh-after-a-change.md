---
'create-rawasi': patch
---

A record finished, changed or deleted while its list was still loading no longer comes back to the list. On a slow connection, the answer asked for before the change could arrive after it and stay for half a minute: the admin now asks again after every change, whatever was still on its way (`AppQueryClient`).
