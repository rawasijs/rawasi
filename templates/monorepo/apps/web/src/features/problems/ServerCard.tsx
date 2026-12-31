import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ServerHealth } from '@starter/api-types';
import { ago, fileSize, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { Facts } from '@/components/Facts';
import { Card, CardHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';

/** The server at a glance: its last backup, whether one is kept elsewhere, what is left of its disk. */
export function ServerCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.problems, 'server'],
    queryFn: () => api.platform.problems.server(),
  });
  return (
    <Card aria-label={t('problems.server.title')}>
      <CardHeader title={t('problems.server.title')} />
      <div className="px-4 pb-4">
        {q.isPending ? (
          <Skeleton rows={2} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <Health health={q.data} />
        )}
      </div>
    </Card>
  );
}

/** A size inside an Arabic sentence, its number before its unit (Unicode's isolates). */
const apart = (size: string) => `\u2066${size}\u2069`;

function Health({ health: { backups, backup, disk } }: { health: ServerHealth }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      {!backups && <p className="text-sm text-muted">{t('problems.server.elsewhere')}</p>}
      <Facts
        facts={[
          ...(backups
            ? ([
                [
                  t('problems.server.last'),
                  backup?.lastAt ? (
                    ago(backup.lastAt)
                  ) : (
                    <Chip tone="danger">{t('problems.server.none')}</Chip>
                  ),
                ],
                [t('problems.server.size'), backup?.lastAt && fileSize(backup.bytes)],
                [t('problems.server.kept'), backup?.lastAt && whole(backup.count)],
                [t('problems.server.tried'), backup?.restoreTriedAt && ago(backup.restoreTriedAt)],
                [
                  t('problems.server.offsite'),
                  !backup?.offsite ? (
                    <span className="text-amber">{t('problems.server.offsiteOff')}</span>
                  ) : backup.offsiteAt ? (
                    ago(backup.offsiteAt)
                  ) : (
                    t('problems.server.offsiteNever')
                  ),
                ],
              ] as const)
            : []),
          [
            t('problems.server.disk'),
            disk && (
              <span className={disk.low ? 'font-semibold text-danger' : undefined}>
                {t('problems.server.free', {
                  free: apart(fileSize(disk.free)),
                  total: apart(fileSize(disk.total)),
                })}
              </span>
            ),
          ],
        ]}
      />
    </div>
  );
}
