---
'@rawasi/ai': minor
'create-rawasi': minor
---

The AI model is set in the admin, with what each feature cost this month in riyals and a limit for it.

- **«نموذج الذكاء الاصطناعي»** (`ai-settings:view` and `update`): the provider, the model and its key, tried from the page; the key is sealed and never shown again. `AI_PROVIDER` and the rest of `AI_*` are used until one is chosen there.
- **«استهلاك الذكاء الاصطناعي»** (`ai-usage:view` and `update`): the month's cost by feature and by day, and a limit for each feature and for the whole app. None is set until you write one. A model whose price is not known is counted at a dear one's and shown as an estimate until its price is written.
- **`AiCalls`** (`modules/ai`) is how the API calls the model: `calls.ask('<feature>', …)`. New codes: `AI_DISABLED`, `AI_LIMIT_REACHED`. The assistant goes through it, and `AI_MONTHLY_TOKENS` holds for each organization as before.
- **To do when upgrading:** `ai-model.ts` moved from `modules/assistant` to `modules/ai`, and a test that put its own model in `AI_MODEL`'s place puts a function that gives it in `MODEL_FROM`'s: `.overrideProvider(MODEL_FROM).useValue(() => model)`.
- `@rawasi/ai`: `AnthropicModel` asks again without Claude's thinking when Claude no longer reads it (a conversation cut short, another day in `system`), and `OpenAiCompatibleModel` sends `max_completion_tokens` to OpenAI's own API, whose newer models refuse `max_tokens`.
- `AI_BASE_URL` may be an address of the server's own network again (a local Ollama); one written in the admin never is.
