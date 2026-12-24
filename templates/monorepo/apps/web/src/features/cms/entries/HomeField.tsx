import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/useToast';
import { refreshEntries } from './kinds';
import type { EntryState } from './useEntry';

/** Whether the site opens on this page, and making it so. */
export function HomeField({ state }: { state: EntryState }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const { entry } = state;
  const make = useMutation({
    mutationFn: (id: string) => api.cms.pages.makeHome(id),
    onSuccess: (page) => {
      state.renew(page);
      refreshEntries(client, 'page');
      void client.invalidateQueries({ queryKey: keys.cms.settings });
      toast(t('cms.pages.home.made'));
      setAsking(false);
    },
  });
  if (!entry || !('isHome' in entry)) return null;
  if (entry.isHome)
    return (
      <p className="flex items-center gap-2 rounded-[10px] bg-brand-wash px-3 py-2.5 text-[13.5px] text-ink-2">
        <Icon name="home" size={18} className="shrink-0 text-brand" />
        {t('cms.pages.home.is')}
      </p>
    );
  if (!can('cms-settings:update')) return null;
  const live = entry.state === 'published';
  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button
        variant="secondary"
        icon="home"
        disabled={!live}
        onClick={() => {
          make.reset();
          setAsking(true);
        }}
      >
        {t('cms.pages.home.make')}
      </Button>
      {!live && (
        <span className="text-[12.5px] text-faint">{t('cms.pages.home.publishFirst')}</span>
      )}
      <ConfirmDialog
        open={asking}
        calm
        title={t('cms.pages.home.title', { name: entry.title })}
        text={t('cms.pages.home.text')}
        confirm={t('cms.pages.home.confirm')}
        busy={make.isPending}
        error={make.error}
        onConfirm={() => make.mutate(entry.id)}
        onClose={() => setAsking(false)}
      />
    </div>
  );
}
