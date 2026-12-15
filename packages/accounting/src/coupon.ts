import type { Halalas } from '@rawasi/shared';

export interface Coupon {
  active: boolean;
  type: 'percent' | 'fixed';
  /** Basis points for `percent` (1000 = 10%), halalas for `fixed`. */
  value: number;
  /** Cap on a percent discount, in halalas. */
  maxDiscount?: Halalas | null;
  /** Smallest order the coupon applies to, in halalas. */
  minOrder?: Halalas | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  usageLimit?: number | null;
  perCustomerLimit?: number | null;
}

export interface CouponContext {
  /** What the discount applies to, in halalas. */
  amount: Halalas;
  now: Date;
  /** Times used so far, by everyone and by this customer (counted by the caller). */
  usedCount: number;
  usedByCustomer: number;
}

export type CouponReason =
  'inactive' | 'not_started' | 'expired' | 'below_minimum' | 'used_up' | 'already_used';
export type CouponResult =
  { ok: true; discount: Halalas } | { ok: false; reason: CouponReason; minOrder?: Halalas };

/** Whether a coupon applies, and how much it takes off. The discount never exceeds the amount. */
export function evaluateCoupon(coupon: Coupon, ctx: CouponContext): CouponResult {
  if (!coupon.active) return { ok: false, reason: 'inactive' };
  if (coupon.startsAt && ctx.now < coupon.startsAt) return { ok: false, reason: 'not_started' };
  if (coupon.endsAt && ctx.now >= coupon.endsAt) return { ok: false, reason: 'expired' };
  if (coupon.minOrder && ctx.amount < coupon.minOrder)
    return { ok: false, reason: 'below_minimum', minOrder: coupon.minOrder };
  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    ctx.usedCount >= coupon.usageLimit
  )
    return { ok: false, reason: 'used_up' };
  if (
    coupon.perCustomerLimit !== null &&
    coupon.perCustomerLimit !== undefined &&
    ctx.usedByCustomer >= coupon.perCustomerLimit
  )
    return { ok: false, reason: 'already_used' };
  let discount =
    coupon.type === 'percent' ? Math.round((ctx.amount * coupon.value) / 10_000) : coupon.value;
  if (coupon.type === 'percent' && coupon.maxDiscount !== null && coupon.maxDiscount !== undefined)
    discount = Math.min(discount, coupon.maxDiscount);
  return { ok: true, discount: Math.max(0, Math.min(discount, ctx.amount)) };
}
