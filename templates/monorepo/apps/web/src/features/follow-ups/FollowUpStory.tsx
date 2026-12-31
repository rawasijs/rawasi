import { useId, useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { FollowedRecord, FollowUpEntry } from '@starter/api-types';
import { ago, civilDate, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Textarea } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { Card } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';
import { followUpKey } from './useFollowUp';

const PAGE = 10;

/**
 * What the team wrote of a record and what it decided, the newest first: under the record on its
 * page. A note is for the team alone, and whoever wrote it may take it back.
 */
export function FollowUpStory({ record }: { record: FollowedRecord }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const may = can('follow-ups:view');
  const id = useId();
  const queryKey = [...followUpKey(record), 'story'];
  const q = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => api.followUps.entries(record, { page: pageParam, limit: PAGE }),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
    enabled: may,
  });
  if (!may) return null;
  // One written since the first page was read would show again at the top of the next.
  const entries = [...new Map(q.data?.pages.flatMap((p) => p.data).map((e) => [e.id, e])).values()];
  return (
    <Card as="section" aria-labelledby={id} className="flex flex-col gap-4 p-4 sm:p-6">
      <h2 id={id} className="font-display text-[16.5px] font-semibold">
        {t('followUps.story.title')}
      </h2>
      {can('follow-ups:update') && <NewNote record={record} />}
      {q.isPending ? (
        <Skeleton rows={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : entries.length === 0 ? (
        <p className="text-muted">{t('followUps.story.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {entries.map((e) =>
            e.kind === 'note' ? (
              <Note key={e.id} record={record} note={e} />
            ) : (
              <Happened key={e.id} entry={e} />
            ),
          )}
        </ol>
      )}
      {q.hasNextPage && (
        <Button
          variant="ghost"
          busy={q.isFetchingNextPage}
          onClick={() => void q.fetchNextPage()}
          className="self-start"
        >
          {t('followUps.story.more')}
        </Button>
      )}
    </Card>
  );
}

/** What is being typed stays in this tab until it is added: a press elsewhere does not lose it. */
function useDraft(key: string) {
  const [text, setText] = useState(() => sessionStorage.getItem(key) ?? '');
  return [
    text,
    (next: string) => {
      setText(next);
      if (next) sessionStorage.setItem(key, next);
      else sessionStorage.removeItem(key);
    },
  ] as const;
}

function NewNote({ record }: { record: FollowedRecord }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [text, setText] = useDraft(`app.note.${record.entityType}.${record.entityId}`);
  const add = useMutation({
    mutationFn: () => api.followUps.addNote(record, text.trim()),
    onSuccess: () => {
      setText('');
      return client.invalidateQueries({ queryKey: followUpKey(record) });
    },
  });
  const send = () => {
    if (text.trim() && !add.isPending) add.mutate();
  };
  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <Field label={t('followUps.story.add')} hideLabel hint={t('followUps.story.hint')}>
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            maxLength={4000}
            placeholder={t('followUps.story.placeholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send();
            }}
          />
        )}
      </Field>
      <FormError error={add.error} />
      <Button
        type="submit"
        variant="secondary"
        busy={add.isPending}
        disabled={!text.trim()}
        className="self-start"
      >
        {t('followUps.story.add')}
      </Button>
    </form>
  );
}

/** Whose line it is and how long ago; the day itself is under the pointer. */
function By({ entry }: { entry: FollowUpEntry }) {
  return (
    <span className="text-[12.5px] text-faint">
      {entry.author && (
        <>
          <bdi className="font-medium text-ink-2">{entry.author.name}</bdi>
          {' · '}
        </>
      )}
      <time dateTime={entry.createdAt} title={instantDate(entry.createdAt)}>
        {ago(entry.createdAt)}
      </time>
    </span>
  );
}

function Note({ record, note }: { record: FollowedRecord; note: FollowUpEntry }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user } = useSession();
  const toast = useToast();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.followUps.removeNote(record, note.id),
    onSuccess: () => {
      toast(t('followUps.story.removed'));
      return client.invalidateQueries({ queryKey: followUpKey(record) });
    },
  });
  const mine = user !== null && (user.isAdmin || note.author?.id === user.id);
  return (
    <li className="flex items-start gap-2 rounded-xl bg-sunken px-3.5 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <By entry={note} />
        <p dir="auto" className="leading-relaxed break-words whitespace-pre-wrap">
          {note.body}
        </p>
      </div>
      {mine && can('follow-ups:update') && (
        <IconButton
          icon="trash"
          tone="danger"
          className="-my-1.5 -me-2 shrink-0 border-0 bg-transparent"
          label={t('followUps.story.remove')}
          onClick={() => {
            remove.reset();
            setAsking(true);
          }}
        />
      )}
      <ConfirmDialog
        open={asking}
        title={t('followUps.story.removeTitle')}
        text={t('common.remove.final')}
        confirm={t('common.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onClose={() => setAsking(false)}
      />
    </li>
  );
}

const ICONS: Record<Exclude<FollowUpEntry['kind'], 'note'>, IconName> = {
  assigned: 'user',
  unassigned: 'user',
  planned: 'calendar',
  unplanned: 'calendar',
  done: 'check',
  reopened: 'undo',
};

/** Something that was decided, in one line: what, then who and when at its end. */
function Happened({ entry }: { entry: FollowUpEntry }) {
  const { t } = useTranslation();
  const { kind, person, day } = entry;
  if (kind === 'note') return null;
  return (
    <li className="flex items-start gap-2 px-1 text-[13.5px] text-muted">
      <Icon name={ICONS[kind]} size={16} className="mt-0.5 shrink-0 text-faint" />
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4">
        <span>
          {kind === 'assigned' && !person
            ? t('followUps.story.assignedGone')
            : t(`followUps.story.kinds.${kind}`, { name: person?.name, day: civilDate(day) })}
        </span>{' '}
        <By entry={entry} />
      </span>
    </li>
  );
}
