import { describe, expect, it } from 'vitest';
import { checkPaymentLink, paymentLinkState } from './payment-links';

const values = {
  ...{ payerName: ' سارة ', payerPhone: '', payerEmail: '', description: 'دفعة أولى' },
  ...{ amount: '1,500.50', payBy: '' },
};

describe('a payment link', () => {
  it('is checked before the API sees it, in riyals', () => {
    expect(checkPaymentLink(values).body).toEqual({
      ...{ payerName: 'سارة', payerPhone: null, payerEmail: null, payBy: null },
      ...{ description: 'دفعة أولى', amount: 150_050 },
    });
    const wrong = {
      ...{ payerName: '', payerPhone: '123', payerEmail: 'a@b', description: ' ' },
      ...{ amount: 'x', payBy: '2027-01-14' },
    };
    expect(checkPaymentLink(wrong, '2027-01-15')).toEqual({
      body: null,
      errors: {
        payerName: 'common.required',
        payerPhone: 'users.form.invalidMobile',
        payerEmail: 'auth.invalidEmail',
        description: 'common.required',
        amount: 'common.invalidAmount',
        payBy: 'paymentLinks.form.pastDay',
      },
    });
    expect(checkPaymentLink({ ...values, payBy: '2027-01-15' }, '2027-01-15').errors).toEqual({});
  });

  it('says it is late, or partly given back', () => {
    const link = { status: 'pending', expired: false, refundedAmount: 0 } as const;
    expect(paymentLinkState(link)).toBe('pending');
    expect(paymentLinkState({ ...link, expired: true })).toBe('expired');
    expect(paymentLinkState({ ...link, status: 'paid', refundedAmount: 1 })).toBe('partly');
    expect(paymentLinkState({ ...link, status: 'refunded', refundedAmount: 1 })).toBe('refunded');
  });
});
