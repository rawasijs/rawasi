/** A name's spellings: the ways it is written in Arabic, then in English. */
export interface Spellings {
  arabic: string[];
  english: string[];
}

const read = (text: string): Spellings[] =>
  text
    .trim()
    .split('\n')
    .map((line) => {
      const [arabic = '', english = ''] = line.split('|');
      return { arabic: arabic.split('/'), english: english.split(',') };
    });

/** Names of the list with the spellings people use, the ones the list leaves out too. */
export const LISTED = read(`
محمد|Mohammed,Muhammad,Mohamed,Mohammad,Mohamad,Muhammed,Mouhamad,Mouhamed,Mohd,Mohd.,Mhd
أحمد/احمد|Ahmed,Ahmad
محمود|Mahmoud,Mahmood,Mahmud
حمد|Hamad,Hamd
حامد|Hamed,Hamid,Haamed
حماد|Hammad,Hamad
حميد|Hameed,Hamid,Humaid
حمود|Hamoud,Hammoud,Humood,Hmoud,Humoud
عبدالله/عبد الله|Abdullah,Abdulla,Abdallah,Abdalla,Abd Allah,Abdollah
عبدالرحمن/عبد الرحمن/عبدالرحمان|Abdulrahman,Abdul Rahman,Abdul-Rahman,Abdelrahman,Abdel Rahman,Abd Al-Rahman,Abdurrahman,Abdur Rahman,Abdalrahman,Abderrahmane,Abdurahman
عبدالعزيز/عبد العزيز|Abdulaziz,Abdul Aziz,Abdul-Aziz,Abdelaziz,Abd Al-Aziz,Abdalaziz,Abdulazeez
عبدالرحيم/عبد الرحيم|Abdulraheem,Abdul Rahim,Abdur Rahim,Abdelrahim,Abdulrahim
عبدالكريم/عبد الكريم|Abdulkarim,Abdul Karim,Abdulkareem,Abdelkarim,Abd Al-Karim
عبدالمجيد/عبد المجيد|Abdulmajeed,Abdul Majeed,Abdulmajid,Abdelmajid
عبدالملك/عبد الملك|Abdulmalik,Abdul Malik,Abdulmalek,Abdelmalek
عبداللطيف/عبد اللطيف|Abdullatif,Abdul Latif,Abdullateef,Abdellatif
عبدالإله/عبد الإله/عبدالاله|Abdulelah,Abdulilah,Abdul Ilah,Abdul Elah,Abdelilah
عبدالهادي/عبد الهادي|Abdulhadi,Abdul Hadi,Abdelhadi
عبدالحميد/عبد الحميد|Abdulhamid,Abdul Hameed,Abdelhamid
عبدالمحسن/عبد المحسن|Abdulmohsen,Abdul Mohsen,Abdulmuhsin,Abdelmohsen
عبدالوهاب/عبد الوهاب|Abdulwahab,Abdul Wahab,Abdelwahab,Abdulwahhab
عبدالسلام/عبد السلام|Abdulsalam,Abdul Salam,Abdus Salam,Abdussalam,Abdelsalam,Abdessalam
عبدالقادر/عبد القادر|Abdulqader,Abdul Qadir,Abdul Kader,Abdelkader,Abdulkadir
إبراهيم/ابراهيم|Ibrahim,Ebrahim,Ibraheem,Ebraheem,Ibrahem
إسماعيل/اسماعيل|Ismail,Ismaeel,Esmail,Ismaeil,Ismael
إسحاق/اسحاق/اسحق|Ishaq,Ishak
يوسف|Yousef,Yusuf,Yousuf,Youssef,Yosef,Yusef,Yousif
يعقوب|Yaqoub,Yaqub,Yacoub,Yaaqoub,Yakoub
يحيى/يحي/يحيي|Yahya,Yahia,Yehia,Yahiya
عيسى/عيسي|Isa,Issa,Eisa,Essa
موسى/موسي|Musa,Mousa,Moussa,Mosa
هارون|Haroon,Haroun,Harun
سليمان|Sulaiman,Suleiman,Sulayman,Soliman,Suliman,Solaiman,Soulaiman
سلمان|Salman,Selman
سلطان|Sultan,Soltan
سالم|Salem,Salim
سليم|Saleem,Salim,Selim
سعد|Saad,Sa'ad
سعيد|Saeed,Said,Saied,Sa'eed,Sayeed
سعود|Saud,Saoud,Soud,Saood,Su'ud
مسعود|Masoud,Masood,Massoud,Masud,Mas'oud
خالد|Khalid,Khaled,Khaalid
خليل|Khalil,Khaleel
خلف|Khalaf,Khalef
خليفة/خليفه|Khalifa,Khalifah,Khaleefa
فهد|Fahad,Fahd,Fahed
فيصل|Faisal,Faysal,Feisal,Faysel
فواز|Fawaz,Fawwaz
فارس|Faris,Fares
فرج|Faraj,Farag
فؤاد|Fouad,Fuad,Foad
فايز/فائز|Fayez,Faiz,Fayiz,Faez
فراس|Firas,Feras
فوزي|Fawzi,Fauzi,Fawzy,Fouzi
ناصر|Nasser,Nasir,Naser,Nassir
نايف|Naif,Nayef,Naef,Nayif
نواف|Nawaf,Nawwaf
نبيل|Nabil,Nabeel
نادر|Nader,Nadir
ناجي|Naji,Nagi
طارق|Tariq,Tarek,Tareq,Tarik
طلال|Talal
طه|Taha
تركي|Turki,Turky,Torki
تميم|Tamim,Tameem
ثامر|Thamer,Thamir,Tamer
جابر|Jaber,Jabir,Gaber,Gabir
جمال|Jamal,Gamal
جاسم|Jasim,Jassim,Jasem,Jassem
جعفر|Jafar,Jaafar,Jaffar,Ja'far
جواد|Jawad,Jawwad
حسن|Hassan,Hasan
حسين|Hussein,Hussain,Husain,Husayn,Hussien,Hossein,Hosain
حسام|Hussam,Hossam,Husam
حاتم|Hatem,Hatim
حازم|Hazem,Hazim
حمزة/حمزه|Hamza,Hamzah
داود/داوود|Dawood,Daoud,Dawud,Daud,Dawoud
ذياب|Dhiab,Diab,Theyab,Thiab
راشد|Rashid,Rashed
رشيد|Rasheed,Rashid,Rachid
رائد/رايد|Raed,Ra'ed,Raid
رياض|Riyadh,Riyad,Riad,Riadh
ريان|Rayan,Rayyan,Ryan
رامي|Rami,Ramy
زياد|Ziyad,Ziad,Zeyad,Zyad
زيد|Zaid,Zayd,Zeid
زايد|Zayed,Zaid
زهير|Zuhair,Zuhayr,Zoheir,Zouheir
زكريا|Zakaria,Zakariya,Zakariyya,Zakarya
سامي|Sami,Samy
سمير|Samir,Sameer
سيف|Saif,Sayf,Seif
سهيل|Suhail,Suhayl,Sohail,Souhail
شاكر|Shaker,Shakir
شريف|Sharif,Shareef,Sherif
صالح|Saleh,Salih,Saaleh
صلاح|Salah
صقر|Saqr,Saqer,Sager,Sagr
ضاري|Dhari,Dari
ضياء|Diaa,Dia,Zia,Dhiya
عادل|Adel,Adil
عامر|Amer,Amir,Aamer
أمير/امير|Ameer,Amir
عباس|Abbas
عثمان|Othman,Uthman,Osman,Othmane
عدنان|Adnan
علي/على|Ali,Aly
علاء|Alaa,Ala
عمار|Ammar,Amar
عمر|Omar,Umar,Omer
عمرو|Amr,Amro,Amrou
عواد|Awad,Awwad
عوض|Awad,Awadh
عصام|Essam,Issam,Esam,Isam
عماد|Emad,Imad
غازي|Ghazi,Gazi
غسان|Ghassan,Gassan
قاسم|Qasim,Qassim,Kassem,Qasem,Gassim
قصي|Qusai,Qusay,Kusai,Qosai
كريم|Karim,Kareem
كمال|Kamal
ماجد|Majed,Majid,Maged
مازن|Mazen,Mazin
مالك|Malik,Malek
متعب|Miteb,Mutaib,Meteb,Muteb
مبارك|Mubarak,Mobarak,Moubarak
مروان|Marwan,Marwane
مساعد|Musaed,Mosaad,Musaad,Mosaed
مشاري|Mishari,Meshari,Mshari
مشعل|Mishal,Meshal,Mishaal,Mashal
مصطفى/مصطفي|Mustafa,Mostafa,Moustafa,Mustapha,Mostapha
مصعب|Musab,Mosab,Musaab,Mus'ab
معاذ|Muath,Moath,Muadh,Moaz,Mouaz,Muaz
معتز|Moataz,Mutaz,Motaz,Moutaz,Mu'taz
منصور|Mansour,Mansoor,Mansur
منير|Munir,Mounir,Muneer,Monir
مهند|Muhannad,Mohannad,Mohanad,Muhanad
مؤيد|Moayad,Muayad,Moayyad,Muayyad
نزار|Nizar,Nezar
هاشم|Hashem,Hashim
هاني|Hani,Hany
هشام|Hisham,Hesham,Hicham
هيثم|Haitham,Haytham,Haithem
وائل/وايل|Wael,Wail,Wa'el
وليد|Waleed,Walid,Oualid
وسام|Wisam,Wissam,Wesam
ياسر|Yasser,Yasir,Yaser
ياسين|Yasin,Yaseen,Yassin,Yassine
يزيد|Yazeed,Yazid
بدر|Bader,Badr,Badar
بندر|Bandar,Bander
بسام|Bassam,Basam
باسل|Basel,Basil,Bassel
باسم|Basem,Basim,Bassem
بكر|Bakr,Baker,Bakar
بلال|Bilal,Belal
أنس/انس|Anas,Annas
أسامة/اسامه|Osama,Usama,Osamah,Oussama,Ussama
أيمن/ايمن|Ayman,Aiman,Aymen
أيوب/ايوب|Ayoub,Ayub,Ayyub,Ayoob
إياد/اياد|Iyad,Eyad,Ayad
أشرف/اشرف|Ashraf,Achraf
أكرم/اكرم|Akram
آدم/ادم|Adam,Aadam
أدهم/ادهم|Adham
أمجد/امجد|Amjad
أنور/انور|Anwar
أديب/اديب|Adeeb,Adib
إدريس/ادريس|Idris,Idrees,Edrees
إلياس/الياس|Ilyas,Elias,Elyas,Ilias
رضا|Reda,Rida,Ridha
ربيع|Rabie,Rabea,Rabi
نافع|Nafea,Nafie,Nafi
لؤي|Louay,Luay,Loay,Loai
نور|Noor,Nour,Nur
نور الدين/نورالدين|Nour Eldin,Noureddine,Nuruddin,Nour El-Din,Nooruddin,Nouraldeen
صلاح الدين/صلاحالدين|Salahuddin,Salah Eldin,Salaheddine,Salah El-Din
علاء الدين|Alaa Eldin,Alauddin,Alaaeddine
سيف الدين|Saifuddin,Seif Eldin,Saif Aldin
ضيف الله/ضيفالله|Daifallah,Dhaifallah,Daif Allah,Dhaif Allah
سعد الله|Saadallah,Saad Allah,Saadullah
أبو بكر/ابوبكر/أبوبكر|Abu Bakr,Abubakr,Abubakar,Abou Bakr
عبده|Abdo,Abdu,Abdou
فاطمة/فاطمه|Fatima,Fatimah,Fatma,Fatmah,Fatema
عائشة/عايشه/عائشه|Aisha,Aishah,Ayesha,Aysha,Aicha
مريم|Maryam,Mariam,Meriem,Miriam,Mariyam
سارة/ساره|Sara,Sarah,Saara
نورة/نوره/نورا|Noura,Nora,Norah,Nourah,Nura
نوف|Nouf,Noof,Nof
منيرة/منيره|Munira,Munirah,Monira,Muneera,Mounira
هيا|Haya
هند|Hind,Hend
هدى/هدي|Huda,Hoda,Houda
ليلى/ليلي|Laila,Layla,Leila,Lailah
لمى|Lama,Luma
لينا|Lina,Leena
رنا|Rana
ريم|Reem,Rim
ريما|Rima,Reema
رهف|Rahaf
رغد|Raghad,Raghd
روان|Rawan,Rowan
زينب|Zainab,Zaynab,Zeinab,Zineb
سعاد|Suad,Souad,Soad
سلمى/سلمي|Salma,Selma
سلوى/سلوي|Salwa
سمية/سميه|Sumaya,Somaya,Sumayyah,Soumaya,Sumaiya
سميرة|Samira,Sameera,Samirah
شهد|Shahad,Shahd
شيماء/شيما|Shaima,Shaimaa,Shaymaa,Chaima
عبير|Abeer,Abir
العنود|Alanoud,Al-Anoud,Alanood,Anoud
غادة/غاده|Ghada,Ghadah
لطيفة|Latifa,Lateefa,Latifah
مها|Maha
منى/مني|Mona,Muna,Mouna
منال|Manal
موضي|Moudi,Modhi,Mody,Moudhi
نجلاء|Najla,Najlaa,Nagla
نادية/ناديه|Nadia,Nadiyah,Nadya
هيفاء|Haifa,Hayfa,Haifaa
هنادي|Hanadi
هناء|Hana,Hanaa
وفاء|Wafa,Wafaa
ياسمين|Yasmin,Yasmeen,Yasmine,Yassmin
أسماء/اسماء|Asma,Asmaa
أمل/امل|Amal,Amel
أماني/اماني|Amani,Amany
إيمان/ايمان|Iman,Eman,Emaan
إلهام/الهام|Ilham,Elham
أميرة/اميره|Amira,Ameera,Amirah
آمنة/امنه|Amna,Amnah
أمينة/امينه|Amina,Ameena,Aminah
بدرية|Badriya,Badriah,Badria
بشرى/بشري|Bushra,Boushra,Boshra
جواهر|Jawaher,Jawahir,Gawaher
الجوهرة/الجوهره|Aljohara,Al-Jawhara,Aljawharah,Aljoharah
حصة/حصه|Hessa,Hissa,Hessah,Hussah
حنان|Hanan
حياة/حياه|Hayat
خديجة/خديجه|Khadija,Khadijah,Khadeeja
خلود|Khulood,Kholoud,Khuloud,Khouloud
دانة/دانا|Dana,Danah
دلال|Dalal
رقية/رقيه|Ruqayyah,Roqaya,Ruqaya,Rokaya
عالية/عاليه|Aliyah,Aliya,Alia,Alya
العتيبي|Alotaibi,Al-Otaibi,Al Otaibi,Otaibi,Alotaiby,Al-Utaybi,Aloteibi
القحطاني|Alqahtani,Al-Qahtani,Qahtani,Algahtani,Al Kahtani
الغامدي|Alghamdi,Al-Ghamdi,Ghamdi,Algamdi
الحربي|Alharbi,Al-Harbi,Harbi
الشهري|Alshehri,Al-Shehri,Shehri,Alshahri,Ash-Shehri
الزهراني|Alzahrani,Al-Zahrani,Zahrani,Az-Zahrani,Azzahrani
المطيري|Almutairi,Al-Mutairi,Mutairi,Almotairi,Al-Mutayri
الدوسري|Aldosari,Al-Dosari,Dosari,Aldossary,Al-Dossari,Aldawsari,Ad-Dawsari
الشمري|Alshammari,Al-Shammari,Shammari,Alshamri,Ash-Shammari
العنزي|Alanazi,Al-Anazi,Anazi,Alenezi,Al-Enezi,Al-Enazi,Anzi
السبيعي|Alsubaie,Al-Subaie,Subaie,Alsubaiei,Al-Subaiey,Alsubaei
الرشيدي|Alrashidi,Al-Rashidi,Rashidi,Alrasheedi,Ar-Rashidi
البقمي|Albaqami,Al-Baqami,Albogami,Al-Buqami,Bogami
الجهني|Aljohani,Al-Johani,Juhani,Aljuhani
المالكي|Almalki,Al-Malki,Malki,Almaliki
الخالدي|Alkhaldi,Al-Khaldi,Khaldi,Alkhalidi
العمري|Alamri,Al-Amri,Alomari,Al-Omari,Omari
الأحمدي/الاحمدي|Alahmadi,Al-Ahmadi,Ahmadi
الثبيتي|Althubaiti,Al-Thubaiti,Thubaiti,Althobaiti
القرني|Alqarni,Al-Qarni,Qarni,Algarni
البلوي|Albalawi,Al-Balawi,Balawi
عسيري|Asiri,Aseeri,Assiri,Aseri
السلمي|Alsulami,Al-Sulami,Sulami,Alsolami
الحازمي|Alhazmi,Al-Hazmi,Hazmi,Alhazimi
الهذلي|Alhuthali,Al-Hudhali,Alhothali,Hothali
اليامي|Alyami,Al-Yami,Yami
الشريف|Alsharif,Al-Sharif,Alshareef
السهلي|Alsahli,Al-Sahli,Sahli
العجمي|Alajmi,Al-Ajmi,Ajmi
الفيفي|Alfaifi,Al-Faifi,Faifi
الحارثي|Alharthi,Al-Harthi,Harthi
الزيد|Alzaid,Al-Zaid
السديري|Alsudairi,Al-Sudairi,Sudairi,Alsudairy
آل سعود/ال سعود|Al Saud,Al-Saud,AlSaud
الراجحي|Alrajhi,Al-Rajhi,Rajhi
الشيخ|Alshaikh,Al-Sheikh,Alsheikh,Alshaykh
العلي|Alali,Al-Ali,Al Ali
العيسى|Alissa,Al-Issa,Aleisa,Alessa
العمر|Alomar,Al-Omar
الخليفة|Alkhalifa,Al-Khalifa,Al Khalifah
الصالح|Alsaleh,Al-Saleh
الوليد|Alwaleed,Al-Waleed,Alwalid
الرياض|Riyadh,Al-Riyadh,Riyad,Al Riyadh
رامز|Ramez,Ramiz
شادي|Shadi,Shady,Chadi
فادي|Fadi,Fady
هادي|Hadi,Hady
مهدي|Mahdi,Mehdi,Mahdy
رمضان|Ramadan,Ramadhan,Ramzan
شعبان|Shaaban,Shaban,Chaabane
رجب|Rajab,Ragab
عرفات|Arafat,Arfat
عطية|Attia,Atiyah,Ateya,Atia
غانم|Ghanem,Ghanim
هلال|Hilal,Helal
وجدي|Wajdi,Wagdy,Wajdy
مجدي|Majdi,Magdy,Magdi
حمدي|Hamdi,Hamdy
رفعت|Refaat,Rifaat,Rifat
طلعت|Talaat,Talat
شوقي|Shawqi,Shawky,Shawki
لطفي|Lotfi,Lutfi,Lotfy
صبري|Sabri,Sabry
فتحي|Fathi,Fathy
كرم|Karam
ماهر|Maher,Mahir
ساهر|Saher,Sahir
باهر|Baher
طاهر|Taher,Tahir
زاهر|Zaher,Zahir
شهاب|Shehab,Shihab,Chehab
شعيب|Shuaib,Shoaib
زاهد|Zahid,Zahed
شاهد|Shahid,Shahed
عابد|Abed,Abid
ساجد|Sajid,Sajed
واصف|Wasif,Wasef
عارف|Aref,Arif
عاصم|Asem,Asim,Assem
عاطف|Atef,Atif
عايض|Ayed,Ayedh,Aayedh
مشبب|Mushabbab,Mushabab
مفرح|Mufreh,Mufareh,Mofareh
دخيل|Dakhil,Dakheel
هذال|Hathal,Hadhal
ملفي|Malfi
محسن|Mohsen,Muhsin,Mohsin
محيي الدين|Muhyiddin,Mohieddine,Mohyeldin
شمس الدين|Shamsuddin,Shams Eldin,Chamseddine
عز الدين|Izzeddin,Ezzeldin,Azzedine,Ezz Eldin
فخر الدين|Fakhruddin,Fakhreddine
حسام الدين|Hossam Eldin,Husamuddin,Houssam Eddine
خير الله|Khairallah,Khairullah
نصر الله|Nasrallah,Nasrullah
عطا الله|Atallah,Ataullah
عبدالجبار|Abduljabbar,Abdul Jabbar,Abdeljabbar
عبدالخالق|Abdulkhaliq,Abdelkhalek,Abdul Khaliq
عبدالرزاق|Abdulrazzaq,Abdul Razak,Abderrazak,Abdurrazzaq
عبدالرؤوف|Abdulraouf,Abdul Rauf,Abdelraouf
عبدالستار|Abdulsattar,Abdul Sattar,Abdelsattar
عبدالصمد|Abdulsamad,Abdul Samad,Abdessamad
عبدالغني|Abdulghani,Abdul Ghani,Abdelghani
عبدالفتاح|Abdulfattah,Abdel Fattah,Abdelfattah
عبدالواحد|Abdulwahid,Abdul Wahed,Abdelwahed
عبدالناصر|Abdulnasser,Abdel Nasser,Abdennasser
عبدالباسط|Abdulbasit,Abdul Basit,Abdelbasset
عبدالعليم|Abdulaleem,Abdul Aleem,Abdelalim
عبدالمنعم|Abdulmonem,Abdel Moneim,Abdelmonem
عبدالمطلب|Abdulmuttalib,Abdul Muttalib,Abdelmoteleb
جبريل|Jibril,Gibril,Jebril
يونس|Younis,Yunus,Younes
لقمان|Luqman,Lokman,Loqman
عمران|Imran,Emran,Omran
زبير|Zubair,Zubayr,Zoubeir
طلحة|Talha,Talhah
حذيفة|Hudhaifa,Huzaifa,Hothaifa
معاوية|Muawiya,Moawia
وضاح|Waddah,Wadah
فهمي|Fahmi,Fahmy
رشدي|Rushdi,Roshdy,Rushdy
زكي|Zaki,Zaky
علوان|Alwan
غالب|Ghaleb,Ghalib
جلال|Jalal,Galal
كامل|Kamel,Kamil
وهيب|Waheeb,Wahib
وحيد|Waheed,Wahid
مجاهد|Mujahid,Mojahed
مقرن|Muqrin,Muqren,Mogren
مشهور|Mashhour,Mashhoor
بهاء|Bahaa,Baha
رجاء|Rajaa,Raja,Ragaa
دعاء|Doaa,Duaa
آلاء|Alaa
إسراء|Israa,Esraa,Isra
ولاء|Walaa,Wala
نهى|Noha,Nuha
ضحى|Duha,Doha,Dhuha
رحمة|Rahma,Rahmah
نعمة|Nema,Nemah,Neama
فرح|Farah
مرح|Marah
مروة|Marwa,Marwah
صفاء|Safaa,Safa
صفية|Safia,Safiya,Safiyyah
رضوى|Radwa,Radhwa
ندى|Nada
نهلة|Nahla,Nahlah
شروق|Shorouq,Shorok,Shurooq
بسمة|Basma,Basmah,Bassma
نسرين|Nisreen,Nesrin,Nesreen
سوسن|Sawsan,Sausan
ميساء|Maysaa,Maysa,Mayssa
لجين|Lujain,Lujayn,Loujain
جود|Joud,Jood
ليان|Layan
تالا|Tala
لولوة|Lulwah,Lolwah,Lulua
مشاعل|Mashael,Mashail,Masha'el
البندري|Albandari,Al-Bandari,Albandary
شيخة|Sheikha,Shaikha,Shaykha
وضحى|Wadha,Wadhha
مزنة|Muzna,Moznah
أروى|Arwa
أفنان|Afnan
بيان|Bayan
وجدان|Wejdan,Wijdan
رزان|Razan
غدير|Ghadeer,Ghadir
الزبيدي|Alzubaidi,Al-Zubaidi,Alzobaidi
الصاعدي|Alsaedi,Al-Saedi,Alsaadi
البيشي|Albishi,Al-Bishi,Albeshi
الشهراني|Alshahrani,Al-Shahrani,Shahrani
الأسمري|Alasmari,Al-Asmari,Alasmary
الأسلمي|Alaslami,Al-Aslami
الجعيد|Aljuaid,Al-Juaid,Aljuaeed
السفياني|Alsufyani,Al-Sufyani,Alsofyani
الصبحي|Alsubhi,Al-Subhi,Alsobhi
الجابري|Aljabri,Al-Jabri,Aljaberi
العوفي|Alawfi,Al-Oufi,Alaufi
الرويلي|Alruwaili,Al-Ruwaili,Alrowaili
الشراري|Alsharari,Al-Sharari
الخثعمي|Alkhathami,Al-Khathami,Alkhathaami
الكثيري|Alkathiri,Al-Kathiri,Alkatheri
باوزير|Bawazir,Ba Wazir,Bawazeer
باعشن|Baeshen,Baashen
بن لادن|Bin Laden,Bin Ladin
الفوزان|Alfawzan,Al-Fozan,Alfozan
التميمي|Altamimi,Al-Tamimi,Tamimi
الهاجري|Alhajri,Al-Hajri,Alhajeri
الدوسي|Aldossi,Al-Dosi
النعيمي|Alnuaimi,Al-Nuaimi,Alnaimi
الكعبي|Alkaabi,Al-Kaabi
المنصوري|Almansoori,Al-Mansouri,Almansouri
الشمراني|Alshamrani,Al-Shamrani
الجدعاني|Aljadani,Al-Jadaani,Aljedaani
مكة|Makkah,Mecca,Makka
المدينة|Madinah,Medina,Al Madinah
جدة|Jeddah,Jidda,Jedda
الدمام|Dammam,Al Dammam
الخبر|Khobar,Al Khobar,Alkhobar
الطائف|Taif,Al Taif
تبوك|Tabuk,Tabouk
أبها|Abha
حائل|Hail,Ha'il
نجران|Najran,Nejran
القصيم|Qassim,Al Qassim,Gassim
بريدة|Buraidah,Buraydah
عنيزة|Unaizah,Onaizah
الأحساء|Al Ahsa,Alahsa,Al Hasa
الجبيل|Jubail,Al Jubail
القطيف|Qatif,Al Qatif
الهفوف|Hofuf,Al Hofuf,Hufuf
ينبع|Yanbu
جازان|Jazan,Jizan
الباحة|Al Baha,Albaha
سكاكا|Sakaka
عرعر|Arar
`);

