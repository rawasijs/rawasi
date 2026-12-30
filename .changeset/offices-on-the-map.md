---
'create-rawasi': minor
---

The offices, or branches, on the site: up to ten in «إعدادات الموقع», each with its name in both languages and its place on Google Maps (the link the Maps app shares, or its «Embed a map» code), and its address and phone when wanted. They are listed with the contact details in the footer and on the contact page, and pressing one opens its place on the map. `PUT /cms/settings` takes `offices`, and leaves them as they are when they are not sent; `GET /site` gives them in the language asked.
