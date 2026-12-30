import type { Site } from '@starter/api-types';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, createRoutesStub, MemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { PublicPage } from '@starter/api-types';
import { blankItem, look, options, optionsWith, seo, tracking } from '../test/site';
import { Footer } from './Footer';
import { Header } from './Header';
import { Shell } from './Shell';

const site: Site = {
  locale: 'ar',
  name: 'أكمي',
  tagline: 'حلول رقمية',
  description: null,
  address: 'الرياض، حي العليا',
  logo: null,
  email: 'hello@acme.sa',
  phone: '+966112345678',
  whatsapp: '+966551234567',
  social: {
    x: 'https://x.com/acme',
    instagram: 'https://instagram.com/acme',
    tiktok: 'javascript:alert(1)',
  },
  offices: [],
  look,
  options,
  seo,
  tracking,
  words: {},
  menus: {
    header: [
      { label: 'الرئيسية', href: '/' },
      { label: 'من نحن', href: '/من-نحن' },
      {
        label: 'المدونة',
        href: '/blog',
        children: [{ label: 'الأخبار', href: '/blog/category/الأخبار' }],
      },
    ],
    footer: [{ label: 'سياسة الخصوصية', href: '/سياسة-الخصوصية' }],
  },
};

describe('the header', () => {
  const show = (header: Partial<Site['look']['header']>, film = false) =>
    render(
      <RouterProvider
        router={createMemoryRouter([
          {
            path: '*',
            element: (
              <Header
                site={{ ...site, look: { ...look, header: { ...look.header, ...header } } }}
                locale="ar"
                film={film}
              />
            ),
          },
        ])}
      />,
    );

  it('spaces its menu as the identity says, and opens a long list in columns', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ label: `فرع ${i + 1}`, href: `/b${i}` }));
    render(
      <RouterProvider
        router={createMemoryRouter([
          {
            path: '*',
            element: (
              <Header
                site={{
                  ...site,
                  menus: {
                    ...site.menus,
                    header: [{ label: 'الفروع', href: '/b', children: many }],
                  },
                  look: {
                    ...look,
                    header: {
                      ...look.header,
                      menuSpace: 'wide',
                      menuSize: 'small',
                      menuAlign: 'center',
                    },
                  },
                }}
                locale="ar"
              />
            ),
          },
        ])}
      />,
    );
    const [menu] = screen.getAllByRole('navigation', { name: 'القائمة الرئيسية' }) as [HTMLElement];
    expect(menu.querySelector('ul')).toHaveClass('gap-3', 'justify-center');
    const list = within(menu).getByRole('link', { name: 'فرع 8' }).closest('ul');
    expect(list).toHaveClass('grid');
    // The link itself first, then those under it, each once.
    expect(within(list!).getAllByRole('link')).toHaveLength(9);
  });

  it('holds what the identity says: its button and notice, no search, its ground', () => {
    show({
      ground: 'dark',
      search: false,
      language: false,
      sticky: false,
      button: { label: 'ابدأ', href: '/contact' },
      notice: { text: 'خصم لأول شهر', href: '/offer' },
    });
    expect(screen.getByRole('link', { name: 'ابدأ' })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: 'خصم لأول شهر' })).toHaveAttribute('href', '/offer');
    expect(screen.queryByRole('link', { name: 'بحث' })).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveClass('ground-dark', 'relative');
  });

  it('keeps its button in sight on a phone, search and the language in the menu', () => {
    const inMenu = () =>
      screen.getAllByRole('navigation', { name: 'القائمة الرئيسية' }).map((menu) =>
        within(menu)
          .queryAllByRole('link', { name: /^(بحث|English)$/ })
          .map((a) => a.textContent),
      );
    const { unmount } = show({});
    // Nothing to make room for: they stand in the bar on every screen.
    expect(inMenu()).toEqual([[], []]);
    unmount();
    show({ button: { label: 'احجز موعدك', href: '/contact' } });
    expect(screen.getByRole('link', { name: 'احجز موعدك' })).not.toHaveClass('hidden');
    expect(inMenu()).toEqual([[], ['بحث', 'English']]);
  });

  it('lies on a film the page opens with, until the page moves', () => {
    show({}, true);
    expect(screen.getByRole('banner')).toHaveClass('ground-dark', 'bg-transparent!');
    Object.defineProperty(window, 'scrollY', { value: 300, configurable: true });
    fireEvent.scroll(window);
    expect(screen.getByRole('banner')).not.toHaveClass('bg-transparent!');
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('marks the page shown in the menu and switches to its translation', async () => {
    const Stub = createRoutesStub([
      {
        path: '/:slug',
        Component: () => <Header site={site} locale="ar" />,
        HydrateFallback: () => null,
        loader: () => ({
          languages: [
            { locale: 'ar', path: `/${encodeURIComponent('من-نحن')}` },
            { locale: 'en', path: '/en/about-us' },
          ],
        }),
      },
    ]);
    render(<Stub initialEntries={[`/${encodeURIComponent('من-نحن')}`]} />);
    const switchLink = await screen.findByRole('link', { name: /English/ });
    expect(switchLink).toHaveAttribute('href', '/en/about-us');
    expect(switchLink).toHaveAttribute('hreflang', 'en');
    const menus = screen.getAllByRole('navigation', { name: 'القائمة الرئيسية' });
    for (const menu of menus) {
      expect(within(menu).getByRole('link', { name: 'من نحن' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(within(menu).getByRole('link', { name: 'الرئيسية' })).not.toHaveAttribute(
        'aria-current',
      );
    }
    // A menu's link is drawn as the admin wrote it (the browser encodes it when followed).
    expect(screen.getAllByRole('link', { name: 'الأخبار' })[0]).toHaveAttribute(
      'href',
      '/blog/category/الأخبار',
    );
  });

  it('switches to the same path in the other language when nothing better is known', async () => {
    const Stub = createRoutesStub([
      { path: '/en/search', Component: () => <Header site={site} locale="en" /> },
    ]);
    render(<Stub initialEntries={['/en/search']} />);
    const switchLink = await screen.findByRole('link', { name: /العربية/ });
    expect(switchLink).toHaveAttribute('href', '/search');
    expect(screen.getByRole('link', { name: 'Search' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('the footer', () => {
  it('lists the contact details, the accounts and the feed, and the year’s rights', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Footer site={site} locale="ar" year="2026" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'hello@acme.sa' })).toHaveAttribute(
      'href',
      'mailto:hello@acme.sa',
    );
    expect(screen.getByRole('link', { name: /\+966112345678/ })).toHaveAttribute(
      'href',
      'tel:+966112345678',
    );
    expect(screen.getByRole('link', { name: 'واتساب' })).toHaveAttribute(
      'href',
      'https://wa.me/966551234567',
    );
    const x = screen.getByRole('link', { name: 'إكس' });
    expect(x).toHaveAttribute('href', 'https://x.com/acme');
    expect(x).toHaveAttribute('rel', 'me noopener');
    expect(x).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'إنستغرام' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'تيك توك' })).toBeNull();
    expect(screen.getByRole('link', { name: /RSS/ })).toHaveAttribute('href', '/rss.xml');
    expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toBeInTheDocument();
    expect(screen.getByText('© 2026 أكمي. جميع الحقوق محفوظة.')).toBeInTheDocument();
  });

  it('opens each office on the map from the contact details, and shows nothing with none', () => {
    const show = (offices: Site['offices'], locale: 'ar' | 'en' = 'ar') =>
      render(
        <MemoryRouter initialEntries={[locale === 'en' ? '/en' : '/']}>
          <Footer
            // The offices alone are enough for the contact details to show.
            site={{ ...site, email: null, phone: null, whatsapp: null, address: null, offices }}
            locale={locale}
            year="2026"
          />
        </MemoryRouter>,
      );
    const riyadh = {
      name: 'فرع الرياض',
      address: 'حي العليا',
      mapUrl: 'https://maps.app.goo.gl/a1',
      phone: '011 234 5678',
    };
    const jeddah = { ...riyadh, name: 'فرع جدة', address: null, phone: null };
    const shown = show([riyadh, jeddah]);
    const list = within(screen.getByRole('list', { name: 'فروعنا' }));
    const link = list.getByRole('link', { name: /^فرع الرياض/ });
    expect(link).toHaveAttribute('href', 'https://maps.app.goo.gl/a1');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('حي العليا');
    expect(list.getByRole('link', { name: /011 234 5678/ })).toHaveAttribute(
      'href',
      'tel:0112345678',
    );
    expect(list.getAllByRole('link')).toHaveLength(3);
    shown.unmount();
    const english = show([riyadh], 'en');
    expect(screen.getByRole('list', { name: 'Our offices' })).toBeInTheDocument();
    english.unmount();
    show([]);
    expect(screen.queryByRole('list', { name: 'فروعنا' })).toBeNull();
    expect(screen.queryByText('وسائل التواصل')).toBeNull();
  });

  it('draws the rows chosen, split as they say, each cell’s items one under the other', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Footer
          site={{
            ...site,
            seo: {
              ...seo,
              business: {
                ...seo.business,
                hours: [{ days: ['Sa', 'Su'], opens: '07:00', closes: '01:00' }],
              },
            },
            look: {
              ...look,
              footer: {
                ...look.footer,
                legalLinks: true,
                rows: [
                  {
                    layout: '2-1',
                    ground: 'dark',
                    space: 'wide',
                    cells: [
                      {
                        phoneHidden: false,
                        items: [
                          { kind: 'hours', ...blankItem },
                          {
                            kind: 'text',
                            ...blankItem,
                            title: 'من نحن',
                            text: 'قهوة مختصة في الرياض',
                          },
                        ],
                      },
                      {
                        phoneHidden: true,
                        items: [
                          { kind: 'contact', ...blankItem, title: 'كلمنا' },
                          {
                            kind: 'button',
                            ...blankItem,
                            button: { label: 'اطلب الآن', href: '/contact' },
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          }}
          locale="ar"
          year="2026"
        />
      </MemoryRouter>,
    );
    expect([...container.querySelectorAll('footer h2')].map((h) => h.textContent)).toEqual([
      'ساعات العمل',
      'من نحن',
      'كلمنا',
    ]);
    expect(screen.getByText('السبت، الأحد')).toBeInTheDocument();
    expect(screen.getByText('07:00 – 01:00')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'روابط الموقع' })).toBeNull();
    expect(screen.getByRole('link', { name: 'اطلب الآن' })).toHaveAttribute('href', '/contact');
    const [wide, narrow] = container.querySelectorAll('footer .grid > div');
    expect(wide?.parentElement).toHaveClass('sm:grid-cols-[2fr_1fr]', 'py-20');
    expect(narrow).toHaveClass('max-sm:hidden');
    // The footer menu beside the rights line.
    expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toBeInTheDocument();
  });

  it('shows the licences with their numbers, pictures, and the place on the map', () => {
    const media = (name: string) => ({
      id: name,
      url: `https://cdn.acme.sa/${name}`,
      name,
      mime: 'image/svg+xml',
      alt: '',
      width: 80,
      height: 40,
      poster: null,
    });
    const items: Site['look']['footer']['rows'][number]['cells'][number]['items'] = [
      {
        kind: 'licences',
        ...blankItem,
        licences: [
          {
            name: 'الهيئة العامة',
            number: '10203040',
            media: media('mark.svg'),
            href: 'https://licence.example.sa',
          },
          { name: 'الهيئة', number: null, media: null, href: null },
        ],
      },
      {
        kind: 'images',
        ...blankItem,
        size: 'small',
        images: [
          { media: media('pay.svg'), alt: 'مدى', href: null },
          { media: media('x.svg'), alt: 'شريك', href: 'javascript:alert(1)' },
        ],
      },
      {
        kind: 'map',
        ...blankItem,
        map: {
          url: 'https://maps.app.goo.gl/AbC',
          address: 'الرياض',
          embed: 'https://www.google.com/maps?q=1&output=embed',
        },
      },
      {
        kind: 'map',
        ...blankItem,
        title: 'فرع جدة',
        map: { url: 'https://maps.app.goo.gl/Jed', address: null, embed: null },
      },
      // Nothing to show: no room taken.
      { kind: 'licences', ...blankItem },
      { kind: 'images', ...blankItem, title: 'شركاؤنا' },
      { kind: 'map', ...blankItem },
    ];
    const row = { layout: '1', ground: 'dark', space: 'normal' } as const;
    const { container } = render(
      <MemoryRouter>
        <Footer
          site={{
            ...site,
            look: {
              ...look,
              footer: {
                ...look.footer,
                rows: [{ ...row, cells: [{ phoneHidden: false, items }] }],
              },
            },
          }}
          locale="ar"
          year="2026"
        />
      </MemoryRouter>,
    );
    expect([...container.querySelectorAll('footer h2')].map((h) => h.textContent)).toEqual([
      'تراخيصنا',
      'موقعنا على الخريطة',
      'فرع جدة',
    ]);
    const licence = screen.getByRole('link', { name: /الهيئة العامة/ });
    expect(licence).toHaveAttribute('href', 'https://licence.example.sa');
    expect(licence).toHaveTextContent('رقم الترخيص: 10203040');
    expect(licence.querySelector('img')).toHaveAttribute('src', 'https://cdn.acme.sa/mark.svg');
    expect(screen.queryByRole('link', { name: 'الهيئة' })).toBeNull();
    expect(screen.getByRole('img', { name: 'مدى' })).toHaveClass('h-9');
    expect(screen.getByRole('img', { name: 'شريك' }).closest('a')).toBeNull();
    const map = container.querySelectorAll('iframe');
    expect(map).toHaveLength(1);
    expect(map[0]).toHaveAttribute('title', 'موقعنا على الخريطة');
    expect(
      screen.getAllByRole('link', { name: /افتح الخريطة/ }).map((a) => a.getAttribute('href')),
    ).toEqual(['https://maps.app.goo.gl/AbC', 'https://maps.app.goo.gl/Jed']);
  });

  it('lists what is under a link, one whose page is not open as their title', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Footer
          site={{
            ...site,
            menus: {
              header: [],
              footer: [
                { label: 'خدماتنا', href: '', children: [{ label: 'التدريب', href: '/training' }] },
              ],
            },
          }}
          locale="ar"
          year="2026"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('خدماتنا').closest('a')).toBeNull();
    expect(screen.getByRole('link', { name: 'التدريب' })).toHaveAttribute('href', '/training');
  });

  it('offers no feed while the blog is closed', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Footer
          site={{ ...site, options: optionsWith('blog', { enabled: false }) }}
          locale="ar"
          year="2026"
        />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: /RSS/ })).toBeNull();
  });
});

describe('what stands around a page', () => {
  const show = async (
    change: Partial<Site> = {},
    page: Partial<PublicPage> = {},
    path = '/offer',
  ) => {
    const Stub = createRoutesStub([
      {
        path: '*',
        HydrateFallback: () => null,
        loader: () => ({ page }),
        Component: () => (
          <Shell
            data={{
              site: { ...site, ...change },
              ...{ locale: 'ar', siteUrl: 'https://acme.sa', today: '2026-12-16' },
            }}
          >
            <p>محتوى الصفحة</p>
          </Shell>
        ),
      },
    ]);
    render(<Stub initialEntries={[path]} />);
    await screen.findByRole('main');
  };
  const chat = () => screen.queryByRole('link', { name: 'تواصل معنا' });

  it('is the whole site, and a button that opens a chat', async () => {
    await show();
    expect(screen.getAllByRole('navigation', { name: 'القائمة الرئيسية' })).not.toHaveLength(0);
    expect(screen.getByRole('navigation', { name: 'روابط الموقع' })).toBeInTheDocument();
    expect(chat()).toHaveAttribute('href', 'https://wa.me/966551234567');
  });

  it('is only the logo, the number to call and the policies around an offer’s page', async () => {
    await show(
      {
        menus: {
          ...site.menus,
          footer: [...site.menus.footer, { label: 'خدماتنا', href: '/services' }],
        },
      },
      { frame: 'minimal' },
    );
    expect(screen.getByText('محتوى الصفحة')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('link', { name: 'أكمي' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /\+966112345678/ })).toHaveAttribute(
      'href',
      'tel:+966112345678',
    );
    expect(screen.getByRole('link', { name: 'سياسة الخصوصية' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'خدماتنا' })).toBeNull();
    expect(chat()).toBeInTheDocument();
  });

  it('is nothing around a page that stands alone', async () => {
    await show({}, { frame: 'none' });
    expect(screen.getByText('محتوى الصفحة')).toBeInTheDocument();
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.queryByRole('contentinfo')).toBeNull();
    expect(screen.queryByRole('link', { name: 'تخطَّ إلى المحتوى' })).toBeNull();
  });

  it('is a sign with how to reach the site’s people while the staff have closed it', async () => {
    const closed = { enabled: true, title: 'نفتتح الأحد', text: null };
    await show({ options: { ...options, closed } });
    expect(screen.getByRole('heading', { name: 'نفتتح الأحد' })).toBeInTheDocument();
    // The line they did not write is the site's own.
    expect(screen.getByText(/نجري بعض التحسينات/)).toBeInTheDocument();
    expect(screen.queryByText('محتوى الصفحة')).toBeNull();
    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      'https://wa.me/966551234567',
      'tel:+966112345678',
      'mailto:hello@acme.sa',
    ]);
  });

  it('is the site as ever for a preview while it is closed', async () => {
    const closed = { enabled: true, title: null, text: null };
    await show({ options: { ...options, closed } }, {}, '/preview');
    expect(screen.getByText('محتوى الصفحة')).toBeInTheDocument();
  });
});
