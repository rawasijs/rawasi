import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useActionData, useFetcher, useSearchParams } from 'react-router';
import { HONEYPOT, messageId, type MessageAnswer } from '../lib/contact';
import { FORM_ID } from '../lib/forms';
import { useStrings } from '../lib/i18n';
import { useTell } from '../lib/moments';
import { useScript } from '../lib/script';
import { buttons } from '../lib/ui';
import { FormProblem, Trap } from './Field';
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

/** What a refused form gives its fields back: what was typed, and what to correct. */
export interface Refused {
  /** Before each field's name, for an id of its own in the page. */
  id: string;
  value: (name: string) => string | string[] | undefined;
  error: (name: string) => string | undefined;
}

export interface FormFrameProps {
  /** Which form of the page this is. */
  at: string;
  /** The page it stands on, kept with the message; none on the contact page. */
  pageId?: string;
  button: string;
  thanks: string;
  /** Two fields side by side, where there is room. */
  wide?: boolean;
  /** Under its button. */
  children?: ReactNode;
}

/**
 * What every form of the site is sent by. It is posted to the page it is on (its route's `action`
 * is `receiveMessage`). With script the answer takes the form's place and the address stays as it
 * was, to be shared; without it the page comes back with the message's number (`?sent=`) or with
 * what to correct.
 */
export function FormFrame({
  at,
  formId,
  pageId,
  button,
  thanks,
  wide = false,
  children,
  fields,
}: FormFrameProps & {
  /** The staff's form it is, if it is one. */
  formId?: string;
  fields: (refused: Refused) => ReactNode;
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
  const values: Partial<Record<string, string | string[]>> | undefined = answer?.values;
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
        {fields({ id, value: (name) => values?.[name], error: (name) => errors?.fields[name] })}
        <Trap name={HONEYPOT} />
        <input type="hidden" name="at" value={at} />
        {formId && <input type="hidden" name={FORM_ID} value={formId} />}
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
