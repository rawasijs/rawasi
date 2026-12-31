import type { NotificationTemplate } from '@rawasi/notify';

/** Every message the app sends, in Arabic and English (`{{name}}` placeholders). */
export const TEMPLATES = {
  // rawasi:feature accounts
  integrationTest: {
    key: 'integrations.test',
    email: {
      subject: { ar: 'تجربة البريد من {{app}}', en: 'A test email from {{app}}' },
      body: {
        ar: 'وصلتك هذه الرسالة لأنك جرّبت البريد من لوحة التحكم.\n\nما دمت تقرؤها فالبريد يعمل: ستصل رسائل النظام إلى أصحابها.',
        en: 'You got this message because you tried email from the admin.\n\nSince you are reading it, email works: the app’s messages will reach people.',
      },
    },
    sms: {
      body: {
        ar: 'تجربة الرسائل من {{app}}: الإرسال يعمل.',
        en: 'A test message from {{app}}: SMS works.',
      },
    },
  },
  problemFound: {
    key: 'problems.found',
    email: {
      subject: { ar: 'عطل في {{app}}: {{what}}', en: 'A problem in {{app}}: {{what}}' },
      body: {
        ar: 'حدث عطل في {{app}}.\n\nالعطل: {{what}}\nالمكان: {{where}}\n\nالتفاصيل:\n{{link}}\n\nلا تصلك رسالة أخرى عنه إلا إذا عاد بعد أن تعلّمه محلولًا.',
        en: 'Something broke in {{app}}.\n\nWhat: {{what}}\nWhere: {{where}}\n\nThe details:\n{{link}}\n\nYou get no other message about it, unless it comes back after you mark it resolved.',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'عطل: {{what}}', en: 'A problem: {{what}}' },
      body: { ar: '{{where}}', en: '{{where}}' },
      link: '/platform/problems{{page}}',
    },
    // rawasi:end notifications
  },
  problemsFound: {
    key: 'problems.many',
    email: {
      subject: { ar: '{{count}} أعطال في {{app}}', en: '{{count}} problems in {{app}}' },
      body: {
        ar: 'أعطال جديدة في {{app}}: {{count}}\n\nآخرها: {{what}}\nالمكان: {{where}}\n\nكلها هنا:\n{{link}}',
        en: 'New problems in {{app}}: {{count}}\n\nThe last: {{what}}\nWhere: {{where}}\n\nAll of them:\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: '{{count}} أعطال جديدة', en: '{{count}} new problems' },
      body: { ar: '{{what}}', en: '{{what}}' },
      link: '/platform/problems',
    },
    // rawasi:end notifications
  },
  resetCode: {
    key: 'auth.reset-code',
    email: {
      subject: { ar: 'رمز استعادة كلمة المرور', en: 'Your password reset code' },
      body: {
        ar: 'رمز استعادة كلمة المرور: {{code}}\n\nيعمل مرة واحدة، ولدقائق قليلة. إن لم تطلبه فتجاهل هذه الرسالة: كلمة مرورك لم تتغير.',
        en: 'Your password reset code: {{code}}\n\nIt works once, for a few minutes. If you did not ask for it, ignore this email: your password has not changed.',
      },
    },
    sms: {
      body: {
        ar: 'رمز استعادة كلمة المرور: {{code}}. لا تعطه لأحد.',
        en: 'Password reset code: {{code}}. Do not share it.',
      },
    },
  },
  // rawasi:end accounts
  // rawasi:feature organizations
  invitation: {
    key: 'users.invitation',
    email: {
      subject: {
        ar: 'دعوة للانضمام إلى {{organization}}',
        en: 'Your invitation to join {{organization}}',
      },
      body: {
        ar: 'دعاك {{inviter}} للانضمام إلى {{organization}} في {{app}}.\n\nافتح هذا الرابط لتنضم (ومن لا حساب له يكتب اسمه ويختار كلمة مروره):\n{{link}}\n\nيعمل الرابط مرة واحدة، حتى {{expires}}. إن لم تكن تنتظر هذه الدعوة فتجاهلها.',
        en: '{{inviter}} invited you to join {{organization}} on {{app}}.\n\nOpen this link to join (without an account yet, you enter your name and choose a password):\n{{link}}\n\nThe link works once, until {{expires}}. If you were not expecting this invitation, ignore it.',
      },
    },
  },
  // rawasi:end organizations
  // rawasi:feature billing
  invoiceDue: {
    key: 'billing.invoice-due',
    email: {
      subject: {
        ar: 'فاتورة اشتراك {{organization}} بانتظار الدفع',
        en: 'The {{organization}} subscription invoice is due',
      },
      body: {
        ar: 'فاتورة اشتراك {{organization}} في {{app}} بمبلغ {{amount}} لم تُدفع بعد.\n\nادفعها من صفحة الاشتراك:\n{{link}}\n\nيبقى الاشتراك يعمل أيامًا قليلة قبل أن يتوقف.',
        en: 'The {{organization}} subscription invoice on {{app}}, {{amount}}, is not paid yet.\n\nPay it on the subscription page:\n{{link}}\n\nThe subscription keeps working for a few days before it stops.',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: {
        ar: 'فاتورة اشتراك {{organization}} بانتظار الدفع',
        en: 'The {{organization}} subscription invoice is due',
      },
      body: { ar: 'المبلغ {{amount}}.', en: 'It comes to {{amount}}.' },
      link: '/subscription',
    },
    // rawasi:end notifications
  },
  // rawasi:end billing
  // rawasi:feature cms
  cmsMessage: {
    key: 'cms.message',
    email: {
      subject: {
        ar: 'رسالة جديدة من الموقع: {{subject}}',
        en: 'New message from the site: {{subject}}',
      },
      body: {
        ar: 'وصلت رسالة من الموقع.\n\nالصفحة: {{page}}\nالاسم: {{name}}\nالبريد: {{email}}\nالجوال: {{mobile}}\n\n{{body}}\n\nالرسالة في لوحة التحكم:\n{{link}}',
        en: 'A message came in from the site.\n\nPage: {{page}}\nName: {{name}}\nEmail: {{email}}\nMobile: {{mobile}}\n\n{{body}}\n\nThe message in the admin:\n{{link}}',
      },
    },
  },
  // rawasi:end cms
  // rawasi:feature invoicing
  taxInvoice: {
    key: 'invoicing.invoice',
    email: {
      subject: {
        ar: '{{document}} {{number}} من {{seller}}',
        en: '{{documentEn}} {{number}} from {{seller}}',
      },
      body: {
        ar: '{{document}} رقم {{number}} من {{seller}}، بمبلغ {{amount}} شامل ضريبة القيمة المضافة.{{attached}}',
        en: '{{documentEn}} {{number}} from {{seller}}, {{amount}} including VAT.{{attachedEn}}',
      },
    },
  },
  zatcaRejected: {
    key: 'invoicing.zatca-rejected',
    email: {
      subject: {
        ar: 'رفضت زاتكا الفاتورة {{number}}',
        en: 'ZATCA rejected invoice {{number}}',
      },
      body: {
        ar: 'رفضت زاتكا الفاتورة {{number}} التي أصدرتها في {{app}}: {{reason}}\n\nالفاتورة الصادرة لا تتغير: صحّح البيانات وأصدر إشعار دائن عليها ثم فاتورة جديدة.\n{{link}}',
        en: 'ZATCA rejected invoice {{number}}, which you issued on {{app}}: {{reason}}\n\nAn issued invoice never changes: fix the data, then issue a credit note on it and a new invoice.\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'رفضت زاتكا الفاتورة {{number}}', en: 'ZATCA rejected invoice {{number}}' },
      body: { ar: '{{reason}}', en: '{{reason}}' },
      link: '/invoicing/{{invoiceId}}',
    },
    // rawasi:end notifications
  },
  // rawasi:end invoicing
  // rawasi:feature payment-links
  paymentLink: {
    key: 'payment-links.link',
    email: {
      subject: { ar: '{{seller}} تطلب منك {{amount}}', en: '{{seller}} asks you for {{amount}}' },
      body: {
        ar: 'مرحبًا {{name}}،\n\n{{seller}} تطلب منك {{amount}} مقابل: {{description}}\n\nادفعها من هذا الرابط:\n{{link}}\n\nالرقم المرجعي: {{reference}}',
        en: 'Hello {{name}},\n\n{{seller}} asks you for {{amount}} for: {{description}}\n\nPay it from this link:\n{{link}}\n\nReference: {{reference}}',
      },
    },
    sms: {
      body: {
        ar: '{{seller}}: ادفع {{amount}} من هذا الرابط {{link}}',
        en: '{{seller}}: pay {{amount}} from this link {{link}}',
      },
    },
  },
  paymentReceipt: {
    key: 'payment-links.receipt',
    email: {
      subject: { ar: 'استلمنا دفعتك: {{amount}}', en: 'We received your payment: {{amount}}' },
      body: {
        ar: 'مرحبًا {{name}}،\n\nاستلمت {{seller}} منك {{amount}} مقابل: {{description}}\nالتاريخ: {{paidAt}}\nالرقم المرجعي: {{reference}}\n\nالإيصال:\n{{link}}',
        en: 'Hello {{name}},\n\n{{seller}} received {{amount}} from you for: {{description}}\nDate: {{paidAt}}\nReference: {{reference}}\n\nReceipt:\n{{link}}',
      },
    },
  },
  paymentRefunded: {
    key: 'payment-links.refunded',
    email: {
      subject: { ar: 'أُعيد لك {{amount}}', en: '{{amount}} was given back to you' },
      body: {
        ar: 'مرحبًا {{name}}،\n\nأعادت لك {{seller}} {{amount}} من دفعتك مقابل: {{description}}\nإن دفعت ببطاقة فقد يحتاج البنك أيامًا حتى يظهر المبلغ في حسابك.\nالرقم المرجعي: {{reference}}',
        en: 'Hello {{name}},\n\n{{seller}} gave you back {{amount}} of your payment for: {{description}}\nIf you paid by card, your bank may need some days to show it.\nReference: {{reference}}',
      },
    },
  },
  paymentLinkPaid: {
    key: 'payment-links.paid',
    email: {
      subject: { ar: 'دفع {{name}} {{amount}}', en: '{{name}} paid {{amount}}' },
      body: {
        ar: 'دفع {{name}} {{amount}} مقابل: {{description}}\nالرقم المرجعي: {{reference}}\n\n{{link}}',
        en: '{{name}} paid {{amount}} for: {{description}}\nReference: {{reference}}\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'دفع {{name}} {{amount}}', en: '{{name}} paid {{amount}}' },
      body: { ar: '{{description}}', en: '{{description}}' },
      link: '/payment-links/{{linkId}}',
    },
    // rawasi:end notifications
  },
  paymentPaidTwice: {
    key: 'payment-links.paid-twice',
    email: {
      subject: { ar: 'دُفع مرتين: {{reference}}', en: 'Paid twice: {{reference}}' },
      body: {
        ar: 'دفع {{name}} الرابط {{reference}} مرتين ({{amount}} كل مرة). أعد له إحداهما من لوحة بوابة الدفع. رقم العملية في صفحة الرابط:\n\n{{link}}',
        en: '{{name}} paid the link {{reference}} twice ({{amount}} each time). Give one back from the payment gateway’s dashboard. Its number is on the link’s page:\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'دُفع مرتين: {{reference}}', en: 'Paid twice: {{reference}}' },
      body: { ar: 'أعد إحدى الدفعتين إلى {{name}}.', en: 'Give one of them back to {{name}}.' },
      link: '/payment-links/{{linkId}}',
    },
    // rawasi:end notifications
  },
  // rawasi:end payment-links
  // rawasi:feature webhooks
  webhookPaused: {
    key: 'webhooks.paused',
    email: {
      subject: { ar: 'توقف إرسال الإشعارات إلى {{name}}', en: '{{name}} is not told any more' },
      body: {
        ar: 'لم يستقبل {{name}} ما أرسله {{app}} مرات كثيرة متتالية، فأوقفنا الإرسال إليه.\n\nبعد إصلاحه جرّبه ثم شغّله من هنا:\n{{link}}',
        en: '{{name}} did not take what {{app}} sent it, many times in a row, so it was turned off.\n\nOnce it is mended, try it and turn it on again here:\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'توقف إرسال الإشعارات إلى {{name}}', en: '{{name}} is not told any more' },
      body: {
        ar: 'لم يستقبلها مرات كثيرة متتالية.',
        en: 'It did not take them, many times in a row.',
      },
      link: '/webhooks/{{id}}',
    },
    // rawasi:end notifications
  },
  // rawasi:end webhooks
  // rawasi:feature approvals
  approvalTurn: {
    key: 'approvals.turn',
    email: {
      subject: { ar: 'ينتظر موافقتك: {{title}}', en: 'Waiting for your approval: {{title}}' },
      body: {
        ar: 'طلب {{requester}} في {{app}} ينتظر موافقتك.\n\nالنوع: {{type}}\nالطلب: {{title}}\nالمبلغ: {{amount}}\n\nافتحه لتوافق أو ترفض:\n{{link}}',
        en: 'A request from {{requester}} on {{app}} waits for your approval.\n\nKind: {{type}}\nRequest: {{title}}\nAmount: {{amount}}\n\nOpen it to approve or refuse:\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'ينتظر موافقتك: {{title}}', en: 'Waiting for your approval: {{title}}' },
      body: { ar: '{{type}} من {{requester}}', en: '{{type}} from {{requester}}' },
      link: '/approvals/{{requestId}}',
    },
    // rawasi:end notifications
  },
  approvalClosed: {
    key: 'approvals.closed',
    email: {
      subject: { ar: '{{state}}: {{title}}', en: '{{state}}: {{title}}' },
      body: {
        ar: 'طلبك في {{app}}: {{title}}\n\n{{state}}\n{{comment}}\n\n{{link}}',
        en: 'Your request on {{app}}: {{title}}\n\n{{state}}\n{{comment}}\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: '{{state}}: {{title}}', en: '{{state}}: {{title}}' },
      body: { ar: '{{comment}}', en: '{{comment}}' },
      link: '/approvals/{{requestId}}',
    },
    // rawasi:end notifications
  },
  approvalsWaiting: {
    key: 'approvals.waiting',
    email: {
      subject: { ar: 'طلبات تنتظر موافقتك: {{count}}', en: 'Requests waiting for you: {{count}}' },
      body: {
        ar: 'طلبات تنتظر موافقتك في {{app}}: {{count}}\n\n{{link}}',
        en: 'Requests waiting for your approval on {{app}}: {{count}}\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'طلبات تنتظر موافقتك: {{count}}', en: 'Requests waiting for you: {{count}}' },
      body: { ar: 'افتحها لتوافق أو ترفض.', en: 'Open them to approve or refuse.' },
      link: '/approvals?scope=waiting',
    },
    // rawasi:end notifications
  },
  // rawasi:end approvals
  // rawasi:feature follow-ups
  followUpAssigned: {
    key: 'follow-ups.assigned',
    email: {
      subject: { ar: 'متابعة لك: {{name}}', en: 'Yours to follow up: {{name}}' },
      body: {
        ar: 'أُسندت إليك متابعة {{name}} في {{app}}.\n\nالموضوع: {{about}}\nيوم الرجوع إليها: {{due}}\n\n{{link}}',
        en: '{{name}} on {{app}} is now yours to follow up.\n\nAbout: {{about}}\nThe day to go back to it: {{due}}\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'متابعة لك: {{name}}', en: 'Yours to follow up: {{name}}' },
      body: { ar: '{{about}}', en: '{{about}}' },
      link: '{{page}}',
    },
    // rawasi:end notifications
  },
  followUpsDue: {
    key: 'follow-ups.due',
    email: {
      subject: { ar: 'متابعاتك اليوم: {{due}}', en: 'Your follow-ups today: {{due}}' },
      body: {
        ar: 'متابعاتك اليوم في {{app}}: {{due}}\nالمتأخر منها: {{late}}\n\n{{link}}',
        en: 'Your follow-ups on {{app}} today: {{due}}\nLate, of them: {{late}}\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'متابعاتك اليوم: {{due}}', en: 'Your follow-ups today: {{due}}' },
      body: { ar: 'المتأخر منها: {{late}}', en: 'Late, of them: {{late}}' },
      link: '/follow-ups',
    },
    // rawasi:end notifications
  },
  // rawasi:end follow-ups
  // rawasi:feature articles
  articleWaiting: {
    key: 'articles.waiting',
    email: {
      subject: { ar: 'مقالة تنتظر موافقتك', en: 'An article waits for your approval' },
      body: {
        ar: 'كُتبت مقالة لموقع {{app}} وتنتظر قرارك:\n{{title}}\n\nاقرأها ثم انشرها أو عدّلها أو اطلب كتابتها من جديد:\n{{link}}',
        en: 'An article was written for the {{app}} site and waits for your decision:\n{{title}}\n\nRead it, then publish it, edit it, or ask for it again:\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'مقالة تنتظر موافقتك', en: 'An article waits for your approval' },
      body: { ar: '{{title}}', en: '{{title}}' },
      link: '/cms/articles/{{articleId}}',
    },
    // rawasi:end notifications
  },
  articlesStopped: {
    key: 'articles.stopped',
    email: {
      subject: { ar: 'لم تُكتب مقالة اليوم', en: 'Today’s article was not written' },
      body: {
        ar: 'لم تُكتب مقالة اليوم لموقع {{app}}: {{reason}}\n\n{{link}}',
        en: 'Today’s article for the {{app}} site was not written: {{reason}}\n\n{{link}}',
      },
    },
    // rawasi:feature notifications
    inApp: {
      title: { ar: 'لم تُكتب مقالة اليوم', en: 'Today’s article was not written' },
      body: { ar: '{{reason}}', en: '{{reason}}' },
      link: '/cms/articles',
    },
    // rawasi:end notifications
  },
  // rawasi:end articles
} satisfies Record<string, NotificationTemplate>;
