import { useEffect, type ReactNode } from 'react';
import { PermissionsProvider } from '@rawasi/react-hooks';
import { Navigate, useLocation } from 'react-router';
import { refreshSession, session } from '@/api/client';
import { Skeleton } from '@/components/States';
import { useSession } from './useSession';

/**
 * The signed-in part of the app. On a fresh visit the stored refresh token buys an access token
 * (and says who is signed in); without one, or when it is spent, the way is to sign-in.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user } = useSession();
  const location = useLocation();

  useEffect(() => {
    if (status !== 'unknown') return;
    refreshSession()
      .then((token) => {
        if (!token) session.end();
      })
      .catch(() => session.end());
  }, [status]);

  if (status === 'unknown') return <Skeleton rows={6} />;
  if (status === 'signed-out' || !user)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return (
    <PermissionsProvider permissions={user.permissions} isAdmin={user.isAdmin}>
      {children}
    </PermissionsProvider>
  );
}
