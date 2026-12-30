import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditEntry, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { AuditPage } from './AuditPage';
import { recordName, shownValue } from './values';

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
  entityLabel: 'الأدوار',
  entityId: '5f0c2b1e-0000-4000-8000-000000000001',
  action: 'updated',
  description: null,
  changes: [{ field: 'name', from: 'المبيعات', to: 'فريق المبيعات' }],
  snapshot: null,
  actorType: 'user',
  actorId: 'u1',
  actorName: 'سارة',
  // rawasi:feature connections
  via: null,
  // rawasi:end connections
  at: '2026-12-18T09:00:00Z',
};

describe('AuditPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.audit.list).mockResolvedValue(page([renamed]));
    vi.mocked(api.audit.entityTypes).mockResolvedValue(
      page([
        { id: 'roles', label: 'الأدوار' },
        { id: 'invoices', label: 'الفواتير' },
      ]),
    );
  });

  it('shows who changed what, and the change itself', async () => {
    renderScreen(<AuditPage />);
    const row = (await screen.findByRole('rowheader', { name: 'سارة' })).closest('tr')!;
    expect(within(row).getByText('عدّل')).toBeInTheDocument();
    expect(within(row).getByText('الأدوار')).toBeInTheDocument();
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
    expect(within(row).getByText(/فريق المبيعات/)).toBeInTheDocument();
  });

  // rawasi:feature connections

  it('names the program that did it for the person', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.audit.list).mockResolvedValue(page([{ ...renamed, via: 'Claude' }]));
    renderScreen(<AuditPage />);
    expect(await screen.findByText('عبر Claude')).toBeInTheDocument();
  });
  // rawasi:end connections

  it('asks the API for one action and one kind of record', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<AuditPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'حذف' }));
    await waitFor(() =>
      expect(api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ action: 'deleted' }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: /^نوع السجل/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'الفواتير' }));
    await waitFor(() =>
      expect(api.audit.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ action: 'deleted', entityType: 'invoices' }),
      ),
    );
    // Named by the API too, as an address opened again names it.
    expect(await screen.findByRole('button', { name: 'نوع السجل الفواتير' })).toBeInTheDocument();
  });

  it('says so when nothing matches', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.audit.list).mockResolvedValue(page([]));
    renderScreen(<AuditPage />, { at: '/?action=deleted' });
    expect(await screen.findByText('لا نشاط يطابق.')).toBeInTheDocument();
  });
});

describe('recordName', () => {
  it('is what the entry says, or what the record was made or deleted with', () => {
    const made = { ...renamed, action: 'created' as const, changes: [] };
    expect(recordName({ ...made, description: 'فاتورة INV-1' })).toBe('فاتورة INV-1');
    expect(recordName({ ...made, snapshot: { id: 'x', title: 'من نحن' } })).toBe('من نحن');
    expect(recordName({ ...made, snapshot: { name: { ar: 'رواسي' } } })).toBeNull();
    expect(recordName(renamed)).toBeNull();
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
