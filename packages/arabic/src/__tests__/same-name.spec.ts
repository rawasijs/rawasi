import { describe, expect, it } from 'vitest';
import { sameName } from '../same-name';

describe('sameName', () => {
  it('is true for one name in the two languages, however much of it is written', () => {
    for (const [a, b] of [
      ['محمد العتيبي', 'Mohammed Alotaibi'],
      ['محمد عبدالله العتيبي', 'MOHAMMED A ALOTAIBI'],
      ['محمد العتيبي', 'Mohammed Ahmed Alotaibi'],
      ['محمد بن سلمان آل سعود', 'Mohammed Salman Al Saud'],
      ['محمد عبدالله سعد العتيبي', 'Mohammed S. Alotaibi'],
      ['خالد العتيبي', 'K. Alotaibi'],
      ['شيخة الدوسري', 'S Aldosari'],
      ['محمد العتيبي', 'ALOTAIBI, MOHAMMED'],
      ['محمد العتيبي', 'ALOTAIBI/MOHAMMED'],
      ['د. محمد العتيبي', 'محمد العتيبي'],
      ['م/ خالد العتيبي', 'Eng. Khaled Al-Otaibi'],
      ['عبد الرحمن الشهري', 'Abdulrahman Alshehri'],
      ['علي', 'Ali'],
      ['فاطمه الزهراني', 'فاطمة الزهراني'],
      ['Иван Петров', 'Иван  Петров'],
    ])
      for (const [x, y] of [
        [a!, b!],
        [b!, a!],
      ] as const)
        expect(sameName(x, y), `${x} = ${y}`).toBe(true);
  });

  it('is false when a name in it is another', () => {
    for (const [a, b] of [
      ['محمد العتيبي', 'Mahmoud Alotaibi'],
      ['محمد العتيبي', 'Mohammed Alharbi'],
      ['محمد أحمد', 'Ahmed Mohammed'],
      ['محمد سعد العتيبي', 'Mohammed Ahmed Alotaibi'],
      ['محمد سعد أحمد العتيبي', 'Mohammed Ahmed Saad Alotaibi'],
      ['عمر العمري', 'Ammar Alamri'],
      ['محمد', 'محمد العتيبي'],
      ['خالد العتيبي', 'S. Alotaibi'],
      ['محمد', ''],
      ['', ''],
      ['Иван', 'Пётр'],
    ])
      expect(sameName(a!, b!), `${a} ≠ ${b}`).toBe(false);
  });
});
