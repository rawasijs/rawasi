import { useState } from 'react';
import { HttpError, isHttpError } from '@rawasi/http';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsEntryOption, CmsSettings } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Combobox } from '@/components/Combobox';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';
import { WordsFields } from '../components/WordsFields';
import { localized, wordsOf, type Words } from '../words';
import { OfficesCard } from './OfficesCard';
import { officesBody, officeValues, type OfficeValues } from './offices';

const NETWORKS = [
  'x',
  'instagram',
  'snapchat',
  'tiktok',
  'linkedin',
  'youtube',
  'facebook',
] as const;
const TEXTS = ['name', 'tagline', 'description', 'address'] as const;
type Text = (typeof TEXTS)[number];

interface Values {
  texts: Record<Text, Words>;
  homePage: { id: string; title: string } | null;
  email: string;
  phone: string;
  whatsapp: string;
  social: Record<(typeof NETWORKS)[number], string>;
  offices: OfficeValues[];
}

const valuesOf = (s: CmsSettings): Values => ({
  texts: Object.fromEntries(TEXTS.map((k) => [k, wordsOf(s[k])])) as Values['texts'],
  homePage: s.homePage ? { id: s.homePage.id, title: s.homePage.title } : null,
  email: s.email ?? '',
  phone: s.phone ?? '',
  whatsapp: s.whatsapp ?? '',
  social: Object.fromEntries(NETWORKS.map((n) => [n, s.social[n] ?? ''])) as Values['social'],
  offices: officeValues(s.offices),
});

