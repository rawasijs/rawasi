import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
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
import { PermissionPicker } from './PermissionPicker';
import { give, take } from './permissions';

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
  // Nobody gives, or takes, what they do not hold (the API refuses it too).
  const { can } = useCan();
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
      </div>
      {catalog.isPending ? (
        <Skeleton rows={4} />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
      ) : (
        <PermissionPicker
          groups={catalog.data}
          stateOf={(k) => ({ on: selected.includes(k), locked: !can(k) })}
          onSet={(changed, on) =>
            form.set('permissions', on ? give(selected, changed) : take(selected, changed))
          }
        />
      )}
    </Card>
  );
}
