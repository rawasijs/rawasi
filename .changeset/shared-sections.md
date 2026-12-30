---
'create-rawasi': minor
---

A section kept once and shown on many pages.

- «الأقسام المشتركة» (`cms-shared-sections`): a section written once under a name, put on any page as a section of type `shared`, and changed everywhere by one save. In the page builder, «اجعله مشتركًا» makes one of a page's own section. The site's API puts it in its place, so nothing changes in how the site draws a page.
- What shows it is on its page, and it is not deleted meanwhile (`CMS_IN_USE`). Its links and files count as a page's do: `GET /cms/links/sources`, `/cms/links/broken` and `/cms/media/:id/uses` answer a new kind, `shared`.
- A migration gives `cms-shared-sections:view` to the staff roles that hold `cms-pages:view`, and changing them to those that hold `cms-pages:publish`, since a change is on the site at once.
