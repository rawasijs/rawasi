import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, FormError, LookupPicker, ScrollScreen, Text } from '@/components/common';
import { useMemberFormData } from '@/hooks/useMemberFormData';

export default function MemberFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const f = useMemberFormData(id);
  if (!f.member) return null;

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('members.roleForm.title', { name: f.member.name }) }} />
      <Text color="muted">{t('members.roleForm.text')}</Text>
      {f.canChangeRole && (
        <>
          <LookupPicker
            label={t('members.role')}
            placeholder={t('members.defaultRole')}
            searchPlaceholder={t('members.roleSearch')}
            value={f.role}
            onChange={f.setRole}
            load={f.loadRoles}
            toOption={f.toRoleOption}
          />
          <Button
            title={t('members.roleForm.submit')}
            onPress={() => void f.save()}
            loading={f.busy === 'save'}
            disabled={!f.changed}
          />
        </>
      )}
      <FormError message={f.failure} />
      {f.canRemove && (
        <Button
          title={t('members.remove.label', { name: f.member.name })}
          variant="danger"
          onPress={f.remove}
          loading={f.busy === 'remove'}
        />
      )}
    </ScrollScreen>
  );
}
