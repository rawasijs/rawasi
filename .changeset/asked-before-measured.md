---
'create-rawasi': minor
---

The starter's site measures its visitors only once they agree. «القياس والخصوصية» in the settings has a line for each platform (Google Analytics, Tag Manager and Google Ads, Meta, Snapchat, TikTok, X, LinkedIn, Clarity): its code, or its whole snippet pasted and the code read out of it. The visitor is asked first, told, or neither, in the staff's words in both languages, with a link to the privacy policy and a way back at the foot of every page.

- **The platforms' tags** are one script of `@rawasi/marketing`'s, never run on a preview, in the studio or on a closed site. They are told of each page, a search, a press on WhatsApp or the phone and a message that arrived, each by its own name and number; `useTell` tells of what a project adds.
- **The API:** `GET|PUT /cms/tracking`; the public `/site` answers `tracking` (the codes were in `seo.analytics`); `POST /site/messages` answers the message's `id`. One migration (`cms_tracking`) moves the codes saved in the search settings.
- **On MariaDB,** the migrations give the settings already there their new lists' defaults: without that the records could not be read.

A project made before keeps its CMS as it is.
