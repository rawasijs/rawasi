---
title: 'Your first feature: bookings'
description: Customers and their bookings, from the table to the phone screen, with a rule of your own and a reminder every evening.
---

A small booking system on top of a new project: customers, their bookings, the screens to manage
both, a rule of the business, and a reminder job. Every step is a generator, then a few lines of
your own.

## 1. The customers

```bash
pnpm rawasi
```

Choose **A module**, then answer: `customers`, «العملاء», and three fields: `name` (string),
`phone` (mobile), `email` (string, may be empty). The same, as one command:

```bash
cd apps/api
pnpm rawasi make:module customers --fields "name:string phone:mobile email:string?" --label-ar "العملاء"
```

It writes the table and its migration, the routes (`/customers`, with search, paging and a
`/lookup` for pickers), the permissions (`customers:view|create|update|delete`) and their tests.
A phone typed as `0551234567` is kept as `+966551234567`.

## 2. The bookings

```bash
pnpm rawasi make:module bookings --fields "customerId:ref:customers startsAt:datetime guests:int status:enum:pending|confirmed|cancelled notes:text?" --label-ar "الحجوزات"
```

`customerId:ref:customers` is a real relation: a booking for a customer who does not exist is a
400 on `customerId`, and a customer with bookings cannot be deleted (409). `status` is a fixed
list, filterable in the list.

## 3. The tables, the types, the screens

```bash
pnpm db:migrate
pnpm -w api:types
pnpm -w rawasi make:page customers --labels-ar "name=الاسم, phone=الجوال, email=البريد"
pnpm -w rawasi make:page bookings --labels-ar "customerId=العميل, startsAt=الموعد, guests=عدد الأشخاص, status=الحالة, status.pending=بانتظار التأكيد, status.confirmed=مؤكد, status.cancelled=ملغي, notes=ملاحظات"
```

From the menu, answering yes to «apply its migration, update the types and write its screens» does
all of it. The web app now has both lists in its menu (search, filters), and a full-width page with an
address of its own for each customer and each booking; the phone app has both lists and forms under
«المزيد»; each with its test. The customer is chosen on the booking's page with a picker that searches.

To see the screens full, add [made-up customers and bookings, in Arabic](../seed/):

```bash
pnpm db:demo
```

## 4. A rule of your own

The generators stop at the shape; the rules are yours, in the service. A cancelled booking does not
change any more. In `apps/api/src/common/error-codes.ts`, a new code:

```ts
/** A cancelled booking: it does not change any more. */
BOOKING_CANCELLED: 'BOOKING_CANCELLED',
```

In `apps/api/src/modules/bookings/bookings.service.ts`, the check at the start of `update`:

```ts
async update(organizationId: string, id: string, dto: UpdateBookingDto): Promise<BookingResponseDto> {
  const current = await this.get(organizationId, id);
  if (current.status === 'cancelled')
    throw AppError.of(HttpStatus.CONFLICT, ERROR_CODES.BOOKING_CANCELLED, 'A cancelled booking does not change');
  // … the generated checks, then the repository
}
```

The answer is the contract's error (409, `errors[0].code`), so both apps show it. Its case in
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

## 5. A reminder every evening

```bash
pnpm rawasi make:job send-booking-reminders --module bookings --cron "0 18 * * *"
```

At 6 pm Riyadh time, once even with several API instances. Its handler is in
`modules/bookings/jobs/`: read tomorrow's confirmed bookings there and send each customer a text
(`@rawasi/notify`, the provider in `SMS_DRIVER`).

## 6. Check it all

```bash
pnpm verify
```

The generated specs, your new cases, the pages' tests and every app's types and lint. Then
[deploy it](../deployment/).
