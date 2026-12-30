import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpError } from '@rawasi/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsForm } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsFormPage } from './CmsFormPage';
import { CmsFormsPage } from './CmsFormsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      forms: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        duplicate: vi.fn(),
        remove: vi.fn(),
      },
    },
  },
}));

const saved: CmsForm = {
  ...{ id: 'f1', name: 'طلب صيانة', fieldsCount: 2, messagesCount: 3, isContact: false },
  title: null,
  fields: [
    {
      ...{ id: 'who', kind: 'text', label: { ar: 'الاسم', en: 'Name' }, required: true },
      ...{ hint: null, placeholder: null, width: 'full', options: [], role: 'name' },
    },
    {
      ...{ id: 'mobile', kind: 'mobile', label: { ar: 'الجوال', en: null }, required: true },
      ...{ hint: null, placeholder: null, width: 'half', options: [], role: null },
    },
  ],
  button: { ar: 'أرسل', en: null },
  thanks: { ar: 'وصل طلبك', en: null },
  notifyEmails: ['team@acme.sa'],
  uses: [],
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};
const PATHS = ['/cms/forms/new', '/cms/forms/:id'];
const AT = { path: PATHS, at: '/cms/forms/f1' };
const question = (name: RegExp) => screen.getByRole('button', { name, expanded: false });

describe('the staff’s forms', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.forms)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.forms.get).mockResolvedValue(saved);
  });

  it('are listed with what each asks and brought', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.forms.list).mockResolvedValue({
      data: [{ ...saved, isContact: true }],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    renderScreen(<CmsFormsPage />);
    const row = (await screen.findByRole('rowheader', { name: /طلب صيانة/ })).closest('tr')!;
    expect(within(row).getByText('في صفحة التواصل')).toBeInTheDocument();
    expect(within(row).getByText('سؤالان')).toBeInTheDocument();
    expect(within(row).getByText('3 رسائل')).toBeInTheDocument();
    // Its own page says what shows it before it is deleted.
    expect(within(row).queryByRole('button', { name: /حذف/ })).toBeNull();
  });

  it('start with a name, a mobile and a message, and take a question of any kind', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.forms.create).mockResolvedValue(saved);
    renderScreen(<CmsFormPage />, { path: PATHS });
    await userEvent.type(screen.getByLabelText('اسم النموذج'), 'طلب موعد');
    await userEvent.click(screen.getByRole('button', { name: 'أضف سؤالًا' }));
    await userEvent.selectOptions(screen.getByLabelText('نوع السؤال'), 'checkboxes');
    // Tried before it is whole: nothing is sent, and what it lacks is said.
    await userEvent.click(screen.getByRole('button', { name: 'أضف النموذج' }));
    expect(screen.getByRole('alert')).toHaveTextContent('أكمل الأسئلة المحددة بالأحمر.');
    expect(api.cms.forms.create).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('السؤال'), 'أي يوم يناسبك؟');
    await userEvent.type(screen.getByLabelText('الخيار'), 'السبت');
    await userEvent.click(screen.getByRole('button', { name: 'أضف النموذج' }));
    await waitFor(() => expect(api.cms.forms.create).toHaveBeenCalled());
    const body = vi.mocked(api.cms.forms.create).mock.lastCall![0];
    expect(body).toMatchObject({ name: 'طلب موعد', title: null, notifyEmails: [] });
    expect(body.button).toEqual({ ar: 'أرسل الطلب', en: 'Send the request' });
    expect(body.fields.map((f) => [f.kind, f.label.ar, f.required, f.role])).toEqual([
      ['text', 'الاسم', true, 'name'],
      ['mobile', 'رقم الجوال', true, null],
      ['textarea', 'الرسالة', false, null],
      ['checkboxes', 'أي يوم يناسبك؟', true, null],
    ]);
    expect(body.fields[3]!.options).toEqual([
      { value: expect.any(String) as string, label: { ar: 'السبت', en: null } },
    ]);
  });

  it('keep a way to answer whoever sends them', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsFormPage />, AT);
    await userEvent.click(await screen.findByRole('button', { name: /^الجوال/ }));
    await userEvent.click(screen.getByRole('switch', { name: 'الإجابة مطلوبة' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/اجعل البريد أو الجوال مطلوبًا/);
    expect(api.cms.forms.update).not.toHaveBeenCalled();
  });

  it('keep each question’s number when it is changed, and show what the API refused', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.forms.update).mockRejectedValue(
      HttpError.fromBody(400, {
        ...{ statusCode: 400, error: 'Bad Request', message: 'x', path: '/', requestId: 'r' },
        timestamp: '2026-12-16T09:00:00.000Z',
        errors: [
          {
            ...{ code: 'CMS_FORM_INVALID', field: 'fields.0.role', message: 'x' },
            meta: { reason: 'role-taken' },
          },
        ],
      }),
    );
    renderScreen(<CmsFormPage />, AT);
    await screen.findByRole('heading', { name: 'طلب صيانة' });
    await userEvent.click(question(/^الاسم/));
    await userEvent.type(screen.getByLabelText('السؤال'), ' الكريم');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(screen.getByLabelText('ما هذه الإجابة؟')).toHaveAccessibleDescription(
        'سؤال آخر له هذا الدور.',
      ),
    );
    const [, body] = vi.mocked(api.cms.forms.update).mock.lastCall!;
    expect(body.fields![0]).toEqual({
      ...saved.fields[0],
      label: { ar: 'الاسم الكريم', en: 'Name' },
    });
    expect(body.fields![1]).toEqual(saved.fields[1]);
  });

  it('are not deleted while a page shows them: it is named, with the way to it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.forms.get).mockResolvedValue({
      ...saved,
      uses: [
        { kind: 'contact', id: null, title: null, locale: null },
        { kind: 'page', id: 'p1', title: 'الصيانة', locale: 'ar' },
      ],
    });
    renderScreen(<CmsFormPage />, AT);
    await userEvent.click(await screen.findByRole('button', { name: 'حذف' }));
    const asked = await screen.findByRole('dialog');
    expect(within(asked).getByRole('link', { name: /الصيانة/ })).toHaveAttribute(
      'href',
      '/cms/pages/p1',
    );
    expect(within(asked).getByRole('link', { name: 'صفحة التواصل' })).toBeInTheDocument();
    expect(within(asked).queryByRole('button', { name: 'نعم، احذف' })).toBeNull();
  });
});
