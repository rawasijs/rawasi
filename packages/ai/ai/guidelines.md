Models behind one port, and the assistant loop.

- `AiModel`: `AnthropicModel` (Claude) or `OpenAiCompatibleModel` (OpenAI, Gemini, DeepSeek,
  OpenRouter, a local Ollama); the provider, model and key are settings, not code. No SDK.
- Prompt caching is on by default (`AnthropicModel`'s `cache`): keep the start of every request the
  same (the tools in a fixed order, no timestamps early in `system`) so it is read from the cache;
  `usage.cachedInputTokens` shows it working.
- `runAssistant({ model, system, messages, tools, isReadOnly, execute, onUsage })`: reads run as
  the person; a change is never run by the model, it comes back as one `proposal` the person
  confirms. Count `onUsage` against a budget.
- Store every content block as it came, `provider` blocks included (Claude's thinking): they go
  back unchanged on the next request (Claude refuses its thinking once the conversation before it
  changed: `AnthropicModel` then asks again without it). `trimHistory` keeps a tool call with its result.
- `stopped: 'refused'` when the model declined; `AiProviderError` when it failed: never show its
  `detail` to people.
