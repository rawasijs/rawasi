import { formatMoney } from '@rawasi/shared';

/** A gateway's card form (HyperPay), and what it is for. */
export interface CardForm {
  scriptUrl: string;
  integrity: string | null;
  brands: string;
  returnUrl: string;
  amount: number;
  description: string;
  seller: string;
}

/**
 * What that page may load: its own few lines (by `nonce`), and what comes from the gateway. The bank's
 * own check (3-D Secure) opens in a frame of its own, wherever that bank is.
 */
export function cardPagePolicy(form: CardForm, nonce: string): string {
  const { origin } = new URL(form.scriptUrl);
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' ${origin}`,
    `style-src 'unsafe-inline' ${origin}`,
    `img-src ${origin} data:`,
    `font-src ${origin} data:`,
    `connect-src ${origin}`,
    'frame-src https:',
    `form-action https: ${new URL(form.returnUrl).origin}`,
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const ENTITIES: Record<string, string> = {
  ...{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' },
};
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

/** The form is the gateway's own, drawn by its script: no card number reaches this server. */
export const cardPage = (form: CardForm, nonce: string) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>الدفع بالبطاقة | ${esc(form.seller)}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f3f4f6;
    font-family: system-ui, 'Segoe UI', Tahoma, sans-serif; color: #111827; }
  main { width: min(440px, calc(100% - 32px)); box-sizing: border-box; background: #fff;
    border: 1px solid #e5e7eb; border-radius: 16px; padding: 28px 24px; margin: 24px 0; }
  header { text-align: center; margin-bottom: 20px; }
  h1 { font-size: 18px; margin: 0 0 6px; }
  p { margin: 0; color: #4b5563; }
  .amount { font-size: 32px; font-weight: 800; margin: 12px 0 0; color: #111827; }
  .back { display: block; text-align: center; margin-top: 18px; color: #374151; }
</style>
<script nonce="${nonce}">var wpwlOptions = { locale: 'ar' };</script>
<script nonce="${nonce}" src="${esc(form.scriptUrl)}"${form.integrity ? ` integrity="${esc(form.integrity)}"` : ''} crossorigin="anonymous"></script>
</head>
<body>
<main>
  <header>
    <h1>${esc(form.seller)}</h1>
    <p>${esc(form.description)}</p>
    <div class="amount">${formatMoney(form.amount, 'ar')}</div>
  </header>
  <form action="${esc(form.returnUrl)}" class="paymentWidgets" data-brands="${esc(form.brands)}"></form>
  <a class="back" href="${esc(form.returnUrl)}">رجوع</a>
</main>
</body>
</html>`;
