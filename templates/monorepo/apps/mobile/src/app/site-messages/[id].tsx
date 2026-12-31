import { StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ago, mobile } from '@starter/shared';
import {
  Button,
  Card,
  ErrorState,
  Facts,
  FormError,
  ScrollScreen,
  Section,
  Skeleton,
  Text,
} from '@/components/common';
import { useSiteMessageData } from '@/hooks/useSiteMessagesData';
import { space } from '@/theme';

/** One message from the site: what they wrote, and answering them from this phone. */
export default function SiteMessageScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useSiteMessageData(id);
  const m = d.message;
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: m?.name ?? '' }} />
      {!m ? (
        d.error ? (
          <ErrorState message={d.error} onRetry={() => void d.retry()} />
        ) : (
          <Skeleton rows={4} />
        )
      ) : (
        <>
          <Card style={styles.gap}>
            <Text variant="lead" weight="semibold" display accessibilityRole="header" start>
              {m.subject ?? m.form?.name ?? t('cms.messages.noSubject')}
            </Text>
            <Text variant="caption" color="faint" start>
              {t('cms.messages.sent', { name: m.name, when: ago(m.createdAt) })}
            </Text>
            {m.answers.length > 0 ? (
              m.answers.map((a) => (
                <View key={a.field}>
                  <Text variant="small" color="muted" start>
                    {a.label}
                  </Text>
                  <Text weight="medium" start selectable>
                    {a.kind === 'mobile' ? mobile(a.value) : a.value}
                  </Text>
                </View>
              ))
            ) : (
              <Text start selectable color={m.body ? 'ink' : 'muted'}>
                {m.body || t('cms.messages.noText')}
              </Text>
            )}
          </Card>
          <View style={styles.gap}>
            {d.answer.whatsapp ? (
              <Button
                title={t('contact.whatsapp')}
                icon="whatsapp"
                onPress={d.answer.whatsapp}
                accessibilityLabel={t('contact.whatsappTo', { name: m.name })}
              />
            ) : null}
            {d.answer.call ? (
              <Button
                title={t('contact.call')}
                icon="phone"
                variant="secondary"
                onPress={d.answer.call}
                accessibilityLabel={t('contact.callTo', { name: m.name })}
              />
            ) : null}
            {d.answer.email ? (
              <Button
                title={t('contact.email')}
                icon="mail"
                variant="secondary"
                onPress={d.answer.email}
                accessibilityLabel={t('contact.emailTo', { name: m.name })}
              />
            ) : null}
          </View>
          <Section title={t('cms.messages.from')}>
            <Card>
              <Facts
                facts={[
                  [t('cms.messages.name'), m.name],
                  [t('cms.messages.mobile'), m.mobile && mobile(m.mobile)],
                  [t('cms.messages.email'), m.email],
                  [t('cms.messages.page'), m.page?.title],
                  [t('cms.messages.form'), m.form?.name],
                ]}
              />
            </Card>
          </Section>
          <FormError message={d.failure} />
          {d.mayUpdate ? (
            <Button
              title={t(d.unread ? 'cms.messages.markRead' : 'cms.messages.markNew')}
              variant="ghost"
              onPress={d.toggleRead}
              loading={d.busy === 'mark'}
            />
          ) : null}
          {d.mayRemove ? (
            <Button
              title={t('common.delete')}
              variant="danger"
              onPress={d.remove}
              loading={d.busy === 'remove'}
            />
          ) : null}
        </>
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({ gap: { gap: space.md } });
