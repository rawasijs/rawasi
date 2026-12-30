---
title: The AI assistant
description: An assistant people ask in their own words; it reads through the app's API as them, and changes nothing without their Yes.
---

A project made with the assistant (the `assistant` feature: on by default, or added later with
`pnpm rawasi add assistant`) has an «المساعد» page. There a person writes a question, or what they
want done, in their own words: "how many invoices are unpaid this month?", "add a support role that
can view accounts".

## How it works

- **Its tools are your API's routes:** every route that names its permission
  (`@RequirePermissions`) is a tool, read from the OpenAPI document at start (`@rawasi/mcp`). The
  assistant sees only the ones the person holds the keys for.
- **It calls the API as the person:** over HTTP, with the person's token and the organization they
  act in. Every guard, validation and activity log entry applies, as if they had called it
  themselves.
- **Reads run at once; changes wait for a Yes:** when the assistant wants to change something, it
  does not. The person sees what would be called and its exact inputs, with «نعم، نفّذ» and «لا».
  At most one change is proposed per answer.
- **Each person's own conversations:** in the organization they act in. They delete them when they
  like.
- **A monthly budget per organization:** `AI_MONTHLY_TOKENS` (two million tokens by default, 0 for
  no limit). After that the answer is `ASSISTANT_BUDGET_EXCEEDED`.

**On the phone** the same assistant is under «المزيد» (for `assistant:use`): the person asks, reads
the answer, and says Yes or No to the change it proposes.

## Cost

Every question sends the model the tools the person may use, with their descriptions and the
conversation so far. With Claude that stable part is cached (prompt caching), so the next turn reads
it at a tenth of the price. The organization's monthly budget counts it at a tenth too. Nothing needs
setting.

## Turning it on

Choose the model from the admin, [with its key and its limits](/rawasi/en/guides/ai-model/), or in the
server's settings, which are used until one is chosen there:

```bash
# apps/api/.env
AI_PROVIDER=anthropic
AI_API_KEY=sk-ant-…
AI_MODEL=claude-opus-5-5
```

Or any OpenAI-compatible API (OpenAI, Gemini, DeepSeek, OpenRouter, a local Ollama):

```bash
AI_PROVIDER=openai
AI_API_KEY=…
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-…
```

Without a model the page says the assistant is off (`ASSISTANT_DISABLED`). Using it takes
`assistant:use`, a key for people only, never for API keys. An organization's owner gives it to its
roles.

## A new route is a new tool

Every module you generate with `make:module` is available to the assistant at once. Give each route
a clear `@ApiOperation` summary: the model chooses its tool from it. To hide a route from the
assistant, add it to `EXCLUDED` in `modules/assistant/assistant-tools.ts`.

## Routes

```text
GET    /api/v1/assistant                               on or off, and this month's tokens
GET    /api/v1/assistant/conversations                 mine
POST   /api/v1/assistant/conversations                 { text }: ask in a new conversation
POST   /api/v1/assistant/conversations/:id/messages    { text }: ask in a conversation
POST   /api/v1/assistant/conversations/:id/confirm     { id }: run the proposed change
POST   /api/v1/assistant/conversations/:id/dismiss     do not run it
DELETE /api/v1/assistant/conversations/:id
```
