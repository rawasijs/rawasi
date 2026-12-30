-- What one member may do besides their role in the organization, and what was taken from them.
-- Empty for everyone there already: each keeps exactly what their role gives.
ALTER TABLE "memberships"
    ADD COLUMN "granted_permissions" JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN "denied_permissions" JSONB NOT NULL DEFAULT '[]';
