import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import type { ArticleDetail } from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { Field, Textarea } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { Segments } from '@/features/cms/components/Choice';
import { ArticleStateChip, WHILE_WRITING_MS } from './ArticleList';
import { ArticlePreview } from './ArticlePreview';
import { useOrigin } from './useOrigin';

/** An article whole, with what its checks found: publish it, edit it, have it rewritten, or no. */
export function ArticlePage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: [...keys.articles, 'one', id],
    queryFn: () => api.articles.get(id),
    refetchInterval: ({ state }) => (state.data?.state === 'writing' ? WHILE_WRITING_MS : false),
  });
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  const back = { to: '/cms/articles', label: t('articles.one.back') };
  const a = q.data;
  if (!a)
    return (
      <>
        <PageHeader back={back} title={t('articles.title')} />
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <Skeleton rows={6} />
        )}
      </>
    );
  return (
    <>
      <PageHeader
        back={back}
        title={<span dir="auto">{a.title ?? t('articles.list.untitled')}</span>}
        subtitle={<Where article={a} />}
      />
      <Card as="div" className="p-4 sm:p-6">
        <div className="mx-auto flex max-w-[720px] flex-col gap-4">
          <Body article={a} />
        </div>
      </Card>
      {a.state !== 'writing' && (
        // In reach however long the article is.
        <div
          role="group"
          aria-label={t('articles.one.decide')}
          className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-line-strong bg-surface p-3 shadow-xl"
        >
          <Decide
            article={a}
            noting={noting}
            setNoting={setNoting}
            note={note}
            setNote={setNote}
            onDone={() => void navigate('/cms/articles')}
          />
        </div>
      )}
    </>
  );
}

function Where({ article: a }: { article: ArticleDetail }) {
  const origin = useOrigin(a);
  return (
    <span className="mt-1 flex flex-wrap items-center gap-2">
      <ArticleStateChip state={a.state} />
      <span>{[origin, ago(a.askedAt)].filter(Boolean).join(' · ')}</span>
    </span>
  );
}

