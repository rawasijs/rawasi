---
title: البداية السريعة
description: أنشئ مشروعاً كاملاً بواجهة برمجية وتطبيق ويب وتطبيق جوال، وشغّله على جهازك.
---

## ما تحتاجه

- Node 24 وpnpm 10 (`npm install -g pnpm`).
- PostgreSQL 16: من Docker بأمر واحد داخل المشروع، أو مثبّتاً على جهازك.
- لتطبيق الجوال: تطبيق Expo Go على هاتفك، أو محاكي iOS أو Android.

## أنشئ المشروع

```bash
npm create rawasi@latest acme -- --title "أكمي"
```

- `acme` اسم المجلد، ومنه يأتي نطاق حزم المشروع: `@acme/api` و`@acme/web` و`@acme/mobile`
  و`@acme/shared`. تقدر تغيّره بـ `--name`.
- `--title` هو الاسم الذي يراه المستخدمون في التطبيقات.
- معرّف تطبيق الجوال في المتاجر (`sa.acme.app`) يُشتق من الاسم. غيّره في `apps/mobile/app.json`
  قبل أول نسخة ترفعها للمتجر، لأنه لا يتغير بعدها.

## شغّله

```bash
cd acme
pnpm install
docker compose up -d                       # PostgreSQL، وMailpit لرسائل البريد
cp apps/api/.env.example apps/api/.env
```

افتح `apps/api/.env` واكتب:

- `JWT_SECRET`: سلسلة عشوائية من 32 حرفاً أو أكثر، مثلاً ناتج `openssl rand -base64 48`.
- `ENCRYPTION_KEYS`: مفتاح تشفير الأسرار المحفوظة في القاعدة (مثل أسرار التحقق بخطوتين)، مثلاً ناتج
  `echo "k1:$(openssl rand -base64 32)"`.
- `ADMIN_PASSWORD`: كلمة مرور أول مدير، وبريده في `ADMIN_EMAIL`.

ثم:

```bash
pnpm db:migrate && pnpm db:seed            # الجداول والأدوار وأول مدير
pnpm dev:api                               # http://localhost:3000/docs
pnpm dev:web                               # http://localhost:5173
pnpm dev:mobile                            # Expo
```

ادخل إلى تطبيق الويب ببريد المدير وكلمة مروره: تجد الأشخاص والأدوار والصلاحيات تعمل، ومعها أساسيات
الحساب:

- **دعوة شخص بالبريد:** يصله رابط يكتب فيه اسمه ويختار كلمة مروره (يعمل مرة واحدة، لسبعة أيام).
- **استعادة كلمة المرور:** رمز من ستة أرقام إلى البريد أو الجوال، يعمل مرة واحدة ولدقائق.
- **التحقق بخطوتين:** بتطبيق مصادقة ورمز QR، مع عشرة رموز احتياطية لمن فقد جواله.
- **الأجهزة:** في «حسابي» كل جهاز دخل منه الشخص، ويُخرج أي جهاز منها فوراً، لا عند انتهاء التوكن.

رسائل البريد في التطوير تصل إلى Mailpit: افتح http://localhost:8025 لترى رابط الدعوة أو رمز
الاستعادة. والرسائل النصية تحتاج مزوداً (`SMS_DRIVER`: Unifonic أو 4Jawaly أو Taqnyat أو Msegat).

:::tip[الجوال على هاتف حقيقي]
الهاتف لا يصل إلى `localhost` في جهازك. انسخ `apps/mobile/.env.example` إلى `apps/mobile/.env`
واكتب فيه عنوان جهازك على الشبكة: `EXPO_PUBLIC_API_URL=http://192.168.x.x:3000/api/v1`.
:::

## افحص كل شيء

```bash
pnpm verify
```

يفحص التنسيق، ثم لكل تطبيق وحزمة: الأنواع والـ lint والاختبارات والبناء.

:::caution[قاعدة بيانات خاصة للاختبارات]
اختبارات الواجهة البرمجية الشاملة تُفرغ قاعدة البيانات التي تعطيها لها قبل كل ملف. أعطها قاعدة
خاصة بها، لا قاعدة التطوير:

```bash
docker compose exec postgres createdb -U app app_test
DATABASE_URL=postgresql://app:app@127.0.0.1:5432/app_test pnpm verify
```

:::

## بعدها

ابدأ أول ميزة بـ[المولّدات](../generators/)، وتعرّف على [بنية المشروع](../structure/).
