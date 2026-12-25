import { CORE_SECTIONS, newSection, type SectionData } from '@rawasi/cms';
import type { MediaRef, SectionBlock, Site } from '@starter/api-types';
import { cleanup, render, screen, within } from '@testing-library/react';
import { createRoutesStub } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stringsFor } from '../../lib/i18n';
import { SiteDetails } from '../../lib/site';
import { tracking } from '../../test/site';
import { PageArticle } from '../Article';
import { opensWithTitle } from './kinds';

const PICTURE = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const media: MediaRef[] = [
  {
    ...{ id: PICTURE, url: 'https://media.acme.sa/team.jpg', name: 'team.jpg', alt: 'فريقنا' },
    ...{ mime: 'image/jpeg', width: 1200, height: 900, poster: null },
  },
];
const picture = { id: PICTURE, x: 50, y: 50 };
/** A section of the project's own catalogue (the API describes it). */
const section = (type: string, data: SectionData): SectionBlock => ({
  ...newSection(CORE_SECTIONS.split),
  ...{ section: type, data },
});
const site = { whatsapp: '+966551234567', phone: null, email: null } as Site;
function show(blocks: SectionBlock[], contacts: Partial<Site> = site) {
  const page = {
    ...{ id: PICTURE, title: 'عرض الشتاء', summary: null, cover: null },
    blocks,
    media,
  };
  const Stub = createRoutesStub([
    {
      path: '/winter',
      Component: () => (
        <SiteDetails value={{ tracking, ...contacts } as Site}>
          <PageArticle page={page} />
        </SiteDetails>
      ),
    },
  ]);
  return render(<Stub initialEntries={['/winter']} />);
}

beforeEach(
  () => void vi.useFakeTimers({ now: new Date('2026-12-28T09:00:00Z'), toFake: ['Date'] }),
);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the top of a page', () => {
  it('is its title, with its buttons and its numbers named', () => {
    show([
      section('hero', {
        ...{ title: 'منزلك جاهز', accent: 'خلال أسبوع', text: 'نصمم وننفذ', media: picture },
        ...{ button: 'احجز زيارة', href: '#book', button2: 'أعمالنا', href2: '' },
        figures: [{ value: '120+', label: 'مشروعًا' }],
      }),
    ]);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('منزلك جاهز خلال أسبوع');
    expect(screen.getByRole('link', { name: 'احجز زيارة' })).toHaveAttribute('href', '#book');
    // A button that leads nowhere is not drawn.
    expect(screen.queryByText('أعمالنا')).toBeNull();
    expect(screen.getByRole('term')).toHaveTextContent('مشروعًا');
    expect(screen.getByRole('definition')).toHaveTextContent('120+');
    expect(screen.getByRole('img', { name: 'فريقنا' })).toHaveAttribute('loading', 'eager');
  });

  it('leaves the page its own title when what opens it has none', () => {
    const form = section('form', { formTitle: 'احجز زيارة', asks: 'short' });
    expect(opensWithTitle([form])).toBe(false);
    show([form]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('عرض الشتاء');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('احجز زيارة');
    expect(opensWithTitle([section('gallery', { title: 'أعمالنا' })])).toBe(false);
    expect(opensWithTitle([section('offer', { title: 'خصم' })])).toBe(true);
    expect(opensWithTitle([section('film', {})])).toBe(true);
  });
});

