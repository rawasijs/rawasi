import { describe, expect, it } from 'vitest';
import {
  ApprovalError,
  cancel,
  currentApprovers,
  decide,
  eligibleAs,
  startApproval,
} from '../approvals';

const now = new Date('2026-12-14T09:00:00Z');
const req = () =>
  startApproval({
    id: 'r1',
    subjectType: 'expense',
    subjectId: 'e1',
    requesterId: 'sara',
    createdAt: now,
    steps: [
      { name: 'Manager', approvers: [{ type: 'role', roleId: 'manager' }] },
      {
        name: 'Finance',
        approvers: [
          { type: 'permission', key: 'expenses:approve' },
          { type: 'user', userId: 'cfo' },
        ],
        required: 2,
      },
    ],
  });
const manager = { id: 'omar', roleIds: ['manager'] };
const fin1 = { id: 'lina', permissions: ['expenses:approve'] };
const cfo = { id: 'cfo' };

describe('approvals', () => {
  it('walks through the steps until approved', () => {
    let r = decide(req(), manager, 'approve', now);
    expect(r.outcome).toBe('step_approved');
    expect(currentApprovers(r.request)).toHaveLength(2);
    r = decide(r.request, fin1, 'approve', now, { comment: 'ok' });
    expect(r.outcome).toBe('recorded');
    r = decide(r.request, cfo, 'approve', now);
    expect(r).toMatchObject({
      outcome: 'approved',
      request: { status: 'approved', closedAt: now },
    });
    expect(r.request.decisions).toHaveLength(3);
  });
  it('closes on a rejection', () => {
    const r = decide(req(), manager, 'reject', now, { comment: 'over budget' });
    expect(r).toMatchObject({ outcome: 'rejected', request: { status: 'rejected' } });
    expect(() => decide(r.request, manager, 'approve', now)).toThrow(
      expect.objectContaining({ code: 'NOT_PENDING' }) as Error,
    );
  });
  it('refuses outsiders, self-approval and deciding twice', () => {
    expect(() => decide(req(), { id: 'x' }, 'approve', now)).toThrow(
      expect.objectContaining({ code: 'NOT_AN_APPROVER' }) as Error,
    );
    expect(() => decide(req(), { id: 'sara', roleIds: ['manager'] }, 'approve', now)).toThrow(
      expect.objectContaining({ code: 'SELF_APPROVAL' }) as Error,
    );
    expect(
      decide(req(), { id: 'sara', roleIds: ['manager'] }, 'approve', now, {
        allowSelfApproval: true,
      }).outcome,
    ).toBe('step_approved');
    const r = decide(decide(req(), manager, 'approve', now).request, fin1, 'approve', now).request;
    expect(() => decide(r, fin1, 'approve', now)).toThrow(
      expect.objectContaining({ code: 'ALREADY_DECIDED' }) as Error,
    );
  });
  it('gives a delegate neither their own request nor a second say', () => {
    const asker = { id: req().requesterId, actingFor: [manager] };
    expect(eligibleAs(req(), asker)).toBeNull();
    expect(() => decide(req(), asker, 'approve', now)).toThrow('SELF_APPROVAL');
    expect(eligibleAs(req(), asker, { allowSelfApproval: true })).not.toBeNull();
    const two = startApproval({
      ...req(),
      steps: [
        {
          name: 'both',
          required: 2,
          approvers: [
            { type: 'user', userId: 'deputy' },
            { type: 'user', userId: 'boss' },
          ],
        },
      ],
    });
    const deputy = { id: 'deputy', actingFor: [{ id: 'boss' }] };
    const once = decide(two, deputy, 'approve', now).request;
    expect(once.status).toBe('pending');
    expect(() => decide(once, deputy, 'approve', now)).toThrow('ALREADY_DECIDED');
    expect(decide(once, { id: 'boss' }, 'approve', now).outcome).toBe('approved');
  });

  it('lets a delegate decide for someone, recorded as such', () => {
    const delegate = { id: 'deputy', actingFor: [manager] };
    expect(eligibleAs(req(), delegate)).toEqual({ as: 'omar', delegated: true });
    const r = decide(req(), delegate, 'approve', now);
    expect(r.request.decisions[0]).toMatchObject({ actorId: 'deputy', onBehalfOf: 'omar' });
  });
  it('lets only the requester cancel a pending request', () => {
    expect(() => cancel(req(), 'omar', now)).toThrow(ApprovalError);
    expect(cancel(req(), 'sara', now).status).toBe('cancelled');
  });
  it('needs at least one step', () => {
    expect(() =>
      startApproval({
        id: 'x',
        subjectType: 's',
        subjectId: '1',
        requesterId: 'a',
        createdAt: now,
        steps: [],
      }),
    ).toThrow(ApprovalError);
  });
});
