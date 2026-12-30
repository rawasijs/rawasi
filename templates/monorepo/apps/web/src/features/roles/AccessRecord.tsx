import { useState, type ReactNode } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, type QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PermissionGroup } from '@starter/api-types';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Card } from '@/components/Layout';
import { LookupField } from '@/components/records/fields';
import { AsideCard, FormSection, RecordPage, type ListLink } from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { pagesFor } from '@/layout/links';
import { PermissionPicker } from './PermissionPicker';
import { heldKeys, onRole, setOwn } from './permissions';

/** What one person may do, whoever they are: an account of the app, or an organization's member. */
export interface Access {
  id: string;
  name: string;
  /** Everything, whatever the rest says (an administrator). */
  isAdmin: boolean;
  role: { id: string; name: string; permissions: string[]; isOwner?: boolean } | null;
  granted: string[];
  denied: string[];
  /** The keys the reader may give or take. */
  grantable: string[];
  /** Why the reader cannot change it. */
  locked: 'self' | 'above' | 'owner' | null;
}
export interface AccessBody {
  isAdmin: boolean;
  roleId: string;
  granted: string[];
  denied: string[];
}

const start = (a: Access | undefined): AccessBody => ({
  isAdmin: a?.isAdmin ?? false,
  roleId: a?.role?.id ?? '',
  granted: a?.granted ?? [],
  denied: a?.denied ?? [],
});

/**
 * One person's permissions: a role to start from, then keys given to them or taken from them, and
 * what they end up with as it is being chosen.
 */
export function AccessRecord({
  access,
  back,
  resource,
  roles,
  catalog,
  save,
  queryKey,
  also,
  noRole,
  before,
}: {
  access: Access;
  back: ListLink;
  /** Whose `update` changes it. */
  resource: 'users' | 'members';
  /** Who picks a role, where it is picked from, and what one of them gives. */
  roles: {
    opens: string;
    lookup: string;
    read: (id: string) => Promise<NonNullable<Access['role']>>;
  };
  catalog: { queryKey: QueryKey; read: () => Promise<PermissionGroup[]> };
  save: (id: string, body: AccessBody) => Promise<Access>;
  queryKey: QueryKey;
  also: readonly QueryKey[];
  /** What having no role is called; left out where everyone has one. */
  noRole?: string;
  /** Above the role: whether they are an administrator. */
  before?: (isAdmin: boolean, set: (isAdmin: boolean) => void) => ReactNode;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [role, setRole] = useState(access.role);
  const mayPick = can(roles.opens);
  const form = useRecord<AccessBody, AccessBody, Access>({
    row: access,
    start,
    check: (values) => ({ body: values, errors: {} }),
    update: save,
    queryKey,
    also,
    saved: (a) => t('access.saved', { name: a.name }),
  });
  const groups = useQuery({
    queryKey: catalog.queryKey,
    queryFn: catalog.read,
    staleTime: Infinity,
  });
  const { isAdmin, granted, denied, roleId } = form.values;
  const own = { granted, denied };
  // The role chosen, or the saved one again once the change is undone.
  const chosen = role?.id === roleId ? role : access.role?.id === roleId ? access.role : null;
  const roleKeys = chosen?.permissions ?? [];
  const all = isAdmin || chosen?.isOwner === true;
  const held = heldKeys(own, roleKeys);
  const setAll = (next: { granted: string[]; denied: string[] }) => {
    form.set('granted', next.granted);
    form.set('denied', next.denied);
  };
  const pick = useMutation({
    mutationFn: roles.read,
    onSuccess: (r) => {
      setRole(r);
      setAll(onRole(own, r.permissions));
    },
  });
  const grantable = new Set(access.grantable);
  const pages = pagesFor((k) => all || held.includes(k));
  return (
    <RecordPage
      resource={resource}
      queryKey={queryKey}
      row={access}
      // Not saved before what the role gives is known: the choice is counted from it.
      form={{ ...form, busy: form.busy || pick.isPending }}
      editable={!access.locked}
      back={back}
      title={t('access.title', { name: access.name })}
      subtitle={t('access.subtitle')}
      before={
        access.locked && (
          <p role="status" className="rounded-xl bg-amber-soft px-4 py-3 font-medium text-amber">
            {t(`access.${access.locked}`)}
          </p>
        )
      }
      aside={
        <AsideCard title={t('access.result')}>
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">
              {all ? t('roles.ownerKeys') : t('roles.permissions', { count: held.length })}
            </span>
            {!all && granted.length > 0 && (
              <Chip tone="brand">{t('access.given', { count: granted.length })}</Chip>
            )}
            {!all && denied.length > 0 && (
              <Chip tone="danger">{t('access.taken', { count: denied.length })}</Chip>
            )}
          </p>
          <div>
            <h3 className="mb-1.5 text-[13px] text-muted">{t('access.sees')}</h3>
            {pages.length === 0 ? (
              <p className="text-[13.5px]">{t('access.seesNothing')}</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {pages.map((p) => (
                  <li key={p.to}>
                    <Chip>{t(`nav.${p.key}`)}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!access.locked && !all && granted.length + denied.length > 0 && (
            <Button
              variant="secondary"
              icon="undo"
              onClick={() => setAll({ granted: [], denied: [] })}
            >
              {t('access.reset')}
            </Button>
          )}
        </AsideCard>
      }
    >
      <FormSection title={t('access.base')}>
        {before?.(isAdmin, (on) => form.set('isAdmin', on))}
        {mayPick ? (
          <LookupField
            form={form}
            name="roleId"
            label={t('access.role')}
            resource={roles.lookup}
            chosen={access.role?.name}
            none={noRole}
            onPick={(r) => pick.mutate(r.id)}
          />
        ) : (
          <p className="flex flex-col">
            <span className="text-[13px] text-muted">{t('access.role')}</span>
            <span className="font-semibold">{access.role?.name ?? noRole}</span>
          </p>
        )}
        <FormError error={pick.error} />
      </FormSection>
      <Card as="section" aria-label={t('access.card')} className="flex flex-col gap-3 p-4 sm:p-5">
        {all ? (
          <p className="py-6 text-center text-muted">{t('access.all')}</p>
        ) : groups.isPending ? (
          <Skeleton rows={6} />
        ) : groups.isError ? (
          <ErrorState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : (
          <>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted">
              {(['role', 'given', 'taken', 'none'] as const).map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={`size-3 rounded-full border ${DOTS[k]}`} />
                  {t(`access.legend.${k}`)}
                </li>
              ))}
            </ul>
            <PermissionPicker
              groups={groups.data}
              disabled={access.locked !== null}
              stateOf={(k) => ({
                on: held.includes(k),
                own: granted.includes(k)
                  ? 'given'
                  : denied.includes(k) && roleKeys.includes(k)
                    ? 'taken'
                    : undefined,
                locked: !grantable.has(k),
              })}
              onSet={(changed, on) => setAll(setOwn(own, roleKeys, changed, on))}
            />
          </>
        )}
      </Card>
    </RecordPage>
  );
}

const DOTS = {
  role: 'border-brand-muted bg-brand-soft',
  given: 'border-brand bg-brand',
  taken: 'border-danger-line bg-danger-soft',
  none: 'border-line-strong bg-surface',
};
