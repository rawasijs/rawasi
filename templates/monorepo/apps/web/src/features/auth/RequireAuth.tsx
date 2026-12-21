import { useEffect, useState } from 'react';
import { PermissionsProvider } from '@rawasi/react-hooks';
import { Navigate, Outlet, useLocation } from 'react-router';
import { permissionsIn } from '@starter/api-client';
import { resumeSession } from '@/api/client';
import { ErrorState, Skeleton } from '@/components/States';
import { useSession } from './useSession';

/**
 * The signed-in part of the app (its routes inside). On a fresh visit the stored refresh token
 * buys an access token (and says who is signed in); without one, or when it is refused, the way is
 * to sign-in. When the API cannot say just now (no network, too many requests), the session is kept
 * and the screen offers to try again. What the person may do is what their staff role gives (and their role in the
 * organization they act in).
 */
export function RequireAuth() {
  const state = useSession();
  const { status, user } = state;
  const location = useLocation();

  const [problem, setProblem] = useState<unknown>(null);

  useEffect(() => {
    if (status === 'unknown') resumeSession().catch(setProblem);
  }, [status]);

  if (status === 'unknown')
    return problem ? (
      <main className="flex min-h-screen items-center justify-center">
        <ErrorState
          error={problem}
          onRetry={() => {
            setProblem(null);
            resumeSession().catch(setProblem);
          }}
        />
      </main>
    ) : (
      <Skeleton rows={6} />
    );
  if (status === 'signed-out' || !user)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return (
    <PermissionsProvider permissions={permissionsIn(state)} isAdmin={user.isAdmin}>
      <Outlet />
    </PermissionsProvider>
  );
}
