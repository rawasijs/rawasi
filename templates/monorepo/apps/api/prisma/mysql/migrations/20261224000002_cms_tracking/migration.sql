-- AlterTable
ALTER TABLE `cms_settings` ADD COLUMN `tracking` JSON NOT NULL;
UPDATE `cms_settings` SET `tracking` = '{}';

-- It was in the search settings.
UPDATE `cms_settings`
SET `tracking` = JSON_OBJECT('codes', JSON_EXTRACT(`seo`, '$.analytics')),
    `seo` = JSON_REMOVE(`seo`, '$.analytics')
WHERE JSON_CONTAINS_PATH(`seo`, 'one', '$.analytics');
