import { useState } from 'react';
import { newEntry, sectionItems, type SectionData } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import type { MediaRef, SectionField } from '@starter/api-types';
import { Button, IconButton } from '@/components/Button';
import { Field, Input, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SortableList } from '@/components/Sortable';
import { Switch } from '@/components/Switch';
import { Choice } from '../components/Choice';
import { PickField } from '../components/PickField';
import { IconPicker } from '../components/IconPicker';
import type { PickedLink } from '../links/LinkDialog';
import { LinkField } from '../links/LinkField';
import { newKey } from './body';
import { MediaField } from './MediaField';
import { gistOf, useSectionWords } from './words';
import { partError } from '../partError';

interface FormProps {
  fields: readonly SectionField[];
  data: SectionData;
  /** Where the data is in what is saved, for its errors (`blocks.2.data`). */
  path: string;
  /** The new data, and which field of it changed (typing in one is one step back). */
  onChange: (data: SectionData, about: string, moved?: Moved) => void;
  media: Readonly<Record<string, MediaRef>>;
  onMedia: (media: MediaRef) => void;
  error: unknown;
}

/**
 * A list whose entries moved, came or went: for each entry now, where it was (-1: new). A phone's
 * own words for them follow.
 */
export interface Moved {
  field: string;
  from: number[];
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** A button with no words yet takes the name of what was picked for it (`href2`'s are `button2`). */
function wordsFor(
  link: SectionField,
  fields: readonly SectionField[],
  data: SectionData,
  picked?: PickedLink,
) {
  const name = link.name.replace('href', 'button');
  const button = fields.find((f) => f.name === name && f.kind === 'text');
  const fits = picked?.title && picked.title.length <= (button?.max ?? Infinity);
  return button && fits && !text(data[name]).trim() ? { [name]: picked.title } : {};
}

/** A section's form, drawn from its description: a new kind of section needs no form of its own. */
export function SectionForm({ fields, data, path, onChange, media, onMedia, error }: FormProps) {
  const words = useSectionWords();
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) => {
        const at = `${path}.${f.name}`;
        const value = data[f.name];
        const set = (next: unknown, about = at, from?: number[]) =>
          onChange({ ...data, [f.name]: next }, about, from && { field: f.name, from });
        const label = f.required ? words.field(f) : `${words.field(f)} ${t('common.optional')}`;
        const wrong = partError(error, at);
        switch (f.kind) {
          case 'toggle':
            return (
              <Switch key={f.name} checked={value === true} onChange={set}>
                <span className="font-medium">{words.field(f)}</span>
              </Switch>
            );
          case 'choice':
            return (
              <Choice
                key={f.name}
                label={words.field(f)}
                value={text(value)}
                options={(f.options ?? []).map((o) => ({ value: o, label: words.option(f, o) }))}
                onChange={set}
              />
            );
          case 'media':
            return (
              <MediaField
                key={f.name}
                label={label}
                hint={words.hint(f)}
                error={wrong}
                accept={f.accept}
                value={value}
                onChange={set}
                media={media}
                onMedia={onMedia}
              />
            );
          case 'date':
            return (
              <Field key={f.name} label={label} hint={words.hint(f)} error={wrong}>
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    dir="ltr"
                    value={text(value)}
                    onChange={(e) => set(e.target.value)}
                  />
                )}
              </Field>
            );
          case 'pick':
            return (
              <PickField
                key={f.name}
                from={f.from ?? f.name}
                label={label}
                hint={words.hint(f)}
                error={wrong}
                none={f.required ? undefined : words.none(f)}
                value={text(value)}
                onChange={(id) => set(id)}
              />
            );
          case 'icon':
            return <IconPicker key={f.name} label={label} value={text(value)} onChange={set} />;
          case 'link':
            return (
              <LinkField
                key={f.name}
                label={label}
                hint={words.hint(f)}
                error={wrong}
                value={text(value)}
                onChange={(href, picked) =>
                  onChange({ ...data, ...wordsFor(f, fields, data, picked), [f.name]: href }, at)
                }
              />
            );
          case 'items':
            return (
              <Entries
                key={f.name}
                field={f}
                entries={sectionItems(data, f.name)}
                path={at}
                onChange={set}
                media={media}
                onMedia={onMedia}
                error={error}
              />
            );
          default: {
            const long = f.kind === 'longText' || f.kind === 'lines';
            return (
              <Field key={f.name} label={label} hint={words.hint(f)} error={wrong}>
                {(p) =>
                  long ? (
                    <Textarea
                      {...p}
                      rows={f.kind === 'lines' ? 4 : 3}
                      value={text(value)}
                      onChange={(e) => set(e.target.value)}
                    />
                  ) : (
                    <Input
                      {...p}
                      value={text(value)}
                      maxLength={f.max}
                      onChange={(e) => set(e.target.value)}
                    />
                  )
                }
              </Field>
            );
          }
        }
      })}
    </div>
  );
}

