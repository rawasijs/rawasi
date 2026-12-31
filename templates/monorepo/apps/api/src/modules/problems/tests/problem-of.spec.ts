import { describe, expect, it } from 'vitest';
import { callsOf, messageOf, problemOf, withoutIds, withoutPeople } from '../common/problem-of';

const thrown = (message: string, stack: string, name = 'TypeError') =>
  Object.assign(new Error(message), { name, stack: `${name}: ${message}\n${stack}` });
const AT = (line: number) =>
  `    at Object.run (${process.cwd()}/node_modules/x/index.js:1:1)\n    at InvoicesService.get (${process.cwd()}/dist/modules/invoices/invoices.service.js:${line}:9)`;

describe('withoutPeople and withoutIds', () => {
  it('leaves no email, mobile or ID number in a text', () => {
    expect(withoutPeople('sara.a@example.com, +966 55 123 4567 and 1023456789')).toBe(
      '…@…, … and …',
    );
    expect(withoutPeople('3 rows at line 120')).toBe('3 rows at line 120');
  });

  it('leaves no id and no query in an address', () => {
    expect(withoutIds('/users/4f0c2b52-6f10-4b6e-9d3a-0a1b2c3d4e5f/edit?email=a@b.co')).toBe(
      '/users/:id/edit',
    );
    expect(withoutIds('/orders/152')).toBe('/orders/:id');
  });
});

describe('messageOf', () => {
  it('reads what went wrong, not the query Prisma writes before it', () => {
    const message =
      '\nInvalid `prisma.user.create()` invocation:\n\n{ data: { name: "Sara" } }\n\nUnique constraint failed on the fields: (`email`)';
    expect(messageOf(new Error(message))).toBe('Unique constraint failed on the fields: (`email`)');
  });

  it('says something of what is not an error', () => {
    expect(messageOf('gone')).toBe('gone');
    expect(messageOf(undefined)).toBe('unknown error');
    expect(messageOf(new Error('x'.repeat(900)))).toHaveLength(500);
  });
});

describe('callsOf', () => {
  it('keeps the calls without the message above them, nor the server’s folders', () => {
    const calls = callsOf(thrown('secret of Sara', AT(10)).stack)!;
    expect(calls).not.toContain('Sara');
    expect(calls).toContain('at InvoicesService.get (/dist/modules/invoices/');
    expect(callsOf('no calls here')).toBeNull();
    expect(callsOf('f@https://app.example.com/a.js:1:2')).toBe(
      'f@https://app.example.com/a.js:1:2',
    );
  });
});

describe('problemOf', () => {
  const print = (e: unknown, place = 'GET /x') => problemOf('api', place, e).fingerprint;

  it('knows the same error whatever its values, and after a release moved its line', () => {
    const a = print(thrown('Cannot read "name" of invoice 15', AT(10)));
    expect(print(thrown('Cannot read "total" of invoice 22', AT(31)))).toBe(a);
  });

  it('tells apart another error, and the same one in another place', () => {
    const a = print(thrown('Cannot read it', AT(10)));
    expect(print(thrown('Cannot write it', AT(10)))).not.toBe(a);
    expect(print(thrown('Cannot read it', AT(10)), 'GET /y')).not.toBe(a);
    expect(print(thrown('Cannot read it', AT(10), 'RangeError'))).not.toBe(a);
  });
});
