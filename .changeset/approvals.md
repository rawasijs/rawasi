---
'create-rawasi': minor
'@rawasi/make': minor
---

Approvals: the new `approvals` feature (`pnpm rawasi add approvals`; it needs `accounts`).

- **Kinds of requests** («طلب شراء», «إجازة») with their path, set in the web app with no code: who agrees at each step (people or roles), how many of them, and only over an amount.
- **People ask and others decide** under «الموافقات», with what waits counted in the menu and on the home page, an email and a notification at each turn, and a reminder every morning. Someone away hands theirs to another for some days.
- **Nobody approves their own request**, nor does a connected program approve any. A request with a step nobody could finish is refused as it is sent.
- **A module's own record waits for a yes** with `@Inject(APPROVALS)`: `kind()` once, then `ask()`; the `rawasi-approval` skill says how.
- Keys: `approvals:view`, `create`, `view-all` and `approval-types:*`. New organizations' members start with `approvals:create` beside what they could view.
