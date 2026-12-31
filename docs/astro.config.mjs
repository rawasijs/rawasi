// @ts-check
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

// Served by GitHub Pages at https://rawasijs.github.io/rawasi/: Arabic at the root, English at /en/.
export default defineConfig({
  site: 'https://rawasijs.github.io',
  base: '/rawasi',
  integrations: [
    starlight({
      title: { ar: 'رواسي', en: 'Rawasi' },
      logo: {
        light: './src/assets/logo.svg',
        dark: './src/assets/logo-dark.svg',
        alt: 'Rawasi رواسي',
        replacesTitle: true,
      },
      favicon: '/favicon.svg',
      defaultLocale: 'root',
      locales: {
        root: { label: 'العربية', lang: 'ar', dir: 'rtl' },
        en: { label: 'English', lang: 'en' },
      },
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/rawasijs/rawasi' }],
      editLink: { baseUrl: 'https://github.com/rawasijs/rawasi/edit/main/docs/' },
      customCss: ['./src/styles/custom.css'],
      sidebar: [
        {
          label: 'ابدأ',
          translations: { en: 'Start' },
          items: [
            { slug: 'guides/quick-start' },
            { slug: 'guides/first-feature' },
            { slug: 'guides/structure' },
          ],
        },
        {
          label: 'ابنِ',
          translations: { en: 'Build' },
          items: [
            { slug: 'guides/organizations' },
            { slug: 'guides/permissions' },
            { slug: 'guides/generators' },
            { slug: 'guides/seed' },
            { slug: 'guides/databases' },
            { slug: 'guides/ai-tools' },
            { slug: 'guides/cms' },
            { slug: 'guides/marketing' },
            { slug: 'guides/follow-ups' },
            { slug: 'guides/approvals' },
            { slug: 'guides/payment-links' },
            { slug: 'guides/webhooks' },
            { slug: 'guides/activity-log' },
            { slug: 'guides/attachments' },
            { slug: 'guides/spreadsheets' },
            { slug: 'guides/invoicing' },
            { slug: 'guides/notifications' },
            { slug: 'guides/ai-model' },
            { slug: 'guides/assistant' },
            { slug: 'guides/visitor-chat' },
            { slug: 'guides/articles' },
            { slug: 'guides/connections' },
            { slug: 'guides/whatsapp' },
            { slug: 'guides/arabic' },
            { slug: 'guides/contract' },
            { slug: 'guides/zatca' },
            { slug: 'guides/payments' },
            { slug: 'guides/subscriptions' },
          ],
        },
        {
          label: 'انشر',
          translations: { en: 'Ship' },
          items: [{ slug: 'guides/deployment' }],
        },
        {
          label: 'المرجع',
          translations: { en: 'Reference' },
          items: [{ slug: 'reference/commands' }, { slug: 'reference/packages' }],
        },
      ],
    }),
  ],
});
