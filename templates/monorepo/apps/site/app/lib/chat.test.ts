import { describe, expect, it } from 'vitest';
import { linesOf, readQuestion, readRequest } from './chat';

describe('readQuestion', () => {
  it('takes a question with its chat, cut to what the API knows', () => {
    expect(
      readQuestion({ text: ' كم المدة؟ ', page: '/delivery', chatId: 'c1', token: 't1', more: 1 }),
    ).toEqual({ text: 'كم المدة؟', page: '/delivery', chatId: 'c1', token: 't1' });
  });

  it('takes a chat with its token only, and nothing without a question', () => {
    expect(readQuestion({ text: 'سؤال', chatId: 'c1' })).toEqual({ text: 'سؤال' });
    expect(readQuestion({ text: ' ' })).toBeNull();
    expect(readQuestion({ text: 'س'.repeat(1001) })).toBeNull();
    expect(readQuestion('سؤال')).toBeNull();
  });
});

describe('readRequest', () => {
  it('leaves what is missing for the API to refuse', () => {
    expect(readRequest(null)).toMatchObject({ name: '', phone: '' });
    expect(readRequest({ name: ' سارة ', phone: '0551234567' })).toMatchObject({
      name: 'سارة',
      phone: '0551234567',
    });
  });
  // rawasi:feature marketing

  it('says where the visitor came from', () => {
    const source = JSON.stringify({ utmSource: 'snapchat' });
    expect(readRequest({ name: 'سارة', phone: '0551234567', source })).toMatchObject({
      source: { utmSource: 'snapchat' },
    });
  });
  // rawasi:end marketing
});

describe('linesOf', () => {
  it('reads paragraphs and lists', () => {
    expect(linesOf('## خدماتنا\n- توصيل\n- تركيب\n\nوغيرها.')).toEqual([
      { kind: 'text', text: 'خدماتنا' },
      { kind: 'list', items: ['توصيل', 'تركيب'] },
      { kind: 'text', text: 'وغيرها.' },
    ]);
  });
});
