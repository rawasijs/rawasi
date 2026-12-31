import { useTranslation } from 'react-i18next';
import type { ApproverOption } from '@starter/api-types';
import { api } from '@/api/client';
import { Combobox } from '@/components/Combobox';

/** A role, or a person: whoever a step may be given to. */
export function ApproverPicker({
  label,
  placeholder,
  valueLabel,
  peopleOnly = false,
  hidden = [],
  error,
  onPick,
}: {
  label: string;
  placeholder: string;
  valueLabel?: string;
  /** For who stands in for someone: a person, never a role. */
  peopleOnly?: boolean;
  /** Chosen already. */
  hidden?: readonly string[];
  error?: string;
  onPick: (approver: ApproverOption) => void;
}) {
  const { t } = useTranslation();
  return (
    <Combobox<ApproverOption>
      label={label}
      value={null}
      valueLabel={valueLabel}
      placeholder={placeholder}
      searchPlaceholder={t('common.searchPlaceholder')}
      error={error}
      onChange={onPick}
      fetchPage={async ({ search, page, limit }) => {
        const got = await api.approvals.approvers({ search, page, limit });
        return {
          ...got,
          data: got.data.filter(
            (a) => !hidden.includes(a.id) && (!peopleOnly || a.type === 'user'),
          ),
        };
      }}
      getId={(a) => a.id}
      render={(a) => ({
        primary: a.name,
        secondary: a.type === 'role' ? t('approvals.types.role') : (a.note ?? undefined),
      })}
    />
  );
}
