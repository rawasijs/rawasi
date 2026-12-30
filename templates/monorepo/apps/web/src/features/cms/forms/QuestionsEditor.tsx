import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@/components/Button';
import { Field, Select } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SortableList } from '@/components/Sortable';
import { Switch } from '@/components/Switch';
import { Choice } from '../components/Choice';
import { WordsFields } from '../components/WordsFields';
import { partError } from '../partError';
import {
  isChoice,
  isTyped,
  KIND_ICONS,
  KINDS,
  lackOf,
  newOption,
  newQuestion,
  type FieldKind,
  type Question,
} from './questions';

const MOST = 30;
const MOST_OPTIONS = 60;

interface EditorProps {
  questions: Question[];
  onChange: (questions: Question[]) => void;
  /** The form was tried: what each still lacks is said. */
  tried: boolean;
  /** The API's refusal of the last save. */
  failure: unknown;
  editable: boolean;
}

/** A form's questions: put in order by dragging, one open at a time. */
export function QuestionsEditor({ questions, onChange, tried, failure, editable }: EditorProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const nameOf = (q: Question) => q.label.ar.trim() || t('cms.forms.unnamed');
  const wrongIn = (q: Question, i: number) =>
    (tried && lackOf(q) !== null) ||
    ['id', 'label.ar', 'label.en', 'options', 'role', 'hint.ar', 'placeholder.ar'].some((part) =>
      partError(failure, `fields.${i}.${part}`),
    );
  return (
    <div className="col-span-full flex min-w-0 flex-col gap-3">
      <SortableList
        items={questions}
        nameOf={nameOf}
        onReorder={onChange}
        locked={!editable}
        align="start"
        className="flex flex-col gap-2"
      >
        {(q) => {
          const i = questions.indexOf(q);
          const shown = open === q.id;
          const wrong = wrongIn(q, i);
          return (
            <div className={`min-w-0 rounded-xl border ${wrong ? 'border-danger' : 'border-line'}`}>
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => setOpen(shown ? null : q.id)}
                className="flex min-h-12 w-full items-center gap-2.5 rounded-xl px-3 text-start hover:bg-sunken"
              >
                <Icon name={KIND_ICONS[q.kind]} size={18} className="shrink-0 text-brand" />
                <span className="min-w-0 flex-1 truncate font-medium">{nameOf(q)}</span>
                <span className="shrink-0 text-[12.5px] text-faint">
                  {t(`cms.forms.kinds.${q.kind}`)}
                  {!q.required && ` · ${t('cms.forms.mayBeLeft')}`}
                </span>
                <Icon name={shown ? 'up' : 'down'} size={18} className="shrink-0 text-faint" />
              </button>
              {shown && (
                <QuestionForm
                  question={q}
                  path={`fields.${i}`}
                  tried={tried}
                  failure={failure}
                  onChange={(next) => onChange(questions.map((x) => (x.id === q.id ? next : x)))}
                  onRemove={() => {
                    setOpen(null);
                    onChange(questions.filter((x) => x.id !== q.id));
                  }}
                />
              )}
            </div>
          );
        }}
      </SortableList>
      {editable && (
        <Button
          variant="secondary"
          icon="plus"
          className="self-start"
          disabled={questions.length >= MOST}
          onClick={() => {
            const q = newQuestion();
            onChange([...questions, q]);
            setOpen(q.id);
          }}
        >
          {t('cms.forms.addQuestion')}
        </Button>
      )}
    </div>
  );
}

