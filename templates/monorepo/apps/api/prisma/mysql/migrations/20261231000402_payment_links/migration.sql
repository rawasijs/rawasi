-- CreateTable
CREATE TABLE `payment_links` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(`payer_name`, ' ', `reference`, ' ', COALESCE(`payer_phone`, ''), ' ', `description`), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `sound_text` LONGTEXT GENERATED ALWAYS AS (REPLACE(REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(CONCAT(' ', TRIM(REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(CONVERT(`payer_name` USING utf8mb4) COLLATE utf8mb4_bin, 'A', 'a'), 'B', 'b'), 'C', 'c'), 'D', 'd'), 'E', 'e'), 'F', 'f'), 'G', 'g'), 'H', 'h'), 'I', 'i'), 'J', 'j'), 'K', 'k'), 'L', 'l'), 'M', 'm'), 'N', 'n'), 'O', 'o'), 'P', 'p'), 'Q', 'q'), 'R', 'r'), 'S', 's'), 'T', 't'), 'U', 'u'), 'V', 'v'), 'W', 'w'), 'X', 'x'), 'Y', 'y'), 'Z', 'z'), 'À', 'a'), 'Á', 'a'), 'Â', 'a'), 'Ã', 'a'), 'Ä', 'a'), 'Å', 'a'), 'Ā', 'a'), 'Ă', 'a'), 'à', 'a'), 'á', 'a'), 'â', 'a'), 'ã', 'a'), 'ä', 'a'), 'å', 'a'), 'ā', 'a'), 'ă', 'a'), 'È', 'e'), 'É', 'e'), 'Ê', 'e'), 'Ë', 'e'), 'Ē', 'e'), 'è', 'e'), 'é', 'e'), 'ê', 'e'), 'ë', 'e'), 'ē', 'e'), 'Ì', 'i'), 'Í', 'i'), 'Î', 'i'), 'Ï', 'i'), 'Ī', 'i'), 'İ', 'i'), 'ì', 'i'), 'í', 'i'), 'î', 'i'), 'ï', 'i'), 'ī', 'i'), 'ı', 'i'), 'Ò', 'o'), 'Ó', 'o'), 'Ô', 'o'), 'Õ', 'o'), 'Ö', 'o'), 'Ø', 'o'), 'Ō', 'o'), 'ò', 'o'), 'ó', 'o'), 'ô', 'o'), 'õ', 'o'), 'ö', 'o'), 'ø', 'o'), 'ō', 'o'), 'Ù', 'u'), 'Ú', 'u'), 'Û', 'u'), 'Ü', 'u'), 'Ū', 'u'), 'ù', 'u'), 'ú', 'u'), 'û', 'u'), 'ü', 'u'), 'ū', 'u'), 'Ý', 'y'), 'ý', 'y'), 'ÿ', 'y'), 'Đ', 'd'), 'Ḍ', 'd'), 'đ', 'd'), 'ḍ', 'd'), 'Ḥ', 'h'), 'ḥ', 'h'), 'Ħ', 'h'), 'ħ', 'h'), 'Ǧ', 'j'), 'ǧ', 'j'), 'Ñ', 'n'), 'ñ', 'n'), 'Ṣ', 's'), 'ṣ', 's'), 'Ç', 's'), 'ç', 's'), 'Ṭ', 't'), 'ṭ', 't'), 'Ẓ', 'z'), 'ẓ', 'z'), 'Ž', 'z'), 'ž', 'z'), '٠', '0'), '۰', '0'), '١', '1'), '۱', '1'), '٢', '2'), '۲', '2'), '٣', '3'), '۳', '3'), '٤', '4'), '۴', '4'), '٥', '5'), '۵', '5'), '٦', '6'), '۶', '6'), '٧', '7'), '۷', '7'), '٨', '8'), '۸', '8'), '٩', '9'), '۹', '9'), 'ٱ', 'ا'), 'پ', 'ب'), 'ٹ', 'ت'), 'چ', 'ش'), 'ڜ', 'ش'), 'ڈ', 'د'), 'ڑ', 'ر'), 'ژ', 'ز'), 'ڤ', 'ف'), 'ڨ', 'ق'), 'ک', 'ك'), 'گ', 'ك'), 'ڭ', 'ك'), 'ں', 'ن'), 'ۀ', 'ه'), 'ہ', 'ه'), 'ھ', 'ه'), 'ە', 'ه'), 'ۆ', 'و'), 'ۇ', 'و'), 'ی', 'ي'), 'ے', 'ي'), 'Š', 'sh'), 'š', 'sh'), 'Ş', 'sh'), 'ş', 'sh'), 'Ḫ', 'kh'), 'ḫ', 'kh'), 'Ḵ', 'kh'), 'ẖ', 'kh'), 'Ġ', 'gh'), 'ġ', 'gh'), 'Ğ', 'gh'), 'ğ', 'gh'), 'Ḏ', 'dh'), 'ḏ', 'dh'), 'Ṯ', 'th'), 'ṯ', 'th'), '[\\x{0300}-\\x{036f}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}''\\x{0060}\\x{00b4}\\x{02bb}\\x{02bc}\\x{02be}\\x{02bf}\\x{2018}\\x{2019}]', ''), '[^a-z0-9\\x{0621}-\\x{064a}]+', '  '), '([^ ]{32})[^ ]+', /*!80000 '$1' *//*M! '\\1' */)), ' '), ' عبده ', ' عبدو '), ' طه ', ' طها '), 'رحمان ', 'رحمن '), ' ابرهيم ', ' ابراهيم '), ' اسمعيل ', ' اسماعيل '), ' اسحق ', ' اسحاق '), ' هرون ', ' هارون '), ' يحي ', ' يحيى '), ' مصطفي ', ' مصطفى '), ' موسي ', ' موسى '), ' عيسي ', ' عيسى '), ' يحيي ', ' يحيى '), ' ليلي ', ' ليلى '), ' سلوي ', ' سلوى '), ' نجوي ', ' نجوى '), ' بشري ', ' بشرى '), ' مني ', ' منى '), ' هدي ', ' هدى '), ' لمي ', ' لمى '), ' نهي ', ' نهى '), ' سلمي ', ' سلمى '), ' عبد  ', ' عبد'), '  الله ', 'الله '), '  الدين ', 'الدين '), ' با  ', ' با'), ' [اأ]بو(?=[\\x{0621}-\\x{064a}]{3})', ' ابو  '), ' ال  ', ' '), ' آل  ', ' '), ' أل  ', ' '), ' الهام ', ' ءلهام '), ' الياس ', ' ءلياس '), ' الماس ', ' ءلماس '), ' الاء ', ' ءلاء '), ' الينا ', ' ءلينا '), ' ال(?=[\\x{0621}-\\x{064a}]{3})', ' '), ' ال(?=[\\x{0621}-\\x{064a}]{2} )', ' {AL|}'), ' {AL|}ع', ' A{L|}'), ' عبدال', ' عبدل'), 'الدين ', 'لدين '), 'عبدلاله ', 'عبدLALAH '), 'عبدلإله ', 'عبدLALAH '), 'عبدلأله ', 'عبدLALAH '), 'الله ', 'LAH '), 'لله ', 'LAH '), 'ى ', '{E|Y} '), 'اة ', 'A{T|H|} '), 'اه ', 'A{T|H|} '), 'ة ', 'E '), 'ه ', '{E|H} '), 'اء ', 'E '), 'ا ', 'E '), 'أ ', 'E '), 'آ ', 'E '), 'اع ', '{A|E} '), 'ع ', '{|E|Y} '), ' عا', ' AA'), ' عآ', ' AA'), ' ا', ' A'), ' أ', ' A'), ' إ', ' A'), ' آ', ' A'), ' ء', ' A'), ' ع', ' A'), 'ع', ''), 'ء', ''), 'ؤ', '{W|}'), 'ئ', '{Y|}'), 'ث', '{T|S}'), 'ذ', '{D|Z}'), 'ض', '{D|Z}'), 'ظ', '{D|Z}'), 'ق', '{K|G}'), 'ا', 'A'), 'أ', 'A'), 'إ', 'A'), 'آ', 'A'), 'ى', 'Y'), 'ي', 'Y'), 'و', 'W'), 'ب', 'B'), 'ت', 'T'), 'ة', 'T'), 'ط', 'T'), 'ج', 'J'), 'ح', 'H'), 'ه', 'H'), 'خ', 'X'), 'د', 'D'), 'ر', 'R'), 'ز', 'Z'), 'س', 'S'), 'ص', 'S'), 'ش', 'C'), 'غ', 'G'), 'ف', 'F'), 'ك', 'K'), 'ل', 'L'), 'م', 'M'), 'ن', 'N'), ' mohd ', ' mohamed '), ' muhd ', ' mohamed '), ' mhd ', ' mohamed '), ' md ', ' mohamed '), ' sheik ', ' sheikh '), ' shaik ', ' shaikh '), ' mutaib ', ' muteb '), ' mutayb ', ' muteb '), 'moneim ', 'monem '), ' ba  ', ' ba'), '  ud  din ', 'uddin '), ' (?:[ae]l)?ab(?:e?d(?:  )?(?:ou|oo|a|e|i|o|u)?l(?:  )?(?=[a-z]{2})|d(?:  )?(?:ou|oo|a|e|i|o|u)(?:sh(?:  )?(?=sh)|s(?:  )?(?=s)|n(?:  )?(?=n)|d(?:  )?(?=d)|r(?:  )?(?=r)|z(?:  )?(?=z)|t(?:  )?(?=t)|(?=ra[hzs]|re[hz]|roz)))', ' ABDL'), ' ABDLallah ', ' ABDLLAH '), ' ABDLalla ', ' ABDLLAH '), ' ABDLlah ', ' ABDLLAH '), ' ABDLla ', ' ABDLLAH '), ' ABDLah ', ' ABDLLAH '), ' ABDLelah ', ' ABDLALAH '), ' ABDLilah ', ' ABDLALAH '), ' ABDLellah ', ' ABDLALAH '), ' ABDLillah ', ' ABDLALAH '), '([a-z]{3})(?:  )?[aou]ll+ah? ', /*!80000 '$1LAH ' *//*M! '\\1LAH ' */), ' al(?:aa|ae|au|a)?(?:  )?(?:[aeu]l(?:  )?d|[aeu]?dd|[aeu]d)(?:ee|ea|ie|i|y)ne? ', ' ALALDYN '), '([a-z]{2})(?:  )?(?:[aeiou]{0,2}l(?:  )?dd?|[aeiou]dd)(?:ee|ea|ie|i|y)ne? ', /*!80000 '$1LDYN ' *//*M! '\\1LDYN ' */), '([a-z]{3})[ue]d(?:ee|i)ne? ', /*!80000 '$1LDYN ' *//*M! '\\1LDYN ' */), ' ab(?:ou|oo|o|u)(?:  )?(?=[b-df-hj-np-tv-z][a-z]{3})', ' abu  '), ' ash  sh', ' sh'), ' ush  sh', ' sh'), ' adh  dh', ' dh'), ' udh  dh', ' dh'), ' ath  th', ' th'), ' uth  th', ' th'), ' as  s', ' s'), ' us  s', ' s'), ' an  n', ' n'), ' un  n', ' n'), ' ad  d', ' d'), ' ud  d', ' d'), ' ar  r', ' r'), ' ur  r', ' r'), ' az  z', ' z'), ' uz  z', ' z'), ' at  t', ' t'), ' ut  t', ' t'), ' al  alsh', ' sh'), ' alalsh', ' sh'), ' al  al', ' -al'), ' el  al', ' -al'), ' al  el', ' -el'), ' el  el', ' -el'), ' aal  ', ' '), ' al  ', ' '), ' el  ', ' '), ' ul  ', ' '), ' alali ', ' ali '), ' (?:a(?:sh(?=sh[a-z]{4})|s(?=s[a-z]{5})|n(?=n[a-z]{5})|d(?=d[a-z]{5})|r(?=r[a-z]{5})|z(?=z[a-z]{5})|t(?=t[a-z]{5}))|[ae]l(?=[bcdfghjkmnpqrstvwxyz][a-z]{3})|al(?=l[aeiou][b-df-hj-np-tv-z][a-z]{3}|l[ae]i[b-df-hj-np-tv-z][a-z]|[aou][b-df-hj-np-tv-z][a-z]{2}|[ao]u[b-df-hj-np-tv-z][a-z]|[aou][b-df-hj-np-tv-xz]{2} |e(?:i|[b-df-hj-np-tv-wz])[a-z]{2}|i(?:ss|br|dr|sm))|el(?=[ao](?:[b-df-hj-np-tv-z][a-z]{2}|[b-df-hj-np-tv-xz]{2} )))', ' '), ' [ae]l(?=[bcdfghjkmnpqrstvwxyz][a-z]{2} )', ' {AL|}'), ' -', ' '), ' ABDL([^ ]{3,})', /*!80000 ' ABDL$1  $1' *//*M! ' ABDL\\1  \\1' */), ' amr ', ' AMRW '), ' amro ', ' AMRW '), ' amrou ', ' AMRW '), ' amru ', ' AMRW '), ' ([^ aeiouy]+)(?:[aeiou]?y|i)a(?=[^aeiouy ]+ )', /*!80000 ' $1YA' *//*M! ' \\1YA' */), '(?:ou|o|u)a(?=[^aeiouy ]+ )', '{W|}A'), 'chh', 'chH'), 'dhh', 'dhH'), 'ghh', 'ghH'), 'khh', 'khH'), 'shh', 'shH'), 'thh', 'thH'), '([b-df-hj-np-tv-z])\\1+', /*!80000 '$1' *//*M! '\\1' */), 'kh', 'X'), 'gh', 'G'), 'tch', 'C'), 'sch', 'C'), 'sh', '{C|SH}'), 'ch', 'C'), 'th', '{T|D|S|TH}'), 'dh', '{D|Z|DH}'), 'zh', '{ZH|Z}'), 'ph', 'F'), 'dj', 'J'), 'ck', 'K'), 'ce', 'se'), 'ci', 'si'), 'cy', 'sy'), ' oua', ' wa'), ' oue', ' we'), ' oui', ' wi'), ' aa', ' A{A|}'), ' a', ' A{A|}'), ' e', ' A{Y|}'), ' i', ' A{Y|}'), ' o', ' A{W|}'), ' u', ' A{W|}'), 'ea ', '{YE|Y|E} '), 'iyah ', 'Yah '), 'iya ', 'Ya '), 'iah ', 'Yah '), 'ia ', 'Ya '), 'at ', '{AT|T|E} '), 'At ', '{AT|T|E} '), 'aah ', '{E|H|AH} '), 'ah ', '{E|H|AH} '), 'Ah ', '{E|H|AH} '), 'eh ', '{E|H|AH} '), 'aa ', 'E '), 'a ', 'E '), 'iey ', 'Y '), 'iei ', 'Y '), 'iy ', 'Y '), 'ie ', 'Y '), 'ey ', 'Y '), 'ei ', 'Y '), 'ee ', 'Y '), 'ii ', 'Y '), 'i ', 'Y '), 'y ', 'Y '), 'ou ', 'W '), 'oo ', 'W '), 'ow ', 'W '), 'uw ', 'W '), 'o ', 'W '), 'u ', 'W '), 'e ', '{|E} '), 'aou', '{A|}W'), 'aoo', '{A|}W'), 'au', '{A|}W'), 'ao', '{A|}W'), 'oo', 'W'), 'uu', 'W'), ' ([^ Aaeiou]+)ou', /*!80000 ' $1{W|}' *//*M! ' \\1{W|}' */), 'ou', 'W'), 'ee', 'Y'), 'ii', 'Y'), 'ie', 'Y'), 'ei', 'Y'), 'ai', '{A|}Y'), 'aa', '{A|}'), 'a', '{A|}'), 'e', '{Y|}'), 'i', '{Y|}'), 'o', '{W|}'), 'u', '{W|}'), 'v', '{F|W}'), 'x', 'KS'), 'g', '{G|J}'), 'q', '{K|G}'), 'b', 'B'), 'p', 'B'), 'c', 'K'), 'k', 'K'), 'd', 'D'), 'f', 'F'), 'h', 'H'), 'j', 'J'), 'l', 'L'), 'm', 'M'), 'n', 'N'), 'r', 'R'), 's', 'S'), 't', 'T'), 'w', 'W'), 'y', 'Y'), 'z', 'Z'), '([^ ]*)\\{([^ {}|]*)\\|([^ {}]*)\\}([^ ]*)', /*!80000 '$1$2$4 $1{$3}$4' *//*M! '\\1\\2\\4 \\1{\\3}\\4' */), '([^ ]*)\\{([^ {}|]*)\\|([^ {}]*)\\}([^ ]*)', /*!80000 '$1$2$4 $1{$3}$4' *//*M! '\\1\\2\\4 \\1{\\3}\\4' */), '([^ ]*)\\{([^ {}|]*)\\|([^ {}]*)\\}([^ ]*)', /*!80000 '$1$2$4 $1{$3}$4' *//*M! '\\1\\2\\4 \\1{\\3}\\4' */), '([^ ]*)\\{([^ {}|]*)\\|([^ {}]*)\\}([^ ]*)', /*!80000 '$1$2$4 $1{$3}$4' *//*M! '\\1\\2\\4 \\1{\\3}\\4' */), '([^ ]*)\\{([^ {}|]*)\\|([^ {}]*)\\}([^ ]*)', /*!80000 '$1$2$4 $1{$3}$4' *//*M! '\\1\\2\\4 \\1{\\3}\\4' */), '([^ ]*)\\{([^ {}|]*)\\|([^ {}]*)\\}([^ ]*)', /*!80000 '$1$2$4 $1{$3}$4' *//*M! '\\1\\2\\4 \\1{\\3}\\4' */), '\\{[A-Z]\\|\\}', ''), '\\|[^ {}]*', ''), '{', ''), '}', ''), '([B-Z])\\1+', /*!80000 '$1' *//*M! '\\1' */), '  ', ' '), '  ', ' ')) STORED,
    `id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `reference` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `token` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `subject_type` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `subject_id` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `open_of` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `payer_name` VARCHAR(255) NOT NULL,
    `payer_phone` VARCHAR(255) NULL,
    `payer_email` VARCHAR(255) NULL,
    `description` VARCHAR(255) NOT NULL,
    `amount` INTEGER NOT NULL,
    `status` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL DEFAULT 'pending',
    `pay_by` DATE NULL,
    `paid_at` DATETIME(3) NULL,
    `paid_via` VARCHAR(255) NULL,
    `paid_note` VARCHAR(500) NULL,
    `provider` VARCHAR(255) NULL,
    `provider_payment_id` VARCHAR(255) NULL,
    `provider_reference` JSON NULL,
    `refunded_amount` INTEGER NOT NULL DEFAULT 0,
    `created_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_links_reference_key`(`reference`),
    UNIQUE INDEX `payment_links_token_key`(`token`),
    UNIQUE INDEX `payment_links_open_of_key`(`open_of`),
    INDEX `payment_links_scope_id_status_created_at_idx`(`scope_id`, `status`, `created_at`),
    INDEX `payment_links_scope_id_created_at_idx`(`scope_id`, `created_at`),
    INDEX `payment_links_scope_id_subject_type_subject_id_idx`(`scope_id`, `subject_type`, `subject_id`),
    INDEX `payment_links_created_by_id_idx`(`created_by_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_link_attempts` (
    `id` CHAR(36) NOT NULL,
    `link_id` CHAR(36) NOT NULL,
    `provider` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `provider_payment_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `reference` JSON NOT NULL,
    `status` VARCHAR(255) NOT NULL DEFAULT 'open',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_link_attempts_link_id_created_at_idx`(`link_id`, `created_at`),
    UNIQUE INDEX `payment_link_attempts_provider_provider_payment_id_key`(`provider`, `provider_payment_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_link_refunds` (
    `id` CHAR(36) NOT NULL,
    `link_id` CHAR(36) NOT NULL,
    `amount` INTEGER NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `status` VARCHAR(255) NOT NULL,
    `problem` VARCHAR(500) NULL,
    `requested_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `settled_at` DATETIME(3) NULL,

    INDEX `payment_link_refunds_link_id_created_at_idx`(`link_id`, `created_at`),
    INDEX `payment_link_refunds_requested_by_id_idx`(`requested_by_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_link_gateways` (
    `id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `provider` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `values` JSON NOT NULL,
    `secret` LONGTEXT NULL,
    `active_of` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_link_gateways_active_of_key`(`active_of`),
    UNIQUE INDEX `payment_link_gateways_scope_id_provider_key`(`scope_id`, `provider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payment_links` ADD CONSTRAINT `payment_links_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_link_attempts` ADD CONSTRAINT `payment_link_attempts_link_id_fkey` FOREIGN KEY (`link_id`) REFERENCES `payment_links`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_link_refunds` ADD CONSTRAINT `payment_link_refunds_link_id_fkey` FOREIGN KEY (`link_id`) REFERENCES `payment_links`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_link_refunds` ADD CONSTRAINT `payment_link_refunds_requested_by_id_fkey` FOREIGN KEY (`requested_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
