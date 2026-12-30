import { useTranslation } from 'react-i18next';
import type { QueryKey } from '@tanstack/react-query';
import type { LookupRow } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Combobox } from '@/components/Combobox';
import { labelOf, queryOf, useChosenName, type LookupPage } from '@/components/records/lookup';

/**
 * The lists a section's `pick` field chooses from, by its `from`. A list of the project's own is a
 * line here, and one in the API's `LISTS` (`modules/cms/common/content.repository.ts`).
 */
const PICKS: Record<string, { key: QueryKey; read: LookupPage }> = {
  forms: { key: keys.cms.forms, read: (q) => api.cms.forms.lookup(q) },
};

/** A record of one of the lists, found by its name; `none` is what no record means. */
export function PickField({
  from,
  label,
  hint,
  error,
  none,
  value,
  onChange,
}: {
  from: string;
  label: string;
  hint?: string;
  error?: string;
  none?: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const list = PICKS[from];
  const name = useChosenName(
    list?.key ?? [from],
    (q) => list!.read(q),
    list && value ? value : undefined,
  );
  if (!list) return null;
  return (
    <Combobox<LookupRow>
      label={label}
      hint={hint}
      error={error}
      value={value || null}
      valueLabel={value ? name : none}
      placeholder={t('common.pick')}
      searchPlaceholder={t('common.searchPlaceholder')}
      onChange={(row) => onChange(row.id)}
      none={none ? { label: none, onPick: () => onChange('') } : undefined}
      fetchPage={(q) => list.read(queryOf(q))}
      getId={(row) => row.id}
      render={(row) => ({ primary: labelOf(row) })}
    />
  );
}
