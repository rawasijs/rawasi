# @rawasi/audit

Activity log entries with field diffs and redaction.

```bash
pnpm add @rawasi/audit
```

```ts
const audit = new AuditRecorder({
  store: auditRepository,
  context: () => currentContext(),
  rules: { customer: { redact: ['phone'] } },
});
await audit.record({ entityType: 'task', entityId: id, action: 'updated', before, after }, tx);
```

Only changed fields are kept; passwords, tokens and secrets are always hidden; nothing is written
for an update that changed nothing.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
