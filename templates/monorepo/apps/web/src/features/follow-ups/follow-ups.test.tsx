import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@rawasi/http';
import { paginated } from '@rawasi/shared';
import type { FollowUp, FollowUpEntry, Me } from '@starter/api-types';
import type * as Client from '@/api/client';
import { api, session } from '@/api/client';
import { renderScreen } from '@/test/render';
import { FollowUpCard } from './FollowUpCard';
import { FollowUpsPage } from './FollowUpsPage';
import { FollowUpStory } from './FollowUpStory';
import { MyFollowUpsCard } from './MyFollowUpsCard';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    followUps: {
      ...{ list: vi.fn(), counts: vi.fn(), assignees: vi.fn(), get: vi.fn(), update: vi.fn() },
      ...{ entries: vi.fn(), addNote: vi.fn(), removeNote: vi.fn() },
    },
  },
}));

// A Thursday.
const NOW = new Date('2026-12-24T09:00:00Z');
const RECORD = { entityType: 'cms-messages', entityId: 'm1' };
const NOURA = { id: 'u2', name: 'نورة', isActive: true };
const followUp = (over: Partial<FollowUp> = {}): FollowUp => ({
  ...RECORD,
  ...{ assignee: NOURA, dueOn: '2026-12-22', isLate: true, doneAt: null },
  subject: { name: 'سارة', about: 'سؤال عن الأسعار', phone: '+966551234567', email: null },
  page: '/cms/messages/m1',
  openedAt: '2026-12-20T09:00:00Z',
  ...over,
});
const NOBODYS = followUp({ assignee: null, dueOn: null, isLate: false });
const DONE = followUp({ isLate: false, doneAt: '2026-12-24T07:00:00Z' });
const entry = (over: Partial<FollowUpEntry>): FollowUpEntry => ({
  ...{ id: 'e1', kind: 'note', body: null, person: null, day: null },
  author: { id: 'u2', name: 'نورة' },
  createdAt: '2026-12-24T06:00:00Z',
  ...over,
});
const COUNTS = { now: 3, late: 2, coming: 4, unplanned: 5 };
const calls = api.followUps;

const signIn = (over: Partial<Me> = {}) =>
  session.start({
    ...{ accessToken: 'a', refreshToken: 'r', expiresIn: 900, refreshExpiresAt: '' },
    user: {
      ...{ id: 'u1', name: 'سعد', permissions: [], isAdmin: false, organizations: [] },
      ...over,
    } as unknown as Me,
  });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  sessionStorage.clear();
  signIn();
  for (const call of Object.values(calls)) vi.mocked(call).mockReset();
  vi.mocked(calls.list).mockResolvedValue(paginated([followUp()], 1, 1, 20));
  vi.mocked(calls.counts).mockResolvedValue(COUNTS);
  vi.mocked(calls.assignees).mockResolvedValue(paginated([{ id: 'u3', label: 'فهد' }], 1, 1, 15));
  vi.mocked(calls.get).mockResolvedValue(followUp());
  vi.mocked(calls.update).mockResolvedValue(followUp());
  vi.mocked(calls.entries).mockResolvedValue(paginated([], 0, 1, 10));
});
afterEach(() => {
  session.end();
  vi.useRealTimers();
});

