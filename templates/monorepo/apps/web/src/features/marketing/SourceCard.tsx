import { campaignName } from '@rawasi/marketing';
import { useTranslation } from 'react-i18next';
import type { CmsMessage } from '@starter/api-types';
import { Facts } from '@/components/Facts';
import { AsideCard } from '@/components/records/RecordPage';
import { legible } from '@/features/cms/links/words';
import { channelName } from './channels';

/** Where whoever sent a message came from: the channel, the campaign, and the advert itself. */
export function SourceCard({ source: s }: { source: CmsMessage['source'] }) {
  const { t } = useTranslation();
  // Nobody said: there is no card to read.
  if (!s || !Object.values(s).some(Boolean)) return null;
  return (
    <AsideCard title={t('marketing.source.title')}>
      <Facts
        facts={[
          [t('marketing.channel'), s.channel ? channelName(s.channel) : t('marketing.unknown')],
          [t('marketing.campaign'), s.utmCampaign && campaignName(s.utmCampaign)],
          [t('marketing.source.advert'), s.utmContent],
          [t('marketing.source.words'), s.utmTerm],
          [t('marketing.source.referrer'), s.referrer],
          [
            t('marketing.source.landing'),
            s.landingPath && <bdi dir="ltr">{legible(s.landingPath)}</bdi>,
          ],
        ]}
      />
    </AsideCard>
  );
}
