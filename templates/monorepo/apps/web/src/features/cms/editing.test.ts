import { describe, expect, it } from 'vitest';
import {
  BLOCK_CHOICES,
  itemsToText,
  linkAt,
  moveItem,
  newBlock,
  removeItem,
  replaceItem,
  textToItems,
  withLink,
  withoutLink,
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

  it('finds the link the cursor is in, not one it only stands beside', () => {
    const text = 'اقرأ [من نحن](/about) أو [الأسعار](/plans).';
    const about = { start: 5, end: 21, words: 'من نحن', href: '/about' };
    expect(linkAt(text, 8, 8)).toEqual(about);
    expect(linkAt(text, 18, 18)).toEqual(about);
    expect(linkAt(text, 5, 5)).toBeNull();
    expect(linkAt(text, 21, 21)).toBeNull();
    // A selection that runs over it is on it.
    expect(linkAt(text, 0, 12)).toEqual(about);
    expect(linkAt(text, 30, 30)?.href).toBe('/plans');
    expect(linkAt('لا رابط هنا', 3, 3)).toBeNull();
  });

  it('puts a link on the selected words, or names it after what it opens', () => {
    const nowhere = { now: null };
    expect(
      withLink(
        'اقرأ عنا هنا',
        { start: 5, end: 8, ...nowhere },
        { href: '/about', title: 'من نحن' },
      ).text,
    ).toBe('اقرأ [عنا](/about) هنا');
    expect(
      withLink('اقرأ ', { start: 5, end: 5, ...nowhere }, { href: '/about', title: 'من [نحن]' }),
    ).toEqual({ text: 'اقرأ [من نحن](/about)', start: 21, end: 21 });
    // With no name to give it, the words are the person's to type.
    expect(
      withLink('', { start: 0, end: 0, ...nowhere }, { href: 'https://a.sa', title: null }),
    ).toEqual({ text: '[](https://a.sa)', start: 1, end: 1 });
  });

  it('leads a link elsewhere with its words kept, or takes it off them', () => {
    const text = 'اقرأ [من نحن](/about) الآن';
    const now = linkAt(text, 8, 8)!;
    expect(withLink(text, { start: 8, end: 8, now }, { href: '/team', title: 'فريقنا' }).text).toBe(
      'اقرأ [من نحن](/team) الآن',
    );
    expect(withoutLink(text, now)).toEqual({ text: 'اقرأ من نحن الآن', start: 5, end: 11 });
  });

  it('turns a list into lines and back', () => {
    expect(itemsToText(['أ', 'ب'])).toBe('أ\nب');
    expect(textToItems('أ\nب')).toEqual(['أ', 'ب']);
  });
});
