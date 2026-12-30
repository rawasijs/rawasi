import type { PublicForm, PublicFormField } from '@starter/api-types';
import type { ReactNode } from 'react';
import { answerName } from '../lib/forms';
import { useStrings } from '../lib/i18n';
import { useSite } from '../lib/site';
import { FIELD } from '../lib/ui';
import { ContentLink } from './ContentLink';
import { Field } from './Field';
import { FormFrame, type FormFrameProps } from './FormFrame';
import { Icon } from './Icon';

/** How a question that is typed is asked: the right keys, and what the browser may fill it with. */
const TYPED: Partial<
  Record<
    PublicFormField['kind'],
    { type?: 'email' | 'tel' | 'number' | 'date'; autoComplete?: string; rows?: number }
  >
> = {
  email: { type: 'email', autoComplete: 'email' },
  mobile: { type: 'tel', autoComplete: 'tel' },
  textarea: { rows: 4 },
  number: { type: 'number' },
  date: { type: 'date' },
};

interface Asked {
  field: PublicFormField;
  /** The question's id in the page: two forms may ask the same. */
  id: string;
  value: string | string[] | undefined;
  error: string | undefined;
}

/** What a question's field says of itself to a screen reader. */
const told = ({ field, id, error }: Asked) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby':
    [field.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
});

function Label({ field }: { field: PublicFormField }) {
  const { optional } = useStrings().contact;
  return (
    <>
      {field.label}
      {!field.required && <span className="ms-1 text-sm font-normal text-faint">{optional}</span>}
    </>
  );
}

/** The line under a question, and what to correct in its answer. */
const Under = ({ field, id, error }: Asked) => (
  <>
    {field.hint && (
      <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
        {field.hint}
      </p>
    )}
    {error && (
      <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
        {error}
      </p>
    )}
  </>
);

/** One of a few, or many of them: each a box to press. */
function Picks(asked: Asked) {
  const { field, id, value } = asked;
  const many = field.kind === 'checkboxes';
  const picked = [value ?? []].flat();
  const { 'aria-describedby': describedBy, 'aria-invalid': invalid } = told(asked);
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="font-medium text-ink">
        <Label field={field} />
      </legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {field.options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border border-field bg-surface px-4 text-ink-2 has-checked:border-brand has-checked:bg-brand-soft has-checked:text-ink"
          >
            <input
              type={many ? 'checkbox' : 'radio'}
              id={`${id}-${o.value}`}
              name={answerName(field.id, many)}
              value={o.value}
              defaultChecked={picked.includes(o.value)}
              required={many ? undefined : field.required}
              aria-invalid={invalid}
              className="size-4 accent-brand"
            />
            {o.label}
          </label>
        ))}
      </div>
      <Under {...asked} />
    </fieldset>
  );
}

/** A consent's sentence: its [words in brackets] open the site's privacy page, where it has one. */
function consentWords(text: string, href: string | null | undefined): ReactNode {
  const [, before, link, after] = /^(.*?)\[(.+?)\](.*)$/s.exec(text) ?? [];
  if (link === undefined) return text;
  return (
    <>
      {before}
      {href ? (
        <ContentLink href={href} className="font-medium text-brand underline underline-offset-4">
          {link}
        </ContentLink>
      ) : (
        link
      )}
      {after}
    </>
  );
}

function Consent(asked: Asked) {
  const { field, id, value } = asked;
  const privacy = useSite()?.tracking.consent.link;
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-ink-2">
        <input
          type="checkbox"
          id={id}
          name={answerName(field.id)}
          value="yes"
          defaultChecked={value === 'yes'}
          required={field.required}
          {...told(asked)}
          className="mt-1 size-5 shrink-0 accent-brand"
        />
        <span>{consentWords(field.label, privacy)}</span>
      </label>
      <Under {...asked} />
    </div>
  );
}

function Select(asked: Asked) {
  const { field, id, value } = asked;
  const words = useStrings().contact;
  return (
    <div>
      <label htmlFor={id} className="font-medium text-ink">
        <Label field={field} />
      </label>
      <span className="relative block">
        <select
          id={id}
          name={answerName(field.id)}
          defaultValue={value?.toString() ?? ''}
          required={field.required}
          {...told(asked)}
          className={`${FIELD} cursor-pointer appearance-none pe-10`}
        >
          <option value="">{words.choose}</option>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon
          name="down"
          size={18}
          className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-faint"
        />
      </span>
      <Under {...asked} />
    </div>
  );
}

/** One question, as its kind is asked. */
function Question(asked: Asked) {
  const { optional } = useStrings().contact;
  const { field, id, value, error } = asked;
  switch (field.kind) {
    case 'radio':
    case 'checkboxes':
      return <Picks {...asked} />;
    case 'consent':
      return <Consent {...asked} />;
    case 'select':
      return <Select {...asked} />;
    default:
      return (
        <Field
          id={id}
          name={answerName(field.id)}
          label={field.label}
          hint={field.hint ?? undefined}
          value={value?.toString()}
          error={error}
          required={field.required}
          optional={field.required ? undefined : optional}
          placeholder={field.placeholder ?? undefined}
          autoComplete={field.role === 'name' ? 'name' : undefined}
          {...TYPED[field.kind]}
        />
      );
  }
}

/** A form the staff built, as they built it: on the contact page, or in a page's section. */
export function StaffForm({
  form,
  button,
  thanks,
  ...frame
}: Omit<FormFrameProps, 'button' | 'thanks' | 'wide'> & {
  form: PublicForm;
  /** In place of the form's own words. */
  button?: string;
  thanks?: string;
}) {
  return (
    <FormFrame
      {...frame}
      formId={form.id}
      button={button || form.button}
      thanks={thanks || form.thanks}
      wide
      fields={({ id, value, error }) =>
        form.fields.map((field) => (
          <div key={field.id} className={field.width === 'half' ? undefined : 'col-span-full'}>
            <Question
              field={field}
              id={`${id}-${field.id}`}
              value={value(field.id)}
              error={error(field.id)}
            />
          </div>
        ))
      }
    />
  );
}
