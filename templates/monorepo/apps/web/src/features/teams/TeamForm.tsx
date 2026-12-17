import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Team } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Input, Textarea } from '@/components/Field';
import { Panel } from '@/components/Panel';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

/** A team's name (one per organization) and what it is for. */
export function TeamForm({ team, onClose }: { team?: Team; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [values, setValues] = useState({
    name: team?.name ?? '',
    description: team?.description ?? '',
  });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: values.name.trim(),
        description: values.description.trim() || undefined,
      };
      return team ? api.teams.update(team.id, body) : api.teams.create(body);
    },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: keys.teams });
      void client.invalidateQueries({ queryKey: keys.members });
      toast(team ? t('teams.form.saved') : t('teams.form.created', { name: saved.name }));
      onClose();
    },
  });
  const nameOk = values.name.trim().length >= 2;

  return (
    <Panel
      title={team ? t('teams.form.editTitle', { name: team.name }) : t('teams.form.newTitle')}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (nameOk) save.mutate();
        }}
      >
        <Field label={t('teams.form.name')} error={fieldError(save.error, 'name')}>
          {(p) => (
            <Input
              {...p}
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
            />
          )}
        </Field>
        <Field label={`${t('teams.form.description')} ${t('common.optional')}`}>
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={values.description}
              onChange={(e) => setValues({ ...values, description: e.target.value })}
            />
          )}
        </Field>
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending} disabled={!nameOk}>
          {team ? t('common.save') : t('teams.form.submitNew')}
        </Button>
      </form>
    </Panel>
  );
}
