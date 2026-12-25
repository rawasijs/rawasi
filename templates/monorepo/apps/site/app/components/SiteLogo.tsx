import type { Site } from '@starter/api-types';

const SIZES = { small: 'h-7 max-w-36', medium: 'h-9 max-w-48', large: 'h-13 max-w-64' } as const;

/** The logo at the size the identity chose (on a dark ground, the one made for it), else the name. */
export function SiteLogo({ site, dark = false }: { site: Site; dark?: boolean }) {
  const logo = (dark ? site.look.darkLogo : null) ?? site.logo;
  if (!logo) return <>{site.name}</>;
  return (
    <img
      src={logo.url}
      alt={site.name}
      width={logo.width ?? undefined}
      height={logo.height ?? undefined}
      className={`w-auto min-w-0 object-contain ${SIZES[site.look.header.logoSize]}`}
    />
  );
}
