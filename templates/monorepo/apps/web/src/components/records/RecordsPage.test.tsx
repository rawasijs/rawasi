import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { api } from '@/api/client';
import { renderScreen } from '@/test/render';
import { RecordsPage } from './RecordsPage';
import type { Filter, Source } from './types';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { lookup: vi.fn() },
}));

interface City {
  id: string;
  name: string;
  kind: string;
  isPublished: boolean;
  position: number;
}
const RIYADH = { id: 'c1', name: 'الرياض', kind: 'big', isPublished: true, position: 1 };
const JEDDAH = { id: 'c2', name: 'جدة', kind: 'big', isPublished: false, position: 2 };

const list = vi.fn<Source<City>['list']>();
const remove = vi.fn<(id: string) => Promise<unknown>>();
const publish = vi.fn<(id: string, on: boolean) => Promise<unknown>>();
const move = vi.fn<(id: string, position: number) => Promise<unknown>>();

const FILTERS: Filter[] = [
  {
    kind: 'lookup',
    key: 'regionId',
    label: 'المنطقة',
    all: 'كل المناطق',
    resource: 'regions',
  },
  {
    kind: 'lookup',
    key: 'governorateId',
    label: 'المحافظة',
    all: 'كل المحافظات',
    resource: 'governorates',
    within: { key: 'regionId', locked: 'اختر المنطقة أولًا' },
  },
  { kind: 'tabs', key: 'kind', label: 'الحجم', options: [{ value: 'big', label: 'كبيرة' }] },
  { kind: 'published' },
];

/** Where the list sent the person, and what it handed over. */
function Opened() {
  const { pathname, state } = useLocation() as { pathname: string; state: unknown };
  return (
    <p>
      {pathname} {JSON.stringify(state)}
    </p>
  );
}

const Cities = () => (
  <RecordsPage<City>
    resource="cities"
    queryKey={['cities']}
    source={{ list, remove }}
    to="/cities"
    title="المدن"
    add="مدينة جديدة"
    empty="لا مدن بعد."
    icon="building"
    searchPlaceholder="ابحث باسم المدينة"
    lead={{ label: 'المدينة', title: (c) => c.name }}
    columns={[{ key: 'kind', label: 'الحجم', cell: (c) => c.kind }]}
    filters={FILTERS}
    siteLink={(c) => (c.isPublished ? `https://acme.sa/${c.id}` : null)}
    publish={{ of: (c) => c.isPublished, save: publish }}
    order={{ of: (c) => c.position, save: move }}
    removable={(c) => !c.isPublished}
  />
);
const Page = () => (useLocation().pathname === '/cities' ? <Cities /> : <Opened />);
const show = (at = '/cities', permissions?: string[]) =>
  renderScreen(<Page />, { path: ['/cities', '/cities/new', '/cities/:id'], at, permissions });
const row = async (name: string) =>
  (await screen.findByRole('rowheader', { name })).closest<HTMLElement>('tr')!;

