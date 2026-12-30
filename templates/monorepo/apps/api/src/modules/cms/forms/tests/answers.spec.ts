import { describe, expect, it } from 'vitest';
import { messageOf, readAnswers, type AskedField } from '../answers';

const ask = (id: string, kind: AskedField['kind'], over: Partial<AskedField> = {}): AskedField => ({
  ...{ id, kind, label: id, required: true, options: [], role: null },
  ...over,
});
const DAYS = [
  { value: 'sat', label: 'السبت' },
  { value: 'sun', label: 'الأحد' },
];
const reasonOf = (field: AskedField, value: unknown) =>
  readAnswers([field], { [field.id]: value }).problems[0]?.reason;
const valueOf = (field: AskedField, value: unknown) =>
  readAnswers([field], { [field.id]: value }).answers[0]?.value;

describe('a form’s answers', () => {
  it('are read as each question is asked', () => {
    expect(valueOf(ask('email', 'email'), ' Sara@Example.com ')).toBe('sara@example.com');
    expect(valueOf(ask('mobile', 'mobile'), '0551234567')).toBe('+966551234567');
    expect(valueOf(ask('mobile', 'mobile'), '+971 50 123 4567')).toBe('+971501234567');
    expect(valueOf(ask('count', 'number'), 12)).toBe('12');
    expect(valueOf(ask('day', 'date'), '2026-12-31')).toBe('2026-12-31');
    expect(valueOf(ask('day', 'radio', { options: DAYS }), 'sat')).toBe('السبت');
    // In the form's order, once each, however they were sent.
    expect(valueOf(ask('days', 'checkboxes', { options: DAYS }), ['sun', 'sat', 'sun'])).toBe(
      'السبت، الأحد',
    );
    expect(valueOf(ask('days', 'checkboxes', { options: DAYS }), 'sun')).toBe('الأحد');
    expect(valueOf(ask('agree', 'consent'), 'yes')).toBe('✓');
  });

  it('say what is wrong with each', () => {
    expect(reasonOf(ask('q', 'text'), '  ')).toBe('required');
    expect(reasonOf(ask('q', 'text'), { a: 1 })).toBe('required');
    expect(reasonOf(ask('q', 'text'), 'x'.repeat(301))).toBe('too-long');
    expect(reasonOf(ask('q', 'textarea'), 'x'.repeat(5001))).toBe('too-long');
    expect(reasonOf(ask('q', 'text', { role: 'name' }), 'س')).toBe('too-short');
    expect(reasonOf(ask('q', 'email'), 'sara@')).toBe('email');
    expect(reasonOf(ask('q', 'mobile'), '123')).toBe('mobile');
    expect(reasonOf(ask('q', 'number'), '1e5')).toBe('number');
    expect(reasonOf(ask('q', 'date'), '2026-02-31')).toBe('date');
    expect(reasonOf(ask('q', 'select', { options: DAYS }), 'mon')).toBe('option');
    expect(reasonOf(ask('q', 'checkboxes', { options: DAYS }), ['sat', 'mon'])).toBe('option');
    expect(reasonOf(ask('q', 'checkboxes', { options: DAYS }), [])).toBe('pick-one');
    expect(reasonOf(ask('q', 'consent'), undefined)).toBe('consent');
  });

  it('may be left where nothing is required, and hold nothing that was not asked', () => {
    const left = { required: false };
    const fields = [
      ask('q', 'text', left),
      ask('agree', 'consent', left),
      ask('days', 'checkboxes', { ...left, options: DAYS }),
      ask('constructor', 'text', left),
    ];
    expect(readAnswers(fields, { rogue: 'x' })).toEqual({ answers: [], problems: [] });
  });

  it('become a message: who, how to answer them, what about, and the rest in words', () => {
    const fields = [
      ask('who', 'text', { role: 'name' }),
      ask('topic', 'text', { role: 'subject' }),
      ask('email', 'email'),
      ask('city', 'text', { label: 'المدينة' }),
      ask('agree', 'consent', { label: 'أوافق على [سياسة الخصوصية].' }),
    ];
    const { answers } = readAnswers(fields, {
      ...{ who: 'سارة', topic: 'صيانة', email: 'sara@example.com', city: 'أبها', agree: 'yes' },
    });
    expect(messageOf(fields, answers)).toEqual({
      name: 'سارة',
      email: 'sara@example.com',
      mobile: null,
      subject: 'صيانة',
      body: 'المدينة: أبها\nأوافق على سياسة الخصوصية.: ✓',
    });
    // A form that asks for no name: the way to answer is what they are known by.
    const mobile = [ask('mobile', 'mobile')];
    expect(messageOf(mobile, readAnswers(mobile, { mobile: '0551234567' }).answers)).toEqual({
      ...{ name: '+966551234567', email: null, mobile: '+966551234567', subject: null, body: '' },
    });
  });
});
