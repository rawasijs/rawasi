What adverts bring, measured with the visitor's consent.

- **Nothing is measured before the visitor may be:** `mayMeasure(mode, answer)` (`ask` waits for a
  yes, `notice` stops at a no, `off` asks nothing). Never add a platform's snippet to a page by hand:
  its code goes in `tagsScript(codes, mode)`, which starts on the yes. A code is read with
  `tagCodeIn(key, pasted)` (owners paste the whole snippet) and checked by `TAG_CODES[key].shape`.
- **Where they came from:** `rememberSource` in the browser, sent with the form. In the API, read it
  with `sentSource(body.source)` (never a reason to refuse a message), then
  `attributionOf(source, mode, visitor)` works the channel out and drops the platforms' ids where the
  visitor may not be measured. Show people `shownSource(…)`, never `adSignals`.
- `channelOf` is the one place a channel is decided; name it with `CHANNEL_LABELS`.
- **What happened on a page:** `tellTags(window, codes, moment, details)`. `lead` and `application`
  carry the record's own number, the one the server tells them by, or they are counted twice.
- **From the server** (`@rawasi/marketing/server`): `sendConversion` in a background job, one platform
  a job; throw to try again only when `result.again`. `mayTell` first. Payments (`purchase`) are told
  by the server alone, in halalas.
- A webhook's address is checked by `assertSafeUrl` when it is saved, and again before each call.
- Campaign links: `campaignLink(url, place, campaign)`; never write `utm_` parameters by hand. Two
  names of one campaign (a bill's, a link's) are compared by `campaignKey`, never as they are; one a
  link carried is shown with `campaignName`.
