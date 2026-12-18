# @rawasi/ai

Claude / OpenAI-compatible models and the assistant loop.

```bash
pnpm add @rawasi/ai
```

```ts
const model = new AnthropicModel({ apiKey, model: 'claude-opus-5-5' }); // or OpenAiCompatibleModel
// Prompt caching is on: each turn re-reads the tools, system and conversation from Claude's cache
// (`usage.cachedInputTokens`); `cache: false` turns it off.
const result = await runAssistant({
  model,
  system,
  messages: trimHistory(history),
  tools,
  isReadOnly,
  execute,
  onUsage,
});
// result.text to show; result.proposal (if any) waits for the person's Yes
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
