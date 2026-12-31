import { describe, expect, it } from 'vitest';
import { checkApprovalRequest } from './approvals';

const values = { typeId: 't1', title: ' طابعة ', details: ' ', amount: '' };

describe('checkApprovalRequest', () => {
  it('asks for an amount only where the kind does', () => {
    expect(checkApprovalRequest(values, false).body).toEqual({
      ...{ typeId: 't1', title: 'طابعة', details: null, amount: null },
    });
    expect(checkApprovalRequest(values, true).errors).toEqual({ amount: 'common.required' });
    expect(checkApprovalRequest({ ...values, amount: 'كثير' }, true).errors.amount).toBe(
      'common.invalidAmount',
    );
    expect(checkApprovalRequest({ ...values, amount: '٩٠٠' }, true).body?.amount).toBe(90_000);
  });

  it('names what is missing', () => {
    expect(checkApprovalRequest({ ...values, typeId: '', title: ' ' }, false)).toEqual({
      ...{ body: null, errors: { typeId: 'common.required', title: 'common.required' } },
    });
  });
});
