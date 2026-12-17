import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { MyOrganization } from '@starter/api-types';
import { session } from '@/api/client';
import { useToast } from '@/components/useToast';
import { useSession } from '@/features/auth/useSession';

/** The person's organizations, and the one they act in (null for someone in none). */
export function useActiveOrganization(): {
  organizations: MyOrganization[];
  active: MyOrganization | null;
} {
  const { user, organizationId } = useSession();
  const organizations = user?.organizations ?? [];
  return {
    organizations,
    active: organizations.find((o) => o.id === organizationId) ?? null,
  };
}

/**
 * Acts in another of the person's organizations: what was read in the last one is forgotten (its
 * lists, its figures), and the person lands on the first page.
 */
export function useSwitchOrganization() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  return (organization: MyOrganization) => {
    session.chooseOrganization(organization.id);
    client.clear();
    void navigate('/');
    toast(t('organization.switcher.switched', { name: organization.name }));
  };
}