describe('an offer', () => {
  const offer = (endsOn: string) =>
    section('offer', {
      ...{ title: 'باقة التأسيس', points: 'تصميم الهوية\n\nموقع من صفحتين', endsOn },
      ...{ price: '2,900 ريال', oldPrice: '4,500 ريال', button: 'احجز الباقة', href: '/book' },
    });

  it('says what it holds, its two prices, and how long is left', () => {
    show([offer('2026-12-31')]);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'تصميم الهوية',
      'موقع من صفحتين',
    ]);
    expect(screen.getByText(/السعر قبل العرض/).parentElement).toHaveTextContent(
      'السعر قبل العرض: 4,500 ريال',
    );
    expect(screen.getByText('بقيت 3 أيام')).toBeInTheDocument();
    expect(screen.getByText(/ينتهي العرض في 31 ديسمبر/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'احجز الباقة' })).toHaveAttribute('href', '/book');
  });

  it('stands through its last day, then says it ended and offers nothing', () => {
    show([offer('2026-12-28')]);
    expect(screen.getByText('اليوم آخر يوم')).toBeInTheDocument();
    cleanup();
    show([offer('2026-12-27')]);
    expect(screen.getByText('انتهى هذا العرض.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/ينتهي العرض/)).toBeNull();
  });

  it('has no end when none is written', () => {
    show([offer('')]);
    expect(screen.queryByText(/ينتهي|انتهى|بقي/)).toBeNull();
    expect(screen.getByRole('link', { name: 'احجز الباقة' })).toBeInTheDocument();
  });
});

describe('pictures and people', () => {
  it('shows each picture with its line, and each customer with their words', () => {
    show([
      section('gallery', {
        title: 'أعمالنا',
        items: [
          { media: picture, caption: 'مجلس في حي النرجس' },
          { media: picture, caption: '' },
        ],
      }),
      section('stories', {
        items: [{ quote: 'أنجزوا العمل في موعده', name: 'نورة', role: 'الرياض', media: null }],
      }),
    ]);
    const [first, second, story] = screen.getAllByRole('figure');
    expect(within(first!).getByText('مجلس في حي النرجس')).toBeInTheDocument();
    expect(second!.querySelector('figcaption')).toBeNull();
    expect(story).toHaveTextContent('أنجزوا العمل في موعدهنورةالرياض');
  });
});

describe('a request’s form', () => {
  const words = stringsFor('ar').contact;
  const fields = () => screen.getAllByRole('textbox').map((field) => field.getAttribute('name'));

  it('asks for what the staff chose, the number needed where nothing else could answer', () => {
    show([section('form', { title: 'اطلب عرض سعر', asks: 'short', button: 'أرسل طلبي' })]);
    expect(fields()).toEqual(['name', 'mobile']);
    expect(screen.getByLabelText(words.mobile)).toBeRequired();
    expect(screen.getByRole('button', { name: 'أرسل طلبي' })).toBeInTheDocument();
    cleanup();
    show([section('form', { title: 'اطلب عرض سعر', asks: 'full' })]);
    expect(fields()).toEqual(['name', 'mobile', 'email', 'body']);
    expect(screen.getByLabelText(words.mobile)).not.toBeRequired();
    // The words of every form, where the staff wrote none.
    expect(screen.getByRole('button', { name: words.request })).toBeInTheDocument();
  });

  it('offers WhatsApp to who prefers it, the page named, while the site has a number', () => {
    const chat = () => screen.queryByRole('link', { name: 'أو راسلنا على واتساب' });
    const form = section('form', { title: 'اطلب عرض سعر', asks: 'short', whatsapp: true });
    show([form]);
    expect(chat()).toHaveAttribute(
      'href',
      `https://wa.me/966551234567?text=${encodeURIComponent('عرض الشتاء')}`,
    );
    cleanup();
    show([form], { ...site, whatsapp: null });
    expect(chat()).toBeNull();
    cleanup();
    show([{ ...form, data: { ...form.data, whatsapp: false } }]);
    expect(chat()).toBeNull();
  });

  it('names a form of its own for phones apart from the computer’s', () => {
    const { container } = show([
      { ...section('form', { title: 'اطلب', asks: 'short' }), phone: { title: 'اطلب الآن' } },
    ]);
    const names = [...container.querySelectorAll<HTMLInputElement>('[name="at"]')];
    expect(names.map((field) => field.value)).toEqual(['form-0-data', 'form-0-phone']);
    for (const { value } of names) expect(container.querySelector(`#${value}`)).not.toBeNull();
  });
});
