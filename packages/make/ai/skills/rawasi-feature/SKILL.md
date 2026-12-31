---
name: rawasi-feature
description: Add one of Rawasi's ready features this project was made without (accounts, organizations, billing, cms, marketing, follow-ups, approvals, payment-links, webhooks, places, audit, attachments, spreadsheets, invoicing, notifications, assistant, visitor-chat, articles, whatsapp, connections). Use when asked for sign-in, organizations, subscriptions, a CMS, campaign pages, where requests come from or what adverts bring, giving requests to people and going back to them on a day, requests that others approve step by step, asking a customer to pay an amount from a link, countries and Saudi regions, governorates and cities, an activity log, attachments, Excel or CSV import and export, tax invoices or ZATCA, notifications, an AI assistant, a chat that answers the site's visitors, articles written by AI, connecting Claude, ChatGPT or Gemini to the app (an MCP server), or API keys for another system, before building any of them by hand.
---

# A ready feature

Rawasi's starter has these as features: check the root `package.json` (`"rawasi".features`) for
the ones this project has.

1. Never rebuild one by hand. Add it:

   ```bash
   pnpm rawasi add invoicing        # the features it needs come with it
   ```

   It merges the starter's files into the project, keeping its own changes (conflicts are marked
   `<<<<<<<`), renames the new migrations after the project's own, completes `apps/api/.env` and
   installs.

2. Then: `pnpm db:setup`, `pnpm verify`, and review with `git diff`.
3. `pnpm rawasi ai:update`: the guidelines and skills follow the features the project has.
