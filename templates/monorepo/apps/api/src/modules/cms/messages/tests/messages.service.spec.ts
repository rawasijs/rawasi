import type { JobQueue } from '@rawasi/nest-jobs';
import type { Notifier } from '@rawasi/notify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
// rawasi:feature marketing
import type { IMarketing } from '../../../marketing/conversions/interfaces/marketing.interface';
// rawasi:end marketing
import { NOW, testEnv, type Mocked } from '../../common/tests/fixtures';
import type { ICmsMessagesRepository } from '../interfaces/messages.repository.interface';
import { MessageReceivedHandler } from '../jobs/message-received.handler';
import { CMS_MESSAGE_RECEIVED } from '../jobs/message-received.job';
import { CmsMessagesService } from '../messages.service';

const message = (over: object = {}) => ({
  id: 'msg1',
  name: 'سارة',
  email: 'sara@example.com',
  mobile: null,
  subject: null,
  body: 'أود معرفة الأسعار لو سمحتم',
  locale: 'ar',
  page: null,
  readAt: null,
  createdAt: NOW,
  ...over,
});
const PAGE = '8f2f0f3a-5f0b-4a5e-9d7e-2f4f1f0f3a5e';

describe('CmsMessagesService', () => {
  let repo: Mocked<ICmsMessagesRepository>;
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  // rawasi:feature marketing
  let marketing: Mocked<IMarketing>;
  // rawasi:end marketing
  let service: CmsMessagesService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(message()),
      hasPage: vi.fn().mockResolvedValue(true),
      create: vi.fn().mockResolvedValue(message()),
      setReadAt: vi.fn((_id: string, readAt: Date | null) => Promise.resolve(message({ readAt }))),
      delete: vi.fn(),
      notifyEmail: vi.fn().mockResolvedValue('info@acme.sa'),
    };
    jobs = { enqueue: vi.fn() };
    // rawasi:feature marketing
    marketing = { happened: vi.fn(), undone: vi.fn() };
    // rawasi:end marketing
    service = new CmsMessagesService(
      repo as unknown as ICmsMessagesRepository,
      jobs as unknown as JobQueue,
      () => NOW,
      // rawasi:feature marketing
      marketing as unknown as IMarketing,
      // rawasi:end marketing
    );
  });

  it('keeps a message and has it emailed in the background', async () => {
    expect(
      await service.receive({ name: 'سارة', email: 'Sara@Example.com', body: 'مرحبا بكم' }),
    ).toEqual({ id: 'msg1' });
    expect(repo.create).toHaveBeenCalledWith({
      name: 'سارة',
      email: 'sara@example.com',
      mobile: null,
      subject: null,
      body: 'مرحبا بكم',
      locale: 'ar',
      pageId: null,
    });
    expect(repo.hasPage).not.toHaveBeenCalled();
    expect(jobs.enqueue).toHaveBeenCalledWith(CMS_MESSAGE_RECEIVED, { messageId: 'msg1' });
  });

  it('keeps the page a request came from, or the request alone once that page is gone', async () => {
    const request = { name: 'نواف', mobile: '+966551234567', pageId: PAGE };
    await service.receive(request);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ pageId: PAGE, body: '' }));
    repo.hasPage.mockResolvedValue(false);
    await service.receive(request);
    expect(repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ pageId: null }));
    expect(jobs.enqueue).toHaveBeenCalledTimes(2);
  });

  it('lists one page’s messages when asked', async () => {
    await service.list({ page: 2, limit: 20, pageId: PAGE, status: 'new' });
    expect(repo.findPage).toHaveBeenCalledWith({
      ...{ search: undefined, status: 'new', pageId: PAGE },
      ...{ skip: 20, take: 20 },
    });
  });

  it('drops what a robot sends, refuses a message with no way to answer', async () => {
    const spam = { name: 'Bot', email: 'b@x.com', body: 'spam spam', website: 'x' };
    // Answered with a number like anyone's.
    expect((await service.receive(spam)).id).toMatch(/^[0-9a-f-]{36}$/);
    expect(repo.create).not.toHaveBeenCalled();
    await expect(service.receive({ name: 'نواف', body: 'مرحبا بكم' })).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_MESSAGE_CONTACT_REQUIRED' })],
    });
  });

  // rawasi:feature marketing
  it('says where each came from, and nothing of a robot', async () => {
    const source = { utmSource: 'snapchat' };
    const visitor = { ip: '203.0.113.9', userAgent: 'Mozilla/5.0' };
    await service.receive(
      { name: 'سارة', email: 'sara@example.com', pageId: PAGE, source },
      visitor,
    );
    expect(marketing.happened).toHaveBeenCalledWith({
      event: 'lead',
      entityType: 'cms-messages',
      entityId: 'msg1',
      source,
      visitor,
      pageId: PAGE,
    });
    await service.receive({ name: 'bot', email: 'bot@example.com', website: 'https://x.test' });
    expect(marketing.happened).toHaveBeenCalledTimes(1);
  });
  // rawasi:end marketing

  it('marks read and new again, writing only a change', async () => {
    await service.update('msg1', { read: true });
    expect(repo.setReadAt).toHaveBeenCalledWith('msg1', NOW);
    repo.findById.mockResolvedValue(message({ readAt: NOW }));
    repo.setReadAt.mockClear();
    await service.update('msg1', { read: true });
    expect(repo.setReadAt).not.toHaveBeenCalled();
    await service.update('msg1', { read: false });
    expect(repo.setReadAt).toHaveBeenCalledWith('msg1', null);
  });
});

