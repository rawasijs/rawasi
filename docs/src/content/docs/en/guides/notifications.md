---
title: Notifications
description: The in-app bell, what each person turns off on each channel, and the log of every message sent.
---

A project made with notifications (the `notifications` feature: on by default, or added later with
`pnpm rawasi add notifications`) adds three things to the messages the app sends (emails and texts).
`Notifier` from `@rawasi/notify` writes all three:

- **The bell:** in-app notifications for each person, in the bar above the page, with the unread
  count. The «الإشعارات» page lists them newest first. Opening one marks it read and goes
  where it points. A button marks them all read.
- **What reaches me:** on the same page a person turns off the optional notifications they do not
  want, channel by channel (email, in the app). Sign-in codes and invitations always go out and
  cannot be turned off (`NOTIFICATION_NOT_OPTIONAL`).
- **Messages sent:** for the app's staff (`notification-log:view`, under «إدارة التطبيق»). Every
  attempt on every channel: when, which message, the channel, the address partly hidden, the status
  (sent, skipped, failed) and why. Never the message's text: a sign-in code is a secret.

## What goes out now

- **A subscription invoice is due:** to the organization's owners, by email and in the app (with
  subscriptions).
- **ZATCA rejected an invoice:** to the person who issued it, by email and in the app (with
  invoicing).
- **Something was given to them to follow up, and theirs for the day, every morning:** to that person,
  by email and in the app (with [follow-ups](../follow-ups/)).
- **A request waits for them, theirs was approved or refused, and what waits, every morning:** to whoever
  decides or asked, by email and in the app (with [approvals](../approvals/)).
- **A payment link they made was paid, or paid twice:** to whoever made it, by email and in the app (with
  [payment links](../payment-links/)).

## A new notification

Give its template in `apps/api/src/notify/templates.ts` an `inApp` block, and send it with the
person's id:

```ts
taskAssigned: {
  key: 'tasks.assigned',
  email: { subject: { ar: 'مهمة جديدة: {{title}}', en: 'New task: {{title}}' }, body: { … } },
  inApp: {
    title: { ar: 'مهمة جديدة: {{title}}', en: 'New task: {{title}}' },
    body: { ar: 'من {{by}}', en: 'From {{by}}' },
    link: '/tasks/{{taskId}}',
  },
},
```

```ts
await this.notifier.notify({
  templateKey: TEMPLATES.taskAssigned.key,
  recipient: { userId: person.id, email: person.email, locale: person.locale },
  vars: { title: task.title, by: me.name, taskId: task.id },
  subject: { type: 'tasks', id: task.id }, // kept with every attempt in the log
});
```

Send it from a background job (`make:job`), never inside the request. To make it optional, add its
key and channels to `NOTIFICATION_CHOICES` in `modules/notifications/catalog.ts`.

## Arabic in messages

- **Mixed values keep their order:** a value with Latin letters or a leading sign
  («INV-2026-000001», «+966 55 123 4567», «-250») in an Arabic message is isolated with Unicode's
  isolates (FSI … PDI), `<bdi>` in HTML, so it keeps its order; so is an Arabic name in an English
  message. Numbers, dates and Arabic words are left alone, and links and email addresses are never
  isolated, so no hidden mark is taken into a link. Never add marks yourself.
- **What an SMS costs:** an Arabic SMS goes as UCS-2: 70 characters in one message, 67 a part after
  that (English: 160 and 153). The log of messages sent keeps, and shows, the messages each SMS cost
  (`segments`), and `SMS_MAX_SEGMENTS` refuses a longer one (`sms_too_long`) before it goes out.

## On the phone

The phone app shows the same notifications (under «المزيد», with the unread count), lets the person
turn them off by channel, and gets each one as a push. Once signed in it asks for permission, sends
its Expo token to `POST /notifications/devices`, and a tap opens the notification's screen (an
invoice, the subscription). Signing out forgets the token. A token Expo calls
`DeviceNotRegistered` (the app removed) is dropped at the next push.

Pushes need an EAS project: run `eas init` in `apps/mobile` once (it writes
`extra.eas.projectId` in `app.json`). Without it, or on a simulator, the app skips the push and the
bell still works. Set `EXPO_ACCESS_TOKEN` in production when the project turns on Expo's enhanced
push security. `PUSH_DRIVER=log` keeps pushes in memory (the e2e tests use it).

## Cleaning up

The `prune-notifications` job runs every night. It removes read notifications after 90 days and the
log of messages after 180.

## Routes

```text
GET  /api/v1/notifications                mine (unread=true for the unread)
GET  /api/v1/notifications/unread         how many are unread
POST /api/v1/notifications/read           { ids }, or all
GET  /api/v1/notifications/preferences    the optional ones and their channels
PUT  /api/v1/notifications/preferences    { templateKey, channel, enabled }
GET  /api/v1/notifications/deliveries     the log (status, channel, templateKey)
POST /api/v1/notifications/devices        { token, platform }: this phone gets my pushes
POST /api/v1/notifications/devices/forget { token }: and no longer
```
