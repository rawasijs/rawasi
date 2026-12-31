import type { TrashItem } from '@starter/api-types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { PlatformTrashPage } from './TrashPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: { trash: { list: vi.fn(), types: vi.fn(), restore: vi.fn(), purge: vi.fn() } },
  },
}));

const item: TrashItem = {
  id: 't1',
  type: 'cms-pages',
  typeLabel: 'صفحات الموقع',
  entityId: 'p1',
  title: 'من نحن',
  deletedAt: '2026-12-30T09:00:00.000Z',
  deletedBy: { id: 'u1', name: 'سارة' },
  expiresAt: '2027-01-29T09:00:00.000Z',
  editable: true,
};
const other: TrashItem = { ...item, id: 't2', title: 'عرض قديم', editable: false };

describe('what was deleted', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.trash.list).mockResolvedValue({
      data: [item, other],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(api.platform.trash.types).mockResolvedValue([
      { type: 'cms-pages', label: 'صفحات الموقع', count: 2 },
    ]);
    vi.mocked(api.platform.trash.restore).mockResolvedValue(undefined);
    vi.mocked(api.platform.trash.purge).mockResolvedValue(undefined);
  });

  it('brings one back in one press, only where the person may', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<PlatformTrashPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'استرجع من نحن' }));
    expect(api.platform.trash.restore).toHaveBeenCalledWith('t1');
    expect(await screen.findByText('رجع كما كان.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'استرجع عرض قديم' })).not.toBeInTheDocument();
  });

  it('says why one cannot come back', async () => {
    const { api } = await import('@/api/client');
    const { HttpError } = await import('@rawasi/http');
    vi.mocked(api.platform.trash.restore).mockRejectedValue(
      new HttpError({ status: 409, code: 'TRASH_TAKEN', message: 'taken' }),
    );
    renderScreen(<PlatformTrashPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'استرجع من نحن' }));
    expect(await screen.findByText(/غيّره هناك أولًا/)).toBeInTheDocument();
  });

  it('asks before one goes for good, and shows one kind at a time', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<PlatformTrashPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'احذف من نحن نهائيًا' }));
    expect(api.platform.trash.purge).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'نعم، احذفه نهائيًا' }));
    expect(api.platform.trash.purge).toHaveBeenCalledWith('t1');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'النوع' }), 'cms-pages');
    await waitFor(() =>
      expect(api.platform.trash.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'cms-pages' }),
      ),
    );
  });
});
