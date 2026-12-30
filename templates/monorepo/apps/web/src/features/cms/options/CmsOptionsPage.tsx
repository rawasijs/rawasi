import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CmsOptions } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon, type IconName } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { ErrorState, Skeleton } from '@/components/States';
import { RowSwitch, Switch } from '@/components/Switch';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { fieldError } from '@/lib/errors';
import { sameData } from '@/lib/same';
import { PickField } from '../components/PickField';
import { WordsFields } from '../components/WordsFields';
import {
  bodyOf,
  CLOSED,
  mergeOptions,
  READY_PAGES,
  valuesOf,
  WHATSAPP_LABEL,
  type OptionValues,
} from './values';

/** The site besides its content: its ready pages and their words, the WhatsApp button, the closed sign. */
export function CmsOptionsPage() {
  // Read once: a background refetch must never replace what is being typed.
  const q = useQuery({
    queryKey: keys.cms.options,
    queryFn: api.cms.options.get,
    refetchOnWindowFocus: false,
  });
  if (q.isPending) return <Skeleton rows={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <OptionsForm initial={q.data} />;
}

interface PartProps {
  values: OptionValues;
  set: (patch: Partial<OptionValues>) => void;
  error: (path: string) => string | undefined;
}

function OptionsForm({ initial }: { initial: CmsOptions }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [first, setFirst] = useState(() => valuesOf(initial));
  const [values, setValues] = useState(first);
  const save = useMutation({
    mutationFn: async (typed: OptionValues) =>
      api.cms.options.save(mergeOptions(await api.cms.options.get(), first, typed)),
    onSuccess: (saved, typed) => {
      const now = valuesOf(saved);
      setFirst(now);
      // What was typed while the save was on its way stays, to be saved next.
      setValues((v) => (v === typed ? now : v));
      client.setQueryData(keys.cms.options, saved);
      // A page closed or opened: what links to it leads nowhere, or somewhere again.
      void client.invalidateQueries({ queryKey: keys.cms.links });
      // What a form is shown by.
      void client.invalidateQueries({ queryKey: keys.cms.forms });
      toast(t('cms.options.saved'));
    },
  });
  const editable = can('cms-options:update');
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
        title={t('cms.options.title')}
        subtitle={t('cms.options.subtitle')}
      />
      <fieldset
        disabled={!editable}
        className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
      >
        <legend className="sr-only">{t('cms.options.title')}</legend>
        <ReadyPages {...part} />
        <div className="flex min-w-0 flex-col gap-5">
          <WhatsappButton {...part} />
          <ClosedSign {...part} />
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

const PAGE_ICONS: Record<keyof typeof READY_PAGES, IconName> = {
  blog: 'post',
  contact: 'mail',
  search: 'search',
};

/** The pages the site makes from what it has: open or closed, and what each says at its top. */
function ReadyPages({ values, set, error }: PartProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const site = useSiteDetails();
  return (
    <Card aria-labelledby="ready-pages">
      <CardHeader id="ready-pages" title={t('cms.options.pages.title')} />
      <p className="-mt-2 px-4 pb-3 text-[13.5px] text-muted">{t('cms.options.pages.hint')}</p>
      <ul>
        {values.pages.map((page, i) => {
          const { title, intro, path } = READY_PAGES[page.key];
          const name = page.title.ar.trim() || title.ar;
          const wrong =
            ['title.ar', 'title.en', 'intro.ar', 'intro.en'].some((x) =>
              error(`pages.${i}.${x}`),
            ) ||
            (page.key === 'contact' && Boolean(error('contact.formId')));
          const shown = open === page.key || wrong;
          const change = (patch: Partial<typeof page>) =>
            set({ pages: values.pages.map((p) => (p === page ? { ...p, ...patch } : p)) });
          return (
            <li key={page.key} className="border-t border-line-soft">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <Icon
                  name={PAGE_ICONS[page.key]}
                  size={20}
                  className={page.enabled ? 'text-brand' : 'text-faint'}
                />
                <span className="flex min-w-0 flex-1 flex-col leading-snug">
                  <span className={`font-semibold ${page.enabled ? '' : 'text-faint'}`}>
                    {name}
                  </span>
                  <bdi dir="ltr" className="self-start text-[12.5px] text-faint">
                    {path}
                  </bdi>
                </span>
                {page.enabled && site?.siteUrl && (
                  <a
                    href={new URL(path, site.siteUrl).href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t('cms.options.pages.onSite', { name })}
                    title={t('cms.options.pages.onSite', { name })}
                    className="inline-flex size-11 items-center justify-center rounded-[10px] text-ink-2 hover:bg-sunken"
                  >
                    <Icon name="external" size={18} />
                  </a>
                )}
                <Button
                  variant="ghost"
                  icon="edit"
                  aria-expanded={shown}
                  onClick={() => setOpen(shown ? null : page.key)}
                >
                  <span className="max-sm:sr-only">{t('cms.options.pages.words')}</span>
                </Button>
                <RowSwitch
                  checked={page.enabled}
                  label={t('cms.options.pages.enabled', { name })}
                  onChange={(enabled) => change({ enabled })}
                />
              </div>
              {shown && (
                <div className="flex flex-col gap-3.5 bg-ground px-4 py-4">
                  <WordsFields
                    label={t('cms.options.pages.name')}
                    value={page.title}
                    usual={title}
                    onChange={(words) => change({ title: words })}
                    error={(l) => error(`pages.${i}.title.${l}`)}
                  />
                  {intro && (
                    <WordsFields
                      label={t('cms.options.pages.intro')}
                      hint={t('cms.options.usual')}
                      rows={2}
                      value={page.intro}
                      usual={intro}
                      onChange={(words) => change({ intro: words })}
                      error={(l) => error(`pages.${i}.intro.${l}`)}
                    />
                  )}
                  {page.key === 'contact' && (
                    <PickField
                      from="forms"
                      label={t('cms.options.pages.form')}
                      hint={t('cms.options.pages.formHint')}
                      none={t('cms.sections.none.form')}
                      value={values.contactForm}
                      error={error('contact.formId')}
                      onChange={(contactForm) => set({ contactForm })}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** The button under every page that opens a chat with the site's number. */
function WhatsappButton({ values, set, error }: PartProps) {
  const { t } = useTranslation();
  const site = useSiteDetails();
  const { whatsapp } = values.buttons;
  const change = (patch: Partial<typeof whatsapp>) =>
    set({ buttons: { ...values.buttons, whatsapp: { ...whatsapp, ...patch } } });
  return (
    <Card aria-labelledby="whatsapp-button" className="flex flex-col gap-3.5 pb-4">
      <CardHeader id="whatsapp-button" title={t('cms.options.whatsapp.title')} />
      <div className="-mt-2 flex flex-col gap-3.5 px-4">
        <Switch checked={whatsapp.enabled} onChange={(enabled) => change({ enabled })}>
          <span className="font-medium">{t('cms.options.whatsapp.on')}</span>
        </Switch>
        {site && (
          <p className={`text-[13.5px] ${site.whatsapp ? 'text-muted' : 'text-amber'}`}>
            {site.whatsapp ? (
              <>
                {t('cms.options.whatsapp.number')} <bdi dir="ltr">{site.whatsapp}</bdi>
              </>
            ) : (
              t('cms.options.whatsapp.noNumber')
            )}{' '}
            <Link to="/cms/settings" className="font-semibold text-brand">
              {t(site.whatsapp ? 'cms.options.whatsapp.change' : 'cms.options.whatsapp.add')}
            </Link>
          </p>
        )}
        {whatsapp.enabled && (
          <>
            <WordsFields
              label={t('cms.options.whatsapp.label')}
              value={whatsapp.label}
              usual={WHATSAPP_LABEL}
              onChange={(label) => change({ label })}
              error={(l) => error(`buttons.whatsapp.label.${l}`)}
            />
            <WordsFields
              label={t('cms.links.message')}
              hint={t('cms.links.messageHint')}
              rows={2}
              value={whatsapp.message}
              onChange={(message) => change({ message })}
              error={(l) => error(`buttons.whatsapp.message.${l}`)}
            />
          </>
        )}
      </div>
    </Card>
  );
}

/** The site closed for a while: visitors read this instead of it, and how to reach the site's people. */
function ClosedSign({ values, set, error }: PartProps) {
  const { t } = useTranslation();
  const { closed } = values;
  const change = (patch: Partial<typeof closed>) => set({ closed: { ...closed, ...patch } });
  return (
    <Card aria-labelledby="closed-sign" className="flex flex-col gap-3.5 pb-4">
      <CardHeader
        id="closed-sign"
        title={t('cms.options.closed.title')}
        aside={closed.enabled && <Chip tone="amber">{t('cms.options.closed.now')}</Chip>}
      />
      <div className="-mt-2 flex flex-col gap-3.5 px-4">
        <Switch checked={closed.enabled} onChange={(enabled) => change({ enabled })}>
          <span className="flex flex-col py-1">
            <span className="font-medium">{t('cms.options.closed.on')}</span>
            <span className="text-[13px] text-muted">{t('cms.options.closed.hint')}</span>
          </span>
        </Switch>
        {closed.enabled && (
          <>
            <WordsFields
              label={t('cms.options.pages.name')}
              value={closed.title}
              usual={CLOSED.title}
              onChange={(title) => change({ title })}
              error={(l) => error(`closed.title.${l}`)}
            />
            <WordsFields
              label={t('cms.options.closed.text')}
              hint={t('cms.options.usual')}
              rows={3}
              value={closed.text}
              usual={CLOSED.text}
              onChange={(text) => change({ text })}
              error={(l) => error(`closed.text.${l}`)}
            />
          </>
        )}
      </div>
    </Card>
  );
}

/** Where the site is, and the number its button opens; undefined while it is asked. */
function useSiteDetails() {
  const { can } = useCan();
  return useQuery({
    queryKey: keys.cms.settings,
    queryFn: api.cms.settings.get,
    enabled: can('cms-settings:view'),
  }).data;
}
