---
title: المساعد الذكي
description: مساعد يسأله الشخص بلغته، يقرأ من واجهة التطبيق بصلاحياته، ولا يغيّر شيئاً إلا بموافقته.
---

المشروع المُنشأ مع المساعد (ميزة `assistant`: مفعّلة افتراضياً، أو تضيفها لاحقاً بـ `pnpm rawasi add
assistant`) فيه صفحة «المساعد». يكتب فيها الشخص سؤاله أو ما يريد فعله بلغته، مثل «كم فاتورة لم تُدفع هذا
الشهر؟» أو «أضف دور الدعم بصلاحية عرض الحسابات».

## كيف يعمل

- **أدواته هي مسارات واجهتك:** كل مسار يعلن صلاحيته (`@RequirePermissions`) يصير أداة، يُقرأ من وثيقة
  OpenAPI عند التشغيل (`@rawasi/mcp`). ويرى المساعد منها فقط ما يملك الشخص صلاحيته.
- **ينادي الواجهة باسم الشخص:** عبر HTTP، بتوكن الشخص والمنشأة التي يعمل فيها. فكل حارس وتحقق وسطر في سجل
  النشاطات يعمل كما لو نادى الشخص نفسه.
- **القراءة فورية، والتغيير بموافقة:** إذا أراد المساعد تغيير شيء، لا ينفّذه. يظهر للشخص ما سيُنادى
  ومدخلاته بالضبط، مع زرّي «نعم، نفّذ» و«لا». ولا يُقترح إلا تغيير واحد في كل جواب.
- **لكل شخص محادثاته:** داخل المنشأة التي يعمل فيها، ويحذفها متى شاء.
- **رصيد شهري لكل منشأة:** `AI_MONTHLY_TOKENS` (مليونا token افتراضياً، و0 بلا حد). بعده يرد
  `ASSISTANT_BUDGET_EXCEEDED`.

## التكلفة

كل سؤال يرسل إلى النموذج الأدوات المتاحة للشخص ووصفها، مع المحادثة حتى الآن. مع Claude يُخزَّن هذا الجزء
الثابت مؤقتاً (prompt caching)، فيُقرأ في الدورة التالية بعُشر السعر. ويُحسب في رصيد المنشأة الشهري بعُشره
كذلك. ولا يحتاج ذلك ضبطاً.

## التفعيل

```bash
# apps/api/.env
AI_PROVIDER=anthropic
AI_API_KEY=sk-ant-…
AI_MODEL=claude-opus-5-5
```

أو أي واجهة متوافقة مع OpenAI (OpenAI وGemini وDeepSeek وOpenRouter وOllama محلي):

```bash
AI_PROVIDER=openai
AI_API_KEY=…
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-…
```

بدون `AI_PROVIDER` تقول الصفحة إن المساعد غير مفعّل (`ASSISTANT_DISABLED`). ومن يستعمله يحتاج صلاحية
`assistant:use`، وهي للأشخاص فقط لا لمفاتيح الواجهة. المالك يعطيها لأدوار منشأته.

## مسار جديد، أداة جديدة

أي وحدة تولّدها بـ `make:module` تصير أدواتها متاحة للمساعد مباشرة. اكتب لكل مسار ملخصاً واضحاً في
`@ApiOperation`، لأن النموذج يختار الأداة منه. ولإخفاء مسار عن المساعد أضفه إلى `EXCLUDED` في
`modules/assistant/assistant-tools.ts`.

## المسارات

```text
GET    /api/v1/assistant                               هل هو مفعّل، ورصيد الشهر
GET    /api/v1/assistant/conversations                 محادثاتي
POST   /api/v1/assistant/conversations                 { text }: سؤال في محادثة جديدة
POST   /api/v1/assistant/conversations/:id/messages    { text }: سؤال في محادثة
POST   /api/v1/assistant/conversations/:id/confirm     { id }: نفّذ التغيير المقترح
POST   /api/v1/assistant/conversations/:id/dismiss     لا تنفّذه
DELETE /api/v1/assistant/conversations/:id
```
