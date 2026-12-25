import { useState } from 'react';
import { TAG_CODES, tagCodeIn } from '@rawasi/marketing';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsTracking } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';
import { WordsFields } from '../components/WordsFields';
import { LinkField } from '../links/LinkField';
import { LinksOf } from '../links/LinksOf';
import {
  bodyOf,
  connectedBy,
  CONSENT_MODES,
  CONSENT_WORDS,
  PLATFORMS,
  TOLD,
  UNDER,
  valuesOf,
  type Platform,
  type TrackingCode,
  type TrackingValues,
} from './values';

/** What measures the site's visitors, and how they are asked before it does. */
export function CmsTrackingPage() {
  // Read once: a background refetch must never replace what is being typed.
  const q = useQuery({
    queryKey: keys.cms.tracking,
    queryFn: api.cms.tracking.get,
    refetchOnWindowFocus: false,
  });
  if (q.isPending) return <Skeleton rows={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <TrackingForm initial={q.data} />;
}

interface PartProps {
  values: TrackingValues;
  set: (patch: Partial<TrackingValues>) => void;
  error: (path: string) => string | undefined;
}

function TrackingForm({ initial }: { initial: CmsTracking }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [first, setFirst] = useState(() => valuesOf(initial));
  const [values, setValues] = useState(first);
  const save = useMutation({
    mutationFn: (typed: TrackingValues) => api.cms.tracking.save(bodyOf(typed)),
    onSuccess: (saved, typed) => {
      const now = valuesOf(saved);
      setFirst(now);
      // What was typed while the save was on its way stays, to be saved next.
      setValues((v) => (v === typed ? now : v));
      client.setQueryData(keys.cms.tracking, saved);
      // The privacy page is led to from here, and a site that measures lacks one thing less.
      void client.invalidateQueries({ queryKey: keys.cms.links });
      void client.invalidateQueries({ queryKey: keys.cms.checklist });
      toast(t('cms.tracking.saved'));
    },
  });
  const editable = can('cms-settings:update');
  const part: PartProps = {
    values,
    set: (patch) => setValues((v) => ({ ...v, ...patch })),
    error: (path) => fieldError(save.error, path),
  };
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save.mutate(values);
      }}
    >
      <PageHeader
        back={useBackToSettings()}
        title={t('cms.tracking.title')}
        subtitle={t('cms.tracking.subtitle')}
      />
      <fieldset
        disabled={!editable}
        className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
      >
        <legend className="sr-only">{t('cms.tracking.title')}</legend>
        <Platforms {...part} />
        <div className="flex min-w-0 flex-col gap-5">
          <LinksOf locale="ar" targets={initial.links}>
            <Consent {...part} />
          </LinksOf>
          <Told gtm={Boolean(values.codes.gtm)} />
        </div>
      </fieldset>
      <SaveBar
        dirty={!sameData(bodyOf(values), bodyOf(first))}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          setValues(first);
          save.reset();
        }}
      />
    </form>
  );
}

