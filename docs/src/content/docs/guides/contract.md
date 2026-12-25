---
title: العقد الموحّد
description: شكل الأخطاء والقوائم والمبالغ والصلاحيات والتواريخ، واحد في كل مشروع مبني على رواسي.
---

كل حزمة وكل مشروع مبني على رواسي يلتزم بهذا العقد، فما تكتبه للتعامل معه مرة يصلح في كل مكان.

## الأخطاء

كل خطأ من الواجهة البرمجية له نفس الشكل، ويبنيه مرشّح واحد (`AllExceptionsFilter`):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "errors": [{ "code": "VALIDATION_ERROR", "field": "amount", "message": "..." }],
  "timestamp": "2026-12-15T09:30:00.000Z",
  "path": "/api/v1/invoices",
  "requestId": "4f6c…"
}
```

- الرموز بصيغة `SCREAMING_SNAKE_CASE`، تُضاف ولا تُعاد تسميتها أبداً. التطبيقات تتصرف حسب
  `errors[].code`، لا حسب نص الرسالة.
- الرسالة بلغة الطلب (`Accept-Language`): عربي أو إنجليزي.
- المشروع يضيف رموزه إلى `BASE_ERROR_CODES` من `@rawasi/shared`.

## القوائم

```json
{ "data": [], "meta": { "total": 134, "page": 1, "limit": 20, "totalPages": 7 } }
```

`page` يبدأ من 1، و`limit` افتراضياً 20 وأقصاه 100. القوائم المنسدلة (`/lookup`) 15 في الصفحة مع
`search`، و`includeIds` يضيف القيم المختارة حتى لو لم تكن في أول صفحة.

## التعديل

التعديل (`PATCH`) يرسل ما تغيّر فقط. ما لم يُرسل يبقى كما هو، و`null` يفرّغ الحقل الذي يجوز أن يكون فارغاً،
والذي لا يجوز يُرفض باسمه، لا بخطأ 500. المولّد يكتبه هكذا، وكذلك تكتبه أنت:

```ts
import { IsOmittable } from '@rawasi/nest-common';

export class UpdateInvoiceDto extends PartialType(CreateInvoiceDto, { skipNullProperties: false }) {
  @IsOmittable() // لا يُرسل، أو صح أو خطأ: أما `@IsOptional()` فيمرّر null
  @IsBoolean()
  isPaid?: boolean;
}
```

## المبالغ

أعداد صحيحة بالهللة، شاملة الضريبة بنسبة 15%. لا كسور عشرية في أي حساب:

```ts
import { formatMoney, toHalalas, vatOf } from '@rawasi/shared';

toHalalas('149.50'); // 14950
vatOf(11500); // 1500: ضريبة 15% داخل المبلغ الشامل
formatMoney(14950, 'ar'); // "149.50 ر.س."
```

## الصلاحيات

مفاتيح بصيغة `resource:action`، بحروف صغيرة: `invoices:view` و`invoices:create`. كل مسار يعلن
صلاحيته، والمسار الذي لا يعلنها يُرفض:

```ts
@Get()
@RequirePermissions('invoices:view')
list(@Query() query: ListInvoicesDto) {
  return this.invoices.list(query);
}
```

في التطبيقات، `useCan()` يخفي ما سترفضه الواجهة البرمجية، والقرار يبقى لها.

## التواريخ

- اللحظات الزمنية بتوقيت UTC (`2026-12-15T09:30:00Z`)، ويقرؤها الناس بتوقيت الرياض.
- التواريخ المدنية (تاريخ الاستحقاق، الميلاد) بصيغة `YYYY-MM-DD` بلا وقت.
- التقويم الميلادي والأرقام اللاتينية حتى في الواجهة العربية، والهجري متاح للعرض.
