-- Arabic order (@rawasi/shared's compareArabic): «أحمد» beside «احمد», «9» before «10», Arabic
-- before Latin. Comparing stays exact, so unique indexes keep their meaning.
CREATE COLLATION IF NOT EXISTS rawasi_ar (provider = icu, locale = 'ar-u-kn');
