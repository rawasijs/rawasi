import { describe, expect, it } from 'vitest';
import { fromDecimalAmount, majorUnit, minorDigits, toDecimalAmount } from '../money';
import { PAYMENT_ERROR_CODES, PaymentError, amountMatches } from '../types';

describe('amounts in the currency’s scale', () => {
  it('knows how many digits a currency has', () => {
    expect(minorDigits('SAR')).toBe(2);
    expect(minorDigits('kwd')).toBe(3);
    expect(minorDigits('JPY')).toBe(0);
    expect(minorDigits('not a code')).toBe(2);
    expect(majorUnit('SAR')).toBe(100);
    expect(majorUnit('BHD')).toBe(1000);
  });

  it('writes minor units as the decimal a provider takes, on the digits', () => {
    expect(toDecimalAmount(22_450, 'SAR')).toBe('224.50');
    expect(toDecimalAmount(5, 'SAR')).toBe('0.05');
    expect(toDecimalAmount(1_250, 'KWD')).toBe('1.250');
    expect(toDecimalAmount(500, 'JPY')).toBe('500');
    expect(toDecimalAmount(-1_050, 'SAR')).toBe('-10.50');
    expect(() => toDecimalAmount(224.5, 'SAR')).toThrow(RangeError);
  });

  it('reads a provider’s decimal back into minor units, refusing what is not an amount', () => {
    expect(fromDecimalAmount('224.50', 'SAR')).toBe(22_450);
    expect(fromDecimalAmount('224.5', 'SAR')).toBe(22_450);
    expect(fromDecimalAmount(224, 'SAR')).toBe(22_400);
    expect(fromDecimalAmount('1.25', 'KWD')).toBe(1_250);
    expect(fromDecimalAmount('-0.00', 'SAR')).toBe(0);
    expect(fromDecimalAmount('224.505', 'SAR')).toBeUndefined();
    expect(fromDecimalAmount('2e3', 'SAR')).toBeUndefined();
    expect(fromDecimalAmount(undefined, 'SAR')).toBeUndefined();
  });
});

describe('a payment for the amount asked', () => {
  it('matches only the amount and currency the payment was for', () => {
    expect(amountMatches({ amount: 22_450, currency: 'SAR' }, { amount: 22_450 })).toBe(true);
    expect(amountMatches({ amount: 22_400, currency: 'SAR' }, { amount: 22_450 })).toBe(false);
    expect(amountMatches({ amount: 22_450, currency: 'USD' }, { amount: 22_450 })).toBe(false);
    expect(
      amountMatches({ amount: 1_000, currency: 'kwd' }, { amount: 1_000, currency: 'KWD' }),
    ).toBe(true);
  });

  it('does not hold against an event what it does not say', () => {
    expect(amountMatches({}, { amount: 22_450 })).toBe(true);
    expect(amountMatches({ currency: 'SAR' }, { amount: 1 })).toBe(true);
  });
});

describe('PaymentError', () => {
  it('names its code and provider, and is retriable only without an answer', () => {
    const busy = new PaymentError('PAYMENT_PROVIDER_UNREACHABLE', 'hyperpay', 'is busy');
    expect(busy.message).toBe('hyperpay: is busy');
    expect(busy.retriable).toBe(true);
    expect(new PaymentError('REFUND_OUTCOME_UNKNOWN', 'hyperpay', 'x').retriable).toBe(false);
    expect(new PaymentError('PAYMENT_PROVIDER_ERROR', 'hyperpay', 'x').retriable).toBe(false);
    expect(Object.values(PAYMENT_ERROR_CODES).every((c) => /^[A-Z_]+$/.test(c))).toBe(true);
  });
});
