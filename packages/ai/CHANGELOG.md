# @rawasi/ai

## 0.37.0

### Patch Changes

- @rawasi/server@0.37.0

## 0.36.0

### Minor Changes

- 6367d2e: The AI model is set in the admin, with what each feature cost this month in riyals and a limit for it.
  
  - **«نموذج الذكاء الاصطناعي»** (`ai-settings:view` and `update`): the provider, the model and its key, tried from the page; the key is sealed and never shown again. `AI_PROVIDER` and the rest of `AI_*` are used until one is chosen there.
  - **«استهلاك الذكاء الاصطناعي»** (`ai-usage:view` and `update`): the month's cost by feature and by day, and a limit for each feature and for the whole app. None is set until you write one. A model whose price is not known is counted at a dear one's and shown as an estimate until its price is written.
  - **`AiCalls`** (`modules/ai`) is how the API calls the model: `calls.ask('<feature>', …)`. New codes: `AI_DISABLED`, `AI_LIMIT_REACHED`. The assistant goes through it, and `AI_MONTHLY_TOKENS` holds for each organization as before.
  - **To do when upgrading:** `ai-model.ts` moved from `modules/assistant` to `modules/ai`, and a test that put its own model in `AI_MODEL`'s place puts a function that gives it in `MODEL_FROM`'s: `.overrideProvider(MODEL_FROM).useValue(() => model)`.
  - `@rawasi/ai`: `AnthropicModel` asks again without Claude's thinking when Claude no longer reads it (a conversation cut short, another day in `system`), and `OpenAiCompatibleModel` sends `max_completion_tokens` to OpenAI's own API, whose newer models refuse `max_tokens`.
  - `AI_BASE_URL` may be an address of the server's own network again (a local Ollama); one written in the admin never is.

### Patch Changes

- Updated dependencies [6dffddc]
  - @rawasi/server@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [389ada2]
  - @rawasi/server@0.35.0

## 0.34.0

### Patch Changes

- @rawasi/server@0.34.0

## 0.33.0

### Patch Changes

- @rawasi/server@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/server@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/server@0.32.0

## 0.31.0

### Patch Changes

- @rawasi/server@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/server@0.30.0

## 0.29.0

### Patch Changes

- @rawasi/server@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/server@0.28.0

## 0.27.0

### Minor Changes

- 7a37ae8: `@rawasi/ai`: prompt caching on Claude, on by default (`AnthropicModel`'s `cache: false` turns it
  off). Each turn of a tool loop or a conversation reads the tools, the system and what was said from
  Claude's cache, at a tenth of the price. `Usage.inputTokens` stays every input token billed, with
  `cachedInputTokens` and `cacheWriteTokens` beside it; an OpenAI-compatible provider's own cached
  tokens are read too. The starter's assistant counts cached tokens at a tenth against
  AI_MONTHLY_TOKENS.

### Patch Changes

- @rawasi/server@0.27.0

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- Updated dependencies [30ad3f9]
  - @rawasi/server@0.26.0

## 0.25.0

### Minor Changes

- 8c446ec: `@rawasi/ai`: Claude's thinking blocks (and any block the adapter does not read) come back as
  `{ type: 'provider', provider: 'anthropic', data }` and go back unchanged on the next request, as
  the current Claude models (which think on every request) need inside a tool loop; another
  provider's blocks are never sent to it. A refusal is `stopReason: 'refusal'` (OpenAI-compatible:
  `content_filter`), and `runAssistant` stops with `stopped: 'refused'`. Store the provider blocks
  with the conversation like the others.
  
  `@rawasi/mcp`: `x-organization-id` is passed to each tool call with the caller's credentials, so a
  tool acts in the organization the caller acts in.

### Patch Changes

- @rawasi/server@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/server@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/server@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/server@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/server@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/server@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [8ac78a6]
  - @rawasi/server@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/server@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/server@0.17.0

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
  - @rawasi/server@0.16.0
