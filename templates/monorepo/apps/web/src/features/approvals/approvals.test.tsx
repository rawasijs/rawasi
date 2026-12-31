import type { ApprovalRequestDetail, ApprovalType } from '@starter/api-types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ApprovalPage } from './ApprovalPage';
import { ApprovalsPage } from './ApprovalsPage';
import { ApprovalTypePage } from './ApprovalTypePage';
import { DelegationPage } from './DelegationPage';
import { newStep, typeCheck, typeStart } from './type';
import { WaitingCard } from './WaitingCard';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    approvals: {
      ...{ list: vi.fn(), get: vi.fn(), create: vi.fn(), decide: vi.fn(), cancel: vi.fn() },
      ...{ delegation: vi.fn(), setDelegation: vi.fn(), endDelegation: vi.fn() },
      ...{ approvers: vi.fn(), kinds: vi.fn() },
      types: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    },
    // rawasi:feature attachments
    attachments: {
      list: vi.fn().mockResolvedValue([]),
    },
    // rawasi:end attachments
  },
}));

const page = <T,>(data: T[]) => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const request: ApprovalRequestDetail = {
  ...{ id: 'r1', typeName: 'طلب شراء', title: 'طابعة', amount: 900_000, status: 'pending' },
  requester: { id: 'u1', name: 'سارة' },
  ...{ stepName: 'المالية', step: 2, stepsCount: 2, details: 'لمكتب المبيعات', page: null },
  ...{ createdAt: '2026-12-30T09:00:00.000Z', closedAt: null, canDecide: true, canCancel: false },
  steps: [
    {
      ...{ name: 'المدير', state: 'done', required: 1 },
      approvers: [{ type: 'role', id: 'x1', name: 'المديرون' }],
      decisions: [
        {
          by: { id: 'u2', name: 'ناصر' },
          onBehalfOf: { id: 'u3', name: 'ماجد' },
          ...{ decision: 'approve', comment: 'تمام', at: '2026-12-30T10:00:00.000Z' },
        },
      ],
    },
    {
      ...{ name: 'المالية', state: 'current', required: 1, decisions: [] },
      approvers: [{ type: 'user', id: 'u4', name: null }],
    },
  ],
};
const type: ApprovalType = {
  ...{ id: 't1', name: 'طلب شراء', description: 'اكتب المورد', kind: null, asksAmount: true },
  steps: [
    {
      ...{ name: 'المدير', required: 1, above: null },
      approvers: [{ type: 'role', id: 'x1', name: 'المديرون' }],
    },
  ],
  ...{ isActive: true, createdAt: '2026-12-30T09:00:00Z', updatedAt: '2026-12-30T09:00:00Z' },
};

