---
name: rawasi-follow-up
description: Give this project's records to people and bring them back to them on a day. Use when asked for «assigned to», a next call, reminders about a customer, notes on a request, a list of who to call today, or a pipeline of bookings, quotations or applications.
---

# Going back to a request

Who goes back to it, on which day, the notes and the morning reminder are ready («المتابعات»). Never add an
`assigned_to`, a `next_call_at` or a notes field to a module's own table: its records join instead.

1. **In the module's service**, after the commit (`@Inject(FOLLOW_UPS) followUps: IFollowUps`, global;
   none of these throws):

   ```ts
   await this.followUps.opened('quotations', quotation.id); // it waits for someone
   await this.followUps.closed('quotations', quotation.id); // accepted or refused: nobody has to
   await this.followUps.removed('quotations', quotation.id); // deleted: its day and notes go too
   ```

2. **Its entry in `apps/api/src/modules/follow-ups/subjects.ts`:** who it is about (name, phone, email),
   how a search finds it, and its page in the web app. People see it only with the module's own
   `view`.
3. **In the web app:** its line in `features/follow-ups/kinds.ts` (its name, icon and list); on its page
   `<FollowUpCard record={…} />` among what stands aside and `<FollowUpStory record={…} />` as the page's
   `story`.
4. **In its list**, if wanted: the API gives each row its `followUp` (as `cms/messages` does), and
   `FollowUpCell` shows it.
5. **Its rows in `pnpm db:demo`** and a case in its e2e spec: made, it is in the list; closed, it is not.
