---
'@rawasi/make': patch
---

`mysqlMigration` gives a new JSON column its default for the records already there (`UPDATE … SET … = '[]'` after the `ALTER TABLE`). Prisma leaves it out, and MariaDB keeps an empty text in them, which no reader takes for JSON.
