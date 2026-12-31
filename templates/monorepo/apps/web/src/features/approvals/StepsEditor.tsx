import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Field, Input, MoneyInput } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card } from '@/components/Layout';
import { SortableList } from '@/components/Sortable';
import { ApproverPicker } from './ApproverPicker';
import { newStep, stepErrors, type StepErrors, type StepValues } from './type';

const MAX = 10;

/** Who agrees, one step after the other: dragged into order, each with its people or roles. */
export function StepsEditor({
  steps,
  asksAmount,
  error,
  onChange,
}: {
  steps: StepValues[];
  asksAmount: boolean;
  /** Something in them is wrong: said under each field, once a save was tried. */
  error?: string;
  onChange: (steps: StepValues[]) => void;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const may = can('approval-types:update') || can('approval-types:create');
  const change = (id: string, part: Partial<StepValues>) =>
    onChange(steps.map((s) => (s.id === id ? { ...s, ...part } : s)));
  const wrong = steps.map((s) => stepErrors(s, asksAmount));
  const own = wrong.some((e) => Object.keys(e).length > 0);
  return (
    <Card aria-label={t('approvals.types.steps')} className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-[16.5px] font-semibold">{t('approvals.types.steps')}</h2>
        <p className="text-[13.5px] text-muted">{t('approvals.types.stepsHint')}</p>
      </div>
      <SortableList
        items={steps}
        nameOf={(s) =>
          s.name || t('approvals.types.step', { n: steps.findIndex((x) => x.id === s.id) + 1 })
        }
        onReorder={onChange}
        align="start"
        className="flex flex-col gap-3"
        locked={!may || steps.length < 2}
      >
        {(s) => {
          const n = steps.findIndex((x) => x.id === s.id);
          return (
            <StepFields
              step={s}
              n={n + 1}
              asksAmount={asksAmount}
              errors={error ? (wrong[n] ?? {}) : {}}
              onChange={(part) => change(s.id, part)}
              onRemove={
                steps.length > 1 ? () => onChange(steps.filter((x) => x.id !== s.id)) : undefined
              }
            />
          );
        }}
      </SortableList>
      {error && !own && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {steps.length < MAX && (
        <Button
          type="button"
          variant="outline"
          icon="plus"
          className="self-start"
          onClick={() => onChange([...steps, newStep()])}
        >
          {t('approvals.types.addStep')}
        </Button>
      )}
    </Card>
  );
}

function StepFields({
  step: s,
  n,
  asksAmount,
  errors,
  onChange,
  onRemove,
}: {
  step: StepValues;
  n: number;
  asksAmount: boolean;
  errors: StepErrors;
  onChange: (part: Partial<StepValues>) => void;
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  // One of the words, whichever: `t` would weigh every one of them to type it.
  const say = (key: StepErrors['name']) => key && t(key as 'common.required');
  return (
    <fieldset className="@container flex min-w-0 flex-1 flex-col gap-3.5 rounded-xl border border-line p-3.5">
      <legend className="px-1 text-[13px] font-semibold text-muted">
        {t('approvals.types.step', { n })}
      </legend>
      <div className="grid items-start gap-3.5 @lg:grid-cols-2">
        <Field label={t('approvals.types.stepName')} error={say(errors.name)}>
          {(p) => (
            <Input
              {...p}
              value={s.name}
              maxLength={100}
              placeholder={t('approvals.types.stepNamePlaceholder')}
              onChange={(e) => onChange({ name: e.target.value })}
            />
          )}
        </Field>
        <ApproverPicker
          label={t('approvals.types.approvers')}
          placeholder={t('approvals.types.addApprover')}
          hidden={s.approvers.map((a) => a.id)}
          error={say(errors.approvers)}
          onPick={({ type, id, name }) =>
            onChange({ approvers: [...s.approvers, { type, id, name }] })
          }
        />
      </div>
      {s.approvers.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {s.approvers.map((a) => {
            const name = a.name ?? t('approvals.types.unknown');
            return (
              <li
                key={a.id}
                className="flex items-center gap-1.5 rounded-full bg-sunken py-0.5 ps-3 pe-1 text-sm"
              >
                <Icon name={a.type === 'role' ? 'roles' : 'user'} size={15} />
                <bdi>{name}</bdi>
                <button
                  type="button"
                  aria-label={t('approvals.types.removeApprover', { name })}
                  className="flex size-8 items-center justify-center rounded-full text-muted hover:text-danger"
                  onClick={() => onChange({ approvers: s.approvers.filter((x) => x !== a) })}
                >
                  <Icon name="close" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="grid items-start gap-3.5 @lg:grid-cols-2">
        <Field label={t('approvals.types.required')} error={say(errors.required)}>
          {(p) => (
            <Input
              {...p}
              type="number"
              min={1}
              max={20}
              dir="ltr"
              className="num text-end"
              value={s.required}
              onChange={(e) => onChange({ required: e.target.value })}
            />
          )}
        </Field>
        {asksAmount && (
          <Field
            label={t('approvals.types.above')}
            hint={t('approvals.types.aboveHint')}
            error={say(errors.above)}
          >
            {(p) => (
              <MoneyInput
                {...p}
                currency={t('common.sar')}
                value={s.above}
                onChange={(e) => onChange({ above: e.target.value })}
              />
            )}
          </Field>
        )}
      </div>
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          icon="trash"
          className="self-start text-danger"
          onClick={onRemove}
        >
          {t('approvals.types.removeStep')}
        </Button>
      )}
    </fieldset>
  );
}