function QuestionForm({
  question: q,
  path,
  tried,
  failure,
  onChange,
  onRemove,
}: {
  question: Question;
  /** Where it is in what is saved (`fields.2`). */
  path: string;
  tried: boolean;
  failure: unknown;
  onChange: (question: Question) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<Question>) => onChange({ ...q, ...patch });
  const error = (part: string) => partError(failure, `${path}.${part}`);
  const blank = (text: string) => (tried && !text.trim() ? t('common.required') : undefined);
  return (
    <div className="flex flex-col gap-4 border-t border-line-soft p-3 sm:p-4">
      <Field label={t('cms.forms.kind')} error={error('kind')}>
        {(p) => (
          <Select
            {...p}
            value={q.kind}
            onChange={(e) => {
              const kind = e.target.value as FieldKind;
              set({
                kind,
                options: isChoice(kind) && q.options.length === 0 ? [newOption()] : q.options,
              });
            }}
          >
            {KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`cms.forms.kinds.${kind}`)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <WordsFields
        label={t(q.kind === 'consent' ? 'cms.forms.consent' : 'cms.forms.question')}
        hint={q.kind === 'consent' ? t('cms.forms.consentHint') : undefined}
        rows={q.kind === 'consent' ? 2 : undefined}
        value={q.label}
        onChange={(label) => set({ label })}
        error={(l) => error(`label.${l}`) ?? (l === 'ar' ? blank(q.label.ar) : undefined)}
      />
      {isChoice(q.kind) && <Options {...{ q, set, error, blank }} />}
      <Switch checked={q.required} onChange={(required) => set({ required })}>
        <span className="font-medium">{t('cms.forms.required')}</span>
      </Switch>
      {q.kind === 'text' && (
        <Field label={t('cms.forms.role')} hint={t('cms.forms.roleHint')} error={error('role')}>
          {(p) => (
            <Select
              {...p}
              value={q.role}
              onChange={(e) => set({ role: e.target.value as Question['role'] })}
            >
              <option value="">{t('cms.forms.roles.none')}</option>
              <option value="name">{t('cms.forms.roles.name')}</option>
              <option value="subject">{t('cms.forms.roles.subject')}</option>
            </Select>
          )}
        </Field>
      )}
      <WordsFields
        label={`${t('cms.forms.hint')} ${t('common.optional')}`}
        value={q.hint}
        onChange={(hint) => set({ hint })}
        error={(l) => error(`hint.${l}`)}
      />
      {isTyped(q.kind) && (
        <WordsFields
          label={`${t('cms.forms.placeholder')} ${t('common.optional')}`}
          value={q.placeholder}
          onChange={(placeholder) => set({ placeholder })}
          error={(l) => error(`placeholder.${l}`)}
        />
      )}
      <Choice
        label={t('cms.forms.width')}
        value={q.width}
        options={(['full', 'half'] as const).map((value) => ({
          value,
          label: t(`cms.forms.widths.${value}`),
        }))}
        onChange={(width) => set({ width })}
      />
      <Button variant="ghost" icon="trash" className="self-start text-danger" onClick={onRemove}>
        {t('cms.forms.removeQuestion')}
      </Button>
    </div>
  );
}

/** What a choice is made from. */
function Options({
  q,
  set,
  error,
  blank,
}: {
  q: Question;
  set: (patch: Partial<Question>) => void;
  error: (part: string) => string | undefined;
  blank: (text: string) => string | undefined;
}) {
  const { t } = useTranslation();
  const problem = error('options');
  return (
    <section aria-label={t('cms.forms.options')} className="flex flex-col gap-2">
      <h3 className="text-[13px] font-medium text-ink-2">{t('cms.forms.options')}</h3>
      <SortableList
        items={q.options}
        nameOf={(o) => o.label.ar || t('cms.forms.option')}
        onReorder={(options) => set({ options })}
        align="start"
        className="flex flex-col gap-2"
      >
        {(o) => {
          const i = q.options.indexOf(o);
          return (
            <div className="flex min-w-0 items-start gap-1">
              <div className="min-w-0 flex-1">
                <WordsFields
                  label={t('cms.forms.option')}
                  value={o.label}
                  onChange={(label) =>
                    set({ options: q.options.map((x) => (x.id === o.id ? { ...x, label } : x)) })
                  }
                  error={(l) =>
                    error(`options.${i}.label.${l}`) ?? (l === 'ar' ? blank(o.label.ar) : undefined)
                  }
                />
              </div>
              <IconButton
                icon="trash"
                tone="danger"
                label={t('cms.forms.removeOption', { name: o.label.ar || i + 1 })}
                className="mt-6"
                onClick={() => set({ options: q.options.filter((x) => x.id !== o.id) })}
              />
            </div>
          );
        }}
      </SortableList>
      {problem && <span className="text-[12.5px] text-danger">{problem}</span>}
      <Button
        variant="secondary"
        icon="plus"
        className="self-start"
        disabled={q.options.length >= MOST_OPTIONS}
        onClick={() => set({ options: [...q.options, newOption()] })}
      >
        {t('cms.forms.addOption')}
      </Button>
    </section>
  );
}
