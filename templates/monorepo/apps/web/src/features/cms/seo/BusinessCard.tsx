import { useState } from 'react';
import { pointOfMapLink } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import type { CmsSeoSettings } from '@starter/api-types';
import { Button } from '@/components/Button';
import { Field, Input, Select } from '@/components/Field';
import { Card, CardHeader } from '@/components/Layout';
import { fieldError } from '@/lib/errors';
import { HoursEditor } from './HoursEditor';

type Business = CmsSeoSettings['business'];

const PRICES = [
  ['$', 'cms.seo.business.prices.low'],
  ['$$', 'cms.seo.business.prices.mid'],
  ['$$$', 'cms.seo.business.prices.high'],
  ['$$$$', 'cms.seo.business.prices.top'],
] as const;

/**
 * Where a business people visit is and when it is open: its hours (rows of days and times), its
 * point on the map (a Google Maps link pasted, or the two numbers), its city and its prices.
 */
export function BusinessCard({
  value,
  onChange,
  error,
}: {
  value: Business;
  onChange: (business: Business) => void;
  error: unknown;
}) {
  const { t } = useTranslation();
  const [link, setLink] = useState('');
  const [wrongLink, setWrongLink] = useState(false);
  const set = (patch: Partial<Business>) => onChange({ ...value, ...patch });
  return (
    <Card className="flex flex-col gap-4 pb-4">
      <CardHeader title={t('cms.seo.business.title')} />
      <p className="-mt-2 px-4 text-muted">{t('cms.seo.business.hint')}</p>
      <div className="px-4">
        <HoursEditor
          hours={value.hours}
          onChange={(hours) => set({ hours })}
          error={error}
          path="business.hours"
        />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3 px-4">
        <Field
          label={t('cms.seo.business.map')}
          hint={
            wrongLink
              ? undefined
              : value.geo
                ? // Not `lng`: i18next reads it as a language.
                  t('cms.seo.business.at', { latitude: value.geo.lat, longitude: value.geo.lng })
                : t('cms.seo.business.mapHint')
          }
          error={wrongLink ? t('cms.seo.business.mapWrong') : fieldError(error, 'business.geo')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              value={link}
              placeholder="https://www.google.com/maps/…"
              onChange={(e) => {
                setLink(e.target.value);
                const point = e.target.value.trim() ? pointOfMapLink(e.target.value) : null;
                setWrongLink(Boolean(e.target.value.trim()) && !point);
                if (point) set({ geo: point });
              }}
            />
          )}
        </Field>
        <Field label={t('cms.seo.business.city')} error={fieldError(error, 'business.city')}>
          {(p) => (
            <Input
              {...p}
              value={value.city ?? ''}
              placeholder={t('cms.seo.business.cityExample')}
              onChange={(e) => set({ city: e.target.value || null })}
            />
          )}
        </Field>
        <Field label={t('cms.seo.business.price')}>
          {(p) => (
            <Select
              {...p}
              value={value.priceRange ?? ''}
              onChange={(e) => set({ priceRange: e.target.value || null })}
            >
              <option value="">{t('cms.seo.business.noPrice')}</option>
              {PRICES.map(([x, words]) => (
                <option key={x} value={x}>
                  {x} · {t(words)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {value.geo && (
        <Button variant="ghost" className="mx-4 self-start" onClick={() => set({ geo: null })}>
          {t('cms.seo.business.clearMap')}
        </Button>
      )}
    </Card>
  );
}
