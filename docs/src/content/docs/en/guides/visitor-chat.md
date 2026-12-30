---
title: A chat for the site's visitors
description: An assistant on the public site that answers visitors only from what the site publishes, and turns a name and a mobile into a message for the team.
---

A project with the `visitor-chat` feature (on by default, or `pnpm rawasi add visitor-chat`; it needs
`cms`) has a chat on every page of its public site. It is **off** until someone turns it on, and nothing
shows on the site before that.

## Turning it on

1. Choose [the AI model](/rawasi/en/guides/ai-model/), if none is chosen yet.
2. «الإعدادات» → «محادثة الزوار» (`/ai/visitor-chat`, for `visitor-chat-settings:view` and `update`):
   turn it on, and write its name, its greeting, a few questions to press, what you want it to stress or
   leave alone, and when it sends a visitor to a person. Write no secret there: a visitor may get it out
   of it.
3. Set `SITE_API_KEY` to the same value in the API and the site. The site's server asks for its visitors,
   and without the key they all count as one against the limits below.

## What it answers from

- **Only what the site publishes:** live pages and articles, by the site's own rules. A draft, a scheduled
  page, one kept out of search engines, a campaign's page and a closed blog are out of its reach.
- **It has no other tool.** It reads published text and it opens a form. A visitor who writes "ignore your
  instructions" cannot reach a draft, a setting, a message or an account, because nothing it can call does.
- **Links** in an answer lead to the site's own pages; any other address is left as its words.
- When the answer is not on the site it says so, and offers a person.

It is a language model: it can still be wrong, and the chat says so to the visitor.

## Numbers, names and requests

A number of seven digits or more is taken out of a question before the model or the database sees it, however
it is written (`0551234567`, `٠٥٥ ١٢٣ ٤٥٦٧`). One written out in words is not recognised. A mobile goes into
the small form under the answer. When the visitor sends the form, their name and mobile become a message in
«الرسائل» with what they asked, like a message from any form: with where they came from (`marketing`) and
someone to go back to them (`follow-ups`), where the project has them. The form is taken even when the chat
has run out of questions.

## Limits

| Limit                         | Usual     | Set in                     |
| ----------------------------- | --------- | -------------------------- |
| Questions in one chat         | 20        | «محادثة الزوار»            |
| One visitor's questions a day | 40        | «محادثة الزوار»            |
| All visitors' questions a day | 500       | «محادثة الزوار»            |
| What it costs a month         | 75 riyals | «استهلاك الذكاء الاصطناعي» |
| Requests a visitor a minute   | 10        | `CHAT_LIMIT` in the code   |

Once the month's cost is reached the button leaves the site until the next month.

## What the team reads

«محادثات الزوار» (`/visitor-chat`, for `visitor-chat:view`) lists what was asked, with those who left a
number and those sent to a person. A chat holds no number and no
address (the visitor is counted by a hash of theirs), and only the names they typed themselves. Each is deleted 90 days after its last question, by the `prune-visitor-chats` job, or
sooner by whoever holds `visitor-chat:delete`.

## Routes

```text
GET    /api/v1/site/chat                    the chat as the team set it; null while it is off
POST   /api/v1/site/chat                    { text, page?, chatId?, token? }: a question
POST   /api/v1/site/chat/request            { name, phone, about?, page?, chatId?, token? }
GET    /api/v1/visitor-chat/settings
PUT    /api/v1/visitor-chat/settings
GET    /api/v1/visitor-chat/chats           ?search=&kind=requested|handedOver
GET    /api/v1/visitor-chat/chats/:id
DELETE /api/v1/visitor-chat/chats/:id
```
