---
title: بوابات الدفع
description: بوابات الدفع السعودية من واجهة واحدة، بالهللات. صفحة الدفع، وحالة الدفعة، والاسترداد، وإشعارات لا تُصدَّق قبل التحقق منها.
---

حزمة `@rawasi/payments` تعطي كل بوابات الدفع السعودية واجهة واحدة اسمها `PaymentProvider`. المبالغ
فيها كلها بالهللات وشاملة الضريبة. تختار البوابة من إعدادات مشروعك، وباقي الكود ما يتغير.

| البوابة                             | أين يدفع العميل                                                   | متى يُصدَّق إشعارها                                  |
| ----------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------- |
| `HyperPay`                          | في صفحتك أنت، بنموذج البطاقة من HyperPay (مدى وVisa وMastercard)  | إذا انفتح بمفتاحك (AES-GCM)                       |
| `Moyasar` (ميسّر)                    | صفحة ميسّر: مدى وVisa وMastercard وApple Pay وSamsung Pay وSTC Pay | إذا طابق الرمز السري، وبعدها نسأل ميسّر            |
| `Tap`                               | صفحة Tap، بكل طرق الدفع المفعّلة في الحساب                         | بتوقيع `hashstring` بمفتاحك السري                 |
| `PayTabs`                           | صفحة PayTabs                                                      | بتوقيع `signature` على المحتوى كامل               |
| `Geidea` (جيديا)                    | صفحة جيديا                                                        | نسأل جيديا عن الطلب نفسه                          |
| `Aps` (خدمات أمازون للدفع، PayFort) | صفحة APS، يوصلها المتصفح بنموذج موقّع                              | بتوقيع عبارة الرد (SHA response phrase)           |
| `Tabby` (تابي)                      | صفحة تابي: التقسيط على أربع                                       | إذا طابقت الترويسة السرية، وبعدها نسأل تابي       |
| `Tamara` (تمارا)                    | صفحة تمارا: التقسيط                                               | برمز (JWT) موقّع برمز الإشعارات، وبعدها نسأل تمارا |

HyperPay شغّالة اليوم في مشروع متجر. الباقي مبني من التوثيق الرسمي لكل بوابة، ومختبر على نسخة
بديلة منها، ولم يُجرَّب بعد على بيئة الاختبار (sandbox) الخاصة بالبوابة نفسها. الطلبات اللي تروح
لتابي وتمارا وTap وجيديا مفحوصة حقلاً حقلاً مقابل الوصف الرسمي (OpenAPI) اللي تنشره كل بوابة، وتوقيع
صفحة الرجوع في PayTabs مطابق للمثال المنشور في توثيقهم. جرّب دفعة على بيئة الاختبار عند البوابة قبل
ما تستقبل فلوساً حقيقية.

## المسار، نفسه لكل البوابات

```ts
import { Moyasar, amountMatches, type PaymentProvider } from '@rawasi/payments';

// ابنِ البوابة مع كل طلب من الإعدادات، عشان أي مفتاح يتغير هناك يسري فوراً.
const provider: PaymentProvider = new Moyasar({
  secretKey: env.MOYASAR_SECRET_KEY,
  webhookSecret: env.MOYASAR_WEBHOOK_SECRET,
});

// ١. الدفعة. احفظ `id` و`reference` مع سجل الدفعة.
const session = await provider.createPayment({
  amount: invoice.total, // بالهللات، شامل الضريبة
  orderReference: invoice.number,
  description: `فاتورة ${invoice.number}`,
  returnUrl: `https://app.example.com/invoices/${invoice.id}/paid`,
  webhookUrl: 'https://app.example.com/webhooks/payments', // Tap وPayTabs وجيديا تأخذه هنا
  customer: { givenName: 'نورة', surname: 'القحطاني', email: payer.email, phone: payer.mobile },
});

// ٢. وجّه العميل: `redirectUrl` لأغلب البوابات، و`form` لـ APS (اعرض حقوله المخفية وأرسله)،
//    و`widget` لـ HyperPay (نموذج البطاقة في صفحتك).

// ٣. رجوع العميل لصفحتك ما يثبت شيئاً: اسأل البوابة.
const event = await provider.lookup(payment.providerId, payment.reference);

// ٤. إشعار البوابة، بالمحتوى الخام كما وصل. null معناها أنه ليس منها: رد بـ 401.
const event = await provider.verifyWebhook(req.rawBody, req.headers);
if (!event) throw new UnauthorizedException();

// في ٣ و٤: تصرّف مرة واحدة لكل eventId، وفقط إذا كان المبلغ هو مبلغ الدفعة.
if (event.outcome === 'succeeded' && amountMatches(event, payment)) {
  await payments.markPaid(payment.id, event.eventId, { ...payment.reference, ...event.reference });
}

