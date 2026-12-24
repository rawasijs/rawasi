import { useTranslation } from 'react-i18next';
import type { ExemptionReason as Reason } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Combobox } from '@/components/Combobox';
import { queryOf, useChosenName } from '@/components/records/lookup';
import type { Untaxed } from './values';

/** Why a line carries no tax: one of ZATCA's reasons for its category, as the API lists them. */
export function ExemptionReason({
  category,
  value,
  onChange,
  error,
}: {
  category: Untaxed;
  value: string;
  onChange: (code: string) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const name = useChosenName(
    [...keys.invoicing, 'exemption-reasons', category],
    (q) => api.invoicing.exemptionReasons({ ...q, category }),
    value || undefined,
  );
  return (
    <Combobox<Reason>
      label={t('invoicing.form.exemption', {
        category: t(`invoicing.form.categories.${category}`),
      })}
      value={value || null}
      valueLabel={name}
      placeholder={t('common.pick')}
      searchPlaceholder={t('common.searchPlaceholder')}
      onChange={(r) => onChange(r.id)}
      fetchPage={(q) => api.invoicing.exemptionReasons({ ...queryOf(q), category })}
      getId={(r) => r.id}
      render={(r) => ({ primary: r.label, secondary: <bdi>{r.id}</bdi> })}
      error={error}
    />
  );
}
