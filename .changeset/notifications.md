---
'create-rawasi': minor
'@rawasi/make': minor
---

Notifications, a feature of the starter (`notifications`, in the wizard or `pnpm rawasi add
notifications`): the Notifier writes in-app notifications (the bell beside the app's name, with the
unread count; a page that opens each one where it points and marks it read), keeps what each person
turned off by channel (`NOTIFICATION_CHOICES`: the optional ones; sign-in codes and invitations
always go out) and logs every attempt on every channel with the address masked
(`notification-log:view`, for the staff). A subscription invoice due reaches the owners in the app
too, and ZATCA rejecting an invoice tells the person who issued it. The nightly
`prune-notifications` job removes read notifications after 90 days and the log after 180.
