import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useActionData, useFetcher, useSearchParams } from 'react-router';
import { HONEYPOT, messageId, type ContactField, type MessageAnswer } from '../lib/contact';
import { useStrings } from '../lib/i18n';
import { useTell } from '../lib/moments';
import { useScript } from '../lib/script';
import { buttons } from '../lib/ui';
import { Field, FormProblem, Trap } from './Field';
import { Icon } from './Icon';
// rawasi:feature marketing
import { SourceField } from './SourceField';
// rawasi:end marketing
import { useEditing } from './useStudio';

/** What the visitor reads once their message arrived, in the place of the form. */
function Sent({ id, children }: { id: string; children: string }) {
  const box = useRef<HTMLDivElement>(null);
  useTell('lead', { id, method: 'form' });
  // The form was taller: what took its place may be out of sight above.
  useEffect(() => box.current?.focus(), [id]);
  return (
    <div
      ref={box}
      role="status"
      tabIndex={-1}
      className="flex flex-col items-center gap-4 rounded-card bg-brand-wash px-6 py-10 text-center focus:outline-none"
    >
      <span className="grid size-14 place-items-center rounded-full bg-brand text-surface">
        <Icon name="check" size={28} />
      </span>
      <p className="text-lg whitespace-pre-line text-ink">{children}</p>
    </div>
  );
}

/** How each field is typed, and what the browser may fill it with. */
const KINDS: Partial<Record<ContactField, { type?: 'email' | 'tel'; autoComplete?: string }>> = {
  name: { autoComplete: 'name' },
  email: { type: 'email', autoComplete: 'email' },
  mobile: { type: 'tel', autoComplete: 'tel' },
};

/**
 * A form that sends the site's people a message, wherever it stands: the contact page, or a page's
 * own. It is posted to the page it is on (its route's `action` is `receiveMessage`). With script the
 * answer takes the form's place and the address stays as it was, to be shared; without it the page
 * comes back with the message's number (`?sent=`) or with what to correct.
 */
export function MessageForm({
  at,
  asks,
  required,
  pageId,
  button,
  thanks,
  wide = false,
  children,
}: {
  /** Which form of the page this is. */
  at: string;
  asks: readonly ContactField[];
  required: readonly ContactField[];
  /** The page it stands on, kept with the message; none on the contact page. */
  pageId?: string;
  button: string;
  thanks: string;
  /** Two fields side by side, where there is room. */
  wide?: boolean;
  /** Under its button. */
  children?: ReactNode;
}) {
  const words = useStrings().contact;
  const [query] = useSearchParams();
  const posted = useActionData<MessageAnswer>();
  const fetcher = useFetcher<MessageAnswer>();
  const script = useScript();
  // While its page is being written, a click chooses the part it is in.
  const inert = useEditing() !== null;
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const answer = fetcher.data ?? (posted?.at === at ? posted : undefined);
  const errors = answer?.errors;
  // After a refused send, the first field to correct takes the focus.
  useEffect(() => {
    if (errors) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  const sent = messageId(answer?.sent ?? query.get('sent'));
  if (sent) return <Sent id={sent}>{thanks}</Sent>;
  const sending = fetcher.state !== 'idle';
  // One of the two ways to answer is enough: neither is marked.
  const mayBeLeft = (name: ContactField) =>
    !required.includes(name) && name !== 'email' && name !== 'mobile';
  return (
    <>
      <fetcher.Form
        ref={form}
        method="post"
        noValidate
        inert={inert}
        aria-busy={sending || undefined}
        className={`grid gap-5 ${wide ? 'sm:grid-cols-2' : ''}`}
      >
        {errors?.form && (
          <div className="col-span-full">
            <FormProblem>{errors.form}</FormProblem>
          </div>
        )}
        {asks.map((name) => (
          <Field
            key={name}
            id={`${id}-${name}`}
            name={name}
            label={words[name]}
            value={answer?.values?.[name]}
            error={errors?.fields[name]}
            required={required.includes(name)}
            optional={mayBeLeft(name) ? words.optional : undefined}
            rows={name === 'body' ? (wide ? 7 : 3) : undefined}
            className={KINDS[name]?.type ? undefined : 'col-span-full'}
            {...KINDS[name]}
          />
        ))}
        <Trap name={HONEYPOT} />
        <input type="hidden" name="at" value={at} />
        {pageId && <input type="hidden" name="pageId" value={pageId} />}
        {script && <input type="hidden" name="inline" value="1" />}
        {/* rawasi:feature marketing */}
        <SourceField />
        {/* rawasi:end marketing */}
        <button
          type="submit"
          disabled={sending}
          className={`${buttons.primary} col-span-full ${wide ? 'justify-self-start' : ''}`}
        >
          {sending ? words.sending : button}
        </button>
      </fetcher.Form>
      {children}
    </>
  );
}