describe('the list of follow-ups', () => {
  const show = (at = '/follow-ups', permissions?: string[]) =>
    renderScreen(<FollowUpsPage />, { path: '/follow-ups', at, permissions });
  const row = async (name: RegExp) =>
    within((await screen.findByRole('rowheader', { name })).closest('tr')!);

  it('opens on what waits today, says what is late, and opens each record on its own page', async () => {
    show();
    expect(
      await screen.findByRole('button', { name: 'اليوم 3 منها اثنتان متأخرتان', pressed: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بلا موعد 5' })).toBeInTheDocument();
    expect(calls.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, status: 'now' });
    const sara = await row(/سارة/);
    // rawasi:feature cms
    expect(sara.getByText('رسالة من الموقع')).toBeInTheDocument();
    // rawasi:end cms
    expect(sara.getByRole('link', { name: 'سارة' })).toHaveAttribute('href', '/cms/messages/m1');
    expect(sara.getByText('متأخرة منذ الثلاثاء، 22 ديسمبر')).toBeInTheDocument();
    expect(sara.getByRole('link', { name: 'راسل سارة على واتساب' })).toHaveAttribute(
      'href',
      'https://wa.me/966551234567',
    );
    await userEvent.click(screen.getByRole('button', { name: /^قادمة/ }));
    await waitFor(() =>
      expect(calls.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, status: 'coming' }),
    );
  });

  it('shows one person’s own, or nobody’s, counted the same', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'متابعاتي' }));
    await waitFor(() => expect(calls.counts).toHaveBeenLastCalledWith({ assignee: 'me' }));
    expect(calls.list).toHaveBeenLastCalledWith(expect.objectContaining({ assignee: 'me' }));
    await userEvent.click(screen.getByRole('button', { name: 'بلا مسؤول' }));
    await waitFor(() => expect(calls.counts).toHaveBeenLastCalledWith({ assignee: 'none' }));
    await userEvent.click(screen.getByRole('button', { name: /^شخص بعينه/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'فهد' }));
    await waitFor(() => expect(calls.counts).toHaveBeenLastCalledWith({ assignee: 'u3' }));
  });

  it('finishes with one from its row, and takes that back as it was', async () => {
    vi.mocked(calls.update).mockResolvedValue(DONE);
    show();
    vi.mocked(calls.list).mockResolvedValue(paginated([], 0, 1, 20));
    await userEvent.click(await screen.findByRole('button', { name: 'تمت متابعة سارة' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { done: true });
    expect(await screen.findByText('تمت متابعة سارة.')).toBeInTheDocument();
    // Its row is gone; the way back is not.
    expect(await screen.findByText('لا متابعة تنتظر اليوم.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { done: false, dueOn: '2026-12-22' });
    expect(await screen.findByText('فُتحت متابعة سارة من جديد.')).toBeInTheDocument();
  });

  it('opens one again, and says so when it could not be saved', async () => {
    vi.mocked(calls.list).mockResolvedValue(paginated([DONE], 1, 1, 20));
    vi.mocked(calls.update).mockRejectedValue(
      new HttpError({ status: 0, code: 'NETWORK_ERROR', message: 'offline' }),
    );
    show('/follow-ups?status=done');
    expect((await row(/سارة/)).getByText('تمت قبل ساعتين')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أعد فتح متابعة سارة' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { done: false });
    expect(
      await screen.findByText('لا اتصال بالخادم. تأكد من الإنترنت ثم أعد المحاولة.'),
    ).toBeInTheDocument();
  });

  it('still has one whose record was deleted, to be done with', async () => {
    vi.mocked(calls.list).mockResolvedValue(
      paginated([followUp({ subject: null, assignee: { ...NOURA, isActive: false } })], 1, 1, 20),
    );
    show();
    const gone = await row(/سجل محذوف/);
    expect(gone.queryByRole('link')).not.toBeInTheDocument();
    expect(gone.getByText('حسابه موقوف')).toBeInTheDocument();
    expect(gone.getByRole('button', { name: 'تمت متابعة سجل محذوف' })).toBeInTheDocument();
  });

  it('is only read by someone who may only look', async () => {
    show('/follow-ups', ['follow-ups:view']);
    await row(/سارة/);
    expect(screen.queryByRole('button', { name: /^تمت متابعة/ })).not.toBeInTheDocument();
  });
});

describe('the card beside a record', () => {
  const show = (permissions?: string[]) =>
    renderScreen(<FollowUpCard record={RECORD} />, { permissions });
  const card = async () => within(await screen.findByRole('region', { name: 'المتابعة' }));

  it('gives it to someone, or takes it, saved at once', async () => {
    vi.mocked(calls.get).mockResolvedValue(NOBODYS);
    vi.mocked(calls.update).mockResolvedValue(NOBODYS);
    show();
    await userEvent.click(await screen.findByRole('button', { name: /^المسؤول/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'فهد' }));
    // Only those who may open such a record are offered.
    expect(calls.assignees).toHaveBeenLastCalledWith(
      expect.objectContaining({ entityType: 'cms-messages' }),
    );
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { assigneeId: 'u3' });
    await userEvent.click(await screen.findByRole('button', { name: 'أتابعها أنا' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { assigneeId: 'u1' });
  });

  it('says when whoever has it has left, and lets nobody have it', async () => {
    vi.mocked(calls.get).mockResolvedValue(followUp({ assignee: { ...NOURA, isActive: false } }));
    show();
    expect(await screen.findByText('هذا الحساب موقوف، فأسندها إلى شخص آخر.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^المسؤول/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'بلا مسؤول' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { assigneeId: null });
  });

  it('sets the day in a press, or another once it is whole', async () => {
    show();
    const days = within(await screen.findByRole('group', { name: 'الموعد' }));
    expect((await card()).getByText('متأخرة')).toBeInTheDocument();
    await userEvent.click(days.getByRole('button', { name: 'الأحد القادم' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { dueOn: '2026-12-27' });
    await userEvent.click(await days.findByRole('button', { name: 'بلا موعد' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { dueOn: null });

    const other = days.getByLabelText('يوم آخر');
    expect(days.queryByRole('button', { name: 'حدده' })).not.toBeInTheDocument();
    await userEvent.clear(other);
    await userEvent.type(other, '2026-12-20');
    // A day gone by is not one to go back on.
    expect(days.getByRole('button', { name: 'حدده' })).toBeDisabled();
    await userEvent.clear(other);
    await userEvent.type(other, '2027-01-10');
    await userEvent.click(days.getByRole('button', { name: 'حدده' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { dueOn: '2027-01-10' });
  });

  it('is finished with, taken back, and opened again', async () => {
    vi.mocked(calls.update).mockResolvedValueOnce(DONE);
    show();
    await screen.findByRole('group', { name: 'الموعد' });
    vi.mocked(calls.get).mockResolvedValue(DONE);
    await userEvent.click(screen.getByRole('button', { name: 'تمت المتابعة' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { done: true });
    expect(await (await card()).findByText('تمت قبل ساعتين')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { done: false, dueOn: '2026-12-22' });
    cleanup();

    show();
    await userEvent.click(await screen.findByRole('button', { name: 'أعد فتحها' }));
    expect(calls.update).toHaveBeenLastCalledWith(RECORD, { done: false });
  });

  it('is read by someone who may only look, and not there for anyone else', async () => {
    const { unmount } = show(['follow-ups:view']);
    expect(await (await card()).findByText('نورة')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    unmount();
    show(['cms-messages:view']);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(calls.get).toHaveBeenCalledTimes(1);
  });
});

describe('the story of a record', () => {
  const show = (permissions?: string[]) =>
    renderScreen(<FollowUpStory record={RECORD} />, { permissions });

  it('tells what was written and decided, the older ones when asked for', async () => {
    vi.mocked(calls.entries).mockImplementation((_, { page } = {}) =>
      Promise.resolve(
        page === 1
          ? paginated(
              [
                entry({ body: 'اتصلت، ويناسبها المساء.' }),
                entry({ id: 'e2', kind: 'assigned', person: { id: 'u3', name: 'فهد' } }),
                entry({ id: 'e3', kind: 'planned', day: '2026-12-27' }),
              ],
              12,
              1,
              10,
            )
          : paginated(
              [
                // Pushed down to the next page by a note written since: told once.
                entry({ id: 'e3', kind: 'planned', day: '2026-12-27' }),
                entry({ id: 'e4', kind: 'assigned' }),
                entry({ id: 'e5', kind: 'done', author: null }),
              ],
              12,
              2,
              10,
            ),
      ),
    );
    show();
    const lines = () => screen.getAllByRole('listitem').map((l) => l.textContent);
    expect(await screen.findByText('اتصلت، ويناسبها المساء.')).toBeInTheDocument();
    expect(lines()[1]).toBe('أُسندت إلى فهد نورة · قبل 3 ساعات');
    expect(lines()[2]).toBe('حُدد موعدها: 27 ديسمبر 2026 نورة · قبل 3 ساعات');
    await userEvent.click(screen.getByRole('button', { name: 'الأقدم' }));
    await waitFor(() => expect(lines()).toHaveLength(5));
    expect(lines()[3]).toBe('أُسندت إلى شخص حُذف حسابه نورة · قبل 3 ساعات');
    // Nobody pressed it: the app did.
    expect(lines()[4]).toBe('تمت المتابعة قبل 3 ساعات');
    expect(screen.queryByRole('button', { name: 'الأقدم' })).not.toBeInTheDocument();
  });

  it('takes a note, kept while it is typed and until it is saved', async () => {
    const { unmount } = show();
    await userEvent.type(await screen.findByLabelText('أضف ملاحظة'), 'اتصلت ولم تجب');
    unmount();
    vi.mocked(calls.addNote).mockRejectedValueOnce(new Error('x')).mockResolvedValue(entry({}));
    show();
    const box = await screen.findByLabelText('أضف ملاحظة');
    expect(box).toHaveValue('اتصلت ولم تجب');
    await userEvent.type(box, '{Control>}{Enter}{/Control}');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(box).toHaveValue('اتصلت ولم تجب');
    await userEvent.click(screen.getByRole('button', { name: 'أضف ملاحظة' }));
    expect(calls.addNote).toHaveBeenLastCalledWith(RECORD, 'اتصلت ولم تجب');
    await waitFor(() => expect(box).toHaveValue(''));
    expect(screen.getByRole('button', { name: 'أضف ملاحظة' })).toBeDisabled();
  });

  it('gives a note up to whoever wrote it, after asking', async () => {
    vi.mocked(calls.entries).mockResolvedValue(
      paginated(
        [
          entry({ id: 'theirs', body: 'ملاحظة نورة' }),
          entry({ id: 'mine', body: 'ملاحظتي', author: { id: 'u1', name: 'سعد' } }),
        ],
        2,
        1,
        10,
      ),
    );
    vi.mocked(calls.removeNote).mockResolvedValue(undefined);
    show();
    await screen.findByText('ملاحظتي');
    await userEvent.click(screen.getByRole('button', { name: 'احذف الملاحظة' }));
    expect(calls.removeNote).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، احذف' }));
    expect(calls.removeNote).toHaveBeenCalledWith(RECORD, 'mine');
    cleanup();

    // An administrator may delete anyone's.
    signIn({ isAdmin: true });
    show();
    await screen.findByText('ملاحظتي');
    expect(screen.getAllByRole('button', { name: 'احذف الملاحظة' })).toHaveLength(2);
  });

  it('is read by someone who may only look, and not there for anyone else', async () => {
    const { unmount } = show(['follow-ups:view']);
    expect(await screen.findByText('لا ملاحظات بعد.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    unmount();
    show(['cms-messages:view']);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('a person’s own on the home page', () => {
  it('are today’s, each leading to its record and back', async () => {
    renderScreen(<MyFollowUpsCard />);
    const card = within(await screen.findByRole('region', { name: 'متابعاتي' }));
    expect(await card.findByRole('link', { name: /^سارة/ })).toHaveAttribute(
      'href',
      '/cms/messages/m1',
    );
    expect(calls.list).toHaveBeenCalledWith({ assignee: 'me', limit: 5 });
    expect(card.getByRole('link', { name: 'الكل' })).toHaveAttribute(
      'href',
      '/follow-ups?assignee=me',
    );
  });
});
