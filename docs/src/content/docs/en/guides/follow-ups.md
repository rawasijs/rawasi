---
title: Follow-ups
description: Who each message is given to, the day they go back to it, what happened with it, and what waits today.
---

In a project made with follow-ups (the `follow-ups` feature, which needs `accounts`: on by default, or
added later with `pnpm rawasi add follow-ups`) no request is forgotten: every message from the site has
someone it belongs to, a day they go back to it, and notes that say what happened.

## From the message to the last call

1. **It comes in and waits:** it shows in «المتابعات» (follow-ups) under «بلا موعد» (no day yet), and is
   nobody's so far.
2. **Someone takes it:** on the message's page, the «المتابعة» card has «أتابعها أنا» (I'll follow it
   up), or gives it to a colleague, who gets an email and a notification.
3. **They set the day to go back to it:** today, tomorrow, next Sunday, in a week, or any day. Each
   choice is saved as it is pressed.
4. **They write what happened:** "I called, the evening suits them" under the message, in «الملاحظات
   وما جرى». The decisions are there with the notes: who it was given to, when its day was set, who
   finished it.
5. **Done:** a button on its page or in the list itself, with an undo. It can be opened again.

## What waits today

The «المتابعات» page opens on today: the late first, then those whose day has come, with WhatsApp, a call
and an email beside each name. Above it, how many are coming and how many have no day. It shows
everyone's, your own, nobody's, or one person's. A search by name (in Arabic or in English) or by mobile
looks in every state, the finished too.

Nobody has to remember to open it:

- **The home page:** «ينتظرك» says how many of yours are due, and the «متابعاتي» card shows them.
- **Every morning at 7:20:** an email and a notification to each person with something that day: how
  many, and how many of them are late.
- **An account that is stopped:** what was theirs shows as nobody's until someone else takes it.

With [notifications](../notifications/) each person may turn these two off, under «ما يصلني».
`pnpm db:demo` shares the made-up messages out among the team, so you see the list full before you start.

## Your own records are followed too

A booking, an order, a quotation: any record of your project joins in three steps.

**1. Say when it needs someone**, after its transaction commits, never inside it. None of these throws,
so a booking is never held up by them:

```ts
import { FOLLOW_UPS, type IFollowUps } from '../follow-ups/interfaces/follow-ups.interface';

constructor(@Inject(FOLLOW_UPS) private readonly followUps: IFollowUps) {}

// A booking came in: it waits for someone to take it.
await this.followUps.opened('bookings', booking.id);

// Paid or cancelled: nobody has to go back to it.
await this.followUps.closed('bookings', booking.id);

// Deleted: its day and its notes go with it.
await this.followUps.removed('bookings', booking.id);
```

**2. Say whose the record is**, with an entry in `SUBJECTS` in `modules/follow-ups/subjects.ts`: how
its person's name and mobile are read, how it is searched and where its page is. It is read from your
record each time it is shown, so no name or mobile is kept twice:

```ts
bookings: {
  read: async (db, ids) => {
    const bookings = await db.booking.findMany({ where: { id: { in: ids } } });
    return bookings.map((b) => ({
      id: b.id,
      name: b.customerName,
      about: b.service,
      phone: b.mobile,
      email: null,
    }));
  },
  find: (db, search, take) =>
    db.booking.findMany({
      where: { OR: nameSearch(search) },
      select: { id: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    }),
  page: (id) => `/bookings/${id}`,
},
```

**3. Show it on its page** in the admin: what this kind is called and its icon, with a line in
`features/follow-ups/kinds.ts`, then the card beside the record and what happened under it:

```tsx
const record = { entityType: 'bookings', entityId: booking.id };

<RecordPage aside={<FollowUpCard record={record} />} story={<FollowUpStory record={record} />} />;
```

## Permissions

| Key                                        | Opens                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| `follow-ups:view`                          | the list, and the card and the notes on each record's page                 |
| `follow-ups:update`                        | giving it to someone, its day, the notes, finishing it                     |
| the record's own, like `cms-messages:view` | without it a person sees no follow-up of it, and none can be given to them |

Follow-ups are for the app's own staff and their roles. With [organizations](../organizations/) they stay
theirs alone: an organization's members do not see them.

## Routes

```text
GET    /api/v1/follow-ups                                    the list (status, assignee, search)
GET    /api/v1/follow-ups/counts                             due today and late, coming, with no day yet
GET    /api/v1/follow-ups/assignees                          whom it may be given to (entityType, search)
GET    /api/v1/follow-ups/:entityType/:entityId              one record's
PATCH  /api/v1/follow-ups/:entityType/:entityId              { assigneeId, dueOn, done }: what is left out stays
GET    /api/v1/follow-ups/:entityType/:entityId/entries      its notes and what was decided, newest first
POST   /api/v1/follow-ups/:entityType/:entityId/notes        { body }: a note for the team
DELETE /api/v1/follow-ups/:entityType/:entityId/notes/:id    by whoever wrote it, or an administrator
```

Messages that came before the feature was added to a running project do not fill the list: one joins it
when it is given to someone, gets a day, or has a note written on it.
