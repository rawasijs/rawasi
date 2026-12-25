---
'create-rawasi': minor
'@rawasi/make': patch
---

A new feature, `follow-ups` (it needs `accounts`; `rawasi add follow-ups` in a project made with this version): who goes back to each request, on which day, and what was said, so that none is forgotten.

- **«المتابعات»:** opens on what waits today, the late first, with WhatsApp, a call and an email beside each name, and «تمت» in the row with an undo. What is coming, what has no day yet and what is done are a press away; everyone's, one's own, nobody's or one person's. A name is found in either language, and a mobile.
- **On the message's own page:** who it belongs to and the day to go back to it (today, tomorrow, next Sunday, in a week, or any day), each saved as it is pressed; under it the team's notes, and each decision with who made it.
- **Nobody has to remember:** whoever a message is given to is told by email and in the app, every morning at 7:20 each person is told how many wait for them, and the home page shows theirs.
- **A project's own bookings and quotations** are followed with one call after their commit (`followUps.opened('bookings', booking.id)`), an entry that says whose they are, and two components on their page.
- **The API:** `/follow-ups`; two migrations (`follow_ups`, and `cms_messages_follow_ups` with the site's content) and one permissions' resource (`follow-ups`: `view`, `update`). `pnpm db:demo` adds a customer service role and shares the messages out among its people.

In every project:

- **A list may open on its states, each with its count** (`tiles`, above the search), a picker may have the choices most made beside it (`quick`), and rows of different kinds may each open a page of their own.
- **What one press in a row does can be taken back:** `toast(message, undo)`. The short messages show in the middle of the screen, off the menu.
- **`ContactLinks`:** WhatsApp, a call and an email to a person, the same in a row and on a page.
- **What happened with a record since** has its place on its page (`story`), read last on a phone.
