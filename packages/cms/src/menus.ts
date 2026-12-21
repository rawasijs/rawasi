import { safeHref } from './inline';

/** A link in a site's menu (the header, the footer); one level of children under it at most. */
export interface MenuItem {
  label: string;
  /** A path on the site (`/about`), an anchor, or an address elsewhere (`https://…`). */
  href: string;
  /** The name of one of the site's icons, beside the label. */
  icon?: string;
  children?: MenuItem[];
}

export const MENU_LIMITS = {
  /** Items in a menu, children counted. */
  items: 100,
  /** Levels: an item and its children. */
  depth: 2,
  label: 80,
} as const;

export interface MenuError {
  /** `2.label`, `0.children.1.href`. */
  path: string;
  code:
    | 'MENU_INVALID'
    | 'MENU_TOO_MANY'
    | 'MENU_TOO_DEEP'
    | 'MENU_LABEL_REQUIRED'
    | 'MENU_LABEL_TOO_LONG'
    | 'MENU_LINK_INVALID';
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * A menu as the API receives it: labels trimmed, links checked like a paragraph's links, unknown
 * fields dropped, empty children lists removed. Fit to store only when `errors` is empty.
 */
export function validateMenu(input: unknown): { items: MenuItem[]; errors: MenuError[] } {
  if (!Array.isArray(input)) return { items: [], errors: [{ path: '', code: 'MENU_INVALID' }] };
  const errors: MenuError[] = [];
  let count = 0;
  const read = (list: unknown[], path: string, depth: number): MenuItem[] =>
    list.map((raw, i) => {
      const at = path ? `${path}.${i}` : String(i);
      count++;
      const item = isRecord(raw) ? raw : {};
      if (!isRecord(raw)) errors.push({ path: at, code: 'MENU_INVALID' });
      const label = typeof item.label === 'string' ? item.label.trim() : '';
      if (!label) errors.push({ path: `${at}.label`, code: 'MENU_LABEL_REQUIRED' });
      else if (label.length > MENU_LIMITS.label)
        errors.push({ path: `${at}.label`, code: 'MENU_LABEL_TOO_LONG' });
      const target = typeof item.href === 'string' ? item.href : '';
      const href = safeHref(target);
      if (!href) errors.push({ path: `${at}.href`, code: 'MENU_LINK_INVALID' });
      const children = Array.isArray(item.children) ? item.children : [];
      if (children.length > 0 && depth >= MENU_LIMITS.depth)
        errors.push({ path: `${at}.children`, code: 'MENU_TOO_DEEP' });
      const kids = depth < MENU_LIMITS.depth ? read(children, `${at}.children`, depth + 1) : [];
      const icon =
        typeof item.icon === 'string' && /^[A-Za-z][\w-]{0,59}$/.test(item.icon) ? item.icon : '';
      return {
        label,
        href: href ?? target.trim(),
        ...(icon ? { icon } : {}),
        ...(kids.length ? { children: kids } : {}),
      };
    });
  const items = read(input, '', 1);
  if (count > MENU_LIMITS.items) errors.unshift({ path: '', code: 'MENU_TOO_MANY' });
  return { items, errors };
}

/** Whether `path` is the link's page or one under it (`/blog` for `/blog/hello`): the current link. */
export function isActiveHref(href: string, path: string): boolean {
  if (!href.startsWith('/')) return false;
  const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);
  const h = clean(href.split(/[?#]/)[0] ?? href);
  const p = clean(path.split(/[?#]/)[0] ?? path);
  if (h === '/' || h === '/en') return p === h;
  return p === h || p.startsWith(`${h}/`);
}
