import { pointOfMapLink } from './structured-data';

/** Whether a Google address' path is a map; `/maps/embed` opens only inside a frame. */
const isMapPath = (path: string) => /^\/maps(\/|$)/.test(path) && !path.startsWith('/maps/embed');

/** Google Maps' own addresses, and what the path of each must be. */
const MAP_HOSTS: Record<string, (path: string) => boolean> = {
  'maps.app.goo.gl': (path) => path.length > 1,
  'goo.gl': (path) => /^\/maps\/./.test(path),
  'google.com': isMapPath,
  'www.google.com': isMapPath,
  'maps.google.com': (path) => !path.startsWith('/maps/embed'),
};

/** Whether a link opens a place on Google Maps: https, and one of its own addresses. */
export function isGoogleMapsUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return Object.hasOwn(MAP_HOSTS, url.hostname) && MAP_HOSTS[url.hostname]!(url.pathname);
}

const EMBED = 'https://www.google.com/maps/embed';
/** Google Maps drawn inside a page, of any place it finds by words or by a point. */
const drawn = (place: string) =>
  `https://www.google.com/maps?${new URLSearchParams({ q: place, z: '15', output: 'embed' }).toString()}`;

/**
 * The address in what a person pasted: a link shared from Google Maps, or the one inside the code
 * it gives under «Embed a map» (`<iframe src="…">`).
 */
export const mapAddressIn = (typed: string): string =>
  (/<iframe\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i.exec(typed)?.[1] ?? typed)
    .replaceAll('&amp;', '&')
    .trim();

/** The address of «Embed a map», which opens only inside a page. */
export function isMapEmbed(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return `${url.origin}${url.pathname}` === EMBED && Boolean(url.searchParams.get('pb'));
}

/** The pin itself (`!3d…!4d…` in a link, `!2d…!3d…` in an embed), before what the screen was on. */
function pinOf(address: string): string | null {
  const link = /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(address);
  if (link) return `${link[1]},${link[2]}`;
  const embed = /!2d(-?\d{1,3}\.\d+)!3d(-?\d{1,3}\.\d+)/.exec(address);
  if (embed) return `${embed[2]},${embed[1]}`;
  const point = pointOfMapLink(address);
  return point ? `${point.lat},${point.lng}` : null;
}

/** The place an address names: its pin, else the words it was searched by. Null: it says neither. */
export function placeIn(address: string): string | null {
  if (!URL.canParse(address)) return null;
  const pin = pinOf(address);
  if (pin) return pin;
  const url = new URL(address);
  const words =
    url.searchParams.get('q') ??
    url.searchParams.get('query') ??
    /^\/maps\/(?:place|search)\/([^/@]+)/.exec(url.pathname)?.[1];
  if (!words) return null;
  try {
    return decodeURIComponent(words.replaceAll('+', ' ')).trim().slice(0, 300) || null;
  } catch {
    return null;
  }
}

/**
 * What an address becomes: a link that opens the place, and the map to draw in the page (null when
 * the address says nothing of where it is: a short link, before it is followed). Null: an embed
 * with no place in it, which nothing could open.
 */
export function mapOf(address: string): { url: string; embed: string | null } | null {
  const place = placeIn(address);
  if (!isMapEmbed(address)) return { url: address, embed: place && drawn(place) };
  if (!place) return null;
  return {
    url: `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: place }).toString()}`,
    embed: address,
  };
}

/** The map to draw for where a short link led; its words in the page's own address, or carried in it. */
export const drawnAt = (landed: string): string | null => {
  const carried = URL.canParse(landed) ? new URL(landed).searchParams.get('continue') : null;
  const place = placeIn(carried ?? landed);
  return place && drawn(place);
};

/** The map in the page's language; one from «Embed a map» carries its own. */
export function mapIn(embed: string, locale: string): string {
  if (isMapEmbed(embed)) return embed;
  const url = new URL(embed);
  url.searchParams.set('hl', locale);
  return url.href;
}

/** Whether an address may be kept as a place: a link to Google Maps, or an embed that says where. */
export const isMapAddress = (address: string): boolean =>
  isMapEmbed(address) ? mapOf(address) !== null : isGoogleMapsUrl(address);
