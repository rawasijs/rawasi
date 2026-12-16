# TypeORM template

Entities, one migration per table, and repositories for every `@rawasi` store port, for a
TypeORM project. Tested here against PostgreSQL, including a check that the migrations and the
entities describe exactly the same schema (`src/__tests__/stores.int.test.ts`).

| Package                   | Port                            | Entity / migration                                                             | Repository                                                |
| ------------------------- | ------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `audit`                   | `AuditStore`                    | `AuditLogEntity` / `audit-logs`                                                | `TypeOrmAuditStore`                                       |
| `notify`                  | `InAppStore`, `DeliveryLog`     | `NotificationEntity`, `NotificationDeliveryEntity`                             | `TypeOrmInAppNotifications`, `TypeOrmDeliveryLog`         |
| `events`                  | `OutboxStore`                   | `OutboxEventEntity`                                                            | `TypeOrmOutboxStore`                                      |
| `settings`                | `SettingsStore`                 | `SettingEntity`                                                                | `TypeOrmSettingsStore`                                    |
| `webhooks`                | `WebhookStore`                  | `WebhookEndpointEntity`, `WebhookDeliveryEntity`                               | `TypeOrmWebhookStore`                                     |
| `nest-auth`               | `RefreshTokenStore`, `OtpStore` | `RefreshTokenEntity`, `OtpChallengeEntity`                                     | `TypeOrmRefreshTokenStore`, `TypeOrmOtpStore`             |
| `approvals`               | —                               | `ApprovalRequestEntity`                                                        | `TypeOrmApprovalRepository` (`ApprovalStore`, versioned)  |
| `whatsapp`                | —                               | `WhatsAppMessageEntity`                                                        | `TypeOrmWhatsAppMessages`                                 |
| `shared` `formatSequence` | —                               | `SequenceEntity`                                                               | `TypeOrmSequences`                                        |
| `accounting`              | —                               | `LedgerAccountEntity`, `JournalEntryEntity`, `JournalLineEntity`               | `TypeOrmLedger`                                           |
| `zatca`                   | `ZatcaUnitStore`                | `ZatcaUnitEntity` / `zatca-units`                                              | `TypeOrmZatcaUnitStore`                                   |
| `nest-subscriptions`      | `SubscriptionStore`             | `SubscriptionEntity`, `SubscriptionInvoiceEntity`, `SubscriptionPaymentEntity` | `TypeOrmSubscriptionStore` (versioned, each payment once) |
| `nest-organizations`      | `OrganizationResolver`          | `OrganizationEntity`, `OrganizationRoleEntity`, `MembershipEntity`             | `TypeOrmOrganizationResolver` (and `create`)              |

## Use it

1. Copy the entities you need (`src/entities/`) and register them in your `data-source.ts`.
2. Copy the matching files from `src/migrations/` into your migrations folder, keeping their
   order (parents before children: endpoints before deliveries, accounts and entries before lines).
   Rename the timestamps to come after your latest migration if you prefer.
3. Copy the repositories you need (`src/repositories/`). Each takes your `DataSource`; writes also
   accept a transaction's `EntityManager`.
4. Set `uuidExtension: 'pgcrypto'` on the DataSource: generated ids use `gen_random_uuid()`
   (built into PostgreSQL 13+).

```ts
// a Nest module
{ provide: AuditRecorder, inject: [DataSource], useFactory: (ds: DataSource) =>
    new AuditRecorder({ store: new TypeOrmAuditStore(ds), context: () => currentContext() }) },
```

Notes: money columns are `bigint` (halalas) with a transformer to `number`; `settings.scope` is
`''` for the whole platform. Written for TypeORM 0.3.

## Tests

```bash
TYPEORM_TEMPLATE_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/templates_typeorm pnpm --filter @rawasi/template-typeorm test
```

The test drops and recreates the `public` schema of that database: give it a database of its own.
