import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FeatureName } from '../features';
import type { CreateAppOptions } from '../index';
import { MEMBERS, testProject, type TestProject } from './project';

/**
 * Projects made without the features the starter can leave out: with accounts only
 * (organizations, subscriptions, the site's content and so the public site left out), with a site
 * that nothing is advertised for, with follow-ups and no site to follow the messages of, with approvals,
 * payment links or outside programs and no organizations, and with the structure only (accounts left out too). Laid out by Prettier as the CLI does, each must still
 * compile, pass its linters and its tests, and its types must be the API's document's. With
 * CREATE_TEST_DATABASE_URL (an empty database), the API's e2e tests run too, one of them checking
 * its cut openapi.json against its code.
 */
const DB = process.env.CREATE_TEST_DATABASE_URL;

interface Variant {
  name: string;
  apps: CreateAppOptions['apps'];
  features: FeatureName[];
  gone: string[];
  kept: string[];
}
const VARIANTS: Variant[] = [
  {
    name: 'accounts only (every other feature left out)',
    apps: ['api', 'web', 'mobile'],
    features: ['accounts'],
    gone: [
      '/api/v1/subscriptions',
      '/api/v1/members',
      '/api/v1/cms',
      '/api/v1/marketing',
      '/api/v1/follow-ups',
      '/api/v1/approvals',
      '/api/v1/payment-links',
      '/api/v1/webhooks',
      '/api/v1/countries',
      '/api/v1/cities',
      '/api/v1/audit',
      '/api/v1/attachments',
      '/api/v1/spreadsheets',
      '/api/v1/invoicing',
      '/api/v1/notifications',
      '/api/v1/assistant',
      '/api/v1/ai',
      '/api/v1/visitor-chat',
      '/api/v1/whatsapp',
      '/api/v1/connections',
      'x-organization-id',
    ],
    kept: ['/api/v1/auth/login', '/api/v1/platform/users'],
  },
  {
    name: 'accounts and the site’s content (its visitors measured, no marketing, nobody followed)',
    apps: ['api', 'web', 'site'],
    features: ['accounts', 'cms'],
    gone: ['/api/v1/marketing', '/api/v1/site/marketing', 'utmCampaign', 'followUp'],
    kept: ['/api/v1/cms/messages', '/api/v1/site/messages', 'tracking'],
  },
  {
    name: 'accounts and a site whose visitors ask the AI model (no assistant, no log, no marketing)',
    apps: ['api', 'web', 'site'],
    features: ['accounts', 'cms', 'visitor-chat'],
    gone: [
      '/api/v1/assistant',
      '/api/v1/marketing',
      '/api/v1/cms/articles',
      'utmCampaign',
      'followUp',
    ],
    kept: ['/api/v1/ai/settings', '/api/v1/site/chat', '/api/v1/visitor-chat/chats'],
  },
  {
    name: 'accounts and a site whose articles the AI model writes (no chat, no notifications)',
    apps: ['api', 'web'],
    features: ['accounts', 'cms', 'articles'],
    gone: ['/api/v1/assistant', '/api/v1/site/chat', '/api/v1/visitor-chat', '/api/v1/audit'],
    kept: ['/api/v1/ai/settings', '/api/v1/cms/articles/plan', '/api/v1/cms/posts'],
  },
  {
    name: 'accounts and follow-ups, for its own records (no site)',
    apps: ['api', 'web'],
    features: ['accounts', 'follow-ups'],
    gone: ['/api/v1/cms', 'cms-messages', 'CmsMessage'],
    kept: ['/api/v1/follow-ups/{entityType}/{entityId}'],
  },
  {
    name: 'accounts and approvals (no organizations: the staff agree to each other’s requests)',
    apps: ['api', 'web', 'mobile'],
    features: ['accounts', 'approvals'],
    gone: ['/api/v1/follow-ups', '/api/v1/notifications', 'x-organization-id'],
    kept: ['/api/v1/approvals/requests/{id}/decision', '/api/v1/approvals/types'],
  },
  {
    name: 'accounts and payment links (no organizations or subscriptions, nobody to approve refunds)',
    apps: ['api', 'web', 'mobile'],
    features: ['accounts', 'payment-links'],
    gone: ['/api/v1/approvals', '/api/v1/invoicing', '/api/v1/subscriptions', 'x-organization-id'],
    kept: ['/api/v1/payment-links/pay/{token}', '/api/v1/payment-links/{id}/refunds'],
  },
  {
    name: 'accounts and webhooks (no organizations, nothing but the generated modules to tell of)',
    apps: ['api', 'web'],
    features: ['accounts', 'webhooks'],
    gone: ['/api/v1/payment-links', '/api/v1/approvals', 'x-organization-id'],
    kept: ['/api/v1/webhooks/events', '/api/v1/webhooks/{id}/deliveries'],
  },
  {
    name: 'accounts and connected programs (no organizations: the staff’s, by their role)',
    apps: ['api', 'web'],
    features: ['accounts', 'connections'],
    gone: ['/api/v1/platform/connections', '/api/v1/assistant', 'x-organization-id'],
    kept: ['/api/v1/connections/authorize', '/api/v1/oauth/request'],
  },
  {
    name: 'the structure only (no accounts either)',
    apps: ['api', 'web', 'mobile'],
    features: [],
    gone: ['/api/v1/auth', '/api/v1/platform', 'x-organization-id'],
    kept: ['/api/v1/health/ready'],
  },
];

describe.each(VARIANTS)('a project with $name', ({ apps, features, gone, kept }) => {
  let project: TestProject;
  const has = (member: string) => existsSync(join(project.dir, member));

  beforeAll(() => {
    project = testProject({ apps, features });
  }, 120_000);

  afterAll(() => project.remove());

  it('compiles, every app and package', () => {
    if (has('apps/site')) project.run('apps/site', 'react-router', ['typegen']);
    for (const m of ['apps/api', ...MEMBERS].filter(has)) project.run(m, 'tsc', ['--noEmit']);
  }, 600_000);

  it('passes its linters', () => {
    for (const m of ['apps/api', 'apps/web', 'apps/mobile', 'apps/site'].filter(has))
      project.run(m, 'eslint', ['.']);
  }, 600_000);

  it('passes its unit tests: the API’s and its apps’', () => {
    project.run('apps/api', 'vitest', ['run', '--project', 'unit']);
    for (const m of ['apps/web', 'apps/site'].filter(has)) project.run(m, 'vitest', ['run']);
    if (has('apps/mobile')) project.run('apps/mobile', 'jest', ['--ci']);
  }, 600_000);

  it('has its types made from its cut document', () => {
    project.run('packages/api-types', 'openapi-typescript', [
      '../../apps/api/openapi.json',
      '-o',
      'src/schema.d.ts',
      '--default-non-nullable=false',
      '--check',
    ]);
    const document = readFileSync(join(project.dir, 'apps/api/openapi.json'), 'utf8');
    for (const text of gone) expect(document).not.toContain(text);
    for (const text of kept) expect(document).toContain(text);
  }, 300_000);

  it.skipIf(!DB)(
    'passes its e2e tests on its own tables, the document its openapi.json says among them',
    () => {
      project.run('apps/api', 'prisma', ['migrate', 'deploy'], { env: { DATABASE_URL: DB! } });
      project.run('apps/api', 'vitest', ['run', '--project', 'e2e'], {
        env: { APP_TEMPLATE_DATABASE_URL: DB! },
      });
    },
    600_000,
  );
});
