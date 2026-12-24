import { useState } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinkTarget, Site } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import type { PagePlace } from './context';
import type { PickedLink } from './LinkDialog';
import { LinkField } from './LinkField';
import { LinksOf } from './LinksOf';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    site: { details: vi.fn() },
    cms: { sections: vi.fn(), links: { list: vi.fn(), target: vi.fn() } },
  },
}));

const page = (path: string, title: string | null, more: Partial<LinkTarget> = {}): LinkTarget => ({
  path,
  title,
  kind: 'page',
  state: 'open',
  locale: 'ar',
  id: path,
  ...more,
});
const PLACES: PagePlace[] = [
  { id: 'a', name: 'باقات وأسعار', gist: 'باقاتنا', anchor: null, offered: true },
  { id: 'b', name: 'دعوة ختامية', gist: 'تواصل معنا', anchor: null, offered: false },
  { id: 'c', name: 'أسئلة شائعة', gist: '', anchor: 'الأسئلة', offered: true },
];

const picked = vi.fn();
function Form({
  start,
  targets,
  places,
  anchorOf,
}: {
  start: string;
  targets?: LinkTarget[];
  places?: PagePlace[];
  anchorOf?: (id: string) => string;
}) {
  const [value, setValue] = useState(start);
  return (
    <LinksOf locale="ar" targets={targets} places={places} anchorOf={anchorOf}>
      <LinkField
        label="وجهة الزر"
        value={value}
        onChange={(href, what?: PickedLink) => {
          picked(href, what?.title);
          setValue(href);
        }}
      />
    </LinksOf>
  );
}
const field = () => screen.getByRole('button', { name: /^وجهة الزر/ });
const open = () => userEvent.click(field());
const way = (name: string) => userEvent.click(screen.getByRole('radio', { name }));
const use = () => userEvent.click(screen.getByRole('button', { name: 'استخدم هذا الرابط' }));

