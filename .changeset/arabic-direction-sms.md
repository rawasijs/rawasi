---
'@rawasi/shared': minor
'@rawasi/notify': minor
'create-rawasi': minor
---

Mixed-direction text and Arabic SMS.

- `@rawasi/shared`: `isolate(value, direction)`, `needsIsolation` and `textDirection`. A value with Latin letters or a leading sign in Arabic («INV-2026-000001», «+966…»), or Arabic in English, is wrapped in FSI … PDI. Links, email addresses, numbers and same-direction words are left alone.
- `@rawasi/notify`:
  - The Notifier isolates the values it puts into a message (FSI … PDI in text, `<bdi>` in HTML), on by default (`isolateValues: false` turns it off). `renderText` takes the text's direction.
  - `smsLength(text)` gives an SMS's encoding and the messages it costs (UCS-2, 70 then 67, for any Arabic).
  - Each SMS delivery records its `segments`, and `smsMaxSegments` refuses a longer one (`sms_too_long`).
- The starter:
  - Keeps `segments` in the message log and shows it.
  - Takes `SMS_MAX_SEGMENTS`.
