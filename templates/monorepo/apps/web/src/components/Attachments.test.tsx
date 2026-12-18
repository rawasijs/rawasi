import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Attachment } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { Attachments } from './Attachments';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { attachments: { list: vi.fn(), upload: vi.fn(), file: vi.fn(), remove: vi.fn() } },
}));

const contract: Attachment = {
  id: 'a1',
  entityType: 'invoices',
  entityId: 'i1',
  fileName: 'عقد.pdf',
  contentType: 'application/pdf',
  size: 1536,
  uploadedBy: { id: 'u1', name: 'سارة' },
  createdAt: '2026-12-18T09:00:00Z',
};
const ALL = ['attachments:view', 'attachments:create', 'attachments:delete'];

describe('Attachments', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.attachments.list).mockResolvedValue([contract]);
  });

  it('lists a record’s files with who attached them and their size', async () => {
    renderScreen(<Attachments entityType="invoices" entityId="i1" />, { permissions: ALL });
    expect(await screen.findByText('عقد.pdf')).toBeInTheDocument();
    expect(screen.getByText('سارة · 2 KB')).toBeInTheDocument();
    const { api } = await import('@/api/client');
    expect(api.attachments.list).toHaveBeenCalledWith({ entityType: 'invoices', entityId: 'i1' });
  });

  it('attaches the file chosen to this record', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.attachments.upload).mockResolvedValue({
      ...contract,
      id: 'a2',
      fileName: 'صورة.png',
    });
    renderScreen(<Attachments entityType="invoices" entityId="i1" />, { permissions: ALL });
    const file = new File(['png'], 'صورة.png', { type: 'image/png' });
    await userEvent.upload(await screen.findByLabelText('أرفق ملفًا'), file);
    await waitFor(() =>
      expect(api.attachments.upload).toHaveBeenCalledWith(
        { entityType: 'invoices', entityId: 'i1' },
        file,
        'صورة.png',
      ),
    );
    expect(await screen.findByText('أُرفق صورة.png.')).toBeInTheDocument();
  });

  it('deletes after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.attachments.remove).mockResolvedValue(undefined);
    renderScreen(<Attachments entityType="invoices" entityId="i1" />, { permissions: ALL });
    await userEvent.click(await screen.findByRole('button', { name: 'احذف عقد.pdf' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'احذف الملف' }));
    await waitFor(() => expect(api.attachments.remove).toHaveBeenCalledWith('a1'));
  });

  it('shows nothing without attachments:view', () => {
    renderScreen(<Attachments entityType="invoices" entityId="i1" />, { permissions: [] });
    expect(screen.queryByRole('region', { name: 'المرفقات' })).toBeNull();
  });

  it('lists but neither adds nor deletes with attachments:view alone', async () => {
    renderScreen(<Attachments entityType="invoices" entityId="i1" />, {
      permissions: ['attachments:view'],
    });
    expect(await screen.findByText('عقد.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أرفق ملفًا' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'احذف عقد.pdf' })).toBeNull();
  });
});
