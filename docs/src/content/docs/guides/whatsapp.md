---
title: واتساب
description: لكل منشأة رقم واتساب للأعمال خاص بها، تقرأ منه محادثات عملائها وترد عليهم.
---

المشروع المُنشأ مع واتساب (ميزة `whatsapp`، وتحتاج المنشآت: مفعّلة افتراضياً، أو تضيفها لاحقاً بـ
`pnpm rawasi add whatsapp`) فيه صفحة «واتساب». لكل منشأة رقمها الخاص من Meta، وكل منشأة ترى محادثاتها
فقط.

## ما يراه المستخدم

- **المحادثات:** عميل في كل سطر، آخر رسالة، ومتى، وكم رسالة منه بلا رد. وفيها بحث برقم العميل أو
  اسمه، وتتحدث وحدها كل 15 ثانية.
- **المحادثة:** الرسائل من الأقدم إلى الأحدث، وحالة كل رسالة مرسلة (أُرسلت، وصلت، قُرئت، لم تصل)
  ومن أرسلها من فريق المنشأة.
- **الرد:**
  - **خلال 24 ساعة من آخر رسالة للعميل:** نص حر.
  - **بعدها، أو لبدء محادثة جديدة:** قالب معتمد من Meta، باسمه ولغته وقيمه بالترتيب. هذا شرط من
    واتساب نفسها (`WHATSAPP_WINDOW_CLOSED`).
- **«رقم واتساب»:** يربط فيه صاحب الصلاحية رقم المنشأة، ويرى عنوان الـ Webhook.

## الربط

**مرة واحدة لتطبيقك (فريق التشغيل):**

1. أنشئ تطبيقاً في Meta for Developers وأضف له منتج WhatsApp.
2. اضبط في `apps/api/.env`:

   ```bash
   WHATSAPP_APP_SECRET=…      # App secret من إعدادات التطبيق
   WHATSAPP_VERIFY_TOKEN=…    # أي نص طويل تختاره، وتكتبه في Meta أيضاً
   ```

3. في إعدادات الـ Webhook في Meta: العنوان `https://<عنوان الواجهة>/api/v1/whatsapp/webhook`، ونفس
   `WHATSAPP_VERIFY_TOKEN`، واشترك في حقل `messages`.

بدون هذين الإعدادين يرفض الـ Webhook كل شيء، وتقول صفحة «رقم واتساب» ذلك.

**لكل منشأة:** من WhatsApp Manager تأخذ «معرّف رقم الهاتف» (Phone number ID) ورمز وصول لمستخدم نظام
(System user) بصلاحية `whatsapp_business_messaging`، وتكتبهما في «رقم واتساب». يتحقق التطبيق منهما مع
Meta قبل الحفظ (`WHATSAPP_NUMBER_REFUSED` إن رفضتهما)، ويحفظ الرمز مشفّراً بـ `ENCRYPTION_KEYS` ولا يعيده
أبداً. والرقم لمنشأة واحدة فقط (`WHATSAPP_NUMBER_TAKEN`).

## لكل منشأة محادثاتها

- **الرسالة الواردة:** تُحفظ مع المنشأة صاحبة الرقم الذي وصلت إليه. ورسالة لرقم لم تربطه أي منشأة
  تُهمل.
- **الـ 24 ساعة:** تُحسب لكل رقم وحده. العميل الذي كتب لمنشأة لم يكتب لغيرها.
- **فصل الرقم:** تبقى المحادثات مع المنشأة، ولا تصل رسائل جديدة حتى يُربط من جديد.

## الصلاحيات

| المفتاح                    | ما يفتحه                      |
| -------------------------- | ----------------------------- |
| `whatsapp:view`            | قراءة المحادثات               |
| `whatsapp:send`            | الرد وبدء المحادثات           |
| `whatsapp-settings:view`   | رؤية الرقم المربوط            |
| `whatsapp-settings:update` | ربط الرقم وفصله (للأشخاص فقط) |

## المسارات

```text
GET    /api/v1/whatsapp/number                          رقم المنشأة، وهل يستقبل التطبيق الرسائل
PUT    /api/v1/whatsapp/number                          { phoneNumberId, accessToken }: ربطه
DELETE /api/v1/whatsapp/number                          فصله
GET    /api/v1/whatsapp/conversations                   المحادثات (search)
GET    /api/v1/whatsapp/conversations/:contact          محادثة واحدة، وهل يُرسل نص حر
GET    /api/v1/whatsapp/conversations/:contact/messages رسائلها، الأحدث أولاً
POST   /api/v1/whatsapp/conversations/:contact/messages { text } أو { template, language, params }
GET    /api/v1/whatsapp/webhook                         تحقق Meta
POST   /api/v1/whatsapp/webhook                         الرسائل والحالات، بتوقيع Meta
```

للرد آلياً على ما يصل (بوت، أو تذكرة دعم)، مرّر `onMessage` إلى `WhatsAppWebhookModule.forRootAsync` في
`modules/whatsapp/whatsapp.module.ts`، وضع العمل الطويل في مهمة خلفية (`make:job`).
