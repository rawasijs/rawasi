const HALF_PAIR = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Text with no half of an emoji in it (a file cut in the middle of one): XML and Postgres refuse those. */
export const wellFormed = (s: string): string =>
  /[\ud800-\udfff]/.test(s) ? s.replace(HALF_PAIR, '\ufffd') : s;
