import { cancel, decide, startApproval } from '@rawasi/approvals';
import { describe, expect, it } from 'vitest';
import {
  actorOf,
  approverOf,
  isApprover,
  keysOf,
  ruleOf,
  stepsFor,
  stuckStep,
  turnsOf,
  type PathStep,
  type Person,
} from '../common/path';

const NOW = new Date('2027-01-10T09:00:00Z');
const step = (over: Partial<PathStep> = {}): PathStep => ({
  name: 'المدير',
  approvers: [{ type: 'role', id: 'managers' }],
  required: 1,
  above: null,
  ...over,
});
const person = (id: string, roleId: string | null = null): Person => ({
  ...{ id, roleId, name: id, email: `${id}@example.com`, locale: 'ar' },
});
const PEOPLE = [person('m1', 'managers'), person('m2', 'managers'), person('f1', 'finance')];

describe('the path of a request', () => {
  it('has only the steps for its amount', () => {
    const path = [step(), step({ name: 'المالية', above: 500_000 })];
    expect(stepsFor(path, 500_000).map((s) => s.name)).toEqual(['المدير']);
    expect(stepsFor(path, 500_001)).toHaveLength(2);
    expect(stepsFor(path, null)).toHaveLength(1);
  });

  it('is stuck where fewer may agree than it asks for, whoever asks left out', () => {
    expect(stuckStep([step()], PEOPLE, 'm1')).toBeNull();
    expect(stuckStep([step(), step({ name: 'اثنان', required: 2 })], PEOPLE, 'm1')?.name).toBe(
      'اثنان',
    );
    expect(stuckStep([step({ approvers: [{ type: 'user', id: 'f1' }] })], PEOPLE, 'f1')).not.toBe(
      null,
    );
  });

  it('knows an approver by name or by role', () => {
    expect(isApprover([{ type: 'user', id: 'f1' }], PEOPLE[2]!)).toBe(true);
    expect(isApprover([{ type: 'role', id: 'finance' }], PEOPLE[2]!)).toBe(true);
    // A role's id is not a person's, though it were the same.
    expect(isApprover([{ type: 'role', id: 'f1' }], PEOPLE[2]!)).toBe(false);
    expect(approverOf(ruleOf({ type: 'role', id: 'finance' }))).toEqual({
      ...{ type: 'role', id: 'finance' },
    });
    expect(approverOf({ type: 'permission', key: 'x:y' })).toBeNull();
  });
});

describe('whom it waits for', () => {
  const request = startApproval({
    ...{ id: 'r1', subjectType: '', subjectId: '', requesterId: 'm1', createdAt: NOW },
    steps: [
      { name: 'a', required: 2, approvers: [ruleOf({ type: 'role', id: 'managers' })] },
      { name: 'b', approvers: [ruleOf({ type: 'user', id: 'f1' })] },
    ],
  });

  it('is kept beside it, whoever may not decide left out', () => {
    expect(turnsOf(request)).toEqual(['role:managers', 'not:m1']);
    const once = decide(request, actorOf(person('m2', 'managers')), 'approve', NOW).request;
    expect(turnsOf(once)).toEqual(['role:managers', 'not:m1', 'not:m2']);
    const twice = decide(once, actorOf(person('m3', 'managers')), 'approve', NOW).request;
    expect(turnsOf(twice)).toEqual(['user:f1', 'not:m1']);
    expect(turnsOf(cancel(twice, 'm1', NOW))).toEqual([]);
  });

  it('is found by a person’s keys', () => {
    expect(keysOf(person('m2', 'managers'))).toEqual({
      any: ['user:m2', 'role:managers'],
      none: 'not:m2',
    });
    expect(keysOf(person('x')).any).toEqual(['user:x']);
  });
});
