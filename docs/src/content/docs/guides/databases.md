---
title: قاعدة البيانات
description: PostgreSQL أو MySQL أو MariaDB، تختارها عند إنشاء المشروع، وتكتب جداولك مرة واحدة في ملف واحد.
---

مشروعك يعمل على **PostgreSQL** أو **MySQL** أو **MariaDB**. تختار واحدة عند إنشائه، وبعدها لا تكتب SQL
لأي منها: تصف الجدول مرة في `schema.prisma`، والأداة تكتب الـ migration بلغة قاعدتك.

## اختر القاعدة

```bash
npm create rawasi@latest acme                       # يسألك
npm create rawasi@latest acme -- --engine mysql --yes
```

|                     | PostgreSQL (الافتراضي)             | MySQL             | MariaDB            |
| ------------------- | ---------------------------------- | ----------------- | ------------------ |
| الخيار              | `--engine postgresql`              | `--engine mysql`  | `--engine mariadb` |
| النسخة              | 16 أو أحدث                         | 8.0.21 أو أحدث    | 10.6 أو أحدث       |
| أين تعمل في التطوير | داخل المشروع، أو Docker، أو قاعدتك | Docker، أو قاعدتك | Docker، أو قاعدتك  |
| `DATABASE_URL`      | `postgresql://…`                   | `mysql://…`       | `mysql://…`        |
| في Docker والإنتاج  | `postgres:16`                      | `mysql:8.4`       | `mariadb:11.8`     |

`--db` يقول أين تعمل (`embedded` أو `docker` أو `local`)، و`--engine` يقول أي قاعدة. و`--database-url
mysql://…` يكفي وحده: يعرف منه أنها MySQL، ولـ MariaDB أضف `--engine mariadb` لأن العنوان واحد.

كل ما في القالب يعمل على الثلاث بنفس الكود: الحسابات والمنشآت والاشتراكات والمحتوى والفواتير وزاتكا
واستيراد Excel والبحث العربي. ونفس الاختبارات تمر عليها كلها. إن لم يكن عندك سبب لغيرها فخذ PostgreSQL:
تأتي داخل المشروع بلا Docker ولا تثبيت.

## اكتب الجدول مرة واحدة

المولّد يكتب بلغة قاعدتك من نفس الأمر:

```bash
pnpm rawasi make:module customers --fields "name:string phone:mobile status:enum:active|paused"
```

في مشروع على PostgreSQL:

```sql
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "status" "CustomerStatus" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
```

وفي مشروع على MySQL أو MariaDB:

```sql
CREATE TABLE `customers` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `status` ENUM('active', 'paused') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
```

ولجدول أو حقل تضيفه بيدك: عدّل `apps/api/prisma/schema.prisma`، ثم

```bash
pnpm --filter ./apps/api db:migrate --name customers_notes
```

يقارن الملف بقاعدتك ويكتب الـ migration ويطبّقها. وباقي الأوامر (`make:page` و`make:job` و`remove:module`
و`rawasi add` و`rawasi doctor`) هي نفسها على كل قاعدة.

## كودك على أي قاعدة

المستودعات مكتوبة بـ Prisma، فهي نفسها على الثلاث. والقليل الذي تختلف فيه القواعد في ملف واحد،
`apps/api/src/database/engine.ts`. استعمل ما فيه يبقَ كودك يعمل على أي منها:

| تريد                                     | اكتب                                            | ولا تكتب                   |
| ---------------------------------------- | ----------------------------------------------- | -------------------------- |
| ترتيب الأسماء كما يقرؤها الناس           | `orderBy: [...byName(), { id: 'asc' }]`         | `orderBy: { name: 'asc' }` |
| قائمة نصوص في السجل                      | `Json @default("[]")`، وتقرؤها بـ `textList(…)` | `String[]`                 |
| فلتر لا يفرّق بين الأحرف الكبيرة والصغيرة | `ignoringCase({ contains: q })`                 | `mode: 'insensitive'`      |
| إضافة أو تعديل في خطوة واحدة             | `upserting(() => db.counter.upsert({ … }))`     | `upsert` وحده              |
| معرّف داخل SQL تكتبه بيدك                 | `uuid(id)`                                      | `${id}::uuid`              |

والبحث العربي كما هو: `make:module` يكتب عمود `search_text` لكل قاعدة، و«احمد» تجد «أحمد» على الثلاث.

## الفروق التي تراها

- **ترتيب الأسماء:** في PostgreSQL الأرقام بقيمتها («وحدة 9» قبل «وحدة 10») والعربية قبل اللاتينية. وفي
  MySQL وMariaDB ترتيب بالحروف: «أحمد» بجوار «احمد»، و«وحدة 10» قبل «وحدة 9».
- **طول النص:** في MySQL للنص القصير طول: `string` من المولّد 255 حرفاً، و`text` بلا حد. والحقل الذي تضيفه
  بيدك بلا `@db` يأخذ 191 حرفاً.
- **التفرّد:** النصوص في MySQL تُقارن بلا تفريق بين الأحرف الكبيرة والصغيرة ولا التشكيل، فالاسم الفريد
  «Ali» هو «ali». وما يُقارن حرفاً بحرف (رمز، مفتاح ملف) أضف لعموده في الـ migration
  `COLLATE utf8mb4_bin`.

## قاعدة على خادمك

مع Docker الإعدادات جاهزة. ومع قاعدة تشغّلها أنت:

- **في التطوير:** المستخدم في `DATABASE_URL` يحتاج صلاحية إنشاء قاعدة: `db:migrate` يجرّب كل migration على
  قاعدة مؤقتة قبل قاعدتك. وفي الإنتاج `db:deploy` لا يحتاجها.
- **MySQL وMariaDB:** اضبط `transaction-isolation` على `READ-COMMITTED` كما في `docker-compose.yml`: من
  انتظر غيره يرى ما كتبه، كما في PostgreSQL. وهو لازم مع MariaDB 11.6 وما بعدها: بإعدادها الافتراضي ترفض
  أحد تعديلين على السجل نفسه في اللحظة نفسها. وينبّهك إليه سجل الواجهة البرمجية عند تشغيلها،
  و`pnpm rawasi doctor` أيضاً.

ونظام الإنتاج في `deploy/` يشغّل القاعدة التي اخترتها، وكذلك الـ CI في المشروع.

## ما ليس هنا

- **نقل البيانات** من قاعدة إلى أخرى: اختر القاعدة قبل أن تكون فيها بيانات.
- **MongoDB:** القالب مبني على جداول مترابطة: مفاتيح أجنبية، ومعاملات تكتب عدة جداول معاً أو لا تكتب شيئاً،
  وأرقام فواتير بلا فجوات. لا ملف migration واحد يصف هذا وMongoDB معاً. لكن حزم `@rawasi` لا تعرف قاعدة
  بعينها: كل حزمة تحتاج تخزيناً تأخذه من واجهة (store port) تنفّذها في مشروعك على ما تريد.
- **SQLite:** غير مدعومة. PostgreSQL داخل المشروع تعطي ما يُطلب منها: لا خادم تثبّته.
