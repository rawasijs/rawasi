import type { Block, Site } from '@starter/api-types';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { SiteDetails } from '../lib/site';
import { Blocks } from './Blocks';
import { ContentLink } from './ContentLink';
import { Studio, type StudioState } from './useStudio';

const numbers = { whatsapp: '+966551234567', phone: '+966112345678', email: 'hello@acme.sa' };
const none = { whatsapp: null, phone: null, email: null };
const button: Block = { type: 'button', label: 'اطلب بالواتساب', href: '/whatsapp?text=مرحبا' };

function draw(ui: React.ReactNode, contacts: Partial<Site>, studio: Partial<StudioState> | null) {
  return render(
    <Studio value={studio as StudioState | null}>
      <SiteDetails value={contacts as Site}>
        <MemoryRouter>{ui}</MemoryRouter>
      </SiteDetails>
    </Studio>,
  );
}

describe('a link to the site’s own WhatsApp, phone or email', () => {
  it('opens what the settings hold', () => {
    draw(
      <>
        <ContentLink href="/whatsapp">واتساب</ContentLink>
        <ContentLink href="/call">اتصل بنا</ContentLink>
        <ContentLink href="/email">راسلنا</ContentLink>
      </>,
      numbers,
      null,
    );
    const chat = screen.getByRole('link', { name: 'واتساب' });
    expect(chat).toHaveAttribute('href', 'https://wa.me/966551234567');
    expect(chat).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'اتصل بنا' })).toHaveAttribute(
      'href',
      'tel:+966112345678',
    );
    expect(screen.getByRole('link', { name: 'راسلنا' })).toHaveAttribute(
      'href',
      'mailto:hello@acme.sa',
    );
  });

  it('is only its words in a text, and no button at all, while they hold none', () => {
    draw(
      <Blocks
        blocks={[{ type: 'paragraph', text: 'راسلنا [بالواتساب](/whatsapp) الآن' }, button]}
        media={[]}
      />,
      none,
      null,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText(/راسلنا/)).toHaveTextContent('راسلنا بالواتساب الآن');
    expect(screen.queryByText('اطلب بالواتساب')).toBeNull();
  });

  it('keeps its button in sight while the page is being changed', () => {
    const studio = { draft: null, selected: null, drop: null, act: vi.fn(), edit: vi.fn() };
    draw(<Blocks blocks={[button]} media={[]} from={0} />, none, studio);
    expect(screen.getByText('اطلب بالواتساب')).toBeInTheDocument();
  });
});
