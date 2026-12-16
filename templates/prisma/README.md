# Prisma template

Tables and repositories for every `@rawasi` store port, for a Prisma project. Copy what you use;
each repository is tested here against PostgreSQL (`src/__tests__/stores.int.test.ts`).

| Package                   | Port                            | Model(s)                                                              | Repository                                               |
| ------------------------- | ------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- |
| `audit`                   | `AuditStore`                    | `AuditLog`                                                            | `PrismaAuditStore`                                       |
| `notify`                  | `InAppStore`, `DeliveryLog`     | `Notification`, `NotificationDelivery`                                | `PrismaInAppNotifications`, `PrismaDeliveryLog`          |
| `events`                  | `OutboxStore`                   | `OutboxEvent`                                                         | `PrismaOutboxStore`                                      |
| `settings`                | `SettingsStore`                 | `Setting`                                                             | `PrismaSettingsStore`                                    |
| `webhooks`                | `WebhookStore`                  | `WebhookEndpoint`, `WebhookDelivery`                                  | `PrismaWebhookStore`                                     |
| `nest-auth`               | `RefreshTokenStore`, `OtpStore` | `RefreshToken`, `OtpChallenge`                                        | `PrismaRefreshTokenStore`, `PrismaOtpStore`              |
| `approvals`               | —                               | `ApprovalRequestRow`                                                  | `PrismaApprovalRepository` (`ApprovalStore`, versioned)  |
| `whatsapp`                | —                               | `WhatsAppMessage`                                                     | `PrismaWhatsAppMessages` (dedup, statuses forward only)  |
| `shared` `formatSequence` | —                               | `Sequence`                                                            | `PrismaSequences` (atomic numbers)                       |
| `accounting`              | —                               | `LedgerAccount`, `JournalEntry`, `JournalLine`                        | `PrismaLedger`                                           |
| `zatca`                   | `ZatcaUnitStore`                | `ZatcaUnitRow`                                                        | `PrismaZatcaUnitStore`                                   |
| `nest-subscriptions`      | `SubscriptionStore`             | `SubscriptionRow`, `SubscriptionInvoiceRow`, `SubscriptionPaymentRow` | `PrismaSubscriptionStore` (versioned, each payment once) |
| `nest-organizations`      | `OrganizationResolver`          | `OrganizationRow`, `OrganizationRoleRow`, `MembershipRow`             | `PrismaOrganizationResolver` (and `create`)              |

## Use it

1. Copy the models you need from `prisma/schema.prisma` into your schema, then one migration per
   table: `npx prisma migrate dev --name create_audit_logs`.
2. Copy `src/db.ts` and the repositories you need into your API (for example
   `src/common/persistence/`). Each takes your `PrismaClient`; writes also accept a transaction.
3. Wire them where the package asks for a store:

```ts
// app.module.ts (Nest)
{ provide: AuditRecorder, inject: [PrismaService], useFactory: (prisma) =>
    new AuditRecorder({ store: new PrismaAuditStore(prisma), context: () => currentContext() }) },
{ provide: RefreshTokens, inject: [PrismaService], useFactory: (prisma) => new RefreshTokens(new PrismaRefreshTokenStore(prisma)) },
```

Notes:

- Money columns are `BigInt` (halalas); repositories convert to `number` at the edge.
- `settings.scope` is `''` for the whole platform (a nullable column cannot be part of a key).
- `PrismaOutboxStore.claimDue` and `PrismaSequences` use raw SQL (`FOR UPDATE SKIP LOCKED`,
  `ON CONFLICT … RETURNING`): those are the parts Prisma's query API cannot do atomically.
- Written for Prisma 6 (`prisma-client-js`). On Prisma 7, change the generator to
  `prisma-client` with an `output` and pass the driver adapter to `new PrismaClient(...)`.

## Tests

```bash
PRISMA_TEMPLATE_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/templates_prisma pnpm --filter @rawasi/template-prisma test
```

Use an empty database made for this: the tests empty the tables they use.
