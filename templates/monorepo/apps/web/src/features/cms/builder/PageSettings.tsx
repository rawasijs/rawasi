import type { SectionCatalog } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import { TabsLine } from '../components/Choice';
import { EntryFields } from '../entries/EntryFields';
import { HistoryCard } from '../entries/HistoryCard';
import type { EntryKind } from '../entries/kinds';
import { LinksCard } from '../entries/LinksCard';
import { PublishCard } from '../entries/PublishCard';
import { SeoFields } from '../entries/SeoFields';
import type { EntryState } from '../entries/useEntry';
import { PAGE_TABS, type PageTab } from './panes';

/** What a page has beside its parts: its address and frame, how search shows it, its publishing and links. */
export function PageSettings({
  kind,
  state,
  catalog,
  tab,
  onTab,
}: {
  kind: EntryKind;
  state: EntryState;
  catalog: SectionCatalog | undefined;
  tab: PageTab;
  onTab: (tab: PageTab) => void;
}) {
  const { t } = useTranslation();
  const { entry, dirty, load, editable } = state;
  return (
    <>
      <TabsLine
        label={t('cms.builder.pageSettings')}
        value={tab}
        options={PAGE_TABS.map((value) => ({ value, label: t(`cms.builder.pageTabs.${value}`) }))}
        onChange={onTab}
      />
      {tab !== 'publish' ? (
        <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-4">
          {tab === 'page' ? (
            <EntryFields kind={kind} state={state} withSummary />
          ) : (
            <SeoFields state={state} catalog={catalog} />
          )}
        </fieldset>
      ) : (
        <>
          <PublishCard kind={kind} entry={entry} dirty={dirty} onChange={load} />
          {entry && <LinksCard kind={kind} entry={entry} />}
          {entry && <HistoryCard kind={kind} entry={entry} onRestore={load} />}
        </>
      )}
    </>
  );
}
