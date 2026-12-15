// These tests run against a real PostgreSQL; they never skip silently.
if (!process.env.DATABASE_URL) {
  throw new Error(
    'DATABASE_URL is not set: the template tests need a PostgreSQL database (see the README).',
  );
}
