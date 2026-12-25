import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { useLinkTo } from '../lib/links';

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'> & {
  href: string;
  children: ReactNode;
};

/**
 * A link written in the content or a menu: a page of the site is followed without a reload, an
 * address elsewhere opens in a new tab (`noopener noreferrer`), `mailto:`/`tel:` stay plain. A
 * link that opens nothing (`useLinkTo`) is drawn as its text; leave a button out instead.
 */
export function ContentLink({ href, children, className, ...rest }: Props) {
  const link = useLinkTo(href);
  if (!link) return <span className={className}>{children}</span>;
  switch (link.kind) {
    case 'internal':
      return (
        <Link to={link.href} className={className} {...rest}>
          {children}
        </Link>
      );
    case 'document':
      return (
        <Link to={link.href} reloadDocument className={className} {...rest}>
          {children}
        </Link>
      );
    case 'external':
      return (
        <a
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
          {...rest}
        >
          {children}
        </a>
      );
    case 'plain':
      return (
        <a href={link.href} className={className} {...rest}>
          {children}
        </a>
      );
  }
}
