---
'@rawasi/marketing': minor
---

A new package: what adverts bring, measured with the visitor's consent. The channel a visit came by (`channelOf`, from its `utm` words, the platform's click id or the site before it), remembered in the browser only for whoever may be measured (`rememberSource`) and worked out again in the API (`attributionOf`); consent as `ask`, `notice` or `off` (`mayMeasure`, `consentCookie`); the platforms' tags in one inline script that waits for a yes (`tagsScript`: Google Analytics, Google Ads, Tag Manager, Meta, TikTok, Snapchat, X, LinkedIn, Clarity), each code read out of the platform's whole snippet (`tagCodeIn`), and what happened on a page told to each in its own words (`tellTags`); a campaign's links (`campaignLink`). `@rawasi/marketing/server` tells Meta, TikTok, Snapchat, Google Analytics or a signed webhook of what came of it (`sendConversion`), by the number the browser told it by, so each counts it once.
