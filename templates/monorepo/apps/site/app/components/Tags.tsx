import type { Site } from '@starter/api-types';

/** The codes that tell a search engine whose site this is. */
export function VerificationTags({ codes }: { codes: Site['seo']['verification'] }) {
  const names = {
    google: 'google-site-verification',
    bing: 'msvalidate.01',
    meta: 'facebook-domain-verification',
    pinterest: 'p:domain_verify',
  } as const;
  return Object.entries(names).map(([key, name]) => {
    const code = codes[key as keyof typeof names];
    return code ? <meta key={key} name={name} content={code} /> : null;
  });
}

const GOOGLE = 'https://www.googletagmanager.com';

/**
 * The analytics the admin connected. Each id is one the API checked against its own shape (letters,
 * digits and dashes), so it can be nothing but an id in these lines.
 */
export function AnalyticsTags({ ids }: { ids: Site['seo']['analytics'] }) {
  const lines = [
    (ids.ga4 ?? ids.gtm) && 'window.dataLayer=window.dataLayer||[];',
    ids.ga4 &&
      `function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ids.ga4}');`,
    ids.gtm && `dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});`,
    ids.metaPixel &&
      `!function(f,b,n){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[]}(window);fbq('init','${ids.metaPixel}');fbq('track','PageView');`,
    ids.tiktokPixel &&
      `!function(w,t){w.TiktokAnalyticsObject=t;var q=w[t]=w[t]||[];q.methods=['page','track','identify','ready'];q.methods.forEach(function(m){q[m]=function(){q.push([m].concat([].slice.call(arguments)))}});q._i={'${ids.tiktokPixel}':[]};q._t={'${ids.tiktokPixel}':+new Date};q._o={};q.page()}(window,'ttq');`,
    ids.snapPixel &&
      `!function(w){if(w.snaptr)return;var a=w.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[]}(window);snaptr('init','${ids.snapPixel}');snaptr('track','PAGE_VIEW');`,
  ].filter(Boolean);
  const sources = [
    ids.ga4 && `${GOOGLE}/gtag/js?id=${ids.ga4}`,
    ids.gtm && `${GOOGLE}/gtm.js?id=${ids.gtm}`,
    ids.metaPixel && 'https://connect.facebook.net/en_US/fbevents.js',
    ids.tiktokPixel &&
      `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${ids.tiktokPixel}&lib=ttq`,
    ids.snapPixel && 'https://sc-static.net/scevent.min.js',
  ].filter((s): s is string => Boolean(s));
  if (lines.length === 0) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: lines.join('\n') }} />
      {sources.map((src) => (
        <script key={src} async src={src} />
      ))}
    </>
  );
}
