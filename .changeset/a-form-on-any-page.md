---
'create-rawasi': minor
---

A page of the starter's site can carry a campaign from its first line to the request that comes of it.

- **Five sections more:** the page's opening (a title, two buttons, a few figures, a picture), a gallery, customers' words, an offer (its price, the price before, its points and the days left, worked out on the visitor's day), and a request form.
- **The request form** asks for as much as is chosen (name and mobile, a message with them, every field), answers in place, and works without script. What it sends arrives in «رسائل الموقع» with the page it came from, and the list is filtered by page. A mobile may be from any country, with its code.
- **The API:** `POST /site/messages` takes `pageId`, `GET /cms/messages` filters by it and answers each message's `page`; one migration (`cms_message_page`).
- **Fixed:** a link to the English site followed by script opened it in Arabic (the page's data is asked for at another address: loaders now read `url`, not `request.url`); the header and footer stood a few pixels outside the sections' edges.

A project made before keeps its CMS as it is.
