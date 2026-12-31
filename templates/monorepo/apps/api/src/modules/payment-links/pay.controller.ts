import { randomBytes } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  StreamableFile,
  type RawBodyRequest,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiExcludeEndpoint,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Public } from '@rawasi/nest-auth';
import { formatMoney } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { cardPage, cardPagePolicy } from './card-page';
import { TOKEN } from './common/link';
import { PayCheckoutDto, PayPageDto, StartCheckoutDto } from './dto/payment-link.dto';
import { PaymentCheckoutService } from './payment-checkout.service';
import { TestGateway } from './test-gateway';
import { payUrl } from './urls';

/** How often one address may open a link, and ask the gateway for a page. */
const VIEW_LIMIT = { default: { limit: 60, ttl: 60_000 } };
const CHECKOUT_LIMIT = { default: { limit: 30, ttl: 60_000 } };

interface Answer {
  setHeader(name: string, value: string): void;
  redirect(status: number, url: string): void;
}

/** A payment link, for whoever has it: its long random end is what lets them see and pay it. */
@ApiTags('payment-links')
@Public()
@Controller('payment-links')
export class PayController {
  constructor(
    private readonly checkouts: PaymentCheckoutService,
    private readonly test: TestGateway,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get('pay/:token')
  @Throttle(VIEW_LIMIT)
  @ApiOperation({ summary: 'What a payment link asks for' })
  @ApiOkResponse({ type: PayPageDto })
  @ApiNotFoundResponse()
  view(@Param('token') token: string) {
    return this.checkouts.view(known(token));
  }

  @Post('pay/:token/checkout')
  @HttpCode(HttpStatus.OK)
  @Throttle(CHECKOUT_LIMIT)
  @ApiOperation({ summary: 'Where the payer goes to pay it: a page of the gateway' })
  @ApiOkResponse({ type: PayCheckoutDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({
    description: 'PAYMENT_LINK_NOT_PENDING, PAYMENT_LINK_EXPIRED, PAYMENT_WAY_DECLINED',
  })
  @ApiServiceUnavailableResponse({ description: 'PAYMENT_GATEWAY_OFF' })
  checkout(@Param('token') token: string, @Body() dto: StartCheckoutDto) {
    return this.checkouts.checkout(known(token), dto);
  }

  /** The gateway's card form, for one that has no page of its own (HyperPay). */
  @Get('pay/:token/card/:attempt')
  @Throttle(VIEW_LIMIT)
  @ApiExcludeEndpoint()
  async card(
    @Param('token') token: string,
    @Param('attempt', ParseUUIDPipe) attempt: string,
    @Res({ passthrough: true }) res: Answer,
  ): Promise<StreamableFile | undefined> {
    const form = await this.checkouts.cardForm(known(token), attempt);
    // Paid, or left open too long: the link's own page says so, or opens another.
    if (!form) {
      res.redirect(HttpStatus.SEE_OTHER, payUrl(this.env, token));
      return undefined;
    }
    const nonce = randomBytes(16).toString('base64');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', cardPagePolicy(form, nonce));
    return new StreamableFile(Buffer.from(cardPage(form, nonce)), {
      type: 'text/html; charset=utf-8',
    });
  }

  @Post('pay/:token/confirm')
  @HttpCode(HttpStatus.OK)
  @Throttle(CHECKOUT_LIMIT)
  @ApiOperation({ summary: 'The payer is back from the gateway: it is asked whether they paid' })
  @ApiOkResponse({ type: PayPageDto })
  @ApiNotFoundResponse()
  confirm(@Param('token') token: string) {
    return this.checkouts.confirm(known(token));
  }

  @Post('webhook/:scope')
  @SkipThrottle()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Where a gateway says what became of a payment' })
  @ApiOkResponse({ description: 'Taken: acted on, or nothing to do' })
  @ApiUnauthorizedResponse({ description: 'Not from the gateway' })
  async webhook(
    @Param('scope') scope: string,
    @Req() req: RawBodyRequest<{ headers: Record<string, string | string[] | undefined> }>,
  ) {
    // The gateway signs its body, or is asked back: what is not its own is believed in nothing.
    if (!req.rawBody || !(await this.checkouts.webhook(scope, req.rawBody, req.headers)))
      throw AppError.of(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHENTICATED,
        'Not from the payment gateway',
      );
    return { ok: true };
  }

  /** The pretend gateway's page: pay, or decline. */
  @Get('test-gateway/:id')
  @ApiExcludeEndpoint()
  testPage(@Param('id') id: string, @Res({ passthrough: true }) res: Answer): StreamableFile {
    const payment = this.test.find(id);
    if (!payment) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such payment');
    res.setHeader('Cache-Control', 'no-store');
    // Nothing but this page's own style and links.
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    return new StreamableFile(Buffer.from(testPage(id, payment.amount)), {
      type: 'text/html; charset=utf-8',
    });
  }

  @Get('test-gateway/:id/:outcome')
  @ApiExcludeEndpoint()
  testOutcome(
    @Param('id') id: string,
    @Param('outcome') outcome: string,
    @Res({ passthrough: true }) res: Answer,
  ): void {
    const back =
      outcome === 'paid' || outcome === 'declined'
        ? this.test.decide(id, outcome === 'paid' ? 'succeeded' : 'failed')
        : null;
    if (!back) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such payment');
    res.redirect(HttpStatus.SEE_OTHER, back);
  }
}

function known(token: string): string {
  if (!TOKEN.test(token)) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such payment link');
  return token;
}

/** `id` is one this app made (`test_` and hexadecimal): it is found before it is written here. */
const testPage = (id: string, amount: number) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>بوابة دفع تجريبية</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f3f4f6;
    font-family: system-ui, 'Segoe UI', Tahoma, sans-serif; color: #111827; }
  main { width: min(400px, calc(100% - 32px)); box-sizing: border-box; background: #fff;
    border: 1px solid #e5e7eb; border-radius: 16px; padding: 28px; text-align: center; }
  .tag { display: inline-block; background: #fef3c7; color: #92400e; border-radius: 999px;
    padding: 4px 14px; font-size: 13px; font-weight: 700; }
  .amount { font-size: 32px; font-weight: 800; margin: 20px 0; }
  a { display: block; border-radius: 12px; padding: 14px; font-weight: 700; text-decoration: none;
    margin-top: 10px; }
  .pay { background: #111827; color: #fff; }
  .decline { border: 1px solid #9ca3af; color: #111827; }
</style>
</head>
<body>
<main>
  <span class="tag">بوابة تجريبية: لا يُخصم أي مبلغ</span>
  <div class="amount">${formatMoney(amount, 'ar')}</div>
  <a class="pay" href="${id}/paid">ادفع (نجاح)</a>
  <a class="decline" href="${id}/declined">ارفض البطاقة (فشل)</a>
</main>
</body>
</html>`;
