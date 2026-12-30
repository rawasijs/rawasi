-- The site's own words are a page of its settings, with a key of its own (common/permissions.ts).
UPDATE "roles" SET "permissions" = "permissions" || '["cms-words:view"]'
    WHERE "permissions" @> '["cms-settings:view"]' AND NOT "permissions" @> '["cms-words:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-words:update"]'
    WHERE "permissions" @> '["cms-settings:update"]' AND NOT "permissions" @> '["cms-words:update"]';
