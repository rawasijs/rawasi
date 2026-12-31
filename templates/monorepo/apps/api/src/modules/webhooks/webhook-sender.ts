import { Inject, Injectable } from '@nestjs/common';
import { assertSafeUrl } from '@rawasi/server';
import { sendWebhook, type SendInput, type SendResult } from '@rawasi/webhooks';
import { ENV, type Env } from '../../config/env';

/** What goes out to other systems, and where it may go: a test puts a stand-in in its place. */
@Injectable()
export class WebhookSender {
  constructor(@Inject(ENV) private readonly env: Env) {}

  /** Refused (`UrlNotAllowedError`): what is not https, or leads inside the server's own network. */
  async check(url: string): Promise<void> {
    await assertSafeUrl(url, this.options());
  }

  send(input: SendInput): Promise<SendResult> {
    return sendWebhook(input, this.options());
  }

  /** On a developer's machine alone, a system on the same machine may be told. */
  private options() {
    const local = this.env.NODE_ENV === 'development';
    return { allowHttp: local, allowPrivate: local };
  }
}
