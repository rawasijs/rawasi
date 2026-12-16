import { describe, expect, it } from 'vitest';
import {
  BLOCK_CHOICES,
  itemsToText,
  moveItem,
  newBlock,
  removeItem,
  replaceItem,
  textToItems,
  wrapSelection,
} from './editing';

describe('editing a body', () => {
  it('starts every block type empty', () => {
    for (const type of BLOCK_CHOICES) expect(newBlock(type).type).toBe(type);
    expect(newBlock('heading')).toEqual({ type: 'heading', level: 2, text: '' });
    expect(newBlock('faq')).toEqual({ type: 'faq', items: [{ question: '', answer: '' }] });
  });

  it('moves, replaces and removes items, ends left alone', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
    expect(replaceItem(['a', 'b'], 1, 'x')).toEqual(['a', 'x']);
    expect(removeItem(['a', 'b', 'c'], 1)).toEqual(['a', 'c']);
  });

  it('wraps a selection in markers, spaces left outside', () => {
    expect(wrapSelection('مرحبا بكم', 6, 9, '**', '**')).toEqual({
      text: 'مرحبا **بكم**',
      start: 8,
      end: 11,
    });
    expect(wrapSelection('a bold b', 1, 7, '*', '*')).toEqual({
      text: 'a *bold* b',
      start: 3,
      end: 7,
    });
    expect(wrapSelection('ab', 1, 1, '[', '](/x)')).toEqual({ text: 'a[](/x)b', start: 2, end: 2 });
  });

  it('turns a list into lines and back', () => {
    expect(itemsToText(['أ', 'ب'])).toBe('أ\nب');
    expect(textToItems('أ\nب')).toEqual(['أ', 'ب']);
  });
});
