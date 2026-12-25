import { tagsScript } from '@rawasi/marketing';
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

/**
 * The platforms the staff connected, in one script that waits for the visitor's word where they are
 * asked. A page kept by a CDN is the same for everyone: it is the browser that knows the answer.
 */
export function AnalyticsTags({ tracking: { codes, consent } }: { tracking: Site['tracking'] }) {
  const script = tagsScript(codes, consent.mode);
  return script ? <script dangerouslySetInnerHTML={{ __html: script }} /> : null;
}
