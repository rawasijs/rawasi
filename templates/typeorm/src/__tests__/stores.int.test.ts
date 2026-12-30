import { DataSource, IsNull, Not } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditRecorder } from '@rawasi/audit';
import { decide, startApproval } from '@rawasi/approvals';
import { newOutboxEvent, relayOutbox } from '@rawasi/events';
import { OtpChallenges, RefreshTokens } from '@rawasi/nest-auth';
import { LogSender, Notifier } from '@rawasi/notify';
import { defineSetting, parsers, Settings } from '@rawasi/settings';
import { dispatchDelivery } from '@rawasi/webhooks';
import { parseWebhook } from '@rawasi/whatsapp';
import type { StoredInvoice, StoredSubscription } from '@rawasi/nest-subscriptions';
import { defaultOrganizationRoles } from '@rawasi/nest-organizations';
import { paymentFailed, renew, subscribe, type Plan } from '@rawasi/subscriptions';
import { ZatcaUnit } from '@rawasi/zatca';
import {
  LedgerAccountEntity,
  LedgerEntryError,
  MembershipEntity,
  NotificationDeliveryEntity,
  OrganizationEntity,
  OrganizationRoleEntity,
  OutboxEventEntity,
  RefreshTokenEntity,
  TEMPLATE_ENTITIES,
  TEMPLATE_MIGRATIONS,
  TypeOrmApprovalRepository,
  TypeOrmAuditStore,
  TypeOrmDeliveryLog,
  TypeOrmInAppNotifications,
  TypeOrmLedger,
  TypeOrmOrganizationResolver,
  TypeOrmOtpStore,
  TypeOrmOutboxStore,
  TypeOrmRefreshTokenStore,
  TypeOrmSequences,
  TypeOrmSettingsStore,
  TypeOrmSubscriptionStore,
  TypeOrmWebhookStore,
  TypeOrmWhatsAppMessages,
  TypeOrmZatcaUnitStore,
  WebhookDeliveryEntity,
  WebhookEndpointEntity,
} from '../index';

const ds = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: TEMPLATE_ENTITIES,
  migrations: TEMPLATE_MIGRATIONS,
  uuidExtension: 'pgcrypto',
  poolSize: 20,
});
const now = new Date('2026-12-14T09:00:00.000Z');

beforeAll(async () => {
  await ds.initialize();
  // This database belongs to the test run: start from no tables, then apply the migrations.
  await ds.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await ds.runMigrations();
});
afterAll(() => ds.destroy());

beforeEach(async () => {
  await ds.query(
    'TRUNCATE audit_logs, notifications, notification_deliveries, outbox_events, settings, webhook_deliveries, webhook_endpoints, refresh_tokens, otp_challenges, approval_requests, whatsapp_messages, sequences, journal_lines, journal_entries, ledger_accounts, zatca_units, subscription_payments, subscription_invoices, subscriptions, memberships, organization_roles, organizations CASCADE',
  );
});

describe('migrations', () => {
  it('match the entities exactly (no schema difference)', async () => {
    const pending = await ds.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });
  it('roll back and apply again', async () => {
    for (let i = 0; i < TEMPLATE_MIGRATIONS.length; i++) await ds.undoLastMigration();
    expect(
      await ds.query(
        `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'migrations'`,
      ),
    ).toEqual([{ n: 0 }]);
    await ds.runMigrations();
  });
});

