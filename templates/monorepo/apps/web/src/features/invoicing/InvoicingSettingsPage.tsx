import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ConfigureZatca, InvoicingSeller, ZatcaState } from '@starter/api-types';
import { COMMA } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Input, Select } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';

const SELLER_FIELDS = [
  'legalName',
  'nameEn',
  'vatNumber',
  'crNumber',
  'street',
  'buildingNumber',
  'additionalNumber',
  'district',
  'city',
  'postalCode',
] as const;
type SellerField = (typeof SELLER_FIELDS)[number];
const UNIT_FIELDS = ['organizationUnit', 'commonName', 'serial', 'location', 'industry'] as const;
type UnitField = (typeof UNIT_FIELDS)[number];
type Environment = NonNullable<ConfigureZatca['environment']>;
const ENVIRONMENTS: Environment[] = ['sandbox', 'simulation', 'production'];
const SELLER_LABEL: Record<SellerField, string> = {
  legalName: 'invoicing.sellerForm.legalName',
  nameEn: 'invoicing.sellerForm.nameEn',
  vatNumber: 'invoicing.form.vatNumber',
  crNumber: 'invoicing.form.crNumber',
  street: 'invoicing.form.street',
  buildingNumber: 'invoicing.form.buildingNumber',
  additionalNumber: 'invoicing.form.additionalNumber',
  district: 'invoicing.form.district',
  city: 'invoicing.form.city',
  postalCode: 'invoicing.form.postalCode',
};

/** The seller's legal details, and its unit with ZATCA: configured, connected, tested, renewed. */
export function InvoicingSettingsPage() {
  const { t } = useTranslation();
  const seller = useQuery({
    queryKey: [...keys.invoicing, 'seller'],
    queryFn: api.invoicing.seller,
  });
  const zatca = useQuery({ queryKey: [...keys.invoicing, 'zatca'], queryFn: api.invoicing.zatca });
  return (
    <>
      <PageHeader
        back={{ to: '/invoicing', label: t('invoicing.title') }}
        title={t('invoicing.settings')}
      />
      {seller.isPending || zatca.isPending ? (
        <Skeleton rows={6} />
      ) : seller.isError ? (
        <ErrorState error={seller.error} onRetry={() => void seller.refetch()} />
      ) : zatca.isError ? (
        <ErrorState error={zatca.error} onRetry={() => void zatca.refetch()} />
      ) : (
        <div className="flex flex-col gap-4">
          <SellerCard key={JSON.stringify(seller.data)} seller={seller.data} />
          <ZatcaCard key={JSON.stringify(zatca.data.unit)} state={zatca.data} />
        </div>
      )}
    </>
  );
}

/** The seller's form, its save in sight below it. */
function SellerCard({ seller }: { seller: InvoicingSeller }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [saved] = useState(
    () =>
      Object.fromEntries(SELLER_FIELDS.map((f) => [f, seller[f] ?? ''])) as Record<
        SellerField,
        string
      >,
  );
  const [v, setV] = useState(saved);
  const save = useMutation({
    mutationFn: () => api.invoicing.updateSeller(v),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.invoicing });
      toast(t('invoicing.sellerForm.saved'));
    },
  });
  const readOnly = !can('invoicing-settings:update');
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Card aria-labelledby="seller-details">
        <CardHeader
          id="seller-details"
          title={t('invoicing.sellerForm.title')}
          aside={
            <span className="text-[13px] text-faint">{t('invoicing.sellerForm.subtitle')}</span>
          }
        />
        <div className="flex flex-col gap-3.5 px-4 pb-4">
          {seller.gaps.length > 0 && (
            <p
              role="status"
              className="rounded-[10px] bg-amber-soft px-3 py-2.5 text-[13.5px] text-amber"
            >
              {t('invoicing.sellerForm.missing', {
                gaps: seller.gaps
                  .map((g) =>
                    t(`invoicing.sellerForm.gaps.${g as 'legalName'}`, { defaultValue: g }),
                  )
                  .join(COMMA),
              })}
            </p>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] gap-3.5">
            {SELLER_FIELDS.map((f) => (
              <Field
                key={f}
                label={t(SELLER_LABEL[f] as 'invoicing.form.city')}
                error={fieldError(save.error, f)}
              >
                {(p) => (
                  <Input
                    {...p}
                    disabled={readOnly}
                    dir={
                      f === 'legalName' || f === 'district' || f === 'street' || f === 'city'
                        ? undefined
                        : 'ltr'
                    }
                    value={v[f]}
                    onChange={(e) => setV({ ...v, [f]: e.target.value })}
                  />
                )}
              </Field>
            ))}
          </div>
        </div>
      </Card>
      <SaveBar
        dirty={!sameData(v, saved)}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setV(saved);
          save.reset();
        }}
      />
    </form>
  );
}

