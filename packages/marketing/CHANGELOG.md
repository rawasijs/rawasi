# @rawasi/marketing

## 0.37.0

### Patch Changes

- Updated dependencies [7ce4c38]
  - @rawasi/webhooks@0.37.0
  - @rawasi/server@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [6dffddc]
  - @rawasi/server@0.36.0
  - @rawasi/webhooks@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Minor Changes

- 389ada2: A new package: what adverts bring, measured with the visitor's consent. The channel a visit came by (`channelOf`, from its `utm` words, the platform's click id or the site before it), remembered in the browser only for whoever may be measured (`rememberSource`) and worked out again in the API from what the site's form sent, read without trusting it (`sentSource`, `attributionOf`); consent as `ask`, `notice` or `off` (`mayMeasure`, `consentCookie`); the platforms' tags in one inline script that waits for a yes (`tagsScript`: Google Analytics, Google Ads, Tag Manager, Meta, TikTok, Snapchat, X, LinkedIn, Clarity), each code read out of the platform's whole snippet (`tagCodeIn`), and what happened on a page told to each in its own words (`tellTags`); a campaign's links (`campaignLink`), its one key however its name is written (`campaignKey`) and the name a link carried as people read it (`campaignName`). `@rawasi/marketing/server` tells Meta, TikTok, Snapchat, Google Analytics or a signed webhook of what came of it (`sendConversion`), by the number the browser told it by, so each counts it once.

### Patch Changes

- dbb53c5: A mobile from any country: `normalizePhone` keeps a Saudi one as `normalizeSaudiMobile` does and takes any other written with its code (`+971 50 123 4567`, `00971…`), and `@IsPhone()` checks and stores it so in a DTO. `@rawasi/marketing/server` reads visitors' numbers with it, so a platform is told of a visitor from another country by the right number. `whatsappNumber` gives the `wa.me` number of another country’s number too, not of a Saudi mobile only.
- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
- Updated dependencies [389ada2]
  - @rawasi/shared@0.35.0
  - @rawasi/server@0.35.0
  - @rawasi/webhooks@0.35.0
