import { HttpError } from '@rawasi/http';
import { describe, expect, it } from 'vitest';
import { errorMessage } from './errors';

const err = (code: string, message = 'Server says') =>
  new HttpError({ status: 409, code, message, errors: [{ code, message }] });

describe('errorMessage', () => {
  it('says the app’s own words for the codes it knows', () => {
    expect(errorMessage(err('ROLE_IN_USE'))).toBe(
      'هذا الدور يحمله أشخاص؛ انقلهم إلى دور آخر أولًا.',
    );
    expect(
      errorMessage(new HttpError({ status: 0, code: 'NETWORK_ERROR', message: 'x' })),
    ).toContain('لا اتصال');
  });

  it('falls back to the server’s (already translated) message, then to a generic line', () => {
    expect(errorMessage(err('SOMETHING_NEW', 'رسالة الخادم'))).toBe('رسالة الخادم');
    expect(errorMessage(new Error('boom'))).toBe('حدث خطأ غير متوقع. أعد المحاولة بعد قليل.');
  });
});
