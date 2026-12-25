import { useState } from 'react';
import { PHONE_KINDS, sectionItems, type SectionData } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import type { MediaRef, SectionField } from '@starter/api-types';
import { Field, Input, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { LinkField } from '../links/LinkField';
import { partError } from '../partError';
import { MediaField } from './MediaField';
import { gistOf, useSectionWords } from './words';

const empty = (v: unknown) => v === undefined || v === null || v === '';
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** The phone's version with one field set, or taken off when it is emptied. */
function withField(phone: SectionData, name: string, value: unknown): SectionData {
  const { [name]: _gone, ...rest } = phone;
  const list = Array.isArray(value) ? [...(value as SectionData[])] : null;
  while (list && list.length > 0 && Object.keys(list.at(-1) ?? {}).length === 0) list.pop();
  if (list) return list.length > 0 ? { ...rest, [name]: list } : rest;
  return empty(value) ? rest : { ...rest, [name]: value };
}

/**
 * What a phone shows of its own: each word, link and file of the section, empty while it is the
 * same as on a computer (whose value shows faded in it). Lists keep the computer's entries and
 * order; only what is in them may differ.
 */
export function PhoneForm({
  fields,
  base,
  phone,
  path,
  onChange,
  media,
  onMedia,
  error,
}: {
  fields: readonly SectionField[];
  /** The computer's version. */
  base: SectionData;
  phone: SectionData;
  /** Where the phone's version is saved (`blocks.2.phone`), for its errors. */
  path: string;
  onChange: (phone: SectionData, about: string) => void;
  media: Readonly<Record<string, MediaRef>>;
  onMedia: (media: MediaRef) => void;
  error: unknown;
}) {
  const { t } = useTranslation();
  const words = useSectionWords();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) => {
        const at = `${path}.${f.name}`;
        const set = (value: unknown) => onChange(withField(phone, f.name, value), at);
        if (f.kind === 'items') {
          const entries = sectionItems(base, f.name);
          const mine = Array.isArray(phone[f.name]) ? (phone[f.name] as SectionData[]) : [];
          return (
            <section key={f.name} aria-label={words.field(f)} className="flex flex-col gap-2">
              <h3 className="text-[13px] font-medium text-ink-2">{words.field(f)}</h3>
              {entries.map((entry, i) => {
                const own = mine[i] ?? {};
                const name = gistOf(entry) || t('cms.builder.entry', { n: i + 1 });
                return (
                  <div key={i} className="rounded-[12px] border border-line">
                    <button
                      type="button"
                      aria-expanded={open === i}
                      onClick={() => setOpen(open === i ? null : i)}
                      className="flex min-h-11 w-full items-center gap-2 px-3 text-start"
                    >
                      <span className="min-w-0 flex-1 truncate">{name}</span>
                      {Object.keys(own).length > 0 && (
                        <span className="rounded-full bg-brand-wash px-2 text-[12px] font-semibold text-brand">
                          {t('cms.builder.phone.own')}
                        </span>
                      )}
                      <Icon name={open === i ? 'up' : 'down'} size={18} />
                    </button>
                    {open === i && (
                      <div className="border-t border-line p-3">
                        <PhoneForm
                          fields={f.fields ?? []}
                          base={entry}
                          phone={own}
                          path={`${at}.${i}`}
                          onChange={(next, about) => {
                            const list = entries.map((_, j) => (j === i ? next : (mine[j] ?? {})));
                            onChange(withField(phone, f.name, list), about);
                          }}
                          media={media}
                          onMedia={onMedia}
                          error={error}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        }
        if (!PHONE_KINDS.includes(f.kind)) return null;
        const same = empty(phone[f.name]);
        if (f.kind === 'media')
          return (
            <MediaField
              key={f.name}
              label={words.field(f)}
              hint={same ? t('cms.builder.phone.sameMedia') : undefined}
              error={partError(error, at)}
              accept={f.accept}
              value={phone[f.name] ?? null}
              onChange={set}
              media={media}
              onMedia={onMedia}
            />
          );
        if (f.kind === 'link')
          return (
            <LinkField
              key={f.name}
              label={words.field(f)}
              hint={same ? t('cms.builder.phone.same') : undefined}
              error={partError(error, at)}
              value={text(phone[f.name])}
              same={text(base[f.name])}
              onChange={set}
            />
          );
        const long = f.kind === 'longText' || f.kind === 'lines';
        return (
          <Field
            key={f.name}
            label={words.field(f)}
            hint={same ? t('cms.builder.phone.same') : undefined}
            error={partError(error, at)}
          >
            {(p) =>
              long ? (
                <Textarea
                  {...p}
                  rows={3}
                  value={text(phone[f.name])}
                  placeholder={text(base[f.name])}
                  onChange={(e) => set(e.target.value)}
                />
              ) : (
                <Input
                  {...p}
                  value={text(phone[f.name])}
                  placeholder={text(base[f.name])}
                  maxLength={f.max}
                  onChange={(e) => set(e.target.value)}
                />
              )
            }
          </Field>
        );
      })}
    </div>
  );
}
