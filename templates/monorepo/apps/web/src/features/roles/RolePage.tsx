import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { PermissionGroup } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Card } from '@/components/Layout';
import { checkWith } from '@/components/records/checkWith';
import { SwitchField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord, type RecordState } from '@/components/records/useRecord';
import { ErrorState, Skeleton } from '@/components/States';
import type { RoleBody, RoleKind, RoleRow } from './kinds';
// rawasi:feature organizations
import { ORGANIZATION_ROLES } from './kinds';
// rawasi:end organizations
import { actionOf, groupState, setGroup, toggleKey } from './permissions';

const start = (r: RoleRow | undefined): RoleBody => ({
  name: r?.name ?? '',
  description: r?.description ?? '',
  isDefault: r?.isDefault ?? false,
  // As ticking a box keeps them: one ticked and unticked is no change.
  permissions: [...(r?.permissions ?? [])].sort(),
});
const check = checkWith(
  z.object({
    name: z.string().trim().min(2, 'users.form.shortName'),
    description: z.string().trim(),
    isDefault: z.boolean(),
    permissions: z.array(z.string()),
  }),
);
// rawasi:feature organizations

/** One of the organization's own roles. */
export function RolePage() {
  const { t } = useTranslation();
  return <RoleView kind={ORGANIZATION_ROLES} title={t('roles.title')} />;
}
// rawasi:end organizations

/** One role of a kind: its name, and what it may do. `title` is its list's. */
export function RoleView({ kind, title }: { kind: RoleKind; title: string }) {
  return (
    <OpenRecord queryKey={kind.queryKey} read={kind.get} back={{ to: kind.to, label: title }}>
      {(role, back) => <RoleRecord kind={kind} role={role} back={back} />}
    </OpenRecord>
  );
}

function RoleRecord({
  kind,
  role,
  back,
}: {
  kind: RoleKind;
  role: RoleRow | undefined;
  back: ListLink;
}) {
  const { t } = useTranslation();
  const form = useRecord({
    row: role,
    start,
    check,
    create: kind.create,
    update: kind.update,
    queryKey: kind.queryKey,
  });
  return (
    <RecordPage
      resource={kind.resource}
      queryKey={kind.queryKey}
      row={role}
      form={form}
      editable={!role?.isOwner}
      back={back}
      title={role?.name ?? t('roles.add')}
      mark={
        <>
          {role?.isOwner && <Chip tone="brand">{t('roles.owner')}</Chip>}
          {role?.isDefault && <Chip>{t('roles.default')}</Chip>}
        </>
      }
      submit={t('roles.form.submit')}
      remove={
        role &&
        !role.isOwner && {
          run: () => kind.remove(role.id),
          title: t('roles.remove.title', { name: role.name }),
          text: t('roles.remove.text'),
          done: t('roles.remove.done', { name: role.name }),
        }
      }
      aside={
        role && (
          <AboutCard
            row={role}
            facts={[
              [t('roles.holdersTitle'), t('roles.holders', { count: role.holders })],
              [
                t('roles.form.permissions'),
                role.isOwner
                  ? t('roles.ownerKeys')
                  : t('roles.permissions', { count: role.permissions.length }),
              ],
            ]}
          />
        )
      }
    >
      <FormSection title={t('records.details')}>
        <TextField form={form} name="name" label={t('roles.form.name')} />
        <TextField
          form={form}
          name="description"
          label={t('roles.form.description')}
          optional
          maxLength={300}
        />
        {kind.ofOrganization && !role?.isOwner && (
          <SwitchField
            form={form}
            name="isDefault"
            label={t('roles.form.isDefault')}
            hint={t('roles.form.isDefaultHint')}
            // It stops being the default when another role becomes it.
            disabled={role?.isDefault}
          />
        )}
      </FormSection>
      {role?.isOwner ? (
        <Card className="p-4 text-muted sm:p-5">{t('roles.form.ownerHint')}</Card>
      ) : (
        <Permissions kind={kind} form={form} />
      )}
    </RecordPage>
  );
}

/** What the role may do, picked from the API's own catalog for its kind. */
function Permissions({ kind, form }: { kind: RoleKind; form: RecordState<RoleBody> }) {
  const { t } = useTranslation();
  const catalog = useQuery({
    queryKey: kind.catalogKey,
    queryFn: kind.catalog,
    staleTime: Infinity,
  });
  const selected = form.values.permissions;
  const set = (permissions: string[]) => form.set('permissions', permissions);
  // A key of the project's own shows as it is until it is given words.
  const actionLabel = (key: string) =>
    t(`roles.form.actions.${actionOf(key) as 'view'}`, { defaultValue: actionOf(key) });
  return (
    <Card
      as="section"
      aria-labelledby="role-permissions"
      className="flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="role-permissions" className="font-display text-[16.5px] font-semibold">
            {t('roles.form.permissions')}{' '}
            <span className="num text-sm font-normal text-faint">
              {t('roles.permissions', { count: selected.length })}
            </span>
          </h2>
          <p className="text-[13.5px] text-muted">
            {t(kind.ofOrganization ? 'roles.form.permissionsHint' : 'roles.form.staffHint')}
          </p>
        </div>
        {catalog.data && (
          <span className="flex gap-2">
            <Button variant="ghost" onClick={() => set(catalog.data.flatMap((g) => g.keys).sort())}>
              {t('roles.form.all')}
            </Button>
            <Button variant="ghost" disabled={selected.length === 0} onClick={() => set([])}>
              {t('roles.form.none')}
            </Button>
          </span>
        )}
      </div>
      {catalog.isPending ? (
        <Skeleton rows={4} />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(270px,100%),1fr))] gap-3">
          {catalog.data.map((g) => (
            <PermissionGroupBox
              key={g.resource}
              group={g}
              selected={selected}
              onChange={set}
              actionLabel={actionLabel}
            />
          ))}
        </div>
      )}
    </Card>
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
    <div
      className={`flex flex-col gap-2 rounded-xl border px-3.5 py-3 ${state === 'none' ? 'border-line' : 'border-brand-muted bg-brand-wash'}`}
    >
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
