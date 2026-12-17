import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { RoleOption } from '@starter/api-types';
import { useToast, type LookupOption } from '@/components/common';
import { api } from '@/services/api';
import { membersChanged, useMembersStore } from '@/store';
import { confirmThen } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { useCan } from './useSession';

/**
 * A member from the list: their role in the organization (from its own roles), or letting them go.
 * The API keeps one owner at least, owners to owners, and nobody changes their own role.
 */
export function useMemberFormData(id: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = useCan();
  const member = useMembersStore((s) => s.items.find((m) => m.id === id) ?? null);
  const [role, setRole] = useState<LookupOption | null>(
    member ? { id: member.role.id, label: member.role.name } : null,
  );
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [error, setError] = useState<unknown>(null);

  const save = async () => {
    if (!member || !role) return;
    setBusy('save');
    setError(null);
    try {
      const saved = await api.members.changeRole(member.id, { roleId: role.id });
      toast(t('members.roleForm.saved', { name: saved.name, role: saved.role.name }));
      membersChanged();
      router.back();
    } catch (e) {
      setError(e);
      setBusy(null);
    }
  };

  const remove = () => {
    if (!member) return;
    confirmThen(
      {
        title: t('members.remove.title', { name: member.name }),
        action: t('members.remove.confirm'),
        cancel: t('common.cancel'),
      },
      () => void letGo(),
    );
  };

  const letGo = async () => {
    if (!member) return;
    setBusy('remove');
    setError(null);
    try {
      await api.members.remove(member.id);
      toast(t('members.remove.done', { name: member.name }));
      membersChanged();
      router.back();
    } catch (e) {
      setError(e);
      setBusy(null);
    }
  };

  return {
    member,
    role,
    setRole,
    loadRoles: (search: string, page: number) =>
      api.roles.lookup({ search: search || undefined, page }),
    toRoleOption: (r: RoleOption): LookupOption => ({ id: r.id, label: r.name }),
    canChangeRole: can('members:update'),
    canRemove: can('members:delete'),
    changed: !!member && !!role && role.id !== member.role.id,
    busy,
    failure: error ? errorMessage(error) : null,
    save,
    remove,
  };
}
