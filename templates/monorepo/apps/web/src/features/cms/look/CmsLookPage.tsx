import { useMemo, useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { CmsLook, Home } from '@starter/api-types';
import type { SITE_LOCALES } from '@starter/shared';
import { type StudioMessage } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input, Select } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { Switch } from '@/components/Switch';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { useBrand } from '../brand';
import { StudioFrame, type Device } from '../builder/StudioFrame';
import { Choice, TabsLine } from '../components/Choice';
import { ImageField } from '../components/MediaPicker';
import { useSections, useSite } from '../useSite';
import { ColourField } from './ColourField';
import { FooterBuilder } from './FooterBuilder';
import { useFooterData } from './useFooterData';
import { bodyOf, siteOf, valuesOf, type LookValues } from './values';

type Locale = (typeof SITE_LOCALES)[number];
const TABS = ['colours', 'logos', 'header', 'footer'] as const;
/** The faces the API takes (`SITE_FONTS` in `modules/cms/look`). */
const FONTS: LookValues['textFont'][] = [
  'IBM Plex Sans Arabic',
  'Readex Pro',
  'Cairo',
  'Tajawal',
  'Almarai',
  'Alexandria',
  'Rubik',
  'Changa',
  'El Messiri',
  'Noto Kufi Arabic',
  'Noto Naskh Arabic',
];

/** The site's identity: its colours, fonts, logos, header and footer, worn by the site beside it. */
export function CmsLookPage() {
  const look = useQuery({
    queryKey: keys.cms.look,
    queryFn: api.cms.look.get,
    refetchOnWindowFocus: false,
  });
  if (look.isPending) return <Skeleton rows={6} />;
  if (look.isError) return <ErrorState error={look.error} onRetry={() => void look.refetch()} />;
  return <LookEditor initial={look.data} />;
}

/** The home page, or a few words where there is none: something for the identity to be seen on. */
function sampleOf(home: Home | undefined, title: string, text: string): StudioMessage {
  const page = home?.page;
  return {
    kind: 'draft',
    draft: {
      still: true,
      title: page?.title ?? title,
      summary: page?.summary ?? null,
      blocks: page?.blocks ?? [{ type: 'paragraph', text }],
      media: page?.media ?? [],
    },
  };
}

