import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApprovalRequestDetail, DecideApproval } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Textarea } from '@/components/Field';
import { Card } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';

/** What this person says of a request that waits for them: agreed, or refused and why. */
export function DecideCard({ request: r }: { request: ApprovalRequestDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [comment, setComment] = useState('');
  const [missing, setMissing] = useState(false);
  const decide = useMutation({
    mutationFn: (body: DecideApproval) => api.approvals.decide(r.id, body),
    onSuccess: (now) => {
      client.setQueryData([...keys.approvals, r.id], now);
      toast(t('approvals.decide.done'));
      return client.invalidateQueries({ queryKey: keys.approvals });
    },
  });
  const say = (decision: DecideApproval['decision']) => {
    const text = comment.trim();
    if (decision === 'reject' && !text) return setMissing(true);
    decide.mutate({ decision, ...(text ? { comment: text } : {}) });
  };
  return (
    <Card aria-label={t('approvals.decide.title')} className="flex flex-col gap-3.5 p-4 sm:p-5">
      <h2 className="font-display text-[16.5px] font-semibold">{t('approvals.decide.title')}</h2>
      <Field
        label={`${t('approvals.decide.comment')} ${t('common.optional')}`}
        hint={t('approvals.decide.commentHint')}
        error={missing && !comment.trim() ? t('approvals.decide.why') : undefined}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        )}
      </Field>
      <FormError error={decide.error} />
      <div className="flex flex-wrap gap-2.5">
        <Button icon="check" disabled={decide.isPending} onClick={() => say('approve')}>
          {t('approvals.decide.approve')}
        </Button>
        <Button
          variant="secondary"
          icon="close"
          className="text-danger"
          disabled={decide.isPending}
          onClick={() => say('reject')}
        >
          {t('approvals.decide.reject')}
        </Button>
      </div>
    </Card>
  );
}
