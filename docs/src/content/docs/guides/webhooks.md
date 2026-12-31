---
title: إشعارات الأنظمة الأخرى
description: أبلغ نظام المحاسبة أو Zapier أو أي نظام عندك فورًا بما يحدث في مشروعك، بإشعار موقّع يُعاد إن لم يصل.
---

المشروع المُنشأ مع هذه الميزة (`webhooks`، وتحتاج الحسابات `accounts`: مفعّلة افتراضياً، أو تضيفها لاحقاً بـ
`pnpm rawasi add webhooks`) يُبلغ أنظمتك الأخرى بما يحدث فيه لحظة حدوثه: رابط دُفع، فاتورة صدرت، سجل أُضيف.

وإن كان النظام الآخر هو من يسأل، فأعطه مفتاحاً من [ربط البرامج](../connections/) بدلاً منها.

## أضف نظاماً

من **الإعدادات ← إشعارات الأنظمة الأخرى**:

1. **اكتب اسمه وعنوانه**، ويبدأ بـ `https`. واختر ما يُبلَّغ به.
2. **انسخ مفتاح التوقيع** إلى النظام الآخر. يظهر مرة واحدة، وتنشئ غيره متى شئت.
3. **أرسل تجربة** وشاهد كيف رد.

مع [المنشآت](../organizations/) لكل منشأة أنظمتها، ولا تُبلَّغ إلا بما يخصها. ولا يختار أحد حدثاً لسجلات لا
يستطيع رؤيتها.

## ما يُبلَّغ به

| الحدث                                                      | متى                        |
| ---------------------------------------------------------- | -------------------------- |
| `payment-links.paid`، `payment-links.refunded`             | دُفع رابط، أو أُعيد منه مبلغ |
| `approvals.approved`، `approvals.rejected`                 | وُوفق على طلب أو رُفض        |
| `invoicing-invoices.issued`، `invoicing-invoices.credited` | صدرت فاتورة أو إشعار دائن  |
| `<resource>.created`، `.updated`، `.deleted`               | سجلات كل مديول تولّده       |

وما يُستورد من ملف Excel لا يُبلَّغ به صفاً صفاً.

## ما يصل

طلب `POST` فيه رقم السجل وما يلزم للتصرف فوراً. **بلا اسم ولا جوال ولا بريد**: يقرؤها النظام الآخر من الـ API
بمفتاحه.

```json
{
  "id": "0b8f…",
  "event": "payment-links.paid",
  "createdAt": "2027-01-15T09:30:00.000Z",
  "scopeId": "7d1c…",
  "data": { "id": "5e2a…", "reference": "PL-7K2M9QX", "amount": 150000, "via": "gateway" }
}
```

و`id` رقم الإشعار نفسه في كل محاولة: إن وصلك مرتين فتصرف مرة واحدة.

## تأكد أنه من تطبيقك

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

// rawBody: النص كما وصل، قبل قراءته كـ JSON
function isOurs(header, rawBody, secret) {
  const { t, v1 } = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  return v1?.length === expected.length && timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}
```

والتوقيع في `x-webhook-signature`، ومعه `x-webhook-event` و`x-webhook-delivery`.

## إن لم يصل

الرد بـ 2xx خلال 10 ثوانٍ يعني أنه وصل. وغيره يُعاد بعد دقيقة، ثم 5 و30 دقيقة، ثم ساعتين و12 ساعة. وبعد 20
محاولة فاشلة متتالية يتوقف الإرسال إلى ذلك النظام، ويصل من أضافه إشعار.

وفي صفحة **ما أُرسل** كل إشعار خلال 30 يوماً وكيف رد عليه، وزر لإعادة إرساله.

## حدث من مشروعك

المديولات المولّدة جاهزة. وما يخص مشروعك تسميه مرة، وتقوله بعد حفظ التغيير:

```ts
import { WEBHOOKS, type IWebhooks } from '../webhooks/interfaces/webhooks.interface';

constructor(@Inject(WEBHOOKS) private readonly webhooks: IWebhooks) {}

onModuleInit() {
  this.webhooks.kind('bookings', { confirmed: { ar: 'تأكد حجز', en: 'Booking confirmed' } });
}

await this.webhooks.happened('bookings', 'confirmed', {
  scopeId,
  once: booking.id,
  data: { id: booking.id, number: booking.number },
});
```

لا ترمي خطأً أبداً: ما حُفظ يبقى، وصل الإشعار أو لم يصل. و`once` حيث قد يُقال الشيء نفسه مرتين، فيُرسل مرة.

## الصلاحيات

`webhooks:view` لرؤية الأنظمة وما أُرسل إليها، و`webhooks:create` و`webhooks:update` و`webhooks:delete`
لإضافتها وتغييرها وحذفها، للأشخاص وحدهم.

## المسارات

```text
GET    /api/v1/webhooks/events                             ما يمكن التبليغ به
GET    /api/v1/webhooks                                    الأنظمة
POST   /api/v1/webhooks                                    نظام جديد، ومفتاحه مرة واحدة
PATCH  /api/v1/webhooks/:id                                تغييره أو إيقافه (GET لقراءته، DELETE لحذفه)
POST   /api/v1/webhooks/:id/secret                         مفتاح جديد
POST   /api/v1/webhooks/:id/test                           تجربة الآن
GET    /api/v1/webhooks/:id/deliveries                     ما أُرسل إليه
POST   /api/v1/webhooks/:id/deliveries/:deliveryId/send    إعادة إرساله
```
