# @rawasi/mcp

## 0.25.0

### Patch Changes

- 8c446ec: `@rawasi/ai`: Claude's thinking blocks (and any block the adapter does not read) come back as
  `{ type: 'provider', provider: 'anthropic', data }` and go back unchanged on the next request, as
  the current Claude models (which think on every request) need inside a tool loop; another
  provider's blocks are never sent to it. A refusal is `stopReason: 'refusal'` (OpenAI-compatible:
  `content_filter`), and `runAssistant` stops with `stopped: 'refused'`. Store the provider blocks
  with the conversation like the others.
  
  `@rawasi/mcp`: `x-organization-id` is passed to each tool call with the caller's credentials, so a
  tool acts in the organization the caller acts in.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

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
