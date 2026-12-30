-- Each page of the site's settings has a key of its own (common/permissions.ts). A role that held the
-- key which covered them is given each page's own, so nobody loses anything here.
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-look:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-look:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-look:update')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:update"') AND NOT JSON_CONTAINS(`permissions`, '"cms-look:update"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-options:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-options:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-options:update')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:update"') AND NOT JSON_CONTAINS(`permissions`, '"cms-options:update"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-seo:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-seo:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-seo:update')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:update"') AND NOT JSON_CONTAINS(`permissions`, '"cms-seo:update"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-tracking:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-tracking:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-tracking:update')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:update"') AND NOT JSON_CONTAINS(`permissions`, '"cms-tracking:update"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-seo:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-pages:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-seo:view"');
