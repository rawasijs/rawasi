import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { WhatsAppNumber } from '@starter/api-types';
import { instantDate } from '@starter/shared';
import { api, API_BASE_URL } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

/** The organization's WhatsApp number (connected with Meta's id and token), and Meta's webhook. */
export function WhatsAppSettingsPage() {
  const { t } = useTranslation();
  const number = useQuery({ queryKey: [...keys.whatsapp, 'number'], queryFn: api.whatsapp.number });
  return (
    <>
      <Link to="/whatsapp" className="text-[13.5px]">
        {t('whatsapp.title')}
      </Link>
      <PageHeader title={t('whatsapp.settings')} />
      {number.isPending ? (
        <Skeleton rows={4} />
      ) : number.isError ? (
        <ErrorState error={number.error} onRetry={() => void number.refetch()} />
      ) : (
        <div className="flex flex-col gap-4">
          <NumberCard number={number.data} />
          <WebhookCard number={number.data} />
        </div>
      )}
    </>
  );
}

function NumberCard({ number }: { number: WhatsAppNumber }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [asking, setAsking] = useState(false);
  const connect = useMutation({
    mutationFn: () => api.whatsapp.connect({ phoneNumberId: phoneNumberId.trim(), accessToken }),
    onSuccess: () => {
      setPhoneNumberId('');
      setAccessToken('');
      void client.invalidateQueries({ queryKey: keys.whatsapp });
      toast(t('whatsapp.number.saved'));
    },
  });
  const disconnect = useMutation({
    mutationFn: api.whatsapp.disconnect,
    onSuccess: () => {
      setAsking(false);
      void client.invalidateQueries({ queryKey: keys.whatsapp });
      toast(t('whatsapp.number.disconnected'));
    },
  });
  const mayChange = can('whatsapp-settings:update');
  return (
    <Card aria-labelledby="whatsapp-number">
      <CardHeader id="whatsapp-number" title={t('whatsapp.number.title')} />
      <div className="flex flex-col gap-3.5 px-4 pb-4">
        <p className="text-[13.5px] text-muted">{t('whatsapp.number.hint')}</p>
        {number.connected && (
          <dl className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <dt className="text-faint">{t('whatsapp.number.connected')}</dt>
            <dd dir="ltr" className="font-semibold">
              {number.displayPhone}
            </dd>
            {number.verifiedName && <dd>{number.verifiedName}</dd>}
            {number.connectedAt && (
              <dd className="text-[13px] text-faint">{instantDate(number.connectedAt)}</dd>
            )}
          </dl>
        )}
        {mayChange && (
          <form
            noValidate
            className="flex flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              connect.mutate();
            }}
          >
            <FormError error={connect.error} />
            <div className="flex flex-wrap gap-3.5">
              <Field
                className="flex-[1_1_220px]"
                label={t('whatsapp.number.phoneNumberId')}
                error={fieldError(connect.error, 'phoneNumberId')}
              >
                {(p) => (
                  <Input
                    {...p}
                    dir="ltr"
                    inputMode="numeric"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                  />
                )}
              </Field>
              <Field
                className="flex-[2_1_320px]"
                label={t('whatsapp.number.accessToken')}
                hint={t('whatsapp.number.accessTokenHint')}
                error={fieldError(connect.error, 'accessToken')}
              >
                {(p) => (
                  <Input
                    {...p}
                    dir="ltr"
                    type="password"
                    autoComplete="off"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-wrap justify-end gap-2.5">
              {number.connected && (
                <Button variant="secondary" onClick={() => setAsking(true)}>
                  {t('whatsapp.number.disconnect')}
                </Button>
              )}
              <Button
                type="submit"
                busy={connect.isPending}
                disabled={!phoneNumberId.trim() || !accessToken}
              >
                {number.connected ? t('whatsapp.number.replace') : t('whatsapp.number.connect')}
              </Button>
            </div>
          </form>
        )}
      </div>
      <ConfirmDialog
        open={asking}
        title={t('whatsapp.number.disconnectTitle')}
        text={t('whatsapp.number.disconnectText')}
        confirm={t('whatsapp.number.disconnect')}
        busy={disconnect.isPending}
        error={disconnect.error}
        onConfirm={() => disconnect.mutate()}
        onClose={() => setAsking(false)}
      />
    </Card>
  );
}

function WebhookCard({ number }: { number: WhatsAppNumber }) {
  const { t } = useTranslation();
  // The API's own address: an absolute VITE_API_URL, or this page's origin when it is a path.
  const url = new URL(
    number.webhookPath,
    /^https?:/.test(API_BASE_URL) ? API_BASE_URL : window.location.origin,
  ).href;
  return (
    <Card aria-labelledby="whatsapp-webhook">
      <CardHeader id="whatsapp-webhook" title={t('whatsapp.webhook.title')} />
      <div className="flex flex-col gap-2.5 px-4 pb-4">
        {number.webhookReady ? (
          <>
            <p className="text-[13.5px] text-muted">{t('whatsapp.webhook.hint')}</p>
            <p className="text-faint">{t('whatsapp.webhook.url')}</p>
            <code dir="ltr" className="rounded-lg bg-sunken p-2.5 text-start text-[13px] break-all">
              {url}
            </code>
          </>
        ) : (
          <p
            role="status"
            className="rounded-[10px] bg-amber-soft px-3 py-2.5 text-[13.5px] text-amber"
          >
            {t('whatsapp.webhook.notReady')}
          </p>
        )}
      </div>
    </Card>
  );
}