/** Each platform: connected or not, and its codes under it when it is opened. */
function Platforms({ values: { codes }, set, error }: PartProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Platform['key'] | null>(null);
  return (
    <Card aria-labelledby="platforms">
      <CardHeader id="platforms" title={t('cms.tracking.platforms.title')} />
      <p className="-mt-2 px-4 pb-3 text-[13.5px] text-muted">{t('cms.tracking.platforms.hint')}</p>
      <ul>
        {PLATFORMS.map((platform) => {
          const name = t(`cms.tracking.platforms.${platform.key}.name`);
          const by = connectedBy(platform, codes);
          const on = by.length > 0;
          const shown =
            open === platform.key || platform.codes.some((code) => error(`codes.${code}`));
          return (
            <li key={platform.key} className="border-t border-line-soft">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <Icon name={platform.icon} size={20} className={on ? 'text-brand' : 'text-faint'} />
                <span className="flex min-w-0 flex-1 flex-col leading-snug">
                  <span className="font-semibold">{name}</span>
                  {on ? (
                    <bdi dir="ltr" className="self-start text-[12.5px] break-all text-muted">
                      {by.map((code) => codes[code]).join(' · ')}
                    </bdi>
                  ) : (
                    <span className="text-[12.5px] text-faint">
                      {t(`cms.tracking.platforms.${platform.key}.about`)}
                    </span>
                  )}
                </span>
                {on && <Chip tone="brand">{t('cms.tracking.platforms.on')}</Chip>}
                <Button
                  variant="ghost"
                  icon={on ? 'edit' : 'plus'}
                  aria-expanded={shown}
                  aria-label={t(`cms.tracking.platforms.${on ? 'change' : 'connect'}`, { name })}
                  onClick={() => setOpen(shown ? null : platform.key)}
                >
                  <span className="max-sm:sr-only">
                    {t(on ? 'common.edit' : 'cms.tracking.platforms.open')}
                  </span>
                </Button>
              </div>
              {shown && (
                <div className="flex flex-col gap-3.5 bg-ground px-4 py-4">
                  {on && (
                    <p className="text-[13px] text-muted">
                      {t(`cms.tracking.platforms.${platform.key}.about`)}
                    </p>
                  )}
                  <Codes platform={platform} codes={codes} error={error} onChange={set} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const HINTS: Partial<Record<TrackingCode, 'gtm' | 'googleAdsLead'>> = {
  gtm: 'gtm',
  googleAdsLead: 'googleAdsLead',
};

/** A platform's codes: typed, or its whole snippet pasted and the code read out of it. */
function Codes({
  platform,
  codes,
  error,
  onChange,
}: {
  platform: Platform;
  codes: TrackingValues['codes'];
  error: PartProps['error'];
  onChange: PartProps['set'];
}) {
  const { t } = useTranslation();
  const asked = platform.codes.filter((code: TrackingCode) => {
    const account = UNDER[code];
    return !account || codes[account] || codes[code];
  });
  return (
    <div className="@container">
      <div className="grid gap-3.5 @lg:grid-cols-2">
        {asked.map((code: TrackingCode) => {
          const hint = HINTS[code];
          return (
            <Field
              key={code}
              label={t(`cms.tracking.codes.${code}`)}
              hint={hint && t(`cms.tracking.codeHints.${hint}`)}
              error={error(`codes.${code}`)}
            >
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={TAG_CODES[code].example}
                  value={codes[code] ?? ''}
                  onChange={(e) =>
                    onChange({
                      codes: { ...codes, [code]: tagCodeIn(code, e.target.value) || undefined },
                    })
                  }
                />
              )}
            </Field>
          );
        })}
      </div>
    </div>
  );
}

/** Whether visitors are asked before anything measures them, and in what words. */
function Consent({ values: { codes, consent }, set, error }: PartProps) {
  const { t } = useTranslation();
  const change = (patch: Partial<typeof consent>) => set({ consent: { ...consent, ...patch } });
  const measured = PLATFORMS.some((platform) => connectedBy(platform, codes).length > 0);
  return (
    <Card aria-labelledby="consent" className="flex flex-col pb-4">
      <CardHeader id="consent" title={t('cms.tracking.consent.title')} />
      <div className="flex flex-col gap-4 px-4">
        <div role="radiogroup" aria-labelledby="consent" className="flex flex-col gap-2">
          {CONSENT_MODES.map((mode) => {
            const taken = consent.mode === mode;
            return (
              <label
                key={mode}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 has-disabled:cursor-default has-focus-visible:outline-2 has-focus-visible:outline-brand ${taken ? 'border-brand bg-brand-wash' : 'border-line hover:border-line-strong'}`}
              >
                <input
                  type="radio"
                  name="consent"
                  className="mt-1 size-4 shrink-0 accent-brand"
                  checked={taken}
                  onChange={() => change({ mode })}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{t(`cms.tracking.consent.${mode}.name`)}</span>
                  <span className="text-[13px] text-muted">
                    {t(`cms.tracking.consent.${mode}.about`)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {consent.mode !== 'off' && (
          <>
            {!measured && (
              <p className="text-[13.5px] text-muted">{t('cms.tracking.consent.nothing')}</p>
            )}
            <WordsFields
              label={t('cms.tracking.consent.text')}
              hint={t('cms.options.usual')}
              rows={4}
              value={consent.text}
              usual={CONSENT_WORDS[consent.mode]}
              onChange={(text) => change({ text })}
              error={(l) => error(`consent.text.${l}`)}
            />
            <LinkField
              label={t('cms.tracking.consent.link')}
              hint={t('cms.tracking.consent.linkHint')}
              ways={['site', 'web']}
              value={consent.link}
              onChange={(link) => change({ link })}
              error={error('consent.link')}
            />
          </>
        )}
      </div>
    </Card>
  );
}

/** What the platforms are told besides the pages opened; Tag Manager's triggers go by the names. */
function Told({ gtm }: { gtm: boolean }) {
  const { t } = useTranslation();
  return (
    <Card aria-labelledby="told" className="pb-3">
      <CardHeader id="told" title={t('cms.tracking.told.title')} />
      <p className="-mt-2 px-4 pb-2 text-[13.5px] text-muted">
        {t(gtm ? 'cms.tracking.told.gtm' : 'cms.tracking.told.hint')}
      </p>
      <ul className="px-4">
        {(['page', ...TOLD] as const).map((moment) => (
          <li key={moment} className="flex min-h-9 items-center gap-2.5 text-[14.5px]">
            <Icon name="check" size={17} className="shrink-0 text-brand" />
            {t(`cms.tracking.told.${moment}`)}
            {gtm && moment !== 'page' && (
              <span className="ms-auto font-mono text-[12.5px] text-muted">
                <bdi dir="ltr">{moment}</bdi>
              </span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
