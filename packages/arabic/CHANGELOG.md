# @rawasi/arabic

## 0.38.0

### Patch Changes

- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Minor Changes

- 73f426c: New package `@rawasi/arabic`: Arabic names and text, for Node, the browser and React Native.
  
  - **A name found in either language, by the database itself:** «محمد العتيبي» from "Mohammed Alotaibi"
    and back, «خالد» from "Khalid" and "Khaled", «واحة الندى» from "Wahat Alnada", also while it is still
    being typed. One generated column holds how the name sounds: `SOUND_KEY_SQL` (the function
    `rawasi_sound_key`) in Postgres, `mysqlSoundKey(sql)` in MySQL 8 and MariaDB 10.6;
    `soundTerms(search)` says what to look for in it, and `soundsLike(text, search)` answers the same
    without a database.
  - **A list in memory:** `listSearch(items, textOf)` puts the closest first in either language and
    understands a keyboard left on the other one; `highlight(text, search)` gives the parts to mark.
  - **People's names:** `splitName`, `firstName`, `shortName` and `nameInitials` know that «عبد الله» is
    one name; `suggestEnglishName` and `suggestArabicName` fill the other language's field from a list of
    920 names; `sameName` says whether two names can be one person's.
  - `swapKeyboard` («lpl]» is «محمد»), and `repairText` for text saved in one encoding and read in another
    («Ù…Ø­Ù…Ø¯» and «ãÍãÏ» are «محمد»).
  
  `@rawasi/shared`: Hijri dates the other way: `fromHijri` gives the civil date of an Umm al-Qura one
  (1300 to 1600), `parseHijri` reads one as people write it («15/9/1447», «15 رمضان 1447 هـ»), and
  `daysInHijriMonth`.

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
