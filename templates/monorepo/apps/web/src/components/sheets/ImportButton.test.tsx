import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpError } from '@rawasi/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SheetImportDetail } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ImportButton } from './ImportButton';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    spreadsheets: {
      template: vi.fn(),
      imports: vi.fn(),
      upload: vi.fn(),
      get: vi.fn(),
      check: vi.fn(),
      confirm: vi.fn(),
      problems: vi.fn(),
      discard: vi.fn(),
    },
  },
}));

const made = (over: Partial<SheetImportDetail> = {}): SheetImportDetail => ({
  id: 'i1',
  resource: 'invoices',
  fileName: 'فواتير.csv',
  size: 100,
  status: 'mapping',
  progress: 0,
  validRows: 0,
  invalidRows: 0,
  error: null,
  createdAt: '2026-12-19T09:00:00Z',
  finishedAt: null,
  fields: [
    { name: 'number', label: 'رقم الفاتورة', kind: 'string', required: true },
    { name: 'amount', label: 'المبلغ', kind: 'money', required: true },
  ],
  headers: ['رقم الفاتورة', ''],
  samples: [['أ-1', '1250']],
  columns: [{ field: 'number', column: 0 }],
  preview: [],
  problems: [],
  ...over,
});
const page = (data: SheetImportDetail[]) => ({
  data,
  meta: { total: data.length, page: 1, limit: 1, totalPages: 1 },
});
const onDone = vi.fn();
const open = async (permissions = ['spreadsheets:import', 'invoices:create']) => {
  renderScreen(<ImportButton resource="invoices" name="الفواتير" onDone={onDone} />, {
    permissions,
  });
  await userEvent.click(screen.getByRole('button', { name: 'استيراد' }));
};
const file = new File(['x'], 'فواتير.csv', { type: 'text/csv' });

describe('ImportButton', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { api } = await import('@/api/client');
    vi.mocked(api.spreadsheets.imports).mockResolvedValue(page([]));
    vi.mocked(api.spreadsheets.upload).mockResolvedValue(made());
  });

  it('goes from the file to its columns, the review, and the records saved', async () => {
    const { api } = await import('@/api/client');
    await open();
    await userEvent.upload(await screen.findByLabelText('اختر ملفًا'), file);
    expect(api.spreadsheets.upload).toHaveBeenCalledWith('invoices', file, 'فواتير.csv');

    // The amount's column has no name in the file: it is picked by its letter, before anything is checked.
    const amount = await screen.findByRole('combobox', { name: 'العمود في ملفك: المبلغ' });
    await userEvent.click(screen.getByRole('button', { name: 'افحص الصفوف' }));
    expect(screen.getByRole('alert')).toHaveTextContent('اختر عمودًا لكل حقل مطلوب: المبلغ');
    expect(api.spreadsheets.check).not.toHaveBeenCalled();
    await userEvent.selectOptions(amount, 'عمود B');
    expect(screen.getByText('1250')).toBeInTheDocument();

    vi.mocked(api.spreadsheets.check).mockResolvedValue(made({ status: 'checking', progress: 40 }));
    vi.mocked(api.spreadsheets.get).mockResolvedValue(
      made({
        status: 'ready',
        progress: 100,
        validRows: 1200,
        invalidRows: 1,
        preview: [{ line: 2, values: ['أ-1', '1250.00'] }],
        problems: [
          {
            line: 5,
            field: 'amount',
            label: 'المبلغ',
            value: 'مجاني',
            code: 'NOT_AN_AMOUNT',
            message: 'اكتب مبلغًا مثل 149.50',
          },
        ],
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'افحص الصفوف' }));
    expect(api.spreadsheets.check).toHaveBeenCalledWith('i1', [
      { field: 'number', column: 0 },
      { field: 'amount', column: 1 },
    ]);
    expect(await screen.findByText('يفحص الصفوف… 40%')).toBeInTheDocument();

    // Asked again a second later: the review.
    const save = await screen.findByRole('button', { name: 'احفظ 1,200 صف' }, { timeout: 3000 });
    const problems = screen.getByRole('region', { name: 'صفوف لن تُحفظ' });
    expect(within(problems).getByRole('rowheader', { name: '5' })).toBeInTheDocument();
    expect(within(problems).getByText('اكتب مبلغًا مثل 149.50')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '1250.00' })).toBeInTheDocument();

    vi.mocked(api.spreadsheets.confirm).mockResolvedValue(
      made({ status: 'done', validRows: 1200 }),
    );
    await userEvent.click(save);
    expect(await screen.findByText('حُفظ 1,200 صف.')).toBeInTheDocument();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('offers the import left halfway', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.spreadsheets.imports).mockResolvedValue(page([made({ status: 'ready' })]));
    vi.mocked(api.spreadsheets.get).mockResolvedValue(made({ status: 'ready', validRows: 3 }));
    await open();
    await userEvent.click(await screen.findByRole('button', { name: 'أكمله' }));
    expect(await screen.findByRole('button', { name: 'احفظ 3 صفوف' })).toBeInTheDocument();
  });

  it('says why a file is refused, and why an import stopped', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.spreadsheets.upload).mockRejectedValueOnce(
      new HttpError({ status: 400, code: 'SHEET_LOCKED', message: 'x' }),
    );
    await open();
    await userEvent.upload(await screen.findByLabelText('اختر ملفًا'), file);
    expect(await screen.findByRole('alert')).toHaveTextContent('محمي بكلمة مرور');
    vi.mocked(api.spreadsheets.upload).mockResolvedValue(
      made({ status: 'failed', error: 'SHEET_IMPORT_CONFLICT' }),
    );
    await userEvent.upload(screen.getByLabelText('اختر ملفًا'), file);
    expect(await screen.findByText(/تغيّر بعض ما تشير إليه الصفوف/)).toBeInTheDocument();
  });

  it('gives an import up', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.spreadsheets.discard).mockResolvedValue(undefined);
    await open();
    await userEvent.upload(await screen.findByLabelText('اختر ملفًا'), file);
    await userEvent.click(await screen.findByRole('button', { name: 'ألغِ الاستيراد' }));
    await waitFor(() => expect(api.spreadsheets.discard).toHaveBeenCalledWith('i1'));
    expect(await screen.findByLabelText('اختر ملفًا')).toBeInTheDocument();
  });

  it('shows only to someone who may import, and add to the module', () => {
    const { unmount } = renderScreen(
      <ImportButton resource="invoices" name="الفواتير" onDone={onDone} />,
      { permissions: ['spreadsheets:import'] },
    );
    expect(screen.queryByRole('button', { name: 'استيراد' })).toBeNull();
    unmount();
    renderScreen(<ImportButton resource="invoices" name="الفواتير" onDone={onDone} />, {
      permissions: ['invoices:create'],
    });
    expect(screen.queryByRole('button', { name: 'استيراد' })).toBeNull();
  });
});
