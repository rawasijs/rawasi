---
title: النشر على السيرفر
description: صورة Docker للواجهة البرمجية، والهجرات، وملفات الويب، ونسخ الجوال للمتاجر.
---

## الواجهة البرمجية

صورة Docker تُبنى من جذر المشروع:

```bash
docker build -f apps/api/Dockerfile -t acme-api .
```

قبل تشغيل أي نسخة جديدة، طبّق الهجرات على قاعدة الإنتاج كخطوة منفصلة:

```bash
DATABASE_URL=postgresql://… pnpm --filter @acme/api db:deploy
```

ثم شغّلها:

```bash
docker run --env-file api.env -p 3000:3000 acme-api
```

متغيرات الإنتاج في `api.env`:

| المتغير            | القيمة                                                                             |
| ------------------ | ---------------------------------------------------------------------------------- |
| `NODE_ENV`         | `production`                                                                       |
| `DATABASE_URL`     | قاعدة الإنتاج                                                                      |
| `JWT_SECRET`       | سلسلة عشوائية من 32 حرفاً أو أكثر، خاصة بالإنتاج                                    |
| `ENCRYPTION_KEYS`  | `k1:` ثم 32 بايتاً عشوائية بـ base64، خاصة بالإنتاج. للتدوير: الجديد أولاً ثم القديم |
| `APP_NAME`         | اسم التطبيق في رسائل البريد وفي تطبيق المصادقة                                     |
| `APP_URL`          | عنوان تطبيق الويب: روابط الدعوات تفتح عليه                                         |
| `EMAIL_DRIVER`     | `smtp` أو `resend`، مع `EMAIL_FROM` و`SMTP_*` أو `RESEND_API_KEY`                  |
| `SMS_DRIVER`       | `unifonic` أو `4jawaly` أو `taqnyat` أو `msegat`، مع `SMS_SENDER` و`SMS_API_KEY`   |
| `CORS_ORIGINS`     | عناوين التطبيقات إذا كانت على نطاق غير نطاق الواجهة البرمجية                       |
| `TRUST_PROXY_HOPS` | `1` خلف موازن أحمال واحد                                                           |
| `JOBS_DRIVER`      | `bullmq`، لتبقى المهام الخلفية بعد إعادة التشغيل وتُعاد عند الفشل                   |
| `REDIS_URL`        | مع `bullmq`: `redis://…`                                                           |

في الإنتاج ترفض الواجهة البرمجية أن تبدأ إذا بقي `EMAIL_DRIVER=log` (لا يرسل شيئاً) أو كان `APP_URL`
على `localhost`: الدعوات واستعادة كلمة المرور تحتاج بريداً حقيقياً وروابط صحيحة.

الصحة على `/api/v1/health`، وتوثيق Swagger على `/docs`.

## تطبيق الويب

```bash
pnpm --filter @acme/web build
```

الناتج ملفات ثابتة في `apps/web/dist`. قدّمها من أي خادم ثابت، مع إرسال `/api` إلى الواجهة البرمجية
على نفس النطاق، وإرجاع `index.html` لأي مسار آخر. إذا كانت الواجهة البرمجية على نطاق آخر، ابنِ
التطبيق مع `VITE_API_URL=https://api.example.com/api/v1` وأضف نطاق التطبيق إلى `CORS_ORIGINS`.

## تطبيق الجوال

- اكتب عنوان الواجهة البرمجية الحقيقي: `EXPO_PUBLIC_API_URL=https://api.example.com/api/v1`.
- تأكد من معرّف التطبيق في `apps/mobile/app.json` (`bundleIdentifier` و`package`) قبل أول نسخة، لأنه
  لا يتغير بعد النشر في المتاجر.
- ابنِ نسخ المتاجر بـ [EAS](https://docs.expo.dev/build/introduction/): `eas build`.

## الـ CI

`.github/workflows/ci.yml` في المشروع يشغّل `pnpm verify` واختبارات المتصفح لتطبيق الويب على قاعدة
PostgreSQL جديدة في كل مرة. لا يحتاج أي توكن: حزم رواسي على npm العام.
