import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Invitation } from '@starter/api-types';
import { instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { Card, CardHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { ErrorState, FormError } from '@/components/States';
import { useToast } from '@/components/useToast';

const LIMIT = 10;

/** Invitations not accepted yet: resend one (a new link), or cancel it. Hidden while there are none. */
export function InvitationsCard() {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const query = { page, limit: LIMIT };
  const q = useQuery({
    queryKey: [...keys.invitations, query],
    queryFn: () => api.invitations.list(query),
    placeholderData: keepPreviousData,
  });
  const [cancelling, setCancelling] = useState<Invitation | null>(null);
  const refresh = () => void client.invalidateQueries({ queryKey: keys.invitations });
  const resend = useMutation({
    mutationFn: (i: Invitation) => api.invitations.resend(i.id),
    onSuccess: (i) => {
      refresh();
      toast(i.sentAt ? t('invitations.resent', { email: i.email }) : t('invitations.form.notSent'));
    },
  });
  const cancel = useMutation({
    mutationFn: (i: Invitation) => api.invitations.cancel(i.id),
    onSuccess: () => {
      refresh();
      toast(t('invitations.remove.done'));
      setCancelling(null);
    },
  });

  if (q.isPending || (q.isSuccess && q.data.meta.total === 0)) return null;
  const status = (i: Invitation) =>
    i.expired ? (
      <Chip tone="stone">{t('invitations.expired')}</Chip>
    ) : !i.sentAt ? (
      <Chip tone="amber">{t('invitations.notSent')}</Chip>
    ) : (
      <Chip tone="brand">{t('invitations.pending')}</Chip>
    );

  return (
    <Card
      className="min-w-0 flex-[999_1_560px] overflow-hidden"
      aria-labelledby="invitations-title"
    >
      <CardHeader id="invitations-title" title={t('invitations.title')} />
      <p className="px-4 pb-3 text-sm text-muted">{t('invitations.subtitle')}</p>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <div className="px-4">
            <FormError error={resend.error} />
          </div>
          <ul className="flex flex-col">
            {q.data.data.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center gap-3 border-t border-line-soft px-4 py-3"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    <bdi dir="ltr">{i.email}</bdi>
                    {status(i)}
                  </span>
                  <span className="text-[12.5px] text-faint">
                    {i.role?.name ?? t('members.defaultRole')}
                    {i.invitedBy && ` · ${t('invitations.by', { name: i.invitedBy.name })}`}
                    {!i.expired &&
                      ` · ${t('invitations.expires', { date: instantDate(i.expiresAt) })}`}
                  </span>
                </span>
                <span className="flex gap-1.5">
                  {can('members:create') && (
                    <Button
                      variant="secondary"
                      aria-label={t('invitations.resendLabel', { email: i.email })}
                      busy={resend.isPending && resend.variables?.id === i.id}
                      onClick={() => resend.mutate(i)}
                    >
                      {t('invitations.resend')}
                    </Button>
                  )}
                  {can('members:delete') && (
                    <IconButton
                      icon="trash"
                      tone="danger"
                      label={t('invitations.cancelLabel', { email: i.email })}
                      onClick={() => {
                        cancel.reset();
                        setCancelling(i);
                      }}
                    />
                  )}
                </span>
              </li>
            ))}
          </ul>
          <Pagination page={page} limit={LIMIT} total={q.data.meta.total} onPage={setPage} />
        </>
      )}
      <ConfirmDialog
        open={cancelling !== null}
        title={t('invitations.remove.title', { email: cancelling?.email ?? '' })}
        text={t('invitations.remove.text')}
        confirm={t('invitations.remove.confirm')}
        busy={cancel.isPending}
        error={cancel.error}
        onConfirm={() => cancelling && cancel.mutate(cancelling)}
        onClose={() => setCancelling(null)}
      />
    </Card>
  );
}
