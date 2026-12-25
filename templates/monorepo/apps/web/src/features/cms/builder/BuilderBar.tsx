import { seoLevel } from '@rawasi/cms';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import type { ListLink } from '@/components/records/address';
import { fieldError } from '@/lib/errors';
import { Segments } from '../components/Choice';
import { ENTRY_KINDS, type EntryKind } from '../entries/kinds';
import type { EntryState } from '../entries/useEntry';
import type { Device } from './StudioFrame';
import type { WorkbenchState } from './useWorkbench';
import { DeviceSwitch, FullSwitch } from './Workbench';

const TONES = { good: 'text-brand', warn: 'text-amber', bad: 'text-danger' } as const;

/** Above the page being built: its title and state, the steps back, how it is looked at, its save. */
export function BuilderBar({
  kind,
  state,
  back,
  bench,
  device,
  onDevice,
  score,
  onScore,
  onSave,
  onPublish,
  publishing,
}: {
  kind: EntryKind;
  state: EntryState;
  /** Its list, as it was left, or the page that led to it. */
  back: ListLink;
  bench: WorkbenchState;
  device: Device;
  onDevice: (device: Device) => void;
  /** Of 100, how well search would show it. */
  score: number;
  onScore: () => void;
  onSave: () => void;
  onPublish: () => void;
  publishing: boolean;
}) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const navigate = useNavigate();
  const { state: from } = useLocation() as { state: unknown };
  const { entry, draft, dirty, editable, save, set } = state;
  const translation = entry?.translations[0];
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line bg-surface px-2 py-1.5 sm:px-3.5">
      <IconButton
        icon="back"
        label={
          back.to.startsWith(k.base)
            ? t('cms.editor.back')
            : t('cms.editor.backTo', { page: back.label })
        }
        onClick={() => void navigate(back.to, { state: back.state })}
        className="border-0"
      />
      <div className="flex min-w-0 flex-[1_1_180px] flex-col">
        <input
          aria-label={t('cms.editor.title')}
          placeholder={t('cms.editor.titlePlaceholder')}
          aria-invalid={fieldError(save.error, 'title') ? true : undefined}
          value={draft.title}
          readOnly={!editable}
          onChange={(e) => set({ title: e.target.value })}
          className="-mt-1.5 -mb-1 min-w-0 rounded-md bg-transparent px-1 font-display text-[17px] font-semibold -outline-offset-2 hover:bg-sunken focus:bg-sunken aria-invalid:outline aria-invalid:outline-danger"
        />
        <span role="status" className="truncate px-1 text-[12.5px] text-muted">
          {entry ? t(`cms.states.${entry.state}`) : t('cms.builder.newPage')}
          {entry && 'isHome' in entry && entry.isHome && <> · {t('cms.pages.isHome')}</>}
          {' · '}
          {dirty ? t('cms.builder.unsaved') : t('cms.builder.allSaved')}
        </span>
      </div>
      <span className="flex items-center">
        <IconButton
          icon="undo"
          label={t('cms.builder.undo')}
          disabled={!state.canUndo}
          onClick={state.undo}
          className="border-0 disabled:opacity-35"
        />
        <IconButton
          icon="redo"
          label={t('cms.builder.redo')}
          disabled={!state.canRedo}
          onClick={state.redo}
          className="border-0 disabled:opacity-35"
        />
      </span>
      <DeviceSwitch device={device} onDevice={onDevice} />
      <span className="max-sm:hidden">
        <Segments
          label={t('cms.builder.language')}
          value={draft.locale}
          onChange={(locale) =>
            locale !== draft.locale &&
            translation &&
            void navigate(`${k.base}/${translation.id}`, { state: from })
          }
          options={(['ar', 'en'] as const).map((l) => ({
            value: l,
            label: t(`cms.builder.locales.${l}`),
            title:
              l === draft.locale
                ? t(`cms.locales.${l}`)
                : translation
                  ? t('cms.builder.openTranslation', { title: translation.title })
                  : t('cms.builder.noTranslation'),
            disabled: l !== draft.locale && !translation,
          }))}
        />
      </span>
      <button
        type="button"
        title={t('cms.seo.title')}
        onClick={onScore}
        className={`flex min-h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-[14px] font-bold hover:bg-sunken ${TONES[seoLevel(score)]}`}
      >
        <span dir="ltr" className="num">
          SEO {score}
        </span>
        <Icon name="globe" size={18} />
      </button>
      <FullSwitch bench={bench} />
      {editable && (
        <span className="ms-auto flex items-center gap-2">
          {entry?.state === 'published' ? (
            <Button busy={save.isPending} disabled={!dirty} onClick={onSave}>
              {t('cms.builder.saveLive')}
            </Button>
          ) : (
            <>
              <Button
                variant={entry ? 'ghost' : 'primary'}
                busy={save.isPending}
                disabled={!dirty && !!entry}
                onClick={onSave}
              >
                {entry ? t('common.save') : t('cms.editor.create')}
              </Button>
              {entry && can(k.permission('publish')) && (
                <Button busy={publishing} onClick={onPublish}>
                  {t('cms.builder.publish')}
                </Button>
              )}
            </>
          )}
        </span>
      )}
    </header>
  );
}
