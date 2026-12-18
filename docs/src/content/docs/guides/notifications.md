---
title: الإشعارات
description: جرس الإشعارات داخل التطبيق، وما يوقفه كل شخص في كل قناة، وسجل كل رسالة أُرسلت.
---

المشروع المُنشأ مع الإشعارات (ميزة `notifications`: مفعّلة افتراضياً، أو تضيفها لاحقاً بـ `pnpm rawasi add
notifications`) يضيف إلى الرسائل التي يرسلها التطبيق (البريد والرسائل النصية) ثلاثة أشياء، يكتبها كلها
`Notifier` من `@rawasi/notify`:

- **الجرس:** إشعارات داخل التطبيق لكل شخص، بجانب اسم التطبيق في القائمة، مع عدد غير المقروء. صفحة
  «الإشعارات» تعرضها الأحدث أولاً، وفتح الإشعار يعلّمه مقروءاً ويذهب إلى مكانه. وفيها زر «علّم الكل مقروءاً».
- **ما يصلني:** في نفس الصفحة يوقف الشخص ما لا يريده من الإشعارات الاختيارية، في كل قناة على حدة (البريد
  أو داخل التطبيق). رموز الدخول والدعوات تصل دائماً، ولا يمكن إيقافها (`NOTIFICATION_NOT_OPTIONAL`).
- **الرسائل المرسلة:** لفريق التشغيل (`notification-log:view`، تحت «إدارة التطبيق»). كل محاولة إرسال في
  كل قناة: وقتها، والرسالة، والقناة، والعنوان مخفياً جزئياً، والحالة (أُرسلت، لم تُرسل، فشلت)، والسبب.
  وما فيها نص الرسالة أبداً، لأن رمز الدخول سرّ.

## ما يصل الآن

- **فاتورة اشتراك بانتظار الدفع:** لمالكي المنشأة، بالبريد وداخل التطبيق (مع ميزة الاشتراكات).
- **رفضت زاتكا فاتورة:** لمن أصدرها، بالبريد وداخل التطبيق (مع ميزة الفواتير).

## إشعار جديد

أضف للقالب في `apps/api/src/notify/templates.ts` كتلة `inApp`، وأرسله بمعرّف الشخص:

```ts
taskAssigned: {
  key: 'tasks.assigned',
  email: { subject: { ar: 'مهمة جديدة: {{title}}', en: 'New task: {{title}}' }, body: { … } },
  inApp: {
    title: { ar: 'مهمة جديدة: {{title}}', en: 'New task: {{title}}' },
    body: { ar: 'من {{by}}', en: 'From {{by}}' },
    link: '/tasks/{{taskId}}',
  },
},
```

```ts
await this.notifier.notify({
  templateKey: TEMPLATES.taskAssigned.key,
  recipient: { userId: person.id, email: person.email, locale: person.locale },
  vars: { title: task.title, by: me.name, taskId: task.id },
  subject: { type: 'tasks', id: task.id }, // يُحفظ مع كل محاولة في السجل
});
```

أرسله من مهمة في الخلفية (`make:job`)، لا داخل الطلب. ولتجعله اختيارياً أضف مفتاحه وقنواته إلى
`NOTIFICATION_CHOICES` في `modules/notifications/catalog.ts`.

## على الجوال

تطبيق الجوال يعرض الإشعارات نفسها (تحت «المزيد» مع عدد غير المقروء)، ويوقف منها ما يختاره الشخص
في كل قناة، ويستقبل كل إشعار تنبيهاً على الجوال. بعد الدخول يطلب الإذن، ويرسل رمز Expo إلى
`POST /notifications/devices`، ولمسة التنبيه تفتح شاشته (فاتورة، الاشتراك). والخروج ينسى الرمز.
والرمز الذي يقول عنه Expo إنه `DeviceNotRegistered` (حُذف التطبيق) يُحذف عند أول تنبيه.

التنبيهات تحتاج مشروع EAS: شغّل `eas init` في `apps/mobile` مرة واحدة (يكتب
`extra.eas.projectId` في `app.json`). بدونه، أو على المحاكي، لا يُطلب التنبيه ويبقى الجرس يعمل.
اضبط `EXPO_ACCESS_TOKEN` في الإنتاج إن فعّلت حماية التنبيهات في Expo. و`PUSH_DRIVER=log` يحفظ
التنبيهات في الذاكرة (تستعمله اختبارات e2e).

## التنظيف

مهمة `prune-notifications` كل ليلة: تحذف الإشعارات المقروءة بعد 90 يوماً، وسجل الرسائل بعد 180 يوماً.

## المسارات

```text
GET  /api/v1/notifications                إشعاراتي (unread=true لغير المقروءة)
GET  /api/v1/notifications/unread         عدد غير المقروء
POST /api/v1/notifications/read           { ids } أو الكل
GET  /api/v1/notifications/preferences    الإشعارات الاختيارية وقنواتها
PUT  /api/v1/notifications/preferences    { templateKey, channel, enabled }
GET  /api/v1/notifications/deliveries     سجل الرسائل (status, channel, templateKey)
POST /api/v1/notifications/devices        { token, platform }: هذا الجوال يستقبل تنبيهاتي
POST /api/v1/notifications/devices/forget { token }: ولم يعد
```
