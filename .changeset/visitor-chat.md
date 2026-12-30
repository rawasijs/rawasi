---
'create-rawasi': minor
'@rawasi/make': minor
---

A chat for the site's visitors: the new `visitor-chat` feature (`pnpm rawasi add visitor-chat`; it needs `cms`).

- **It answers from what the site publishes and nothing else**, with links to its pages, and is off until someone turns it on from «محادثة الزوار» in the settings. The model can read published text and open a form; a visitor's words cannot take it to a draft, a setting or a message.
- **A number written in a question never reaches the model or the kept chat.** A name and a mobile left in the chat become a message of the site, with where the visitor came from and who goes back to them, where the project has those features.
- **Limits** per chat, per visitor and for everyone a day, and 75 riyals a month to start with. Without the same `SITE_API_KEY` in the API and the site, all visitors count as one.
- What was asked is under «محادثات الزوار» for 90 days (`visitor-chat:view` and `delete`), its settings under `visitor-chat-settings:view` and `update`.
