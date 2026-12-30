import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PermissionGroup } from '@starter/api-types';
import { Icon } from '@/components/Icon';
import { PermissionPicker } from '@/features/roles/PermissionPicker';
import { give, take } from '@/features/roles/permissions';
import { levelOf, offeredLevels, permissionsOf } from './access';

/** What a program may do: one of the everyday choices, or picked one by one. */
export function AccessChoice({
  groups,
  value,
  onChange,
  only,
}: {
  groups: PermissionGroup[];
  value: string[];
  onChange: (next: string[]) => void;
  /** Nothing past these may be given: a program of someone else's, which only loses. */
  only?: readonly string[];
}) {
  const { t } = useTranslation();
  const name = useId();
  const [byHand, setByHand] = useState(() => levelOf(value, groups) === 'custom');
  const level = byHand ? 'custom' : levelOf(value, groups);
  if (groups.length === 0) return <p className="text-muted">{t('connections.nothing')}</p>;
  const levels = offeredLevels(groups).filter(
    (l) => l === 'custom' || !only || permissionsOf(l, groups).every((k) => only.includes(k)),
  );
  const notes = [
    t('connections.reaches'),
    ...(value.some((k) => !k.endsWith(':view')) ? [t('connections.changes')] : []),
  ];

  return (
    <div className="flex flex-col gap-2.5">
      <div role="radiogroup" aria-label={t('connections.access')} className="flex flex-col gap-2">
        {levels.map((l) => (
          <label
            key={l}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 ${level === l ? 'border-brand bg-brand-wash' : 'border-line hover:bg-sunken'}`}
          >
            <input
              type="radio"
              name={name}
              className="mt-1 size-4 accent-brand"
              checked={level === l}
              onChange={() => {
                setByHand(l === 'custom');
                if (l !== 'custom') onChange(permissionsOf(l, groups));
              }}
            />
            <span className="flex flex-col">
              <span className="font-semibold">{t(`connections.levels.${l}`)}</span>
              <span className="text-[13px] text-muted">{t(`connections.levels.${l}Text`)}</span>
            </span>
          </label>
        ))}
      </div>
      {level === 'custom' && (
        <PermissionPicker
          groups={groups}
          stateOf={(key) => ({
            on: value.includes(key),
            locked: only !== undefined && !only.includes(key),
          })}
          onSet={(keys, on) => onChange(on ? give(value, keys) : take(value, keys))}
        />
      )}
      <ul className="flex flex-col gap-1.5">
        {notes.map((note) => (
          <li key={note} className="flex items-start gap-2 text-[13px] text-muted">
            <Icon name="info" size={16} className="mt-0.5 shrink-0" />
            {note}
          </li>
        ))}
      </ul>
    </div>
  );
}