function Body({ article: a }: { article: ArticleDetail }) {
  const { t } = useTranslation();
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const post = a.translation && a.translation.locale === language ? a.translation : a.post;
  return (
    <>
      {a.state === 'writing' && (
        <p role="status" className="rounded-2xl bg-sunken px-4 py-3">
          {t('articles.one.writing')}
        </p>
      )}
      {a.problem && (
        <div className="rounded-2xl bg-danger-soft px-4 py-3 text-danger">
          <p className="font-semibold">
            {t(a.post ? 'articles.problems.again' : 'articles.problems.title')}
          </p>
          <p>{t(`articles.problems.${a.problem}`)}</p>
        </div>
      )}
      {a.state === 'waiting' && a.issues.length > 0 && (
        <section
          aria-label={t('articles.issues.title')}
          className="rounded-2xl bg-amber-soft px-4 py-3 text-amber"
        >
          <h3 className="flex items-center gap-2 font-semibold">
            <Icon name="alert" size={18} />
            {t('articles.issues.title')}
          </h3>
          <ul className="mt-1 list-disc ps-6">
            {a.issues.map((i) => (
              <li key={`${i.code}-${i.locale}`}>
                {t(`articles.issues.codes.${i.code}`, { detail: isolated(i.detail) })}
                {i.locale === 'en' && a.translation && ` ${t('articles.issues.english')}`}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(a.sourceUrl ?? a.note) && (
        <div className="flex flex-col gap-1 text-[13.5px] text-muted">
          {a.sourceUrl && (
            <p className="flex min-w-0 gap-1.5">
              {t('articles.one.source')}
              <a
                href={a.sourceUrl}
                target="_blank"
                rel="noreferrer"
                dir="ltr"
                className="min-w-0 truncate text-brand"
              >
                {a.sourceUrl}
              </a>
            </p>
          )}
          {a.note && <p>{t('articles.one.note', { note: a.note })}</p>}
        </div>
      )}
      {a.translation && (
        <Segments
          label={t('articles.one.language')}
          value={language}
          options={(['ar', 'en'] as const).map((l) => ({ value: l, label: t(`cms.locales.${l}`) }))}
          onChange={setLanguage}
          wide
        />
      )}
      {post ? (
        <>
          {!post.cover && <p className="text-[13px] text-faint">{t('articles.one.noCover')}</p>}
          <ArticlePreview post={post} />
          <section
            aria-label={t('articles.one.search')}
            className="flex flex-col gap-0.5 rounded-2xl border border-line px-4 py-3"
          >
            <h3 className="text-[13px] font-medium text-faint">{t('articles.one.search')}</h3>
            <p dir="auto" className="font-semibold text-brand">
              {post.seoTitle ?? post.title}
            </p>
            <p dir="auto" className="text-[13.5px] text-muted">
              {post.seoDescription ?? post.summary}
            </p>
          </section>
        </>
      ) : (
        a.state === 'rejected' && <p className="text-muted">{t('articles.one.gone')}</p>
      )}
    </>
  );
}

function Decide({
  article: a,
  noting,
  setNoting,
  note,
  setNote,
  onDone,
}: {
  article: ArticleDetail;
  noting: boolean;
  setNoting: (on: boolean) => void;
  note: string;
  setNote: (note: string) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const done = (words: string) => {
    void client.invalidateQueries({ queryKey: keys.articles });
    void client.invalidateQueries({ queryKey: keys.cms.posts });
    toast(words);
    onDone();
  };
  const publish = useMutation({
    mutationFn: () => api.articles.publish(a.id),
    onSuccess: () => done(t('articles.one.published')),
  });
  const reject = useMutation({
    mutationFn: () => api.articles.reject(a.id),
    onSuccess: () => done(t('articles.one.rejected')),
  });
  const rewrite = useMutation({
    mutationFn: () => api.articles.rewrite(a.id, note.trim() ? { note: note.trim() } : {}),
    onSuccess: () => done(t('articles.one.sent')),
  });
  const busy = publish.isPending || reject.isPending || rewrite.isPending;
  const waiting = a.state === 'waiting';
  const decides = waiting && can('cms-posts:publish');
  const writes = a.state !== 'published' && can('cms-articles:write');
  const edits = a.postId !== null && can('cms-posts:view');
  if (noting)
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          rewrite.mutate();
        }}
      >
        <Field label={`${t('articles.one.noteLabel')} ${t('common.optional')}`}>
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              autoFocus
              maxLength={1000}
              placeholder={t('articles.one.notePlaceholder')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>
        <FormError error={rewrite.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setNoting(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" icon="spark" busy={rewrite.isPending}>
            {t('articles.one.send')}
          </Button>
        </div>
      </form>
    );
  return (
    <>
      <FormError error={publish.error ?? reject.error ?? rewrite.error} />
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
        {decides && (
          <Button
            icon="check"
            busy={publish.isPending}
            disabled={busy}
            onClick={() => publish.mutate()}
          >
            {t('articles.one.publish')}
          </Button>
        )}
        {a.state === 'published' && a.post && (
          <a
            href={a.post.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 font-semibold text-on-brand no-underline hover:bg-brand-hover"
          >
            <Icon name="external" size={18} />
            {t('articles.one.onSite')}
          </a>
        )}
        {edits && (
          <ButtonLink variant="secondary" icon="edit" to={`/cms/posts/${a.postId}`}>
            {t('articles.one.edit')}
          </ButtonLink>
        )}
        {writes &&
          (a.post ? (
            <Button
              variant="secondary"
              icon="spark"
              disabled={busy}
              onClick={() => setNoting(true)}
            >
              {t('articles.one.again')}
            </Button>
          ) : (
            <Button icon="spark" busy={rewrite.isPending} onClick={() => rewrite.mutate()}>
              {t('articles.one.retry')}
            </Button>
          ))}
        {decides && (
          <Button
            variant="ghost"
            className="sm:ms-auto"
            busy={reject.isPending}
            disabled={busy}
            onClick={() => reject.mutate()}
          >
            {t('articles.one.reject')}
          </Button>
        )}
      </div>
    </>
  );
}

/** Figures and Latin names keep their order inside an Arabic sentence. */
const isolated = (text: string | null) => (text ? `\u2068${text}\u2069` : '');
