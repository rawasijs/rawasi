import { slugify } from '@rawasi/cms';
import { useQuery } from '@tanstack/react-query';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import type { CreateMarketingPage, MarketingTemplate } from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { PageHeader } from '@/components/Layout';
import { useWayBack, type FromPage } from '@/components/records/address';
import { ChoiceField, TextField } from '@/components/records/fields';
import { AsideCard, FormSection, RecordPage } from '@/components/records/RecordPage';
import { useRecord, type Checked } from '@/components/records/useRecord';
import { ErrorState, Skeleton } from '@/components/States';
import { CampaignField } from '../CampaignField';
import { ON_THE_SITE, PAGES, PAGES_KEY } from './kind';
import { Sketch } from './Sketch';

const FRAMES = ['minimal', 'site', 'none'] as const;

interface Values {
  title: string;
  campaign: string;
  audience: string;
  slug: string;
  locale: string;
  frame: (typeof FRAMES)[number];
}
const start = (): Values => ({
  title: '',
  campaign: '',
  audience: '',
  slug: '',
  locale: 'ar',
  frame: 'minimal',
});

type Body = Omit<CreateMarketingPage, 'template'>;
function check(v: Values): Checked<Values, Body> {
  const title = v.title.trim();
  if (title.length < 2) return { body: null, errors: { title: 'common.required' } };
  return {
    body: {
      title,
      locale: v.locale as Body['locale'],
      frame: v.frame,
      campaign: v.campaign || null,
      // Left empty: the template's audience, and an address made of the title.
      audience: v.audience.trim() || undefined,
      slug: v.slug.trim() || undefined,
    },
    errors: {},
  };
}

/** A campaign's page started from a template: which one, then whom it is for and what it says. */
export function NewCampaignPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: unknown };
  // The template is in the address: the browser's own back leads to the others.
  const [params] = useSearchParams();
  const back = useWayBack({ to: PAGES, label: t('marketing.pages.title') });
  const templates = useQuery({
    queryKey: [...keys.marketing, 'templates'],
    queryFn: () => api.marketing.pages.templates(),
    staleTime: Infinity,
  });
  const chosen = templates.data?.find((x) => x.key === params.get('template'));
  // Held here, so that looking at another template keeps what was typed.
  const form = useRecord({
    row: undefined,
    start,
    check,
    create: (body: Body) =>
      api.marketing.pages.create({
        ...body,
        template: chosen!.key as CreateMarketingPage['template'],
      }),
    queryKey: PAGES_KEY,
    also: ON_THE_SITE,
    // Written already: the builder opens on it, to be read, changed and published.
    onSaved: (page) => {
      const toIt: FromPage = { back: { to: `${PAGES}/${page.id}`, label: page.title } };
      void navigate(`/cms/pages/${page.id}`, { replace: true, state: toIt });
    },
  });
  if (chosen || !can('cms-pages:create'))
    return (
      <RecordPage
        resource="cms-pages"
        queryKey={PAGES_KEY}
        row={undefined}
        form={form}
        back={back}
        title={t('marketing.pages.add')}
        submit={t('marketing.pages.new.create')}
        aside={chosen && <Chosen template={chosen} state={state} />}
      >
        <FormSection title={t('records.details')}>
          <TextField
            form={form}
            name="title"
            wide
            label={t('marketing.pages.new.name')}
            hint={t('marketing.pages.new.nameHint')}
            placeholder={t('marketing.pages.new.nameExample')}
            maxLength={160}
          />
          <CampaignField
            value={form.values.campaign}
            onChange={(name) => form.set('campaign', name)}
            hint={t('marketing.pages.campaignHint')}
            error={form.error('campaign')}
          />
          <TextField
            form={form}
            name="audience"
            label={t('marketing.pages.audience')}
            hint={t('marketing.pages.audienceHint')}
            placeholder={chosen?.audience}
            maxLength={200}
          />
          <TextField
            form={form}
            name="slug"
            label={t('cms.editor.slug')}
            hint={t('marketing.pages.new.slugHint')}
            placeholder={slugify(form.values.title) || undefined}
            dir="auto"
          />
          <ChoiceField
            form={form}
            name="locale"
            label={t('cms.language')}
            options={SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) }))}
          />
          <Frames value={form.values.frame} onChange={(frame) => form.set('frame', frame)} />
        </FormSection>
      </RecordPage>
    );
  return (
    <>
      <PageHeader
        back={back}
        title={t('marketing.pages.add')}
        subtitle={t('marketing.pages.new.pick')}
      />
      {templates.isPending ? (
        <Skeleton rows={6} />
      ) : templates.isError ? (
        <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {templates.data.map((x) => (
            <li key={x.key}>
              <Link
                to={{ search: `?template=${x.key}` }}
                state={state}
                className="flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-3 text-ink no-underline transition-colors hover:border-brand hover:bg-brand-wash"
              >
                <Sketch sections={x.sections} />
                <span className="flex flex-col gap-0.5 px-1 pb-1">
                  <span className="font-display text-[16px] font-semibold">{x.name}</span>
                  <span className="text-[13.5px] leading-relaxed text-muted">{x.purpose}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Chosen({ template, state }: { template: MarketingTemplate; state: unknown }) {
  const { t } = useTranslation();
  return (
    <AsideCard title={template.name}>
      <Sketch sections={template.sections} />
      <p className="text-[13.5px] leading-relaxed text-muted">{template.purpose}</p>
      <ButtonLink to={{ search: '' }} state={state} variant="secondary" icon="swap">
        {t('marketing.pages.new.other')}
      </ButtonLink>
    </AsideCard>
  );
}

/** What stands around the page: an advert's says one thing, with little to lead away from it. */
function Frames({
  value,
  onChange,
}: {
  value: Values['frame'];
  onChange: (frame: Values['frame']) => void;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="col-span-full flex min-w-0 flex-col">
      <legend className="mb-1.5 text-[13px] font-medium text-ink-2">{t('cms.pages.frame')}</legend>
      <div className="grid gap-2.5 @2xl:grid-cols-3">
        {FRAMES.map((frame) => (
          <label
            key={frame}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 has-disabled:cursor-default has-focus-visible:outline-2 has-focus-visible:outline-brand ${value === frame ? 'border-brand bg-brand-wash' : 'border-line hover:border-line-strong'}`}
          >
            <input
              type="radio"
              name="frame"
              className="mt-1 size-4 shrink-0 accent-brand"
              checked={value === frame}
              onChange={() => onChange(frame)}
            />
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{t(`cms.pages.frames.${frame}.name`)}</span>
              <span className="text-[13px] leading-relaxed text-muted">
                {t(`cms.pages.frames.${frame}.about`)}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
