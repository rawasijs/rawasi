---
'@rawasi/ai': minor
'create-rawasi': patch
'@rawasi/make': patch
---

`@rawasi/ai`: prompt caching on Claude, on by default (`AnthropicModel`'s `cache: false` turns it
off). Each turn of a tool loop or a conversation reads the tools, the system and what was said from
Claude's cache, at a tenth of the price. `Usage.inputTokens` stays every input token billed, with
`cachedInputTokens` and `cacheWriteTokens` beside it; an OpenAI-compatible provider's own cached
tokens are read too. The starter's assistant counts cached tokens at a tenth against
AI_MONTHLY_TOKENS.
