-- What one person may do besides their staff role, and what was taken from them.
-- Empty for everyone there already: each keeps exactly what their role gives.
ALTER TABLE "users"
    ADD COLUMN "granted_permissions" JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN "denied_permissions" JSONB NOT NULL DEFAULT '[]';
