import type { ParseKeys } from 'i18next';
import type { ApprovalType, CreateApprovalType } from '@starter/api-types';
import { parseSar, sarInput } from '@starter/shared';
import type { Checked } from '@/components/records/useRecord';

export interface StepValues {
  /** Its own while it is typed: steps are dragged. */
  id: string;
  name: string;
  approvers: { type: 'user' | 'role'; id: string; name: string | null }[];
  required: string;
  above: string;
}
export interface TypeValues {
  name: string;
  description: string;
  kind: string;
  asksAmount: boolean;
  isActive: boolean;
  steps: StepValues[];
}

let made = 0;
export const newStep = (): StepValues => ({
  id: `step-${(made += 1)}`,
  name: '',
  approvers: [],
  required: '1',
  above: '',
});

export const typeStart = (x: ApprovalType | undefined): TypeValues => ({
  name: x?.name ?? '',
  description: x?.description ?? '',
  kind: x?.kind ?? '',
  asksAmount: x?.asksAmount ?? false,
  isActive: x?.isActive ?? true,
  steps: x
    ? x.steps.map((s, i) => ({
        id: `saved-${i}`,
        name: s.name,
        approvers: s.approvers,
        required: String(s.required),
        above: sarInput(s.above),
      }))
    : [newStep()],
});

/** What is wrong with one step, by its field. */
export type StepErrors = Partial<Record<'name' | 'approvers' | 'required' | 'above', ParseKeys>>;

export function stepErrors(s: StepValues, asksAmount: boolean): StepErrors {
  const errors: StepErrors = {};
  if (!s.name.trim()) errors.name = 'common.required';
  if (s.approvers.length === 0) errors.approvers = 'approvals.types.noApprovers';
  const required = Number(s.required);
  if (!Number.isInteger(required) || required < 1) errors.required = 'common.invalidNumber';
  // A role may be many people's: only named people are counted here, the API counts the rest.
  else if (s.approvers.every((a) => a.type === 'user') && required > s.approvers.length)
    errors.required = 'approvals.types.tooMany';
  if (asksAmount && s.above.trim() && parseSar(s.above) === null)
    errors.above = 'common.invalidAmount';
  return errors;
}

export function typeCheck(v: TypeValues): Checked<TypeValues, CreateApprovalType> {
  const errors: Checked<TypeValues, never>['errors'] = {};
  if (!v.name.trim()) errors.name = 'common.required';
  if (v.steps.some((s) => Object.keys(stepErrors(s, v.asksAmount)).length > 0))
    errors.steps = 'common.required';
  // One a module asks for may need nothing under its first amount; one a person asks for does.
  else if (!v.kind && v.asksAmount && v.steps.every((s) => s.above.trim()))
    errors.steps = 'approvals.types.always';
  if (Object.keys(errors).length > 0) return { body: null, errors };
  return {
    body: {
      name: v.name.trim(),
      description: v.description.trim() || null,
      ...(v.kind ? { kind: v.kind } : {}),
      asksAmount: v.asksAmount,
      isActive: v.isActive,
      steps: v.steps.map((s) => ({
        name: s.name.trim(),
        approvers: s.approvers.map(({ type, id }) => ({ type, id })),
        required: Number(s.required),
        above: v.asksAmount && s.above.trim() ? parseSar(s.above) : null,
      })),
    },
    errors,
  };
}
