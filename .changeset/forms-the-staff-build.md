---
'@rawasi/cms': minor
'create-rawasi': minor
---

Forms the staff build, and sections that name a record.

- **Forms** («النماذج», `cms-forms`): questions of ten kinds in Arabic and English, put in order by dragging, with what the visitor reads once sent and who is emailed. A page's request form section shows one in place of the site's own three, and so may the contact page («خيارات الموقع»). The API checks each answer (`POST /site/forms/:id`), keeps them with the message under the words they were asked in, and filters messages by form. A form a page shows is not deleted (`CMS_IN_USE`).
- **`pick` fields** (`@rawasi/cms`): a section field that holds a record's id from the list its `from` names. `validateBlocks` checks its shape (`BLOCK_PICK_INVALID`), `picksOf(blocks, catalog)` gives each with its list and place. **`SectionFieldKind` and `BlockErrorCode` have a new member:** a `switch` or a `Record` over all of them needs its line.
- In a project made before: a message has `form` and `answers`, a public page has `forms`, the site's options have `contact.formId`. What was there works as it did; nobody holds `cms-forms` until a role is given it.