/** The site's own details: name and lines in both languages, logo, home page, contact, offices, accounts. */
export function CmsSettingsPage() {
  const q = useQuery({ queryKey: keys.cms.settings, queryFn: api.cms.settings.get });
  if (q.isPending) return <Skeleton rows={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  // A new form for each version saved: what was saved is what it shows.
  return <SettingsForm key={String(q.data.updatedAt)} settings={q.data} />;
}

function SettingsForm({ settings }: { settings: CmsSettings }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [values, setValues] = useState<Values>(() => valuesOf(settings));
  const save = useMutation({
    mutationFn: (v: Values) =>
      api.cms.settings.save({
        name: localized(v.texts.name) ?? { ar: '' },
        tagline: localized(v.texts.tagline),
        description: localized(v.texts.description),
        address: localized(v.texts.address),
        homePageId: v.homePage?.id ?? null,
        email: v.email.trim() || null,
        phone: v.phone.trim() || null,
        whatsapp: v.whatsapp.trim() || null,
        social: Object.fromEntries(NETWORKS.map((n) => [n, v.social[n].trim()])),
        offices: officesBody(v.offices),
      }),
    onSuccess: (saved) => {
      client.setQueryData(keys.cms.settings, saved);
      // Which page is the home page, and whether a button to WhatsApp opens anything.
      for (const queryKey of [keys.cms.pages, keys.cms.links])
        void client.invalidateQueries({ queryKey });
      toast(t('cms.settings.saved'));
    },
  });
  const editable = can('cms-settings:update');
  const back = useBackToSettings();

  // What is wrong with an office is said under its field: the bar only points there.
  const barError =
    isHttpError(save.error) &&
    Object.keys(save.error.fieldErrors).some((field) => field.startsWith('offices.'))
      ? new HttpError({
          status: save.error.status,
          code: save.error.code,
          message: t('cms.settings.offices.check'),
        })
      : save.error;

  const set = (patch: Partial<Values>) => setValues({ ...values, ...patch });
  const textField = (k: Text, long = false) => (
    <WordsFields
      label={t(`cms.settings.${k}`)}
      hint={k === 'description' ? t('cms.settings.descriptionHint') : undefined}
      englishHint={t('cms.settings.englishHint')}
      rows={long ? 2 : undefined}
      value={values.texts[k]}
      onChange={(words) => set({ texts: { ...values.texts, [k]: words } })}
      error={(l) => fieldError(save.error, `${k}.${l}`)}
    />
  );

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
        back={back}
        title={t('cms.settings.title')}
        subtitle={t('cms.settings.subtitle')}
      />
      <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-5">
        <Card className="flex flex-col gap-3.5 pb-4">
          <CardHeader title={t('cms.settings.identity')} />
          <div className="flex flex-col gap-3.5 px-4">
            {textField('name')}
            {textField('tagline')}
            {textField('description', true)}
            <p className="text-[13px] text-muted">
              <Link to="/cms/look" className="font-semibold text-brand">
                {t('cms.settings.lookLink')}
              </Link>
            </p>
          </div>
        </Card>
        <Card className="flex flex-col gap-3.5 pb-4">
          <CardHeader title={t('cms.settings.home')} />
          <div className="flex flex-col gap-2 px-4">
            <Combobox<CmsEntryOption>
              label={t('cms.settings.home')}
              value={values.homePage?.id ?? null}
              valueLabel={values.homePage?.title}
              placeholder={t('cms.settings.homePlaceholder')}
              searchPlaceholder={t('cms.settings.homeSearch')}
              hint={t('cms.settings.homeHint')}
              onChange={(p) => set({ homePage: { id: p.id, title: p.title } })}
              none={{
                label: t('cms.settings.homePlaceholder'),
                onPick: () => set({ homePage: null }),
              }}
              fetchPage={(p) =>
                api.cms.pages.lookup({ ...p, locale: 'ar', includeIds: p.includeIds?.join(',') })
              }
              getId={(p) => p.id}
              render={(p) => ({ primary: p.title })}
              error={fieldError(save.error, 'homePageId')}
            />
          </div>
        </Card>
        <Card className="flex flex-col gap-3.5 pb-4">
          <CardHeader title={t('cms.settings.contact')} />
          <div className="flex flex-col gap-3.5 px-4">
            <div className="flex flex-wrap gap-3">
              <Field
                label={t('cms.settings.email')}
                hint={t('cms.settings.emailHint')}
                error={fieldError(save.error, 'email')}
                className="flex-[1_1_260px]"
              >
                {(p) => (
                  <Input
                    {...p}
                    type="email"
                    dir="ltr"
                    className="text-end"
                    value={values.email}
                    onChange={(e) => set({ email: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label={t('cms.settings.phone')}
                error={fieldError(save.error, 'phone')}
                className="flex-[1_1_180px]"
              >
                {(p) => (
                  <Input
                    {...p}
                    type="tel"
                    dir="ltr"
                    className="text-end"
                    value={values.phone}
                    onChange={(e) => set({ phone: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label={t('cms.settings.whatsapp')}
                hint={t('cms.settings.whatsappHint')}
                error={fieldError(save.error, 'whatsapp')}
                className="flex-[1_1_180px]"
              >
                {(p) => (
                  <Input
                    {...p}
                    type="tel"
                    dir="ltr"
                    className="text-end"
                    placeholder="05xxxxxxxx"
                    value={values.whatsapp}
                    onChange={(e) => set({ whatsapp: e.target.value })}
                  />
                )}
              </Field>
            </div>
            {textField('address')}
          </div>
        </Card>
        <OfficesCard
          offices={values.offices}
          onChange={(offices) => set({ offices })}
          error={save.error}
          editable={editable}
        />
        <Card className="flex flex-col gap-3.5 pb-4">
          <CardHeader title={t('cms.settings.social')} />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3 px-4">
            {NETWORKS.map((n) => (
              <Field
                key={n}
                label={t(`cms.settings.networks.${n}`)}
                error={fieldError(save.error, `social.${n}`)}
              >
                {(p) => (
                  <Input
                    {...p}
                    type="url"
                    dir="ltr"
                    className="text-end"
                    placeholder="https://"
                    value={values.social[n]}
                    onChange={(e) => set({ social: { ...values.social, [n]: e.target.value } })}
                  />
                )}
              </Field>
            ))}
          </div>
        </Card>
      </fieldset>
      <SaveBar
        dirty={!sameData(values, valuesOf(settings))}
        busy={save.isPending}
        error={barError}
        onUndo={() => {
          setValues(valuesOf(settings));
          save.reset();
        }}
      />
    </form>
  );
}
