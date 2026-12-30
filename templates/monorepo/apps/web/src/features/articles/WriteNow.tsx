import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Field, Textarea } from '@/components/Field';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

/** Asks for one now, on a topic or on the next idea. */
export function WriteNow({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [topic, setTopic] = useState('');
  const write = useMutation({
    mutationFn: () => api.articles.write(topic.trim() ? { topic: topic.trim() } : {}),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.articles });
      toast(t('articles.write.started'));
      onClose();
    },
  });
  return (
    <Dialog open title={t('articles.write.open')} onClose={onClose}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          write.mutate();
        }}
      >
        <Field
          label={`${t('articles.write.topic')} ${t('common.optional')}`}
          hint={t('articles.write.topicHint')}
          error={fieldError(write.error, 'topic')}
        >
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              maxLength={200}
              placeholder={t('articles.write.placeholder')}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          )}
        </Field>
        <FormError error={write.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" icon="spark" busy={write.isPending}>
            {t('articles.write.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