describe('RecordsPage', () => {
  beforeEach(() => {
    for (const fn of [list, remove, publish, move]) fn.mockReset();
    list.mockResolvedValue({ data: [RIYADH, JEDDAH], meta: { total: 2 } });
    vi.mocked(api.lookup).mockResolvedValue({
      data: [{ id: 'r1', label: 'منطقة الرياض' }],
      meta: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
  });

  it('opens a record on a page of its own, from its name or anywhere on its row', async () => {
    const { unmount } = show('/cities?search=ري');
    expect(within(await row('الرياض')).getByRole('link', { name: 'الرياض' })).toHaveAttribute(
      'href',
      '/cities/c1',
    );
    await userEvent.click(within(await row('الرياض')).getByRole('cell', { name: 'big' }));
    // The page opened knows the list as it was, to go back to it.
    expect(await screen.findByText('/cities/c1 {"list":"?search=ري"}')).toBeInTheDocument();
    unmount();
    show();
    await userEvent.click(await screen.findByRole('link', { name: 'مدينة جديدة' }));
    expect(await screen.findByText('/cities/new {"list":""}')).toBeInTheDocument();
  });

  it('asks the API for what is searched and picked, a filter inside another shut until then', async () => {
    show();
    expect(await screen.findByRole('button', { name: /^المحافظة/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'كبيرة' }));
    await userEvent.click(screen.getByRole('button', { name: 'مخفي' }));
    await userEvent.click(screen.getByRole('button', { name: /^المنطقة/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'منطقة الرياض' }));
    await userEvent.type(screen.getByRole('searchbox'), 'جده');
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        search: 'جده',
        kind: 'big',
        isPublished: false,
        regionId: 'r1',
      }),
    );
    expect(screen.getByRole('button', { name: /^المحافظة/ })).toBeEnabled();
  });

  it('keeps one choice always made where its rows are only told of by it', async () => {
    list.mockResolvedValue({ data: [], meta: { total: 0 } });
    renderScreen(
      <RecordsPage<City>
        resource="cities"
        queryKey={['cities']}
        source={{ list }}
        title="المدن"
        empty="لا مدن بعد."
        icon="building"
        lead={{ label: 'المدينة', title: (c) => c.name }}
        columns={[]}
        filters={[
          {
            kind: 'tabs',
            key: 'days',
            label: 'الفترة',
            usual: '30',
            options: [
              { value: '7', label: 'أسبوع' },
              { value: '30', label: 'شهر' },
            ],
          },
        ]}
      />,
    );
    expect(await screen.findByRole('button', { name: 'شهر', pressed: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'الكل' })).not.toBeInTheDocument();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ days: '30' }));
    await userEvent.click(screen.getByRole('button', { name: 'أسبوع' }));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ days: '7' })),
    );
    // It hid nothing: the list has none yet, whatever the days.
    expect(await screen.findByText('لا مدن بعد.')).toBeInTheDocument();
  });

  describe('with its states above it', () => {
    const STATES = [
      { value: 'now', label: 'اليوم', count: 1200, alert: 'منها 3 متأخرة' },
      { value: 'later', label: 'لاحقًا' },
      { value: 'done', label: 'تمت', count: null },
    ];
    const filters: Filter[] = [
      {
        kind: 'tiles',
        key: 'state',
        label: 'الحالة',
        ...{ usual: 'now', searched: 'any', options: STATES },
      },
      {
        kind: 'lookup',
        key: 'regionId',
        label: 'المنطقة',
        all: 'كل المناطق',
        resource: 'regions',
        quick: { options: [{ value: 'mine', label: 'منطقتي' }], other: 'منطقة بعينها' },
      },
    ];
    const Stated = () =>
      useLocation().pathname === '/places' ? (
        <RecordsPage<City>
          resource="cities"
          queryKey={['cities']}
          source={{ list }}
          // Each opens where its own list keeps it; one of them nowhere.
          to={(c) => (c.id === 'c1' ? `/cities/${c.id}` : undefined)}
          title="الأماكن"
          empty="لا أماكن بعد."
          icon="building"
          searchPlaceholder="ابحث"
          lead={{ label: 'المدينة', title: (c) => c.name }}
          columns={[]}
          filters={filters}
        />
      ) : (
        <Opened />
      );
    const showStates = (at = '/places') =>
      renderScreen(<Stated />, { path: ['/places', '/cities/:id'], at });
    const asked = () => list.mock.lastCall![0];
    const pressed = () =>
      within(screen.getByRole('group', { name: 'الحالة' }))
        .getAllByRole('button')
        .flatMap((b, i) => (b.getAttribute('aria-pressed') === 'true' ? [STATES[i]!.value] : []));

    it('says how many are in each, and shows the one pressed', async () => {
      showStates();
      expect(
        await screen.findByRole('button', { name: 'اليوم 1,200 منها 3 متأخرة', pressed: true }),
      ).toBeInTheDocument();
      expect(asked()).toMatchObject({ state: 'now' });
      // Its number is on its way.
      await userEvent.click(screen.getByRole('button', { name: 'لاحقًا', pressed: false }));
      await waitFor(() => expect(asked()).toMatchObject({ state: 'later' }));
      expect(pressed()).toEqual(['later']);
    });

    it('looks for a name in all of them, until one is pressed', async () => {
      showStates('/places?state=later');
      await userEvent.type(await screen.findByRole('searchbox'), 'جدة');
      await waitFor(() => expect(asked()).toMatchObject({ search: 'جدة', state: 'any' }));
      expect(pressed()).toEqual([]);
      await userEvent.click(screen.getByRole('button', { name: /^اليوم/ }));
      await waitFor(() => expect(asked()).toMatchObject({ search: 'جدة', state: 'now' }));
      expect(pressed()).toEqual(['now']);
      // Typing on keeps the one pressed.
      await userEvent.type(screen.getByRole('searchbox'), ' ا');
      await waitFor(() => expect(asked()).toMatchObject({ search: 'جدة ا', state: 'now' }));
    });

    it('has the choices made most a press away, and the rest in the picker beside them', async () => {
      showStates();
      const quick = within(await screen.findByRole('group', { name: 'المنطقة' }));
      await userEvent.click(quick.getByRole('button', { name: 'منطقتي' }));
      await waitFor(() => expect(asked()).toMatchObject({ regionId: 'mine' }));
      await userEvent.click(screen.getByRole('button', { name: /^منطقة بعينها/ }));
      await userEvent.click(await screen.findByRole('option', { name: 'منطقة الرياض' }));
      await waitFor(() => expect(asked()).toMatchObject({ regionId: 'r1' }));
      expect(quick.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
      await userEvent.click(quick.getByRole('button', { name: 'كل المناطق' }));
      await waitFor(() => expect(asked()).not.toMatchObject({ regionId: 'r1' }));
    });

    it('opens each row where it is kept, and is what that page goes back to', async () => {
      showStates('/places?state=later');
      expect(within(await row('جدة')).queryByRole('link')).not.toBeInTheDocument();
      await userEvent.click(within(await row('الرياض')).getByRole('link', { name: 'الرياض' }));
      expect(
        await screen.findByText(
          '/cities/c1 {"back":{"to":"/places?state=later","label":"الأماكن","state":null}}',
        ),
      ).toBeInTheDocument();
    });
  });

  it('shows a row on the site, and takes it off', async () => {
    publish.mockResolvedValue(undefined);
    show();
    await userEvent.click(await screen.findByRole('switch', { name: 'جدة ظاهر في الموقع' }));
    expect(publish).toHaveBeenCalledWith('c2', true);
    expect(await screen.findByText('صار ظاهرًا في الموقع.')).toBeInTheDocument();
    expect(within(await row('الرياض')).getByRole('link', { name: /في الموقع/ })).toHaveAttribute(
      'href',
      'https://acme.sa/c1',
    );
  });

  it('deletes after asking, only what may be deleted', async () => {
    remove.mockResolvedValue(undefined);
    show();
    expect(await screen.findByRole('button', { name: 'حذف جدة' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف الرياض' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'حذف جدة' }));
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، احذف' }));
    expect(remove).toHaveBeenCalledWith('c2');
    expect(await screen.findByText('تم الحذف.')).toBeInTheDocument();
  });

  it('opens the whole list to put in order, with nothing to save until something moves', async () => {
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'رتّب' }));
    const dialog = await screen.findByRole('dialog', { name: 'ترتيب المدن' });
    expect(within(dialog).getByRole('button', { name: 'احفظ الترتيب' })).toBeDisabled();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, limit: 100 }));
  });

  it('says what the list is for while empty, and offers to clear a search with no match', async () => {
    list.mockResolvedValue({ data: [], meta: { total: 0 } });
    const { unmount } = show();
    expect(await screen.findByText('لا مدن بعد.')).toBeInTheDocument();
    unmount();
    show('/cities?search=لا');
    await userEvent.click(await screen.findByRole('button', { name: 'امسح البحث والتصفية' }));
    expect(await screen.findByText('لا مدن بعد.')).toBeInTheDocument();
  });

  it('shows someone who may only look no more than the list', async () => {
    show('/cities', ['cities:view']);
    expect(await row('الرياض')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'مدينة جديدة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'رتّب' })).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'جدة ظاهر في الموقع' })).toBeDisabled();
  });
});
