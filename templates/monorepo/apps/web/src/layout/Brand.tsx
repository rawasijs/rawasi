import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
// rawasi:feature cms
import { useBrand } from '@/features/cms/brand';
// rawasi:end cms

/** The app's mark and name on the menu's dark ground (with a CMS, the identity chosen there). */
export function Brand({ rail = false, large = false }: { rail?: boolean; large?: boolean }) {
  const { t } = useTranslation();
  const box = large ? 'size-11 rounded-xl' : 'size-[38px] rounded-[11px]';
  const words = `font-display leading-title font-bold ${large ? 'text-2xl' : 'text-xl'}`;
  // rawasi:feature cms
  const brand = useBrand();
  const mark = brand?.icon ?? (rail ? brand?.logo : null);
  if (!rail && brand?.darkLogo)
    return (
      <img
        src={brand.darkLogo}
        alt={brand.name}
        className={`w-auto max-w-full object-contain ${large ? 'h-12' : 'h-[38px]'}`}
      />
    );
  if (!rail && brand?.logo)
    return (
      // A logo made for a white page, on a white piece of it.
      <span className={`flex items-center rounded-xl bg-white px-3 ${large ? 'h-14' : 'h-12'}`}>
        <img
          src={brand.logo}
          alt={brand.name}
          className={`w-auto max-w-full object-contain ${large ? 'h-10' : 'h-8'}`}
        />
      </span>
    );
  if (mark)
    return (
      <>
        <img src={mark} alt="" className={`shrink-0 bg-white object-contain p-0.5 ${box}`} />
        <span className={rail ? 'sr-only' : words}>{brand?.name}</span>
      </>
    );
  // rawasi:end cms
  return (
    <>
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center bg-nav-ink text-nav ${box}`}
      >
        <Icon name="logo" size={large ? 24 : 22} />
      </span>
      <span className={rail ? 'sr-only' : words}>
        {
          // rawasi:feature cms
          brand?.name ??
            // rawasi:end cms
            t('app.name')
        }
      </span>
    </>
  );
}
