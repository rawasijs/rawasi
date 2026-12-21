import { useEffect } from 'react';
import { paletteCss, paletteOf } from '@starter/tokens';
import type { Site } from '@starter/api-types';
import { readPreference, writePreference } from '@/lib/preference';
import { useSite } from './useSite';

/** What the admin wears of the site's identity: its colour, its name and its logos. */
export interface Brand {
  name: string;
  colour: string | null;
  logo: string | null;
  /** For the menu's dark ground. */
  darkLogo: string | null;
  icon: string | null;
}

const KEY = 'app.brand';
const STYLE = 'brand';
const isColour = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/** The admin's colours worked out from one, light and dark; none: the project's own again. */
export function wearColour(colour: string | null): void {
  let style = document.getElementById(STYLE);
  if (!isColour(colour)) return style?.remove();
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE;
    document.head.append(style);
  }
  const { light, dark } = paletteOf(colour);
  style.textContent = `html:root{${paletteCss(light)}}html:root[data-theme='dark']{${paletteCss(dark)}}`;
}

/** Called once before the app draws: the colour of the last visit, so it never flashes another. */
export const startBrand = () =>
  wearColour(readPreference<Partial<Brand> | null>(KEY, null)?.colour ?? null);

export const brandOf = (site: Pick<Site, 'name' | 'logo' | 'look'>): Brand => ({
  name: site.name,
  colour: site.look.adminBrand ?? site.look.brand,
  logo: site.logo?.url ?? null,
  darkLogo: site.look.darkLogo?.url ?? null,
  icon: site.look.icon?.url ?? null,
});

/** The identity as it is now; the last visit's while it is asked for, null before any. */
export function useBrand(): Brand | null {
  const { data } = useSite();
  const brand = data?.look ? brandOf(data) : null;
  const text = brand && JSON.stringify(brand);
  useEffect(() => {
    if (!text) return;
    const now = JSON.parse(text) as Brand;
    writePreference(KEY, now);
    wearColour(now.colour);
    if (now.icon)
      document.querySelector('link[rel="icon"]')?.setAttribute('href', encodeURI(now.icon));
  }, [text]);
  return brand ?? readPreference<Brand | null>(KEY, null);
}
