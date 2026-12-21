import { useState, type ReactNode } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsSeoSettings, Site } from '@starter/api-types';
import { Button, IconButton } from '@/components/Button';
import { Field, Input, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { fieldError } from '@/lib/errors';
import { Segments } from '../components/Choice';
import { HoursEditor } from '../seo/HoursEditor';
import {
  formKey,
  newCell,
  newItem,
  relayout,
  type FooterItem,
  type FooterRow,
  type ItemKind,
  type Layout,
} from './values';

const KINDS: ItemKind[] = ['about', 'links', 'contact', 'social', 'hours', 'text', 'button'];
/** Each way a row may be split, and its words. */
const LAYOUTS = [
  ['1', 'cms.look.rows.layouts.one'],
  ['1-1', 'cms.look.rows.layouts.two'],
  ['1-1-1', 'cms.look.rows.layouts.three'],
  ['1-1-1-1', 'cms.look.rows.layouts.four'],
  ['2-1', 'cms.look.rows.layouts.wideNarrow'],
  ['1-2', 'cms.look.rows.layouts.narrowWide'],
  ['2-1-1', 'cms.look.rows.layouts.wideTwo'],
  ['1-1-2', 'cms.look.rows.layouts.twoWide'],
] as const satisfies readonly (readonly [Layout, string])[];
const MOST_ROWS = 4;
const MOST_ITEMS = 6;

type Words = { ar: string; en: string };
/** The site's details the contact item shows, written here as anywhere else. */
export interface Contact {
  email: string;
  phone: string;
  whatsapp: string;
  address: Words;
}
type Hours = CmsSeoSettings['business']['hours'];

/** What the footer's items read from elsewhere, to edit in place and to tell an empty one. */
export interface FooterData {
  contact: Contact;
  onContact: (contact: Contact) => void;
  hours: Hours;
  onHours: (hours: Hours) => void;
  site: Pick<Site, 'menus' | 'social'> | undefined;
  rss: boolean;
  contactError: unknown;
  hoursError: unknown;
}

const both = (w: Words, set: (w: Words) => void, label: string, english: string, long = false) =>
  (['ar', 'en'] as const).map((l) => (
    <Field key={l} label={l === 'ar' ? label : `${label} ${english}`}>
      {(p) =>
        long ? (
          <Textarea
            {...p}
            rows={3}
            maxLength={500}
            dir={l === 'en' ? 'ltr' : undefined}
            value={w[l]}
            onChange={(e) => set({ ...w, [l]: e.target.value })}
          />
        ) : (
          <Input
            {...p}
            dir={l === 'en' ? 'ltr' : undefined}
            value={w[l]}
            onChange={(e) => set({ ...w, [l]: e.target.value })}
          />
        )
      }
    </Field>
  ));

/**
 * The footer in rows, each split as chosen (two equal parts, a wide one and a narrow one…), each
 * part holding items one under the other: dragged within a part or to another, and written in
 * place, the site's contact details and opening hours included.
 */
export function FooterBuilder({
  rows,
  onChange,
  data,
}: {
  rows: FooterRow[];
  onChange: (rows: FooterRow[]) => void;
  data: FooterData;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** Where a cell is, found by its id or the id of an item in it. */
  const find = (id: string): [number, number] | null => {
    for (const [r, row] of rows.entries())
      for (const [c, cell] of row.cells.entries())
        if (cell.id === id || cell.items.some((it) => it.id === id)) return [r, c];
    return null;
  };
  const setRow = (r: number, row: FooterRow) => onChange(rows.map((x, i) => (i === r ? row : x)));
  const setItem = (r: number, c: number, item: FooterItem) =>
    setRow(r, {
      ...rows[r]!,
      cells: rows[r]!.cells.map((cell, i) =>
        i === c ? { ...cell, items: cell.items.map((x) => (x.id === item.id ? item : x)) } : cell,
      ),
    });

  // An item dragged over another part moves into it at once; within one, it is put in order.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    const from = find(String(active.id));
    const to = over ? find(String(over.id)) : null;
    if (!from || !to || (from[0] === to[0] && from[1] === to[1])) return;
    const item = rows[from[0]]!.cells[from[1]]!.items.find((x) => x.id === active.id)!;
    const target = rows[to[0]]!.cells[to[1]]!;
    if (target.items.length >= MOST_ITEMS) return;
    const at = target.items.findIndex((x) => x.id === over!.id);
    onChange(
      rows.map((row, r) => ({
        ...row,
        cells: row.cells.map((cell, c) => {
          if (r === from[0] && c === from[1])
            return { ...cell, items: cell.items.filter((x) => x.id !== active.id) };
          if (r === to[0] && c === to[1]) {
            const items = [...cell.items];
            items.splice(at < 0 ? items.length : at, 0, item);
            return { ...cell, items };
          }
          return cell;
        }),
      })),
    );
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const at = find(String(active.id));
    if (!at || !over) return;
    const cell = rows[at[0]]!.cells[at[1]]!;
    const a = cell.items.findIndex((x) => x.id === active.id);
    const b = cell.items.findIndex((x) => x.id === over.id);
    if (a < 0 || b < 0 || a === b) return;
    setRow(at[0], {
      ...rows[at[0]]!,
      cells: rows[at[0]]!.cells.map((x, i) =>
        i === at[1] ? { ...x, items: arrayMove(x.items, a, b) } : x,
      ),
    });
  };

  const empty = (item: FooterItem): boolean => {
    const { contact, site } = data;
    switch (item.kind) {
      case 'links':
        return (site?.menus.footer.length ?? 0) === 0;
      case 'social':
        return !data.rss && !Object.values(site?.social ?? {}).some(Boolean);
      case 'contact':
        return !contact.email && !contact.phone && !contact.whatsapp && !contact.address.ar;
      case 'hours':
        return data.hours.length === 0;
      case 'text':
        return !item.title.ar.trim() && !item.text.ar.trim();
      case 'button':
        return !item.button.label.ar.trim() || !item.button.href.trim();
      default:
        return false;
    }
  };

  /** What an item has beside its name, by what it shows. */
  const details = (item: FooterItem, set: (item: FooterItem) => void): ReactNode => {
    const english = t('cms.settings.english');
    const from = (to: string, words: string) => (
      <p className="flex items-start gap-2 text-[13px] text-muted">
        <Icon name="link" size={16} className="mt-0.5" />
        <Link to={to} className="text-brand">
          {words}
        </Link>
      </p>
    );
    switch (item.kind) {
      case 'text':
        return both(
          item.text,
          (text) => set({ ...item, text }),
          t('cms.look.rows.text'),
          english,
          true,
        );
      case 'button':
        return (
          <>
            {both(
              item.button.label,
              (label) => set({ ...item, button: { ...item.button, label } }),
              t('cms.look.rows.buttonLabel'),
              english,
            )}
            <Field label={t('cms.look.header.buttonHref')} hint={t('cms.blocks.hrefHint')}>
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  className="text-end"
                  value={item.button.href}
                  onChange={(e) =>
                    set({ ...item, button: { ...item.button, href: e.target.value } })
                  }
                />
              )}
            </Field>
          </>
        );
      case 'contact': {
        const { contact, onContact, contactError } = data;
        return (
          <>
            <p className="text-[13px] text-muted">{t('cms.look.rows.shared')}</p>
            {(['email', 'phone', 'whatsapp'] as const).map((name) => (
              <Field
                key={name}
                label={t(`cms.settings.${name}`)}
                error={fieldError(contactError, name)}
              >
                {(p) => (
                  <Input
                    {...p}
                    type={name === 'email' ? 'email' : 'tel'}
                    dir="ltr"
                    className="text-end"
                    value={contact[name]}
                    onChange={(e) => onContact({ ...contact, [name]: e.target.value })}
                  />
                )}
              </Field>
            ))}
            {both(
              contact.address,
              (address) => onContact({ ...contact, address }),
              t('cms.settings.address'),
              english,
            )}
          </>
        );
      }
      case 'hours':
        return (
          <>
            <p className="text-[13px] text-muted">{t('cms.look.rows.sharedHours')}</p>
            <HoursEditor
              hours={data.hours}
              onChange={data.onHours}
              error={data.hoursError}
              path="business.hours"
            />
          </>
        );
      case 'links':
        return from('/cms/menus', t('cms.look.rows.fromMenus'));
      case 'social':
        return from('/cms/settings', t('cms.look.rows.fromSettings'));
      default:
        return null;
    }
  };

  return (
    <section aria-label={t('cms.look.rows.title')} className="flex flex-col gap-3">
      <h3 className="text-[13px] font-medium text-ink-2">{t('cms.look.rows.title')}</h3>
      <p className="-mt-2 text-[12.5px] text-faint">{t('cms.look.rows.hint')}</p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
      >
        {rows.map((row, r) => (
          <div
            key={row.id}
            role="group"
            aria-label={t('cms.look.rows.row', { n: r + 1 })}
            className="flex flex-col gap-3 rounded-[12px] border border-line p-3"
          >
            <div className="flex items-center gap-1">
              <span className="flex-1 font-semibold">{t('cms.look.rows.row', { n: r + 1 })}</span>
              <IconButton
                icon="up"
                label={t('cms.look.rows.up', { n: r + 1 })}
                disabled={r === 0}
                className="size-9 border-0 disabled:opacity-30"
                onClick={() => onChange(arrayMove(rows, r, r - 1))}
              />
              <IconButton
                icon="down"
                label={t('cms.look.rows.down', { n: r + 1 })}
                disabled={r === rows.length - 1}
                className="size-9 border-0 disabled:opacity-30"
                onClick={() => onChange(arrayMove(rows, r, r + 1))}
              />
              <IconButton
                icon="trash"
                tone="danger"
                label={t('cms.look.rows.remove', { n: r + 1 })}
                className="size-9 border-0"
                onClick={() => onChange(rows.filter((_, i) => i !== r))}
              />
            </div>
            <div
              role="radiogroup"
              aria-label={t('cms.look.rows.layout')}
              className="grid grid-cols-4 gap-1.5"
            >
              {LAYOUTS.map(([layout, words]) => (
                <button
                  key={layout}
                  type="button"
                  role="radio"
                  aria-checked={row.layout === layout}
                  aria-label={t(words)}
                  title={t(words)}
                  onClick={() => setRow(r, relayout(row, layout))}
                  className={`flex h-9 gap-0.5 rounded-lg border p-1 ${row.layout === layout ? 'border-brand bg-brand-wash' : 'border-line hover:border-brand-muted'}`}
                >
                  {layout.split('-').map((part, i) => (
                    <span
                      key={i}
                      className={`rounded-[3px] ${row.layout === layout ? 'bg-brand' : 'bg-field'}`}
                      style={{ flexGrow: Number(part) }}
                    />
                  ))}
                </button>
              ))}
            </div>
            <Segments
              label={t('cms.builder.ground')}
              wide
              value={row.ground}
              onChange={(ground) => setRow(r, { ...row, ground })}
              options={(['inherit', 'light', 'dark', 'brand'] as const).map((value) => ({
                value,
                label: t(`cms.look.rows.grounds.${value}`),
              }))}
            />
            <Segments
              label={t('cms.builder.space')}
              wide
              value={row.space}
              onChange={(space) => setRow(r, { ...row, space })}
              options={(['tight', 'normal', 'wide'] as const).map((value) => ({
                value,
                label: t(`cms.builder.spaces.${value}`),
              }))}
            />
            {row.cells.map((cell, c) => (
              <Cell key={cell.id} id={cell.id}>
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-[13px] font-semibold text-ink-2">
                    {t('cms.look.rows.cell', { n: c + 1 })}
                  </span>
                  <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
                    <input
                      type="checkbox"
                      className="size-4 accent-brand"
                      checked={cell.phoneHidden}
                      onChange={(e) =>
                        setRow(r, {
                          ...row,
                          cells: row.cells.map((x, i) =>
                            i === c ? { ...x, phoneHidden: e.target.checked } : x,
                          ),
                        })
                      }
                    />
                    {t('cms.look.rows.phoneHidden')}
                  </label>
                </div>
                <SortableContext
                  items={cell.items.map((x) => x.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <ul className="flex min-h-11 flex-col gap-1.5">
                    {cell.items.length === 0 && (
                      <li className="rounded-[10px] border border-dashed border-line-strong px-3 py-2.5 text-[12.5px] text-faint">
                        {t('cms.look.rows.emptyCell')}
                      </li>
                    )}
                    {cell.items.map((item) => {
                      const name = item.title.ar.trim() || t(`cms.look.columns.kinds.${item.kind}`);
                      const set = (next: FooterItem) => setItem(r, c, next);
                      return (
                        <Item key={item.id} id={item.id} name={name}>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-expanded={open === item.id}
                              onClick={() => setOpen(open === item.id ? null : item.id)}
                              className="flex min-h-11 min-w-0 flex-1 flex-col justify-center text-start"
                            >
                              <span className="truncate font-semibold">{name}</span>
                              <span
                                className={`truncate text-[12px] ${empty(item) ? 'text-amber' : 'text-muted'}`}
                              >
                                {empty(item)
                                  ? t('cms.look.rows.empty')
                                  : t(`cms.look.columns.about.${item.kind}`)}
                              </span>
                            </button>
                            <IconButton
                              icon="trash"
                              tone="danger"
                              label={t('cms.look.columns.remove', { name })}
                              className="size-9 border-0"
                              onClick={() =>
                                setRow(r, {
                                  ...row,
                                  cells: row.cells.map((x, i) =>
                                    i === c
                                      ? { ...x, items: x.items.filter((y) => y.id !== item.id) }
                                      : x,
                                  ),
                                })
                              }
                            />
                          </div>
                          {open === item.id && (
                            <div className="flex flex-col gap-3 border-t border-line pt-3">
                              {both(
                                item.title,
                                (title) => set({ ...item, title }),
                                t('cms.look.columns.name'),
                                t('cms.settings.english'),
                              )}
                              {details(item, set)}
                            </div>
                          )}
                        </Item>
                      );
                    })}
                  </ul>
                </SortableContext>
                {adding === cell.id ? (
                  <div
                    role="group"
                    aria-label={t('cms.look.rows.addItem')}
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {KINDS.map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => {
                          const item = newItem(kind);
                          setAdding(null);
                          setOpen(item.id);
                          setRow(r, {
                            ...row,
                            cells: row.cells.map((x, i) =>
                              i === c ? { ...x, items: [...x.items, item] } : x,
                            ),
                          });
                        }}
                        className="min-h-10 rounded-[10px] border border-line bg-surface px-2.5 text-start text-[13.5px] font-semibold hover:border-brand"
                      >
                        {t(`cms.look.columns.kinds.${kind}`)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    icon="plus"
                    className="min-h-9 self-start px-2 text-[13.5px]"
                    disabled={cell.items.length >= MOST_ITEMS}
                    onClick={() => setAdding(cell.id)}
                  >
                    {t('cms.look.rows.addItem')}
                  </Button>
                )}
              </Cell>
            ))}
          </div>
        ))}
      </DndContext>
      {rows.length === 0 && <p className="text-muted">{t('cms.look.rows.none')}</p>}
      <Button
        variant="secondary"
        icon="plus"
        className="self-start"
        disabled={rows.length >= MOST_ROWS}
        onClick={() =>
          onChange([
            ...rows,
            {
              id: formKey('row'),
              layout: '1-1-1',
              ground: 'inherit',
              space: 'normal',
              cells: [newCell(), newCell(), newCell()],
            },
          ])
        }
      >
        {t('cms.look.rows.addRow')}
      </Button>
    </section>
  );
}

/** A part of a row: what is dropped on it lands in it, even empty. */
function Cell({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col gap-2 rounded-[10px] bg-sunken p-2 ${isOver ? 'outline-2 outline-brand' : ''}`}
    >
      {children}
    </div>
  );
}

function Item({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-start gap-1 rounded-[10px] border border-line bg-surface px-1.5 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={t('sort.handle', { name })}
        className="mt-1 flex size-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-faint hover:bg-sunken"
      >
        <Icon name="grip" size={16} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col pb-1.5">{children}</div>
    </li>
  );
}
