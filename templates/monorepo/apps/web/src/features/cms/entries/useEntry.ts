import { useCallback, useMemo, useState } from 'react';
import { isHttpError } from '@rawasi/http';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { CmsPage, CmsPost, MediaRef } from '@starter/api-types';
import { api } from '@/api/client';
import { useToast } from '@/components/useToast';
import { sameData } from '@/lib/same';
import { bodyFrom, type Body } from '../builder/body';
import { useHistory } from '../builder/history';
import { bodyOf, draftOf, EMPTY, type Draft } from './draft';
import { ENTRY_KINDS, refreshEntries, type EntryKind } from './kinds';

export type Entry = CmsPage | CmsPost;

interface Held {
  draft: Draft;
  /** A key for each part of the body, in their order. */
  keys: string[];
}
const heldOf = (draft: Draft): Held => ({ draft, keys: bodyFrom(draft.blocks).keys });

/**
 * An entry while it is changed: what it is now, the steps back and forth, and its save. A save
 * sends the version it was opened at: someone else's in between is a `conflict` to reload. What
 * is typed while a save is on its way stays, to be saved next.
 */
export function useEntry(
  kind: EntryKind,
  initial: Entry | null,
  reread: () => Promise<Entry | null>,
) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [entry, setEntry] = useState<Entry | null>(initial);
  const history = useHistory<Held>(() => heldOf(initial ? draftOf(initial) : EMPTY));
  const { change, reset, settle } = history;
  const { draft, keys } = history.value;
  const [media, setMedia] = useState<Record<string, MediaRef>>(() =>
    Object.fromEntries((initial?.media ?? []).map((x) => [x.id, x])),
  );
  const keepMedia = (list: MediaRef[]) =>
    setMedia((m) => ({ ...m, ...Object.fromEntries(list.map((x) => [x.id, x])) }));

  const set = useCallback(
    (patch: Partial<Draft>, about = Object.keys(patch).join()) =>
      change((h) => ({ ...h, draft: { ...h.draft, ...patch } }), about),
    [change],
  );
  /** Changes the body, each part keeping its key. */
  const setBody = useCallback(
    (next: (body: Body) => Body, about?: string) =>
      change((h) => {
        const body = next({ blocks: h.draft.blocks, keys: h.keys });
        return { draft: { ...h.draft, blocks: body.blocks }, keys: body.keys };
      }, about),
    [change],
  );
  const load = (e: Entry) => {
    setEntry(e);
    keepMedia(e.media);
    reset(heldOf(draftOf(e)));
  };

  const dirty = useMemo(() => !sameData(draft, entry ? draftOf(entry) : EMPTY), [draft, entry]);
  const save = useMutation({
    mutationFn: async (sent: Draft): Promise<Entry> => {
      const body = bodyOf(kind, sent);
      if (!entry) {
        const created = { ...body, locale: sent.locale };
        return kind === 'page' ? api.cms.pages.create(created) : api.cms.posts.create(created);
      }
      const update = { ...body, version: entry.version };
      return kind === 'page'
        ? api.cms.pages.update(entry.id, update)
        : api.cms.posts.update(entry.id, update);
    },
    onSuccess: (saved, sent) => {
      refreshEntries(client, kind);
      toast(entry ? t('cms.editor.saved') : t('cms.editor.created'));
      setEntry(saved);
      keepMedia(saved.media);
      settle((h) => {
        if (h.draft !== sent) return h;
        const next = draftOf(saved);
        return next.blocks.length === h.keys.length ? { ...h, draft: next } : heldOf(next);
      });
      if (!entry) {
        client.setQueryData([...k.key, saved.id], saved);
        void navigate(`${k.base}/${saved.id}`, { replace: true });
      }
    },
  });

  return {
    entry,
    draft,
    body: { blocks: draft.blocks, keys } satisfies Body,
    media,
    addMedia: (m: MediaRef) => keepMedia([m]),
    set,
    setBody,
    load,
    /** What the entry is now, where its content did not change (it became the home): the draft stays. */
    renew: setEntry,
    dirty,
    /** Back to how it was opened, or last saved. */
    revert: () => {
      save.reset();
      reset(heldOf(entry ? draftOf(entry) : EMPTY));
    },
    editable: can(k.permission(entry ? 'update' : 'create')),
    save: { ...save, mutate: () => save.mutate(draft), mutateAsync: () => save.mutateAsync(draft) },
    conflict: isHttpError(save.error) && save.error.code === 'CMS_EDIT_CONFLICT',
    reload: async () => {
      save.reset();
      const fresh = await reread();
      if (fresh) load(fresh);
    },
    undo: history.undo,
    redo: history.redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
  };
}

export type EntryState = ReturnType<typeof useEntry>;
