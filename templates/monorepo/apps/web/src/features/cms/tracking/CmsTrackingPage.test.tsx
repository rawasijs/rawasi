import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpError } from '@rawasi/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsTracking } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsTrackingPage } from './CmsTrackingPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    site: { details: vi.fn() },
    cms: {
      tracking: { get: vi.fn(), save: vi.fn() },
      links: { list: vi.fn(), target: vi.fn() },
    },
  },
}));

const privacy = {
  path: '/privacy',
  kind: 'page',
  state: 'open',
  title: 'سياسة الخصوصية',
  locale: 'ar',
  id: 'p1',
} as const;
const tracking: CmsTracking = {
  codes: { ga4: 'G-AB12CD34' },
  consent: { mode: 'ask', text: null, link: '/privacy' },
  links: [privacy],
};
const show = () => renderScreen(<CmsTrackingPage />, { path: '/cms/tracking' });
const save = () => userEvent.click(screen.getByRole('button', { name: 'احفظ' }));

describe('what measures the site’s visitors', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.site.details).mockRejectedValue(new Error('offline'));
    vi.mocked(api.cms.tracking.get).mockResolvedValue(tracking);
    vi.mocked(api.cms.tracking.save)
      .mockReset()
      .mockImplementation(({ codes, consent }) =>
        Promise.resolve({
          codes,
          consent: { ...consent, text: consent.text ?? null, link: consent.link ?? null },
          links: [privacy],
        }),
      );
  });

  it('reads the code out of what a platform gives to paste, and asks for its labels after it', async () => {
    const { api } = await import('@/api/client');
    show();
    const platforms = await screen.findByRole('region', { name: 'المنصات' });
    // Connected: its code in sight, without opening it.
    expect(within(platforms).getByText('G-AB12CD34')).toBeInTheDocument();
    expect(within(platforms).getAllByText('مربوطة')).toHaveLength(1);
    await userEvent.click(within(platforms).getByRole('button', { name: 'عدّل ربط Google' }));
    expect(screen.queryByLabelText('تحويل: إرسال النموذج')).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('حساب Google Ads'));
    await userEvent.paste("gtag('config', 'AW-12345678901');");
    expect(screen.getByLabelText('حساب Google Ads')).toHaveValue('AW-12345678901');
    await userEvent.click(screen.getByLabelText('تحويل: إرسال النموذج'));
    await userEvent.paste("gtag('event', 'conversion', {'send_to': 'AW-12345678901/aBcDeFgHiJ'});");

    await userEvent.click(
      within(platforms).getByRole('button', { name: 'اربط ميتا: فيسبوك وإنستغرام' }),
    );
    await userEvent.type(screen.getByLabelText('معرّف البكسل'), '123456789012345');
    await save();
    await waitFor(() =>
      expect(api.cms.tracking.save).toHaveBeenCalledWith({
        codes: {
          ...{ ga4: 'G-AB12CD34', googleAds: 'AW-12345678901', googleAdsLead: 'aBcDeFgHiJ' },
          metaPixel: '123456789012345',
        },
        consent: { mode: 'ask', text: null, link: '/privacy' },
      }),
    );
    expect(await screen.findByText('حُفظ، ويظهر في الموقع خلال دقيقة.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });

  it('chooses how visitors are asked, in words over the site’s own, and names the privacy page', async () => {
    const { api } = await import('@/api/client');
    show();
    const consent = await screen.findByRole('region', { name: 'موافقة الزائر' });
    expect(within(consent).getByText('سياسة الخصوصية')).toBeInTheDocument();
    expect(within(consent).getByLabelText('نص الشريط')).toHaveAttribute(
      'placeholder',
      expect.stringContaining('لا تعمل إلا بموافقتك'),
    );
    await userEvent.click(within(consent).getByRole('radio', { name: /من أول زيارة، مع إشعار/ }));
    const text = within(consent).getByLabelText('نص الشريط');
    expect(text).toHaveAttribute('placeholder', expect.stringContaining('ويمكنك إيقافها'));
    await userEvent.type(text, 'نقيس زياراتك.');
    await userEvent.click(within(consent).getByRole('button', { name: 'أزل الرابط' }));
    await save();
    await waitFor(() =>
      expect(api.cms.tracking.save).toHaveBeenCalledWith({
        codes: { ga4: 'G-AB12CD34' },
        consent: { mode: 'notice', text: { ar: 'نقيس زياراتك.', en: null }, link: null },
      }),
    );
    // Nothing to say where nobody is asked.
    await userEvent.click(within(consent).getByRole('radio', { name: /بلا سؤال ولا إشعار/ }));
    expect(within(consent).queryByLabelText('نص الشريط')).not.toBeInTheDocument();
  });

  it('opens the platform whose code was refused, with why under it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.tracking.save).mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'بيانات غير صحيحة',
        errors: [{ code: 'VALIDATION_ERROR', field: 'codes.gtm', message: 'مثل GTM-AB12CD3' }],
      }),
    );
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'عدّل ربط Google' }));
    await userEvent.type(screen.getByLabelText('Google Tag Manager'), 'GTM');
    // Its name goes by the triggers made there.
    expect(screen.getByRole('region', { name: 'ما تعرفه المنصات المربوطة' })).toHaveTextContent(
      'contact',
    );
    await userEvent.click(screen.getByRole('button', { name: 'عدّل ربط Google' }));
    expect(screen.queryByLabelText('Google Tag Manager')).not.toBeInTheDocument();
    await save();
    expect(await screen.findByText('مثل GTM-AB12CD3')).toBeInTheDocument();
    expect(screen.getByLabelText('Google Tag Manager')).toHaveValue('GTM');
  });
});
