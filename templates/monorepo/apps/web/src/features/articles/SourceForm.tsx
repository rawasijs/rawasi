import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ArticleSource } from '@starter/api-types';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Field, Input, Textarea } from '@/components/Field';
import { Dialog } from '@/components/Dialog';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { Choice } from '@/features/cms/components/Choice';
import { fieldError } from '@/lib/errors';
import { linesOf } from './plan';

/** A link, or a list of topics. Its kind stays what it was. */
export function SourceForm({
  source,
  onClose,
  onSaved,
}: {
  source: ArticleSource | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [first] = useState({
    kind: source?.kind ?? ('link' as const),
    name: source?.name ?? '',
    url: source?.url ?? '',
    topics: source?.topics.join('\n') ?? '',
  });
  const [form, setForm] = useState(first);
  const set = (patch: Partial<typeof form>) => setForm((now) => ({ ...now, ...patch }));
  const link = form.kind === 'link';
  const topics = linesOf(form.topics);
  const short = topics.some((l) => l.length < 3 || l.length > 200) || topics.length > 300;
  const ready =
    form.name.trim() !== '' && (link ? form.url.trim() !== '' : topics.length > 0 && !short);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        ...(link ? { url: form.url.trim() } : { topics }),
      };
      return source
        ? api.articles.updateSource(source.id, body)
        : api.articles.addSource({ kind: form.kind, ...body });
    },
    onSuccess: () => {
      toast(t(source ? 'common.saved' : 'common.created'));
      onSaved();
    },
  });
  return (
    <Dialog
      open
      size="medium"
      title={source ? t('articles.sources.edit', { name: source.name }) : t('articles.sources.new')}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) save.mutate();
        }}
      >
        {!source && (
          <Choice
            label={t('articles.sources.kind')}
            value={form.kind}
            options={(['link', 'topics'] as const).map((value) => ({
              value,
              label: t(`articles.sources.kinds.${value}`),
            }))}
            onChange={(kind) => set({ kind })}
          />
        )}
        <Field
          label={t('articles.sources.name')}
          hint={t('articles.sources.nameHint')}
          error={fieldError(save.error, 'name')}
        >
          {(p) => (
            <Input
              {...p}
              dir="auto"
              maxLength={120}
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        {link ? (
          <Field
            label={t('articles.sources.url')}
            hint={t('articles.sources.urlHint')}
            error={fieldError(save.error, 'url')}
          >
            {(p) => (
              <Input
                {...p}
                type="url"
                dir="ltr"
                maxLength={1000}
                placeholder="https://"
                value={form.url}
                onChange={(e) => set({ url: e.target.value })}
              />
            )}
          </Field>
        ) : (
          <Field
            label={t('articles.sources.topics')}
            hint={t('articles.sources.topicsHint')}
            error={short ? t('articles.sources.topicShort') : fieldError(save.error, 'topics')}
          >
            {(p) => (
              <Textarea
                {...p}
                rows={10}
                placeholder={t('articles.sources.topicsPlaceholder')}
                value={form.topics}
                onChange={(e) => set({ topics: e.target.value })}
              />
            )}
          </Field>
        )}
        <FormError error={save.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" busy={save.isPending} disabled={!ready}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
