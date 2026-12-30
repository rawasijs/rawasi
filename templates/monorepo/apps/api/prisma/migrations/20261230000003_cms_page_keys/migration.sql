-- Each page of the site's settings has a key of its own (common/permissions.ts). A role that held the
-- key which covered them is given each page's own, so nobody loses anything here.
UPDATE "roles" SET "permissions" = "permissions" || '["cms-look:view"]'
    WHERE "permissions" @> '["cms-settings:view"]' AND NOT "permissions" @> '["cms-look:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-look:update"]'
    WHERE "permissions" @> '["cms-settings:update"]' AND NOT "permissions" @> '["cms-look:update"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-options:view"]'
    WHERE "permissions" @> '["cms-settings:view"]' AND NOT "permissions" @> '["cms-options:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-options:update"]'
    WHERE "permissions" @> '["cms-settings:update"]' AND NOT "permissions" @> '["cms-options:update"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-seo:view"]'
    WHERE "permissions" @> '["cms-settings:view"]' AND NOT "permissions" @> '["cms-seo:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-seo:update"]'
    WHERE "permissions" @> '["cms-settings:update"]' AND NOT "permissions" @> '["cms-seo:update"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-tracking:view"]'
    WHERE "permissions" @> '["cms-settings:view"]' AND NOT "permissions" @> '["cms-tracking:view"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-tracking:update"]'
    WHERE "permissions" @> '["cms-settings:update"]' AND NOT "permissions" @> '["cms-tracking:update"]';
UPDATE "roles" SET "permissions" = "permissions" || '["cms-seo:view"]'
    WHERE "permissions" @> '["cms-pages:view"]' AND NOT "permissions" @> '["cms-seo:view"]';
