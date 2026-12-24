import type { StudioAct } from '@starter/shared';
import { useStrings } from '../lib/i18n';
import { Icon } from './Icon';
import { useEditing } from './useStudio';

const TOOLS: { act: StudioAct; icon: 'edit' | 'trash' | 'hidden' | 'copy' | 'down' | 'up' }[] = [
  { act: 'settings', icon: 'edit' },
  { act: 'remove', icon: 'trash' },
  { act: 'hide', icon: 'hidden' },
  { act: 'duplicate', icon: 'copy' },
  { act: 'down', icon: 'down' },
  { act: 'up', icon: 'up' },
];

/** On the part chosen in the studio: what can be done to it, where it is. */
export function StudioTools({ index, hide = true }: { index: number; hide?: boolean }) {
  const studio = useEditing();
  const words = useStrings().preview.tools;
  if (!studio || studio.selected !== index) return null;
  return (
    <div
      role="toolbar"
      aria-label={words.label}
      dir="ltr"
      className="absolute start-3 top-3 z-30 flex gap-0.5 rounded-[10px] bg-white p-1 text-[#1f2933] shadow-lg"
    >
      {TOOLS.filter(
        (t) => (hide || t.act !== 'hide') && (studio.settings || t.act !== 'settings'),
      ).map((t) => (
        <button
          key={t.act}
          type="button"
          title={words[t.act]}
          aria-label={words[t.act]}
          onClick={(e) => {
            e.stopPropagation();
            studio.act(index, t.act);
          }}
          className="flex size-8 items-center justify-center rounded-md hover:bg-black/10"
        >
          <Icon name={t.icon} size={16} />
        </button>
      ))}
    </div>
  );
}
