import { describe, expect, it } from 'vitest';
import { AppError } from '@rawasi/nest-common';
import {
  checkGrantable,
  checkLeave,
  checkMemberLimit,
  checkNewMember,
  checkRemoval,
  checkRoleChange,
  checkRoleChangeable,
  checkRoleDeletable,
  cleanRoleKeys,
  defaultOrganizationRoles,
  memberPermissions,
  ORGANIZATION_ROLE_NAMES,
} from '../rules';

/** The status and code a rule throws, or null when it passes. */
function refusal(fn: () => void): { status: number; code: string; meta?: unknown } | null {
  try {
    fn();
    return null;
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    const item = (e as AppError).items[0]!;
    return { status: e.getStatus(), code: item.code, meta: item.meta };
  }
}

const KEYS = ['invoices:view', 'invoices:create', 'members:view', 'members:update'];
const owner = { userId: 'o1', isOwner: true };
const owner2 = { userId: 'o2', isOwner: true };
const manager = { userId: 'm1', isOwner: false };
const member = { userId: 'x1', isOwner: false };
const operator = { userId: 'staff', isOwner: false, isOperator: true };

describe('memberPermissions', () => {
  it('gives an owner every organization key, a new one included', () => {
    expect(memberPermissions({ isOwner: true, permissions: [] }, KEYS)).toEqual(KEYS);
  });
  it('keeps a role to organization keys, in catalog order, once each', () => {
    expect(
      memberPermissions(
        {
          isOwner: false,
          permissions: ['members:view', 'cms-pages:update', 'invoices:view', 'members:view'],
        },
        KEYS,
      ),
    ).toEqual(['invoices:view', 'members:view']);
  });
});

describe('checkNewMember', () => {
  it('lets a manager invite a member', () => {
    expect(
      refusal(() => checkNewMember({ actor: manager, toOwner: false, isMember: false })),
    ).toBeNull();
  });
  it('lets only an owner or the operator bring in an owner', () => {
    expect(
      refusal(() => checkNewMember({ actor: manager, toOwner: true, isMember: false })),
    ).toEqual({ status: 403, code: 'ORGANIZATION_OWNER_ONLY', meta: undefined });
    expect(
      refusal(() => checkNewMember({ actor: owner, toOwner: true, isMember: false })),
    ).toBeNull();
    expect(
      refusal(() => checkNewMember({ actor: operator, toOwner: true, isMember: false })),
    ).toBeNull();
  });
  it('refuses someone who is a member already', () => {
    expect(
      refusal(() => checkNewMember({ actor: owner, toOwner: false, isMember: true }))?.code,
    ).toBe('ORGANIZATION_ALREADY_MEMBER');
  });
});

describe('checkRoleChange', () => {
  it('lets a manager change a member’s role', () => {
    expect(
      refusal(() => checkRoleChange({ actor: manager, member, toOwner: false, owners: 1 })),
    ).toBeNull();
  });
  it('refuses changing one’s own role', () => {
    expect(
      refusal(() =>
        checkRoleChange({ actor: manager, member: manager, toOwner: false, owners: 1 }),
      ),
    ).toMatchObject({ status: 409, code: 'ORGANIZATION_SELF_CHANGE' });
    expect(
      refusal(() => checkRoleChange({ actor: manager, member: manager, toOwner: true, owners: 1 }))
        ?.code,
    ).toBe('ORGANIZATION_SELF_CHANGE');
  });
  it('lets an owner step down while another owner remains', () => {
    expect(
      refusal(() => checkRoleChange({ actor: owner, member: owner, toOwner: false, owners: 2 })),
    ).toBeNull();
    expect(
      refusal(() => checkRoleChange({ actor: owner, member: owner, toOwner: false, owners: 1 }))
        ?.code,
    ).toBe('ORGANIZATION_LAST_OWNER');
  });
  it('lets only an owner or the operator make or change an owner', () => {
    expect(
      refusal(() => checkRoleChange({ actor: manager, member, toOwner: true, owners: 1 })),
    ).toMatchObject({ status: 403, code: 'ORGANIZATION_OWNER_ONLY' });
    expect(
      refusal(() => checkRoleChange({ actor: manager, member: owner, toOwner: false, owners: 2 }))
        ?.code,
    ).toBe('ORGANIZATION_OWNER_ONLY');
    expect(
      refusal(() => checkRoleChange({ actor: owner, member, toOwner: true, owners: 1 })),
    ).toBeNull();
    expect(
      refusal(() => checkRoleChange({ actor: operator, member: owner, toOwner: false, owners: 2 })),
    ).toBeNull();
  });
  it('keeps the last owner', () => {
    expect(
      refusal(() => checkRoleChange({ actor: operator, member: owner, toOwner: false, owners: 1 })),
    ).toMatchObject({ status: 409, code: 'ORGANIZATION_LAST_OWNER' });
    expect(
      refusal(() => checkRoleChange({ actor: owner2, member: owner, toOwner: false, owners: 2 })),
    ).toBeNull();
  });
});