// ٥. الاسترداد، كامل أو جزئي، برقم من عندك.
await provider.refund({ reference: payment.reference, amount: 5_000, refundReference: `RF-${id}` });
```

قيم `outcome` أربع:

- `succeeded`: انخصم المبلغ. الدفعة اللي استرددتها بعدين تبقى `succeeded`، لأن الاسترداد قرارك أنت.
- `failed`: رُفضت أو أُلغيت أو انتهت مدتها. العميل يقدر يبدأ دفعة جديدة.
- `pending`: ما انعرف مصيرها بعد. اسأل لاحقاً.
- `ignored`: الإشعار عن شيء ثاني، مثل إشعار استرداد أو تجربة. رد بـ 200 ولا تسوي شيئاً.

ادمج `reference` في كل حدث مع اللي حافظه عندك، لأن فيه الأرقام اللي يحتاجها الاسترداد.

## لماذا نسأل البوابة عن بعض الإشعارات

بعض البوابات توقيعها يغطي محتوى الإشعار نفسه: HyperPay وTap وPayTabs وAPS. هذي نصدّق إشعارها
مباشرة بعد التحقق من توقيعه.

الباقي إشعاره ما يضمن محتواه:

- ميسّر: الرمز السري داخل المحتوى نفسه. وإذا أرسلت ميسّر رمز تأكيد لإشعار جديد (يُرسل مرة وحدة،
  وبدونه ما يوصل أي إشعار)، نرجّعه لها تلقائياً.
- تابي: ترويسة ثابتة.
- تمارا: الرمز (JWT) ما يشمل المحتوى.
- جيديا: صيغة توقيعها غير واضحة في توثيقها.

إشعارات هذي البوابات نتعامل معها كتنبيه فقط: نسأل البوابة بمفاتيحك عن حالة الدفعة، ونرجع جوابها
هي، مو كلام الإشعار. وهذا اللي توصي به تابي وميسّر في توثيقهم.

## الدفع لاحقاً: تابي وتمارا

قبل ما تعرض التقسيط، تقيّم البوابتين العميل، فتحتاجان بيانات أكثر:

- اسم العميل وجواله، وبريده لتابي.
- بنود الطلب في `items`، ولكل بند `category` عند تابي.
- `history`: متى سجّل العميل عندك، وكم طلب دفعه قبل.
- عنوان الشحن `shipping` لتابي.

البيانات الناقصة تُذكر كلها مرة واحدة في `PAYMENT_DETAILS_MISSING`. وإذا رفضت تابي العميل قبل
صفحتها، يجيك `PAYMENT_DECLINED`: اعرض عليه طريقة دفع ثانية.

اللي يوافق عليه العميل يُثبَّت داخل `lookup`، فتقرأ النتيجة `succeeded`:

- تابي: نحصّل المبلغ كاملاً.
- تمارا: نطلب «التفويض»، ووقتها تعتبر تمارا الطلب مدفوعاً.

التحصيل عند تمارا يعني إبلاغها أن الطلب وصل العميل. فعّل التحصيل التلقائي في بوابة تمارا، أو تحصّله
تمارا بنفسها بعد 21 يوماً من التفويض. لو استرددت قبل التحصيل، يُلغى المبلغ من الطلب بدل الاسترداد،
والعميل يرجع له نفس المبلغ.

## حفظ البطاقة والخصم بدون العميل

لتجديد الاشتراكات: يوافق العميل مرة واحدة، فتحفظ البوابة بطاقته، وبعدها تخصم منها بدون حضوره ولا
رمز تحقق. هذا متاح في ميسر وتاب وPayTabs، وتفعّله البوابة لحسابك (ميسر: tokenization، تاب: Save
Card، PayTabs: Recurring). احفظ `SavedCard` مع العميل: فيه معرّفات البوابة فقط، وما فيه رقم البطاقة.

```ts
// 1. احفظها مع أول دفعة. تاب وPayTabs: من صفحتها، بـ saveCard. وقل للعميل في صفحتك إن بطاقته
//    ستُخصم مع كل تجديد.
await tap.createPayment({ ...input, saveCard: true });
const event = await tap.lookup(payment.providerId); // أو من الإشعار
if (event.outcome === 'succeeded' && event.savedCard)
  await payers.keepCard(payer.id, event.savedCard);

//    ميسر: نموذج الدفع حقها على صفحتك يحفظها (credit_card: { save_card: true }) ويعطيك توكن.
//    تحقق منه عند ميسر قبل ما تحفظه:
const card = await moyasar.savedCard(tokenFromTheForm); // PAYMENT_DECLINED إذا ما تحقق العميل

// 2. اخصم منها بدون العميل
if (chargesSavedCards(provider)) {
  const charge = await provider.chargeSavedCard({
    card,
    amount: invoice.total,
    chargeReference: `${invoice.number}-${attempt}`, // جديد لكل خصم
    returnUrl: 'https://app.example.com/billing', // ميسر وتاب تطلبانه
    customer: payer, // تاب تحتاج الاسم والإيميل أو الجوال
  });
  // succeeded | failed (مرفوض: البطاقة باقية، حاول يوماً آخر) | pending (اسأل بـ lookup لاحقاً)
}

// 3. العميل حذف البطاقة أو ألغى
await provider.deleteSavedCard(card);
```

لو ما وصل رد على الخصم: ميسر وتاب تأخذان `chargeReference` مفتاحاً يمنع التكرار، فأعد نفس الخصم بنفس
المرجع بأمان (`PAYMENT_PROVIDER_UNREACHABLE`). PayTabs ما تمنع التكرار: يرجع `CHARGE_OUTCOME_UNKNOWN`،
فراجع لوحتها قبل أي خصم ثاني. وباقي البوابات ترفض `saveCard` بدل ما تتجاهله.

## الأخطاء

كل فشل يرجع `PaymentError` ومعه `code` من `PAYMENT_ERROR_CODES`. أضف هذي الأكواد لأكواد أخطاء
مشروعك. المفتاح المرفوض يرجع `PAYMENT_NOT_CONFIGURED`، وما يُحسب أبداً دفعة مرفوضة.

`retriable` تكون true إذا يجوز تكرار نفس الطلب، يعني في حالتين:

- ما وصل رد من البوابة.
- البوابة تعتبر الاسترداد المكرر نفس الاسترداد: Tap وتابي وتمارا، إذا أرسلته بنفس
  `refundReference`.

في باقي البوابات، الاسترداد اللي ما وصله رد يرجع `REFUND_OUTCOME_UNKNOWN`. ممكن يكون تم فعلاً،
فراجع لوحة البوابة قبل ما ترسله مرة ثانية.
