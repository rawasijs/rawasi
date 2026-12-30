import type { ContactField } from '../lib/contact';
import { useStrings } from '../lib/i18n';
import { Field } from './Field';
import { FormFrame, type FormFrameProps } from './FormFrame';

/** How each field is typed, and what the browser may fill it with. */
const KINDS: Partial<Record<ContactField, { type?: 'email' | 'tel'; autoComplete?: string }>> = {
  name: { autoComplete: 'name' },
  email: { type: 'email', autoComplete: 'email' },
  mobile: { type: 'tel', autoComplete: 'tel' },
};

/**
 * The site's own form, which asks for a name, a way to answer and a message (or less of it):
 * wherever no form of the staff's stands, the contact page or a page's section.
 */
export function MessageForm({
  asks,
  required,
  ...frame
}: FormFrameProps & {
  asks: readonly ContactField[];
  required: readonly ContactField[];
}) {
  const words = useStrings().contact;
  // One of the two ways to answer is enough: neither is marked.
  const mayBeLeft = (name: ContactField) =>
    !required.includes(name) && name !== 'email' && name !== 'mobile';
  return (
    <FormFrame
      {...frame}
      fields={({ id, value, error }) =>
        asks.map((name) => (
          <Field
            key={name}
            id={`${id}-${name}`}
            name={name}
            label={words[name]}
            value={value(name)?.toString()}
            error={error(name)}
            required={required.includes(name)}
            optional={mayBeLeft(name) ? words.optional : undefined}
            rows={name === 'body' ? (frame.wide ? 7 : 3) : undefined}
            className={KINDS[name]?.type ? undefined : 'col-span-full'}
            {...KINDS[name]}
          />
        ))
      }
    />
  );
}
