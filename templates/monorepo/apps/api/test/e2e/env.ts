// rawasi:feature invoicing
import { existsSync } from 'node:fs';
// rawasi:end invoicing
// Runs before every e2e file: the test database and fixed secrets, never the developer's .env.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.APP_TEMPLATE_DATABASE_URL ?? process.env.DATABASE_URL;
process.env.JOBS_DRIVER = 'inline';
// Prisma loads apps/api/.env into this process: what the tests compare is pinned here, never the
// project's own name (`create-rawasi --title`).
process.env.APP_NAME = 'التطبيق';
// rawasi:feature accounts
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256-0001';
process.env.ENCRYPTION_KEYS = 'test:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=';
// The staff add the accounts; a test that signs people up opens it itself.
process.env.SIGN_UP = 'closed';
// rawasi:end accounts
// Messages stay in memory (`app.get(EMAIL_SENDER).sent`): nothing leaves the test.
process.env.EMAIL_DRIVER = 'log';
process.env.SMS_DRIVER = 'log';
// rawasi:feature notifications
process.env.PUSH_DRIVER = 'log';
// rawasi:end notifications
// rawasi:feature accounts
process.env.APP_URL = 'http://localhost:5173';
// rawasi:end accounts
// rawasi:feature invoicing
// The invoices' PDF: the CI's Chromium, or this machine's (none: the PDF routes answer 503).
const CHROMIUM = '/opt/pw-browsers/chromium';
process.env.PDF_CHROMIUM_PATH ??= existsSync(CHROMIUM) ? CHROMIUM : '';
// rawasi:end invoicing
// rawasi:feature cms
// The media library's files stay in memory; the addresses the API gives are fixed.
process.env.STORAGE_DRIVER = 'memory';
process.env.SITE_URL = 'http://localhost:5174';
// Shared with the site's server, which says by it whose each call is.
process.env.SITE_API_KEY = 'e2e-key-shared-by-the-site-and-the-api-0001';
process.env.MEDIA_BASE_URL = 'http://localhost:3000/api/v1/site/media';
process.env.MEDIA_MAX_MB = '1';
// rawasi:end cms
// rawasi:feature whatsapp
// Meta's app as the e2e tests sign its webhooks (Meta itself is a stand-in: WHATSAPP_GRAPH).
process.env.WHATSAPP_APP_SECRET = 'e2e-whatsapp-app-secret';
process.env.WHATSAPP_VERIFY_TOKEN = 'e2e-verify-token';
// rawasi:end whatsapp
