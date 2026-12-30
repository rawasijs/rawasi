/** The type an SVG file is stored and served as. */
export const SVG_TYPE = 'image/svg+xml';

/** The file is no drawing a browser can read: broken, or made with entities of its own. */
export class SvgUnreadableError extends Error {
  constructor(readonly why: string) {
    super(`The SVG file cannot be read: ${why}`);
    this.name = 'SvgUnreadableError';
  }
}

/** An SVG written again, and its size on the page (null where it says none). */
export interface CleanSvg {
  body: Uint8Array;
  width: number | null;
  height: number | null;
}

/** What draws, and nothing else: whatever is not here goes with all it holds (scripts, pages, links). */
const DRAWS = new Set(
  (
    'svg g defs symbol use switch title desc path rect circle ellipse line polyline polygon ' +
    'text tspan textPath image clipPath mask pattern marker linearGradient radialGradient stop style ' +
    'filter feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting ' +
    'feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR ' +
    'feGaussianBlur feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting ' +
    'feSpotLight feTile feTurbulence'
  ).split(' '),
);
const DEEPEST = 200;
const NAMESPACES = ' xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"';

const TAG = /<([A-Za-z_][\w:.-]*)/y;
const ATTRIBUTE = /\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/y;
const TAG_END = /\s*(\/?)>/y;
const CLOSING = /<\/([A-Za-z_][\w:.-]*)\s*>/y;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const isText = (code: number) =>
  code === 9 || code === 10 || code === 13 || (code >= 32 && code < 0xfffe) || code > 0xffff;

/** The words as they read, their entities undone: what is judged is what the browser will see. */
function read(text: string): string {
  const said = text.replace(/&([^;&\s]{0,12};?)/g, (_, name: string) => {
    const known = name.endsWith(';') ? name.slice(0, -1) : '';
    const number = /^#(?:x([0-9a-f]{1,6})|(\d{1,7}))$/i.exec(known);
    const code = number ? parseInt(number[1] ?? number[2]!, number[1] ? 16 : 10) : 0;
    if (number && code <= 0x10ffff && isText(code)) return String.fromCodePoint(code);
    if (Object.hasOwn(ENTITIES, known)) return ENTITIES[known]!;
    throw new SvgUnreadableError('an unknown entity');
  });
  for (let i = 0; i < said.length; i += 1)
    if (!isText(said.charCodeAt(i))) throw new SvgUnreadableError('a control character');
  return said;
}
const write = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** A part of the drawing itself, or a picture held in the file; never an address elsewhere. */
const isInside = (address: string) =>
  /^#/.test(address) ||
  /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]*$/i.test(address);

