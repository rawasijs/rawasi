import type { PublicForm, PublicFormField, SectionBlock, Site } from '@starter/api-types';
import { CORE_SECTIONS, newSection } from '@rawasi/cms';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createRoutesStub, data } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MessageAnswer } from '../lib/contact';
import { SiteDetails } from '../lib/site';
import { tracking } from '../test/site';
import { PageArticle } from './Article';

const SENT = '8369049f-b137-4db4-be7e-9d2171edb5e5';
const FORM = 'c6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe2';
const PAGE = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const ask = (
  id: string,
  kind: PublicFormField['kind'],
  label: string,
  over: Partial<PublicFormField> = {},
): PublicFormField => ({
  ...{ id, kind, label, hint: null, placeholder: null, required: true, width: 'full' },
  ...{ options: [], role: null },
  ...over,
});
const DAYS = [
  { value: 'sat', label: 'السبت' },
  { value: 'sun', label: 'الأحد' },
];
const form: PublicForm = {
  id: FORM,
  title: 'طلب صيانة',
  fields: [
    ask('who', 'text', 'الاسم', { role: 'name', width: 'half' }),
    ask('mobile', 'mobile', 'الجوال', { hint: 'نتصل بك عليه' }),
    ask('city', 'select', 'المدينة', { options: [{ value: 'abha', label: 'أبها' }] }),
    ask('days', 'checkboxes', 'الأيام المناسبة', { required: false, options: DAYS }),
    ask('agree', 'consent', 'أوافق على [سياسة الخصوصية].'),
  ],
  button: 'أرسل الطلب',
  thanks: 'نتصل بك اليوم',
};

const answer = vi.fn<(form: FormData) => MessageAnswer>();
/** A page whose section names the form. */
function open(own: object = {}, consent: string | null = '/privacy', forms = [form]) {
  const section: SectionBlock = {
    ...newSection(CORE_SECTIONS.split),
    ...{ section: 'form', data: { form: FORM, asks: 'short', ...own } },
  };
  const page = { id: PAGE, title: 'الصيانة', summary: null, cover: null, media: [], forms };
  const site = {
    tracking: { ...tracking, consent: { ...tracking.consent, link: consent } },
  } as Site;
  const Stub = createRoutesStub([
    {
      path: '/repairs',
      action: async ({ request }) => {
        const reply = answer(await request.formData());
        return data(reply, { status: reply.errors?.status ?? 200 });
      },
      Component: () => (
        <SiteDetails value={site}>
          <PageArticle page={{ ...page, blocks: [section] }} />
        </SiteDetails>
      ),
    },
  ]);
  return render(<Stub initialEntries={['/repairs']} />);
}
const send = () => fireEvent.click(screen.getByRole('button', { name: 'أرسل الطلب' }));

beforeEach(() => void answer.mockReset().mockReturnValue({ at: 'form-0-data', sent: SENT }));
afterEach(cleanup);

describe('a form the staff built', () => {
  it('asks each question as its kind, in the place of the site’s own', () => {
    open();
    expect(screen.getByRole('heading', { name: 'طلب صيانة' })).toBeInTheDocument();
    expect(screen.getByLabelText('الاسم')).toHaveAttribute('autocomplete', 'name');
    const mobile = screen.getByLabelText('الجوال');
    expect(mobile).toHaveAttribute('type', 'tel');
    expect(mobile).toHaveAccessibleDescription('نتصل بك عليه');
    expect(screen.getByRole('combobox', { name: 'المدينة' })).toHaveValue('');
    const days = screen.getByRole('group', { name: /^الأيام المناسبة/ });
    expect(within(days).getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  it('names the privacy page without a link while the site has none', () => {
    open({}, null);
    expect(screen.getByLabelText('أوافق على سياسة الخصوصية.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('sends its answers by question, and gives its thanks in its place', async () => {
    open();
    fireEvent.change(screen.getByLabelText('الاسم'), { target: { value: 'سارة' } });
    fireEvent.click(screen.getByLabelText('السبت'));
    fireEvent.click(screen.getByLabelText('الأحد'));
    send();
    expect(await screen.findByRole('status')).toHaveTextContent('نتصل بك اليوم');
    const sent = answer.mock.lastCall![0];
    expect(Object.fromEntries(sent)).toMatchObject({
      ...{ form: FORM, pageId: PAGE, at: 'form-0-data', 'answers.who': 'سارة' },
    });
    expect(sent.getAll('answers.days[]')).toEqual(['sat', 'sun']);
  });

  it('keeps what was chosen when it is refused, and says what to correct', async () => {
    answer.mockReturnValue({
      at: 'form-0-data',
      values: { who: 'س', city: 'abha', days: ['sun'] },
      errors: { fields: { who: 'الاسم حرفان على الأقل.' }, form: null, status: 400 },
    });
    open();
    fireEvent.click(screen.getByLabelText('الأحد'));
    send();
    await waitFor(() => expect(screen.getByLabelText('الاسم')).toHaveFocus());
    expect(screen.getByLabelText('الاسم')).toHaveAccessibleDescription('الاسم حرفان على الأقل.');
    expect(screen.getByLabelText('الأحد')).toBeChecked();
  });

  it('takes the words of its section over its own, and leaves the site’s own form when it is gone', () => {
    open({ button: 'احجز زيارة', formTitle: 'زيارة مجانية' });
    expect(screen.getByRole('button', { name: 'احجز زيارة' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'زيارة مجانية' })).toBeInTheDocument();
    cleanup();
    open({}, null, []);
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
  });
});
