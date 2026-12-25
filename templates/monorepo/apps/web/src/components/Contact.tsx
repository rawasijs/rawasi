import { whatsappNumber } from '@rawasi/shared';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from './Icon';

/**
 * The ways to answer someone, by what they left: WhatsApp, a call, an email. Buttons in words on
 * a page, the first of them filled; icons in a list's row (`compact`).
 */
export function ContactLinks({
  name,
  phone,
  email,
  subject,
  compact = false,
}: {
  /** Who it is: a row's icons say whom they reach. */
  name: string;
  phone: string | null;
  email: string | null;
  /** What an email to them starts with. */
  subject?: string | null;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const whatsapp = whatsappNumber(phone);
  const ways: { way: 'whatsapp' | 'call' | 'email'; icon: IconName; href: string }[] = [];
  if (whatsapp) ways.push({ way: 'whatsapp', icon: 'whatsapp', href: `https://wa.me/${whatsapp}` });
  if (phone) ways.push({ way: 'call', icon: 'phone', href: `tel:${phone}` });
  if (email)
    ways.push({
      way: 'email',
      icon: 'mail',
      href: `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`,
    });
  if (ways.length === 0) return null;
  return (
    <span className={compact ? 'inline-flex' : 'flex flex-wrap gap-2'}>
      {ways.map(({ way, icon, href }, i) => (
        <a
          key={way}
          href={href}
          {...(way === 'whatsapp' && { target: '_blank', rel: 'noreferrer' })}
          aria-label={t(`contact.${way}To`, { name })}
          title={compact ? t(`contact.${way}To`, { name }) : undefined}
          className={
            compact
              ? 'inline-flex size-11 items-center justify-center rounded-[10px] text-brand hover:bg-brand-wash'
              : `inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 font-semibold no-underline ${i === 0 ? 'bg-brand text-on-brand hover:bg-brand-hover' : 'border border-line-strong bg-surface text-ink hover:bg-sunken'}`
          }
        >
          <Icon name={icon} size={18} />
          {!compact && t(`contact.${way}`)}
        </a>
      ))}
    </span>
  );
}
