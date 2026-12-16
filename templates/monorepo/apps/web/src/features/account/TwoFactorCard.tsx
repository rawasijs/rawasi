import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TwoFactorSetup } from '@starter/api-types';
import { api, session } from '@/api/client';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';

/** Reads who I am again, so the page (and `twoFactor`) shows what the API now says. */
const refreshMe = () => api.auth.me().then(session.setUser, () => undefined);

/**
 * Two-step sign-in: set up with a QR code, turn on with a code from the app (the recovery codes
 * are shown that once), turn off with a code or a recovery code.
 */
export function TwoFactorCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useSession();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [turningOff, setTurningOff] = useState(false);

  const start = useMutation({
    mutationFn: () => api.auth.twoFactor.setup(),
    onSuccess: (s) => {
      setCode('');
      setSetup(s);
    },
  });
  const enable = useMutation({
    mutationFn: (c: string) => api.auth.twoFactor.enable(c),
    onSuccess: (r) => {
      setSetup(null);
      setRecoveryCodes(r.recoveryCodes);
    },
  });
  const disable = useMutation({
    mutationFn: (c: string) => api.auth.twoFactor.disable(c),
    onSuccess: () => {
      setTurningOff(false);
      void refreshMe();
      toast(t('account.twoFactor.disabled'));
    },
  });

  const on = !!user?.twoFactor;
  return (
    <Card aria-labelledby="two-factor-title">
      <CardHeader
        id="two-factor-title"
        title={t('account.twoFactor.title')}
        aside={on && <Chip tone="brand">{t('users.twoFactor')}</Chip>}
      />
      <div className="flex flex-col gap-3.5 px-4 pb-4">
        {recoveryCodes ? (
          <>
            <h3 className="font-semibold">{t('account.twoFactor.recoveryTitle')}</h3>
            <p className="text-sm text-muted">{t('account.twoFactor.recoveryText')}</p>
            <ul
              dir="ltr"
              aria-label={t('account.twoFactor.recoveryTitle')}
              className="num grid grid-cols-2 gap-2 rounded-[10px] bg-sunken p-3 text-center font-semibold tracking-wider"
            >
              {recoveryCodes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(recoveryCodes.join('\n'))
                    .then(() => toast(t('account.twoFactor.copied')))
                }
              >
                {t('account.twoFactor.copy')}
              </Button>
              <Button
                onClick={() => {
                  setRecoveryCodes(null);
                  void refreshMe();
                  toast(t('account.twoFactor.enabled'));
                }}
              >
                {t('account.twoFactor.saved')}
              </Button>
            </div>
          </>
        ) : setup ? (
          <form
            noValidate
            className="flex flex-col gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) enable.mutate(code.trim());
            }}
          >
            <p className="text-sm text-muted">{t('account.twoFactor.scan')}</p>
            <img
              src={setup.qrCode}
              alt={t('account.twoFactor.qr')}
              width={200}
              height={200}
              className="self-center rounded-[10px] border border-line"
            />
            <p className="text-[12.5px] text-faint">{t('account.twoFactor.secret')}</p>
            <code dir="ltr" className="num break-all rounded-[10px] bg-sunken p-2.5 text-center">
              {setup.secret}
            </code>
            <Field label={t('account.twoFactor.code')}>
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="num text-center text-lg tracking-[0.3em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              )}
            </Field>
            <FormError error={enable.error} />
            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" busy={enable.isPending}>
                {t('account.twoFactor.confirm')}
              </Button>
              <Button variant="secondary" onClick={() => setSetup(null)}>
                {t('common.cancel')}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p className="text-sm text-muted">
              {t(on ? 'account.twoFactor.on' : 'account.twoFactor.off')}
            </p>
            <FormError error={start.error} />
            {on ? (
              <Button
                variant="secondary"
                className="self-start"
                onClick={() => {
                  disable.reset();
                  setCode('');
                  setTurningOff(true);
                }}
              >
                {t('account.twoFactor.disable')}
              </Button>
            ) : (
              <Button
                icon="lock"
                className="self-start"
                busy={start.isPending}
                onClick={() => start.mutate()}
              >
                {t('account.twoFactor.enable')}
              </Button>
            )}
          </>
        )}
      </div>
      <Dialog
        open={turningOff}
        title={t('account.twoFactor.disable')}
        onClose={() => setTurningOff(false)}
      >
        <form
          noValidate
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) disable.mutate(code.trim());
          }}
        >
          <p className="text-muted">{t('account.twoFactor.disableText')}</p>
          <Field label={t('account.twoFactor.disableCode')}>
            {(p) => (
              <Input
                {...p}
                dir="ltr"
                autoComplete="one-time-code"
                className="num text-center tracking-[0.2em]"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
          </Field>
          <FormError error={disable.error} />
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setTurningOff(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="danger" busy={disable.isPending}>
              {t('account.twoFactor.disable')}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
