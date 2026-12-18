import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditEntry, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { AuditPage } from './AuditPage';
import { shownValue } from './values';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { audit: { list: vi.fn(), entityTypes: vi.fn() } },
}));

const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const renamed: AuditEntry = {
  id: 'a1',
  entityType: 'roles',
  entityId: '5f0c2b1e-0000-4000-8000-000000000001',
  action: 'updated',
  description: null,
  changes: [{ field: 'name', from: 'المبيعات', to: 'فريق المبيعات' }],
  snapshot: null,
  actorType: 'user',
  actorId: 'u1',
  actorName: 'سارة',
  at: '2026-12-18T09:00:00Z',
};

describe('AuditPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.audit.list).mockResolvedValue(page([renamed]));
    vi.mocked(api.audit.entityTypes).mockResolvedValue(['roles', 'invoices']);
  });

  it('shows who changed what, and the change itself', async () => {
    renderScreen(<AuditPage />);
    const row = (await screen.findByRole('rowheader', { name: 'سارة' })).closest('tr')!;
    expect(within(row).getByText('عدّل')).toBeInTheDocument();
    expect(within(row).getByText('roles')).toBeInTheDocument();
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
    expect(within(row).getByText(/فريق المبيعات/)).toBeInTheDocument();
  });

  it('asks the API for one action and one kind of record', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<AuditPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'حذف' }));
    await waitFor(() =>
      expect(api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ action: 'deleted' }),
      ),
    );
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'نوع السجل' }), 'invoices');
    await waitFor(() =>
      expect(api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ action: 'deleted', entityType: 'invoices' }),
      ),
    );
  });

  it('says so when nothing matches', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.audit.list).mockResolvedValue(page([]));
    renderScreen(<AuditPage />, { at: '/?action=deleted' });
    expect(await screen.findByText('لا نشاط يطابق.')).toBeInTheDocument();
  });
});

describe('shownValue', () => {
  it('shows text as it is, numbers and yes/no as text, the rest as JSON, empty as —', () => {
    expect(shownValue('نص')).toBe('نص');
    expect(shownValue(3)).toBe('3');
    expect(shownValue(false)).toBe('false');
    expect(shownValue(['a'])).toBe('["a"]');
    expect(shownValue(null)).toBe('—');
    expect(shownValue('')).toBe('—');
  });
});
