import { index, route, type RouteConfig, type RouteConfigEntry } from '@react-router/dev/routes';

/**
 * A page of the site in both languages: Arabic at the root, English under /en; one module, two
 * routes (`ar-<id>`, `en-<id>`). Each module reads the language from the address (`splitLocale`).
 */
function bothLanguages(path: string, file: string, id: string): RouteConfigEntry[] {
  return [
    path ? route(path, file, { id: `ar-${id}` }) : index(file, { id: `ar-${id}` }),
    route(path ? `en/${path}` : 'en', file, { id: `en-${id}` }),
  ];
}

export default [
  ...bothLanguages('', 'routes/home.tsx', 'home'),
  ...bothLanguages('blog', 'routes/blog.tsx', 'blog'),
  ...bothLanguages('blog/category/:slug', 'routes/blog.tsx', 'blog-category'),
  ...bothLanguages('blog/tag/:tag', 'routes/blog.tsx', 'blog-tag'),
  ...bothLanguages('blog/:slug', 'routes/post.tsx', 'post'),
  ...bothLanguages('search', 'routes/search.tsx', 'search'),
  ...bothLanguages('contact', 'routes/contact.tsx', 'contact'),
  // The site's own contacts as addresses (`SITE_CONTACTS`), to print or put in a profile.
  ...bothLanguages('whatsapp', 'routes/reach.ts', 'whatsapp'),
  ...bothLanguages('call', 'routes/reach.ts', 'call'),
  ...bothLanguages('email', 'routes/reach.ts', 'email'),
  ...bothLanguages('preview', 'routes/preview.tsx', 'preview'),
  ...bothLanguages('studio', 'routes/studio.tsx', 'studio'),
  ...bothLanguages('rss.xml', 'routes/rss.ts', 'rss'),
  route('sitemap.xml', 'routes/sitemap.ts', { id: 'sitemap' }),
  route('robots.txt', 'routes/robots.ts', { id: 'robots' }),
  route('llms.txt', 'routes/llms.ts', { id: 'llms' }),
  route('indexnow.txt', 'routes/indexnow.ts', { id: 'indexnow' }),
  route('visit', 'routes/visit.ts', { id: 'visit' }),
  // rawasi:feature visitor-chat
  // The chat with the site's assistant, while the staff have it on: asked by the page's script.
  route('chat/live', 'routes/chat.ts', { id: 'chat' }),
  route('chat/request', 'routes/chat-request.ts', { id: 'chat-request' }),
  // rawasi:end visitor-chat
  // rawasi:feature marketing
  route('arrival', 'routes/arrival.ts', { id: 'arrival' }),
  // rawasi:end marketing
  // rawasi:feature connections
  route('.well-known/*', 'routes/well-known.ts', { id: 'well-known' }),
  // rawasi:end connections
  // A CMS page, alone or in its folder (`/services/<slug>`): last, so the site's own addresses
  // above come first.
  ...bothLanguages(':folder/:slug', 'routes/page.tsx', 'folder-page'),
  ...bothLanguages(':slug', 'routes/page.tsx', 'page'),
  // Anything else: the admin's redirects, else 404.
  route('*', 'routes/not-found.tsx', { id: 'not-found' }),
] satisfies RouteConfig;
