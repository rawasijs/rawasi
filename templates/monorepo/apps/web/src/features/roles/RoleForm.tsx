import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PermissionGroup } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { Button } from '@/components/Button';
import { Field, Input, Textarea } from '@/components/Field';
import { Panel } from '@/components/Panel';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import type { RoleKind, RoleRow } from './kinds';
import { actionOf, groupState, setGroup, toggleKey } from './permissions';

const KNOWN_ACTIONS = ['view', 'create', 'update', 'delete', 'publish', 'manage'] as const;
type KnownAction = (typeof KNOWN_ACTIONS)[number];
const isKnown = (a: string): a is KnownAction => (KNOWN_ACTIONS as readonly string[]).includes(a);

/**
 * A role's name, what it may do (the API's own catalog for its kind) and, for an organization's,
 * whether new people get it.
 */
export function RoleForm({
  kind,
  role,
  onClose,
}: {
  kind: RoleKind;
  role?: RoleRow;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const catalog = useQuery({
    queryKey: kind.catalogKey,
    queryFn: kind.catalog,
    staleTime: Infinity,
  });
  const [values, setValues] = useState({
    name: role?.name ?? '',
    description: role?.description ?? '',
    isDefault: role?.isDefault ?? false,
  });
  const [permissions, setPermissions] = useState<string[]>(() => [...(role?.permissions ?? [])]);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: values.name.trim(),
        description: values.description.trim() || undefined,
        ...(kind.ofOrganization ? { isDefault: values.isDefault } : {}),
        permissions,
      };
      return kind.save(role?.id, body);
    },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: kind.listKey });
      toast(role ? t('roles.form.saved') : t('roles.form.created', { name: saved.name }));
      onClose();
    },
  });
  const nameOk = values.name.trim().length >= 2;
  const actionLabel = (key: string) => {
    const a = actionOf(key);
    return isKnown(a) ? t(`roles.form.actions.${a}`) : a;
  };

  return (
    <Panel
      title={role ? t('roles.form.editTitle', { name: role.name }) : t('roles.form.newTitle')}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (nameOk) save.mutate();
        }}
      >
        <Field label={t('roles.form.name')} error={fieldError(save.error, 'name')}>
          {(p) => (
            <Input
              {...p}
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
            />
          )}
        </Field>
        <Field label={`${t('roles.form.description')} ${t('common.optional')}`}>
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={values.description}
              onChange={(e) => setValues({ ...values, description: e.target.value })}
            />
          )}
        </Field>
        {kind.ofOrganization && (
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-brand"
              checked={values.isDefault}
              onChange={(e) => setValues({ ...values, isDefault: e.target.checked })}
            />
            <span className="flex flex-col">
              <span className="font-medium">{t('roles.form.isDefault')}</span>
              <span className="text-[12.5px] text-faint">{t('roles.form.isDefaultHint')}</span>
            </span>
          </label>
        )}
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1 text-[13px] font-medium text-ink-2">
            {t('roles.form.permissions')}
          </legend>
          <p className="text-[12.5px] text-faint">
            {t(kind.ofOrganization ? 'roles.form.permissionsHint' : 'roles.form.staffHint')}
          </p>
          {catalog.isPending ? (
            <Skeleton rows={2} />
          ) : catalog.isError ? (
            <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
          ) : (
            catalog.data.map((g) => (
              <PermissionGroupBox
                key={g.resource}
                group={g}
                selected={permissions}
                onChange={setPermissions}
                actionLabel={actionLabel}
              />
            ))
          )}
        </fieldset>
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending} disabled={!nameOk}>
          {role ? t('common.save') : t('roles.form.submitNew')}
        </Button>
      </form>
    </Panel>
  );
}

/** One resource: a box for all of it (half-ticked when some), then a box per action. */
function PermissionGroupBox({
  group,
  selected,
  onChange,
  actionLabel,
}: {
  group: PermissionGroup;
  selected: string[];
  onChange: (next: string[]) => void;
  actionLabel: (key: string) => string;
}) {
  const state = groupState(selected, group);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line px-3.5 py-3">
      <label className="flex items-center gap-2.5 font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-brand"
          checked={state === 'all'}
          ref={(el) => {
            if (el) el.indeterminate = state === 'some';
          }}
          onChange={(e) => onChange(setGroup(selected, group, e.target.checked))}
        />
        {group.label[LOCALE]}
      </label>
      <span className="flex flex-wrap gap-x-4 gap-y-1.5 ps-6">
        {group.keys.map((k) => (
          <label key={k} className="flex items-center gap-2 text-[13.5px]">
            <input
              type="checkbox"
              className="size-4 accent-brand"
              checked={selected.includes(k)}
              onChange={() => onChange(toggleKey(selected, k))}
            />
            {actionLabel(k)}
          </label>
        ))}
      </span>
    </div>
  );
}