/** A section's list (its films, cards, plans): put in order by dragging, one open at a time. */
function Entries({
  field,
  entries,
  path,
  onChange,
  media,
  onMedia,
  error,
}: {
  field: SectionField;
  entries: SectionData[];
  path: string;
  onChange: (entries: SectionData[], about: string, from?: number[]) => void;
} & Pick<FormProps, 'media' | 'onMedia' | 'error'>) {
  const { t } = useTranslation();
  const words = useSectionWords();
  const [keys, setKeys] = useState(() => entries.map(newKey));
  const [open, setOpen] = useState<string | null>(() => keys[0] ?? null);
  // A step back, or another save, may bring a list of another length.
  if (keys.length !== entries.length) setKeys(entries.map((_, i) => keys[i] ?? newKey()));
  const rows = entries.map((entry, i) => ({ id: keys[i] ?? String(i), entry, i }));
  const nameOf = (r: (typeof rows)[number]) =>
    gistOf(r.entry) || t('cms.builder.entry', { n: r.i + 1 });
  const full = entries.length >= (field.max ?? Infinity);
  const least = entries.length <= (field.min ?? 1);
  return (
    <section aria-label={words.field(field)} className="flex flex-col gap-2">
      <h3 className="text-[13px] font-medium text-ink-2">{words.field(field)}</h3>
      <SortableList
        items={rows}
        nameOf={nameOf}
        onReorder={(next) => {
          setKeys(next.map((r) => r.id));
          onChange(
            next.map((r) => r.entry),
            `${path}:order`,
            next.map((r) => r.i),
          );
        }}
      >
        {(r) => (
          <button
            type="button"
            aria-expanded={open === r.id}
            onClick={() => setOpen(open === r.id ? null : r.id)}
            className={`flex min-h-11 w-full items-center gap-2 rounded-[10px] px-2 text-start ${open === r.id ? 'bg-brand-wash font-semibold text-brand' : 'hover:bg-sunken'}`}
          >
            <span className="min-w-0 flex-1 truncate">{nameOf(r)}</span>
            <Icon name={open === r.id ? 'up' : 'down'} size={18} />
          </button>
        )}
      </SortableList>
      {rows
        .filter((r) => r.id === open)
        .map((r) => (
          <div
            key={r.id}
            role="group"
            aria-label={nameOf(r)}
            className="flex flex-col gap-4 rounded-[12px] border border-line p-3"
          >
            <SectionForm
              fields={field.fields ?? []}
              data={r.entry}
              path={`${path}.${r.i}`}
              onChange={(data, about) =>
                onChange(
                  entries.map((x, i) => (i === r.i ? data : x)),
                  about,
                )
              }
              media={media}
              onMedia={onMedia}
              error={error}
            />
            <IconButton
              icon="trash"
              tone="danger"
              label={t('cms.builder.removeEntry', { name: nameOf(r) })}
              disabled={least}
              className="self-end disabled:opacity-40"
              onClick={() => {
                setKeys(keys.filter((_, i) => i !== r.i));
                setOpen(null);
                onChange(
                  entries.filter((_, i) => i !== r.i),
                  `${path}:less`,
                  entries.flatMap((_, i) => (i === r.i ? [] : [i])),
                );
              }}
            />
          </div>
        ))}
      {partError(error, path) && (
        <span className="text-[12.5px] text-danger">{partError(error, path)}</span>
      )}
      <Button
        variant="secondary"
        icon="plus"
        disabled={full}
        onClick={() => {
          const key = newKey();
          setKeys([...keys, key]);
          setOpen(key);
          onChange([...entries, newEntry(field.fields ?? [])], `${path}:more`, [
            ...entries.map((_, i) => i),
            -1,
          ]);
        }}
      >
        {t('cms.builder.addEntry')}
      </Button>
    </section>
  );
}
