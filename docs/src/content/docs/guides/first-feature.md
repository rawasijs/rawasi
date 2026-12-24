---
title: 'أول ميزة: نظام حجوزات'
description: العملاء وحجوزاتهم، من الجدول إلى شاشة الجوال، مع قاعدة عمل خاصة بك وتذكير كل مساء.
---

نظام حجوزات صغير فوق مشروع جديد: العملاء، وحجوزاتهم، وشاشات إدارتهما، وقاعدة من قواعد العمل، ومهمة
تذكير. كل خطوة مولّد، ثم أسطر قليلة منك.

## 1. العملاء

```bash
pnpm rawasi
```

اختر **A module** وأجب: `customers`، و«العملاء»، وثلاثة حقول: `name` (string)، و`phone` (mobile)،
و`email` (string، ويقبل أن يكون فارغاً). ونفس الشيء كأمر واحد:

```bash
cd apps/api
pnpm rawasi make:module customers --fields "name:string phone:mobile email:string?" --label-ar "العملاء"
```

يكتب الجدول وملف الـ migration الخاص به، والمسارات (`/customers` مع البحث والتقسيم إلى صفحات و`/lookup` للقوائم
المنسدلة)، والصلاحيات (`customers:view|create|update|delete`) واختباراتها. والجوال المكتوب `0551234567`
يُحفظ `+966551234567`.

## 2. الحجوزات

```bash
pnpm rawasi make:module bookings --fields "customerId:ref:customers startsAt:datetime guests:int status:enum:pending|confirmed|cancelled notes:text?" --label-ar "الحجوزات"
```

`customerId:ref:customers` علاقة حقيقية: حجز لعميل غير موجود يُرفض بـ 400 على `customerId`، والعميل
الذي له حجوزات لا يُحذف (409). و`status` قائمة ثابتة، ويُفلتر بها في القائمة.

## 3. الجداول والأنواع والشاشات

```bash
pnpm db:migrate
pnpm -w api:types
pnpm -w rawasi make:page customers --labels-ar "name=الاسم, phone=الجوال, email=البريد"
pnpm -w rawasi make:page bookings --labels-ar "customerId=العميل, startsAt=الموعد, guests=عدد الأشخاص, status=الحالة, status.pending=بانتظار التأكيد, status.confirmed=مؤكد, status.cancelled=ملغي, notes=ملاحظات"
```

ومن القائمة، الإجابة بنعم على «يطبّق الـ migration ويحدّث الأنواع ويكتب الشاشات» تفعل كل هذا. صار في
تطبيق الويب القائمتان (بحث وفلاتر)، ولكل عميل وكل حجز صفحة كاملة العرض لها عنوانها، وفي الجوال
القائمتان والنموذجان تحت «المزيد»، ولكل منها اختباره. والعميل يُختار في صفحة الحجز من قائمة يبحث فيها.

ولترى الشاشات ممتلئة، أضف عملاء وحجوزات [تجريبية بالعربي](../seed/):

```bash
pnpm db:demo
```

## 4. قاعدة خاصة بك

المولّدات تقف عند الشكل، والقواعد لك في الـ service. الحجز الملغي لا يتغير بعد ذلك. في
`apps/api/src/common/error-codes.ts` رمز جديد:

```ts
/** A cancelled booking: it does not change any more. */
BOOKING_CANCELLED: 'BOOKING_CANCELLED',
```

وفي `apps/api/src/modules/bookings/bookings.service.ts` الفحص في بداية `update`:

```ts
async update(organizationId: string, id: string, dto: UpdateBookingDto): Promise<BookingResponseDto> {
  const current = await this.get(organizationId, id);
  if (current.status === 'cancelled')
    throw AppError.of(HttpStatus.CONFLICT, ERROR_CODES.BOOKING_CANCELLED, 'A cancelled booking does not change');
  // … the generated checks, then the repository
}
```

والرد هو خطأ العقد نفسه (409، و`errors[0].code`)، فيعرضه التطبيقان. وحالته في
`tests/bookings.service.spec.ts`:

```ts
it('refuses to change a cancelled booking', async () => {
  repo.findById.mockResolvedValue({ ...view(), status: 'cancelled' });
  await expect(service.update(ORG, view().id, { guests: 3 })).rejects.toMatchObject({
    status: 409,
    response: { errors: [{ code: 'BOOKING_CANCELLED' }] },
  });
  expect(repo.update).not.toHaveBeenCalled();
});
```

## 5. تذكير كل مساء

```bash
pnpm rawasi make:job send-booking-reminders --module bookings --cron "0 18 * * *"
```

الساعة 6 مساءً بتوقيت الرياض، ومرة واحدة حتى لو عندك أكثر من نسخة من الواجهة البرمجية. معالجها في
`modules/bookings/jobs/`: اقرأ فيه حجوزات الغد المؤكدة وأرسل لكل عميل رسالة نصية (`@rawasi/notify`،
والمزوّد في `SMS_DRIVER`).

## 6. افحص كل شيء

```bash
pnpm verify
```

الاختبارات المولّدة، وحالاتك الجديدة، واختبارات الصفحات، وأنواع كل تطبيق والـ lint. ثم
[انشره](../deployment/).
