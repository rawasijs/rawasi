import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { SectionBlock } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { SHARED } from '../shared-sections/kinds';
import { gistOf } from './words';

/** Keeps a page's section once, under a name: the page then shows it by that name, as others may. */
export function ShareDialog({
  block,
  locale,
  onShared,
  onClose,
}: {
  /** The section to keep; none while the dialog is closed. */
  block: SectionBlock | undefined;
  locale: 'ar' | 'en';
  /** The part that stands for it, in its place. */
  onShared: (block: SectionBlock) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={block !== undefined} title={t('cms.shared.make')} onClose={onClose}>
      {block && <ShareForm {...{ block, locale, onShared, onClose }} />}
    </Dialog>
  );
}

function ShareForm({
  block,
  locale,
  onShared,
  onClose,
}: {
  block: SectionBlock;
  locale: 'ar' | 'en';
  onShared: (block: SectionBlock) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [name, setName] = useState(() => gistOf(block).slice(0, 120));
  const make = useMutation({
    mutationFn: () => api.cms.sharedSections.create({ name: name.trim(), locale, block }),
    onSuccess: (kept) => {
      client.setQueryData([...keys.cms.sharedSections, kept.id], kept);
      void client.invalidateQueries({ queryKey: keys.cms.sharedSections });
      toast(t('cms.shared.made'));
      onShared({
        ...{ type: 'section', section: SHARED, data: { section: kept.id } },
        style: block.style,
      });
    },
  });
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        // The page's own form may be around this dialog.
        e.stopPropagation();
        if (name.trim()) make.mutate();
      }}
    >
      <p className="text-muted">{t('cms.shared.makeText')}</p>
      <Field
        label={t('cms.shared.name')}
        hint={t('cms.shared.nameHint')}
        error={fieldError(make.error, 'name')}
      >
        {(p) => (
          <Input {...p} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      <FormError error={make.error} />
      <span className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" busy={make.isPending} disabled={!name.trim()}>
          {t('cms.shared.makeIt')}
        </Button>
      </span>
    </form>
  );
}
