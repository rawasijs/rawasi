-- Whoever reads the site's pages sees the sections they share; whoever publishes them changes one, as
-- it is on the site at once (common/permissions.ts).
UPDATE "roles" SET "permissions" = "permissions" || '["cms-shared-sections:view"]'
    WHERE "permissions" @> '["cms-pages:view"]' AND NOT "permissions" @> '["cms-shared-sections:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-shared-sections:create"]'
    WHERE "permissions" @> '["cms-pages:publish"]' AND NOT "permissions" @> '["cms-shared-sections:create"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-shared-sections:update"]'
    WHERE "permissions" @> '["cms-pages:publish"]' AND NOT "permissions" @> '["cms-shared-sections:update"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-shared-sections:delete"]'
    WHERE "permissions" @> '["cms-pages:publish"]' AND NOT "permissions" @> '["cms-shared-sections:delete"]';
