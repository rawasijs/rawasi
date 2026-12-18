---
'create-rawasi': minor
'@rawasi/make': minor
---

The AI assistant, a feature of the starter (`assistant`, in the wizard or `pnpm rawasi add
assistant`): a person asks in their own words on «المساعد»; the model (`AI_PROVIDER`: Claude or
any OpenAI-compatible API, through @rawasi/ai) reads through the API's own routes as that person
(@rawasi/mcp's tools, only those their keys open, called over HTTP with their token and
organization); a change it wants is shown with its exact inputs and runs only on the person's Yes.
Each person's conversations, in the organization they act in; `AI_MONTHLY_TOKENS` caps an
organization's month (`assistant:use`, for people only).
