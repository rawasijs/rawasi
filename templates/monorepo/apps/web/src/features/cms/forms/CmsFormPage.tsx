import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { CmsForm, CreateCmsForm } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { TextField } from '@/components/records/fields';
import {
  AboutCard,
  AsideCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord, type Checked } from '@/components/records/useRecord';
import { useToast } from '@/components/useToast';
import { errorMessage, fieldError } from '@/lib/errors';
import { WordsFields } from '../components/WordsFields';
import { SourcesList, SourcesNote } from '../links/Sources';
import { localized, wordsOf, type Words } from '../words';
import {
  canBeAnswered,
  fieldsOf,
  FIRST,
  lackOf,
  questionsOf,
  SEND,
  THANKS,
  type Question,
} from './questions';
import { QuestionsEditor } from './QuestionsEditor';

interface Values {
  name: string;
  title: Words;
  fields: Question[];
  button: Words;
  thanks: Words;
  /** An address a line. */
  notifyEmails: string;
}

const start = (f: CmsForm | undefined): Values => ({
  name: f?.name ?? '',
  title: wordsOf(f?.title),
  fields: f ? questionsOf(f.fields) : FIRST(),
  button: f ? wordsOf(f.button) : SEND,
  thanks: f ? wordsOf(f.thanks) : THANKS,
  notifyEmails: f?.notifyEmails.join('\n') ?? '',
});

function check(v: Values): Checked<Values, CreateCmsForm> {
  const errors: Checked<Values, CreateCmsForm>['errors'] = {};
  const [button, thanks] = [localized(v.button), localized(v.thanks)];
  if (!v.name.trim()) errors.name = 'common.required';
  if (!button?.ar) errors.button = 'common.required';
  if (!thanks?.ar) errors.thanks = 'common.required';
  if (v.fields.some((q) => lackOf(q) !== null)) errors.fields = 'cms.forms.incomplete';
  else if (!canBeAnswered(v.fields)) errors.fields = 'cms.reasons.contact-required';
  const body: CreateCmsForm | null =
    Object.keys(errors).length > 0 || !button || !thanks
      ? null
      : {
          name: v.name.trim(),
          title: localized(v.title),
          fields: fieldsOf(v.fields),
          button,
          thanks,
          notifyEmails: v.notifyEmails.split(/[\s,،;]+/).filter(Boolean),
        };
  return { body, errors };
}

/** A form of the staff's: its questions, its words, who is told, and where the site shows it. */
export function CmsFormPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.cms.forms}
      read={api.cms.forms.get}
      back={{ to: '/cms/forms', label: t('cms.forms.title') }}
    >
      {(form, back) => <FormRecord saved={form} back={back} />}
    </OpenRecord>
  );
}

function FormRecord({ saved, back }: { saved: CmsForm | undefined; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const form = useRecord({
    row: saved,
    start,
    check,
    create: api.cms.forms.create,
    update: api.cms.forms.update,
    queryKey: keys.cms.forms,
  });
  const { values, failure } = form;
  const wrong = (field: 'title' | 'button' | 'thanks') => (l: 'ar' | 'en') =>
    fieldError(failure, `${field}.${l}`) ?? (l === 'ar' ? form.error(field) : undefined);
  const questions = form.error('fields');
  return (
    <RecordPage
      resource="cms-forms"
      queryKey={keys.cms.forms}
      row={saved}
      form={form}
      back={back}
      title={saved?.name ?? t('cms.forms.add')}
      subtitle={saved ? undefined : t('cms.forms.subtitle')}
      submit={t('cms.forms.submit')}
      actions={saved && can('cms-forms:create') && <Duplicate id={saved.id} />}
      remove={
        saved && {
          run: () => api.cms.forms.remove(saved.id),
          title: t('cms.forms.remove.title', { name: saved.name }),
          text: t('cms.forms.remove.text'),
          done: t('cms.forms.remove.done'),
          stopped: saved.uses.length > 0,
          note: saved.uses.length > 0 && (
            <SourcesNote
              title={t('cms.forms.remove.used')}
              sources={saved.uses}
              total={saved.uses.length}
            />
          ),
        }
      }
      aside={
        saved && (
          <>
            <AsideCard title={t('cms.forms.uses')}>
              {saved.uses.length > 0 ? (
                <div className="-mx-2">
                  <SourcesList sources={saved.uses} total={saved.uses.length} />
                </div>
              ) : (
                <p className="text-[13px] text-muted">{t('cms.forms.unused')}</p>
              )}
            </AsideCard>
            <AboutCard
              row={saved}
              facts={[
                [t('nav.cmsMessages'), t('cms.forms.brought', { count: saved.messagesCount })],
              ]}
            >
              {saved.messagesCount > 0 && can('cms-messages:view') && (
                <ButtonLink to={`/cms/messages?formId=${saved.id}`} variant="secondary" icon="mail">
                  {t('cms.forms.openMessages')}
                </ButtonLink>
              )}
            </AboutCard>
          </>
        )
      }
    >
      <FormSection title={t('cms.forms.questions')} hint={t('cms.forms.questionsHint')}>
        <QuestionsEditor
          questions={values.fields}
          onChange={(fields) => form.set('fields', fields)}
          tried={questions !== undefined}
          failure={failure}
          editable={can(`cms-forms:${saved ? 'update' : 'create'}`)}
        />
        {questions && (
          <p role="alert" className="col-span-full text-[13px] text-danger">
            {questions}
          </p>
        )}
      </FormSection>
      <FormSection title={t('records.details')}>
        <TextField
          form={form}
          name="name"
          label={t('cms.forms.name')}
          hint={t('cms.forms.nameHint')}
          maxLength={120}
        />
        <TextField
          form={form}
          name="notifyEmails"
          label={t('cms.forms.notify')}
          hint={t('cms.forms.notifyHint')}
          optional
          ltr
          rows={2}
        />
        <div className="col-span-full flex flex-col gap-4">
          <WordsFields
            label={`${t('cms.forms.over')} ${t('common.optional')}`}
            value={values.title}
            onChange={(title) => form.set('title', title)}
            error={wrong('title')}
          />
          <WordsFields
            label={t('cms.sections.fields.button')}
            value={values.button}
            onChange={(button) => form.set('button', button)}
            error={wrong('button')}
          />
          <WordsFields
            label={t('cms.sections.fields.thanks')}
            rows={2}
            value={values.thanks}
            onChange={(thanks) => form.set('thanks', thanks)}
            error={wrong('thanks')}
          />
        </div>
      </FormSection>
    </RecordPage>
  );
}

/** A copy of it, opened. */
function Duplicate({ id }: { id: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const copy = useMutation({
    mutationFn: () => api.cms.forms.duplicate(id),
    onSuccess: (made) => {
      void client.invalidateQueries({ queryKey: keys.cms.forms });
      toast(t('cms.forms.duplicated'));
      void navigate(`/cms/forms/${made.id}`);
    },
    onError: (error) => toast(errorMessage(error)),
  });
  return (
    <Button variant="secondary" icon="copy" busy={copy.isPending} onClick={() => copy.mutate()}>
      {t('cms.forms.duplicate')}
    </Button>
  );
}
