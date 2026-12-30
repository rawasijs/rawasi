import { newSection, type SectionBlock } from '@rawasi/cms';
import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../sections';
import { withShared } from '../shared-blocks';

const own = newSection(SECTIONS.numbers!);
const naming = (id: string, style: Partial<SectionBlock['style']> = {}): SectionBlock => ({
  ...{ type: 'section', section: 'shared', data: { section: id } },
  style: { ...own.style, ...style },
});
const kept: SectionBlock = {
  ...newSection(SECTIONS.action!),
  style: { ...own.style, ground: 'brand', space: 'wide' },
};

describe('a body with shared sections', () => {
  it('has each in its place, looking as it is kept, shown when the page says', () => {
    const page = naming('s1', { screens: 'phone', anchor: 'book', to: '2026-12-31T00:00:00.000Z' });
    const [first, second] = withShared([own, page], new Map([['s1', kept]]));
    expect(first).toBe(own);
    expect(second).toEqual({
      ...kept,
      style: {
        ...{ ground: 'brand', space: 'wide', hidden: false, from: null },
        ...{ screens: 'phone', anchor: 'book', to: '2026-12-31T00:00:00.000Z' },
      },
    });
  });

  it('has nothing where one is gone', () => {
    expect(withShared([naming('s2'), own], new Map())).toEqual([own]);
  });
});
