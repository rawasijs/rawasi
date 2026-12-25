---
'create-rawasi': minor
---

A new feature, `marketing` (it needs `cms`; `rawasi add marketing` in a project made with this version): what adverts cost and what they bring, from the first press to the payment.

- **The campaigns' pages** («صفحات الحملات»): made from a template (a service, an offer, an event, registering interest, a QR code's page), edited in the page builder, copied for another audience. Each has a link for every place it is shared in and a QR code to print, and says how many came, asked and pressed WhatsApp, day by day and by where they came from.
- **Where each request came from:** a message of the site keeps its channel, campaign, advert and first page; «رسائل الموقع» shows them and filters by channel. The site counts visits by channel and campaign as numbers alone, with no cookie and nobody's address.
- **«نتائج التسويق»:** visits, contacts and requests by channel and campaign, beside the same days before. With what was spent written down («الإنفاق الإعلاني»), the cost of a request and what came back for each riyal.
- **The ad platforms** («ربط منصات الإعلان»): Meta, TikTok, Snapchat, Google Analytics and a signed webhook are told from the server, each in a job of its own, tried again while nobody answers, with a log that says why one did not arrive. They hear only of visitors who may be measured. A connection is tried with one event before it is used.
- **A project's own bookings and payments** join the report and the platforms with one call after their commit: `marketing.happened({ event: 'purchase', … })`.
- **The API:** `/marketing/report`, `/campaigns`, `/pages`, `/spends`, `/connections`, `/deliveries`, and the public `POST /site/marketing/visits` and `/contacts`; one migration (`marketing`), two permissions' resources (`marketing`, `marketing-spends`). `pnpm db:demo` adds two months of made-up campaigns, and three of the site's visits.

In every project:

- **A picker may take a new value:** `Combobox` and `SearchList` offer what was typed as their last row (`create`), and Enter waits for the answer to what is typed.
- **A page opened from another page goes back to it:** `useFromPage`, beside the way back to a list as it was left.
- **A whole number** may be typed or pasted with its thousands set apart (`36,642`), as ad platforms and Excel show it; it was refused.
