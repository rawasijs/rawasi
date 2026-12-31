import { useState, type ComponentType } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { Strings } from '@starter/strings';
import { civilDate, COMMA, today } from '@starter/shared';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { PageHeader } from '@/components/Layout';
import { SortableList } from '@/components/Sortable';
import { Switch } from '@/components/Switch';
// rawasi:feature audit
import { ActivityCard } from '@/features/audit/ActivityCard';
// rawasi:end audit
// rawasi:feature accounts
import { useSession } from '@/features/auth/useSession';
// rawasi:end accounts
// rawasi:feature cms
import { ChecklistCard } from '@/features/cms/home/ChecklistCard';
import { MessagesCard } from '@/features/cms/home/MessagesCard';
import { VisitsCard } from '@/features/cms/home/VisitsCard';
// rawasi:end cms
// rawasi:feature approvals
import { WaitingCard } from '@/features/approvals/WaitingCard';
// rawasi:end approvals
// rawasi:feature follow-ups
import { MyFollowUpsCard } from '@/features/follow-ups/MyFollowUpsCard';
// rawasi:end follow-ups
// rawasi:feature marketing
import { CampaignsHomeCard } from '@/features/marketing/pages/CampaignsHomeCard';
// rawasi:end marketing
import { usePreference } from '@/lib/preference';
import { arrange, type Placed } from './arrangement';
import { AttentionCard, FiguresCard, QuickCard } from './cards';
import { useAttention } from './useAttention';

type BlockId = keyof Strings['home']['blocks'];
interface Block {
  id: BlockId;
  Card: ComponentType;
  /** In the narrow column beside the wide one, on a wide screen. */
  side?: boolean;
  permission?: string;
}

/** The page's cards in the order a person first sees them. Add the project's own. */
const BLOCKS: Block[] = [
  { id: 'figures', Card: FiguresCard },
  { id: 'attention', Card: AttentionCard, side: true },
  // rawasi:feature cms
  { id: 'checklist', Card: ChecklistCard, side: true, permission: 'cms-settings:view' },
  // rawasi:end cms
  { id: 'quick', Card: QuickCard, side: true },
  // rawasi:feature approvals
  { id: 'approvals', Card: WaitingCard, permission: 'approvals:view' },
  // rawasi:end approvals
  // rawasi:feature follow-ups
  { id: 'followUps', Card: MyFollowUpsCard, permission: 'follow-ups:view' },
  // rawasi:end follow-ups
  // rawasi:feature cms
  { id: 'visits', Card: VisitsCard, permission: 'cms-pages:view' },
  { id: 'messages', Card: MessagesCard, permission: 'cms-messages:view' },
  // rawasi:end cms
  // rawasi:feature marketing
  { id: 'campaigns', Card: CampaignsHomeCard, permission: 'cms-pages:view' },
  // rawasi:end marketing
  // rawasi:feature audit
  { id: 'activity', Card: ActivityCard, permission: 'audit:view' },
  // rawasi:end audit
];

/**
 * The first page: what waits for the person and how things stand, in cards they put in their own
 * order (kept in this browser).
 */
export function HomePage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [saved, setSaved] = usePreference<Placed[]>('app.home', []);
  const [arranging, setArranging] = useState(false);
  const waiting = useAttention().length;
  // rawasi:feature accounts
  const { user } = useSession();
  // rawasi:end accounts
  const open = BLOCKS.filter((b) => !b.permission || can(b.permission));
  const placed = arrange(
    open.map((b) => b.id),
    saved,
  );
  const shown = placed.flatMap((p, order) => {
    const block = open.find((b) => b.id === p.id);
    return block && !p.hidden ? [{ ...block, order }] : [];
  });
  const columns = [shown.filter((b) => !b.side), shown.filter((b) => b.side)].filter(
    (c) => c.length > 0,
  );
  // The greeting by name when someone is signed in.
  const greeting =
    [
      // rawasi:feature accounts
      user && t('home.greeting', { name: user.name }),
      // rawasi:end accounts
    ].find(Boolean) ?? t('home.welcome');

  return (
    <>
      <PageHeader
        title={
          <>
            {/* A name in English must not pull the count after it to its side. */}
            <bdi>{greeting}</bdi>
            {waiting > 0 && `${COMMA}${t('home.waitingCount', { count: waiting })}`}
          </>
        }
        subtitle={civilDate(today())}
        actions={
          <Button variant="secondary" icon="settings" onClick={() => setArranging(true)}>
            {t('home.arrange')}
          </Button>
        }
      />
      {/* One column in the person's order on a phone (the columns dissolve), two on a wide screen. */}
      <div
        className={`flex flex-col gap-5 lg:grid lg:items-start ${columns.length > 1 ? 'lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]' : ''}`}
      >
        {columns.map((column, i) => (
          <div key={i} className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            {column.map(({ id, Card, order }) => (
              <div key={id} style={{ order }} className="min-w-0 empty:hidden">
                <Card />
              </div>
            ))}
          </div>
        ))}
      </div>
      <Dialog open={arranging} title={t('home.arrange')} onClose={() => setArranging(false)}>
        <p className="text-muted">{t('home.arrangeHint')}</p>
        <SortableList
          items={placed}
          nameOf={(p) => t(`home.blocks.${p.id as BlockId}`)}
          onReorder={setSaved}
        >
          {(p) => (
            <Switch
              checked={!p.hidden}
              onChange={(on) =>
                setSaved(placed.map((x) => (x.id === p.id ? { ...x, hidden: !on } : x)))
              }
            >
              {t(`home.blocks.${p.id as BlockId}`)}
            </Switch>
          )}
        </SortableList>
        <div className="flex justify-between gap-2.5">
          <Button variant="ghost" onClick={() => setSaved([])} disabled={saved.length === 0}>
            {t('home.reset')}
          </Button>
          <Button onClick={() => setArranging(false)}>{t('common.done')}</Button>
        </div>
      </Dialog>
    </>
  );
}