function ZatcaCard({ state }: { state: ZatcaState }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [environment, setEnvironment] = useState(state.environment);
  const [unit, setUnit] = useState<Record<UnitField, string>>(() => ({ ...state.unit }));
  const [otp, setOtp] = useState('');
  const done = (message: string) => (next: ZatcaState) => {
    client.setQueryData([...keys.invoicing, 'zatca'], next);
    setOtp('');
    toast(message);
  };
  const configure = useMutation({
    mutationFn: () => api.invoicing.configureZatca({ environment, unit }),
    onSuccess: done(t('invoicing.unit.saved')),
  });
  const connect = useMutation({
    mutationFn: () =>
      state.connected
        ? api.invoicing.renewZatca(otp.trim())
        : api.invoicing.connectZatca(otp.trim()),
    onSuccess: done(t('invoicing.unit.done')),
  });
  const test = useMutation({
    mutationFn: api.invoicing.testZatca,
    onSuccess: done(t('invoicing.unit.done')),
  });
  const readOnly = !can('invoicing-settings:update');
  const error = configure.error ?? connect.error ?? test.error;
  const shownEnvironment = t(`invoicing.unit.environments.${state.environment}`);

  return (
    <Card aria-labelledby="zatca-unit">
      <CardHeader
        id="zatca-unit"
        title={t('invoicing.unit.title')}
        aside={
          <Chip tone={state.live ? 'brand' : state.connected ? 'amber' : 'plain'}>
            {state.connected
              ? t('invoicing.unit.connected', { environment: shownEnvironment })
              : t('invoicing.unit.notConnected')}
          </Chip>
        }
      />
      <div className="flex flex-col gap-3.5 px-4 pb-4">
        <p className="text-[13.5px] text-muted">{t('invoicing.unit.subtitle')}</p>
        <p className="text-[13.5px]">
          {state.live ? t('invoicing.unit.live') : t('invoicing.unit.notLive')}
        </p>
        {state.certificateDaysLeft !== null && (
          <p
            className={`text-[13.5px] ${state.certificateDaysLeft <= 30 ? 'text-danger' : 'text-faint'}`}
          >
            {t('invoicing.unit.daysLeft', { count: state.certificateDaysLeft })}
          </p>
        )}
        <div className="flex flex-wrap gap-3.5">
          <Field className="flex-[1_1_200px]" label={t('invoicing.unit.environment')}>
            {(p) => (
              <Select
                {...p}
                disabled={readOnly}
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as Environment)}
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env} disabled={!state.allowedEnvironments.includes(env)}>
                    {t(`invoicing.unit.environments.${env}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {UNIT_FIELDS.map((f) => (
            <Field key={f} className="flex-[1_1_200px]" label={t(`invoicing.unit.${f}`)}>
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  disabled={readOnly}
                  value={unit[f]}
                  onChange={(e) => setUnit({ ...unit, [f]: e.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
        {!readOnly && (
          <div className="flex justify-end">
            <Button
              variant="secondary"
              busy={configure.isPending}
              onClick={() => configure.mutate()}
            >
              {t('invoicing.unit.save')}
            </Button>
          </div>
        )}
        {!readOnly && (
          <div className="flex flex-wrap items-end gap-2.5">
            <Field className="flex-[1_1_220px]" label={t('invoicing.unit.otp')}>
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              )}
            </Field>
            <Button
              busy={connect.isPending}
              disabled={!otp.trim()}
              onClick={() => connect.mutate()}
            >
              {state.connected ? t('invoicing.unit.renew') : t('invoicing.unit.connect')}
            </Button>
            {state.connected && state.environment !== 'production' && (
              <Button variant="outline" busy={test.isPending} onClick={() => test.mutate()}>
                {t('invoicing.unit.test')}
              </Button>
            )}
          </div>
        )}
        <FormError error={error} />
        <section aria-labelledby="zatca-runs" className="flex flex-col gap-1.5">
          <h3 id="zatca-runs" className="text-[13px] font-semibold text-faint">
            {t('invoicing.unit.runs')}
          </h3>
          <ul className="flex flex-col gap-1 text-[13.5px]">
            {state.runs
              .filter((r) => r.at)
              .map((r) => (
                <li key={r.environment} className="flex flex-wrap items-center gap-2">
                  <span>{t(`invoicing.unit.environments.${r.environment}`)}</span>
                  <Chip tone={r.passed && r.current ? 'brand' : r.passed ? 'stone' : 'danger'}>
                    {r.passed ? t('invoicing.unit.passed') : t('invoicing.unit.failed')}
                  </Chip>
                  {r.passed && !r.current && (
                    <span className="text-faint">{t('invoicing.unit.stale')}</span>
                  )}
                </li>
              ))}
          </ul>
        </section>
      </div>
    </Card>
  );
}
