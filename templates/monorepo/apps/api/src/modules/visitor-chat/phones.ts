/** A digit however it is written: Latin, Arabic or Persian. */
const DIGIT = '[0-9\\u0660-\\u0669\\u06F0-\\u06F9]';
/** What people put between a number's digits; a chat adds marks of direction nobody sees. */
const BETWEEN = '[\\s\\u200B-\\u200F\\u202A-\\u202E\\u2066-\\u2069\\-\\u2013._()/]{0,3}';
/**
 * Seven digits or more, together or a little apart: a phone, and an ID or a card's number as well. A
 * price or a year is shorter, and a long price has its commas.
 */
const LONG_NUMBER = new RegExp(`(?:(?:\\+|00)${BETWEEN})?${DIGIT}(?:${BETWEEN}${DIGIT}){6,}`, 'g');

const latin = (text: string) =>
  text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

const DATE = new RegExp(`^${DIGIT}{1,4}[-/.]${DIGIT}{1,2}[-/.]${DIGIT}{2,4}$`);
/** With its country's code, or a Saudi number as people type it. */
const PHONE =
  /^(?:(?:\+|00)[1-9]\d{7,13}|(?:966|971|965|973|974|968|967)\d{7,9}|0?5\d{8}|01\d{8})$/;

/**
 * What was written with every long number out of it, and the last of them that is a phone: a number
 * is for the team, so neither the model's provider nor the kept chat ever has one.
 */
export function withoutPhones(text: string, mark: string): { text: string; phone: string | null } {
  let phone: string | null = null;
  const rest = text.replace(LONG_NUMBER, (found) => {
    if (DATE.test(found.trim())) return found;
    const digits = latin(found).replace(/[^\d+]/g, '');
    if (PHONE.test(digits)) phone = digits;
    return mark;
  });
  return { text: rest, phone };
}
