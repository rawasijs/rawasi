import { isCivilDate } from '@rawasi/shared';
import { safeHref } from './inline';
import type { BlockError, BlockErrorCode } from './blocks';

/**
 * Sections: the full-width parts a page is built from (films that change with the scroll, big
 * numbers, plans, a last call to action). Each type is described once, here or in the project: the
 * API checks what is saved against the description, the admin draws its form from it, and the site
 * has a component for it. A project's own section is one more description and one more component.
 */

export type SectionFieldKind =
  /** One line. */
  | 'text'
  /** A few lines. */
  | 'longText'
  /** A list written a line each (a plan's points). */
  | 'lines'
  /** A file of the media library with the point that stays in view when it is cropped. */
  | 'media'
  /** One of `options`. */
  | 'choice'
  | 'toggle'
  /** A path on the site, or an address elsewhere. */
  | 'link'
  /** A day of the calendar (`2026-12-31`): when an offer ends, when an event is. */
  | 'date'
  /** An icon of the site's, by name. */
  | 'icon'
  /** A record of the app's own list `from`, by its id (a form, a section kept once): `''` for none. */
  | 'pick'
  /** A list of entries, each with `fields` of its own. */
  | 'items';

export interface SectionField {
  name: string;
  kind: SectionFieldKind;
  /** A section shown on the site cannot be saved without it. */
  required?: boolean;
  /** Characters of a text, or entries of `items`. */
  max?: number;
  /** The fewest entries of `items`, and how many a new section starts with. */
  min?: number;
  options?: readonly string[];
  /** What a new section starts with. */
  default?: string | boolean;
  /** What a `media` field takes (default: either). */
  accept?: 'image' | 'film' | 'any';
  /** The list a `pick` field chooses from, by the name the app gave it (`forms`). */
  from?: string;
  fields?: readonly SectionField[];
}

export interface SectionDefinition {
  type: string;
  /** Where the admin's library lists it. */
  group: 'cinema' | 'content' | 'action';
  fields: readonly SectionField[];
  /** Its ground is a film or a picture of its own: the choice of ground is not offered. */
  ownGround?: boolean;
}

/** The section types a project has, by type. */
export type SectionCatalog = Readonly<Record<string, SectionDefinition>>;

/** A file and the point of it (percent from its left and top) kept in view when it is cropped. */
export interface MediaPoint {
  id: string;
  x: number;
  y: number;
}
type SectionValue = string | boolean | MediaPoint | SectionData[] | null;
/** A section's fields by name: texts, switches, `MediaPoint`s, and lists of more of the same. */
export type SectionData = Record<string, unknown>;

export const SECTION_GROUNDS = ['plain', 'tint', 'dark', 'brand'] as const;
export const SECTION_SPACES = ['tight', 'normal', 'wide'] as const;
export const SECTION_SCREENS = ['all', 'phone', 'desktop'] as const;

export interface SectionStyle {
  ground: (typeof SECTION_GROUNDS)[number];
  space: (typeof SECTION_SPACES)[number];
  /** On every screen, or only on one kind. */
  screens: (typeof SECTION_SCREENS)[number];
  /** The name a link on the page goes to (`#plans`). */
  anchor: string | null;
  /** Kept, not shown. */
  hidden: boolean;
  /** Shown from this instant, and until that one (ISO). */
  from: string | null;
  to: string | null;
}

export interface SectionBlock {
  type: 'section';
  section: string;
  data: SectionData;
  style: SectionStyle;
  /**
   * What phones show instead: the same shape as `data`, with only what differs (a tall film, a
   * shorter line). Anything not in it is the same as on a computer.
   */
  phone?: SectionData;
}

export const DEFAULT_SECTION_STYLE: SectionStyle = {
  ground: 'plain',
  space: 'normal',
  screens: 'all',
  anchor: null,
  hidden: false,
  from: null,
  to: null,
};

const MAX = { text: 300, longText: 2000, lines: 3000, items: 20, link: 2000 } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const title: SectionField = { name: 'title', kind: 'text', required: true, max: 160 };
/** The end of the title, in the site's accent colour. */
const accent: SectionField = { name: 'accent', kind: 'text', max: 160 };
const text: SectionField = { name: 'text', kind: 'longText' };
const heading: SectionField[] = [{ ...title, required: false }, accent];
const button: SectionField[] = [
  { name: 'button', kind: 'text', max: 60 },
  { name: 'href', kind: 'link' },
];

