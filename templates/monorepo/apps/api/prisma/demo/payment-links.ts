import { ArabicFaker } from '@rawasi/seed';
import type { PrismaClient } from '../../src/generated/prisma';
import { DEFAULT_SCOPE } from '../../src/common/access';
import { newReference, newToken } from '../../src/modules/payment-links/common/link';
import { TEST_PROVIDER } from '../../src/modules/payment-links/common/providers';
import type { Demo } from './index';

const DAY = 86_400_000;

/** What customers are asked for, in riyals, and what became of it. */
const ASKED = [
  ['دفعة أولى من تصميم المتجر', 4_500, 'paid'],
  ['استشارة لمدة ساعة', 350, 'paid'],
  ['صيانة سنوية', 2_800, 'pending'],
  ['حقيبة تدريبية', 620, 'refunded'],
  ['رسوم التوصيل والتركيب', 180, 'pending'],
  ['الدفعة الأخيرة من المشروع', 9_750, 'pending'],
  ['حضور ورشة العمل', 299, 'paid'],
  ['باقة التصوير', 1_200, 'cancelled'],
  ['تجديد الاشتراك', 990, 'manual'],
  ['دورة المبيعات', 1_450, 'partly'],
] as const;

/** Whose links they are: the organization the administrator owns, or the app's own. */
async function scopeFor(prisma: PrismaClient, _adminId: string): Promise<string | null> {
  // rawasi:feature organizations
  if (_adminId) {
    const own = await prisma.membership.findFirst({
      where: { userId: _adminId, role: { isOwner: true } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { organizationId: true },
    });
    return own?.organizationId ?? null;
  }
  // rawasi:end organizations
  return Promise.resolve(prisma && DEFAULT_SCOPE);
}

/** Links that wait, were paid, and were given back; and the pretend gateway, so they can be paid. */
export async function fillPaymentLinks({ prisma, now, adminEmail }: Demo): Promise<void> {
  const admin = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });
  const scopeId = admin && (await scopeFor(prisma, admin.id));
  if (!scopeId || (await prisma.paymentLink.count({ where: { scopeId } })) > 0) return;
  if ((await prisma.paymentLinkGateway.count({ where: { scopeId } })) === 0)
    await prisma.paymentLinkGateway.create({
      data: { scopeId, provider: TEST_PROVIDER, values: {}, activeOf: scopeId },
    });

  const faker = new ArabicFaker('payment-links');
  for (const [i, [description, riyals, fate]] of ASKED.entries()) {
    const { name, mobile, email } = faker.person();
    const createdAt = new Date(now.getTime() - (i + 1) * 2 * DAY);
    const amount = riyals * 100;
    const back = fate === 'refunded' ? amount : fate === 'partly' ? 50_000 : 0;
    const paid = fate !== 'pending' && fate !== 'cancelled';
    const paidAt = paid ? new Date(createdAt.getTime() + DAY / 4) : null;
    const byHand = fate === 'manual';
    const id = `test_${faker.code(10)}`;
    await prisma.paymentLink.create({
      data: {
        ...{ scopeId, reference: newReference(), token: newToken(), createdById: admin.id },
        ...{ payerName: name, payerPhone: mobile, payerEmail: email, description, amount },
        status: fate === 'refunded' ? 'refunded' : paid ? 'paid' : fate,
        ...{ createdAt, paidAt, refundedAmount: back },
        ...(paid ? { paidVia: byHand ? 'manual' : 'gateway' } : {}),
        ...(byHand ? { paidNote: 'حوالة بنكية' } : {}),
        ...(paid && !byHand
          ? { provider: TEST_PROVIDER, providerPaymentId: id, providerReference: { id } }
          : {}),
        ...(back
          ? {
              refunds: {
                create: {
                  ...{ amount: back, status: 'done', requestedById: admin.id },
                  reason: 'اعتذر العميل عن الموعد',
                  ...{ createdAt: paidAt!, settledAt: paidAt },
                },
              },
            }
          : {}),
      },
    });
  }
}
