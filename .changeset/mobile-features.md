---
'create-rawasi': minor
---

The starter's phone app gets the invoices (the list, an invoice's page, issuing a draft, sharing
an issued one's PDF and emailing it), the
notifications (the list with the unread count, what each person turns off, and pushes through Expo:
the phone's token at `POST /notifications/devices`, forgotten on signing out, a tap opening the
notification's screen) and the assistant (ask, then Yes or No to its proposal). The API keeps each
person's phones in `push_devices` and pushes every in-app notification to them (`PUSH_DRIVER`,
`EXPO_ACCESS_TOKEN`). A project made without one of those features loses its phone screens too.
