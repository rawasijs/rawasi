import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Member } from '@starter/api-types';
import { Avatar, Chip, ListRow, Text } from '@/components/common';
import { space } from '@/theme';

/** A member: name and email, their teams, and their role in the organization. */
export function MemberRow({
  member,
  me,
  onPress,
}: {
  member: Member;
  me: boolean;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const teams = member.teams.map((team) => team.name).join('، ');
  return (
    <ListRow onPress={onPress} accessibilityLabel={member.name}>
      <View style={styles.row}>
        <Avatar name={member.name} />
        <View style={styles.flex}>
          <Text weight="semibold" numberOfLines={1} start>
            {member.name} {me ? t('common.you') : ''}
          </Text>
          <Text variant="small" color="muted" numberOfLines={1} start>
            {member.email}
          </Text>
          {teams ? (
            <Text variant="caption" color="faint" numberOfLines={1} start>
              {teams}
            </Text>
          ) : null}
        </View>
        <Chip tone={member.role.isOwner ? 'brand' : 'plain'} label={member.role.name} />
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
});
