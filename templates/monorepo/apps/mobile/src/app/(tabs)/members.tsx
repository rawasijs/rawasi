import { useTranslation } from 'react-i18next';
import { IconButton, PagedList, ScreenHeader, SearchBar, TabScreen } from '@/components/common';
import { MemberRow } from '@/components/features/members/MemberRow';
import { useMembersData } from '@/hooks/useMembersData';

export default function MembersScreen() {
  const { t } = useTranslation();
  const list = useMembersData();
  return (
    <TabScreen>
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(m) => m.id}
        renderItem={(m) => {
          const me = m.userId === list.meId;
          return (
            <MemberRow
              member={m}
              me={me}
              onPress={list.canChange && !me ? () => list.open(m.id) : undefined}
            />
          );
        }}
        header={
          <>
            <ScreenHeader
              title={t('members.title')}
              actions={
                list.canInvite ? (
                  <IconButton
                    icon="mail"
                    label={t('members.invite')}
                    onPress={list.invite}
                    color="brand"
                  />
                ) : undefined
              }
            />
            <SearchBar
              value={list.filters.search}
              onSearch={list.setSearch}
              placeholder={t('members.searchPlaceholder')}
            />
          </>
        }
        empty={{
          title: list.filters.search ? t('members.noMatch') : t('members.empty'),
          action: list.canInvite ? { title: t('members.invite'), onPress: list.invite } : undefined,
        }}
        onRefresh={() => void list.refresh()}
        onMore={() => void list.loadMore()}
        onRetry={() => void list.retry()}
      />
    </TabScreen>
  );
}
