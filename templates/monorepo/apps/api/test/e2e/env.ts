// Runs before every e2e file: the test database and fixed secrets, never the developer's .env.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.APP_TEMPLATE_DATABASE_URL ?? process.env.DATABASE_URL;
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256-0001';
process.env.JOBS_DRIVER = 'inline';
