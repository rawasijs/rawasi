---
title: النشر على السيرفر
description: صورة Docker للواجهة البرمجية، والهجرات، وملفات الويب، ونسخ الجوال للمتاجر.
---

## على سيرفر واحد، بثلاثة أوامر

في المشروع نظام إنتاج جاهز داخل `deploy/`: القاعدة التي اخترتها وRedis، والواجهة البرمجية (وقبل أن تبدأ تعمل
الـ migrations والـ seed في كل مرة، وتكرارهما آمن)، وتطبيق الويب، والموقع العام، و[Caddy](https://caddyserver.com)
أمامها كلها بشهادات HTTPS من Let's Encrypt تتجدد وحدها. على سيرفر فيه Docker (أي VPS، وذاكرة 2
جيجا تكفي للبناء)، داخل مجلد المشروع:

```bash
pnpm prod:init     # يسأل عن النطاقات وطريقة إرسال البريد، ويكتب deploy/.env بأسرار جديدة
pnpm prod:up       # يبني ويشغّل كل شيء، وتعيده لنشر نسخة جديدة
pnpm prod:logs     # ماذا يحدث
```

قبل `prod:up` وجّه النطاقات إلى السيرفر (سجل A) وافتح المنفذين 80 و443. تطبيق الويب والواجهة
البرمجية على نطاق واحد (`app.example.com`، والواجهة تحت `/api`)، والموقع على نطاق آخر
(`example.com`). يطبع `prod:init` كلمة مرور أول مدير مرة واحدة، وباقي الإعدادات في `deploy/.env`
(لا يُرفع إلى git أبداً). قاعدة البيانات وRedis والملفات المرفوعة والشهادات في volumes تبقى بين كل
نشر والذي بعده.

الأقسام التالية هي نفس الأجزاء واحداً واحداً، لمن ينشر على غير سيرفر واحد.

## الواجهة البرمجية

صورة Docker تُبنى من جذر المشروع:

```bash
docker build -f apps/api/Dockerfile -t acme-api .
```

قبل تشغيل أي نسخة جديدة، طبّق الهجرات على قاعدة الإنتاج كخطوة منفصلة:

```bash
DATABASE_URL=… pnpm --filter @acme/api db:deploy   # postgresql://… أو mysql://…
```

ثم شغّلها:

```bash
docker run --env-file api.env -p 3000:3000 acme-api
```

متغيرات الإنتاج في `api.env`:

| المتغير            | القيمة                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`         | `production`                                                                                            |
| `DATABASE_URL`     | قاعدة الإنتاج                                                                                           |
| `JWT_SECRET`       | سلسلة عشوائية من 32 حرفاً أو أكثر، خاصة بالإنتاج                                                         |
| `ENCRYPTION_KEYS`  | `k1:` ثم 32 بايتاً عشوائية بـ base64، خاصة بالإنتاج. للتدوير: الجديد أولاً ثم القديم                      |
| `APP_NAME`         | اسم التطبيق في رسائل البريد وفي تطبيق المصادقة                                                          |
| `APP_URL`          | عنوان تطبيق الويب: روابط الدعوات تفتح عليه                                                              |
| `EMAIL_DRIVER`     | `smtp` أو `resend`، مع `EMAIL_FROM` و`SMTP_*` أو `RESEND_API_KEY`                                       |
| `SMS_DRIVER`       | `unifonic` أو `4jawaly` أو `taqnyat` أو `msegat`، مع `SMS_SENDER` و`SMS_API_KEY`، أو `log` لا يرسل شيئاً |
| `CORS_ORIGINS`     | عناوين التطبيقات إذا كانت على نطاق غير نطاق الواجهة البرمجية                                            |
| `TRUST_PROXY_HOPS` | `1` خلف موازن أحمال واحد                                                                                |
| `JOBS_DRIVER`      | `bullmq`، لتبقى المهام الخلفية بعد إعادة التشغيل وتُعاد عند الفشل                                        |
| `REDIS_URL`        | مع `bullmq`: `redis://…`                                                                                |
| `SITE_URL`         | عنوان الموقع العام: المعاينة وروابط «اعرضها في الموقع» تفتح عليه                                        |
| `MEDIA_BASE_URL`   | من أين تُقرأ ملفات الوسائط: `https://api.example.com/api/v1/site/media` أو CDN                           |
| `STORAGE_DRIVER`   | `local` بحجم دائم على `/app/storage`، أو `s3` مع `S3_BUCKET` و`S3_*`                                    |

في الإنتاج ترفض الواجهة البرمجية أن تبدأ إذا بقي `EMAIL_DRIVER=log` (لا يرسل شيئاً) أو `console` (يطبع
الرسائل في السجل، كما في التطوير)، أو `SMS_DRIVER=console` (يطبع رموز الاستعادة في السجل)، أو كان `APP_URL`
أو `SITE_URL` أو `MEDIA_BASE_URL` على `localhost`، أو `STORAGE_DRIVER=memory`: الدعوات واستعادة كلمة
المرور تحتاج بريداً حقيقياً وروابط صحيحة، وصور الموقع عنواناً يصل إليه الزوار.

الصحة على `/api/v1/health`، وتوثيق Swagger على `/docs`.

## تطبيق الويب

```bash
pnpm --filter @acme/web build
```

الناتج ملفات ثابتة في `apps/web/dist`. قدّمها من أي خادم ثابت، مع إرسال `/api` إلى الواجهة البرمجية
على نفس النطاق، وإرجاع `index.html` لأي مسار آخر. إذا كانت الواجهة البرمجية على نطاق آخر، ابنِ
التطبيق مع `VITE_API_URL=https://api.example.com/api/v1` وأضف نطاق التطبيق إلى `CORS_ORIGINS`.

## الموقع العام

```bash
docker build -f apps/site/Dockerfile --build-arg SITE_URL=https://example.com -t acme-site .
docker run -e API_URL=http://api:3000/api/v1 -e SITE_URL=https://example.com -e APP_URL=https://app.example.com -p 3000:3000 acme-site
```

خادم Node يعرض الصفحات من الخادم (React Router). `API_URL` عنوان الواجهة البرمجية كما يصل إليها
الخادم (شبكة داخلية تكفي)، و`SITE_URL` عنوانه العام للروابط ووسوم المشاركة وخريطة الموقع. ضع أمامه
CDN أو ذاكرة تخزين: صفحاته تقول `s-maxage=60`. و`SITE_URL` يُقرأ عند البناء أيضاً: خلف وسيط ينهي HTTPS
يقبل نموذج التواصل من هذا العنوان وحده.

## تطبيق الجوال

- اكتب عنوان الواجهة البرمجية الحقيقي: `EXPO_PUBLIC_API_URL=https://api.example.com/api/v1`.
- تأكد من معرّف التطبيق في `apps/mobile/app.json` (`bundleIdentifier` و`package`) قبل أول نسخة، لأنه
  لا يتغير بعد النشر في المتاجر.
- ابنِ نسخ المتاجر بـ [EAS](https://docs.expo.dev/build/introduction/): `eas build`.

## الـ CI

`.github/workflows/ci.yml` في المشروع يشغّل `pnpm verify` واختبارات المتصفح لتطبيق الويب على قاعدة
جديدة في كل مرة، من نوع قاعدة المشروع. لا يحتاج أي توكن: حزم رواسي على npm العام.