/** Styles that reach nothing outside the file; null when they cannot be told (escapes). */
function cleanStyle(css: string): string | null {
  if (css.includes('\\')) return null;
  const clean = css
    .replace(/\/\*[\s\S]*?(\*\/|$)/g, ' ')
    .replace(/@(import|charset|namespace)[^;]*(;|$)/gi, '')
    .replace(/@font-face\s*\{[^}]*(\}|$)/gi, '')
    .replace(/url\(\s*("[^"]*"|'[^']*'|[^)]*)\s*\)?/gi, (whole, address: string) =>
      isInside(address.replace(/^["']|["']$/g, '').trim()) ? whole : 'none',
    );
  return /@import|image-set\(|\bsrc\(|\bimage\(|expression\(|javascript:|-moz-binding|behavior\s*:/i.test(
    clean,
  )
    ? null
    : clean;
}

/** An attribute as it may stay, or null. */
function kept(name: string, value: string): string | null {
  if (/^on/i.test(name) || /^xmlns(:|$)/.test(name)) return null;
  if (name === 'href' || name === 'xlink:href') return isInside(value.trim()) ? value.trim() : null;
  if (name.includes(':')) return name === 'xml:space' || name === 'xml:lang' ? value : null;
  if (name === 'style' || /url\(|\\/i.test(value)) return cleanStyle(value);
  return /javascript:/i.test(value) ? null : value;
}

const lengthOf = (value: string | undefined) => {
  const n = /^\s*(\d*\.?\d+)(px)?\s*$/.exec(value ?? '')?.[1];
  return n && Number(n) > 0 ? Number(n) : null;
};
/** Its size on the page: its own width and height, else those of what it draws in. */
function sizeOf(root: ReadonlyMap<string, string>): [number, number] | null {
  const [width, height] = [lengthOf(root.get('width')), lengthOf(root.get('height'))];
  if (width && height) return [width, height];
  const box = (root.get('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  return box.length === 4 && box[2]! > 0 && box[3]! > 0 ? [box[2]!, box[3]!] : null;
}

/** Whether a file is SVG by its first words: XML with an `<svg>` near its start. */
export function isSvg(body: Uint8Array): boolean {
  const start = Buffer.from(body.subarray(0, 32 * 1024)).toString('utf8');
  return /^\uFEFF?\s*</.test(start) && /<svg[\s>]/.test(start);
}

/**
 * An SVG file written again with only what draws (`DRAWS`) and only what is in the file itself: no
 * script, event, animation, link, page or outside address is left, whatever the file held. Browsers
 * run nothing in an `<img>` either; this keeps it so when the file is opened by its own address.
 */
export function cleanSvg(file: Uint8Array): CleanSvg {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(file);
  } catch {
    throw new SvgUnreadableError('not UTF-8');
  }
  const out: string[] = [];
  const open: { name: string; kept: boolean }[] = [];
  let style: string[] = [];
  let size: [number, number] | null = null;
  let done = false;
  let at = 0;

  const until = (end: string) => {
    const found = text.indexOf(end, at);
    if (found < 0) throw new SvgUnreadableError('it ends midway');
    const part = text.slice(at, found);
    at = found + end.length;
    return part;
  };
  const match = (pattern: RegExp) => {
    pattern.lastIndex = at;
    const found = pattern.exec(text);
    if (found) at = pattern.lastIndex;
    return found;
  };
  const words = (said: string) => {
    const inside = open.at(-1);
    if (!inside) {
      if (said.trim()) throw new SvgUnreadableError('words outside the drawing');
    } else if (inside.kept) (inside.name === 'style' ? style : out).push(said);
  };
  const close = (name: string) => {
    const last = open.pop();
    if (last?.name !== name) throw new SvgUnreadableError(`</${name}> closes nothing`);
    if (last.kept) {
      if (name === 'style') out.push(write(cleanStyle(style.join('')) ?? ''));
      out.push(`</${name}>`);
    }
    done = open.length === 0;
  };

  while (at < text.length) {
    if (text[at] !== '<') {
      const next = text.indexOf('<', at);
      const said = read(text.slice(at, next < 0 ? undefined : next));
      at = next < 0 ? text.length : next;
      words(open.at(-1)?.name === 'style' ? said : write(said));
    } else if (text.startsWith('<!--', at)) until('-->');
    else if (text.startsWith('<?', at)) until('?>');
    else if (text.startsWith('<![CDATA[', at)) {
      at += 9;
      const said = until(']]>');
      words(open.at(-1)?.name === 'style' ? said : write(said));
    } else if (text.startsWith('<!', at)) {
      // Its document type says nothing a browser needs; one with entities of its own is refused.
      if (open.length > 0 || until('>').includes('['))
        throw new SvgUnreadableError('it defines entities');
    } else if (text.startsWith('</', at)) {
      const name = match(CLOSING)?.[1];
      if (!name) throw new SvgUnreadableError('a broken tag');
      close(name);
    } else {
      const name = match(TAG)?.[1];
      if (!name || done) throw new SvgUnreadableError('a broken tag');
      if (open.length === 0 && name !== 'svg') throw new SvgUnreadableError('not a drawing');
      if (open.length >= DEEPEST) throw new SvgUnreadableError('too deep');
      const attributes = new Map<string, string>();
      for (let a = match(ATTRIBUTE); a; a = match(ATTRIBUTE)) {
        const value = kept(a[1]!, read(a[2] ?? a[3] ?? ''));
        if (value !== null && !attributes.has(a[1]!)) attributes.set(a[1]!, value);
      }
      const end = match(TAG_END);
      if (!end) throw new SvgUnreadableError('a broken tag');
      const root = open.length === 0;
      if (root) {
        size = sizeOf(attributes);
        // Without it, the drawing is cut to its box instead of growing with it.
        if (size && !attributes.has('viewBox')) attributes.set('viewBox', `0 0 ${size.join(' ')}`);
      }
      const stays = DRAWS.has(name) && (root || open.at(-1)!.kept);
      open.push({ name, kept: stays });
      if (stays) {
        if (name === 'style') style = [];
        const said = [...attributes].map(([key, value]) => ` ${key}="${write(value)}"`).join('');
        out.push(`<${name}${root ? NAMESPACES : ''}${said}>`);
      }
      if (end[1]) close(name);
    }
  }
  if (!done) throw new SvgUnreadableError('it ends midway');
  const [width, height] = (size ?? []).map((n) => Math.max(1, Math.round(n)));
  return {
    body: new TextEncoder().encode(out.join('')),
    width: width ?? null,
    height: height ?? null,
  };
}
