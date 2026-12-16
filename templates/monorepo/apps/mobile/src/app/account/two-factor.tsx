import { Image, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Card,
  Chip,
  FormError,
  Note,
  ScrollScreen,
  Text,
  TextField,
} from '@/components/common';
import { useTwoFactorData } from '@/hooks/useTwoFactorData';
import { colors, radii, space } from '@/theme';

export default function TwoFactorScreen() {
  const { t } = useTranslation();
  const f = useTwoFactorData();

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('account.twoFactor.title') }} />
      {f.recoveryCodes ? (
        <Card style={styles.card}>
          <Text weight="semibold" display accessibilityRole="header">
            {t('account.twoFactor.recoveryTitle')}
          </Text>
          <Text color="muted">{t('account.twoFactor.recoveryText')}</Text>
          <View style={styles.codes} accessibilityLabel={t('account.twoFactor.recoveryTitle')}>
            {f.recoveryCodes.map((c) => (
              <Text key={c} numeric center selectable weight="semibold" style={styles.code}>
                {c}
              </Text>
            ))}
          </View>
          <Button
            title={t('mobile.account.shareCodes')}
            variant="secondary"
            onPress={() => void f.shareCodes()}
          />
          <Button title={t('account.twoFactor.saved')} onPress={() => void f.saved()} />
        </Card>
      ) : f.setup ? (
        <Card style={styles.card}>
          <Text color="muted">{t('mobile.account.openAppHint')}</Text>
          <Button
            title={t('mobile.account.openApp')}
            icon="lock"
            onPress={() => void f.openApp()}
          />
          <Image
            source={{ uri: f.setup.qrCode }}
            style={styles.qr}
            accessibilityLabel={t('account.twoFactor.qr')}
          />
          <Text variant="small" color="faint">
            {t('account.twoFactor.secret')}
          </Text>
          <View style={styles.secret}>
            <Text numeric center selectable>
              {f.setup.secret}
            </Text>
          </View>
          <TextField
            label={t('account.twoFactor.code')}
            value={f.code}
            onChangeText={f.setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            onSubmitEditing={() => void f.enable()}
          />
          <FormError message={f.failure} />
          <Button
            title={t('account.twoFactor.confirm')}
            onPress={() => void f.enable()}
            loading={f.busy}
          />
          <Button title={t('common.cancel')} variant="ghost" onPress={f.cancel} />
        </Card>
      ) : (
        <Card style={styles.card}>
          {f.on ? <Chip tone="brand" label={t('users.twoFactor')} /> : null}
          <Note text={t(f.on ? 'account.twoFactor.on' : 'account.twoFactor.off')} />
          {f.on ? (
            <>
              <TextField
                label={t('account.twoFactor.disableCode')}
                hint={t('mobile.account.disableHint')}
                value={f.code}
                onChangeText={f.setCode}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
              />
              <FormError message={f.failure} />
              <Button
                title={t('account.twoFactor.disable')}
                variant="danger"
                onPress={() => void f.disable()}
                loading={f.busy}
              />
            </>
          ) : (
            <>
              <FormError message={f.failure} />
              <Button
                title={t('account.twoFactor.enable')}
                icon="lock"
                onPress={() => void f.start()}
                loading={f.busy}
              />
            </>
          )}
        </Card>
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  qr: {
    width: 200,
    height: 200,
    alignSelf: 'center',
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  secret: { backgroundColor: colors.sunken, borderRadius: radii.md, padding: space.md },
  codes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space.sm,
    backgroundColor: colors.sunken,
    borderRadius: radii.md,
    padding: space.md,
  },
  code: { width: '50%' },
});
