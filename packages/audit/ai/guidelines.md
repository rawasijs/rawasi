The activity log: who changed what, when.

- After a create, update or delete, record it: `{ entityType: '<resource>', entityId, action:
'created' | 'updated' | 'deleted' | …, before?, after?, scopeId? }` (`RecordInput`), with the
  transaction's client when inside one, so the entry commits or rolls back with the change.
- Only the changed fields are kept (`diffChanges`); secrets are always redacted (`ALWAYS_REDACTED`,
  `REDACTED`). Who acted and the request id come from the request's context, not from the caller.
- Entries are never edited or deleted by the app; `retentionCutoff` for a retention job.
- Persistence comes in through `AuditStore`: the project owns the table.
