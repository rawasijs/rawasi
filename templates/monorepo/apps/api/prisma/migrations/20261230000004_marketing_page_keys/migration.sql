-- The ad platforms have a key of their own, apart from the report's (common/permissions.ts). A role
-- that held the one which covered both is given both, so nobody loses anything here.
UPDATE "roles" SET "permissions" = "permissions" || '["marketing-connections:view"]'
    WHERE "permissions" @> '["marketing:view"]' AND NOT "permissions" @> '["marketing-connections:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["marketing-connections:update"]'
    WHERE "permissions" @> '["marketing:update"]' AND NOT "permissions" @> '["marketing-connections:update"]';
UPDATE "roles" SET "permissions" = "permissions" - 'marketing:update' WHERE "permissions" @> '["marketing:update"]';