describe('approvals', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.clearAllMocks();
    vi.mocked(api.approvals.list).mockResolvedValue(page([request]));
    vi.mocked(api.approvals.get).mockResolvedValue(request);
    vi.mocked(api.approvals.types.list).mockResolvedValue(page([type]));
    vi.mocked(api.approvals.types.get).mockResolvedValue(type);
    vi.mocked(api.approvals.kinds).mockResolvedValue([]);
    vi.mocked(api.approvals.approvers).mockResolvedValue(
      page([
        { type: 'role', id: 'x1', name: 'المديرون', note: null },
        { type: 'user', id: 'u4', name: 'فهد', note: 'محاسب' },
      ]),
    );
  });

  it('opens on what waits for me; everyone’s only for who may see it', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<ApprovalsPage />, { permissions: ['approvals:view'] });
    expect(await screen.findByText('المالية (2 من 2)')).toBeInTheDocument();
    expect(api.approvals.list).toHaveBeenCalledWith(expect.objectContaining({ scope: 'waiting' }));
    expect(screen.queryByRole('button', { name: 'كل الطلبات' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'طلباتي' }));
    await waitFor(() =>
      expect(api.approvals.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ scope: 'mine' }),
      ),
    );
  });

  const open = (at: string) => renderScreen(<ApprovalPage />, { path: ['/a/new', '/a/:id'], at });

  it('shows the path and what each said, and is refused only with why', async () => {
    const { api } = await import('@/api/client');
    open('/a/r1');
    const path = await screen.findByRole('region', { name: 'مسار الموافقة' });
    expect(within(path).getByText('نيابة عن ماجد')).toBeInTheDocument();
    expect(within(path).getByText('تمام')).toBeInTheDocument();
    expect(within(path).getByText('لم يعد موجودًا')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أرفض' }));
    expect(screen.getByText('اكتب سبب الرفض.')).toBeInTheDocument();
    expect(api.approvals.decide).not.toHaveBeenCalled();

    vi.mocked(api.approvals.decide).mockImplementation(() => {
      const now = { ...request, status: 'rejected' as const, canDecide: false };
      vi.mocked(api.approvals.get).mockResolvedValue(now);
      return Promise.resolve(now);
    });
    await userEvent.type(screen.getByLabelText(/ملاحظة/), 'عندنا واحدة');
    await userEvent.click(screen.getByRole('button', { name: 'أرفض' }));
    expect(api.approvals.decide).toHaveBeenCalledWith('r1', {
      ...{ decision: 'reject', comment: 'عندنا واحدة' },
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'أوافق' })).not.toBeInTheDocument(),
    );
  });

  it('is asked for with an amount where its kind has one', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.approvals.create).mockResolvedValue(request);
    open('/a/new');
    expect(screen.queryByLabelText('المبلغ')).not.toBeInTheDocument();
    await userEvent.selectOptions(await screen.findByLabelText('نوع الطلب'), 'طلب شراء');
    expect(screen.getByText('اكتب المورد')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('ماذا تطلب'), 'طابعة');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الطلب' }));
    expect(api.approvals.create).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('المبلغ'), '٩٠٠٠');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الطلب' }));
    expect(api.approvals.create).toHaveBeenCalledWith({
      ...{ typeId: 't1', title: 'طابعة', details: null, amount: 900_000 },
    });
  });

  it('gives a step to a role and a person, once each', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.approvals.types.create).mockResolvedValue(type);
    renderScreen(<ApprovalTypePage />, { path: ['/t/new', '/t/:id'] });
    await userEvent.type(await screen.findByLabelText('الاسم'), 'سلفة');
    await userEvent.type(screen.getByLabelText('اسم الخطوة'), 'المدير');
    await userEvent.click(screen.getAllByRole('button', { name: 'نوع جديد' })[0]!);
    expect(await screen.findByText('اختر من يوافق.')).toBeInTheDocument();
    for (const name of ['المديرون', 'فهد']) {
      await userEvent.click(screen.getByRole('button', { name: /من يوافق/ }));
      await userEvent.click(await screen.findByRole('option', { name: new RegExp(name) }));
      expect(await screen.findByRole('button', { name: `أزل ${name}` })).toBeInTheDocument();
    }
    await userEvent.click(screen.getAllByRole('button', { name: 'نوع جديد' })[0]!);
    await waitFor(() => expect(api.approvals.types.create).toHaveBeenCalled());
    expect(vi.mocked(api.approvals.types.create).mock.calls[0]![0]).toMatchObject({
      name: 'سلفة',
      steps: [
        {
          ...{ name: 'المدير', required: 1, above: null },
          approvers: [
            { type: 'role', id: 'x1' },
            { type: 'user', id: 'u4' },
          ],
        },
      ],
    });
  });

  it('is handed to a person while away, and taken back', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.approvals.delegation).mockResolvedValue({
      delegation: {
        delegate: { id: 'u4', name: 'فهد' },
        ...{ startsOn: '2027-01-01', endsOn: '2027-01-10', isOn: true },
      },
    });
    vi.mocked(api.approvals.endDelegation).mockResolvedValue(undefined);
    renderScreen(<DelegationPage />);
    expect(await screen.findByText(/ينوب عنك الآن فهد/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أنهِ التفويض' }));
    // Only people stand in: a role is not offered.
    await userEvent.click(await screen.findByRole('button', { name: /النائب/ }));
    expect(await screen.findByRole('option', { name: /فهد/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /المديرون/ })).not.toBeInTheDocument();
  });

  it('waits on the home page', async () => {
    renderScreen(<WaitingCard />);
    expect(await screen.findByRole('link', { name: /طابعة/ })).toHaveAttribute(
      'href',
      '/approvals/r1',
    );
  });
});

describe('a kind of request', () => {
  const person = { type: 'user' as const, id: 'u1', name: 'فهد' };
  const values = { ...typeStart(undefined), name: 'سلفة' };

  it('needs a step for every amount, and enough people in each', () => {
    const step = { ...newStep(), name: 'المالية', approvers: [person] };
    expect(typeCheck({ ...values, steps: [step] }).body?.steps).toHaveLength(1);
    expect(typeCheck({ ...values, steps: [{ ...step, required: '2' }] }).errors.steps).toBeTruthy();
    const over = { ...step, above: '5000' };
    expect(typeCheck({ ...values, asksAmount: true, steps: [over] }).errors.steps).toBe(
      'approvals.types.always',
    );
    expect(
      typeCheck({ ...values, asksAmount: true, steps: [step, over] }).body?.steps[1]?.above,
    ).toBe(500_000);
    // Without an amount, a limit left behind counts for nothing.
    expect(typeCheck({ ...values, steps: [over] }).body?.steps[0]?.above).toBeNull();
  });
});
