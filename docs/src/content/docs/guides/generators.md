---
title: المولّدات
description: اكتب ميزة كاملة من جدولها إلى شاشتها في الويب والجوال، مع اختباراتها.
---

أمر `rawasi` في المشروع يكتب الميزة على نفس شكل وحدات `members` و`roles` و`teams` الموجودة في القالب.
كل ما يكتبه يُترجم وينجح في اختباراته كما هو، ثم تضيف عليه قواعد عملك.

## وحدة كاملة: `make:module`

```bash
cd apps/api
pnpm rawasi make:module customers --fields "name:string phone:mobile email:string?" --label-ar "العملاء"
pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? status:enum:draft|sent|paid customerId:ref:customers" --label-ar "الفواتير"
pnpm db:migrate
pnpm -w api:types
```

يكتب: النموذج في Prisma وملف الهجرة، والمستودع والخدمة والمتحكم، والـ DTOs، والصلاحيات
(`invoices:view|create|update|delete`)، وتسجيل الوحدة، ومسار للقوائم المنسدلة (`/lookup`: 15 في
الصفحة مع البحث)، واختبار للخدمة واختباراً شاملاً.

| النوع          | ما يصير                                 |
| -------------- | --------------------------------------- |
| `string`       | نص قصير، يدخل في البحث                  |
| `text`         | نص طويل                                 |
| `int`          | عدد صحيح                                |
| `money`        | مبلغ بالهللة (عدد صحيح، بلا كسور عشرية) |
| `boolean`      | نعم أو لا                               |
| `date`         | تاريخ بصيغة `YYYY-MM-DD`                |
| `datetime`     | لحظة زمنية بتوقيت UTC                   |
| `uuid`         | معرّف، تقدر تفلتر به                     |
| `mobile`       | جوال سعودي، يُحفظ بصيغة `+966…`          |
| `ref:<وحدة>`   | علاقة بوحدة أخرى (مفتاح أجنبي)          |
| `enum:a\|b\|c` | قائمة قيم ثابتة                         |

علامة `?` بعد النوع تجعل الحقل اختيارياً. أنشئ الوحدة المرتبط بها أولاً (`customers` قبل `invoices`).

## شاشاتها: `make:page`

```bash
pnpm -w rawasi make:page invoices --labels-ar "number=رقم الفاتورة, amount=المبلغ, status=الحالة, status.draft=مسودة, status.sent=مرسلة, status.paid=مدفوعة, customerId=العميل"
```

يقرأ عقد الواجهة البرمجية نفسه (`apps/api/openapi.json`) ويكتب:

- الأنواع ودوال الاستدعاء، وفحوص النموذج في `packages/shared` (نسخة واحدة للتطبيقين) مع اختبارها،
  والكلمات العربية.
- **في الويب:** صفحة فيها بحث وفلتر وتقسيم إلى صفحات ونموذج إضافة وتعديل وحذف، ومسارها ورابطها في
  القائمة واختبارها.
- **في الجوال:** شاشتا القائمة والنموذج، ومخزن حالتهما، واختبار، ورابط تحت «المزيد».

في مشروع فيه أحد التطبيقين فقط (`--apps api,web` مثلاً) يكتب شاشات الموجود منهما فقط.

كل حقل يأخذ أداته: نص، أرقام، مبلغ بالريال، نعم أو لا، تاريخ، قائمة ثابتة، جوال سعودي، ومنتقٍ يبحث في
الوحدة الأخرى للعلاقات. وما لا يملك الشخص صلاحيته لا يظهر له.

التسميات التي لا تعطيها تبقى بالإنجليزي في `packages/strings/src/ar.ts`، والأمر يطبع قائمتها. الصفحات
بداية شاشات الميزة: غيّرها كما تريد، والمولّد لا يلمسها مرة ثانية.

## المهام الخلفية: `make:job`

```bash
pnpm rawasi make:job send-receipt --module invoices --data "invoiceId:uuid"
pnpm rawasi make:job release-deposits --module invoices --cron "0 * * * *"
```

العمل الطويل (إيميل بعد الدفع، تنظيف ليلي) مهمة لا تتم داخل الطلب. تعمل داخل العملية نفسها في
التطوير والاختبارات، وعلى Redis في الإنتاج (`JOBS_DRIVER=bullmq`).

## إزالة وحدة: `remove:module`

```bash
pnpm rawasi remove:module invoices
```

يكتب هجرة جديدة تحذف جدولها (الهجرات القديمة لا تُعدّل أبداً)، ويرفض ما دام شيء آخر يشير إليها.

:::note[علامات `rawasi:`]
في القالب تعليقات مثل `// rawasi:modules` و`// rawasi:routes`. المولّدات تضيف أسطرها فوقها، فلا
تحذفها.
:::
