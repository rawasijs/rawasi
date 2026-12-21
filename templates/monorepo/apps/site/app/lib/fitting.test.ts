import { describe, expect, it } from 'vitest';
import { fitting } from './fitting';

describe('fitting', () => {
  it('keeps every item where they all fit, and room for «more» where they do not', () => {
    expect(fitting([100, 100, 100], 320, 10, 80)).toBe(3);
    // Three need 320; two and «more» need 290.
    expect(fitting([100, 100, 100], 300, 10, 80)).toBe(2);
    expect(fitting([100, 100, 100], 150, 10, 80)).toBe(0);
    expect(fitting([], 0, 10, 80)).toBe(0);
  });
});
