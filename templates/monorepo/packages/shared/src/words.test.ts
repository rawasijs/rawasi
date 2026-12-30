import { describe, expect, it } from 'vitest';
import { partsAmiss, withWords, wordsIn } from './words';

const own = {
  blog: { by: 'بقلم {{name}}', minutes_two: 'دقيقتا قراءة', minutes_few: '{{count}} دقائق' },
  closed: { title: 'نعود قريبًا' },
};

describe('the site’s own words', () => {
  it('are known by their place', () => {
    expect(wordsIn(own).map((w) => w.key)).toEqual([
      'blog.by',
      'blog.minutes_two',
      'blog.minutes_few',
      'closed.title',
    ]);
  });

  it('give way to the staff’s, the rest as they are', () => {
    expect(withWords(own, { 'closed.title': 'نحدّث الموقع', 'gone.word': 'x' })).toEqual({
      ...own,
      closed: { title: 'نحدّث الموقع' },
    });
  });

  it('stay when what is given lost a part of them, or has one nobody fills', () => {
    expect(partsAmiss('blog.by', own.blog.by, 'كتبها {{ author }}')).toEqual({
      ...{ lost: ['name'], unknown: ['author'] },
    });
    const { blog } = withWords(own, {
      'blog.by': 'كتبها الفريق',
      'blog.minutes_two': 'تُقرأ في {{count}}',
      // A counted word may say its number in words.
      'blog.minutes_few': 'دقائق قليلة',
    });
    expect(blog).toEqual({
      ...{ by: own.blog.by, minutes_two: 'تُقرأ في {{count}}', minutes_few: 'دقائق قليلة' },
    });
  });
});
