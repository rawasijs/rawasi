import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsPage, CmsPost } from '@starter/api-types';
import { fromLocalInput, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { StateChip } from '../components/StateChip';
import { LeadsHere } from '../links/Sources';
import { ENTRY_KINDS, pathOf, refreshEntries, type EntryKind } from './kinds';

type Entry = CmsPage | CmsPost;
type Off = 'unpublish' | 'archive';
type Action = { kind: 'publish'; at: string | null } | { kind: Off };

/**
 * Where the entry stands and what can be done about it: publish now or at a time (with the
 * `publish` permission), back to draft or archived, after saying what leads visitors to it; a
 * preview link; the entry on the site.
 */
export function PublishCard({
  kind,
  entry,
  dirty,
  onChange,
}: {
  kind: EntryKind;
  entry: Entry | null;
  dirty: boolean;
  onChange: (entry: Entry) => void;
}) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [at, setAt] = useState('');
  const [hiding, setHiding] = useState<Off | null>(null);
  const act = useMutation({
    mutationFn: (a: Action): Promise<Entry> => {
      const pages = kind === 'page' ? api.cms.pages : null;
      const id = entry!.id;
      if (a.kind === 'publish') {
        const body = a.at ? { publishedAt: a.at } : {};
        return pages ? pages.publish(id, body) : api.cms.posts.publish(id, body);
      }
      if (a.kind === 'unpublish') return pages ? pages.unpublish(id) : api.cms.posts.unpublish(id);
      return pages ? pages.archive(id) : api.cms.posts.archive(id);
    },
    onSuccess: (saved, a) => {
      refreshEntries(client, kind);
      onChange(saved);
      setAt('');
      setHiding(null);
      toast(
        a.kind === 'archive'
          ? t('cms.editor.publish.archived')
          : a.kind === 'unpublish'
            ? t('cms.editor.publish.unpublished')
            : saved.state === 'scheduled'
              ? t('cms.editor.publish.scheduled', { date: instantDate(saved.publishedAt) })
              : t('cms.editor.publish.published'),
      );
    },
  });
  const preview = useMutation({
    mutationFn: () =>
      kind === 'page' ? api.cms.pages.preview(entry!.id) : api.cms.posts.preview(entry!.id),
    onSuccess: (link) => window.open(link.url, '_blank', 'noopener'),
  });
  const publisher = can(k.permission('publish'));
  const when = fromLocalInput(at);
  const blocked = !entry || dirty;
  const ask = (off: Off) => {
    act.reset();
    // An archived one opens to nobody: nothing changes for visitors when it is a draft again.
    if (entry?.state === 'archived') act.mutate({ kind: off });
    else setHiding(off);
  };

  return (
    <Card className="flex flex-col gap-3 pb-4">
      <CardHeader
        title={t('cms.editor.publish.title')}
        aside={entry ? <StateChip state={entry.state} /> : undefined}
      />
      <div className="flex flex-col gap-3 px-4">
        <p className="text-[13px] text-muted">
          {!entry || !entry.publishedAt || entry.state === 'draft'
            ? t('cms.editor.publish.never')
            : entry.state === 'scheduled'
              ? t('cms.editor.publish.scheduledFor', { date: instantDate(entry.publishedAt) })
              : t('cms.editor.publish.publishedOn', { date: instantDate(entry.publishedAt) })}
        </p>
        {publisher && (
          <>
            <Field
              label={`${t('cms.editor.publish.at')} ${t('common.optional')}`}
              hint={t('cms.editor.publish.atHint')}
            >
              {(p) => (
                <Input
                  {...p}
                  type="datetime-local"
                  dir="ltr"
                  value={at}
                  onChange={(e) => setAt(e.target.value)}
                  disabled={blocked}
                />
              )}
            </Field>
            <span className="flex flex-wrap gap-2">
              {entry?.state !== 'published' || when ? (
                <Button
                  icon="check"
                  disabled={blocked}
                  busy={act.isPending && act.variables.kind === 'publish'}
                  onClick={() => act.mutate({ kind: 'publish', at: when })}
                >
                  {when ? t('cms.editor.publish.schedule') : t('cms.editor.publish.now')}
                </Button>
              ) : null}
              {entry && entry.state !== 'draft' && (
                <Button variant="secondary" disabled={blocked} onClick={() => ask('unpublish')}>
                  {t('cms.editor.publish.unpublish')}
                </Button>
              )}
              {entry && entry.state !== 'archived' && entry.state !== 'draft' && (
                <Button variant="ghost" disabled={blocked} onClick={() => ask('archive')}>
                  {t('cms.editor.publish.archive')}
                </Button>
              )}
            </span>
            {dirty && entry && (
              <p className="text-[12.5px] text-amber">{t('cms.editor.publish.saveFirst')}</p>
            )}
          </>
        )}
        <FormError error={(hiding ? null : act.error) ?? preview.error} />
        {entry && (
          <span className="flex flex-wrap gap-2 border-t border-line-soft pt-3">
            <Button
              variant="outline"
              icon="eye"
              busy={preview.isPending}
              onClick={() => preview.mutate()}
              title={t('cms.editor.publish.previewHint')}
            >
              {t('cms.editor.publish.preview')}
            </Button>
            {entry.state === 'published' && (
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 font-semibold text-brand no-underline hover:bg-brand-wash"
              >
                <Icon name="external" size={18} />
                {t('cms.viewOnSite')}
              </a>
            )}
          </span>
        )}
      </div>
      {entry && (
        <ConfirmDialog
          open={hiding !== null}
          calm
          title={t('cms.editor.publish.off.title', { name: entry.title })}
          text={t('cms.editor.publish.off.text')}
          confirm={t(`cms.editor.publish.off.${hiding ?? 'unpublish'}`)}
          busy={act.isPending}
          error={act.error}
          onConfirm={() => hiding && act.mutate({ kind: hiding })}
          onClose={() => setHiding(null)}
        >
          {hiding && <LeadsHere path={pathOf(kind, entry)} />}
        </ConfirmDialog>
      )}
    </Card>
  );
}