function LookEditor({ initial }: { initial: CmsLook }) {
  const { t } = useTranslation();
  const { can } = useCan();
  // The admin puts on what is saved at once, this page too.
  useBrand();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState<LookValues>(() => valuesOf(initial));
  const [tab, setTab] = useState<(typeof TABS)[number]>('colours');
  const [locale, setLocale] = useState<Locale>('ar');
  const [device, setDevice] = useState<Device>('desktop');
  const [seeing, setSeeing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const sections = useSections();
  const home = useQuery({
    queryKey: [...keys.cms.site, 'home', locale],
    queryFn: () => api.site.home({ locale }),
  });
  const editable = can('cms-settings:update');
  const footer = useFooterData();
  const site = useSite(locale).data;
  const lookDirty = useMemo(
    () => JSON.stringify(bodyOf(values)) !== JSON.stringify(bodyOf(valuesOf(saved))),
    [values, saved],
  );
  const dirty = lookDirty || footer.dirty;
  const save = useMutation({
    mutationFn: async () => {
      const look = lookDirty ? await api.cms.look.save(bodyOf(values)) : saved;
      // The contact details and the hours the footer wrote, where they belong.
      await footer.save();
      return look;
    },
    onSuccess: (look) => {
      setSaved(look);
      setValues(valuesOf(look));
      client.setQueryData(keys.cms.look, look);
      // The admin wears it too.
      void client.invalidateQueries({ queryKey: keys.cms.site });
      void client.invalidateQueries({ queryKey: keys.cms.settings });
      toast(t('cms.look.saved'));
    },
  });
  const set = (patch: Partial<LookValues>) => setValues((v) => ({ ...v, ...patch }));
  const setHeader = (patch: Partial<LookValues['header']>) =>
    setValues((v) => ({ ...v, header: { ...v.header, ...patch } }));
  const setFooter = (patch: Partial<LookValues['footer']>) =>
    setValues((v) => ({ ...v, footer: { ...v.footer, ...patch } }));
  const err = (field: string) => fieldError(save.error, field);

  const sampleTitle = t('cms.look.sampleTitle');
  const sampleText = t('cms.look.sampleText');
  const messages = useMemo<StudioMessage[]>(
    () => [
      {
        kind: 'site',
        site: {
          ...siteOf(values, locale),
          ...footer.shown,
          ...(site && {
            seo: { ...site.seo, business: { ...site.seo.business, hours: footer.hours } },
          }),
        },
      },
      sampleOf(home.data, sampleTitle, sampleText),
    ],
    [values, locale, home.data, sampleTitle, sampleText, footer.shown, footer.hours, site],
  );

  /** A text in both of the site's languages. */
  const both = (
    label: string,
    value: { ar: string; en: string },
    onChange: (v: { ar: string; en: string }) => void,
    field: string,
  ) =>
    (['ar', 'en'] as const).map((l) => (
      <Field
        key={l}
        label={l === 'ar' ? label : `${label} ${t('cms.settings.english')}`}
        error={err(`${field}.${l}`)}
      >
        {(p) => (
          <Input
            {...p}
            dir={l === 'en' ? 'ltr' : undefined}
            value={value[l]}
            onChange={(e) => onChange({ ...value, [l]: e.target.value })}
          />
        )}
      </Field>
    ));
  const grounds = (['light', 'dark', 'brand'] as const).map((value) => ({
    value,
    label: t(`cms.look.grounds.${value}`),
  }));
  const font = (name: 'displayFont' | 'textFont') => (
    <Field label={t(`cms.look.${name}`)}>
      {(p) => (
        <Select
          {...p}
          value={values[name]}
          onChange={(e) => set({ [name]: FONTS.find((f) => f === e.target.value) })}
        >
          {FONTS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
  const toggle = (name: 'sticky' | 'overFilm' | 'search' | 'language') => (
    <Switch checked={values.header[name]} onChange={(on) => setHeader({ [name]: on })}>
      <span className="font-medium">{t(`cms.look.header.${name}`)}</span>
    </Switch>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-ground">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-2 py-2 sm:px-3">
        <IconButton
          icon="back"
          label={t('cms.look.back')}
          className="border-0"
          onClick={() => (dirty ? setLeaving(true) : void navigate('/'))}
        />
        <h1 className="min-w-0 flex-1 truncate font-display text-[18px] font-semibold">
          {t('cms.look.title')}
        </h1>
        <Button
          variant="ghost"
          className="px-2"
          onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
        >
          {t(`cms.locales.${locale === 'ar' ? 'en' : 'ar'}`)}
        </Button>
        <IconButton
          icon={device === 'phone' ? 'desktop' : 'mobile'}
          label={t(`cms.builder.devices.${device === 'phone' ? 'desktop' : 'phone'}`)}
          className="border-0"
          onClick={() => setDevice(device === 'phone' ? 'desktop' : 'phone')}
        />
        <Button variant="secondary" className="lg:hidden" onClick={() => setSeeing(!seeing)}>
          {t(seeing ? 'cms.builder.views.settings' : 'cms.builder.views.preview')}
        </Button>
        {editable && (
          <Button
            icon="check"
            busy={save.isPending}
            disabled={!dirty}
            onClick={() => save.mutate()}
          >
            {t('cms.look.save')}
          </Button>
        )}
      </header>
      <div className="flex min-h-0 flex-1">
        <section
          aria-label={t('cms.look.title')}
          className={`${seeing ? 'hidden lg:flex' : 'flex'} w-full shrink-0 flex-col gap-5 overflow-y-auto border-e border-line bg-surface p-4 lg:w-[372px]`}
        >
          <TabsLine
            label={t('cms.look.part')}
            value={tab}
            options={TABS.map((value) => ({ value, label: t(`cms.look.tabs.${value}`) }))}
            onChange={setTab}
          />
          <FormError error={save.error} />
          <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-5">
            <legend className="sr-only">{t(`cms.look.tabs.${tab}`)}</legend>
            {tab === 'colours' && (
              <>
                <ColourField
                  label={t('cms.look.brand')}
                  hint={t('cms.look.brandHint')}
                  error={err('brand')}
                  none={t('cms.look.ownColour')}
                  value={values.brand}
                  onChange={(brand) => set({ brand })}
                />
                <ColourField
                  label={t('cms.look.accent')}
                  hint={t('cms.look.accentHint')}
                  error={err('accent')}
                  none={t('cms.look.sameColour')}
                  value={values.accent}
                  onChange={(accent) => set({ accent })}
                />
                <ColourField
                  label={t('cms.look.adminBrand')}
                  hint={t('cms.look.adminBrandHint')}
                  error={err('adminBrand')}
                  none={t('cms.look.sameColour')}
                  value={values.adminBrand}
                  onChange={(adminBrand) => set({ adminBrand })}
                />
                {font('displayFont')}
                {font('textFont')}
                <Choice
                  label={t('cms.look.corners')}
                  value={values.corners}
                  options={(['sharp', 'soft', 'round'] as const).map((value) => ({
                    value,
                    label: t(`cms.look.cornerKinds.${value}`),
                  }))}
                  onChange={(corners) => set({ corners })}
                />
              </>
            )}
            {tab === 'logos' &&
              (['logo', 'darkLogo', 'icon'] as const).map((name) => (
                <ImageField
                  key={name}
                  label={t(`cms.look.logos.${name}`)}
                  hint={t(`cms.look.logos.${name}Hint`)}
                  value={values[name]}
                  onChange={(m) => set({ [name]: m })}
                  error={err(`${name}Id`)}
                />
              ))}
            {tab === 'header' && (
              <>
                <Choice
                  label={t('cms.builder.ground')}
                  value={values.header.ground}
                  options={grounds}
                  onChange={(ground) => setHeader({ ground })}
                />
                <Choice
                  label={t('cms.look.header.layout')}
                  value={values.header.layout}
                  options={(['start', 'center'] as const).map((value) => ({
                    value,
                    label: t(`cms.look.header.layouts.${value}`),
                  }))}
                  onChange={(layout) => setHeader({ layout })}
                />
                <Choice
                  label={t('cms.look.header.logoSize')}
                  value={values.header.logoSize}
                  options={(['small', 'medium', 'large'] as const).map((value) => ({
                    value,
                    label: t(`cms.look.header.sizes.${value}`),
                  }))}
                  onChange={(logoSize) => setHeader({ logoSize })}
                />
                <h3 className="-mb-2 text-[13px] font-semibold text-ink-2">
                  {t('cms.look.header.menu')}
                </h3>
                {values.header.layout !== 'center' && (
                  <Choice
                    label={t('cms.look.header.menuAlign')}
                    value={values.header.menuAlign}
                    options={(['start', 'center', 'end'] as const).map((value) => ({
                      value,
                      label: t(`cms.look.header.aligns.${value}`),
                    }))}
                    onChange={(menuAlign) => setHeader({ menuAlign })}
                  />
                )}
                <Choice
                  label={t('cms.look.header.menuSpace')}
                  value={values.header.menuSpace}
                  options={(['tight', 'normal', 'wide'] as const).map((value) => ({
                    value,
                    label: t(`cms.builder.spaces.${value}`),
                  }))}
                  onChange={(menuSpace) => setHeader({ menuSpace })}
                />
                <Choice
                  label={t('cms.look.header.menuSize')}
                  value={values.header.menuSize}
                  options={(['small', 'normal'] as const).map((value) => ({
                    value,
                    label: t(`cms.look.header.menuSizes.${value}`),
                  }))}
                  onChange={(menuSize) => setHeader({ menuSize })}
                />
                <p className="flex items-start gap-2 text-[12.5px] text-faint">
                  <Icon name="menu" size={16} className="mt-0.5" />
                  {t('cms.look.header.moreNote')}
                </p>
                <div className="flex flex-col">
                  {toggle('sticky')}
                  {toggle('overFilm')}
                  {toggle('search')}
                  {toggle('language')}
                </div>
                {both(
                  t('cms.look.header.button'),
                  values.header.button.label,
                  (label) => setHeader({ button: { ...values.header.button, label } }),
                  'header.button.label',
                )}
                <Field
                  label={t('cms.look.header.buttonHref')}
                  hint={t('cms.blocks.hrefHint')}
                  error={err('header.button.href')}
                >
                  {(p) => (
                    <Input
                      {...p}
                      dir="ltr"
                      className="text-end"
                      value={values.header.button.href}
                      onChange={(e) =>
                        setHeader({ button: { ...values.header.button, href: e.target.value } })
                      }
                    />
                  )}
                </Field>
                {both(
                  t('cms.look.header.notice'),
                  values.header.notice.text,
                  (text) => setHeader({ notice: { ...values.header.notice, text } }),
                  'header.notice.text',
                )}
                <Field label={t('cms.look.header.noticeHref')} error={err('header.notice.href')}>
                  {(p) => (
                    <Input
                      {...p}
                      dir="ltr"
                      className="text-end"
                      value={values.header.notice.href}
                      onChange={(e) =>
                        setHeader({ notice: { ...values.header.notice, href: e.target.value } })
                      }
                    />
                  )}
                </Field>
                <p className="flex items-start gap-2 text-[13px] text-muted">
                  <Icon name="menu" size={18} />
                  {t('cms.look.header.menuNote')}
                </p>
              </>
            )}
            {tab === 'footer' && (
              <>
                <Choice
                  label={t('cms.builder.ground')}
                  value={values.footer.ground}
                  options={grounds}
                  onChange={(ground) => setFooter({ ground })}
                />
                <FooterBuilder
                  rows={values.footer.rows}
                  onChange={(rows) => setFooter({ rows })}
                  data={{
                    contact: footer.contact,
                    onContact: footer.setContact,
                    hours: footer.hours,
                    onHours: footer.setHours,
                    site,
                    rss: values.footer.rss,
                    contactError: save.error,
                    hoursError: save.error,
                  }}
                />
                <Switch
                  checked={values.footer.legalLinks}
                  onChange={(legalLinks) => setFooter({ legalLinks })}
                >
                  <span className="font-medium">{t('cms.look.rows.legalLinks')}</span>
                </Switch>
                <Switch checked={values.footer.rss} onChange={(rss) => setFooter({ rss })}>
                  <span className="font-medium">{t('cms.look.footer.rss')}</span>
                </Switch>
                {both(
                  t('cms.look.footer.note'),
                  values.footer.note,
                  (note) => setFooter({ note }),
                  'footer.note',
                )}
              </>
            )}
          </fieldset>
        </section>
        <div
          className={`${seeing ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 bg-sunken p-2 lg:p-4`}
        >
          {sections.data && (
            <StudioFrame
              siteUrl={sections.data.siteUrl}
              locale={locale}
              device={device}
              messages={messages}
            />
          )}
        </div>
      </div>
      <ConfirmDialog
        open={leaving}
        title={t('cms.builder.leave.title')}
        text={t('cms.builder.leave.text')}
        confirm={t('cms.builder.leave.confirm')}
        onConfirm={() => void navigate('/')}
        onClose={() => setLeaving(false)}
      />
    </div>
  );
}
