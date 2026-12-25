import { useTranslation } from 'react-i18next';
import type { MarketingSpend } from '@starter/api-types';
import { money } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:feature attachments
import { Attachments } from '@/components/Attachments';
// rawasi:end attachments
import { ChoiceField, MoneyField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  // rawasi:feature attachments
  AsideCard,
  // rawasi:end attachments
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { CampaignField } from '../CampaignField';
import { CHANNEL_OPTIONS, channelName } from '../channels';
import { spendCheck, SPENDS, SPENDS_KEY, spendStart } from './spend';

/** One bill of an advert: where, how much, over which days, and for which campaign. */
export function SpendPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={SPENDS_KEY}
      read={api.marketing.spends.get}
      back={{ to: SPENDS, label: t('marketing.spends.title') }}
    >
      {(spend, back) => <SpendRecord spend={spend} back={back} />}
    </OpenRecord>
  );
}

function SpendRecord({ spend, back }: { spend: MarketingSpend | undefined; back: ListLink }) {
  const { t } = useTranslation();
  // The report, and the campaigns' names, are of what is written here.
  const also = [keys.marketing];
  const form = useRecord({
    row: spend,
    start: spendStart,
    check: spendCheck,
    create: api.marketing.spends.create,
    update: api.marketing.spends.update,
    queryKey: SPENDS_KEY,
    also,
  });
  const perClick = spend?.clicks ? Math.round(spend.amount / spend.clicks) : null;
  return (
    <RecordPage
      resource="marketing-spends"
      queryKey={SPENDS_KEY}
      row={spend}
      form={form}
      back={back}
      title={spend ? channelName(spend.channel) : t('marketing.spends.add')}
      subtitle={spend?.campaign && <bdi>{spend.campaign}</bdi>}
      submit={t('marketing.spends.add')}
      again
      remove={
        spend && {
          run: () => api.marketing.spends.remove(spend.id),
          title: t('records.removeTitle', { name: channelName(spend.channel) }),
          text: t('marketing.spends.removeText'),
        }
      }
      aside={
        spend && (
          <>
            <AboutCard
              row={spend}
              facts={[
                [
                  t('marketing.spends.perClick'),
                  perClick === null ? null : `${money(perClick)} ${t('common.sar')}`,
                ],
              ]}
            />
            {/* rawasi:feature attachments */}
            <AsideCard>
              <Attachments entityType="marketing-spends" entityId={spend.id} />
            </AsideCard>
            {/* rawasi:end attachments */}
          </>
        )
      }
    >
      <FormSection title={t('records.details')}>
        <ChoiceField
          form={form}
          name="channel"
          label={t('marketing.channel')}
          empty={t('common.pick')}
          options={CHANNEL_OPTIONS}
        />
        <CampaignField
          value={form.values.campaign}
          onChange={(name) => form.set('campaign', name)}
          hint={t('marketing.spends.campaignHint')}
          error={form.error('campaign')}
        />
        <MoneyField form={form} name="amount" label={t('marketing.spends.amount')} />
        <div className="grid min-w-0 grid-cols-2 items-start gap-3">
          <TextField
            form={form}
            name="startsOn"
            type="date"
            ltr
            label={t('marketing.spends.startsOn')}
          />
          <TextField
            form={form}
            name="endsOn"
            type="date"
            ltr
            label={t('marketing.spends.endsOn')}
          />
        </div>
      </FormSection>
      <FormSection title={t('marketing.spends.seen')} hint={t('marketing.spends.seenHint')}>
        <TextField form={form} name="clicks" numeric label={t('marketing.spends.clicks')} />
        <TextField
          form={form}
          name="impressions"
          numeric
          label={t('marketing.spends.impressions')}
        />
        <TextField
          form={form}
          name="note"
          wide
          rows={3}
          optional
          label={t('marketing.spends.note')}
          maxLength={5000}
        />
      </FormSection>
    </RecordPage>
  );
}
