import { HttpError } from '@rawasi/http';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { renderScreen } from '@/test/render';
import { checkWith } from './checkWith';
import { TextField } from './fields';
import { AboutCard, FormSection, OpenRecord, RecordPage, type ListLink } from './RecordPage';
import { useRecord } from './useRecord';

interface City {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}
const RIYADH: City = {
  id: 'c1',
  name: 'الرياض',
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-10T09:00:00Z',
};
const get = vi.fn<(id: string) => Promise<City>>();
const create = vi.fn<(body: { name: string }) => Promise<City>>();
const update = vi.fn<(id: string, body: { name: string }) => Promise<City>>();
const remove = vi.fn<(id: string) => Promise<unknown>>();
const check = checkWith(z.object({ name: z.string().trim().min(1, 'common.required') }));

function Form({
  city,
  back,
  story,
}: {
  city: City | undefined;
  back: ListLink;
  story?: ReactNode;
}) {
  const form = useRecord({
    row: city,
    start: (c) => ({ name: c?.name ?? '' }),
    check,
    create,
    update,
    queryKey: ['cities'],
  });
  return (
    <RecordPage
      resource="cities"
      queryKey={['cities']}
      row={city}
      form={form}
      back={back}
      title={city ? city.name : 'مدينة جديدة'}
      submit="أضف المدينة"
      again
      remove={city && { run: () => remove(city.id), title: `حذف «${city.name}»؟` }}
      aside={city && <AboutCard row={city} />}
      story={story}
    >
      <FormSection title="البيانات">
        <TextField form={form} name="name" label="الاسم" />
      </FormSection>
    </RecordPage>
  );
}
const CityPage = () => (
  <OpenRecord queryKey={['cities']} read={get} back={{ to: '/cities', label: 'المدن' }}>
    {(city, back) => <Form city={city} back={back} />}
  </OpenRecord>
);
function Page() {
  const at = useLocation();
  if (at.pathname === '/cities') return <p>{`القائمة ${at.search}`}</p>;
  if (at.pathname.startsWith('/cities/')) return <CityPage />;
  // Another page, that a city was opened from.
  return <p>{`${at.pathname}${at.search} ${JSON.stringify(at.state)}`}</p>;
}
const show = (at: string | { pathname: string; state?: unknown }, permissions?: string[]) =>
  renderScreen(<Page />, {
    path: ['/cities', '/cities/new', '/cities/:id', '/campaigns/:id'],
    at,
    permissions,
  });

describe('a record on a page of its own', () => {
  beforeEach(() => {
    for (const fn of [get, create, update, remove]) fn.mockReset();
    get.mockResolvedValue(RIYADH);
  });

  it('is read, changed and saved, its save shown only while there is something to save', async () => {
    update.mockResolvedValue({ ...RIYADH, name: 'مدينة الرياض' });
    show('/cities/c1');
    const name = await screen.findByLabelText('الاسم');
    expect(get).toHaveBeenCalledWith('c1');
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'مدينة الرياض');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(update).toHaveBeenCalledWith('c1', { name: 'مدينة الرياض' });
    expect(await screen.findByText('حُفظت التغييرات.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    expect(name).toHaveValue('مدينة الرياض');
  });

  it('says what is wrong under its field, before the API sees it and after', async () => {
    show('/cities/new');
    await userEvent.click(screen.getByRole('button', { name: 'أضف المدينة' }));
    expect(await screen.findByText('هذا الحقل مطلوب.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText('الاسم')).toHaveFocus());
  });

  it('opens the new one’s page once added, or starts another', async () => {
    create.mockResolvedValue(RIYADH);
    show('/cities/new');
    await userEvent.type(screen.getByLabelText('الاسم'), 'الرياض');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ وأضف آخر' }));
    await waitFor(() => expect(screen.getByLabelText('الاسم')).toHaveValue(''));
    expect(get).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('الاسم'), 'الرياض');
    await userEvent.click(screen.getByRole('button', { name: 'أضف المدينة' }));
    await waitFor(() => expect(get).toHaveBeenCalledWith('c1'));
    expect(await screen.findByRole('heading', { level: 1, name: 'الرياض' })).toBeInTheDocument();
  });

  it('goes back to the list as it was left, and asks before losing what was typed', async () => {
    show({ pathname: '/cities/c1', state: { list: '?page=2' } });
    await userEvent.type(await screen.findByLabelText('الاسم'), ' الكبرى');
    await userEvent.click(screen.getByRole('link', { name: 'المدن' }));
    await userEvent.click(await screen.findByRole('button', { name: 'اخرج بلا حفظ' }));
    expect(await screen.findByText('القائمة ?page=2')).toBeInTheDocument();
  });

  it('goes back to the page that led to it, as that page was opened, when it asked for that', async () => {
    const lead = { to: '/campaigns/k1?days=7', label: 'حملة الصيف', state: { list: '?page=2' } };
    show({ pathname: '/cities/c1', state: { back: lead } });
    await screen.findByLabelText('الاسم');
    const back = screen.getByRole('link', { name: 'حملة الصيف' });
    expect(back).toHaveAttribute('href', '/campaigns/k1?days=7');
    await userEvent.click(back);
    expect(await screen.findByText('/campaigns/k1?days=7 {"list":"?page=2"}')).toBeInTheDocument();
  });

  it('tells what happened with it last, after what is known of it', () => {
    const back = { to: '/cities', label: 'المدن' };
    renderScreen(<Form city={RIYADH} back={back} story={<p>أضيفت إليها ثلاثة أحياء</p>} />);
    const aside = screen.getByRole('complementary');
    const story = screen.getByText('أضيفت إليها ثلاثة أحياء');
    expect(aside).not.toContainElement(story);
    expect(aside.compareDocumentPosition(story)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('is deleted after asking, then its list is shown', async () => {
    remove.mockResolvedValue(undefined);
    show('/cities/c1');
    await userEvent.click(await screen.findByRole('button', { name: 'حذف' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، احذف' }));
    expect(remove).toHaveBeenCalledWith('c1');
    expect(await screen.findByText('القائمة')).toBeInTheDocument();
  });

  it('shows someone who may only look the same page, with nothing to change', async () => {
    const { unmount } = show('/cities/c1', ['cities:view']);
    expect(await screen.findByLabelText('الاسم')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
    unmount();
    show('/cities/new', ['cities:view']);
    expect(await screen.findByText('لا تملك صلاحية لهذا.')).toBeInTheDocument();
  });

  it('says so when there is none by that address', async () => {
    get.mockRejectedValue(new HttpError({ status: 404, code: 'NOT_FOUND', message: 'Not found' }));
    show('/cities/nobody');
    expect(await screen.findByRole('heading', { name: 'لم نجد هذا السجل' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'المدن' })[0]).toHaveAttribute('href', '/cities');
  });
});
