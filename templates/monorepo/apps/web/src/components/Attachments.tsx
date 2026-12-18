import { useRef, useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Attachment } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { errorMessage } from '@/lib/errors';
import { Button, IconButton } from './Button';
import { ConfirmDialog } from './Dialog';
import { useToast } from './useToast';

/** What the API takes, in megabytes (MEDIA_MAX_MB): shown in the hint only, the API decides. */
const MAX_MB = 10;

/** `1.2 م.ب` style sizes, in Latin digits as everywhere in the app. */
function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * A record's files (PDFs and images): listed newest first, attached, downloaded with the session
 * and deleted, each by its key (`attachments:view|create|delete`).
 */
export function Attachments({ entityType, entityId }: { entityType: string; entityId: string }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState<Attachment | null>(null);
  const key = [...keys.attachments, entityType, entityId];
  const list = useQuery({
    queryKey: key,
    queryFn: () => api.attachments.list({ entityType, entityId }),
    enabled: can('attachments:view'),
  });
  const upload = useMutation({
    mutationFn: (file: File) => api.attachments.upload({ entityType, entityId }, file, file.name),
    onSuccess: (made) => {
      void client.invalidateQueries({ queryKey: key });
      toast(t('attachments.added', { name: made.fileName }));
    },
  });
  const remove = useMutation({
    mutationFn: (a: Attachment) => api.attachments.remove(a.id),
    onSuccess: (_, a) => {
      void client.invalidateQueries({ queryKey: key });
      toast(t('attachments.removed', { name: a.fileName }));
      setRemoving(null);
    },
  });
  const download = async (a: Attachment) => {
    const blob = await api.attachments.file(a.id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = a.fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!can('attachments:view')) return null;
  return (
    <section aria-label={t('attachments.title')} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{t('attachments.title')}</h3>
        {can('attachments:create') && (
          <>
            <input
              ref={input}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              aria-label={t('attachments.add')}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = '';
              }}
            />
            <Button
              variant="secondary"
              icon="upload"
              busy={upload.isPending}
              onClick={() => input.current?.click()}
            >
              {t('attachments.add')}
            </Button>
          </>
        )}
      </div>
      <p className="text-[12.5px] text-faint">{t('attachments.hint', { mb: MAX_MB })}</p>
      {upload.error && (
        <p role="alert" className="text-danger">
          {errorMessage(upload.error)}
        </p>
      )}
      {list.data && list.data.length === 0 && (
        <p className="text-muted">{t('attachments.empty')}</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {(list.data ?? []).map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold" dir="auto">
                {a.fileName}
              </span>
              <span className="text-[12.5px] text-faint">
                {t('attachments.by', { name: a.uploadedBy?.name ?? '—', size: fileSize(a.size) })}
              </span>
            </span>
            <span className="flex gap-1.5">
              <IconButton
                icon="down"
                label={t('attachments.download', { name: a.fileName })}
                onClick={() => void download(a)}
              />
              {can('attachments:delete') && (
                <IconButton
                  icon="trash"
                  tone="danger"
                  label={t('attachments.remove', { name: a.fileName })}
                  onClick={() => {
                    remove.reset();
                    setRemoving(a);
                  }}
                />
              )}
            </span>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={removing !== null}
        title={t('attachments.removeTitle', { name: removing?.fileName ?? '' })}
        text={t('attachments.removeText')}
        confirm={t('attachments.removeConfirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}
