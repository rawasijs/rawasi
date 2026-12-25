import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';

/** A form before the API sees it: what it takes, or what is wrong field by field (keys of the words). */
export interface Checked<V, B> {
  body: B | null;
  errors: { [K in keyof V]?: ParseKeys };
}

export interface RecordState<V> {
  /** The form's id: what saves it may be outside it. */
  id: string;
  values: V;
  /** A method, so a form with more fields can be handed to a part that knows only some of them. */
  set<K extends keyof V>(this: void, field: K, value: V[K]): void;
  /** What is wrong with a field: what the form found, or what the API answered. */
  error: (field: keyof V & string) => string | undefined;
  submit: (e: FormEvent<HTMLFormElement>) => void;
  /** Back to how it was opened, or last saved. */
  undo: () => void;
  busy: boolean;
  /** The API's refusal of the last save. */
  failure: unknown;
  /** Something was changed since it was opened or saved. */
  dirty: boolean;
}

/** What a page needs of the form on it: `useRecord`'s, or an editor's own (a post's). */
export interface PageForm extends Pick<
  RecordState<object>,
  'id' | 'submit' | 'undo' | 'busy' | 'failure' | 'dirty'
> {
  /** What puts a refused save right, beside its words. */
  mend?: ReactNode;
}

/** On the button that saves a new record and starts another (`RecordPage`). */
export const AGAIN = 'again';

/** To the first field that is wrong: it may be scrolled out of sight. */
export const showWrong = (id: string) =>
  setTimeout(() =>
    (document.getElementById(id)?.closest('[data-record]') ?? document.getElementById(id))
      ?.querySelector<HTMLElement>('[aria-invalid=true]')
      ?.focus(),
  );

/**
 * A record's form: its values, what is wrong with them before and after the API sees them, and the
 * save, of a new one or of the one being changed. A new one, once saved, is opened on its own page.
 */
export function useRecord<V extends object, B, T extends { id: string }>({
  row,
  start,
  check,
  create,
  update,
  queryKey,
  also = [],
  saved: words,
  onSaved,
}: {
  row: T | undefined;
  /** The form's values: a new record's, or those of the one saved. */
  start: (row: T | undefined) => V;
  /** `cityBody` of `@starter/shared`, or a zod schema (`checkWith`). */
  check: (values: V) => Checked<V, B>;
  /** Left out where a new one is made another way (a file that is uploaded). */
  create?: (body: B) => Promise<T>;
  /** Left out where a saved one is not changed (an invitation). */
  update?: (id: string, body: B) => Promise<T>;
  /** The list it is in. */
  queryKey: QueryKey;
  /** Other lists a change of it shows in (a role's holders, a person's teams). */
  also?: readonly QueryKey[];
  /** What is said once saved, instead of the usual words. */
  saved?: (row: T) => string;
  /** Instead of opening the new one's page. */
  onSaved?: (row: T) => void;
}): RecordState<V> {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: unknown };
  const id = useId();
  const [first, setFirst] = useState(() => start(row));
  const [values, setValues] = useState(first);
  const [checked, setChecked] = useState(false);
  const { body, errors } = check(values);
  const save = useMutation({
    mutationFn: ({ body }: { body: B; typed: V; again: boolean }) =>
      row ? update!(row.id, body) : create!(body),
    onSuccess: (saved, { typed, again }) => {
      for (const key of [queryKey, ...also]) void client.invalidateQueries({ queryKey: key });
      toast(words?.(saved) ?? (row ? t('common.saved') : t('common.created')));
      // As the API kept it (a number written its way), unless more was typed meanwhile.
      const now = start(again ? undefined : saved);
      setFirst(now);
      setValues((v) => (v === typed ? now : v));
      setChecked(false);
      if (again) document.getElementById(id)?.querySelector<HTMLElement>('input, button')?.focus();
      else if (onSaved) onSaved(saved);
      else if (!row) void navigate(`../${saved.id}`, { relative: 'path', replace: true, state });
    },
    onError: () => showWrong(id),
  });
  return {
    id,
    values,
    set: (field, value) => setValues((v) => ({ ...v, [field]: value })),
    error: (field) => {
      const key = checked ? errors[field] : undefined;
      // One of the words, whichever: `t` would weigh every one of them to type it.
      return key ? t(key as 'common.required') : fieldError(save.error, field);
    },
    submit: (e) => {
      e.preventDefault();
      const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
      setChecked(true);
      if (body) save.mutate({ body, typed: values, again: !row && by?.value === AGAIN });
      else showWrong(id);
    },
    undo: () => {
      setValues(first);
      setChecked(false);
      save.reset();
    },
    busy: save.isPending,
    failure: save.error,
    dirty: !sameData(values, first),
  };
}
