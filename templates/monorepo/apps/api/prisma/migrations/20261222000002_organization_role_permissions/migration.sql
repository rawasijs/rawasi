-- A list as JSON: every engine keeps one, only PostgreSQL has text[].
ALTER TABLE "organization_roles"
    ALTER COLUMN "permissions" DROP DEFAULT,
    ALTER COLUMN "permissions" TYPE JSONB USING to_jsonb(coalesce("permissions", '{}')),
    ALTER COLUMN "permissions" SET DEFAULT '[]',
    ALTER COLUMN "permissions" SET NOT NULL;
