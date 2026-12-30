import { useMemo, useState, type ReactNode } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { formatTime } from '@rawasi/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ArticlePlan, CmsCategoryOption, UserOption } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Combobox } from '@/components/Combobox';
import { Field, Select, Textarea } from '@/components/Field';
import { Card } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { useToast } from '@/components/useToast';
import { Choice } from '@/features/cms/components/Choice';
import { TagsInput } from '@/features/cms/components/TagsInput';
import { fieldError } from '@/lib/errors';
import { linesOf, planBody } from './plan';

/** Their names' keys, in the API's order: 0 is Sunday. */
const DAYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'] as const;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
/** An hour of Riyadh's as people read it: «9:00 ص». */
const hourName = (hour: number) =>
  formatTime(new Date(Date.UTC(2026, 0, 1, hour) - 3 * 3_600_000), LOCALE);

type Form = Omit<ArticlePlan, 'never' | 'pages' | 'blocked' | 'nextAt' | 'mostPerDay'> & {
  never: string;
};
const formOf = ({
  pages: _p,
  blocked: _b,
  nextAt: _n,
  mostPerDay: _m,
  ...p
}: ArticlePlan): Form => ({
  ...p,
  never: p.never.join('\n'),
});

/** When it writes, how, and who decides what goes out. */
export function PlanForm({ plan }: { plan: ArticlePlan }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [first, setFirst] = useState(() => formOf(plan));
  const [form, setForm] = useState(first);
  const set = (patch: Partial<Form>) => setForm((now) => ({ ...now, ...patch }));
  const never = linesOf(form.never);
  const neverWrong = never.length > 40 || never.some((l) => l.length < 2 || l.length > 80);
  const save = useMutation({
    mutationFn: async () => {
      // The pages are picked in «المصادر»: read again, so those stay.
      const { pageIds } = await api.articles.plan();
      return api.articles.savePlan({ ...planBody({ ...plan, ...form, never }), pageIds });
    },
    onSuccess: (saved) => {
      client.setQueryData([...keys.articles, 'plan'], saved);
      const next = formOf(saved);
      setFirst(next);
      setForm(next);
      toast(t('articles.plan.saved'));
    },
  });
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(first), [form, first]);
  const editable = can('cms-articles:update');
  const categories = (locale: 'ar' | 'en') => {
    const [id, chosen] =
      locale === 'ar'
        ? (['categoryId', 'category'] as const)
        : (['categoryEnId', 'categoryEn'] as const);
    return (
      <Combobox<CmsCategoryOption>
        label={t(locale === 'ar' ? 'articles.plan.category' : 'articles.plan.categoryEn')}
        value={form[id]}
        valueLabel={form[chosen]?.name ?? t('articles.plan.noCategory')}
        placeholder={t('articles.plan.noCategory')}
        searchPlaceholder={t('cms.posts.categorySearch')}
        onChange={(c) => set({ [id]: c.id, [chosen]: { id: c.id, name: c.name } })}
        none={{
          label: t('articles.plan.noCategory'),
          onPick: () => set({ [id]: null, [chosen]: null }),
        }}
        fetchPage={(p) =>
          api.cms.categories.lookup({ ...p, locale, includeIds: p.includeIds?.join(',') })
        }
        getId={(c) => c.id}
        render={(c) => ({ primary: c.name })}
        error={fieldError(save.error, id)}
      />
    );
  };
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!neverWrong) save.mutate();
      }}
    >
      <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4">
        <Part title={t('articles.plan.mode')}>
          <div
            role="radiogroup"
            aria-label={t('articles.plan.mode')}
            className="grid gap-2.5 sm:grid-cols-2"
          >
            {(['approve', 'automatic'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={form.mode === mode}
                onClick={() => set({ mode })}
                className={`flex flex-col gap-0.5 rounded-2xl border px-4 py-3 text-start ${form.mode === mode ? 'border-brand bg-brand-wash' : 'border-line-strong hover:bg-sunken'}`}
              >
                <span className="font-semibold">{t(`articles.plan.modes.${mode}.name`)}</span>
                <span className="text-[13px] text-muted">
                  {t(`articles.plan.modes.${mode}.about`)}
                </span>
              </button>
            ))}
          </div>
        </Part>
        <Part title={t('articles.plan.when')}>
          <div role="group" aria-label={t('articles.plan.days')} className="flex flex-col gap-1.5">
            <span aria-hidden="true" className="text-[13px] font-medium text-ink-2">
              {t('articles.plan.days')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((name, day) => {
                const on = form.days.includes(day);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set({
                        days: on
                          ? form.days.filter((d) => d !== day)
                          : [...form.days, day].sort((a, b) => a - b),
                      })
                    }
                    className={`min-h-11 rounded-full border px-3.5 font-semibold ${on ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken'}`}
                  >
                    {t(`articles.plan.dayNames.${name}`)}
                  </button>
                );
              })}
            </div>
            {form.days.length === 0 && (
              <span className="text-[12.5px] text-faint">{t('articles.plan.noDays')}</span>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('articles.plan.hour')}>
              {(p) => (
                <Select
                  {...p}
                  value={form.hour}
                  onChange={(e) => set({ hour: Number(e.target.value) })}
                >
                  {HOURS.map((hour) => (
                    <option key={hour} value={hour}>
                      {hourName(hour)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Choice
              label={t('articles.plan.perDay')}
              value={String(form.perDay)}
              options={Array.from({ length: plan.mostPerDay }, (_, i) => ({
                value: String(i + 1),
                label: i + 1,
              }))}
              onChange={(n) => set({ perDay: Number(n) })}
            />
          </div>
          <p className="text-[13px] text-muted">{t('articles.plan.honest')}</p>
        </Part>
        <Part title={t('articles.plan.how')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Choice
              label={t('articles.plan.language')}
              value={form.language}
              options={(['ar', 'en', 'both'] as const).map((value) => ({
                value,
                label: t(`articles.plan.languages.${value}`),
              }))}
              onChange={(language) => set({ language })}
            />
            <div className="flex flex-col gap-1.5">
              <Choice
                label={t('articles.plan.length')}
                value={form.length}
                options={(['short', 'medium', 'long'] as const).map((value) => ({
                  value,
                  label: t(`articles.plan.lengths.${value}`),
                }))}
                onChange={(length) => set({ length })}
              />
              <span className="text-[12.5px] text-faint">
                {t(`articles.plan.lengthWords.${form.length}`)}
              </span>
            </div>
          </div>
          <Field
            label={t('articles.plan.instructions')}
            hint={t('articles.plan.instructionsHint')}
            error={fieldError(save.error, 'instructions')}
          >
            {(p) => (
              <Textarea
                {...p}
                rows={6}
                maxLength={4000}
                placeholder={t('articles.plan.instructionsPlaceholder')}
                value={form.instructions}
                onChange={(e) => set({ instructions: e.target.value })}
              />
            )}
          </Field>
          <Field
            label={t('articles.plan.never')}
            hint={t('articles.plan.neverHint')}
            error={neverWrong ? t('articles.plan.neverShort') : fieldError(save.error, 'never')}
          >
            {(p) => (
              <Textarea
                {...p}
                rows={3}
                placeholder={t('articles.plan.neverPlaceholder')}
                value={form.never}
                onChange={(e) => set({ never: e.target.value })}
              />
            )}
          </Field>
        </Part>
        <Part title={t('articles.plan.where')}>
          <div className="grid gap-4 sm:grid-cols-2">
            {form.language !== 'en' && categories('ar')}
            {form.language !== 'ar' && categories('en')}
            {can('users:view') && (
              <Combobox<UserOption>
                label={t('articles.plan.author')}
                value={form.authorId}
                valueLabel={form.author?.name ?? t('articles.plan.noAuthor')}
                placeholder={t('articles.plan.noAuthor')}
                searchPlaceholder={t('common.searchPlaceholder')}
                onChange={(u) => set({ authorId: u.id, author: { id: u.id, name: u.name } })}
                none={{
                  label: t('articles.plan.noAuthor'),
                  onPick: () => set({ authorId: null, author: null }),
                }}
                fetchPage={(p) =>
                  api.platform.users.lookup({ ...p, includeIds: p.includeIds?.join(',') })
                }
                getId={(u) => u.id}
                render={(u) => ({ primary: u.name, secondary: u.email })}
                error={fieldError(save.error, 'authorId')}
              />
            )}
          </div>
          <TagsInput
            label={t('articles.plan.tags')}
            value={form.tags}
            onChange={(tags) => set({ tags })}
            error={fieldError(save.error, 'tags')}
          />
        </Part>
      </fieldset>
      <SaveBar
        dirty={dirty}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          save.reset();
          setForm(first);
        }}
      />
    </form>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <h2 className="font-display text-[17px] font-semibold">{title}</h2>
      {children}
    </Card>
  );
}
