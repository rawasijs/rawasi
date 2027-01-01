# create-rawasi

## 0.38.0

### Minor Changes

- 77b14f8: Security fixes, and every dependency brought up to date. Please upgrade.
  
  **Fixed**
  
  - **`rawasi mcp`: `database_query` could do more than read.** With a superuser in `DATABASE_URL` (the project's own PostgreSQL and the Docker one), a read-only transaction still let a query run a program on the computer or read and write its files. It now runs as `rawasi_reader`, a login it makes that only reads the tables, and takes only statements that read. The same on MySQL and MariaDB.
  - **A small `.xlsx` could take the API down.** A file made to swell when unpacked, or with cells in Excel's last column, used gigabytes of memory. It is refused (`SHEET_TOO_LARGE`), and no empty cell is kept for the columns before a far one.
  - **Trials without end.** Cancelling and subscribing again gave a new trial every time. A subscriber has one; `subscribe(…, { trial: true })` gives another.
  - **A large invoice cleared by paying a small one.** Of two plan changes asked for at once, paying the smaller left the subscription active with the larger unpaid. It stays due, and the plan is not changed while an invoice is open (409 `SUBSCRIPTION_NOT_CHANGEABLE`).
  - **MCP tools:** a path parameter of `..` sent the call to another route than the one shown to the person who confirmed it. Refused.
  - **`@rawasi/server`:** 6to4, Teredo and site-local IPv6 addresses are private to `assertSafeUrl`; `SecretBox` opens a value with a whole tag only. **`@rawasi/whatsapp`:** `verifyWebhookSignature` refuses everything while the secret is empty.
  - **In the starter:** a webhook is sent to a new address only by someone who may see all it is told of; a second Yes to the assistant runs nothing again; an API key no longer ends its person's delegation; the words of a page's section shown between dates are out of the site's search and summaries (a page saved before keeps them until it is saved again); large files of the media library go out a piece at a time instead of whole from memory; the counts of visits and missing addresses are limited to 300 a minute for one address; the development database and Mailpit listen on 127.0.0.1 only; the app cannot be framed by another site, with or without `connections`.
  
  **Added**
  
  - **`safeFetch` in `@rawasi/server`**: `fetch` for an address a person gave. The address the connection opens is checked too, so a name that turns private after the check (DNS rebinding) gets nowhere. Webhooks, the AI model's address and conversions go through it (a `fetch` or `http` you pass is used as before).
  - **`addressKey`** counts an IPv6 by its /64: one line has more addresses than any limit. `RedisThrottlerStorage` takes a `fallback`, which counts while Redis is down.
  - **In the starter:** the web app's built page carries a Content-Security-Policy (`apps/web/content-policy.ts`: add there what you load from another address); the rate limits are counted in Redis when there is one, the same for every instance; Caddy says HTTPS only (HSTS), and no other site may frame the public site; the API's and the site's containers run with no capability; Dependabot proposes updates each week.
  
  **Upgrades**
  
  - BullMQ 6 in the starter, with `ioredis` beside it (BullMQ no longer brings its own). `@rawasi/nest-jobs` takes 5 or 6.
  - Nodemailer 11: an address it refuses fails for good, instead of being tried again as if the server were down.
  - NestJS 12.8, Expo 58.1.5, React Router 8.5.5, Vite 8.4.6 and the rest; pnpm 10.34, and GitHub's actions at their current versions. `pnpm audit` finds nothing, in this repository or a new project.

### Patch Changes

- b47c6b3: Dependabot leaves React Native's own packages (`@react-native/*`) to Expo, as it does React Native.
- db6fe94: The phone app's tests have a minute each before they are given up on: a busy CI machine passed the 20 seconds they had.
- Updated dependencies [77b14f8]
  - @rawasi/make@0.38.0

## 0.37.0

### Minor Changes

- 7a841dc: Signing in with a fingerprint, a face or the device's lock (passkeys), in the web app.
  
  - Each person adds their device under «حسابي» after their password, names and removes it there, and signs in from the sign-in page with nothing typed. The device checks who holds it, so it stands for the password and the two-step code. Up to 20 each.
  - They are bound to the web app's address (`APP_URL`): a page that looks like it gets nothing. Only the public half is kept. The phone app signs in with the password as before.
  - `POST /auth/passkeys/sign-in/options`, `POST /auth/passkeys/sign-in`, and a person's own under `/auth/passkeys`; two new tables, `passkeys` and `passkey_challenges`. New codes `PASSKEY_REFUSED` and `PASSKEY_LIMIT`.
- b299a97: Payment links are paid in more ways: HyperPay (mada, Visa and Mastercard), and split with Tabby and Tamara.
  
  - **HyperPay** is a gateway like the others, its card form on a page of the API's under a strict policy.
  - **Tabby and Tamara** are turned on beside the gateway, each by itself. The payer picks how to pay, and writes what the one they picked needs (Tabby: an address) for that payment alone.
  - `GET /payment-links/pay/:token` says the `ways` it may be paid and what each `needs`; the checkout takes the `way`. A client that sends none is paid the first way, as before. `DELETE /payment-links/settings?provider=` turns one off alone. No new table.
- a4f1ee1: More of the team's work in the phone app.
  
  - **Approvals:** what waits for me, deciding on it, and asking for something. **Payment links:** making one beside the customer, sending it by WhatsApp or any app, and whether it was paid. **The site's messages:** reading them and answering by WhatsApp, a call or an email. **WhatsApp:** the conversations and the replies within 24 hours. A notification of an approval or a payment opens it.
  - **Fixed:** after moving to another organization, a list seen before (the invoices, a generated module's) still showed the last organization's rows. Every list starts again now. In a project made before, take `forgetLists` from `apps/mobile/src/store/paged.ts` and call it in `organizationChanged()`.
- 7ce4c38: Webhooks: your other systems told of what happens, a new optional feature of the starter (`webhooks`; add it with `pnpm rawasi add webhooks`).
  
  - **In the settings,** the team writes a system's address and picks what it is told of. Each delivery is signed, tried again for 15 hours, and kept a month with how it was answered. A system that fails 20 times in a row is turned off, and whoever added it is told.
  - **What there is to be told of:** payment links paid and refunded, approvals decided, invoices issued, and every generated module's records: `make:module` writes it into new ones. A module of your own joins with `WEBHOOKS`' `kind` and `happened`. Ids and statuses go out, never a person's name, mobile or email.
  - `@rawasi/webhooks` ships its guidelines for AI coding tools, and `rawasi ai:install` writes a `rawasi-webhook` skill.
- 66033b6: The admin (`apps/web`) in English too: whoever wants it chooses it from the look menu or the sign-in page, on their own device. Its direction, dates, amounts, icons and the API's messages turn with it; what people wrote stays as it is. Arabic is still what it opens in, and the phone app is in Arabic.
  
  - The words are in `packages/strings/src/en.ts`, beside `ar.ts`: TypeScript and a test say when one is missing. They are fetched only by whoever reads English.
  - `make:page` writes a module's words in both files, the English from its fields' names. A project made before has the Arabic file alone, and `make:page` goes on as it did there.
- 5728a4b: A calendar of the site's content, under «الموقع»: what went out and what is scheduled, pages and posts, day by day in Riyadh's time (a list on a phone).
  
  Whoever may publish drags a scheduled entry, or a draft post, onto its day and confirms the hour. `GET /cms/calendar?from=&to=` gives the pages and posts its person may see. No new table.

### Patch Changes

- Updated dependencies [7ce4c38]
- Updated dependencies [66033b6]
  - @rawasi/make@0.37.0

## 0.36.0

### Minor Changes

- 6367d2e: The AI model is set in the admin, with what each feature cost this month in riyals and a limit for it.
  
  - **«نموذج الذكاء الاصطناعي»** (`ai-settings:view` and `update`): the provider, the model and its key, tried from the page; the key is sealed and never shown again. `AI_PROVIDER` and the rest of `AI_*` are used until one is chosen there.
  - **«استهلاك الذكاء الاصطناعي»** (`ai-usage:view` and `update`): the month's cost by feature and by day, and a limit for each feature and for the whole app. None is set until you write one. A model whose price is not known is counted at a dear one's and shown as an estimate until its price is written.
  - **`AiCalls`** (`modules/ai`) is how the API calls the model: `calls.ask('<feature>', …)`. New codes: `AI_DISABLED`, `AI_LIMIT_REACHED`. The assistant goes through it, and `AI_MONTHLY_TOKENS` holds for each organization as before.
  - **To do when upgrading:** `ai-model.ts` moved from `modules/assistant` to `modules/ai`, and a test that put its own model in `AI_MODEL`'s place puts a function that gives it in `MODEL_FROM`'s: `.overrideProvider(MODEL_FROM).useValue(() => model)`.
  - `@rawasi/ai`: `AnthropicModel` asks again without Claude's thinking when Claude no longer reads it (a conversation cut short, another day in `system`), and `OpenAiCompatibleModel` sends `max_completion_tokens` to OpenAI's own API, whose newer models refuse `max_tokens`.
  - `AI_BASE_URL` may be an address of the server's own network again (a local Ollama); one written in the admin never is.
- da5b713: Approvals: the new `approvals` feature (`pnpm rawasi add approvals`; it needs `accounts`).
  
  - **Kinds of requests** («طلب شراء», «إجازة») with their path, set in the web app with no code: who agrees at each step (people or roles), how many of them, and only over an amount.
  - **People ask and others decide** under «الموافقات», with what waits counted in the menu and on the home page, an email and a notification at each turn, and a reminder every morning. Someone away hands theirs to another for some days.
  - **Nobody approves their own request**, nor does a connected program approve any. A request with a step nobody could finish is refused as it is sent.
  - **A module's own record waits for a yes** with `@Inject(APPROVALS)`: `kind()` once, then `ask()`; the `rawasi-approval` skill says how.
  - Keys: `approvals:view`, `create`, `view-all` and `approval-types:*`. New organizations' members start with `approvals:create` beside what they could view.
- 495dbe4: Articles that write themselves: the new `articles` feature (`pnpm rawasi add articles`; it needs `cms`).
  
  - **On the days the team picks, or when asked**, the AI model writes a post from the site's pages they pick, a link (a feed or a page) or a list of topics. An idea is written of once. It writes nothing by itself until days are picked.
  - **The API checks each article**: figures nobody gave, sentences copied from the source, a post like another, forbidden words, links, length and search details. A person publishes it; in automatic mode only one that passed every check goes out by itself.
  - **An outside page's text is data to the model**, whose only tool hands an article over; links that are not to the site's own pages are taken out. A wrong fact in a source is not caught: use sources you trust.
  - 75 riyals a month to start with, and 15 articles asked for a day at most. Permissions `cms-articles:view`, `update` and `write`; publishing one needs `cms-posts:publish`.
- 3030723: Backups that are really tried, and a word when something breaks.
  
  - **Backups** (`deploy/`): every night the database (PostgreSQL, MySQL or MariaDB) and the uploaded files, the last 7 days and 4 weeks kept, and once a week one is restored into a database of its own to know that it works. `pnpm prod:backup`, `pnpm prod:backups` and `pnpm prod:restore <name>`. With `BACKUP_S3_*` in `deploy/.env`, each goes to any S3 too, encrypted with `BACKUP_PASSWORD` (`pnpm prod:init` makes one; a project made before adds it by hand).
  - **Problems** (`modules/problems`, `/platform/problems`, `problems:view` and `update`): unexpected errors of the API, jobs that failed for good, pages of the web app that broke, backups that failed or are late, a disk nearly full. Each is kept once with how often it was met and nothing of what the person sent; the staff are told by email and in the app once, and again when it comes back after «resolved».
  - `setupApp`'s (and `AllExceptionsFilter`'s) `onError` hears of every answer of 500 and above, with the route as declared; a `JobRun` has its `cause`.
  - The notifications a person may turn off offer the staff's own only to those who are sent them.
  - `deploy/Caddyfile.one-domain` no longer keeps the starter's markers in a project.
- e92925a: Claude, ChatGPT, Gemini and a company's other systems work in the app, each as the person who let it in: a new optional feature, `connections` (needs `accounts`), on in a new project and added to one with `pnpm rawasi add connections`.
  
  - **An MCP server** at `/api/v1/mcp` over the API's own routes: any route that names its permission is a tool, a generated module's too. Programs sign in by OAuth 2.1 (discovery, dynamic registration, PKCE, rotating tokens), and a page asks the person what to allow: read only, read and write, everything that can be given, or one by one.
  - **API keys** for other systems, shown once, with a page that documents every route a key opens and the same as an OpenAPI file.
  - **Never past the person:** a program does what they ticked and may still do today, never a people-only permission. Stopping the account, or leaving the organization, stops it at once. With organizations a program works in the one it was made in; the staff's have `/platform/connections`.
  - **What each program asked for** (the route, the record, the outcome; never the contents) is kept 90 days, and the activity log names the program beside the person (`via`). Filtering the log by a person shows what their programs did too.
  - New keys: `connections:*` and `platform-connections:*`, for people only. An organization's owners hold theirs at once.
  
  **In a project you host behind a proxy of your own,** send `/.well-known/oauth-*` to the API beside `/api` (`deploy/Caddyfile` does). `API_URL` is the address programs connect to when the API is on a domain of its own; empty, it is the web app's.
  
  The guide: «Claude, ChatGPT, Gemini and your other systems».
- 3f3812b: `pnpm db:texts`: correct the words of a site already running.
  
  - `apps/api/prisma/content/changes.json` holds sets of changes: a page or a post, the words it says, and those to put in their place. The command tells what it would change; `--save` changes it, only where a page still says the old words, so what was edited in the admin stays, and each page is kept as it was in its history.
  - A set with `waits` is made only by its key, `--set <key>`. The starter comes with one example that waits.
- 6dffddc: The site's footer shows a place on Google Maps, pictures and licences, and the media library takes SVG files safely.
  
  - `cleanSvg` and `isSvg` (`@rawasi/server`): an SVG written again with only what draws, so no script, event, link or outside address is left in it; a file no browser reads is refused (`SvgUnreadableError`). The media library stores what it returns (`SVG_UNREADABLE` otherwise).
  - `mapAddressIn`, `isMapAddress`, `mapOf`, `drawnAt` and `mapIn` (`@rawasi/cms`): a place from a share link or the code of «Embed a map», its link and the map to draw.
  - The footer's builder has three more items: a map (a short link is followed once, never to a private address), pictures each with its link, and licences with their number, mark and where a visitor checks them. A file the footer shows is not deleted.
- d82d7b6: Forms the staff build, and sections that name a record.
  
  - **Forms** («النماذج», `cms-forms`): questions of ten kinds in Arabic and English, put in order by dragging, with what the visitor reads once sent and who is emailed. A page's request form section shows one in place of the site's own three, and so may the contact page («خيارات الموقع»). The API checks each answer (`POST /site/forms/:id`), keeps them with the message under the words they were asked in, and filters messages by form. A form a page shows is not deleted (`CMS_IN_USE`).
  - **`pick` fields** (`@rawasi/cms`): a section field that holds a record's id from the list its `from` names. `validateBlocks` checks its shape (`BLOCK_PICK_INVALID`), `picksOf(blocks, catalog)` gives each with its list and place. **`SectionFieldKind` and `BlockErrorCode` have a new member:** a `switch` or a `Record` over all of them needs its line.
  - In a project made before: a message has `form` and `answers`, a public page has `forms`, the site's options have `contact.formId`. What was there works as it did; nobody holds `cms-forms` until a role is given it.
- 1c404c9: `/llms.txt`: what AI assistants read about the site.
  
  - The site writes it from what is published: its name and description, each page with its line (a folder's pages under the folder's name), the blog and the contact page while they are open, and how to reach its people. It is in English when the site has pages in it, else in Arabic, and is a 404 while the site is hidden from search engines or closed to AI robots (`site.seo.hideSite`, `blockAi`).
  - `GET /site/pages?locale=` answers the published pages of a language by name, but the home page and those kept out of search.
- b0f3b50: The offices, or branches, on the site: up to ten in «إعدادات الموقع», each with its name in both languages and its place on Google Maps (the link the Maps app shares, or its «Embed a map» code), and its address and phone when wanted. They are listed with the contact details in the footer and on the contact page, and pressing one opens its place on the map. `PUT /cms/settings` takes `offices`, and leaves them as they are when they are not sent; `GET /site` gives them in the language asked.
- c13816d: The addresses visitors asked for in vain, each a press away from a redirect.
  
  - «عناوين طُلبت ولم توجد», from the redirects page (`GET /cms/missing-paths`, with `cms-redirects`): what visitors asked for and the site does not have, the most asked for first, with the page that led there. «حوّله» starts a redirect from it, and saving one takes it off the list.
  - The site tells the API (`POST /site/missing`) of an address no page, post or redirect answers. Nothing is kept about who asked; what robots try is not counted; the list holds 2000 at most, the least asked for making room; and the nightly job `prune-missing-paths` forgets one nobody asked for in 90 days.
- 2d10cc3: Pages in folders: `/services/<slug>`.
  
  - A page has a `folder` («المجلد» in its settings): a slug, never one of the site's own addresses. Its slug stays its own in its language, so a page that enters a folder or leaves one is still opened by every link to it, and its address before answers 301 to the one it has.
  - An address is made in one place, the API's `sitePath`, and answered as `path` with pages and posts, their translations, search results and sitemap entries, and in `CMS_MOVED`'s `meta`. The site and the admin link to that `path`; `sitePaths.page` takes the folder too. The site has the route `/:folder/:slug`, in both languages.
  - In a project that has the CMS already, `entryLanguages(entry)`, `pathOf(entry)` and `missing(error, { client, request, url })` no longer take the kind or the language.
- 7d0fe4a: Payment links: the new `payment-links` feature (`pnpm rawasi add payment-links`; it needs `accounts`).
  
  - **An amount asked of a customer**, sent by WhatsApp, email or SMS and paid on a page of its own (`/pay/<token>`) through Moyasar, Tap or PayTabs. Money that came another way is written down.
  - **Each organization's own gateway**, its keys sealed and tried from the admin, apart from the one its subscription is paid through. A pretend gateway tries the whole way while developing.
  - **Paid on the gateway's word alone**, for the very amount: asked when the payer comes back and twice after, or told by its webhook. One paid twice is told.
  - **Refunds**, all or part, never more than was paid and never sent again by themselves when an answer is lost. With `approvals`, the team sets who agrees to them.
  - **An issued invoice, or any module's record**, is paid from a link with `@Inject(PAYMENT_LINKS)`: `kind()` once, then `ask()`; the `rawasi-payment-link` skill says how.
  - Keys: `payment-links:view`, `create`, `update`, `refund` and `payment-link-settings:*`.
- d9b91f5: Permissions for one person, and a key for every page of the admin.
  
  - **One person's own permissions:** on top of the role, keys are given to one person or taken from them, for an account of the app (`PUT /platform/users/:id/access`) and for a member of an organization (`PUT /members/:id/access`), each with its page in the web app. It counts from the next request.
  - **Who may change whom:** nobody gives or takes a permission they do not hold, changes someone who may do more than they do (their password included), or removes the last administrator (`PERMISSION_NOT_YOURS`, `USER_ABOVE_YOU`, `LAST_ADMIN`). **This is stricter than before:** staff with `users:update` or `staff-roles:update` could hand out what they did not hold.
  - **A key for each page:** `cms-look`, `cms-options`, `cms-seo` and `cms-tracking` stand apart from `cms-settings`, and `marketing-connections` from `marketing` (`marketing:update` is gone). A migration gives each staff role the keys of the pages it already opened, so nobody loses one.
  - The role editor groups the permissions as the menu does, with a search and «الكل», «عرض فقط» or «لا شيء» for a whole part. Changes of accounts and staff roles are in the activity log.
- b3767ea: Email, SMS and the payment gateway set from the admin, and tried before anyone counts on them.
  
  - **«خدمات التطبيق»** in the app's settings (`/platform/integrations`, permission `integrations`; changed by people, not API keys): the email server or Resend; Unifonic, 4Jawaly, Taqnyat or Msegat; Tap, PayTabs or Moyasar. Each is asked for what it needs. Keys are kept encrypted (`ENCRYPTION_KEYS`) and never shown again, and what is saved is used at once, with no restart.
  - **A real test:** email and SMS send a message to whoever pressed the button, and the gateway is asked whether it takes the keys, with what is typed and not saved yet too. What went wrong is said in words.
  - **What is on the server stays:** `EMAIL_DRIVER`, `SMS_DRIVER` and `PAYMENT_DRIVER` are used until a provider is set in the admin, and again once it is removed there. A project updated to this version changes nothing by itself.
  - **A gateway may be changed:** payments on their way at the one before are still followed there, and its webhooks taken. A card kept there is not charged again: that renewal is paid by link.
  - **`none` for email and SMS:** the API starts in production before email is set up, and each message is logged as not sent.
  - **To change in your own code:** `PAYMENT_GATEWAY` is now `PAYMENT_GATEWAYS`, asked at each use: `(await gateways.current()).createPayment(…)`.
- 74d09dc: A section kept once and shown on many pages.
  
  - «الأقسام المشتركة» (`cms-shared-sections`): a section written once under a name, put on any page as a section of type `shared`, and changed everywhere by one save. In the page builder, «اجعله مشتركًا» makes one of a page's own section. The site's API puts it in its place, so nothing changes in how the site draws a page.
  - What shows it is on its page, and it is not deleted meanwhile (`CMS_IN_USE`). Its links and files count as a page's do: `GET /cms/links/sources`, `/cms/links/broken` and `/cms/media/:id/uses` answer a new kind, `shared`.
  - A migration gives `cms-shared-sections:view` to the staff roles that hold `cms-pages:view`, and changing them to those that hold `cms-pages:publish`, since a change is on the site at once.
- a806e2e: The words the site says by itself, changed from the admin.
  
  - «كلمات الموقع» (`cms-words`): every word of `packages/strings/src/site.ts` in both languages, but those that have a place of their own already (the ready pages' titles, the WhatsApp button, the closed sign, the consent bar). An empty field keeps the site's own word, and one that puts something in (`{{name}}`) keeps it.
  - Only what was changed is kept (`cms_settings.words`, `GET` and `PATCH /cms/words`), and `GET /site` answers it in the visitor's language. The site reads it with `useStrings()`, or `stringsFor(locale, site)` in a loader.
  - A migration gives `cms-words` to the staff roles that hold `cms-settings`.
- 3030723: What is deleted can come back, for 30 days.
  
  - **The trash** (`modules/trash`, `@Inject(TRASH)`): pages, posts, categories, files, redirects, shared sections, forms, messages, ad spend, attachments, teams and draft invoices are kept as they were when deleted, with what was deleted with them and what pointed at them. `/platform/trash` holds the app's own and `/trash` each organization's; both are in the settings.
  - **Who**: `platform-trash:view|update` and `trash:view|update`, besides the record's own keys: its `view` to see it there, its `delete` to bring it back or delete it for good. A record whose name or address was taken since answers `TRASH_TAKEN`, and one whose parent is gone too `TRASH_PARENT_GONE`.
  - A file stays in the storage until its record is gone for good.
  - `make:module` deletes through the trash in a project that has it.
- 2d06d8b: A chat for the site's visitors: the new `visitor-chat` feature (`pnpm rawasi add visitor-chat`; it needs `cms`).
  
  - **It answers from what the site publishes and nothing else**, with links to its pages, and is off until someone turns it on from «محادثة الزوار» in the settings. The model can read published text and open a form; a visitor's words cannot take it to a draft, a setting or a message.
  - **A number written in a question never reaches the model or the kept chat.** A name and a mobile left in the chat become a message of the site, with where the visitor came from and who goes back to them, where the project has those features.
  - **Limits** per chat, per visitor and for everyone a day, and 75 riyals a month to start with. Without the same `SITE_API_KEY` in the API and the site, all visitors count as one.
  - What was asked is under «محادثات الزوار» for 90 days (`visitor-chat:view` and `delete`), its settings under `visitor-chat-settings:view` and `update`.

### Patch Changes

- a40f986: Closing a dialog that was opened from inside another closes that one only. In the web app both closed, and what was typed in the outer one was lost: React passes a dialog's `close` up to the one around it. In a project made before, take the `onClose` of `<dialog>` in `apps/web/src/components/Dialog.tsx`.
- 4f01db2: The starter is tested with node-forge 1.5 and ws 7.5.16 and 8.23.4 (the phone app's tools and the PDF maker's): earlier ones have published vulnerabilities. A project made before gets them with `pnpm update -r node-forge ws --depth 20`.
- c3db613: In a project made without the activity log, deleting an account that is not there answers 404.
- 8039d55: The WhatsApp conversations no longer read a word of the assistant's: a project made with WhatsApp and without the assistant compiles.
- Updated dependencies [460eaf7]
- Updated dependencies [da5b713]
- Updated dependencies [495dbe4]
- Updated dependencies [3030723]
- Updated dependencies [e92925a]
- Updated dependencies [c13816d]
- Updated dependencies [2d10cc3]
- Updated dependencies [7d0fe4a]
- Updated dependencies [3030723]
- Updated dependencies [2d06d8b]
  - @rawasi/make@0.36.0

## 0.35.0

### Minor Changes

- dbb53c5: A page of the starter's site can carry a campaign from its first line to the request that comes of it.
  
  - **Five sections more:** the page's opening (a title, two buttons, a few figures, a picture), a gallery, customers' words, an offer (its price, the price before, its points and the days left, worked out on the visitor's day), and a request form.
  - **The request form** asks for as much as is chosen (name and mobile, a message with them, every field), answers in place, and works without script. What it sends arrives in «رسائل الموقع» with the page it came from, and the list is filtered by page. A mobile may be from any country, with its code.
  - **The API:** `POST /site/messages` takes `pageId`, `GET /cms/messages` filters by it and answers each message's `page`; one migration (`cms_message_page`).
  - **Fixed:** a link to the English site followed by script opened it in Arabic (the page's data is asked for at another address: loaders now read `url`, not `request.url`); the header and footer stood a few pixels outside the sections' edges.
  
  A project made before keeps its CMS as it is.
- a3b8cee: The starter's API knows which visitor the site's server calls for: with `SITE_API_KEY`, the same value on both (made by `pnpm prod:init`, required in production), each visitor of the site has a rate limit of their own instead of one shared by all of them. The contact form takes 10 messages a minute from a visitor. `RATE_LIMIT` sets how many requests one address may make a minute (300 as before), and `TRUST_PROXY_HOPS` on the site how many proxies stand in front of it.
- 913ced8: The starter's site measures its visitors only once they agree. «القياس والخصوصية» in the settings has a line for each platform (Google Analytics, Tag Manager and Google Ads, Meta, Snapchat, TikTok, X, LinkedIn, Clarity): its code, or its whole snippet pasted and the code read out of it. The visitor is asked first, told, or neither, in the staff's words in both languages, with a link to the privacy policy and a way back at the foot of every page.
  
  - **The platforms' tags** are one script of `@rawasi/marketing`'s, never run on a preview, in the studio or on a closed site. They are told of each page, a search, a press on WhatsApp or the phone and a message that arrived, each by its own name and number; `useTell` tells of what a project adds.
  - **The API:** `GET|PUT /cms/tracking`; the public `/site` answers `tracking` (the codes were in `seo.analytics`); `POST /site/messages` answers the message's `id`. One migration (`cms_tracking`) moves the codes saved in the search settings.
  - **On MariaDB,** the migrations give the settings already there their new lists' defaults: without that the records could not be read.
  
  A project made before keeps its CMS as it is.
- 790b8f3: A new feature, `marketing` (it needs `cms`; `rawasi add marketing` in a project made with this version): what adverts cost and what they bring, from the first press to the payment.
  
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
- 3269531: A new feature, `follow-ups` (it needs `accounts`; `rawasi add follow-ups` in a project made with this version): who goes back to each request, on which day, and what was said, so that none is forgotten.
  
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
- ab601ad: The site and the app on one domain: `example.com` and `example.com/admin`. `pnpm prod:init` takes the same domain for both and writes `APP_PATH=/admin` in `deploy/.env`; from it the app is built for that path, the links in emails open there, and Caddy reads `deploy/Caddyfile.one-domain`. Two domains stay as they were, and stay the better choice: on one, the scripts the site loads run where the browser keeps the team's sign-in (the deployment guide says how to move from one to the other).
  
  - **`/admin` is the app's:** the CMS gives no page that address.
  - **`HOST`:** the address the API listens on, for a server without Docker (`127.0.0.1` behind nginx).
  - **The app asks search engines to leave it out** of their results.
- b44cdb0: What a list opens takes the page: every record in the admin has a full-width page at an address of its own, instead of a narrow pane at the side.
  
  - **The starter's web app:**
    - Categories, redirects, messages, files, members, invitations, teams, roles, accounts, organizations: each opens at `/<list>/<id>` (and `/<list>/new`), so its link can be copied, a reload keeps it, and the way back leads to the list as it was left. Its fields use the page's width, with what is known about it beside them.
    - `components/records` is what they are made of, for a project's own screens too: `RecordsPage` (search, filters, paging, the publish switch, the order, Excel; each row a card on a phone), `OpenRecord` and `RecordPage`, `useRecord`, and the fields.
    - One bar saves a page (`SaveBar`): in sight while something is unsaved, at Ctrl S too, and leaving the page asks first.
    - What is set once in a while is on one page, «الإعدادات» (`layout/settings.ts`), and the menu keeps what is used every day.
    - A page that breaks is replaced by a message and a button, the menu still beside it; after a release, an open tab loads itself again when it needs a file that is gone.
    - Pickers search the API and load more as they are scrolled; ZATCA's exemption reasons are one of them.
  - **The starter's API:** `GET /cms/redirects/{id}`, `GET /audit/entity-types` (the kinds of records in the log, named in Arabic: `entityLabel` in its entries), `GET /invoicing/invoices/exemption-reasons`.
  - **`rawasi make:page`** writes the same: the list with every filter the module has, and a page for each record. A project made before this gets the screens in the shape it has. On the phone, the list of a module people only look at passes its lint.
  
  A project made before keeps its screens as they are.
- 1e12ed9: The starter's CMS: the page editor takes the whole screen, links are picked by name, and the site's own pages and buttons are chosen in the admin.
  
  - **The page editor** has one pane of tools (the sections, the chosen section's settings, the page's) and gives the site all the room left; «عرض كامل» gives it the whole window. The identity's page is the same. A page's frame is chosen (the site's, the logo only for an offer, none), a page is copied with a button, and the home page is marked and changed from the list.
  - **Links** in sections, texts, menus, the header and footer and redirects are picked in one dialog: a page, a post or a category by its name, a part of the page, WhatsApp with a message, a call, an email, another address. A button that opens the site's WhatsApp, number or email follows the settings (`/whatsapp`, `/call`, `/email` on the site).
  - **What leads where:** before a page is hidden or deleted, the admin says what leads to it; a file says where it is shown; «الظهور في البحث» lists the links that open nothing. Visitors get no menu link, header or footer button to a page not published yet.
  - **«خيارات الموقع»:** the blog, search and contact pages opened or closed, with words of their own; the floating WhatsApp button; a «closed» sign (503) in place of the site.
  - **«أكمل موقعك»** on the home page says what the site still lacks.
  - **The API:** `GET /cms/links`, `/cms/links/target`, `/cms/links/sources`, `/cms/links/broken`, `GET /cms/media/{id}/uses`, `GET|PUT /cms/options`, `GET /cms/checklist`, `POST /cms/pages/{id}/duplicate`, `POST /cms/pages/{id}/home`; one migration (`cms_links`). The links of what was saved before it are known from its next save.
  - **Fixed:** the menus' page went on saying it had unsaved changes after a save; the links under a footer link were not shown on the site; the cards of a list of posts had different widths; a section of the latest posts stood empty on a site with no post yet.
  
  A project made before keeps its CMS as it is.

### Patch Changes

- 786fa9d: The public site:
  
  - **The header's button is in sight on phones too.** With one, search and the language go into the phone's menu to make room for it.
  - **The page being read is underlined in the menu**, not told by its colour alone.
  - **The words on a button read, whatever colour the identity has:** one that neither white nor dark words read on is darkened until white ones do.
  - **A long footer menu** stands in as many columns as there is room for.
  - **A new font, «Baloo Bhaijaan 2»,** round and friendly, for titles or for everything.
- ea0e800: A request no longer fails on what a database cannot keep, or on what no form sends: it is cleaned, or refused with a 400 that names the field.
  
  - `cleanText` takes out U+0000 and half an emoji: PostgreSQL refuses the one in any text and Prisma the other, so a visitor who asked for `/%00` was answered with a 500. `cutText` cuts a text to fit a column or a log without leaving half an emoji at its end, and the delivery log, the conversations' titles and the files' names use it.
  - `cleanInput` answers a body nested more than a hundred levels deep with a 400 instead of running out of stack, and a list's `page` past what a database counts to is refused.
  - `@IsOmittable()`: a field that may be left out, never null. `@IsOptional()` lets null through, and a change then met a column that cannot be empty. `UuidLookupQueryDto` is a picker's query whose `includeIds` are uuids.
  - The generated modules refuse null for what a record must have, and an id that is none in their pickers. In a module made before, write `PartialType(CreateInvoiceDto, { skipNullProperties: false })` in its update DTO, and `UuidLookupQueryDto` in its controller's `lookup`.
  - New projects have a test that asks every route of the API's document such questions, those of the modules added later too.
- d74a94a: A record finished, changed or deleted while its list was still loading no longer comes back to the list. On a slow connection, the answer asked for before the change could arrive after it and stay for half a minute: the admin now asks again after every change, whatever was still on its way (`AppQueryClient`).
- 6f69be5: Arabic letters are whole wherever a line is cut. A line shortened to «…», a text box and a list of choices cut the dots under «ي» and the tail of «ج» in most fonts, so «في» read «فى». The admin and the site now have one rule for all of them (`@starter/tokens/lines.css`), and the phone app's lines are as tall as each of its fonts needs.
  
  The lines of a title no longer touch: every large size comes with a line made for Arabic (`leading-title`, 1.45; 1.25 in English), so the tail of «ح» stands clear of the letters under it. A large figure has room above what it counts, and the picture beside the steps stands off their title.
- 63248d3: `pnpm db:demo` gives the site its visits of the last three months even when it was opened or written to first: the chart on the admin's home page showed one day alone.
- Updated dependencies [ea0e800]
- Updated dependencies [913ced8]
- Updated dependencies [3269531]
- Updated dependencies [b44cdb0]
- Updated dependencies [16b7f06]
  - @rawasi/make@0.35.0

## 0.34.0

### Minor Changes

- 7e6f2ce: A project starts with data in Arabic: the world's countries and Saudi Arabia's regions, governorates and cities in its database, made-up people, companies and records to work with, and a factory of them for every seed and every test.
  
  - `@rawasi/seed`, a new package, pure TypeScript:
    - `COUNTRIES` (249, with their nationalities and calling codes), `SAUDI_REGIONS` (13), `SAUDI_GOVERNORATES` (141, and the 13 cities the regions are governed from) and `SAUDI_CITIES` (331, with where each is), in Arabic and in English. Each row points at its parent by a `code` that never changes.
    - `ArabicFaker`: people (username, email, mobile), jobs, qualifications and nationalities; companies, brands, banks and national addresses in real cities; products, services, dishes, courses, properties, vehicles and their plates, each with a price it could have; appointments, files, pictures, notes, titles, messages, questions, reviews and other texts; codes, amounts and dates; and national IDs, IBANs, registration and VAT numbers and barcodes with their check digits. The same data for the same seed, no email or mobile twice, and nobody real. Each name has its English beside it (`product.nameEn`), and `englishOf(faker.department())` gives the English of a word or a text.
    - `defineFactory('customers', (faker, n) => ({ … }))`: what a record looks like, written once for a seed and for tests. `make({ isActive: false })`, `many(25, { organizationId })`, `distinct(8, 'name')`, `with({ … })` and `seeded('…')`.
  - The starter has a new feature, `places`: four tables that `pnpm db:seed` fills, and pickers for anyone signed in that search in Arabic and in English (`GET /cities/lookup?regionId=&search=`, `/countries`, `/regions`, `/governorates`; `api.places` in the apps).
  - `pnpm db:demo` fills a development database with made-up data in Arabic for the features the project has: the app's staff, organizations with their members, teams and invitations, posts and messages, and each module's records. Running it again adds nothing twice, and it refuses `NODE_ENV=production`.
  - The first administrator and the first staff role the seed makes are named «مدير النظام».
  - `rawasi make:module` writes the module's factory too (`prisma/demo/modules/<module>.ts`), for `pnpm db:demo` and for the module's tests, and takes the seed's places as refs: `cityId:ref:cities`. Each value is chosen by its field's name and type, and a record's values agree with each other: `nameEn` is the English of `nameAr`, the email is of the name, the address in its city, the total the price times the quantity with its VAT, the net salary what was earned less what was taken off, and nothing delivered before it was paid for. `rawasi remove:module` takes it back out.
  - `rawasi make:factory <table>` writes the same for a table a project has already, read from its `prisma/schema.prisma`. The menu (`pnpm rawasi`) offers it too.
  - `create-rawasi add` asks for a package the feature needs and the project, made before it, does not have.
  
  A project made before this takes the countries and cities with the latest version, `npx create-rawasi@latest add places`, then `pnpm db:setup`. The made-up data is copied from a new project with the same features: `apps/api/prisma/demo`, and the `db:demo` script in both `package.json` files. The staff role a project has already keeps its name.
- a08e09d: A new project finds a name in either language, on PostgreSQL, MySQL and MariaDB: «خالد العتيبي» from
  "Khaled Alotaibi", and back.
  
  - **The starter:** the search of accounts, members, a team's members, organizations, the site's messages,
    an invoice's buyer and WhatsApp's customers looks by how the name sounds too (`@rawasi/arabic`: a
    `sound_text` column the database keeps, `nameSearch(search)` in `src/database/name-search.ts`). A
    person's initials know that «عبد الله» is one name. And `GET /organization` and the site's messages no
    longer answer with the column their search is kept in.
  - **`make:module`** writes the same for a field that is a name: a `string` called `name` or ending in
    `Name` (`customerName`, `nameEn`), or one of the new type `name` (`driver:name`), with an e2e test that
    finds it in the other language.
  - **A project made before** changes nothing by itself, and `make:module` writes there what it wrote. To
    take it, three steps: <https://rawasijs.github.io/rawasi/en/guides/arabic/#a-name-in-either-language>.
  - **The web app's tests** have 20 s each, as the phone app's do: on a busy CI runner the longest could pass
    Vitest's 5 s, and failed at random.

### Patch Changes

- Updated dependencies [7e6f2ce]
- Updated dependencies [a08e09d]
  - @rawasi/make@0.34.0

## 0.33.0

### Minor Changes

- fce6afa: `rawasi db use mysql` (or `mariadb`) moves a project to another database: from PostgreSQL to MySQL or MariaDB, or between those two.
  
  - Its `schema.prisma` is converted, its own models with the starter's, and its migrations become one, in that database's SQL, that makes every table. It asks for them to be committed first.
  - Docker, CI, the production stack, the scripts, the texts and `apps/api/.env` follow, the project's own changes kept as `rawasi add` keeps them.
  - What was written by hand for PostgreSQL is listed with its lines: SQL in the code, `mode: 'insensitive'`, and what the project's migrations did besides tables. Fields that use what only PostgreSQL has stop it before anything is written.
  - No data is moved: the old database is left as it is. A project made before the database was a choice stays on PostgreSQL.
  
  It runs `create-rawasi use`, of the version the project was made with. The library: `useCommand` in `@rawasi/make`.
- 3ded8b3: A project runs on PostgreSQL, MySQL or MariaDB, chosen when it is made. A table is described once, in `schema.prisma`, and its migration is written in the project's own database's SQL.
  
  - `create-rawasi`:
    - `--engine postgresql|mysql|mariadb`, asked in a terminal; `--database-url mysql://…` alone says MySQL. The project gets that database's schema, migrations, Docker and CI services, and production stack. MySQL 8.0.21 or later, MariaDB 10.6 or later.
    - The library: `engine` on `createApp`, `isDatabaseUrl` and `defaultDatabaseUrl`; `ENGINES`, `parseEngine`, `engineOf`, `settleEngine`; `Ports.mysql`. A project's `package.json` keeps its database in `rawasi.engine`.
  - `@rawasi/make`:
    - `make:module` and `remove:module` write the model and the migration for the database `schema.prisma` names.
    - `rawasi doctor` checks a MySQL address and port, names an address of another database, and warns about a MariaDB that refuses writes made at the same moment (11.6 and newer, as they come).
    - `rawasi mcp`'s `database_query` reads MySQL and MariaDB too, still read only.
    - The library: `mysqlSchema` and `mysqlMigration` write a PostgreSQL schema and its migration for MySQL and MariaDB.
  - `@rawasi/shared`: `mysqlSearchKey(sql)` writes `searchKey` as a MySQL and MariaDB expression, for a generated `search_text` column.
  - The starter:
    - What databases do each in their own way is in `src/database/engine.ts` (`byName`, `textList`, `ignoringCase`, `upserting`, `uuid`); every other line runs on the three.
    - Lists of texts (a role's permissions, a post's tags, the media it shows) are `Json` columns in place of `String[]`, moved by three migrations.
    - `deploy/.env` names the database's password `DATABASE_PASSWORD`, in place of `POSTGRES_PASSWORD`.
  
  A project made before this stays on PostgreSQL, with nothing to change.

### Patch Changes

- fce6afa: `rawasi add` keeps what the project's `package.json` says of it: the AI tools chosen (`"rawasi".ai`, lost before, so `ai:update` had none to write for), and a script the project wrote its own way, now left as it is and named in what the command reports.
- 4481b00: A new project passes `pnpm audit` again: its `react-native-svg` takes css-select 7, whose `domutils` has the fix for GHSA-42h4-gpjh-8xhf. The pins are for `react-native-svg` and `svgo` alone, so a package of the project's own that wants the older ones (cheerio) keeps them.
  
  A project made before this adds the same line to `pnpm.overrides` in its `package.json`: `"react-native-svg>css-select": "^7.0.0"`.
- b8de5ef: The starter issues tax invoices at the same moment. Issuing holds the seller's lock in a transaction, and read the seller and its ZATCA unit outside it, on a second connection: with about as many people issuing at once as the pool has connections, every one failed after five seconds. Now all it reads goes through the transaction (`units(sellerId, tx)`, `seller(sellerId, tx)`).
  
  A project made before this makes the same change in `apps/api/src/modules/invoicing`: `zatca.ts` (`zatcaUnits` takes `tx`), `invoicing.repository.ts` (`seller` takes `tx`) and the two calls in `stamp()` of `tax-invoices.service.ts`.
- c567f01: A new project passes its own `pnpm verify` again: a newer typescript-eslint than the starter's refused a needless type assertion in one of the phone app's tests.
- 61fbf30: `rawasi make:module`, `make:job` and `remove:module` run from anywhere in a project, not only from `apps/api`.
  
  The command that checks a project is `pnpm rawasi doctor`: `pnpm doctor` is pnpm's own, so the starter's script of that name never ran.
- Updated dependencies [fce6afa]
- Updated dependencies [3ded8b3]
- Updated dependencies [61fbf30]
  - @rawasi/make@0.33.0

## 0.32.1

### Patch Changes

- ccef3de: A new project pins `plist` to 5.0.1 or later (GHSA-rwwr-mcmf-whxp, reached through Expo), so it passes `pnpm audit` again.
- @rawasi/make@0.32.1

## 0.32.0

### Minor Changes

- 3955517: A new admin for every project, pages built by drag and drop, the identity from the admin, and people
  stay signed in.
  
  - The starter's web app has a new frame: a menu that folds by subject (to icons on a wide screen, a drawer on a phone), a search over every page (⌘K), a light and a dark look, and a home page of cards each person arranges: what waits for them, the counts, quick actions, and with the CMS the site's visits by day (`GET /cms/visits`; two counts a day, nothing about the visitor).
  - `pnpm brand '#0f766e'` writes all the apps' colours from the project's one, light and dark, each pair readable.
  - `@rawasi/http`: a refresh that meets no network, a 429 or a 5xx no longer ends the session: the request fails with that error (`HttpError.isTemporary`) and the session is kept. Only a refusal, or `null`, signs the person out.
  - `@rawasi/nest-auth`: `RefreshTokens` takes `overlapSeconds`: for that long a spent token still works, for a browser that never got the answer to its refresh (a page loaded again at once). Default 0, as before; the starter sets 30.
  - The starter's `POST /auth/refresh` has the API's usual rate limit, not sign-in's ten a minute, which a whole office shared.
  - `@rawasi/make`: `make:page` adds its link to `apps/web/src/layout/links.ts`, or to `Sidebar.tsx` in a project made before it.
  - Pages are built from sections, by drag and drop, on the site itself: films that change with the scroll, numbers, cards, steps, plans and more, each with its look and when it shows, and a version for phones (a tall film, shorter words) where it differs. A project's own section is a description in the API and a component in the site.
  - The identity from the admin («الهوية»): colours, logos, fonts, corners, the header (its links' place, spacing and size, a «More» menu for what does not fit, long lists in columns) and the footer (rows split as chosen, items dragged between their parts, opening hours, words and a button among them, contact details written in place), tried on the site before a save and worn by the admin too. Menu links may have icons.
  - Search from the admin («الظهور في البحث»): a score and what each page lacks, Google and WhatsApp previews, `noindex`, schema.org data (with a local business's hours and place), ownership codes and analytics, pictures in the sitemap, large previews in Google, and IndexNow announcing each page published or changed. The media library takes films (MP4, WebM).
  - `@rawasi/cms`: `section` blocks (`sectionCatalog`, `newSection`, `liveBlocks`, the core sections, `phone` versions with `phoneData`/`hasPhone`), `seoChecks`/`seoScore`, `structuredData`/`jsonLd` (with `business`, `LOCAL_TYPES`, `pointOfMapLink`), `max-image-preview:large` in `seoTags`, `images` in `sitemapXml`, `pageTitle` patterns, an optional `icon` on menu items. `validateBlocks` takes a catalogue and, without one, knows the core sections.
  - `@rawasi/storage`: `getRange` on the drivers, for films browsers ask for in parts.

### Patch Changes

- Updated dependencies [3955517]
  - @rawasi/make@0.32.0

## 0.31.0

### Minor Changes

- b407afd: Every generated list goes out as an Excel or CSV file, and comes in from one.
  
  - `@rawasi/spreadsheets`:
    - `readSheet` reads `.xlsx` and CSV row by row, with the line numbers Excel shows, so a file of a million rows is never whole in memory. CSV in UTF-8, UTF-16 or what Excel saves on an Arabic Windows.
    - `sheetChunks` writes either kind row by row from a module's `SheetField`s, and `templateChunks` an empty workbook with lists to pick from and a guide.
    - `matchColumns` finds columns by their Arabic or English name however spelled; `readCell` reads a cell as its field (Arabic digits, riyals, `15/01/2026`, «نعم», a label) or says what is wrong.
    - `exceljs` is no longer needed, for `writeXlsx` either: take it out if nothing else uses it.
  - The starter has a new feature, `spreadsheets` (`pnpm rawasi add spreadsheets` in a project made before it): a person uploads a file, matches its columns, reviews the rows and the problems by line, then saves the good ones, all or none. Rows are checked by the module's create DTO in a background job. Two new permissions, `spreadsheets:import` and `spreadsheets:export`.
  - `@rawasi/make`:
    - `make:module` writes `<module>.sheet.ts`, `GET /<module>/export` and their tests in a project with the feature, and takes `--labels-ar` for the files' headers.
    - `make:page` puts export and import above the list, and shares its labels with the files.
  - `@rawasi/shared`: `isCivilDate` answers false for a month or day that does not exist (`2026-13-45`) instead of throwing.
  - A project with attachments and no organizations passes its own linter and e2e tests.

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/make@0.31.0

## 0.30.0

### Minor Changes

- 85167cc: Arabic order, counts and cuts, and Arabic download names.
  
  - `@rawasi/shared`:
    - `compareArabic` (9 before 10, «أحمد» beside «احمد», Arabic before Latin) and `ARABIC_COLLATION_SQL`, the `rawasi_ar` collation for Postgres.
    - `arabicPlural` and `formatCount` («3 أيام», «11 يومًا») without Intl.PluralRules, which Hermes lacks.
    - `truncateText`, which never parts a letter from its tashkeel or splits an emoji.
  - `@rawasi/server`: `contentDisposition`, moved down from `@rawasi/storage` (which re-exports it).
  - `@rawasi/make`:
    - A module's `string` columns sort with `rawasi_ar`.
    - Its migration creates the collation and the search function itself (both safe to repeat), so a project started before them still migrates.
  - The starter:
    - Account, role, organization, team, category and title columns sort with `rawasi_ar`.
    - The invoice downloads use `contentDisposition`.

### Patch Changes

- d6966e3: A project made with `--title` passes its own e2e tests: the API's test setup pins `APP_NAME` (and
  `SIGN_UP`), which Prisma otherwise loaded from `apps/api/.env`. `rawasi ai:install` and `ai:update`
  write `.mcp.json`, `.cursor/mcp.json` and `.vscode/mcp.json` as Prettier lays them out, so a
  project's `pnpm verify` passes after them.
- Updated dependencies [85167cc]
- Updated dependencies [d6966e3]
  - @rawasi/make@0.30.0

## 0.29.0

### Minor Changes

- ad5c23e: Mixed-direction text and Arabic SMS.
  
  - `@rawasi/shared`: `isolate(value, direction)`, `needsIsolation` and `textDirection`. A value with Latin letters or a leading sign in Arabic («INV-2026-000001», «+966…»), or Arabic in English, is wrapped in FSI … PDI. Links, email addresses, numbers and same-direction words are left alone.
  - `@rawasi/notify`:
    - The Notifier isolates the values it puts into a message (FSI … PDI in text, `<bdi>` in HTML), on by default (`isolateValues: false` turns it off). `renderText` takes the text's direction.
    - `smsLength(text)` gives an SMS's encoding and the messages it costs (UCS-2, 70 then 67, for any Arabic).
    - Each SMS delivery records its `segments`, and `smsMaxSegments` refuses a longer one (`sms_too_long`).
  - The starter:
    - Keeps `segments` in the message log and shows it.
    - Takes `SMS_MAX_SEGMENTS`.
- 1e4c12c: Arabic search and input.
  
  - `@rawasi/shared`:
    - `searchKey` and `SEARCH_KEY_SQL` (`rawasi_search_key(text)` for Postgres) are one definition in two places, built from the same character lists (no collation involved). A generated `search_text` column and `contains: searchKey(q)` meet: «احمد» finds «أحمد», «سياره» finds «السيّارة».
    - `cleanText` removes the direction marks and zero-width spaces of pasted text.
    - `latinNumeric` gives Latin digits to a value made of digits.
    - `normalizeArabic` now reads presentation forms (NFKC), the Persian ya and kaf, and invisible marks (removed, not a space). It lower-cases Latin letters only, and treats every character outside its explicit punctuation list as part of a word.
  - `@rawasi/nest-common`: `setupApp({ cleanInput: true })` (`CleanInputPipe`, `cleanInput`) cleans every request's text before validation; passwords and secrets are left as typed.
  - The starter:
    - Searches every list through `search_text`: accounts, organizations, roles, teams, members, invoices, media, categories and messages, and the WhatsApp contact names.
    - Cleans its input.
    - `make:module` gives each module with `string` fields the same search.

### Patch Changes

- Updated dependencies [1e4c12c]
  - @rawasi/make@0.29.0

## 0.28.0

### Minor Changes

- e48c673: The starter's phone app gets the invoices (the list, an invoice's page, issuing a draft, sharing
  an issued one's PDF and emailing it), the
  notifications (the list with the unread count, what each person turns off, and pushes through Expo:
  the phone's token at `POST /notifications/devices`, forgotten on signing out, a tap opening the
  notification's screen) and the assistant (ask, then Yes or No to its proposal). The API keeps each
  person's phones in `push_devices` and pushes every in-app notification to them (`PUSH_DRIVER`,
  `EXPO_ACCESS_TOKEN`). A project made without one of those features loses its phone screens too.
- 9c10c9b: A new starter feature, `whatsapp` (needs organizations): each organization connects its own
  WhatsApp Business number (checked with Meta, its token sealed), reads its customers' conversations
  and replies from the web app, free text within the 24 hours and an approved template after them.
  Meta's signed webhook keeps every message with the organization whose number it reached
  (`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`). `create-rawasi --features …,whatsapp` and
  `rawasi add whatsapp` know it.

### Patch Changes

- Updated dependencies [9c10c9b]
  - @rawasi/make@0.28.0

## 0.27.0

### Minor Changes

- 57d2269: Tax invoices as PDF, and by email:
  
  - `@rawasi/notify`: `attachments` on `notify` (email only), sent by Resend and SMTP.
  - `@rawasi/invoicing`: `title` prints another document (a credit note) in the invoice's layout.
  - `@rawasi/invoicing` and `@rawasi/pdf` ship their AI guidelines.
  
  The starter:
  
  - `GET /invoicing/invoices/:id/pdf` (Arabic and English, the figures it was issued with). It needs
    Chromium, `PDF_CHROMIUM_PATH`, which the API's image now carries with an Arabic font.
  - The `send-tax-invoice` job emails a document with its PDF. It goes at once to the buyer's email
    on the invoice, or to any address with `POST /:id/send`. A standard invoice goes only once ZATCA
    has cleared it.
  - The web app downloads the PDF and sends the invoice.

### Patch Changes

- 7a37ae8: `@rawasi/ai`: prompt caching on Claude, on by default (`AnthropicModel`'s `cache: false` turns it
  off). Each turn of a tool loop or a conversation reads the tools, the system and what was said from
  Claude's cache, at a tenth of the price. `Usage.inputTokens` stays every input token billed, with
  `cachedInputTokens` and `cacheWriteTokens` beside it; an OpenAI-compatible provider's own cached
  tokens are read too. The starter's assistant counts cached tokens at a tenth against
  AI_MONTHLY_TOKENS.
- Updated dependencies [7a37ae8]
- Updated dependencies [57d2269]
  - @rawasi/make@0.27.0

## 0.26.0

### Minor Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.

### Patch Changes

- Updated dependencies [30ad3f9]
- Updated dependencies [0bce4cf]
  - @rawasi/make@0.26.0

## 0.25.0

### Minor Changes

- 8c446ec: The AI assistant, a feature of the starter (`assistant`, in the wizard or `pnpm rawasi add
  assistant`): a person asks in their own words on «المساعد»; the model (`AI_PROVIDER`: Claude or
  any OpenAI-compatible API, through @rawasi/ai) reads through the API's own routes as that person
  (@rawasi/mcp's tools, only those their keys open, called over HTTP with their token and
  organization); a change it wants is shown with its exact inputs and runs only on the person's Yes.
  Each person's conversations, in the organization they act in; `AI_MONTHLY_TOKENS` caps an
  organization's month (`assistant:use`, for people only).

### Patch Changes

- Updated dependencies [8c446ec]
  - @rawasi/make@0.25.0

## 0.24.0

### Minor Changes

- 9b10a22: Tax invoices and ZATCA, a feature of the starter (`invoicing`, in the wizard or `pnpm rawasi add
  invoicing`): drafts written freely, then issued with the next number of their year (`INV-2027-000001`,
  gapless, inside the seller's lock), ZATCA's totals and the QR; credit notes on an issued invoice,
  never past its total; standard or simplified by the buyer. The seller's legal details and its unit
  with ZATCA (configured, connected with the OTP, tested on the sandbox then simulation, renewed) are
  on one settings screen; once connected on production, every document is signed as it is issued and
  the `zatca-submit` job clears or reports it. Each organization its own invoices, unit and series
  (`invoicing-invoices:view|create|update|delete|issue`, `invoicing-settings:view|update`).
  `ZATCA_SANDBOX=1` runs its e2e test against ZATCA's developer portal.
- 47d78ef: Notifications, a feature of the starter (`notifications`, in the wizard or `pnpm rawasi add
  notifications`): the Notifier writes in-app notifications (the bell beside the app's name, with the
  unread count; a page that opens each one where it points and marks it read), keeps what each person
  turned off by channel (`NOTIFICATION_CHOICES`: the optional ones; sign-in codes and invitations
  always go out) and logs every attempt on every channel with the address masked
  (`notification-log:view`, for the staff). A subscription invoice due reaches the owners in the app
  too, and ZATCA rejecting an invoice tells the person who issued it. The nightly
  `prune-notifications` job removes read notifications after 90 days and the log after 180.

### Patch Changes

- Updated dependencies [9b10a22]
- Updated dependencies [47d78ef]
  - @rawasi/make@0.24.0

## 0.23.0

### Minor Changes

- 1ad0d5d: The activity log, a feature of the starter (`audit`, chosen in the wizard, or `pnpm rawasi add
  audit`): an `audit_logs` table, `AUDIT` for the services (@rawasi/audit's recorder: changed fields
  only, secrets redacted, inside the change's transaction), `GET /audit` (by record, kind, person and
  action; each organization its own; `audit:view`) and the web app's «سجل النشاطات» page. Roles and
  members record their changes. `make:module` writes the recording into every new module of a
  project that has it (create, update, delete), with its spec.
- a41214d: Attachments, a feature of the starter (`attachments`, in the wizard or `pnpm rawasi add
  attachments`): PDFs and images on any record of the app (a resource of the permission catalog),
  their type read from their bytes, up to `MEDIA_MAX_MB` and 50 a record, kept in `STORAGE_DRIVER`,
  downloaded through the API with the session (`attachments:view|create|delete`; each organization
  its own; recorded in the activity log). The web's `<Attachments>` lists, attaches, downloads and
  deletes, and `make:page` puts it in every generated form once its record is saved. The storage
  moves to `apps/api/src/storage`, shared with the CMS; a file's Arabic name arrives intact.
  create-rawasi keeps what several features share while any of them is chosen, and settles feature
  blocks in migrations.
- 17dc1a1: The starter carries a production stack in `deploy/`: PostgreSQL, Redis, the API (its migrations
  and seed run first, every time), the web app's files, the public site, and Caddy in front with
  HTTPS from Let's Encrypt. `pnpm prod:init` asks the domains and how emails go out and writes
  `deploy/.env` with fresh secrets; `pnpm prod:up` builds and starts it, again to deploy a new
  version; `pnpm prod:logs`. The web app has its own Dockerfile. A project made without the web app
  or the site gets the stack without their services, domains and routes (`rawasi:app` blocks,
  `settleApps`).
- a570fc8: `rawasi doctor` (`pnpm doctor` in the starter) checks what a project needs to run, in the order to
  fix it: Node and pnpm, the packages, `apps/api/.env` and its secrets, the database (answering, its
  migrations applied, started the way the project runs it), the Prisma client and the apps' ports;
  each problem with its fix, exit code 1 while one remains. Exports: `checkProject`,
  `formatChecks`, `readEnvFile`, `atLeast`, `databaseMode`.

### Patch Changes

- Updated dependencies [1ad0d5d]
- Updated dependencies [a41214d]
- Updated dependencies [a570fc8]
- Updated dependencies [a570fc8]
  - @rawasi/make@0.23.0

## 0.22.0

### Minor Changes

- b285ee3: Add a feature to a project after it was made: `pnpm rawasi add <feature>`.
  
  - `pnpm rawasi add accounts` (or `organizations`, `billing`, `cms`; the features they need come with them) runs `create-rawasi add` of the version the project was made with (`pnpm dlx`, or `--from` a built checkout).
  - A project's root `package.json` now says how it was made (`"rawasi"`: the version, apps, features, database, title and ports). `create-rawasi add` makes the starter twice that way, without and with the features, lays both out with the project's Prettier, and merges the difference into the project's files with `git merge-file`, keeping its own changes. Where both only added lines at one place (a generated module and the feature's, above a marker), both stay, the feature's first; lines both changed are left marked for a person.
  - `apps/api/openapi.json` and the package manifests are joined key by key (dependencies in name order), the API's types are made again from the joined document, the feature's migrations are renamed to run after the project's own, and `apps/api/.env` gets the settings it lacks, with fresh secrets and the first administrator's password. Then `pnpm install`; after it, `pnpm db:setup` and `pnpm verify`.
- f4d3a28: Choose the features a project starts with: subscriptions (`billing`) and the site's content (`cms`).
  
  - `create-rawasi` asks which features to keep (both by default), or takes `--features all|none|billing,cms`. A feature left out brings nothing: no API module or tables, no screens in the web and phone apps, no words, settings, dependencies or tests, and its routes are cut from `apps/api/openapi.json` and the generated types. The public site needs `cms`: without it, the apps by default (`--yes` with no `--apps`) leave the site out.
  - In the starter, every line only one feature needs sits between `rawasi:feature <name>` and `rawasi:end <name>` comments; a project keeping the feature gets the lines without the markers.
  - A project's CLAUDE.md lists only the apps it has.
  - After installing, the project's own Prettier lays out the code again for its name: a name longer or shorter than the starter's moved some lines past Prettier's width (or back under it), so `pnpm verify` failed its first check. Without an install, the next steps say `pnpm format`.
- 3e9128c: Organizations are a feature too: a project can start with accounts only.
  
  - `create-rawasi` lists `organizations` beside `billing` and `cms` (`--features accounts,organizations,billing,cms`). Without it the project has accounts, sessions, two-step sign-in and staff roles: what a person may do is their staff role's keys (or everything for an administrator), every account is under `/platform/users`, and there are no organizations, members, invitations, teams, organization roles or `x-organization-id`. `--features accounts` is accounts only.
  - A feature can need another: `billing` needs `organizations` (who pays is an organization). The CLI keeps the needed feature and says so; `--features billing` alone is refused with what to keep.
  - A block can name several features (`rawasi:feature organizations|cms`): it stays while either is kept.
  - Leaving a feature out also cuts the properties and the security scheme it adds to `openapi.json` and the generated types, and the schemas only it used.
  - `make:module` in a project without organizations writes the app's own module: no `organization_id`, and its keys are given through staff roles. `make:page` picks people from `/platform/users` when the project has no `/members`.
- d8cc847: A project can start with its structure only, and `create-rawasi` asks what it starts with.
  
  - Accounts are a feature too: sign-in, sessions, password resets, two-step sign-in, the app's staff and their roles, and the permission every route names. Without them (`--features none`) the project is its structure: the apps, the API with its pipeline (settings, database, health, the document, jobs, emails, errors, the rate limit), the shared packages and their tests; its routes are open, its schema has no table, and there is no secret to make and no administrator to seed. Organizations and the site's content need accounts.
  - The first question about features is what the project starts with: everything (the default), accounts only, the structure only, or feature by feature.
  - `make:module`, `make:page` and `remove:module` refuse a project without accounts, saying so: a module's routes and screens each name a permission.
  - A marker block may sit inside another (an organizations line inside an accounts block): its lines stay only while both features do.
  - The rate limit is AppModule's own guard, first of every route's guards, so it works with or without accounts.
  - Without accounts, `apps/api/openapi.json` keeps only the health routes and `packages/api-types` writes `schemas: never`, as openapi-typescript does.

### Patch Changes

- Updated dependencies [b285ee3]
- Updated dependencies [3e9128c]
- Updated dependencies [d8cc847]
  - @rawasi/make@0.22.0

## 0.21.0

### Minor Changes

- 3b9bcc3: A project runs on its own PostgreSQL by default, with no Docker and nothing to install.
  
  - `create-rawasi --db embedded` (the new default; `docker` and `local` stay): the `embedded-postgres` package brings PostgreSQL 16 with `pnpm install`, `pnpm db:setup` creates it in `.data/postgres`, `pnpm dev` starts it first, `pnpm db:stop` stops it. It listens on 127.0.0.1 only.
  - `rawasi db start | stop | status` (@rawasi/make): runs it in the background from `DATABASE_URL` in `apps/api/.env` (its port, user, password and database), creating it the first time; as root it runs as the `postgres` user.
  - The CLI gives the database a free port when the starter's is taken (the project's own, or Docker's PostgreSQL and Mailpit), checks Node 22.12, offers to install pnpm when it is missing, waits for Docker to start instead of skipping, warns when the apps' ports are taken, and once the database is set up offers to start the project and opens the web app.
  - The starter's API prints emails and SMS codes in its terminal with `EMAIL_DRIVER=console` and `SMS_DRIVER=console` (the default in development now; both refused in production), so invitations and resets work with no mail catcher.
  - The phone app reaches the API on the computer running Expo, at the address it loaded from, when `EXPO_PUBLIC_API_URL` is not set: a phone on the same Wi-Fi works with nothing to configure.

### Patch Changes

- Updated dependencies [3b9bcc3]
  - @rawasi/make@0.21.0

## 0.20.0

### Minor Changes

- c547b68: The starter's web and phone apps work in organizations. The session acts in one (remembered between
  visits) and the shared client sends it with every request (`x-organization-id`); what a person may
  do is their staff role's keys and their role's there. The web app has a switcher in the menu (only
  for someone in more than one), the organization's people (invite, change a role, let go, the
  invitations waiting), its teams and their leads, its own roles (the owner's never edited), its
  details (CR and VAT numbers), leaving it and making another; under «إدارة التطبيق» every
  organization (taken on for an owner by email, suspended), every account and the staff roles; and a
  sign-up page while the API takes sign-ups (`GET /auth/sign-up`). An invitation to someone with an
  account joins them with the link alone. The phone app lists the organization's people (change a
  role, let go, invite) and moves between organizations under «المزيد». `/auth/me` lists a person's
  organizations in the order they joined them, so they act in the first one until they choose.

### Patch Changes

- Updated dependencies [89664a4]
  - @rawasi/make@0.20.0

## 0.19.0

### Minor Changes

- 8ac78a6: A CMS: the site's content managed from the admin, served to a public site that search engines
  and link previews read.
  
  New package `@rawasi/cms`, pure, for the API, the admin and the site alike: content blocks
  (heading, paragraph, list, quote, image, video, button, divider, FAQ) checked by
  `validateBlocks` with each problem's path, written to text (`blocksToText`, `excerptOf`,
  `readingMinutes`, `outlineOf`) and to escaped HTML (`blocksToHtml`); inline `**bold**`,
  `*italic*` and `[links](/x)` (`parseInline`, `inlineToHtml`, `safeHref`: never `javascript:`);
  Arabic-aware slugs (`slugify`, `isSlug`, `nextFreeSlug`); publishing with scheduling
  (`publishState`, `isLive`); YouTube and Vimeo embeds (`videoEmbedUrl`); menus
  (`validateMenu`, `isActiveHref`); SEO tags with hreflang (`seoTags`); `sitemapXml` and `rssXml`.
  
  `@rawasi/server`: `imageSize(bytes)` reads a JPEG's (its EXIF turn included), PNG's, GIF's or
  WebP's width and height from its header.
  
  The starter (`create-rawasi`) gets the CMS in three places:
  
  - The API (`modules/cms`): pages and posts (drafts, publishing now or at a time ahead with
    `publish` as a permission of its own, a revision kept at every save and restorable, a save
    from an older version refused, translations linked between Arabic and English, an old address
    of a published entry leading to its new one), post categories and tags, a media library
    (images and PDFs checked by their bytes, sized, kept on a disk or in any S3-compatible bucket,
    a file in use never deleted), header and footer menus per language, the site's settings,
    redirects, and contact messages emailed to the site's address in the background. The public
    site's routes under `/site`: no sign-in, published content only, search that matches Arabic
    spellings, the sitemap's and the feed's data, previews of drafts by a signed link.
    `pnpm db:seed` makes a first site (home, about and privacy pages, a post, menus) once.
  - The admin (`apps/web`): a «الموقع» group with pages and posts (a block editor with
    formatting buttons, publishing and scheduling, history, preview), categories, the media
    library (upload by button or drop), menus, settings, messages and redirects.
  - The public site (`apps/site`, new): server-rendered with React Router, Arabic at the root and
    English under `/en`, a simple design to make your own: home, pages, the blog with categories
    and tags, posts, search, the contact form, previews, sitemap, RSS and robots.txt, SEO and
    link-preview tags on every page. It is one of the apps `create-rawasi` asks about (`--apps`
    takes `site`; `all` includes it); a project without it keeps the API's CMS and its admin.
  
  New environment variables in the API: `SITE_URL`, `MEDIA_BASE_URL`, `MEDIA_MAX_MB`,
  `STORAGE_DRIVER` (`local` or `s3`), `STORAGE_DIR`, `S3_*`. In production the API refuses
  `STORAGE_DRIVER=memory` and a `SITE_URL` or `MEDIA_BASE_URL` on localhost.
- 2764b1b: `create-rawasi` asks where the database runs: in Docker (PostgreSQL and Mailpit, the default) or
  your own PostgreSQL at the address you give (`--db docker|local`, `--database-url`). It always
  writes `apps/api/.env` with fresh secrets (`--no-env` to skip), and after installing it can set up
  the database at once (`--setup`, on with `--yes`). The starter gains `pnpm db:setup` (the
  containers with Docker, the Prisma client, the migrations and the seed; safe to run again) and
  `pnpm dev` (the API, the web app and the site together), written for the apps and the database
  chosen. The library gains `database` on `createApp`, `values` on `prepareEnv`, `isDatabaseUrl` and
  `defaultDatabaseUrl`; `nextSteps` takes `database` and `ready` in place of `envReady`.
  
  Fixed: the starter's API refused to start from its own `.env.example` (`API_URL=`, `S3_ENDPOINT=`
  and `PAYMENT_WEBHOOK_SECRET=` left empty); an empty value now counts as not set.
- 5abdb59: `create-rawasi` asks, in a terminal: where the project goes, the name people see, which apps (API +
  web + phone, API + web, API + phone, or the API alone), whether to write `apps/api/.env` with fresh
  secrets and the first administrator's password, to install the packages and to start a git
  repository. Each question has an option for scripts and CI: `--apps`, `--env`, `--install`,
  `--git` and `--yes`; without a terminal and those options it makes the same project as before.
  The library gains `apps` on `createApp`, `parseApps`, `prepareEnv` and `nextSteps`.
  
  `make:page` writes screens only into the apps a project has (`apps/web`, `apps/mobile`, or both),
  and refuses a project with neither.
- b247174: The starter is built on organizations (@rawasi/nest-organizations). Every customer is an
  organization with its own members, roles (which its own people edit, starting from an owner, a
  manager and a member), invitations and teams; a route naming an organization key acts in the one
  sent in `x-organization-id`, and its queries filter by it. The permission catalog marks the
  platform's keys (the site's content, `/platform`: every organization, every account and the staff
  roles) apart from each organization's. Subscriptions belong to the organization, its plan's
  `members` limit counts invitations, and invoice emails go to its owners. `SIGN_UP=open` lets anyone
  sign up (an account and its organization); closed (the default), the staff take organizations on
  and people join by invitation, a one-company app keeping the seed's organization. New tables and
  migrations (organizations, organization roles, memberships, teams and their members; invitations
  now per organization; `roles` are the staff's), the organization error codes in Arabic, and e2e
  tests that one organization never sees another's members, roles, teams or invitations.
- f6882f9: The starter's phone app gets «حسابي» under «المزيد»: changing the password (the other devices are
  signed out), two-step sign-in (the setup opens the authenticator app on the phone itself through
  `otpauth://`, with the QR code and the key for another device; the recovery codes are shown once
  and shared to keep; turned off with a code or a recovery code), and the signed-in devices (paged,
  any but this one signed out after a yes, or all the others at once).
- 2a3387e: The starter has subscriptions: the plans (`apps/api/src/modules/billing/plans.ts`), «my
  subscription» in the web and phone apps (subscribe, pay on the payment gateway's page with the card
  kept, move to another plan, cancel and take it back, forget the card, the invoices), the gateway
  from `PAYMENT_DRIVER` (Tap, PayTabs or Moyasar), its webhook, renewals charged to the kept card by
  a daily job, and an email when an invoice waits for payment. Three tables and their migrations,
  the `subscriptions:view|update|manage` permissions (the default role manages its own
  subscription), the error codes in Arabic, and e2e tests with a stand-in gateway.

### Patch Changes

- Updated dependencies [5abdb59]
- Updated dependencies [b247174]
- Updated dependencies [2a3387e]
  - @rawasi/make@0.19.0

## 0.18.0

### Minor Changes

- 2efa5e6: The starter gets the account basics, in the API, the web app and the phone app:
  
  - **Invitations by email:** an administrator (`users:create`) invites someone with a role; they get
    a one-time link (`APP_URL/invite#<token>`, valid 7 days, only its hash kept) where they write
    their name and choose their password, and are signed straight in. Pending invitations are listed
    on the people page, to send again (a new link) or cancel.
  - **Password reset:** a six-digit code to the account's email or Saudi mobile (`@rawasi/nest-auth`
    `OtpChallenges`: once, for a few minutes, a few tries), made and sent by a background job so the
    answer never says whether the account exists; a reset signs out everywhere. Codes typed in
    Arabic-Indic digits work. People get an optional, unique `mobile`.
  - **Two-step sign-in (TOTP):** setup with a QR code, turned on with a code, ten recovery codes shown
    once; the secret sealed with `SecretBox` (`ENCRYPTION_KEYS`), a code never accepted twice, five
    tries per person per five minutes. Sign-in answers `MFA_REQUIRED`, then takes `code`. An
    administrator can turn it off for someone who lost their phone (`twoFactor: false`).
  - **Signed-in devices:** every sign-in is a session (the refresh tokens' family, with the device's
    name); access tokens carry it and are refused the moment it ends. «حسابي» lists them, signs one
    out, or every other one; a password change signs out the other devices.
  - **Sending:** `@rawasi/notify` in the API: `EMAIL_DRIVER` (`smtp`, `resend`) and `SMS_DRIVER`
    (`unifonic`, `4jawaly`, `taqnyat`, `msegat`), bilingual templates; Mailpit in `docker-compose.yml`
    catches development emails, and the browser tests read the invitation from it.
  
  New settings: `ENCRYPTION_KEYS` (required), `APP_NAME`, `APP_URL`, `EMAIL_*`, `SMTP_*`,
  `RESEND_API_KEY`, `SMS_*`. `--title` also names the app in the API's emails (`APP_NAME`).

### Patch Changes

- @rawasi/make@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/make@0.17.0

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.

### Patch Changes

- Updated dependencies
  - @rawasi/make@0.16.0
