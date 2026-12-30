import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
// rawasi:feature organizations
import { useTranslation } from 'react-i18next';
import { session } from '@/api/client';
import { useSession } from '@/features/auth/useSession';
import { STAFF_PROGRAMS } from './kinds';
// rawasi:end organizations
import { PROGRAMS, type ProgramsKind } from './kinds';

/** Where a program may be let in. */
export interface Place {
  id: string;
  name: string;
  kind: ProgramsKind;
}

/** Everywhere this person may let a program in, the one they are in first; none: they may not. */
export function usePlaces(): Place[] {
  const { can } = useCan();
  // rawasi:feature organizations
  const { t } = useTranslation();
  const { user, organizationId } = useSession();
  const here = (id: string) => (id === organizationId ? 0 : 1);
  if (user)
    return [
      ...user.organizations
        .filter((o) => o.isActive && o.permissions.includes('connections:create'))
        .sort((a, b) => here(a.id) - here(b.id))
        .map((o) => ({ id: o.id, name: o.name, kind: PROGRAMS })),
      ...(can('platform-connections:create')
        ? [{ id: 'staff', name: t('connections.consent.staff'), kind: STAFF_PROGRAMS }]
        : []),
    ];
  // rawasi:end organizations
  return can('connections:create') ? [{ id: '', name: '', kind: PROGRAMS }] : [];
}

/** The place chosen, of those offered when the page opened: choosing one puts it first in the next. */
export function useChosenPlace(places: Place[]) {
  const [offered] = useState(places);
  const [place, setPlace] = useState(offered[0]!);
  return {
    offered,
    place,
    /** Acts there from the next request on. */
    choose: (id: string) => {
      const next = offered.find((o) => o.id === id);
      if (!next) return;
      // rawasi:feature organizations
      // The organization is what each request carries.
      if (next.kind === PROGRAMS) session.chooseOrganization(next.id);
      // rawasi:end organizations
      setPlace(next);
    },
  };
}