/** The sections every site has. Add a project's own with `sectionCatalog`. */
export const CORE_SECTIONS = {
  // Films pinned to the screen, changing as the page is scrolled.
  scenes: {
    type: 'scenes',
    group: 'cinema',
    ownGround: true,
    fields: [
      { name: 'pace', kind: 'choice', options: ['quick', 'normal', 'calm'], default: 'normal' },
      {
        name: 'items',
        kind: 'items',
        min: 1,
        max: 6,
        fields: [
          { name: 'media', kind: 'media', required: true },
          { name: 'lead', kind: 'text', max: 120 },
          title,
          accent,
          text,
          ...button,
        ],
      },
    ],
  },
  // A film across the screen with one line of the story over it.
  film: {
    type: 'film',
    group: 'cinema',
    ownGround: true,
    fields: [
      { name: 'media', kind: 'media', required: true },
      title,
      accent,
      text,
      ...button,
      { name: 'loop', kind: 'toggle', default: true },
    ],
  },
  // Steps read one by one beside a picture that stays and changes with them.
  steps: {
    type: 'steps',
    group: 'cinema',
    fields: [
      ...heading,
      {
        name: 'items',
        kind: 'items',
        min: 2,
        max: 8,
        fields: [title, text, { name: 'media', kind: 'media', required: true }],
      },
    ],
  },
  numbers: {
    type: 'numbers',
    group: 'content',
    fields: [
      ...heading,
      {
        name: 'items',
        kind: 'items',
        min: 2,
        max: 4,
        fields: [
          { name: 'value', kind: 'text', required: true, max: 12 },
          { name: 'label', kind: 'text', required: true, max: 120 },
        ],
      },
    ],
  },
  cards: {
    type: 'cards',
    group: 'content',
    fields: [
      ...heading,
      { name: 'look', kind: 'choice', options: ['photos', 'icons'], default: 'photos' },
      {
        name: 'items',
        kind: 'items',
        min: 2,
        max: 12,
        fields: [
          { name: 'media', kind: 'media', accept: 'image' },
          { name: 'icon', kind: 'icon' },
          title,
          text,
          { name: 'href', kind: 'link' },
        ],
      },
    ],
  },
  split: {
    type: 'split',
    group: 'content',
    fields: [
      title,
      accent,
      text,
      ...button,
      { name: 'media', kind: 'media', required: true },
      { name: 'side', kind: 'choice', options: ['end', 'start'], default: 'end' },
    ],
  },
  compare: {
    type: 'compare',
    group: 'content',
    fields: [
      ...heading,
      {
        name: 'items',
        kind: 'items',
        min: 2,
        max: 12,
        fields: [
          { name: 'before', kind: 'text', required: true },
          { name: 'after', kind: 'text', required: true },
        ],
      },
    ],
  },
  questions: {
    type: 'questions',
    group: 'content',
    fields: [
      ...heading,
      {
        name: 'items',
        kind: 'items',
        min: 1,
        max: 30,
        fields: [
          { name: 'question', kind: 'text', required: true },
          { name: 'answer', kind: 'longText', required: true },
        ],
      },
    ],
  },
  logos: {
    type: 'logos',
    group: 'content',
    fields: [
      ...heading,
      {
        name: 'items',
        kind: 'items',
        min: 2,
        max: 20,
        fields: [
          { name: 'media', kind: 'media', accept: 'image', required: true },
          { name: 'title', kind: 'text', required: true, max: 120 },
          { name: 'href', kind: 'link' },
        ],
      },
    ],
  },
  posts: { type: 'posts', group: 'content', fields: [...heading] },
  plans: {
    type: 'plans',
    group: 'action',
    fields: [
      ...heading,
      {
        name: 'items',
        kind: 'items',
        min: 1,
        max: 4,
        fields: [
          { name: 'title', kind: 'text', required: true, max: 60 },
          { name: 'price', kind: 'text', required: true, max: 20 },
          { name: 'per', kind: 'text', max: 60 },
          { name: 'points', kind: 'lines' },
          ...button,
          { name: 'best', kind: 'toggle', default: false },
        ],
      },
      { name: 'note', kind: 'text' },
    ],
  },
  action: {
    type: 'action',
    group: 'action',
    ownGround: true,
    fields: [title, accent, text, ...button, { name: 'media', kind: 'media' }],
  },
} as const satisfies SectionCatalog;

