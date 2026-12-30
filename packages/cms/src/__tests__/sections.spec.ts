import { describe, expect, it } from 'vitest';
import {
  blocksToHtml,
  blocksToText,
  CORE_SECTIONS,
  excerptOf,
  liveBlocks,
  hasPhone,
  mediaIdsOf,
  newSection,
  phoneData,
  picksOf,
  readSection,
  sectionCatalog,
  validateBlocks,
  type Block,
  type BlockError,
  type SectionBlock,
} from '../index';

const ID = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const OTHER = 'c6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe2';
const FILM = ID;
const TALL = OTHER;
const film = (data: object = {}, style: object = {}) => ({
  type: 'section',
  section: 'film',
  data: { media: { id: ID, x: 20, y: 50 }, title: ' وصل الطلب ', ...data },
  style,
});
const codes = (input: unknown) => validateBlocks(input).errors.map((e) => `${e.path} ${e.code}`);

describe('sections', () => {
  it('stores known fields only, trimmed, with every field and the style’s defaults', () => {
    const { blocks, errors } = validateBlocks([film({ href: '/contact', rogue: 'x' })]);
    expect(errors).toEqual([]);
    expect(blocks[0]).toEqual({
      type: 'section',
      section: 'film',
      data: {
        media: { id: ID, x: 20, y: 50 },
        title: 'وصل الطلب',
        accent: '',
        text: '',
        button: '',
        href: '/contact',
        loop: true,
      },
      style: {
        ground: 'plain',
        space: 'normal',
        screens: 'all',
        anchor: null,
        hidden: false,
        from: null,
        to: null,
      },
    });
  });

  it('says what is wrong and where, inside its entries too', () => {
    expect(
      codes([
        film({ title: '', media: { id: 'nope' }, href: 'javascript:alert(1)' }),
        {
          type: 'section',
          section: 'numbers',
          data: { items: [{ value: '1'.repeat(13), label: '' }] },
          style: { ground: 'neon', from: 'soon', anchor: 'a b' },
        },
        { type: 'section', section: 'carousel', data: {} },
        { type: 'section', section: 'constructor', data: {} },
      ]),
    ).toEqual([
      '0.data.media BLOCK_MEDIA_INVALID',
      '0.data.title BLOCK_TEXT_REQUIRED',
      '0.data.href BLOCK_LINK_INVALID',
      '1.style.anchor BLOCK_STYLE_INVALID',
      '1.style.from BLOCK_DATE_INVALID',
      '1.style.ground BLOCK_STYLE_INVALID',
      '1.data.items BLOCK_ITEMS_REQUIRED',
      '1.data.items.0.value BLOCK_TEXT_TOO_LONG',
      '1.data.items.0.label BLOCK_TEXT_REQUIRED',
      '2.section BLOCK_TYPE_UNKNOWN',
      '3.section BLOCK_TYPE_UNKNOWN',
    ]);
  });

  it('lets a hidden section be unfinished, and no section end before it starts', () => {
    expect(codes([film({ title: '', media: null }, { hidden: true })])).toEqual([]);
    expect(codes([film({}, { from: '2026-12-20T09:00Z', to: '2026-12-20T09:00Z' })])).toEqual([
      '0.style.to BLOCK_DATE_INVALID',
    ]);
  });

  it('makes a new section of every type that only lacks what people write', () => {
    for (const definition of Object.values(CORE_SECTIONS)) {
      const fresh = newSection(definition);
      const { errors } = validateBlocks([{ ...fresh, style: { ...fresh.style, hidden: true } }]);
      expect(errors, definition.type).toEqual([]);
    }
  });

  it('shows visitors a section between its dates, and never a hidden one', () => {
    const at = (style: object) => validateBlocks([film({}, style)]).blocks;
    const now = new Date('2026-12-20T09:00:00Z');
    const shown = (style: object) => liveBlocks(at(style), now).length === 1;
    expect(shown({})).toBe(true);
    expect(shown({ hidden: true })).toBe(false);
    expect(shown({ from: '2026-12-21T00:00Z' })).toBe(false);
    expect(shown({ from: '2026-12-19T00:00Z', to: '2026-12-21T00:00Z' })).toBe(true);
    expect(shown({ to: '2026-12-20T09:00:00Z' })).toBe(false);
  });

  it('gives its words to search and summaries, and its files to the library', () => {
    const body: Block[] = [
      ...validateBlocks([
        film({ text: 'بدون صوت عالٍ' }),
        {
          type: 'section',
          section: 'steps',
          data: {
            items: [
              { title: 'الأولى', media: { id: ID } },
              { title: 'الثانية', media: { id: OTHER } },
            ],
          },
        },
      ]).blocks,
    ];
    expect(blocksToText(body)).toBe('وصل الطلب\nبدون صوت عالٍ\n\nالأولى\nالثانية');
    expect(excerptOf(body, 20)).toContain('وصل الطلب');
    expect(mediaIdsOf(body)).toEqual([ID, OTHER]);
    expect(blocksToHtml([{ ...(body[0] as SectionBlock), data: { title: '<b>x</b>' } }])).toBe(
      '<p>&lt;b&gt;x&lt;/b&gt;</p>',
    );
  });

  it('takes a project’s own section, and refuses it where it is not known', () => {
    const catalog = sectionCatalog({
      type: 'branches',
      group: 'content',
      fields: [{ name: 'city', kind: 'text', required: true }],
    });
    const body = [{ type: 'section', section: 'branches', data: { city: 'الرياض' } }];
    const { blocks, errors } = validateBlocks(body, catalog);
    expect(errors).toEqual([]);
    expect(blocksToText(blocks, catalog)).toBe('الرياض');
    expect(codes(body)).toEqual(['0.section BLOCK_TYPE_UNKNOWN']);
  });

  it('takes a day, as people write one on a calendar, and refuses one there is not', () => {
    const catalog = sectionCatalog({
      type: 'offer',
      group: 'action',
      fields: [{ name: 'endsOn', kind: 'date' }],
    });
    const offer = (endsOn: unknown) =>
      validateBlocks([{ type: 'section', section: 'offer', data: { endsOn } }], catalog);
    const first = (endsOn: unknown) => (offer(endsOn).blocks[0] as SectionBlock).data.endsOn;
    expect(first(' 2026-12-31 ')).toBe('2026-12-31');
    expect(first('')).toBe('');
    expect(first(undefined)).toBe('');
    expect(newSection(catalog.offer!).data).toEqual({ endsOn: '' });
    for (const wrong of ['2026-02-30', 'الخميس', '2026-12-31T00:00:00Z', 20261231])
      expect(offer(wrong).errors, String(wrong)).toEqual([
        { path: '0.data.endsOn', code: 'BLOCK_DATE_INVALID' },
      ]);
    // It is no word of the page: search and summaries leave it out.
    expect(blocksToText(offer('2026-12-31').blocks, catalog)).toBe('');
  });

  it('needs a day where the section cannot do without one', () => {
    const catalog = sectionCatalog({
      type: 'event',
      group: 'content',
      fields: [{ name: 'on', kind: 'date', required: true }],
    });
    const errors = (style: object) =>
      validateBlocks([{ type: 'section', section: 'event', data: {}, style }], catalog).errors;
    expect(errors({})).toEqual([{ path: '0.data.on', code: 'BLOCK_DATE_INVALID' }]);
    expect(errors({ hidden: true })).toEqual([]);
  });

  it('keeps what phones show of their own: only words, links and files, checked as the rest', () => {
    const errors: BlockError[] = [];
    const block = readSection(
      {
        section: 'scenes',
        data: { items: [{ media: { id: FILM, x: 50, y: 50 }, title: 'واسع' }] },
        phone: {
          pace: 'calm',
          items: [{ media: { id: TALL, x: 40, y: 20 }, title: '  طويل  ', lead: '' }, {}, {}],
        },
      },
      '0',
      errors,
      CORE_SECTIONS,
    );
    expect(errors).toEqual([]);
    expect(block?.phone).toEqual({ items: [{ media: { id: TALL, x: 40, y: 20 }, title: 'طويل' }] });
    expect(phoneData(block!)).toMatchObject({
      pace: 'normal',
      items: [{ title: 'طويل', media: { id: TALL } }],
    });
    expect(hasPhone(block!)).toBe(true);
    expect(mediaIdsOf([block!])).toEqual([FILM, TALL]);

    const none = readSection(
      { section: 'film', data: {}, phone: { title: ' ' } },
      '0',
      [],
      CORE_SECTIONS,
    );
    expect(none && 'phone' in none).toBe(false);
    readSection(
      {
        section: 'film',
        data: {},
        style: { hidden: true },
        phone: { href: 'javascript:alert(1)' },
      },
      '1',
      errors,
      CORE_SECTIONS,
    );
    expect(errors).toEqual([{ path: '1.phone.href', code: 'BLOCK_LINK_INVALID' }]);
  });
});

