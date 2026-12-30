-- The ad platforms have a key of their own, apart from the report's (common/permissions.ts). A role
-- that held the one which covered both is given both, so nobody loses anything here.
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'marketing-connections:view')
    WHERE JSON_CONTAINS(`permissions`, '"marketing:view"') AND NOT JSON_CONTAINS(`permissions`, '"marketing-connections:view"');
UPDATE `roles` SET `permissions` = JSON_ARRAY_APPEND(`permissions`, '$', 'marketing-connections:update')
    WHERE JSON_CONTAINS(`permissions`, '"marketing:update"') AND NOT JSON_CONTAINS(`permissions`, '"marketing-connections:update"');
UPDATE `roles` SET `permissions` = JSON_REMOVE(`permissions`, JSON_UNQUOTE(JSON_SEARCH(`permissions`, 'one', 'marketing:update')))
    WHERE JSON_CONTAINS(`permissions`, '"marketing:update"');
