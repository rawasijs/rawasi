Models behind one port, and the assistant loop.

- `AiModel`: `AnthropicModel` (Claude) or `OpenAiCompatibleModel` (OpenAI, Gemini, DeepSeek,
  OpenRouter, a local Ollama); the provider, model and key are settings, not code. No SDK.
- `runAssistant({ model, system, messages, tools, isReadOnly, execute, onUsage })`: reads run as
  the person; a change is never run by the model, it comes back as one `proposal` the person
  confirms. Count `onUsage` against a budget.
- Store every content block as it came, `provider` blocks included (Claude's thinking): they go
  back unchanged on the next request. `trimHistory` keeps a tool call with its result.
- `stopped: 'refused'` when the model declined; `AiProviderError` when it failed: never show its
  `detail` to people.
