import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linksService, type Mocked } from '../../common/tests/fixtures';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import { TrackingCodesDto } from '../dto/tracking.dto';
import { DEFAULT_TRACKING, readTracking } from '../tracking';
import { CmsTrackingService } from '../tracking.service';

describe('readTracking', () => {
  it('asks visitors first until the staff choose otherwise', () => {
    expect(readTracking(null)).toEqual(DEFAULT_TRACKING);
    expect(readTracking({ consent: { mode: 'off' } })).toEqual({
      codes: {},
      consent: { mode: 'off', text: null, link: null },
    });
  });
});

describe('TrackingCodesDto', () => {
  const read = (codes: Record<string, unknown>) => {
    const dto = plainToInstance(TrackingCodesDto, codes);
    return { dto, wrong: validateSync(dto).map((e) => e.property) };
  };

  it('takes a code alone, or the snippet its platform gives', () => {
    const { dto, wrong } = read({
      ga4: ' G-AB12CD34EF ',
      metaPixel: `<script>fbq('init', '123456789012345');</script>`,
      googleAdsLead: `gtag('event', 'conversion', { send_to: 'AW-12345678901/aBcDeFgH-iJ' });`,
      clarity: '',
    });
    expect(wrong).toEqual([]);
    expect(dto).toEqual({
      ...{ ga4: 'G-AB12CD34EF', metaPixel: '123456789012345' },
      ...{ googleAdsLead: 'aBcDeFgH-iJ', clarity: null },
    });
  });

  it('refuses what could be anything but a code', () => {
    expect(read({ ga4: "G-1');alert(1)//", linkedin: 'abc' }).wrong).toEqual(['ga4', 'linkedin']);
  });
});

describe('CmsTrackingService', () => {
  let settings: Pick<Mocked<ICmsSettingsRepository>, 'find' | 'saveTracking'>;
  let links: Mocked<ICmsLinksService>;
  let service: CmsTrackingService;
  const consent = { mode: 'ask' as const, text: { ar: 'نقيس زياراتك' }, link: '/privacy' };

  beforeEach(() => {
    settings = { find: vi.fn().mockResolvedValue(null), saveTracking: vi.fn() };
    links = linksService();
    service = new CmsTrackingService(
      settings as unknown as ICmsSettingsRepository,
      links as unknown as ICmsLinksService,
    );
  });

  it('gives what is saved, and what the privacy page’s link opens', async () => {
    const target = { path: '/privacy', kind: 'page', state: 'open' };
    settings.find.mockResolvedValue({ tracking: { codes: { gtm: 'GTM-AB12CD3' }, consent } });
    links.targetsOf.mockResolvedValue([target]);
    expect(await service.get()).toEqual({
      codes: { gtm: 'GTM-AB12CD3' },
      consent,
      links: [target],
    });
    expect(links.targetsOf).toHaveBeenCalledWith(['/privacy']);
  });

  it('saves all of it, the link as the site may follow it', async () => {
    await service.update({ codes: {}, consent: { ...consent, link: ' /privacy ' } });
    expect(settings.saveTracking).toHaveBeenCalledWith({ codes: {}, consent });
    await expect(
      service.update({ codes: {}, consent: { ...consent, link: 'javascript:alert(1)' } }),
    ).rejects.toMatchObject({
      status: 400,
      items: [expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'consent.link' })],
    });
    await service.update({ codes: {}, consent: { mode: 'off' } });
    expect(settings.saveTracking).toHaveBeenLastCalledWith({
      codes: {},
      consent: { mode: 'off', link: null },
    });
  });
});
