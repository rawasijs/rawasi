import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SectionField } from '@starter/api-types';
import { api } from '@/api/client';
import { renderScreen } from '@/test/render';
import type { LinkField } from '../links/LinkField';
import { SectionForm } from './SectionForm';

/** Picks the same page whatever it is opened for. */
vi.mock('../links/LinkField', () => ({
  LinkField: ({ label, onChange }: Parameters<typeof LinkField>[0]) => (
    <button onClick={() => onChange('/من-نحن', { title: 'من نحن' } as never)}>{label}</button>
  ),
}));

const form = (fields: SectionField[], data: Record<string, unknown> = {}) => {
  const onChange = vi.fn<(data: Record<string, unknown>) => void>();
  renderScreen(
    <SectionForm
      {...{ fields, data, onChange, media: {}, onMedia: vi.fn(), error: null }}
      path="blocks.0.data"
    />,
  );
  return () => onChange.mock.lastCall?.[0];
};

describe('a section’s form', () => {
  it('asks for a day, and for a picture where only a picture may be', () => {
    const changed = form([
      { name: 'endsOn', kind: 'date' },
      { name: 'media', kind: 'media', accept: 'image' },
    ]);
    const day = screen.getByLabelText(/^آخر يوم في العرض/);
    expect(day).toHaveAttribute('type', 'date');
    fireEvent.change(day, { target: { value: '2026-12-31' } });
    expect(changed()).toEqual({ endsOn: '2026-12-31' });
    expect(screen.getByText(/^الصورة \(اختياري\)$/)).toBeInTheDocument();
  });

  it('names a button with no words after what was picked for it, each of two its own', () => {
    const changed = form(
      [
        { name: 'button', kind: 'text', max: 60 },
        { name: 'href', kind: 'link' },
        { name: 'button2', kind: 'text', max: 60 },
        { name: 'href2', kind: 'link' },
      ],
      { button: 'احجز الآن' },
    );
    fireEvent.click(screen.getByRole('button', { name: /^رابط الزر الثاني/ }));
    expect(changed()).toEqual({ button: 'احجز الآن', button2: 'من نحن', href2: '/من-نحن' });
    fireEvent.click(screen.getByRole('button', { name: /^الرابط/ }));
    expect(changed()).toEqual({ button: 'احجز الآن', href: '/من-نحن' });
  });

  it('finds the record a part names by its name, or none for the usual', async () => {
    const lookup = vi.spyOn(api.cms.forms, 'lookup').mockResolvedValue({
      data: [{ id: 'f1', name: 'طلب صيانة' }],
      meta: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    const changed = form([{ name: 'form', kind: 'pick', from: 'forms' }], { form: 'f1' });
    fireEvent.click(await screen.findByRole('button', { name: /^النموذج.*طلب صيانة/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'نموذج الموقع' }));
    expect(changed()).toEqual({ form: '' });
    fireEvent.click(screen.getByRole('button', { name: /^النموذج/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'طلب صيانة' }));
    expect(changed()).toEqual({ form: 'f1' });
    lookup.mockRestore();
  });
});
