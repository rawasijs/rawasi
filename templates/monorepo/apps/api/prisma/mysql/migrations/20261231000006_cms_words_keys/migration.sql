-- The site's own words are a page of its settings, with a key of its own (common/permissions.ts).
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-words:view')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:view"') AND NOT JSON_CONTAINS(`permissions`, '"cms-words:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'cms-words:update')
    WHERE JSON_CONTAINS(`permissions`, '"cms-settings:update"') AND NOT JSON_CONTAINS(`permissions`, '"cms-words:update"');
