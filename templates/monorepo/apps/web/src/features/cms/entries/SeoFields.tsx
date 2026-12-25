import { useState } from 'react';
import { pageTitle, SEO_LENGTHS, seoLevel, type SectionCatalog } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import { Field, Input, Textarea } from '@/components/Field';
import { Switch } from '@/components/Switch';
import { fieldError } from '@/lib/errors';
import { SeoChecks } from '../components/SeoChecks';
import { Card } from '@/components/Layout';
import { Segments } from '../components/Choice';
import { ImageField } from '../components/MediaPicker';
import { SeoGauge } from '../components/SeoScore';
import { legible } from '../links/words';
import { useSite } from '../useSite';
import { seoOf } from './seo';
import type { EntryState } from './useEntry';

/** How much of what search shows is used, and whether it is too short or too long. */
function Length({ text, of }: { text: string; of: { min: number; max: number } }) {
  const n = text.trim().length;
  const fits = n >= of.min && n <= of.max;
  return (
    <span aria-hidden="true" className="flex items-center gap-2">
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-sunken">
        <span
          className={`block h-full rounded-full ${fits ? 'bg-brand' : 'bg-amber'}`}
          style={{ width: `${Math.min(100, (n / of.max) * 100)}%` }}
        />
      </span>
      <span className="num text-[12.5px] text-faint">
        {n}/{of.max}
      </span>
    </span>
  );
}

/** How Google shows the entry, and a WhatsApp message with its link. */
function Previews({
  title,
  description,
  url,
  picture,
  cover,
}: {
  title: string;
  description: string;
  url: string;
  picture: { url: string } | null | undefined;
  cover: boolean;
}) {
  const { t } = useTranslation();
  const [where, setWhere] = useState<'google' | 'whatsapp'>('google');
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-[16px] font-semibold">{t('cms.seo.looks')}</h3>
        <Segments
          label={t('cms.seo.looks')}
          value={where}
          onChange={setWhere}
          options={[
            { value: 'google', label: t('cms.seo.googleShort') },
            { value: 'whatsapp', label: t('cms.seo.whatsappShort') },
          ]}
        />
      </div>
      {where === 'google' ? (
        <div className="flex flex-col gap-1 rounded-[12px] border border-line bg-white p-4 font-[Arial,'IBM_Plex_Sans_Arabic',sans-serif] text-[#202124]">
          <span dir="ltr" className="truncate text-end text-[13px] text-[#4d5156]">
            {url}
          </span>
          <span className="line-clamp-2 text-[19px] leading-snug text-[#1a0dab]">
            {title || '…'}
          </span>
          <span className="line-clamp-2 text-[14px] leading-relaxed text-[#474b50]">
            {description || '…'}
          </span>
        </div>
      ) : (
        <div className="rounded-[12px] bg-[#e6ddd4] p-4 text-[#111b21]">
          <div className="max-w-[330px] rounded-[10px] bg-[#d9fdd3] p-1.5">
            <div className="overflow-hidden rounded-lg bg-[#cfeecb]">
              {picture && (
                <img
                  src={picture.url}
                  alt=""
                  className={`aspect-[1.91] w-full ${cover ? 'object-cover' : 'bg-white object-contain p-6'}`}
                />
              )}
              <div className="flex flex-col px-2.5 py-2">
                <span className="line-clamp-2 leading-snug font-semibold">{title || '…'}</span>
                <span className="line-clamp-2 text-[13px] text-[#4a5b52]">{description}</span>
              </div>
            </div>
            <span
              dir="ltr"
              className="block truncate px-2 pt-1.5 text-end text-[14px] text-[#02696b]"
            >
              {url}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * An entry in search: how ready it is and what it lacks, how Google and a WhatsApp message will
 * show it, and what to write for them. Everything changes as it is typed. As wide as what it stands
 * in: stacked in the page builder's side, what to write beside how it looks under a post; on the
 * search page (`wide`), a page of its own with the cover and the address.
 */
export function SeoFields({
  state,
  catalog,
  wide = false,
}: {
  state: EntryState;
  catalog?: SectionCatalog;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const { draft, entry, set, save, media } = state;
  const site = useSite(draft.locale).data;
  const translated = Boolean(draft.translationOf) || (entry?.translations.length ?? 0) > 0;
  const { checks, score, description } = seoOf(draft, site, media, translated, catalog);
  const title = pageTitle(
    draft.seoTitle.trim() || draft.title.trim(),
    site?.name ?? '',
    site?.seo.titlePattern,
  );
  const url = entry ? legible(entry.url) : '';
  const report = (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <SeoGauge score={score} size={wide ? 104 : 64} />
        <div className="flex min-w-0 flex-col">
          <span className="font-display text-[18px] font-semibold">
            {t(`cms.seo.levels.${seoLevel(score)}`)}
          </span>
          <span className="text-[13px] text-muted">{t('cms.seo.scoreHint')}</span>
        </div>
      </div>
      <SeoChecks checks={checks} columns={!wide} />
    </section>
  );
  const previews = (
    <Previews
      title={title}
      description={description}
      url={url}
      picture={draft.cover ?? site?.logo}
      cover={Boolean(draft.cover)}
    />
  );
  const fields = (
    <div className="flex flex-col gap-4">
      <Field
        label={t('cms.editor.seoTitle')}
        hint={t('cms.editor.seoHint')}
        error={fieldError(save.error, 'seoTitle')}
      >
        {(p) => (
          <>
            <Input
              {...p}
              value={draft.seoTitle}
              placeholder={draft.title}
              onChange={(e) => set({ seoTitle: e.target.value })}
            />
            <Length text={title} of={SEO_LENGTHS.title} />
          </>
        )}
      </Field>
      <Field
        label={t('cms.editor.seoDescription')}
        error={fieldError(save.error, 'seoDescription')}
      >
        {(p) => (
          <>
            <Textarea
              {...p}
              rows={wide ? 4 : 3}
              value={draft.seoDescription}
              placeholder={draft.seoDescription ? undefined : description}
              onChange={(e) => set({ seoDescription: e.target.value })}
            />
            <Length text={draft.seoDescription} of={SEO_LENGTHS.description} />
          </>
        )}
      </Field>
      {wide && (
        <>
          <ImageField
            label={t('cms.editor.cover')}
            hint={t('cms.editor.coverHint')}
            value={draft.cover}
            onChange={(cover) => set({ cover })}
            error={fieldError(save.error, 'coverId')}
          />
          <Field
            label={t('cms.editor.slug')}
            hint={t('cms.seo.slugHint')}
            error={fieldError(save.error, 'slug')}
          >
            {(p) => (
              <Input
                {...p}
                dir="auto"
                value={draft.slug}
                onChange={(e) => set({ slug: e.target.value })}
              />
            )}
          </Field>
        </>
      )}
      <Switch checked={!draft.noindex} onChange={(on) => set({ noindex: !on })}>
        <span className="flex flex-col">
          <span className="font-medium">{t('cms.seo.index')}</span>
          <span className="text-[12.5px] text-faint">{t('cms.seo.indexHint')}</span>
        </span>
      </Switch>
    </div>
  );
  if (!wide)
    return (
      <div className="@container">
        <div className="grid items-start gap-5 @2xl:grid-cols-2 @2xl:gap-6">
          <div className="@2xl:col-span-2">{report}</div>
          {previews}
          {fields}
        </div>
      </div>
    );
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex min-w-0 flex-col gap-5">
        <Card className="p-5">{fields}</Card>
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <Card className="p-5">{report}</Card>
        <Card className="p-5">{previews}</Card>
      </div>
    </div>
  );
}
