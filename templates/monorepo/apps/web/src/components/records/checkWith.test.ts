import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { checkWith } from './checkWith';

const check = checkWith(
  z.object({
    name: z.string().trim().min(1, 'common.required').min(3, 'users.form.shortName'),
    roleId: z.string().transform((id) => id || undefined),
  }),
);

describe('checkWith', () => {
  it('gives what the schema parsed', () => {
    expect(check({ name: ' سارة ', roleId: '' })).toEqual({
      body: { name: 'سارة', roleId: undefined },
      errors: {},
    });
  });

  it('gives the first thing wrong with each field', () => {
    expect(check({ name: ' ', roleId: 'r1' })).toEqual({
      body: null,
      errors: { name: 'common.required' },
    });
  });
});
