import type { JobQueue } from '@rawasi/nest-jobs';
import type { Notifier } from '@rawasi/notify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  readAt: null,
  createdAt: NOW,
  ...over,
});

describe('CmsMessagesService', () => {
  let repo: Mocked<ICmsMessagesRepository>;
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  let service: CmsMessagesService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(message()),
      create: vi.fn().mockResolvedValue(message()),
      setReadAt: vi.fn((_id: string, readAt: Date | null) => Promise.resolve(message({ readAt }))),
      delete: vi.fn(),
      notifyEmail: vi.fn().mockResolvedValue('info@acme.sa'),
    };
    jobs = { enqueue: vi.fn() };
    service = new CmsMessagesService(
      repo as unknown as ICmsMessagesRepository,
      jobs as unknown as JobQueue,
      () => NOW,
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
    });
    expect(jobs.enqueue).toHaveBeenCalledWith(CMS_MESSAGE_RECEIVED, { messageId: 'msg1' });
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
      vars: { name: 'سارة', mobile: '—', link: 'https://app.acme.sa/cms/messages' },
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
