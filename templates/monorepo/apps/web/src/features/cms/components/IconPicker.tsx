import { useTranslation } from 'react-i18next';
import { ICON_PATHS } from '@starter/tokens';
import { Icon, type IconName } from '@/components/Icon';

/** The icons that mean something to a visitor (the rest are the admin's own controls). */
const CHOICES: IconName[] = [
  'star',
  'heart',
  'check',
  'bolt',
  'spark',
  'clock',
  'calendar',
  'pin',
  'phone',
  'mail',
  'message',
  'users',
  'user',
  'building',
  'home',
  'globe',
  'truck',
  'wallet',
  'card',
  'gift',
  'tag',
  'lock',
  'image',
  'film',
  'page',
  'search',
  'settings',
  'megaphone',
  'help',
  'link',
].filter((n): n is IconName => Object.hasOwn(ICON_PATHS, n));

/** One of the site's icons, or none. */
export function IconPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (icon: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-1">
        <button
          type="button"
          aria-pressed={!value}
          onClick={() => onChange('')}
          className={`flex h-10 items-center justify-center rounded-lg border text-[12px] ${value ? 'border-line text-muted hover:bg-sunken' : 'border-brand bg-brand-wash text-brand'}`}
        >
          {t('cms.builder.noIcon')}
        </button>
        {CHOICES.map((name) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={value === name}
            onClick={() => onChange(name)}
            className={`flex h-10 items-center justify-center rounded-lg border ${value === name ? 'border-brand bg-brand-wash text-brand' : 'border-line text-ink-2 hover:bg-sunken'}`}
          >
            <Icon name={name} size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}
