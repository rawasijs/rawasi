import type { Site } from '@starter/api-types';
import { render, screen, within } from '@testing-library/react';
import { createRoutesStub, MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Footer } from './Footer';
import { Header } from './Header';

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
});
