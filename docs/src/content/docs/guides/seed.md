---
title: بيانات عربية جاهزة
description: الدول والمناطق والمحافظات والمدن في قاعدة بياناتك، وبيانات تجريبية بأسماء عربية لكل وحدة تكتبها ولاختباراتها.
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

| الجدول         | ما فيه                                                                  | العدد |
| -------------- | ----------------------------------------------------------------------- | ----- |
| `countries`    | دول العالم وأقاليمه (ISO 3166-1): الاسم والجنسية بلغتين، ومفتاح الاتصال | 249   |
| `regions`      | مناطق المملكة                                                           | 13    |
| `governorates` | المحافظات (141)، ومعها المدن التي هي مقار إمارات المناطق (13)           | 154   |
| `cities`       | المدن والبلدات: المنطقة، والمحافظة، والموقع على الخريطة                 | 331   |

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

- **الحسابات:** 26 شخصاً في فريق التطبيق، بأربعة أدوار.
- **المنشآت:** 14 عضواً في منشأتك مع فرقهم وثلاث دعوات، وثمانية عملاء لكل منهم أعضاؤه وفرقه،
  أحدهم موقوف.
- **الموقع:** عشر مقالات، منها المنشور والمجدول والمسودة، و12 رسالة من الزوار.
- **المتابعات:** كل رسالة قُرئت مُسندة إلى شخص، ومعها موعدها وملاحظاته: ما تأخر، وما هو اليوم، وما تم.
- **وحداتك:** 25 سجلاً لكل وحدة كتبها `make:module`، في كل منشأة ليس فيها منها شيء. وثمانية فقط لما
  لا يتكرر اسمه: الفروع والأقسام والتصنيفات.

ويطبع بريد واحد من كل نوع لتدخل به. كلمة مرور الجميع هي `ADMIN_PASSWORD` في `apps/api/.env`:

```text
dalal.alomar@example.com            مشرف التشغيل
fahad.alqarni@example.com           الدعم الفني
abdulrahman.alibrahim@example.com   محرر المحتوى
hussain.alajmi@example.com          خدمة العملاء
omar.alshehri@example.com           العضو، منشأتي
raghad.alajmi@example.com           المالك، مؤسسة ركن الربيع للخدمات الطبية
```

- **لا تتكرر:** شغّله بعد كل وحدة أو ميزة تضيفها: يضيف سجلاتها، ولا يكرر ما هو موجود.
- **نفسها كل مرة:** الأسماء والأرقام نفسها على جهازك وجهاز زميلك، والتواريخ تُحسب من يوم تشغيله.
- **ليست للإنتاج:** يرفض أن يعمل مع `NODE_ENV=production`.
- **ليست لأحد:** البريد على `example.com` فلا تصله رسالة، والجوال يبدأ بـ 052 ولا مشغّل له، والآيبان
  لبنك غير موجود، والهوية والسجل التجاري صحيحا الشكل فقط.

### سجلات وحدتك

`make:module` يكتب مع كل وحدة ملفها في `prisma/demo/modules`، وفيه مصنعها (factory): كيف يبدو السجل
الواحد منها، وقيمة كل حقل مختارة من اسمه ونوعه. هذا ما كتبه للفروع في المثال أعلاه:

```ts
export const branchFactory = ({ today, places }: Pick<Demo, 'today' | 'places'>) =>
  defineFactory('branches', (faker) => {
    const city = places.city(faker);
    return {
      name: `فرع ${city.name}`,
      cityId: city.id,
      street: faker.address(city).street,
      openedOn: new Date(`${faker.date(today, -120, -16)}T00:00:00.000Z`),
    };
  });
```

وتحته ما يضيف منها إلى كل منشأة. وقيم السجل الواحد يوافق بعضها بعضاً:

| الحقول                                                       | ما تأخذه                                               |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| `name` و`phone` و`email` في `customers`                      | شخص واحد: بريده من اسمه                                |
| `name` و`crNumber` و`vatNumber` في `suppliers`               | شركة واحدة                                             |
| `nameAr` و`nameEn`، و`descriptionAr` و`descriptionEn`        | الاسم نفسه والوصف نفسه بالعربي والإنجليزي              |
| `cityId` و`regionId` و`district` و`address`                  | مكان واحد: المدينة في منطقتها، والعنوان فيها           |
| `quantity` و`unitPrice` و`discount` و`vat` و`total`          | مجموع صحيح: السعر في الكمية ناقص الخصم، والضريبة داخله |
| `basicSalary` و`housingAllowance` و`deductions` و`netSalary` | الصافي ما استُحق ناقص ما حُسم                            |
| `capacity` و`bookedSeats` و`availableSeats`                  | المحجوز لا يزيد على السعة، والباقي بقيتها              |
| `startsAt` و`endsAt`                                         | موعد حول اليوم في ساعات الدوام، ونهايته بعد بدايته     |
| `paidAt` و`shippedAt` و`deliveredAt`                         | واحد بعد الآخر: ما لم يُدفع لم يُشحن                     |
| `price` و`salary` و`rent`                                    | مبلغ معقول لما يُسمّى به                                 |
| `birthDate` و`dueDate`                                       | تاريخ قديم، وحول اليوم                                 |
| `title` و`notes` و`description`                              | نص عربي قصير                                           |

