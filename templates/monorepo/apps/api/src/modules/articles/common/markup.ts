/**
 * Just enough of HTML and XML to read what a page or a feed says: its words, never its markup. Each
 * character is passed over a fixed number of times, however broken the file is.
 */
type Token =
  | { kind: 'text'; text: string }
  | { kind: 'raw'; text: string }
  | { kind: 'open' | 'close'; name: string; attributes: string };

const TAG = /^<(\/?)([a-z][a-z0-9:._-]*)/i;
/** What holds code, not words, up to its own end. */
const CODE = new Set(['script', 'style']);

function* tokens(source: string): Generator<Token> {
  let at = 0;
  while (at < source.length) {
    const lt = source.indexOf('<', at);
    if (lt < 0) {
      yield { kind: 'text', text: source.slice(at) };
      return;
    }
    if (lt > at) yield { kind: 'text', text: source.slice(at, lt) };
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt);
      if (end < 0) return;
      at = end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt);
      if (end < 0) return;
      yield { kind: 'raw', text: source.slice(lt + 9, end) };
      at = end + 3;
      continue;
    }
    const gt = source.indexOf('>', lt);
    if (gt < 0) return;
    const tag = TAG.exec(source.slice(lt, Math.min(gt, lt + 80)));
    if (!tag) {
      // `<!doctype>`, `<?xml ?>`; or a bare «<» in the words, which stays one.
      const declared = source[lt + 1] === '!' || source[lt + 1] === '?';
      if (!declared) yield { kind: 'text', text: '<' };
      at = declared ? gt + 1 : lt + 1;
      continue;
    }
    const name = tag[2]!.toLowerCase();
    const inside = source.slice(lt + tag[0].length, gt);
    yield { kind: tag[1] ? 'close' : 'open', name, attributes: inside };
    if (!tag[1] && inside.endsWith('/')) yield { kind: 'close', name, attributes: '' };
    at = gt + 1;
    if (!tag[1] && CODE.has(name)) {
      const end = new RegExp(`</${name}`, 'gi');
      end.lastIndex = at;
      const found = end.exec(source);
      if (!found) return;
      at = found.index;
    }
  }
}

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  pound: '£',
  euro: '€',
};

const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, code: string) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
  });

const line = (text: string) => text.replace(/\s+/g, ' ').trim();
const attribute = (attributes: string, name: string): string | null => {
  const found = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    'i',
  ).exec(attributes);
  return found ? decode(found[1] ?? found[2] ?? found[3] ?? '') : null;
};

/** What stands around a page's own words. */
const AROUND = new Set(
  'nav header footer aside form noscript svg template iframe button select dialog'.split(' '),
);
const LINES = new Set(
  'p div li ul ol h1 h2 h3 h4 h5 h6 tr td th br section article main blockquote dt dd figcaption'.split(
    ' ',
  ),
);
/** What a page's own text is written in, not its cards and labels. */
const PROSE = new Set(['p', 'li', 'td', 'blockquote', 'dd']);

export interface PageLink {
  url: string;
  title: string;
}
export interface PageRead {
  title: string;
  text: string;
  /** Characters of running text: a page that only lists others has few. */
  prose: number;
  /** Its links to pages of the same site whose words read as a title. */
  links: PageLink[];
}

/** The fewest characters and words of a link that names an article rather than a part of a menu. */
const TITLE_CHARS = 25;
const TITLE_WORDS = 4;

/** A page as its reader sees it: its title, its words, and the pages it leads to. */
export function readPage(html: string, url: string): PageRead {
  const strict = read(html, url, true);
  // A menu never closed swallows the page: read again with it in.
  return strict.text.length >= 200 ? strict : read(html, url, false);
}