describe('a section that names a record', () => {
  const catalog = sectionCatalog({
    type: 'branch',
    group: 'content',
    fields: [
      { name: 'form', kind: 'pick', from: 'forms' },
      {
        name: 'items',
        kind: 'items',
        min: 0,
        fields: [{ name: 'branch', kind: 'pick', from: 'branches', required: true }],
      },
    ],
  });
  const read = (data: object, style: object = {}) =>
    validateBlocks([{ type: 'section', section: 'branch', data, style }], catalog);

  it('keeps its id, and gives each with its list and its place', () => {
    const { blocks, errors } = read({ form: ` ${ID.toUpperCase()} `, items: [{ branch: OTHER }] });
    expect(errors).toEqual([]);
    expect(picksOf(blocks, catalog)).toEqual([
      { path: '0.data.form', from: 'forms', id: ID },
      { path: '0.data.items.0.branch', from: 'branches', id: OTHER },
    ]);
    expect(blocksToText(blocks, catalog)).toBe('');
  });

  it('may name none, unless it is required; never what is no id', () => {
    const none = read({ form: null });
    expect(none.errors).toEqual([]);
    expect(picksOf(none.blocks, catalog)).toEqual([]);
    expect(newSection(catalog.branch!).data).toEqual({ form: '', items: [] });
    expect(read({ form: 'contact', items: [{ branch: '' }] }).errors).toEqual([
      { path: '0.data.form', code: 'BLOCK_PICK_INVALID' },
      { path: '0.data.items.0.branch', code: 'BLOCK_PICK_INVALID' },
    ]);
    expect(read({ items: [{}] }, { hidden: true }).errors).toEqual([]);
  });
});
