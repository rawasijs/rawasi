import { useMemo, useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { searchKey } from '@rawasi/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ApiReference, ApiRoute } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { Button, ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CopyField } from '@/components/CopyField';
import { Input } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { errorMessage } from '@/lib/errors';
import { saveFile } from '@/lib/save-file';
import { useKind, type ProgramsKind } from './kinds';

/** The API for the company's own systems: a key, how to send it, and every route it opens. */
export function ApiPage() {
  const { t } = useTranslation();
  const kind = useKind();
  const reference = useQuery({
    queryKey: [...kind.queryKey, 'api'],
    queryFn: kind.api.reference,
    staleTime: Infinity,
  });
  return (
    <>
      <PageHeader
        back={{ to: kind.to, label: t(kind.title) }}
        title={t('connections.api.title')}
        subtitle={t('connections.api.subtitle')}
      />
      {reference.isPending ? (
        <Skeleton rows={6} />
      ) : reference.isError ? (
        <ErrorState error={reference.error} onRetry={() => void reference.refetch()} />
      ) : (
        <>
          <Start kind={kind} url={reference.data.url} />
          <Routes reference={reference.data} />
        </>
      )}
    </>
  );
}

function Start({ kind, url }: { kind: ProgramsKind; url: string }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const file = useMutation({
    mutationFn: kind.api.openApi,
    onSuccess: (document) =>
      saveFile(
        new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' }),
        'openapi.json',
      ),
    onError: (e) => toast(errorMessage(e)),
  });
  return (
    <Card aria-label={t('connections.api.start')}>
      <CardHeader
        title={t('connections.api.start')}
        aside={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon="download"
              busy={file.isPending}
              onClick={() => file.mutate()}
            >
              {t('connections.api.file')}
            </Button>
            {can(`${kind.resource}:create`) && (
              <ButtonLink to={`${kind.to}/new`} icon="key">
                {t('connections.form.add')}
              </ButtonLink>
            )}
          </div>
        }
      />
      <div className="flex flex-col gap-4 px-4 pb-5">
        <p className="text-muted">{t('connections.api.about')}</p>
        <Labelled label={t('connections.api.url')} value={url} />
        <Labelled label={t('connections.api.header')} value="Authorization: Bearer mcp_…" />
        <ul className="flex list-disc flex-col gap-1 ps-5 text-[14px] text-muted">
          {(['secret', 'lists', 'errors', 'logged'] as const).map((k) => (
            <li key={k}>{t(`connections.api.rules.${k}`)}</li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Labelled({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      <CopyField value={value} label={label} />
    </div>
  );
}

/** Every route, under what it is about. The list is this API's own and short: searched here. */
function Routes({ reference }: { reference: ApiReference }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const groups = useMemo(() => {
    const asked = searchKey(search);
    const found = new Map<string, { label: string; routes: ApiRoute[] }>();
    for (const r of reference.routes) {
      const label = r.resource.label[LOCALE];
      if (!searchKey(`${label} ${r.resource.label.en} ${r.title} ${r.path}`).includes(asked))
        continue;
      const group = found.get(r.resource.key) ?? { label, routes: [] };
      group.routes.push(r);
      found.set(r.resource.key, group);
    }
    return [...found];
  }, [reference, search]);
  const origin = new URL(reference.url).origin;
  return (
    <Card className="overflow-hidden" aria-label={t('connections.api.routes')}>
      <CardHeader
        title={t('connections.api.routes')}
        aside={
          <div className="w-full sm:w-[320px]">
            <Input
              type="search"
              aria-label={t('connections.api.search')}
              placeholder={t('connections.api.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      />
      {groups.length === 0 && <EmptyState icon="search">{t('connections.api.noMatch')}</EmptyState>}
      {groups.map(([key, group]) => (
        <section key={key} className="border-t border-line-soft">
          <h3 className="bg-sunken px-4 py-2 text-[14px] font-semibold">{group.label}</h3>
          <ul className="divide-y divide-line-soft">
            {group.routes.map((r) => (
              <li key={`${r.method} ${r.path}`}>
                <Route route={r} origin={origin} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Card>
  );
}

function Route({ route: r, origin }: { route: ApiRoute; origin: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 hover:bg-brand-wash">
        <span dir="ltr" className="flex min-w-0 items-center gap-2 font-mono text-[13px]">
          <Chip tone={r.method === 'GET' ? 'brand' : r.method === 'DELETE' ? 'danger' : 'amber'}>
            {r.method}
          </Chip>
          <span className="min-w-0 break-all">{r.path.replace('/api/v1', '')}</span>
        </span>
        <bdi dir="ltr" className="text-end text-[13.5px] text-muted">
          {r.title}
        </bdi>
      </summary>
      {open && (
        <div className="flex flex-col gap-3 px-4 pt-1 pb-4">
          <CopyField value={example(r, origin)} label={t('connections.api.example')} />
          <p className="text-[13.5px] text-muted">
            {t('connections.api.needs')}{' '}
            <bdi dir="ltr" className="font-mono text-[13px]">
              {r.permissions.join(', ')}
            </bdi>
          </p>
          {r.fields.length > 0 && (
            <ul dir="ltr" className="flex flex-col gap-1.5 text-left text-[13px]">
              {r.fields.map((f) => (
                <li key={`${f.in} ${f.name}`} className="flex flex-wrap items-baseline gap-x-2">
                  <code className="font-mono font-semibold">{f.name}</code>
                  <span className="break-all text-muted">
                    {f.in} · {f.type}
                  </span>
                  {f.required && (
                    <span className="text-amber">{t('connections.api.required')}</span>
                  )}
                  {f.description && <span className="text-muted">{f.description}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </details>
  );
}

/** The call as a developer would try it, with what must be sent. */
function example(r: ApiRoute, origin: string): string {
  const needed = (where: string) => r.fields.filter((f) => f.in === where && f.required);
  const query = needed('query')
    .map((f) => `${f.name}=…`)
    .join('&');
  const address = `${origin}${r.path}${query && `?${query}`}`;
  return [
    `curl ${r.method === 'GET' ? '' : `-X ${r.method} `}"${address}"`,
    `  -H "Authorization: Bearer mcp_…"`,
    ...(r.fields.some((f) => f.in === 'body')
      ? [
          `  -H "Content-Type: application/json"`,
          `  -d '${JSON.stringify(Object.fromEntries(needed('body').map((f) => [f.name, '…'])))}'`,
        ]
      : []),
  ].join(' \\\n');
}
