import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Button,
  FormError,
  LookupPicker,
  ScrollScreen,
  TextField,
  Toggle,
} from '@/components/common';
import { useUserFormData } from '@/hooks/useUserFormData';

export default function UserFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const f = useUserFormData(id);
  const title = f.editing ? t('users.form.editTitle', { name: f.name }) : t('users.form.newTitle');

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title }} />
      <TextField
        label={t('users.form.name')}
        value={f.values.name}
        onChangeText={f.set('name')}
        error={f.errors.name}
      />
      <TextField
        label={t('users.form.email')}
        value={f.values.email}
        onChangeText={f.set('email')}
        error={f.errors.email}
        hint={f.editing ? t('users.form.emailFixed') : undefined}
        editable={!f.editing}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <TextField
        label={`${t('users.form.mobile')} ${t('common.optional')}`}
        value={f.values.mobile}
        onChangeText={f.set('mobile')}
        error={f.errors.mobile}
        hint={t('users.form.mobileHint')}
        keyboardType="phone-pad"
        placeholder="05xxxxxxxx"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <TextField
        label={t(f.editing ? 'users.form.newPassword' : 'users.form.password')}
        value={f.values.password}
        onChangeText={f.set('password')}
        error={f.errors.password}
        hint={t(f.editing ? 'users.form.newPasswordHint' : 'users.form.passwordHint')}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      {!f.self && (
        <>
          <LookupPicker
            label={t('users.form.role')}
            placeholder={t('users.form.rolePlaceholder')}
            searchPlaceholder={t('users.form.roleSearch')}
            value={f.role}
            onChange={f.setRole}
            load={f.loadRoles}
            toOption={f.toRoleOption}
          />
          {f.editing && (
            <Toggle
              label={t('users.form.active')}
              value={f.values.isActive}
              onChange={f.setActive}
            />
          )}
        </>
      )}
      <FormError message={f.failure} />
      <Button
        title={f.editing ? t('common.save') : t('users.form.submitNew')}
        onPress={() => void f.save()}
        loading={f.busy}
      />
    </ScrollScreen>
  );
}
