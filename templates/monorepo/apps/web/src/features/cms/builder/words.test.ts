import { describe, expect, it } from 'vitest';
import { gistOf } from './words';

describe('what tells a part from the others', () => {
  it('is its first words, read as the site shows them', () => {
    expect(gistOf({ type: 'paragraph', text: '**اطلب** عرضك، أو [اتصل بنا](/call).' })).toBe(
      'اطلب عرضك، أو اتصل بنا.',
    );
    expect(gistOf({ items: [{ question: 'متى تفتحون؟' }] })).toBe('متى تفتحون؟');
    expect(gistOf({ quote: 'أنجزوا العمل في موعده', name: 'نورة' })).toBe('نورة');
    expect(gistOf({ media: null, caption: 'مجلس في حي النرجس' })).toBe('مجلس في حي النرجس');
    expect(gistOf({ type: 'divider' })).toBe('');
  });
});
