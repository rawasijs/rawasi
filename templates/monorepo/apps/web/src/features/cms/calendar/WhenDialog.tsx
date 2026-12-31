import { useState } from 'react';
import { businessInstant } from '@rawasi/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { civilDate } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { refreshEntries } from '../entries/kinds';
import { clockOf, type Dated } from './look';

/** When most people read, unless it had an hour of its own. */
const MORNING = '09:00';

/** The hour an entry goes out on the day it was dropped on: said before anything is public. */
export function WhenDialog({
  entry,
  day,
  onClose,
}: {
  entry: Dated;
  day: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [time, setTime] = useState(entry.at ? clockOf(entry.at) : MORNING);
  const at = time && businessInstant(day, time);
  const save = useMutation({
    mutationFn: async (publishedAt: string) => {
      const entries = entry.kind === 'post' ? api.cms.posts : api.cms.pages;
      await entries.publish(entry.id, { publishedAt });
    },
    onSuccess: () => {
      refreshEntries(client, entry.kind);
      toast(t('cms.calendar.scheduled', { date: civilDate(day) }));
      onClose();
    },
  });
  return (
    <Dialog open title={t('cms.calendar.when')} onClose={onClose}>
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (at) save.mutate(at);
        }}
      >
        <p className="text-muted">
          {t('cms.calendar.whenText', { title: entry.title, date: civilDate(day) })}
        </p>
        <Field
          label={t('cms.calendar.at')}
          hint={at && new Date(at) <= new Date() ? t('cms.calendar.past') : undefined}
        >
          {(p) => (
            <Input
              {...p}
              type="time"
              dir="ltr"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          )}
        </Field>
        <FormError error={save.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={!at} busy={save.isPending}>
            {t('cms.calendar.schedule')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
