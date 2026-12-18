---
'@rawasi/ai': minor
'@rawasi/mcp': patch
---

`@rawasi/ai`: Claude's thinking blocks (and any block the adapter does not read) come back as
`{ type: 'provider', provider: 'anthropic', data }` and go back unchanged on the next request, as
the current Claude models (which think on every request) need inside a tool loop; another
provider's blocks are never sent to it. A refusal is `stopReason: 'refusal'` (OpenAI-compatible:
`content_filter`), and `runAssistant` stops with `stopped: 'refused'`. Store the provider blocks
with the conversation like the others.

`@rawasi/mcp`: `x-organization-id` is passed to each tool call with the caller's credentials, so a
tool acts in the organization the caller acts in.