describe('audit', () => {
  it('records inside the change’s transaction and reads history', async () => {
    const store = new TypeOrmAuditStore(ds);
    const audit = new AuditRecorder({
      store,
      context: () => ({ actor: { type: 'user', id: 'u1' }, requestId: 'r1' }),
      now: () => now,
    });
    await ds.transaction(async (tx) => {
      await audit.record(
        {
          entityType: 'Booking',
          entityId: 'b1',
          action: 'updated',
          before: { status: 'new' },
          after: { status: 'paid' },
        },
        tx,
      );
    });
    await expect(
      ds.transaction(async (tx) => {
        await audit.record(
          { entityType: 'booking', entityId: 'b1', action: 'deleted', before: { a: 1 } },
          tx,
        );
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    const rows = await store.history('booking', 'b1');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: 'updated',
      actorId: 'u1',
      requestId: 'r1',
      changes: [{ field: 'status', from: 'new', to: 'paid' }],
    });
  });
});

describe('notifications', () => {
  it('delivers in-app and logs every channel, masked', async () => {
    const inApp = new TypeOrmInAppNotifications(ds);
    const notifier = new Notifier({
      templates: [
        {
          key: 'booking.paid',
          sms: { body: { ar: 'تم الدفع {{id}}' } },
          inApp: { title: { ar: 'تم الدفع' }, body: { ar: '{{id}}' } },
        },
      ],
      sms: new LogSender(),
      inApp,
      layout: { brandName: 'X' },
      log: new TypeOrmDeliveryLog(ds),
    });
    await notifier.notify({
      templateKey: 'booking.paid',
      recipient: { userId: 'u1', phone: '+966551234567', locale: 'ar' },
      vars: { id: 'B-1' },
      subject: { type: 'booking', id: 'B-1' },
    });
    const bell = await inApp.list('u1', 1, 20);
    expect(bell).toMatchObject({ total: 1, unread: 1 });
    expect(await inApp.markRead('u1', 'all', now)).toBe(1);
    // The record's page lists what was sent about it, newest first.
    const about = await new TypeOrmDeliveryLog(ds).forSubject('booking', 'B-1', 10);
    expect(about.map((d) => [d.channel, d.status, d.subjectId]).sort()).toEqual([
      ['in_app', 'sent', 'B-1'],
      ['sms', 'sent', 'B-1'],
    ]);
    expect(await new TypeOrmDeliveryLog(ds).forSubject('booking', 'other', 10)).toEqual([]);
    const log = await ds.manager.find(NotificationDeliveryEntity, { order: { channel: 'ASC' } });
    expect(log.map((l) => [l.channel, l.status, l.recipient])).toEqual([
      ['in_app', 'sent', '***'],
      ['sms', 'sent', '+9665*****567'],
    ]);
  });
});

describe('outbox', () => {
  it('publishes committed events once, with two relays at the same time', async () => {
    const store = new TypeOrmOutboxStore(ds);
    await ds.transaction(async (tx) => {
      await store.insert(
        [1, 2, 3].map((i) => newOutboxEvent('booking.paid', { i }, { now })),
        tx,
      );
    });
    const published: unknown[] = [];
    const publish = (e: { payload: unknown }) => Promise.resolve(void published.push(e.payload));
    const [a, b] = await Promise.all([
      relayOutbox({ store, publish, now: () => now, batchSize: 2 }),
      relayOutbox({ store, publish, now: () => now, batchSize: 2 }),
    ]);
    const c = await relayOutbox({ store, publish, now: () => now });
    expect(a.published + b.published + c.published).toBe(3);
    expect(published).toHaveLength(3);
  });
  it('backs off a failure', async () => {
    const store = new TypeOrmOutboxStore(ds);
    await store.insert([newOutboxEvent('x', {}, { now })]);
    await relayOutbox({
      store,
      publish: () => Promise.reject(new Error('queue down')),
      now: () => now,
    });
    const row = await ds.manager.findOneOrFail(OutboxEventEntity, { where: {} });
    expect(row).toMatchObject({ attempts: 1, status: 'pending', lastError: 'queue down' });
    expect(row.nextAttemptAt!.getTime()).toBe(now.getTime() + 2000);
  });
});

describe('settings', () => {
  it('stores platform and scoped values', async () => {
    const level = defineSetting({
      key: 'inventory.lowStock',
      default: 5,
      scope: 'scoped',
      parse: parsers.int({ min: 0 }),
    });
    const settings = new Settings({ definitions: [level], store: new TypeOrmSettingsStore(ds) });
    await settings.set(level, 10);
    await settings.set(level, 3, { scopeId: 'm1', updatedBy: 'u1' });
    expect([await settings.get(level, 'm1'), await settings.get(level, 'm2')]).toEqual([3, 10]);
    await settings.reset(level, 'm1');
    expect(await settings.get(level, 'm1')).toBe(10);
  });
});

describe('webhooks', () => {
  it('fans out to subscribed endpoints, delivers, retries and pauses', async () => {
    const ok = await ds.manager.save(WebhookEndpointEntity, {
      url: 'https://hooks.example.com/ok',
      secretSealed: 'sealed:s1',
      events: ['booking.paid'],
      createdBy: 'u1',
    });
    await ds.manager.save(WebhookEndpointEntity, {
      url: 'https://hooks.example.com/other',
      secretSealed: 'sealed:s2',
      events: ['other'],
      createdBy: 'u1',
    });
    const store = new TypeOrmWebhookStore(ds, (sealed) => sealed.replace('sealed:', ''));
    expect(await store.enqueue('booking.paid', { bookingId: 'b1' }, null, now)).toBe(1);
    const due = await store.findDue(now, 10);
    expect(due[0]).toMatchObject({ endpointId: ok.id, secret: 's1', event: 'booking.paid' });
    const send = vi
      .fn()
      .mockResolvedValue({ ok: false, status: 500, durationMs: 3, error: 'http_500' });
    await dispatchDelivery(due[0]!, {
      store,
      send,
      headerPrefix: 'x',
      now: () => now,
      pauseThreshold: 1,
    });
    const row = await ds.manager.findOneOrFail(WebhookDeliveryEntity, { where: {} });
    expect(row).toMatchObject({ attempts: 1, status: 'retrying', lastStatusCode: 500 });
    expect(
      await ds.manager.findOneOrFail(WebhookEndpointEntity, { where: { id: ok.id } }),
    ).toMatchObject({ paused: true, consecutiveFailures: 1 });
  });
});

describe('auth stores', () => {
  it('rotates refresh tokens and catches reuse, racing included', async () => {
    const tokens = new RefreshTokens(new TypeOrmRefreshTokenStore(ds));
    const first = await tokens.issue('u1', now);
    const results = await Promise.all([
      tokens.rotate(first.token, now),
      tokens.rotate(first.token, now),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(
      await ds.manager.count(RefreshTokenEntity, { where: { revokedAt: Not(IsNull()) } }),
    ).toBeGreaterThan(0);
  });
  it('issues and checks one-time codes', async () => {
    const otp = new OtpChallenges(new TypeOrmOtpStore(ds));
    const issued = await otp.issue('+966551234567', 'login', now);
    if (!issued.ok) throw new Error('not issued');
    expect(await otp.verify('+966551234567', 'login', '000000x', now)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(await otp.verify('+966551234567', 'login', issued.code, now)).toEqual({ ok: true });
    expect(await otp.verify('+966551234567', 'login', issued.code, now)).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

describe('approvals', () => {
  it('saves decisions with a version so a stale write loses', async () => {
    const repo = new TypeOrmApprovalRepository(ds);
    const id = '00000000-0000-4000-8000-000000000001';
    await repo.create(
      startApproval({
        id,
        subjectType: 'expense',
        subjectId: 'e1',
        requesterId: 'sara',
        createdAt: now,
        steps: [{ name: 'Manager', approvers: [{ type: 'role', roleId: 'manager' }] }],
      }),
    );
    const loaded = (await repo.find(id))!;
    const { request } = decide(
      loaded.request,
      { id: 'omar', roleIds: ['manager'] },
      'approve',
      now,
    );
    expect(await repo.save(request, loaded.version)).toBe(true);
    expect(await repo.save(request, loaded.version)).toBe(false);
    expect((await repo.find(id))!.request).toMatchObject({
      status: 'approved',
      decisions: [{ actorId: 'omar', at: now }],
    });
  });
  it('lists the inbox by the current approvers and the history of a subject', async () => {
    const repo = new TypeOrmApprovalRepository(ds);
    const mk = (n: number, subjectType: string, roleId: string) =>
      startApproval({
        id: `00000000-0000-4000-8000-00000000001${n}`,
        subjectType,
        subjectId: 's1',
        requesterId: 'sara',
        createdAt: new Date(now.getTime() + n * 1000),
        steps: [{ name: 'One', approvers: [{ type: 'role', roleId }] }],
      });
    await repo.create(mk(1, 'expense', 'manager'), ['role:manager']);
    await repo.create(mk(2, 'leave', 'manager'), ['role:manager']);
    await repo.create(mk(3, 'expense', 'finance'), ['role:finance']);
    const page = await repo.inbox(['user:omar', 'role:manager'], { page: 1, limit: 1 });
    expect(page.total).toBe(2);
    expect(page.data.map((r) => r.subjectType)).toEqual(['expense']);
    expect(
      (await repo.inbox(['role:manager'], { page: 1, limit: 10, subjectType: 'leave' })).total,
    ).toBe(1);
    expect((await repo.inbox([], { page: 1, limit: 10 })).total).toBe(0);

    const loaded = (await repo.find(mk(1, 'expense', 'manager').id))!;
    const { request } = decide(
      loaded.request,
      { id: 'omar', roleIds: ['manager'] },
      'approve',
      now,
    );
    await repo.save(request, loaded.version, []);
    expect((await repo.inbox(['role:manager'], { page: 1, limit: 10 })).total).toBe(1);
    expect((await repo.forSubject('expense', 's1')).map((r) => r.status)).toEqual([
      'pending',
      'approved',
    ]);
  });
});

describe('whatsapp messages', () => {
  it('stores an inbound message once and statuses only forward', async () => {
    const repo = new TypeOrmWhatsAppMessages(ds);
    const [msg] = parseWebhook({
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: '1' },
                messages: [
                  {
                    from: '966551234567',
                    id: 'in1',
                    timestamp: '1765700000',
                    type: 'text',
                    text: { body: 'مرحبا' },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(await repo.saveInbound(msg as never)).toBe(true);
    expect(await repo.saveInbound(msg as never)).toBe(false);
    await repo.saveOutbound({
      phoneNumberId: '1',
      waMessageId: 'out1',
      to: '+966551234567',
      type: 'text',
      text: 'أهلاً',
      at: now,
    });
    expect(
      await repo.applyStatus({
        kind: 'status',
        phoneNumberId: '1',
        messageId: 'out1',
        status: 'read',
        recipient: '966551234567',
        at: now,
      }),
    ).toBe(true);
    expect(
      await repo.applyStatus({
        kind: 'status',
        phoneNumberId: '1',
        messageId: 'out1',
        status: 'delivered',
        recipient: '966551234567',
        at: now,
      }),
    ).toBe(false);
    expect(await repo.lastInboundAt('966551234567')).toEqual(new Date(1765700000 * 1000));
    expect(
      (await repo.thread('966551234567', { page: 1, limit: 10 })).data.map((m) => m.status),
    ).toEqual(['read', null]);
    const inbox = await repo.conversations({ page: 1, limit: 10 });
    expect(inbox).toMatchObject({
      total: 1,
      data: [{ contact: '966551234567', lastDirection: 'out', lastText: 'أهلاً', unanswered: 0 }],
    });
    expect((await repo.conversations({ page: 1, limit: 10, search: '96655' })).total).toBe(1);
    expect((await repo.conversations({ page: 1, limit: 10, search: '%' })).total).toBe(0);
  });
  it('keeps each business number’s conversations apart, with the customer’s name', async () => {
    const repo = new TypeOrmWhatsAppMessages(ds);
    const inbound = (pn: string, id: string, at: string) =>
      parseWebhook({
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: { phone_number_id: pn },
                  contacts: [{ wa_id: '966500000001', profile: { name: 'سارة' } }],
                  messages: [
                    { from: '966500000001', id, timestamp: at, type: 'text', text: { body: id } },
                  ],
                },
              },
            ],
          },
        ],
      })[0];
    await repo.saveInbound(inbound('pn-a', 'a1', '1765700000') as never);
    await repo.saveInbound(inbound('pn-b', 'b1', '1765700100') as never);
    expect(await repo.lastInboundAt('966500000001', 'pn-a')).toEqual(new Date(1765700000 * 1000));
    expect(await repo.lastInboundAt('966500000001', 'pn-c')).toBeNull();
    expect(await repo.lastInboundAt('966500000001')).toEqual(new Date(1765700100 * 1000));
    const a = await repo.conversations({ page: 1, limit: 10, phoneNumberId: 'pn-a' });
    expect(a).toMatchObject({
      total: 1,
      data: [{ contact: '966500000001', contactName: 'سارة', lastText: 'a1', unanswered: 1 }],
    });
    expect(
      (await repo.thread('966500000001', { page: 1, limit: 10, phoneNumberId: 'pn-b' })).data.map(
        (m) => m.text,
      ),
    ).toEqual(['b1']);
    expect((await repo.thread('966500000001', { page: 1, limit: 10 })).total).toBe(2);
  });
});

describe('sequences', () => {
  it('hands out unique numbers under concurrency', async () => {
    const seq = new TypeOrmSequences(ds);
    const numbers = await Promise.all(Array.from({ length: 20 }, () => seq.next('INV', '2026')));
    expect(new Set(numbers).size).toBe(20);
    expect(Math.max(...numbers)).toBe(20);
    expect(await seq.nextNumber('INV', 2026)).toBe('INV-2026-000021');
  });
});

describe('ledger', () => {
  it('posts balanced entries, refuses others, and sums a trial balance', async () => {
    const [cash, sales, vat] = await Promise.all(
      [
        ['1000', 'Cash', 'asset'],
        ['4000', 'Sales', 'revenue'],
        ['2200', 'VAT payable', 'liability'],
      ].map(([code, name, type]) =>
        ds.manager.save(LedgerAccountEntity, { code: code!, name: name!, type: type! }),
      ),
    );
    const ledger = new TypeOrmLedger(ds);
    await ledger.post({
      date: '2026-12-01',
      createdBy: 'u1',
      lines: [
        { accountId: cash!.id, debit: 11500, credit: 0 },
        { accountId: sales!.id, debit: 0, credit: 10000 },
        { accountId: vat!.id, debit: 0, credit: 1500 },
      ],
    });
    await expect(
      ledger.post({
        date: '2026-12-01',
        createdBy: 'u1',
        lines: [
          { accountId: cash!.id, debit: 100, credit: 0 },
          { accountId: sales!.id, debit: 0, credit: 90 },
        ],
      }),
    ).rejects.toBeInstanceOf(LedgerEntryError);
    const tb = await ledger.trialBalance('2027-01-01');
    expect(tb).toMatchObject({ totalDebit: 11500, totalCredit: 11500, balanced: true });
  });
});

describe('zatca units', () => {
  const seller = {
    name: 'Maximum Speed Tech Supply LTD',
    vatNumber: '399999999900003',
    crNumber: '1010010000',
    address: {
      street: 'Prince Sultan',
      buildingNumber: '2322',
      additionalNumber: '1234',
      district: 'Al-Murabba',
      city: 'Riyadh',
      postalCode: '23333',
      country: 'SA',
    },
  };

  it('keeps each unit’s record, and replaces it on save', async () => {
    const store = new TypeOrmZatcaUnitStore(ds);
    expect(await store.load('acct-1')).toBeNull();
    const unit = new ZatcaUnit({
      id: 'acct-1',
      store,
      secrets: { seal: (s) => s, open: (s) => s },
      now: () => now,
    });
    await unit.configure({ unit: { serial: 'till-01', location: 'RRRD2929' } }, seller);
    await expect(unit.state(seller)).resolves.toMatchObject({
      environment: 'sandbox',
      unit: { serial: 'till-01', location: 'RRRD2929' },
    });
    await store.save('acct-1', { environment: 'simulation', connected: false });
    expect(await store.load('acct-1')).toEqual({ environment: 'simulation', connected: false });
    expect(await store.load('acct-2')).toBeNull();
  });
});

describe('subscriptions', () => {
  const plans: Plan[] = [
    { key: 'basic', name: { ar: 'الأساسية' }, prices: [{ interval: 'month', amount: 9_900 }] },
  ];
  const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
  const started = (n: number, subscriberId: string, today: string) => {
    const made = subscribe(plans, { plan: 'basic', interval: 'month', quantity: 1 }, { today });
    const subscription: StoredSubscription = {
      ...made.subscription,
      id: id(n),
      subscriberId,
      card: null,
      createdAt: new Date(now.getTime() + n * 1000),
    };
    const invoice: StoredInvoice = {
      id: id(50 + n),
      subscriptionId: subscription.id,
      subscriberId,
      reason: 'subscribe',
      lines: made.invoice!.lines,
      total: made.invoice!.total,
      vat: made.invoice!.vat,
      status: 'open',
      paymentId: null,
      paymentReference: null,
      attempts: 0,
      attention: null,
      createdAt: subscription.createdAt,
      paidAt: null,
    };
    return { subscription, invoice };
  };

  it('keeps the state with its civil dates and card, saving with a version', async () => {
    const store = new TypeOrmSubscriptionStore(ds);
    const { subscription } = started(1, 'noura', '2026-01-31');
    await store.create(subscription);
    const loaded = (await store.find(subscription.id))!;
    expect(loaded).toEqual({ subscription, version: 0 });

    const card = { provider: 'moyasar', reference: { token: 'token_1' }, last4: '1111' };
    const paid = {
      ...subscription,
      status: 'active' as const,
      card,
      pendingChange: { plan: 'basic', interval: 'year' as const, quantity: 2 },
      discount: { type: 'percent' as const, value: 1_000, periodsLeft: null },
    };
    expect(await store.save(paid, 0)).toBe(true);
    expect(await store.save(paid, 0)).toBe(false);
    expect(await store.findBySubscriber('noura')).toEqual({ subscription: paid, version: 1 });
    expect(await store.findBySubscriber('sara')).toBeNull();

    const next = { ...started(2, 'noura', '2026-03-01').subscription };
    await store.create(next);
    expect((await store.findBySubscriber('noura'))!.subscription.id).toBe(next.id);
  });

  it('finds what the daily run has to do, page by page', async () => {
    const store = new TypeOrmSubscriptionStore(ds);
    const base = started(1, 'a', '2026-01-31').subscription;
    const active = { ...base, status: 'active' as const };
    const renewal = renew(plans, active, '2026-02-28').subscription;
    const failed = paymentFailed(renewal, '2026-02-28');
    await store.create(active); // its period ends 2026-02-28
    await store.create({ ...failed, id: id(2), subscriberId: 'b' }); // retried on 2026-03-01
    await store.create({ ...renewal, id: id(3), subscriberId: 'c', retryOn: '2026-03-01' });
    await store.create({ ...base, id: id(4), subscriberId: 'd' }); // incomplete
    await store.create({ ...active, id: id(5), subscriberId: 'e', status: 'canceled' });
    expect((await store.due('2026-02-27', null, 10)).map((s) => s.id)).toEqual([]);
    expect((await store.due('2026-02-28', null, 10)).map((s) => s.id)).toEqual([id(1)]);
    const first = await store.due('2026-03-01', null, 2);
    expect(first.map((s) => s.id)).toEqual([id(1), id(2)]);
    expect((await store.due('2026-03-01', id(2), 2)).map((s) => s.id)).toEqual([id(3)]);
    const page = await store.list({ page: 1, limit: 2, status: 'active' });
    expect(page.total).toBe(2);
  });

  it('settles an invoice once, and each payment once', async () => {
    const store = new TypeOrmSubscriptionStore(ds);
    const { subscription, invoice } = started(1, 'noura', '2026-01-31');
    await store.create(subscription);
    await store.createInvoice(invoice);
    expect(await store.findInvoice(invoice.id)).toEqual(invoice);
    expect(await store.openInvoice(subscription.id)).toEqual(invoice);

    const payment = {
      id: 'pay_1',
      invoiceId: invoice.id,
      provider: 'tap',
      kind: 'checkout' as const,
      outcome: 'pending' as const,
      reference: { paymentId: 'pay_1' },
      createdAt: now,
    };
    expect(await store.addPayment(payment)).toBe(true);
    expect(await store.addPayment(payment)).toBe(false);
    expect(await store.findPayment('pay_1')).toEqual(payment);
    expect(await store.findPayment('pay_2')).toBeNull();
    expect(await store.settlePayment('pay_1', 'succeeded')).toBe(true);
    expect(await store.settlePayment('pay_1', 'failed')).toBe(false);
    expect((await store.findPayment('pay_1'))!.outcome).toBe('succeeded');

    const paid = {
      ...invoice,
      status: 'paid' as const,
      paymentId: 'pay_1',
      paymentReference: { paymentId: 'pay_1' },
      paidAt: now,
    };
    expect(await store.saveInvoice(paid, 'open')).toBe(true);
    expect(await store.saveInvoice({ ...paid, status: 'void' }, 'open')).toBe(false);
    expect(await store.findInvoice(invoice.id)).toEqual(paid);
    expect(await store.openInvoice(subscription.id)).toBeNull();

    const later = {
      ...invoice,
      id: id(60),
      reason: 'renewal' as const,
      createdAt: new Date(now.getTime() + 60_000),
    };
    await store.createInvoice(later);
    const mine = await store.invoices('noura', { page: 1, limit: 1 });
    expect(mine).toEqual({ data: [later], total: 2 });
    expect((await store.invoices('sara', { page: 1, limit: 10 })).total).toBe(0);
  });
});

describe('organizations', () => {
  const KEYS = ['invoices:view', 'invoices:create', 'members:view'];
  const NOURA = '00000000-0000-4000-8000-000000000001';
  const SARA = '00000000-0000-4000-8000-000000000002';

  it('makes an organization with its roles and its owner, and reads a membership in one go', async () => {
    const organizations = new TypeOrmOrganizationResolver(ds);
    const { id, ownerRoleId } = await organizations.create({
      name: 'مؤسسة الرواسي',
      ownerId: NOURA,
      roles: defaultOrganizationRoles(KEYS),
    });
    expect(await organizations.resolve(NOURA, id)).toEqual({
      organization: { id, active: true },
      member: { roleId: ownerRoleId, isOwner: true, permissions: [] },
    });
    // Someone who is not a member, and an organization that is not there.
    expect(await organizations.resolve(SARA, id)).toEqual({
      organization: { id, active: true },
      member: null,
    });
    expect(await organizations.resolve(NOURA, SARA)).toEqual({ organization: null, member: null });

    const member = await ds.manager.findOneByOrFail(OrganizationRoleEntity, {
      organizationId: id,
      isDefault: true,
    });
    await ds.manager.insert(MembershipEntity, {
      organizationId: id,
      userId: SARA,
      roleId: member.id,
    });
    await ds.manager.update(OrganizationEntity, { id }, { isActive: false });
    expect(await organizations.resolve(SARA, id)).toEqual({
      organization: { id, active: false },
      member: { roleId: member.id, isOwner: false, permissions: ['invoices:view', 'members:view'] },
    });
  });

  it('keeps one membership per person and organization, and a role while members hold it', async () => {
    const organizations = new TypeOrmOrganizationResolver(ds);
    const { id, ownerRoleId } = await organizations.create({
      name: 'أخرى',
      ownerId: NOURA,
      roles: defaultOrganizationRoles(KEYS),
    });
    await expect(
      ds.manager.insert(MembershipEntity, {
        organizationId: id,
        userId: NOURA,
        roleId: ownerRoleId,
      }),
    ).rejects.toThrow();
    await expect(ds.manager.delete(OrganizationRoleEntity, { id: ownerRoleId })).rejects.toThrow();
    await ds.manager.delete(OrganizationEntity, { id });
    expect(await ds.manager.count(MembershipEntity)).toBe(0);
    expect(await ds.manager.count(OrganizationRoleEntity)).toBe(0);
  });

  it('refuses an organization without exactly one owners’ role, writing nothing', async () => {
    const organizations = new TypeOrmOrganizationResolver(ds);
    await expect(
      organizations.create({
        name: 'بلا مالك',
        ownerId: NOURA,
        roles: defaultOrganizationRoles(KEYS).filter((r) => !r.isOwner),
      }),
    ).rejects.toThrow(/exactly one owners/);
    expect(await ds.manager.count(OrganizationEntity)).toBe(0);
  });
});
