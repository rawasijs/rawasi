-- Whoever reads the site's pages sees the sections they share; whoever publishes them changes one, as
-- it is on the site at once (common/permissions.ts).
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-shared-sections:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-pages:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-shared-sections:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-shared-sections:create')
    WHERE JSON_CONTAINS(`permissions`, '"cms-pages:publish"') AND NOT JSON_CONTAINS(`permissions`, '"cms-shared-sections:create"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-shared-sections:update')
    WHERE JSON_CONTAINS(`permissions`, '"cms-pages:publish"') AND NOT JSON_CONTAINS(`permissions`, '"cms-shared-sections:update"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-shared-sections:delete')
    WHERE JSON_CONTAINS(`permissions`, '"cms-pages:publish"') AND NOT JSON_CONTAINS(`permissions`, '"cms-shared-sections:delete"');