والحقل الذي لا يدل اسمه على شيء يأخذ قيمة عامة من نوعه. **الملف ملكك:** غيّره ليعرض ما سيراه عملاؤك.

### في اختباراتك

المصنع نفسه يعطي اختباراتك سجلاتها، فلا تكتب في الاختبار إلا ما يخصّه:

```ts
import { customerFactory } from '../../prisma/demo/modules/customers';

const customers = customerFactory();

await prisma.customer.createMany({ data: customers.many(30, { organizationId }) });
await prisma.customer.create({ data: customers.make({ organizationId, isActive: false }) });
```

### لجدول عندك من قبل

جدول كتبته أنت، لا `make:module`؟ هذا يقرؤه من `prisma/schema.prisma`، فيكتب مصنعه ويضيف سجلاته إلى
`pnpm db:demo`:

```bash
cd apps/api
pnpm rawasi make:factory lease_items
```

والعمود الذي يقبل الفراغ ولا يدل اسمه على شيء يبقى فارغاً، ويخبرك الأمر به لتكتب قيمته.

## في كودك أنت

الحزمة تعمل في أي مشروع، ومع أي قاعدة بيانات:

```ts
import { ArabicFaker, SAUDI_CITIES } from '@rawasi/seed';

const faker = new ArabicFaker('customers');

faker.person(); // { name: 'رزان عبدالملك الصاعدي', email: 'razan.alsaedi@example.com', mobile: '+966527696459', … }
faker.company(); // { name: 'مؤسسة نخيل الجنوب للأغذية', crNumber: '9828241610', … }
faker.address(); // { street: 'شارع عائشة أم المؤمنين', district: 'حي النزهة', city: 'الطائف', postalCode: '27101', … }

SAUDI_CITIES.filter((city) => city.region === 'SA-02'); // مدن منطقة مكة المكرمة
```

ولكل اسم إنجليزيته بجانبه (`person.nameEn` و`product.nameEn` و`city.nameEn`). وللكلمات والنصوص
`englishOf`: `englishOf(faker.department())`.

والمصنع تكتبه مرة، وتأخذ منه بياناتك التجريبية واختباراتك، مع Prisma أو TypeORM أو بلا قاعدة بيانات:

```ts
import { defineFactory } from '@rawasi/seed';

export const customers = defineFactory('customers', (faker) => {
  const person = faker.person();
  return { name: person.name, email: person.email, phone: person.mobile, isActive: true };
});

customers.many(25, { organizationId }); // خمسة وعشرون عميلاً في منشأة واحدة
customers.make({ isActive: false }); // واحد موقوف
customers.distinct(8, 'name'); // ثمانية لا يتكرر فيها اسم
```

وفي [صفحة الحزمة](https://github.com/rawasijs/rawasi/tree/main/packages/seed) بقية ما تعطيه: الوظائف
والمؤهلات، والمنتجات والخدمات والأطباق والدورات، والعقارات والمركبات ولوحاتها، والهوية والسجل التجاري
والآيبان والباركود، والأسئلة والتقييمات والرسائل، والصور والملفات، والمبالغ والتواريخ.

## في مشروع أُنشئ من قبل

إصدار مشروعك من `pnpm rawasi add` لا يعرف ميزة أحدث منه. فأضف الدول والمدن بالإصدار الأخير، بعد أن
تحفظ تغييراتك في git:

```bash
npx create-rawasi@latest add places
pnpm db:setup
```

وحدّث الحزم ليعرف `make:module` المدن والسجلات التجريبية ومصانعها:

```bash
pnpm up -r --latest "@rawasi/*"
```

والبيانات التجريبية تنسخها من مشروع جديد بميزات مشروعك نفسها: مجلد `apps/api/prisma/demo`، وسكربت
`db:demo` في ملفَي `package.json` (في الجذر وفي `apps/api`).
