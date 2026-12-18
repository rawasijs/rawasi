import { describe, expect, it } from 'vitest';
import { invoiceStatusTone, zatcaTone } from './invoicing';

describe('invoice tones', () => {
  it('an issued invoice is brand, a draft stone', () => {
    expect(invoiceStatusTone('issued')).toBe('brand');
    expect(invoiceStatusTone('draft')).toBe('stone');
  });
  it('a rejected document is danger, a pending one amber', () => {
    expect(zatcaTone.rejected).toBe('danger');
    expect(zatcaTone.pending).toBe('amber');
    expect(zatcaTone.cleared).toBe('brand');
  });
});
