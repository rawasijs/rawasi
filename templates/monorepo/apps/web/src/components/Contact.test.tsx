import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderScreen } from '@/test/render';
import { ContactLinks } from './Contact';

const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('ContactLinks', () => {
  it('reaches someone every way they left, each named by whom it reaches', () => {
    renderScreen(
      <ContactLinks
        name="سارة"
        phone="+966551234567"
        email="sara@example.com"
        subject="عرض & سعر"
      />,
    );
    expect(href('راسل سارة على واتساب')).toBe('https://wa.me/966551234567');
    expect(href('اتصل على سارة')).toBe('tel:+966551234567');
    expect(href('راسل سارة بالبريد')).toBe(
      `mailto:sara@example.com?subject=${encodeURIComponent('عرض & سعر')}`,
    );
  });

  it('offers WhatsApp to a mobile of another country, and only a call to a landline', () => {
    const { unmount } = renderScreen(
      <ContactLinks name="عمر" phone="+971501234567" email={null} compact />,
    );
    expect(href('راسل عمر على واتساب')).toBe('https://wa.me/971501234567');
    unmount();
    renderScreen(<ContactLinks name="عمر" phone="+966112345678" email={null} compact />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(href('اتصل على عمر')).toBe('tel:+966112345678');
  });

  it('is not there for someone who left no way to answer', () => {
    renderScreen(<ContactLinks name="عمر" phone={null} email={null} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
