import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CORE_SECTIONS, newSection, type SectionData } from '@rawasi/cms';
import type { MediaRef, SectionBlock } from '@starter/api-types';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudioProvider } from '../studio';
import { useStudio } from '../useStudio';
import { Sections } from './index';
import { opensOnFilm } from './kinds';

const FILM = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const film: MediaRef = {
  id: FILM,
  url: 'https://media.acme.sa/cups.mp4',
  name: 'cups.mp4',
  mime: 'video/mp4',
  alt: '',
  width: null,
  height: null,
  poster: 'https://media.acme.sa/cups.jpg',
};
const at = { id: FILM, x: 30, y: 60 };
const section = (
  type: keyof typeof CORE_SECTIONS,
  data: SectionData = {},
  style: Partial<SectionBlock['style']> = {},
): SectionBlock => {
  const fresh = newSection(CORE_SECTIONS[type]);
  return { ...fresh, data: { ...fresh.data, ...data }, style: { ...fresh.style, ...style } };
};
const show = (...blocks: SectionBlock[]) =>
  render(<Sections blocks={blocks} media={[film]} />, { wrapper: MemoryRouter });

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Sections', () => {
  it('leaves out the latest posts while there are none', () => {
    show(section('posts', { title: 'آخر الأخبار' }));
    expect(screen.queryByText('آخر الأخبار')).toBeNull();
  });

  it('draws every type of section there is, empty or not', () => {
    for (const type of Object.keys(CORE_SECTIONS) as (keyof typeof CORE_SECTIONS)[])
      expect(() => show(section(type)).unmount(), type).not.toThrow();
  });

  it('opens a page on its first film: the page’s title, its still, the point kept in view', () => {
    const { container } = show(
      section('scenes', {
        items: [
          { media: at, title: 'خلّ جوال زبونك', accent: 'يبلغه', button: 'ابدأ', href: '/contact' },
          { media: at, title: 'يرن جواله' },
        ],
      }),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('خلّ جوال زبونك يبلغه');
    expect(screen.getByRole('link', { name: 'ابدأ' })).toHaveAttribute('href', '/contact');
    const still = container.querySelector('img')!;
    expect(still).toHaveAttribute('src', film.poster);
    expect(still.style.objectPosition).toBe('30% 60%');
    expect(screen.getByRole('button', { name: 'أوقف الفيديو' })).toBeInTheDocument();
  });

  it('gives a section its ground, its screens and the name links go to', () => {
    const { container } = show(
      section(
        'numbers',
        { items: [{ value: '3', label: 'فروع' }] },
        { ground: 'dark', screens: 'phone', anchor: 'figures' },
      ),
    );
    expect(container.querySelector('#figures')).toHaveClass('ground-dark', 'md:hidden');
  });

  it('gives phones their own version where it has one, each screen showing its own', () => {
    const { container } = show({
      ...section('split', { title: 'على الكمبيوتر', media: at }),
      phone: { title: 'على الجوال' },
      style: { ...section('split').style, anchor: 'about' },
    });
    const [computer, phone] = container.querySelectorAll('section');
    expect(computer).toHaveClass('max-md:hidden');
    expect(computer).toHaveTextContent('على الكمبيوتر');
    expect(phone).toHaveClass('md:hidden');
    expect(phone).toHaveTextContent('على الجوال');
    expect(container.querySelectorAll('#about')).toHaveLength(1);
    expect(
      show(section('split', { title: 'واحد' })).container.querySelectorAll('section'),
    ).toHaveLength(1);
  });

  it('leaves out a type this site has no component for', () => {
    show({ ...section('numbers'), section: 'carousel' }, section('split', { title: 'باقية' }));
    expect(screen.getByRole('heading', { name: 'باقية' })).toBeInTheDocument();
  });

  it('knows a page that opens on a film', () => {
    expect(opensOnFilm([section('film')])).toBe(true);
    expect(opensOnFilm([section('numbers'), section('film')])).toBe(false);
  });
});

describe('the studio', () => {
  const ADMIN = 'https://app.acme.sa';
  function Page() {
    const draft = useStudio()?.draft;
    return draft ? <Sections blocks={draft.blocks} media={draft.media} /> : <p>ينتظر</p>;
  }
  const send = (studio: unknown, origin = ADMIN) =>
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data: { studio }, origin, source: window.parent }),
      );
    });
  const draft = (title: string) => ({
    kind: 'draft',
    draft: { title: 'x', summary: null, media: [film], blocks: [section('split', { title })] },
  });

  it('shows what the admin sends, nobody else, and tells it what is clicked and typed', () => {
    const post = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    render(
      <MemoryRouter>
        <StudioProvider admin={ADMIN}>
          <Page />
        </StudioProvider>
      </MemoryRouter>,
    );
    expect(post).toHaveBeenCalledWith({ studio: { kind: 'ready' } }, ADMIN);
    send(draft('مزيّف'), 'https://evil.example');
    expect(screen.getByText('ينتظر')).toBeInTheDocument();
    send(draft('قصتنا'));
    const title = screen.getAllByText('قصتنا')[0]!;

    fireEvent.click(title);
    expect(post).toHaveBeenCalledWith({ studio: { kind: 'select', index: 0 } }, ADMIN);
    title.textContent = 'قصتنا نحن';
    fireEvent.input(title);
    expect(post).toHaveBeenCalledWith(
      { studio: { kind: 'edit', path: '0.data.title', text: 'قصتنا نحن' } },
      ADMIN,
    );
    // On a phone, the words typed are the phone's own.
    const onPhone = screen.getAllByText('قصتنا')[0]!;
    onPhone.textContent = 'قصتنا للجوال';
    fireEvent.input(onPhone);
    expect(post).toHaveBeenCalledWith(
      { studio: { kind: 'edit', path: '0.phone.title', text: 'قصتنا للجوال' } },
      ADMIN,
    );
    send({ kind: 'select', index: 0 });
    expect(title.closest('[data-block]')).toHaveClass('studio-selected');
  });

  it('has a part kept elsewhere chosen, never typed over', () => {
    vi.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    render(
      <MemoryRouter>
        <StudioProvider admin={ADMIN}>
          <Page />
        </StudioProvider>
      </MemoryRouter>,
    );
    const { draft: page } = draft('قصتنا');
    send({ kind: 'draft', draft: { ...page, fixed: [0] } });
    const title = screen.getAllByText('قصتنا')[0]!;
    expect(title).not.toHaveAttribute('contenteditable');
    expect(title.closest('[data-block]')).toHaveAttribute('data-block', '0');
    send(draft('قصتنا'));
    expect(screen.getAllByText('قصتنا')[0]).toHaveAttribute('contenteditable');
  });
});
