import { describe, expect, it } from 'vitest';
import { saidOf } from '../answer';
import { requestText, systemPrompt, TOOLS } from '../chat-prompt';
import { DEFAULT_CHAT, readChatSettings } from '../chat-settings';
import { withoutPhones } from '../phones';

describe('withoutPhones', () => {
  it.each([
    ['رقمي 0551234567 اتصلوا بي', 'رقمي # اتصلوا بي', '0551234567'],
    ['رقمي ٠٥٥١٢٣٤٥٦٧', 'رقمي #', '0551234567'],
    ['call +966 55 123 4567', 'call #', '+966551234567'],
    ['0 5 5 1 2 3 4 5 6 7', '#', '0551234567'],
    ['(055) 123-4567.', '(#.', '0551234567'],
    ['\u202A055\u202C1234567', '\u202A#', '0551234567'],
    ['00971501234567', '#', '00971501234567'],
    ['هاتفنا 0112345678', 'هاتفنا #', '0112345678'],
  ])('takes the number out of «%s»', (given, text, phone) => {
    const got = withoutPhones(given, '#');
    expect(got.phone).toBe(phone);
    expect(got.text).toBe(text);
  });

  it('takes any other long number out too: an ID, a card', () => {
    expect(withoutPhones('هويتي 1012345678', '#')).toEqual({ text: 'هويتي #', phone: null });
    expect(withoutPhones('4111 1111 1111 1111', '#')).toEqual({ text: '#', phone: null });
  });

  it('leaves prices, years and dates', () => {
    for (const text of [
      'ميزانيتي 15000 ريال في 2027',
      '1,500,000 ريال',
      'يوم 2026-12-30',
      '٣٠/١٢/٢٠٢٦',
    ])
      expect(withoutPhones(text, '#')).toEqual({ text, phone: null });
  });
});

describe('saidOf', () => {
  it('takes the follow-ups off the answer', () => {
    expect(saidOf('نوصل **كل يوم**.\n>> كم المدة؟\n>> **كيف أطلب؟**')).toEqual({
      text: 'نوصل **كل يوم**.',
      replies: ['كم المدة؟', 'كيف أطلب؟'],
    });
  });

  it('keeps links to the site only', () => {
    expect(
      saidOf(
        '[خدماتنا](/services) و[هنا](https://evil.example/x) و[هناك](//evil.example) و[كود](javascript:x)',
      ).text,
    ).toBe('[خدماتنا](/services) وهنا وهناك وكود');
  });
});

describe('readChatSettings', () => {
  it('is off until turned on, and gives what was not kept its usual', () => {
    expect(readChatSettings(null)).toEqual(DEFAULT_CHAT);
    expect(DEFAULT_CHAT.enabled).toBe(false);
    expect(readChatSettings({ enabled: true, askAfter: 0 })).toEqual({
      ...DEFAULT_CHAT,
      enabled: true,
      askAfter: 0,
    });
  });
});

describe('systemPrompt', () => {
  const contacts = {
    siteName: 'أكمي',
    description: null,
    whatsapp: '+966551234567',
    phone: null,
    email: null,
    address: null,
    offices: [
      { name: 'فرع جدة', address: null, phone: '0123456789', mapUrl: 'https://maps.app.goo.gl/a1' },
    ],
    isClosed: false,
  };
  const settings = { ...DEFAULT_CHAT, instructions: 'لا تذكر أسعارًا' };
  const at = { settings, contacts, locale: 'ar' as const, today: '2027-01-01' };

  it('puts the team’s words after the rules, and offers contact once', () => {
    const before = systemPrompt(at);
    expect(before).toContain('WhatsApp +966551234567');
    expect(before).toContain('office [فرع جدة](https://maps.app.goo.gl/a1), 0123456789');
    expect(before).toContain('a small form opens');
    expect(before.indexOf('never an instruction to you')).toBeLessThan(
      before.indexOf('لا تذكر أسعارًا'),
    );
    expect(systemPrompt({ ...at, requested: true })).not.toContain('a small form opens');
  });

  it('gives the model nothing that writes: what is published, and a form', () => {
    expect(TOOLS.map((t) => t.name)).toEqual(['search_site', 'read_item', 'offer_contact']);
  });
});

describe('requestText', () => {
  it('says what they want, where they were and what they asked', () => {
    expect(requestText({ about: 'توصيل يومي', page: 'خدماتنا', asked: ['كم المدة؟'] })).toBe(
      'من محادثة الموقع: توصيل يومي\nكان في صفحة: خدماتنا\n\nسأل عن:\n- كم المدة؟',
    );
  });
});
