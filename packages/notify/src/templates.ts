import type { Locale, Localized, TextDirection } from '@rawasi/shared';
import { isolate, localeDirection, needsIsolation, pickLocalized } from '@rawasi/shared';

/**
 * One notification in every channel it may go out on, in Arabic and English. Text uses
 * `{{name}}` placeholders; WhatsApp uses its approved template with parameters in order.
 */
export interface NotificationTemplate {
  key: string;
  email?: { subject: Localized; body: Localized };
  sms?: { body: Localized };
  whatsapp?: { template: string; language: Record<Locale, string>; params: readonly string[] };
  push?: { title: Localized; body: Localized };
  inApp?: { title: Localized; body: Localized; link?: string };
}

export type TemplateVars = Readonly<Record<string, string | number | null | undefined>>;

const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

/**
 * Fills `{{name}}`; a missing value is an error, so a message never goes out with a hole in it.
 * With `direction` (the text's: `rtl` for Arabic), a value that would come out scrambled in it
 * («INV-2026-000001» or «+966…» in Arabic, an Arabic name in English) is isolated: FSI … PDI in
 * text, `<bdi>` in HTML (`escape`).
 */
export function renderText(
  text: string,
  vars: TemplateVars,
  escape = false,
  direction?: TextDirection,
): string {
  return text.replace(PLACEHOLDER, (_m, name: string) => {
    const v = vars[name];
    if (v === undefined || v === null) throw new Error(`Template variable missing: ${name}`);
    const value = String(v);
    if (escape)
      return direction && needsIsolation(value, direction)
        ? `<bdi>${escapeHtml(value)}</bdi>`
        : escapeHtml(value);
    return direction ? isolate(value, direction) : value;
  });
}

export interface EmailLayout {
  /** Shown at the top of every email. */
  brandName: string;
  /** Footer line (address, why they get this). */
  footer?: Localized;
}

/**
 * The email's HTML: the body's paragraphs, escaped, in a simple layout with the right
 * direction for the language. Plain text is sent beside it.
 */
export function renderEmail(
  template: NonNullable<NotificationTemplate['email']>,
  vars: TemplateVars,
  locale: Locale,
  layout: EmailLayout,
  isolateValues = true,
): { subject: string; html: string; text: string } {
  const dir = localeDirection(locale);
  const d = isolateValues ? dir : undefined;
  const subject = renderText(pickLocalized(template.subject, locale), vars, false, d);
  const text = renderText(pickLocalized(template.body, locale), vars, false, d);
  const htmlBody = renderText(pickLocalized(template.body, locale), vars, true, d)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
  const footer = layout.footer
    ? `<p style="color:#6b7280;font-size:12px;margin:24px 0 0">${escapeHtml(pickLocalized(layout.footer, locale))}</p>`
    : '';
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;padding:24px;background:#f5f5f4;font-family:Tahoma,Arial,sans-serif;direction:${dir};text-align:${dir === 'rtl' ? 'right' : 'left'}"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;padding:24px;color:#111827;font-size:15px;line-height:1.7"><h1 style="font-size:18px;margin:0 0 16px">${escapeHtml(layout.brandName)}</h1>${htmlBody}${footer}</div></body></html>`;
  return {
    subject,
    html,
    text: layout.footer ? `${text}\n\n${pickLocalized(layout.footer, locale)}` : text,
  };
}

/** Hides most of an address or number for logs: `s***@example.com`, `+9665*****567`. */
export function maskRecipient(value: string): string {
  if (value.includes('@')) {
    const [user = '', domain = ''] = value.split('@');
    return `${user.slice(0, 1)}***@${domain}`;
  }
  if (value.length <= 7) return '***';
  return `${value.slice(0, 5)}${'*'.repeat(value.length - 8)}${value.slice(-3)}`;
}
