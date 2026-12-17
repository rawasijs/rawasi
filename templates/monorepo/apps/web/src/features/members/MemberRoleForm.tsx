import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { Member, RoleOption } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Panel } from '@/components/Panel';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

/** A member's role in the organization (the API keeps one owner at least, and owners to owners). */
export function MemberRoleForm({ member, onClose }: { member: Member; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [role, setRole] = useState<RoleOption>({ ...member.role });
  const save = useMutation({
    mutationFn: () => api.members.changeRole(member.id, { roleId: role.id }),
    onSuccess: (m) => {
      void client.invalidateQueries({ queryKey: keys.members });
      void client.invalidateQueries({ queryKey: keys.roles });
      toast(t('members.roleForm.saved', { name: m.name, role: m.role.name }));
      onClose();
    },
  });

  return (
    <Panel title={t('members.roleForm.title', { name: member.name })} onClose={onClose}>
      <p className="text-sm text-muted">{t('members.roleForm.text')}</p>
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Combobox<RoleOption>
          label={t('members.role')}
          value={role.id}
          valueLabel={role.name}
          placeholder={t('members.defaultRole')}
          searchPlaceholder={t('members.roleSearch')}
          onChange={setRole}
          fetchPage={(p) => api.roles.lookup({ ...p, includeIds: p.includeIds?.join(',') })}
          getId={(r) => r.id}
          render={(r) => ({ primary: r.name })}
          error={fieldError(save.error, 'roleId')}
        />
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending} disabled={role.id === member.role.id}>
          {t('members.roleForm.submit')}
        </Button>
      </form>
    </Panel>
  );
}
