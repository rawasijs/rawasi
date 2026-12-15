import { useTranslation } from 'react-i18next';
import { USER_STATUSES } from '@starter/shared';
import {
  IconButton,
  PagedList,
  ScreenHeader,
  SearchBar,
  Segmented,
  TabScreen,
} from '@/components/common';
import { UserRow } from '@/components/features/users/UserRow';
import { useUsersData } from '@/hooks/useUsersData';

export default function UsersScreen() {
  const { t } = useTranslation();
  const list = useUsersData();
  return (
    <TabScreen>
      <PagedList
        items={list.items}
        status={list.status}
        error={list.error}
        total={list.total}
        keyOf={(u) => u.id}
        renderItem={(u) => (
          <UserRow
            user={u}
            me={u.id === list.meId}
            onPress={list.canUpdate ? () => list.open(u.id) : undefined}
          />
        )}
        header={
          <>
            <ScreenHeader
              title={t('users.title')}
              actions={
                list.canCreate ? (
                  <IconButton icon="plus" label={t('users.add')} onPress={list.add} color="brand" />
                ) : undefined
              }
            />
            <SearchBar
              value={list.filters.search}
              onSearch={list.setSearch}
              placeholder={t('users.searchPlaceholder')}
            />
            <Segmented
              label={t('users.filter')}
              value={list.filters.status}
              options={USER_STATUSES.map((s) => ({ value: s, label: t(`users.status.${s}`) }))}
              onChange={list.setStatus}
            />
          </>
        }
        empty={{
          title:
            list.filters.search || list.filters.status !== 'all'
              ? t('users.noMatch')
              : t('users.empty'),
          action: list.canCreate ? { title: t('users.add'), onPress: list.add } : undefined,
        }}
        onRefresh={() => void list.refresh()}
        onMore={() => void list.loadMore()}
        onRetry={() => void list.retry()}
      />
    </TabScreen>
  );
}
