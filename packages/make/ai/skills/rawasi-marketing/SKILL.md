---
name: rawasi-marketing
description: Count what adverts bring to this project and tell the ad platforms. Use when a form, a booking or a payment must show in the marketing report, for a campaign page's template, or when asked about UTM links, pixels, conversions, the cost of a request, or where a customer came from.
---

# What adverts bring

The report, the campaigns' pages, the spend and the platforms' connections are ready under «التسويق»
(`apps/api/src/modules/marketing`, `apps/web/src/features/marketing`). The site's own messages are
counted already. What a project adds is its own records:

1. **The form** on the site holds `<SourceField />`, and its route sends `source` on, read as
   `receiveMessage` reads it (`apps/site/app/lib/message.server.ts`). The API's create DTO takes it as
   `source?: SentSourceDto`: what is wrong in it never refuses the record.
2. **After the commit**, in the module's service (`@Inject(MARKETING) marketing: IMarketing`, global;
   none of these throws):

   ```ts
   await this.marketing.happened({
     event: 'lead',
     entityType: 'bookings',
     entityId: booking.id,
     source,
     visitor,
   });
   // What was paid, in halalas, from whoever asked before:
   await this.marketing.happened({
     event: 'purchase',
     entityType: 'payments',
     entityId: payment.id,
     value: payment.amount,
     from: booking.id,
   });
   await this.marketing.undone('lead', booking.id); // cancelled
   ```

   `visitor` is whose call it was: `namedVisitor(req, env.SITE_API_KEY)` of @rawasi/server, in the
   controller of the site's route.

3. **Who it is about** is one entry in `marketing/conversions/subjects.ts`, read when a platform is told:
   never a name or a mobile kept twice.
4. **On its page in the admin**, `SourceCard` says where it came from, given the `source` its answer
   carries (as `cms/messages` reads it from `marketing_conversions`).

Never: a `utm_…` written by hand (`campaignLink` makes a campaign's links), a platform's script in a
page, a platform called from the module itself, or a name of a campaign compared as typed
(`campaignKey`). Whoever said no to being measured is not told to any platform: `happened` sees to it.

A page to start campaigns from is one more entry in `marketing/pages/templates.ts`, in Arabic and in
English. What only the business knows (a price, a date) is asked for in its place, never made up.
