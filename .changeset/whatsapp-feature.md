---
'create-rawasi': minor
'@rawasi/make': patch
---

A new starter feature, `whatsapp` (needs organizations): each organization connects its own
WhatsApp Business number (checked with Meta, its token sealed), reads its customers' conversations
and replies from the web app, free text within the 24 hours and an approved template after them.
Meta's signed webhook keeps every message with the organization whose number it reached
(`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`). `create-rawasi --features …,whatsapp` and
`rawasi add whatsapp` know it.
