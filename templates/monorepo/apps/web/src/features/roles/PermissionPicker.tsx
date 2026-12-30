import { useState } from 'react';
import { searchKey } from '@rawasi/shared';
import { useTranslation } from 'react-i18next';
import type { PermissionGroup } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { Icon } from '@/components/Icon';
import { actionOf, groupState, withView } from './permissions';

/** One permission as the picker shows it. */
export interface KeyState {
  on: boolean;
  /** For one person: theirs besides their role (`given`), or taken from what it gives. */
  own?: 'given' | 'taken';
  /** The one choosing does not hold it, so may not change it. */
  locked?: boolean;
}

/**
 * Every permission of the app, under the part of the admin it belongs to: a row for each thing, a
 * box for each action on it, and for a whole part «الكل», «عرض فقط» or «لا شيء» at once.
 */
export function PermissionPicker({
  groups,
  stateOf,
  onSet,
  disabled = false,
}: {
  groups: readonly PermissionGroup[];
  stateOf: (key: string) => KeyState;
  onSet: (keys: string[], on: boolean) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const wanted = searchKey(search);
  const shown = groups.filter(
    (g) =>
      !wanted ||
      searchKey(g.label[LOCALE]).includes(wanted) ||
      searchKey(g.section.label[LOCALE]).includes(wanted),
  );
  const sections = [...new Map(shown.map((g) => [g.section.key, g.section])).values()];
  /** Only what the one choosing may change. */
  const set = (keys: string[], on: boolean) => {
    const open = keys.filter((k) => !stateOf(k).locked);
    if (open.length > 0) onSet(open, on);
  };
  return (
    <div className="@container flex flex-col gap-3">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label={t('roles.form.find')}
        placeholder={t('roles.form.find')}
        className="min-h-11 w-full rounded-[10px] border border-field bg-surface px-3 text-ink placeholder:text-faint"
      />
      {sections.length === 0 && <p className="px-1 py-4 text-muted">{t('roles.form.noneFound')}</p>}
      {sections.map((section) => {
        const rows = shown.filter((g) => g.section.key === section.key);
        const all = rows.flatMap((g) => g.keys);
        const views = all.filter((k) => actionOf(k) === 'view');
        const rest = all.filter((k) => actionOf(k) !== 'view');
        const presets = [
          { key: 'everything' as const, pick: () => set(all, true) },
          ...(views.length > 0
            ? [
                {
                  key: 'viewOnly' as const,
                  pick: () => {
                    set(rest, false);
                    set(views, true);
                  },
                },
              ]
            : []),
          { key: 'nothing' as const, pick: () => set(all, false) },
        ];
        return (
          <section
            key={section.key}
            aria-label={section.label[LOCALE]}
            className="overflow-hidden rounded-xl border border-line"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-sunken px-3.5 py-2">
              <h3 className="font-semibold">{section.label[LOCALE]}</h3>
              <span className="num me-auto text-[12.5px] text-muted">
                {t('roles.form.held', {
                  held: all.filter((k) => stateOf(k).on).length,
                  all: all.length,
                })}
              </span>
              {!disabled && (
                <span className="-mx-2 flex">
                  {presets.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={p.pick}
                      className="min-h-9 rounded-lg px-2 text-[13px] font-semibold text-brand hover:bg-brand-wash"
                    >
                      {t(`roles.form.${p.key}`)}
                    </button>
                  ))}
                </span>
              )}
            </div>
            <ul className="divide-y divide-line-soft">
              {rows.map((g) => (
                <Row
                  key={g.resource}
                  group={g}
                  stateOf={stateOf}
                  set={(keys, on) => set(withView(keys, g, on), on)}
                  disabled={disabled}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

const TONES = {
  on: 'border-brand-muted bg-brand-soft text-brand',
  off: 'border-line-strong bg-surface text-muted hover:bg-sunken',
  given: 'border-brand bg-brand text-on-brand',
  taken: 'border-danger-line bg-danger-soft text-danger line-through',
};

/** One thing: a box for all of it (half-ticked when some), then a box per action. */
function Row({
  group,
  stateOf,
  set,
  disabled,
}: {
  group: PermissionGroup;
  stateOf: (key: string) => KeyState;
  set: (keys: string[], on: boolean) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const states = new Map(group.keys.map((k) => [k, stateOf(k)]));
  const state = groupState(
    group.keys.filter((k) => states.get(k)!.on),
    group,
  );
  const locked = group.keys.every((k) => states.get(k)!.locked);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5">
      <label className="flex min-h-9 basis-full items-center gap-2.5 font-medium @lg:min-w-[150px] @lg:flex-1">
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-brand"
          checked={state === 'all'}
          disabled={disabled || locked}
          ref={(el) => {
            if (el) el.indeterminate = state === 'some';
          }}
          onChange={(e) => set(group.keys, e.target.checked)}
        />
        {group.label[LOCALE]}
      </label>
      <span className="flex basis-full flex-wrap gap-1.5 @lg:flex-[2]">
        {group.keys.map((k) => {
          const { on, own, locked: held } = states.get(k)!;
          const action = actionOf(k);
          const off = disabled || held;
          return (
            <label
              key={k}
              title={held ? t('roles.form.notYours') : undefined}
              className={`relative inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-[13px] @lg:px-3 font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${TONES[own ?? (on ? 'on' : 'off')]} ${off ? 'cursor-not-allowed' : 'cursor-pointer'} ${held ? 'opacity-60' : ''}`}
            >
              <input
                type="checkbox"
                className="absolute inset-0 cursor-[inherit] opacity-0"
                checked={on}
                disabled={off}
                onChange={() => set([k], !on)}
              />
              {on && <Icon name={own ? 'plus' : 'check'} size={14} />}
              {/* A key of the project's own shows as it is until it is given words. */}
              {t(`roles.form.actions.${action as 'view'}`, { defaultValue: action })}
            </label>
          );
        })}
      </span>
    </li>
  );
}
