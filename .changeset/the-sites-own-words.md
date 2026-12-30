---
'create-rawasi': minor
---

The words the site says by itself, changed from the admin.

- «كلمات الموقع» (`cms-words`): every word of `packages/strings/src/site.ts` in both languages, but those that have a place of their own already (the ready pages' titles, the WhatsApp button, the closed sign, the consent bar). An empty field keeps the site's own word, and one that puts something in (`{{name}}`) keeps it.
- Only what was changed is kept (`cms_settings.words`, `GET` and `PATCH /cms/words`), and `GET /site` answers it in the visitor's language. The site reads it with `useStrings()`, or `stringsFor(locale, site)` in a loader.
- A migration gives `cms-words` to the staff roles that hold `cms-settings`.
