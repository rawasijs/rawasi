---
'create-rawasi': minor
---

More of the team's work in the phone app.

- **Approvals:** what waits for me, deciding on it, and asking for something. **Payment links:** making one beside the customer, sending it by WhatsApp or any app, and whether it was paid. **The site's messages:** reading them and answering by WhatsApp, a call or an email. **WhatsApp:** the conversations and the replies within 24 hours. A notification of an approval or a payment opens it.
- **Fixed:** after moving to another organization, a list seen before (the invoices, a generated module's) still showed the last organization's rows. Every list starts again now. In a project made before, take `forgetLists` from `apps/mobile/src/store/paged.ts` and call it in `organizationChanged()`.
