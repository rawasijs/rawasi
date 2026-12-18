---
title: سجل النشاطات
description: من غيّر ماذا ومتى، تسجّله كل وحدة، والمولّدة منها أيضاً.
---

المشروع المُنشأ مع سجل النشاطات (ميزة `audit`: مفعّلة افتراضياً، أو تضيفها لاحقاً بـ `pnpm rawasi add
audit`) يحفظ كل تغيير في جدول `audit_logs`: من فعله، ومتى، ومن أي طلب، وماذا تغيّر. ولا شيء في التطبيق
يعدّل سجلاً أو يحذفه.

## ما الذي يُسجَّل

- **كل وحدة يكتبها `make:module`:** كل إضافة (السجل كما أُنشئ)، وكل تعديل (الحقول التي تغيّرت فقط، قبل
  وبعد)، وكل حذف (السجل كما كان).
- **وحدات المشروع نفسه:** الأدوار (ومعها صلاحياتها)، والأعضاء (تغيير دور، أو إزالة عضو).
- كلمات المرور والتوكنات والأسرار تظهر دائماً `[redacted]`، و`createdAt` و`updatedAt` لا تُسجَّل.
  والتعديل الذي لم يغيّر شيئاً لا يُسجَّل.

ومع المنشآت، كل سجل يتبع المنشأة التي حدث فيها، ولا ترى كل منشأة إلا سجلها.

## قراءته

صفحة «سجل النشاطات» في تطبيق الويب (بصلاحية `audit:view`: يملكها دور العضو في البداية، وتسحبها منه من
شاشة الأدوار) تعرض السجلات الأحدث أولاً، مع فلترة بالعملية ونوع السجل. وفي الواجهة البرمجية:
`GET /api/v1/audit` مع `entityType` و`entityId` و`actorId` و`action` والتقسيم إلى صفحات، و
`GET /api/v1/audit/entity-types`.

## تسجيل ما تريده بنفسك

في الـ service استخدم `AUDIT` (الوحدة global، فلا تحتاج أن تستوردها):

```ts
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';

constructor(@Inject(AUDIT) private readonly audit: IAuditTrail) {}

await this.audit.record(
  {
    entityType: 'invoices',
    entityId: invoice.id,
    action: 'updated',
    description: 'Marked as paid',
    before: { status: 'sent' },
    after: { status: 'paid' },
    scopeId: organizationId,
  },
  tx, // داخل transaction: السجل يُحفظ أو يُلغى مع التغيير نفسه
);
```

الشخص والطلب يُؤخذان من سياق الطلب نفسه، والمهام الخلفية تُسجَّل باسم النظام.
