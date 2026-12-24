---
'create-rawasi': minor
---

The starter's CMS: the page editor takes the whole screen, links are picked by name, and the site's own pages and buttons are chosen in the admin.

- **The page editor** has one pane of tools (the sections, the chosen section's settings, the page's) and gives the site all the room left; «عرض كامل» gives it the whole window. The identity's page is the same. A page's frame is chosen (the site's, the logo only for an offer, none), a page is copied with a button, and the home page is marked and changed from the list.
- **Links** in sections, texts, menus, the header and footer and redirects are picked in one dialog: a page, a post or a category by its name, a part of the page, WhatsApp with a message, a call, an email, another address. A button that opens the site's WhatsApp, number or email follows the settings (`/whatsapp`, `/call`, `/email` on the site).
- **What leads where:** before a page is hidden or deleted, the admin says what leads to it; a file says where it is shown; «الظهور في البحث» lists the links that open nothing. Visitors get no menu link, header or footer button to a page not published yet.
- **«خيارات الموقع»:** the blog, search and contact pages opened or closed, with words of their own; the floating WhatsApp button; a «closed» sign (503) in place of the site.
- **«أكمل موقعك»** on the home page says what the site still lacks.
- **The API:** `GET /cms/links`, `/cms/links/target`, `/cms/links/sources`, `/cms/links/broken`, `GET /cms/media/{id}/uses`, `GET|PUT /cms/options`, `GET /cms/checklist`, `POST /cms/pages/{id}/duplicate`, `POST /cms/pages/{id}/home`; one migration (`cms_links`). The links of what was saved before it are known from its next save.
- **Fixed:** the menus' page went on saying it had unsaved changes after a save; the links under a footer link were not shown on the site; the cards of a list of posts had different widths; a section of the latest posts stood empty on a site with no post yet.

A project made before keeps its CMS as it is.