describe('checkRemoval and checkLeave', () => {
  it('lets a manager remove a member, never themselves', () => {
    expect(refusal(() => checkRemoval({ actor: manager, member, owners: 1 }))).toBeNull();
    expect(refusal(() => checkRemoval({ actor: manager, member: manager, owners: 1 }))?.code).toBe(
      'ORGANIZATION_SELF_CHANGE',
    );
  });
  it('lets only an owner remove an owner, and keeps the last one', () => {
    expect(refusal(() => checkRemoval({ actor: manager, member: owner, owners: 2 }))?.code).toBe(
      'ORGANIZATION_OWNER_ONLY',
    );
    expect(refusal(() => checkRemoval({ actor: owner2, member: owner, owners: 2 }))).toBeNull();
    expect(refusal(() => checkRemoval({ actor: operator, member: owner, owners: 1 }))?.code).toBe(
      'ORGANIZATION_LAST_OWNER',
    );
  });
  it('lets anyone leave but the last owner', () => {
    expect(refusal(() => checkLeave({ member, owners: 1 }))).toBeNull();
    expect(refusal(() => checkLeave({ member: owner, owners: 2 }))).toBeNull();
    expect(refusal(() => checkLeave({ member: owner, owners: 1 }))?.code).toBe(
      'ORGANIZATION_LAST_OWNER',
    );
  });
});

describe('checkMemberLimit', () => {
  it('passes with no limit or room left', () => {
    expect(refusal(() => checkMemberLimit(50, null))).toBeNull();
    expect(refusal(() => checkMemberLimit(50, undefined))).toBeNull();
    expect(refusal(() => checkMemberLimit(4, 5))).toBeNull();
  });
  it('refuses past the limit, naming it', () => {
    expect(refusal(() => checkMemberLimit(5, 5))).toEqual({
      status: 409,
      code: 'ORGANIZATION_MEMBER_LIMIT',
      meta: { limit: 5 },
    });
    expect(refusal(() => checkMemberLimit(3, 5, 3))?.code).toBe('ORGANIZATION_MEMBER_LIMIT');
  });
});

describe('checkGrantable', () => {
  it('lets someone give what they hold', () => {
    expect(refusal(() => checkGrantable(['invoices:view'], KEYS))).toBeNull();
    expect(refusal(() => checkGrantable([], []))).toBeNull();
  });
  it('refuses what they do not hold, naming it once', () => {
    expect(
      refusal(() => checkGrantable(['invoices:view', 'invoices:delete', 'invoices:delete'], KEYS)),
    ).toEqual({
      status: 403,
      code: 'ORGANIZATION_KEYS_NOT_HELD',
      meta: { keys: ['invoices:delete'] },
    });
  });
});

describe('roles', () => {
  it('keeps a role to organization keys, once each, in catalog order', () => {
    expect(cleanRoleKeys(['members:view', 'invoices:view', 'members:view'], KEYS)).toEqual([
      'invoices:view',
      'members:view',
    ]);
  });
  it('refuses unknown and platform keys, naming them', () => {
    try {
      cleanRoleKeys(['invoices:view', 'cms-pages:update', 'nope:x', 'nope:x'], KEYS);
      expect.unreachable();
    } catch (e) {
      const err = e as AppError;
      expect(err.getStatus()).toBe(400);
      expect(err.items[0]).toMatchObject({
        code: 'ORGANIZATION_ROLE_KEYS_INVALID',
        field: 'permissions',
        meta: { keys: ['cms-pages:update', 'nope:x'] },
      });
    }
  });
  it('protects the owners’ role', () => {
    expect(refusal(() => checkRoleChangeable({ isOwner: true }))?.code).toBe(
      'ORGANIZATION_ROLE_PROTECTED',
    );
    expect(refusal(() => checkRoleChangeable({ isOwner: false }))).toBeNull();
  });
  it('deletes only an unused role that is neither the owners’ nor the default', () => {
    expect(refusal(() => checkRoleDeletable({ isOwner: true, isDefault: false }, 0))?.code).toBe(
      'ORGANIZATION_ROLE_PROTECTED',
    );
    expect(refusal(() => checkRoleDeletable({ isOwner: false, isDefault: true }, 0))?.code).toBe(
      'ORGANIZATION_ROLE_PROTECTED',
    );
    expect(refusal(() => checkRoleDeletable({ isOwner: false, isDefault: false }, 3))).toEqual({
      status: 409,
      code: 'ORGANIZATION_ROLE_IN_USE',
      meta: { members: 3 },
    });
    expect(refusal(() => checkRoleDeletable({ isOwner: false, isDefault: false }, 0))).toBeNull();
  });
  it('starts an organization with an owner, a manager and a default member', () => {
    expect(defaultOrganizationRoles(KEYS)).toEqual([
      { key: 'owner', name: 'المالك', permissions: [], isOwner: true, isDefault: false },
      { key: 'manager', name: 'المدير', permissions: KEYS, isOwner: false, isDefault: false },
      {
        key: 'member',
        name: 'العضو',
        permissions: ['invoices:view', 'members:view'],
        isOwner: false,
        isDefault: true,
      },
    ]);
  });
  it('takes other names and member keys', () => {
    const roles = defaultOrganizationRoles(KEYS, {
      names: ORGANIZATION_ROLE_NAMES.en,
      memberKeys: (k) => k.startsWith('invoices:'),
    });
    expect(roles.map((r) => r.name)).toEqual(['Owner', 'Manager', 'Member']);
    expect(roles[2]!.permissions).toEqual(['invoices:view', 'invoices:create']);
  });
});
