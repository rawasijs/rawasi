import { escapeHtml } from './text';

/**
 * Formatting inside a line of text, kept as plain characters so the text stays readable and
 * safe: `**bold**`, `*italic*`, `[a link](https://…)` and new lines. A backslash keeps a marker
 * as a character (`\*`). Markers that do not close are just text.
 */
export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineNode[] }
  | { type: 'italic'; children: InlineNode[] }
  | { type: 'link'; href: string; children: InlineNode[] }
  | { type: 'break' };

const ESCAPABLE = '\\*[]()';

/**
 * A link's target when it is one a page may carry: `https://` or `http://` with a host,
 * `mailto:`, `tel:`, a path on the same site (`/about`, never `//host`), or an anchor (`#faq`).
 * Anything else (`javascript:`, `data:`, a bare word) is null.
 */
export function safeHref(href: string): string | null {
  const value = href.trim();
  if (value.length === 0 || value.length > 2000 || /[\s<>"'`]/.test(value)) return null;
  if (value.startsWith('#')) return value.length > 1 ? value : null;
  if (value.startsWith('/'))
    return value.startsWith('//') || value.startsWith('/\\') ? null : value;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1]?.toLowerCase();
  if (scheme === 'mailto' || scheme === 'tel')
    return value.length > scheme.length + 1 ? value : null;
  if (scheme !== 'http' && scheme !== 'https') return null;
  try {
    const url = new URL(value);
    return url.hostname ? value : null;
  } catch {
    return null;
  }
}

/** Where `marker` closes, from `from`; a single `*` skips over `**…**` pairs inside it. */
function closing(text: string, from: number, marker: '*' | '**'): number {
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') {
      i++;
      continue;
    }
    if (c === '\n') return -1;
    if (text.startsWith('**', i)) {
      if (marker === '**') return i;
      const end = closing(text, i + 2, '**');
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (c === '*' && marker === '*') return i;
  }
  return -1;
}

/** How far a link's label and target may run: a longer one is text, and parsing stays linear. */
const LINK_REACH = 1000;
/** Formatting inside formatting this deep is left as text. */
const MAX_DEPTH = 4;

/** The `]` that closes the `[` at `open`, brackets inside counted. */
function closingBracket(text: string, open: number): number {
  let depth = 0;
  const last = Math.min(text.length, open + LINK_REACH);
  for (let i = open; i < last; i++) {
    const c = text[i];
    if (c === '\\') i++;
    else if (c === '[') depth++;
    else if (c === ']' && --depth === 0) return i;
    else if (c === '\n') return -1;
  }
  return -1;
}

const spaced = (c: string | undefined) => c === undefined || /\s/.test(c);

/** The formatting in a line of text, as nodes (never HTML). */
export function parseInline(text: string): InlineNode[] {
  return parse(text, 0);
}

function parse(text: string, depth: number): InlineNode[] {
  const nodes: InlineNode[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) nodes.push({ type: 'text', text: buffer });
    buffer = '';
  };
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    const next = text[i + 1];
    if (c === '\\' && next !== undefined && ESCAPABLE.includes(next)) {
      buffer += next;
      i += 2;
      continue;
    }
    if (c === '\r') {
      i++;
      continue;
    }
    if (c === '\n') {
      flush();
      nodes.push({ type: 'break' });
      i++;
      continue;
    }
    if (c === '*' && depth < MAX_DEPTH) {
      const marker = next === '*' ? '**' : '*';
      const start = i + marker.length;
      const end = closing(text, start, marker);
      if (end > start && !spaced(text[start]) && !spaced(text[end - 1])) {
        flush();
        nodes.push({
          type: marker === '**' ? 'bold' : 'italic',
          children: parse(text.slice(start, end), depth + 1),
        });
        i = end + marker.length;
        continue;
      }
      buffer += marker;
      i += marker.length;
      continue;
    }
    if (c === '[' && depth < MAX_DEPTH) {
      const close = closingBracket(text, i);
      if (close > i + 1 && text[close + 1] === '(') {
        const target = text.slice(close + 2, close + 2 + LINK_REACH);
        const end = target.indexOf(')');
        const href = end > 0 ? safeHref(target.slice(0, end)) : null;
        if (href) {
          flush();
          nodes.push({
            type: 'link',
            href,
            children: parse(text.slice(i + 1, close), depth + 1),
          });
          i = close + 2 + end + 1;
          continue;
        }
      }
    }
    buffer += c;
    i++;
  }
  flush();
  return nodes;
}

function nodesToText(nodes: readonly InlineNode[]): string {
  return nodes
    .map((n) => (n.type === 'text' ? n.text : n.type === 'break' ? '\n' : nodesToText(n.children)))
    .join('');
}

/** The words of a formatted line, markers gone: for search, summaries and reading time. */
export function inlineToText(text: string): string {
  return nodesToText(parseInline(text));
}

/** Whether a link leaves the site (it then opens with `rel="noopener noreferrer"`). */
export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

function nodesToHtml(nodes: readonly InlineNode[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
          return escapeHtml(n.text);
        case 'break':
          return '<br>';
        case 'bold':
          return `<strong>${nodesToHtml(n.children)}</strong>`;
        case 'italic':
          return `<em>${nodesToHtml(n.children)}</em>`;
        case 'link': {
          const rel = isExternalHref(n.href) ? ' rel="noopener noreferrer"' : '';
          return `<a href="${escapeHtml(n.href)}"${rel}>${nodesToHtml(n.children)}</a>`;
        }
      }
    })
    .join('');
}

/** A formatted line as HTML: every character escaped, only the tags it implies. */
export function inlineToHtml(text: string): string {
  return nodesToHtml(parseInline(text));
}
