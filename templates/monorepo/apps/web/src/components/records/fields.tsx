import { useState, type HTMLInputTypeAttribute, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { LookupRow } from '@starter/api-types';
import { Combobox } from '@/components/Combobox';
import { Field, Input, MoneyInput, Select, Textarea } from '@/components/Field';
import { Switch } from '@/components/Switch';
import { labelOf, listOf, queryOf, useChosenName, type LookupPage, type Within } from './lookup';
import type { RecordState } from './useRecord';

/** The fields of `V` that hold a `T`. */
type Keys<V, T> = { [K in keyof V]: V[K] extends T ? K : never }[keyof V] & string;
const WIDE = 'col-span-full';

interface Common<V, T> {
  form: RecordState<V>;
  name: Keys<V, T>;
  label: string;
  hint?: string;
  /** The whole width of its section. */
  wide?: boolean;
}

/** A line of text, or several (`rows`). English text and addresses are written left to right. */
export function TextField<V>({
  form,
  name,
  label,
  hint,
  wide = false,
  rows,
  ltr = false,
  numeric = false,
  dir: own,
  type,
  maxLength,
  placeholder,
  autoComplete,
  optional = false,
  disabled,
}: Common<V, string> & {
  rows?: number;
  ltr?: boolean;
  /** A whole number. */
  numeric?: boolean;
  /** `auto`: by what is typed, where it may be in either language (an address of the site). */
  dir?: 'auto';
  type?: HTMLInputTypeAttribute;
  maxLength?: number;
  placeholder?: string;
  autoComplete?: string;
  optional?: boolean;
  /** Shown, never typed in (a name that signs in). */
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const value = form.values[name] as string;
  const set = (text: string) => form.set(name, text as V[typeof name]);
  const dir = ltr || numeric ? 'ltr' : own;
  return (
    <Field
      label={optional ? `${label} ${t('common.optional')}` : label}
      hint={hint}
      error={form.error(name)}
      className={wide ? WIDE : ''}
    >
      {(p) =>
        rows ? (
          <Textarea
            {...p}
            rows={rows}
            dir={dir}
            maxLength={maxLength}
            placeholder={placeholder}
            disabled={disabled}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        ) : (
          <Input
            {...p}
            type={type}
            dir={dir}
            inputMode={numeric ? 'numeric' : undefined}
            // What is written left to right still starts where the form's other fields do.
            className={`${numeric ? 'num' : ''} ${dir === 'ltr' ? 'text-end' : ''}`}
            maxLength={maxLength}
            placeholder={placeholder}
            autoComplete={autoComplete}
            disabled={disabled}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        )
      }
    </Field>
  );
}

/** The same text in both languages, side by side: Arabic first. */
export function TextPair<V>({
  form,
  ar,
  en,
  hint,
  rows,
  maxLength,
}: {
  form: RecordState<V>;
  ar: { name: Keys<V, string>; label: string };
  en: { name: Keys<V, string>; label: string };
  hint?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <>
      <TextField form={form} {...ar} hint={hint} rows={rows} maxLength={maxLength} />
      <TextField form={form} {...en} ltr rows={rows} maxLength={maxLength} />
    </>
  );
}

/** An amount in riyals, typed with any digits. */
export function MoneyField<V>({
  form,
  name,
  label,
  hint,
  optional = false,
}: Common<V, string> & { optional?: boolean }) {
  const { t } = useTranslation();
  return (
    <Field
      label={optional ? `${label} ${t('common.optional')}` : label}
      hint={hint}
      error={form.error(name)}
    >
      {(p) => (
        <MoneyInput
          {...p}
          currency={t('common.sar')}
          value={form.values[name] as string}
          onChange={(e) => form.set(name, e.target.value as V[typeof name])}
        />
      )}
    </Field>
  );
}

/** One of a few. */
export function ChoiceField<V>({
  form,
  name,
  label,
  hint,
  wide = false,
  options,
  empty,
  optional = false,
}: Common<V, string> & {
  options: readonly { value: string; label: string }[];
  /** Asked for with nothing chosen first: what the empty choice says. */
  empty?: string;
  optional?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Field
      label={optional ? `${label} ${t('common.optional')}` : label}
      hint={hint}
      error={form.error(name)}
      className={wide ? WIDE : ''}
    >
      {(p) => (
        <Select
          {...p}
          value={form.values[name] as string}
          onChange={(e) => form.set(name, e.target.value as V[typeof name])}
        >
          {empty !== undefined && <option value="">{empty}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/** On or off, with what it means under it. */
export function SwitchField<V>({
  form,
  name,
  label,
  hint,
  disabled = false,
}: Omit<Common<V, boolean>, 'wide' | 'hint'> & { hint?: ReactNode; disabled?: boolean }) {
  return (
    <div className={`${WIDE} rounded-xl border border-line px-1.5 py-1`}>
      <Switch
        checked={form.values[name] as boolean}
        disabled={disabled}
        onChange={(on) => form.set(name, on as V[typeof name])}
      >
        <span className="flex flex-col">
          <span className="font-medium">{label}</span>
          {hint && <span className="text-[12.5px] text-faint">{hint}</span>}
        </span>
      </Switch>
    </div>
  );
}

/** Another record, found by its name (`GET /<resource>/lookup`). */
export function LookupField<V>({
  form,
  name,
  label,
  hint,
  wide = false,
  resource,
  read: readOwn,
  within,
  locked,
  chosen,
  none,
  onPick,
}: Common<V, string> & {
  resource: string;
  /** Its route, where it is not the module's `/lookup`. */
  read?: LookupPage;
  within?: Within;
  /** What must be chosen first, while it is not. */
  locked?: string;
  /** The saved one's name, as the record carries it. */
  chosen?: string | null;
  /** Where it may be none: what that is called. */
  none?: string;
  onPick?: (row: LookupRow) => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const value = form.values[name] as string;
  const set = (id: string) => form.set(name, id as V[typeof name]);
  const read = readOwn ?? listOf(resource, within);
  // The name of what was picked here, while it is still what is chosen (it may be undone).
  const [opened] = useState(value);
  const known =
    picked?.id === value ? picked.name : value === opened ? (chosen ?? undefined) : undefined;
  // One set before the form opened (by a list's filter, by a link) comes without its name.
  const named = useChosenName([resource], read, known ? undefined : value || undefined);
  return (
    <div className={wide ? WIDE : ''}>
      <Combobox<LookupRow>
        label={none ? `${label} ${t('common.optional')}` : label}
        value={value || null}
        valueLabel={value ? (known ?? named) : none}
        placeholder={t('common.pick')}
        searchPlaceholder={t('common.searchPlaceholder')}
        hint={hint}
        locked={locked}
        onChange={(r) => {
          set(r.id);
          setPicked({ id: r.id, name: labelOf(r) });
          onPick?.(r);
        }}
        none={none ? { label: none, onPick: () => set('') } : undefined}
        fetchPage={(q) => read(queryOf(q))}
        getId={(r) => r.id}
        render={(r) => ({ primary: labelOf(r) })}
        error={form.error(name)}
      />
    </div>
  );
}

/** A list's filter by another record; what the address asks for is named by one more question. */
export function LookupFilter({
  label,
  all,
  placeholder = all,
  resource,
  read,
  within,
  locked,
  value,
  onChange,
}: {
  label: string;
  /** No filter: «كل العملاء». */
  all: string;
  /** What it says while nothing is chosen, where that is not «كل العملاء». */
  placeholder?: string;
  resource: string;
  /** Its route, where it is not the module's `/lookup`. */
  read?: LookupPage;
  within?: Within;
  /** What must be chosen first, while it is not. */
  locked?: string;
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}) {
  const { t } = useTranslation();
  const page = read ?? listOf(resource, within);
  const name = useChosenName([resource], page, locked ? undefined : value);
  return (
    <Combobox<LookupRow>
      compact
      label={label}
      value={value ?? null}
      valueLabel={name}
      placeholder={placeholder}
      searchPlaceholder={t('common.searchPlaceholder')}
      locked={locked}
      onChange={(r) => onChange(r.id)}
      none={{ label: all, onPick: () => onChange(undefined) }}
      fetchPage={(q) => page(queryOf(q))}
      getId={(r) => r.id}
      render={(r) => ({ primary: labelOf(r) })}
    />
  );
}
