import { campaignKey, SOURCE_LIMITS } from '@rawasi/marketing';
import { useTranslation } from 'react-i18next';
import type { CampaignOption } from '@starter/api-types';
import { api } from '@/api/client';
import { Combobox } from '@/components/Combobox';
import { queryOf } from '@/components/records/lookup';

/**
 * The campaign a page, an advert's bill or a link belongs to: one known already, or a new one by
 * the name typed there. One campaign is one name everywhere, so what it cost meets what it brought.
 */
export function CampaignField({
  value,
  onChange,
  hint,
  error,
}: {
  /** Its name as people read it; empty for none. */
  value: string;
  onChange: (name: string) => void;
  hint?: string;
  error?: string;
}) {
  const { t } = useTranslation();
  const none = t('marketing.noCampaign');
  return (
    <Combobox<CampaignOption>
      label={t('marketing.campaign')}
      hint={hint}
      error={error}
      value={campaignKey(value) || null}
      valueLabel={value || undefined}
      placeholder={none}
      searchPlaceholder={t('marketing.findCampaign')}
      none={{ label: none, onPick: () => onChange('') }}
      create={{
        label: (name) => t('marketing.newCampaign', { name }),
        is: (campaign, name) => campaign.id === campaignKey(name),
        onPick: (name) => onChange(name.slice(0, SOURCE_LIMITS.utmCampaign)),
      }}
      fetchPage={(q) => api.marketing.campaigns.lookup(queryOf(q))}
      getId={(campaign) => campaign.id}
      render={(campaign) => ({ primary: campaign.label })}
      onChange={(campaign) => onChange(campaign.label)}
    />
  );
}
