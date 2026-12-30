---
title: الحزم
description: حزم رواسي على npm، مقسّمة حسب الاستخدام. ثبّت ما يحتاجه مشروعك فقط.
---

كل حزمة مستقلة، تقدر تستخدمها في أي مشروع حتى بدون القالب. كلها تحمل نفس رقم الإصدار، وتفاصيل كل
واحدة وأمثلتها في صفحتها على GitHub وnpm.

```bash
pnpm add @rawasi/shared
```

## الأساسيات

- [`@rawasi/shared`](https://github.com/rawasijs/rawasi/tree/main/packages/shared): المبالغ وتفقيطها،
  والتواريخ بتوقيت الرياض، والهجري، وأيام العمل والإجازات الرسمية، والنص العربي، والجوال السعودي،
  والتحقق من الهوية والإقامة والآيبان، وباركود زاتكا، والصلاحيات، وعقد الأخطاء والقوائم. تعمل في كل
  مكان.
- [`@rawasi/arabic`](https://github.com/rawasijs/rawasi/tree/main/packages/arabic): الاسم تجده القاعدة
  بأي لغة («محمد العتيبي» من `Mohammed Alotaibi` والعكس) بلا محرك بحث، وأجزاء الاسم وكتابته باللغة
  الأخرى، وبحث في القائمة أثناء الكتابة، ولوحة المفاتيح على اللغة الأخرى، وإصلاح نص انكسر ترميزه. تعمل
  في كل مكان. [الدليل](../../guides/arabic/).
- [`@rawasi/server`](https://github.com/rawasijs/rawasi/tree/main/packages/server): روابط خارجية آمنة،
  وأسرار مشفّرة، وتوكنات، ورموز TOTP، وفحص أنواع الملفات، وتنظيف ملفات SVG، ومعرفة الزائر الذي يتصل خادم الموقع نيابةً
  عنه.
- [`@rawasi/seed`](https://github.com/rawasijs/rawasi/tree/main/packages/seed): دول العالم بجنسياتها،
  ومناطق المملكة ومحافظاتها ومدنها، وبيانات تجريبية بالعربي: أشخاص وشركات وعناوين ومنتجات وأرقام
  ونصوص، نفسها في كل تشغيل، ومصانع (factories) تأخذ منها بياناتك التجريبية واختباراتك.
  [الدليل](../../guides/seed/).

## NestJS

- [`@rawasi/nest-common`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-common): تهيئة
  التطبيق، ومرشّح الأخطاء بالعربي والإنجليزي، والتحقق (ومنه الجوال والهوية والآيبان)، والتقسيم إلى
  صفحات، وOpenAPI، والصحة.
- [`@rawasi/nest-auth`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-auth): حرّاس
  الصلاحيات، وJWT أو مفاتيح API، وتدوير توكن التجديد، والرموز المؤقتة.
- [`@rawasi/nest-jobs`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-jobs): المهام
  الخلفية والجدولة على BullMQ.
- [`@rawasi/nest-approvals`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-approvals)
  و[`@rawasi/nest-whatsapp`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-whatsapp):
  وحدات جاهزة للموافقات ولصندوق محادثات واتساب.
- [`@rawasi/nest-subscriptions`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-subscriptions):
  الاشتراكات وحدةً جاهزة: الباقات، واشتراكي وفواتيره، والدفع من صفحة البوابة مع حفظ البطاقة، والتجديد
  اليومي على البطاقة المحفوظة، وإعادة المحاولة ثم الإلغاء، وإشعارات البوابة، و`@RequiresFeature` لما
  تفتحه كل باقة.
- [`@rawasi/nest-organizations`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-organizations):
  المنشآت: كل طلب يعمل داخل منشأة واحدة (`x-organization-id`)، وأدوار أعضائها تعطي صلاحياتها، وفريق
  تشغيل التطبيق يحتفظ بصلاحياته في كل المنشآت، وقواعد الملاك في مكان واحد: مالك واحد على الأقل دائمًا،
  ولا يمسّ المالك إلا مالك، ولا يغيّر أحد دوره بنفسه، وحدّ الأعضاء في الباقة.

## المحتوى

- [`@rawasi/cms`](https://github.com/rawasijs/rawasi/tree/main/packages/cms): قواعد محتوى الموقع في
  الواجهة البرمجية ولوحة التحكم والموقع معاً: الأقسام وفحصها، والتنسيق الآمن داخل النص، وعناوين
  الروابط بالعربي، والنشر المجدول، ووسوم محركات البحث والمشاركة، والقوائم، وخريطة الموقع وRSS.
  [الدليل](../../guides/cms/).
- [`@rawasi/marketing`](https://github.com/rawasijs/rawasi/tree/main/packages/marketing): ما تجيبه
  الإعلانات، بموافقة الزائر: القناة التي جاء منها، والموافقة قبل أي قياس، ووسوم المنصات في سكربت واحد،
  وروابط الحملة، وتبليغ ميتا وتيك توك وسناب وتحليلات Google من الخادم. [الدليل](../../guides/marketing/).

## الأعمال

- [`@rawasi/payments`](https://github.com/rawasijs/rawasi/tree/main/packages/payments): بوابات الدفع
  السعودية من واجهة واحدة: HyperPay وميسّر وTap وPayTabs وجيديا وAPS (PayFort) وتابي وتمارا. صفحة
  الدفع، وحالة الدفعة، والاسترداد، وإشعارات لا تُصدَّق قبل التحقق منها. [الدليل](../../guides/payments/).
- [`@rawasi/accounting`](https://github.com/rawasijs/rawasi/tree/main/packages/accounting): الضريبة
  لكل بند، والكوبونات، والدفعات، وأعمار الديون، والقيد المزدوج.
- [`@rawasi/invoicing`](https://github.com/rawasijs/rawasi/tree/main/packages/invoicing): الفواتير
  الضريبية السعودية: الترقيم، والمجاميع، وباركود زاتكا، وHTML وPDF بلغتين.
- [`@rawasi/zatca`](https://github.com/rawasijs/rawasi/tree/main/packages/zatca): الفوترة الإلكترونية
  (زاتكا المرحلة الثانية): الربط برمز التحقق، وتوقيع الفواتير والإشعارات، والاعتماد والإبلاغ، من بيئة
  المحاكاة إلى الإنتاج.
- [`@rawasi/subscriptions`](https://github.com/rawasijs/rawasi/tree/main/packages/subscriptions):
  اشتراكات الـSaaS: باقات بسعر شهري وسنوي، وفترة تجربة، وتجديد، وترقية بفرق الأيام المتبقية،
  وإعادة محاولة الدفع المتعثر، وخصومات، وميزات الباقة وحدودها.
- [`@rawasi/approvals`](https://github.com/rawasijs/rawasi/tree/main/packages/approvals): موافقات
  بعدة خطوات مع التفويض.
- [`@rawasi/spreadsheets`](https://github.com/rawasijs/rawasi/tree/main/packages/spreadsheets): ملفات
  CSV وExcel قراءةً وكتابةً صفاً صفاً (مليون صف)، ومطابقة الأعمدة بأسمائها، وفحص كل خلية برقم سطرها.

## الرسائل والتكاملات

- [`@rawasi/notify`](https://github.com/rawasijs/rawasi/tree/main/packages/notify): إيميل، ورسائل
  نصية (Unifonic و4Jawaly وTaqnyat وMsegat)، وواتساب، وإشعارات، بالعربي والإنجليزي.
- [`@rawasi/whatsapp`](https://github.com/rawasijs/rawasi/tree/main/packages/whatsapp): واجهة
  WhatsApp Cloud.
- [`@rawasi/webhooks`](https://github.com/rawasijs/rawasi/tree/main/packages/webhooks): webhooks
  صادرة موقّعة مع إعادة المحاولة.
- [`@rawasi/ai`](https://github.com/rawasijs/rawasi/tree/main/packages/ai)
  و[`@rawasi/mcp`](https://github.com/rawasijs/rawasi/tree/main/packages/mcp): نماذج الذكاء الاصطناعي
  وحلقة المساعد، وكل مسار في الواجهة البرمجية أداة MCP.

## البنية التحتية

- [`@rawasi/audit`](https://github.com/rawasijs/rawasi/tree/main/packages/audit): سجل النشاط مع الفروق
  وإخفاء الأسرار.
- [`@rawasi/events`](https://github.com/rawasijs/rawasi/tree/main/packages/events): الأحداث
  وصندوق الصادر (outbox).
- [`@rawasi/cache`](https://github.com/rawasijs/rawasi/tree/main/packages/cache): ذاكرة Redis المؤقتة
  والأقفال.
- [`@rawasi/settings`](https://github.com/rawasijs/rawasi/tree/main/packages/settings): الإعدادات
  ومفاتيح الميزات.
- [`@rawasi/storage`](https://github.com/rawasijs/rawasi/tree/main/packages/storage): تخزين الملفات
  محلياً أو على S3.
- [`@rawasi/pdf`](https://github.com/rawasijs/rawasi/tree/main/packages/pdf): تحويل HTML إلى PDF.

## الواجهات

- [`@rawasi/http`](https://github.com/rawasijs/rawasi/tree/main/packages/http): عميل HTTP للمتصفح
  وReact Native.
- [`@rawasi/react-hooks`](https://github.com/rawasijs/rawasi/tree/main/packages/react-hooks): حالة
  القوائم في الرابط، والمنتقيات، وإخفاء ما لا يملك المستخدم صلاحيته.

## الأدوات

- [`create-rawasi`](https://github.com/rawasijs/rawasi/tree/main/packages/create-app)
  و[`@rawasi/make`](https://github.com/rawasijs/rawasi/tree/main/packages/make): إنشاء المشروع،
  ثم توليد ميزاته.
- [`@rawasi/sync-rules`](https://github.com/rawasijs/rawasi/tree/main/packages/sync-rules): مزامنة
  قواعد المشاريع من مستودع مشترك.
- [`@rawasi/tsconfig`](https://github.com/rawasijs/rawasi/tree/main/packages/tsconfig)
  و[`@rawasi/eslint-config`](https://github.com/rawasijs/rawasi/tree/main/packages/eslint-config):
  إعدادات TypeScript وESLint المشتركة.
