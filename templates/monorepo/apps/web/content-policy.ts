import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

/** A site running on this computer: the page builder and the media library in development. */
const LOCAL = 'http://localhost:*';

/**
 * What the app's page may load and call: its own files, its API, the fonts, and pictures and films
 * from anywhere safe. A script written into a page by someone else does not run, and has nowhere to
 * send what it read. Something new from outside (a map, a chat) is added here.
 */
export function contentPolicy(html: string, apiUrl?: string): string {
  // The page's own small scripts, each known by its hash.
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script[^>]*>/gi)].map(
    ([, code]) =>
      `'sha256-${createHash('sha256').update(code!.replace(/\r\n/g, '\n')).digest('base64')}'`,
  );
  const api = apiUrl && URL.canParse(apiUrl) ? [new URL(apiUrl).origin] : [];
  const rules: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", ...scripts],
    // Styles set by the components themselves (a bar's width, where something is dragged to).
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:', LOCAL],
    'media-src': ["'self'", 'blob:', 'https:', LOCAL],
    'connect-src': ["'self'", ...api],
    // The public site, shown in the page builder.
    'frame-src': ["'self'", 'https:', LOCAL],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  return Object.entries(rules)
    .map(([name, from]) => `${name} ${from.join(' ')}`)
    .join('; ');
}

/**
 * Writes the policy in the built page, so it holds wherever the files are served from. (Who may show
 * the app in a frame can only be said by the server: deploy/Caddyfile.)
 */
export function contentPolicyPlugin(): Plugin {
  let apiUrl: string | undefined;
  return {
    name: 'content-policy',
    apply: 'build',
    configResolved: (config) => {
      apiUrl = config.env.VITE_API_URL as string | undefined;
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(
          /<meta charset="UTF-8" \/>/i,
          (charset) =>
            `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${contentPolicy(html, apiUrl)}" />`,
        ),
    },
  };
}
