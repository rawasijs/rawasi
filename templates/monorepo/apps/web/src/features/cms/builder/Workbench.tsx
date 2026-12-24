import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Segments } from '../components/Choice';
import type { Device } from './StudioFrame';
import { VIEWS, type WorkbenchState } from './useWorkbench';

/**
 * A page of the site being worked on: its bar, one pane of tools, and the site itself (a
 * `StudioFrame`) in all the room left. The site may take the whole window, its tools put away; on
 * a phone the tools and the site are looked at in turns.
 */
export function Workbench({
  bench,
  device,
  label,
  bar,
  tools,
  children,
}: {
  bench: WorkbenchState;
  device: Device;
  /** What the pane of tools is called. */
  label: string;
  bar: ReactNode;
  tools: ReactNode;
  /** The site in its frame. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { full, view } = bench;
  const inTurn = (which: (typeof VIEWS)[number]) => (view === which ? 'flex' : 'hidden lg:flex');
  return (
    <div
      className={`flex flex-col bg-ground ${full ? 'fixed inset-0 z-40' : 'min-h-0 min-w-0 flex-1'}`}
    >
      {bar}
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label={label}
          className={`${full ? 'hidden' : inTurn('edit')} w-full shrink-0 flex-col border-line bg-surface lg:w-[372px] lg:border-e`}
        >
          {tools}
        </aside>
        <div
          className={`${full ? 'flex' : inTurn('preview')} min-w-0 flex-1 bg-sunken ${full && device === 'desktop' ? '' : 'p-2 lg:p-3'}`}
        >
          {children}
        </div>
      </div>
      {!full && (
        <div
          role="group"
          aria-label={t('cms.builder.view')}
          className="flex shrink-0 border-t border-line bg-surface lg:hidden"
        >
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => bench.setView(v)}
              className={`min-h-12 flex-1 font-semibold ${view === v ? 'text-brand shadow-[inset_0_2px_0] shadow-brand' : 'text-muted'}`}
            >
              {t(`cms.builder.views.${v}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** In a workbench's bar: whether the site is drawn as on a computer or on a phone. */
export function DeviceSwitch({
  device,
  onDevice,
}: {
  device: Device;
  onDevice: (device: Device) => void;
}) {
  const { t } = useTranslation();
  return (
    <Segments
      label={t('cms.builder.device')}
      value={device}
      onChange={onDevice}
      options={(['desktop', 'phone'] as const).map((value) => ({
        value,
        label: t(`cms.builder.devices.${value}`),
        icon: value === 'phone' ? ('mobile' as const) : ('desktop' as const),
        iconOnly: true,
      }))}
    />
  );
}

/** In a workbench's bar: the whole window for the site, and back. A phone gives it that already. */
export function FullSwitch({ bench }: { bench: WorkbenchState }) {
  const { t } = useTranslation();
  const { full, setFull } = bench;
  return (
    <Button
      variant={full ? 'outline' : 'secondary'}
      icon={full ? 'shrink' : 'expand'}
      aria-pressed={full}
      title={t(full ? 'cms.builder.full.leaveHint' : 'cms.builder.full.hint')}
      onClick={() => setFull(!full)}
      className="min-h-10 px-3 max-lg:hidden"
    >
      {t(full ? 'cms.builder.full.leave' : 'cms.builder.full.enter')}
    </Button>
  );
}
