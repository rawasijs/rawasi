import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { AppError } from '@rawasi/nest-common';
import { BASE_ERROR_CODES } from '@rawasi/shared';
import {
  canReplyFreely,
  parseWebhook,
  verifySignatureOf,
  WhatsAppClient,
  WhatsAppError,
  type Choice,
  type InboundMessage,
} from './whatsapp-deps';
import {
  WHATSAPP_ERROR_CODES,
  WHATSAPP_OPTIONS,
  type WhatsAppAccount,
  type WhatsAppModuleOptions,
} from './options';

/** Sending and receiving, for the module's routes and for the project's own code. */
@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(@Inject(WHATSAPP_OPTIONS) private readonly options: WhatsAppModuleOptions) {}

  private async accountFor(phoneNumberId: string): Promise<WhatsAppAccount> {
    const account = await this.options.account(phoneNumberId);
    if (!account)
      throw AppError.of(
        HttpStatus.NOT_FOUND,
        BASE_ERROR_CODES.NOT_FOUND,
        'This WhatsApp number is not configured',
      );
    return account;
  }

  /** The number a send goes from: the one named, else the default. */
  private sender(from: string | undefined): string {
    const id = from ?? this.options.defaultPhoneNumberId;
    if (!id)
      throw AppError.of(
        HttpStatus.NOT_FOUND,
        BASE_ERROR_CODES.NOT_FOUND,
        'No WhatsApp number to send from',
      );
    return id;
  }

  private client(account: WhatsAppAccount): WhatsAppClient {
    return new WhatsAppClient({
      ...account,
      ...(this.options.fetch ? { fetch: this.options.fetch } : {}),
    });
  }

  private sendFailed(e: unknown): AppError {
    if (e instanceof WhatsAppError) {
      return AppError.of(
        HttpStatus.BAD_GATEWAY,
        WHATSAPP_ERROR_CODES.WHATSAPP_SEND_FAILED,
        'WhatsApp refused the message',
        { meta: { code: e.code } },
      );
    }
    return e instanceof AppError
      ? (e as AppError<string>)
      : AppError.of(
          HttpStatus.BAD_GATEWAY,
          WHATSAPP_ERROR_CODES.WHATSAPP_SEND_FAILED,
          'WhatsApp could not be reached',
        );
  }

  /** Free text: refused with WHATSAPP_WINDOW_CLOSED outside the 24 hours after the customer last wrote. */
  async sendText(to: string, text: string, options: { from?: string; now?: Date } = {}) {
    const now = options.now ?? new Date();
    const contact = to.replace(/^\+/, '');
    const account = await this.accountFor(this.sender(options.from));
    if (
      !canReplyFreely(await this.options.store.lastInboundAt(contact, account.phoneNumberId), now)
    ) {
      throw AppError.of(
        HttpStatus.CONFLICT,
        WHATSAPP_ERROR_CODES.WHATSAPP_WINDOW_CLOSED,
        'More than 24 hours since the customer wrote: send a template',
      );
    }
    try {
      const { messageId } = await this.client(account).sendText(to, text);
      await this.options.store.saveOutbound({
        phoneNumberId: account.phoneNumberId,
        waMessageId: messageId ?? `local-${now.getTime()}`,
        to,
        type: 'text',
        text,
        at: now,
      });
      return { messageId };
    } catch (e) {
      throw this.sendFailed(e);
    }
  }

  /** An approved template: works any time (starts or resumes a conversation). */
  async sendTemplate(
    to: string,
    template: string,
    language: string,
    params: string[] = [],
    options: { from?: string; now?: Date; preview?: string } = {},
  ) {
    const now = options.now ?? new Date();
    const account = await this.accountFor(this.sender(options.from));
    try {
      const { messageId } = await this.client(account).sendTemplate(to, template, language, params);
      await this.options.store.saveOutbound({
        phoneNumberId: account.phoneNumberId,
        waMessageId: messageId ?? `local-${now.getTime()}`,
        to,
        type: 'template',
        text: options.preview ?? `[${template}]`,
        at: now,
      });
      return { messageId };
    } catch (e) {
      throw this.sendFailed(e);
    }
  }

  async sendChoices(
    to: string,
    body: string,
    choices: Choice[],
    options: { from?: string; now?: Date; listButton?: string } = {},
  ) {
    const now = options.now ?? new Date();
    const account = await this.accountFor(this.sender(options.from));
    try {
      const { messageId } = await this.client(account).sendChoices(to, body, choices, {
        listButton: options.listButton,
      });
      await this.options.store.saveOutbound({
        phoneNumberId: account.phoneNumberId,
        waMessageId: messageId ?? `local-${now.getTime()}`,
        to,
        type: 'interactive',
        text: body,
        at: now,
      });
      return { messageId };
    } catch (e) {
      throw this.sendFailed(e);
    }
  }

  verifySignature(rawBody: Buffer | string | undefined, header: string | undefined): boolean {
    if (rawBody === undefined) {
      this.logger.error('WhatsApp webhook has no raw body: create the app with { rawBody: true }');
      return false;
    }
    return verifySignatureOf(rawBody, header, this.options.appSecret);
  }

  /** Stores and hands on everything in one webhook body. Hook errors are logged, never thrown. */
  async receive(body: unknown): Promise<{ messages: number; statuses: number }> {
    let messages = 0;
    let statuses = 0;
    for (const event of parseWebhook(body)) {
      if (event.kind === 'message') {
        if (!(await this.options.store.saveInbound(event))) continue;
        messages++;
        await this.handleMessage(event);
      } else if (await this.options.store.applyStatus(event)) {
        statuses++;
        await this.safely(() => this.options.onStatus?.(event), 'onStatus');
      }
    }
    return { messages, statuses };
  }

  private async handleMessage(message: InboundMessage): Promise<void> {
    const account = await this.options.account(message.phoneNumberId);
    if (!account) {
      this.logger.warn(`Message for an unknown number ${message.phoneNumberId}`);
      return;
    }
    if (this.options.markRead)
      await this.safely(() => this.client(account).markRead(message.messageId), 'markRead');
    await this.safely(
      () =>
        this.options.onMessage?.(message, {
          account,
          reply: async (text) => {
            await this.sendText(message.from, text, { from: account.phoneNumberId });
          },
        }),
      'onMessage',
    );
  }

  private async safely(fn: () => unknown, what: string): Promise<void> {
    try {
      await fn();
    } catch (e) {
      this.logger.error(`WhatsApp ${what} failed`, e instanceof Error ? e.stack : String(e));
    }
  }

  /** The inbox; with `phoneNumberId`, that business number's conversations only. */
  conversations(q: { page: number; limit: number; search?: string; phoneNumberId?: string }) {
    return this.options.store.conversations(q);
  }

  /** One conversation, newest first; with `phoneNumberId`, with that business number only. */
  thread(contact: string, q: { page: number; limit: number; phoneNumberId?: string }) {
    return this.options.store.thread(contact.replace(/^\+/, ''), q);
  }

  subscriptionChallenge(
    query: Record<string, unknown>,
    verify: (q: Record<string, unknown>, token: string) => string | null,
  ): string | null {
    return verify(query, this.options.verifyToken);
  }
}
