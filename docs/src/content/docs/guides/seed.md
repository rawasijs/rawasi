---
title: بيانات عربية جاهزة
description: الدول والمناطق والمحافظات والمدن في قاعدة بياناتك، وبيانات تجريبية بأسماء عربية لكل وحدة تكتبها.
---

المشروع الجديد يأتي بنوعين من البيانات، كلاهما من
[`@rawasi/seed`](https://github.com/rawasijs/rawasi/tree/main/packages/seed):

- **بيانات حقيقية يحتاجها كل عنوان:** دول العالم بجنسياتها ومفاتيح اتصالها، ومناطق المملكة ومحافظاتها
  ومدنها، بالعربي والإنجليزي.
- **بيانات تجريبية للتطوير:** أشخاص وشركات وعناوين ومواعيد ونصوص تشبه الحقيقية وليست لأحد، لترى
  شاشاتك ممتلئة قبل أول عميل.

```bash
pnpm db:setup    # الجداول، والدول والمدن، وأول مدير
pnpm db:demo     # البيانات التجريبية: متى أردت، وفي التطوير فقط
```

## الدول والمدن

ميزة `places` (مفعّلة افتراضياً، أو تضيفها لاحقاً بـ `pnpm rawasi add places`) تعطيك أربعة جداول
يملؤها `pnpm db:seed`:

| الجدول         | ما فيه                                                            | العدد |
| -------------- | ----------------------------------------------------------------- | ----- |
| `countries`    | دول العالم وأقاليمه (ISO 3166-1): الاسم، والجنسية، ومفتاح الاتصال | 249   |
| `regions`      | مناطق المملكة                                                     | 13    |
| `governorates` | المحافظات (141)، ومعها المدن التي هي مقار إمارات المناطق (13)     | 154   |
| `cities`       | المدن والبلدات: المنطقة، والمحافظة، والموقع على الخريطة           | 331   |

لكل سجل رمز (`code`) ثابت. فتكرار `pnpm db:seed` آمن: يضيف الناقص، ويصحّح ما صحّحته نسخة أحدث من
الحزمة، ولا يمس ما أضفته أنت برمز من عندك.

### اربط وحدتك بمدينة

```bash
cd apps/api
pnpm rawasi make:module branches --fields "name:string cityId:ref:cities street:string openedOn:date" --label-ar "الفروع"
```

ومثلها `ref:regions` و`ref:governorates` و`ref:countries` (والجنسية: `nationalityId:ref:countries`).
والنموذج الذي يكتبه `make:page` فيه منتقٍ يبحث بالعربي والإنجليزي: «جده» تجد «جدة»، و«jeddah» كذلك.

والمسارات مفتوحة لكل من سجّل دخوله، بلا صلاحية:

```text
GET /api/v1/cities/lookup?regionId=…&governorateId=…&search=…
GET /api/v1/governorates/lookup?regionId=…
GET /api/v1/regions/lookup
GET /api/v1/countries/lookup?search=…
```

والدولة تُوجد باسمها أو بجنسيتها: «كويتي» تجد «الكويت».

وفي الويب والجوال: `api.places.cities({ regionId, search })`.

### زِد عليها أو أنقص منها

القوائم الأربع في أول `apps/api/prisma/places.ts`. لا تحتاج إلا دول الخليج؟ صفِّها قبل أول
`pnpm db:setup`:

```ts
const GULF = ['SA', 'AE', 'KW', 'BH', 'QA', 'OM'];

export const PLACES = {
  countries: COUNTRIES.filter((country) => GULF.includes(country.code)),
  regions: SAUDI_REGIONS,
  governorates: SAUDI_GOVERNORATES,
  cities: SAUDI_CITIES,
};
```

وتنقصك بلدة؟ أضفها إلى `cities` برمز من عندك.

:::note[من أين جاءت القائمة]
المحافظات وبلداتها كما في قوائم [سعوديبيديا](https://saudipedia.com) في ديسمبر 2026، وغيرها قد يعدّها
بطريقة أخرى. وجدت خطأً أو نقصاً؟ [أخبرنا](https://github.com/rawasijs/rawasi/issues).
:::

## البيانات التجريبية

`pnpm db:demo` يضيف إلى قاعدة التطوير ما تحتاجه ميزات مشروعك:

- **الحسابات:** 21 شخصاً في فريق التطبيق، بثلاثة أدوار.
- **المنشآت:** 14 عضواً في منشأتك مع فرقهم وثلاث دعوات، وثمانية عملاء لكل منهم أعضاؤه وفرقه،
  أحدهم موقوف.
- **الموقع:** عشر مقالات، منها المنشور والمجدول والمسودة، و12 رسالة من الزوار.
- **وحداتك:** 25 سجلاً لكل وحدة كتبها `make:module`، في كل منشأة ليس فيها منها شيء. وثمانية فقط لما
  لا يتكرر اسمه: الفروع والأقسام والتصنيفات.

ويطبع بريد واحد من كل نوع لتدخل به. كلمة مرور الجميع هي `ADMIN_PASSWORD` في `apps/api/.env`:

```text
dalal.alahmadi@example.com     مشرف التشغيل
budoor.alhuthali@example.com   الدعم الفني
ghazi.almalki@example.com      محرر المحتوى
omar.alhuthali@example.com     العضو، منشأتي
joud.alfaifi@example.com       المالك، شركة غيمة الخزامى للخدمات الزراعية
```

- **لا تتكرر:** شغّله بعد كل وحدة أو ميزة تضيفها: يضيف سجلاتها، ولا يكرر ما هو موجود.
- **نفسها كل مرة:** الأسماء والأرقام نفسها على جهازك وجهاز زميلك، والتواريخ تُحسب من يوم تشغيله.
- **ليست للإنتاج:** يرفض أن يعمل مع `NODE_ENV=production`.
- **ليست لأحد:** البريد على `example.com` فلا تصله رسالة، والآيبان لبنك غير موجود، والهوية والسجل
  التجاري صحيحا الشكل فقط.

### سجلات وحدتك

`make:module` يكتب مع كل وحدة ملفها في `prisma/demo/modules`، ويختار قيمة كل حقل من اسمه ونوعه.
هذا ما كتبه للفروع في المثال أعلاه:

```ts
data: faker
  .distinct(8, () => places.city(faker))
  .map((city, i) => {
    const address = faker.address(city);
    return {
      organizationId,
      name: `فرع ${city.name}`,
      cityId: city.id,
      street: address.street,
      openedOn: new Date(`${faker.date(today, -120, -16)}T00:00:00.000Z`),
      createdAt: faker.instant(now, i - 8, i - 7),
    };
  }),
```

| الحقول                                         | ما تأخذه                                           |
| ---------------------------------------------- | -------------------------------------------------- |
| `name` و`phone` و`email` في `customers`        | شخص واحد: بريده من اسمه                            |
| `name` و`crNumber` و`vatNumber` في `suppliers` | شركة واحدة                                         |
| `cityId` و`regionId` و`district` و`address`    | مكان واحد: المدينة في منطقتها، والعنوان فيها       |
| `startsAt` و`endsAt`                           | موعد حول اليوم في ساعات الدوام، ونهايته بعد بدايته |
| `price` و`salary` و`rent`                      | مبلغ معقول لما يُسمّى به                             |
| `birthDate` و`paidAt` و`dueDate`               | تاريخ قديم، وماضٍ قريب، وحول اليوم                  |
| `title` و`notes` و`description`                | نص عربي قصير                                       |

والحقل الذي لا يدل اسمه على شيء يأخذ قيمة عامة من نوعه. **الملف ملكك:** غيّره ليعرض ما سيراه عملاؤك.

## في كودك أنت

الحزمة تعمل في أي مشروع، ومع أي قاعدة بيانات:

```ts
import { ArabicFaker, SAUDI_CITIES } from '@rawasi/seed';

const faker = new ArabicFaker('customers');

faker.person(); // { name: 'رزان عبدالملك الجابري', email: 'razan.aljabri@example.com', mobile: '+966525769645', … }
faker.company(); // { name: 'مؤسسة نخيل الصحراء لقطع الغيار', crNumber: '9382824161', … }
faker.address(); // { street: 'شارع ابن خلدون', district: 'حي الملك فهد', city: 'ثار', postalCode: '64243', … }

SAUDI_CITIES.filter((city) => city.region === 'SA-02'); // مدن منطقة مكة المكرمة
```

وبقيتها (أسماء الوظائف والأقسام والمنتجات، والهوية والآيبان، والمبالغ والتواريخ) في
[صفحة الحزمة](https://github.com/rawasijs/rawasi/tree/main/packages/seed).

## في مشروع أُنشئ من قبل

إصدار مشروعك من `pnpm rawasi add` لا يعرف ميزة أحدث منه. فأضف الدول والمدن بالإصدار الأخير، بعد أن
تحفظ تغييراتك في git:

```bash
npx create-rawasi@latest add places
pnpm db:setup
```

وحدّث الحزم ليعرف `make:module` المدن والسجلات التجريبية:

```bash
pnpm up -r --latest "@rawasi/*"
```

والبيانات التجريبية تنسخها من مشروع جديد بميزات مشروعك نفسها: مجلد `apps/api/prisma/demo`، وسكربت
`db:demo` في ملفَي `package.json` (في الجذر وفي `apps/api`).