describe('MessageReceivedHandler', () => {
  const ctx = { id: '1', name: 'cms-message-received', attempt: 1 } as never;

  it('emails the message to the site’s address, or to no one without one', async () => {
    const repo = {
      findById: vi.fn().mockResolvedValue(message()),
      notifyEmail: vi.fn().mockResolvedValue('info@acme.sa'),
    };
    const notifier = { notify: vi.fn().mockResolvedValue([{ status: 'sent' }]) };
    const handler = new MessageReceivedHandler(
      repo as never,
      notifier as unknown as Notifier,
      testEnv({ APP_URL: 'https://app.acme.sa/' }),
    );
    await handler.handle({ messageId: 'msg1' }, ctx);
    const [sent] = notifier.notify.mock.calls[0] as [{ templateKey: string; vars: object }];
    expect(sent).toMatchObject({
      templateKey: 'cms.message',
      recipient: { email: 'info@acme.sa', locale: 'ar' },
      channels: ['email'],
      vars: {
        ...{ name: 'سارة', mobile: '—', page: 'تواصل معنا', body: 'أود معرفة الأسعار لو سمحتم' },
        link: 'https://app.acme.sa/cms/messages/msg1',
      },
    });
    // From a page's form that asked for a name and a number alone.
    const page = { id: PAGE, title: 'عرض الشتاء' };
    repo.findById.mockResolvedValue(message({ mobile: '+966551234567', body: '', page }));
    await handler.handle({ messageId: 'msg1' }, ctx);
    expect(notifier.notify.mock.calls[1]![0]).toMatchObject({
      vars: { subject: 'عرض الشتاء', page: 'عرض الشتاء', body: '—' },
    });
    repo.notifyEmail.mockResolvedValue(null);
    notifier.notify.mockClear();
    await handler.handle({ messageId: 'msg1' }, ctx);
    expect(notifier.notify).not.toHaveBeenCalled();
  });

  it('throws when the email did not go, so the job tries again', async () => {
    const repo = {
      findById: vi.fn().mockResolvedValue(message()),
      notifyEmail: vi.fn().mockResolvedValue('info@acme.sa'),
    };
    const notifier = {
      notify: vi.fn().mockResolvedValue([{ status: 'failed', reason: 'smtp down' }]),
    };
    const handler = new MessageReceivedHandler(
      repo as never,
      notifier as unknown as Notifier,
      testEnv(),
    );
    await expect(handler.handle({ messageId: 'msg1' }, ctx)).rejects.toThrow('not emailed');
  });
});
