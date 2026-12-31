import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsCalendarPage } from './CmsCalendarPage';
import { WhenDialog } from './WhenDialog';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      calendar: vi.fn(),
      posts: { list: vi.fn(), publish: vi.fn() },
      pages: { publish: vi.fn() },
    },
  },
}));
const mocked = async () => vi.mocked((await import('@/api/client')).api.cms, { deep: true });
const entry = { kind: 'post', id: 'p1', title: 'افتتاح الفرع', locale: 'ar' } as const;

describe('the calendar', () => {
  beforeEach(async () => {
    const cms = await mocked();
    vi.clearAllMocks();
    cms.calendar.mockResolvedValue([
      { ...entry, state: 'scheduled', at: '2099-05-31T22:30:00.000Z' },
      {
        ...entry,
        id: 'p2',
        title: 'News',
        locale: 'en',
        state: 'published',
        at: '2099-06-03T06:00:00.000Z',
      },
    ]);
    cms.posts.list.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 12, totalPages: 0 },
    });
  });
  const open = (permissions?: string[]) =>
    renderScreen(<CmsCalendarPage />, {
      ...{ path: '/cms/calendar', at: '/cms/calendar?month=2099-06', permissions },
    });

  it('shows each entry on its day in Riyadh, whole weeks asked for', async () => {
    const { container } = open();
    const table = await screen.findByRole('table');
    expect(await within(table).findByText('افتتاح الفرع')).toBeInTheDocument();
    // Half past ten in the evening in UTC is the first of June there.
    const cell = container.querySelector('time[datetime="2099-06-01"]')!.closest('td')!;
    expect(within(cell).getByRole('link')).toHaveAttribute('href', '/cms/posts/p1');
    expect((await mocked()).calendar).toHaveBeenCalledWith({
      ...{ from: '2099-05-31', to: '2099-07-04' },
    });
    await userEvent.selectOptions(screen.getByLabelText('اللغة'), 'en');
    expect(within(table).queryByText('افتتاح الفرع')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'الشهر التالي' }));
    expect((await mocked()).calendar).toHaveBeenLastCalledWith({
      ...{ from: '2099-06-28', to: '2099-08-01' },
    });
  });

  it('offers no drafts to whoever may not publish', async () => {
    open(['cms-posts:view']);
    await screen.findByRole('table');
    expect(screen.queryByText('مسودات بلا موعد')).not.toBeInTheDocument();
    expect((await mocked()).posts.list).not.toHaveBeenCalled();
  });

  it('asks for the hour, its own kept, and schedules in Riyadh’s time', async () => {
    const onClose = vi.fn();
    renderScreen(
      <WhenDialog
        entry={{ ...entry, state: 'scheduled', at: '2099-05-31T22:30:00.000Z' }}
        day="2099-06-10"
        onClose={onClose}
      />,
    );
    expect(screen.getByLabelText('الساعة (بتوقيت الرياض)')).toHaveValue('01:30');
    await userEvent.click(screen.getByRole('button', { name: 'اعتمد الموعد' }));
    const [id, body] = (await mocked()).posts.publish.mock.calls[0]!;
    expect(id).toBe('p1');
    expect(new Date(body!.publishedAt!).toISOString()).toBe('2099-06-09T22:30:00.000Z');
    expect(onClose).toHaveBeenCalled();
  });
});