describe('where a link leads', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    picked.mockReset();
    vi.mocked(api.cms.sections).mockResolvedValue({ sections: [], siteUrl: 'https://acme.sa' });
    vi.mocked(api.site.details).mockResolvedValue({
      whatsapp: '+966551234567',
      phone: null,
      email: 'hello@acme.sa',
    } as Site);
    vi.mocked(api.cms.links.target).mockReset().mockResolvedValue(page('/من-نحن', 'من نحن'));
    vi.mocked(api.cms.links.list)
      .mockReset()
      .mockResolvedValue({
        data: [
          page('/', 'الصفحة الرئيسية', { kind: 'own' }),
          page('/من-نحن', 'من نحن'),
          page('/blog/خبر', 'خبر الافتتاح', { kind: 'post', state: 'scheduled' }),
        ],
        meta: { total: 3, page: 1, limit: 15, totalPages: 1 },
      });
  });

  it('is a page found by its name, and shown by it', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<Form start="" />);
    expect(field()).toHaveTextContent('اختر إلى أين يذهب');
    await open();
    const list = await screen.findByRole('listbox', { name: 'في الموقع' });
    // One that visitors do not reach yet says so before it is picked.
    expect(within(list).getByRole('option', { name: /خبر الافتتاح/ })).toHaveTextContent('مجدولة');
    await userEvent.type(screen.getByRole('combobox'), 'نحن');
    await waitFor(() =>
      expect(api.cms.links.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'نحن', locale: 'ar', page: 1, limit: 15 }),
      ),
    );
    await userEvent.click(within(list).getByRole('option', { name: /من نحن/ }));
    expect(picked).toHaveBeenCalledWith('/من-نحن', 'من نحن');
    expect(field()).toHaveTextContent('من نحن');
    expect(field()).toHaveTextContent('/من-نحن');
    // Its name came with the list.
    expect(api.cms.links.target).not.toHaveBeenCalled();
  });

  it('says why visitors would find nothing there, as the API said it with the page', async () => {
    const { api } = await import('@/api/client');
    renderScreen(
      <Form start="/عروض" targets={[page('/عروض', 'عروض الصيف', { state: 'draft' })]} />,
    );
    expect(field()).toHaveTextContent('عروض الصيف');
    expect(field()).toHaveTextContent('مسودة');
    expect(api.cms.links.target).not.toHaveBeenCalled();
  });

  it('asks about a page it was not told of', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.links.target).mockResolvedValue(
      page('/old', null, { kind: 'site', state: 'missing', locale: null, id: null }),
    );
    renderScreen(<Form start="/old" />);
    expect(field()).toHaveTextContent('/old');
    await waitFor(() => expect(field()).toHaveTextContent('غير موجودة'));
  });

  it('is the site’s WhatsApp with a message, or another number', async () => {
    renderScreen(<Form start="" />);
    await open();
    await way('واتساب');
    expect(await screen.findByText('+966551234567')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/رسالة جاهزة/), 'أبغى عرض سعر');
    await use();
    expect(picked).toHaveBeenLastCalledWith(
      `/whatsapp?text=${encodeURIComponent('أبغى عرض سعر')}`,
      'راسلنا على واتساب',
    );
    expect(field()).toHaveTextContent('واتساب«أبغى عرض سعر»');

    await open();
    // It opens on what the link is now.
    expect(screen.getByRole('radio', { name: 'واتساب' })).toBeChecked();
    expect(screen.getByLabelText(/رسالة جاهزة/)).toHaveValue('أبغى عرض سعر');
    await userEvent.clear(screen.getByLabelText(/رسالة جاهزة/));
    await userEvent.click(screen.getByRole('radio', { name: 'رقم آخر' }));
    expect(screen.getByRole('button', { name: 'استخدم هذا الرابط' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('رقم الواتساب'), '+966 50 000 0000{Enter}');
    expect(picked).toHaveBeenLastCalledWith('https://wa.me/966500000000', 'راسلنا على واتساب');
    expect(field()).toHaveTextContent('+966500000000');
  });

  it('says when the site has no number to call yet', async () => {
    renderScreen(<Form start="" />);
    await open();
    await way('اتصال');
    expect(await screen.findByText(/لم يُضف بعد/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'أضفه من بيانات الموقع' })).toHaveAttribute(
      'href',
      '/cms/settings',
    );
    await use();
    expect(picked).toHaveBeenCalledWith('/call', 'اتصل بنا');
  });

  it('is a part of the page, given its name when it had none', async () => {
    const anchorOf = vi.fn(() => 'باقاتنا');
    renderScreen(<Form start="" places={PLACES} anchorOf={anchorOf} />);
    await open();
    await way('في هذه الصفحة');
    // Not the part the button is in.
    expect(screen.queryByText('تواصل معنا')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /باقات وأسعار/ }));
    expect(anchorOf).toHaveBeenCalledWith('a');
    expect(picked).toHaveBeenCalledWith('#باقاتنا', 'باقاتنا');
  });

  it('knows a part of the page that is gone', () => {
    renderScreen(<Form start="#الأسئلة" places={PLACES} />);
    expect(field()).toHaveTextContent('أسئلة شائعة');
    expect(field()).not.toHaveTextContent('غير موجودة');
    renderScreen(<Form start="#القديم" places={PLACES} />);
    expect(screen.getAllByRole('button', { name: /^وجهة الزر/ })[1]).toHaveTextContent(
      'غير موجودة',
    );
  });

  it('keeps an address of the site pasted whole as its page, and refuses what is not one', async () => {
    renderScreen(<Form start="" />);
    await open();
    await way('رابط آخر');
    await userEvent.type(screen.getByLabelText('الرابط'), 'javascript:alert(1)');
    expect(screen.getByText('ليس رابطًا صحيحًا')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'استخدم هذا الرابط' })).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('الرابط'));
    await userEvent.type(
      screen.getByLabelText('الرابط'),
      `https://acme.sa/${encodeURIComponent('من-نحن')}`,
    );
    // What it opens is said before it is used.
    expect(await screen.findByText('من نحن')).toBeInTheDocument();
    await use();
    expect(picked).toHaveBeenCalledWith('/من-نحن', null);
  });

  it('is taken off by its own button', async () => {
    renderScreen(<Form start="https://example.com/offer" />);
    expect(field()).toHaveTextContent('example.com');
    await userEvent.click(screen.getByRole('button', { name: 'أزل الرابط' }));
    expect(picked).toHaveBeenCalledWith('', undefined);
    expect(field()).toHaveTextContent('اختر إلى أين يذهب');
  });
});
