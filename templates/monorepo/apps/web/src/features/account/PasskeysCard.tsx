import { useState } from 'react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Passkey } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog, Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { addPasskey, alreadyHere, cancelled } from '@/features/auth/passkeys';
import { thisDevice } from '@/lib/device';
import { fieldError } from '@/lib/errors';

/** The devices I sign in with by a fingerprint, a face or their lock: this one added, any removed. */
export function PasskeysCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [password, setPassword] = useState('');
  const [leaving, setLeaving] = useState<Passkey | null>(null);
  const q = useQuery({ queryKey: keys.passkeys, queryFn: () => api.auth.passkeys.list() });
  const close = () => {
    setAdding(false);
    setPassword('');
  };
  const done = (message: string) => {
    toast(message);
    return client.invalidateQueries({ queryKey: keys.passkeys });
  };
  const add = useMutation({
    mutationFn: async () =>
      addPasskey(
        await api.auth.passkeys.start(password),
        thisDevice() ?? t('account.passkeys.name'),
      ),
    onSuccess: () => {
      close();
      return done(t('account.passkeys.added'));
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.auth.passkeys.remove(id),
    onSuccess: () => {
      setLeaving(null);
      return done(t('account.passkeys.removed'));
    },
  });
  // The device's own part has words of ours; the API's has its own.
  const note = cancelled(add.error)
    ? t('account.passkeys.cancelled')
    : alreadyHere(add.error)
      ? t('account.passkeys.already')
      : null;

  return (
    <Card aria-labelledby="passkeys-title" className="overflow-hidden">
      <CardHeader id="passkeys-title" title={t('account.passkeys.title')} />
      <div className="flex flex-col gap-3.5 px-4 pb-4">
        <p className="text-sm text-muted">{t('account.passkeys.text')}</p>
        {browserSupportsWebAuthn() ? (
          <Button
            icon="key"
            className="self-start"
            onClick={() => {
              add.reset();
              setAdding(true);
            }}
          >
            {t('account.passkeys.add')}
          </Button>
        ) : (
          <p className="text-sm text-muted">{t('account.passkeys.unsupported')}</p>
        )}
      </div>
      {q.isPending ? (
        <Skeleton rows={1} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <ul className="flex flex-col">
          {q.data.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center gap-3 border-t border-line-soft px-4 py-3"
            >
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-sunken text-muted"
              >
                <Icon name="key" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <bdi className="font-semibold">{p.name}</bdi>
                <span className="text-[12.5px] text-faint">
                  {t('account.passkeys.since', { date: instantDate(p.createdAt) })} ·{' '}
                  {p.lastUsedAt
                    ? t('account.passkeys.lastUsed', { when: ago(p.lastUsedAt) })
                    : t('account.passkeys.neverUsed')}
                </span>
              </span>
              <Button
                variant="secondary"
                aria-label={t('account.passkeys.removeLabel', { name: p.name })}
                onClick={() => {
                  remove.reset();
                  setLeaving(p);
                }}
              >
                {t('account.passkeys.remove')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={adding} title={t('account.passkeys.confirm')} onClose={close}>
        <form
          noValidate
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) add.mutate();
          }}
        >
          <p className="text-muted">{t('account.passkeys.confirmText')}</p>
          <Field label={t('account.passkeys.password')} error={fieldError(add.error, 'password')}>
            {(p) => (
              <Input
                {...p}
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          {note ? (
            <p role="status" className="text-[13.5px] text-muted">
              {note}
            </p>
          ) : (
            <FormError error={add.error} />
          )}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" busy={add.isPending}>
              {t('account.passkeys.continue')}
            </Button>
          </div>
        </form>
      </Dialog>
      <ConfirmDialog
        open={leaving !== null}
        title={t('account.passkeys.removeTitle', { name: leaving?.name ?? '' })}
        text={t('account.passkeys.removeText')}
        confirm={t('account.passkeys.remove')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => leaving && remove.mutate(leaving.id)}
        onClose={() => setLeaving(null)}
      />
    </Card>
  );
}
