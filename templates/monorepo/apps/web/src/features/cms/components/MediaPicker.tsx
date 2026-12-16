import { useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsMedia, MediaRef } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { SearchBox } from '@/components/Filters';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';

/** The library's images in a dialog: search, upload one, pick one. */
export function MediaPicker({
  open,
  onPick,
  onClose,
}: {
  open: boolean;
  onPick: (media: MediaRef) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const query = { kind: 'image' as const, search: search || undefined, limit: 24 };
  const q = useQuery({
    queryKey: [...keys.cms.media, query],
    queryFn: () => api.cms.media.list(query),
    placeholderData: keepPreviousData,
    enabled: open,
  });
  const upload = useMutation({
    mutationFn: (f: File) => api.cms.media.upload(f, { name: f.name }),
    onSuccess: (media) => {
      void client.invalidateQueries({ queryKey: keys.cms.media });
      onPick(media);
      onClose();
    },
  });
  const pick = (m: CmsMedia) => {
    onPick(m);
    onClose();
  };

  return (
    <Dialog open={open} title={t('cms.media.picker.title')} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2.5">
        <SearchBox
          value={search}
          onSearch={setSearch}
          placeholder={t('cms.media.searchPlaceholder')}
        />
        <Button
          variant="secondary"
          icon="upload"
          busy={upload.isPending}
          onClick={() => file.current?.click()}
        >
          {t('cms.media.upload')}
        </Button>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          aria-label={t('cms.media.upload')}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload.mutate(f);
            e.target.value = '';
          }}
        />
      </div>
      <FormError error={upload.error} />
      {q.isPending ? (
        <Skeleton rows={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState>{t('cms.media.picker.none')}</EmptyState>
      ) : (
        <ul className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto">
          {q.data.data.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => pick(m)}
                aria-label={t('cms.media.picker.choose', { name: m.name })}
                className="block aspect-square w-full overflow-hidden rounded-[10px] border border-line bg-sunken hover:border-brand"
              >
                <img src={m.url} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

/** An image field: its thumbnail, a button to pick another, and one to clear it. */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  error,
}: {
  label: string;
  hint?: string;
  value: MediaRef | null;
  onChange: (media: MediaRef | null) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      {value && (
        <img
          src={value.url}
          alt={value.alt}
          className="max-h-40 w-full rounded-[10px] border border-line bg-sunken object-contain"
        />
      )}
      <span className="flex flex-wrap gap-2">
        <Button variant="secondary" icon="image" onClick={() => setOpen(true)}>
          {value ? t('cms.blocks.changeImage') : t('cms.blocks.pickImage')}
        </Button>
        {value && (
          <Button variant="ghost" onClick={() => onChange(null)}>
            {t('common.delete')}
          </Button>
        )}
      </span>
      {(error ?? hint) && (
        <span className={`text-[12.5px] ${error ? 'text-danger' : 'text-faint'}`}>
          {error ?? hint}
        </span>
      )}
      <MediaPicker open={open} onPick={onChange} onClose={() => setOpen(false)} />
    </div>
  );
}
