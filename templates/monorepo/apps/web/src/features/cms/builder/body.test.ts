import type { Block } from '@starter/api-types';
import { CORE_SECTIONS, newSection } from '@rawasi/cms';
import { describe, expect, it } from 'vitest';
import {
  bodyFrom,
  duplicatePart,
  insertPart,
  landingOf,
  orderParts,
  removePart,
  setText,
  type Body,
} from './body';

const p = (text: string): Block => ({ type: 'paragraph', text });
const texts = (b: Body) => b.blocks.map((x) => ('text' in x ? x.text : x.type));

describe('a page’s body while it is built', () => {
  it('keeps each part’s key with it as parts move, come and go', () => {
    const body = bodyFrom([p('a'), p('b'), p('c')]);
    const [a, b, c] = body.keys;
    const moved = orderParts(body, [b!, c!, a!]);
    expect(texts(moved)).toEqual(['b', 'c', 'a']);
    expect(moved.keys).toEqual([b, c, a]);
    expect(removePart(moved, 1).keys).toEqual([b, a]);
    const more = insertPart(body, 1, p('new'));
    expect(texts(more)).toEqual(['a', 'new', 'b', 'c']);
    expect(new Set(more.keys).size).toBe(4);
  });

  it('copies a part whole, so changing one leaves the other', () => {
    const section: Block = {
      type: 'section',
      section: 'numbers',
      data: { items: [{ value: '3' }] },
      style: {
        ground: 'plain',
        space: 'normal',
        screens: 'all',
        anchor: null,
        hidden: false,
        from: null,
        to: null,
      },
    };
    const body = duplicatePart(bodyFrom([section]), 0);
    const next = setText(body, '1.data.items.0.value', '4');
    expect(next.blocks[0]).toMatchObject({ data: { items: [{ value: '3' }] } });
    expect(next.blocks[1]).toMatchObject({ data: { items: [{ value: '4' }] } });
  });

  it('makes the phone’s version of a section from what is typed on a phone', () => {
    const body = bodyFrom([
      { ...newSection(CORE_SECTIONS.scenes), data: { items: [{ title: 'واسع' }, { title: 'ب' }] } },
    ] as Block[]);
    const next = setText(body, '0.phone.items.1.title', 'طويل');
    expect(next.blocks[0]).toMatchObject({
      data: { items: [{ title: 'واسع' }, { title: 'ب' }] },
      phone: { items: [{}, { title: 'طويل' }] },
    });
    expect(setText(body, '0.phone.__proto__.x', 'x').blocks).toEqual(body.blocks);
  });

  it('ignores a path that leads nowhere', () => {
    const body = bodyFrom([p('a')]);
    expect(setText(body, '4.data.title', 'x').blocks).toEqual(body.blocks);
    expect(setText(body, '0.__proto__.x', 'x').blocks).toEqual(body.blocks);
    expect(setText(body, '0.data.text.x', 'x').blocks).toEqual(body.blocks);
  });
});

describe('landingOf', () => {
  const places = [
    { index: 0, top: -400, bottom: 200 },
    { index: 1, top: 200, bottom: 600 },
  ];
  it('lands before the first part whose middle is below the pointer, or at the end', () => {
    expect(landingOf(places, 10, 2)).toBe(1);
    expect(landingOf(places, -200, 2)).toBe(0);
    expect(landingOf(places, 590, 2)).toBe(2);
    expect(landingOf([], 10, 0)).toBe(0);
  });
});
