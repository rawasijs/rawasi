---
title: المرفقات
description: ملفات PDF وصور على أي سجل، في صفحة كل سجل يولّده المولّد.
---

المشروع المُنشأ مع المرفقات (ميزة `attachments`: مفعّلة افتراضياً، أو تضيفها لاحقاً بـ `pnpm rawasi add
attachments`) يسمح بإرفاق ملفات بأي سجل: ملف PDF لفاتورة، أو صور وحدة، أو صورة عقد ممسوح.

## ما يراه المستخدم

صفحة كل سجل يكتبها `make:page` تعرض ملفاته بجانب حقوله بعد حفظه: الأحدث أولاً، ومن أرفق كل ملف وحجمه، وزر لإرفاق
ملف آخر، والتنزيل والحذف. ونفس المكوّن `<Attachments entityType="invoices" entityId={row.id} />`
(في `apps/web/src/components`) تضعه في أي شاشة أخرى.

## ما يُفحص

- **النوع من محتوى الملف:** PDF والصور فقط (JPEG وPNG وWebP وGIF)، مهما كان اسم الملف أو ما يقوله
  المتصفح. فصفحة HTML باسم `.pdf` تُرفض (`FILE_TYPE_NOT_ALLOWED`).
- **الحجم:** حتى `MEDIA_MAX_MB` (10 افتراضياً؛ `FILE_TOO_LARGE`)، و50 ملفاً للسجل الواحد
  (`ATTACHMENTS_TOO_MANY`).
- **نوع السجل:** مورد من كتالوج الصلاحيات (`invoices`).
- **من يقدر:** `attachments:view` يعرض وينزّل، و`attachments:create` يرفق، و`attachments:delete`
  يحذف. ومع المنشآت، ملفات كل منشأة لها وحدها.
- **التنزيل** يمر عبر الواجهة البرمجية بجلسة الشخص، ولا يوجد رابط عام أبداً، ومعه ترويسة تمنع المتصفح
  من تشغيل الملف كصفحة.

## أين تُحفظ الملفات

`STORAGE_DRIVER`: مجلد (`local` و`STORAGE_DIR`؛ وفي الإنتاج volume في Docker) أو أي تخزين متوافق مع
S3 (`s3`: AWS وCloudflare R2 وMinIO، مع `S3_*`)، نفس مكان وسائط نظام المحتوى. ومع سجل النشاطات، كل
ملف يُضاف أو يُحذف يُسجَّل على سجله.

## الواجهة البرمجية

```text
GET    /api/v1/attachments?entityType=invoices&entityId=…   ملفات السجل
POST   /api/v1/attachments                                   multipart: file وentityType وentityId
GET    /api/v1/attachments/:id/file                          الملف نفسه
DELETE /api/v1/attachments/:id
```
