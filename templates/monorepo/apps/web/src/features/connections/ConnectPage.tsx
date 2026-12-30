import { useState, type ReactNode } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, ButtonLink } from '@/components/Button';
import { CopyField } from '@/components/CopyField';
import { Field, Input } from '@/components/Field';
import { FilterTabs } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { fieldError } from '@/lib/errors';
import { useKind, type ProgramsKind } from './kinds';
import { useConnectInfo } from './useConnectInfo';

const TOOLS = [
  'claude',
  'chatgpt',
  'gemini',
  'geminiEnterprise',
  'claudeCode',
  'cursor',
  'vscode',
  'other',
] as const;
type Tool = (typeof TOOLS)[number];
/** Their own names, the same in every language. */
const NAMES: Record<Exclude<Tool, 'other'>, string> = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini CLI',
  geminiEnterprise: 'Gemini Enterprise',
  claudeCode: 'Claude Code',
  cursor: 'Cursor',
  vscode: 'VS Code',
};

const isLocal = (url: string) => /^http:\/\/(localhost|127\.|\[::1\])/.test(url);

/** How to connect each program, in the words of its own screens, with what to paste ready to copy. */
export function ConnectPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const kind = useKind();
  const info = useConnectInfo(kind);
  const [tool, setTool] = useState<Tool>('claude');
  const header = (
    <PageHeader
      back={{ to: kind.to, label: t(kind.title) }}
      title={t('connections.connect.title')}
      subtitle={t('connections.connect.subtitle')}
    />
  );
  if (!can(`${kind.resource}:create`))
    return (
      <>
        {header}
        <Card>
          <EmptyState icon="lock">{t('errors.FORBIDDEN')}</EmptyState>
        </Card>
      </>
    );
  return (
    <>
      {header}
      <Card className="flex flex-col gap-4 p-4 sm:p-5" aria-label={t('connections.connect.title')}>
        {info.isPending ? (
          <Skeleton rows={5} />
        ) : info.isError ? (
          <ErrorState error={info.error} onRetry={() => void info.refetch()} />
        ) : (
          <>
            <Labelled label={t('connections.connect.url')} value={info.data.url} />
            {isLocal(info.data.url) && (
              <p className="rounded-[10px] bg-amber-soft px-3 py-2.5 text-[13.5px] text-amber">
                {t('connections.connect.local')}
              </p>
            )}
            <FilterTabs
              label={t('connections.connect.choose')}
              value={tool}
              options={TOOLS.map((x) => ({
                value: x,
                label: x === 'other' ? t('connections.connect.other') : NAMES[x],
              }))}
              onChange={setTool}
            />
            <Steps tool={tool} url={info.data.url} server={info.data.name} />
            {tool === 'geminiEnterprise' ? (
              <NewClient kind={kind} />
            ) : tool === 'other' ? (
              <ButtonLink to={`${kind.to}/new`} variant="outline" icon="key" className="self-start">
                {t('connections.form.add')}
              </ButtonLink>
            ) : (
              <p className="text-[13.5px] text-muted">{t('connections.connect.after')}</p>
            )}
          </>
        )}
      </Card>
    </>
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

function Steps({ tool, url, server }: { tool: Tool; url: string; server: string }) {
  const { t } = useTranslation();
  /** What is pasted at each step, where one has something. */
  const pastes: Partial<Record<Tool, (string | undefined)[]>> = {
    gemini: [
      `gemini mcp add --scope user --transport http ${server} ${url}`,
      `/mcp auth ${server}`,
    ],
    claudeCode: [`claude mcp add --scope user --transport http ${server} ${url}`, '/mcp'],
    cursor: [JSON.stringify({ mcpServers: { [server]: { url } } }, null, 2), undefined],
    vscode: [`code --add-mcp '${JSON.stringify({ name: server, type: 'http', url })}'`, undefined],
    other: [undefined, 'Authorization: Bearer mcp_…'],
  };
  const words = tool === 'other' ? 'otherSteps' : tool;
  const texts =
    words === 'claude' || words === 'chatgpt' || words === 'geminiEnterprise'
      ? ([1, 2, 3] as const).map((n) => t(`connections.connect.${words}.step${n}`))
      : ([1, 2] as const).map((n) => t(`connections.connect.${words}.step${n}`));
  return (
    <ol className="flex flex-col gap-3">
      {texts.map((text, i) => {
        const paste = pastes[tool]?.[i];
        return (
          <Step key={text} n={i + 1} text={text}>
            {paste && <CopyField value={paste} label={t('connections.connect.paste')} />}
          </Step>
        );
      })}
    </ol>
  );
}

function Step({ n, text, children }: { n: number; text: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
        <p>{text}</p>
        {children}
      </div>
    </li>
  );
}

/** Where Gemini Enterprise sends the person back to, by Google's own page. */
const GEMINI_REDIRECT = 'https://vertexaisearch.cloud.google.com/oauth-redirect';

/** A client id and secret, for a service whose administrator types them in (Gemini Enterprise). */
function NewClient({ kind }: { kind: ProgramsKind }) {
  const { t } = useTranslation();
  const [name, setName] = useState('Gemini Enterprise');
  const [redirectUri, setRedirect] = useState(GEMINI_REDIRECT);
  const make = useMutation({
    mutationFn: () => kind.api.createClient({ name: name.trim(), redirectUri: redirectUri.trim() }),
  });
  const made = make.data;
  if (made)
    return (
      <section aria-label={t('connections.client.title')} className="flex flex-col gap-3.5">
        <p className="font-semibold">{t('connections.client.once')}</p>
        <Labelled label={t('connections.client.id')} value={made.clientId} />
        <Labelled label={t('connections.client.secret')} value={made.clientSecret} />
        <Labelled label={t('connections.client.authorize')} value={made.authorizationUrl} />
        <Labelled label={t('connections.client.token')} value={made.tokenUrl} />
        <Labelled label={t('connections.client.scope')} value={made.scope} />
      </section>
    );
  return (
    <form
      noValidate
      aria-label={t('connections.client.title')}
      className="flex max-w-[620px] flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        make.mutate();
      }}
    >
      <Field label={t('connections.client.name')} error={fieldError(make.error, 'name')}>
        {(p) => (
          <Input {...p} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      <Field
        label={t('connections.client.redirect')}
        hint={t('connections.client.redirectHint')}
        error={fieldError(make.error, 'redirectUri')}
      >
        {(p) => (
          <Input
            {...p}
            dir="ltr"
            type="url"
            value={redirectUri}
            onChange={(e) => setRedirect(e.target.value)}
          />
        )}
      </Field>
      <FormError error={make.error} />
      <Button
        type="submit"
        icon="key"
        className="self-start"
        busy={make.isPending}
        disabled={name.trim().length < 2 || !redirectUri.trim()}
      >
        {t('connections.client.make')}
      </Button>
    </form>
  );
}
