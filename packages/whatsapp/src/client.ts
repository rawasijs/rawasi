export interface WhatsAppConfig {
  phoneNumberId: string;
  accessToken: string;
  /** Graph API version, e.g. `v21.0`. */
  apiVersion: string;
  apiUrl?: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface SendResult {
  messageId: string | null;
}

/** Meta refused or failed. `retriable` for throttling and Graph faults. Never carries the token or the body. */
export class WhatsAppError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: number | null,
    readonly reason: string,
    readonly retriable: boolean,
  ) {
    super(`WhatsApp: ${reason}`);
    this.name = 'WhatsAppError';
  }
}

const RETRIABLE = new Set([408, 429, 500, 502, 503, 504]);
/** Graph error code for "outside the 24-hour window, send a template". */
export const RE_ENGAGEMENT_REQUIRED = 131047;

export const INTERACTIVE_LIMITS = {
  maxButtons: 3,
  maxListRows: 10,
  buttonTitle: 20,
  rowTitle: 24,
} as const;

export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'sticker';

export interface Choice {
  id: string;
  title: string;
}

function digits(to: string): string {
  const d = to.replace(/^\+/, '').replace(/\s/g, '');
  if (!/^[1-9]\d{7,14}$/.test(d))
    throw new WhatsAppError(null, null, 'not an international number', false);
  return d;
}

/** The Cloud API for one business phone number. */
export class WhatsAppClient {
  constructor(private readonly config: WhatsAppConfig) {}

  private base(): string {
    return `${(this.config.apiUrl ?? 'https://graph.facebook.com').replace(/\/$/, '')}/${this.config.apiVersion}`;
  }

  async request(
    path: string,
    init: { method: string; body?: unknown },
  ): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await (this.config.fetch ?? fetch)(`${this.base()}${path}`, {
        method: init.method,
        headers: {
          authorization: `Bearer ${this.config.accessToken}`,
          'content-type': 'application/json',
        },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        signal: AbortSignal.timeout(this.config.timeoutMs ?? 15_000),
      });
    } catch (e) {
      const name = e instanceof Error ? e.name : '';
      throw new WhatsAppError(
        null,
        null,
        name === 'TimeoutError' ? 'timeout' : 'unreachable',
        true,
      );
    }
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
      error?: { code?: number; message?: string };
    };
    if (!res.ok || json.error) {
      throw new WhatsAppError(
        res.status,
        json.error?.code ?? null,
        json.error?.message?.slice(0, 200) ?? `HTTP ${res.status}`,
        RETRIABLE.has(res.status),
      );
    }
    return json;
  }

  private async send(to: string, message: Record<string, unknown>): Promise<SendResult> {
    const json = await this.request(`/${encodeURIComponent(this.config.phoneNumberId)}/messages`, {
      method: 'POST',
      body: {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: digits(to),
        ...message,
      },
    });
    const id = (json.messages as { id?: string }[] | undefined)?.[0]?.id;
    return { messageId: id ?? null };
  }

  /** Free text: only inside the 24-hour window after the customer's last message. */
  sendText(to: string, body: string, previewUrl = false): Promise<SendResult> {
    return this.send(to, { type: 'text', text: { body, preview_url: previewUrl } });
  }

  /** An approved template: the only way to start a conversation or write after 24 hours. */
  sendTemplate(
    to: string,
    template: string,
    language: string,
    bodyParams: string[] = [],
  ): Promise<SendResult> {
    return this.send(to, {
      type: 'template',
      template: {
        name: template,
        language: { code: language },
        ...(bodyParams.length
          ? {
              components: [
                { type: 'body', parameters: bodyParams.map((text) => ({ type: 'text', text })) },
              ],
            }
          : {}),
      },
    });
  }

  /** A file by its uploaded media id or a public https link. Audio and stickers take no caption. */
  sendMedia(
    to: string,
    kind: MediaKind,
    media: { id: string } | { link: string },
    options: { caption?: string; filename?: string } = {},
  ): Promise<SendResult> {
    const payload: Record<string, unknown> = { ...media };
    if (options.caption && kind !== 'audio' && kind !== 'sticker')
      payload.caption = options.caption;
    if (options.filename && kind === 'document') payload.filename = options.filename;
    return this.send(to, { type: kind, [kind]: payload });
  }

  /** Up to 3 buttons, or a list behind one button when there are more choices (up to 10). */
  sendChoices(
    to: string,
    body: string,
    choices: readonly Choice[],
    options: { listButton?: string; footer?: string } = {},
  ): Promise<SendResult> {
    if (choices.length === 0 || choices.length > INTERACTIVE_LIMITS.maxListRows) {
      throw new WhatsAppError(
        null,
        null,
        `between 1 and ${INTERACTIVE_LIMITS.maxListRows} choices`,
        false,
      );
    }
    const footer = options.footer ? { footer: { text: options.footer } } : {};
    const interactive =
      choices.length <= INTERACTIVE_LIMITS.maxButtons
        ? {
            type: 'button',
            body: { text: body },
            ...footer,
            action: {
              buttons: choices.map((c) => ({
                type: 'reply',
                reply: { id: c.id, title: c.title.slice(0, INTERACTIVE_LIMITS.buttonTitle) },
              })),
            },
          }
        : {
            type: 'list',
            body: { text: body },
            ...footer,
            action: {
              button: (options.listButton ?? 'Choose').slice(0, INTERACTIVE_LIMITS.buttonTitle),
              sections: [
                {
                  rows: choices.map((c) => ({
                    id: c.id,
                    title: c.title.slice(0, INTERACTIVE_LIMITS.rowTitle),
                  })),
                },
              ],
            },
          };
    return this.send(to, { type: 'interactive', interactive });
  }

  /** Blue ticks for a received message. */
  async markRead(messageId: string): Promise<void> {
    await this.request(`/${encodeURIComponent(this.config.phoneNumberId)}/messages`, {
      method: 'POST',
      body: { messaging_product: 'whatsapp', status: 'read', message_id: messageId },
    });
  }
}

/** True while free-form replies are allowed: within 24 hours of the customer's last message. */
export function canReplyFreely(lastCustomerMessageAt: Date | null | undefined, now: Date): boolean {
  return (
    !!lastCustomerMessageAt && now.getTime() - lastCustomerMessageAt.getTime() < 24 * 3_600_000
  );
}