function read(html: string, url: string, strict: boolean): PageRead {
  const text: string[] = [];
  const links = new Map<string, string>();
  const host = new URL(url).host;
  let title = '';
  let named = '';
  let inTitle = false;
  let around = 0;
  let prose = 0;
  let depth = 0;
  let link: { href: string; words: string[] } | null = null;
  for (const t of tokens(html)) {
    if (t.kind === 'text' || t.kind === 'raw') {
      const words = t.kind === 'raw' ? t.text : decode(t.text);
      if (inTitle) title += words;
      else if (around === 0) {
        text.push(words);
        link?.words.push(words);
        if (depth > 0) prose += line(words).length;
      }
      continue;
    }
    const open = t.kind === 'open';
    if (t.name === 'title') inTitle = open && !title;
    else if (t.name === 'meta' && open) {
      if (attribute(t.attributes, 'property') === 'og:title')
        named = attribute(t.attributes, 'content') ?? '';
    } else if (strict && AROUND.has(t.name)) around = Math.max(0, around + (open ? 1 : -1));
    else if (t.name === 'a') {
      if (open) link = { href: attribute(t.attributes, 'href') ?? '', words: [] };
      else if (link) {
        const to = within(link.href, url);
        const words = line(link.words.join(' '));
        if (
          to &&
          to.host === host &&
          words.length >= TITLE_CHARS &&
          words.split(' ').length >= TITLE_WORDS
        )
          links.set(to.href, words);
        link = null;
      }
    }
    if (LINES.has(t.name)) text.push('\n');
    // One left open (`<p>` needs no end) still counts as one.
    if (PROSE.has(t.name)) depth = open ? 1 : 0;
  }
  links.delete(new URL(url).href);
  return {
    title: line(named || title),
    text: text.join('').split('\n').map(line).filter(Boolean).join('\n'),
    prose,
    links: [...links].map(([to, words]) => ({ url: to, title: words })),
  };
}

/** An address in a page, whole; null for what is not a page (a mail link, a script). */
function within(href: string, base: string): URL | null {
  try {
    const url = new URL(href, base);
    if (url.protocol !== 'https:') return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

/** Words out of a piece of HTML. */
export const wordsIn = (html: string): string => read(html, 'https://none.invalid/', false).text;

export interface FeedItem {
  title: string;
  url: string;
  text: string;
  at: Date | null;
}

/** An RSS or Atom feed's entries, in its order; null when it is not a feed. */
export function readFeed(xml: string): FeedItem[] | null {
  if (!/<(rss|feed|rdf:rdf)[\s>]/i.test(xml.slice(0, 3000))) return null;
  const items: FeedItem[] = [];
  let item: Record<string, string> | null = null;
  let field: string | null = null;
  for (const t of tokens(xml)) {
    if (t.kind === 'text' || t.kind === 'raw') {
      if (item && field)
        item[field] = (item[field] ?? '') + (t.kind === 'raw' ? t.text : decode(t.text));
      continue;
    }
    const open = t.kind === 'open';
    if (t.name === 'item' || t.name === 'entry') {
      if (open) item = {};
      else if (item) {
        const url = within((item.link ?? '').trim(), 'https://none.invalid/');
        const title = line(wordsIn(item.title ?? ''));
        const at = new Date((item.pubdate ?? item.published ?? item.updated ?? '').trim());
        if (url && url.host !== 'none.invalid' && title)
          items.push({
            title,
            url: url.href,
            text: wordsIn(
              item['content:encoded'] ?? item.content ?? item.description ?? item.summary ?? '',
            ),
            at: Number.isNaN(at.getTime()) ? null : at,
          });
        item = null;
      }
      field = null;
    } else if (item) {
      if (!open) field = null;
      else if (t.name === 'link' && attribute(t.attributes, 'href')) {
        // Atom's: an entry has several, its own page is the plain one.
        if ((attribute(t.attributes, 'rel') ?? 'alternate') === 'alternate')
          item.link = attribute(t.attributes, 'href')!;
      } else field = t.name;
    }
  }
  return items;
}