/** The core sections and the project's own; one of the project's replaces a core one's type. */
export function sectionCatalog(...own: readonly SectionDefinition[]): SectionCatalog {
  return { ...CORE_SECTIONS, ...Object.fromEntries(own.map((d) => [d.type, d])) };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** The entries of an `items` field (none when it is not a list). */
export const sectionItems = (data: SectionData, field = 'items'): SectionData[] => {
  const v = data[field];
  return Array.isArray(v) ? v.filter(isRecord) : [];
};

export const isMediaPoint = (v: unknown): v is MediaPoint =>
  isRecord(v) && typeof v.id === 'string' && typeof v.x === 'number' && typeof v.y === 'number';

/** An empty value of a field, or what it starts with. */
function startOf(field: SectionField): SectionValue {
  switch (field.kind) {
    case 'toggle':
      return field.default === true;
    case 'choice':
      return (field.default as string | undefined) ?? field.options?.[0] ?? '';
    case 'media':
      return null;
    case 'items':
      return Array.from({ length: field.min ?? 1 }, () => newEntry(field.fields ?? []));
    default:
      return (field.default as string | undefined) ?? '';
  }
}

/** A new entry of an `items` list (or a new section's data): every field at its start. */
export function newEntry(fields: readonly SectionField[]): SectionData {
  return Object.fromEntries(fields.map((f) => [f.name, startOf(f)]));
}

export function newSection(definition: SectionDefinition): SectionBlock {
  return {
    type: 'section',
    section: definition.type,
    data: newEntry(definition.fields),
    style: { ...DEFAULT_SECTION_STYLE },
  };
}

/** Whether a section is on the site at `now`: not hidden, and between its dates. */
export function isSectionLive(block: Pick<SectionBlock, 'style'>, now: Date): boolean {
  const { hidden, from, to } = block.style;
  if (hidden) return false;
  return !(from && new Date(from) > now) && !(to && new Date(to) <= now);
}

type Fail = (path: string, code: BlockErrorCode) => void;

function readValue(
  raw: unknown,
  field: SectionField,
  path: string,
  strict: boolean,
  fail: Fail,
): SectionValue {
  const required = strict && field.required === true;
  switch (field.kind) {
    case 'toggle':
      return raw === undefined ? field.default === true : raw === true;
    case 'choice': {
      const options = field.options ?? [];
      if (raw === undefined || raw === null || raw === '') return startOf(field);
      if (typeof raw !== 'string' || !options.includes(raw)) fail(path, 'BLOCK_STYLE_INVALID');
      return typeof raw === 'string' ? raw : startOf(field);
    }
    case 'pick': {
      const id = typeof raw === 'string' ? raw.trim().toLowerCase() : (raw ?? '');
      if (id === '' ? required : typeof id !== 'string' || !UUID.test(id))
        fail(path, 'BLOCK_PICK_INVALID');
      return typeof id === 'string' ? id : '';
    }
    case 'date': {
      const day = typeof raw === 'string' ? raw.trim() : (raw ?? '');
      if (day === '' ? required : !isCivilDate(day)) fail(path, 'BLOCK_DATE_INVALID');
      return typeof day === 'string' ? day : '';
    }
    case 'media': {
      if (raw === undefined || raw === null) {
        if (required) fail(path, 'BLOCK_MEDIA_INVALID');
        return null;
      }
      const id = isRecord(raw) && typeof raw.id === 'string' ? raw.id.trim().toLowerCase() : '';
      if (!UUID.test(id)) {
        fail(path, 'BLOCK_MEDIA_INVALID');
        return null;
      }
      const percent = (v: unknown) =>
        typeof v === 'number' && Number.isFinite(v)
          ? Math.min(100, Math.max(0, Math.round(v)))
          : 50;
      const point = raw as Record<string, unknown>;
      return { id, x: percent(point.x), y: percent(point.y) };
    }
    case 'items': {
      const list = Array.isArray(raw) ? raw : [];
      if (strict && list.length < (field.min ?? 1)) fail(path, 'BLOCK_ITEMS_REQUIRED');
      const max = field.max ?? MAX.items;
      if (list.length > max) fail(path, 'BLOCK_ITEMS_TOO_MANY');
      return list
        .slice(0, max)
        .map((item, i) => readFields(item, field.fields ?? [], `${path}.${i}`, strict, fail));
    }
    default: {
      if (raw !== undefined && raw !== null && typeof raw !== 'string') {
        fail(path, 'BLOCK_TEXT_REQUIRED');
        return '';
      }
      const value = (raw ?? '').trim();
      if (!value) {
        if (required) fail(path, 'BLOCK_TEXT_REQUIRED');
        return '';
      }
      const max = field.max ?? (field.kind === 'icon' ? 60 : MAX[field.kind]);
      if (value.length > max) fail(path, 'BLOCK_TEXT_TOO_LONG');
      if (field.kind === 'link') {
        const href = safeHref(value);
        if (!href) fail(path, 'BLOCK_LINK_INVALID');
        return href ?? value;
      }
      if (field.kind === 'icon' && !/^[A-Za-z][\w-]*$/.test(value))
        fail(path, 'BLOCK_STYLE_INVALID');
      return value;
    }
  }
}

function readFields(
  raw: unknown,
  fields: readonly SectionField[],
  path: string,
  strict: boolean,
  fail: Fail,
): SectionData {
  const from = isRecord(raw) ? raw : {};
  return Object.fromEntries(
    fields.map((f) => [f.name, readValue(from[f.name], f, `${path}.${f.name}`, strict, fail)]),
  );
}

const oneOf = <T extends string>(
  value: unknown,
  options: readonly T[],
  path: string,
  fail: Fail,
): T => {
  if (value === undefined || value === null) return options[0]!;
  if (typeof value === 'string' && (options as readonly string[]).includes(value))
    return value as T;
  fail(path, 'BLOCK_STYLE_INVALID');
  return options[0]!;
};

function readStyle(raw: unknown, path: string, fail: Fail): SectionStyle {
  const s = isRecord(raw) ? raw : {};
  const instant = (name: 'from' | 'to') => {
    const value = s[name];
    if (value === undefined || value === null || value === '') return null;
    const at = typeof value === 'string' ? new Date(value) : new Date(NaN);
    if (Number.isNaN(at.getTime())) {
      fail(`${path}.${name}`, 'BLOCK_DATE_INVALID');
      return null;
    }
    return at.toISOString();
  };
  const anchor = typeof s.anchor === 'string' ? s.anchor.trim().replace(/^#/, '') : '';
  if (anchor && !/^[\p{L}\p{N}][\p{L}\p{N}-]{0,59}$/u.test(anchor))
    fail(`${path}.anchor`, 'BLOCK_STYLE_INVALID');
  const from = instant('from');
  const to = instant('to');
  if (from && to && from >= to) fail(`${path}.to`, 'BLOCK_DATE_INVALID');
  return {
    ground: oneOf(s.ground, SECTION_GROUNDS, `${path}.ground`, fail),
    space: oneOf(s.space, ['normal', 'tight', 'wide'] as const, `${path}.space`, fail),
    screens: oneOf(s.screens, SECTION_SCREENS, `${path}.screens`, fail),
    anchor: anchor || null,
    hidden: s.hidden === true,
    from,
    to,
  };
}

/** The fields a phone may have its own of: words, links and files. The rest is shared. */
export const PHONE_KINDS: readonly SectionFieldKind[] = [
  'text',
  'longText',
  'lines',
  'media',
  'link',
];

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === '' || (isRecord(v) && Object.keys(v).length === 0);

/** Only what a phone shows differently, checked as the field is: nothing set is nothing kept. */
function readPhone(
  raw: unknown,
  fields: readonly SectionField[],
  path: string,
  fail: Fail,
): SectionData {
  const from = isRecord(raw) ? raw : {};
  const out: SectionData = {};
  for (const f of fields) {
    const v = from[f.name];
    const at = `${path}.${f.name}`;
    if (f.kind === 'items') {
      const list = Array.isArray(v) ? v.slice(0, f.max ?? MAX.items) : [];
      const entries = list.map((x, i) => readPhone(x, f.fields ?? [], `${at}.${i}`, fail));
      while (entries.length > 0 && isEmpty(entries.at(-1))) entries.pop();
      if (entries.length > 0) out[f.name] = entries;
    } else if (PHONE_KINDS.includes(f.kind) && !isEmpty(v)) {
      const value = readValue(v, f, at, false, fail);
      if (!isEmpty(value)) out[f.name] = value;
    }
  }
  return out;
}

/** Whether a section shows phones something of their own. */
export const hasPhone = (block: Pick<SectionBlock, 'phone'>): boolean =>
  isRecord(block.phone) && Object.keys(block.phone).length > 0;

/** A section's data as phones show it: the computer's, with the phone's own over it. */
export function phoneData(block: Pick<SectionBlock, 'data' | 'phone'>): SectionData {
  const over = (base: SectionData, top: unknown): SectionData => {
    if (!isRecord(top)) return base;
    const out: SectionData = { ...base };
    for (const [name, value] of Object.entries(top)) {
      if (Array.isArray(value) && Array.isArray(base[name]))
        out[name] = (base[name] as unknown[]).map((entry, i) =>
          isRecord(entry) ? over(entry, value[i]) : entry,
        );
      else if (!isEmpty(value) && Object.hasOwn(base, name)) out[name] = value;
    }
    return out;
  };
  return over(block.data, block.phone);
}

/** A section as it is stored: known fields only, texts trimmed. A hidden one may be unfinished. */
export function readSection(
  raw: Record<string, unknown>,
  path: string,
  errors: BlockError[],
  catalog: SectionCatalog,
): SectionBlock | null {
  const fail: Fail = (at, code) => errors.push({ path: at, code });
  const definition =
    typeof raw.section === 'string' && Object.hasOwn(catalog, raw.section)
      ? catalog[raw.section]
      : undefined;
  if (!definition) {
    fail(`${path}.section`, 'BLOCK_TYPE_UNKNOWN');
    return null;
  }
  const style = readStyle(raw.style, `${path}.style`, fail);
  const phone = readPhone(raw.phone, definition.fields, `${path}.phone`, fail);
  return {
    type: 'section',
    section: definition.type,
    data: readFields(raw.data, definition.fields, `${path}.data`, !style.hidden, fail),
    style,
    ...(Object.keys(phone).length > 0 ? { phone } : {}),
  };
}

/** Every media point in a section's data, wherever it is. */
export function mediaPointsOf(data: SectionData): MediaPoint[] {
  return Object.entries(data).flatMap(([name, v]) =>
    isMediaPoint(v) ? [v] : sectionItems(data, name).flatMap(mediaPointsOf),
  );
}

/** Every `media` field that names a file: where it is, which, and what it takes. */
export function mediaFieldsOf(
  data: SectionData,
  fields: readonly SectionField[],
  path = 'data',
): { path: string; id: string; accept: 'image' | 'film' | 'any' }[] {
  return fields.flatMap((f) => {
    const v = data[f.name];
    const at = `${path}.${f.name}`;
    if (f.kind === 'media' && isMediaPoint(v))
      return [{ path: at, id: v.id, accept: f.accept ?? 'any' }];
    if (f.kind !== 'items') return [];
    return sectionItems(data, f.name).flatMap((d, i) =>
      mediaFieldsOf(d, f.fields ?? [], `${at}.${i}`),
    );
  });
}

/** A record a section names: where, of which list, and its id. */
export interface SectionPick {
  path: string;
  from: string;
  id: string;
}

/** Every `pick` field with something in it, wherever it is in a section's data. */
export function pickFieldsOf(
  data: SectionData,
  fields: readonly SectionField[],
  path = 'data',
): SectionPick[] {
  return fields.flatMap((f) => {
    const v = data[f.name];
    const at = `${path}.${f.name}`;
    if (f.kind === 'pick')
      return typeof v === 'string' && v ? [{ path: at, from: f.from ?? f.name, id: v }] : [];
    if (f.kind !== 'items') return [];
    return sectionItems(data, f.name).flatMap((d, i) =>
      pickFieldsOf(d, f.fields ?? [], `${at}.${i}`),
    );
  });
}

const WORDS: readonly SectionFieldKind[] = ['text', 'longText', 'lines'];

/** A section's words in the order its fields come: search, summaries, reading time. */
export function sectionWords(
  data: SectionData,
  fields: readonly SectionField[] | undefined,
): string[] {
  return (fields ?? []).flatMap((f) => {
    const v = data[f.name];
    if (f.kind === 'items')
      return sectionItems(data, f.name).flatMap((d) => sectionWords(d, f.fields));
    return WORDS.includes(f.kind) && typeof v === 'string' && v ? [v] : [];
  });
}
