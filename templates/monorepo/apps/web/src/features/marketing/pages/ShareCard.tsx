import { useId, useState } from 'react';
import { CAMPAIGN_LINK_KEYS, campaignLink, type CampaignLinkKey } from '@rawasi/marketing';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import type { MarketingPage } from '@starter/api-types';
import { Button } from '@/components/Button';
import { CopyButton } from '@/components/CopyButton';
import { Icon } from '@/components/Icon';
import { Card } from '@/components/Layout';
import { QrCode } from '@/components/QrCode';
import { legible } from '@/features/cms/links/words';
import { saveFile } from '@/lib/save-file';

/** The page's address for each place it is shared in, so a request says where it came from. */
export function ShareCard({ page, campaign }: { page: MarketingPage; campaign: string }) {
  const { t } = useTranslation();
  const name = useId();
  const [place, setPlace] = useState<CampaignLinkKey>('snapchat');
  const link = campaignLink(page.url, place, campaign);
  const download = async () => {
    // The quiet edge a printed code is read by.
    const svg = await QRCode.toString(link, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
    saveFile(new Blob([svg], { type: 'image/svg+xml' }), `${page.slug}-${place}.svg`);
  };
  return (
    <Card aria-labelledby={`${name}-title`} className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 id={`${name}-title`} className="font-display text-[16.5px] font-semibold">
          {t('marketing.pages.share.title')}
        </h2>
        <p className="text-[13.5px] text-muted">{t('marketing.pages.share.hint')}</p>
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-4">
          <div
            role="radiogroup"
            aria-label={t('marketing.pages.share.place')}
            className="flex flex-wrap gap-2"
          >
            {CAMPAIGN_LINK_KEYS.map((key) => (
              <label
                key={key}
                className={`flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${place === key ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink-2 hover:bg-sunken'}`}
              >
                <input
                  type="radio"
                  name={name}
                  className="sr-only"
                  checked={place === key}
                  onChange={() => setPlace(key)}
                />
                {t(`marketing.pages.places.${key}`)}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-sunken p-2 ps-3.5">
            <bdi
              dir="ltr"
              data-testid="campaign-link"
              className="min-w-0 flex-[1_1_220px] text-[13.5px] break-all text-ink-2"
            >
              {legible(link)}
            </bdi>
            <CopyButton text={link} variant="primary">
              {t('marketing.pages.share.copy')}
            </CopyButton>
          </div>
          {page.state !== 'published' && <Notice>{t('marketing.pages.share.draft')}</Notice>}
          {!campaign && <Notice>{t('marketing.pages.share.noCampaign')}</Notice>}
        </div>
        <div className="flex flex-col items-center gap-2.5 self-start">
          {/* On white in the dark too: a camera reads dark on light. */}
          <div className="rounded-xl border border-line bg-white p-4">
            <QrCode value={link} label={t('marketing.pages.share.qr')} size={148} />
          </div>
          <Button variant="ghost" icon="download" onClick={() => void download()}>
            {t('marketing.pages.share.download')}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Notice({ children }: { children: string }) {
  return (
    <p className="flex items-start gap-2 text-[13.5px] text-ink-2">
      <Icon name="alert" size={17} className="mt-0.5 shrink-0 text-amber" />
      {children}
    </p>
  );
}
