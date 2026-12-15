import { PrismaClient } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditRecorder } from '@rawasi/audit';
import { decide, startApproval } from '@rawasi/approvals';
import { newOutboxEvent, relayOutbox } from '@rawasi/events';
import { OtpChallenges, RefreshTokens } from '@rawasi/nest-auth';
import { LogSender, Notifier } from '@rawasi/notify';
import { defineSetting, parsers, Settings } from '@rawasi/settings';
import { dispatchDelivery } from '@rawasi/webhooks';
import { parseWebhook } from '@rawasi/whatsapp';
import { ZatcaUnit } from '@rawasi/zatca';
import {
  LedgerEntryError,
  PrismaApprovalRepository,
  PrismaAuditStore,
  PrismaDeliveryLog,
  PrismaInAppNotifications,
  PrismaLedger,
  PrismaOtpStore,
  PrismaOutboxStore,
  PrismaRefreshTokenStore,
  PrismaSequences,
  PrismaSettingsStore,
  PrismaWebhookStore,
  PrismaWhatsAppMessages,
  PrismaZatcaUnitStore,
} from '../index';

const prisma = new PrismaClient();
const now = new Date('2026-12-14T09:00:00.000Z');

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE audit_logs, notifications, notification_deliveries, outbox_events, settings, webhook_deliveries, webhook_endpoints, refresh_tokens, otp_challenges, approval_requests, whatsapp_messages, sequences, journal_lines, journal_entries, ledger_accounts, zatca_units CASCADE',
  );
});
afterAll(() => prisma.$disconnect());

describe('audit', () => {
  it('records inside the change’s transaction and reads history', async () => {
    const store = new PrismaAuditStore(prisma);
    const audit = new AuditRecorder({
      store,
      context: () => ({ actor: { type: 'user', id: 'u1' }, requestId: 'r1' }),
      now: () => now,
    });
    await prisma.$transaction(async (tx) => {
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
      prisma.$transaction(async (tx) => {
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
    const inApp = new PrismaInAppNotifications(prisma);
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
      log: new PrismaDeliveryLog(prisma),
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
    const about = await new PrismaDeliveryLog(prisma).forSubject('booking', 'B-1', 10);
    expect(about.map((d) => [d.channel, d.status, d.subjectId]).sort()).toEqual([
      ['in_app', 'sent', 'B-1'],
      ['sms', 'sent', 'B-1'],
    ]);
    expect(await new PrismaDeliveryLog(prisma).forSubject('booking', 'other', 10)).toEqual([]);
    const log = await prisma.notificationDelivery.findMany({ orderBy: { channel: 'asc' } });
    expect(log.map((l) => [l.channel, l.status, l.recipient])).toEqual([
      ['in_app', 'sent', '***'],
      ['sms', 'sent', '+9665*****567'],
    ]);
  });
});

describe('outbox', () => {
  it('publishes committed events once, with two relays at the same time', async () => {
    const store = new PrismaOutboxStore(prisma);
    await prisma.$transaction(async (tx) => {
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
    const store = new PrismaOutboxStore(prisma);
    await store.insert([newOutboxEvent('x', {}, { now })]);
    await relayOutbox({
      store,
      publish: () => Promise.reject(new Error('queue down')),
      now: () => now,
    });
    const row = await prisma.outboxEvent.findFirstOrThrow();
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
    const settings = new Settings({ definitions: [level], store: new PrismaSettingsStore(prisma) });
    await settings.set(level, 10);
    await settings.set(level, 3, { scopeId: 'm1', updatedBy: 'u1' });
    expect([await settings.get(level, 'm1'), await settings.get(level, 'm2')]).toEqual([3, 10]);
    await settings.reset(level, 'm1');
    expect(await settings.get(level, 'm1')).toBe(10);
  });
});

describe('webhooks', () => {
  it('fans out to subscribed endpoints, delivers, retries and pauses', async () => {
    const ok = await prisma.webhookEndpoint.create({
      data: {
        url: 'https://hooks.example.com/ok',
        secretSealed: 'sealed:s1',
        events: ['booking.paid'],
        createdBy: 'u1',
      },
    });
    await prisma.webhookEndpoint.create({
      data: {
        url: 'https://hooks.example.com/other',
        secretSealed: 'sealed:s2',
        events: ['other'],
        createdBy: 'u1',
      },
    });
    const store = new PrismaWebhookStore(prisma, (sealed) => sealed.replace('sealed:', ''));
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
    const row = await prisma.webhookDelivery.findFirstOrThrow();
    expect(row).toMatchObject({ attempts: 1, status: 'retrying', lastStatusCode: 500 });
    expect(await prisma.webhookEndpoint.findUniqueOrThrow({ where: { id: ok.id } })).toMatchObject({
      paused: true,
      consecutiveFailures: 1,
    });
  });
});

describe('auth stores', () => {
  it('rotates refresh tokens and catches reuse, racing included', async () => {
    const tokens = new RefreshTokens(new PrismaRefreshTokenStore(prisma));
    const first = await tokens.issue('u1', now);
    const results = await Promise.all([
      tokens.rotate(first.token, now),
      tokens.rotate(first.token, now),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(
      await prisma.refreshToken.count({ where: { revokedAt: { not: null } } }),
    ).toBeGreaterThan(0);
  });
  it('issues and checks one-time codes', async () => {
    const otp = new OtpChallenges(new PrismaOtpStore(prisma));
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
    const repo = new PrismaApprovalRepository(prisma);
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
    const repo = new PrismaApprovalRepository(prisma);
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
    const repo = new PrismaWhatsAppMessages(prisma);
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
});

describe('sequences', () => {
  it('hands out unique numbers under concurrency', async () => {
    const seq = new PrismaSequences(prisma);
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
        prisma.ledgerAccount.create({ data: { code: code!, name: name!, type: type! } }),
      ),
    );
    const ledger = new PrismaLedger(prisma);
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
    const store = new PrismaZatcaUnitStore(prisma);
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