/**
 * Names, companies and products that are not in the list: only the rules find them. Written before
 * the rules were run on them, and the rules were not changed for them, so what they find here is
 * what they find of a name nobody thought of.
 */
export const UNLISTED = read(`
الزغيبي|Alzughaibi,Al-Zoghaibi
المحيسن|Almuhaisen,Al-Mohaisen
الغنيم|Alghunaim,Al-Ghonaim
الشمسان|Alshamsan
العريني|Alorainy,Al-Oraini
المشيقح|Almushaiqih
الربيعان|Alrubaian
السنيدي|Alsunaidi,Al-Sonaidi
المطرودي|Almatroudi,Almatrodi
الهويمل|Alhuwaimel
الدبيان|Aldubayan,Aldubaian
السحيباني|Alsuhaibani,Al-Suhaibani
التركستاني|Alturkistani
الصاوي|Alsawi,Elsawy
الزيات|Alzayat,Elzayat
الشناوي|Alshennawy,Elshenawy
الطنطاوي|Tantawi,Eltantawy
البنداري|Elbendary,Albendary
الدسوقي|Eldesouky,Aldasouqi
منيب|Munib,Muneeb
شاهر|Shaher
طراد|Trad,Tarrad
فرات|Furat
قحطان|Qahtan
كليب|Kulaib
لطيف|Latif
نمر|Nimr
هيكل|Haikal
واثق|Wathiq
سلافة|Sulafa
ربى|Ruba
سجى|Saja
شيرين|Shireen,Shirin
صبا|Saba
طيف|Taif
عبق|Abaq
كنزي|Kenzi
لارا|Lara
ماريا|Maria
نرجس|Narjis,Nargis
يمنى|Yumna
سارية|Sariya
غزل|Ghazal
مودة|Mawada,Mawaddah
تسنيم|Tasneem
تقى|Tuqa
سيرين|Sireen
سلوان|Salwan
أكمل|Akmal
جهيمان|Juhaiman
عكرمة|Ikrima
القعقاع|Alqaqaa
النعمان|Alnuman
الخنساء|Alkhansa
بلقيس|Bilqis,Balqees
آسيا|Asia,Asiya
دريد|Duraid
أرامكو|Aramco
سابك|Sabic
المراعي|Almarai
موبايلي|Mobily
تويوتا|Toyota
سامسونج|Samsung
نيسان|Nissan
هيونداي|Hyundai
كامري|Camry
ستاربكس|Starbucks
ايفون|iPhone
كوكاكولا|Cocacola
باناسونيك|Panasonic
فورد|Ford
جرير|Jarir
نون|Noon
الدانوب|Aldanube
بنده|Panda
الشايع|Alshaya
`);
