import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsEntryOption, CmsSettings, MediaRef } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Field, Input, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { ImageField } from '../components/MediaPicker';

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
  texts: Record<Text, { ar: string; en: string }>;
  logo: MediaRef | null;
  homePage: { id: string; title: string } | null;
  email: string;
  phone: string;
  whatsapp: string;
  social: Record<(typeof NETWORKS)[number], string>;
}

const valuesOf = (s: CmsSettings): Values => ({
  texts: Object.fromEntries(
    TEXTS.map((k) => [k, { ar: s[k]?.ar ?? '', en: s[k]?.en ?? '' }]),
  ) as Values['texts'],
  logo: s.logo,
  homePage: s.homePage ? { id: s.homePage.id, title: s.homePage.title } : null,
  email: s.email ?? '',
  phone: s.phone ?? '',
  whatsapp: s.whatsapp ?? '',
  social: Object.fromEntries(NETWORKS.map((n) => [n, s.social[n] ?? ''])) as Values['social'],
});

const localized = (v: { ar: string; en: string }) =>
  v.ar.trim() ? { ar: v.ar.trim(), en: v.en.trim() || null } : null;

/** The site's own details: name and lines in both languages, logo, home page, contact, accounts. */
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
        logoId: v.logo?.id ?? null,
        homePageId: v.homePage?.id ?? null,
        email: v.email.trim() || null,
        phone: v.phone.trim() || null,
        whatsapp: v.whatsapp.trim() || null,
        social: Object.fromEntries(NETWORKS.map((n) => [n, v.social[n].trim()])),
      }),
    onSuccess: (saved) => {
      client.setQueryData(keys.cms.settings, saved);
      toast(t('cms.settings.saved'));
    },
  });
  const editable = can('cms-settings:update');

  const set = (patch: Partial<Values>) => setValues({ ...values, ...patch });
  const setText = (k: Text, lang: 'ar' | 'en', text: string) =>
    set({ texts: { ...values.texts, [k]: { ...values.texts[k], [lang]: text } } });
  const textField = (k: Text, long = false) => (
    <div className="flex flex-wrap gap-3">
      {(['ar', 'en'] as const).map((lang) => (
        <Field
          key={lang}
          label={
            lang === 'ar'
              ? t(`cms.settings.${k}`)
              : `${t(`cms.settings.${k}`)} ${t('cms.settings.english')}`
          }
          hint={
            lang === 'en'
              ? t('cms.settings.englishHint')
              : k === 'description'
                ? t('cms.settings.descriptionHint')
                : undefined
          }
          error={fieldError(save.error, `${k}.${lang}`)}
          className="flex-[1_1_260px]"
        >
          {(p) =>
            long ? (
              <Textarea
                {...p}
                rows={2}
                dir={lang === 'en' ? 'ltr' : undefined}
                value={values.texts[k][lang]}
                readOnly={!editable}
                onChange={(e) => setText(k, lang, e.target.value)}
              />
            ) : (
              <Input
                {...p}
                dir={lang === 'en' ? 'ltr' : undefined}
                value={values.texts[k][lang]}
                readOnly={!editable}
                onChange={(e) => setText(k, lang, e.target.value)}
              />
            )
          }
        </Field>
      ))}
    </div>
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
        title={t('cms.settings.title')}
        subtitle={t('cms.settings.subtitle')}
        actions={
          <>
            {settings.siteUrl && (
              <a
                href={settings.siteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 font-semibold text-brand no-underline hover:bg-brand-wash"
              >
                <Icon name="globe" size={18} />
                {t('cms.openSite')}
              </a>
            )}
            {editable && (
              <Button type="submit" busy={save.isPending}>
                {t('cms.settings.save')}
              </Button>
            )}
          </>
        }
      />
      <FormError error={save.error} />
      <Card className="flex flex-col gap-3.5 pb-4">
        <CardHeader title={t('cms.settings.identity')} />
        <div className="flex flex-col gap-3.5 px-4">
          {textField('name')}
          {textField('tagline')}
          {textField('description', true)}
          <div className="max-w-sm">
            <ImageField
              label={t('cms.settings.logo')}
              value={values.logo}
              onChange={(logo) => set({ logo })}
              error={fieldError(save.error, 'logoId')}
            />
          </div>
        </div>
      </Card>
      <Card className="flex flex-col gap-3.5 pb-4">
        <CardHeader title={t('cms.settings.home')} />
        <div className="flex max-w-xl flex-col gap-2 px-4">
          <Combobox<CmsEntryOption>
            label={t('cms.settings.home')}
            value={values.homePage?.id ?? null}
            valueLabel={values.homePage?.title}
            placeholder={t('cms.settings.homePlaceholder')}
            searchPlaceholder={t('cms.menus.pageSearch')}
            onChange={(p) => set({ homePage: { id: p.id, title: p.title } })}
            fetchPage={(p) =>
              api.cms.pages.lookup({ ...p, locale: 'ar', includeIds: p.includeIds?.join(',') })
            }
            getId={(p) => p.id}
            render={(p) => ({ primary: p.title })}
            error={fieldError(save.error, 'homePageId')}
          />
          <span className="text-[12.5px] text-faint">{t('cms.settings.homeHint')}</span>
          {values.homePage && editable && (
            <Button variant="ghost" className="self-start" onClick={() => set({ homePage: null })}>
              {t('cms.settings.homePlaceholder')}
            </Button>
          )}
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
                  readOnly={!editable}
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
                  readOnly={!editable}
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
                  readOnly={!editable}
                  onChange={(e) => set({ whatsapp: e.target.value })}
                />
              )}
            </Field>
          </div>
          {textField('address')}
        </div>
      </Card>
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
                  readOnly={!editable}
                  onChange={(e) => set({ social: { ...values.social, [n]: e.target.value } })}
                />
              )}
            </Field>
          ))}
        </div>
      </Card>
    </form>
  );
}
