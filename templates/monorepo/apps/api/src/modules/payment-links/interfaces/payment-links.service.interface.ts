import type { ListQuery } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type {
  AskForRecordDto,
  CreatePaymentLinkDto,
  MarkPaidDto,
  PaymentLinkDetailDto,
  PaymentLinkDto,
  PaymentLinksQueryDto,
  PaymentLinksSummaryDto,
  RefundPaymentLinkDto,
  SendPaymentLinkDto,
  SettleRefundDto,
} from '../dto/payment-link.dto';

export const PAYMENT_LINKS_SERVICE = Symbol('PAYMENT_LINKS_SERVICE');

/** Who asks, and where. */
export interface PaymentCaller {
  scopeId: string;
  userId: string;
  locale: Locale;
  can: (key: string) => boolean;
}

/** What the team asks its customers for. */
export interface IPaymentLinksService {
  list(me: PaymentCaller, q: ListQuery<PaymentLinksQueryDto>): Promise<Paginated<PaymentLinkDto>>;
  summary(me: PaymentCaller): Promise<PaymentLinksSummaryDto>;
  get(me: PaymentCaller, id: string): Promise<PaymentLinkDetailDto>;
  create(me: PaymentCaller, dto: CreatePaymentLinkDto): Promise<PaymentLinkDetailDto>;
  /** A record's own: what it comes to is read from it. */
  askForRecord(me: PaymentCaller, dto: AskForRecordDto): Promise<PaymentLinkDetailDto>;
  send(me: PaymentCaller, id: string, dto: SendPaymentLinkDto): Promise<void>;
  markPaid(me: PaymentCaller, id: string, dto: MarkPaidDto): Promise<PaymentLinkDetailDto>;
  /** Asks the gateway now whether it was paid. */
  check(me: PaymentCaller, id: string): Promise<PaymentLinkDetailDto>;
  cancel(me: PaymentCaller, id: string): Promise<PaymentLinkDetailDto>;
  refund(me: PaymentCaller, id: string, dto: RefundPaymentLinkDto): Promise<PaymentLinkDetailDto>;
  sendRefund(me: PaymentCaller, id: string, refundId: string): Promise<PaymentLinkDetailDto>;
  settleRefund(
    me: PaymentCaller,
    id: string,
    refundId: string,
    dto: SettleRefundDto,
  ): Promise<PaymentLinkDetailDto>;
}
