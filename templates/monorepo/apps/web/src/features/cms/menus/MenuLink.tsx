import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { IconPicker } from '../components/IconPicker';
import { iconOf } from '../components/iconOf';
import { LinkField } from '../links/LinkField';
import { partError } from '../partError';
import type { MenuRow } from './rows';

/** One link of a menu on one line: its icon, its words, where it leads. */
export function MenuLink({
  n,
  row,
  path,
  error,
  editable,
  fresh,
  onChange,
  onRemove,
  onAddUnder,
}: {
  n: number;
  row: MenuRow;
  /** Where it is in what is saved, for its errors (`items.2.children.0`). */
  path: string;
  error: unknown;
  editable: boolean;
  /** Just added with no words yet: the keyboard goes to them. */
  fresh: boolean;
  onChange: (row: MenuRow) => void;
  onRemove: () => void;
  /** Left out for a link already under another: a menu has two levels. */
  onAddUnder?: () => void;
}) {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  return (
    <div
      role="group"
      aria-label={t('cms.menus.item', { n })}
      className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 py-1 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.4fr)_auto]"
    >
      <IconButton
        icon={row.icon ? iconOf(row.icon) : 'palette'}
        label={t('cms.menus.icon', { n })}
        aria-expanded={choosing}
        disabled={!editable}
        className={`row-start-1 ${row.icon ? 'text-brand' : 'text-faint'}`}
        onClick={() => setChoosing(!choosing)}
      />
      <Field
        label={t('cms.menus.label')}
        hideLabel
        className="row-start-1"
        error={partError(error, `${path}.label`)}
      >
        {(p) => (
          <Input
            {...p}
            autoFocus={fresh}
            placeholder={t('cms.menus.labelHint')}
            value={row.label}
            readOnly={!editable}
            onChange={(e) => onChange({ ...row, label: e.target.value })}
          />
        )}
      </Field>
      <div className="col-span-full row-start-2 md:col-span-1 md:col-start-3 md:row-start-1">
        <LinkField
          label={t('cms.menus.href')}
          hideLabel
          required
          disabled={!editable}
          error={partError(error, `${path}.href`)}
          value={row.href}
          onChange={(href) => onChange({ ...row, href })}
        />
      </div>
      {editable && (
        <span className="row-start-1 flex gap-1 md:col-start-4">
          {onAddUnder && (
            <IconButton icon="plus" label={t('cms.menus.addChild')} onClick={onAddUnder} />
          )}
          <IconButton
            icon="trash"
            tone="danger"
            label={t('cms.menus.remove', { n })}
            onClick={onRemove}
          />
        </span>
      )}
      {choosing && (
        <div className="col-span-full pb-2">
          <IconPicker
            label={t('cms.menus.iconLabel')}
            value={row.icon ?? ''}
            onChange={(icon) => {
              onChange({ ...row, icon: icon || undefined });
              setChoosing(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
