import { useTranslation } from 'react-i18next';
import type { SectionBlock } from '@starter/api-types';
import { fromLocalInput, toLocalInput } from '@starter/shared';
import { Field, Input } from '@/components/Field';
import { Switch } from '@/components/Switch';
import { Choice } from '../components/Choice';
import { partError } from '../partError';

type Style = SectionBlock['style'];
interface Props {
  style: Style;
  onChange: (patch: Partial<Style>) => void;
  /** Where it is in what is saved (`blocks.2.style`). */
  path: string;
  error: unknown;
}

const GROUNDS = [
  ['plain', 'bg-surface border border-line-strong'],
  ['tint', 'bg-brand-wash border border-line-strong'],
  ['dark', 'bg-nav'],
  ['brand', 'bg-brand'],
] as const;

/** How a section looks: its ground and the room around it. */
export function LookForm({ style, onChange, ownGround }: Props & { ownGround: boolean }) {
  const { t } = useTranslation();
  if (ownGround) return <p className="text-muted">{t('cms.builder.ownGround')}</p>;
  return (
    <div className="flex flex-col gap-4">
      <Choice
        label={t('cms.builder.ground')}
        value={style.ground}
        options={GROUNDS.map(([value, swatch]) => ({
          value,
          label: (
            <>
              <span aria-hidden="true" className={`size-4 rounded-full ${swatch}`} />
              {t(`cms.builder.grounds.${value}`)}
            </>
          ),
        }))}
        onChange={(ground) => onChange({ ground })}
      />
      <Choice
        label={t('cms.builder.space')}
        value={style.space}
        options={(['tight', 'normal', 'wide'] as const).map((value) => ({
          value,
          label: t(`cms.builder.spaces.${value}`),
        }))}
        onChange={(space) => onChange({ space })}
      />
    </div>
  );
}

/** When and where a section shows, and the name links go to. */
export function ShowForm({ style, onChange, path, error }: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <Switch checked={!style.hidden} onChange={(on) => onChange({ hidden: !on })}>
        <span className="flex flex-col">
          <span className="font-medium">{t('cms.builder.shown')}</span>
          <span className="text-[12.5px] text-faint">{t('cms.builder.shownHint')}</span>
        </span>
      </Switch>
      <Choice
        label={t('cms.builder.screens')}
        value={style.screens}
        options={(['all', 'phone', 'desktop'] as const).map((value) => ({
          value,
          label: t(`cms.builder.screenKinds.${value}`),
        }))}
        onChange={(screens) => onChange({ screens })}
      />
      {(['from', 'to'] as const).map((name) => (
        <Field
          key={name}
          label={`${t(`cms.builder.${name}`)} ${t('common.optional')}`}
          error={partError(error, `${path}.${name}`)}
        >
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              dir="ltr"
              value={toLocalInput(style[name])}
              onChange={(e) => onChange({ [name]: fromLocalInput(e.target.value) })}
            />
          )}
        </Field>
      ))}
      <Field
        label={`${t('cms.builder.anchor')} ${t('common.optional')}`}
        hint={
          style.anchor
            ? t('cms.builder.anchorLink', { link: `#${style.anchor}` })
            : t('cms.builder.anchorHint')
        }
        error={partError(error, `${path}.anchor`)}
      >
        {(p) => (
          <Input
            {...p}
            value={style.anchor ?? ''}
            onChange={(e) =>
              onChange({ anchor: e.target.value.replace(/^#/, '').replace(/\s+/g, '-') || null })
            }
          />
        )}
      </Field>
    </div>
  );
}
